# 기술 스택 (실제 설치 버전 기준)

> 갱신: 2026-11-29 · `package.json`/`requirements.txt`/Dockerfile/CI 에서 확인한 값. 목표 버전이 아니라 **현재 사용 중인 버전**이다.

| 영역 | 기술 | 버전 | 비고 |
|---|---|---|---|
| Mobile | React Native / React | 0.86.0 / 19.2.3 | Bare RN, Expo 아님 |
| | React Navigation | 7.x | |
| | TanStack Query / Zustand / Axios | 5.x / 5.x / 1.x | |
| | Uniwind / Tailwind CSS | 1.14 / 4.3 | 무료 기능만. NativeWind·Tailwind 3 제거 |
| | react-native-maps / Vision Camera | 1.29 / 5.1 | |
| Core API | NestJS + Fastify | 11.x | v12 는 ESM 전용이라 보류 |
| | Drizzle ORM + `pg` | 0.45.4 | PostGIS 는 `sql` 템플릿 + 전용 Repository |
| | Node | ≥ 22.11 | |
| AI | FastAPI / Python | ≥0.115 / 3.12 | `openai`, `asyncpg`, `pydantic` v2 |
| DB | PostgreSQL 17 + PostGIS 3.7 + pgvector | postgis/postgis:17-3.7 + apt `postgresql-17-pgvector` | `17-3.5` 이미지에는 pgvector 가 **없다** |
| Legacy | Spring Boot (Java 21) | — | 롤백 경로. 기능 동등성 수용 전까지 보존 |
| CI/CD | GitHub Actions, Docker Compose, nginx | | |

## 도입하지 않은 것

Redis/BullMQ(비동기 요구 없음), gRPC, Prisma/TypeORM, Expo, `ky`/`react-native-sse`(XHR 로 충분), Zod(DTO 는 class-validator).

## 알려진 공백

- `mobile`: `@react-native/jest-preset` 미설치 → `npm test` 불가(`npm run test:logic` 사용).
- `postgis/postgis` 이미지는 arm64 매니페스트가 없어 compose 에서 `platform: linux/amd64` 로 고정(Apple Silicon 에서는 에뮬레이션).
