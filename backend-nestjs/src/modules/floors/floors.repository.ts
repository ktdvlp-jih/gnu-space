import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DATABASE, Database } from '../../database/database.module';
import { building, floorMap, floorPlan } from '../../database/schema';
import { FloorMapDto, FloorPlanDto } from '../buildings/dto/building-response.dto';

@Injectable()
export class FloorsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /**
   * building 은 다른 기능(buildings)의 테이블이지만, 존재 확인만 필요하므로
   * BuildingsModule 을 import 하지 않고 테이블을 직접 조회한다.
   * (모듈 간 순환 의존을 만들지 않기 위함)
   */
  async buildingExists(buildingId: number): Promise<boolean> {
    const [row] = await this.db
      .select({ id: building.id })
      .from(building)
      .where(eq(building.id, buildingId))
      .limit(1);
    return row !== undefined;
  }

  /** 기존 FloorMapRepository.findByBuildingIdOrderByFloorAsc 와 동일 */
  findByBuildingId(buildingId: number): Promise<FloorMapDto[]> {
    return this.db
      .select({
        id: floorMap.id,
        floor: floorMap.floor,
        mapPath: floorMap.mapPath,
      })
      .from(floorMap)
      .where(eq(floorMap.buildingId, buildingId))
      .orderBy(asc(floorMap.floor));
  }

  /** 신규(0002): 층 오름차순 도식. 컬럼을 명시한다(SELECT * 금지). */
  async findPlansByBuildingId(buildingId: number): Promise<FloorPlanDto[]> {
    const rows = await this.db
      .select({ floor: floorPlan.floor, source: floorPlan.source, layout: floorPlan.layout })
      .from(floorPlan)
      .where(eq(floorPlan.buildingId, buildingId))
      .orderBy(asc(floorPlan.floor));
    return rows.map((r) => ({ ...r, layout: r.layout as Record<string, unknown> }));
  }
}
