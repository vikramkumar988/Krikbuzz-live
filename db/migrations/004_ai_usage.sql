CREATE TABLE IF NOT EXISTS ai_daily_usage (
  utc_day date PRIMARY KEY,
  requests bigint NOT NULL CHECK (requests > 0)
);
