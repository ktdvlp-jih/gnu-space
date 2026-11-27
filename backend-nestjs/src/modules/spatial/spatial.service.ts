import { Injectable } from '@nestjs/common';
import { NearbyBuildingDto } from '../buildings/dto/building-response.dto';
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
}
