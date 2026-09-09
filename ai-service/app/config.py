from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://gnuspace:gnuspace_secret@localhost:5432/gnu_space"
    openai_api_key: str = ""
    embedding_model: str = "text-embedding-3-small"
    chat_model: str = "gpt-4o-mini"
    vision_model: str = "gpt-4o-mini"

    class Config:
        env_file = ".env"


settings = Settings()
