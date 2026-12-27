# Decisions

## 27 December 2026 · independent Azure verification

- Windows time synchronization completed successfully on retry. The client still reported negative delays and large differences between viewers. Preserve the raw observations and run the unchanged organizer checker from another network. Do not alter delivery timestamps, acceptance thresholds or the VM clock to change the verdict.
- The public GitHub workflow targets the approved Azure hostname only. It uses a standard Ubuntu runner, read-only repository permissions and a single concurrent verification run. No app secrets are required. The verification branch starts from the existing GitHub revision. Its organizer scripts are identical to those in the release. App code executes on Azure.
- The Azure AI configuration helper recognizes both supported DNS suffixes. It uses the deployment bundle revision or an explicit hotfix revision because the local branch can advance after a deployment. SSH still requires the expected host fingerprint.

## 27 December 2026 · timing and submission evidence

- Preserve the independent checker output even when the client clock makes an absolute timing verdict unreliable. Windows reported an unsynchronized clock and denied requests for immediate synchronization. A separate check records every receipt and an interval for the clock difference based on concurrent HTTPS Date headers. This assumes that Nginx and the simulator use the same VM clock, the header is truncated to seconds and clock drift stays negligible during a sample.
- Keep the live release unchanged during final verification. Use disposable local databases for rate limits, simulated failures and competitive activity. The hosted private checks used disposable fan accounts and a score pinned to a recorded delivery. No public chat posts or leaderboard entries were needed.

## 27 December 2026 · separate push delivery from match content

- The shared jobs table holds notification deliveries alongside commentary and summaries. A completed push can legitimately have no result. The public snapshot now selects only completed commentary and summary objects. Notification workers and existing rows stay intact.
- During a rolling update a client can still receive old responses. It accepts a summary only when its match cycle, innings, score and highlights can be used safely. It filters cached values before applying the six-summary limit. This preserves valid recaps and allows recovery on the same device without deleting browser data.
- Limit the approved update to the existing Azure VM. Keep its host, credentials, data volumes, simulation, worker, firewall and billing settings intact. The local Cloud Shell package checks the earlier revision and both source files before replacing them, then builds the two images and updates each web replica followed by the frontend. SSH connectivity and Azure authorization are separate from passing local tests.

## 25 December 2026 · free AI capacity and local presentation

- A simulated innings often ends in about a minute. Continually summarizing unattended games drained the 40-request daily allowance. Groq summaries now look for a viewer on the worker's hub or in the shared instance metrics. A distributed reservation counts the existing UTC minute ledger under the same PostgreSQL transaction lock. At most two background requests an hour fit the default policy, with the daily cap unchanged. Interactive calls have a five-second deadline. A live arrival between metric updates may get a factual summary.
- When there is no usable model selection, prioritize wickets and larger batting outcomes, then present the selected balls chronologically. Previously empty legacy jobs can be restored from recorded deliveries in one local transaction. Restored results identify their former status and factual source. No synthetic deliveries or historical notifications are created.
- Keep exact deterministic and regional queries available. Unrecognized paraphrases may use a conservative cricket vocabulary before model classification. An unusual valid paraphrase can be refused. This avoids turning an unknown player's name into an unrelated aggregate.
- Render a single feed source key, retain each row's accessible source, memoize stable rows and allow offscreen content to skip layout. Skip a second cold snapshot only when all expected lines and closing summaries are present and the handshake replays no deliveries. Reconcile on a warm start, live race or gap.
- The silent demo is a sampled screen recording of two isolated Edge profiles on the original loopback service. It uses synthetic local fans, real score and moderation responses, masked unrelated chat and rankings, and a separate narration script. Temporary test accounts, a settled prediction and an approved cheer remain local. The local video encoder and raw captures stay in the ignored tools directory. [Evidence](evidence/judging/README.md).

## Field map, partnerships, over comparison, timeline, awards and accuracy

- The field diagram is a teaching aid. It uses both real simulator rosters and follows the current bowler. Attack and Defend are two examples for a right-handed batter. The other positions, keeper assignment and batter orientation are illustrative. No position or shot coordinates enter the recorded match or AI answers.
- The live partnership starts at zero after a wicket. It splits batting runs and extras and counts legal balls. Changes of strike keep the two colours stable. A partial history without the start of the stand has no displayed total.
- Compare the displayed over with its predecessor from the same match and innings. Use the current total, including extras, against the prior total immediately after the same legal ball. Before the first legal ball show the previous row and wait for the comparison. Keep the completed row until the next delivery. Incomplete prior history suppresses the comparison.
- Build the timeline only while open. It reuses the bounded match-history reader in Insights. Separate team, individual and stand milestones at multiples of 25 suit five-over games. Extra runs count toward team and pair milestones. Multiple events on one delivery share a single replay link.
- The Krikbuzz award is an app convention for the last completed match. One batting run scores one point. A wicket scores 12 to give bowling a meaningful weight in a five-over game. No winner bonus or arbitrary tie-break. Equal leaders with a positive score share it. A wicket or the highest scoring shot links back to evidence. This is independent of the fan leaderboard.
- The authenticated prediction endpoint returns newest first. Accuracy is exact hits divided by settled picks with points. Last 10 means the ten most recent such picks across matches. Show no percentage for an empty sample. History is separate and includes pending and void picks. Render its rows on demand in groups of ten. Keep personal data in memory and ignore stale refreshes after account changes.

## Playing XIs, the last delivery and light mode

The server advances the next over when the sixth legal ball is recorded. Using that new number for the circles immediately hid the sixth ball. The dashboard now selects the last delivery's match, innings and over. It keeps the completed row until a new delivery arrives, with no timer or scoring change. The score, current bowler and prediction window continue to follow the live match. A chase or all-out can close the row early. Extras get their own markers. An ellipsis flags truncated history and the innings record supplies the full over total.

The simulator supplies both playing XIs. Use its batting order, bowling rotation and live figures. Show initials on team shirts and link only to recorded deliveries from the same match. The feed supplies no captain, keeper, portraits or career records. No additional network calls or external sports subscriptions are needed to populate the lineup.

The light theme uses a deep teal header, a pale green background, white content panels and gold highlights. Keep the stadium dark for legibility. The compact mobile layout shows one team at a time and leaves room for the delivery strip.

## Phases 5 and 6

Keep the existing React app, API and local addresses. Use the installed fonts, SVG team crests and CSS motion. Show a brief, dismissible effect only when a new event arrives after replay completes on a visible live tab. Preserve a readable headline after it clears. Reduced motion keeps the text and skips animation. A result or innings change takes precedence on the final ball. A hat-trick needs three successive wickets by the same bowler in one innings within the available highlight window. The simulator records every dismissal as a bowler wicket. An ordinary delivery by that bowler, including a wide, breaks the streak.

The recap keeps the original missed range for Ask. Its player replays the selected page locally while the simulator continues. Results and totals come from recorded balls and settled picks. Floating reactions require an increase in a newer server revision. Counts and leaderboards start empty in a new match.

Keep the organizer probes and deadlines unchanged. Use a two-second default between deliveries to allow one second of scheduling headroom. The earlier 2.4-second configuration missed the three-second cadence target under mixed local load even after faster fan-out. This changes the continuous estimate from 36,000 to 43,200 deliveries per day. Keep the existing free AI budget and cached commentary policy. No paid service, upgrade or new deployment is necessary for these changes.

The local evaluation reuses a loopback Playwright browser process with separate contexts and storage for each scenario. This reduces repeated browser launches on a memory-constrained machine. Set `EVAL_COLD_BROWSER=1` to repeat the same suite with separate launches. Keep the independent checkers unchanged. Retain both results since different workloads can have different timing.

The service worker tries the network on navigation but serves the cached public application shell immediately when the browser reports offline. A stalled network request has a 2.2-second timeout when the installed version has a valid shell. This preserves access to the local scoreboard during connectivity changes. API responses stay outside the worker's cache.

Tests must await the active service-worker controller, the actual shell assets and the saved score. Poll promise-based browser reads explicitly. Treat a timed-out reload as a recorded failure even if a retest succeeds.

## Phases 3 and 4

The owner selected live reactions and shareable match cards, followed by demo polish, performance and recovery checks. Use one editable reaction per signed-in account per simulated match. Four fixed choices avoid an unmoderated text channel. A change has a one-second cooldown. Retries with the same choice do not increment counts or publish a new event. Store a withdrawn reaction as null so old totals cannot reappear after the last vote is removed. Offline users can read saved scores and export a card, but cannot change reactions.

Use an optional match tour with direct actions on the real feed. A card is a frozen public delivery, labelled as simulated. It never embeds account details, chat or credentials. The browser can download the image or open a device share sheet after an explicit click. The replay URL uses the current origin. There is no image upload, link shortener, external tracking or new paid dependency.

## Match analysis and replay

Use the recorded batting runs and extras separately. The comparison chart uses legal deliveries on its horizontal axis. Wides and no-balls can increase the score at the same position. For a comparison after a specific over use the exact delivery completing that over. Show an unavailable comparison until both teams reach it. Define the most productive completed over by its runs, with ties, and make no claim about win probability.

Player stats use the simulator's legal ball convention. Economy includes extras and requires at least one legal delivery. The displayed partnership includes extras and identifies a stand that just ended. The final report is computed from both innings of the last result, independently of the asynchronous three-highlight AI summary. An incomplete history cannot be rendered as a complete report.

Keep playback and statistical calculations separate from the live cursor. Pin replay to its entry cutoff and use only ball records for it. Offer opt-in on-device English speech. Speak at most once for a new live sequence and suppress backlog and commentary patches. The Hindi and Hinglish presets have explicit phrase matching and local response templates. They do not require additional provider capacity. Retain the provider budget and fail closed on unchecked open-ended chat. Display the provenance of cached commentary separately from recorded match data.

Rankings cover the current simulated match. Personal accuracy, points and exact-pick streaks span settled picks across matches. Adjacent picks earn three points and end an exact streak. Exclude void and pending picks from both calculations. Earned labels have no scoring effect.

## Match display

The initial palette follows the device and an explicit choice is saved locally. Keep the score panel navy in both palettes for consistent player and event colours. The desktop and tablet presentation view changes layout only. Fans can return to the interaction panel with Escape. All artwork is local, including the offline stadium.

Derive headlines in the client from the same latest 60 deliveries as a fresh snapshot. One headline per delivery keeps the timeline in sequence. Results and innings breaks take priority, then wickets, sixes, fours and crossings of a 50-run team milestone. The underlying event still controls filters. A result from a prior match is labelled separately. The asynchronous innings summary stays distinct from this immediate update and links to the recorded sources.

## Azure student deployment

Use a single B2s VM and a 32 GiB Standard SSD to share the student's credit across the complete Compose stack. Keep one public IP and restrict SSH to the owner's address. The cost model reserves 20% of the assumed $100 credit after a separate contingency. A single VM is a failure point and 4 GiB performance on Azure remains unmeasured. Use private image transfer to avoid building on the VM. No Azure resources were created during preparation.

## Deployment preparation

The personal budget is ₹0. Paid Render Blueprints were removed. The proposed deployment uses one eligible Azure for Students VM within verified credits and spending protections. Eligibility and regional cost remain unverified. Compose separates web replicas, simulator and workers.

Groq free quotas cannot sustain a fresh model completion per ball. The backend caches validated style choices and stores one factual line per delivery. Ask and moderation have separate quota lanes. See [quota analysis](FREE_TIER_QUOTA_ANALYSIS.md).

No hosting, provider spending, remote push or publication is authorized. See [zero-cost deployment](ZERO_COST_DEPLOYMENT.md).

## Initial architecture

Use Node, React, Fastify, PostgreSQL and Redis. The workspace is empty apart from the specification. PostgreSQL is the authority for sequencing and concurrency. Redis is optional for local single-instance operation and required for the multi-instance proof.

Use fictional five-over teams and one-based prediction overs. The public demo keeps its sequence across cycles. Public reads work without an account. External hosting and model spending remain unauthorized.

## Local infrastructure

The independent evaluation used a disposable local PostgreSQL 18 cluster and separate app processes. Docker CLI was unavailable in this session. A Microsoft archived Redis 3.2 Windows build was used only for loopback compatibility and outage checks. Production requires a supported Redis version and authenticated private infrastructure. The local .env is ignored.

## AI and evidence

The provider is disabled by default. Workers finalize factual lines while it is disabled. A separate local provider fixture exercises integration without proving real model quality.

The public contract permits optional cycle and evidence scope fields. Requests without a cycle use the current server target. A stale request without a cycle can be ambiguous after a complete cycle. Ranking ties are ordered by name and ID.

## Realtime

The hub uses Redis wake-ups and a shared PostgreSQL reconciliation poll per instance. The database remains authoritative during Redis outages. A socket whose buffered output exceeds one MiB is closed for replay. The client keeps a bounded recent feed and fetches complete selected overs separately.

AI job concurrency and database pool size are configurable per process. Chat request IDs are bound to the original match and text. Unscoped boundary and extras questions use the current innings. Explicit ranges can span innings.
