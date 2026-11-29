import { Injectable } from '@nestjs/common';
import { ContainingBuildingDto, NearbyBuildingDto } from '../buildings/dto/building-response.dto';
import { SpatialRepository } from './spatial.repository';

@Injectable()
export class SpatialService {
  constructor(private readonly spatialRepository: SpatialRepository) {}

  findNearby(
    lat: number,
    lon: number,
    radiusMeters: number,
  ): Promise<NearbyBuildingDto[]> {
    return this.spatialRepository.findNearby(lat, lon, radiusMeters);
  }

  findContaining(lat: number, lon: number): Promise<ContainingBuildingDto[]> {
    return this.spatialRepository.findContaining(lat, lon);
  }
}
