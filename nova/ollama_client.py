import json
import urllib.request
import urllib.error
from .config import OLLAMA_BASE_URL, REQUEST_TIMEOUT

class OllamaError(Exception):
    pass

class OllamaClient:
    def __init__(self, base_url=OLLAMA_BASE_URL):
        self.base_url = base_url.rstrip("/")

    def _request(self, path, payload=None, timeout=15):
        url = self.base_url + path
        data = None if payload is None else json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url, data=data,
            headers={"Content-Type": "application/json"} if data else {},
            method="GET" if data is None else "POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise OllamaError(f"Erreur Ollama HTTP {exc.code}: {detail}") from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            raise OllamaError(
                "Impossible de joindre Ollama. Vérifie qu'Ollama est installé et démarré."
            ) from exc

    def is_online(self):
        try:
            self._request("/api/tags", timeout=3)
            return True
        except OllamaError:
            return False

    def list_models(self):
        raw = self._request("/api/tags", timeout=10)
        data = json.loads(raw.decode("utf-8"))
        return [m.get("name", "") for m in data.get("models", []) if m.get("name")]

    def stream_chat(self, model, messages):
        payload = {"model": model, "messages": messages, "stream": True}
        url = self.base_url + "/api/chat"
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT) as response:
                for raw_line in response:
                    line = raw_line.decode("utf-8", errors="replace").strip()
                    if not line:
                        continue
                    item = json.loads(line)
                    if item.get("error"):
                        raise OllamaError(item["error"])
                    content = item.get("message", {}).get("content", "")
                    if content:
                        yield content
                    if item.get("done"):
                        break
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise OllamaError(f"Erreur Ollama HTTP {exc.code}: {detail}") from exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            raise OllamaError("Connexion interrompue avec Ollama.") from exc
