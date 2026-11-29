-- 건물 외곽(footprint) 도입 — 가산(additive) 마이그레이션. 기존 컬럼·데이터는 변경하지 않는다.
--
-- 배경: building 에는 위치 점(location)만 있고 외곽 데이터가 없다. 점 거리로는 "내가 이 건물 안에
--       있는가"를 판정할 수 없다(실내 GPS 오차, 큰 건물). 현재 보유 데이터(점)만으로 만들 수 있는
--       근사값으로 점 주변 20m 버퍼를 사용한다. 실제 도면 폴리곤이 생기면 footprint 를 직접 채우고
--       footprint_source 를 바꾸면 되며, 트리거는 근사값(approx-buffer-20m)만 재계산한다.
-- 모든 문장은 재실행해도 안전하다(IF NOT EXISTS / OR REPLACE / 조건부 UPDATE).

ALTER TABLE building ADD COLUMN IF NOT EXISTS footprint geography(Polygon,4326);
--> statement-breakpoint
ALTER TABLE building ADD COLUMN IF NOT EXISTS footprint_source varchar(30);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_building_footprint ON building USING GIST (footprint);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION building_default_footprint() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.footprint IS NULL THEN
      NEW.footprint := ST_Buffer(NEW.location, 20)::geography;
      NEW.footprint_source := 'approx-buffer-20m';
    END IF;
  ELSIF NEW.footprint_source IS NOT DISTINCT FROM 'approx-buffer-20m' THEN
    -- 위치가 바뀌면 근사 외곽도 따라간다. 실제 도면 폴리곤(다른 source)은 건드리지 않는다.
    NEW.footprint := ST_Buffer(NEW.location, 20)::geography;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS trg_building_default_footprint ON building;
--> statement-breakpoint
CREATE TRIGGER trg_building_default_footprint
  BEFORE INSERT OR UPDATE OF location ON building
  FOR EACH ROW EXECUTE FUNCTION building_default_footprint();
--> statement-breakpoint
-- 기존 행 채우기(footprint 가 비어 있는 행만).
UPDATE building
   SET footprint = ST_Buffer(location, 20)::geography,
       footprint_source = 'approx-buffer-20m'
 WHERE footprint IS NULL;
