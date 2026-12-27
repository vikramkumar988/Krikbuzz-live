# Architecture

The browser, REST API and native WebSocket endpoint share one origin. On Azure, Caddy routes static files to Nginx and API and WebSocket requests to two Node replicas. A local Node server can serve the built React client and API together. PostgreSQL owns durable match state, immutable deliveries, users, sessions, predictions, chat and AI jobs. Redis carries cross-instance notifications when configured. Each hub reconciles against PostgreSQL to recover missed notifications.

## Components

- `apps/web` contains the responsive React client, offline shell and browser interactions.
- `apps/server` contains Fastify routes, authorization, sockets, workers and the simulator.
- `packages/cricket` contains the deterministic cricket reducer and scoring rules.
- `db/migrations` contains versioned SQL. Match-row locks serialize delivery allocation and prediction admission.
- `tests` exercises production code and real HTTP/WS contracts. `evidence` records observed results.

## Delivery flow

The default simulator interval is two seconds. Each replica reads the remaining database time and waits using a monotonic timer. It prepares a candidate delivery with the pure reducer, then calls `append_delivery` from migration 007. PostgreSQL locks the match and checks the expected sequence and deadline. A competing replica with stale input cannot create duplicate work. An intentional administrator delivery retries with the newer match. Worker polling is independent of the writer.

The database timestamps the delivery under lock and atomically commits the ball, match state, prediction settlement and jobs. The winning writer encodes the committed frame once for its local audience and starts a Redis notification without waiting before scheduling the next tick. Hubs reconcile missing sequences against PostgreSQL. A connecting socket buffers notifications before reading the high-water mark, replays through that mark and drains newer events.

The client persists public score and contiguous cursor together. Every replayed delivery passes through the reducer. The UI and IndexedDB receive the first replayed ball, every 32nd ball and the final state on completion or interruption. An abrupt exit can repeat work from the last checkpoint. The original recovery cursor remains until the full recap is available. On reconnect it pins the replay boundary and derives a recap from actual deliveries. Model calls never hold the match lock.

## Fan reactions and exports

`006_match_reactions.sql` adds a per-account choice for each match cycle. The server serializes changes with a separate advisory lock. It commits the vote and a public totals notification together. The WebSocket event contains only `type: reactions`, `cycleId`, `revision` and `counts`. The app ignores older revisions and refreshes the current choice with a no-store read on sign-in, return to live or window focus. Reactions never change the delivery cursor or chat limits.

The share dialog holds a single immutable ball and optional final result. The browser draws the export locally. A `?ball=123` link uses the public evidence endpoint if the selected delivery is outside the cached window. Only positive safe integer cursors at or below the known high-water mark can open replay.

## Security and AI

Passwords are hashed, bearer tokens are stored as digests, and roles are looked up server-side. An optional admin is provisioned through a local command. The model adapter uses a server-side key and validates structured output. Ask computes facts at a pinned sequence; moderation fails closed. Missing credentials remain visible as unavailable.

## Data model

| Table | Key and responsibility |
|---|---|
| users | UUID primary key, normalized unique email, Argon2 hash and server-controlled role |
| sessions | SHA-256 token digest, user reference and expiry |
| matches | Match ID, last sequence, JSONB reducer state and next due time |
| balls | Composite match and sequence key, immutable JSONB delivery |
| predictions | Unique user, match, cycle, innings and over; pending, settled or void |
| chat | Durable ordered ID, match, user, approved text and optional unique retry ID |
| chat_attempts | User and database timestamp for the rolling ten-second window |
| jobs | Unique kind, match and sequence, lease, attempts, status and structured result |
| notifications | Ordered side-event log for chat, commentary and summaries |
| subscriptions | Push endpoint, owner, subscription keys and last sent sequence |

SQL migrations live in `db/migrations`. Migration execution uses a PostgreSQL advisory lock and records each applied file. The demo seed uses an insert that leaves existing state intact. Ball scope and chat cursor indexes support historical queries.

## Cricket rules

The pure reducer in `packages/cricket/engine.ts` accepts explicit deliveries. Five overs or ten wickets close an innings. A chase also closes when the target is reached. Wides and no-balls each add one extra and consume no legal ball. A no-ball creates a free hit, which survives a wide. The simulator excludes run-outs, byes and additional runs on wides. The bowler changes each over. A new cycle alternates the first batting team and keeps the global sequence increasing.

The simulator derives outcomes from a reproducible integer generator using the sequence and cycle. Scorecards contain real accumulated batter and bowler figures. A completed over settles pending predictions once, using the total including extras. Unstarted overs in a closed innings are void. Rankings cover the current cycle and order equal points by name and ID.

## HTTP and WebSocket flow

The browser obtains a consistent match snapshot on its first visit. Returning browsers load the atomic public snapshot and cursor from IndexedDB. The server registers a socket in buffering mode, reads the durable high-water sequence, sends ordered batches through that sequence, emits a replay boundary and drains buffered balls. The client rejects gaps and applies the same pure reducer. A 200 ms shared hub poll repairs missed notifications, including the final event after a crash. Redis pub/sub provides wake-ups across instances. Slow sockets are closed so they can recover from the durable cursor.

```text
writer -> lock match -> insert ball + state + jobs -> commit
       -> Redis wake-up -> each hub reads PostgreSQL -> local sockets
client -> snapshot or stored cursor -> WS replay -> boundary -> live
```

The contract routes and request bodies are in `openapi.yaml`. Additional public reads provide snapshots, paginated history, scoped evidence and over filters. Protected routes provide personal predictions, push subscriptions and diagnostics. Invalid input returns 400, missing sessions 401, insufficient roles 403, duplicate or locked predictions 409, rejected chat 422, throttling 429 and unavailable AI 503.

## Concurrency and AI

The writer and prediction admission both lock the same match row. The first delivery of an over, including an extra, closes its prediction window. Chat admission locks the user row and expires attempts at the database clock’s ten-second boundary. Moderation occurs before chat insertion. The notification log uses a transaction-scoped advisory lock so cursor order follows commit order.

AI calls run outside match transactions. Workers lease jobs with `FOR UPDATE SKIP LOCKED`, bounded retries and idempotent job keys. The model chooses a constrained commentary style or highlight IDs. The server renders names and numbers from stored data. Ask classifies a question into allowed intents and calculates answers from the selected historical scope. Interactive requests use their own HTTP capacity. Disabled AI jobs remain visibly unavailable.

## Operations

The default Compose stack runs one app, PostgreSQL and Redis. The replicas profile adds a second app and an Nginx upgrade proxy. Both writers use the same due-time lock. Admin diagnostics sample PostgreSQL on request and Redis instance heartbeats every five seconds. Server-side sequence metrics cannot prove browser receipt. Use the independent live probe for receipt timing.

The protected diagnostics screen reads a validated historical probe report from `evidence/probe-report.json`. Compose mounts this file read-only. Other deployments can set `PROBE_REPORT_PATH` to a mounted report. The screen labels the report with its source commit and run time.

The PWA caches versioned public assets and stores public score state in IndexedDB. When a cached shell exists, it uses it on offline navigation, server errors or a network stall longer than 2.2 seconds. It never caches authenticated API responses. Push uses VAPID and a durable wicket job. The service worker deduplicates notifications by sequence. Device delivery and microphone behavior depend on browser support and permission.
