"""Friction server configuration — loads from environment / .env file."""

from __future__ import annotations

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    GEMINI_API_KEY: str = Field(default="", description="Google Gemini API key")
    LLM_PROVIDER: str = Field(default="gemini", description="LLM provider to use")
    DB_PATH: str = Field(default="db/friction.db", description="SQLite database path")
    CORS_ORIGINS: list[str] = Field(
        default=["http://localhost:5173"],
        description="Allowed CORS origins",
    )
    MAX_DELIBERATION_TURNS: int = Field(
        default=20,
        description="Maximum number of deliberation turns before auto-complete",
    )
    SERVER_HOST: str = Field(default="0.0.0.0", description="Server bind host")
    SERVER_PORT: int = Field(default=8080, description="Server bind port")


config = Settings()  # type: ignore[call-arg]
