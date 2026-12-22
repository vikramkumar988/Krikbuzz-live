# Project status

## Deployment preparation

The Render Blueprint and private Redis 8 alternative are prepared locally. The [deployment runbook](docs/DEPLOYMENT.md) covers costs, credentials, release and recovery. Source commit `e2a1a0a` passed the local build, 21 unit tests, oracle, contract and recovery suite. The 50 × 100 probe received 5,000 deliveries with 122 ms P95, 355 ms maximum and zero over one second. See the [evidence ledger](evidence/results.md#deployment-preparation).

Hosted deployment, Docker image builds, real provider calls, public HTTPS/WSS and real device push remain unverified. No services were purchased or published. Deployment requires explicit authorization.

## Evaluation

Production source and test commit `9f5e35e` passed the complete local evaluation. The independent evaluation is in [evidence/EVALUATION.md](evidence/EVALUATION.md). The executable run ledger is in [evidence/results.md](evidence/results.md).

The production build, 18 unit tests and independent oracle passed. Both timed 50-client probes passed locally. The 100-ball sample recorded 5,000 receipts, 58 ms P95, 148 ms maximum and zero above one second. Client and server shared a host.

The full local suite passed with two application instances, Redis interruption and recovery, a provider fixture, browser delivery faults, offline reload, worker updates and a 520-ball history check. Clean-install output is recorded in [clean-install.txt](evidence/independent/clean-install.txt).

## Open external checks

- Real LLM commentary, moderation, Ask and summaries require an approved provider, model, quota and spending authorization.
- Real background push and microphone capture require supported devices and configuration.
- Hosted HTTPS/WSS, the supported Redis deployment and the hosted 50-client probe remain unverified.
- No deployment, push to a remote repository or submission was performed.

The local Redis compatibility run uses an archived Windows development build bound to loopback. The local AI provider is a test fixture. No paid service was enabled.
