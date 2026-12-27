# Krikbuzz Live

A simulated five-over cricket match centre with a durable live feed, reconnect recaps, predictions, moderated chat and grounded AI questions. The public match runs continuously while the server is running.

[Open Krikbuzz Live](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/) · [90-second recording](evidence/judging/Krikbuzz-Live-90s.mp4) · [Verification results](evidence/results.md) · [Architecture](ARCHITECTURE.md) · [API contract](openapi.yaml)

In the [27 December Azure test](https://github.com/vikramkumar988/Krikbuzz-live/actions/runs/52142731730), 50 WebSocket clients each received 100 consecutive balls. All 5,000 receipts arrived in order, with a 104 ms P95 delay and 112 ms maximum. The reconnecting client recovered the missed deliveries before resuming live updates. [Earlier runs on a different connection](evidence/results.md) recorded delays above one second.

## Try the live demo

1. Open **Scorecard** and **Highlights** without signing in. Select a delivery to replay it while the live score advances.
2. Load the app online. Disconnect one tab for three deliveries, reconnect, then open **Back live** to compare the recovered sequence with a second tab.
3. Create a fan account to predict the next over. In **Ask**, try “Who is the top scorer?” and open the source deliveries. Then try “Who will win?” to check how the app handles an unsupported prediction.

## Watching the match

| Where to look | What you can do |
| --- | --- |
| Players → Field map | Switch between Attack and Defend. Select an initial to learn the position, then open the player. The layout illustrates a right-handed striker. Only the bowler’s role comes from the simulation. |
| Live score → Partnership | Open the animated split to see each batter’s contribution and extras since the last dismissal. |
| Live score → Previous over | From over two, compare runs at the same number of legal balls. Tap a previous ball to replay it. |
| Highlights → Timeline | Follow each innings in order. Replay a wicket, completed over, 25-run milestone or final result. Choose Previous to revisit the last match. |
| Insights → Last report | See the Krikbuzz Player of the Match once a match has finished. Each batting run is worth one point and each wicket is worth 12. Equal leaders share the award. |
| Predict → Your accuracy | Sign in to compare all settled predictions, this match or the last 10 settled picks. Exact hits count toward accuracy. Adjacent picks still earn 3 points. |

Open **Players** or tap a team name to see the playing XI. Both teams sit side by side on wider screens. Use the team switcher on phones. Tap a name in the lineup or under the score for batting and bowling figures. If a recent delivery features that player as striker or bowler, the player panel links to its replay.

After the sixth legal ball, the dashboard keeps all the deliveries and the over total visible until the next delivery arrives. Wides and no-balls get their own markers. Tap any filled circle to replay that ball. At an innings change, the strip identifies the side that just finished batting while the main score advances.

The scoreboard shows batting progress and counts down the last over. A live boundary, wicket, hat-trick, milestone, innings break or result appears briefly over the stadium. Tap the effect to dismiss it. Use **Highlights** to inspect a recorded event later. The effects respect the device's reduced motion setting.

After reconnecting, open **Back live** to see missed runs, wickets, boundaries and legal balls. Choose **Replay missed balls** to watch in order or tap a particular ball. For a long absence the replay covers one page at a time. **Ask about these balls** uses the full recovered range. In the Ask tab, choose the latest ball to pin a question to that delivery.

The prediction panel shows the latest settled pick and points. The top three ranks have distinct medal colours and a numeric rank. The AI panel labels the answer source and links to recorded deliveries when available.

**Tour** opens a guide to the latest highlight, scoring chart, prediction form, questions and last result. On small screens look for the compass beside the reactions. The guide uses the current simulation and never advances it manually.

**Fan pulse** shows one active reaction per signed-in account for the current match. Choose a different face to change it, or tap your selection to remove it. Totals update on the live connection. When a new match begins, the counters restart at zero.

**Share** freezes the latest recorded score. Open a delivery and choose **Share this ball** for an earlier moment, or choose **Insights → Last report → Share result**. Download the 1200 × 675 PNG, copy the score, or copy a replay link. Supported browsers also offer a system share sheet. For another device, copy the link from the hosted app or share the PNG.

Open **Insights** for the cumulative run chart, current stand, scoring rates and individual player figures. Touch a point or select an innings and use the arrow keys on the slider. **Replay** opens the selected delivery and its over. Use the step buttons, speed selector or delivery chips, then choose **Return to live**. You can also enter a delivery number under **Jump to a recorded delivery**. **Last report** covers the last completed simulated match.

**Listen** reads the latest ball and then new live deliveries using an installed English browser voice. It stops on disconnection, when inspecting a previous delivery or when starting voice input. No paid speech service is needed.

In **Ask**, choose English, हिन्दी or Hinglish for suggested questions. Try “Compare both teams after 3 overs”, “पिछले ओवर में क्या हुआ?” or “Abhi kitne run chahiye?”. The regional phrases use a bounded vocabulary. Open **View evidence** to inspect the deliveries. The original English model path still needs provider configuration. New analytics and supported regional phrases work from stored scores with no additional model requests.

In **Predict**, your rank is for the current match. The statistics below it cover settled predictions across matches. Pending and void picks do not affect exact accuracy or streaks. **Chat** offers quick cheers that fill an editable draft. The server still moderates the submitted message.

Use the sun or moon in the header to change theme. The first visit follows your device. Your choice stays in this browser, including offline. Above 680 px, **Big screen** puts the scoreboard and headline front and centre. Press Escape to return.

Open the headline for the score before and after that delivery. **Highlights** covers the last 60 deliveries, including the previous match if a new one has just started. Filter by wickets or boundaries and open any row to inspect the source. An innings recap appears once the worker finishes it. The live score keeps moving while you inspect an earlier delivery.

See the [light and dark previews](evidence/presentation/README.md) and [90-second demo](WALKTHROUGH.md).

## Start locally

Docker Desktop with Compose is the simplest path.

```sh
cp .env.example .env
docker compose up --build -d
```

Open `http://localhost:3000`. On PowerShell use `Copy-Item .env.example .env`. Change `APP_PORT` in .env if Windows reserves the port. This workspace currently uses port 58080 in its ignored local .env. The database and Redis bind to loopback on ports 55433 and 56379. Compose creates a persistent PostgreSQL volume. Stopping the services preserves it.

```sh
docker compose ps
docker compose logs -f app
docker compose stop
```

The Compose database uses trust authentication for local development only. A public deployment needs a private PostgreSQL service with authenticated TLS connections and a protected Redis service. Never expose these development ports publicly.

For a local Node development server, install Node 24, start `docker compose up -d db redis`, then run `npm ci` and `npm run dev`. Set `PORT` and `HOST` if the default listener is unavailable. The development server serves Vite and the API on the same origin. For a production build use `npm run build` and `npm start`.

## AI and notifications

Without a provider, Ask uses a labeled database fallback for supported questions. Chat permits a narrow set of fixed cricket phrases and otherwise fails closed. The feed continues with factual lines.

The backend uses the Groq free-tier endpoint. Set AI_ENABLED=1, GROQ_API_KEY and GROQ_FREE_PLAN_CONFIRMED=1 in the ignored backend environment only after verifying the account is free. See [AI setup](AI_PROVIDER_SETUP.md) and [quota analysis](FREE_TIER_QUOTA_ANALYSIS.md). The local fixture does not establish real model quality. The explicit live smoke requires CONFIRM_GROQ_FREE=1.

The live demo uses an existing Azure VM. See [deployment and recovery](ZERO_COST_DEPLOYMENT.md) for the configuration and estimate.

For push, configure VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT on the server. A subject can be a mailto address. The browser requires a secure context, notification permission and a supported push service. Use Manage alerts to subscribe or unsubscribe. Background device delivery remains unverified until tested on a supported device.

## Accounts and administration

Public reads need no account. Signup always creates a fan. Prediction, chat and Ask require a bearer session. The browser keeps its token in session storage and never caches it in the service worker.

To provision an admin, set `ADMIN_EMAIL` and a 12-character-or-longer `ADMIN_PASSWORD` in the local process environment. With Node run `npm run admin`. In Compose use `docker compose exec -T -e ADMIN_EMAIL -e ADMIN_PASSWORD app node dist/server/apps/server/admin.js` with those environment variables already set in the shell. Sign in and open `/admin`. Clear the shell variables afterward. Admin simulation uses the same durable writer as the timer.

## API and socket examples

The full surface is described in [OpenAPI](openapi.yaml). Examples below use the default port.

```sh
curl http://localhost:3000/api/health
curl http://localhost:3000/api/matches
curl 'http://localhost:3000/api/matches/demo/balls?since=0'
curl -X POST http://localhost:3000/api/auth/signup -H 'Content-Type: application/json' -d '{"email":"fan@example.test","password":"replace-with-a-local-password","name":"Fan"}'
curl -X POST http://localhost:3000/api/matches/demo/predictions -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"innings":1,"over":2,"bucket":"6-10"}'
curl -X POST http://localhost:3000/api/matches/demo/ask -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"question":"Who is the top scorer?"}'
```

Use the current `nextPrediction` from match metadata for a prediction. The example target can expire before submission. Optional `cycleId` rejects stale targets across cycles. A native WebSocket connects to `/ws?matchId=demo&since=42`. Ball messages are strictly after the cursor. A `replay_complete` control message identifies the pinned replay boundary. Chat and AI updates use separate message types.

## Verification

```sh
npm test
npm run build
node tools/check-oracle.mjs
node tools/insights-check.mjs
node tools/presentation-check.mjs http://localhost:3000
node krikbuzz/checks/public.mjs http://localhost:3000
node krikbuzz/checks/live.mjs http://localhost:3000 5 5
node tools/contract-check.mjs http://localhost:3000
```

Run `node krikbuzz/checks/live.mjs http://localhost:3000 50 100` for the longer local sample. The probe takes about four minutes and depends on synchronized clocks. The independent scripts are unchanged.

Use `node tools/record-probe.mjs http://localhost:3000 50 100` to save the actual output and source commit in the evidence report shown in protected diagnostics. The report is historical and remains labelled with its environment and run time.

For the two-instance test, run `docker compose --profile replicas up --build -d`. The proxy listens on `PROXY_PORT` and the second node on `REPLICA_PORT`. Set `APP_A`, `APP_B` and `APP_PROXY` to the corresponding URLs before running `node tools/replica-check.mjs`. Setting `TEST_REDIS_OUTAGE=1` interrupts and restarts this Compose project’s Redis service. Use this only on the local test stack.

The browser check uses Playwright with an installed Edge browser on Windows. Set `BROWSER_PATH` to a compatible Chromium executable on other systems. Run `node tools/browser-check.mjs http://localhost:3000` to capture screenshots and test signup, prediction, scorecard and offline recovery.

The isolated AI fixture requires a separate `krikbuzz_fixture` database. Create it with `docker compose exec -T db createdb -U krikbuzz krikbuzz_fixture`, then run `docker compose --profile fixture up --build -d app-fixture`. Set `FIXTURE_PORT` if needed. The fixture check accepts temporary `TEST_ADMIN_EMAIL` and `TEST_ADMIN_PASSWORD` after provisioning that account in app-fixture with the admin command. The fixture exercises integration only. It cannot establish real model quality or quota.

See [evidence](evidence/results.md), [status](STATUS.md), [requirements](REQUIREMENTS_TRACKER.md), and the [walkthrough](WALKTHROUGH.md) for measured results and open checks.

### Additional local proofs

After `npm run build`, run `node tools/domain-proof-check.mjs` against a local PostgreSQL server. It creates and removes a uniquely named temporary database. Set `TEST_PG_ADMIN_URL` to a local administrative connection to the `postgres` database if the default port differs. Set `TEST_LONG_REPLAY=1` to include the 205-delivery browser test.

With the local app running, `node tools/recovery-browser-check.mjs`, `node tools/voice-browser-check.mjs` and `node tools/push-browser-check.mjs` exercise interrupted recovery, a simulated speech API and synthetic browser push events. These checks do not verify physical microphone capture or external push delivery.

## Release and recovery

See the [independent Azure verification runs](https://github.com/vikramkumar988/Krikbuzz-live/actions/workflows/azure-live.yml) for the official public contract and 50-client checks. Each run tests the version reported by the live endpoint. The GitHub commit identifies the test scripts. The app release and test commit can differ.

To check the live Scorecard on a deployment you control, run `node tools/hosted-scorecard-check.mjs https://HOST --authorized` with Playwright installed. This checks the real snapshot, a live ball and switches between Scorecard and Highlights on desktop and mobile layouts.

The independent local evaluation runner is `node tools/evaluate-local.mjs` after `npm run build`. Set `TEST_PG_ADMIN_URL` to a local PostgreSQL administrative connection ending in `/postgres`. The runner creates and drops its own uniquely named test databases. Set `EVAL_REDIS_BIN` to a local Redis executable to include a loopback outage test. Set `EVAL_QUICK=1` to skip the timed 50-client probes. Browser checks require a compatible Playwright browser. Set `EVAL_BROWSER=0` to skip them. Results default to `evidence/independent`.

The Azure deployment uses [Docker Compose](compose.zero.yaml) and [Caddy](ops/Caddyfile) for HTTPS and WebSocket upgrades. Two web replicas share PostgreSQL and Redis on one VM. The simulator and AI worker run separately. A host outage can affect both replicas. Check [readiness](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/api/ready), [dependencies](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/api/health/dependencies) and [the running version](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/api/version).

Migrations run under a database advisory lock and never reset the match. Back up PostgreSQL before release using your provider’s backup mechanism or `pg_dump`. Restore into a separate database and verify before switching traffic. Keep the previous compatible image available for rollback. Additive migrations remain in place when rolling back the app.

## Walkthrough

Start with `packages/cricket/engine.ts` and follow `applyDelivery` into `advance`. The writer in `apps/server/writer.ts` locks the match row and commits each ball before publication. The hub in `apps/server/hub.ts` replays through a pinned high-water mark and drains buffered events. The browser’s `useLive` stores public state and its cursor together.

For invented stats, follow `ask` in `apps/server/ai.ts`. The model selects an allowed intent and the server computes the answer from recorded balls. At 100,000 fans, measure socket memory, network throughput, event-loop lag and send queues first. Fifty local clients do not establish capacity at that scale.
