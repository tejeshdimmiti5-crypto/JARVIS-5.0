from fastapi import APIRouter

from .config import settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str | bool]:
    """Liveness check: deliberately independent of a database and AI provider."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.api_version,
        "environment": settings.environment,
        "ai_configured": bool(settings.gemini_api_key),
    }


@router.get("/health/ready")
async def readiness() -> dict[str, str | bool]:
    """Report provider configuration without exposing credentials."""
    engine = settings.ai_engine
    ai_ready = bool(settings.gemini_api_key) if engine in {"auto", "gemini"} else engine == "ollama"
    selected = ("gemini" if settings.gemini_api_key else "offline") if engine == "auto" else engine
    return {
        "status": "ready" if ai_ready else "degraded",
        "ai_configured": bool(settings.gemini_api_key),
        "ai_engine_selected": selected,
    }
