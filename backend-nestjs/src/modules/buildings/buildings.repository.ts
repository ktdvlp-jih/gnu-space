import { Inject, Injectable } from '@nestjs/common';
import { asc, eq, sql } from 'drizzle-orm';
import { DATABASE, Database } from '../../database/database.module';
import {
  building,
  buildingAlias,
  department,
  latitudeSql,
  longitudeSql,
} from '../../database/schema';
import {
  BuildingDetailDto,
  BuildingSummaryDto,
  DepartmentDto,
} from './dto/building-response.dto';

const summarySelection = {
  id: building.id,
  legacyBuildNum: building.legacyBuildNum,
  name: building.name,
  latitude: latitudeSql,
  longitude: longitudeSql,
  college: building.college,
  wifi: building.wifi,
  imageUrl: building.imageUrl,
};

@Injectable()
export class BuildingsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /**
   * 기존 JpaRepository.findAll() 은 ORDER BY 가 없어 물리적 순서(= id 오름차순)로
   * 반환됐다. 동일한 결과를 결정적으로 보장하기 위해 ORDER BY id 를 명시한다.
   */
  findAll(): Promise<BuildingSummaryDto[]> {
    return this.db.select(summarySelection).from(building).orderBy(asc(building.id));
  }

  /**
   * 기존 QueryDSL BuildingQueryRepository.searchByNameOrAlias 와 동일한 SQL.
   * 정렬은 b.name ASC — DB 콜레이션(en_US.UTF-8)에 의존하므로 같은 DB에서 동일 순서가 된다.
   * 애플리케이션에서 정렬하면 이 순서가 깨진다.
   */
  search(query: string): Promise<BuildingSummaryDto[]> {
    const pattern = `%${query.trim().toLowerCase()}%`;
    return this.db
      .selectDistinct(summarySelection)
      .from(building)
      .leftJoin(buildingAlias, eq(buildingAlias.buildingId, building.id))
      .where(
        sql`lower(${building.name}) LIKE ${pattern} OR lower(${buildingAlias.aliasName}) LIKE ${pattern}`,
      )
      .orderBy(asc(building.name));
  }

  async findDetailById(id: number): Promise<BuildingDetailDto | null> {
    const [row] = await this.db
      .select({ ...summarySelection, description: building.description })
      .from(building)
      .where(eq(building.id, id))
      .limit(1);

    if (!row) {
      return null;
    }

    // 기존 JPQL 은 LEFT JOIN FETCH 에 ORDER BY 가 없어 id 순으로 나왔다. 명시한다.
    const departments: DepartmentDto[] = await this.db
      .select({
        id: department.id,
        deptName: department.deptName,
        roomNumber: department.roomNumber,
        description: department.description,
        webPage: department.webPage,
      })
      .from(department)
      .where(eq(department.buildingId, id))
      .orderBy(asc(department.id));

    return { ...row, departments };
  }

}
