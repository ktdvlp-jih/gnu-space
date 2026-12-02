import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import campusWalk from './data/campus-walk.json';
import { RouteDto, RouteQueryDto } from './dto/route.dto';
import { RoutesRepository } from './routes.repository';
import { buildWalkGraph, findRoute } from './walk-graph';

/** 예상 시간 계산에 쓰는 보행 속도(m/s) — 가정값 */
export const WALK_SPEED_MPS = 1.2;
/** 보행로에서 이보다 멀면 경로를 안내하지 않는다(캠퍼스 밖 위치 등) */
export const MAX_ACCESS_METERS = 300;

@Injectable()
export class RoutesService {
  /** 그래프는 정적 파일에서 한 번만 만든다 */
  private readonly graph = buildWalkGraph(campusWalk);

  constructor(private readonly routesRepository: RoutesRepository) {}

  async findToBuilding(query: RouteQueryDto): Promise<RouteDto> {
    const destination = await this.routesRepository.findDestination(query.toBuildingId);
    if (destination === null) {
      throw new NotFoundException('Building not found');
    }
    const route = findRoute(
      this.graph,
      { latitude: query.fromLat, longitude: query.fromLon },
      destination,
    );
    if (route === null) {
      throw new UnprocessableEntityException('경로를 찾을 수 없습니다');
    }
    if (route.startAccessMeters > MAX_ACCESS_METERS) {
      throw new UnprocessableEntityException(
        '출발 위치가 캠퍼스 보행로에서 너무 멀어 경로를 안내할 수 없습니다',
      );
    }
    if (route.endAccessMeters > MAX_ACCESS_METERS) {
      throw new UnprocessableEntityException('목적지 건물 주변에 보행로 정보가 없습니다');
    }
    return {
      destination: { id: destination.id, name: destination.name },
      distanceMeters: Math.round(route.distanceMeters),
      durationSeconds: Math.round(route.distanceMeters / WALK_SPEED_MPS),
      includesSteps: route.includesSteps,
      startAccessMeters: Math.round(route.startAccessMeters),
      endAccessMeters: Math.round(route.endAccessMeters),
      points: route.points,
      attribution: campusWalk.attribution,
    };
  }
}
