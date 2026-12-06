from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .health import router as health_router

app = FastAPI(
    title=settings.app_name,
    version=settings.api_version,
    description="Personal AI assistant API — JARVIS 5.0.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.allowed_origins),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(health_router, prefix="/api")


@app.get("/")
async def root() -> dict[str, str]:
    return {
        "service": settings.app_name,
        "message": "JARVIS 5.0 backend is running.",
        "health": "/api/health",
        "docs": "/docs",
    }
