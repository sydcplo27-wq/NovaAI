CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'primary',
  category TEXT NOT NULL CHECK(category IN ('preference', 'personal', 'project', 'goal', 'routine', 'other')),
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'active', 'rejected', 'archived')),
  confidence REAL NOT NULL DEFAULT 0.7 CHECK(confidence >= 0 AND confidence <= 1),
  source_conversation_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_memories_owner_status_updated
  ON memories(owner_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_memories_source
  ON memories(source_conversation_id);
