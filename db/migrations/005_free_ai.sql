CREATE TABLE IF NOT EXISTS ai_usage_windows (
 window_key text NOT NULL, lane text NOT NULL, requests integer NOT NULL DEFAULT 0,
 reserved_tokens bigint NOT NULL DEFAULT 0, input_tokens bigint NOT NULL DEFAULT 0,
 output_tokens bigint NOT NULL DEFAULT 0, failures integer NOT NULL DEFAULT 0,
 last_status text NOT NULL DEFAULT 'reserved', updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(window_key,lane)
);
CREATE TABLE IF NOT EXISTS ai_commentary_cache (
 cache_key text PRIMARY KEY, result jsonb, lease_until timestamptz, attempts integer NOT NULL DEFAULT 0,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ai_provider_state (
  provider_key text PRIMARY KEY,
  failures integer NOT NULL DEFAULT 0,
  retry_after timestamptz,
  last_status text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
