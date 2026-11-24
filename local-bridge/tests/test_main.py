import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import main
from fastapi.testclient import TestClient

client = TestClient(main.app)


def test_bridge_rejects_missing_key(monkeypatch):
    monkeypatch.setattr(main, "BRIDGE_KEY", "test-secret")
    response = client.post("/v1/chat", json={
        "model": "qwen2.5:3b",
        "messages": [{"role": "user", "content": "Bonjour"}],
    })
    assert response.status_code == 401


def test_bridge_rejects_wrong_key(monkeypatch):
    monkeypatch.setattr(main, "BRIDGE_KEY", "test-secret")
    response = client.post(
        "/v1/chat",
        headers={"X-NOVA-Bridge-Key": "wrong"},
        json={"messages": [{"role": "user", "content": "Bonjour"}]},
    )
    assert response.status_code == 401


def test_bridge_rejects_missing_server_secret(monkeypatch):
    monkeypatch.setattr(main, "BRIDGE_KEY", "")
    response = client.post(
        "/v1/chat",
        headers={"X-NOVA-Bridge-Key": "anything"},
        json={"messages": [{"role": "user", "content": "Bonjour"}]},
    )
    assert response.status_code == 503


def test_chat_forwards_only_validated_messages_to_ollama(monkeypatch):
    monkeypatch.setattr(main, "BRIDGE_KEY", "test-secret")
    captured = {}

    class FakeResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"message": {"content": "Réponse locale de NOVA."}}

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            captured["timeout"] = kwargs.get("timeout")

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, json):
            captured["url"] = url
            captured["body"] = json
            return FakeResponse()

    monkeypatch.setattr(main.httpx, "AsyncClient", FakeAsyncClient)
    response = client.post(
        "/v1/chat",
        headers={"X-NOVA-Bridge-Key": "test-secret"},
        json={
            "model": "qwen2.5:3b",
            "messages": [
                {"role": "system", "content": "Tu es NOVA."},
                {"role": "user", "content": "Bonjour"},
            ],
        },
    )
    assert response.status_code == 200
    assert response.json()["message"]["content"] == "Réponse locale de NOVA."
    assert captured["url"].endswith("/api/chat")
    assert captured["body"]["model"] == "qwen2.5:3b"
    assert captured["body"]["stream"] is False
    assert len(captured["body"]["messages"]) == 2
