# Independent engineering evaluation

Full local suite source b95a24c5922e1398cf9248bf1ef6464628a50db7. Final source recheck d08d4693729be413716f6cbce67cc1c75347a7ad. The initial quota assertion was corrected and passed on a standalone rerun and in the final recheck. Timed and browser probes ran on the full-suite source before the subsequent Groq configuration guard. Marks are estimates of risk, not awarded scores. Shared maxima and bonus risks must not be added. See [the run ledger](results.md).

| Requirement | Maximum marks | Implementation evidence | Actual local checks passed | Remaining defects or limits | Marks at risk | Required improvements |
| --- | --- | --- | --- | --- | --- | --- |
| Required API surface | Engineering 15 shared | main.ts, OpenAPI | contract, public | Hosted URL untested | 0–2 | Repeat after authorized deployment |
| Authentication and roles | M1 10 | auth.ts, sessions | contract, isolation | No penetration audit | 0–2 | Audit hosted configuration |
| Cricket scoring | M2 12 | cricket engine and writer | oracle-self, domain-proof | Simulated outcome set is limited | 0–1 | Extend if organizers request more outcomes |
| 50 concurrent WebSockets | M3 20 | hub.ts, Redis and durable replay | live-50x30, live-50x100 | Local shared host and clock | 0–5 | Repeat on authorized host |
| Missing, duplicate and reordered balls | M3 20 shared | replay and browser recovery | delivery-fault-browser, isolation | Packet-level faults untested | 0–3 | Test on staging network |
| Reconnect during simulation | M3 20 shared | live.ts, recovery.ts | recovery-browser, domain-proof | Physical mobile network untested | 0–2 | Test on a phone |
| Prediction concurrency and locking | M4 15 | writer.ts, database locks | contract, domain-proof | Optional cycle ID can be omitted | 0–2 | Retain cycle ID in clients |
| Prediction scoring | M4 15 shared | engine points and settlement | oracle-self, domain-proof | Cycle ranking resets | 0–1 | Confirm cycle policy with organizers |
| Chat rate limiting and moderation | M5 10 | auth.ts, ai.ts | fixture-ai, free-ai, domain-proof and [live Groq](zero-cost/live-groq.json) | One live moderation sample; limited local fallback | 2–6 | Test a broader moderation set |
| Grounded Ask and hallucination prevention | M6 18 | validated intents and PostgreSQL facts | free-ai, browser, domain-proof and [live Groq](zero-cost/live-groq.json) | Three visible suggestions passed live; broader model interpretation unverified | 4–12 | Test diverse questions |
| Provider failure and commentary | M6 18 shared | provider.ts, cache and jobs | free-ai, fixture-ai and [live Groq](zero-cost/live-groq.json) | Cached style and one summary passed live; fresh LLM per ball exceeds free quota | 4–12 | Verify sustained free-tier behavior |
| Database persistence | M2 12 shared | migrations, writer and replay | db-recovery, domain-proof | Hosted backup restoration untested | 0–2 | Rehearse secured restore |
| Redis multi-instance | G1 bonus shared | hub.ts, runner and Compose | redis, roles | Local Redis 3.2 compatibility only | 0–30 shared | Test Redis 8 in Compose |
| Offline PWA | Bonus 30 shared | service worker and IndexedDB | browser, pwa-update, recovery-browser | Physical installation untested | 0–30 shared | Install and update on a phone |
| Wicket push | Bonus 30 shared | push.ts and service worker | push-fixture, domain-proof | External delivery untested | 0–30 shared | Verify real HTTPS device delivery |
| Voice Ask | Bonus 30 shared | browser speech lifecycle | voice-fixture | Physical microphone untested | 0–30 shared | Test on supported device |
| Mobile and accessibility | Engineering 15 shared | responsive CSS and controls | responsive, browser | No physical screen reader audit | 1–4 | Test screen reader and zoom |
| Other good-to-have features | G2 and bonus shared | summary jobs, charts and diagnostics | domain-proof, fixture-ai, roles and live Groq summary | Hosted operations unverified | 0–30 shared | Verify hosted operations |

The timed probes share a host with the server. No claim is made about hosted latency, 100,000 fans, real model quality or actual device delivery. The original contract and independent checks remain unchanged.
