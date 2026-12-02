# 로컬 실행 가이드

> 맥/윈도우 × 로컬/Docker 상세 절차는 [실행 가이드](../실행-가이드.md) 를 참고하세요.

> 갱신: 2026-11-29 · macOS(Apple Silicon)에서 검증. 비밀값은 `.env`/셸 환경변수로만 주입하고 커밋하지 않는다.

## 준비물

Docker Desktop, Node ≥ 22.11, Python 3.12, Xcode(iOS) 또는 Android SDK(Android), 실기기는 PC 와 같은 Wi-Fi.

## 1) 전체 스택(Docker Compose) — 가장 간단

```bash
cd deploy
cp .env.example .env     # 값을 채운다. AUTH_MOBILE_PASSWORD_HASH 는 아래 참고
docker compose --env-file .env -f docker-compose.yml -f docker-compose.edge.yml up -d --build
docker exec gnuspace-backend node dist/database/migrate.js   # 최초 1회 스키마 적용
curl http://127.0.0.1:9688/actuator/health                   # {"status":"UP"}
```

- 필수 변수: `POSTGRES_PASSWORD`, `JWT_SECRET`(32바이트↑), `AUTH_MOBILE_PASSWORD_HASH`. 선택: `OPENAI_API_KEY`, `INTERNAL_API_KEY`.
- **해시 값은 작은따옴표로 감싼다** — compose 가 `$` 를 치환해 해시가 깨진다: `AUTH_MOBILE_PASSWORD_HASH='$2b$10$...'`.
- 해시 생성: `cd backend-nestjs && node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" '<비밀번호>'`
- 엣지 nginx 는 `127.0.0.1:9688` 만 연다. 모든 포트는 loopback 바인드.
- 기존 데이터 적재: `scripts/migrate-sqlite-to-pg`(레거시 SQLite → PG). 데이터가 이미 있는 DB 에는 실행하지 않는다.

## 2) 서비스별 개발 모드

```bash
# 백엔드 (PostgreSQL 이 떠 있어야 한다)
cd backend-nestjs && npm ci && npm run db:migrate && npm run start:dev    # :8080
# AI
cd ai-service && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
uvicorn app.main:app --port 8003
```

환경변수 키는 `docs/architecture/BACKEND-ARCHITECTURE.md` 참고.

## 3) 모바일

```bash
cd mobile && npm ci && (cd ios && bundle exec pod install)
npx react-native start                      # Metro :8081
npx react-native run-ios --simulator "iPhone 17 Pro"
```

- `mobile/.env`: `API_BASE_URL`(AI 도 같은 서버), `GOOGLE_MAPS_API_KEY`(Android 지도). **실기기는 `localhost` 가 아니라 PC 의 LAN IP** 를 쓰고, 백엔드가 LAN 에서 접근 가능해야 한다(compose 기본은 `127.0.0.1` 바인드).
- iOS 시뮬레이터 기본 `127.0.0.1:8080`, Android 에뮬레이터 `10.0.2.2:8080`.
- 시뮬레이터에는 카메라·모션 센서가 없다 → AR 은 실기기에서만 확인할 수 있다.

## 4) 스모크

`scripts/local-smoke.sh` — 백엔드 API, NestJS 경유 AI(RAG/Vision), 로그인을 점검한다. `API_BASE`, `AI_BASE`(FastAPI 직접 health) 로 주소를 바꾼다.
