# GNU-SPACE 최초 저장소 감사 (INITIAL-AUDIT)

> 작성: 2026-11-23 · 근거: 실제 소스·설정·로컬 PostgreSQL 조회·실행 응답 캡처
> 표기 규칙: **[확인]** 실제 코드/DB/실행으로 검증 · **[문서]** 문서에만 존재 · **[미확인]** 권한·환경 부재로 검증 불가

이 문서는 `MIGRATION-INITIAL-AUDIT.md` 지시서의 조사 단계 산출물이다. 애플리케이션 코드 구현·패키지 설치·DB 변경은 이 단계에서 수행하지 않았다.

관련 문서: [API-INVENTORY.md](./API-INVENTORY.md) · [DATABASE-INVENTORY.md](./DATABASE-INVENTORY.md) · [MIGRATION-PLAN.md](./MIGRATION-PLAN.md) · [../development/AGENT-SKILLS.md](../development/AGENT-SKILLS.md)

---

## 1. 요약 — 전환 준비도와 최대 위험 3개

**준비도: 중간.** 기존 API 계약과 DB 구조가 모두 실측으로 확정됐고, Spring Boot 응답 베이스라인 22건을 캡처해 차분 검증 기준선을 확보했다. 반면 NestJS 측은 착수만 된 상태이며, 목표 아키텍처와 현재 구현이 어긋나는 지점이 세 곳 있다.

| 순위 | 위험 | 근거 | 영향 |
|---|---|---|---|
| 1 | **모바일이 FastAPI를 직접 호출** | `mobile/src/api/ai.ts`가 `AI_BASE_URL`로 직접 POST **[확인]** | 목표 아키텍처(NestJS 단일 진입점)와 충돌. FastAPI 내부화 시 모바일 수정 필수 → "모바일 미수정" 원칙과 상충 |
| 2 | **NativeWind가 선언만 되고 미사용** | `package.json`에 `nativewind@^4.2.6` 존재하나 `className` 사용 0건, `tailwind.config.js`·`global.css` 없음, Metro/Babel 미연동 **[확인]** | "NativeWind → Uniwind 전환" 과업의 전제가 성립하지 않음. 실제로는 StyleSheet → Uniwind **신규 도입**이며 6개 화면 전체 재작성 범위 |
| 3 | **기존 nearby가 앱 측에서 거리 계산** | `BuildingService.distanceMeters()` Haversine **[확인]** | 목표 규칙(PostGIS 연산 사용)과 충돌. 단, PostGIS sphere 모드가 기존값과 소수점 7자리까지 일치함을 실측해 호환 경로 확보 |

---

## 2. 저장소 현황 **[확인]**

- Git root: `/Users/jeon-ilhun/Desktop/Work/gnu-space` · branch `main`
- 최근 커밋: `fcc03ca merge: master의 GNU-SPACE 리팩토링을 main으로 통합`
- **미커밋 변경이 다수 존재**(수정 40여 건, 미추적 15여 건). 기존 사용자 작업물이므로 보존 대상이다.

### 실제 최상위 구조

| 경로 | 상태 | 비고 |
|---|---|---|
| `backend/` | **활성** | Spring Boot 3.5 / Java 21. 현재 동작하는 정본 API |
| `backend-nestjs/` | **부분 착수** | 이 세션 이전 작업분. 소스 15개, 실행 불가 (§5 참조) |
| `ai-service/` | 활성 | FastAPI |
| `mobile/` | 활성 | Bare React Native 0.86 |
| `scripts/` | 활성 | `migrate-sqlite-to-pg`, `seed-rag`, `local-smoke.sh` |
| `deploy/` | 활성 | compose 2종, nginx 2종, Dockerfile |
| `docs/` | 활성 | 한글 문서 9종 + `openapi.yaml` + `legacy/` |
| `.claude/` | 적용됨 | rules 7종, skills 3종, README |

### 개발 환경 실측

| 도구 | 실측 버전 | 비고 |
|---|---|---|
| Node.js | 22.17.0 | `backend-nestjs` engines `>=22.11.0` 충족 |
| npm | 10.9.2 | 프로젝트 package manager (`package-lock.json` 사용) |
| Java | OpenJDK 21.0.12 | Spring Boot toolchain 21 일치 |
| Python (로컬 venv) | **3.14** | `ai-service/.venv/lib/python3.14` |
| Python (컨테이너/CI) | **3.12** | `ai-service/Dockerfile`, `ai-service-ci.yml` |
| PostgreSQL | 17 (brew `postgresql@17` 17.10) | 실행 중 |
| PostGIS / pgvector | 3.6.4 / 0.8.5 | DB에 설치 확인 |
| Xcode | 26.6 | iOS 실기기 빌드 가능 |
| CocoaPods | 1.17.0 | `mobile/ios/Pods` 설치됨 |
| Android SDK / adb | **미설치** | `ANDROID_HOME` 없음 → Android 빌드·검증 불가 **[미확인]** |

> **불일치 1:** Python 로컬 3.14 vs 컨테이너·CI 3.12. 목표 스택은 3.12다. 로컬 venv가 상위 버전이라 의존성 동작이 CI와 달라질 수 있다.

---

## 3. 기술 스택 — 현재 구현 vs 목표

| 영역 | 현재 실측 **[확인]** | 목표 | 차이 |
|---|---|---|---|
| Core API | Spring Boot 3.5 / Java 21 / JPA / QueryDSL 5.1 / MapStruct 1.6.3 / Flyway | NestJS + Fastify + Drizzle + pg | **전면 전환 대상** |
| NestJS | 11.2.11 + Fastify 5.12.8 설치, 소스 15개 | 동일 | 미완성. **최신은 12.6.2** — 공식 Skill이 Nest 12 기준이라 버전 결정 필요 |
| ORM | JPA/Hibernate + QueryDSL | Drizzle ORM | 스키마 정의 작성됨. `drizzle-orm` 0.45.4 (보안 업그레이드 완료) |
| Mobile | RN 0.86 / React 19.2.3 / RNav 7 / Zustand 5.0.14 / TanStack Query 5.101 / Axios 1.18.1 | 동일 유지 | **일치** |
| Styling | **StyleSheet (6개 화면 전부)** | Uniwind 무료 + Tailwind 4 | NativeWind는 미사용 사문화 의존성 |
| Streaming | **없음** (RAG는 Axios POST + `useMutation`) | Fetch 기반 별도 Client | 신규 구현 |
| AI | FastAPI + OpenAI SDK ≥1.57 | 동일 유지 | **일치** |
| AI 호출 경로 | **모바일 → FastAPI 직접** | 모바일 → NestJS → FastAPI | **아키텍처 충돌** |
| DB | PostgreSQL 17 + PostGIS + pgvector | 동일 | **일치** |
| Queue | 없음 | Redis + BullMQ (선택) | 도입 요건 미발생 → 보류 타당 |
| Infra | Docker Compose + Nginx + GH Actions 4종 | 동일 | 백엔드 교체분 반영 필요 |

---

## 4. Spring Boot 현황 **[확인]**

### 구성요소

| 계층 | 파일 | 요점 |
|---|---|---|
| Controller | `BuildingController`, `AuthController`, `HealthController` | 엔드포인트 6 + health 1 |
| Service | `BuildingService` | `@Transactional(readOnly=true)`. nearby 거리를 **Java Haversine(R=6371000)** 으로 계산 |
| Repository | `BuildingRepository`(JPA+nativeQuery), `BuildingQueryRepository`(QueryDSL), `FloorMapRepository` | nearby는 `ST_DWithin`+`ST_Distance` nativeQuery |
| Entity | `Building`, `Campus`, `BuildingAlias`, `Department`, `FloorMap`, `CampusDocument` | Lombok `@Getter/@Setter`, `ddl-auto: validate` |
| DTO | record 7종 | 응답 계약의 정본 |
| Mapper | `BuildingMapper` (MapStruct) | `location` → lat/lon 분해 |
| Security | `SecurityConfig`, `JwtAuthFilter`, `JwtService` | JJWT 0.12.6, HS256, subject=username, 만료 86400000ms |
| 예외 | `ApiExceptionHandler` | `{status, error, message}` |

### 인증·인가 실태 — 중요

- `SecurityConfig`는 `anyRequest().authenticated()`로 기본 차단이지만, **실제로 인증이 필요한 엔드포인트가 하나도 없다.** `/api/v1/auth/**`, `GET /api/v1/buildings/**`, `/actuator/health`, Swagger가 모두 `permitAll`이다. **[확인]**
- 로그인 자격증명은 `gnuspace.auth.mobile-password-hash`가 공백이면 **개발용 `mobile` / `mobile123` 하드코딩 비교**로 동작한다. 해시 설정 시 BCrypt 비교. **[확인]**
- `JwtAuthFilter`는 토큰이 유효하지 않으면 **조용히 컨텍스트만 비우고 통과**시킨다(빈 catch). 보호 대상 라우트가 없어 현재 영향은 없다.
- **모바일에는 로그인 화면이 없다.** `login()` 함수는 `mobile/src/api/buildings.ts`에 존재하지만 호출하는 화면이 없고, Zustand `authToken`은 설정되지 않는다. **[확인]**

> **결론:** JWT는 "구축되어 있으나 사용되지 않는" 상태다. 전환 시 Refresh Token·권한 체계를 추측해 추가하지 않는다.

### 발견된 기존 결함 2건

1. **입력 검증 오류가 500 반환** — `q` 누락, `lat=abc`, `/buildings/abc` 모두 HTTP 500. `ApiExceptionHandler.handleOther(Exception)`가 Spring의 `MissingServletRequestParameterException`·타입 변환 예외까지 삼켜 500으로 매핑한다. **[확인: 베이스라인 캡처]**
2. **빌드 실패 버그(이 세션에서 수정)** — `backend/build.gradle`이 애노테이션 프로세서 출력 디렉터리를 소스 디렉터리로 재등록해, 소스 변경 시마다 `BuildingMapperImpl` 중복으로 컴파일이 깨졌다. 해당 `sourceSets` 블록 제거로 해결했고 clean 없는 증분 빌드 3회 성공을 확인했다. **[확인]**

---

## 5. NestJS 현황 — 부분 착수 **[확인]**

`backend-nestjs/`는 이 감사 이전에 작성된 작업물이다. 지시서 §3.3에 따라 실태를 기록한다.

### 설치 상태

- `@nestjs/core` 11.2.11, `@nestjs/platform-fastify` 11.2.11, `fastify` 5.12.8, `drizzle-orm`, `pg`, `class-validator`, `class-transformer`, `@nestjs/jwt`, `@nestjs/swagger`, `bcryptjs`, TypeScript 5.9.3
- `node_modules` 설치 완료.
- **2026-11-26 갱신:** `npm audit` 8건을 조사해 high 1건이 `drizzle-orm` **SQL Injection (CVSS 7.5, GHSA-gpj5-g38j-94v9, `<0.45.2`)** 임을 확인하고 **0.45.4로 업그레이드**했다. 프로덕션 전용 취약점 **0건**, 남은 7 moderate는 전부 빌드 도구. 상세: [AGENT-SKILLS.md §5](../development/AGENT-SKILLS.md) **[확인]**

### 작성된 파일 15개

```text
src/config/configuration.ts              환경변수 로더
src/database/schema.ts                   Drizzle 스키마 6테이블 + geography/vector customType
src/database/database.module.ts          pg Pool + drizzle, int8→number 파서
src/common/filters/all-exceptions.filter.ts  {status,error,message} 재현
src/common/decorators/public.decorator.ts
src/modules/auth/{auth.module,auth.controller,auth.service,jwt-auth.guard}.ts
src/modules/auth/dto/login.dto.ts
src/modules/buildings/buildings.repository.ts
src/modules/buildings/dto/{building-response,query}.dto.ts
src/modules/spatial/{spatial.repository,spatial.service}.ts
```

### 빌드·실행 상태

| 항목 | 결과 |
|---|---|
| `npx tsc --noEmit` | **통과** (종료코드 0, 오류 0건) **[확인]** |
| 애플리케이션 실행 | **불가.** `main.ts`, `app.module.ts` 부재 **[확인]** |
| 미작성 파일 | `main.ts`, `app.module.ts`, buildings `service/controller/module`, spatial `module`, floors 전체, health 전체, `drizzle.config.ts` |
| API 동작 검증 | **미실행** |
| 테스트 | **없음** |

### 적용된 규칙과의 충돌 2건

| 위반 | 위치 | 규칙 |
|---|---|---|
| `process.env` 직접 참조 (ConfigModule 미사용) | `database.module.ts:23`, `auth.module.ts:12`, `auth.service.ts:12` | `CLAUDE.md` §6, `.claude/rules/01-backend-nestjs.md` |
| 무분별한 타입 단언 `as unknown as` | `buildings.repository.ts:62`, `spatial.repository.ts:46` | `CLAUDE.md` §6 |

---

## 6. Database 현황

전체 실측 결과는 [DATABASE-INVENTORY.md](./DATABASE-INVENTORY.md)에 분리했다. 핵심만 요약한다. **[확인]**

- `building.location` = `geography(Point, 4326)`, GIST 인덱스 `idx_building_location` 존재
- `campus_document.embedding` = `vector(1536)`, HNSW cosine 인덱스 — 문서 주장과 실제 일치
- Flyway `V1 init`, `V2 campus_document` 모두 `success=t`, 적용 2026-09-12
- 데이터: campus 1 / building 58 / building_alias 77 / department 12 / floor_map 3 / campus_document 58
- DB 콜레이션 `en_US.UTF-8` — 검색 정렬 순서가 이 콜레이션에 의존한다

---

## 7. FastAPI 현황 **[확인]**

| 항목 | 실측 |
|---|---|
| 엔드포인트 | `GET /health`, `POST /search/rag`, `POST /vision/building`, `POST /embeddings/sync` |
| DB 접근 | `asyncpg` pool (min 1 / max 5), lifespan으로 생성·종료 |
| 쓰기 책임 | `campus_document` INSERT (embeddings/sync) |
| 읽기 | `campus_document` 유사도 검색, `building` 폴백 조회 |
| 임베딩 모델 | `text-embedding-3-small` (1536차원 — 컬럼 차원 일치) |
| 채팅/비전 모델 | `gpt-4o-mini` |
| OpenAI 키 부재 시 폴백 | 임베딩 `[0.0]*1536`, RAG·Vision은 "[개발 모드]" 문자열 반환 — **예외 없이 200 응답** |
| CORS | `allow_origins=["*"]`, 모든 method/header 허용 |
| Timeout / Retry | **없음** |

### 위험

- `/ai/` 경로가 nginx에서 **외부 공개**되어 있다(`deploy/infra/nginx-gnuspace.conf`, `deploy/docker/nginx/default.conf`). 목표 아키텍처의 "FastAPI 내부 전용" 원칙과 충돌한다.
- ~~`allow_origins=["*"]` + 인증 없음 → `POST /embeddings/sync`로 누구나 문서를 삽입할 수 있다.~~ → **2026-11-26 해결**: 내부 키 인증(fail-closed) + nginx 외부 경로 차단. 상세: [API-INVENTORY.md](./API-INVENTORY.md)
- 키 부재 시 더미 벡터 `[0.0]*1536`을 그대로 DB에 저장하면 유사도 검색이 오염된다.

---

## 8. Mobile 현황 **[확인]**

### 구성

| 항목 | 실측 |
|---|---|
| 형태 | Bare React Native 0.86, React 19.2.3, TypeScript 5.8.3 |
| Navigation | React Navigation 7 — Bottom Tab 4개(Map/Search/AI/AR) + Stack(BuildingDetail, FloorMap) |
| 서버 상태 | TanStack Query — `useBuildings.ts`, `useRagSearch.ts` 2곳 |
| 클라이언트 상태 | Zustand — `authToken`, `userLocation` 2개 필드만 |
| HTTP | Axios 1.18.1. `apiClient`(API_BASE_URL) + `aiClient`(AI_BASE_URL) 2개 인스턴스 |
| 환경변수 | `react-native-dotenv` → `@env` (`API_BASE_URL`, `AI_BASE_URL`, `GOOGLE_MAPS_API_KEY`) |
| 지도 | `react-native-maps` 1.29. Android만 `PROVIDER_GOOGLE`, iOS는 Apple Maps |
| 카메라 | `react-native-vision-camera` 5.1.0 — `ARScreen`에서 사용 |
| 스타일링 | **StyleSheet 전용.** 6개 화면 모두 `StyleSheet.create` |

### 스타일링 실태 — 과업 전제와 불일치

| 점검 항목 | 결과 |
|---|---|
| `nativewind` 의존성 | 선언됨 (`^4.2.6`), `tailwindcss@^3.4.17` |
| `className` 사용 | **0건** |
| `tailwind.config.js` | **없음** |
| `global.css` | **없음** |
| Metro 연동 | **없음** (`metro.config.js`는 기본 설정 그대로) |
| Babel 연동 | **없음** (`react-native-dotenv`만) |
| `nativewind-env.d.ts` | **없음** |

> **결론:** NativeWind는 설치만 된 **미사용 의존성**이다. "NativeWind 4 → Uniwind 전환"이 아니라 "StyleSheet → Uniwind 신규 도입"이며, 작업량과 UI 회귀 위험이 지시서 §6의 전제보다 크다.

### AR / 네이티브 모듈 실태

- `GSCARModule` (iOS `.swift`+`.m`, Android `.kt`)가 제공하는 기능은 **`isARSupported()`와 `getSensorData()` 두 개뿐**이다. **[확인]**
- iOS는 `CMMotionManager`(CoreMotion), Android는 `Sensor.TYPE_ROTATION_VECTOR`로 방위각·피치·롤만 제공한다.
- **실제 ARKit/ARCore 세션은 구현되어 있지 않다.** ARKit은 `ARWorldTrackingConfiguration.isSupported` 가용성 조회에만, ARCore는 `ArCoreApk.checkAvailability`에만 쓰인다.
- `ARScreen`은 Vision Camera 프리뷰 + 센서 방위각 기반 2D 오버레이 방식이다(legacy `BuildView.java` 로직 계승).

> **결론:** 지시서 §9의 "Vision Camera ↔ ARKit/ARCore 세션 순차 전환"은 **아직 전환할 AR 세션 자체가 없다.** 현재는 카메라 세션 경합이 발생하지 않는 구조이며, 실제 AR 세션을 도입할 때 비로소 해당 설계가 필요해진다.
- Android 코드 주석이 모지바케 상태다(`GSCARModule.kt:16` `iOS GSCARModule ?? � ??/??/?`). 인코딩 손상 **[확인]**

### 스트리밍 실태

- **스트리밍 구현이 전혀 없다.** `AISearchScreen`은 `useRagSearch` → `searchRag()` → Axios POST 단발 호출이고, 응답 전체를 받아 `history`에 적는다. **[확인]**
- `ReadableStream`·SSE·`EventSource` 사용처 0건. RN 0.86에서의 지원 여부는 **[미확인]**

### 기타

- `mobile/.env`는 Git 미추적이며 이 세션에서 실기기용 LAN IP(`192.168.219.106:8080`)로 수정했다. 값은 비밀이 아니다.
- `GOOGLE_MAPS_API_KEY`가 **빈 값**이다. iOS는 Apple Maps라 무영향이나 Android 지도는 빈 화면이 된다. **[확인]**
- iOS `Info.plist`에 카메라·위치·모션·로컬네트워크 권한 설명과 `NSAllowsLocalNetworking` 설정 완료.
- 테스트: `jest` 설치됨, **테스트 파일 0건** **[확인]**

---

## 9. Infra / Delivery 현황 **[확인]**

### 포트 체계

| 서비스 | 컨테이너 | 호스트 바인드 | 비고 |
|---|---|---|---|
| postgres | 5432 | `127.0.0.1:55932` | nginx 비경유 |
| backend (Spring) | 8080 | `127.0.0.1:9680` | |
| ai-service | 8000 | `127.0.0.1:9780` | |
| nginx edge (옵션) | 80 | `127.0.0.1:9688` | `docker-compose.edge.yml` |

로컬 개발은 Spring 8080, AI 8003을 사용한다(문서 `실행-가이드.md` 기준은 8081/8003이나 이 세션에서 8080으로 확정).

### Nginx 2종

- `deploy/infra/nginx-gnuspace.conf` — 호스트 nginx 정본. `/api/`→9680, `/swagger-ui/`, `/api-docs`, `/actuator/health`, `/ai/`→9780(`rewrite ^/ai/(.*)$ /$1`)
- `deploy/docker/nginx/default.conf` — 컨테이너용. 동일 경로를 서비스명(`backend:8080`, `ai-service:8000`)으로 프록시

> 백엔드 교체 시 `/actuator/health`, `/swagger-ui/`, `/api-docs` 경로를 NestJS에서 유지하지 않으면 nginx·compose healthcheck·CI 스모크가 모두 깨진다.

### CI/CD 4종

| 워크플로 | 내용 | 전환 영향 |
|---|---|---|
| `backend-ci.yml` | JDK 21 + `./gradlew :backend:build -x test` + jar 업로드 | NestJS용 워크플로 신규 필요 |
| `ai-service-ci.yml` | Python 3.12 + import check | 영향 없음 |
| `mobile-android.yml` | Node 22 + JDK 21 + `assembleRelease`. typecheck·lint는 `continue-on-error: true` | Uniwind 도입 시 영향 |
| `deploy.yml` | self-hosted runner, `docker compose up -d --build`, health 스모크 | `9680/actuator/health` 의존 |

- Redis: **사용처 없음** **[확인]**
- 로그·모니터링·백업·롤백 절차: **[미확인]** (운영 서버 접근 없음)

---

## 10. Rules / Skills 점검 **[확인]**

### 적용 상태

| 파일 | 상태 |
|---|---|
| `CLAUDE.md` | 신규 개정판(249줄) 적용 |
| `MIGRATION-INITIAL-AUDIT.md` | 신규 개정판(226줄) 적용 |
| `.claude/README.md` | 키트 운영 안내서. **저장소 `README.md`(프로젝트 소개, Git 추적 중)를 덮어쓰지 않기 위해 이 경로에 배치** |
| `.claude/rules/` | 7종 보존 |
| `.claude/skills/` | 3종 보존 |

### `paths` 패턴 실측 — 전부 매칭, 수정 불필요

| 패턴 | 매칭 |
|---|---|
| `backend-nestjs/**/*.ts` | 15건 |
| `backend-nestjs/src/database/**/*` | 2건 |
| `backend-nestjs/src/modules/**/*.repository.ts` | 2건 |
| `scripts/migrate-sqlite-to-pg/**/*` | 2건 |
| `ai-service/**/*` | 6건 |
| `mobile/src/**/*api*` | 3건 |
| `docs/**/*openapi*` | 1건 |
| `.github/workflows/**/*` | 4건 |

`deploy/docker/nginx/default.conf`는 `**/nginx*.conf` 패턴에 걸리지 않으나 rule 06의 `deploy/**/*`가 커버한다.

### Skill frontmatter 검증

3종 모두 `name`·`description` 유효. 스택 충돌(Expo/Prisma/TypeORM/Redux Toolkit) 없음. 위험한 쉘 명령·설치 스크립트 없음(순수 절차 문서).

### 불일치 — 보고만, 자동 변경하지 않음

1. **rules 파일 네이밍이 3가지 기준에서 서로 다르다.** 현재 `01-backend-nestjs.md`~`07-documentation.md` / 신규 `README.md` §4 예시 `backend-nestjs.md`,`uniwind.md`,`camera-ar-lifecycle.md`,`streaming.md` / 통합 지시서 §4.1 `01-project-overview.md`~`13-deployment.md`. 신규 README가 "정비 목표 예시이며 조사 후 확정"이라 명시하므로 Phase 2에서 확정한다.
2. **누락된 rules:** Uniwind, Camera/AR Lifecycle, Streaming, Testing, Security에 해당하는 규칙 파일이 없다.
3. **누락된 Skills:** `mobile-camera-ar-lifecycle`, `rn-streaming-validation`, `mobile-feature-implementation` (CLAUDE.md §5.2 기준)
4. **공식 NestJS Agent Skills 미설치.** 설치 제안만 하고 승인 전 실행하지 않았다 → [AGENT-SKILLS.md](../development/AGENT-SKILLS.md)
5. **`CLAUDE.md` §2가 "Core Backend: NestJS"로 기술하나 실제 활성 백엔드는 Spring Boot다.** 목표 스택 표기이며 §2 본문이 "설치 여부를 뜻하지 않는다"고 명시하므로 모순은 아니다. 다만 저장소 `README.md`는 "Backend | Spring Boot 3.5"로 **현재 상태**를 기술하므로, 전환 완료 시점에 갱신해야 한다.

---

## 11. 목표 아키텍처 적합성 검토 (지시서 §5)

| # | 결정 | 판정 | 근거 |
|---|---|---|---|
| 1 | 모바일 외부 API를 NestJS 단일 진입점으로 | **조건부 적합** | 건물 API는 이미 단일 경로. 단 AI 호출이 FastAPI 직통이라 #2와 묶여야 함 |
| 2 | FastAPI를 내부 전용으로 | **위험** | `mobile/src/api/ai.ts`가 직접 호출 중. 내부화하면 모바일 수정 필수이고 nginx `/ai/` 공개 경로 폐쇄 필요. "모바일 미수정" 원칙과 정면 충돌 → 별도 승인 필요 |
| 3 | CRUD는 Drizzle, 공간연산은 parameterized SQL + SpatialRepository | **적합** | `spatial.repository.ts` 분리 구조 이미 작성. Drizzle `sql` 템플릿이 `$n` 바인딩 생성 확인 |
| 4 | geography/SRID/GIST/pgvector dimension 현 스키마 검증 | **적합 (검증 완료)** | geography(Point,4326), GIST, vector(1536) 모두 실측 확인 |
| 5 | Axios 유지 + AI 스트리밍은 Fetch 별도 Client | **조건부 적합** | 현재 스트리밍 0건이라 신규 구현. RN 0.86 `ReadableStream` 지원 여부 미검증 → 검증 선행 |
| 6 | Zustand=client state, TanStack Query=server state | **적합** | 현재 이미 분리됨. 서버 응답 중복 저장 없음 |
| 7 | Uniwind 무료 + Tailwind 4 + RN 0.86 호환 | **보류** | 전환 원본(NativeWind)이 미사용 상태. 실익·범위 재평가 필요 (§8 참조) |
| 8 | Vision Camera ↔ ARKit/ARCore 순차 전환 | **보류** | 전환할 AR 세션이 아직 없음. 실제 AR 도입 시점에 설계 |
| 9 | Redis + BullMQ는 요구 발생 시 | **적합** | 현재 장시간·대량 작업 없음. 미도입 타당 |
| 10 | Flyway → Drizzle migration 소유권·Baseline | **조건부 적합** | Flyway 이력 2건 정상 적용 확인. Baseline 전략 수립 후에만 진행 |

---

## 12. 미확인 항목

| 항목 | 사유 |
|---|---|
| Android 빌드·에뮬레이터·실기기 동작 | Android SDK 미설치 |
| iOS 실기기 앱 동작 | 빌드 미실행 |
| 운영 서버 상태, 로그, 모니터링, 백업·롤백 | 접근 권한 없음 |
| `deploy/.env` 실제 값 | 열람하지 않음(정책) |
| OpenAI API 실제 호출 결과 | 키 미설정. 폴백 경로만 코드로 확인 |
| RN 0.86 `ReadableStream`/SSE 지원 | 검증 미실시 |
| Uniwind 무료 기능(Pro 경계) 범위 | 공식 문서 미조회. npm 패키지는 MIT, `tailwindcss>=4` 요구 확인됨 |
| NestJS API 실제 동작·응답 호환성 | 실행 불가 상태 |

---

## 13. 산출물

| 문서 | 내용 |
|---|---|
| `docs/migration/INITIAL-AUDIT.md` | 본 문서 |
| `docs/migration/API-INVENTORY.md` | 엔드포인트별 실제 계약·상태코드·호출 주체 |
| `docs/migration/DATABASE-INVENTORY.md` | 테이블·인덱스·PostGIS·pgvector·Flyway 실측 |
| `docs/migration/MIGRATION-PLAN.md` | 단계별 범위·순서·위험·검증·승인 시점 |
| `docs/development/AGENT-SKILLS.md` | Skill 설치 현황·후보·승인 필요 사항 |
| `docs/migration/baseline/spring/` | Spring Boot 실제 응답 22건 + 상태코드 (차분 검증 기준선) |
| `docs/migration/baseline/capture.sh` | 베이스라인 재수집 스크립트 |
