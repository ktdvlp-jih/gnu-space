# 테스트 가이드

> 갱신: 2026-11-29 · 실행하지 않은 항목은 **미실행**으로 표시한다.

| 대상 | 명령 | 필요 조건 | 최근 결과 |
|---|---|---|---|
| NestJS 단위 | `cd backend-nestjs && npm test` | 없음 | 33건 통과 |
| NestJS AI 프록시 e2e | `npx jest --config test/jest-e2e.json test/ai.e2e-spec.ts` | 없음(가짜 업스트림) | 13건 통과 |
| NestJS API e2e | `npm run test:e2e` | PostgreSQL + 마이그레이션 + 레거시 시드 | 24건 통과(CI 포함) |
| 계약 비교 | `docs/migration/baseline/compare.py` | Spring·NestJS 동시 기동(포트 분리) | 22/22 해소, 승인 편차 5건 |
| 모바일 로직 | `cd mobile && npm run test:logic` | 없음 | 20건 통과 |
| 모바일 `npm test` | — | `@react-native/jest-preset` 설치 필요 | **미실행(설치 안 됨)** |
| 모바일 타입 | `cd mobile && npx tsc --noEmit` | 없음 | 통과 |
| FastAPI | `ai-service-ci.yml`(CI) | | CI 성공. 실제 OpenAI 호출 **미실행** |
| Android/iOS 런타임 | 에뮬레이터·시뮬레이터 | SDK/Xcode | 시뮬레이터에서 화면·스트림·Uniwind 확인. **실기기 미실행** |

## 원칙

- e2e 는 `legacyBuildNum`(동번호)으로 대상을 찾는다 — PK 값이 환경마다 다르다.
- 한글 정렬(`ORDER BY name`)은 DB collation 에 의존해 macOS 와 glibc 가 다르다. e2e 는 집합 동등성으로 단언하고, 정확한 순서는 같은 DB 에서 `compare.py` 로만 검증한다.
- 스트리밍은 청크 경계·종료·취소·단절을 따로 검증한다(`test/ai.e2e-spec.ts`, `mobile/__tests__/`).
- 카메라/AR·background 복귀·OpenAI 실호출은 **실기기/키가 있어야** 검증할 수 있다.
