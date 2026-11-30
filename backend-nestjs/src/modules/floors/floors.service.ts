import { Injectable, NotFoundException } from '@nestjs/common';
import { BuildingFloorInfoDto, FloorMapDto, FloorPlanDto } from '../buildings/dto/building-response.dto';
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

  /** 신규(0003): 건물이 없으면 404, 안내가 없으면 200 + 빈 목록(note/source/collectedAt 은 null). */
  async findFloorInfoByBuildingId(buildingId: number): Promise<BuildingFloorInfoDto> {
    if (!(await this.floorsRepository.buildingExists(buildingId))) {
      throw new NotFoundException('Building not found');
    }
    return this.floorsRepository.findFloorInfoByBuildingId(buildingId);
  }
}
