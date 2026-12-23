# Demo and code walkthrough

## A 90-second demonstration

1. Open the local app in two browser profiles. On the laptop, choose **Big screen**. Point out the simulated T5 score, current players and over chips. Press Escape and open **Highlights**. Select a wicket or boundary and compare the score before and after. The live total keeps advancing. Choose **Return to live**.
2. Sign in on one profile and submit the open prediction. Explain that the server locks the target on the first delivery, including a wide.
3. Disconnect the other browser using its network controls. Wait for several deliveries, then reconnect. Open the Back live recap and inspect a source ball.
4. With an authorized model configured, ask for the top scorer and open the source deliveries. Ask who will win to demonstrate the unsupported response.
5. Show the leaderboard after a prediction settles. With moderation configured, send a civil chat message and show it appearing in the other browser.
6. Show the local probe report and explain its client count, maximum delay and clock limitation. Show a verified bonus and state any remaining device or hosted checks.

## How the code works

### Can I trace the headline to a ball?

Open `apps/web/src/highlights.ts`. The headline comes from the recorded delivery and the same match state as the score. The innings break takes precedence over a boundary on the last ball, and that delivery still appears in the boundary filter. No extra provider calls are made. In `apps/web/src/match-display.tsx`, the headline and timeline both open the original delivery. The separate innings summary identifies whether the model selected its facts. For a reliable demo, use the recent timeline instead of waiting for a wicket.

### How does replay avoid gaps?

Open `apps/server/hub.ts` and follow `completeReplay`, `replayThrough` and `offerPeer`. A peer buffers before the high-water read, receives the ordered durable range, then drains newer events. Open `tests/replay.test.ts` for the barrier tests. In `apps/web/src/live.ts`, `useLive` applies contiguous balls and saves the score and cursor in one IndexedDB transaction.

### Where do the numbers come from?

Open `packages/cricket/engine.ts` and follow `applyDelivery` and `advance`. They account for extras, legal balls, strike, wickets and innings closure. The model in `apps/server/ai.ts` selects an allowed intent. The server computes the answer from stored deliveries and renders the names and numbers. A model response can misclassify a question, so unknown or unsupported requests should be refused. Show the oracle in `tools/export-engine.mjs`.

### Can two tabs submit twice?

Open `predict` in `apps/server/writer.ts`. It locks the match row before checking the target. The database unique constraint prevents a second prediction for the same user and target. The writer settles it inside the ball transaction.

### What breaks first at 100,000 fans?

Measure socket memory, file descriptors, outbound bandwidth, event-loop lag and send queues. An illustrative 1 KB message to 100,000 sockets requires about 100 MB per ball before protocol overhead. The one-second delivery target makes burst throughput important. Partition fan-out and bound slow clients. PostgreSQL remains the replay authority. The local 50-client sample does not establish 100,000-client capacity.

### What happens if Redis fails?

Open the shared reconciliation loop in `apps/server/hub.ts`. Redis wakes hubs, while PostgreSQL supplies missed rows. The controlled local outage result is in `evidence/replicas-local.txt`. The restart test is in `tools/restart-check.mjs`.

## Evidence boundaries

The AI fixture exercises integration using a local test provider. Real model quality, quota and spending require an authorized provider run. Push needs VAPID keys and a supported background device. A hosted HTTPS test and submission remain open.
