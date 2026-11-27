import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DATABASE, Database } from '../../database/database.module';
import { building, latitudeSql, longitudeSql } from '../../database/schema';
import { NearbyBuildingDto } from '../buildings/dto/building-response.dto';

@Injectable()
export class SpatialRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /**
   * 기존 BuildingRepository.findNearby 의 nativeQuery 를 유지한다.
   *
   * - 필터: ST_DWithin(geography, radius[m]) — GIST 인덱스(idx_building_location) 사용.
   *   EXPLAIN 으로 Bitmap Index Scan 확인됨 (DATABASE-INVENTORY.md 4.2)
   * - 정렬: ST_Distance 기본(spheroid) — 기존 쿼리와 동일한 순서 보장
   * - 거리값: ST_Distance(..., false) = sphere 모드. 기존 Java Haversine(R=6371000)
   *   결과와 상대오차 1.4e-6 로 일치한다 (API-INVENTORY.md 3.3)
   *
   * 좌표는 ST_MakePoint(lon, lat) 순서이며 모든 입력은 파라미터로 바인딩된다.
   */
  findNearby(
    lat: number,
    lon: number,
    radiusMeters: number,
  ): Promise<NearbyBuildingDto[]> {
    const point = sql`ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography`;

    return this.db
      .select({
        id: building.id,
        name: building.name,
        latitude: latitudeSql,
        longitude: longitudeSql,
        college: building.college,
        // geography 의 ST_Distance 단위는 meter. 컬럼이 double precision 이므로
        // pg 드라이버가 number 로 파싱한다.
        distanceMeters: sql<number>`ST_Distance(${building.location}, ${point}, false)`,
      })
      .from(building)
      .where(sql`ST_DWithin(${building.location}, ${point}, ${radiusMeters})`)
      .orderBy(sql`ST_Distance(${building.location}, ${point})`);
  }
}
