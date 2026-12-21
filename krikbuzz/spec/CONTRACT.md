# Organizer requirements transcribed from the screenshots

Build Krikbuzz Live, a live cricket match centre with AI. The stack is open. A simulator you build drives match id demo forever, at least one ball every 3 seconds. Persistent users, deliveries, predictions and chat. Use an LLM for commentary, Q&A and moderation. Web client, API and WebSocket hub.

## Exact public surface

| Request | Input or output |
|---|---|
| GET /api/health | {"status":"ok"} |
| POST /api/auth/signup | {email,password,name} → {token,user} |
| POST /api/auth/login | {email,password} → {token,user} |
| GET /api/matches | include demo |
| GET /api/matches/:id/balls?since=<seq> | {"balls":[...]} every ball strictly after seq |
| WebSocket /ws?matchId=<id>&since=<seq> | each delivery a JSON message with "type":"ball" and increasing integer "seq" |
| POST /api/matches/:id/predictions | {innings,over,bucket} where bucket is "0-5", "6-10" or "11+" |
| GET /api/matches/:id/leaderboard | live rankings |
| POST /api/matches/:id/chat | {text} |
| POST /api/matches/:id/ask | {question} → {"answer":"..."} |
| POST /api/matches/:id/simulate | admin only |

Bearer token auth. Preserve spelling, case, paths, parameter names, bucket strings and response keys. Implement native WebSocket JSON framing for the stated URL. Ensure SPA fallback never swallows API or upgrade requests.

## Scorecard

| Area | Points | Observable result |
|---|---:|---|
| M1 Auth and roles | 10 | signup, login, fan and admin enforced server-side |
| M2 Feed and data | 12 | sequenced persistent balls, replay, runs, wickets, overs on legal balls only, correct run rate |
| M3 Realtime | 20 | 50 clients on live link, every ball to every client within 1 second, ordered missed balls before live |
| M4 Predictions | 15 | one per fan per over before it starts, lock, score after over, 10 correct or 3 for adjacent, live leaderboard |
| M5 Fan chat | 10 | realtime per match, 5 messages per 10 seconds, AI blocks abuse with HTTP 422 |
| M6 AI | 18 | one line per ball from ball data only, never delays feed. Ask answers from stored data only and refuses unknowns |
| Engineering including M7 | 15 | contract and unit tests, docs, commits, mobile UX, loading, empty, error, keyboard and screen-reader support |
| Bonus | +30 | working live bonus functionality |

Good to have G1 is two WebSocket instances using Redis pub/sub. G2 is an AI innings summary with three highlights at innings end. Bonus options are wicket push notifications, offline PWA scorecard and voice Ask. Walkthrough covers replay, invented stats and what fails first at 100,000 fans.

## Proposed conventions for unspecified details

Document these in OpenAPI and README. Adapt if the portal clarifies them.

- Public health, match list, history, leaderboard and read-only live stream. Require bearer for prediction, chat, Ask and admin actions. Support public browsing without a login wall. Return 401 absent/invalid, 403 wrong role, 409 duplicate/locked/stale, 429 throttled with retry hint, 422 abusive. Document other validation failures.
- GET matches returns an array with id, latestSeq, cycleId, innings, over, score, and explicit nextPrediction object or null. Use one-based innings and prediction over. Label “Predict over 8” while 6.4 overs have elapsed. Include optional cycleId for stale client protection without requiring extra body fields from contract callers. Document unavoidable ambiguity for stale requests omitting cycleId.
- Ball fields include type, matchId, seq, recordedAtMs (server epoch ms at durable write, before commit), cycleId, innings, over, legalBalls, striker, nonStriker, bowler, batRuns, extras, wicket, scoreAfter. Persist these once and serialize identically for REST and WS. Send extra event types separately. No heartbeat JSON masquerading as a ball.
- since=0 means all history, no silent cap or expiry. For ordinary viewing obtain an atomic current scoreboard snapshot with latestSeq and recent balls before opening the socket. Offer a separate paginated UI history endpoint. Stream large contract histories in bounded batches through a fixed high-water mark.
- Admin simulate appends one validated ball via the same writer and broadcasts it. Empty body can mean generate one now. Never reset demo or expose a public reset. Optional endpoints for snapshot, session, history, push and summaries must leave the contract intact.
