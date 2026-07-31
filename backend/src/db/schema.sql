CREATE TABLE IF NOT EXISTS raw_records (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  name TEXT,
  email TEXT,
  phone TEXT,
  company TEXT,
  status TEXT NOT NULL DEFAULT 'active',      -- 'active' | 'merged'
  golden_record_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS golden_records (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT,
  phone TEXT,
  company TEXT,
  source_record_ids TEXT NOT NULL,            -- JSON array of raw_records.id
  confidence INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS dismissed_clusters (
  cluster_key TEXT PRIMARY KEY,               -- sorted, comma-joined raw_records.id
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  tag TEXT NOT NULL,                          -- 'merge' | 'rule' | 'compliance' | 'sync' | 'mapping' | 'ingest'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_raw_records_status ON raw_records(status);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at);

CREATE TABLE IF NOT EXISTS labeled_pairs (
  record_id_1 TEXT NOT NULL,
  record_id_2 TEXT NOT NULL,
  label INTEGER NOT NULL,                     -- 1 = match, 0 = non-match
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (record_id_1, record_id_2)
);

CREATE TABLE IF NOT EXISTS model_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
