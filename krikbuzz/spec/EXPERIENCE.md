# Product design • One match, two moments

A cricket fan should see the score before encountering a form, menu or tutorial. Use original fictional teams, e.g. Kashi Kites and Howrah Hawks. Label the simulated five-over format clearly. Use a restrained sports editorial style. No copied logos, sign-in wall, dashboard of equal-sized boxes or fake popularity.

## The signature interaction

A phone last applied seq 80. Laptop continues. On reconnect, buffer first and pin durable H=85. Recover balls 81–85. Ball 86 arrives during replay. The live score ends at 86. The recap still covers 81–85. Keep this range immutable even if the fan reads it a minute later. Introduce a separate replay-complete control message with H, or equivalent metadata, without changing the ball contract. If the network drops again during recovery keep the original unread start, resume at the contiguous cursor and dedupe. Never claim missed balls on first visit.

Use this isolated fixture. Start at 63/2 after 3.4 overs, no free hit, batting first. Resume with these deliveries.

| seq | Outcome | Score | Overs |
|---:|---|---|---|
| 81 | wide | 64/2 | 3.4 |
| 82 | four | 68/2 | 3.5 |
| 83 | wicket | 68/3 | 4.0 |
| 84 | single | 69/3 | 4.1 |
| 85 | six | 75/3 | 4.2 |
| 86 | two | 77/3 | 4.3 |

The collapsed card says “Back live · 5 deliveries · 12 runs · 1 wicket”. Tap to expand the five chips. Tap the wicket to inspect #83 and its score before and after. Ask “What changed while I was away?” The answer must say 12 runs, one wicket and four legal balls, with sources #81–85. An optional follow-up “How many came from boundaries?” returns 10. The live header can keep changing. A historical view must display “As of #85” and “Return to live”. Never submit a prediction from historical context. If the range crosses innings or cycles, show separate totals from deliveries and a result marker. Do not subtract score snapshots across a reset.

Persist only public match data for offline recovery. Render the score and recovered range atomically. On very long absences process history in bounded chunks, show progress, virtualize old rows and keep the complete range accessible. Avoid hundreds of announcements, toasts or animations. Test the reconnect view during offline reload, browser resume and tab duplication.

## Screen specifications

Use a deep navy score panel (#0B172A), warm paper surface (#F7F8F5), dark ink text, lime live accent (#C6F65A with dark text) and accessible red wicket text. Test contrast in rendered states. Use an original feather or seam mark, locally available sans type, tabular digits, 8 px spacing rhythm, consistent icon weights and calm transitions. Aim for 44 px touch targets. No color-only meaning. Keep layout stable when a score grows from 99 to 100.

| Screen | What is visible and what works |
|---|---|
| Live | Compact brand and connection state, team abbreviations, score and wickets, overs, chasing equation or CRR, striker and non-striker, current bowler, over chips and latest call. One obvious prediction action. Follow with feed and scorecard toggle. |
| Scorecard | Innings selector, batters, runs, balls, boundaries, strike rate, extras and total. Bowling figures if validated. Over totals form a small selectable chart with text equivalents. Selecting an over filters deliveries and reveals prediction points. |
| Predict | A server-derived target label, three exact buckets, one clear commit action, pending/accepted/locked/void/settled states. Show personal points and adjacent-bucket explanation, rank and tie policy. No timing guesses. |
| Chat | Match-scoped timeline, draft preservation, safe text, reconnect catch-up, blocked feedback and countdown based on server retry delay. No optimistic publication before approval. |
| Ask | Starter chips, microphone and typed input, editable transcript, scoped answer, as-of sequence and tappable evidence drawer. Graceful refusal and a supported follow-up. Stop recording on cancel or navigation. |
| Auth | Preserve the return action and draft through login. Revalidate the prediction target. Never silently submit an expired choice. |
| End of innings | Pin result and three grounded highlights without covering the next innings. Link each to the underlying event. |
| Admin | Server-protected operational page. Separate historical test reports from current metrics. Show unknown metrics as unavailable. No public reset, admin password or synthetic counters. |

At 360–430 px use sticky summary and bottom navigation with safe-area padding. At 768 px preserve reading order. At 1280–1440 px use a centered wide match column and a secondary interactive column with a shared score header. Test keyboard, zoom, screen reader, reduced motion, high text scaling, virtual keyboard and a 320 px viewport. On each route implement first load, empty, slow network, offline, error, retry, expired session and restored states where applicable.

## Scope decisions

After every organizer feature works, prioritize a linked over chart and the recovery experience. A Hindi or Hinglish Ask variant can share the same verified facts if tested. Never invent wagon-wheel coordinates, confidence scores or win odds. Keep service health off the fan’s home screen. Every visual must help answer a cricket question or perform a fan action.
