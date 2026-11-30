import { Inject, Injectable } from '@nestjs/common';
import { asc, eq, sql } from 'drizzle-orm';
import { DATABASE, Database } from '../../database/database.module';
import { building, buildingFloorInfo, floorMap, floorPlan } from '../../database/schema';
import { BuildingFloorInfoDto, FloorMapDto, FloorPlanDto } from '../buildings/dto/building-response.dto';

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

  /**
   * 신규(0003): 층별 안내. 층은 floor_min(지하는 음수) 오름차순, 같으면 라벨 순.
   * collected_at 은 DATE 를 문자열(YYYY-MM-DD)로 받는다(타임존 변환 방지).
   */
  async findFloorInfoByBuildingId(buildingId: number): Promise<BuildingFloorInfoDto> {
    const rows = await this.db
      .select({
        kind: buildingFloorInfo.kind,
        label: buildingFloorInfo.floorLabel,
        floorMin: buildingFloorInfo.floorMin,
        floorMax: buildingFloorInfo.floorMax,
        items: buildingFloorInfo.items,
        note: buildingFloorInfo.note,
        source: buildingFloorInfo.source,
        collectedAt: sql<string>`to_char(${buildingFloorInfo.collectedAt}::date, 'YYYY-MM-DD')`,
      })
      .from(buildingFloorInfo)
      .where(eq(buildingFloorInfo.buildingId, buildingId))
      .orderBy(asc(buildingFloorInfo.floorMin), asc(buildingFloorInfo.floorLabel));

    const floors = rows
      .filter((r) => r.kind === 'floor')
      .map((r) => ({
        label: r.label,
        floorMin: r.floorMin,
        floorMax: r.floorMax,
        items: (Array.isArray(r.items) ? r.items : []) as string[],
      }));
    const note = rows.find((r) => r.kind === 'note')?.note ?? null;
    const first = rows[0];
    return {
      note,
      floors,
      source: first?.source ?? null,
      collectedAt: first?.collectedAt ?? null,
    };
  }
}
