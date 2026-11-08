from PySide6.QtCore import Qt
from PySide6.QtGui import QFont, QTextCursor
from PySide6.QtWidgets import (
    QMainWindow, QWidget, QHBoxLayout, QVBoxLayout, QLabel, QPushButton,
    QListWidget, QListWidgetItem, QTextBrowser, QLineEdit, QComboBox,
    QFrame, QMessageBox, QProgressBar
)
from .database import Database
from .ollama_client import OllamaClient
from .workers import ModelLoader, ChatWorker

STYLE = """
QMainWindow, QWidget { background: #101014; color: #eeeaf5; font-family: Segoe UI; font-size: 10pt; }
QFrame#Sidebar { background: #15131b; border: 1px solid #292333; border-radius: 14px; }
QLabel#Brand { color: #c6a0ff; font-size: 21pt; font-weight: 700; letter-spacing: 2px; }
QLabel#Muted { color: #92899f; }
QPushButton { background: #211b2c; color: #eeeaf5; border: 1px solid #3b2d4e; border-radius: 9px; padding: 9px 13px; }
QPushButton:hover { background: #30213f; border-color: #9b6be0; }
QPushButton:disabled { color: #625b6b; background: #19171e; }
QPushButton#Primary { background: #7c3aed; border: 1px solid #9b69ef; font-weight: 600; }
QPushButton#Primary:hover { background: #8b5cf6; }
QListWidget { background: transparent; border: none; outline: none; }
QListWidget::item { padding: 10px; border-radius: 8px; color: #c8c0d1; }
QListWidget::item:selected { background: #30213f; color: white; }
QTextBrowser { background: #141219; border: 1px solid #292333; border-radius: 12px; padding: 12px; }
QLineEdit, QComboBox { background: #191620; border: 1px solid #393044; border-radius: 9px; padding: 10px; color: #f5f0fa; }
QLineEdit:focus, QComboBox:focus { border: 1px solid #9b6be0; }
QProgressBar { border: none; background: #211b2c; border-radius: 3px; height: 5px; }
QProgressBar::chunk { background: #a879f5; border-radius: 3px; }
"""

class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("NOVA AI")
        self.resize(1180, 780)
        self.setMinimumSize(850, 600)
        self.db = Database()
        self.client = OllamaClient()
        self.current_id = None
        self.worker = None
        self.busy = False
        self._build_ui()
        self._load_conversations()
        self.new_conversation()
        self.refresh_models()

    def _build_ui(self):
        self.setStyleSheet(STYLE)
        central = QWidget()
        self.setCentralWidget(central)
        root = QHBoxLayout(central)
        root.setContentsMargins(14, 14, 14, 14)
        root.setSpacing(12)
        sidebar = QFrame()
        sidebar.setObjectName("Sidebar")
        sidebar.setFixedWidth(255)
        side = QVBoxLayout(sidebar)
        side.setContentsMargins(14, 18, 14, 14)
        side.setSpacing(12)
        brand = QLabel("NOVA")
        brand.setObjectName("Brand")
        side.addWidget(brand)
        sub = QLabel("LOCAL INTELLIGENCE")
        sub.setObjectName("Muted")
        side.addWidget(sub)
        self.new_btn = QPushButton("+  Nouvelle conversation")
        self.new_btn.setObjectName("Primary")
        self.new_btn.clicked.connect(self.new_conversation)
        side.addWidget(self.new_btn)
        hist_label = QLabel("HISTORIQUE")
        hist_label.setObjectName("Muted")
        side.addWidget(hist_label)
        self.history = QListWidget()
        self.history.itemClicked.connect(self.open_conversation)
        side.addWidget(self.history, 1)
        self.delete_btn = QPushButton("Supprimer la conversation")
        self.delete_btn.clicked.connect(self.delete_current)
        side.addWidget(self.delete_btn)
        self.status_label = QLabel("● Vérification du moteur…")
        self.status_label.setObjectName("Muted")
        side.addWidget(self.status_label)
        root.addWidget(sidebar)
        main = QVBoxLayout()
        main.setSpacing(12)
        root.addLayout(main, 1)
        header = QHBoxLayout()
        title_col = QVBoxLayout()
        heading = QLabel("Votre assistant personnel")
        heading.setStyleSheet("font-size: 17pt; font-weight: 600;")
        title_col.addWidget(heading)
        self.subtitle = QLabel("Les conversations sont enregistrées sur cet ordinateur.")
        self.subtitle.setObjectName("Muted")
        title_col.addWidget(self.subtitle)
        header.addLayout(title_col, 1)
        self.model_combo = QComboBox()
        self.model_combo.setMinimumWidth(190)
        self.model_combo.setToolTip("Modèle Ollama actif")
        header.addWidget(self.model_combo)
        self.refresh_btn = QPushButton("Actualiser")
        self.refresh_btn.clicked.connect(self.refresh_models)
        header.addWidget(self.refresh_btn)
        main.addLayout(header)
        self.chat = QTextBrowser()
        self.chat.setOpenExternalLinks(True)
        self.chat.setFont(QFont("Segoe UI", 10))
        main.addWidget(self.chat, 1)
        self.progress = QProgressBar()
        self.progress.setRange(0, 0)
        self.progress.hide()
        main.addWidget(self.progress)
        composer = QHBoxLayout()
        self.input = QLineEdit()
        self.input.setPlaceholderText("Écris ton message à NOVA…")
        self.input.returnPressed.connect(self.send_message)
        composer.addWidget(self.input, 1)
        self.send_btn = QPushButton("Envoyer  ➤")
        self.send_btn.setObjectName("Primary")
        self.send_btn.clicked.connect(self.send_message)
        composer.addWidget(self.send_btn)
        main.addLayout(composer)
        footer = QLabel("NOVA AI 0.1  •  Fonctionnement local via Ollama")
        footer.setObjectName("Muted")
        main.addWidget(footer)

    def _load_conversations(self):
        self.history.clear()
        for row in self.db.list_conversations():
            item = QListWidgetItem(row["title"])
            item.setData(Qt.UserRole, row["id"])
            self.history.addItem(item)

    def _select_history_item(self, conversation_id):
        for i in range(self.history.count()):
            item = self.history.item(i)
            if item.data(Qt.UserRole) == conversation_id:
                self.history.setCurrentItem(item)
                break

    def new_conversation(self):
        if self.busy:
            return
        self.current_id = self.db.create_conversation()
        self.chat.clear()
        self._append_system("Nouvelle conversation. Choisis un modèle et écris ton premier message.")
        self._load_conversations()
        self._select_history_item(self.current_id)
        self.input.setFocus()

    def open_conversation(self, item):
        if self.busy:
            return
        self.current_id = item.data(Qt.UserRole)
        self.chat.clear()
        for row in self.db.get_messages(self.current_id):
            self._append_message(row["role"], row["content"])

    def delete_current(self):
        if self.busy or self.current_id is None:
            return
        answer = QMessageBox.question(self, "Supprimer", "Supprimer cette conversation et ses messages ?")
        if answer == QMessageBox.Yes:
            self.db.delete_conversation(self.current_id)
            self._load_conversations()
            self.new_conversation()

    def refresh_models(self):
        self.status_label.setText("● Connexion à Ollama…")
        self.refresh_btn.setEnabled(False)
        self.loader = ModelLoader()
        self.loader.loaded.connect(self.models_loaded)
        self.loader.failed.connect(self.models_failed)
        self.loader.finished.connect(lambda: self.refresh_btn.setEnabled(True))
        self.loader.start()

    def models_loaded(self, models):
        self.model_combo.clear()
        self.model_combo.addItems(models)
        if models:
            self.status_label.setText("● Ollama connecté")
            self.status_label.setStyleSheet("color: #65d69a;")
        else:
            self.status_label.setText("● Ollama connecté — aucun modèle installé")
            self.status_label.setStyleSheet("color: #e6b85c;")
            self.subtitle.setText("Installe un modèle avec : ollama pull qwen2.5:3b")
        self._set_can_send()

    def models_failed(self, error):
        self.status_label.setText("● Ollama indisponible")
        self.status_label.setStyleSheet("color: #ef7777;")
        self.subtitle.setText(error)
        self._set_can_send()

    def _append_system(self, text):
        self.chat.append(f'<div style="color:#a98bcf; padding:12px 4px;">✦ {self._escape(text)}</div>')

    def _append_message(self, role, content):
        safe = self._escape(content).replace("\n", "<br>")
        if role == "user":
            label, color, bg = "VOUS", "#d8c3ff", "#241b30"
        else:
            label, color, bg = "NOVA", "#b993f5", "#1b1822"
        self.chat.append(
            f'<div style="margin:12px 0; padding:14px; background:{bg}; '
            f'border:1px solid #352a43; border-radius:12px;">'
            f'<div style="color:{color}; font-size:9pt; font-weight:700; margin-bottom:8px;">{label}</div>'
            f'<div style="color:#eeeaf5; line-height:1.5;">{safe}</div></div>'
        )
        self.chat.moveCursor(QTextCursor.End)

    @staticmethod
    def _escape(text):
        return (str(text).replace("&", "&amp;").replace("<", "&lt;")
                .replace(">", "&gt;").replace('"', "&quot;"))

    def send_message(self):
        text = self.input.text().strip()
        model = self.model_combo.currentText().strip()
        if not text or self.busy:
            return
        if not model:
            QMessageBox.warning(self, "Aucun modèle",
                "Aucun modèle n'est installé. Installe-en un avec la commande :\nollama pull qwen2.5:3b")
            return
        self.db.add_message(self.current_id, "user", text)
        self._append_message("user", text)
        self.input.clear()
        history = self.db.get_messages(self.current_id)
        messages = [{"role": "system", "content":
            "Tu es NOVA, un assistant IA local, utile, honnête et précis. "
            "Réponds en français sauf demande contraire. Si tu ne sais pas, dis-le clairement."}]
        messages.extend({"role": row["role"], "content": row["content"]} for row in history)
        self._append_message("assistant", "…")
        self._set_busy(True)
        self._stream_text = ""
        self.worker = ChatWorker(model, messages)
        self.worker.token.connect(self._on_token)
        self.worker.completed.connect(self._on_completed)
        self.worker.failed.connect(self._on_failed)
        self.worker.start()

    def _on_token(self, token):
        self._stream_text += token
        self._render_streaming_response(self._stream_text)

    def _render_streaming_response(self, content):
        self.chat.clear()
        for row in self.db.get_messages(self.current_id):
            self._append_message(row["role"], row["content"])
        safe = self._escape(content).replace("\n", "<br>")
        self.chat.append(
            '<div style="margin:12px 0; padding:14px; background:#1b1822; '
            'border:1px solid #352a43; border-radius:12px;">'
            '<div style="color:#b993f5; font-size:9pt; font-weight:700; margin-bottom:8px;">NOVA</div>'
            f'<div style="color:#eeeaf5; line-height:1.5;">{safe}</div></div>'
        )
        self.chat.moveCursor(QTextCursor.End)

    def _render_saved_messages(self):
        self.chat.clear()
        for row in self.db.get_messages(self.current_id):
            self._append_message(row["role"], row["content"])

    def _on_completed(self, full):
        self.db.add_message(self.current_id, "assistant", full or "(Aucune réponse)")
        self._stream_text = ""
        self._render_saved_messages()
        self._set_busy(False)
        self._load_conversations()
        self._select_history_item(self.current_id)

    def _on_failed(self, error):
        self._stream_text = ""
        self._render_saved_messages()
        self._append_system("Erreur : " + error)
        self._set_busy(False)

    def _set_busy(self, busy):
        self.busy = busy
        self.progress.setVisible(busy)
        self.send_btn.setEnabled(not busy)
        self.input.setEnabled(not busy)
        self.new_btn.setEnabled(not busy)
        self.model_combo.setEnabled(not busy)

    def _set_can_send(self):
        self.send_btn.setEnabled(bool(self.model_combo.count()) and not self.busy)

    def closeEvent(self, event):
        if self.worker and self.worker.isRunning():
            self.worker.wait(1500)
        self.db.close()
        event.accept()
