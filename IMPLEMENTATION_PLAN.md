# Implementation plan

1. Gate 0 — scaffold, migrations, environment, container and health.
2. Gate 1 — deterministic reducer, durable writer, authentication, live score and independent oracle.
3. Gate 2 — buffered replay, client persistence, recovery and socket tests.
4. Gate 3 — locked predictions, settlement and rankings.
5. Gate 4 — durable moderated chat and shared rolling limiter.
6. Gate 5 — structured AI commentary, grounded Ask and summaries.
7. Gate 6 — responsive screens, offline PWA, voice and opt-in push.
8. Gate 7 — Redis fan-out, diagnostics and failure tests.
9. Gate 8 — clean build, evidence, handoff and release checks. External deployment requires authorization.

## Gate evidence

Gates 0–4 passed the local checks recorded in `evidence/results.md`. Gate 5 passed isolated fixture integration and remains open for real provider proof. Gate 6 passed offline browser recovery and remains open for physical voice and push verification. Gate 7 passed local replica and Redis interruption checks. Gate 8 passed a clean checkout and local release probe. Hosted verification and submission remain open.

The continuation added a local domain proof, interrupted-replay browser check, simulated voice and synthetic push checks. Run `node tools/domain-proof-check.mjs` after building with a local PostgreSQL admin connection. Set `TEST_PG_ADMIN_URL` when the default local port differs. The browser scripts require Edge or Chromium and a running local app.
