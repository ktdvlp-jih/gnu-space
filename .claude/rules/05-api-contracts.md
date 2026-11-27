---
paths:
  - "backend-nestjs/src/modules/**/*.controller.ts"
  - "backend-nestjs/src/modules/**/*.dto.ts"
  - "mobile/src/**/*api*"
  - "mobile/src/**/*client*"
  - "ai-service/**/*"
  - "docs/**/*openapi*"
---

# API Contract Rules

- 기존 API 계약은 기존 Spring Boot Controller, DTO, 실제 응답, 모바일 Axios Client를 함께 읽어 확정한다.
- HTTP Method, path, query parameter, request body, response JSON field, nullability, status code, error format, auth policy를 비교한다.
- 전환 중 앱을 동시에 수정해 계약 차이를 숨기지 않는다. 먼저 NestJS가 기존 계약을 만족하도록 한다.
- 날짜·숫자·좌표·ID의 직렬화 형식과 casing을 기존 동작에 맞춘다.
- 목록 조회의 기본 정렬, 페이징, 빈 결과 처리, 잘못된 파라미터 동작을 확인한다.
- 요청·응답 예시를 실제 fixture 또는 테스트로 고정한다.
- API 변경이 불가피하면 변경 사유, 영향 모바일 화면, 이전 호환성 전략을 문서화한다.
