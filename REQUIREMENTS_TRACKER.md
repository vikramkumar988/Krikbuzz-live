# Requirements tracker

| Requirement | Implementation and evidence | Status |
| --- | --- | --- |
| M1 authentication and roles | API contract and isolation checks | Local pass |
| M2 cricket scoring and persistent history | Engine, independent oracle, domain and recovery checks | Local pass |
| M3 WebSocket replay, reconnection and 50 clients | Independent live probes, fault browser and Redis checks | Local pass for sampled window |
| M4 predictions and scoring | Domain and concurrent contract checks | Local pass |
| M5 chat, rate limit and moderation | Fixture, quota and fallback checks | Local fixture pass; real LLM unverified |
| M6 grounded Ask, commentary and summaries | Database fallback, validated provider, shared cache and worker tests | Local fixture pass; fresh LLM per ball exceeds free quota |
| Engineering, responsive UX and accessibility | Build, unit, browser and responsive checks | Local pass |
| G1 Redis and two instances | Redis outage and role restart checks | Local pass on Redis 3.2 compatibility build; production Redis 8 unverified |
| G2 three-highlight summaries | Domain and fixture checks | Local pass; live LLM unverified |
| Offline PWA | Browser recovery, update and delivery fault checks | Local pass |
| Wicket push | Subscription and synthetic browser checks | Physical delivery unverified |
| Voice Ask | Speech lifecycle browser fixture | Physical microphone unverified |
| Zero-cost deployment | [Compose](compose.zero.yaml), [runbook](ZERO_COST_DEPLOYMENT.md) | Prepared, Docker and Azure unverified |

See [actual run ledger](evidence/results.md) and [evaluation table](evidence/EVALUATION.md). No external deployment or expenditure occurred.
