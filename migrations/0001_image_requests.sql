CREATE TABLE IF NOT EXISTS image_requests (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'completed', 'failed')),
  image BLOB,
  mime TEXT,
  error_code TEXT,
  retry_at INTEGER
);
CREATE INDEX IF NOT EXISTS requests_owner_time ON image_requests(owner, created_at);
CREATE INDEX IF NOT EXISTS requests_time ON image_requests(created_at);
CREATE TABLE IF NOT EXISTS image_circuit (
  singleton INTEGER PRIMARY KEY CHECK(singleton = 1),
  error_code TEXT NOT NULL,
  retry_at INTEGER NOT NULL
);
