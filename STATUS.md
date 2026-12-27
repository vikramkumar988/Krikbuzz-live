# Project status

## 27 December 2026 · submission release

The [independent Azure run](https://github.com/vikramkumar988/Krikbuzz-live/actions/runs/52142731730) passed the public contract and both official delivery and replay checks. Fifty clients received 5000 of 5000 messages in the longer sample, with 104 ms P95 and 112 ms maximum. The earlier Windows measurements were much slower. Results apply to the tested networks and windows. [Evidence](evidence/results.md) includes the 57 local tests, real provider checks and device limitations. The Azure app remains at `7777b43`.

## 27 December 2026 · hosted submission check

[Open the Azure demo](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/) · [Release evidence](evidence/results.md) · [Backup video](evidence/judging/Krikbuzz-Live-90s.mp4)

Azure serves `7777b43` and `index-C0Ydahvf.js`. Scorecard and Highlights passed on 390 and 1440 px browser layouts using only hosted assets and live data. The earlier pending release note is historical. All 56 automated tests and 13 isolated backend checks passed. The official 50-client latency gate remains open. See the receipt timings and failed runs before making performance claims.

## 27 December 2026 · Scorecard hotfix

Reproduced a blank screen on the Azure build when a push delivery entered the innings summaries. The fix at `7777b43` passed local tests and a read-only browser test with the live Azure feed. The hosted site still returned `13656c8` at the last check. SSH timed out before login. A Cloud Shell update for the existing VM is ready locally. Public rollout and verification remain pending. See [the incident results](evidence/results.md).

## 25 December 2026 · local judging rehearsal

[Original local app](http://localhost:58080/) · [Independent assessment](evidence/judging/README.md) · [90-second demo](evidence/judging/Krikbuzz-Live-90s.mp4) · [Script](evidence/judging/DEMO.md)

The app changes are in `199f0f1` and `5f2e285`. Verification and recording tools are in `4b00fe0`. The existing two app containers were refreshed from the local production build and checked on ports 58080 and 58082. The proxy remains on 58081. Rebuild from source when recreating the containers. The local image was not rebuilt. No Azure action, external publication or personal spend.

- All 56 automated tests, 23 isolated local checks and 13 additional backend checks passed. The original single-replica endpoint and the shared proxy each delivered all 5,000 expected messages in separate samples. Worst delays were 217 and 460 ms. A separate interrupted attempt is retained in the assessment.
- The real free provider handled Ask and moderation. The current 240-line sample used cached model styles. Background model capacity is shared hourly. Previously unavailable empty records were filled with clearly marked factual results.
- The local demo is ready. Public uptime and HTTPS/WSS, an independent hosted load test, physical push and microphone use, and a physical screen-reader review remain open.

## Field map, awards, over comparison, partnerships, timeline and prediction accuracy

Open the [original local app](http://localhost:58080/) and refresh once. Both running frontends served application build `395ae9b`. The [feature guide, screenshots and test evidence](evidence/match-details/README.md) include 54 automated tests, 23 regression checks and a real settled prediction on a disposable account. Rebuild from source if recreating the containers. No cloud resources were created. Azure stays paused.

The 50-client, 100-ball probes passed [alone](evidence/match-details/long-standalone.txt) and [with one Edge process](evidence/match-details/long-browser.txt). An [earlier run with other test processes](evidence/match-details/mixed-failed.txt) had 21 late receipts. A fresh Edge process also showed [startup frame delays](evidence/match-details/frames-standalone-failed.json). In an [already-open browser](evidence/match-details/frames-control.txt) the 24-frame check passed. Keep the tab open ahead of the demo. Cold-start and public performance remain unverified for judging hardware.

## Earlier playing XIs, sixth delivery and light theme

Build `04fd0b6` introduced the two playing XIs, a new light theme and a completed over that stays in view until the next delivery.

[Verification and screenshots](evidence/lineups/README.md) cover both XIs, player figures, the light theme, extras and over transitions. The [23 local regression checks](evidence/lineups/runs.json) on `b912e5a` passed. The final player wording and reload assertions were checked with a fresh build, 49 tests, the scoring oracle and browser tests.

## Earlier phases 5 and 6

Build `e17bd96` introduced the updated scoreboard, latest-ball questions, prediction results, leaderboard, event effects, missed-ball playback, interactive scoring chart and match report.

The build, 44 tests, scoring comparison and [25 local checks](evidence/phase56/runs.json) passed. The [original app](evidence/phase56/original-live-50x100.txt) delivered 5,000 updates with a maximum latency of 97 ms. [Over four hours](evidence/phase56/original-check-ready.txt), the longest saved interval was 2,265 ms. The [mixed run](evidence/phase56/live-50x100.txt) passed with an isolated browser context per scenario and one shared Edge process. The [repeat with separate Edge launches](evidence/phase56/standalone-live-50x100.txt) also met the deadlines. Its worst receipt was 964 ms. An offline reload timed out. After correcting the service-worker readiness check, [six consecutive reloads](evidence/phase56/original-offline.txt) passed against the original app. The [23 non-load checks](evidence/phase56/recheck-runs.json) passed with the stronger worker checks and three more reloads. See [all test conditions, failures and retests](evidence/phase56/README.md).

## Earlier phases 3 and 4

The [original app](http://localhost:58080/) previously ran build `58ce82e`. Fan pulse, scorecard PNGs, delivery links and the match tour are available under the scoreboard. The two running containers were updated with their existing data. Rebuild the images from current source if recreating the containers. Azure is paused.

The build, 41 tests, scoring oracle and five browser widths passed. Direct tests with 50 clients passed over both 30 and 100 balls. The mixed suite passed 22 of 25 checks. All 23 checks in the repeat without the Windows load probes passed. The separate Docker probe still had 50 late receipts out of 5,000 while other tests ran. Keep heavy-load latency and cadence open for validation on the intended host. See the [test conditions and results](evidence/phase34/README.md).

## Earlier phases 1 and 2

The original local app at [localhost:58080](http://localhost:58080/) now has prediction history and form, multilingual question presets, source labels, quick cheers and local voice commentary. **Insights** adds a selectable scoring chart, partnership and player figures, over replay and a report for the last match. See the [walkthrough](WALKTHROUGH.md) and [verification record](evidence/phase12/README.md).

Both running app containers received the same compiled files and restarted in turn. Their live score kept advancing. The source changes are saved locally. Rebuild from the current source if recreating the containers. Azure deployment remains paused.

The build, all 38 automated tests and the scoring oracle passed. On the original app, 50 clients received 100 balls each with a maximum delay of 60 ms. In a separate 30-ball test with Edge using the app, the maximum was 161 ms. The heavier local suite passed 22 of 23 checks. In its 100-ball test, 750 of 5,000 receipts exceeded one second. This remains a risk for judging and needs testing on the intended host.

## Earlier match presentation checks

The local match centre now has light and dark themes, a scoreboard for large screens and a timeline of the last 60 deliveries with links to individual events. The production build, all 31 automated tests and the local browser checks passed. See [screenshots and test conditions](evidence/presentation/README.md) and the [demo walkthrough](WALKTHROUGH.md).

## Azure deployment preflight

Deployment is paused at the owner's request. The user confirmed `AzureForStudents_2018-01-01` and `SpendingLimit: On` through the official REST API. The 42-day plan, template and runbook are in [ops/azure](ops/azure/README.md). The estimate is $78.22 with contingency, assuming $100 credit and the documented traffic model. Local build, unit tests and an isolated Compose rehearsal passed before the redesign. Rebuild any previous release archive from the current commit when deployment resumes. See [preflight evidence](evidence/azure-preflight.md).

## Earlier AI and infrastructure checks

The zero-cost configuration and grounded Ask fallback are implemented. The full local evaluation and final source recheck passed after correcting one test expectation. Full suite source b95a24c5922e1398cf9248bf1ef6464628a50db7, final recheck d08d4693729be413716f6cbce67cc1c75347a7ad. See [results](evidence/results.md) and [requirements](REQUIREMENTS_TRACKER.md).

The presentation work used no hosting, paid APIs, external push or publication. Six earlier live Groq test requests passed with the configured free-plan guard. See [usage evidence](evidence/zero-cost/live-groq.json). Account-wide billing and usage were not independently verified.

Azure regional quota and actual costs, public HTTPS/WSS, and physical push and microphone capture remain unverified. The isolated local Compose rehearsal passed.

Read [zero-cost deployment](ZERO_COST_DEPLOYMENT.md), [AI setup](AI_PROVIDER_SETUP.md), [quota analysis](FREE_TIER_QUOTA_ANALYSIS.md), and [debug report](AI_DEBUG_REPORT.md). A fresh LLM completion for every delivery exceeds the documented free quota.
