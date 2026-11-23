from __future__ import annotations

import hmac
import os
from typing import Literal

import httpx
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(
    title="NOVA Local Bridge",
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
DEFAULT_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")
BRIDGE_KEY = os.getenv("NOVA_BRIDGE_KEY", "")


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


class ChatRequest(BaseModel):
    model: str = Field(default=DEFAULT_MODEL, min_length=1, max_length=120)
    messages: list[ChatMessage] = Field(min_length=1, max_length=24)


def require_bridge_key(supplied: str | None) -> None:
    if not BRIDGE_KEY:
        raise HTTPException(status_code=503, detail="NOVA_BRIDGE_KEY n'est pas configurée.")
    if not supplied or not hmac.compare_digest(supplied, BRIDGE_KEY):
        raise HTTPException(status_code=401, detail="Authentification du pont local requise.")


@app.get("/health")
async def health(x_nova_bridge_key: str | None = Header(default=None)):
    require_bridge_key(x_nova_bridge_key)
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            response = await client.get(f"{OLLAMA_BASE_URL}/api/tags")
            response.raise_for_status()
        ollama_reachable = True
    except (httpx.HTTPError, OSError):
        ollama_reachable = False
    return {
        "service": "NOVA Local Bridge",
        "status": "online",
        "ollamaReachable": ollama_reachable,
        "defaultModel": DEFAULT_MODEL,
    }


@app.post("/v1/chat")
async def chat(
    payload: ChatRequest,
    x_nova_bridge_key: str | None = Header(default=None),
):
    require_bridge_key(x_nova_bridge_key)
    request_body = {
        "model": payload.model,
        "messages": [message.model_dump() for message in payload.messages],
        "stream": False,
    }
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(180.0, connect=5.0)) as client:
            response = await client.post(f"{OLLAMA_BASE_URL}/api/chat", json=request_body)
            response.raise_for_status()
            data = response.json()
    except httpx.ConnectError as exc:
        raise HTTPException(status_code=503, detail="Ollama est inaccessible sur cette machine.") from exc
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="Ollama n'a pas répondu dans le délai prévu.") from exc
    except httpx.HTTPStatusError as exc:
        raise HTTPException(status_code=502, detail="Ollama a renvoyé une erreur.") from exc
    except (ValueError, httpx.HTTPError) as exc:
        raise HTTPException(status_code=502, detail="Réponse Ollama invalide.") from exc

    content = data.get("message", {}).get("content")
    if not isinstance(content, str) or not content.strip():
        raise HTTPException(status_code=502, detail="Ollama a renvoyé une réponse vide.")
    return {"message": {"role": "assistant", "content": content}}
