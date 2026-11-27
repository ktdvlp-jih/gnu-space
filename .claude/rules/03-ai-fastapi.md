---
paths:
  - "ai-service/**/*"
---

# FastAPI AI Service Rules

- FastAPI는 RAG, Vision, Embedding 등 Python AI 기능을 담당한다.
- NestJS와 기능 책임을 중복시키지 않는다. 인증·일반 건물 CRUD를 별도 구현하지 않는다.
- 기존 `/health`, `/search/rag`, `/vision/building`, `/embeddings/sync` 계약을 소스에서 확인하고 보존한다.
- Python 버전과 실제 `pyproject.toml` 또는 requirements lock을 확인한다. 무단으로 의존성·가상환경 도구를 바꾸지 않는다.
- Pydantic 모델로 외부 입력과 출력 계약을 명시한다.
- OpenAI API Key가 없거나 외부 API가 실패하는 경우의 기존 fallback 동작을 확인하고 보존한다.
- OpenAI 호출에 timeout, 예외 처리, 사용량·비용 고려를 적용한다. 키나 프롬프트의 민감 데이터를 로그로 남기지 않는다.
- DB 접근은 기존 asyncpg 등 실제 프로젝트 구현을 조사한다. 신규 ORM을 중복 추가하지 않는다.
- Embedding 모델이 바뀌면 벡터 차원과 기존 `campus_document` 데이터의 호환성을 먼저 확인한다.
- AI 답변은 검색 근거와 fallback을 구분한다. DB에 없는 건물 사실을 사실처럼 만들어내지 않는다.
