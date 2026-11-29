#!/usr/bin/env python3
"""building/department 데이터를 campus_document RAG 테이블에 시드."""

from __future__ import annotations

import argparse
import asyncio
import os
import sys

try:
    import asyncpg
except ImportError:
    print("asyncpg 필요: pip install asyncpg", file=sys.stderr)
    sys.exit(1)

try:
    from openai import AsyncOpenAI
except ImportError:
    AsyncOpenAI = None  # type: ignore


async def embed(text: str, client: AsyncOpenAI, model: str) -> list[float]:
    resp = await client.embeddings.create(model=model, input=text)
    return resp.data[0].embedding


async def main(dsn: str, api_key: str | None) -> None:
    # 키가 없으면 영벡터가 저장되어 RAG 검색이 오염된다. 아래 DELETE 로 기존 seed 행을
    # 지운 뒤에 실패하는 일이 없도록, 어떤 DB 변경보다도 먼저 확인한다.
    if not api_key or AsyncOpenAI is None:
        print(
            "ERROR: OPENAI_API_KEY 가 필요합니다 (openai 패키지 포함). "
            "키 없이 실행하면 영벡터가 저장되어 검색이 오염되므로 중단합니다. "
            "DB 는 변경하지 않았습니다.",
            file=sys.stderr,
        )
        sys.exit(2)

    client = AsyncOpenAI(api_key=api_key)
    model = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")

    pool = await asyncpg.create_pool(dsn, min_size=1, max_size=3)
    assert pool is not None

    async with pool.acquire() as conn:
        campus_id = await conn.fetchval("SELECT id FROM campus LIMIT 1")
        if campus_id is None:
            print("campus 없음 — migrate.py 먼저 실행", file=sys.stderr)
            sys.exit(1)

        await conn.execute("DELETE FROM campus_document WHERE source_type = 'seed'")

        buildings = await conn.fetch(
            "SELECT b.id, b.name, b.college, b.description, b.legacy_build_num FROM building b"
        )
        count = 0
        for b in buildings:
            depts = await conn.fetch(
                "SELECT dept_name, room_number, web_page FROM department WHERE building_id = $1",
                b["id"],
            )
            dept_text = "; ".join(
                f"{d['dept_name']} {d['room_number']}호" for d in depts
            )
            content = (
                f"{b['name']} ({b['legacy_build_num']}동, {b['college'] or '기타'}). "
                f"{b['description'] or ''} 학과: {dept_text}"
            ).strip()
            title = f"건물: {b['name']}"
            vec = await embed(f"{title}\n{content}", client, model)
            vec_literal = "[" + ",".join(str(float(x)) for x in vec) + "]"
            await conn.execute(
                """
                INSERT INTO campus_document (campus_id, title, content, source_type, embedding)
                VALUES ($1, $2, $3, 'seed', $4::vector)
                """,
                campus_id,
                title,
                content,
                vec_literal,
            )
            count += 1

    await pool.close()
    print(f"Seeded {count} campus_document rows")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--dsn",
        default=os.getenv(
            "DATABASE_URL",
            "postgresql://gnuspace:gnuspace_secret@localhost:5432/gnu_space",
        ),
    )
    parser.add_argument("--openai-key", default=os.getenv("OPENAI_API_KEY"))
    args = parser.parse_args()
    asyncio.run(main(args.dsn, args.openai_key))
