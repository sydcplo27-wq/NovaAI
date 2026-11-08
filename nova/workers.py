from PySide6.QtCore import QThread, Signal
from .ollama_client import OllamaClient, OllamaError

class ModelLoader(QThread):
    loaded = Signal(list)
    failed = Signal(str)

    def run(self):
        try:
            self.loaded.emit(OllamaClient().list_models())
        except OllamaError as exc:
            self.failed.emit(str(exc))

class ChatWorker(QThread):
    token = Signal(str)
    completed = Signal(str)
    failed = Signal(str)

    def __init__(self, model, messages):
        super().__init__()
        self.model = model
        self.messages = messages

    def run(self):
        full = ""
        try:
            for part in OllamaClient().stream_chat(self.model, self.messages):
                full += part
                self.token.emit(part)
            self.completed.emit(full)
        except Exception as exc:
            self.failed.emit(str(exc))
