# Requirements tracker

| Requirement | Status | Evidence |
|---|---|---|
| M1 Auth and roles | Local pass | Contract check, admin provisioning |
| M2 Feed and cricket data | Local pass | Engine tests and independent oracle |
| M3 Realtime and replay | Local pass | Replay barrier tests and local 50 × 100 probe |
| M4 Predictions and rankings | Local pass | Concurrent contract check, browser and scoring tests |
| M5 Moderated chat | Fixture only | Isolated provider integration and limiter tests |
| M6 AI commentary and Ask | Fixture only | Isolated provider integration, structured validation tests |
| Engineering and mobile UX | Local pass | Build, CI configuration, Edge desktop and mobile checks |
| G1 Redis replicas | Local pass | Replica and Redis interruption check |
| G2 Innings summaries | Fixture only | Isolated provider integration |
| Offline PWA | Local pass | Edge offline reload and recovery |
| Voice Ask | Implemented, device unverified | Capability detection and editable transcript |
| Wicket push | Implemented, device unverified | VAPID subscription and durable push job |
| Hosted release and 50 × 100 probe | Blocked | Authorized hosting and HTTPS required |
| Real provider proof | Blocked | Server credentials and spending authorization required |
