from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.api import assistant, demo, events, group_plans, health, listings, read_routes, requests, search, threads
from app.config import get_settings
from app.line.handlers import on_follow, on_message, on_postback
from app.line.webhook import clear_handlers, configure_handler, router as line_webhook_router
from app.repositories import initialize_database
from pathlib import Path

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
    clear_handlers()
    if settings.line_channel_secret and settings.line_channel_access_token:
        configure_handler("follow", on_follow)
        configure_handler("message", on_message)
        configure_handler("postback", on_postback)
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
app.include_router(search.router)
app.include_router(group_plans.router)
app.include_router(assistant.router)
app.include_router(demo.router)
app.include_router(requests.router)
app.include_router(threads.router)
app.include_router(line_webhook_router)


@app.get("/seed/tile_s2.png", include_in_schema=False)
def tile_preview():
    image_path = Path(__file__).resolve().parents[1] / "seed" / "tile_s2.png"
    if not image_path.is_file():
        raise HTTPException(404, "Tile preview is not available")
    return FileResponse(image_path, media_type="image/png")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app.main:app", host=settings.app_host, port=settings.app_port, reload=True)
