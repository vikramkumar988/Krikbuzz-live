import React, { useEffect, useMemo, useState } from 'react'
import { api, factualLine, label, type Ball, type PublicState } from './live'
import { boundary, oversOf, partnership, playersOf, totals } from '../../../packages/cricket/insights'
import { overs, type Innings } from '../../../packages/cricket/engine'
import { chip, Icon } from './match-display'

type Inspect=(ball:Ball)=>void
const deliveries=(s?:Innings|null)=>s?Object.values(s.overEvents).reduce((a,v)=>a+v,0):0
const score=(b:Ball)=>b.battingTeam+' '+b.scoreAfter.runs+'/'+b.scoreAfter.wickets
const rate=(n:number|null)=>n==null?'—':n.toFixed(2)
const position=(b:Ball)=>b.scoreAfter.legal

// A snapshot can begin partway through an innings. Only request the missing
// prefix of the selected match, stopping at the pinned boundary.
function useCycle(state:PublicState,previous:boolean){
  const match=state.state, result=match.lastResult
  const cycle=previous&&result?result.cycleId:match.cycleId
  const currentSize=deliveries(match.first)+deliveries(match.current)
  const count=previous&&result?deliveries(result.first)+deliveries(result.innings):currentSize
  const end=state.latestSeq-(previous?currentSize:0), start=end-count+1
  const local=useMemo(()=>state.balls.filter(b=>b.cycleId===cycle&&b.seq>=start&&b.seq<=end),[state.balls,cycle,start,end])
  const through=(local[0]?.seq??end+1)-1
  const [prefix,setPrefix]=useState<Ball[]>([]), [failed,setFailed]=useState(false),[retry,setRetry]=useState(0)
  useEffect(()=>{
    setFailed(false)
    if(through<start)return
    let active=true
    async function load(){
      const list:Ball[]=[]
      let cursor=start-1
      while(active&&cursor<through){
        const {balls}=await api<{balls:Ball[]}>('/matches/demo/history?since='+cursor+'&limit='+Math.min(200,through-cursor))
        if(!balls.length)throw Error()
        for(const b of balls){
          if(b.cycleId!==cycle||b.seq!==cursor+1||b.seq>through)throw Error()
          list.push(b);cursor++
        }
      }
      if(active)setPrefix(list)
    }
    void load().catch(()=>{if(active)setFailed(true)})
    return ()=>{active=false}
  },[cycle,start,through,retry])
  const rows=useMemo(()=>[...prefix.filter(b=>b.cycleId===cycle&&b.seq>=start&&b.seq<=through),...local],[cycle,start,through,prefix,local])
  const full=rows.length===count&&rows.every((b,i)=>b.seq===start+i)
  return {rows,cycle,full,failed,retry:()=>setRetry(n=>n+1)}
}

function Curve({rows,inspect}:{rows:Ball[];inspect:Inspect}){
  const innings=[1,2].map(n=>rows.filter(b=>b.innings===n))
  const [selection,select]=useState<number|null>(null)
  const current=rows.find(b=>b.seq===selection)??rows.at(-1)!
  const series=innings[current.innings-1]
  const max=Math.max(20,Math.ceil(Math.max(...rows.map(b=>b.scoreAfter.runs))/20)*20)
  const x=(n:number)=>36+468*n/30,y=(n:number)=>181-164*n/max
  const width=524
  const selectedX=x(position(current))
  const [hover,setHover]=useState<number|null>(null)
  const tip=rows.find(b=>b.seq===hover)
  function nearest(event:React.MouseEvent<SVGSVGElement>){
    const rect=event.currentTarget.getBoundingClientRect()
    const px=width*(event.clientX-rect.left)/rect.width,py=211*(event.clientY-rect.top)/rect.height
    const distance=(b:Ball)=>Math.hypot(x(position(b))-px,y(b.scoreAfter.runs)-py)
    return rows.reduce((a,b)=>distance(b)<distance(a)?b:a).seq
  }
  const compare=innings[2-current.innings].find(b=>b.scoreAfter.legal===current.scoreAfter.legal&&!b.extras.noBall&&!b.extras.wide)
  return <div className="curve">
    <div className="series" role="group" aria-label="Inspect innings">
      {innings.map((events,i)=>events.length?<button key={i} className={'team-'+i} aria-pressed={current.innings===i+1} onClick={()=>select(events.at(-1)!.seq)}>
        <i/>{score(events.at(-1)!)} <small>{events.at(-1)!.scoreAfter.overs} ov</small>
      </button>:null)}
    </div>
    <svg className="graph" viewBox={'0 0 '+width+' 211'} role="img" aria-label="Cumulative runs by legal ball. Use the innings buttons and slider to select any delivery."
      onMouseMove={event=>setHover(nearest(event))} onMouseLeave={()=>setHover(null)}
      onClick={event=>{select(nearest(event));setHover(null)}}>
      {[0,1,2,3,4].map(tick=><g key={tick}>
        <line x1="36" y1={y(max*tick/4)} x2="504" y2={y(max*tick/4)} stroke="var(--line)" strokeDasharray="4 4"/>
        <text x="26" y={y(max*tick/4)+5} textAnchor="end">{max*tick/4}</text>
      </g>)}
      {[0,1,2,3,4,5].map(n=><text key={n} x={x(n*6)} y="204" textAnchor="middle">{n} ov</text>)}
      <line x1={selectedX} y1="12" x2={selectedX} y2="181" stroke="var(--muted)" strokeDasharray="3 4"/>
      {innings.map((events,i)=><g key={i} className={'team-'+i}>
        <path d={'M36 181 '+events.map(b=>'L'+x(position(b))+' '+y(b.scoreAfter.runs)).join(' ')} stroke="currentColor" fill="none" strokeWidth="3.2" strokeLinejoin="round" strokeDasharray={i?'8 3':undefined}/>
        {events.filter(b=>b.wicket||boundary(b)).map(b=><g key={b.seq} transform={'translate('+x(position(b))+' '+y(b.scoreAfter.runs)+')'}>
          {b.wicket?<path d="M-5 -5L5 5 M-5 5L5 -5" strokeWidth="4" stroke="var(--red)"/>:<circle r="4" fill="var(--white)" stroke="currentColor" strokeWidth="2.5"/>}
        </g>)}
      </g>)}
      <circle className="selected-mark" key={current.seq} cx={selectedX} cy={y(current.scoreAfter.runs)} r="7" fill="var(--ink)" stroke="var(--white)" strokeWidth="2.5"/>
      {tip&&<g className="graph-tip" aria-hidden="true">
        <circle cx={x(position(tip))} cy={y(tip.scoreAfter.runs)} r={7} fill="var(--white)" stroke="var(--accent)" strokeWidth={3}/>
        <g transform={'translate('+Math.max(0,Math.min(338,x(position(tip))-93))+' '+(y(tip.scoreAfter.runs)<55?y(tip.scoreAfter.runs)+13:y(tip.scoreAfter.runs)-47)+')'}>
          <rect width="186" height="34" rx="7" fill="var(--ink)"/>
          <text x="93" y="23" textAnchor="middle">{score(tip)} · {tip.scoreAfter.overs} ov</text>
        </g>
      </g>}
    </svg>
    <div className="graph-key"><span>○ Boundary</span><span>× Wicket</span><span>● Selected</span></div>
    <input className="scrub" type="range" aria-label="Select delivery" min="0" max={series.length-1} value={series.indexOf(current)}
      aria-valuetext={'Delivery '+current.seq+' · '+score(current)+' · '+factualLine(current)} onChange={e=>select(series[Number(e.target.value)].seq)}/>
    <button className="graph-event" onClick={()=>inspect(current)}>
      <span className={chip(current)}>{label(current)}</span>
      <span><small>#{current.seq} · {score(current)} · {current.scoreAfter.overs} ov</small><strong>{factualLine(current)}</strong>
        {compare&&<small>{score(compare)} at {compare.scoreAfter.overs} ov</small>}</span>
      <span>Replay <Icon name="right" size={15}/></span>
    </button>
    {selection!==null&&<button className="text-button" onClick={()=>select(null)}>Follow latest delivery</button>}
  </div>
}

function Profile({rows,inspect}:{rows:Ball[];inspect:Inspect}){
  const players=playersOf(rows)
  const [selected,setSelected]=useState(players[0].name)
  const player=players.find(p=>p.name===selected)??players[0]
  const {bat,batting,bowling,face,spell}={...player,face:player.faced,spell:player.bowled}
  const batStats=[['Runs',bat],['Legal balls',batting.balls],['Strike rate',rate(player.strikeRate)],['Fours',batting.fours],['Sixes',batting.sixes],['Dots',batting.dots]]
  const bowlStats=[['Overs',overs(bowling.balls)],['Runs',bowling.total],['Wickets',bowling.wickets],['Economy',rate(player.economy)],['Extras',bowling.extras],['Dots',bowling.dots]]
  return <section className="profile">
    <label htmlFor="profile-player">Player statistics</label>
    <select id="profile-player" value={player.name} onChange={e=>setSelected(e.target.value)}>{players.map(p=><option key={p.name}>{p.name}</option>)}</select>
    {[face,spell].map((events,i)=>events.length?<div key={i}>
      <h4>{i?'Bowling':batting.wickets?'Batting · Out':'Batting · Not out'}</h4>
      <dl>{(i?bowlStats:batStats).map(([key,v])=><div key={key}><dt>{key}</dt><dd>{v}</dd></div>)}</dl>
      <div className="profile-balls">{events.map(b=><button key={b.seq} className={chip(b)} aria-label={'Inspect #'+b.seq+', '+factualLine(b)} onClick={()=>inspect(b)}>{label(b)}</button>)}</div>
    </div>:null)}
    {!face.length&&!spell.length&&<p className="subtext">No deliveries faced or bowled yet.</p>}
  </section>
}

function Report({rows,result,inspect,share}:{rows:Ball[];result:string;inspect:Inspect;share:(b:Ball)=>void}){
  const overs=oversOf(rows)
  const high=Math.max(...overs.map(o=>o.total))
  const best=overs.filter(o=>o.total===high)
  const players=playersOf(rows)
  const top=Math.max(...players.map(p=>p.bat)), wickets=Math.max(...players.map(p=>p.bowling.wickets))
  const leaders=players.filter(p=>p.bat===top&&p.faced.length).map(p=>p.name).join(' & ')
  const bowlers=players.filter(p=>p.bowling.wickets===wickets).map(p=>p.name).join(' & ')
  const last=rows.at(-1)!
  const shots=[rows.find(b=>b.wicket),best[0]?.events.find(b=>boundary(b))??best[0]?.end,last]
  const moments=rows.filter(b=>shots.includes(b))
  return <article className="report">
    <div className="report-kicker"><Icon name="trophy" size={19}/> Match {last.cycleId} · Final report <span>Simulated T5</span></div>
    <h3>{result}</h3>
    <div className="report-scores">
    {[1,2].map(i=>{
      const balls=rows.filter(b=>b.innings===i), end=balls.at(-1)!
      const s=totals(balls)
      return <div key={i}><b>{score(end)}</b> <small>{end.scoreAfter.overs} ov</small>
        <span>{s.fours} fours · {s.sixes} sixes · {s.extras} extras</span></div>
    })}</div>
    <dl className="report-stats">
      <div><dt>Top score</dt><dd>{leaders} ({top})</dd></div>
      <div><dt>Most wickets</dt><dd>{wickets?bowlers+' ('+wickets+')':'No wickets fell.'}</dd></div>
      <div><dt>Most runs in an over</dt><dd>{high} by {best.map(g=>g.end.battingTeam+' in over '+g.end.over).join(', ')}</dd></div>
    </dl>
    <button className="report-share" onClick={()=>share(last)}><Icon name="share" size={16}/>Share result</button>
    <h4>Key deliveries</h4>
    {moments.map(b=><button key={b.seq} className="report-event" onClick={()=>inspect(b)}><span className={chip(b)}>{label(b)}</span><span>#{b.seq} · {factualLine(b)}</span><Icon name="right" size={16}/></button>)}
  </article>
}

export function Analysis({state,inspect,previous,setPrevious,jump,share}:{share:(ball:Ball)=>void;state:PublicState;inspect:Inspect;previous:boolean;setPrevious:(v:boolean)=>void;jump:(seq:number,asOf:number)=>Promise<void>}){
  const {rows,cycle,full,failed,retry}=useCycle(state,previous)
  const last=state.state.lastResult
  const stand=partnership(rows)
  const closed=oversOf(rows).filter(o=>o.closed).sort((a,b)=>b.total-a.total)[0]
  const now=state.score, left=state.limit-now.legal
  const [number,setNumber]=useState('')
  return <section className="analysis">
    <div className="analysis-head"><h2>Match insights</h2>
      <div className="filters">{last&&<>
        <button aria-pressed={!previous} onClick={()=>setPrevious(false)}>This match</button>
        <button aria-pressed={previous} onClick={()=>setPrevious(true)}>Last report</button>
      </>}</div>
    </div>
    {!full?<p role="status">{failed?'Some deliveries are unavailable.':'Loading match history…'} {failed&&<button className="text-button" onClick={retry}>Retry</button>}</p>:
      !stand?<p className="subtext">Waiting for the first delivery.</p>:<>
        {previous&&last&&<Report share={share} rows={rows} result={last.text} inspect={inspect}/>}
        <div className="insights-heading"><h3>Momentum</h3><span>Match {cycle} · Runs by over</span></div>
        <Curve key={'curve-'+cycle} rows={rows} inspect={inspect}/>
        <div className="snap-facts">
          <div><small>{stand.end.wicket?'Stand ended':stand.end.inningsDone?'Final stand':'Partnership'}</small><b>{stand.total} <small>off {stand.balls} legal</small></b><span>{stand.end.striker} &amp; {stand.end.nonStriker}</span></div>
          <div><small>Best closed over</small><b>{closed?closed.total+' runs':'—'}</b>{closed&&<button className="text-button" onClick={()=>inspect(closed.end)}>{closed.end.battingTeam} · Over {closed.end.over}</button>}</div>
          {!previous&&<div><small>Current rate</small><b>{rate(now.crr)}</b><span>{state.target&&left?'Required '+rate(6*(state.target-now.runs)/left):'Runs per over'}</span></div>}
        </div>
        <Profile key={'profile-'+cycle} rows={rows} inspect={inspect}/>
      </>}
    <form className="jump" onSubmit={e=>{e.preventDefault();void jump(Number(number),state.latestSeq)}}>
      <label htmlFor="delivery-number">Jump to a recorded delivery</label>
      <div><input id="delivery-number" inputMode="numeric" type="number" required min="1" max={state.latestSeq} value={number} placeholder={'1 – '+state.latestSeq} onChange={e=>setNumber(e.target.value)}/>
        <button className="outline-button" disabled={!number}>Inspect ball</button></div>
    </form>
  </section>
}
