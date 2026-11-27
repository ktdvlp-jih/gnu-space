---
paths:
  - "backend-nestjs/src/database/**/*"
  - "backend-nestjs/src/modules/**/*.repository.ts"
  - "backend-nestjs/src/modules/**/*query*.ts"
  - "**/*.sql"
  - "scripts/migrate-sqlite-to-pg/**/*"
---

# PostgreSQL / Drizzle / PostGIS Rules

- PostgreSQL 17, PostGIS, pgvector를 기존 데이터 구조와 호환되게 사용한다.
- DB 접근은 프로젝트의 Drizzle 설정을 우선 사용한다. ORM에서 표현하기 어려운 PostGIS 연산은 parameterized SQL로 작성한다.
- 문자열 연결로 SQL을 만들지 않는다. 사용자 입력은 반드시 파라미터로 바인딩한다.
- SELECT에 필요한 컬럼만 명시하고, 불필요한 `SELECT *`와 N+1 조회를 피한다.
- 트랜잭션이 필요한 업무 로직은 동일한 트랜잭션 컨텍스트 안에서 실행되도록 한다.
- 마이그레이션을 추가하기 전에 현재 DB 버전, Flyway 적용 이력, 기존 SQL, 실제 스키마를 조사한다.
- 기존 마이그레이션 파일을 수정하거나 이미 적용된 버전을 재작성하지 않는다. 신규 변경은 새 버전으로 추가한다.
- Flyway와 Drizzle migration이 동일 DB에서 중복으로 스키마 변경을 관리하지 않도록 단일 소유권 및 baseline 정책을 먼저 문서화한다.
- `DROP`, `TRUNCATE`, 전체 데이터 삭제, DB 초기화는 사용자의 명시적 승인 없이는 실행하지 않는다.
- PostGIS 쿼리는 geometry/geography 타입, SRID, 좌표계, 위도·경도 순서, 거리 단위를 확인한다.
- 거리 기반 검색은 요구사항과 기존 코드가 뒷받침하는 경우 `ST_DWithin` 등 PostGIS 연산을 사용한다. 앱에서 좌표를 전부 가져와 거리 계산하지 않는다.
- `ST_Distance` 또는 정렬 조건은 단위와 인덱스 활용 가능성을 검증한다.
- 쿼리 변경 후에는 정상 좌표, 경계 거리, 잘못된 좌표, NULL 좌표, radius 상·하한 테스트를 고려한다.
- 성능을 주장할 때는 `EXPLAIN (ANALYZE, BUFFERS)` 결과 등 실제 측정 근거를 사용한다. 운영 대용량 쿼리에서 무거운 분석을 무단 실행하지 않는다.
- pgvector는 실제 컬럼 차원, 거리 연산자, 인덱스 타입, 임베딩 모델 차원이 일치하는지 확인한다.
