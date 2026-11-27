-- GNU-SPACE Drizzle Baseline
--
-- 기존 Flyway V1__init.sql + V2__campus_document.sql 과 동등한 스키마다.
-- 두 가지 목적을 동시에 만족해야 한다:
--   1) 기존 DB(이미 Flyway 로 적용됨)에서는 모든 문장이 no-op 이어야 한다 → 전부 IF NOT EXISTS
--   2) 신규 DB(테스트·CI)에서는 동일한 스키마를 생성해야 한다
--
-- 따라서 이 파일은 "되돌릴 수 없는 변경"을 담지 않는다. DROP·ALTER·TRUNCATE 금지.
-- 기존 Flyway 파일은 적용 이력의 정본으로 보존하며 수정하지 않는다.

CREATE EXTENSION IF NOT EXISTS postgis;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS campus (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    bounds      GEOMETRY(Polygon, 4326),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS building (
    id                BIGSERIAL PRIMARY KEY,
    campus_id         BIGINT NOT NULL REFERENCES campus(id),
    legacy_build_num  INTEGER NOT NULL,
    name              VARCHAR(100) NOT NULL,
    location          GEOGRAPHY(Point, 4326) NOT NULL,
    college           VARCHAR(50),
    wifi              BOOLEAN NOT NULL DEFAULT FALSE,
    image_url         TEXT,
    description       TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (campus_id, legacy_build_num)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_building_location ON building USING GIST (location);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_building_name ON building (name);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_building_campus ON building (campus_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS building_alias (
    id          BIGSERIAL PRIMARY KEY,
    building_id BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
    alias_name  VARCHAR(100) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (building_id, alias_name)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_building_alias_name ON building_alias (alias_name);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS department (
    id           BIGSERIAL PRIMARY KEY,
    building_id  BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
    dept_name    VARCHAR(100) NOT NULL,
    room_number  INTEGER,
    description  TEXT,
    web_page     VARCHAR(500),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_department_building ON department (building_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS floor_map (
    id           BIGSERIAL PRIMARY KEY,
    building_id  BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
    floor        INTEGER NOT NULL,
    map_path     TEXT,
    layout_data  JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (building_id, floor)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS campus_document (
    id          BIGSERIAL PRIMARY KEY,
    campus_id   BIGINT NOT NULL REFERENCES campus(id) ON DELETE CASCADE,
    title       VARCHAR(200) NOT NULL,
    content     TEXT NOT NULL,
    source_type VARCHAR(50),
    embedding   vector(1536),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_campus_document_embedding ON campus_document
    USING hnsw (embedding vector_cosine_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_campus_document_campus ON campus_document (campus_id);
--> statement-breakpoint
-- 기본 캠퍼스 시드. 기존 DB 에는 이미 존재하므로 중복 삽입을 막는다.
-- (Flyway V1 은 가드 없는 INSERT 였다)
INSERT INTO campus (name)
SELECT '경상국립대학교'
WHERE NOT EXISTS (SELECT 1 FROM campus);
