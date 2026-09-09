# GNU-SPACE 배포 (Docker Compose prod)

로컬 개발은 [docs/실행-가이드.md](../docs/실행-가이드.md)를 사용하고,  
**서버 배포·통합 스모크**만 이 폴더를 사용합니다.

## 컨테이너 (4 + optional)

| 서비스 | 이미지/빌드 | 포트 | 역할 |
|--------|-------------|------|------|
| `postgres` | postgis/postgis:17-3.5 | 5432 (내부) | PostGIS + pgvector |
| `backend` | Temurin 21 multi-stage | 8080 (내부) | Spring Boot API |
| `ai-service` | python:3.12-slim | 8000 (내부) | FastAPI RAG/Vision |
| `nginx` | nginx:1.27-alpine | **80** (외부) | `/api`, `/ai` 프록시 |

앱(React Native)은 컨테이너에 넣지 않습니다. APK/IPA는 CI에서 별도 빌드합니다.

## 사전 준비

```bash
# .env (deploy/.env) — git 커밋 금지
cp .env.example .env
# JWT_SECRET, OPENAI_API_KEY, DB 비밀번호 설정
```

## 실행

```bash
cd deploy
docker compose --env-file .env up -d --build
```

헬스:

- API: `http://<서버>:80/api/v1/buildings` (nginx)
- Swagger: `http://<서버>:80/swagger-ui`
- AI: `http://<서버>:80/ai/health`

데이터 적재 (호스트에서 DB 포트 오픈 시에만):

```bash
cd ../scripts/migrate-sqlite-to-pg
python migrate.py --dsn "postgresql://gnuspace:<pw>@localhost:5432/gnu_space"
```

## 네트워크 접근 (앱 vs 개발자)

| 대상 | 방법 | 필요 여부 |
|------|------|-----------|
| **모바일 사용자** | 공인 HTTPS / 스토어 앱 → API 도메인 | 필수 (배포 시) |
| **개발자 SSH·DB** | Tailscale (선택) | **운영 필수는 아님** |
| **단기 웹 데모** | Cloudflare Quick Tunnel | 웹용 — **앱에 불필요** |

Tailscale은 “인터넷에 폰으로 API를 공개”하는 용도가 아니라,  
개발 PC·노트북에서 **집/카페 → 서버 내부망**으로 SSH·DB·Swagger를 볼 때 쓰는 VPN입니다.  
앱 스토어 배포와는 별개이므로 **당장 없어도 API/모바일 개발은 가능**합니다.

## GitHub Actions

`.github/workflows/deploy.yml` — `master` push 시 self-hosted runner에서 `docker compose` 배포 (선택).

상세: [docs/배포.md](../docs/배포.md)
