# AI 서비스(FastAPI) 아키텍처

> 갱신: 2026-11-29 · Python 3.12, FastAPI, asyncpg, `openai` SDK. **내부 서비스** — nginx 가 외부에 공개하지 않고 CORS 도 없다.

| 엔드포인트 | 용도 | 보호 |
|---|---|---|
| `GET /health` | 생존 + `openai_configured` | 없음(내부) |
| `POST /search/rag` | 질문 → 임베딩 → pgvector 검색 → LLM 답변 | NestJS 경유로만 호출 |
| `POST /search/rag/stream` | 위와 같고 SSE 로 답변을 흘림 | 〃 |
| `POST /vision/building` | 건물 사진 → 건물 추정 | 〃 |
| `POST /embeddings/sync` | 문서 임베딩 저장(쓰기) | `X-Internal-Api-Key` 필수. 키 미설정 503, 불일치 401 |

## 규칙

- **OpenAI 키가 없을 때:** 읽기(`/search/rag*`, `/vision/building`)는 개발 모드 문구로 응답한다. **쓰기는 거부**한다(`/embeddings/sync` 503, `seed.py` 중단) — 영벡터가 저장되면 유사도 검색이 오염된다(실측: 기존 `campus_document` 58건이 전부 영벡터).
- `X-Request-Id` 를 응답과 로그에 남긴다(NestJS 가 전달).
- 컨테이너는 비root(uid 10001), `no-new-privileges`, `cap_drop: ALL`.
- 모델·임베딩 차원은 설정(`embedding_model`, DB `vector(1536)`)과 함께 관리한다. 모델을 바꾸면 기존 벡터와 호환되지 않는다 — 전량 재임베딩 필요.

## 미확인

실제 OpenAI 호출(임베딩·채팅·비전·스트림)은 키가 없어 **[미확인]**. 키 설정 후 `python scripts/seed-rag/seed.py` 로 58건을 재적재해야 RAG 가 의미 있는 답을 낸다.
