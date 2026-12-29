#!/usr/bin/env python3
"""building/department 데이터를 campus_document RAG 테이블에 시드.

순서: 문서 조립 → 임베딩 전량 수신·검증 → 한 트랜잭션에서 교체(DELETE + INSERT).
임베딩 호출이 실패하면 DB 는 그대로다. 교체 대상은 source_type='seed' 행뿐이다.

키는 OPENAI_API_KEY 환경변수로만 받는다(명령행 인자는 셸 기록·프로세스 목록에 남는다).
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys

try:
    import asyncpg
except ImportError:
    print("asyncpg 필요: pip install -r requirements.txt", file=sys.stderr)
    sys.exit(1)

EMBEDDING_DIM = 1536  # campus_document.embedding = vector(1536)
OPENAI_TIMEOUT_SEC = 60.0


async def load_documents(conn: asyncpg.Connection) -> list[tuple[int, str, str]]:
    """(campus_id, title, content) 목록. 건물 1개가 문서 1건이다."""
    buildings = await conn.fetch(
        "SELECT id, campus_id, name, college, description, legacy_build_num FROM building ORDER BY id"
    )
    departments = await conn.fetch(
        "SELECT building_id, dept_name, room_number FROM department ORDER BY id"
    )
    by_building: dict[int, list[str]] = {}
    for d in departments:
        room = f" {d['room_number']}호" if d["room_number"] is not None else ""
        by_building.setdefault(d["building_id"], []).append(f"{d['dept_name']}{room}")

    docs = []
    for b in buildings:
        content = f"{b['name']} ({b['legacy_build_num']}동, {b['college'] or '기타'})."
        if b["description"]:
            content += f" {b['description']}"
        if b["id"] in by_building:
            content += f" 학과: {'; '.join(by_building[b['id']])}"
        docs.append((b["campus_id"], f"건물: {b['name']}", content))
    return docs


async def embed_all(texts: list[str], api_key: str, model: str) -> list[list[float]]:
    # --dry-run 은 openai 없이도 돌아야 하므로 여기서 import 한다.
    from openai import AsyncOpenAI

    async with AsyncOpenAI(api_key=api_key, timeout=OPENAI_TIMEOUT_SEC) as client:
        resp = await client.embeddings.create(model=model, input=texts)
    print(f"임베딩 {len(resp.data)}건 수신 (model={model}, tokens={resp.usage.total_tokens})")
    vectors = [d.embedding for d in sorted(resp.data, key=lambda d: d.index)]

    if len(vectors) != len(texts):
        raise ValueError(f"임베딩 개수 불일치: 요청 {len(texts)}, 응답 {len(vectors)}")
    for text, vec in zip(texts, vectors):
        if len(vec) != EMBEDDING_DIM or not any(vec):
            raise ValueError(f"잘못된 임베딩(차원 {len(vec)} 또는 영벡터): {text[:40]}")
    return vectors


async def replace_seed_rows(
    conn: asyncpg.Connection,
    docs: list[tuple[int, str, str]],
    vectors: list[list[float]],
) -> str:
    async with conn.transaction():
        deleted = await conn.execute("DELETE FROM campus_document WHERE source_type = 'seed'")
        await conn.executemany(
            """
            INSERT INTO campus_document (campus_id, title, content, source_type, embedding)
            VALUES ($1, $2, $3, 'seed', $4::vector)
            """,
            [
                (*doc, "[" + ",".join(str(float(x)) for x in vec) + "]")
                for doc, vec in zip(docs, vectors)
            ],
        )
    return deleted.split()[-1]


async def report(conn: asyncpg.Connection) -> None:
    rows = await conn.fetch(
        """
        SELECT coalesce(source_type, '(없음)') AS source_type, count(*) AS total,
               count(*) FILTER (WHERE embedding IS NULL OR vector_norm(embedding) = 0) AS unusable
        FROM campus_document GROUP BY 1 ORDER BY 1
        """
    )
    if not rows:
        print("campus_document: 0건")
    for r in rows:
        print(
            f"campus_document[{r['source_type']}]: {r['total']}건, "
            f"검색 불가(영벡터·NULL) {r['unusable']}건"
        )


async def main(dsn: str, dry_run: bool) -> int:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key and not dry_run:
        print(
            "ERROR: OPENAI_API_KEY 환경변수가 필요합니다. "
            "키 없이는 영벡터만 만들 수 있어 중단합니다. DB 는 변경하지 않았습니다.",
            file=sys.stderr,
        )
        return 2

    conn = await asyncpg.connect(dsn)
    try:
        docs = await load_documents(conn)
        if not docs:
            print("building 0건 — migrate.py 를 먼저 실행하세요. DB 는 변경하지 않았습니다.", file=sys.stderr)
            return 1

        texts = [f"{title}\n{content}" for _, title, content in docs]
        if dry_run:
            print(f"[dry-run] 재적재할 문서 {len(docs)}건, 총 {sum(map(len, texts))}자")
            for text in texts[:3]:
                print("  " + text.replace("\n", " | "))
            await report(conn)
            print("[dry-run] OpenAI 호출과 DB 쓰기를 하지 않았습니다.")
            return 0

        model = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
        try:
            vectors = await embed_all(texts, api_key, model)
        except Exception as e:
            print(
                f"ERROR: 임베딩 실패 ({type(e).__name__}). DB 는 변경하지 않았습니다.\n{e}",
                file=sys.stderr,
            )
            return 3

        deleted = await replace_seed_rows(conn, docs, vectors)
        print(f"교체 완료: 기존 seed {deleted}건 삭제, {len(docs)}건 저장")
        await report(conn)
        return 0
    finally:
        await conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--dsn",
        default=os.getenv(
            "DATABASE_URL",
            "postgresql://gnuspace:gnuspace_secret@localhost:5432/gnu_space",
        ),
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="문서 수와 현재 상태만 출력 (OpenAI 호출·DB 쓰기 없음, 키 불필요)",
    )
    args = parser.parse_args()
    sys.exit(asyncio.run(main(args.dsn, args.dry_run)))
