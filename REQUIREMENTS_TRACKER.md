# Requirements tracker

## 27 December 2026 · independent hosted retest

| Requirement | Latest result | Evidence |
|---|---|---|
| M3 delivery and replay | Hosted pass for both sampled windows | [Official scripts on GitHub](https://github.com/vikramkumar988/Krikbuzz-live/actions/runs/52142731730) recorded 0 over one second in 1500 and 5000 receipts, with replay to live. The original Windows network had outliers. |
| M6 Ask | Hosted model-assisted pass | Independent scoring totals matched the model-assisted answers at 96234 and 96235. Pinned questions used the factual fallback. |
| M7, offline, voice and push | Hosted UI and offline pass, device fixtures only | [Retest](evidence/results.md) includes two push fixture passes after waiting for activation. No claim of physical push or microphone delivery. |

## 27 December 2026 · hosted follow-up

| Requirement | Result | Evidence and limits |
|---|---|---|
| Public Scorecard, M2 and M7 | Hosted pass | The new bundle opened Scorecard, Highlights and Scorecard again on both phone and desktop layouts with live WSS deliveries. Supersedes the earlier crash. |
| M1 and M6 | Partial hosted pass | Fan signup, login, access denial, grounded score and refusals passed. The score answer used the deterministic fallback. No fresh model response was verified. |
| M3 delivery and replay | Timing failed | Both official samples completed ordered replay. The longer sample had large delays and the runner clock was unsynchronized. The [separate timing data](evidence/release/hosted.json) preserves the original failures. |
| M4 and M5 | Local pass | Concurrent locks, admin simulation, moderation and rate limits were checked in the [isolated suite](evidence/release/local.json). No public chat messages or predictions were created in this check. |
| Offline, push and voice | Hosted recovery pass, device fixtures only | Offline reload and interrupted replay passed on retry. Synthetic push and simulated speech do not verify physical delivery or microphone capture. |

## 27 December 2026 · Scorecard regression

| Requirement | Result | Evidence and remaining check |
|---|---|---|
| Match snapshot and notification separation | Verified locally | [Database regression](tools/domain-proof-check.mjs) includes push rows with null and object results and preserves commentary. |
| Scorecard, Highlights and offline recovery | Verified locally | [Browser regression](tools/scorecard-browser-check.mjs) exercised two layouts, invalid jobs sharing a delivery, an invalid socket event, cached data and reconnection. [Incident results](evidence/results.md) include the real feed check. |
| Public Scorecard | Failed on original deployment, update pending | The public build crashed on a phone layout. Repeat both layouts with the deployed bundle and confirm the snapshot no longer contains push records. |

## Current rehearsal evidence

See [the complete marks-at-risk table](evidence/judging/README.md) for the official 100 + 30 breakdown. The rows below concern the latest original-app changes. Older sections report earlier runs.

| Requirement | Latest evidence | Remaining gate |
|---|---|---|
| Rendering and recovery | [Cold](evidence/judging/cold.txt), [under load](evidence/judging/active/frames.txt), [one snapshot when complete](evidence/judging/snapshot.txt), [205 missed deliveries](evidence/judging/long.txt) | Recheck on judging hardware |
| Real AI reliability | [Real Ask, model moderation and stored data](evidence/judging/updated-provider.txt), [failure, quota and fallback](evidence/judging/recovery.txt), [new innings fixture](evidence/judging/extended/fixture-ai.txt) | A separate fresh model call per ball is outside the free plan strategy |
| UI | [Mobile and keyboard](evidence/judging/suite/responsive.txt), [feed and player screens](evidence/judging/DEMO.md) | Physical phone and accessibility pass |
| Independent evaluation | [Contract and recovery](evidence/judging/suite/runs.json), [local proxy](evidence/judging/proxy.txt) | Public testing awaits deployment |
| Demo | [90-second backup](evidence/judging/Krikbuzz-Live-90s.mp4), [decode](evidence/judging/movie.txt) | Rehearse the public version when authorized |

Azure deployment is paused. Cloud validation and public tests remain pending. See [preflight evidence](evidence/azure-preflight.md) and the [phase 5 and 6 verification record](evidence/phase56/README.md).

| Requirement | Implementation and evidence | Status |
| --- | --- | --- |
| M1 authentication and roles | API contract and isolation checks | Local pass |
| M2 cricket scoring and persistent history | Engine, independent oracle, domain and recovery checks | Local pass |
| M3 WebSocket replay, reconnection and 50 clients | [Standalone](evidence/match-details/long-standalone.txt), [shared Edge](evidence/match-details/long-browser.txt), [concurrent test processes](evidence/match-details/mixed-failed.txt) | Both retests passed 5,000 receipts each. Earlier mixed run had 21 late. Public test pending |
| Local browser speed | [Full timing record](evidence/match-details/README.md) | Fresh Edge exceeded the extra one-second frame check. Already-open Edge passed 24 deliveries |
| Field map, partnership, previous over, timeline and award | [Live guest](evidence/match-details/guest.txt), [five controlled widths](evidence/match-details/fixture.txt) and [tests](evidence/match-details/unit.txt) | Local pass. Field positions are illustrative |
| Personal prediction accuracy | [Real local settlement](evidence/match-details/fan-browser.txt), [controlled filters and history](evidence/match-details/fixture.txt) | Authenticated settlement and reload passed. Filters, pagination and sign-out passed with fixtures |
| M4 predictions and scoring | Domain and concurrent contract checks | Local pass |
| M5 chat, rate limit and moderation | Fixture, quota, fallback and [live Groq check](evidence/zero-cost/live-groq.json) | Local and one live moderation sample passed |
| M6 grounded Ask, commentary and summaries | Database fallback, validated provider, shared cache and [live Groq check](evidence/zero-cost/live-groq.json) | Three Ask suggestions, cached commentary and one live summary passed; fresh LLM per ball exceeds free quota |
| Engineering, responsive UX and accessibility | Build, unit, browser and responsive checks | Local pass |
| Playing XIs and light mode | [Original guest checks](evidence/lineups/final-original.txt) and [visual samples](evidence/lineups/README.md) | Both rosters, active players, details, theme switch and keyboard controls passed at five widths |
| M2 and M3 dashboard over boundary | [First](evidence/lineups/live.txt) and [second](evidence/lineups/final-live.txt) live comparisons, [controlled extras and replay](evidence/lineups/fixture.txt) and [unit tests](evidence/lineups/unit.txt) | All four observed sixth balls remained visible. The following delivery started the new row |
| Match presentation | [Theme persistence, headline inspection, highlights, innings and big screen checks](evidence/presentation/README.md) | Local Edge pass with simulated match data |
| Phase 5 scoreboard and Fan zone | [Native scores](evidence/phase56/original-live-ui.txt), [five browser widths](evidence/phase56/original-insights.txt), [controlled interactions](evidence/phase56/insights.txt) | Live DOM and over positions matched 12 deliveries. Rankings, settlement and scoped Ask UI checked with fixtures |
| Phase 6 broadcast, chart, report and catch-up | [Events](evidence/phase56/presentation.txt), [guest interactions](evidence/phase56/original-browser.txt), [205-ball recovery](evidence/phase56/long-replay.txt) | Local pass. Scripted rare events and real local deliveries are identified separately |
| Phase 3 reactions and scorecards | [Cross-instance totals](evidence/phase34/reactions.txt), [original app browser tests](evidence/phase34/original-browser.txt) | PNG and replay links verified. Clipboard intercepted. Device share sheet unverified |
| Phase 4 match tour and recovery | [Five widths](evidence/phase34/original-browser.txt), [browser recheck](evidence/phase34/recheck-browser.txt), [PWA update](evidence/phase34/recheck-pwa-update.txt) | Tour passed. Two browser timeouts passed on repeat. See M3 for current measurements |
| Phase 1 fan features | [Player and prediction calculations](tests/insights.test.ts), [language and moderation checks](tools/free-ai-check.mjs), [browser scenarios](tools/insights-check.mjs) | Local checks passed. Provider responses were simulated in this run |
| Phase 2 analysis and replay | [Interactive scoring chart, player figures, partnership, over replay and last report](apps/web/src/analysis.tsx), [original app checks](tools/original-app-check.mjs) | Local Edge checks passed from 320 to 1440 px |
| Phase 2 languages and audio | Hindi and Hinglish phrase matching, on-device English commentary and queued speech | Supported phrases checked locally. Edge emitted speech events. Physical speaker output unverified |
| G1 Redis and two instances | Redis outage and role restart checks | Local pass on Redis 3.2 compatibility build; production Redis 8 unverified |
| G2 three-highlight summaries | Domain, fixture and live Groq checks | Local and one live summary passed |
| Offline PWA | [Six offline reloads](evidence/phase56/original-offline.txt), [interrupted recap](evidence/phase56/recovery-browser.txt), [delivery faults](evidence/phase56/delivery-fault-browser.txt) | Local pass after an earlier offline reload timeout |
| Wicket push | Subscription and [synthetic browser checks](evidence/phase56/recheck-push-fixture.txt) | Physical delivery unverified |
| Voice Ask | Speech lifecycle browser fixture | Physical microphone unverified |
| Zero-cost deployment | [Compose](compose.zero.yaml), [runbook](ZERO_COST_DEPLOYMENT.md) | Prior isolated Compose rehearsal passed, Azure unverified |

See [actual run ledger](evidence/results.md) and [evaluation table](evidence/EVALUATION.md). No external deployment or expenditure occurred.
