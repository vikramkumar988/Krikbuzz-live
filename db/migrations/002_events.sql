CREATE TABLE IF NOT EXISTS notifications (
 id bigserial PRIMARY KEY, match_id text NOT NULL REFERENCES matches(id), payload jsonb NOT NULL
);
