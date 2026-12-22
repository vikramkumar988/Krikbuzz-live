# Decisions

## Deployment preparation

Render is the recommended starting point for judging because paid web services support persistent connections and manual scaling with managed PostgreSQL and private networking. The default Blueprint uses Redis-compatible Valkey. A separate Blueprint provisions the Redis 8 engine on a private service with a persistent disk. Both choices retain a single database primary without an optional HA upgrade.

Simulation and workers stay in each web process. PostgreSQL coordinates ownership across replicas. Production startup validates connection and push configuration. A shared UTC daily request limit bounds the number of AI calls, including retries. The 45,000 example limit and instance sizes require budget approval and a hosted load test.

No hosting, provider spending, remote push or publication is authorized by these files. See [the deployment runbook](docs/DEPLOYMENT.md) for release and recovery procedures.

## Initial architecture

Use Node, React, Fastify, PostgreSQL and Redis. The workspace is empty apart from the specification. PostgreSQL is the authority for sequencing and concurrency. Redis is optional for local single-instance operation and required for the multi-instance proof.

Use fictional five-over teams and one-based prediction overs. The public demo keeps its sequence across cycles. Public reads work without an account. External hosting and model spending remain unauthorized.

## Local infrastructure

The independent evaluation used a disposable local PostgreSQL 18 cluster and separate app processes. Docker CLI was unavailable in this session. A Microsoft archived Redis 3.2 Windows build was used only for loopback compatibility and outage checks. Production requires a supported Redis version and authenticated private infrastructure. The local .env is ignored.

## AI and evidence

The provider is disabled by default. Jobs created while disabled are marked unavailable. Historical work is not automatically billed when a key is later configured. A separate isolated fixture exercises integration with a local provider response. Its results do not establish real model quality.

The public contract permits optional cycle and evidence scope fields. Requests without a cycle use the current server target. A stale request without a cycle can be ambiguous after a complete cycle. Ranking ties are ordered by name and ID.

## Realtime

The hub uses Redis wake-ups and a shared PostgreSQL reconciliation poll per instance. The database remains authoritative during Redis outages. A socket whose buffered output exceeds one MiB is closed for replay. The client keeps a bounded recent feed and fetches complete selected overs separately.

AI job concurrency and database pool size are configurable per process. Chat request IDs are bound to the original match and text. Unscoped boundary and extras questions use the current innings. Explicit ranges can span innings.
