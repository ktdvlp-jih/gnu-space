# GNU-SPACE 배포 (Docker Compose prod)

로컬 앱 개발은 [docs/실행-가이드.md](../docs/실행-가이드.md) (Docker 없이).  
**서버·통합 Compose**만 이 폴더. 인프라 정본: [docs/인프라-구성.md](../docs/인프라-구성.md)

ggury 웹 인프라를 인용: **컨테이너는 `127.0.0.1`만 바인드**, TLS·공개는 **호스트 nginx**.

## 컨테이너 (3)

| 서비스 | 이미지/빌드 | 호스트 바인드 | 역할 |
|--------|-------------|---------------|------|
| `postgres` | `docker/postgres/Dockerfile` (postgis 17-3.7 + pgvector) | `127.0.0.1:55932→5432` | PostGIS + pgvector |
| `backend` | `backend-nestjs/Dockerfile` (Node 22, 비root) | `127.0.0.1:9680→8080` | NestJS API (Spring 은 롤백용) |
| `ai-service` | python:3.12-slim (비root) | `127.0.0.1:9780→8000` | FastAPI RAG/Vision — 내부 전용 |

앱(React Native)은 컨테이너에 넣지 않는다. APK/IPA는 CI에서 별도 빌드.

호스트 nginx 예시: [`infra/nginx-gnuspace.conf`](./infra/nginx-gnuspace.conf)  
(선택) Compose 안 엣지 nginx 스모크: `docker-compose.edge.yml` → `127.0.0.1:9688`

## 사전 준비

```bash
cp .env.example .env
# JWT_SECRET, POSTGRES_PASSWORD, AUTH_MOBILE_PASSWORD_HASH(필수, 작은따옴표로 감쌀 것), OPENAI_API_KEY(선택) 수정
# 자세한 절차: docs/development/LOCAL-SETUP.md · docs/deployment/DEPLOYMENT.md
```

## 실행

```bash
cd deploy
docker compose --env-file .env up -d --build
```

헬스 (서버 로컬):

| 항목 | URL |
|------|-----|
| API | http://127.0.0.1:9680/actuator/health |
| Swagger | http://127.0.0.1:9680/swagger-ui |
| AI | http://127.0.0.1:9780/health |

운영에서는 호스트 nginx 뒤:

- `https://api.<도메인>/api/v1/buildings`
- `https://api.<도메인>/api/v1/ai/search/rag` (POST — NestJS 가 내부 FastAPI 를 호출. `/ai/` 는 더 이상 공개되지 않음)

데이터 적재:

```bash
cd ../scripts/migrate-sqlite-to-pg
python migrate.py --dsn "postgresql://gnuspace:<pw>@127.0.0.1:55932/gnu_space"
```

## 네트워크 접근

| 대상 | 방법 | 필요 여부 |
|------|------|-----------|
| **모바일 사용자** | 공인 HTTPS → API 도메인 | 배포 시 필수 |
| **개발자 SSH·DB** | Tailscale (선택) | 운영 필수 아님 |
| **단기 웹 데모** | Cloudflare Quick Tunnel | **앱에 불필요** |

## GitHub Actions

`.github/workflows/deploy.yml` — self-hosted에서 `docker compose` (선택).

상세: [docs/인프라-구성.md](../docs/인프라-구성.md) · [docs/배포.md](../docs/배포.md)
