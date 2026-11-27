from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://gnuspace:gnuspace_secret@localhost:5432/gnu_space"
    openai_api_key: str = ""
    # 쓰기 엔드포인트(/embeddings/sync) 보호용 내부 전용 키.
    # 미설정이면 해당 엔드포인트는 비활성(503)으로 동작한다 — fail closed.
    internal_api_key: str = ""
    embedding_model: str = "text-embedding-3-small"
    chat_model: str = "gpt-4o-mini"
    vision_model: str = "gpt-4o-mini"

    class Config:
        env_file = ".env"


settings = Settings()
