# Requirements tracker

## Deployment preparation

| Requirement | Evidence | Status |
| --- | --- | --- |
| Always-on Node, two instances, HTTPS/WSS | [Render Blueprint](render.yaml) | Configured locally, hosted verification pending |
| Persistent PostgreSQL and migrations | Blueprint, `apps/server/migrate.ts` | Configured locally, hosted verification pending |
| Redis Pub/Sub | Managed Valkey Blueprint and [Redis 8 alternative](ops/render-redis.yaml) | Configured locally, hosted verification pending |
| Simulation, AI and push workers | `apps/server/main.ts`, production validation | Configured locally, real provider and devices pending |
| Secrets and monitoring | `apps/server/production-config.ts`, `/api/ready`, `/api/health/dependencies` | Configured locally |
| Release and recovery checks | [Runbook](docs/DEPLOYMENT.md), `tools/verify-deployment.mjs` | Public tests await authorization |

See the [evaluation table](evidence/EVALUATION.md) for evidence, limitations and estimated risk. The [run ledger](evidence/results.md) records commands and actual observations.

| Requirement | Status |
|---|---|
| M1 Auth and roles | Local pass |
| M2 Feed and scoring | Local pass |
| M3 Realtime and replay | Local pass, hosted unverified |
| M4 Predictions and ranking | Local pass |
| M5 Chat | Rate limiting and local filtering passed. LLM moderation uses a fixture |
| M6 AI | Fixture pass. Real provider unverified |
| Engineering and mobile UX | Local browser pass |
| G1 Redis replicas | Local compatibility pass with Redis 3.2. Supported production version unverified |
| G2 Three-highlight summaries | Fixture pass |
| Offline PWA | Local browser pass |
| Voice Ask | Simulated speech lifecycle pass. Physical capture unverified |
| Wicket push | Subscription and synthetic browser pass. External delivery unverified |
| Hosted release | Blocked pending authorized infrastructure |
