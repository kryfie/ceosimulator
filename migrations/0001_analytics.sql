CREATE TABLE IF NOT EXISTS game_events (
  event_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  version TEXT NOT NULL,
  industry TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  week INTEGER NOT NULL CHECK(week BETWEEN 1 AND 5200),
  type TEXT NOT NULL,
  code TEXT NOT NULL,
  received_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS game_events_time ON game_events(received_at);
CREATE INDEX IF NOT EXISTS game_events_run_time ON game_events(run_id, received_at);
CREATE INDEX IF NOT EXISTS game_events_type_time ON game_events(type, received_at);
CREATE TABLE IF NOT EXISTS weekly_reports (
  period_start TEXT PRIMARY KEY,
  period_end TEXT NOT NULL,
  generated_at INTEGER NOT NULL,
  report_json TEXT NOT NULL
);
