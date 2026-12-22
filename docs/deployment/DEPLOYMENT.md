# 배포

> 갱신: 2026-12-22 · 확인 가능한 것과 아직 실행하지 않은 것을 구분한다.

## 구성

호스트 nginx(`deploy/infra/nginx-gnuspace.conf`, TLS 는 certbot) → `127.0.0.1:9680`(NestJS) / `9780`(FastAPI, **외부 비공개**). Compose(`deploy/docker-compose.yml`): `postgres`(PostGIS+pgvector 직접 빌드), `backend`(NestJS), `ai-service`. 모든 포트는 loopback.

## 필수 시크릿(GitHub Actions)

`DEPLOY_JWT_SECRET`, `DEPLOY_DB_PASSWORD`, `DEPLOY_MOBILE_PASSWORD_HASH`(BCrypt, 없으면 배포 실패). 선택: `OPENAI_API_KEY`, `INTERNAL_API_KEY`. 워크플로가 `.env` 를 만들 때 해시를 작은따옴표로 감싼다.

## 첫 배포 준비 — 사용자가 할 일(순서대로)

값은 GitHub·OpenAI 화면과 서버 터미널에만 입력한다. 채팅·이슈·커밋에 붙이지 않는다.

1. **OpenAI 키.** 전용 프로젝트를 만들고 월 지출 한도를 건다(Project settings → Limits → Edit spend limit, **Enforce a hard limit** 켜기). 그 다음 그 프로젝트에서 키를 만든다.
2. **저장소 공개 범위 결정.** 이 저장소는 공개다. 공개 저장소에 self-hosted 러너를 붙이면 포크 PR 이 워크플로를 고쳐 서버에서 코드를 실행하려 할 수 있다. 저장소를 비공개로 바꾸는 것을 권한다. 공개를 유지하려면 러너 등록 **전에** Settings → Actions → General 의 포크 PR 승인 정책을 모든 외부 기여자로 올리고, 모르는 PR 의 실행을 승인하지 않는다.
3. **시크릿.** Settings → Secrets and variables → Actions → **Secrets**:

   | 이름 | 필수 | 값 만드는 법(서버·PC 터미널) |
   |---|---|---|
   | `DEPLOY_DB_PASSWORD` | 예 | `openssl rand -hex 24`. DB 볼륨을 처음 만들 때만 적용된다 — 나중에 시크릿만 바꾸면 접속이 깨진다 |
   | `DEPLOY_JWT_SECRET` | 예 | `openssl rand -hex 32` |
   | `DEPLOY_MOBILE_PASSWORD_HASH` | 예 | 아래 명령. 따옴표 없이 해시만 넣는다 |
   | `OPENAI_API_KEY` | AI 검색에 필요 | 1번에서 만든 키 |
   | `INTERNAL_API_KEY` | 아니오 | `/embeddings/sync` 를 쓸 때만. 재적재 스크립트에는 필요 없다 |

   ```bash
   cd backend-nestjs && npm ci
   read -rs PW && PW="$PW" node -e "console.log(require('bcryptjs').hashSync(process.env.PW, 10))"; unset PW
   ```
4. **서버.** x86_64 Linux 에 Docker Engine 과 Compose 플러그인을 설치하고, 러너를 실행할 계정이 `docker` 를 쓸 수 있게 한다.
5. **러너.** Settings → Actions → Runners → New self-hosted runner 의 명령을 서버에서 실행한다. 라벨에 `gnu-space` 를 추가한다(`self-hosted`, `linux` 는 자동). 서비스로 등록해 재부팅 후에도 뜨게 한다.
6. **첫 배포(수동).** Actions → Deploy (self-hosted) → Run workflow. main 푸시로는 배포되지 않는다.
7. **DB 준비.** 새 DB 는 비어 있다. 저장소 루트에서 한 번만 실행한다. `migrate.py` 는 기존 건물 데이터를 지우고 다시 넣으므로 **데이터가 있는 DB 에는 실행하지 않는다.**

   ```bash
   docker exec gnuspace-backend node dist/database/migrate.js
   cd scripts/migrate-sqlite-to-pg && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
   read -rs PGPASSWORD && export PGPASSWORD
   .venv/bin/python migrate.py --dsn "postgresql://gnuspace@127.0.0.1:55932/gnu_space"; unset PGPASSWORD
   cd ../..
   for f in backend-nestjs/src/database/seeds/*.sql; do docker exec -i gnuspace-postgres psql -v ON_ERROR_STOP=1 -U gnuspace -d gnu_space < "$f"; done
   ```
8. **AI 문서 재적재.** [AI-ARCHITECTURE.md](../architecture/AI-ARCHITECTURE.md#문서-재적재-scriptsseed-ragseedpy) 의 dry-run → 실행.
9. **공개.** 도메인 DNS, `deploy/infra/nginx-gnuspace.conf` 의 `server_name`, certbot 을 설정한다.
10. **자동 배포(선택).** 여기까지 확인한 뒤 같은 화면의 **Variables** 에 `DEPLOY_AUTO=true` 를 추가하면 main 푸시마다 배포된다.

## 흐름과 현재 상태

| 단계 | 상태 |
|---|---|
| `backend-nestjs-ci.yml`(build · e2e · migration-smoke) | GitHub Actions 에서 성공 확인 |
| `ai-service-ci.yml`, `backend-ci.yml`(Spring 롤백용) | 성공 확인 |
| `mobile-android.yml` | 성공 확인(최근 main, 2026-12-03) |
| `deploy.yml`(self-hosted 러너) | **배포된 적 없음** — main 푸시로 8번 대기열에 올랐으나 모두 취소됨(2026-12-22 확인). 2026-11-29 기준 러너 0개·`DEPLOY_*` 시크릿 없음. 이제 수동 실행이 기본이고 `DEPLOY_AUTO=true` 일 때만 자동 |

## 주의

- 마이그레이션은 컨테이너 기동에 포함되지 않는다. 배포 후 `node dist/database/migrate.js` 를 실행한다(운영 DB 변경은 사전 승인).
- 컨테이너형 nginx(`deploy/docker/nginx/default.conf`)는 Docker DNS(`resolver 127.0.0.11`)로 `backend` 를 요청 시점에 다시 해석한다. 이전에는 시작 시 IP 를 캐시해 backend 재생성 후 502 가 났다(2026-11-29 실제 발생). 수정 후 backend 의 IP 가 바뀐 상태(172.22.0.3→.6)에서 nginx 재시작 없이 200 복구를 확인했다. 호스트 nginx 는 `127.0.0.1` 고정 포트라 해당 없음.
- 롤백: `deploy/docker-compose.yml` 의 backend `dockerfile` 을 `backend/Dockerfile`(Spring)로 되돌린다. Spring 과 NestJS 를 **동시에** 띄우지 않는다.
- 스트리밍 경로는 nginx 에서 `proxy_buffering off`(`/api/v1/ai/search/rag/stream`). 새 프록시/CDN 을 앞에 두면 같은 설정이 필요하다.
