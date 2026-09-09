# GNU-SPACE

2018년 졸업작품 **GNUMap2(경상대MAP)** 를 AI·공간 기술 기반 **GNU-SPACE** 플랫폼으로 전면 리팩토링한 프로젝트입니다.

## 스택

| 영역 | 기술 |
|------|------|
| Mobile | Bare React Native, TypeScript |
| Backend | Spring Boot 3.5, Java 21, JWT, Flyway |
| DB | PostgreSQL 17, PostGIS, pgvector |
| AI | FastAPI, OpenAI RAG/Vision |

## 구조

```
gnu-space/
├── backend/          # Spring Boot REST API
├── mobile/           # React Native 앱 (GNU-SPACE)
├── ai-service/       # FastAPI AI Gateway
├── docs/             # 설계·실행 문서
├── scripts/          # SQLite → PostgreSQL, RAG 시드
└── deploy/           # Docker (배포 단계 — 나중에)
```

## 빠른 시작 (Docker 없이)

상세: [docs/실행-가이드.md](docs/실행-가이드.md)

```bash
# 1. PostgreSQL 로컬 설치 후 DB 생성 (PostGIS + pgvector)
# 2. 데이터 마이그레이션
cd scripts/migrate-sqlite-to-pg && pip install -r requirements.txt
python migrate.py

# 3. Backend
./gradlew :backend:bootRun

# 4. AI Service
cd ai-service && uvicorn app.main:app --reload --port 8000

# 5. Mobile
cd mobile && npm install && npm run android
```

## Legacy

2018 Android 앱 스냅샷: [`docs/legacy/`](docs/legacy/)

## 문서

- [기술 스택](docs/기술스택.md)
- [실행 가이드](docs/실행-가이드.md)
- [배포 · 네트워크](docs/배포.md)
- [기능목록](docs/기능목록.md)
- [데이터 마이그레이션](docs/데이터-마이그레이션.md)
- [아키텍처](docs/아키텍처.md)
