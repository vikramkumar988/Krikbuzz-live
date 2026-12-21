# Local verification notes

## Clean checkout

A fresh local clone of source commit `0703e94` completed `npm ci --prefer-offline`, `npm test`, `npm run build` and `node tools/check-oracle.mjs`. The test run passed 13 tests. The oracle matched all 53 delivery prefixes and 18 bucket outcomes.

## Contract and browser

The local contract check passed signup, duplicate rejection, login, role enforcement, concurrent predictions, admin simulation, and fail-closed AI and rolling chat limits with AI disabled. Random local test accounts were used.

Edge automation passed desktop signup and prediction, scorecard navigation, unavailable-AI feedback, mobile offline reload and reconnect recap. The protected diagnostics screen displayed the recorded probe. Desktop, mobile and admin viewport captures are in the adjacent PNG files. A physical phone, screen reader and microphone were not tested.

## AI fixture

An isolated database and two app instances used a local provider fixture. The check passed approved chat, cross-instance chat delivery, rate limits, blocked and malformed verdicts, retry IDs, Ask refusal and scoped recap, commentary jobs and three summary highlights. This proves integration with the fixture only. No real model was called.

## Release limits

The hosted HTTPS/WSS probe, real provider quality and quota, background push delivery and physical voice input remain unverified. The local 50-client sample cannot establish capacity for 100,000 fans. No public deployment or submission was made.
