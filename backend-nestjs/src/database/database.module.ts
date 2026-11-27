import { Global, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ModuleRef } from '@nestjs/core';
import { NodePgDatabase, drizzle } from 'drizzle-orm/node-postgres';
import { Pool, types } from 'pg';
import { appConfigFrom } from '../config/configuration';
import { schema } from './schema';

export const DATABASE = 'DATABASE';
export const PG_POOL = 'PG_POOL';

export type Database = NodePgDatabase<typeof schema>;

// pg 는 bigint(oid 20)를 기본적으로 문자열로 돌려준다.
// 기존 Spring Boot 응답이 id 를 JSON number 로 내보냈으므로 숫자로 파싱한다.
// 주의: 2^53 를 넘는 값은 정밀도가 손실된다. 현재 id 는 1000 미만이라 안전하다.
types.setTypeParser(types.builtins.INT8, (value: string) => Number(value));

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const { database } = appConfigFrom(config);
        return new Pool({
          host: database.host,
          port: database.port,
          database: database.name,
          user: database.user,
          password: database.password,
          max: 10,
        });
      },
    },
    {
      provide: DATABASE,
      inject: [PG_POOL],
      useFactory: (pool: Pool): Database => drizzle(pool, { schema }),
    },
  ],
  exports: [DATABASE, PG_POOL],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(private readonly moduleRef: ModuleRef) {}

  // main.ts 의 app.enableShutdownHooks() 가 있어야 호출된다.
  async onApplicationShutdown(): Promise<void> {
    const pool = this.moduleRef.get<Pool>(PG_POOL);
    await pool.end();
  }
}
