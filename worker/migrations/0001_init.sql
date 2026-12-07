CREATE TABLE submissions (
  twin_code             TEXT PRIMARY KEY,
  token_hash            TEXT NOT NULL,
  schema_version        INTEGER NOT NULL,
  year                  INTEGER NOT NULL,
  build_json            TEXT NOT NULL,
  vector_json           TEXT NOT NULL,
  top_build_genre       TEXT NOT NULL,
  show_code             INTEGER NOT NULL DEFAULT 1,
  closest_code          TEXT,
  closest_similarity    REAL,
  closest_changed       INTEGER NOT NULL DEFAULT 0,
  twinsies_code         TEXT,
  twinsies_locked_at    TEXT,
  twinsies_partner_left INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
);
CREATE INDEX idx_year_genre ON submissions (year, top_build_genre);
CREATE INDEX idx_year ON submissions (year);
CREATE INDEX idx_closest ON submissions (closest_code);
CREATE INDEX idx_twinsies ON submissions (twinsies_code);
