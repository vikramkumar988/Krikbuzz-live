import React, { useMemo, useState } from 'react'
import { liveStand, overComparison } from './match-extras'
import { factualLine, label, type Ball, type PublicState } from './live'
import type { deliveryStrip } from './match-view'

export function ScoreExtras({state:s,strip,inspect}:{state:PublicState;strip:ReturnType<typeof deliveryStrip>;inspect:(b:Ball)=>void}){
  const [panel,show]=useState<'pair'|'compare'|null>(null)
  const stand=useMemo(()=>liveStand(s),[s.state,s.balls])
  const previous=overComparison(s.balls,strip)
  const same=previous?.delta??0
  return <div className="score-extras">
    <div className="extra-actions">
      <button aria-expanded={panel==='pair'} onClick={()=>show(panel==='pair'?null:'pair')}>
        <span>Partnership</span>
        {stand?<><b>{stand.runs} ({stand.balls})</b>
          <span className="stand-meter" aria-hidden="true" key={s.cycleId+'-'+s.innings+'-'+s.score.wickets}>
            {[...stand.players.map(p=>p.runs),stand.extras].map((v,i)=><i key={i} style={{width:100*v/(stand.runs||1)+'%'}}/>)}
          </span></>:<b>—</b>}
      </button>
      <button aria-expanded={panel==='compare'} onClick={()=>show(panel==='compare'?null:'compare')}>
        <span>Previous over</span>{previous&&<b>{previous.prior.total}</b>}
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path stroke="currentColor" strokeWidth="2" fill="none" d="m3 6 5 5 5-5"/></svg>
      </button>
    </div>
    {panel==='pair'&&<div className="stand-details">
      {stand?<>{stand.players.map(p=><span key={p.name}>{p.name}<b>{p.runs} ({p.balls})</b></span>)}
        <span>Extras<b>{stand.extras}</b></span>
        <small>{s.battingTeam} · {stand.runs} runs off {stand.balls} legal balls</small>
      </>:<small>The start of this partnership is outside the saved deliveries.</small>}
    </div>}
    {panel==='compare'&&<div className="over-compare">
      {!previous?<small>{strip.over===1?'Comparison starts in over 2 of this innings.':'Previous over unavailable in the saved deliveries.'}</small>:<>
        <div><b>Over {strip.over-1}</b>
          <div className="compare-balls">{previous.previous.map(b=><button key={b.seq} title={factualLine(b)}
            aria-label={'Previous over delivery '+b.seq+' · '+factualLine(b)} onClick={()=>inspect(b)}
            className={b.wicket?'fall':b.batRuns>=4?'big':''}>{label(b)}</button>)}</div>
          <span>{previous.prior.total} runs · {previous.prior.wickets} wkts</span></div>
        <small>{strip.closedTeam??s.battingTeam} · {previous.current.balls?
          'After '+previous.current.balls+' legal '+(previous.current.balls===1?'ball':'balls')+' · '+previous.current.total+' vs '+previous.atSameBall+
          (same?' ('+(same>0?'+':'')+same+')':' (level)'):
          'Waiting for the first legal ball of over '+strip.over}</small>
      </>}
    </div>}
  </div>
}
