import { Module } from '@nestjs/common';
import { FloorsModule } from '../floors/floors.module';
import { SpatialModule } from '../spatial/spatial.module';
import { BuildingsController } from './buildings.controller';
import { BuildingsRepository } from './buildings.repository';
import { BuildingsService } from './buildings.service';

@Module({
  imports: [SpatialModule, FloorsModule],
  controllers: [BuildingsController],
  providers: [BuildingsRepository, BuildingsService],
})
export class BuildingsModule {}
