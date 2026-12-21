# Requirements tracker

| Requirement | Status | Evidence |
|---|---|---|
| M1 Auth and roles | Local pass | Contract check, admin provisioning |
| M2 Feed and cricket data | Local pass | 100 seeded simulations, independent oracle, idle cadence and restart proof |
| M3 Realtime and replay | Local pass | Replay barrier tests and local 50 × 100 probe |
| M4 Predictions and rankings | Local pass | Concurrent contract check, first-wide race, browser and scoring tests |
| M5 Moderated chat | Fixture only | Isolated provider integration, controlled 9,999/10,000 ms limiter boundary |
| M6 AI commentary and Ask | Fixture only | Isolated provider integration, pinned #81–85 proof, tied scorers, refusal and worker lease recovery |
| Engineering and mobile UX | Local pass | Build, CI configuration, Edge desktop and mobile checks |
| Product design and responsive audit | Local pass | `DESIGN_AUDIT.md`, `evidence/design/`, Edge interaction checks at 320–1440 px |
| G1 Redis replicas | Local pass | Replica and Redis interruption check |
| G2 Innings summaries | Fixture only | Isolated provider integration |
| Offline PWA | Local pass | Edge offline reload, interrupted replay, original cursor retention and paged recap |
| Voice Ask | Browser simulation pass, device unverified | Simulated speech permission denial, editing, cancellation and navigation cleanup |
| Wicket push | Local simulation pass, device unverified | Subscription ownership and opt-out, ordered jobs, synthetic browser push deduplication |
| Hosted release and 50 × 100 probe | Blocked | Authorized hosting and HTTPS required |
| Real provider proof | Blocked | Server credentials and spending authorization required |
