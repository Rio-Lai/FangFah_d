from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_host: str = "0.0.0.0"
    app_port: int = 8000
    database_path: str = "fangfah.db"
    frontend_url: str = "http://localhost:5173"
    public_base_url: str = ""
    openai_api_key: str = ""
    openai_model: str = "gpt-6-luna"
    openai_fallback_model: str = ""
    line_channel_secret: str = ""
    line_channel_access_token: str = ""
    firms_map_key: str = ""
    demo_snap_plot_id: str = "NS-014"
    demo_reset_token: str = ""
    reset_db: bool = False
    demo_auto_accept: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()
