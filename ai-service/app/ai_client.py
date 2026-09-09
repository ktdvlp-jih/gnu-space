from __future__ import annotations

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


async def rag_answer(question: str, contexts: list[str]) -> str:
    if not settings.openai_api_key:
        return f"[개발 모드] 질문: {question}\n참고 문서 {len(contexts)}건"

    context_block = "\n\n".join(f"- {c}" for c in contexts)
    response = await client.chat.completions.create(
        model=settings.chat_model,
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
