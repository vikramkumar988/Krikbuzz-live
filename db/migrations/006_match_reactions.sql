CREATE SEQUENCE IF NOT EXISTS reaction_revision;
CREATE TABLE IF NOT EXISTS match_reactions (
  match_id text NOT NULL REFERENCES matches(id),
  cycle_id integer NOT NULL CHECK (cycle_id > 0),
  user_id uuid NOT NULL REFERENCES users(id),
  reaction text CHECK (reaction IN ('fire','love','wow','nervous')),
  revision bigint NOT NULL DEFAULT nextval('reaction_revision'),
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (match_id,cycle_id,user_id)
);
