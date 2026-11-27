# GNU-SPACE Claude Code Kit

GNU-SPACE의 모바일·백엔드·AI 아키텍처를 일관되게 유지하고, Spring Boot 기반 기능을 NestJS로 안전하게 이전하기 위한 Claude Code 프로젝트 지침이다.

이 배포본은 요청한 **핵심 Markdown 문서 3개**로 구성한다.

```text
gnu-space-claude-kit/
├── CLAUDE.md
├── README.md
└── MIGRATION-INITIAL-AUDIT.md
```

`CLAUDE.md`는 프로젝트 상시 지침, `README.md`는 적용·운영 설명, `MIGRATION-INITIAL-AUDIT.md`는 최초 저장소 조사 작업 지시서다. 프로젝트 저장소에 기존 `.claude/rules/`와 `.claude/skills/`가 있다면 보존하고 아래 지침에 따라 점진적으로 정리한다. 이 Kit ZIP에는 세 문서 외에 별도 rules/skills 디렉터리를 중복 포함하지 않는다.

## 1. 적용 순서

1. ZIP을 풀고 세 파일을 GNU-SPACE Git 저장소 루트에 복사한다.
2. 기존 `CLAUDE.md`, `README.md`, `MIGRATION-INITIAL-AUDIT.md`가 있다면 즉시 덮어쓰지 않는다. Git diff 또는 별도 백업으로 기존 변경을 보존하고 병합한다.
3. 특히 기존 `.claude/rules/`, `.claude/skills/`, `.claude/settings.json`은 삭제하거나 일괄 교체하지 않는다.
4. Claude Code를 프로젝트 루트에서 실행하거나 세션을 다시 시작해 루트 `CLAUDE.md`를 읽게 한다.
5. 아래 최초 조사 프롬프트를 Claude Code에 전달한다.
6. 최초 조사 결과를 검토한 뒤, 별도 요청으로 실제 전환 작업을 단계별 진행한다.

> 이 Kit은 기존 저장소를 새 프로젝트로 초기화하는 도구가 아니다. 현재 코드·DB·네이티브 설정을 조사하고 안전한 전환 계획을 세우기 위한 지침이다.

## 2. 확정 목표 스택

| 영역 | 기술 | 비고 |
|---|---|---|
| Mobile | Bare React Native + TypeScript | React 19 / RN 0.86 기준, 기존 네이티브 프로젝트 확인 |
| Navigation | React Navigation 7 | 실제 설치 버전 우선 |
| Client state | Zustand | UI·클라이언트 상태 |
| Server state | TanStack Query | API 데이터·캐시 |
| REST API | Axios | 일반 REST 통신은 유지 |
| Streaming | Fetch 기반 별도 Client | RN에서 SSE/ReadableStream 검증 후 채택 |
| Styling | Uniwind 무료 기능 + Tailwind CSS 4 | Pro 전용 기능 금지 |
| Map / Camera / AR | react-native-maps / Vision Camera / ARKit·ARCore | 카메라 세션 순차 전환 |
| Core Backend | NestJS + Fastify + TypeScript | 모바일 외부 API의 단일 진입점 |
| ORM | Drizzle ORM + `pg` | CRUD·트랜잭션 |
| Spatial DB | PostgreSQL 17 + PostGIS | 전용 SpatialRepository + parameterized SQL |
| Vector DB | pgvector | 기존 dimension 실제 확인 |
| AI Backend | FastAPI + Python 3.12 | 내부 AI 서비스 |
| Queue | Redis + BullMQ | 비동기 요구 발생 시 선택 도입 |
| Infra | Docker Compose + Nginx + GitHub Actions | 기존 운영 구조 우선 조사 |

이 표는 목표 기준이다. 설치된 버전·기존 폴더·네이티브 설정을 확인하기 전에는 의존성 업그레이드나 폴더 재배치를 실행하지 않는다.

## 3. Claude Code Skills 적용 방법

### 3.1 Skill은 작업할 때 실제로 적용해야 한다

프로젝트 Skill은 일반적으로 다음 위치에 둔다.

```text
.claude/
└── skills/
    ├── gnu-space-migration/
    │   └── SKILL.md
    ├── api-contract-verification/
    │   └── SKILL.md
    ├── postgis-query/
    │   └── SKILL.md
    ├── mobile-camera-ar-lifecycle/
    │   └── SKILL.md
    └── rn-streaming-validation/
        └── SKILL.md
```

Claude Code는 Skill의 이름과 description을 바탕으로 관련 작업에서 사용할 수 있다. 다만 프로젝트에서는 자동 선택에만 의존하지 않는다. 작업 시작 시 `.claude/skills/`를 확인하고, 관련 `SKILL.md`와 필요한 참조 파일을 읽어 절차를 실제 작업에 반영한다. 작업 종료 보고에는 적용한 Skill과 체크리스트·검증 결과를 적는다.

### 3.2 권장 Skill 도입 우선순위

| 우선순위 | Skill 범위 | 적용 대상 | 정책 |
|---|---|---|---|
| 필수 | NestJS 공식 Agent Skills | NestJS 모듈·인증·DB·테스트·운영 | 공식 출처와 현재 설치 버전 확인 후 도입 |
| 필수 | `gnu-space-migration` | Spring Boot → NestJS 기능 이전 | 프로젝트 전용으로 작성·유지 |
| 필수 | `api-contract-verification` | 기존 API와 새 API 계약 비교 | 프로젝트 전용으로 작성·유지 |
| 필수 | `postgis-query` | PostGIS 쿼리·좌표·거리·인덱스 검증 | 프로젝트 전용으로 작성·유지 |
| 권장 | React Native / React Navigation | 모바일 화면·네이티브 기능 | RN 0.86, Bare RN, 현재 라이브러리와 호환될 때만 |
| 권장 | Drizzle / PostgreSQL / Testing | DB 접근·테스트 | Drizzle + `pg` + PostGIS 기준과 일치해야 함 |
| 권장 | Camera / AR / Streaming | 카메라 세션·SSE | 프로젝트 전용 Skill 우선 고려 |
| 선택 | 코드 리뷰·디버깅·문서화 | 반복 개발 작업 | 중복·과도한 규칙·유료 의존성 여부 확인 |

특정 커뮤니티 Skill 이름을 검색 결과만 보고 무조건 설치하지 않는다. `SKILL.md` 내용과 scripts를 먼저 열어 실제 전제 스택과 보안 위험을 검사한다.

### 3.3 NestJS 공식 Agent Skills 설치

NestJS 공식 문서는 기존 프로젝트에 공식 Skills를 추가할 때 다음 명령을 안내한다.

```bash
npx @nestjs/skills@latest add --agent claude
```

Claude Code 플러그인 설치 방식도 제공된다.

```bash
claude plugin marketplace add nestjs/agent-skills
claude plugin install nestjs@nestjs
```

두 방식을 중복 설치하지 않는다. 프로젝트 파일로 버전 관리하려면 프로젝트 단위 설치 방식을 우선 검토한다. 실행 직전 공식 문서에서 명령·옵션·설치 경로를 다시 확인한다.

공식 문서: https://docs.nestjs.com/first-steps#coding-agents

**설치 승인 절차:** Claude Code는 설치 전에 출처, 설치 명령, 설치 위치, 변경될 파일, 현재 버전과의 호환성을 사용자에게 제시하고 승인을 받아야 한다. 승인 전에는 `npx`, 플러그인 설치, 패키지 변경을 실행하지 않는다.

### 3.4 다른 Skill 검색·검증

Skills 생태계 CLI를 사용해 검색할 수 있으나, CLI 설치와 Skill 설치는 별도 승인 대상으로 취급한다.

```bash
npx skills find react-native
npx skills find react-navigation
npx skills find drizzle
npx skills find postgres
npx skills find testing
```

검색된 Skill은 다음을 검토한다.

- 공식 프로젝트 또는 신뢰할 수 있는 원저장소인지
- 라이선스와 유지보수 상태
- `SKILL.md`의 YAML frontmatter와 실제 절차
- 임의 쉘 명령, 설치 스크립트, 네트워크 전송, 파일 변경 여부
- Expo, Prisma, TypeORM, Redux Toolkit 등 GNU-SPACE와 다른 스택을 강제하는지
- 기존 `.claude/skills/`와 중복되는지

필요한 부분만 선택적으로 적용한다. 프로젝트의 `CLAUDE.md` 및 rules와 충돌하면 프로젝트 기준을 우선한다.

## 4. 프로젝트 전용 Rules 및 Skills 정비

최초 조사에서 기존 `.claude/rules/`와 `.claude/skills/`의 존재·내용·적용 경로를 확인한다. 기존 파일을 덮어쓰거나 삭제하지 말고, 누락·오류·중복을 먼저 보고한다.

정비 목표 예시:

```text
.claude/
├── rules/
│   ├── backend-nestjs.md
│   ├── database-postgis.md
│   ├── ai-fastapi.md
│   ├── mobile-react-native.md
│   ├── api-contracts.md
│   ├── deployment-security.md
│   ├── uniwind.md
│   ├── camera-ar-lifecycle.md
│   └── streaming.md
└── skills/
    ├── gnu-space-migration/SKILL.md
    ├── api-contract-verification/SKILL.md
    ├── postgis-query/SKILL.md
    ├── mobile-camera-ar-lifecycle/SKILL.md
    └── rn-streaming-validation/SKILL.md
```

이 구조는 정비 목표 예시이며 현재 저장소의 디렉터리와 파일 naming을 조사한 뒤 확정한다. 모든 Rule에는 실제 경로에 맞는 `paths` 패턴을 적용한다. Skill의 `description`에는 어떤 요청에서 해당 Skill을 사용해야 하는지 구체적으로 적는다.

## 5. 기술 결정상 주의사항

### Axios와 Fetch Streaming

Axios를 프로젝트 전체에서 제거하지 않는다. 기존 인증·토큰 갱신·오류 처리 등 일반 REST 요청은 Axios에 유지한다. SSE/AI streaming은 Fetch 기반 Client를 별도로 두고 React Native 0.86에서 stream reader, chunk parsing, abort, 재연결, background 동작을 검증한다. `ky`는 검증 전 대안 후보일 뿐이다.

### Vision Camera와 ARKit/ARCore

동일 카메라 세션의 동시 소유를 피한다. Vision Camera unmount 및 네이티브 세션 해제가 확인된 후 AR Session을 시작하고, AR 세션 pause/종료 및 리소스 해제 후 카메라를 다시 mount한다. Android/iOS와 Background/Foreground 전환을 별도로 검증한다.

### Drizzle과 PostGIS

일반 CRUD는 Drizzle을 사용하고, 공간 연산은 parameterized SQL 기반의 전용 `SpatialRepository`로 분리한다. 실제 geography/geometry, SRID, 위경도 순서, 거리 단위, GIST 인덱스와 실행 계획을 확인한다. pgvector dimension도 실 DB에서 확인한다.

### NestJS와 FastAPI / Queue

NestJS가 모바일 외부 API의 단일 진입점이다. FastAPI는 내부 AI 서비스로 호출한다. Redis + BullMQ는 장시간 AI·대량 Embedding 등 비동기 처리 요구가 분명해질 때 도입한다. Node BullMQ와 Python Worker가 같은 Queue를 바로 공유한다고 가정하지 않는다.

### Uniwind

무료 기능만 사용한다. 기존 스타일링을 일괄 삭제하지 않는다. Metro, Tailwind CSS 4, RN 버전, 플랫폼별 스타일 지원을 확인하고 단계적으로 전환한다.

## 6. 보안·데이터 보호 원칙

- `.env`, 토큰, API Key, 인증서, 개인정보를 출력하거나 Git에 올리지 않는다.
- DB 초기화, DROP/TRUNCATE, 운영 migration, 데이터 수정·삭제 금지.
- Flyway 기존 이력을 확인하지 않고 파일을 수정하거나 migration 도구를 전환하지 않는다.
- Git commit/push, 운영 배포, Docker 서비스 재시작은 승인 없이 실행하지 않는다.
- 외부 Skill 설치, npm/pip 패키지 설치·삭제, 전역 도구 설치는 승인 후 수행한다.
- 권한 확인을 우회하는 옵션을 사용하지 않는다.

## 7. 완료 기준

- Claude Code가 루트 `CLAUDE.md`를 읽었는지 확인
- 기존 `.claude/rules/`와 `.claude/skills/`의 현황을 확인
- 관련 작업에서 Skill `SKILL.md`를 실제로 읽고 적용하는 절차가 작동하는지 확인
- 목표 스택과 실제 설치 스택의 차이를 문서화
- 최초 저장소 감사 결과와 이행 계획을 사용자에게 제시
- 미실행 검증과 미확인 사항을 명확히 구분

## 참고 문서

- NestJS Agent Skills: https://docs.nestjs.com/first-steps#coding-agents
- Claude Agent Skills 개요: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Uniwind: https://uniwind.dev/react-native-tailwind-css
