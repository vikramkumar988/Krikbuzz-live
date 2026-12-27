# Zero-cost evaluation

## 27 December 2026 · pre-submission retest

[Independent Azure check](https://github.com/vikramkumar988/Krikbuzz-live/actions/runs/52142731730) · [Live match](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/) · [Running version](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/api/version)

- The deployed app remained at `7777b43`. The workflow uses the unchanged organizer scripts from `f6d4556` to check the hosted site. The test runner and the app are on different hosts. GitHub reported `NTPSynchronized=yes`. Public reads advanced from 96173 to 96176. Both official checks passed. The first sample received 1500 deliveries with P95 103 ms, maximum 458 ms and replay through 96214. The next received all 5000 with P95 104 ms, maximum 112 ms and replay through 96321. The largest interval between balls in either sample was 2015 ms. [Collected metrics](release/azure-github.json).
- Windows successfully synchronized via its existing time service. On the original network the subsequent 30-ball and 100-ball runs still produced negative minimum delays and 7 and 844 readings above one second respectively. Both passed ordering and replay. The larger sample's 15235 ms fan spread is real evidence of delay on that path. Neither host nor network causality is established.
- The final local build passed 53 application and 4 Azure tests, the independent scoring oracle, both Scorecard fixtures and the domain suite, including restart with a maximum idle gap of 2423 ms. The helper now recognizes both deployment regions and checks the intended release instead of the latest local commit.
- `npm run ai:smoke` passed with the live free provider and local database for moderation, style selection and Ask. On Azure, the two unpinned questions returned model-assisted results. The scoring leader at 96234 was Arjun Rao with 6 runs. The score at 96235 was KAS 11/0 after 0.3 overs. Independent delivery totals agreed. The earlier pinned queries used the factual fallback.
- The new `tools/hosted-scorecard-check.mjs` opened Scorecard and Highlights while receiving live balls at 390 and 1440 px. Interrupted replay, offline reload and duplicate and reordered frames passed again. One synthetic push test timed out waiting for the first notification. The test now waits for the activated service worker to control the tab before injecting events. Both repeats and the simulated speech test passed. Full device push transport and a physical microphone remain unverified.

## 27 December 2026 · final hosted checks

The [public site](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/) now serves the Scorecard fix. The deployed application is `7777b43`. Local verification used the same application on `7406496`, which added only documentation. [Hosted results](release/hosted.json) preserve the first attempt, including failed checks. Browser retries and supplementary checks are identified below.

| Rubric | Scenario | Expected | Observed | Environment | Commit | Command or steps | Artifact | Status |
|---|---|---|---|---|---|---|---|---|
| M1 | Authentication | Fan role and protected routes | Signup, login and session lookup succeeded. Anonymous Ask returned 401 and fan diagnostics returned 403. The first attempt timed out and an initial test read the wrong session field. The repeat checked `user.role`. | Azure | 7777b43 | Signup, login, me, admin diagnostics, Ask | This report | Hosted pass |
| M2 | History and simulation | Immutable ordered history advances | Public sample advanced from 95158 to 95161 with unchanged history. Health reported database, Redis and simulation ready. | Azure | 7777b43 | `node krikbuzz/checks/public.mjs <origin>` | [Public sample](release/hosted.json) | Hosted pass |
| M2, M7 | Scorecard regression | No crash or overflow | At 390 and 1440 px, opened Scorecard, Highlights and Scorecard again while 4 and 3 live balls arrived respectively. No page errors, empty jobs or horizontal overflow. | Fresh Edge profiles | 7777b43 | Playwright against hosted HTML and JS | [Phone](release/phone.png), [desktop](release/desktop.png) | Hosted pass |
| M3 | 50 clients | All deliveries in order within one second | The two completed official runs received 1500 and 5000 messages with replay through 95199 and 95316. First test had negative delays. The longer window showed 421 raw delays above 1 s and worst fan spread 18747 ms. A further IPv4 attempt timed out opening connections. | Azure over WSS | 7777b43 | `node krikbuzz/checks/live.mjs <origin> 50 30` and `50 100` | [Original results](release/hosted.json) | Failed |
| M3, bonus | Replay and offline reload | Return to contiguous cursor | Duplicate and reordered frames recovered. Interrupted replay retained the original recap after offline reload on retry. Initial page load timed out. | Azure and isolated browser | 7777b43 | `tools/delivery-fault-browser-check.mjs`, `tools/recovery-browser-check.mjs` | [First run](release/hosted.json), retry recorded here | Hosted pass on retry |
| M4, M5 | Locks, points, chat | Concurrent admission, correct scoring, moderation and throttling | Contract, provider fixture, disabled AI and first-wide race passed. No public writes to chat or predictions. | Local PostgreSQL and Redis | 7406496 | `EVAL_QUICK=1 EVAL_BROWSER=0 node tools/evaluate-local.mjs` with local Redis executable | [13 checks](release/local.json) | Local pass |
| M6 | Private Ask | Accurate at fixed sequence and refuses invention | At delivery 95353 returned KAS 19/5 after 3.2 overs, matching the snapshot. Refused a winner and an instruction to invent 999 runs. All three were deterministic. The snapshot had 60 cached model-style lines and two factual summaries. | Azure | 7777b43 | POST Ask with `scope.asOfSeq` | This report | Hosted factual pass, fresh LLM unverified |
| G1 | Multiple instances | Replay through Redis and DB disruptions | Separate web replicas, worker and simulator recovered. Six local DB connections were terminated during the controlled test. | Local | 7406496 | `tools/evaluate-local.mjs` | [Isolation and roles](release/local.json) | Local pass |
| Bonus | Voice and push | Editable speech input and deduplicated notifications | Initial page loads timed out. Both fixtures passed on retry, including cancellation and stale push suppression. Physical delivery and microphone capture remain open. | Azure and browser fixtures | 7777b43 | `tools/voice-browser-check.mjs`, `tools/push-browser-check.mjs` | This report | Fixture only |

The production build, 53 application tests, 3 Azure planning tests, browser regression fixtures and independent scoring oracle passed locally. The oracle matched every prefix and 18 prediction outcomes. Cold navigation was inconsistent from this connection. A fresh successful navigation took 5689 ms to load and connect, including 1254 ms for DNS and 1366 ms for the connection.

### Supplemental timing

Windows reported an unsynchronized clock. The separate [receipt probe](../tools/measure-hosted.mjs) opens 50 sockets 100 ms apart and starts its sample after all are live. It records the original client timestamps. For each server Date value D the clock difference is bounded by D minus the local response time and D + 1000 ms minus the request time. Intersect these ranges assuming a stable difference and a shared VM clock. This estimates a delay range without modifying either clock or the official checks.

The [30-ball run](release/receipts-30.csv) received 1500 messages. Its [46 clock samples](release/clock-30.csv) estimated a server lead of 237–624 ms. The upper estimates were 464 ms at P95 and 482 ms worst. Maximum same-ball spread was 92 ms. These conditional estimates do not override the official failures.

The [100-ball run](release/receipts-100.csv) recorded all 5000 receipts from 95519 through 95618. Its [164 clock samples](release/clock-100.csv) placed the server 230–548 ms ahead, giving upper estimates of 420 ms at P95 and 835 ms worst. The largest same-ball spread was 444 ms. A separate pass over each CSV checked 50 continuous sequences with matching write timestamps and no gaps, duplicates or reordering. Maximum ball interval was 2018 ms in both samples. A synchronized independent rerun is still needed to certify the one-second target.

To repeat the supplementary measurement on the authorized deployment, use `node tools/measure-hosted.mjs <origin> --authorized 100`. The script saves raw samples to the ignored `evidence/private` directory. The last public snapshot checked during this run was 95607, with no empty results or push jobs. PostgreSQL, Redis and simulation health were all green.

## 27 December 2026 · Scorecard crash at `13656c8` and repair at `7777b43`

| Check | Observed result |
|---|---|
| Azure, prior release | The public version was `13656c8`. A snapshot at sequence 90975 included six push jobs with null results. Opening Scorecard in a fresh 390 px browser produced `Cannot read properties of null (reading 'cycleId')` and removed the rendered app. A separate initial 1440 px public navigation timed out, so it provided no desktop result. |
| Production build and tests | `npm run build` generated `index-C0Ydahvf.js`. `npm test` passed 53 application tests and 3 Azure planning tests. |
| Database and API | `node tools/domain-proof-check.mjs` passed the new snapshot check, including a completed push with null result, one with an object and commentary with no result. The first run timed out during a later service restart. The full isolated rerun passed, including restart and idle delivery cadence, with maximum idle gap 2405 ms. It used a provider fixture. |
| Browser fixtures | `node tools/scorecard-browser-check.mjs` passed at 390 and 1440 px. Both views retained a real summary fixture when a push shared its sequence, ignored malformed records, reopened with a damaged IndexedDB cache and saved cleaned state on reconnect. |
| Patched local client with the real Azure API and socket | Only static assets were supplied from the local build in temporary browser profiles. At 390 px the snapshot at 91450 carried four null pushes and 12 ball frames arrived. At 1440 px the snapshot at 91465 carried four null pushes and five ball frames arrived. Both opened Scorecard, Highlights and Scorecard again with zero page errors. |
| PWA upgrade on loopback | Rebuilt the prior Azure frontend from the original upload archive. Its bundle `index-C6YSwiuK.js` crashed at both widths with the mixed job fixture. Tested in the same browser profiles after switching builds. A first test checked too early, while the old cache still appeared. On repeat, explicitly awaited replacement of shell `dd9a722280ad` by `b671ba063282` and checked the loaded JS name. Both profiles retained the valid recap and passed Scorecard and Highlights online and after an offline reload without deleting site data. |
| Release rehearsal | Verified the update archive contains only the two application files from `7777b43`, checked shell syntax and simulated a wrong host, altered source, a normal update, a repeat update and failures at build, second replica startup and health checks. The latter three restored the old revision and source in a temporary directory. Docker calls, locking and networking were simulated in this rehearsal. |
| Hosted release | SSH timed out before authentication. At sequence 91603 the public snapshot still contained four empty push records on `13656c8`. Database, Redis and simulation health returned true. The existing-VM Cloud Shell package is prepared locally. The new release, hosted browser checks and hosted performance and recovery reruns remain unverified. |

## 25 December 2026 · final local rehearsal

[Judging and risks](judging/README.md) · [Original app recording](judging/Krikbuzz-Live-90s.mp4) · [Narration](judging/DEMO.md). The app ran at `5f2e285` after the frontend build at `199f0f1`. The new checks are recorded at `4b00fe0`. The [main manifest](judging/suite/runs.json) and [additional backend manifest](judging/extended/runs.json) include the individual commands and timings. Browser-only fixtures have no physical device or hosted status.

| Rubric | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
|---|---|---|---|---|---|---|---|---|
| M1, M4, M5 | Auth, contract, admin, prediction and chat | Enforce access, lock and rate limits | 23 checks passed including recovery and fixtures | Disposable PostgreSQL, Redis and Edge | 5f2e285 | EVAL_QUICK=1 node tools/evaluate-local.mjs | [Rows](judging/suite/runs.json) | local pass |
| M2, M4 | Reducer and boundaries | Every prefix and all 18 bucket pairs match | Oracle and 100 seeded runs passed | Node 24 | 5f2e285 | npm test and node tools/check-oracle.mjs | [Tests](judging/test-final.txt), [oracle](judging/oracle.txt) | local pass |
| M3 | First mixed sample | Continuous 50 × 100 and guest interactions | Hours elapsed, two timeouts | Windows, Docker | 199f0f1 | node tools/match-performance.mjs | [Interrupted](judging/mixed/runs.json) | failed |
| M3 | Repeat with UI | All 5,000 ordered under one second | 217 ms max, replay complete | Direct 58080 | 199f0f1 | node tools/match-performance.mjs | [Repeat](judging/active/runs.json) | local pass |
| M3, G1 | Load during recording | 5,000 under one second and replay | 460 ms max, replay through 63800 | Local proxy | 5f2e285 | node krikbuzz/checks/live.mjs http://localhost:58081 50 100 | [Proxy](judging/proxy.txt) | local pass |
| M3 | Short sample | 1,500 under one second | 289 ms max and replay | Direct 58080 | 5f2e285 | node krikbuzz/checks/live.mjs http://localhost:58080 50 30 | [Short](judging/short.txt) | local pass |
| M5, M6, G2 | Real moderation, Ask, stored highlights | Grounded answer and blocked targeted abuse | Both confirmed, 240 cached-style lines checked | Free Groq and local DB | 5f2e285 | CHECK_LIVE_FREE=1 with tools/judging-ai-check.mjs via stdin | [Provider](judging/updated-provider.txt) | local pass |
| G2 | Fresh innings model selection | Three distinct references in the same innings | Stronger check passed | Controlled provider | 4b00fe0 | EVAL_BROWSER=0 EVAL_QUICK=1 node tools/evaluate-local.mjs | [Fixture](judging/extended/fixture-ai.txt) | fixture only |
| M7 | Complete and incomplete startup | Reconcile only missing information | 1, 2 and 2 snapshot reads | 320px Edge, routed handshake | 4b00fe0 | node tools/snapshot-browser-check.mjs | [Startup](judging/snapshot.txt) | fixture only |
| Bonus | Offline recap | 205 missed balls and complete pagination | Seven intermediate checkpoints, 100/100/5 pages | Disposable database and Edge | 5f2e285 | TEST_LONG_REPLAY=1 node tools/domain-proof-check.mjs | [Long replay](judging/long.txt) | local pass |
| Bonus | Speech and push | Denial, transcript, duplicate and stale suppression | Simulated events handled | Edge | 5f2e285 | node tools/evaluate-local.mjs | [Voice](judging/suite/voice-fixture.txt), [push](judging/suite/push-fixture.txt) | fixture only |
| Release | Public service and hardware | Hosted TLS, load, real microphone and closed-tab alert | Deployment deferred by owner. Physical checks outstanding | Public | pending | pending | [Release scope](judging/README.md) | blocked |

## Six additions to the original match centre

[Scenes, measurements and reproduction steps](match-details/README.md) cover the local build from `395ae9b`. The combined browser and delivery test is stored in `23f3148`. Performance timings are samples on one Windows machine.

| Rubric ID | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M2, M4, engineering | Scoring, stands, awards, milestones, comparison and accuracy | Preserve scoring and cover extras, ties, resets and empty samples | 54 tests and the scoring oracle passed | Local Node | 395ae9b | `npm.cmd test`, `node tools/check-oracle.mjs` | [Tests](match-details/unit.txt), [oracle](match-details/oracle.txt) | Local pass |
| M1–M6, engineering | API and browser regressions | No regression in earlier scenarios | 23 checks passed including three offline reloads | Disposable PostgreSQL, Redis, local provider, voice and push fixtures | 395ae9b | `node tools/evaluate-local.mjs` with quick mode | [Runs](match-details/runs.json) | Local pass |
| M4 | Save and settle a prediction | Show saved points and accuracy after reloading | A 0–5 pick on 5 runs earned 10 points, 100% of one settled pick | Disposable local account and database | 395ae9b | `tools/fan-browser.mjs` via evaluator | [Signed-in browser](match-details/fan-browser.txt) | Local pass |
| UX | Field and player links, partnership, over comparison, timeline and award | Public interactions work and private stats stay hidden for guests | 390 and 1440 px passed | Original app, Edge | 395ae9b | `node tools/match-details-check.mjs --original` | [Guest](match-details/original-details.txt) | Local pass |
| M3 | Same 50-client baseline before and after | All 1,500 receipts within 1 s and no gap over 3 s | 46 ms max before, 40 ms after. Replay passed both times | Original app | bc1ad52, 395ae9b | `node krikbuzz/checks/live.mjs http://localhost:58080 50 30` | [Before](match-details/before-socket.txt), [after](match-details/after-socket.txt) | Local pass |
| M3 | 50 clients while other test processes ran | 5,000 receipts within 1 s | 21 late, max 1,076 ms. Replay completed | Original app with concurrent independent test jobs | 395ae9b | `node krikbuzz/checks/live.mjs http://localhost:58080 50 100` | [Original output](match-details/mixed-failed.txt) | Failed |
| M3 | 50 clients after Docker restart, app alone | Same delivery and replay requirements | 5,000 on time, max 73 ms, max gap 2,003 ms, replay passed | Original app | 395ae9b | `node krikbuzz/checks/live.mjs http://localhost:58080 50 100` | [Standalone](match-details/long-standalone.txt) | Local pass |
| M3 | 50 clients with one Edge process | Same thresholds | All 5,000 on time, max 527 ms, max gap 2,890 ms, replay passed | Original app | 395ae9b | `node tools/match-performance.mjs` socket phase | [Socket receipt](match-details/long-browser.txt) | Local pass |
| UX | All six features in controlled matches | Correct figures, team switching, replay and private history | All five widths passed. Pending and void picks excluded | Edge at 320, 390, 768, 1024, 1440 px | 395ae9b | `node tools/match-details-check.mjs` | [UI](match-details/fixture.txt) | Fixture only |
| UX | Fresh browser, record to animation frame | Extra local target of ≤1 s | The first measured event took 1,377 ms with 50 clients and 1,985 ms alone | Windows Edge, 390 px | 23f3148 | `node tools/frame-timing-check.mjs` | [Mixed](match-details/frames-failed.json), [standalone](match-details/frames-standalone-failed.json) | Failed |
| UX | Already-open browser | Same extra timing target, all 24 sequence numbers match | All 24 passed, max 737 ms. Cold startup remains open | Windows Edge, 390 px | 395ae9b app | `node tools/frame-timing-check.mjs --startup-control` | [Control](match-details/frames-control.txt) | Local pass |

## Playing XIs and over completion

See the [browser evidence and screenshots](lineups/README.md). The original guest runs use the simulator on port 58080. The controlled run serves the compiled frontend with scripted match data.

| Rubric ID | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M2, M3 | Live sixth delivery | Show the last marker, score and correct remaining circles | All 12 frames matched. #54064 showed 2 and #54070 showed 0 | Original app, 390 px Edge | b912e5a | `node tools/live-ui-check.mjs` | [Native deliveries](lineups/live.txt) | Local pass |
| M1–M6, engineering | Local regression suite | Preserve earlier features | 23 checks passed including three offline reloads. Load probes omitted | Disposable PostgreSQL, Redis and local AI fixture | b912e5a | `EVAL_QUICK=1 PWA_REPEATS=3 node tools/evaluate-local.mjs` | [Runs](lineups/runs.json) | Local pass |
| M2, engineering | Over boundaries, early results and player statistics | Preserve legal count and assign figures to the correct side | 46 app tests and 3 planning tests passed. Oracle matched all prefixes and 18 outcomes | Local Node | 04fd0b6 | `npm.cmd test`, `node tools/check-oracle.mjs` | [Tests](lineups/unit.txt), [oracle](lineups/oracle.txt) | Local pass |
| UX | Sixth ball, extras, player detail and replay | 19 runs on eight events, one row, reload restores final ball | All five widths passed, including a 390 px page reload | Controlled Edge | 04fd0b6 | `node tools/lineup-browser-check.mjs` | [Browser](lineups/fixture.txt) | Fixture pass |
| UX, M3 | Final app on the original address | Both rosters, browser interaction and live score match | Five widths passed. All 12 scores matched and both final balls displayed 1. Maximum delay 65 ms | Local Edge | 04fd0b6 | `node tools/lineup-browser-check.mjs --original`, `node tools/live-ui-check.mjs` | [Players](lineups/final-original.txt), [live](lineups/final-live.txt) | Local pass |

## Phases 5 and 6

See the [verification record](phase56/README.md) for the original local app, isolated infrastructure, retest conditions and visual examples. The previous failed samples remain below.

| Rubric ID | Scenario | Expected | Observed | Environment | Commit | Command | Artifact | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M3 | Intermediate mixed run | Every delivery within 1 s and gap at most 3 s | Max 342 ms, gap 3,296 ms | Local Windows + Docker | 1099929 | `node tools/evaluate-local.mjs` | [Probe](phase56/intermediate-live-50x100.txt) | failed |
| M2, M4 | Concurrent writers and settlement | Commit one due event and all intentional simulations | One of eight won, six explicit writes committed in sequence | Disposable PostgreSQL | e17bd96 | `node tools/domain-proof-check.mjs` | [Results](phase56/domain-proof.txt) | local pass |
| M3 | Recover 205 missed balls | Contiguous replay with bounded snapshots, forward and backward paging | Seven intermediate saves and final cursor, three pages | Local Edge, PostgreSQL | 97c42ef | `TEST_LONG_REPLAY=1 node tools/domain-proof-check.mjs` | [Replay](phase56/long-replay.txt) | local pass |
| M3 | 50 × 30 | No receipt over 1 s, max 3 s ball gap | 1,500 receipts, max 67 ms, gap 2,015 ms | Local Windows + Docker | e17bd96 | `node tools/evaluate-local.mjs` | [Probe](phase56/live-50x30.txt) | local pass |
| M3 | Earlier run with separate Edge starts | No late receipts or excessive gaps | 0 late, gap 3,319 ms | Local Windows + Docker | 97c42ef | `node tools/evaluate-local.mjs` | [Probe](phase56/cold-live-50x100.txt) | failed |
| M3 | 50 × 100, original app | Ordered and within limits | 5,000 receipts, max 97 ms, gap 2,006 ms, replay passed | Local Docker | 97c42ef | `node krikbuzz/checks/live.mjs http://127.0.0.1:58080 50 100` | [Probe](phase56/original-live-50x100.txt) | local pass |
| M3 | 50 × 100 plus browser checks | Ordered and within limits | 5,000 receipts, max 49 ms, gap 2,030 ms, replay passed | Windows + Docker, shared browser process | e17bd96 | `node tools/evaluate-local.mjs` | [Probe](phase56/live-50x100.txt) | local pass |
| M3 | Saved intervals on original host | At most 3 s each | 7,250 intervals, max 2,265 ms | Local Docker | 97c42ef backend | Read `balls.payload.recordedAtMs` for sequences 45718 to 52968 | [Readout](phase56/original-check-ready.txt) | local pass |
| M3 | 50 × 100 plus separate Edge launches | Ordered and within limits | 5,000 receipts, max 964 ms, gap 2,904 ms, replay passed | Windows + Docker | e17bd96 | `EVAL_COLD_BROWSER=1 node tools/evaluate-local.mjs` | [Probe](phase56/standalone-live-50x100.txt) | local pass |
| PWA | Separate browser starts | Offline scoreboard after service-worker update | Stalled navigation passed, scoreboard wait timed out | Edge | e17bd96 | `node tools/pwa-update-check.mjs <local-url>` | [Timeout](phase56/standalone-pwa-update.txt) | failed |
| PWA | Wait for actual worker activation, shell assets and score cursor | Six offline reloads with cached JS and a scoreboard | All six reloaded and reconnected | Edge + original local backend | 1e6a631 | `PWA_REPEATS=6 node tools/pwa-update-check.mjs http://127.0.0.1:58080` | [Retest](phase56/original-offline.txt) | local pass |
| UX | Live effects, reduced motion and scorecard | Correct sequence, dismissal and innings transition | Four widths passed | Edge fixture | e17bd96 | `node tools/presentation-check.mjs <local-url>` | [Presentation](phase56/presentation.txt) | fixture only |
| M3, UX | Interrupted replay | Preserve original cursor and offer scoped Ask | Offline reload, replay controls and range passed | Edge + local server | e17bd96 | `node tools/recovery-browser-check.mjs <local-url>` | [Recovery](phase56/recovery-browser.txt) | local pass |
| UX | Original app feed | 12 successive scores and overs agree with socket | Matched, max 136 ms to next frame callback | Edge at 390 px | e17bd96 | `node tools/live-ui-check.mjs` | [Sample](phase56/original-live-ui.txt) | local pass |
| UX | Original app interactions | Chart, pinned replay, controls, guest sign-in and share at five widths | All five widths passed | Edge | e17bd96 | `node tools/original-app-check.mjs` and `node tools/fan-browser.mjs` | [Charts](phase56/original-insights.txt), [Fan zone](phase56/original-browser.txt) | local pass |
| PWA | Initial update | Offline reload after update | Navigation exceeded 30 s | Edge | 97c42ef | `node tools/pwa-update-check.mjs <local-url>` | [Timeout](phase56/cold-pwa-update.txt) | failed |
| PWA | Updated shell and stalled navigation | Cached shell, offline and reconnect | Stalled navigation loaded in 2,307 ms, offline and reconnect passed | Edge | e17bd96 | `node tools/pwa-update-check.mjs <local-url>` | [Retest](phase56/pwa-update.txt) | local pass |
| PWA, UX | Corrected cache, cursor and notification checks | All 23 non-load checks pass | 23 passed with three additional offline reloads. Notifications were synthetic | Edge + local evaluation services | 1e6a631 | `EVAL_QUICK=1 PWA_REPEATS=3 node tools/evaluate-local.mjs` | [Results](phase56/recheck-runs.json), [reloads](phase56/recheck-pwa-update.txt), [notifications](phase56/recheck-push-fixture.txt) | local pass |
| M3 | Public load and recovery | Hosted HTTPS and WSS | Azure postponed | Public | e17bd96 | Pending authorization | — | blocked |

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
