import React, {useState} from 'react'
import type { Ball, PublicState } from './live'
import { Sheet } from './fan-bar'
import { Icon } from './match-display'

export function MatchTour({state,highlight,close,inspect,insights,predict,ask,report}:{
  state:PublicState;highlight?:Ball;close:()=>void;inspect:(b:Ball)=>void
  insights:()=>void;predict:()=>void;ask:()=>void;report:()=>void
}){
  // Freeze the opening moment so users can read the prompt before they choose it.
  const [moment]=useState(()=>highlight??state.balls.at(-1))
  const stops=[
    {icon:'flash',name:'Replay a moment',note:moment?'#'+moment.seq+' · '+moment.striker+' · '+moment.battingTeam+' '+moment.scoreAfter.runs+'/'+moment.scoreAfter.wickets:'Waiting for the first ball',go:moment?()=>inspect(moment):null},
    {icon:'live',name:'Read the run chase',note:'Move the slider to compare both innings ball by ball.',go:insights},
    {icon:'predict',name:'Make a prediction',note:'Choose an over total before its first delivery.',go:predict},
    {icon:'ask',name:'Ask about the score',note:'Try a question and check its source deliveries.',go:ask},
    {icon:'trophy',name:'See the last result',note:state.state.lastResult?.text??'Available when a match finishes.',go:state.state.lastResult?report:null}
  ]
  return <Sheet title="Match tour" close={close}>
    <p className="sheet-note">Choose a stop. The live match keeps moving.</p>
    <div className="tour-stops">{stops.map(stop=><button key={stop.name} disabled={!stop.go} onClick={()=>{close();stop.go?.()}}>
      <span className="tour-icon"><Icon name={stop.icon} size={21}/></span>
      <span><strong>{stop.name}</strong><small>{stop.note}</small></span>
      <Icon name="right" size={16}/>
    </button>)}</div>
    <p className="tour-tip">Lost connection? When play reconnects, open <strong>Back live</strong> to explore the deliveries you missed.</p>
  </Sheet>
}
