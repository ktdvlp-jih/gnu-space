import { Injectable, NotFoundException } from '@nestjs/common';
import { FloorMapDto, FloorPlanDto } from '../buildings/dto/building-response.dto';
import { FloorsRepository } from './floors.repository';

@Injectable()
export class FloorsService {
  constructor(private readonly floorsRepository: FloorsRepository) {}

  /**
   * 기존 BuildingService.findFloors 와 동일한 규칙:
   * 건물이 없으면 404, 건물은 있고 층 데이터가 없으면 200 + 빈 배열.
   */
  async findByBuildingId(buildingId: number): Promise<FloorMapDto[]> {
    if (!(await this.floorsRepository.buildingExists(buildingId))) {
      throw new NotFoundException('Building not found');
    }
    return this.floorsRepository.findByBuildingId(buildingId);
  }

  /** 신규(0002): 건물이 없으면 404, 도식이 없으면 200 + 빈 배열(floor_map 과 같은 규칙). */
  async findPlansByBuildingId(buildingId: number): Promise<FloorPlanDto[]> {
    if (!(await this.floorsRepository.buildingExists(buildingId))) {
      throw new NotFoundException('Building not found');
    }
    return this.floorsRepository.findPlansByBuildingId(buildingId);
  }
}
