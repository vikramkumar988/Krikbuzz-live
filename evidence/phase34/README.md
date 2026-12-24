# Phase 3 and 4 verification

## Scope and build

Source `58ce82e` with production browser asset `index-B5d-HIWC.js`. The work used the existing [local match centre](http://localhost:58080/). The two local app containers were backed up and updated in turn, including migration `006_match_reactions.sql`. The sampled sequence advanced from 44123 to 44131 to 44138. Both app ports and the local proxy answered the reactions request for match 710. This used the original PostgreSQL and Redis containers. Rebuild images from source when recreating those containers.

The build and scoring oracle passed, covering every prefix across 53 deliveries and 18 prediction outcomes. All 41 automated tests passed, including 38 TypeScript and three planning tests. The three new cases cover stale reaction snapshots, replay numbers and export facts. The updated OpenAPI YAML parsed locally.

## Original browser

[Edge checks on the original app](original-browser.txt) passed at 320, 390, 768, 1024 and 1440 pixels. The browser exercised guest sign-in, tour, chart and question shortcuts, replay, share controls, the last report and its final scorecard. At 390 and 1440 pixels it compared the exported PNG byte for byte with the canvas, verified the 1200 × 675 dimensions, checked that the image stayed fixed while play advanced, checked the score text and reopened the exact delivery from its link. The test intercepted browser clipboard operations to protect the system clipboard. It never opened a system share sheet or sent a message.

![Phone tour on the original app](390-tour.png)

![Score image exported by the original app](390-score.png)

## Disposable services and recovery

The mixed suite passed 22 of 25 checks. The [Ask browser run](browser.txt) and [PWA update](pwa-update.txt) timed out, and the long live probe failed. See the [run ledger](runs.json). PostgreSQL used disposable test databases. The suite used two local Node instances, a disabled-AI instance, Redis 3.2 for the controlled outage test and a loopback provider. It never disconnected the original app's Redis.

- [Reaction API](reactions.txt) checked bearer enforcement, invalid choices, stale match rejection, concurrent duplicate retries, aggregate-only socket events on the opposite instance, throttling, change and withdrawal.
- [Browser exercise](fan-browser.txt) tested the signed-in reaction, offline write lock, reconnect and reload with a temporary account. The separate [original browser run](original-browser.txt) made no writes.
- [Game and worker checks](domain-proof.txt) covered locking on a first wide, lease expiry and a simulator restart. Maximum measured idle gap was 2,408 ms.
- [Replica recovery](redis.json) and [process roles](roles.txt) exercised Redis interruption, cross-instance publication, a separate worker, simulator and restarts.

On the same build the [repeat suite](recheck-runs.json) passed 23 of 23 checks with `EVAL_QUICK=1`. That flag omits both Windows live load probes. The [browser flow](recheck-browser.txt) answered all nine database-backed questions and passed offline recovery. The [PWA check](recheck-pwa-update.txt) replaced the cache, reloaded offline and reconnected. [Interrupted replay](recovery-browser.txt) and [duplicate and reordered deliveries](delivery-fault-browser.txt) also passed. The separate Docker probe below overlapped the repeat suite.

## Timing

All samples used the unchanged organizer scripts. The direct 30-ball check overlapped other local tests. The separate suite ran its long sample alongside its browser scenarios. The direct 100-ball test started after that suite ended. Absolute delay measurements require synchronized clocks. All figures below are the probe readings in milliseconds.

| 50 clients | Receipts | p95 ms | Max ms | Over 1 second | Max ball gap ms | Outcome |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Original, 30 balls](original-50x30.txt) | 1,500 | 195 | 280 | 0 | 2,457 | Passed |
| [Original, 100 balls](original-50x100.txt) | 5,000 | 58 | 212 | 0 | 2,494 | Passed |
| [Disposable suite, 30 balls](live-50x30.txt) | 1,500 | 138 | 261 | 0 | 2,728 | Passed |
| [Disposable mixed, 100 balls](live-50x100.txt) | 5,000 | 1,689 | 2,017 | 675 | 4,610 | Failed, clocks disagreed |
| [Original inside Docker under load, 100 balls](docker-live-50x100.txt) | 5,000 | 141 | 2,339 | 50 | 3,427 | Failed |

The independent [public read](original-public.txt) passed on the original app. The mixed test measured a minimum of −910 ms, so the absolute delays in that row are unreliable. No clock corrections were applied. In the last row the unmodified checker ran in the original app container over loopback, sharing Docker's clock with the database. It bypassed the Windows port and proxy. It received all 5,000 messages and verified replay, but exceeded the one-second deadline. A read of `/api/matches/demo/history?since=44555&limit=111` confirmed a 3,427 ms gap before #44597 followed by a 1,391 ms gap before #44598. Both the one-second delivery target and the three-second cadence remain at risk under heavy concurrent workloads. The root cause has not been isolated. Recheck on the intended host with an independent client before judging.

The logs retain measured timings and outcomes. Local paths in error stacks were redacted. The direct and Docker probe logs capture standard output. The Docker run exited with the slow delivery assertion after replay.

## Repeating the checks

Use Node 24, project dependencies, Edge or Playwright Chromium and the local PostgreSQL test administrator. The Redis executable path below is the local Windows compatibility build. It can be changed to another local Redis executable. Keep credentials out of command output.

```powershell
npm run build
npm test
node tools/check-oracle.mjs
$env:AI_ENABLED = '0'
$env:EVAL_OUTPUT_DIR = '.local/phase34-repeat'
$env:EVAL_REDIS_BIN = (Resolve-Path '.local/redis-archive/redis-server.exe').Path
node tools/evaluate-local.mjs
$env:EVAL_SCREENSHOT_DIR = '.local/phase34-original-repeat'
node tools/fan-browser.mjs
node krikbuzz/checks/public.mjs http://127.0.0.1:58080
node krikbuzz/checks/live.mjs http://127.0.0.1:58080 50 30
node krikbuzz/checks/live.mjs http://127.0.0.1:58080 50 100
```

For the repeat, choose a fresh output directory, set `$env:EVAL_QUICK = '1'` and run the evaluator again. The following command ran concurrently in another terminal against the existing local Docker app.

```powershell
Get-Content -LiteralPath 'krikbuzz/checks/live.mjs' -Raw -Encoding UTF8 | docker exec -i krikbuzz-live-app-1 node --input-type=module - http://127.0.0.1:3000 50 100
```

The four original-app commands above expect the original stack serving this build. Set `EVAL_FAN_ONLY=1` only for a focused disposable reaction and browser run. The full suite leaves this flag unset. The real AI provider, physical microphone and push delivery, device share sheets, cloud hosting and public network performance were outside this run. There was no purchase, publication or Azure change.
