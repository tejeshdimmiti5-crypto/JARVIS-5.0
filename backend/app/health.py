from fastapi import APIRouter
from .config import settings
from .engine import selected_engine

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str | bool]:
    # Liveness intentionally does not touch SQLite or an AI provider.
    return {"status": "ok", "service": settings.app_name, "version": settings.api_version,
            "environment": settings.environment, "ai_configured": selected_engine() in {"gemini", "ollama"}}


@router.get("/health/ready")
async def readiness() -> dict[str, str | bool]:
    engine = selected_engine()
    return {"status": "ready" if engine in {"gemini", "ollama"} else "degraded",
            "ai_configured": engine in {"gemini", "ollama"}, "ai_engine_selected": engine}
