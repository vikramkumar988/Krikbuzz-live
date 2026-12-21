# Evidence ledger

The release application source is commit `3a24b9757d6be0e043cfc5a9e7bd54f66c04421a`. Later commits may contain evidence and documentation. The unchanged practice probes run against local Compose. Hosted verification remains open.

| Rubric | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
|---|---|---|---|---|---|---|---|---|
| M1 | Auth and roles | Safe signup, login and admin enforcement | Passed, including admin simulation | Compose | 3a24b97 | node tools/contract-check.mjs | verification.md | Local pass |
| M2 | Reducer | 53 prefixes and 18 bucket outcomes | All matched | Node 24 | 3a24b97 | node tools/check-oracle.mjs | actual.json, inputs.json | Local pass |
| M2 | Seeded innings | At least 100 innings | 60 seeds, two cycles each | Node 24 | 3a24b97 | npm test | verification.md | Local pass |
| M2 | Restart | Session and immutable history survive | Replica progressed while app stopped | Compose | 3a24b97 | node tools/restart-check.mjs | restart-local.txt | Local pass |
| M3 | Public read | Immutable history and advancing demo | Passed | Compose | 3a24b97 | node krikbuzz/checks/public.mjs | verification.md | Local pass |
| M3 | Live and replay | 50 clients, 100 balls, under one second | 5,000 receipts, max 118 ms, P95 57 ms, 0 over 1 s, max gap 2,505 ms | Local Compose, same host | 3a24b97 | node tools/record-probe.mjs | probe-report.json, live-final.txt | Local pass |
| M3 | Replay barriers | No gaps at handoff | Five race and failure cases passed | Node 24 | 3a24b97 | npm test | tests/replay.test.ts | Local pass |
| M4 | Concurrent predictions | One accepted per target | Passed | Compose | 3a24b97 | node tools/contract-check.mjs | verification.md | Local pass |
| M5 | Moderation and rate limit | Five accepted, sixth 429, abuse 422, invalid verdict 503 | Passed with local fixture, including cross-instance chat | Isolated Compose | 3a24b97 | node tools/ai-fixture-check.mjs | ai-fixture-final.txt | Fixture only |
| M6 | Ask and commentary | Scoped facts, refusal and validated commentary | Integration passed with local fixture | Isolated Compose | 3a24b97 | node tools/ai-fixture-check.mjs | ai-fixture-final.txt | Fixture only |
| UX | Desktop and phone | Signup, prediction, scorecard, offline recovery | Passed in Edge | Local browser | 3a24b97 | node tools/browser-check.mjs | desktop.png, mobile.png | Local pass |
| G1 | Replicas and Redis outage | Identical ball payloads during interruption | Passed across A, B and proxy | Compose | 3a24b97 | TEST_REDIS_OUTAGE=1 node tools/replica-check.mjs | replicas-local.txt | Local pass |
| G2 | Three highlights | Recorded facts and source links | Passed with local fixture | Isolated Compose | 3a24b97 | node tools/ai-fixture-check.mjs | ai-fixture-final.txt | Fixture only |
| PWA | Offline reload | Cached score and reconnect recap | Passed in Edge | Local browser | 3a24b97 | node tools/browser-check.mjs | mobile.png | Local pass |
| Voice | Microphone | Permission, editing and cancellation | Implemented, physical capture untested | None | — | — | — | Unverified |
| Push | Background notification | Supported device receives wicket once | Requires VAPID and device | None | — | — | — | Blocked |
| Release | Hosted HTTPS and real model | Full hosted and provider checks | No authorized host or provider key | None | — | — | — | Blocked |

The probe ran from 16:33:53 to 16:38:10 UTC on 21 December 2026. Client and server were on the same host. Independent clock offset was not measured. The result covers the sampled window only.

The local app image ID was `sha256:2762e4c9809c090835af3ce15433922016771d0614b702f6a0906e389b77622b`. The replica image ID was `sha256:4f1e4eb69e47ed8ec1d4b577800053cd809059391d0e9805a50dd1eee0c22e7c`.
