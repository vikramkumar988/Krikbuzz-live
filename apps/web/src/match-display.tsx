import React, { useEffect, useRef, useState } from 'react'
import { type Ball, type PublicState, factualLine, label } from './live'
import { type Highlight, highlightWindow } from './highlights'
import { bowlerIndex, overs } from '../../../packages/cricket/engine'

import { Timeline } from './timeline'
import { ScoreExtras } from './score-extras'
import { deliveryStrip } from './match-view'

const icons:Record<string,React.ReactNode> = {
  players:<><circle cx="9" cy="8" r="3.4"/><path d="M2 20v-2c0-5 14-5 14 0v2m0-15a3.4 3.4 0 0 1 0 6.5m2 3c2 0 4 1.5 4 3.5v2"/></>,
  trend:<path d="M3 3v17h18M6 15l5-6 4 3 6-8"/>,
  share:<><path d="M12 15V3m-5 5 5-5 5 5M4 12v8h16v-8"/></>,
  tour:<><circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/></>,
  download:<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>,
  expand:<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>,
  collapse:<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>,
  moon:<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>,
  sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>,
  trophy:<path d="M7 4h10v6a5 5 0 0 1-10 0V4Zm0 2H3c0 5 1 6 4 6m10-6h4q0 6-4 6m-5 3v5m-4 1h8"/>,
  flash:<path fill="currentColor" strokeWidth="1.2" d="M14 2 4 14h7l-1 8 10-13h-7z"/>,
  ball:<><circle cx="12" cy="12" r="9"/><path d="M4 9q8 2 11 11M9 4q2 8 11 11"/></>,
  bat:<path d="M16.5 4.5 19 7l-3.5 3.5 1 1L7 21l-4-4 9.5-9.5 1 1 3-3ZM18 6l3-3"/>,
  right:<path d="m9 5 7 7-7 7"/>,
  stadium:<><path d="M3 9v9c3 3 15 3 18 0V9M6 7V2l4 2-4 1M18 7V2l4 2-4 1M8 20v-4h8v4"/><ellipse cx="12" cy="9" rx="9" ry="3"/></>,
  live:<><path d="M3 12h4l3-8 4 16 3-8h4"/></>,
  predict:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  chat:<path d="M20 11a8 8 0 0 1-8 8H5l1-4a8 8 0 1 1 14-4Z"/>,
  ask:<><path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/></>,
  arrow:<><path d="M5 12h14m-6-6 6 6-6 6"/></>,
  chevron:<path d="m7 10 5 5 5-5"/>,
  user:<><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/></>,
  mic:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8"/></>,
  bell:<><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zm5 3h4"/></>,
  chart:<><path d="M4 20h17M7 17v-6m5 6V5m5 12V9"/></>,
}
export function Icon({name,size=20}:{name:string;size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}
export function Mark() {
  return <img className="mark" src="/icon.svg" alt=""/>
}
export function ThemeSwitch() {
  const [dark,setDark]=useState(document.documentElement.dataset.theme==='dark')
  useEffect(()=>{
    const preference=matchMedia('(prefers-color-scheme: dark)')
    const sync=()=>{
      let saved
      try { saved=localStorage.getItem('krikbuzz-theme') } catch {}
      setDark(saved==='dark'||(saved!=='light'&&preference.matches))
    }
    const storage=(e:StorageEvent)=>{if(!e.key||e.key==='krikbuzz-theme')sync()}
    window.addEventListener('storage',storage)
    preference.addEventListener('change',sync)
    return ()=>{window.removeEventListener('storage',storage);preference.removeEventListener('change',sync)}
  },[])
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?'dark':'light'
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content=dark?'#101b2c':'#0b353c'
  },[dark])
  const action='Switch to '+(dark?'light':'dark')+' mode'
  return <button className="theme-switch" aria-label={action} title={action} onClick={()=>{
    try { localStorage.setItem('krikbuzz-theme',dark?'light':'dark') } catch {}
    setDark(!dark)
  }}><Icon name={dark?'sun':'moon'}/></button>
}
export function TeamBadge({short}:{short:string}) {
  return <span className="team-badge" aria-hidden="true">
    {short==='KAS'?<svg viewBox="0 0 44 48"><path fill="#113a45" d="M22 1 42 8l-3 22-17 17L5 30 2 8z"/><path fill="#44e1bc" d="m22 4 17 6-3 19-14 14L8 29 5 10z"/><path fill="#123347" d="M22 6 7 12l3 15 12 13 12-13 3-15Z"/><path fill="#c6f65a" d="M9 20 32 10 24 30 22 20Z"/><path fill="#45edc2" d="m11 22 9 1 2 9-4-4-7 2 5-5z"/></svg>:
    <svg viewBox="0 0 44 48"><path fill="#42243a" d="M22 1 42 8l-3 22-17 17L5 30 2 8z"/><path fill="#ffb642" d="m22 4 17 6-3 19-14 14L8 29 5 10z"/><path fill="#48263a" d="M22 6 7 12l3 15 12 13 12-13 3-15Z"/><path fill="#ffb54a" d="m7 12 23 4 6 8-7-1-8 11-8-11 7 1-9-7 14 3z"/><path fill="#fff5c5" d="m13 11 17 5 6 8-8-4 2-2z"/></svg>}
  </span>
}
export function chip(b:Ball) { return 'chip '+(b.wicket?'wicket':b.batRuns>=4?'boundary':b.extras.wide||b.extras.noBall?'extra':'') }

export function ScorePanel({state:s,status,onPredict,audio,effect,fresh,openPlayers,inspect}:{openPlayers:(team:string,player:string)=>void;inspect:(b:Ball)=>void;effect:React.ReactNode;fresh:number|null;state:PublicState;status:string;onPredict:()=>void;audio:React.ReactNode}) {
  const team=s.teams.find(t=>t.short===s.battingTeam)!
  const last=s.balls.at(-1), current=s.state.current
  const strip=deliveryStrip(s)
  const bowling=current.bowlers[bowlerIndex(current.legal)]
  const needed=Math.max(0,(s.target??0)-s.score.runs)
  const remaining=s.limit-s.score.legal
  const isLive=status==='Live'
  return <section className={'score-panel team-'+s.battingTeam} aria-label="Live scoreboard">
    <div className="score-hero">
      <div className="score-top"><span className={'live-pill'+(isLive?'':' stale')}><i/>{isLive?'LIVE SCORE':'LAST SCORE'}</span>
        <span>{s.innings===1?'1st':'2nd'} innings</span><span className="mini-format">Simulated T5</span>
        {s.over===5&&<b className="last-over">Final over · {remaining} {remaining===1?'ball':'balls'}</b>}
        {current.freeHit&&<b className="free-hit">Free hit</b>}
      </div>
      <div className="team-line"><TeamBadge short={team.short}/>{team.name} <span>vs {s.bowlingTeam}</span></div>
      <div className="score-line"><div key={s.cycleId+'-'+s.innings+'-'+s.score.runs+'-'+s.score.wickets} className={'score-number'+(fresh===s.latestSeq&&isLive?' rolling':'')} aria-label={s.score.runs+' runs, '+s.score.wickets+' wickets'}>{s.score.runs}<span>/</span>{s.score.wickets}</div>
        <div className="score-unit"><strong>{s.score.overs}</strong> / 5 ov</div></div>
      <div className="metrics"><span>CRR <b>{s.score.crr?.toFixed(2)??'—'}</b></span>
        {s.target!==null&&<><span>Target <b>{s.target}</b></span><span>RRR <b>{remaining?(needed*6/remaining).toFixed(2):'—'}</b></span></>}
        {s.target===null&&<span>{remaining} balls left</span>}
      </div>
      {s.target!==null&&<div className="chase-line">Need {needed} from {remaining} {remaining===1?'ball':'balls'}</div>}
      {effect}
      {status==='Offline'&&<div className="stale-time">Offline · Last delivery {last?new Date(last.recordedAtMs).toLocaleString():'unavailable'}</div>}
    </div>
    <div className="innings-track" aria-hidden="true"><i style={{width:(100*s.score.legal/s.limit)+'%'}}/></div>
    <div className="players">
      {[current.striker,current.nonStriker].map((i,n)=>{
        const p=current.batters[i]
        return <div key={n}><small>{n?'Non-striker':'Striker'}</small><strong>{!n&&<Icon name="bat" size={16}/>}<button className="player-link" onClick={()=>openPlayers(s.battingTeam,n?s.nonStriker:s.striker)}>{n?s.nonStriker:s.striker}</button></strong><b>{p.runs} <span>({p.balls})</span></b></div>
      })}
      <div><small>Bowler</small><strong><Icon name="ball" size={15}/><button className="player-link" onClick={()=>openPlayers(s.bowlingTeam,s.bowler)}>{s.bowler}</button></strong><b>{bowling.wickets}/{bowling.runs} <span>({overs(bowling.legal)})</span></b></div>
    </div>
    <div className="score-bottom">
      <div className={'over-heading'+(strip.complete?' complete':'')}>
        <b>Over {strip.over}{strip.complete&&<small>{strip.closedTeam?strip.closedTeam+' · End':'Complete'}</small>}</b>
        <div className="chips dark" role="group" aria-label={'Over '+strip.over+' deliveries'}>
          {strip.truncated&&<span title="Earlier deliveries in the scorecard">…</span>}
          {strip.events.map(b=><button key={b.seq} className={chip(b)} data-seq={b.seq} onClick={()=>inspect(b)}
            aria-label={'Replay delivery '+b.seq+' · '+factualLine(b)} title={factualLine(b)}>{label(b)}</button>)}
          {Array.from({length:strip.remaining},(_,i)=><i key={'next'+i} className="remaining" aria-hidden="true"/>)}
        </div>
        <span>{strip.runs} {strip.runs===1?'run':'runs'}</span>
      </div>
      <div className="commentary-row"><div className="latest-call"><Icon name="live" size={17}/>{last?<><span>Last ball</span> {last.cycleId!==s.cycleId||last.innings!==s.innings?'Previous innings · ':''}{s.lines[last.seq]||factualLine(last)}</>:'Waiting for the first delivery'}</div>{audio}</div>
    </div>
    <ScoreExtras state={s} strip={strip} inspect={inspect}/>
    <button className="mobile-predict" onClick={onPredict}>Predict next over <Icon name="arrow" size={16}/></button>
  </section>
}
// Only read out a newly arrived highlight on an uninterrupted live stream.
export function MomentAnnouncement({story,status,seq}:{story?:Highlight;status:string;seq:number}) {
  const previous=useRef({status,seq})
  const [message,setMessage]=useState('')
  useEffect(()=>{
    if(status==='Live'&&previous.current.status==='Live'&&seq===previous.current.seq+1&&story?.ball.seq===seq) {
      const {battingTeam,scoreAfter}=story.ball
      setMessage(story.title+'. '+story.headline+'. '+battingTeam+' '+scoreAfter.runs+' for '+scoreAfter.wickets+'.')
    }
    previous.current={status,seq}
  },[status,seq,story])
  return <span className="sr-only" aria-live="polite" aria-atomic="true">{message}</span>
}
export function Flash({story,inspect,showAll,currentMatch}:{currentMatch:number;story:Highlight;inspect:(b:Ball)=>void;showAll:()=>void}) {
  const b=story.ball
  return <section className={'flash '+story.kind} aria-label="Latest highlight">
    <button className="flash-story" onClick={()=>inspect(b)} data-seq={b.seq} title={'Inspect delivery #'+b.seq}>
      <span className="flash-symbol" aria-hidden="true" key={'event-'+b.seq}>
        {story.kind==='wicket'?<svg width="28" height="28" viewBox="0 0 32 32" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M8 28V11m7 17V11m6 17 6-16M5 6l6 1m9-2 5-3"/><circle fill="currentColor" cx="21" cy="12" r="2"/></svg>:
          story.kind==='result'?<Icon name="trophy" size={22}/>:b.batRuns>=4?<b>{b.batRuns}</b>:<Icon name="flash" size={23}/>}
      </span>
      <span className="flash-text" key={b.seq}><span className="flash-tag"><em>Highlight</em> {story.title} <span>· {b.cycleId!==currentMatch?'Match '+b.cycleId+' · ':''}{b.battingTeam} {b.scoreAfter.runs}/{b.scoreAfter.wickets} · {b.scoreAfter.overs} ov</span></span>
        <strong>{story.headline}</strong></span>
    </button>
    <button className="all-highlights" onClick={showAll} aria-label="View all highlights"><span>All highlights</span><Icon name="arrow" size={17}/></button>
  </section>
}
export function HighlightList({state,stories,inspect,inspectSource}:{state:PublicState;stories:Highlight[];inspect:(b:Ball)=>void;inspectSource:(seq:number,at:number)=>Promise<void>}) {
  const [filter,setFilter]=useState('All')
  const rows=stories.filter(({ball})=>filter==='All'||(filter==='Wickets'?ball.wicket:ball.batRuns>=4))
  return <div className="highlight-list">
    {Object.entries(state.summaries).slice(-1).map(([seq,r])=><details className="summary" key={seq}>
      <summary>{r.source==='model'?'AI highlights':'Innings recap'} · Match {r.cycleId} · Innings {r.innings} · {r.score?.runs}/{r.score?.wickets}</summary>
      {r.highlights?.map((h:{id:string;seq:number;text:string})=><button className="feed-row" key={h.id} onClick={()=>void inspectSource(h.seq,Number(seq))}><span className="feed-copy">{h.text}</span><span className="feed-score">#{h.seq}</span></button>)}
    </details>)}
    <div className="filter-heading"><h2>Key moments</h2><small>{filter==='Timeline'?'Match timeline':state.balls.length?'Last '+Math.min(highlightWindow,state.balls.length)+(state.balls.length===1?' delivery':' deliveries'):'Waiting for play'}</small></div>
    <div className="filters" role="group" aria-label="Filter highlights">
      {['All','Wickets','Boundaries','Timeline'].map(f=><button key={f} aria-pressed={f===filter} onClick={()=>setFilter(f)}>{f}</button>)}
    </div>
    {filter==='Timeline'?<Timeline state={state} inspect={inspect}/>:<>
    {rows.map(({ball:b,title,kind,headline})=><button className={'moment '+kind} data-seq={b.seq} key={b.seq} onClick={()=>inspect(b)}>
      <span className="moment-time">{b.scoreAfter.overs}<small>ov</small></span>
      <span className="moment-copy"><small>{title} · Match {b.cycleId} · Inn {b.innings} · #{b.seq}</small><strong>{headline}</strong>
      {b.inningsDone&&<span>{factualLine(b)}</span>}</span>
      <span className="feed-score">{b.battingTeam}<small>{b.scoreAfter.runs}/{b.scoreAfter.wickets}</small></span><Icon name="right" size={16}/>
    </button>)}
    {!rows.length&&<p className="empty-copy">No {filter==='All'?'key moments':filter.toLowerCase()} in these deliveries yet.</p>}
    </>}
  </div>
}
