from __future__ import annotations

import asyncpg
from app.config import settings


async def get_pool() -> asyncpg.Pool:
    return await asyncpg.create_pool(settings.database_url, min_size=1, max_size=5)


async def search_similar_documents(pool: asyncpg.Pool, embedding: list[float], limit: int = 5) -> list[dict]:
    rows = await pool.fetch(
        """
        SELECT id, title, content, source_type,
               1 - (embedding <=> $1::vector) AS score
        FROM campus_document
        WHERE embedding IS NOT NULL
        ORDER BY embedding <=> $1::vector
        LIMIT $2
        """,
        embedding,
        limit,
    )
    return [dict(r) for r in rows]
