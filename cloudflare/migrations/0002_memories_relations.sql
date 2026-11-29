CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'primary',
  category TEXT NOT NULL DEFAULT 'other',
  content TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 1,
  source_conversation_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'pending', 'rejected', 'archived')),
  embedding_json TEXT,
  embedding_model TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT,
  FOREIGN KEY(source_conversation_id) REFERENCES conversations(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_memories_owner_status_updated
  ON memories(owner_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_memories_owner_content
  ON memories(owner_id, content);

CREATE TABLE IF NOT EXISTS memory_relations (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'primary',
  from_entity TEXT NOT NULL,
  relation_type TEXT NOT NULL,
  to_entity TEXT NOT NULL,
  evidence_memory_id TEXT,
  confidence REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('active', 'pending', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(evidence_memory_id) REFERENCES memories(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_memory_relations_owner_status
  ON memory_relations(owner_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_memory_relations_lookup
  ON memory_relations(owner_id, from_entity, relation_type, to_entity);
