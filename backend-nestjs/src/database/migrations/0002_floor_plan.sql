-- 층별 도식(floor plan) — 가산 마이그레이션. 기존 테이블·API 계약(floor_map)은 변경하지 않는다.
--
-- floor_map 은 "층별 지도 이미지 경로" 용도로 이미 쓰이고(GET /buildings/{id}/floors 계약이 있다),
-- 행을 추가하면 기존 응답이 바뀐다. 그래서 벡터 도식은 별도 테이블에 둔다.
-- layout 은 JSON(스키마 v1: rooms[] — id/label/type/x/y/w/h/detail/source/confidence).
-- 모든 문장은 재실행해도 안전하다.

CREATE TABLE IF NOT EXISTS floor_plan (
  id          BIGSERIAL PRIMARY KEY,
  building_id BIGINT NOT NULL REFERENCES building(id) ON DELETE CASCADE,
  floor       INTEGER NOT NULL,
  layout      JSONB NOT NULL,
  source      VARCHAR(60) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT floor_plan_building_floor_key UNIQUE (building_id, floor)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_floor_plan_building ON floor_plan (building_id);
