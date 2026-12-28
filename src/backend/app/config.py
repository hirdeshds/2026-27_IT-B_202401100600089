from functools import lru_cache
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

KNOWN_PLACEHOLDER_SECRETS = {
    "",
    "secret",
    "changeme",
    "change-this-to-a-long-random-secret-key",
    "your-secret-key",
    "dev-secret",
    "supersecret",
}


class Settings(BaseSettings):
    APP_NAME: str = "InterviewAI API"
    APP_ENV: str = "development"
    DEBUG: bool = True
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "interviewai"

    REDIS_URL: str = "redis://localhost:6379/0"
    CACHE_TTL_SECONDS: int = 300
    LIVE_SESSION_TTL_SECONDS: int = 7200

    COHERE_API_KEY: str = ""
    COHERE_MODEL: str = "command-a-03-2025"
    COHERE_EMBED_MODEL: str = "embed-english-v3.0"

    JWT_SECRET_KEY: str = "change-this-to-a-long-random-secret-key"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # --- Email / SMTP (Password Reset) ---
    FRONTEND_URL: str = "http://localhost:3000"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""

    # --- LiveKit Cloud (Real-Time Audio Infrastructure) ---
    LIVEKIT_URL: str = ""
    LIVEKIT_API_KEY: str = ""
    LIVEKIT_API_SECRET: str = ""
    LIVEKIT_TOKEN_TTL_SECONDS: int = 900
    LIVEKIT_MAX_PARTICIPANTS: int = 4

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        env = (self.APP_ENV or "development").strip().lower()
        if env in {"production", "prod"}:
            errors: list[str] = []

            if self.DEBUG:
                errors.append("DEBUG must be false in production.")

            secret = (self.JWT_SECRET_KEY or "").strip()
            if secret.lower() in KNOWN_PLACEHOLDER_SECRETS or len(secret) < 32:
                errors.append(
                    "JWT_SECRET_KEY must be a non-placeholder secret of at least 32 characters in production."
                )

            if not self.MONGODB_URI or "localhost" in self.MONGODB_URI:
                errors.append("MONGODB_URI must point to a production MongoDB deployment.")

            if not self.REDIS_URL or "localhost" in self.REDIS_URL:
                errors.append("REDIS_URL must point to a production Redis deployment.")

            cohere_key = (self.COHERE_API_KEY or "").strip()
            if not cohere_key or cohere_key == "your-cohere-api-key-here":
                errors.append("COHERE_API_KEY must be configured in production.")

            origins = self.cors_origins_list
            if not origins or "*" in origins:
                errors.append("CORS_ORIGINS must explicitly list allowed origins (wildcard '*' is disallowed).")

            if errors:
                raise ValueError("Invalid production configuration: " + " ".join(errors))

        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def livekit_configured(self) -> bool:
        return bool(
            (self.LIVEKIT_URL or "").strip()
            and (self.LIVEKIT_API_KEY or "").strip()
            and (self.LIVEKIT_API_SECRET or "").strip()
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
