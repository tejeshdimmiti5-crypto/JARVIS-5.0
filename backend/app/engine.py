from __future__ import annotations

import asyncio
import logging

import httpx
from fastapi import HTTPException

from .config import settings

logger = logging.getLogger(__name__)


def selected_engine() -> str:
    """Choose a configured provider, following JARVIS 4.0's provider strategy."""
    requested = settings.ai_engine
    if requested in {"gemini", "ollama", "offline"}:
        return requested
    if settings.gemini_api_key:
        return "gemini"
    if settings.environment == "production":
        return "offline"
    return "ollama"


async def _generate_gemini(prompt: str) -> tuple[str, str]:
    if not settings.gemini_api_key:
        raise HTTPException(status_code=503, detail="Gemini is not configured.")

    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    headers = {"x-goog-api-key": settings.gemini_api_key}
    payload = {"contents": [{"parts": [{"text": prompt}]}]}

    async with httpx.AsyncClient(timeout=httpx.Timeout(60.0, connect=15.0)) as client:
        response: httpx.Response | None = None
        for attempt in range(3):
            try:
                response = await client.post(url, headers=headers, json=payload)
            except (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError) as exc:
                if attempt == 2:
                    logger.warning("Gemini connection failed after retries: %s", type(exc).__name__)
                    raise HTTPException(status_code=503, detail="AI provider is temporarily unavailable.") from exc
                await asyncio.sleep(1.0 * (attempt + 1))
                continue

            if response.status_code in {429, 500, 502, 503, 504} and attempt < 2:
                await asyncio.sleep(1.0 * (attempt + 1))
                continue
            break

    if response is None or response.is_error:
        status = response.status_code if response is not None else "no response"
        logger.warning("Gemini request failed: %s", status)
        raise HTTPException(status_code=502, detail="Gemini request failed.")

    try:
        parts = response.json().get("candidates", [{}])[0].get("content", {}).get("parts", [])
        answer = "".join(part.get("text", "") for part in parts).strip()
    except (ValueError, IndexError, AttributeError, TypeError) as exc:
        logger.warning("Gemini returned an invalid response.")
        raise HTTPException(status_code=502, detail="Gemini returned an invalid response.") from exc

    if not answer:
        raise HTTPException(status_code=502, detail="Gemini returned an empty response.")
    return answer, settings.gemini_model


async def _generate_ollama(prompt: str) -> tuple[str, str]:
    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"
    payload = {
        "model": settings.ollama_model,
        "messages": [{"role": "user", "content": prompt}],
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            response = await client.post(url, json=payload)
            response.raise_for_status()
            answer = response.json().get("message", {}).get("content", "").strip()
    except (httpx.HTTPError, OSError, ValueError) as exc:
        logger.info("Local Ollama is unavailable: %s", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Local Ollama is unavailable.") from exc

    if not answer:
        raise HTTPException(status_code=502, detail="Ollama returned an empty response.")
    return answer, settings.ollama_model


async def generate_text(prompt: str) -> tuple[str, str]:
    """Generate text with the selected provider; never silently fake an AI answer."""
    provider = selected_engine()
    if provider == "gemini":
        return await _generate_gemini(prompt)
    if provider == "ollama":
        return await _generate_ollama(prompt)
    raise HTTPException(status_code=503, detail="No AI provider is configured.")
