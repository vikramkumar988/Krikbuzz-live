# Product design audit

## Current match presentation

See the [current previews and verification record](evidence/presentation/README.md) for the light and dark themes, stadium, new over display, large-screen view and highlights. The earlier captures below document the previous interface.

## Earlier Compose audit

The audit used the local Compose application in Microsoft Edge through Playwright. Captures cover 390 × 844, 768 × 1024 and 1440 × 1000. Additional interaction checks cover 320 and 1024 pixels. The original organizer specification and independent checks remain unchanged.

## Design changes

- The scoreboard uses a navy broadcast panel, lime live indicator, prominent tabular score and a dedicated current-over column on wide screens. The chase equation, player roles and latest call remain visible.
- The match log uses compact delivery rows with distinct boundary, wicket and extra labels. The scorecard includes innings selection, batting and bowling tables, totals and selectable over bars.
- The fan zone groups prediction, rankings, moderated chat and grounded questions. Forms preserve drafts and show explicit feedback. The recovery strip links deliveries to their historical context.
- Mobile navigation provides Live, Scorecard, Predict, Chat and Ask destinations. A compact score stays visible while viewing secondary screens. Tablet content follows the match reading order.
- Focus indicators, dialog focus management, keyboard dismissal, reduced-motion support and clear loading and retry states were added or refined.

## Visual evidence

The [capture directory](evidence/design/) contains screenshots of the previous build at all three sizes. Each filename starts with `mobile`, `tablet` or `desktop` and ends with the screen name. The screens include live, authentication, prediction, selected prediction, leaderboard, chat and its result, Ask and its result, scorecard, historical delivery, recovery, admin, loading and error. The [baseline directory](evidence/design/before/) contains the original live screens for comparison. Match scores and timing vary between captures because the simulator runs continuously.

Representative views include the [desktop live screen](evidence/design/desktop-live.png), [mobile scorecard](evidence/design/mobile-scorecard.png), [tablet recovery](evidence/design/tablet-recovery.png) and [mobile Ask error](evidence/design/mobile-ask-result.png).

## Verification and limits

The production build and 15 unit tests passed. Edge interaction checks passed at 320, 390, 768, 1024 and 1440 pixels for overflow, dialog focus and dismissal, scorecard filtering and mobile navigation and draft preservation. Existing browser checks passed for signup, prediction, offline reload, interrupted recovery, voice UI and synthetic push handling.

The local AI provider was unconfigured during these captures, so chat and Ask result screenshots show the unavailable state. Earlier provider-fixture integration checks cover successful AI responses. Real model quality, physical microphone and push delivery, screen-reader use and physical-device virtual keyboards still need verification. The admin captures use a temporary local administrator and show server-reported metrics.

To repeat the captures against a running local instance, run `node tools/design-audit.mjs <output-directory>`. Set `AUDIT_URL` to override the default local URL. Optional `AUDIT_ADMIN_EMAIL` and `AUDIT_ADMIN_PASSWORD` enable authenticated admin captures. Run `node tools/design-interaction-check.mjs` for the responsive and keyboard checks. Keep credentials in the process environment.
