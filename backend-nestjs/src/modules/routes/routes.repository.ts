import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DATABASE, Database } from '../../database/database.module';
import { building, latitudeSql, longitudeSql } from '../../database/schema';

export interface RouteDestination {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
}

@Injectable()
export class RoutesRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findDestination(buildingId: number): Promise<RouteDestination | null> {
    const [row] = await this.db
      .select({
        id: building.id,
        name: building.name,
        latitude: latitudeSql,
        longitude: longitudeSql,
      })
      .from(building)
      .where(eq(building.id, buildingId))
      .limit(1);
    return row ?? null;
  }
}
