from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.ai_client import create_embedding, rag_answer, vision_building_hint
from app.config import settings
from app.db import get_pool, search_similar_documents
from app.schemas import (
    EmbeddingSyncRequest,
    RagSearchRequest,
    RagSearchResponse,
    VisionBuildingRequest,
    VisionBuildingResponse,
)

pool = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global pool
    pool = await get_pool()
    yield
    if pool:
        await pool.close()


app = FastAPI(title="GNU-SPACE AI", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "UP", "openai_configured": bool(settings.openai_api_key)}


@app.post("/search/rag", response_model=RagSearchResponse)
async def search_rag(body: RagSearchRequest):
    if pool is None:
        raise HTTPException(503, "DB 연결 없음")

    embedding = await create_embedding(body.question)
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
            f"%{body.question[:20]}%",
        )
        sources = [f"{r['name']} ({r['college']})" for r in rows]

    answer = await rag_answer(body.question, sources)
    return RagSearchResponse(answer=answer, sources=sources)


@app.post("/vision/building", response_model=VisionBuildingResponse)
async def vision_building(body: VisionBuildingRequest):
    hint = await vision_building_hint(body.image_base64)
    return VisionBuildingResponse(building_hint=hint)


@app.post("/embeddings/sync")
async def embeddings_sync(body: EmbeddingSyncRequest):
    if pool is None:
        raise HTTPException(503, "DB 연결 없음")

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
        embedding,
    )
    return {"status": "ok", "title": body.title}
