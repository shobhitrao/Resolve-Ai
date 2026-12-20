from functools import lru_cache
import logging
import os
import secrets
from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

KNOWN_INSECURE_SECRETS = {
    "resolveai_internal_hmac_secret_change_in_production",
    "replace-with-shared-32-char-internal-hmac-secret",
    "changeme",
    "change-me",
    "secret",
    "default",
    "dev-secret",
}


def _is_insecure_secret(value: str) -> bool:
    trimmed = value.strip()
    if len(trimmed) < 32:
        return True
    lower = trimmed.lower()
    if lower in KNOWN_INSECURE_SECRETS:
        return True
    return (
        "change_in_production" in lower
        or "replace-with-" in lower
        or "replace_with_" in lower
    )


class Settings(BaseSettings):
    """Runtime settings for the ResolveAI AI & ML Engine."""

    model_config = SettingsConfigDict(
        env_file=("../../.env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = Field(
        default="development",
        validation_alias=AliasChoices("APP_ENV", "NODE_ENV"),
    )
    ai_engine_host: str = "127.0.0.1"
    ai_engine_port: int = 8010
    ai_internal_secret: str = ""
    qdrant_path: str = "./data/qdrant"

    llm_primary_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_pro_model: str = "gemini-2.5-pro"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    @model_validator(mode="after")
    def validate_secrets(self) -> "Settings":
        env_mode = self.app_env.strip().lower()
        secret = self.ai_internal_secret.strip()

        if env_mode == "production":
            if _is_insecure_secret(secret):
                raise ValueError(
                    "AI_INTERNAL_SECRET must be set to a strong non-default secret (>= 32 chars) in production."
                )
            self.ai_internal_secret = secret
            return self

        if len(secret) >= 16:
            self.ai_internal_secret = secret
        else:
            if env_mode == "development" and not os.getenv("PYTEST_CURRENT_TEST"):
                logger.warning(
                    "AI_INTERNAL_SECRET is not set; generating an ephemeral process-local secret for development."
                )
            self.ai_internal_secret = secrets.token_hex(32)
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
