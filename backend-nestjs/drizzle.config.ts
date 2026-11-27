import { defineConfig } from 'drizzle-kit';

/**
 * Drizzle Kit 설정.
 *
 * 마이그레이션 소유권: 기존 Flyway 파일(backend/.../db/migration/V*.sql)은 적용
 * 이력의 정본으로 **보존**하며 수정하지 않는다. 앞으로의 스키마 변경은 이 폴더의
 * 번호순 SQL 로만 관리한다 (단일 소유권).
 *
 * Spring Boot 와 NestJS 를 동시에 기동하지 않는다 — Spring 기동 시 Flyway 가
 * 다시 돌아 두 도구가 같은 DB 의 스키마를 중복 관리하게 된다.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './src/database/migrations',
  dbCredentials: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME ?? 'gnu_space',
    user: process.env.DB_USER ?? 'gnuspace',
    password: process.env.DB_PASSWORD ?? 'gnuspace_secret',
    ssl: false,
  },
  // 기존 DB 를 건드릴 수 있는 명령을 쓰지 않는다. push 금지, generate/migrate 만 사용.
  strict: true,
  verbose: true,
});
