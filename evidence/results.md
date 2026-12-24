# Zero-cost evaluation

## Phases 3 and 4

[Verification record](phase34/README.md) for `58ce82e`. The original app passed the [direct 50-client test](phase34/original-50x100.txt) with all 5,000 receipts within 212 ms, and the [browser tests](phase34/original-browser.txt) at five widths. The [mixed run](phase34/runs.json) passed 22 of 25 checks. All 23 checks in the [repeat run](phase34/recheck-runs.json) passed with the Windows load tests omitted. The [concurrent Docker run](phase34/docker-live-50x100.txt) missed the one-second target 50 times and recorded a 3,427 ms gap. The performance risk remains open.

## Phases 1 and 2

The [verification record](phase12/README.md) separates the original app from the disposable local tests. It includes the initial timing failures, retests, [interactive chart](phase12/1440-momentum.png) and [mobile report](phase12/390-report.png). Production hosting and external provider calls were outside this run.

The revised original app passed [50 clients over 100 balls](phase12/original-live-50x100.txt) and [50 clients over 30 balls with Edge active](phase12/viewer-live-50x30.txt). Maximum delays were 60 and 161 ms respectively. [The mixed suite](phase12/runs.json) passed 22 of 23 checks. Its [long delivery check](phase12/live-50x100.txt) measured 750 late receipts and a maximum simulation gap of 5,257 ms. The cause remains unresolved.

## Earlier match display and highlights

The [presentation record](presentation/README.md) covers the local redesign at `377a1cd`. The production build, 31 automated tests, scoring oracle and browser checks passed. The new tests include keyboard theme switching, offline reload, filters, a no-ball six and a wicket that stays selected as play advances.

During the redesign, [21 local checks](presentation/runs.json) passed on a working tree based on `4395bf7`. In the [longer WebSocket sample](presentation/live-50x100.txt), 50 local clients each received 100 deliveries with a maximum measured delay of 367 ms. This sample predates the final frontend refactor. Hosted performance and real device delivery are unverified.

## Live Groq follow-up

Two live checks passed using synthetic match data and the configured free-plan guard. All three visible Ask suggestions, moderation, cached commentary and one innings summary used the model. Six requests reported 1,371 input and 364 output tokens. See [live-groq.json](zero-cost/live-groq.json). Account-wide billing and sustained usage were not independently verified.

## Local regression run

Full local suite source b95a24c5922e1398cf9248bf1ef6464628a50db7. Final source recheck d08d4693729be413716f6cbce67cc1c75347a7ad. PostgreSQL 18, archived Redis 3.2, local Edge and a synthetic provider fixture. The initial quota assertion failed and was corrected, then passed on rerun. No live provider, hosted deployment or physical push was tested.

| Check | Result | Duration | Evidence |
| --- | --- | --- | --- |
| domain-proof | local pass | 169s | [output](zero-cost/domain-proof.txt) |
| oracle-self | local pass | 0s | [output](zero-cost/oracle-self.txt) |
| free-ai | Initial failure, corrected on retest | 17s | [output](zero-cost/free-ai.txt) |
| roles | local pass | 34s | [output](zero-cost/roles.txt) |
| ai-budget | local pass | 1s | [output](zero-cost/ai-budget.txt) |
| db-recovery | local pass | 4s | [output](zero-cost/db-recovery.txt) |
| contract | local pass | 2s | [output](zero-cost/contract.txt) |
| disabled-ai | local pass | 2s | [output](zero-cost/disabled-ai.txt) |
| isolation | local pass | 3s | [output](zero-cost/isolation.txt) |
| fixture-ai | local pass | 11s | [output](zero-cost/fixture-ai.txt) |
| redis | local pass | 10s | [output](zero-cost/redis.json) |
| public | local pass | 8s | [output](zero-cost/public.txt) |
| live-50x30 | local pass | 86s | [output](zero-cost/live-50x30.txt) |
| browser | local pass | 63s | [output](zero-cost/browser.txt) |
| responsive | local pass | 38s | [output](zero-cost/responsive.txt) |
| voice-fixture | local pass | 23s | [output](zero-cost/voice-fixture.txt) |
| push-fixture | local pass | 15s | [output](zero-cost/push-fixture.txt) |
| recovery-browser | local pass | 17s | [output](zero-cost/recovery-browser.txt) |
| pwa-update | local pass | 8s | [output](zero-cost/pwa-update.txt) |
| delivery-fault-browser | local pass | 18s | [output](zero-cost/delivery-fault-browser.txt) |
| live-50x100 | local pass | 254s | [output](zero-cost/live-50x100.txt) |
| free-ai-retest | local pass | — | [output](zero-cost/free-ai-retest.txt) |

[Build](zero-cost/build.txt), [24 unit tests](zero-cost/unit.txt), [oracle comparison](zero-cost/oracle-compare.txt), [final source recheck](zero-cost/recheck/runs.json), [full run manifest](zero-cost/runs.json). The timed probes share a host with the server and establish only the sampled window.

---

# Independent evidence ledger

## Deployment preparation

Source commit `e2a1a0ab24ac92dc0986ba8b0698c04fba36bf2f`. Results are local. PostgreSQL 18 and an archived Redis 3.2 loopback build were used with two app instances. The AI provider and browser push and speech events were fixtures. The runner and server shared a host, and clock offset was not independently measured.

| Check | Actual result | Evidence |
| --- | --- | --- |
| Build and unit tests | Build passed, 21 tests passed | [build](deployment/build.txt), [unit](deployment/unit.txt) |
| Independent oracle | Reducer prefixes and 18 bucket outcomes passed | [oracle](deployment/oracle.txt) |
| HTTP, roles and scoring | Contract, public checks, isolated domain and provider-fixture checks passed | [contract](deployment/contract.txt), [domain](deployment/domain-proof.txt), [public](deployment/public.txt), [AI](deployment/fixture-ai.txt) |
| Shared AI limit | 24 concurrent reservations admitted exactly 7 | [budget](deployment/ai-budget.txt) |
| Database recovery | 9 disposable connections terminated, both instances and simulation recovered | [recovery](deployment/db-recovery.txt) |
| Redis interruption | Two instances, publication and durable read repair passed | [Redis](deployment/redis.json) |
| 50 clients × 30 balls | 1,500 receipts, P95 56 ms, max 250 ms, zero over 1 s | [probe](deployment/live-50x30.txt) |
| 50 clients × 100 balls | 5,000 receipts, P95 122 ms, max 355 ms, zero over 1 s | [probe](deployment/live-50x100.txt) |
| Browser | Mobile, offline replay, worker updates, delivery faults and synthetic push and speech passed | [browser](deployment/browser.txt), [responsive](deployment/responsive.txt), [recovery](deployment/recovery-browser.txt), [faults](deployment/delivery-fault-browser.txt), [PWA](deployment/pwa-update.txt), [push](deployment/push-fixture.txt), [voice](deployment/voice-fixture.txt) |

The [suite manifest](deployment/runs.json) records commands and exit codes. Docker and the Render CLI were unavailable locally. Hosted image builds, public HTTPS/WSS, managed Valkey or Redis 8, real AI and device push remain unverified. No external deployment or spending occurred.

Source commit `9f5e35ea9eda35914072deb4d59afe5d6f4124ae`. All results below are local. The AI endpoint is a fixture. Redis 3.2 is an archived Windows development build bound to loopback. The browser uses headless Edge. The runner and server share a host. Independent clock offset was not measured.

| Rubric | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
|---|---|---|---|---|---|---|---|---|
| Engineering | Production build | Compile and bundle | Passed | Node 24 | 9f5e35e | `npm run build` | [build.txt](independent/build.txt) | local pass |
| Engineering | Unit suite | All tests pass | 18 passed | Node 24 | 9f5e35e | `npm test` | [unit.txt](independent/unit.txt) | local pass |
| Engineering | Clean checkout | Locked install, build, tests and oracle | Fresh clone passed with offline npm cache | Windows, Node 24 | 9f5e35e | `npm ci --offline` then build, tests and oracle | [clean-install.txt](independent/clean-install.txt) | local pass |
| M2 / M4 | Independent oracle | 53 prefixes and 18 bucket outcomes | Passed all comparisons | Node 24 | 9f5e35e | `node tools/check-oracle.mjs` | [oracle.txt](independent/oracle.txt) | local pass |
| M2 / M4 / M5 / M6 / G2 | Persistence, scoring, ranks, AI fixture and restart | Durable results, correct points and grounded answers | Passed first-wide race, two ranks, scoped Ask, lease recovery, push ownership and idle restart. Long replay and 520-row history passed. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/domain-proof-check.mjs` | [domain-proof.txt](independent/domain-proof.txt) | local pass |
| M1 / M4 | Raw API and roles | Safe signup, login, authorization, unique prediction and admin simulation | Passed local contract and concurrent prediction checks. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/contract-check.mjs http://127.0.0.1:3643` | [contract.txt](independent/contract.txt) | local pass |
| M5 / M6 | Unavailable provider | Fail closed and apply rolling limit | Five 503 responses, one 429, Ask 503. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/contract-check.mjs http://127.0.0.1:3645` | [disabled-ai.txt](independent/disabled-ai.txt) | local pass |
| M1 / M3 / M5 / M6 | Isolation and protocol | Reject invalid upgrades and sessions, preserve match scope | Passed native upgrade errors, complete ball equivalence, expired sessions, chat isolation and Ask scope. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/evaluator-regression.mjs http://127.0.0.1:3643 http://127.0.0.1:3644` | [isolation.txt](independent/isolation.txt) | local pass |
| M5 / M6 | Local provider fixture | Moderate, reject malformed verdicts and deliver approved chat | Passed parallel limit, abuse and malformed responses, idempotency and cross-instance chat. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/ai-fixture-check.mjs http://127.0.0.1:3643` | [fixture-ai.txt](independent/fixture-ai.txt) | local pass |
| G1 | Two instances with Redis outage | Shared stream and chat survive restart | Passed Redis publication, two instance heartbeats, cross-instance chat and durable recovery. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `tools/redis-repair-check.mjs via evaluate-local` | [redis.json](independent/redis.json) | local pass |
| M2 / M3 | Public read probe | Immutable history, advancing demo and leaderboard | Passed independent public probe. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node krikbuzz/checks/public.mjs http://127.0.0.1:3643` | [public.txt](independent/public.txt) | local pass |
| M3 | 50 clients × 30 balls | Ordered receipts within one second and replay | 1500 receipts, P95 19 ms, max 25 ms, 0 over 1 s, max ball gap 2511 ms. Replay checked 46 through 50. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node krikbuzz/checks/live.mjs http://127.0.0.1:3643 50 30` | [live-50x30.txt](independent/live-50x30.txt) | local pass |
| Engineering / PWA | Desktop and phone browser | Signup, prediction, scorecard and offline recovery | Passed in headless Edge. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/browser-check.mjs http://127.0.0.1:3645` | [browser.txt](independent/browser.txt) | local pass |
| Engineering | Responsive and keyboard | No overflow and usable keyboard navigation | Passed 320, 390, 768, 1024 and 1440 px. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/design-interaction-check.mjs` | [responsive.txt](independent/responsive.txt) | local pass |
| Voice | Speech lifecycle fixture | Denial, editable transcript and cancellation | Passed with simulated speech recognition. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/voice-browser-check.mjs http://127.0.0.1:3645` | [voice-fixture.txt](independent/voice-fixture.txt) | local pass |
| Push | Synthetic browser push | One display call per new wicket sequence | Passed duplicate and stale suppression with synthetic events. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/push-browser-check.mjs http://127.0.0.1:3645` | [push-fixture.txt](independent/push-fixture.txt) | local pass |
| M3 / PWA | Interrupted offline replay | Keep original recovery cursor across reload | Passed interrupted replay and offline reload. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/recovery-browser-check.mjs http://127.0.0.1:3645` | [recovery-browser.txt](independent/recovery-browser.txt) | local pass |
| PWA | Versioned service-worker update | Remove old cache, reload offline and reconnect | Passed with locally versioned worker proxy. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/pwa-update-check.mjs http://127.0.0.1:3645` | [pwa-update.txt](independent/pwa-update.txt) | local pass |
| M3 | Injected delivery faults | Dedupe and recover reordered or missing balls | Passed browser fault injection and contiguous snapshot check. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node tools/delivery-fault-browser-check.mjs http://127.0.0.1:3645` | [delivery-fault-browser.txt](independent/delivery-fault-browser.txt) | local pass |
| M3 | 50 clients × 100 balls | Ordered receipts within one second and replay | 5000 receipts, P95 58 ms, max 148 ms, 0 over 1 s, max ball gap 2522 ms. Replay checked 152 through 156. | Local PostgreSQL 18.3, Redis 3.2, Edge and provider fixture | 9f5e35e | `node krikbuzz/checks/live.mjs http://127.0.0.1:3643 50 100` | [live-50x100.txt](independent/live-50x100.txt) | local pass |
| M5 / M6 / G2 | Real provider | Real moderation, answers, commentary and summaries | No key or spending authorization | External | — | — | — | blocked |
| M3 / G1 | Hosted release | HTTPS/WSS and supported Redis deployment | No authorized host tested | External | — | — | — | blocked |
| Push / Voice | Physical devices | Background push once and real microphone capture | Synthetic events only | External | — | — | — | unverified |

The live samples establish only the measured window. They do not establish hosted latency or capacity at 100,000 fans. The complete run configuration and timestamps are in [runs.json](independent/runs.json). The long replay and streamed-history tests used `TEST_LONG_REPLAY=1`.
## Azure deployment preflight

See [azure-preflight.md](azure-preflight.md) for the local rehearsal, cost assumptions and unverified cloud checks.
