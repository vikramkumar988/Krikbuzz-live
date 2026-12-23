# KrikBuzz Live phase 1 and 2 checks

## Scope

The final application source is `f8a2c47`. All tests ran locally. The two existing app containers received the compiled application files and restarted one at a time. The database and Redis containers stayed up. The sampled sequence advanced from 43256 to 43267 to 43280 through the update. App ports 58080 and 58082 and proxy port 58081 served the same bundle, `index-BGFVgRc4.js`, and returned ready.

The [original app](http://localhost:58080/) also passed the [read-only public API check](original-public.txt). The update used the running containers' writable layers. If recreating the stack, rebuild the images from the saved source. No hosting or external deployment occurred.

## What was checked

- The production build and independent scoring comparison passed. The oracle covered every prefix across 53 deliveries and 18 prediction outcomes. All 38 tests passed, including 35 application tests and 3 local Azure planning tests.
- The final mixed suite passed 22 of 23 checks. The long WebSocket test missed its latency and cadence limits. See the [run ledger](runs.json), [public API sample](public.txt), [AI scenarios](free-ai.txt), [Redis recovery](redis.json) and [browser scenarios](insights.txt).
- The isolated suite used temporary PostgreSQL databases, two app instances, an AI-disabled instance, a loopback provider and a local Redis 3.2 compatibility server. It exercised roles, concurrent predictions including first-wide locking, recovery, subscription changes, delayed or reordered messages, offline reload and PWA update. Outage tests did not stop the original app's Redis.
- [The feature tests](../../tools/insights-check.mjs) ran the compiled UI in Edge against controlled browser responses. They exercised player figures, playback speed and pause, history loading, prediction rank and void picks, local speech queueing, chat drafts, question scope and evidence. The sample predictions in those tests are fixture data.
- [The original app check](../../tools/original-app-check.mjs) used Edge at widths 320, 390, 768, 1024 and 1440. The live connection, document width, accessible chart controls, keyboard selection, replay pinned while play advanced, final report and Hindi and Hinglish presets passed. This read-only check entered prompts without submitting them. The isolated backend test separately asserted answers and source sequences.
- The [original app browser log](viewer-browser.txt) records requests for a local en-US voice. Edge emitted start, end, then start for the next utterance. An earlier version produced an interruption. The fix lets the sentence finish and keeps the latest waiting ball. Physical sound, real microphone recognition, physical push receipt and a full accessibility audit remain unverified.

## Delivery timings

The unchanged organizer check measures receipt time against each delivery's recorded timestamp. Any delay beyond 1,000 ms or simulation gap beyond 3,000 ms fails. Each run used 50 clients. The mixed 100-ball run overlapped automated browser work. The 30-ball sample preceded that work. The 100-ball direct run started after the mixed suite finished. For the additional 30-ball direct run, the original app browser script started six seconds after the 50-client script.

| Window | Receipts | p95 ms | Max ms | Over 1 s | Max ball gap ms | Outcome |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Initial mixed, 100 balls](initial-mixed.txt) | 5,000 | 855 | 2,289 | 200 | 3,086 | Failed |
| [Initial original app, 100 balls](initial-original.txt) | 5,000 | 665 | 1,775 | 64 | 2,834 | Failed |
| [Revised isolated suite, 30 balls](live-50x30.txt) | 1,500 | 97 | 332 | 0 | 2,741 | Passed |
| [Revised mixed, 100 balls](live-50x100.txt) | 5,000 | 2,892 | 4,701 | 750 | 5,257 | Failed |
| [Revised original app, 100 balls](original-live-50x100.txt) | 5,000 | 34 | 60 | 0 | 2,419 | Passed |
| [Revised original app with Edge, 30 balls](viewer-live-50x30.txt) | 1,500 | 48 | 161 | 0 | 2,414 | Passed |

The initial suite passed 21 of 22 checks. The initial original app sample also missed the delivery threshold. The writer now sends the next committed sequence immediately on local sockets and avoids locking the match when no ball is due. Ordered database reads still repair gaps across instances. The timing failure recurred in the revised mixed run, with more late receipts. The organizer checks and their thresholds are unchanged. The original app run met both limits and replayed sequences 43576 through 43580. The tests differed in workload, database and process placement. They do not isolate a cause or establish a hard latency guarantee. Repeat these checks on the intended host before judging.

The saved text logs use UTF-8 and normalized line endings. Local user paths in stack traces are redacted. The initial direct log contains the measured timings and replay output from standard output only.

## Screens from the original app

These captures show the simulated match, with no account or leaderboard details.

![Scoring curves and a selected delivery](1440-momentum.png)

![Mobile report for the last completed simulation](390-report.png)

## Reproduction

Use the project dependencies, a local test database administrator, a local Redis executable and an installed Edge or Playwright Chromium. Supply any required database connection privately. Run the browser and public checks on the original app only after it serves this build. The browser checks use the original ports listed above.

```powershell
npm run build
npm test
node tools/check-oracle.mjs
$env:EVAL_OUTPUT_DIR = '.local/phase12-repeat'
$env:EVAL_REDIS_BIN = (Resolve-Path '.local/redis-archive/redis-server.exe').Path
$env:AI_ENABLED = '0'
node tools/evaluate-local.mjs
$env:EVAL_SCREENSHOT_DIR = '.local/phase12-original-repeat'
node tools/original-app-check.mjs
node krikbuzz/checks/public.mjs http://127.0.0.1:58080
node krikbuzz/checks/live.mjs http://127.0.0.1:58080 50 100
```

To repeat the 30-ball browser overlap, run the final command with `50 30` and start `node tools/original-app-check.mjs` in a second terminal six seconds later.

The isolated suite supplies its own provider fixture. No paid provider calls, cloud resources, public URLs or hosted performance claims are part of these results. Hindi and Hinglish support covers the [recognized questions](../../apps/server/intent.ts). It does not imply unrestricted translation.
