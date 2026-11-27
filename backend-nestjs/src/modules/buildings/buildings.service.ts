import { Injectable, NotFoundException } from '@nestjs/common';
import {
  BuildingDetailDto,
  BuildingSummaryDto,
} from './dto/building-response.dto';
import { BuildingsRepository } from './buildings.repository';

@Injectable()
export class BuildingsService {
  constructor(private readonly buildingsRepository: BuildingsRepository) {}

  findAll(): Promise<BuildingSummaryDto[]> {
    return this.buildingsRepository.findAll();
  }

  /**
   * 기존 BuildingService.search 와 동일한 분기를 유지한다.
   *
   * 검색어가 비어 있으면 검색이 아니라 findAll() 로 폴백한다. 이때 정렬이
   * name ASC 가 아니라 id ASC 가 되는데, 이것이 기존 동작이다
   * (베이스라인 search_blank → 58건, id 순). 분기를 없애면 계약이 깨진다.
   */
  search(query: string): Promise<BuildingSummaryDto[]> {
    if (query.trim().length === 0) {
      return this.findAll();
    }
    return this.buildingsRepository.search(query);
  }

  async findById(id: number): Promise<BuildingDetailDto> {
    const building = await this.buildingsRepository.findDetailById(id);
    if (building === null) {
      throw new NotFoundException('Building not found');
    }
    return building;
  }
}
