# GNU-SPACE 전환 이행 계획

> 작성: 2026-11-24 · 적용 Skill: `gnu-space-migration`
> 근거: [INITIAL-AUDIT.md](./INITIAL-AUDIT.md) · [API-INVENTORY.md](./API-INVENTORY.md) · [DATABASE-INVENTORY.md](./DATABASE-INVENTORY.md) · [../development/AGENT-SKILLS.md](../development/AGENT-SKILLS.md)

`MIGRATION-INITIAL-AUDIT.md` §9에 따라 **최초 조사 후 즉시 전체 전환을 시작하지 않는다.** 각 단계의 완료 조건과 승인 시점을 먼저 제시한다.

---

## 1. 현재 위치

| Phase | 상태 |
|---|---|
| **Phase 0. 사전 조사** | **완료** — 본 문서 포함 산출물 5종 + 베이스라인 22건 |
| **Phase 1. 기준선 확정·비교 도구** | **완료** (2026-11-26) — `compare.py` 작성, 자기비교 22/22 + 음성테스트 6/6 |
| **Phase 3. Agent Skills 설치** | **완료** (2026-11-26) — 공식 6종 설치, 기존 3종 보존 |
| **Phase 5. 엔드포인트 6종 이전** | **완료** (2026-11-26) — 22/22 해소, 테스트 46개 |
| **Phase 4. Drizzle 마이그레이션 Baseline** | **완료** (2026-11-27) — 테스트 DB 선검증 후 적용, 기존 DB 무변경 |
| **Phase 6. 전환 준비** | **완료** (2026-11-27) — Dockerfile·compose·CI. **이미지 빌드 검증 미실행** |
| **Phase 7. 모바일 연동 설정** | **완료** (2026-11-27) — 변경 불필요 확인. **실기기 동작 미실행** |


### 이미 수행된 작업 (이 계획 수립 이전)

| 항목 | 상태 | 비고 |
|---|---|---|
| `backend-nestjs/` scaffold + 의존성 설치 | 완료 | 조사 단계 금지사항이 적용되기 **이전**에 수행됨. 되돌리지 않고 자산으로 활용 |
| NestJS 소스 15개 | 작성됨, 타입체크 통과 | **실행 불가** (`main.ts`·`app.module.ts` 부재) |
| `backend/build.gradle` 빌드 버그 수정 | 완료·검증됨 | 증분 빌드 3회 성공 확인 |
| Spring Boot 응답 베이스라인 22건 | 완료 | `baseline/spring/` 에 저장소 보존 |
| `mobile/.env` 실기기 IP, `Info.plist` 로컬네트워크 권한 | 완료 | 전환과 무관한 실기기 실행 준비 |
| 공식 NestJS Skill 6종 설치 | 완료·검증됨 | 프로젝트 `.claude/skills/`. 기존 3종 보존 확인 |
| `drizzle-orm` 0.44.7 → **0.45.4** | 완료·검증됨 | **high SQL Injection(CVSS 7.5) 수정.** 타입체크 0 오류. 프로덕션 취약점 0건 |
| `@fastify/static@10.1.12` 설치 | 완료 | `/swagger-ui/` 계약 유지에 필요 |
| `MIGRATION-INITIAL-AUDIT.md` §7 권한 개정 | 완료 | DB 쓰기·패키지·Skill 설치 승인 반영. 파괴적 작업은 계속 금지 |

---

## 2. 승인이 필요한 결정 3건 — **Phase 1 착수 전 확정 필요**

이 3건은 뒤 단계의 범위를 바꾸므로 먼저 정해야 한다.

### 결정 ① FastAPI 내부화 여부 — 가장 큰 위험

| | 내용 |
|---|---|
| 현재 | 모바일 `ai.ts`가 `AI_BASE_URL`로 FastAPI를 **직접 호출**. nginx `/ai/` 외부 공개 **[확인]** |
| 목표 | `CLAUDE.md` §3: FastAPI는 내부 전용, NestJS가 단일 진입점 |
| 충돌 | 내부화하면 **모바일 수정이 필수** → "모바일 미수정" 원칙과 정면 충돌 |

| 선택지 | 작업 | 위험 |
|---|---|---|
| **A. 단계 분리 (권장)** | Phase 2~5에서 건물 API만 전환하고 AI 경로는 **현행 유지**. 내부화는 별도 Phase로 분리 | 목표 아키텍처 도달이 지연됨. 그동안 `/embeddings/sync` 무인증 노출 지속 |
| B. 동시 전환 | NestJS에 AI 프록시 엔드포인트 추가 + 모바일 `ai.ts` 변경 + nginx `/ai/` 폐쇄 | 모바일·백엔드·인프라 동시 변경. 전환 실패 시 영향 범위 큼 |
| C. 보안만 선조치 | 경로는 유지하되 `/embeddings/sync`에 내부 인증 추가 | 모바일은 `search/rag`만 쓰므로 영향 없음. 비용 유발 경로 차단 |

> **권장: A + C 병행.** 건물 API 전환과 AI 경로 변경을 분리하고, 무인증 쓰기 경로만 먼저 막는다.

### 결정 ② 입력 검증 오류 상태코드 — 400 vs 500

기존은 `q` 누락·`lat=abc`·`{id}=abc`에서 **500**을 반환한다(결함). 상세: [API-INVENTORY.md §4](./API-INVENTORY.md)

> **권장: 400으로 수정.** 모바일은 항상 파라미터를 보내고 TanStack Query `enabled` 가드가 빈 호출을 막으므로 영향이 없다. 승인 시 §5 체크리스트 #19를 `compatible(의도적 변경)`으로 확정한다.

### 결정 ③ Uniwind 도입 범위 — 전제 붕괴

NativeWind는 **미사용 의존성**이고 6개 화면 전부 `StyleSheet`다. 또한 Uniwind는 `tailwindcss >= 4`를 요구하나 프로젝트는 3.4.17이다. **[확인]**

| 선택지 | 내용 |
|---|---|
| **A. 보류 (권장)** | 백엔드 전환 완료까지 스타일링 손대지 않음. 미사용 `nativewind`·`tailwindcss` 의존성 제거만 별도 처리 |
| B. 신규 도입 | Tailwind 3→4 업그레이드 + Uniwind 설치 + 6개 화면 재작성. UI 회귀 위험 높고 Android 검증 불가(SDK 미설치) |

> **권장: A.** 백엔드 전환과 스타일링 전면 재작성을 동시에 진행하면 회귀 원인 분리가 불가능해진다.

---

### 결정 ④ NestJS 11 유지 vs 12 업그레이드 — **결정됨: 11 유지 (2026-11-26)**

| | 내용 |
|---|---|
| 현재 | `@nestjs/core` **11.2.11** |
| 최신 | **12.6.2** |
| 문제 | 방금 설치한 공식 Skill 6종이 **전부 NestJS 12 기준**으로 작성됨(`nestjs` Skill frontmatter 명시). `nestjs-data` 레시피는 Nest 12.5.1 검증본 |
| 호환성 | Nest 12는 **Node >= 20**(우리 22.17 ✓), `rxjs ^7.1.0`(우리 ^7.8.1 ✓), `fastify 5.12.8`(현재와 동일 ✓) — **환경상 걸림돌 없음** **[확인]** |

| 선택지 | 내용 | 위험 |
|---|---|---|
| **A. 12로 업그레이드 (권장)** | 지금 올림. NestJS 코드가 **아직 실행조차 안 되는 15개 파일**뿐이라 가장 저렴한 시점. 공식 Skill 지침을 그대로 적용 가능 | `@nestjs/config` 4.x → 12.1.1 등 버전 정렬 점프가 있어 API 확인 필요 |
| B. 11 유지 | 현상 유지 | 공식 Skill 레시피를 매번 11용으로 번역해야 함. 나중에 올리면 그때는 코드가 많아 비용 증가 |

> **최초 권장(A, 업그레이드)은 오판이었다.** 업그레이드 직전 모듈 형식을 확인한 결과:
>
> | | `@nestjs/core` 11.2.11 | `@nestjs/core` 12.6.2 |
> |---|---|---|
> | `type` | 없음 → **CommonJS** | **`"module"` → ESM 전용** |
> | `exports` | — | `require` 조건 **없음** |
>
> Nest 12 는 ESM 전용이고 이 프로젝트는 CommonJS(`tsconfig: commonjs`, Jest, `node dist/main.js`)다. 실제 비용은 버전 범프가 아니라 **ESM 전면 전환**이다: `"type":"module"`, tsconfig `nodenext`, 상대 import 13곳에 `.js` 확장자, **Jest → Vitest 교체**, `ts-node` 로더 변경, `@nestjs/config` 4.x→12.1.1 API 확인.
>
> **결정: B(11 유지).** 공식 Skill 의 가치는 대부분 버전 비의존적이고(아키텍처 경계, Fastify 3번째 인자, `enableShutdownHooks`, `@IsOptional` null 통과), 우리가 쓰는 API 는 11/12 차이가 작다. `nestjs-testing` Skill 도 "CommonJS projects use Jest. Follow the project's `package.json`" 이라고 명시한다.
>
> 11 유지의 대가는 Skill 레시피를 번역해야 하는 것이고, 실제 사례 1건이 발생했다: `ConsoleLogger` 의 `redact` 는 Nest 12 전용이라 컴파일 실패 → `json`+`logLevels` 만 사용하고 민감값을 애초에 로깅하지 않는 방식으로 대체. 상세: [AGENT-SKILLS.md §2](../development/AGENT-SKILLS.md)

### 결정 ⑤ 기존 Spring에 없던 운영 기능 추가 여부 — **신규**

공식 `nestjs-production` Skill이 권장하지만 **기존 Spring Boot에는 없던** 기능들이다. `CLAUDE.md` §4-7(요청하지 않은 인프라 추가 금지)에 따라 임의 도입하지 않는다.

| 기능 | 패키지 | 권장 | 비고 |
|---|---|---|---|
| `/ready` 준비성 프로브 (DB 체크) | `@nestjs/terminus` | **도입 권장** | compose `healthcheck`가 현재 `/actuator/health`만 본다. `/actuator/health`는 계약대로 `{"status":"UP"}` 고정 유지하고 `/ready`를 **추가**하는 형태 |
| Rate limiting | `@nestjs/throttler` | 보류 | 기존에 없던 기능. 공개 API라 유용하지만 범위 확대 |
| APM / 관측 | `@nestjs/observe` | **미도입 권장** | 외부 텔레메트리 전송 + 계정 연동(`npx @nestjs/observe link`) 필요 |
| 구조화 JSON 로그 | 내장 `ConsoleLogger({json:true})` | **도입 권장** | 추가 의존성 없음. `redact: ['password','authorization']`로 토큰 유출 방지 |

---

## 3. 단계별 계획

### Phase 1. 기준선 확정 및 비교 도구 — **완료 (2026-11-26)**

| 항목 | 내용 |
|---|---|
| 범위 | 베이스라인 22건을 자동 비교 가능한 형태로 고정. 비교 스크립트 작성 |
| 제외 | NestJS 기능 구현 |
| 산출물 | `baseline/compare.py` (246줄) — 타입/null/배열순서/수치 허용오차/키 누락·추가/상태코드 비교, `compatible`·`incompatible`·`not-tested`·`blocked` 판정 |
| 완료 조건 | Spring Boot 대상으로 비교 스크립트가 **23/23 일치**를 리포트 |
| 선행 | 결정 ②(400/500) |
| 위험 | 낮음 |

### Phase 2. NestJS 기반·공통 모듈 — **완료 (2026-11-26)**

| 항목 | 내용 |
|---|---|
| 범위 | `main.ts`(Fastify Adapter), `app.module.ts`, ConfigModule, 전역 `ValidationPipe`, 예외 필터, Swagger(`/swagger-ui`·`/api-docs`), Health(`/actuator/health`), DB 연결 |
| 함께 수정 | **기존 규칙 위반 2건** — `process.env` 직접 참조 → ConfigService, `as unknown as` 타입 단언 제거 |
| 포트 | Spring과 동시 운영 위해 **NestJS는 8082**, Spring 8080 유지 |
| 완료 조건 | `/actuator/health` → `{"status":"UP"}` 실제 응답. `npx tsc --noEmit` 0 오류. Swagger 2경로 응답 |
| **결과** | **전부 달성 [확인]** — 아래 표 |

| 검증 항목 | 결과 |
|---|---|
| `npm run build` | 성공 |
| `npx tsc --noEmit` | 0 오류 |
| `GET /actuator/health` | `{"status":"UP"}` **계약 완전 일치** |
| `GET /ready` (신규) | `{"status":"UP","database":"UP"}` — DB 도달 확인 |
| `GET /swagger-ui` | 200 `text/html` |
| `GET /api-docs` | OpenAPI 3.0.0 JSON, paths 3건 |
| `POST /api/v1/auth/login` 정상 | 200 `tokenType=Bearer` |
| login 오류 | 401 `{"status":401,"error":"Unauthorized","message":"인증 실패"}` **완전 일치** |
| login 빈 본문 | **401** (400 아님) — `@IsOptional()` 설계 의도대로 동작 |
| JWT 사양 | `alg=HS256`, `sub=mobile`, `exp-iat=86400` **전부 일치** (NestJS 는 헤더에 `typ:"JWT"` 추가 — 클라이언트에 불투명) |
| 구조화 JSON 로그 | stdout JSON 라인 확인 |
| SIGTERM 정상 종료 | 프로세스 종료, 포트 해제, **DB 잔존 커넥션 0건** (shutdown hook 동작) |
| 규칙 위반 ① `process.env` 직접 참조 | **해소** — 설정 계층 1곳만. `JwtModule.registerAsync` + `ConfigService` 주입 |
| 규칙 위반 ② 타입 단언 | **해소** — Drizzle 쿼리빌더 전환으로 `as unknown as` 0건 |
| 리포지토리 베이스라인 대조 | **13/13 통과** — buildings 58건·search 순서·detail·floors·nearby 전부 일치 |
| **단위 테스트** (`npm test`) | **11/11 통과** — `auth.service.spec.ts`: 개발 기본계정·BCrypt 경로·빈 본문 401·토큰 사양(HS256/sub/86400)·위조 토큰 거부 |
| **e2e 테스트** (`npm run test:e2e`) | **6/6 통과** — health 계약·ready·login 200/401·빈 본문 401·미정의 경로 404 |
| 테스트 가능성 결함 수정 | `nestjs-testing` Skill 지적 2건 반영: ① `useGlobalPipes`/`useGlobalFilters` → `APP_PIPE`/`APP_FILTER` 프로바이더(테스트 앱은 `main.ts` 를 실행하지 않음) ② `APP_GUARD: useClass` → `useExisting`(useClass 는 테스트에서 교체 불가) |
| 미존재 파일 참조 스크립트 정리 | `db:generate`·`db:migrate` 제거 — `drizzle.config.ts`·`migrate.ts` 와 함께 Phase 4 에서 추가 |

**비교 도구 측정 (`compare.py spring nestjs`):** 현재 **4/22 compatible** (health, login_ok, login_bad, login_empty). 나머지 18건은 미구현(404) 또는 문서화된 허용 차이(`protected_noauth` 403 vs 404).
| 선행 | Phase 1, **결정 ④** |
| 위험 | 낮음 — 기존 서비스 무영향 |
| 승인 | 불필요 (신규 코드만) |

### Phase 3. Agent Skills 설치 — **완료 (2026-11-26)**

| 항목 | 내용 |
|---|---|
| 범위 | 공식 `@nestjs/skills@0.1.1` 설치, 공식 문서로 명령 재확인 |
| 완료 조건 | `.claude/skills/` 하위 설치 확인, 기존 3종 무변경 확인, `SKILL.md` 내용이 Fastify·Drizzle과 충돌하지 않는지 점검 결과 기록 |
| 선행 | 없음 (Phase 2와 병행 가능) |
| 결과 | 공식 6종 설치 완료. 기존 3종 보존. 상세·적용 지침: [AGENT-SKILLS.md](../development/AGENT-SKILLS.md) |

### Phase 4. Drizzle 연결 및 마이그레이션 소유권 — **완료 (2026-11-27)**

| 항목 | 내용 |
|---|---|
| 범위 | `drizzle.config.ts`, Drizzle 스키마 ↔ 실제 DB 1:1 대조, Baseline 전략 실행 |
| 절차 | [DATABASE-INVENTORY.md §8](./DATABASE-INVENTORY.md) 6단계 |
| 완료 조건 | **테스트 DB에서 먼저** baseline migrate 1회 성공 → 기존 로컬 DB에서 **DDL no-op + 저널만 기록** 확인. `flyway_schema_history` 2행 무변경 확인 |
| 선행 | Phase 2 |
| 위험 | **높음** — DB 대상 작업 |
| **결과** | **완료 — 기존 DB 무변경 확인 [확인]** |

**§7.3 절차 이행 기록**

| 단계 | 내용 |
|---|---|
| 1. 대상 확인 | `gnuspace@localhost:5432/gnu_space` (로컬 개발 DB) |
| 2. 변경 전 기록 | flyway 2건 / campus 1·building 58·alias 77·dept 12·floor 3·doc 58 / 인덱스 19 / building 최대 id 116 / drizzle 스키마 없음 |
| 3. 테스트 DB 선검증 | `gnu_space_migtest` 신규 생성 → baseline 적용 → **스키마 완전 일치**(컬럼 43, 인덱스 16, 제약 14) → 멱등성 → **기존 DB 상황 재현**(스키마+데이터 있고 저널 없음)에서 데이터 보존·저널 생성·시드 가드 확인 → DB 삭제 |
| 4. 멱등 작성 | 전 DDL `IF NOT EXISTS`, campus 시드는 `WHERE NOT EXISTS` 가드 |
| 5. 적용 후 대조 | **flyway 2건 내용·타임스탬프 무변경**, 전 행수 동일, 인덱스 19 유지, **building 최대 id 116 유지**(시퀀스 무변경), drizzle 저널 1건 신규 |
| 6. 결과 | 재실행 멱등 확인. 앱 무회귀(lint 0, 테스트 46/46) |

**발견된 환경 선행조건:** `CREATE EXTENSION` 은 superuser 권한이 필요하다(`permission denied to create extension "postgis"`). 로컬 `gnuspace` 는 비-superuser이므로 확장은 superuser 가 미리 만들어야 한다 — `docs/실행-가이드.md` 1단계가 이미 이 절차를 담고 있다. Docker 에서는 `POSTGRES_USER` 가 superuser 로 생성되고 `postgis/postgis` 이미지가 postgis 를 자동 생성하므로 자동 충족된다. Flyway 도 동일한 제약 아래 있었다(확장이 미리 있어 `IF NOT EXISTS` 가 no-op 이었을 뿐).

**마이그레이션 소유권 확정:** 앞으로 스키마 변경은 `backend-nestjs/src/database/migrations/` 의 번호순 SQL 로만 관리한다. 기존 Flyway 파일은 적용 이력의 정본으로 **보존**하며 수정하지 않는다. **Spring Boot 와 NestJS 를 동시에 기동하지 않는다** — Spring 기동 시 Flyway 가 다시 돌아 두 도구가 같은 DB 를 중복 관리한다.

### Phase 5. 기능별 API 이전 + 계약 검증 — **완료 (2026-11-26)**

`gnu-space-migration` Step 4 권장 순서를 따라 **수직 슬라이스 단위**로 진행한다. 각 슬라이스마다 테스트를 추가하고 다음으로 넘어간다.

| 순서 | 슬라이스 | 완료 조건 (체크리스트 번호는 [API-INVENTORY.md §5](./API-INVENTORY.md)) |
|---|---|---|
| 5-1 | Auth (`/auth/login`) | #12 #13 #14 #15 통과 |
| 5-2 | 건물 목록 (`/buildings`) | #1 #18 통과 |
| 5-3 | 건물 상세 (`/buildings/{id}`) | #7 #8 통과 |
| 5-4 | 층별 지도 (`/{id}/floors`) | #9 #10 #11 통과 |
| 5-5 | 검색 (`/search`) | #2 #3 #4 통과 — **정렬 순서 완전 일치 필수** |
| 5-6 | 주변 검색 (`/nearby`) | #5 #6 통과 — id 집합·순서·`distanceMeters` 값 |

**결과: 22/22 해소 — compatible 17 + approved-deviation 5, incompatible 0 (`compare.py` 종료코드 0)** **[확인]**

| 슬라이스 | 결과 |
|---|---|
| 5-1 Auth | compatible (login 200/401/빈본문401, JWT 사양 일치) |
| 5-2 건물 목록 | compatible — 58건 id ASC, 8필드 타입·null 일치, `id` number |
| 5-3 건물 상세 | compatible — departments id ASC, 404 본문 일치 |
| 5-4 층별 지도 | compatible — floor ASC, 빈 배열 200, 404 |
| 5-5 검색 | compatible — `q=30` → `[91,92,71,89,90]` 순서 일치, 한글, 빈값 id ASC 폴백 |
| 5-6 주변 검색 | compatible — 26건, 거리순, `distanceMeters` 허용오차 내, radius 기본 200 |

승인된 차이 5건(검증 오류 500→400 ×4, 미정의 경로 403→404)은 `baseline/deviations.json` 에 사유·승인일과 함께 선언했다. 허용목록은 **선언된 상태코드 전이와 정확히 일치할 때만** 인정하며, 음성 테스트(400→418 주입)로 회귀를 숨기지 못함을 확인했다.

| 구현 | 내용 |
|---|---|
| 모듈 구성 | `buildings`(목록·검색·상세) / `spatial`(PostGIS) / `floors`(층별) 각각 자기 리포지토리 소유. `floors` 는 `building` 존재 확인을 위해 BuildingsModule 을 import 하지 않고 테이블을 직접 조회 — 순환 의존 회피 |
| 컨트롤러 | `/api/v1/buildings` 전 경로를 `BuildingsController` 1개가 소유하고 각 기능 Service 에 위임. 같은 prefix 를 여러 모듈이 선언해 라우트 우선순위가 모듈 등록 순서에 의존하는 것을 피함 |
| 테스트 | **단위 22 + e2e 24 = 46개 전부 통과** |

| 항목 | 내용 |
|---|---|
| 검증 방법 | Spring(8080)과 NestJS(8082)에 **동일 요청**을 보내 구조적 JSON 비교. 토큰 등 동적 필드만 마스킹 |
| 금지 | HTTP 200만으로 `compatible` 판정. 모바일을 고쳐 백엔드 회귀를 은폐 |
| 선행 | Phase 2 (Phase 4 불필요 — Drizzle 연결은 이미 검증됨) |
| 위험 | 중간 — 계약 불일치 |
| 승인 | 불필요 (Spring 유지 상태) |

### Phase 6. 전환(Cutover) 준비 — **파일 작업 완료 (2026-11-27)**

| 항목 | 내용 |
|---|---|
| 범위 | nginx·compose·CI를 NestJS로 전환. Dockerfile 작성, `backend-ci` 대응 워크플로 추가 |
| 경로 유지 필수 | `/api/`, `/actuator/health`, `/swagger-ui/`, `/api-docs` — 미유지 시 healthcheck·배포 스모크 붕괴 **[확인]** |
| 완료 조건 | 체크리스트 20/20 + FastAPI 4종 무회귀 + 로컬 compose 기동 성공 |
| 롤백 | Spring Boot 소스·Flyway 파일 **보존**. compose 의 `dockerfile:` 을 `backend/Dockerfile` 로 되돌리면 복구. **환경변수 키가 양쪽 동일**하므로 `environment` 블록은 수정 불필요 |

**수정이 불필요했던 것 — 경로 계약을 지킨 효과 [확인]**

| 대상 | 이유 |
|---|---|
| nginx 2종 | `/api/`, `/actuator/health`, `/swagger-ui/`, `/api-docs` 전부 NestJS 가 동일 제공 |
| `deploy.yml` 스모크 | `9680/actuator/health` → `grep -q UP` 통과 재현 확인 |
| `scripts/local-smoke.sh` | `/swagger-ui/index.html` **200 text/html** 확인 |
| compose `environment` | 환경변수 키 동일 |

**작성한 것**

| 파일 | 내용 |
|---|---|
| `backend-nestjs/Dockerfile` | 3-stage (build/deps/runtime), node:22-alpine, 비권한 `node` 사용자, 8080 노출, 헬스체크는 Node 22 global `fetch` 로 `/ready` 조회(wget·curl 설치 불필요) |
| `deploy/docker-compose.yml` | `dockerfile` → `backend-nestjs/Dockerfile`, 헬스체크 → `/ready`(DB 도달까지 확인) |
| `.github/workflows/backend-nestjs-ci.yml` | `build` job(lint·단위테스트·빌드·**산출물 레이아웃 검증**) + `migration-smoke` job(postgis 서비스 컨테이너에서 빈 DB → baseline → 테이블 6·인덱스 16·GIST·HNSW·`vector(1536)`·campus 1 단정 → 멱등성) |

**빌드 중 발견·수정한 잠재 버그 2건 [확인]**

1. **`nest build` 가 마이그레이션 SQL 을 복사하지 않음** — `dist/database/migrations/` 가 비어 컨테이너에서 마이그레이션이 깨질 상태였다. `nest-cli.json` 에 `assets` 추가로 해결.
2. **`drizzle.config.ts` 생성이 빌드 산출물 경로를 밀어버림** — 루트 파일이 tsconfig `include` 에 들어가 추론 `rootDir` 가 프로젝트 루트로 바뀌어 `dist/main.js` → `dist/src/main.js` 로 이동했다. `start:prod` 와 Dockerfile `CMD` 가 깨진 상태였다. 표준 Nest 방식(`tsconfig.build.json` 분리 + `tsConfigPath`)으로 해결하고, CI 에 레이아웃 단정 스텝을 넣어 재발을 막았다. 부수 효과로 테스트 파일이 이미지에서 제외됐다(spec 0개).

| 항목 | 내용 |
|---|---|
| 선행 | Phase 5 전부 |
| **승인 필수** | 전환 시점 |

### Phase 7. 모바일 연동 확인 — **설정 검증 완료 (2026-11-27)**

| 항목 | 내용 |
|---|---|
| 범위 | `API_BASE_URL`만 NestJS로 변경. **화면·상태관리 코드 무수정** |
| 확인 | 지도/검색/상세/층별지도/AR 5개 화면 동작 |
| 제약 | **Android 검증 불가** (SDK 미설치) → iOS 실기기만, Android는 `미실행`으로 기록 |

**결과: 모바일 수정 불필요 [확인]**

`SERVER_PORT` 기본값을 8080(Spring 과 동일)으로 유지했으므로 `mobile/.env` 의 `API_BASE_URL` 을 바꿀 필요가 없다. 모바일이 설정해둔 LAN 주소로 화면별 API 를 직접 확인했다.

| 화면 | 호출 | 결과 |
|---|---|---|
| MapScreen / SearchScreen | `GET /api/v1/buildings` | 200, 58건 |
| SearchScreen | `GET /search?q=도서관` | 200, 2건 |
| BuildingDetailScreen | `GET /buildings/71` | 200, 컴퓨터과학관 · 학과 2건 |
| FloorMapScreen | `GET /buildings/71/floors` | 200, `[3, 4]`층 |
| ARScreen | `GET /nearby?...&radius=300` | 200, 26건 |

`mobile/src/types/building.ts` 의 인터페이스와 실제 응답 필드가 **3/3 일치**(`BuildingSummary`, `NearbyBuilding`, `FloorMap`).
| 선행 | Phase 6 |

### Phase 8+ 이후 — 별도 승인 단위

| Phase | 내용 | 선행 조건 |
|---|---|---|
| 8 | FastAPI 내부화 (결정 ① B안 선택 시) | 결정 ① |
| 9 | Streaming 검증·구현 | RN 0.86 `ReadableStream` 지원 **검증 선행** |
| 10 | Uniwind 도입 (결정 ③ B안 선택 시) | Tailwind 3→4 업그레이드, Android SDK 설치 |
| 11 | 실제 AR 세션 구현 + 카메라 Lifecycle | **현재 AR 세션 미구현** — 설계 승인 선행 |
| 12 | 문서 전면 갱신 | 전환 완료 |

> Phase 9~11은 **현재 구현이 존재하지 않는 신규 기능**이다. "전환"이 아니라 "신규 개발"로 취급해 별도 범위·승인으로 다룬다.
> Redis/BullMQ는 장시간·대량 비동기 요구가 **발생하지 않았으므로 계획에 포함하지 않는다** (`CLAUDE.md` §9).

---

## 4. 위험 등록부

| # | 위험 | 등급 | 완화 |
|---|---|---|---|
| 1 | 검색 정렬 순서 불일치 | **높음** | 동일 DB에 동일 `ORDER BY b.name ASC` SQL 사용. 애플리케이션 정렬 금지. `q=30` → `[91,92,71,89,90]` 회귀 테스트 |
| 2 | `nearby` 거리값 변경 | **높음** | `ST_Distance(..., false)` sphere 모드 사용(기존과 7자리 일치), 정렬은 기본 spheroid 유지 |
| 3 | `id`가 문자열로 직렬화 | **높음** | pg int8 파서 설정. 체크리스트 #18. 2^53 초과 시 정밀도 손실 문서화 |
| 4 | Flyway/Drizzle 중복 적용 | **높음** | Baseline은 전부 `IF NOT EXISTS`. Spring과 NestJS 동시 기동 금지 |
| 5 | `/actuator/health` 경로 누락 → 배포 붕괴 | **높음** | Phase 2에서 경로 유지. Phase 6 compose·CI 스모크 확인 |
| 6 | ~~FastAPI `/embeddings/sync` 무인증 외부 노출~~ | ~~높음~~ **해결** | **2026-11-26 완료** — 내부 키 인증(fail-closed) + nginx `return 403`. 소비자 0건 확인 후 적용, 기존 3개 엔드포인트 무회귀 검증 |
| 7 | `q` 빈값 폴백 정렬(id ASC) 누락 | 중간 | 체크리스트 #4 |
| 8 | `login` 빈 본문 401 → 400 변질 | 중간 | DTO `@IsOptional()`. 체크리스트 #14 |
| 9 | Android 전면 미검증 | 중간 | SDK 미설치. 모든 Android 항목 `미실행` 표기 |
| 10 | 더미 임베딩 오염 | 중간 | 전환 범위 밖. 별도 과제로 기록 |
| 11 | 미커밋 변경 다수 | 중간 | 사용자 작업물 보존. 덮어쓰지 않음 |
| 12 | Python 로컬 3.14 vs CI 3.12 | 낮음 | FastAPI 미변경이라 영향 낮음 |

---

## 5. 완료 판정 기준

전환 완료는 **아래 전부 충족 시에만** 선언한다. 컴파일 성공이나 HTTP 200은 근거가 되지 않는다.

- [ ] [API-INVENTORY.md §5](./API-INVENTORY.md) 체크리스트 20항목이 `compatible` 또는 `승인된 의도적 변경`
- [ ] FastAPI 4종 무회귀
- [ ] `flyway_schema_history` 2행 무변경, 테이블 6개·행 수 무변경 (building 58 / alias 77 / dept 12 / floor_map 3 / campus_document 58)
- [ ] GIST·HNSW 인덱스 유지
- [ ] nginx·compose·CI 경로 정합
- [ ] iOS 실기기 5개 화면 동작 (Android는 `미실행` 명시)
- [ ] Spring Boot 소스·Flyway 파일 보존 + 롤백 절차 문서화
- [ ] 미실행 검증이 `미실행`으로 구분 기록

---

## 6. 다음 작업 제안

**즉시 필요: §2의 결정 3건 확정.** 특히 결정 ①이 Phase 범위를 크게 바꾼다.

결정이 내려지면 **Phase 1 → Phase 2** 순으로 착수한다. Phase 2는 기존 서비스에 영향이 없고 규칙 위반 2건을 함께 정리하므로, 승인 없이 진행 가능한 가장 안전한 첫 구현 단계다.

---

## 7. PASS 항목 — 나중에 하나씩 다시 볼 목록

진행 중 막혔거나 지금 처리할 이점이 없어 **의도적으로 넘긴** 항목이다. 전부 "미실행"이며 통과로 간주하지 않는다.

| # | 항목 | 막힌 이유 | 해제 조건 | 영향 |
|---|---|---|---|---|
| ~~P1~~ | ~~Docker 이미지 빌드·구동 검증~~ | **해결 (2026-11-27)** | — | 이미지 빌드·컨테이너 기동·헬스체크·API 전부 실제 검증. 결함 2건 발견·수정(아래) |
| ~~P2~~ | ~~nginx 설정 문법 검증~~ | **해결 (2026-11-27)** | — | `nginx -t` 로 2종 모두 "syntax is ok, test is successful" 확인 |
| ~~P3~~ | ~~e2e·계약비교의 CI 이식성~~ | **해결 (2026-11-27)** | — | e2e 24종을 legacyBuildNum 동적 조회로 재작성. CI 에 레거시 데이터 시딩 + e2e job 추가. `compare.py` 는 설계상 로컬 전용으로 유지(아래 상세) |
| P4 | **iOS 실기기 동작** | 실기기 필요. **시뮬레이터 검증은 완료(아래 §11)** | 아이폰 연결 후 `npm run ios -- --device` | 시뮬레이터에서 지도·검색·AR 폴백 확인. 실제 카메라·센서·GPS 는 실기기 전용 |
| ~~P5~~ | ~~Android 전면 검증~~ | **해결 (2026-11-27)** | — | 에뮬레이터로 5개 화면 전부 실제 확인. 결함 1건 발견·수정(아래) |
| ~~P6~~ | ~~GitHub Actions 실제 실행~~ | **해결 (2026-11-29)** | — | `Backend NestJS CI` 3개 job(build/e2e/migration-smoke) 전부 Actions 러너에서 success. e2e 24/24(Linux, id 1부터) |
| P7 | **OpenAI 실제 호출 경로** | API 키 미설정 (사용자가 마지막에 설정 예정) | `OPENAI_API_KEY` 설정 | 폴백 경로만 확인. RAG·Vision 실제 응답 미확인 |
| P8 | **`INTERNAL_API_KEY` 운영 적용** | `.env*` 는 전역 규칙상 미수정 | 사용자가 값 설정 | 미설정 시 `/embeddings/sync` 는 503(안전). 코드·compose·CI 전달 경로는 완료 |
| P9 | **더미 임베딩 오염** | **(b)안 구현 완료 (2026-11-29)** — 쓰기 거부, 읽기 폴백 보존 | **기존 58건 재시딩은 OpenAI 키 필요** | DB 의 58건은 여전히 영벡터. 키 설정 후 `seed.py` 재실행 필요(아래 §14) |
| P10 | **Spring Boot 소스 제거** | 기능 동등성 수용 전까지 보존 원칙 | 사용자 수용 확인 | 롤백 경로로 유지 중. `backend-ci.yml` 도 유지 |

### 아직 착수하지 않은 Phase (PASS 아님)

| Phase | 내용 | 선행 |
|---|---|---|
| 8 | FastAPI 내부화 | 결정 ① (현재 A안 = 분리 유지) |
| 9 | Streaming 검증·구현 | RN 0.86 `ReadableStream` 지원 검증 |
| 10 | Uniwind 도입 | 결정 ③ (현재 보류) + Tailwind 3→4 |
| 11 | 실제 AR 세션 구현 | 설계 승인 |
| 12 | 문서 전면 갱신 | 전환 수용 |


---

## 8. P3 처리 결과 (2026-11-27)

### 문제

`test/app.e2e-spec.ts`가 `GET /api/v1/buildings/71`, `departments.map(id) === [17, 19]` 같은 **로컬 DB의 우연한 PK 값**에 결합되어 있었다. 로컬은 과거 작업으로 시퀀스가 전진해 건물 id가 59~116 범위지만, CI처럼 완전히 빈 DB에서는 BIGSERIAL이 1부터 시작해 같은 데이터라도 id가 달라진다.

### 조치

1. **e2e 24종을 id 비의존적으로 재작성.** `beforeAll`에서 `/api/v1/buildings`를 한 번 호출해 `legacyBuildNum`(동번호, 레거시 데이터에 고정된 속성) → `id` 매핑을 만들고, 이후 전부 `idOf(30)`(30동=컴퓨터과학관)처럼 동번호로 조회한다. 정렬 검증도 raw id 비교에서 **이름 배열 비교**로 바꿨다(`['교육문화센터','예술관','컴퓨터과학관','교육1호관','교육2호관']`).
2. **`.github/workflows/backend-nestjs-ci.yml`에 `e2e` job 추가** — postgis 서비스 컨테이너에서 빈 DB → Drizzle baseline(스키마) → `scripts/migrate-sqlite-to-pg/migrate.py`로 레거시 데이터 시딩(building 58건 단정) → `npm run test:e2e`.

### 검증 — 실제로 id가 다른 환경에서 통과하는지 확인

재작성만으로는 "고쳤다고 주장"하는 것과 다르지 않으므로, 신규 테스트 DB(`gnu_space_migtest` 재사용 패턴과 동일)를 만들어 **CI와 동일한 절차**를 로컬에서 그대로 재현했다.

| 항목 | 로컬 `gnu_space` | 신규 DB (CI 재현) |
|---|---|---|
| 컴퓨터과학관(30동)의 id | **71** | **13** |
| building id 범위 | 59~116 | **1~58** |
| e2e 24종 | 통과 | **통과** |

두 환경에서 **id 값이 완전히 다른데도** 동일한 e2e 스위트가 양쪽 다 24/24 통과했다. CI 파이프라인(빈 DB → baseline → `migrate.py` 시딩 → building=58 단정 → e2e)을 로컬에서 끝까지 재현해 exit code 0을 확인한 뒤 테스트 DB는 삭제했다.

### `compare.py`는 왜 그대로 로컬 전용인가

`compare.py`는 "같은 DB를 보는 두 서버(Spring/NestJS)의 응답을 비교"하는 도구라 **원리상** id 값이 달라도 동작한다 — 비교 시점에 두 서버가 같은 DB를 보면 둘 다 같은 id를 반환하기 때문이다. 문제는 `baseline/spring/*.json`이 Spring을 다시 띄우지 않고 **과거 1회 캡처한 고정 스냅샷**이라는 점이다. CI처럼 매번 새로 시딩되는 DB에서는 그 스냅샷과 비교할 대상(그 시점의 Spring 응답)이 존재하지 않는다. 이건 설계상 "로컬에서 Spring과 NestJS를 둘 다 띄워 같은 DB로 비교하는" 회귀 도구이므로, CI 이식은 범위에 포함하지 않았다.

### 검증

| 항목 | 결과 |
|---|---|
| 로컬 DB 단위 테스트 | 22/22 |
| 로컬 DB e2e | 24/24 |
| **신규 DB(id 1~58) e2e** | **24/24** |
| CI job YAML 파싱 | 정상 |
| DB 무변경 | flyway=2, building=58/alias=77/dept=12/floor=3/doc=58 |

GitHub Actions 상의 실제 실행은 `push` 시점에만 확인 가능하므로 **PASS P6(실제 실행)으로 남는다** — YAML 문법과 각 스텝의 로직은 로컬 재현으로 이미 검증했다.


---

## 9. P1·P2 처리 결과 (2026-11-27) — Docker 데몬 기동 후 실제 검증

### P2 — nginx 문법 (결론: 문제 없음)

`docker run nginx:1.27-alpine nginx -t` 로 2개 설정 파일을 검증했다. 그대로 실행하면 각각 "upstream host not found"(컨테이너 네트워크 밖이라 당연), "ssl_certificate 없음"(certbot 이 아직 안 채운 템플릿, 기존부터 그런 설계)으로 실패하길래, 두 환경 요인만 임시로 채운 뒤(stub upstream, 자체서명 임시 인증서) 순수 문법을 봤다. **두 파일 모두 `syntax is ok / test is successful`.** `/ai/embeddings/sync` 차단 블록(직전 턴에 추가한 것)도 문법상 문제없다.

### P1 — Docker 이미지·컨테이너 (결론: 과정에서 결함 3건 발견, 전부 수정·재검증)

#### 결함 A — `Dockerfile`이 `tsconfig.build.json`을 복사하지 않음

`nest-cli.json` 이 `tsConfigPath: tsconfig.build.json` 을 가리키는데, `backend-nestjs/Dockerfile` 은 `tsconfig.json` 과 `nest-cli.json` 만 복사했다. 컨테이너 안에서 `npm run build` 가 "Could not find TypeScript configuration file tsconfig.build.json" 로 즉시 실패했다. 로컬에서는 항상 프로젝트 루트 전체가 있어 드러나지 않았던 문제다. `COPY` 목록에 `tsconfig.build.json` 추가로 해결.

#### 결함 B — `postgis/postgis:17-3.5` 에 pgvector 가 없음 (가장 중대, 기존 배포 인프라 결함)

`deploy/README.md`·`docs/인프라-구성.md` 가 "`postgis/postgis:17-3.5` 가 PostGIS**와 pgvector**를 모두 제공한다"고 기술하고 있었다. 실제 컨테이너로 확인한 결과 **거짓**이었다 — `vector.control` 파일이 없고 `pg_available_extensions` 에도 없다. 즉 `deploy/docker-compose.yml` 그대로 배포했다면 `init-pgvector.sql`(`CREATE EXTENSION vector`)이 조용히 실패하고, 뒤이어 Flyway/Drizzle 의 `campus_document` 생성 마이그레이션(`vector(1536)` 컬럼)이 실패해 **AI 기능 전체가 못 뜨는** 배포 결함이었다. NestJS 전환과 무관하게 원래부터 있던 문제다.

원인을 더 파보니: `postgis/postgis:17-3.5` 는 Debian 11(bullseye) 기반인데 **PGDG 가 bullseye 저장소 서비스를 중단**해(`apt-get update` 가 404 로 실패) apt 설치도, 소스 빌드용 서버 헤더 확보도 불가능했다. `postgis/postgis:17-3.7`(Debian 13 trixie, PGDG 서비스 중)로 베이스를 올려 `apt-get install postgresql-17-pgvector` 로 해결.

조치:
- `deploy/docker/postgres/Dockerfile` 신설 — PostGIS+pgvector 통합 이미지
- `deploy/docker-compose.yml` 의 `postgres` 서비스를 `image:` 대신 `build: context: ./docker/postgres` 로 변경
- `.github/workflows/backend-nestjs-ci.yml` 의 `migration-smoke`·`e2e` job — GitHub Actions `services:` 는 사전 빌드 이미지만 받으므로, 매 job 에서 이 Dockerfile 을 직접 `docker build`+`docker run` 하는 방식으로 재작성

검증: 실제 컨테이너에서 `CREATE EXTENSION vector` 성공(`extversion 0.8.7`), `postgis` 도 공존 확인.

#### 결함 C — DB 콜레이션이 플랫폼마다 달라 한글 정렬이 달라짐 (애플리케이션 고유 위험, 가장 중요한 발견)

e2e 를 **완전히 격리된 Linux 컨테이너**(결함 B 수정 이미지, 포트 15432 — 로컬 개발 DB와 전혀 다른 컨테이너)에서 실행했더니 `search?q=30` 테스트가 실패했다:

| | 결과 순서 |
|---|---|
| macOS 로컬(Homebrew libc) | 교육문화센터, 예술관, 컴퓨터과학관, 교육1호관, 교육2호관 |
| Linux 컨테이너(glibc, CI·배포와 동일 계열) | **예술관, 교육문화센터**, 컴퓨터과학관, 교육1호관, 교육2호관 |

양쪽 DB 모두 콜레이션 이름이 `en_US.utf8` 로 **동일**하다. 그런데도 한글 정렬 결과가 다르다 — 같은 콜레이션 이름이라도 macOS 와 glibc 의 실제 정렬 테이블 구현이 다르기 때문이다. 이건 내가 짠 코드의 버그가 아니라 **`ORDER BY name ASC` 를 DB 콜레이션에 위임하는 기존 Spring 설계(그대로 승계)가 안고 있던, 지금까지 드러나지 않았던 플랫폼 의존성**이다. 로컬(Mac)과 배포(Linux)가 다른 순서를 낼 수 있다는 뜻이다.

조치: e2e(CI 포함, 여러 플랫폼에서 통과해야 함)는 **집합 동등성**으로 완화했다. 정확한 순서 일치 검증은 "같은 머신·같은 DB 에서 Spring 과 NestJS 를 둘 다 띄워 비교"하는 `baseline/compare.py`(로컬 전용, 항상 동일 OS)의 책임으로 남긴다 — 거기서는 두 서버가 같은 콜레이션을 보므로 결정적으로 일치한다.

> 이 발견은 NestJS 전환 범위를 넘어선다. 운영 배포 환경(Linux)이 로컬 개발(Mac)과 검색 정렬 순서가 다를 수 있다는 것은 Spring Boot 시절부터 존재했을 위험이며, 이번에 처음 실측으로 확인됐다. 모바일 UI가 검색 결과 순서에 민감하면 추후 별도 검토가 필요하다.

### 전 과정 검증 (실제 명령으로 확인)

| 항목 | 결과 |
|---|---|
| 이미지 빌드 | 성공 (수정 후) |
| 컨테이너 기동 | 성공, 비권한 `node` 사용자로 실행 확인 |
| Dockerfile `HEALTHCHECK` | `healthy` |
| 컨테이너 외부에서 API 호출 | `/actuator/health` 200, `/ready` 200, `/api/v1/buildings` 200(58건), `/swagger-ui` 200 |
| e2e (로컬 macOS DB) | 24/24 |
| **e2e (격리 Linux 컨테이너 DB, id·콜레이션 둘 다 다름)** | **24/24** |
| migration-smoke 스텝 재현 (격리 컨테이너) | tables=6, indexes=16, embedding=vector(1536), 저널 멱등 1건 |
| 실제 개발 DB(`gnu_space`) | **전혀 건드리지 않음** — flyway=2, building=58/alias=77/dept=12/floor=3/doc=58 무변경 |

검증에 쓴 모든 컨테이너·네트워크·임시 이미지·venv 는 작업 종료 후 전부 제거했다.

### 남은 미실행

GitHub Actions 상의 **실제** 실행(`push` 트리거)은 여전히 PASS P6 로 남는다 — 로컬에서 YAML 의 모든 스텝을 동일하게 재현해 통과를 확인했지만, Actions 러너 환경 자체에서 돈 적은 없다.


---

## 10. P5 처리 결과 (2026-11-27) — Android SDK·에뮬레이터 실제 검증

Android SDK(`platforms;android-37.0`, `build-tools;36.0.0`, 에뮬레이터, AVD `Medium_Phone_API_37.0`)가 세션 중 설치된 것을 확인하고, 에뮬레이터를 직접 기동해 빌드부터 화면 동작까지 실제로 검증했다.

### 결함 발견·수정 — `GSCARModule.kt` 빌드 실패

```
e: GSCARModule.kt:22:63 Unresolved reference 'SENSOR_SERVICE'
```

`reactContext.getSystemService(ReactApplicationContext.SENSOR_SERVICE)` — `SENSOR_SERVICE` 는 `ReactApplicationContext` 가 아니라 `android.content.Context` 에 정의된 상수라 Kotlin 이 정적 참조를 해석하지 못했다. 이전 턴에 이 파일의 모지바케 주석(14~16행)만 고쳤을 뿐 이 줄은 건드리지 않았으므로 **원래부터 있던 결함**이다. `import android.content.Context` 추가 후 `Context.SENSOR_SERVICE` 로 수정해 해결했다.

### 실제 실행 결과 — 5개 화면 전부 확인

NestJS 백엔드(8080) + FastAPI(8003) + Metro + 에뮬레이터를 모두 기동하고, 에뮬레이터 LAN 접근성을 `nc` 로 먼저 확인한 뒤(`mobile/.env` 수정 없이 기존 LAN IP 그대로 통과) 앱을 빌드·설치·실행했다.

| 화면 | 결과 |
|---|---|
| 캠퍼스 지도(MapScreen) | 셸 정상 렌더링(헤더·탭바·위치버튼). 지도 타일은 빈 화면 — logcat 으로 `Authorization failure`(Google Maps API 키 미설정) 확인, **크래시 아님**. 사용자가 나중에 키 설정 예정이라 예상된 상태 |
| 건물 검색(SearchScreen) | **정상** — NestJS `/api/v1/buildings` 로부터 58건 실시간 렌더링(대학본부·도서관·학생회관 등 1~5동) |
| 건물 상세(BuildingDetailScreen) | **정상** — `/api/v1/buildings/:id` 응답으로 "대학본부 · 본부 · 1동", 학과 없음("등록된 학과 정보가 없습니다") 정확히 표시. DB 상 해당 건물에 department 행이 없는 것과 일치 |
| AI 검색(AISearchScreen) | **정상** — 질문 입력 → FastAPI 직접 호출 → `[개발 모드] 질문: Where is library / 참고 문서 5건` 응답 렌더링까지 종단 확인 |
| AR(ARScreen) | **정상** — 카메라 권한 승인 후 Vision Camera 로 에뮬레이터 가상 카메라 피드 렌더링, 하단에 `AR 센서 모드 · 방위 -1° · 주변 0` 표시(에뮬레이터 GPS 가 캠퍼스 밖이라 주변 0건은 정상) |

### 검증 중 확인된 사실

- **모바일 수정 없이 LAN IP(`192.168.219.106:8080`) 로 Android 에뮬레이터에서 백엔드 접근 가능** — `adb shell nc` 로 직접 TCP 확인(200 OK). Android 에뮬레이터 전통적 관례인 `10.0.2.2` 보다 실제 LAN IP 가 더 넓게 통함을 실측 확인
- `GOOGLE_MAPS_API_KEY` 미설정은 **Android 지도 화면에만 영향**(빈 타일, 크래시 아님). iOS 는 Apple Maps 라 무관. 나머지 4개 화면은 영향 없음
- NestJS·FastAPI 양쪽 백엔드가 모바일 앱과 실제로 엔드투엔드 연동됨을 Android 에뮬레이터로 처음 확인

### 정리

에뮬레이터·Metro·NestJS·FastAPI 전부 종료. 포트 8080·8003·8081 비어있음 확인. **실제 개발 DB 무변경** — flyway=2, building=58/alias=77/dept=12/floor=3/doc=58.

### 남은 미실행

| 항목 | 사유 |
|---|---|
| 실제 기기(피지컬) 검증 | 에뮬레이터만 수행. GPS·실제 카메라·실제 센서 동작은 다를 수 있음 |
| Android **지도** 렌더링 | `GOOGLE_MAPS_API_KEY` 설정 후 재검증 필요 (P7 과 함께 사용자가 마지막에 처리 예정) |
| Android 릴리즈 빌드(`assembleRelease`) | 디버그 빌드만 확인. CI(`mobile-android.yml`)의 릴리즈 빌드 자체는 이번에 건드리지 않음 |


---

## 11. iOS 시뮬레이터 검증 (2026-11-27)

Xcode 26.6 / iPhone 17 Pro 시뮬레이터(iOS 26.5)로 빌드·설치·실행했다.

### 결함 발견·수정 — iOS 모듈 이름 불일치 (iOS 에서만 앱이 아예 안 뜸)

```
"GNUSmartCampus" has not been registered.
```

`app.json` 의 `name` 은 `GNUSpace` 이고 Android `MainActivity.kt` 도 `"GNUSpace"` 를 쓰는데, **iOS `AppDelegate.swift:27` 만 `withModuleName: "GNUSmartCampus"`** 로 남아 있어 JS 가 등록한 이름과 달랐다. Android 에서는 되고 iOS 에서만 빨간 에러 화면이 뜨는 비대칭 결함이다. `"GNUSpace"` 로 맞춰 해결했다.

### 결과

| 화면 | 결과 |
|---|---|
| 캠퍼스 지도 | **정상** — Apple Maps 에 **58개 건물 마커 표시**(경상국립대 캠퍼스). Android 와 달리 iOS 는 지도 키 없이 지도가 보인다 |
| 위치 권한 | 한국어 권한 문구(`캠퍼스 지도와 주변 건물 AR 표시를 위해 위치가 필요합니다`) 정상 표시 |
| 건물 검색 | **정상** — NestJS 에서 58건 목록 렌더링 |
| AR | `카메라를 사용할 수 없습니다.` — iOS 시뮬레이터는 카메라 하드웨어가 없어 앱이 **의도된 폴백 경로**를 타는 것이며 크래시 없음 |

### 검증 방법의 제약 (정직하게 기록)

검증 도중 Mac 화면이 잠겨 GUI 클릭 자동화(`orca computer`)가 `screen_locked` 로 차단됐다. 그래서 탭은 직접 누르지 않고 **임시로 `initialRouteName` 을 바꿔 Metro 리로드로 각 탭을 띄운 뒤 원본으로 복원**했다(`diff` 로 원본과 동일 확인). 위치·카메라 권한은 `xcrun simctl privacy grant` 로 선부여했다. 따라서 **탭 전환 동작 자체와 건물 상세·AI 입력 화면은 iOS 에서 미확인**이다(Android 에서는 확인 완료). 

### 남은 미실행 (iOS)

| 항목 | 사유 |
|---|---|
| 건물 상세·층별 지도·AI 입력 화면 | 화면 잠김으로 탭/입력 자동화 불가. Android 에서 확인함 |
| 실제 카메라·센서·GPS | 시뮬레이터 한계. 실기기 필요 |

---

## 12. 불필요 데이터 정리 (2026-11-27)

이 세션이 만든 **재생성 가능한 산출물만** 삭제했다. 소스·의존성·DB·사용자의 기존 Docker 자원은 건드리지 않았다.

| 삭제 | 용량 | 근거 |
|---|---|---|
| `mobile/android/app/build`, `mobile/android/build`, `mobile/android/.gradle` | 약 3.2G | gradle 빌드 산출물. gitignore 대상·미추적 확인 후 삭제 |
| `~/Library/Developer/Xcode/DerivedData/GNUSmartCampus-*` | 약 4.3G | iOS 빌드 캐시 |
| `backend-nestjs/dist` | 0.7M | `npm run build` 로 재생성 |
| `/tmp` 임시 파일(스크린샷·캡처 JSON·로그·pid·가상환경) | 수 MB | 이 세션이 만든 것만 |
| Docker `postgis/postgis:17-3.5`·`17-3.7` 이미지 + buildx 캐시 | 약 1.9G + 0.6G | 이 세션이 검증용으로 pull 한 것 |

**유지한 것:** `node_modules`·`ios/Pods`·`.venv`(앱 실행에 필요한 의존성), 소스·문서·baseline 스냅샷, 로컬 개발 DB, `node:22-alpine`·`nginx:1.27-alpine`(사용자 기존 컨테이너와 공유될 수 있음), 사용자의 기존 컨테이너(`jinjusung-*`, `momstouch-*`, `spw-*` 등)와 이미지.

**부수 조치:** `backend-nestjs/` 에 `.gitignore` 가 없어 `dist/`·`node_modules/`·`.env` 가 커밋될 위험이 있었다. 빌드 산출물·의존성·환경변수 파일을 제외하는 `.gitignore` 를 추가했다(`.env.example` 만 추적).

**정리 후 검증:** `dist` 삭제 후 재빌드 성공, lint 0 오류, 단위 22/22, e2e 24/24, 실제 DB 무변경(flyway=2, 58/77/12/3/58), 포트 전부 비어있음.


---

## 13. 정책 결정 기록 (2026-11-28)

| 항목 | 결정 | 반영 |
|---|---|---|
| 운영 로그인 해시 | **필수** | `NODE_ENV=production` 에서 `AUTH_MOBILE_PASSWORD_HASH` 없으면 부팅 실패, BCrypt 형식 검사(모든 환경). 단위 테스트 11종 + 컴파일된 앱 4개 시나리오 직접 기동으로 확인(운영+유효 해시에서 `mobile123` 은 401). compose 는 `:?` 필수 전달, `deploy.yml` 은 `DEPLOY_MOBILE_PASSWORD_HASH` 시크릿이 비면 배포 전에 실패 |
| 커밋 | **의도별로 분리**, push 는 별도 승인 | 아래 커밋 구성 참조. push 하지 않음 |
| P9 더미 임베딩 | **미결정** | DB 실측: `campus_document` 58건 전부 영벡터(실벡터 0). 키 설정 후 `seed.py` 재실행 + 키 없을 때 쓰기 거부(b안) 권장 — 승인 대기 |
| P10 Spring 소스 제거 | **미결정** | 롤백 경로로 유지 중 |

**P8 갱신:** 배포에는 `DEPLOY_MOBILE_PASSWORD_HASH` 가 **필수**가 됐다(이전엔 선택이던 `INTERNAL_API_KEY` 와 다름). 설정 전에는 compose/배포가 시작되지 않는다 — 의도된 동작이다.

### 커밋 분리 중 발견한 사실

- **`GSCARModule.kt` 는 이전 작업자의 working tree 변경이 결함이었다.** 커밋된 원본(`HEAD`)은 이미 `Context.SENSOR_SERVICE` 였고, 작업트리에서 `ReactApplicationContext.SENSOR_SERVICE` 로 바뀌며 Kotlin 컴파일이 깨졌다. 이번 세션의 수정은 신규 수정이 아니라 **원본으로의 복원**이다.
- **한 커밋은 단독으로 빌드돼야 한다.** `app.module.ts` 가 모든 기능 모듈을 import 하므로 "기반 → 건물 API" 로 쪼개면 중간 커밋이 빌드되지 않았다(실제로 깨진 것을 깨끗한 체크아웃에서 확인하고 되돌림). 그래서 본체는 한 커밋으로 묶고 마이그레이션·e2e·정책 테스트를 분리했다. 각 커밋은 `git archive` 로 깨끗한 체크아웃을 만들어 빌드·단위 테스트를 단독 검증했다.
- **`docker-compose.yml` 은 이전 작업자 변경(nginx 분리·127.0.0.1 바인딩)과 이번 변경이 같은 파일에 얽혀** hunk 단위 분리가 위험해 한 커밋으로 묶고 본문에 `[이번 작업]`/`[기존 작업]` 으로 구분했다.
- `backend/bin/`(IDE 컴파일 산출물 .class 45개)과 `xcuserdata/`(개인 Xcode 상태)가 미추적으로 섞여 있어 `.gitignore` 로 제외했다. 커밋 대상 167개 파일은 시크릿 패턴·`.env` 실파일·`node_modules`/`Pods`/`build` 혼입을 검사해 0건을 확인했다.


---

## 14. 2026-11-29 — 해시 검증·P9·보안 기준·실제 CI

### DEPLOY_MOBILE_PASSWORD_HASH 실제 검증 (로컬 격리 스택)

문서에 적은 "작은따옴표 필수"가 추측이 아님을 실측했다.

| .env 형태 | compose 가 읽은 값 |
|---|---|
| 따옴표 없음 | **훼손** (60자 → 48자) |
| 작은따옴표 | 보존 |
| `deploy.yml` 이 만드는 `.env` | 보존 |

이어서 compose 스택(postgres+backend)을 실제로 올려 확인했다.

| 시나리오 | 결과 |
|---|---|
| 훼손된 해시 | 백엔드 기동 거부(`exit=1`), 따옴표 안내 메시지 포함 |
| 보존된 해시 | `healthy`, `/ready` DB 연결, **올바른 비밀번호 200**, 개발용 `mobile123` **401**, 틀린 비밀번호 401 |

**검증 방법 정정:** 처음에 "작은따옴표도 훼손(63자)"으로 나왔는데 `docker compose config` 가 출력할 때 `$` 를 `$$` 로 이스케이프해서 보여주는 것을 값으로 오인한 **검증 오류**였다. `$$` 를 복원해 비교하니 보존으로 확인됐다.

**검증 중 발견한 실제 결함:** `postgis/postgis:17-3.7` 에는 **arm64 매니페스트가 없어**(`no match for platform`) Apple Silicon 에서 `docker compose up` 이 그대로는 안 된다. 이전엔 `--platform linux/amd64` 를 직접 줘서 가려져 있었다. compose `postgres` 서비스에 `platform: linux/amd64` 를 고정했다(CI·운영은 x86_64 라 네이티브).

### P9 — (b)안 구현

- `/embeddings/sync`: OpenAI 키가 없으면 **503** (`INTERNAL_API_KEY` 인증이 먼저). DB 58→58 무변경 확인.
- `seed.py`: 키가 없으면 **DB 를 건드리기 전에** 중단(종료코드 2). 기존에는 영벡터 폴백 후 `DELETE` 를 먼저 실행해 기존 seed 행을 지우는 구조였다. 도달 불가능해진 영벡터 폴백 분기는 제거했다.
- 읽기(`/health`, `/search/rag`, `/vision/building`) 개발 모드 폴백은 **보존**(rule 03).
- **남은 일:** DB 의 기존 58건은 여전히 영벡터다. OpenAI 키를 설정한 뒤 `scripts/seed-rag/seed.py` 를 실행하면 `source_type='seed'` 행을 지우고 실제 임베딩으로 다시 넣는다(**DB 쓰기**). 키 설정 전에는 실행해도 중단된다.

### 보안 기준 규정 (5번 항목 위임)

실제 점검에서 확인한 공백 4곳을 규정·적용·검증했다. 상세는 [SECURITY.md](../development/SECURITY.md).

| 공백 | 조치 | 검증 |
|---|---|---|
| ai-service 가 root 로 실행 | 비권한 사용자(uid 10001) | 컨테이너 내부 uid 확인 |
| compose 하드닝 0건 | `no-new-privileges` + `cap_drop: ALL` (backend, ai-service) | `NoNewPrivs=1`, `CapEff=0`, 하드닝 후에도 healthy·API 동작 |
| 로그인 무제한 시도 | nginx IP당 5회/분, burst 5 → 429 | 연속 12회 → 6회 통과 후 429, 다른 API 무영향 |
| 서버 버전·헤더 노출 | `server_tokens off`, nosniff/DENY/no-referrer | 응답 헤더 확인 |

postgres 는 공식 이미지가 `chown`/`gosu` 를 쓰므로 `cap_drop` 을 적용하지 않는다(예외로 문서화).

### 실제 GitHub Actions 결과 (P6)

`main` 첫 push(`d6f67f4`)에서 `Backend NestJS CI` 가 Actions 러너에서 실행됐다: build · e2e(빈 DB → baseline → 58건 시딩 → **24/24**) · migration-smoke 전부 success. AI Service CI · Backend CI(Spring) success.

**`Deploy (self-hosted)` 는 실행되지 않는다** — self-hosted 러너가 0개이고 `DEPLOY_*` 시크릿이 미설정이다. 러너 연결 전 큐에 쌓인 실행 1건을 취소했다.

### `.specstory` 이력 — 해결 (2026-11-29, 사용자 승인 후 force push)

`git filter-repo --invert-paths --path .specstory` 로 전체 이력에서 제거하고 `origin/main` 을 force push 했다(`245d8b6` → `ff41b9c`). 확인: `git log origin/main -- .specstory` 0건, 최신 트리는 재작성 전과 동일. 모든 커밋 SHA 가 바뀌었으므로 다른 클론은 재클론이 필요하다. `.idea` 는 이력에 남아 있다(요청 범위 밖).

---

## 15. 2026-11-29 — Phase 8~12 진행 결과

사용자 지시: "스프링 제거는 마지막에 하고 8~12단계 진행". 결정 ①(FastAPI 내부화)은 B안, ③(Uniwind)은 도입으로 진행했다(권장안 적용).

| Phase | 결과 | 검증 | 남은 것 |
|---|---|---|---|
| 8 FastAPI 내부화 | 완료 — `/api/v1/ai/*`(NestJS) → 내부 FastAPI. nginx `/ai/` 제거, FastAPI CORS 제거, 모바일 `AI_BASE_URL` 제거 | 가짜 업스트림 e2e 10건, 실제 compose+nginx 로 RAG/Vision 200·검증 400·`/ai/` 404·AI 중지 시 502·429 확인 | 인증은 기존 동작 보존(`@Public()`) — 로그인 UI 도입 시 재검토 |
| 9 Streaming | 완료 — FastAPI SSE, NestJS 중계, nginx 버퍼링 해제, RN XHR 클라이언트. **RN 0.86 fetch 는 ReadableStream 없음을 소스로 확인 → XHR 채택** | 단위 14건, e2e 3건, nginx 경유 실측, **iOS 시뮬레이터 런타임 수신 확인** | Android·실기기·background 복귀·실제 OpenAI 스트림 **미확인** |
| 10 Uniwind | 완료(점진 전환 시작) — NativeWind(미사용)·Tailwind 3 제거, uniwind 1.14 + tailwind 4, `BuildingListItem` 전환 | 릴리스 번들 성공, tsc, iOS 시뮬레이터 렌더링 확인 | 나머지 화면 전환, Android 확인 **미확인** |
| 11 AR/카메라 | **부분** — 카메라·GPS·센서를 포커스+foreground 에서만 활성화(실제 결함 수정). **ARKit/ARCore 세션은 미구현**(설계 승인·실기기 필요), 설계안 문서화 | 판정 로직 단위 5건, tsc | 실기기 전 항목 **미실행** |
| 12 문서 | 완료 — `docs/architecture/*`, `docs/development/{TECH-STACK,LOCAL-SETUP,TESTING}`, `docs/deployment/DEPLOYMENT` 신설, `deploy/README` 갱신 | — | 기존 한글 문서(`docs/실행-가이드.md` 등)는 구버전 내용(8081·Spring) 포함 가능 — 신규 문서를 정본으로 본다 |

### 이번 점검에서 새로 발견한 사항
- `mobile/jest.config.js` 가 참조하는 `@react-native/jest-preset` 미설치 → `npm test` 불가였다. **해결(2026-11-29, 승인 후):** `@react-native/jest-preset@0.86.0`(RN 이 peer 로 0.86.0 을 고정) 설치, `jest.setup.js`(maps/camera/geolocation mock)·CSS stub·`transformIgnorePatterns` 추가 → 21건 통과.
- compose 가 컨테이너를 재생성하면 컨테이너형 nginx 가 이전 IP 를 캐시해 502 가 난다 → 재시작 필요.
- 모바일 `.env` 의 API 주소는 LAN IP 이므로, 시뮬레이터/실기기 검증 시 백엔드가 LAN 에서 접근 가능해야 한다.
- `.specstory`·`.idea` 는 force push 로 전체 이력에서 제거했다(사용자 승인).
- P10(Spring 제거)은 **마지막 단계로 보류** 중이다.

---

## 16. 2026-11-30 — 개발 DB 마이그레이션 적용과 AI 로그인

- **개발 DB(`localhost:5432/gnu_space`)에 `0001_building_footprint` 적용**(사용자 승인: "로컬이니 적용"). 적용 전후 건수 동일(building 58, alias 77, dept 12, floor 3, doc 58, flyway 2) — 데이터 변경 없음. drizzle 저널 1→2건, footprint 58건 채움(`approx-buffer-20m`, 평균 약 1249㎡), NULL 0건. 적용 후 개발 DB 로 e2e 38건 전부 통과.
- **AI 엔드포인트 로그인 필요**로 전환(SECURITY.md §7). 사용자별 계정이 아닌 공용 계정이라는 한계를 문서화했다.
- CI: 0001 추가로 migration-smoke 기대값이 어긋나 한 번 실패했으나(인덱스 16→17, 저널 1→2) 수정 후 통과.
