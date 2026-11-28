from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import assistant, events, health, listings, read_routes
from app.config import get_settings
from app.repositories import initialize_database

settings = get_settings()


def _allowed_origins() -> list[str]:
    origins = {settings.frontend_url.rstrip("/")}
    parsed = urlsplit(settings.public_base_url)
    # Only accept an explicit HTTPS origin; ignore credentials, paths and malformed URLs.
    if parsed.scheme == "https" and parsed.hostname and parsed.username is None and parsed.password is None:
        port = f":{parsed.port}" if parsed.port else ""
        origins.add(f"https://{parsed.hostname}{port}")
    return sorted(origins)


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database(reset=settings.reset_db)
    yield


app = FastAPI(title="FangFah API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(health.router)
app.include_router(events.router)
app.include_router(listings.router)
app.include_router(read_routes.router)
app.include_router(assistant.router)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host=settings.app_host, port=settings.app_port, reload=True)
