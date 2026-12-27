# Demo and code walkthrough

[Open the live simulation](https://krikbuzz-06de078039.indiasouthcentral.cloudapp.azure.com/) · [Watch the recorded backup](evidence/judging/Krikbuzz-Live-90s.mp4) · [Check the measurements and limitations](evidence/results.md)

## Quick tour

1. Watch the scoreboard for a boundary or wicket, then inspect the headline under it. Use **Return to live** to catch up. In the final over, point out the number of legal balls remaining.
2. Open **Insights**. Hover or tap the scoring line and verify the delivery against the replay. Use **Last report** to compare the innings, inspect the result and share the final score.
3. Open **Ask** and choose the latest ball. Check the delivery number before submitting, then compare the answer's source and evidence. A signed-in fan can test predictions and check the awarded points after the over.
4. In a second browser profile, go offline for several deliveries and come back online. Open **Back live** and play through the missed balls. Show the change in the live score while the recap stays on the recovered range.

## Reactions and sharing

Open **Tour** beside the four reaction buttons. Choose **Replay a moment**, then **Share this ball**. Call out the delivery number on the exported card and the advancing live score. Close the card and choose **Return to live**. In two profiles, choose a reaction on a signed-in profile and watch the other profile update. Select the same reaction again after one second to withdraw it. Each account contributes at most one reaction to the active simulated match.

To show the finish, open **Insights → Last report → Share result**. A completed match must exist. On a local demo, use the PNG for another device and the replay link in a second tab on this computer.

## A 90-second demonstration

1. Open the original app in two browser profiles. On the laptop, choose **Insights** and select a delivery on the chart. Play the over at 2×, pause and point out the live score still moving above it. Choose **Return to live**.
2. Sign in on one profile and submit the open prediction. Explain that the server locks the target on the first delivery, including a wide.
3. Disconnect the other browser using its network controls. Wait for several deliveries, then reconnect. Open the Back live recap and inspect a source ball.
4. In **Ask** choose Hinglish and select “Pichle over mein kya hua?”. Open **View evidence**. Point out that the database computes the result. With a configured provider, ask for the top scorer in English and show which answer path was used. Ask who will win to demonstrate the refusal.
5. Show the leaderboard after a prediction settles. With moderation configured, send a civil chat message and show it appearing in the other browser.
6. Show the local probe report and explain its client count, maximum delay and clock limitation. Show a verified bonus and state any remaining device or hosted checks.

## How the code works

### What stays fixed during a replay?

The live cursor continues to advance. The replay in `apps/web/src/fan-tools.tsx` captures a single over up to the cursor at entry. If an old delivery is missing, the client fetches its over and applies that cutoff. Selecting a ball limits the Ask request to that delivery. Prediction controls stay disabled while inspecting it.

### Where do the stats come from?

`packages/cricket/insights.ts` derives partnerships, bowling economy, over totals and player figures from recorded deliveries. The server uses those functions for Ask, and the browser uses them for **Insights**. The report covers both innings of the most recent completed match. Inspect the three supplied examples in the README or use the on-screen prompts.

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
