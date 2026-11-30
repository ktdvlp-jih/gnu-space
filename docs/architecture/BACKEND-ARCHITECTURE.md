# Backend (NestJS) 아키텍처

> 갱신: 2026-11-29 · 버전: NestJS **11**(CommonJS), Fastify 어댑터, Drizzle 0.45 + `pg`, Node ≥ 22.11.
> NestJS 12 는 ESM 전용이라 **의도적으로 올리지 않았다**.

## 모듈

| 모듈 | 경로 | 내용 |
|---|---|---|
| Auth | `modules/auth` | `POST /api/v1/auth/login`(JWT HS256, 24h). 기본 차단 Guard + `@Public()`(건물 조회·로그인·헬스만 공개). **AI 엔드포인트는 로그인 필요** |
| Buildings | `modules/buildings` | 목록·검색·상세·층별 지도 컨트롤러(`/api/v1/buildings/**`), Service/Repository |
| Spatial | `modules/spatial` | PostGIS `ST_DWithin`(필터) + `ST_Distance(...,false)`(구면 거리, 단위 m) 전용 Repository |
| Floors | `modules/floors` | 층별 지도 |
| AI | `modules/ai` | FastAPI 중계: `AiClient`(timeout·request-id·오류 매핑) + `AiController`(JSON 2종 + SSE 1종) |
| Health | `modules/health` | `/actuator/health`(생존, Spring 계약 유지), `/ready`(DB 도달) |

## 공통 정책

- Pipe/Filter/Guard 는 `AppModule` 프로바이더(`APP_PIPE/APP_FILTER/APP_GUARD`)로 등록한다 — e2e 앱이 `main.ts` 를 거치지 않기 때문.
- 오류 본문은 Spring 과 같은 `{status, error, message}`(`AllExceptionsFilter`).
- 설정은 `config/configuration.ts` 한 곳에서만 `process.env` 를 읽는다. 운영(`NODE_ENV=production`)은 `AUTH_MOBILE_PASSWORD_HASH`(BCrypt) 필수, JWT 비밀키 32바이트 이상.
- DTO 검증은 `class-validator` + `class-transformer`(Zod 병행 도입 금지).
- AI 호출: 자동 재시도 없음(비용 중복), DB 트랜잭션 안에서 호출하지 않음.

## 환경변수(키 이름만)

`SERVER_PORT, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, JWT_SECRET, JWT_EXPIRATION_MS, AUTH_MOBILE_USERNAME, AUTH_MOBILE_PASSWORD_HASH, AI_SERVICE_URL, INTERNAL_API_KEY, AI_TIMEOUT_MS, AI_STREAM_TIMEOUT_MS`. Spring 과 같은 키를 유지해 compose·CI 가 그대로 동작한다.

## DB/마이그레이션

`0000_baseline.sql`(전부 `IF NOT EXISTS`) — 기존 데이터를 건드리지 않는다. 적용: `npm run db:migrate`(개발) / `npm run db:migrate:prod`(빌드 산출물). 자동 마이그레이션은 컨테이너 기동에 포함되어 있지 않다.

## 검증 현황

단위 33건, e2e(DB 필요) 24건 + AI 프록시 13건 **[확인]**. 기존 API 22개 계약 동등성은 `baseline/compare.py` 로 비교(승인된 편차 5건은 `deviations.json`).
