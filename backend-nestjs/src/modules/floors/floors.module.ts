import { Module } from '@nestjs/common';
import { FloorsRepository } from './floors.repository';
import { FloorsService } from './floors.service';

@Module({
  providers: [FloorsRepository, FloorsService],
  exports: [FloorsService],
})
export class FloorsModule {}
