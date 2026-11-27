---
paths:
  - "deploy/**/*"
  - ".github/workflows/**/*"
  - "**/Dockerfile*"
  - "**/.env.example"
  - "**/nginx*.conf"
---

# Deployment and Secret Rules

- 배포 구성은 NestJS Core API와 FastAPI AI 서비스를 별도 프로세스로 유지한다.
- 기존 Nginx `/api`, `/ai` 라우팅, 포트, health check, 네트워크 구성을 읽고 수정한다.
- Docker Compose 서비스명, 포트, 볼륨, depends_on, healthcheck의 실제 동작을 확인한다.
- 로컬 개발 명령과 배포 명령을 구분하고 운영 설정을 임의로 덮어쓰지 않는다.
- 실제 `.env`, 비밀키, API token, DB 비밀번호는 읽거나 응답에 노출하지 말고 필요한 키 이름만 `.env.example`에 둔다.
- `.env*` 중 실제 값이 든 파일이 Git 추적 대상인지 확인한다. 예시 파일만 커밋 대상이다.
- 운영 DB migration, 배포, restart, rollback, DNS 및 외부 서비스 변경은 명시적 사용자 승인 전 실행하지 않는다.
- 배포 완료는 실제 배포 결과와 health check를 확인했을 때만 보고한다.
