# Project status

## Current state

The application is implemented and running locally through Docker Compose. The local browser URL is `http://127.0.0.1:58080` in this workspace. The second instance is on 58082 and the proxy on 58081. These ports are configured in the ignored .env.

## Verified locally

- Node 24.12, npm 11.6, Git 2.52, Docker Desktop 4.103 and Compose 5.8.1.
- Production build, migrations, 13 unit tests and the independent reducer oracle passed.
- Public HTTP and native WebSocket probes passed. The final local 50 × 100 sample delivered 5,000 messages with a 124 ms maximum observed delay and zero over one second.
- Desktop and mobile Edge checks passed for signup, prediction, scorecard, offline reload and recovery.
- Two local replicas and the proxy shared the durable stream. Redis interruption and recovery passed.
- A separate provider fixture passed moderation, rate limiting, cross-instance chat, Ask, commentary and summary integration. This does not verify a real model.
- A fresh clone of source commit `0703e94` passed dependency installation, build, tests and the oracle. A controlled app restart preserved sessions and history.
- The protected diagnostics screen displays the recorded local probe and sampled instance metrics. Its browser check passed.

## Open checks

- Real provider smoke, live AI quality and quota remain blocked until a server key, model and spending authorization are provided.
- Background push on a supported device, real microphone capture, hosted HTTPS/WSS and hosted 50 × 100 checks remain unverified.
- No public deployment or submission has been made.

## Next action

Configure external services only with authorization. See `evidence/results.md` and `WALKTHROUGH.md` for the verified scope and demonstration.
