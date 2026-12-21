CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'fan' CHECK (role IN ('fan','admin'))
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS matches (
 id text PRIMARY KEY, latest_seq bigint NOT NULL DEFAULT 0, state jsonb NOT NULL,
 next_due_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS balls (
 match_id text NOT NULL REFERENCES matches(id), seq bigint NOT NULL, payload jsonb NOT NULL,
 PRIMARY KEY(match_id,seq)
);
CREATE TABLE IF NOT EXISTS predictions (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), match_id text NOT NULL REFERENCES matches(id),
 cycle_id integer NOT NULL, innings integer NOT NULL, over_no integer NOT NULL,
 bucket text NOT NULL CHECK (bucket IN ('0-5','6-10','11+')),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','settled','void')),
 points integer, actual integer, UNIQUE(user_id,match_id,cycle_id,innings,over_no)
);
CREATE TABLE IF NOT EXISTS chat (
 id bigserial PRIMARY KEY, match_id text NOT NULL REFERENCES matches(id), user_id uuid NOT NULL REFERENCES users(id),
 text text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), request_id text,
 UNIQUE(user_id,request_id)
);
CREATE INDEX IF NOT EXISTS chat_match_cursor ON chat(match_id,id);
CREATE TABLE IF NOT EXISTS chat_attempts (
 user_id uuid NOT NULL REFERENCES users(id), at_ms bigint NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_attempt_window ON chat_attempts(user_id,at_ms);
CREATE TABLE IF NOT EXISTS jobs (
 id bigserial PRIMARY KEY, kind text NOT NULL, match_id text NOT NULL REFERENCES matches(id), seq bigint NOT NULL,
 status text NOT NULL DEFAULT 'pending', attempts integer NOT NULL DEFAULT 0, available_at timestamptz NOT NULL DEFAULT now(),
 lease_until timestamptz, payload jsonb NOT NULL, result jsonb, UNIQUE(kind,match_id,seq)
);
CREATE INDEX IF NOT EXISTS jobs_ready ON jobs(status,available_at);
CREATE TABLE IF NOT EXISTS subscriptions (
 endpoint text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), data jsonb NOT NULL,
 last_seq bigint NOT NULL DEFAULT 0
);
