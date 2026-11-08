from pathlib import Path
import os

APP_NAME = "NOVA AI"
OLLAMA_BASE_URL = os.environ.get("NOVA_OLLAMA_URL", "http://127.0.0.1:11434")
DATA_DIR = Path(os.environ.get("APPDATA", Path.home())) / "NOVA AI"
DB_PATH = DATA_DIR / "nova.db"
REQUEST_TIMEOUT = 300
