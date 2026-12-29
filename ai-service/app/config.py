from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://gnuspace:gnuspace_secret@localhost:5432/gnu_space"
    openai_api_key: str = ""
    # 쓰기 엔드포인트(/embeddings/sync) 보호용 내부 전용 키.
    # 미설정이면 해당 엔드포인트는 비활성(503)으로 동작한다 — fail closed.
    internal_api_key: str = ""
    embedding_model: str = "text-embedding-3-small"
    # gpt-4o-mini 는 2027-01-14 API 에서 종료된다. 대체 모델은 OpenAI 권고(gpt-6-luna)를 따른다.
    chat_model: str = "gpt-6-luna"
    vision_model: str = "gpt-6-luna"
    # gpt-6-luna 의 기본값은 medium(추론)이라 지연·비용이 늘어난다. 기존 동작에 가까운 none 을 쓴다.
    reasoning_effort: str = "none"

    class Config:
        env_file = ".env"


settings = Settings()
