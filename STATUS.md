# Project status

## Current state

The application is implemented and running locally through Docker Compose. The local browser URL is `http://127.0.0.1:58080` in this workspace. The second instance is on 58082 and the proxy on 58081. These ports are configured in the ignored .env.

The frontend design audit and responsive redesign are complete. Real Edge screenshots and the verification scope are recorded in `DESIGN_AUDIT.md` and `evidence/design/`. The backend and organizer specifications remain unchanged.

## Verified locally

- Node 24.12, npm 11.6, Git 2.52, Docker Desktop 4.103 and Compose 5.8.1.
- Production build, migrations, 15 unit tests and the independent reducer oracle passed. The engine test covers 100 seeds, player figures, strike rotation and full replay.
- Public HTTP and native WebSocket probes passed. The local release sample at `7b52194` delivered 5,000 messages with a 92 ms maximum observed delay, 47 ms P95 and zero over one second. The client and server shared a host. Clock offset was not independently measured.
- Desktop and mobile Edge checks passed for signup, prediction, scorecard, offline reload and recovery.
- Two local replicas and the proxy shared the durable stream. Redis interruption and recovery passed.
- A separate provider fixture passed moderation, rate limiting, cross-instance chat, Ask, commentary and summary integration. This does not verify a real model.
- A fresh clone of source commit `0703e94` passed dependency installation, build, tests and the oracle. A controlled app restart preserved sessions and history.
- The protected diagnostics screen displays the recorded local probe and sampled instance metrics. Its browser check passed.
- The isolated domain proof passed the pinned #81–85 Ask cases, chat expiry at 9,999/10,000 ms, a prediction racing a first wide, expired worker leases, push subscription ownership and opt-out, idle cadence and restart. The largest sampled idle gap was 2,565 ms. The provider was a local fixture.
- Edge passed interrupted replay with offline reload, voice lifecycle with a simulated speech API, and synthetic service-worker push deduplication. Physical microphone and external push delivery remain unverified.
- A 205-delivery offline browser test passed with bounded recap pages and backward navigation.
- Final build, unit, oracle and browser lifecycle output is recorded in `evidence/continuation-checks.txt` and `evidence/domain-proof.txt`.
- The final contract, replica outage and two-instance AI fixture checks passed. Output is in `evidence/release-integration.txt`.

## Open checks

- Real provider smoke, live AI quality and quota remain blocked until a server key, model and spending authorization are provided.
- Background push on a supported device, real microphone capture, hosted HTTPS/WSS and hosted 50 × 100 checks remain unverified.
- No public deployment or submission has been made.

## Next action

Configure external services only with authorization. See `evidence/results.md` and `WALKTHROUGH.md` for the verified scope and demonstration.
