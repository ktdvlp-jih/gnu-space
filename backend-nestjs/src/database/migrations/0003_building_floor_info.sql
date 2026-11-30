-- 건물별 층 안내(어떤 시설이 몇 층에 있는지) — 가산 마이그레이션. 기존 테이블·API 계약은 변경하지 않는다.
-- 출처: 경상국립대학교 캠퍼스맵(건물/시설안내). 방의 위치·크기는 없고 "층별 시설 목록"만 있다.
-- kind='floor' 는 층별 행(floor_label 예: '1층', '지하1층', '증축부2층~3층'), kind='note' 는 건물 개요 문구.
-- 모든 문장은 재실행해도 안전하다.

CREATE TABLE IF NOT EXISTS building_floor_info (
  id           BIGSERIAL PRIMARY KEY,
  building_id  BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
  kind         VARCHAR(10) NOT NULL CHECK (kind IN ('floor', 'note')),
  floor_label  VARCHAR(60) NOT NULL,
  floor_min    INTEGER,
  floor_max    INTEGER,
  items        JSONB NOT NULL DEFAULT '[]'::jsonb,
  note         TEXT,
  source       VARCHAR(60) NOT NULL,
  collected_at DATE NOT NULL,
  CONSTRAINT building_floor_info_key UNIQUE (building_id, kind, floor_label)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_building_floor_info_building ON building_floor_info (building_id);
