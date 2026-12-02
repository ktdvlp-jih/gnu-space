import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { RouteDto, RouteQueryDto } from './dto/route.dto';
import { RoutesService } from './routes.service';

/** 신규 API — 건물 조회와 같은 공개 정보이므로 @Public() */
@ApiTags('Route')
@Controller('api/v1/routes')
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: '건물까지의 보행 경로 (신규)',
    description:
      'OpenStreetMap 보행로 기준 최단 경로. 건물이 없으면 404, 보행로에서 300m 넘게 떨어져 있으면 422. 통행 제한·출입구 위치는 반영하지 않는다.',
  })
  find(@Query() query: RouteQueryDto): Promise<RouteDto> {
    return this.routesService.findToBuilding(query);
  }
}
