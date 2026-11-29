import json
import logging
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import StreamingResponse

from app.ai_client import (
    create_embedding,
    rag_answer,
    rag_answer_stream,
    vision_building_hint,
)
from app.config import settings
from app.db import get_pool, search_similar_documents, to_vector_literal
from app.schemas import (
    EmbeddingSyncRequest,
    RagSearchRequest,
    RagSearchResponse,
    VisionBuildingRequest,
    VisionBuildingResponse,
)

logger = logging.getLogger("uvicorn.error")  # uvicorn 기본 설정에서 INFO 가 출력되는 로거
pool = None


def require_internal_key(
    x_internal_api_key: str | None = Header(default=None),
) -> None:
    """
    쓰기 엔드포인트를 내부 호출로 제한한다.

    배경: 이 서비스는 CORS 가 모든 origin 을 허용하고 nginx 가 /ai/ 를 외부에
    공개한다. 인증이 없으면 누구나 campus_document 에 문서를 삽입하고 OpenAI
    비용을 유발할 수 있었다.

    키가 설정되지 않으면 허용하지 않고 비활성(503)으로 닫는다. 설정 누락이
    곧 무인증 공개가 되는 상황을 만들지 않기 위한 fail-closed 기본값이다.
    """
    expected = settings.internal_api_key
    if not expected:
        raise HTTPException(
            503, "INTERNAL_API_KEY 미설정 — 이 엔드포인트는 비활성 상태입니다"
        )
    if x_internal_api_key is None or not secrets.compare_digest(
        x_internal_api_key, expected
    ):
        # 타이밍 차이로 키를 추측하지 못하게 compare_digest 를 쓴다.
        raise HTTPException(401, "내부 인증 실패")


@asynccontextmanager
async def lifespan(app: FastAPI):
    global pool
    pool = await get_pool()
    yield
    if pool:
        await pool.close()


app = FastAPI(title="GNU-SPACE AI", version="0.1.0", lifespan=lifespan)

# CORS 를 두지 않는다. 이 서비스는 NestJS 가 서버 간 호출로만 사용하며(Phase 8),
# 브라우저·모바일이 직접 호출하지 않는다. 이전에는 allow_origins=["*"] 였다.


@app.middleware("http")
async def log_request_id(request: Request, call_next):
    """NestJS 가 전달한 X-Request-Id 를 응답에 되돌리고 로그에 남겨 호출을 추적한다."""
    request_id = (request.headers.get("x-request-id") or "-")[:64]
    response = await call_next(request)
    response.headers["X-Request-Id"] = request_id
    logger.info("%s %s -> %s requestId=%s", request.method, request.url.path, response.status_code, request_id)
    return response


@app.get("/health")
async def health():
    return {"status": "UP", "openai_configured": bool(settings.openai_api_key)}


async def _retrieve_sources(question: str) -> list[str]:
    """RAG 검색 단계. /search/rag 와 /search/rag/stream 이 공유한다."""
    if pool is None:
        raise HTTPException(503, "DB 연결 없음")

    embedding = await create_embedding(question)
    docs = await search_similar_documents(pool, embedding)
    sources = [f"{d['title']}: {d['content'][:200]}" for d in docs]

    if not sources:
        # pgvector 데이터 없을 때 building 테이블 fallback 힌트
        rows = await pool.fetch(
            """
            SELECT name, college, description FROM building
            WHERE name ILIKE $1 OR college ILIKE $1
            LIMIT 3
            """,
            f"%{question[:20]}%",
        )
        sources = [f"{r['name']} ({r['college']})" for r in rows]
    return sources


@app.post("/search/rag", response_model=RagSearchResponse)
async def search_rag(body: RagSearchRequest):
    sources = await _retrieve_sources(body.question)
    answer = await rag_answer(body.question, sources)
    return RagSearchResponse(answer=answer, sources=sources)


def _sse(event: str, data: dict) -> str:
    # data 는 한 줄 JSON 이다(개행은 JSON 이 \n 으로 이스케이프한다) — SSE 프레이밍이 깨지지 않는다.
    # ensure_ascii=True(기본값)로 한글을 \uXXXX 로 이스케이프해 전송 바이트를 전부 ASCII 로 만든다.
    # React Native 의 XHR 증분 수신은 청크마다 UTF-8 을 디코딩하므로, 청크 경계가 멀티바이트
    # 문자 한가운데에 걸리면 글자가 깨질 수 있다. ASCII 만 보내면 이 문제가 원천적으로 없다.
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


@app.post("/search/rag/stream")
async def search_rag_stream(body: RagSearchRequest):
    """
    SSE: sources → token* → done (실패 시 error). 검색 단계의 실패는 스트림 시작 전에
    HTTP 오류로 돌려주고, 생성 도중의 실패만 error 이벤트로 알린다.
    """
    sources = await _retrieve_sources(body.question)

    async def events():
        yield _sse("sources", {"sources": sources})
        try:
            async for text in rag_answer_stream(body.question, sources):
                yield _sse("token", {"text": text})
            yield _sse("done", {})
        except Exception:  # 모델 호출 실패 — 내부 상세는 로그에만 남긴다
            logger.exception("RAG 스트림 생성 실패")
            yield _sse("error", {"message": "답변 생성 중 오류가 발생했습니다."})

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.post("/vision/building", response_model=VisionBuildingResponse)
async def vision_building(body: VisionBuildingRequest):
    hint = await vision_building_hint(body.image_base64)
    return VisionBuildingResponse(building_hint=hint)


@app.post("/embeddings/sync", dependencies=[Depends(require_internal_key)])
async def embeddings_sync(body: EmbeddingSyncRequest):
    if pool is None:
        raise HTTPException(503, "DB 연결 없음")

    # 쓰기는 개발 모드 폴백을 적용하지 않는다. create_embedding 은 키가 없으면 영벡터를
    # 돌려주는데, 영벡터는 코사인 거리가 정의되지 않아 DB 에 저장되면 유사도 검색을
    # 오염시킨다(2026-11-29 실측: campus_document 58건 전부 영벡터였다).
    # 읽기(/search/rag, /vision/building)의 개발 모드 폴백은 그대로 둔다.
    if not settings.openai_api_key:
        raise HTTPException(
            503, "OPENAI_API_KEY 미설정 — 영벡터 저장을 막기 위해 임베딩 쓰기를 거부합니다"
        )

    embedding = await create_embedding(f"{body.title}\n{body.content}")
    await pool.execute(
        """
        INSERT INTO campus_document (campus_id, title, content, source_type, embedding)
        VALUES ($1, $2, $3, $4, $5::vector)
        """,
        body.campus_id,
        body.title,
        body.content,
        body.source_type,
        to_vector_literal(embedding),
    )
    return {"status": "ok", "title": body.title}
