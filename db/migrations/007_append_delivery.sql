-- One server round trip for the locked transition, including settlement and jobs.
-- VOLATILE statements see predictions committed while waiting for the match lock.
CREATE OR REPLACE FUNCTION append_delivery(
  expected bigint, forced boolean, interval_ms integer, event_data jsonb,
  next_state jsonb, bucket_points jsonb, over_total integer, send_push boolean
) RETURNS jsonb LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  current_seq bigint;
  due timestamptz;
  recorded timestamptz;
  delivery jsonb;
  match_cycle integer := (event_data->>'cycleId')::integer;
  inn integer := (event_data->>'innings')::integer;
BEGIN
  SELECT latest_seq,next_due_at INTO STRICT current_seq,due FROM matches WHERE id='demo' FOR UPDATE;
  recorded := clock_timestamp();
  IF current_seq <> expected OR (NOT forced AND due > recorded) THEN
    RETURN NULL;
  END IF;
  IF (event_data->>'seq')::bigint IS DISTINCT FROM expected + 1 OR interval_ms <= 0 THEN
    RAISE EXCEPTION 'Invalid delivery transition';
  END IF;
  delivery := event_data || jsonb_build_object('recordedAtMs',floor(extract(epoch FROM recorded)*1000)::bigint);
  INSERT INTO balls(match_id,seq,payload) VALUES('demo',expected+1,delivery);
  UPDATE matches SET latest_seq=expected+1,state=next_state,
    next_due_at=(CASE WHEN forced OR due < recorded - interval '3 seconds' THEN recorded ELSE due END)
      + interval_ms * interval '1 millisecond' WHERE id='demo';
  IF bucket_points IS NOT NULL THEN
    UPDATE predictions SET status='settled',actual=over_total,points=(bucket_points->>bucket)::integer
      WHERE match_id='demo' AND cycle_id=match_cycle AND innings=inn
        AND over_no=(event_data->>'over')::integer AND status='pending';
  END IF;
  IF (event_data->>'inningsDone')::boolean THEN
    UPDATE predictions SET status='void' WHERE match_id='demo' AND cycle_id=match_cycle
      AND innings=inn AND status='pending';
    INSERT INTO jobs(kind,match_id,seq,payload) VALUES('summary','demo',expected+1,
      jsonb_build_object('cycleId',match_cycle,'innings',inn,'score',delivery->'scoreAfter'));
  END IF;
  INSERT INTO jobs(kind,match_id,seq,payload) VALUES('commentary','demo',expected+1,delivery);
  IF send_push THEN
    INSERT INTO jobs(kind,match_id,seq,payload) VALUES('push','demo',expected+1,delivery);
  END IF;
  RETURN delivery;
END;
$$;
