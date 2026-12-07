-- Per twin code request counters, one row per code per hour window.
-- Keyed by twin code only. No IPs, headers or user agents.
CREATE TABLE rate_limit (
  twin_code    TEXT NOT NULL,
  window_start TEXT NOT NULL,
  count        INTEGER NOT NULL,
  PRIMARY KEY (twin_code, window_start)
);
CREATE INDEX idx_rate_limit_window ON rate_limit (window_start);
