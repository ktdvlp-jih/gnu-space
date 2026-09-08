-- GNU-SPACE — initial schema (PostGIS)
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE campus (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    bounds      GEOMETRY(Polygon, 4326),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE building (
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

CREATE INDEX idx_building_location ON building USING GIST (location);
CREATE INDEX idx_building_name ON building (name);
CREATE INDEX idx_building_campus ON building (campus_id);

CREATE TABLE building_alias (
    id          BIGSERIAL PRIMARY KEY,
    building_id BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
    alias_name  VARCHAR(100) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (building_id, alias_name)
);

CREATE INDEX idx_building_alias_name ON building_alias (alias_name);

CREATE TABLE department (
    id           BIGSERIAL PRIMARY KEY,
    building_id  BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
    dept_name    VARCHAR(100) NOT NULL,
    room_number  INTEGER,
    description  TEXT,
    web_page     VARCHAR(500),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_department_building ON department (building_id);

CREATE TABLE floor_map (
    id           BIGSERIAL PRIMARY KEY,
    building_id  BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
    floor        INTEGER NOT NULL,
    map_path     TEXT,
    layout_data  JSONB,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (building_id, floor)
);

-- 기본 캠퍼스 (마이그레이션 스크립트가 building 적재)
INSERT INTO campus (name) VALUES ('경상국립대학교');
