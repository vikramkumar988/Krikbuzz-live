# Krikbuzz Live · 90-second judging demo

[Play the local backup](Krikbuzz-Live-90s.mp4) · [Capture observations](record.txt) · [Playback verification](movie.txt) · [Mock judging](README.md)

The silent, captioned MP4 shows two real Edge sessions against the original [local app](http://localhost:58080/). The score, network interruption, replies and points are live observations from the run. Playwright toggled one context offline, reloaded it and brought it back online. Only the two test fans' activity is intended for display. Solid rectangles hide unrelated chat or rankings. Both viewports are 390 × 844. The 1600 × 900 H.264 file samples three frames per second, enough for a narrated walkthrough. Use the live probe logs for latency measurements.

## Narration for the backup

| Time | What to say |
|---|---|
| 0–12 s | “Look at the score on both phones. Asha and Dev are following the same simulated game. Asha thinks the next over will bring six to ten runs. Once it starts, the server locks her pick.” |
| 12–28 s | “Asha loses signal at 36 for no loss. Even after a reload, she can see her last score. Dev stays online. His cheer appears after moderation.” |
| 28–43 s | “Both phones are now at 44 for three. Asha missed eight deliveries and three wickets. Her phone saved the last ball number, so she can replay exactly what happened while she was away.” |
| 43–62 s | “Who’s leading? Rit Banerjee had 28 at delivery 63,711. The model interprets the question. The database supplies the runs, and you can open the supporting deliveries. Ask who will win, and the app declines to guess.” |
| 62–77 s | “Nine runs. Asha’s pick earns all ten points. An insult gets blocked before the chat sees it. Dev can switch to the playing eleven.” |
| 77–90 s | “Here are the game’s turning points and the illustrative field map. Across the local two-instance proxy we checked 5,000 deliveries. All arrived in order within one second. Public verification comes after deployment.” |

## Live version

Use separate browser profiles so that sign-ins and offline state are independent. Start with one light and one dark theme, and a prediction window early in the first innings. Prefer the live recap, regardless of whether it includes wickets. Read the actual score, names and points from that run. Never recite the backup's figures for another game. Show [the local proxy result](proxy.txt) until a public probe is available. Use typed Ask until the presentation device has passed a real mic check. Keep this video on the presentation machine.

## Technical follow-up

- **Replay.** The server captures a high-water sequence, sends the missing prefix from PostgreSQL and drains the live events buffered during replay. The browser ignores duplicate sequences and reopens at a gap. Redis distributes notifications between replicas. SQL holds the durable history.
- **Grounding.** The AI selects an intent or approved style. Ball identities, people, totals and citations are resolved from the match records. At quota exhaustion the worker can still produce factual lines and ranked highlights. Quick cheers have a narrow fallback. Arbitrary chat stays unpublished if moderation cannot decide.
- **Scaling.** At 100,000 viewers the first concern is socket fan-out, slow clients and outbound bandwidth. Avoid per-viewer database polling, cap pending writes, shed slow consumers to cursor replay, partition hubs by match and measure send queues and egress before sizing. No 100,000-client test was performed.

## Reproduction

Use the same local services and an ignored free-provider configuration. `RECORD_LOCAL_DEMO=1 node tools/record-demo.mjs` creates two random local test accounts, a local prediction and a local chat message. Running it again creates new test data and can consume free model quota. The capture stays in the ignored `.local/judge/capture` directory. Use `node tools/render-demo.mjs` with `FFMPEG_PATH` pointing to an installed FFmpeg binary to render those frames without contacting a provider. The reviewed file used a local Windows FFmpeg binary installed only in the ignored tools directory. No paid service, external publish or Azure resource was used.
