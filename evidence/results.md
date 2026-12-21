# Evidence ledger

The original release checks used `0703e9464ce6472ab8776894eb1fb84127e75acc`. The continuation release sample used `7b5219460b97e2fd00beed1e445b2f294e35b8b7`. The independent practice scripts are unchanged. Hosted verification remains open.

| Rubric | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
|---|---|---|---|---|---|---|---|---|
| M1 | Auth and roles | Safe signup, login and admin enforcement | Passed, including admin simulation | Compose | 0703e94 | node tools/contract-check.mjs | verification.md | Local pass |
| M2 | Reducer | 53 prefixes and 18 bucket outcomes | All matched | Node 24 | 0703e94 | node tools/check-oracle.mjs | actual.json, inputs.json | Local pass |
| M2 | Seeded innings | At least 100 innings | 100 seeds, two cycles each, including player figures and replay | Node 24 | 7b52194 | npm test | continuation-checks.txt | Local pass |
| M2 | Restart | Session and immutable history survive | Replica progressed while app stopped | Compose | 0703e94 | node tools/restart-check.mjs | restart-local.txt | Local pass |
| M3 | Public read | Immutable history and advancing demo | Passed | Compose | 0703e94 | node krikbuzz/checks/public.mjs | verification.md | Local pass |
| M3 | Live and replay | 50 clients, 100 balls, under one second | 5,000 receipts, max 92 ms, P95 47 ms, 0 over 1 s, max gap 2,476 ms | Local Compose, same host | 7b52194 | node tools/record-probe.mjs | probe-report.json, live-final.txt | Local pass |
| M3 | Replay barriers | No gaps at handoff | Five race and failure cases passed | Node 24 | 0703e94 | npm test | tests/replay.test.ts | Local pass |
| M4 | Concurrent predictions | One accepted per target | Passed | Compose | 0703e94 | node tools/contract-check.mjs | verification.md | Local pass |
| M5 | Moderation and rate limit | Five accepted, sixth 429, abuse 422, invalid verdict 503 | Passed with local fixture, including cross-instance chat | Isolated Compose | 0703e94 | node tools/ai-fixture-check.mjs | ai-fixture-final.txt | Fixture only |
| M6 | Ask and commentary | Scoped facts, refusal and validated commentary | Integration passed with local fixture | Isolated Compose | 0703e94 | node tools/ai-fixture-check.mjs | ai-fixture-final.txt | Fixture only |
| UX | Desktop and phone | Signup, prediction, scorecard, offline recovery | Passed in Edge | Local browser | 0703e94 | node tools/browser-check.mjs | desktop.png, mobile.png | Local pass |
| G1 | Replicas and Redis outage | Identical ball payloads during interruption | Passed across A, B and proxy | Compose | 0703e94 | TEST_REDIS_OUTAGE=1 node tools/replica-check.mjs | replicas-local.txt | Local pass |
| G2 | Three highlights | Recorded facts and source links | Passed with local fixture | Isolated Compose | 0703e94 | node tools/ai-fixture-check.mjs | ai-fixture-final.txt | Fixture only |
| PWA | Offline reload | Cached score and reconnect recap | Passed in Edge | Local browser | 0703e94 | node tools/browser-check.mjs | mobile.png | Local pass |
| Admin | Protected diagnostics | Real local report and instance metrics | Passed in Edge | Local browser | 0703e94 | node tools/admin-browser-check.mjs | admin.png | Local pass |
| Voice | Microphone | Permission, editing and cancellation | Browser lifecycle passed with simulated speech API, physical capture untested | Edge | 7b52194 | node tools/voice-browser-check.mjs | continuation-checks.txt | Simulation pass |
| Push | Background notification | Supported device receives wicket once | Synthetic browser events passed deduplication, external delivery untested | Edge | 7b52194 | node tools/push-browser-check.mjs | continuation-checks.txt | Simulation pass |
| Release | Hosted HTTPS and real model | Full hosted and provider checks | No authorized host or provider key | None | — | — | — | Blocked |

## Continuation proof

| Rubric | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
|---|---|---|---|---|---|---|---|---|
| M2 | Idle cadence and restart | No viewers, durable history | Four sampled balls, max gap 2,565 ms, restart preserved history | Isolated PostgreSQL and Node | 7b52194 plus test harness | TEST_LONG_REPLAY=1 node tools/domain-proof-check.mjs | domain-proof.txt | Local pass |
| M4 | First-wide race | Accept once or reject after lock | Passed with transactional settlement | Isolated PostgreSQL | 7b52194 | node tools/domain-proof-check.mjs | domain-proof.txt | Local pass |
| M5 | Rolling limit | Reject at 9,999 ms, admit at 10,000 ms | Passed with controlled clock | Isolated PostgreSQL | 7b52194 | node tools/domain-proof-check.mjs | domain-proof.txt | Local pass |
| M6 | Pinned Ask and worker recovery | Verified #81–85, ties, refusal and expired leases | Passed with local provider fixture | Isolated PostgreSQL | 7b52194 | node tools/domain-proof-check.mjs | domain-proof.txt | Fixture only |
| PWA | Interrupted and long replay | Preserve original cursor, paginate 205 deliveries | Passed offline reload and forward/backward recap pages | Edge and isolated PostgreSQL | 7b52194 plus test harness | TEST_LONG_REPLAY=1 node tools/domain-proof-check.mjs | domain-proof.txt, continuation-checks.txt | Local pass |
| Push | Subscription and jobs | Ownership, opt-out, lease recovery and ordering | Passed without contacting a push service | Isolated PostgreSQL | 7b52194 | node tools/domain-proof-check.mjs | domain-proof.txt | Local simulation pass |
| M1–M6, G1–G2 | Final integration | Contract, replica outage, moderation, commentary and summaries | Passed with isolated provider fixture for AI | Local Compose | 7b52194 | contract-check, replica-check, ai-fixture-check | release-integration.txt | Local and fixture pass |

The latest probe ran from 17:36:37 to 17:40:54 UTC on 21 December 2026. Client and server were on the same host. Independent clock offset was not measured. The result covers the sampled window only. The earlier probe ran from 16:44:39 to 16:48:55 UTC.

The local app image ID was `sha256:21cc160f71b16dca3a6d71f084b7c9c0a4195b3af21e2e1c180c5dbebb17af01`. The replica image ID was `sha256:4674153897b7a0f0bd2cb5eede38bbd5c2686762823906ac1f3740e87506e00c`.
