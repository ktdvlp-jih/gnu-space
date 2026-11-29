# 배포

> 갱신: 2026-11-29 · 확인 가능한 것과 아직 실행하지 않은 것을 구분한다.

## 구성

호스트 nginx(`deploy/infra/nginx-gnuspace.conf`, TLS 는 certbot) → `127.0.0.1:9680`(NestJS) / `9780`(FastAPI, **외부 비공개**). Compose(`deploy/docker-compose.yml`): `postgres`(PostGIS+pgvector 직접 빌드), `backend`(NestJS), `ai-service`. 모든 포트는 loopback.

## 필수 시크릿(GitHub Actions)

`DEPLOY_JWT_SECRET`, `DEPLOY_DB_PASSWORD`, `DEPLOY_MOBILE_PASSWORD_HASH`(BCrypt, 없으면 배포 실패). 선택: `OPENAI_API_KEY`, `INTERNAL_API_KEY`. 워크플로가 `.env` 를 만들 때 해시를 작은따옴표로 감싼다.

## 흐름과 현재 상태

| 단계 | 상태 |
|---|---|
| `backend-nestjs-ci.yml`(build · e2e · migration-smoke) | GitHub Actions 에서 성공 확인 |
| `ai-service-ci.yml`, `backend-ci.yml`(Spring 롤백용) | 성공 확인 |
| `mobile-android.yml` | 직전 확인 시 진행 중이었음 — **결과 미확인** |
| `deploy.yml`(self-hosted 러너) | **미실행** — 러너 0개, `DEPLOY_*` 시크릿 미설정 |

## 주의

- 마이그레이션은 컨테이너 기동에 포함되지 않는다. 배포 후 `node dist/database/migrate.js` 를 실행한다(운영 DB 변경은 사전 승인).
- 컨테이너형 nginx(`deploy/docker/nginx/default.conf`)는 Docker DNS(`resolver 127.0.0.11`)로 `backend` 를 요청 시점에 다시 해석한다. 이전에는 시작 시 IP 를 캐시해 backend 재생성 후 502 가 났다(2026-11-29 실제 발생). 수정 후 backend 의 IP 가 바뀐 상태(172.22.0.3→.6)에서 nginx 재시작 없이 200 복구를 확인했다. 호스트 nginx 는 `127.0.0.1` 고정 포트라 해당 없음.
- 롤백: `deploy/docker-compose.yml` 의 backend `dockerfile` 을 `backend/Dockerfile`(Spring)로 되돌린다. Spring 과 NestJS 를 **동시에** 띄우지 않는다.
- 스트리밍 경로는 nginx 에서 `proxy_buffering off`(`/api/v1/ai/search/rag/stream`). 새 프록시/CDN 을 앞에 두면 같은 설정이 필요하다.
