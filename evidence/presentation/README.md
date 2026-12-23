# Match presentation

## Previews

The [light desktop](desktop-light.png) and [dark phone](mobile-dark.png) captures show the running local simulator at different deliveries. The leaderboard includes a browser test account. The [large-screen wicket](big-screen-fixture.png) and [filtered timeline controls](highlights-fixture.png) use scripted deliveries from the cricket engine to show specific moments.

## Local verification on 23 December 2026

The following checks ran against the application code committed as `377a1cd`. Browser tests used headless Edge on Windows, the production build and an isolated PostgreSQL 18.3 database. The local server had AI disabled.

| Check | Observed result |
| --- | --- |
| `npm run build`, `npm test` and `node tools/check-oracle.mjs` | Build passed. All 28 TypeScript tests and 3 deployment tests passed. The reducer matched all oracle prefixes and 18 prediction outcomes. |
| `tools/presentation-check.mjs` | Passed at 320, 390, 768 and 1440 px. Verified device preference, keyboard override, reload, over reset, no-ball six, free hit, wicket and boundary filters, source selection and innings recap. The wicket stayed at 15/0 to 15/1 on delivery 9 while delivery 10 changed the live score. Big screen and Escape passed at 768 and 1440 px. |
| `tools/browser-check.mjs` | Desktop and mobile signup, prediction, scorecard, nine database-backed questions, dark offline reload, cached stadium, highlights and recovery passed. |
| `tools/design-interaction-check.mjs` | Responsive and keyboard checks passed at 320, 390, 768, 1024 and 1440 px. |
| `tools/pwa-update-check.mjs`, `tools/recovery-browser-check.mjs` and `tools/delivery-fault-browser-check.mjs` | Service worker update, cache cleanup, offline reload and reconnect passed. Interrupted replay retained the original recap cursor. Injected duplicates and reordering recovered to a contiguous sequence. |
| `tools/voice-browser-check.mjs` and `tools/push-browser-check.mjs` | Simulated voice permission denial, transcript editing, cancellation and navigation cleanup passed. Synthetic push events exercised duplicate and stale suppression. |

After building and starting a local test server, run `node tools/presentation-check.mjs http://127.0.0.1:3000` with the server's actual port. This check replaces the snapshot and WebSocket in the browser with scripted inputs. It saves screenshots under `.local/presentation` by default.

## Independent local samples during the redesign

The [original run ledger](runs.json) records all 21 checks in the earlier run of `tools/evaluate-local.mjs`. All passed. Its commit field is the base commit `4395bf7`. The working tree already included the redesign and the run preceded the final component split and new presentation test. Two local app instances shared PostgreSQL and a Redis 3.2 compatibility build. The AI tests used a local provider fixture or disabled mode. The [organizer public sample](public.txt) passed.

| Organizer probe | Deliveries | p95 | Worst | Over 1 s | Replay |
| --- | ---: | ---: | ---: | ---: | --- |
| [50 clients, 30 balls](live-50x30.txt) | 1,500 | 26 ms | 32 ms | 0 | 63 through 67 |
| [50 clients, 100 balls](live-50x100.txt) | 5,000 | 122 ms | 367 ms | 0 | 169 through 173 |

These timing samples cover one host and the recorded windows only. This pass did not test public HTTPS or WSS, live provider calls, physical push delivery, microphone capture or a screen reader.
