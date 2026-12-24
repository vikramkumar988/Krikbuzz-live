import React, { useMemo, useState } from 'react'
import { useCycle } from './use-cycle'
import { milestones } from './match-extras'
import type { Ball, PublicState } from './live'

export function Timeline({state,inspect}:{state:PublicState;inspect:(b:Ball)=>void}){
  const [previous,showPrevious]=useState(false)
  const {rows,cycle,full,failed,retry}=useCycle(state,previous)
  const result=previous?state.state.lastResult?.text:undefined
  const marks=useMemo(()=>full?milestones(rows,result):[],[rows,result,full])
  return <section className="timeline" aria-label="Match timeline">
    <div className="timeline-head"><h3>Match {cycle}</h3>
      {state.state.lastResult&&<div className="switch-seven" role="group" aria-label="Timeline match">
        <button aria-pressed={!previous} onClick={()=>showPrevious(false)}>Current</button>
        <button aria-pressed={previous} onClick={()=>showPrevious(true)}>Previous</button>
      </div>}
    </div>
    {!full?<p role="status">{failed?'Match history unavailable.':'Loading match history…'} {failed&&<button className="text-button" onClick={retry}>Retry</button>}</p>:
      !marks.length?<p>Waiting for the first delivery.</p>:<>
        <p>In order of play · Select a marker to replay that delivery.</p>
        <ol>{marks.map(({ball:b,labels,kind})=><li key={b.seq} className={'mark-'+kind}>
          <button data-seq={b.seq} onClick={()=>inspect(b)}>
            <span className="time-over">{b.scoreAfter.overs}<small>Inn {b.innings}</small></span>
            <span className="time-dot" aria-hidden="true"/>
            <span className="time-copy">{labels.map(text=><strong key={text}>{text}</strong>)}
              <small>{b.battingTeam} {b.scoreAfter.runs}/{b.scoreAfter.wickets} · #{b.seq}</small>
            </span>
            <span aria-hidden="true">→</span>
          </button>
        </li>)}</ol>
      </>}
  </section>
}
