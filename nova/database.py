import sqlite3
from datetime import datetime
from .config import DATA_DIR, DB_PATH

class Database:
    def __init__(self):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(DB_PATH)
        self.conn.row_factory = sqlite3.Row
        self._init()

    def _init(self):
        self.conn.executescript("""
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL DEFAULT 'Nouvelle conversation',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );
        """)
        self.conn.commit()

    def create_conversation(self):
        now = datetime.now().isoformat(timespec="seconds")
        cur = self.conn.execute(
            "INSERT INTO conversations(title, created_at, updated_at) VALUES (?, ?, ?)",
            ("Nouvelle conversation", now, now)
        )
        self.conn.commit()
        return cur.lastrowid

    def list_conversations(self):
        return self.conn.execute(
            "SELECT id, title, updated_at FROM conversations ORDER BY updated_at DESC"
        ).fetchall()

    def get_messages(self, conversation_id):
        return self.conn.execute(
            "SELECT role, content, created_at FROM messages WHERE conversation_id=? ORDER BY id",
            (conversation_id,)
        ).fetchall()

    def add_message(self, conversation_id, role, content):
        now = datetime.now().isoformat(timespec="seconds")
        self.conn.execute(
            "INSERT INTO messages(conversation_id, role, content, created_at) VALUES (?, ?, ?, ?)",
            (conversation_id, role, content, now)
        )
        if role == "user":
            row = self.conn.execute(
                "SELECT COUNT(*) AS n FROM messages WHERE conversation_id=?",
                (conversation_id,)
            ).fetchone()
            if row["n"] == 1:
                title = content.strip().replace("\n", " ")
                title = (title[:42] + "…") if len(title) > 43 else title
                self.conn.execute(
                    "UPDATE conversations SET title=? WHERE id=?",
                    (title or "Nouvelle conversation", conversation_id)
                )
        self.conn.execute(
            "UPDATE conversations SET updated_at=? WHERE id=?",
            (now, conversation_id)
        )
        self.conn.commit()

    def delete_conversation(self, conversation_id):
        self.conn.execute("DELETE FROM conversations WHERE id=?", (conversation_id,))
        self.conn.commit()

    def close(self):
        self.conn.close()
