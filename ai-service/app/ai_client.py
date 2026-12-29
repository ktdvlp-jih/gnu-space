from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator

from openai import AsyncOpenAI

from app.config import settings

client = AsyncOpenAI(api_key=settings.openai_api_key or "sk-placeholder")


async def create_embedding(text: str) -> list[float]:
    if not settings.openai_api_key:
        # API 키 없을 때 더미 벡터 (개발용)
        return [0.0] * 1536
    response = await client.embeddings.create(
        model=settings.embedding_model,
        input=text,
    )
    return response.data[0].embedding


_SYSTEM_PROMPT = "경상대학교 캠퍼스 안내 AI입니다. 제공된 문서만 근거로 한국어로 답변하세요."


def _rag_messages(question: str, contexts: list[str]) -> list[dict]:
    context_block = "\n\n".join(f"- {c}" for c in contexts)
    return [
        {"role": "system", "content": _SYSTEM_PROMPT},
        {"role": "user", "content": f"질문: {question}\n\n참고 문서:\n{context_block}"},
    ]


async def rag_answer_stream(question: str, contexts: list[str]) -> AsyncIterator[str]:
    """답변을 조각(token)으로 흘려보낸다. 키가 없으면 개발용 문구를 단어 단위로 흘린다."""
    if not settings.openai_api_key:
        text = f"[개발 모드] 질문: {question}\n참고 문서 {len(contexts)}건"
        for word in text.split(" "):
            await asyncio.sleep(0.05)
            yield word + " "
        return

    stream = await client.chat.completions.create(
        model=settings.chat_model,
        reasoning_effort=settings.reasoning_effort,
        messages=_rag_messages(question, contexts),
        stream=True,
    )
    async for chunk in stream:
        if chunk.choices and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content


async def rag_answer(question: str, contexts: list[str]) -> str:
    if not settings.openai_api_key:
        return f"[개발 모드] 질문: {question}\n참고 문서 {len(contexts)}건"

    context_block = "\n\n".join(f"- {c}" for c in contexts)
    response = await client.chat.completions.create(
        model=settings.chat_model,
        reasoning_effort=settings.reasoning_effort,
        messages=[
            {
                "role": "system",
                "content": "경상대학교 캠퍼스 안내 AI입니다. 제공된 문서만 근거로 한국어로 답변하세요.",
            },
            {
                "role": "user",
                "content": f"질문: {question}\n\n참고 문서:\n{context_block}",
            },
        ],
    )
    return response.choices[0].message.content or ""


async def vision_building_hint(image_b64: str) -> str:
    if not settings.openai_api_key:
        return "개발 모드: OpenAI API 키를 설정하면 건물 인식이 활성화됩니다."

    response = await client.chat.completions.create(
        model=settings.vision_model,
        reasoning_effort=settings.reasoning_effort,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": "이 사진 속 경상대학교 건물명을 추정하고 근거를 짧게 설명하세요.",
                    },
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"},
                    },
                ],
            }
        ],
    )
    return response.choices[0].message.content or ""
