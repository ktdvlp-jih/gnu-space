# GNU-SPACE 전환 착수 — 최초 저장소 조사 지시서

> **이 문서는 최초 작업용이다.** 이번 단계에서는 기존 저장소를 실제로 조사하고 전환 계획을 수립한다. 애플리케이션 코드 전환, 패키지 설치, DB 변경, 운영 작업은 수행하지 않는다.

## 1. 목표

현재 GNU-SPACE 저장소를 근거 기반으로 조사해 Spring Boot 기반 백엔드에서 NestJS + Fastify로 전환하기 위한 현황, 유지해야 할 기존 계약, DB 위험, 모바일·AI 영향 범위 및 단계별 실행 계획을 작성한다.

작업 시작 시 반드시 저장소 루트의 `CLAUDE.md`와 기존 `.claude/rules/`, `.claude/skills/`를 먼저 읽는다. 이 Kit의 목표 스택을 실제 구현 상태로 오해하지 않는다.

## 2. 조사 원칙

- 문서보다 실제 코드·설정·DB 스키마를 우선 확인하되, 서로 다르면 불일치로 기록한다.
- 확인 사실, 문서에서만 확인한 내용, 추정, 미확인 항목을 분리한다.
- 폴더명·API·버전·테이블·환경변수 이름을 추측하지 않는다.
- 접근 권한이 없는 DB·서버·스토어·실기기 검증은 미확인으로 남긴다.
- 민감값은 조회·출력하지 않는다. `.env`는 변수명만 필요할 때 확인하고 값은 마스킹한다.
- 기존 사용자 변경사항과 미커밋 파일을 보존한다.

## 3. 조사 범위

### 3.1 저장소 및 개발 환경

1. Git root, 현재 branch, working tree, uncommitted changes, 최근 커밋 흐름을 확인한다.
2. 실제 최상위 디렉터리와 하위 구조를 출력한다.
3. 다음 경로가 실제 존재하는지 확인한다. 존재하지 않는 폴더를 새로 만들지 않는다.
   - 기존 Spring Boot 백엔드 (`backend/` 등 실제 경로)
   - NestJS 백엔드 후보 (`backend-nestjs/` 등 실제 경로)
   - FastAPI 서비스 (`ai-service/` 등 실제 경로)
   - React Native 앱 (`mobile/` 등 실제 경로)
   - `scripts/`, `deploy/`, `docs/`, `.claude/`
4. Node, package manager, Java, Python, Android SDK, Xcode 등 개발 환경의 버전과 실제 실행 명령을 확인한다.
5. `package.json`, lockfile, Gradle, `pyproject.toml`, requirements, Docker Compose, Nginx, CI 설정을 확인한다.

### 3.2 기존 Spring Boot 백엔드

- Controller, Request/Response DTO, Service, Repository, Entity, Mapper, Security, Config 구조
- 인증·인가, JWT·세션, CORS, validation, 예외 응답, logging
- QueryDSL 및 복잡한 Native SQL/JPQL
- Flyway migration 파일, 적용 기준, schema baseline과 실행 설정
- 외부 API, 파일 업로드, 지도·검색·AI 호출 연계
- 주요 비즈니스 기능과 배치·스케줄 작업

기존 프로젝트가 문서와 다르면 실제 빌드 설정과 코드를 기준으로 차이를 기록한다.

### 3.3 기존 NestJS 코드 또는 이전 작업물

- 현재 존재 여부와 구현 범위를 확인한다.
- Module, Controller, Service, Repository, DTO, Guard, Interceptor, Filter 구조
- Fastify Adapter 및 플러그인 구성
- Drizzle schema, DB connection, migration, transaction 사용
- 기존 API가 실제로 구현되어 있는지와 기존 Spring Boot API와의 차이
- 테스트 및 실행·빌드 상태

아직 NestJS 코드가 없다면 임의로 생성하지 말고 미착수로 기록한다.

### 3.4 Database / PostgreSQL / PostGIS / pgvector

안전한 read-only 접근이 이미 제공되어 있을 때에만 조회한다. 접속 정보가 없으면 migration 파일·schema dump·코드에서 확인 가능한 범위만 조사한다.

- DB 엔진 및 버전, schema, table, column, type, nullable, default
- PK, FK, unique, check, 일반 index, GIST index
- `geography` / `geometry` 실제 타입과 SRID, coordinate dimension
- 공간 검색 함수·좌표 순서·거리 단위·radius 계산
- pgvector 확장 버전 및 vector column dimension
- Flyway 전체 파일, 적용 여부를 확인할 수 있는 metadata, baseline 상태
- 주요 테이블 데이터 규모는 권한과 비용을 확인할 수 있을 때만 조회한다.

기존 테이블 후보:

- `campus`
- `building`
- `building_alias`
- `department`
- `floor_map`
- `campus_document`

위 목록은 초기 조사 힌트일 뿐이다. 실제 DB에서 확인되지 않으면 존재하는 것으로 기록하지 않는다.

### 3.5 FastAPI / AI 서비스

- FastAPI 앱 진입점, router, Pydantic schema, service, repository, dependency 구조
- RAG, Vision, Embedding 관련 실제 endpoint와 입출력 schema
- 모델/API provider, embedding model 및 dimension, chunking·전처리
- DB 연결 방식과 데이터 읽기·쓰기 책임
- timeout, retry, fallback, 예외 처리, 비동기 처리
- NestJS와 모바일이 FastAPI를 직접 호출하는지 여부
- AI endpoint가 외부에 노출되는 경로와 인증·네트워크 통제

AI 기능이 문서에만 있고 코드가 없으면 구현된 기능으로 보고하지 않는다.

### 3.6 React Native Mobile

- Bare RN 여부, RN/React/TypeScript 버전, Android/iOS 네이티브 구조
- Navigation, 화면, 공통 컴포넌트, 디자인·스타일링 구조
- Axios 등 API Client, base URL, 인증/토큰 갱신, 오류 처리
- Zustand, TanStack Query 등 상태 관리의 실제 사용처
- API 호출 경로와 화면별 request/response type
- Map, location permission, Vision Camera, ARKit/ARCore 연동 현황
- 앱 lifecycle, Background/Foreground, 카메라 권한·세션 제어
- Android/iOS 빌드 설정, signing 관련 민감값 존재 여부(값은 열람·출력하지 않음)
- 테스트 및 실제 기기 검증 현황

### 3.7 Infra / Delivery

- Dockerfile, Compose, Nginx, 환경별 설정, volume/network/healthcheck
- NestJS와 FastAPI 내부 통신 및 포트·경로 노출
- Redis 사용 여부 및 현재 비동기 작업 구조
- GitHub Actions 또는 다른 CI/CD workflow
- 로그, 모니터링, backup, restore, 배포·rollback 절차
- 실제 운영·개발 환경을 구분하고, 확인되지 않은 운영 상태를 추정하지 않는다.

### 3.8 Rules / Skills 점검

- 루트 `CLAUDE.md`가 실제 저장소 구조와 목표 기술을 반영하는지 확인한다.
- `.claude/rules/`의 각 파일과 `paths` 패턴이 실제 디렉터리에 일치하는지 확인한다.
- `.claude/skills/`의 각 Skill에 `SKILL.md`가 있는지, YAML frontmatter의 `name`과 `description`이 유효한지 확인한다.
- Skill이 실제 GNU-SPACE 스택과 일치하는지 확인한다. Expo, Prisma, TypeORM, Redux Toolkit, NativeWind Pro 등 현재 기준과 다른 지침은 별도 표시한다.
- 관련 Skill을 실제 작업에 적용할 수 있는지, 중복·충돌·위험한 명령이 있는지 점검한다.
- 누락된 Skill이나 외부 Skill 설치가 필요하면 후보·출처·설치 방법·위험·호환성을 보고한다. 승인 전 설치하지 않는다.
- 기존 rules/skills를 삭제·덮어쓰지 않는다.

## 4. API Inventory 작성 기준

실제 Controller/Router 및 모바일 API Client를 함께 읽어 API 목록을 만든다. 문서에 적힌 경로만으로 스펙을 만들어내지 않는다.

각 API에 다음 정보를 기록한다.

| 항목 | 내용 |
|---|---|
| Owner | 현재 구현 서비스·파일 |
| Method / Path | 실제 HTTP Method와 경로 |
| Input | Path, Query, Headers, Body |
| Output | 성공 응답의 실제 JSON 구조 |
| Status / Error | 상태 코드와 오류 응답 |
| Auth | 인증·인가 정책 |
| Consumer | 호출하는 모바일 화면·서비스 |
| Target | NestJS 이전 여부 또는 FastAPI 유지 여부 |
| Risk | 호환성·데이터·보안 위험 |

기존 앱이 의존하는 필드·null 처리·정렬·페이지네이션·오류 형식은 별도로 표시한다.

## 5. 목표 아키텍처 적합성 검토

아래 결정을 기존 코드와 실제 제약에 비춰 검토한다. 검토를 위해 기술을 임의로 설치하거나 교체하지 않는다.

1. 모바일 외부 API는 NestJS + Fastify를 단일 진입점으로 한다.
2. FastAPI는 RAG·Vision·Embedding 전용 내부 서비스로 둔다. 모바일의 직접 호출 여부는 제거 계획과 호환성 위험을 제시한다.
3. 일반 CRUD는 Drizzle + `pg`, PostGIS 공간 연산은 parameterized SQL 기반 SpatialRepository로 분리한다.
4. 기존 geography/geometry, SRID, GIST 및 pgvector dimension은 현재 스키마에서 검증한다.
5. Axios는 일반 REST에 유지하고 AI streaming은 Fetch 기반 별도 Client로 검증한다. `ky`는 RN 호환성 확인 전 도입하지 않는다.
6. Zustand는 client state, TanStack Query는 server state로 책임을 분리한다.
7. Uniwind는 무료 기능만 사용하고 Tailwind CSS 4 및 실제 RN 버전 호환성을 검증한다.
8. Vision Camera와 ARKit/ARCore는 카메라 세션 순차 전환을 기본으로 한다.
9. Redis + BullMQ는 장시간 AI·대량 Embedding 등 실제 비동기 처리 요구가 있을 때만 도입한다. Python Worker와의 Queue 공유 가능성을 추측하지 않는다.
10. 기존 Flyway 이력과 적용 상태를 확인하고 Drizzle migration 소유권·Baseline 전환 계획을 수립한다.

각 결정별로 `적합`, `조건부 적합`, `보류`, `위험` 중 하나를 부여하고 근거를 적는다.

## 6. 생성·갱신할 산출물

`docs/`가 실제로 존재하는지 먼저 확인한다. 기존 파일이 있으면 내용을 읽고 갱신할지 별도 파일로 만들지 판단한다. 중복 문서를 만들지 않는다.

최초 감사 결과는 다음 문서로 정리한다.

- `docs/migration/INITIAL-AUDIT.md` — 저장소·기술·서비스별 현재 상태와 확인 근거
- `docs/migration/API-INVENTORY.md` — 실제 API 계약 및 호출 주체
- `docs/migration/DATABASE-INVENTORY.md` — 실제 DB schema, PostGIS, pgvector, Flyway 현황
- `docs/migration/MIGRATION-PLAN.md` — 단계별 전환 범위·순서·의존성·위험·검증 기준
- `docs/development/AGENT-SKILLS.md` — 설치된 Skill, 미설치 후보, 적용 영역, 승인 필요 여부

폴더가 없으면 문서 산출을 위해 필요한 최소 경로만 만들 수 있다. 애플리케이션 소스 구조나 설정 파일은 생성하지 않는다.

문서 작성 전 기존 `.claude/rules/`, `.claude/skills/`, `CLAUDE.md`의 수정이 필요한 부분이 발견되면 보고서에 수정 제안을 기록한다. 최초 조사 단계에서 기존 지침 파일을 자동 변경하지 않는다.

## 7. 권한 범위 — 2026-11-26 사용자 승인으로 개정

> **개정 이력:** 최초 조사 단계(§1~§6)는 완료됐다. 사용자가 2026-11-26에 DB 쓰기, 패키지 설치, Skill 설치를 승인했다. 아래는 개정된 권한 범위이며, 이전 "읽기 전용" 제약을 대체한다.

### 7.1 승인된 작업

| 영역 | 승인 범위 | 조건 |
|---|---|---|
| **DB 쓰기** | 로컬 개발 DB(`gnu_space`)의 schema 변경, migration 실행, baseline 등록 | 실행 전 영향 범위를 보고한다. 테스트 DB에서 먼저 검증한다 |
| **패키지 설치** | `backend-nestjs/` 및 필요한 워크스페이스의 npm 의존성 추가 | 목적·대체 가능성·현재 Node/Nest 버전 호환성을 확인하고 기록한다. lockfile 변경 허용 |
| **Agent Skill 설치** | 공식 NestJS Skill 등 출처가 검증된 Skill | 프로젝트 `.claude/skills/` 범위. 전역 설치 금지. 기존 Skill 덮어쓰기 금지 |
| **애플리케이션 코드 구현** | `backend-nestjs/` 신규 구현 및 규칙 위반 수정 | 기존 Spring Boot 소스는 보존한다 |
| **문서 생성·갱신** | `docs/` 하위 | 확인 사실과 미확인을 구분한다 |

### 7.2 여전히 금지하는 작업

승인 범위가 확대되어도 아래는 **별도 승인 없이 수행하지 않는다.** (`CLAUDE.md` §4 §7 유지)

- `DROP TABLE`, `TRUNCATE`, DB 초기화, 기존 행·ID 삭제·변경
- `flyway_schema_history` 초기화·행 삭제·수정
- 적용 완료된 migration 파일(`V1__init.sql`, `V2__campus_document.sql`)의 의미 변경
- **운영 DB 접속·변경**, 운영 자동 migration
- 기능 동등성 검증 전 Spring Boot 소스 삭제
- FastAPI·React Native의 요청 범위 밖 재작성
- 대량·고비용 쿼리를 운영 환경에서 실행
- Docker 서비스 생성·변경·재시작
- Nginx/서버 설정의 운영 반영
- **Git commit / push**, 배포, 외부 계정 연결
- 실제 `.env`, 인증정보, 토큰, API Key 출력·커밋
- 전역 패키지·전역 Skill 설치
- 권한 확인 우회 옵션(`--dangerously-skip-permissions` 등)

### 7.3 DB 쓰기 작업 시 절차

1. 대상 DB가 로컬 개발 DB인지 확인한다(`gnu_space` / `localhost:5432`).
2. 변경 전 상태를 기록한다(테이블 행 수, `flyway_schema_history`, 인덱스).
3. 가능하면 **별도 테스트 DB에서 먼저** 실행해 검증한다.
4. 모든 DDL은 `IF NOT EXISTS` 등 멱등 형태로 작성한다.
5. 실행 후 변경 전 기록과 대조해 의도하지 않은 변경이 없음을 확인한다.
6. 결과를 보고한다. 실패 시 되돌리는 방법을 함께 제시한다.

## 8. 최종 결과 보고 형식

최초 감사 완료 후 아래 순서로 보고한다.

1. **요약:** 현재 전환 준비도와 가장 큰 위험 3개
2. **저장소 현황:** 실제 폴더 구조, branch, 미커밋 변경
3. **기술 스택:** 현재 구현·설치 스택과 목표 스택의 차이
4. **Spring Boot:** 기능·모듈·인증·DB·외부 연동 현황
5. **NestJS:** 기존 구현 여부, 누락된 기능, 전환 대상
6. **Database:** 테이블·관계·인덱스·PostGIS·pgvector·Flyway 현황
7. **FastAPI:** endpoint·모델·DB 접근·NestJS 연동 위험
8. **Mobile:** 화면·상태·API·Map·Camera·AR·네이티브 빌드 영향
9. **Streaming:** 현재 구현과 Fetch/ReadableStream 검증 필요 사항
10. **Uniwind:** 현재 스타일링 상태와 무료 기능 전환 영향
11. **Rules / Skills:** 설치된 파일, 실제 적용 가능한 Skill, 누락·충돌, 설치 후보 및 승인 필요 사항
12. **Migration Plan:** 단계별 선후 관계, 기능별 우선순위, 예상 위험과 검증 항목
13. **산출물:** 생성·갱신한 문서 경로
14. **미확인:** 권한·환경·실기기·운영 접근이 없어 확인하지 못한 항목
15. **다음 작업 제안:** 구현을 시작할 첫 단계와 선행 조건

## 9. 단계 분리 원칙

최초 조사 후 즉시 전체 전환을 시작하지 않는다. 먼저 사용자가 감사 결과와 이행 계획을 검토하도록 결과를 제시한다. 실제 구현은 다음과 같이 별도 작업 단위로 나눈다.

1. 기존 API·DB 기준선 확정 및 테스트 작성
2. NestJS 기반·공통 모듈·인증·오류 처리 구성
3. Drizzle 연결 및 기존 DB와 migration 소유권 전환 계획 실행
4. 기능별 API 이전과 API Contract 검증
5. FastAPI 내부 통신 및 장시간 작업 구조 결정
6. Mobile API Client·상태 관리 점진 전환
7. Uniwind 단계적 적용
8. Streaming 검증·구현
9. Camera/AR 세션 전환 검증
10. 통합 테스트·배포·rollback 문서화

각 단계의 완료 조건과 사용자 승인 시점을 먼저 제시한다. 데이터·계약·운영에 영향을 주는 다음 단계로 자동 진행하지 않는다.
