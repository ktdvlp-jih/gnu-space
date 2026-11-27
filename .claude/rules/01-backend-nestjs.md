---
paths:
  - "backend-nestjs/**/*.ts"
  - "backend-nestjs/**/*.json"
---

# NestJS Backend Rules

- NestJS + Fastify 구조를 사용한다. Express adapter 기준 코드를 무비판적으로 가져오지 않는다.
- 기존 `package.json`, lockfile, NestJS 버전을 확인한 뒤 해당 버전 공식 문서를 기준으로 구현한다.
- 기능 단위 Module을 구성하고, Controller → Service → Repository/Data Access 경계를 유지한다.
- Controller에 SQL, 복잡한 업무 로직, 외부 AI 호출 로직을 넣지 않는다.
- DTO는 요청 입력을 검증하고 변환한다. 프로젝트 표준은 `class-validator`와 `class-transformer`이며 글로벌 ValidationPipe 설정을 확인한다.
- 오류는 NestJS 예외 계층으로 명시적으로 처리한다. 원인을 숨기는 빈 catch나 성공 형태로 오류를 반환하지 않는다.
- 비동기 호출은 적절히 await하고, Promise rejection이 누락되지 않게 한다.
- `any`를 사용하지 않는다. 외부 경계에는 unknown을 받고 검증 후 구체 타입으로 좁힌다.
- Provider scope는 기본 singleton을 우선한다. Request scope는 요청별 상태가 반드시 필요할 때만 도입한다.
- ConfigModule 등 프로젝트 설정 계층을 통해 환경변수를 읽는다. `process.env`를 여러 모듈에서 직접 참조하지 않는다.
- 인증·인가 Guard는 기존 API의 정책을 확인한 뒤 적용한다. 문서에 없는 역할·권한을 만들지 않는다.
- API 응답 포맷을 임의로 envelope 형태로 감싸지 않는다. 기존 모바일 계약을 우선한다.
- 변경한 Controller/Service에는 단위 테스트를, 라우팅·인증·DB가 포함되면 e2e 또는 통합 테스트를 추가한다.
- 신규 패키지는 목적과 대체 가능성, 현재 Nest/Node 호환성을 확인한 후 추가한다.
