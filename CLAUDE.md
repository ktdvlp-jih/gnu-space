# GNU-SPACE — Claude Code Project Guide

> 프로젝트 공통 원칙과 기술 선택 기준. 실제 저장소의 코드·설정·DB가 이 문서와 다르면 추측으로 맞추지 말고 근거를 확인한 뒤 차이를 보고한다.

## 1. 프로젝트 목적

GNU-SPACE는 2018년 GNUMap2(경상국립대학교 캠퍼스 지도 서비스)를 Android/iOS 앱으로 재구현하고 확장하는 프로젝트다.

- 핵심 기능: 캠퍼스 지도, 건물 검색·상세, 학과·호실 정보, 층별 지도, 주변 건물 검색
- AI 기능: RAG 기반 질의응답, 건물 이미지 인식(Vision), Embedding 동기화
- 확장 기능: AR 기반 캠퍼스 안내
- 원칙: 기존 기능과 데이터의 의미를 보존하면서 모바일·백엔드·AI를 분리된 책임으로 설계한다.

## 2. 목표 기술 스택

| 영역 | 기준 기술 | 적용 원칙 |
|---|---|---|
| Mobile | Bare React Native, TypeScript, React 19, React Native 0.86 | Expo 전환을 임의로 진행하지 않는다. 기존 네이티브 설정을 먼저 확인한다. |
| Navigation | React Navigation 7 | 프로젝트에 설치된 실제 버전과 API를 따른다. |
| Client state | Zustand | 화면/UI 등 클라이언트 상태에 사용한다. |
| Server state | TanStack Query | 서버 데이터의 조회·캐시·동기화에 사용한다. |
| REST client | Axios | 일반 REST 요청에 유지한다. 인증·토큰 갱신·공통 오류 처리 정책을 보존한다. |
| Streaming client | Fetch 기반 전용 모듈 | SSE/ReadableStream의 RN 0.86 실제 지원 여부를 검증한 후 사용한다. 필요 시 ky를 비교하되 무조건 교체하지 않는다. |
| Styling | Uniwind 무료 기능 + Tailwind CSS 4 | Pro 전용 기능·유료 라이선스 기능을 사용하지 않는다. 기존 스타일 구조와 네이티브 호환성을 확인한 후 적용한다. |
| Map | react-native-maps | 플랫폼별 설정, 권한, 지도 제공자 설정을 확인한다. |
| Camera | Vision Camera | 카메라 세션의 생명주기와 권한을 명시적으로 관리한다. |
| AR | ARKit / ARCore 네이티브 연동 | Vision Camera와 동시에 같은 카메라를 소유하지 않도록 세션을 순차 전환한다. |
| Core API | NestJS + Fastify Adapter + TypeScript | 모바일 외부 요청의 단일 진입점(API Gateway/BFF)이다. |
| ORM / DB driver | Drizzle ORM + `pg` | 일반 CRUD·트랜잭션에 사용한다. Prisma·TypeORM 등을 별도 승인 없이 추가하지 않는다. |
| Database | PostgreSQL 17 + PostGIS + pgvector | 업무 데이터의 정본(Source of Truth)이다. 실제 운영 스키마를 먼저 확인한다. |
| AI API | FastAPI + Python 3.12 | RAG·Vision·Embedding 등 AI 전용 내부 서비스다. |
| Cache / Queue | Redis + BullMQ (선택 도입) | 초기 필수 구성으로 간주하지 않는다. 비동기 작업 요구가 확인될 때 도입한다. |
| Deployment | Docker Compose + Nginx + GitHub Actions | 현재 배포 구조와 비밀값 관리 방식을 우선 조사한다. |

기술 버전은 목표 기준이지 설치 여부를 뜻하지 않는다. 실제 `package.json`, lockfile, Python 의존성 파일, 네이티브 프로젝트 및 실행 환경을 확인한 뒤 호환 버전을 확정한다. 최신 버전을 근거 없이 일괄 업그레이드하지 않는다.

## 3. 목표 아키텍처와 책임 경계

```text
Bare React Native App
        |
        | HTTPS /api/v1/*
        v
NestJS + Fastify (외부 API 단일 진입점 / BFF)
        |                         \
        | Drizzle + pg              \ 내부 HTTP
        v                            v
PostgreSQL 17                  FastAPI (AI 전용)
  ├─ PostGIS                       ├─ RAG
  └─ pgvector                      ├─ Vision
                                  └─ Embedding

Nginx: 외부 경로와 내부 서비스 접근을 통제
Redis + BullMQ: 필요성이 확인된 비동기 작업에 한해 선택 도입
```

- **React Native**: UI, 네이티브 지도·카메라·AR 기능을 담당한다. 서버 도메인 규칙을 중복 구현하지 않는다.
- **NestJS**: 인증, 사용자, 캠퍼스, 건물, 검색, 주변 검색, 층별 지도 등 일반 서비스 API를 제공한다. 모바일의 외부 API 진입점이다.
- **FastAPI**: Python 생태계가 필요한 RAG·Vision·Embedding 기능을 담당한다. 기본적으로 모바일에서 직접 호출하지 않으며 NestJS가 내부 서비스로 호출한다.
- **PostgreSQL**: 서비스의 데이터 정본이다. NestJS와 FastAPI의 DB 접근 범위·쓰기 책임은 현재 코드와 데이터 소유권을 조사한 뒤 명시한다. 동일 데이터를 두 서비스가 무계획하게 중복 갱신하지 않는다.
- **Nginx**: 외부 공개 경로, TLS, 업로드 크기, 타임아웃, 내부 서비스 접근을 통제한다. FastAPI의 직접 공개 여부는 보안 요구를 확인하기 전까지 허용하지 않는다.

NestJS와 FastAPI의 내부 통신에는 명확한 요청·응답 스키마, timeout, 오류 매핑, request/correlation ID, 인증 또는 내부 네트워크 경계를 둔다. 네트워크 오류를 무조건 재시도하지 말고 작업의 멱등성을 먼저 확인한다.

## 4. 반드시 지킬 프로젝트 원칙

1. **쓰기 전에 읽는다.** 대상 코드, 인접 모듈, 테스트, 설정, DB 스키마, 문서를 먼저 읽는다.
2. 실제 소스와 DB를 문서보다 우선해 확인하되, 서로 다르면 차이를 보고하고 임의로 정본을 정하지 않는다.
3. 기존 API 계약(URL, Method, Query/Body, 응답 JSON, 상태 코드, 인증)을 확인한 후 이전한다.
4. 기존 기능 동등성이 확인되기 전까지 Spring Boot 코드를 삭제하지 않는다.
5. 기존 DB 데이터와 마이그레이션 이력은 보호 대상이다. DROP, TRUNCATE, 초기화, 기존 migration 파일의 의미 변경을 금지한다.
6. 기존 FastAPI와 React Native는 요청 범위 밖에서 전면 재작성하지 않는다.
7. 사용자가 요청하지 않은 라이브러리·인프라·아키텍처를 추가하지 않는다.
8. 실행하지 않은 빌드·테스트·배포를 성공했다고 보고하지 않는다.
9. 실제 `.env`, 토큰, API Key, 비밀번호, 개인정보를 출력하거나 커밋하지 않는다.
10. 운영 DB 변경, 데이터 삭제, 운영 배포, Git push, 파괴적 명령, 외부 계정 연결, 의존성 설치·삭제는 사전 승인 없이 실행하지 않는다.

## 5. Skill 적용 정책 — 설치만 하고 방치하지 말 것

Skill은 반복 작업의 절차와 전문 지침이다. 프로젝트 규칙은 `CLAUDE.md`와 필요 시 `.claude/rules/`에 두고, 단계별 수행 방법은 `.claude/skills/<skill-name>/SKILL.md`에 둔다.

### 5.1 모든 작업의 Skill 확인 절차

1. 작업 요청을 읽고 대상 영역(backend, mobile, database, AI, camera/AR, streaming, migration, deployment)을 식별한다.
2. `.claude/skills/`의 Skill 이름과 각 `SKILL.md`의 YAML frontmatter `description`을 확인한다.
3. 작업과 직접 관련된 Skill의 `SKILL.md` 및 필요한 참조 파일을 읽는다. 자동 발견에만 의존하지 말고 중요한 절차를 실제로 확인한다.
4. 한 작업에 여러 Skill이 필요하면 중복·충돌을 확인하고 함께 적용한다.
5. Skill 지침이 이 문서의 데이터 보존·보안·API 호환성 원칙과 충돌하면 이 문서의 안전 원칙을 우선하고 충돌을 보고한다.
6. 관련 Skill이 없으면 작업 중 즉흥적으로 규칙을 생략하지 않는다. 안전한 범위에서 초안을 제안하고, 프로젝트에 추가할지 사용자 승인을 받는다.
7. 작업 종료 보고에 **적용한 Skill 이름과 적용한 절차**, 미적용 Skill이 있다면 이유를 기록한다.

Skill을 읽었다는 사실만으로 적용 완료라고 보고하지 않는다. 해당 Skill이 요구한 체크리스트·검증·산출물이 실제 변경과 결과에 반영되어야 한다.

### 5.2 프로젝트 전용 Skill 기준

기존 `.claude/skills/`를 조사하고 아래 기능의 Skill이 없거나 내용이 오래된 경우 생성·갱신안을 제시한다. 기존 사용자 정의 Skill을 승인 없이 덮어쓰지 않는다.

- `gnu-space-migration`: Spring Boot에서 NestJS로 기능·데이터·API를 안전하게 이전
- `api-contract-verification`: 구 API와 NestJS API의 계약·응답 호환성 비교
- `postgis-query`: PostGIS SQL의 좌표계·거리 단위·인덱스·실행 계획 검증
- `mobile-camera-ar-lifecycle`: Vision Camera와 ARKit/ARCore의 카메라 세션 전환·앱 생명주기 검증
- `rn-streaming-validation`: React Native에서 SSE/ReadableStream 및 중단·재연결 동작 검증
- `mobile-feature-implementation`: RN 화면·상태·API·접근성·플랫폼별 동작 구현 절차

각 Skill에는 최소한 `name`, 구체적인 `description`이 포함된 YAML frontmatter와 재현 가능한 단계, 완료 기준, 금지 사항을 둔다. 단순 기술 설명을 복사하는 대신 이 프로젝트의 실제 구조와 결정에 맞춘다.

### 5.3 외부 Skill 설치

- 공식 출처, 저장소 소유자, 라이선스, 최근 변경, `SKILL.md`, 설치 스크립트와 실행 명령, 파일 변경 범위, 현재 스택 호환성을 확인한다.
- NestJS 공식 Skill은 우선 도입 후보로 조사한다. 설치 명령은 README의 공식 문서 링크에서 실행 시점에 재확인한다.
- React Native, React Navigation, Drizzle/PostgreSQL, Testing, Uniwind 관련 외부 Skill은 실제 내용이 프로젝트와 맞을 때만 채택한다.
- Prisma, TypeORM, Expo, Redux Toolkit 등 프로젝트가 채택하지 않은 전제를 강제하는 Skill은 그대로 적용하지 않는다.
- 설치 전 사용자에게 출처·설치 위치·명령·변경 파일·위험을 제시하고 승인을 받는다. 승인 전에는 설치하지 않는다.
- 중복 설치하지 않는다. 전역 설치보다 프로젝트 단위 `.claude/skills/` 설치를 우선 검토한다.
- `--dangerously-skip-permissions` 등 권한 확인을 우회하는 옵션을 사용하지 않는다.

## 6. NestJS 백엔드 규칙

- Fastify Adapter를 기준으로 한다. Express 전용 middleware/plugin을 호환성 확인 없이 추가하지 않는다.
- 기능 단위 Module로 구성하고 Controller는 HTTP 경계, Service는 유스케이스·업무 규칙, Repository는 DB 접근을 담당한다.
- DTO는 외부 입력·출력 계약을 명시한다. 프로젝트가 채택한 `class-validator` + `class-transformer`를 우선 확인하고 Zod를 동일 경계에 중복 도입하지 않는다.
- 인증·인가, validation, exception mapping, logging, request ID 정책을 공통화한다.
- `any`, 무분별한 type assertion, 빈 catch, 무의미한 추상화, N+1 조회를 피한다.
- 트랜잭션 범위와 외부 API 호출의 경계를 분리한다. DB 트랜잭션 안에서 느린 AI/외부 네트워크 작업을 수행하지 않는다.
- 비동기 작업은 중복 실행·재시도·상태 추적·실패 복구 전략을 명시한다.

## 7. Drizzle 및 PostgreSQL / PostGIS / pgvector 규칙

- Drizzle ORM + `pg`는 일반 CRUD, 관계 조회, 명확한 트랜잭션에 사용한다.
- PostGIS 공간 연산은 일반 ORM 모델에 억지로 끼워 맞추지 않는다. 파라미터 바인딩을 사용하는 `sql` 템플릿과 전용 `SpatialRepository`로 분리한다.
- `geography` 컬럼을 이유 없이 `geometry`로 변경하지 않는다. 실제 컬럼 타입, SRID, 차원, NULL 가능성, 인덱스 정의를 확인한다.
- 좌표 순서(longitude/latitude), SRID 변환, 거리 단위(meter 등), radius 경계, NULL 좌표, 지구 곡률을 검증한다.
- 공간 검색은 GIST 인덱스 유무와 실제 `EXPLAIN (ANALYZE, BUFFERS)` 결과를 확인한다. 운영 데이터에서 비용이 큰 분석 쿼리를 임의 실행하지 않는다.
- pgvector 컬럼은 실제 스키마를 확인한다. 기존 문서 기준 `vector(1536)`를 무검증으로 하드코딩하거나 dimension을 변경하지 않는다.
- SQL은 항상 파라미터 바인딩을 사용한다. 사용자 입력을 SQL 문자열에 직접 결합하지 않는다.
- Flyway에서 Drizzle migration으로 소유권을 넘기는 경우 Baseline, 기존 migration 이력, 적용된 DB 버전을 먼저 정리한다. 전환 전략 확정 전 운영 자동 migration을 금지한다.

## 8. FastAPI 및 AI 서비스 규칙

- FastAPI는 Python 3.12 기준을 목표로 하되 실제 실행 환경과 의존성을 확인한다.
- RAG, Vision, Embedding 등 AI 전용 책임을 유지한다. 일반 캠퍼스 CRUD를 FastAPI와 NestJS 양쪽에 중복 구현하지 않는다.
- 요청·응답 Pydantic schema를 명시하고 NestJS와 계약을 맞춘다.
- 모델·외부 AI API 호출은 timeout, 오류 분류, 비용·토큰 사용, 재시도 가능 여부를 고려한다.
- embedding dimension, 모델명, 전처리·청킹 방식, vector distance 기준을 DB와 함께 관리한다. 모델 변경 시 기존 벡터와의 호환성을 확인한다.
- AI 응답을 신뢰 경계 밖 입력으로 취급하고, SQL·명령·권한 판단에 무검증으로 사용하지 않는다.

## 9. 비동기 작업 — Redis / BullMQ는 선택 사항

- 짧고 동기적인 요청은 우선 동기 처리한다.
- 대량 embedding, 장시간 문서 분석, 재시도·진행 상태·예약 실행이 실제 필요할 때 Redis + BullMQ 도입을 검토한다.
- BullMQ는 Node/NestJS 작업 큐라는 점을 고려한다. Python FastAPI/Worker가 같은 큐를 직접 소비할 수 있다고 가정하지 않는다.
- Python worker가 필요하면 별도 작업 서비스, HTTP 내부 API, 또는 검증된 메시지 연동 방식을 비교한다. 직렬화·ack·retry·dead-letter·멱등성 정책을 문서화한다.
- gRPC는 성능·계약·스트리밍 요구가 실제로 확인될 때만 검토한다. 초기부터 복잡도를 추가하지 않는다.

## 10. React Native 상태·API 규칙

- Zustand: 로그인 UI 상태, 선택된 캠퍼스, 지도 UI 상태 등 클라이언트 상태에 사용한다.
- TanStack Query: 서버에서 받아온 건물·학과·층별 지도·검색 결과 등 서버 상태에 사용한다.
- 동일한 서버 응답을 Zustand와 TanStack Query에 중복 저장하지 않는다.
- Axios는 일반 REST 요청에 유지한다. 공통 base URL, 인증 헤더, refresh, timeout, 오류 변환 정책을 확인한다.
- AI 스트리밍 등 스트림 응답은 별도 Fetch 기반 Streaming Client로 분리한다. React Native 0.86 런타임에서 `ReadableStream`, SSE parser, abort, 앱 background, 연결 종료와 재연결을 검증한다.
- `ky`는 대안 후보일 뿐이다. RN 런타임·polyfill·SSE 호환성을 실제 검증하기 전 도입하지 않는다. Axios를 일괄 제거하지 않는다.
- API 응답 DTO와 화면 모델을 구분하고 서버 계약을 화면 컴포넌트에 흩뿌리지 않는다.

## 11. Uniwind 규칙

- Uniwind는 무료로 제공되는 기능만 사용한다. Pro 전용 기능, 유료 전용 테마·도구·컴파일 기능 또는 별도 라이선스가 필요한 기능을 도입하지 않는다.
- 설치 전에 현재 Uniwind 공식 문서, Tailwind CSS 4 지원, React Native 0.86 호환성, Metro 설정, Babel/TypeScript 설정을 확인한다.
- 기존 NativeWind 또는 StyleSheet 구현을 한 번에 전부 치환하지 않는다. 현재 코드와 화면 영향 범위를 확인하고 점진 전환한다.
- 전역 CSS 진입점, Metro 설정, theme token, dark mode, safe area, platform-specific 스타일을 문서화한다.
- 웹 CSS 속성이 React Native에서 모두 동작한다고 가정하지 않는다. 실제 지원 클래스와 플랫폼별 결과를 검증한다.

## 12. Vision Camera ↔ ARKit / ARCore 세션 규칙

- Vision Camera와 ARKit/ARCore가 동일한 물리 카메라 세션을 동시에 소유하도록 구현하지 않는다.
- 기본 정책은 **순차 세션 전환**이다.
- Vision Camera → AR: 카메라 컴포넌트 unmount, 세션 stop, 네이티브 리소스 해제를 확인한 뒤 AR Session을 시작한다.
- AR → Vision Camera: AR Session pause/stop 및 카메라 리소스 해제를 확인한 뒤 Vision Camera를 mount한다.
- 화면 전환뿐 아니라 앱 Background/Foreground, 권한 거부·회수, 전화·시스템 카메라 점유, 앱 종료·복귀 상황을 검증한다.
- 세션 전환 중 중복 mount, 검은 화면, 카메라 점유 오류, 메모리 누수, 권한 경합을 로그와 테스트로 확인한다.
- 동시 사용이 반드시 필요하다는 요구가 생기면 네이티브 카메라 세션 공유 가능성을 플랫폼별로 검토하고 별도 설계 승인 없이는 구현하지 않는다.

## 13. API 계약 및 보안

- 기존 앱이 실제로 사용하는 API를 소스에서 추출한다. 문서에 기재된 예시 경로만으로 신규 API를 추측하지 않는다.
- Method, path, query, body, headers, auth, status, response, pagination, error shape를 비교한다.
- 하위 호환성이 깨지는 변경은 버전·전환·앱 배포 전략을 제시한다.
- 인증 토큰과 민감 데이터는 안전한 저장소·전송·로그 정책을 따른다. 토큰을 일반 로그나 오류 메시지에 포함하지 않는다.
- 외부 API와 파일 업로드는 크기, MIME, 권한, timeout, rate limit을 확인한다.
- FastAPI 내부 API는 외부 공개를 기본 허용하지 않는다. 내부 인증 또는 네트워크 경계를 둔다.

## 14. 테스트 및 품질 기준

- NestJS: Module/Service/Controller 단위 테스트, API 통합 테스트, 인증·인가, validation, 예외, 트랜잭션.
- FastAPI: schema, route, AI 오류·timeout, mock 외부 모델, embedding dimension.
- DB: migration, FK, unique, NULL, PostGIS SRID·거리·경계값·GIST, pgvector dimension·검색.
- Mobile: Android/iOS 빌드, API 계약, 로딩·오류·빈 상태, Navigation, 상태 동기화.
- Streaming: 데이터 chunk 경계, 종료·취소, 끊김, 중복 이벤트, background/foreground, 메모리 사용.
- Camera/AR: 권한, 세션 전환, background/foreground, 재진입, 리소스 해제, 두 플랫폼 실기기 확인.
- 실행하지 못한 테스트는 `미실행`으로 표시하고 성공으로 추정하지 않는다.

## 15. 문서화 기준

실제 구조와 코드에 맞춰 다음 문서를 유지한다. 기존 문서가 있으면 중복 생성하지 말고 정확성을 확인해 갱신한다.

- `docs/architecture/SYSTEM-ARCHITECTURE.md`
- `docs/architecture/MOBILE-ARCHITECTURE.md`
- `docs/architecture/BACKEND-ARCHITECTURE.md`
- `docs/architecture/AI-ARCHITECTURE.md`
- `docs/architecture/CAMERA-AR-LIFECYCLE.md`
- `docs/architecture/STREAMING-ARCHITECTURE.md`
- `docs/migration/INITIAL-AUDIT.md`
- `docs/migration/API-INVENTORY.md`
- `docs/migration/DATABASE-INVENTORY.md`
- `docs/migration/MIGRATION-PLAN.md`
- `docs/development/TECH-STACK.md`
- `docs/development/LOCAL-SETUP.md`
- `docs/development/TESTING.md`
- `docs/development/AGENT-SKILLS.md`
- `docs/deployment/DEPLOYMENT.md`

문서에는 확인 사실, 문서상 주장, 추정, 미확인 사항을 구분한다. 비밀값은 기록하지 않는다.

## 16. 작업 시작·종료 프로토콜

### 시작

1. 현재 Git root, branch, working tree, uncommitted changes를 확인한다.
2. 대상 파일과 인접 구현·테스트·설정·문서를 읽는다.
3. 관련 Skill을 확인하고 `SKILL.md`를 읽어 작업에 적용한다.
4. 변경 대상, 제외 범위, 영향 영역(API/DB/Mobile/AI/Deployment), 검증 방법을 정리한다.
5. 데이터·계약·네이티브 설정에 위험이 있으면 구현 전에 영향도를 제시한다.

### 종료

1. 변경 파일과 목적을 요약한다.
2. 적용한 Skill과 적용 절차를 적는다.
3. 실행한 명령·테스트 및 실제 결과를 적는다.
4. 미실행 검증과 남은 위험을 구분한다.
5. API·DB·Mobile·AI·배포 영향 여부를 명시한다.
6. 사용자 승인 없이 commit, push, deploy 하지 않는다.

## 17. 명령 실행 및 권한 원칙

- `package.json`, lockfile, `pyproject.toml`, requirements, Makefile, Compose 파일을 먼저 읽고 프로젝트에서 정의한 명령을 사용한다.
- 패키지 설치·삭제, lockfile 변경, 전역 설치, Skill 설치는 목적·출처·변경 범위를 제시하고 승인받는다.
- DB 쓰기, migration 실행, 데이터 수정·삭제, 운영 접근, Docker 재시작은 환경과 영향 범위를 확인하고 승인받는다.
- 파괴적인 명령, 권한 우회, 시크릿 출력, 무단 Git commit/push, 운영 배포를 금지한다.
- 불확실한 최신 API는 실제 설치 버전의 공식 문서와 패키지 타입 정의를 확인한다.
