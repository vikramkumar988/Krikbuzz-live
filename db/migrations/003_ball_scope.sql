CREATE INDEX IF NOT EXISTS balls_scope ON balls (
 match_id, ((payload->>'cycleId')::int), ((payload->>'innings')::int), ((payload->>'over')::int), seq
);
