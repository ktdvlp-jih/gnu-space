# 시스템 아키텍처

> 갱신: 2026-11-29 · 코드·설정을 읽어 작성했다. 표기: **[확인]** 실행/소스로 검증 · **[미확인]** · **[미구현]**
> Spring Boot 는 **legacy(롤백용)**, NestJS 가 **현재(target)** 코어 API 다.

```
React Native 앱
   │ HTTPS  /api/v1/*   (REST: Axios · AI 스트림: XHR SSE)
   ▼
nginx (호스트 정본: deploy/infra/nginx-gnuspace.conf · 컨테이너 스모크: deploy/docker/nginx/default.conf)
   ▼
NestJS + Fastify  ── 외부 API 단일 진입점(BFF) ──────────┐
   │ Drizzle + pg                                      │ 내부 HTTP (timeout·X-Request-Id·내부 키)
   ▼                                                   ▼
PostgreSQL 17 (PostGIS + pgvector)                FastAPI (RAG · Vision · Embedding)
                                                       │ asyncpg(읽기 + campus_document 쓰기)
                                                       ▼ OpenAI
```

## 책임 경계

| 구성요소 | 책임 | 하지 않는 것 |
|---|---|---|
| React Native | UI, 지도·카메라·센서 | 서버 도메인 규칙, FastAPI 직접 호출(Phase 8 이후 불가) |
| NestJS | 인증, 건물·검색·주변·층별 지도 API, AI 중계 | AI 모델 호출 |
| FastAPI | RAG·Vision·Embedding | 일반 CRUD, 외부 공개 |
| PostgreSQL | 데이터 정본 | — |
| nginx | TLS(호스트), 속도 제한, 버퍼링 제어, 내부 서비스 비공개 | — |

## 데이터 소유권

- `campus`, `building`, `building_alias`, `department`, `floor_map`: NestJS 가 읽는다(현재 전 API 조회 전용).
- `campus_document`(pgvector): **FastAPI 가 쓴다**(`/embeddings/sync` 또는 `scripts/seed-rag/seed.py`). NestJS 는 스키마만 안다.
- 마이그레이션 소유권: **Drizzle**(`backend-nestjs/src/database/migrations`). Flyway 이력은 보존(Spring 롤백용). **Spring 과 NestJS 를 동시에 기동하지 않는다.**

## 외부 계약(모바일이 쓰는 경로)

`/api/v1/auth/login`, `/api/v1/buildings[/search|/nearby|/{id}|/{id}/floors]`, `/api/v1/ai/search/rag`, `/api/v1/ai/search/rag/stream`, `/api/v1/ai/vision/building`, `/actuator/health`, `/swagger-ui`, `/api-docs`. 기존 Spring 계약과의 비교는 `docs/migration/API-INVENTORY.md` 와 `docs/migration/baseline/` 참고.

## 관련 문서

[BACKEND](BACKEND-ARCHITECTURE.md) · [AI](AI-ARCHITECTURE.md) · [MOBILE](MOBILE-ARCHITECTURE.md) · [STREAMING](STREAMING-ARCHITECTURE.md) · [CAMERA-AR](CAMERA-AR-LIFECYCLE.md) · [INDOOR](INDOOR-USAGE.md) · [FLOOR-PLAN](FLOOR-PLAN.md) · [SECURITY](../development/SECURITY.md) · [MIGRATION-PLAN](../migration/MIGRATION-PLAN.md)
