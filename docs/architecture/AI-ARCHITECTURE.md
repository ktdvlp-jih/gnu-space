# AI 서비스(FastAPI) 아키텍처

> 갱신: 2026-12-22 · Python 3.12, FastAPI, asyncpg, `openai` SDK. **내부 서비스** — nginx 가 외부에 공개하지 않고 CORS 도 없다.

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
- 채팅·비전 모델은 `gpt-6-luna`, `reasoning_effort=none` 이다. 이전 기본값 `gpt-4o-mini` 는 **2027-01-14 에 OpenAI API 에서 종료**된다([OpenAI deprecations](https://developers.openai.com/api/docs/deprecations), 2026-12-22 확인). `text-embedding-3-small` 은 종료 목록에 없다.

## 문서 재적재 (`scripts/seed-rag/seed.py`)

건물 1개가 문서 1건(현재 58건)이다. 임베딩 58건을 한 번의 요청으로 모두 받아 차원·영벡터를 검사한 뒤, 한 트랜잭션에서 `source_type='seed'` 행을 교체한다. OpenAI 호출이 실패하면 DB 는 그대로이고, 다른 `source_type` 의 행은 건드리지 않는다. 여러 번 실행해도 58건이다.

비용: 전체 약 1,800자라 `text-embedding-3-small`($0.02/1M 토큰) 기준 1회 $0.001 미만이다(추정).

**Compose 환경** — `ai-service` 컨테이너에 이미 있는 패키지·`DATABASE_URL`·`OPENAI_API_KEY` 를 그대로 쓴다. 저장소 루트에서:

```bash
docker exec -i gnuspace-ai python - --dry-run < scripts/seed-rag/seed.py   # 상태만 확인. 비용·쓰기 없음
docker exec -i gnuspace-ai python - < scripts/seed-rag/seed.py             # 실제 재적재. OpenAI 과금 + DB 쓰기
```

**로컬 개발 DB** — [실행 가이드](../실행-가이드.md) 2-A ⑦. 먼저 `python seed.py --dry-run` 으로 대상 DB 를 확인한다.

성공 기준: 마지막 줄이 `campus_document[seed]: 58건, 검색 불가(영벡터·NULL) 0건`.

**한계:** 문서 내용은 건물 이름·동 번호·단과대와 학과 12건뿐이다. 층별 안내(`building_floor_info`)는 들어가지 않아 "교무과 어디야?" 같은 질문에는 재적재 후에도 답하지 못한다.

## 미확인

실제 OpenAI 호출(임베딩·채팅·비전·스트림)은 키가 없어 **[미확인]**. 키 설정 후 위 절차로 58건을 재적재해야 RAG 가 의미 있는 답을 낸다. 재적재 스크립트와 모델 교체는 가짜 OpenAI 서버와 pgvector DB 로만 확인했다(2026-12-22).
