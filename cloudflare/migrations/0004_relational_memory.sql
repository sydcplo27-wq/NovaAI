CREATE TABLE IF NOT EXISTS memory_relations (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'primary',
  from_entity TEXT NOT NULL,
  relation_type TEXT NOT NULL,
  to_entity TEXT NOT NULL,
  evidence_memory_id TEXT NOT NULL,
  confidence REAL NOT NULL DEFAULT 0.7 CHECK(confidence >= 0 AND confidence <= 1),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'active', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(evidence_memory_id) REFERENCES memories(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_memory_relations_owner_status
  ON memory_relations(owner_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_memory_relations_evidence
  ON memory_relations(evidence_memory_id);
