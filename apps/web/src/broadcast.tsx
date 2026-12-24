import React, {useEffect, useRef, useState} from 'react'
import type {Highlight} from './highlights'
import {factualLine, label, type Ball, type Recap} from './live'
import {chip, Icon} from './match-display'

const eventTitles={'six':'Six','four':'Four',wicket:'Wicket','hat-trick':'Hat-trick',milestone:'Milestone',innings:'Innings break',result:'Result'}

// A fresh socket event is the only trigger. Repaints, commentary and historical
// replay do not restart the animation or remove a dismissal.
export function Broadcast({story,fresh,muted}:{story?:Highlight;fresh:number|null;muted:boolean}){
  const [visible,setVisible]=useState<number|null>(null)
  const seq=story?.ball.seq
  useEffect(()=>{
    if(!fresh||fresh!==seq||muted){setVisible(null);return}
    setVisible(fresh)
    const timer=setTimeout(()=>setVisible(null),1780)
    return ()=>clearTimeout(timer)
    // A change to muted alone must never start a celebration.
  },[fresh,seq])
  useEffect(()=>{if(muted)setVisible(null)},[muted])
  if(muted||!story||visible!==seq||visible!==fresh)return null
  const k=story.kind
  const symbol=k==='six'?'6':k==='four'?'4':k==='hat-trick'?'3×':k==='milestone'?String(Math.floor(story.ball.scoreAfter.runs/50)*50):null
  return <button type="button" className={'broadcast '+k} key={seq} aria-label={'Dismiss '+eventTitles[k]+' celebration'} onClick={()=>setVisible(null)}>
    <span className="event-sweep" aria-hidden="true"/>
    <span className="burst" aria-hidden="true">
      {k==='wicket'?<svg viewBox="0 0 88 64" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
        <path d="M20 59V16M37 59V16"/><path className="stump" d="M54 59V16"/><path className="bail" d="m17 7 16-3m8 1 16 3"/>
      </svg>:symbol?<strong>{symbol}</strong>:<Icon name={k==='result'?'trophy':'bat'} size={62}/>}
      <b>{eventTitles[k]}</b>
      {Array.from({length:10},(_,n)=><i key={n} style={{'--a':n*36+'deg'} as React.CSSProperties}/>)}
    </span>
    <span className="dismiss-event" aria-hidden="true">×</span>
  </button>
}

export function CatchUp({recap,rows,inspect,ask,clear,paused}:{paused:boolean;recap:Recap;rows:Ball[];inspect:(b:Ball)=>void;ask:()=>void;clear:()=>void}){
  const [index,setIndex]=useState(0)
  const [playing,setPlaying]=useState(false)
  const selected=rows[index]
  useEffect(()=>{if(paused)setPlaying(false)},[paused])
  useEffect(()=>{
    if(!playing)return
    const stop=()=>{if(document.hidden)setPlaying(false)}
    document.addEventListener('visibilitychange',stop)
    return ()=>document.removeEventListener('visibilitychange',stop)
  },[playing])
  useEffect(()=>{setIndex(0);setPlaying(false)},[rows[0]?.seq])
  useEffect(()=>{
    if(!playing)return
    if(index>=rows.length-1){setPlaying(false);return}
    const timer=setTimeout(()=>setIndex(i=>i+1),1650)
    return ()=>clearTimeout(timer)
  },[index,playing,rows.length])
  const moments=rows.filter(b=>b.wicket||b.batRuns>=4||b.inningsDone)
  return <>
    <div className="recap-stats">
      {[[recap.runs,'Runs'],[recap.wickets,'Wickets'],[recap.boundaries,'Boundaries'],[recap.legal,'Legal balls']].map(([value,name])=>
        <div key={name}><b>{value}</b><small>{name}</small></div>)}
    </div>
    {recap.groups.length>1&&recap.groups.map(g=><p key={g.cycleId+'-'+g.innings}>Match {g.cycleId} · Innings {g.innings} · {g.runs} runs, {g.wickets} wickets</p>)}
    {selected&&<div className="recap-player">
      <div className="recap-progress" style={{width:(index+1)*100/rows.length+'%'}}/>
      <button onClick={()=>{setPlaying(false);inspect(selected)}}><span className={chip(selected)}>{label(selected)}</span><span>
        <small>#{selected.seq} · {selected.battingTeam} {selected.scoreAfter.runs}/{selected.scoreAfter.wickets} · {selected.scoreAfter.overs} ov</small>
        <strong>{factualLine(selected)}</strong></span><Icon name="right" size={16}/></button>
      {rows.length>1&&<button className="reel-button" onClick={()=>{
        if(!playing&&index>=rows.length-1)setIndex(0)
        setPlaying(!playing)
      }}>{playing?'Pause recap':rows.length===recap.count?'Replay missed balls':'Replay this page'} <span>{index+1}/{rows.length}</span></button>}
    </div>}
    {moments.length>0&&<div className="recap-events">{moments.map(b=>
      <button key={b.seq} onClick={()=>{setPlaying(false);inspect(b)}}>
        <span className={chip(b)}>{label(b)}</span>
        <span><small>#{b.seq} · {b.battingTeam} · {b.scoreAfter.overs} ov {b.inningsDone?(b.innings===2?'· Match ended':'· Innings ended'):''}</small>
          <b>{factualLine(b)}</b></span><Icon name="right" size={16}/>
      </button>)}</div>}
    <div className="inline-actions"><button className="text-button" onClick={()=>{setPlaying(false);ask()}}>Ask about these balls <Icon name="arrow" size={16}/></button>
      <button className="text-button muted" onClick={clear}>Dismiss</button></div>
  </>
}

export function Initials({name}:{name:string}){
  return <span className="initials" aria-hidden="true">{name.trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase()}</span>
}

export function ResultNote({picks}:{picks:{id:string;cycle_id:number;innings:number;over_no:number;points:number|null;actual:number|null;status:string}[]}){
  const latest=picks.find(p=>p.status==='settled')
  const previous=useRef(latest?.id)
  const changed=latest&&latest.id!==previous.current
  useEffect(()=>{previous.current=latest?.id},[latest?.id])
  if(!latest)return null
  return <div key={latest.id} className={'pick-result'+(changed?' settled-now':'')} role="status">
    <span><small>Match {latest.cycle_id} · Innings {latest.innings} · Over {latest.over_no}</small>
      <strong>{latest.actual} runs · {latest.points===10?'Exact pick':latest.points===3?'Adjacent pick':'Outside your range'}</strong></span>
    <b>+{latest.points} pts</b>
  </div>
}
