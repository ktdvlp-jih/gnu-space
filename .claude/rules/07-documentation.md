---
paths:
  - "docs/**/*"
  - "README.md"
---

# Documentation Rules

- 문서는 코드와 실행 결과를 반영한다. 아직 구현되지 않은 내용을 완료된 기능처럼 쓰지 않는다.
- 기술 버전은 package manifest, lockfile, runtime, CI 기준으로 확인하고 기록한다.
- 이전 구조와 신규 구조를 구분하고, Spring Boot는 migration/legacy로, NestJS는 target/current로 명시한다.
- API 문서와 OpenAPI는 실제 Controller/DTO의 계약과 일치시킨다.
- 실행 가이드에는 OS, prerequisites, 환경변수 키, 실행 순서, health check, 테스트 명령을 포함한다.
- 시크릿 값·실제 서버 비밀번호·개인 정보를 문서에 넣지 않는다.
- 문서 변경 시 관련 목차와 상호 링크를 함께 확인한다.
