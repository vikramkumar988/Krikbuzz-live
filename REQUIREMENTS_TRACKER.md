# Requirements tracker

Azure deployment is paused. Cloud validation and public tests remain pending. See [preflight evidence](evidence/azure-preflight.md) and [phase 1 and 2 test conditions](evidence/phase12/README.md).

| Requirement | Implementation and evidence | Status |
| --- | --- | --- |
| M1 authentication and roles | API contract and isolation checks | Local pass |
| M2 cricket scoring and persistent history | Engine, independent oracle, domain and recovery checks | Local pass |
| M3 WebSocket replay, reconnection and 50 clients | [Original app](evidence/phase12/original-live-50x100.txt), [with Edge](evidence/phase12/viewer-live-50x30.txt), [mixed workload](evidence/phase12/live-50x100.txt), fault browser and Redis checks | Both direct samples passed. Mixed workload failed latency and cadence |
| M4 predictions and scoring | Domain and concurrent contract checks | Local pass |
| M5 chat, rate limit and moderation | Fixture, quota, fallback and [live Groq check](evidence/zero-cost/live-groq.json) | Local and one live moderation sample passed |
| M6 grounded Ask, commentary and summaries | Database fallback, validated provider, shared cache and [live Groq check](evidence/zero-cost/live-groq.json) | Three Ask suggestions, cached commentary and one live summary passed; fresh LLM per ball exceeds free quota |
| Engineering, responsive UX and accessibility | Build, unit, browser and responsive checks | Local pass |
| Match presentation | [Theme persistence, headline inspection, highlights, innings and big screen checks](evidence/presentation/README.md) | Local Edge pass with simulated match data |
| Phase 1 fan features | [Player and prediction calculations](tests/insights.test.ts), [language and moderation checks](tools/free-ai-check.mjs), [browser scenarios](tools/insights-check.mjs) | Local checks passed. Provider responses were simulated in this run |
| Phase 2 analysis and replay | [Interactive scoring chart, player figures, partnership, over replay and last report](apps/web/src/analysis.tsx), [original app checks](tools/original-app-check.mjs) | Local Edge checks passed from 320 to 1440 px |
| Phase 2 languages and audio | Hindi and Hinglish phrase matching, on-device English commentary and queued speech | Supported phrases checked locally. Edge emitted speech events. Physical speaker output unverified |
| G1 Redis and two instances | Redis outage and role restart checks | Local pass on Redis 3.2 compatibility build; production Redis 8 unverified |
| G2 three-highlight summaries | Domain, fixture and live Groq checks | Local and one live summary passed |
| Offline PWA | Browser recovery, update and delivery fault checks | Local pass |
| Wicket push | Subscription and synthetic browser checks | Physical delivery unverified |
| Voice Ask | Speech lifecycle browser fixture | Physical microphone unverified |
| Zero-cost deployment | [Compose](compose.zero.yaml), [runbook](ZERO_COST_DEPLOYMENT.md) | Prior isolated Compose rehearsal passed, Azure unverified |

See [actual run ledger](evidence/results.md) and [evaluation table](evidence/EVALUATION.md). No external deployment or expenditure occurred.
