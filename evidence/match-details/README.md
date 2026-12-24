# Six additions to the original match centre

Open [Krikbuzz Live](http://localhost:58080/). The original two Docker frontends and the proxy served the local build from `395ae9b`. The existing database, Redis instance and simulation are unchanged. A later Docker Desktop restart brought back the same containers. The JavaScript identifier was checked through all three local ports.

## Try each feature

| Control | What to check | Controlled screenshot |
| --- | --- | --- |
| Players → Field map | Switch between Attack and Defend and select a player. The bowler follows the over. The other positions are illustrative. | [Field](1440-field.png), [defensive layout](320-defend.png) |
| Under the score → Partnership | Open the two batters’ contributions and extras. The animated bar uses stable player order through changes of strike. | [Partnership](390-stand.png) |
| Under the score → Previous over | Compare at the same legal ball from over two onward. Pick a circle for replay. | [Over comparison](390-compare.png) |
| Highlights → Timeline | Inspect a wicket or milestone in the current or preceding match. Events on the same delivery share one replay. | [Timeline](390-timeline.png) |
| Insights → Last report | Inspect the Player of the Match. One point per batting run and 12 per wicket. Equal leaders share the award. | [Award](1440-award.png) |
| Predict → Your accuracy | Sign in to see exact, adjacent and missed picks. Filter all matches, this match or the last ten settled predictions. | [Accuracy](1440-accuracy.png) |

Screenshots show deterministic test data. The screenshot helper hides fixed navigation while capturing individual panels. Browser tests use Edge with desktop and emulated phone and tablet viewports. The live guest checks made no writes. The signed-in test ran on a disposable local database.

## Verification

- [Build](build.txt), [54 automated tests](unit.txt) and [scoring oracle](oracle.txt). The JavaScript and CSS assets total 119.77 kB compressed compared with 114.04 kB before.
- [Original guest checks](original-details.txt) and [playing XIs](original-rosters.txt). Guest views keep the personal dashboard private.
- [All 23 local regression checks](runs.json) passed. The [signed-in fan](fan-browser.txt) picked 0–5 runs. The over scored 5, the prediction earned 10 points and the dashboard still showed 100% accuracy after reload. This was one real settled prediction on a temporary account.
- [Public contract](public.txt), [authenticated contract](contract.txt), [domain checks](domain-proof.txt), [Redis interruption](redis.json), [responsive interaction](responsive.txt), [presentation](presentation.txt), [insights](insights.txt), [offline update with three reloads](pwa-update.txt), [recovery](recovery-browser.txt) and [duplicate or reordered events](delivery-fault-browser.txt). Voice, push and AI were exercised with fixtures. No external device, public deployment or paid provider was tested.

## Delivery performance

The unmodified `krikbuzz/checks/live.mjs` measures the interval from server write timestamp to client receipt. A pass requires every sampled receipt within one second, ordered contiguous delivery, a maximum gap of three seconds, REST catch-up and WebSocket replay. Local timings describe individual samples on this machine.

| Run | Receipts | p95 | Maximum | Over 1 s | Largest ball gap |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Before, 50 × 30](before-socket.txt) | 1,500 | 31 ms | 46 ms | 0 | 2,002 ms |
| [After, 50 × 30](after-socket.txt) | 1,500 | 33 ms | 40 ms | 0 | 2,002 ms |
| [After, overlapping regression processes](mixed-failed.txt) | 5,000 | 268 ms | 1,076 ms | 21 | 2,392 ms |
| [After restart, app alone](long-standalone.txt) | 5,000 | 30 ms | 73 ms | 0 | 2,003 ms |
| [After restart, with one Edge process](long-browser.txt) | 5,000 | 205 ms | 527 ms | 0 | 2,890 ms |

The first long run missed the latency target. The probe completed replay, but 21 receipts took over a second. The two long follow-ups passed the independent delivery and replay checks on the same application code. The first workload included other independent test processes. The later browser workload used a single shared Edge process with separate contexts. These conditions differ, so the follow-ups do not resolve the risk under the original heavier workload.

## Browser timing

The browser's next animation frame is a separate diagnostic from the 50-client receipt deadline. It measures a callback before paint. It cannot measure the time when the user saw the pixels.

- [Before](before-ui.txt) and [after](after-ui.txt) each matched all 12 native WebSocket messages to the scoreboard, including two completed overs per sample. The maximum record-to-frame time changed from 48 ms to 411 ms.
- The [first 24-event instrumented run](mixed-frames.txt) sampled a 390 px viewport with partnership and comparison open in turn. The maximum callback-to-DOM interval was 16 ms. All records reached the next animation frame within a second.
- The [shared-process browser run](shared-runs.json) failed its extra one-second record-to-frame check. [Delivery 62678](frames-failed.json) reached the socket callback in 100 ms. The DOM changed 43 ms later and the next frame callback ran 1,277 ms after the socket callback. The first three deliveries had long waits. The maximum DOM update time was 43 ms, and all sequence numbers matched. Low free memory was observed separately on this laptop. These measurements do not establish a cause.
- All five widths passed the [controlled feature checks](fixture.txt) and [lineup checks](lineups.txt). The [guest repeat](guest.txt) also passed with the original simulation.
- A [standalone fresh Edge process](frames-standalone-failed.json) also failed on its first measured update, #62795. The 738 ms until socket callback plus 1,247 ms to the next animation frame totalled 1,985 ms. The remaining 23 were within a second. Two launches with voice discovery disabled also stalled, so that [comparison](voice-comparison.txt) did not justify changing the audio controls. The [diagnostic source](voice-comparison-source.txt) was run from the ignored `.local/six-after` folder.
- [Already-open browser test](frames-control.txt) used the same threshold, with 10 seconds on `/api/health` before navigating to the app. All 24 deliveries matched. The first arrival took 138 ms to the browser callback and 599 ms to the next frame. The 95th percentile from callback to DOM was 11 ms and from callback to frame was 45 ms. The largest record-to-frame time was 737 ms. This is one successful warm-browser run. Fresh browser startup remains a local demo risk.

For a live demonstration on this laptop, open the original tab in advance and keep the simulator running. Avoid running the full regression suite while presenting. The full combined command below returns a failure when either the delivery probe or a UI subtest fails. For example, the recorded combined run reported a failing frame check despite a passing socket check.

## Reproduce

Use Node 24 and the installed local dependencies. The original app must be running and serving the current build on port 58080. Test outputs default to ignored local directories.

```powershell
npm.cmd run build
npm.cmd test
node tools/check-oracle.mjs
node krikbuzz/checks/live.mjs http://localhost:58080 50 30
node krikbuzz/checks/live.mjs http://localhost:58080 50 100
node tools/live-ui-check.mjs
node tools/frame-timing-check.mjs
node tools/frame-timing-check.mjs --startup-control
node tools/match-performance.mjs
```

To repeat the isolated regression suite, use the local PostgreSQL test server and a local Redis executable. The suite creates a temporary database and uses a local model fixture.

```powershell
$env:EVAL_QUICK='1'
$env:PWA_REPEATS='3'
$env:EVAL_OUTPUT_DIR='.local/six-suite'
$env:EVAL_REDIS_BIN=(Resolve-Path '.local/redis-archive/redis-server.exe').Path
$env:AI_ENABLED='0'
node tools/evaluate-local.mjs
```
