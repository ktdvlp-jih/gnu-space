import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Pool } from 'pg';
import { Public } from '../../common/decorators/public.decorator';
import { PG_POOL } from '../../database/database.module';

@ApiTags('Health')
@Controller()
export class HealthController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Liveness. 기존 Spring HealthController 와 경로·본문이 동일해야 한다.
   * nginx 2종, docker-compose healthcheck, deploy.yml 스모크가 이 계약에 의존한다.
   * DB를 건드리지 않는다 — 프로세스 생존만 보고한다.
   */
  @Public()
  @Get('actuator/health')
  @ApiOperation({ summary: 'Liveness — 기존 Spring 계약 유지' })
  health(): { status: string } {
    return { status: 'UP' };
  }

  /**
   * Readiness. 기존 Spring 에는 없던 신규 엔드포인트이므로 계약 제약이 없다.
   * DB에 도달 가능한지 확인한다.
   */
  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Readiness — DB 연결 확인 (신규)' })
  async ready(): Promise<{ status: string; database: string }> {
    try {
      await this.pool.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('database unreachable');
    }
    return { status: 'UP', database: 'UP' };
  }
}
