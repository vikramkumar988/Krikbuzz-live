# Decisions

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
