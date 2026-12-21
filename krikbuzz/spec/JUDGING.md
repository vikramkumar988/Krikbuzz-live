# Verification, submission and walkthrough

## Independent live checker

From the repository root with Node 24 and no extra packages, run against your own server. Replace the example origin. Match exposure is limited to public demo reads.

    node krikbuzz/checks/live.mjs http://localhost:3000 5 5
    node krikbuzz/checks/live.mjs https://your-host.example 50 30
    node krikbuzz/checks/live.mjs https://your-host.example 50 100

The checker expects the additional latestSeq and recordedAtMs fields in CONTRACT.md. It samples after all connections open, checks every contiguous integer, compares server write timestamp to receipt, reports the worst fan spread and inter-ball gap, disconnects one client, verifies REST catch-up and reconnects through two further events. Nonzero exit means investigate. At 2.4 seconds per ball the 100-ball sample takes about four minutes plus setup and replay.

Synchronize clocks and record estimated offset on runner and server. A negative delay, clock skew or overloaded runner can invalidate latency conclusions. Spread alone cannot prove delivery under one second. Compare server commit logs with receive times, include worst case and outlier count, and preserve raw results. The probe cannot detect a ball missing equally from the database and all clients, establish long-run reliability or validate every payload field. Supplement with the tests below. It is a practice harness built for our design, not the organizer's private test.

## Acceptance ledger

Have Codex copy this table to evidence/results.md and add pass, fail or unverified, commit, command and evidence path per row. Keep production writes to dedicated test accounts on authorized infrastructure. Use controlled local environments for clock, failure and restart tests.

| Check | Required observation |
|---|---|
| Contract | Every listed method, path and body works with raw HTTP or native WS. Verify strict since, zero, current cursor, malformed input and unknown match. |
| Roles | Normal signup cannot become admin. Login returns token and safe user. Missing, invalid and expired tokens rejected. Fan simulate forbidden, admin appends one. |
| Storage | Restart with users, predictions, chat and balls present. No seq reuse. Compare reducer with every prefix and two cycle transitions. |
| Cricket | Fixture from DESIGN, six legal balls plus extras, wicket, tenth wicket, chase ended by extra, tied result, zero-ball rates, player ties. |
| Realtime | Hosted 50 × 100 = 5,000 live receipts, zero lost, reordered, duplicate or above 1,000 ms. Check cadence with no clients too. |
| Replay | Drop after 41, resume with 41 while 44 and 45 race. Verify 42 onward, including cycle boundary. Disconnect again mid-replay. Compare complete payloads to DB. |
| Predictions | Over totals 0, 5, 6, 10, 11 and 18. Concurrent identical and conflicting requests, stale target, first extra, exactly-once settlement and live order across two users. |
| Chat | Five attempts in rolling 10 s, sixth 429, boundary expiry, parallel requests and reconnect. Abuse 422 and invisible. Allowed criticism visible. Different matches isolated. |
| Commentary | Inspect real provider logs without credentials. One line per seq, correct player and outcome. Delay model while 50 clients receive balls. Confirm bounded backlog and recovery. |
| Ask | Top scorer including ties, over total, target, last wicket, no data, unknown name, future result, injection, fake number, timeout and snapshot race. Verify answers against SQL. |
| UX | Phone portrait, tablet, desktop, keyboard, screen reader spot check, reduced motion, slow network, empty history, server errors and revoked session. |
| Bonuses | Offline reload and reconnect, real background wicket push once and unsubscribe, microphone denied and successful voice query. Label unsupported platforms. |
| Extras | Three grounded highlights at innings end. Two nodes share identical stream, chat and scores. Redis interruption and restart recover. |
| Release | Clean install, production build, database migration, HTTPS and WSS, no leaked secrets, fresh signup, linked repo permissions, quota and host awake through judging. |

## Demo choreography | 90 seconds

Prepare two windows with different users, a mobile viewport and the live URL. Rehearse at the actual simulator speed. Use a second clean browser for judging. Avoid depending on a random wicket.

- 0–12 s. “Both phones are watching the same live match.” Point to score, over chips and shared sequence. Predict the next available over early.
- 12–28 s. Take one browser context offline. Leave the other live, send a chat and show the prediction lock when its over starts. If using offline PWA, reload the disconnected tab.
- 28–43 s. Restore connectivity. Show the recovered count, open its deliveries and compare final scores. Explain the cursor in one sentence.
- 43–62 s. Ask “Who is the top scorer?” Show source balls and the as-of sequence. Ask “Who will win?” Show refusal. Point out independent commentary updates.
- 62–77 s. Show settled points and ranking if available. Show the moderation response using a separate test account. Use voice only on a verified browser.
- 77–90 s. Show the actual hosted probe result and one working bonus. State the largest remaining limitation. Keep a clearly labelled backup recording in case venue connectivity fails.

## Walkthrough answers to rehearse

**How does a reconnecting fan avoid gaps?** “I store the last contiguous sequence with the score. The hub starts buffering before it reads the durable high-water mark. It replays through that mark, discards duplicates, then drains buffered events in order. If an event is missing, the cursor stops until the database supplies it.” Draw the 41–46 example and open the race test.

**How do you prevent invented numbers?** “The model selects an allowed question and structured arguments. My server validates those arguments and computes facts at a fixed sequence. The final sentence gets its numbers from those facts. Unsupported requests are refused.” Show the tie case and the malicious 999 test. Explain that classification can still be wrong and show how ambiguity is handled.

**What breaks first at 100,000 fans?** “I would measure socket memory, file descriptors, network throughput, event-loop lag and send queues first. With an illustrative 1 KB event, 100,000 fans need about 100 MB per ball before overhead. At 2.4 seconds per ball that averages about 42 MB/s, but the one-second deadline requires about 100 MB/s during delivery. Chat bursts and reconnects add more. I’d serialize once, partition fan-out across hubs, bound slow clients, share recent history and stagger reconnects. PostgreSQL remains the replay authority.” Say explicitly what you measured. Fifty clients do not establish capacity for 100,000.

**Why does Redis alone not solve replay?** A disconnected subscriber can miss publications. Durable sequences and gap reconciliation close that hole. Show the Redis outage test if implemented.

**Can two tabs cheat?** Both prediction insertion and ball start serialize on the same match row. The unique key rejects a second fan entry for that over and settlement only updates pending rows. Show the concurrency test.

## Submission text template

“Krikbuzz Live is a mobile cricket match centre that keeps fans in sync through network drops. In the demo, disconnect one tab, let several deliveries pass and reconnect to inspect the recovered balls. Ask a score question to see the evidence behind the answer. The hosted test on [date, commit] measured [receipts], [missing], [worst delay] with [client count] clients. Verified extras include [features]. Known limitations are [limits].”

Replace every bracket with real evidence or remove the corresponding sentence. Include live link, repository, setup, test commands, architecture diagram, short video if requested and AI-use disclosure as applicable. Share any required evaluator credentials only via an approved private channel. Never include production admin secrets in public docs.
