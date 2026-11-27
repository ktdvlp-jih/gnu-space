/**
 * 마이그레이션 실행기 (독립 스크립트 — Nest 앱과 별개).
 *
 * 사용:
 *   npm run db:migrate                       # 기본 DB (gnu_space)
 *   DB_NAME=gnu_space_migtest npm run db:migrate
 *
 * 안전장치:
 *   - 실행 전 대상 DB 를 출력한다. 비밀값은 출력하지 않는다.
 *   - 0000_baseline.sql 은 전부 IF NOT EXISTS 이므로 기존 DB 에서는 no-op 이고
 *     drizzle.__drizzle_migrations 에 적용 기록만 남는다.
 *   - flyway_schema_history 와 public 스키마의 데이터는 건드리지 않는다.
 */
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

async function main(): Promise<void> {
  const host = process.env.DB_HOST ?? 'localhost';
  const port = Number(process.env.DB_PORT ?? 5432);
  const database = process.env.DB_NAME ?? 'gnu_space';
  const user = process.env.DB_USER ?? 'gnuspace';

  console.log(`대상 DB: ${user}@${host}:${port}/${database}`);

  const pool = new Pool({
    host,
    port,
    database,
    user,
    password: process.env.DB_PASSWORD ?? 'gnuspace_secret',
    max: 1,
  });

  const db = drizzle(pool);
  const migrationsFolder = join(__dirname, 'migrations');

  try {
    await migrate(db, { migrationsFolder });
    const { rows } = await pool.query<{ hash: string; created_at: string }>(
      'SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY created_at',
    );
    console.log(`적용 완료. 저널 기록 ${rows.length}건:`);
    for (const r of rows) {
      console.log(`  ${r.hash.slice(0, 16)}… (when=${r.created_at})`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('마이그레이션 실패:', error);
  process.exit(1);
});
