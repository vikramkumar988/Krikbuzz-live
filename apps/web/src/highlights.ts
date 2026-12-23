import { ballRuns, type Ball, type PublicState } from './live'

export type Highlight = {
  ball: Ball
  kind: 'result' | 'innings' | 'wicket' | 'six' | 'four' | 'milestone'
  title: string
  headline: string
}
type Snapshot = Pick<PublicState, 'balls' | 'state' | 'latestSeq'>

// Use the same window as a fresh snapshot. A replay, a tab reload and a
// long-lived connection must tell the same story at the same cursor.
export const highlightWindow = 60
export function matchHighlights({balls, state, latestSeq}: Snapshot): Highlight[] {
  const stories: Highlight[] = []
  for (const ball of balls) {
    if (ball.seq <= latestSeq - highlightWindow || ball.seq > latestSeq) continue
    const { inningsDone, innings, scoreAfter:score, battingTeam:team, striker, bowler, extras, batRuns } = ball
    const total = team+' '+score.runs+'/'+score.wickets
    const milestone = Math.floor(score.runs / 50) * 50
    if (inningsDone && innings === 2) {
      const final = state.lastResult
      const headline = final?.cycleId === ball.cycleId ? final.text : total+' at the close of the chase'
      stories.push({ball, kind:'result', title:'Result', headline})
    } else if (inningsDone) {
      stories.push({ball, kind:'innings', title:'Innings break', headline:ball.bowlingTeam+' need '+(score.runs+1)+' to win'})
    } else if (ball.wicket) {
      stories.push({ball, kind:'wicket', title:'Wicket', headline:bowler+' dismisses '+striker})
    } else if (batRuns === 6 || batRuns === 4) {
      const six = batRuns === 6
      const headline = striker + (six?' hits a six':' finds the boundary for four') +
        (extras.noBall?' off a no-ball':' off '+bowler)
      stories.push({ball, kind:six?'six':'four', title:six?'Six':'Four', headline})
    } else if (milestone && score.runs-ballRuns(ball) < milestone) {
      stories.push({ball, kind:'milestone', title:'Milestone', headline:team+' bring up '+milestone+' runs'})
    }
  }
  return stories.reverse()
}
