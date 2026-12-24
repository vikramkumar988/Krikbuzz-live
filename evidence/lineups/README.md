# Playing XIs and the sixth delivery

The original app runs at [localhost:58080](http://localhost:58080/). Choose **Players** for all 22 simulated players. Select a team at the top or a live player under the score to jump directly to their details. A player replay opens the most recent delivery in the available feed involving that striker or bowler.

## What changed on the dashboard

The server had scored the sixth ball correctly. The client selected the new over too soon. A completed strip now stays on screen until the next recorded delivery. A wide or a no-ball can start the next strip without consuming a legal slot. The main score and the prediction window advance immediately.

## Original app

On `b912e5a`, the [live check](live.txt) opened Edge at 390 px as a guest and compared 12 consecutive native WebSocket deliveries with the next displayed score, over, last marker and empty circles. The run covered sequences 54063–54074, including a two on #54064 and a dot on #54070. Both final balls appeared as completed overs. The longest interval from the event timestamp to the sampled browser frame was 315 ms. This is a short local browser sample.

The [lineup check](original.txt) compared the two lists with the simulator rosters at 320, 390, 768, 1024 and 1440 px. It checked three active players, direct player links, keyboard collapse, both themes and horizontal overflow. These are emulated viewport sizes in desktop Edge.

After the player wording change, the [second live comparison](final-live.txt) covered #54321–54332 on `04fd0b6`. The sixth balls at #54322 and #54329 both scored one and appeared on the dashboard. The maximum measured delay in this sample was 65 ms. The [guest lineup retest](final-original.txt) repeated all five widths. These two short samples are separate from earlier 50-client load testing.

## Controlled example

A test stream supplied five legal balls, a wide, a no-ball hit for four and a legal six. The expected total was 19. All eight markers fit on one line even at 320 px. The next wicket started over two with five empty circles. At 390 px a page reload restored all eight markers and no empty circles. The browser also checked the bowler's figures and replay. See the [controlled run](fixture.txt).

The following screenshots use that controlled match. The second over has started in the lineup examples.

| Dashboard | Players |
| --- | --- |
| [Desktop light mode](1440-light.png) | [Both XIs](1440-xi.png) |
| [Mobile light mode](390-light.png) | [Mobile team switcher](390-xi.png) |
| [Completed over at 320 px](320-light.png) | [Expanded bowler in dark mode](1440-dark-player.png) |

## Regression coverage

On `b912e5a`, [all 23 non-load checks](runs.json) passed with a disposable local PostgreSQL database, local Redis, two application instances and a local AI fixture. This used `EVAL_QUICK=1`, `PWA_REPEATS=3`, a local `EVAL_REDIS_BIN` and `node tools/evaluate-local.mjs`. Voice and push used fixtures. No public URL, physical devices or remote providers were tested in this run.

- [Scoring and recovery](domain-proof.txt), [browser flows](browser.txt), [presentation](presentation.txt) and [responsive interaction](responsive.txt)
- [Three offline reloads](pwa-update.txt), [reconnect](recovery-browser.txt) and [duplicate and reordered deliveries](delivery-fault-browser.txt)
- [Replay, charts and report](insights.txt)

The final wording change on `04fd0b6` included new player label and over-end reload assertions. The [production build](build.txt), [49 tests](unit.txt) and [oracle comparison](oracle.txt) passed again. The full 23-check run above predates this small change.

## Reproduce locally

Use the repository's local development dependencies. The guest commands expect the original app to be running with the latest frontend and the simulator active. Use separate output folders for the controlled and live runs.

```powershell
npm.cmd run build
npm.cmd test
node tools/check-oracle.mjs
$env:EVAL_SCREENSHOT_DIR='.local/xi-fixture'
node tools/lineup-browser-check.mjs
$env:EVAL_SCREENSHOT_DIR='.local/xi-original'
node tools/lineup-browser-check.mjs --original
node tools/live-ui-check.mjs
```
