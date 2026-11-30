import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { FloorsService } from '../floors/floors.service';
import { SpatialService } from '../spatial/spatial.service';
import { BuildingsService } from './buildings.service';
import {
  BuildingDetailDto,
  BuildingFloorInfoDto,
  ContainingBuildingDto,
  FloorPlanDto,
  BuildingSummaryDto,
  FloorMapDto,
  NearbyBuildingDto,
} from './dto/building-response.dto';
import { ContainingQueryDto, NearbyQueryDto, SearchQueryDto } from './dto/query.dto';

/**
 * 기존 Spring BuildingController 와 동일한 경로를 제공한다.
 *
 * `/api/v1/buildings` 하위 전 경로를 한 컨트롤러가 소유한다. 기능별로 컨트롤러를
 * 쪼개면 같은 prefix 를 여러 모듈이 선언하게 되고, 라우트 우선순위가 모듈 등록
 * 순서에 의존해 깨지기 쉽다. 공간 검색·층별 지도의 로직은 각 기능 모듈의
 * Service 가 담당하고, 이 컨트롤러는 HTTP 경계만 맡는다.
 *
 * 정적 경로(search, nearby)를 `:id` 보다 먼저 선언한다. Fastify 어댑터는
 * 선언 순서가 아니라 구체성으로 매칭하므로 필수는 아니지만, 어댑터가 바뀌어도
 * 안전하도록 유지한다.
 *
 * 기존 SecurityConfig 가 GET /api/v1/buildings/** 를 permitAll 로 열어두었으므로
 * 전부 @Public() 이다.
 */
@ApiTags('Building')
@Controller('api/v1/buildings')
export class BuildingsController {
  constructor(
    private readonly buildingsService: BuildingsService,
    private readonly spatialService: SpatialService,
    private readonly floorsService: FloorsService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: '건물 목록 (id 오름차순)' })
  list(): Promise<BuildingSummaryDto[]> {
    return this.buildingsService.findAll();
  }

  @Public()
  @Get('search')
  @ApiOperation({ summary: '건물명·별칭 검색 (예: 30동)' })
  search(@Query() query: SearchQueryDto): Promise<BuildingSummaryDto[]> {
    return this.buildingsService.search(query.q);
  }

  @Public()
  @Get('nearby')
  @ApiOperation({ summary: '주변 건물 (PostGIS, 단위 meter)' })
  nearby(@Query() query: NearbyQueryDto): Promise<NearbyBuildingDto[]> {
    return this.spatialService.findNearby(query.lat, query.lon, query.radius);
  }

  @Public()
  @Get('containing')
  @ApiOperation({
    summary: '좌표를 외곽에 포함하는 건물 (신규, PostGIS ST_Covers)',
    description:
      '현재는 점 주변 20m 근사 외곽이다(footprintSource=approx-buffer-20m). 빈 배열이면 어느 건물 안도 아니다.',
  })
  containing(@Query() query: ContainingQueryDto): Promise<ContainingBuildingDto[]> {
    return this.spatialService.findContaining(query.lat, query.lon);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: '건물 상세 (학과 포함)' })
  detail(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<BuildingDetailDto> {
    return this.buildingsService.findById(id);
  }

  @Public()
  @Get(':id/floor-info')
  @ApiOperation({
    summary: '층별 안내 (신규) — 층마다 어떤 시설이 있는지',
    description: '출처: 경상국립대학교 캠퍼스맵(수집일 포함). 방의 위치·크기는 없다. 안내가 없으면 빈 floors, 건물이 없으면 404.',
  })
  floorInfo(@Param('id', ParseIntPipe) id: number): Promise<BuildingFloorInfoDto> {
    return this.floorsService.findFloorInfoByBuildingId(id);
  }

  @Public()
  @Get(':id/floor-plans')
  @ApiOperation({
    summary: '층별 도식 (신규) — 방 목록과 종류·출처·신뢰도',
    description: '도식의 위치·크기는 실제 배치가 아닐 수 있다. 도식이 없으면 빈 배열, 건물이 없으면 404.',
  })
  floorPlans(@Param('id', ParseIntPipe) id: number): Promise<FloorPlanDto[]> {
    return this.floorsService.findPlansByBuildingId(id);
  }

  @Public()
  @Get(':id/floors')
  @ApiOperation({ summary: '층별 지도 (floor 오름차순)' })
  floors(@Param('id', ParseIntPipe) id: number): Promise<FloorMapDto[]> {
    return this.floorsService.findByBuildingId(id);
  }
}
