# GNU-SPACE 보안 기준

> 작성: 2026-11-29 · 적용 범위: NestJS 코어 API, FastAPI AI 서비스, Docker Compose, nginx
> 이 기준은 추측이 아니라 **실제 점검에서 확인된 공백**에서 도출했고, 각 항목은 실제 컨테이너·nginx를 띄워 검증했다.
> 표기: **[확인]** 실제 실행으로 검증 · **[미확인]** 검증 못 함

관련: [MIGRATION-PLAN.md §13](../migration/MIGRATION-PLAN.md) · [API-INVENTORY.md](../migration/API-INVENTORY.md)

---

## 1. 원칙

1. **기본은 닫는다(fail-closed).** 설정이 빠지면 허용이 아니라 거부·비활성이다.
2. **비밀값은 코드·이미지·이력에 넣지 않는다.** 환경변수로만 주입하고, 예시 파일에는 키 이름만 둔다.
3. **최소 권한.** 프로세스는 비권한 사용자로, 컨테이너는 필요한 capability만 갖는다.
4. **방어는 겹쳐서 건다.** 앱 인증 + 네트워크 차단처럼 한 층이 뚫려도 다음 층이 막는다.
5. **규정은 검증된 것만 쓴다.** 규정이 서비스를 죽이면 규정이 아니라 사고다.

## 2. 인증·비밀값

| 규정 | 근거 | 검증 |
|---|---|---|
| 운영(`NODE_ENV=production`)은 `AUTH_MOBILE_PASSWORD_HASH`(BCrypt) **필수** — 없으면 부팅 실패 | 해시가 비면 개발용 `mobile/mobile123`이 운영에서 통한다 | 운영+유효 해시에서 `mobile123` 401, 올바른 비밀번호 200 **[확인]** |
| 해시 형식 검사(`$2a/$2b/$2y$`, 60자) — 모든 환경 | docker compose가 `.env`의 `$`를 변수 치환해 해시를 훼손한다 | 따옴표 없는 `.env`는 60→48자로 훼손, 컨테이너 기동 거부(`exit=1`) **[확인]** |
| `.env`의 해시는 **작은따옴표**로 감싼다: `AUTH_MOBILE_PASSWORD_HASH='$2b$10$...'` | 위와 같음 | 작은따옴표·`deploy.yml`이 만드는 `.env` 모두 해시 보존 **[확인]** |
| `JWT_SECRET`은 32바이트 이상 — 부족하면 부팅 실패 | HS256 최소 키 길이. 길이를 해시·패딩으로 맞추지 않는다 | 단위 테스트 **[확인]** |
| `/embeddings/sync`는 `X-Internal-Api-Key` 필요, `INTERNAL_API_KEY` 미설정이면 503 | CORS 전체 허용 + 외부 공개 상태에서 누구나 문서 삽입·OpenAI 비용 유발 가능했다 | 키 없음 401 / 설정 안 됨 503 **[확인]** |
| 키 비교는 `secrets.compare_digest` | 타이밍 공격 방지 | 코드 **[확인]** |
| OpenAI 키가 없으면 **임베딩 쓰기를 거부**(`/embeddings/sync` 503, `seed.py` 중단) — 읽기 폴백은 유지 | 키 없이 영벡터가 저장되면 유사도 검색이 오염된다. 실측: `campus_document` 58건 전부 영벡터였다 | 거부 시 DB 58→58 무변경 **[확인]** |

**해시 생성** (값은 터미널에만 남기고 공유하지 않는다):

```bash
cd backend-nestjs && node -e "console.log(require('bcryptjs').hashSync(process.argv[1], 10))" '<비밀번호>'
```

**필수 배포 시크릿:** `DEPLOY_JWT_SECRET`, `DEPLOY_DB_PASSWORD`, `DEPLOY_MOBILE_PASSWORD_HASH`. 선택: `OPENAI_API_KEY`, `INTERNAL_API_KEY`(없으면 해당 기능 비활성).

## 3. 컨테이너

| 규정 | 근거 | 검증 |
|---|---|---|
| 앱 컨테이너는 **root로 실행하지 않는다** | 탈출·파일 쓰기 시 영향 최소화. 점검 시 ai-service만 root였다 | backend uid 1000, ai-service uid 10001 **[확인]** |
| `security_opt: no-new-privileges:true` | 권한 상승 차단 | 컨테이너 내부 `NoNewPrivs=1` **[확인]** |
| `cap_drop: [ALL]` | Linux capability 전부 제거(이 앱들은 필요 없음) | `CapEff=0000000000000000`, 하드닝 후에도 `healthy`·API 동작 **[확인]** |
| 모든 호스트 포트는 `127.0.0.1`에만 바인드 | 외부 직접 접근 차단, 공개는 nginx만 | compose 점검 — `0.0.0.0` 바인드 0건 **[확인]** |
| 이미지는 태그 고정 | 재현성·공급망 | 점검 **[확인]** |
| 비밀값은 이미지 레이어에 넣지 않는다 | 이미지 유출 = 비밀 유출 | Dockerfile에 `ENV`로 비밀 없음 **[확인]** |

**예외 — postgres는 `cap_drop`을 적용하지 않는다.** 공식 이미지가 시작 시 데이터 디렉터리 `chown`·`gosu`를 쓰므로 capability를 모두 빼면 기동이 깨진다. 외부 포트는 `127.0.0.1`에만 열려 있다.

## 4. nginx (공개 경로)

| 규정 | 설정 | 검증 |
|---|---|---|
| 로그인 무차별 대입 방어 | `/api/v1/auth/login` IP당 **5회/분**, burst 5, 초과 시 **429** | 연속 12회 → 6회 통과 후 429 **[확인]** |
| 비용 유발 경로 제한 | `/api/v1/ai/` IP당 30회/분, burst 10 | 14연속 호출 → 8회 통과 후 429 **[확인]** (Phase 8) |
| FastAPI 비공개 | nginx 에서 `/ai/` 프록시 제거 — 외부는 `/api/v1/ai/*`(NestJS)만. FastAPI CORS 제거 | `/ai/search/rag` → 404 **[확인]** (Phase 8) |
| 버전 노출 제거 | `server_tokens off` | `Server: nginx`(버전 없음) **[확인]** |
| 기본 보안 헤더 | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` | 응답 헤더 **[확인]** |
| 속도 제한이 다른 API에 번지지 않는다 | 정확 일치(`=`) location에만 적용 | 목록 12회 전부 200 **[확인]** |

두 파일에 동일하게 적용했다: `deploy/docker/nginx/default.conf`(컨테이너), `deploy/infra/nginx-gnuspace.conf`(호스트 정본). 둘 다 `nginx -t` 통과 **[확인]**.

**주의 — 정확 일치 location은 `/api/`의 프록시 설정을 상속하지 않는다.** 로그인 location에 프록시 헤더를 다시 명시한 이유다. 새 정확 일치 location을 추가할 때 같은 점을 확인한다.

## 5. 이번 점검에서 의도적으로 하지 않은 것

| 항목 | 이유 |
|---|---|
| CORS 제한 | 모바일 앱은 네이티브 HTTP라 CORS가 무관하다. 기존 Spring에도 없었다(NestJS는 `enableCors()`를 호출하지 않는다) |
| Refresh Token·권한 체계 | 기존 구현에 없었고 요구되지 않았다. 추측해 추가하지 않는다 |
| `read_only` 루트 파일시스템 | 앱별 쓰기 경로(임시 파일, 캐시) 조사가 선행돼야 한다. 검증 없이 켜면 서비스가 깨질 수 있다 |
| 이미지 취약점 스캔 | 도구 미설치 **[미확인]** |
| TLS | 호스트 nginx + certbot 담당(`deploy/infra`). 인증서 없이 로컬 검증 불가 **[미확인]** |

## 6. 알려진 한계 (정직하게)

- **로그인 속도 제한은 IP 기준이다.** 대형 NAT(캠퍼스 공용 IP) 뒤의 정상 사용자가 서로 영향을 줄 수 있다. 모바일 로그인은 드물어 현재는 허용 가능하나, 문제가 되면 계정(username) 기준 제한을 앱 레벨에 추가해야 한다.
- **AI 엔드포인트는 로그인이 필요하다**(2026-11-30). 다만 계정이 사용자별이 아니라 **공용 모바일 계정 1개**(`AUTH_MOBILE_USERNAME`/해시)라서, 비밀번호를 아는 사람이면 누구나 쓸 수 있다. 토큰이 있어도 호출량은 nginx 속도 제한(30r/m)에 의존하므로, **OpenAI 키를 넣기 전에 OpenAI 대시보드에서 월 사용 한도를 걸고 일일 총량 제한 도입을 검토**한다. 사용자별 계정·권한은 별도 과제다.
- **개발 모드(비운영)에서는 `mobile/mobile123`이 통한다.** 개발 편의를 위한 의도된 동작이며 운영에서만 차단한다.
- `.specstory` 대화 기록은 2026-11-29 이력에서 제거했다(force push). `.idea` 는 과거 이력에 남아 있다.

## 7. AI 엔드포인트 로그인 계획과 결과 (2026-11-30, 사용자 결정: 로그인 필요)

| 단계 | 내용 | 상태 |
|---|---|---|
| 1 | 백엔드: `AiController` 에서 `@Public()` 제거 → 전역 JwtAuthGuard 기본 차단 적용. Guard 가 핸들러보다 먼저라 스트림도 401 은 SSE 가 아닌 JSON | 완료 **[확인]** (e2e: 3경로 무토큰 401, 잘못된 토큰 401, 유효 토큰 통과) |
| 2 | 모바일: 로그인 폼(`LoginForm`)·세션(`auth/session.ts`). AI 탭은 토큰이 없으면 로그인 폼, 있으면 검색 화면+로그아웃 | 완료 **[확인]** (iOS 시뮬레이터 화면, 단위 테스트) |
| 3 | 스트림(XHR)에도 `Authorization` 전달, 401 이면 로그아웃해 로그인 화면으로 복귀 | 완료 **[확인]** (RN 런타임: 무토큰 401 → 로그인 성공 → 스트림 완료) |
| 4 | 스모크 스크립트에 로그인과 "무토큰 401" 점검 추가 | 완료 **[확인]** (실제 compose+nginx 전체 통과) |

**알려진 한계**
- 토큰은 **보안 저장소(iOS Keychain / Android Keystore, `react-native-keychain` 11.0.0)에 영구 저장**한다(2026-11-30 승인). 앱을 다시 켜면 만료되지 않은 토큰을 복원한다. 평문 AsyncStorage 에는 저장하지 않는다. 저장하는 것은 토큰뿐이며 비밀번호는 저장하지 않는다. iOS 는 `WHEN_UNLOCKED_THIS_DEVICE_ONLY`(잠금 해제 시에만, 백업·다른 기기로 이전 안 됨), Android 는 `allowBackup=false`. 만료·읽을 수 없는 토큰은 복원하지 않고 지운다. 로그아웃·401 은 저장소도 비운다.
- 토큰 만료(24h) 시 스트림은 401 로 로그인 화면으로 돌아가지만, 비스트림 호출(`searchRag`/`visionBuilding`)의 401 처리는 아직 화면에 연결하지 않았다(현재 화면은 스트림만 사용).
- 로그인 시도는 nginx 에서 IP 당 분당 5회로 제한된다.
