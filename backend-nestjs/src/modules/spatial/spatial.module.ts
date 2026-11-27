import { Module } from '@nestjs/common';
import { SpatialRepository } from './spatial.repository';
import { SpatialService } from './spatial.service';

@Module({
  providers: [SpatialRepository, SpatialService],
  exports: [SpatialService],
})
export class SpatialModule {}
