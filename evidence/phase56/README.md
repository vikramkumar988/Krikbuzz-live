# Phases 5 and 6 verification

The application under test is the existing Krikbuzz Live app at [localhost:58080](http://localhost:58080/). Its two Docker containers received build `97c42ef` and migration 007, with a local backup of each distribution before restart. The later web-only update to `e17bd96` served `index-C2SWHKIe.js` on both replicas and the existing proxy. The backend was unchanged between those builds. The cursor progressed from 45,699 to 45,707 to 45,716 through the rolling update. The running containers retain these files across restarts. Rebuild the images from this source before recreating them.

## Timing results

All rows use the unchanged organizer live checker. Every trial covers 50 simultaneous clients. The checker compares client receipt time to PostgreSQL record time. Separate host clocks, VM scheduling and machine load can affect the measurement. The maximum ball gap measures the simulator. Latency and the gap are independent limits.

| Run | Deliveries | p95 | Maximum | Over 1 s | Longest ball gap | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Previous mixed workload](../phase34/live-50x100.txt) | 5,000 | 1,689 ms | 2,017 ms | 675 | 4,610 ms | Failed, also reported negative latency |
| [New writer and fan-out at 2.4 s](intermediate-live-50x100.txt) | 5,000 | 124 ms | 342 ms | 0 | 3,296 ms | Failed cadence |
| [2 s, short run before the PWA fix](cold-live-50x30.txt) | 1,500 | 21 ms | 44 ms | 0 | 2,012 ms | Passed |
| [2 s, separate browser launches before the PWA fix](cold-live-50x100.txt) | 5,000 | 305 ms | 603 ms | 0 | 3,319 ms | Failed cadence |
| [Original Docker app](original-live-50x100.txt) | 5,000 | 65 ms | 97 ms | 0 | 2,006 ms | Passed |
| [Final suite, short run](live-50x30.txt) | 1,500 | 51 ms | 67 ms | 0 | 2,015 ms | Passed |
| [Final suite, shared Edge process](live-50x100.txt) | 5,000 | 20 ms | 49 ms | 0 | 2,030 ms | Passed |
| [Final release, separate Edge starts](standalone-live-50x100.txt) | 5,000 | 304 ms | 964 ms | 0 | 2,904 ms | Passed with 36 ms of latency headroom |

The writer now prepares the next state outside the row lock and submits one checked transition including predictions and job creation. Competing writers cannot commit the same sequence. The winning replica sends a shared encoded payload immediately after commit, then publishes through Redis. Other replicas also reconcile from durable history. The default target of 2,000 ms allows 1,000 ms of scheduling headroom. The original 3,000 ms simulator and 1,000 ms delivery deadlines are unchanged.

The original app check used `97c42ef` on the existing port. Delivery 46,005 through 46,009 replayed in order after disconnect. The [follow-up SQL read](original-check-ready.txt) covered 7,250 intervals from sequence 45,718 to 52,968, about four hours. The largest interval was 2,265 ms and none exceeded three seconds. This longer measurement covers database cadence only.

The [earlier run with separate browser starts](cold-runs.json) passed 23 of 25 checks. The [offline navigation](cold-pwa-update.txt) timed out after 30 seconds. With the new worker, an installed cached shell can serve navigations if offline or if an upstream request stalls for 2.2 seconds. The [new test](pwa-update.txt) deliberately stalled the navigation. The page loaded in 2,307 ms and then passed offline reload, old cache removal and reconnection.

The [full retest](runs.json) passed 25 of 25 commands using a shared Edge process, fresh browser contexts and the same WebSocket thresholds. The mixed test still overlaps the live checker with the browser checks. Timing varies with contention and clock synchronization. Reusing a browser reduces launch overhead. These runs cannot isolate the contribution of one individual change.

A [matched run with separate Edge launches](standalone-runs.json) on `e17bd96` passed 24 of 25 commands. Both [short](standalone-live-50x30.txt) and [long](standalone-live-50x100.txt) organizer probes passed. The [PWA check](standalone-pwa-update.txt) loaded the stalled navigation in 2,448 ms but timed out waiting for a scoreboard after switching offline.

### Offline retest

The browser checks used an asynchronous predicate with a polling helper that treated the return value as truthy before the read finished. A diagnostic run observed an empty cache after the supposed wait. This made early successes and failures unreliable indicators of update readiness. Test revision `1e6a631` awaits each cache and notification read explicitly, verifies that the new service worker controls the page, checks for the cached HTML, JS and CSS, and verifies the score cursor on reload. Only test files changed. The [original build passed six consecutive offline reloads](original-offline.txt) through the local versioned worker test proxy. Its simulated network stall recovered in 2,467 ms. The test starts with a cached visit. It does not cover a first visit offline.

The [corrected non-load suite](recheck-runs.json) passed all 23 checks, including [three more offline reloads](recheck-pwa-update.txt), [cached stadium and offline score](recheck-browser.txt) and [synthetic notifications](recheck-push-fixture.txt). Use these results for the offline and notification checks. The repeated load samples above used the same application code. No timing probe was part of this last test-only run.

## Functional checks

- The production build passed, including both TypeScript targets. The [unit and deployment tests](unit-tests.txt) passed 41 + 3. The scoring comparison also matched all prefixes and 18 bucket outcomes.
- The [long recovery check](long-replay.txt) replayed 205 deliveries into a browser with seven intermediate IndexedDB checkpoints and a final snapshot. It checked 100, 100 and 5 delivery pages, backward navigation and a separate history stream exceeding 500 rows. Eight simultaneous attempts for one due delivery committed once. Six intentional simulations committed distinct sequences with matching job payloads. This isolated restart test retains the earlier 2.4-second configuration.
- [Contract](contract.txt), [disabled provider](disabled-ai.txt), [AI fixture](fixture-ai.txt), [free limits](ai-budget.txt), [roles](roles.txt) and [Redis repair](redis.json) were exercised in locally isolated infrastructure. The mixed evaluation uses a disposable PostgreSQL database, two writing replicas, a third web process for browser tests, a local Redis compatibility build and a local provider fixture.
- [Original browser checks](original-insights.txt) covered the live score, keyboard, chart, pinned replay, accessibility tree, report and language presets at 320, 390, 768, 1024 and 1440 px. Edge reported local speech start and end events. The [original guest check](original-browser.txt) verified tour, sign-in prompts, replay and sharing, including a frozen PNG and copied link in an intercepted clipboard at two widths.
- [Live scoreboard sample](original-live-ui.txt) compared the original mobile layout against 12 native WebSocket messages, sequences 46,033 to 46,044. All score and over positions matched. Maximum time from the database timestamp to the next animation-frame callback after the feed DOM updated was 136 ms. This includes host clock differences and does not measure physical screen refresh. A [live four](390-live-event.png) was captured in this run.
- [Presentation](presentation.txt) and [interaction fixtures](insights.txt) used scripted deliveries and user state for reproducible event, chart, reaction, pick, language and evidence checks. [Voice](voice-fixture.txt) and [push](push-fixture.txt) use browser fixtures. [Interrupted recovery](recovery-browser.txt) and [duplicate and reordered messages](delivery-fault-browser.txt) use a local server and controlled connection faults.

## Visual samples

These captures use deterministic browser fixtures. The scripted game and test user make the events reproducible. They are excluded from real latency measurements.

[Desktop](1440-home.png) · [Phone](390-home.png) · [Six](390-six.png) · [320 px](320-six.png) · [Ask](390-ask.png) · [Final report](390-report.png)

## Reproduce locally

Run `npm run build`, `npm test` and `node tools/check-oracle.mjs`. With the local PostgreSQL test connection available, set `TEST_LONG_REPLAY=1` for `node tools/domain-proof-check.mjs`. For the full suite use `node tools/evaluate-local.mjs` with `EVAL_OUTPUT_DIR` set to a fresh local directory and `EVAL_REDIS_BIN` pointing to the local Redis executable. Set `EVAL_COLD_BROWSER=1` for separate Edge launches. Set `EVAL_QUICK=1` and `PWA_REPEATS=3` for the 23-check retest. The test harness uses an isolated database. Use `node tools/live-ui-check.mjs`, `node tools/original-app-check.mjs` and `node tools/fan-browser.mjs` for read-only browser checks on the original app. Run `node krikbuzz/checks/live.mjs http://127.0.0.1:58080 50 100` to measure it independently.

This is local evidence. No Azure resources, paid model calls, external publishing or push delivery to a physical device were requested. Physical microphone capture, public HTTPS/WSS and sustained hosting performance are unverified. A fresh model call for every delivery remains beyond the documented free request allowance.
