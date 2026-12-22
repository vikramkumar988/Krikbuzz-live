import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api, ApiError, useLive, label, ballRuns, factualLine, type Ball, type PublicState, type Recap } from './live'
import { battingTeam, teams, overs, bowlerIndex } from '../../../packages/cricket/engine'
import './style.css'

type Tab = 'Predict'|'Chat'|'Ask'
type Message = {id:number;text:string;name:string;created_at:string}
type User = {id:string;name:string;role:string}
type OverFilter = {over:number;cycleId:number;innings:number}
const icons:Record<string,React.ReactNode> = {
  live:<><path d="M3 12h4l3-8 4 16 3-8h4"/></>,
  predict:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  chat:<path d="M20 11a8 8 0 0 1-8 8H5l1-4a8 8 0 1 1 14-4Z"/>,
  ask:<><path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/></>,
  arrow:<><path d="M5 12h14m-6-6 6 6-6 6"/></>,
  chevron:<path d="m7 10 5 5 5-5"/>,
  user:<><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/></>,
  signal:<><path d="M3 18h3v-4H3zm6 0h3V9H9zm6 0h3V5h-3z"/></>,
  mic:<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8"/></>,
  bell:<><path d="M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zm5 3h4"/></>,
  chart:<><path d="M4 20h17M7 17v-6m5 6V5m5 12V9"/></>,
  back:<path d="m10 5-7 7 7 7m-7-7h17"/>
}
function Icon({name,size=20}:{name:string;size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}
function Mark() {
  return <svg className="mark" viewBox="0 0 42 42" aria-hidden="true"><rect width="42" height="42" rx="11" fill="#0b172a"/><path d="M7 29 31 6l-6 19-18 4Z" fill="#c6f65a"/><path d="M11 27 29 9m-13 20L33 12" stroke="#0b172a" strokeWidth="1.7"/><path d="m8 35 12-12" stroke="#c6f65a" strokeWidth="2.5" strokeLinecap="round"/></svg>
}
function TeamBadge({short}:{short:string}) {
  return <span className={'team-badge '+(short==='KAS'?'kite':'hawk')} aria-hidden="true">
    {short==='KAS'?<svg viewBox="0 0 40 40"><path d="M5 27 29 5l-5 20-19 2Zm3 7 14-14" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round"/></svg>:
    <svg viewBox="0 0 40 40"><path d="m4 12 15 3 15-8-7 13-10 3-6 10 2-14z" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round"/><path d="m18 17 7 1" stroke="currentColor" strokeWidth="2"/></svg>}
  </span>
}
function chip(b:Ball) { return 'chip '+(b.wicket?'wicket':b.batRuns>=4?'boundary':b.extras.wide||b.extras.noBall?'extra':'') }
function App() {
  const [tab,setTab]=useState<Tab>('Predict'), [liveView,setLiveView]=useState<'Feed'|'Scorecard'>('Feed')
  const [mobileLive,setMobileLive]=useState(()=>matchMedia('(max-width:680px)').matches), [compact,setCompact]=useState(false)
  const [token,setToken]=useState(()=>sessionStorage.getItem('kb-token')||'')
  const [user,setUser]=useState<User|null>(null), [auth,setAuth]=useState(false), [authMode,setAuthMode]=useState<'login'|'signup'>('login')
  const [authError,setAuthError]=useState(''), [busy,setBusy]=useState(false)
  const [messages,setMessages]=useState<Message[]>([]), [draft,setDraft]=useState(''), [chatError,setChatError]=useState('')
  const [question,setQuestion]=useState(''), [answer,setAnswer]=useState<{text:string;asOf:string;seqs:number[];source?:string}|null>(null), [askError,setAskError]=useState('')
  const [scope,setScope]=useState<Recap|null>(null), [historical,setHistorical]=useState<Ball|null>(null)
  const [recapOpen,setRecapOpen]=useState(false), [recapBalls,setRecapBalls]=useState<Ball[]>([]), [recapMore,setRecapMore]=useState(false)
  const [bucket,setBucket]=useState(''), [predictionMsg,setPredictionMsg]=useState(''), [rankings,setRankings]=useState<any[]>([]), [mine,setMine]=useState<any[]>([])
  const [cardInnings,setCardInnings]=useState('current'), [selectedOver,setSelectedOver]=useState<OverFilter|null>(null)
  const [voice,setVoice]=useState(false), [voiceError,setVoiceError]=useState(''), [pushMsg,setPushMsg]=useState('')
  const recognition=useRef<any>(null), requestId=useRef(''), lastDraft=useRef('')
  const chatCursor=useRef<number|null>(null)
  const addMessage=(m:Message)=>setMessages(old=>[...old.filter(x=>x.id!==m.id),m].sort((a,b)=>a.id-b.id).slice(-200))
  const {state,status,error,recap,progress,clearRecap}=useLive(e=>{if(e.type==='chat')addMessage(e.message)})
  const target=state?.nextPrediction
  const targetKey=target?JSON.stringify(target):''
  const currentTarget=useRef(targetKey);currentTarget.current=targetKey
  useEffect(()=>{
    const scroll=()=>setCompact((document.querySelector('.score-panel')?.getBoundingClientRect().bottom??999)<60)
    window.addEventListener('scroll',scroll,{passive:true});return ()=>window.removeEventListener('scroll',scroll)
  },[])
  useEffect(()=>{
    const narrow=matchMedia('(max-width:680px)')
    const resize=()=>setMobileLive(narrow.matches)
    narrow.addEventListener('change',resize);return ()=>narrow.removeEventListener('change',resize)
  },[])
  useEffect(()=>{
    if(!auth)return
    const previous=document.activeElement as HTMLElement|null
    const modal=document.querySelector<HTMLElement>('.modal')
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setAuth(false);return}
      if(e.key!=='Tab'||!modal)return
      const items=[...modal.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),a[href]')]
      if(!items.length)return
      if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus()}
      else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
    }
    if(modal&&!modal.contains(document.activeElement))(modal.querySelector<HTMLElement>('input')||modal.querySelector<HTMLElement>('button'))?.focus()
    document.addEventListener('keydown',key)
    return ()=>{document.removeEventListener('keydown',key);previous?.focus()}
  },[auth])
  useEffect(()=>{if(auth)document.querySelector<HTMLElement>('.modal input')?.focus()},[authMode])
  useEffect(()=>{
    if (!token) {setUser(null);return}
    let active=true
    const verifySession=()=>{
      void api<{user:User}>('/auth/me',undefined,token).then(r=>{if(active)setUser(r.user)}).catch(e=>{
        if(active&&e instanceof ApiError&&e.status===401){setToken('');sessionStorage.removeItem('kb-token');setUser(null)}
      })
    }
    verifySession()
    window.addEventListener('online',verifySession)
    return ()=>{active=false;window.removeEventListener('online',verifySession)}
  },[token])
  useEffect(()=>{
    if (status!=='Live') return
    let active=true
    const refresh=async()=>{
      try {
        const fetchChat=async()=>{
          const all:Message[]=[]
          let at=chatCursor.current
          while(true) {
            const {messages}=await api<{messages:Message[]}>('/matches/demo/chat'+(at===null?'':'?since='+at))
            all.push(...messages)
            if(messages.length)at=messages.at(-1)!.id
            if(messages.length<200)break
          }
          chatCursor.current=at
          return {messages:all}
        }
        const [chat,board,personal]=await Promise.all([
          fetchChat(),api<{rankings:any[]}>('/matches/demo/leaderboard'),
          token?api<{predictions:any[]}>('/matches/demo/predictions/me',undefined,token):Promise.resolve({predictions:[]})
        ])
        if(active){setMessages(old=>[...new Map([...old,...chat.messages].map(m=>[m.id,m])).values()].sort((a,b)=>a.id-b.id).slice(-200));setRankings(board.rankings);setMine(personal.predictions)}
      } catch {}
    }
    void refresh(); const t=setInterval(()=>void refresh(),5000)
    return ()=>{active=false;clearInterval(t)}
  },[status,token,target?.cycleId,target?.innings,target?.over])
  useEffect(()=>{setBucket('');setPredictionMsg('')},[target?.cycleId,target?.innings,target?.over])
  useEffect(()=>{if(tab!=='Ask'&&recognition.current){recognition.current.abort();recognition.current=null;setVoice(false)}},[tab])
  useEffect(()=>{
    if(!recap){setRecapOpen(false);setRecapBalls([]);return}
    let active=true
    void api<{balls:Ball[]}>('/matches/demo/history?since='+(recap.from-1)+'&limit=100').then(r=>{
      if(active){setRecapBalls(r.balls.filter(b=>b.seq<=recap.to));setRecapMore((r.balls.at(-1)?.seq??recap.to)<recap.to)}
    }).catch(()=>{})
    return ()=>{active=false}
  },[recap])
  const needAuth=()=>{if(!user){setAuthError('');setAuth(true);return true}return false}
  async function submitAuth(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setAuthError('')
    const data=Object.fromEntries(new FormData(e.currentTarget))
    try {
      const r=await api<{token:string;user:User}>('/auth/'+authMode,data)
      sessionStorage.setItem('kb-token',r.token);setToken(r.token);setUser(r.user);setAuth(false)
    } catch(e){setAuthError((e as Error).message)} finally{setBusy(false)}
  }
  async function submitPrediction() {
    if (!target || !bucket || needAuth()) return
    setBusy(true)
    const submittedTarget=targetKey
    try {await api('/matches/demo/predictions',{innings:target.innings,over:target.over,cycleId:target.cycleId,bucket},token);if(currentTarget.current===submittedTarget)setPredictionMsg('Prediction accepted.');setMine((await api<{predictions:any[]}>('/matches/demo/predictions/me',undefined,token)).predictions)}
    catch(e){if(currentTarget.current===submittedTarget)setPredictionMsg((e as Error).message)} finally{setBusy(false)}
  }
  async function sendChat(e:React.FormEvent) {
    e.preventDefault(); if(!draft.trim()||needAuth())return
    if(lastDraft.current!==draft){lastDraft.current=draft;requestId.current=crypto.randomUUID()}
    setBusy(true);setChatError('')
    try {const r=await api<{message:Message}>('/matches/demo/chat',{text:draft,requestId:requestId.current},token);addMessage(r.message);setDraft('');lastDraft.current=''}
    catch(e){setChatError((e as Error).message)} finally{setBusy(false)}
  }
  async function askQuestion(e:React.FormEvent) {
    e.preventDefault(); if(!question.trim()||needAuth())return
    setBusy(true);setAskError('');setAnswer(null)
    try {
      const s=scope?{fromSeq:scope.from,toSeq:scope.to,asOfSeq:scope.to}:historical?{fromSeq:historical.seq,toSeq:historical.seq,asOfSeq:historical.seq}:undefined
      const r=await fetch('/api/matches/demo/ask',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({question,scope:s})})
        const body=await r.json();if(!r.ok)throw Error(body.error||'Ask failed')
        setAnswer({text:body.answer,source:body.source,asOf:r.headers.get('X-As-Of-Seq')||'',seqs:(r.headers.get('X-Source-Seqs')||'').split(',').filter(Boolean).map(Number)})
    } catch(e){setAskError((e as Error).message)} finally{setBusy(false)}
  }
  function startVoice() {
    const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition
    if(!Speech){setVoiceError('Voice input is unavailable in this browser. You can type your question.');return}
    if(voice){const r=recognition.current;recognition.current=null;r?.abort();setVoice(false);return}
    const r=new Speech();recognition.current=r;r.lang='en-IN';r.interimResults=false
    r.onresult=(e:any)=>{if(recognition.current===r)setQuestion(old=>(old+' '+e.results[0][0].transcript).trim())}
    r.onerror=(e:any)=>{if(recognition.current===r&&e.error!=='aborted')setVoiceError('Microphone unavailable or permission denied. Type your question instead.')}
    r.onend=()=>{if(recognition.current===r){setVoice(false);recognition.current=null}}
    try {setVoiceError('');r.start();setVoice(true)} catch {setVoiceError('Could not start microphone.')}
  }
  async function togglePush() {
    if(!user){needAuth();return}
    try {
      if(!('serviceWorker' in navigator)||!('PushManager' in window))throw Error('Push is unavailable in this browser.')
      const config=await api<{publicKey:string|null}>('/push/config')
      if(!config.publicKey)throw Error('Wicket notifications are not configured.')
      const reg=await navigator.serviceWorker.ready, existing=await reg.pushManager.getSubscription()
      if(existing){
        await api('/push/unsubscribe',{endpoint:existing.endpoint},token);await existing.unsubscribe();setPushMsg('Wicket notifications turned off.');return
      }
      const bytes=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
      await api('/push/subscribe',sub.toJSON(),token);setPushMsg('Wicket notifications enabled.')
    } catch(e){setPushMsg((e as Error).message)}
  }
  function inspect(b:Ball) {
    setHistorical(b);setScope(null)
    if(matchMedia('(max-width:680px)').matches){setMobileLive(true);setLiveView('Feed')}
    requestAnimationFrame(()=>document.querySelector('.historical-detail')?.scrollIntoView({block:'start'}))
  }
  async function recapPage(first:number) {
    if(!recap)return
    const r=await api<{balls:Ball[]}>('/matches/demo/history?since='+(first-1)+'&limit=100')
    const page=r.balls.filter(b=>b.seq<=recap.to)
    setRecapBalls(page);setRecapMore((page.at(-1)?.seq??recap.to)<recap.to)
  }
  const currentPrediction=mine.find(p=>p.cycle_id===target?.cycleId&&p.innings===target?.innings&&p.over_no===target?.over)
  const changeTab=(t:Tab)=>{
    setTab(t);setMobileLive(false)
    if(t!=='Ask'){setScope(null);setHistorical(null)}
    if(matchMedia('(max-width:680px)').matches)requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'auto'}))
    else if(matchMedia('(max-width:1050px)').matches)requestAnimationFrame(()=>document.querySelector('.fan-panel')?.scrollIntoView({block:'start'}))
  }
  const goLive=()=>{setMobileLive(true);setLiveView('Feed');setSelectedOver(null);setScope(null);setHistorical(null);requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'auto'}))}
  const goScorecard=()=>{
    setMobileLive(true);setLiveView('Scorecard');setScope(null);setHistorical(null)
    requestAnimationFrame(()=>document.querySelector('.feed-panel')?.scrollIntoView({block:'start'}))
  }
  const setMatchView=(view:'Feed'|'Scorecard')=>{
    setLiveView(view)
    if(matchMedia('(max-width:680px)').matches)setMobileLive(true)
  }
  return <div className="app">
    <header className="topbar"><div className="top-inner">
      <a className="brand" href="/" aria-label="Krikbuzz Live home"><Mark/><span>Krikbuzz <b>Live</b></span></a>
      <div className="top-context"><span className="top-divider"/>Match centre</div>
      <div className="top-actions"><span className={'connection '+(status==='Live'?'online':'')}><i/>{status}</span>
        <button className={'account '+(user?'signed-in':'')} aria-label={user?user.name:'Sign in'} onClick={()=>setAuth(true)}><Icon name="user" size={18}/><span>{user?user.name:'Sign in'}</span></button>
      </div>
    </div></header>
    {state&&(compact||(!mobileLive&&matchMedia('(max-width:680px)').matches))&&<div className="compact-score" aria-hidden="true">{state.battingTeam} <b>{state.score.runs}/{state.score.wickets}</b> <span>{state.score.overs} ov</span></div>}
    {location.pathname==='/admin'?<AdminPanel token={token} user={user} signIn={()=>setAuth(true)}/>:
    <main className={'page '+(mobileLive?'mobile-live':'')}>
      <div className="page-heading"><div><div className="eyebrow"><span className="eyeline"/> MATCH CENTRE</div><h1>Kashi Kites <span>vs</span> Howrah Hawks</h1></div>
        <div className="format"><span className="format-dot"/> Simulated T5</div></div>
      {!state?<section className="load-state" role="status">
        <div className="eyebrow">MATCH FEED</div>
        <h2>{status==='Offline'?'You are offline':error?'Match feed unavailable':'Loading match centre'}</h2>
        <p>{error?'We could not connect. Check your connection and try again.':status==='Offline'?'Connect to load the match.':'Connecting to the live match…'}</p>
        {!error&&status!=='Offline'&&<div className="loading-lines" aria-hidden="true"><i/><i/><i/></div>}
        {(error||status==='Offline')&&<button className="outline-button" onClick={()=>location.reload()}>Retry</button>}
      </section>:
      <div className="layout">
        <div className="primary">
          <ScorePanel state={state} status={status} onPredict={()=>changeTab('Predict')}/>
          {progress&&<section className="history-detail"><label htmlFor="replay-progress">Recovering deliveries · {Math.max(0,progress.at-progress.from)} of {progress.through-progress.from}</label>
            <progress id="replay-progress" value={Math.max(0,progress.at-progress.from)} max={progress.through-progress.from}/></section>}
          {state.state.lastResult&&<section className="result-strip"><span className="eyebrow">PREVIOUS RESULT</span><strong>{state.state.lastResult.text}</strong><small>Cycle {state.state.lastResult.cycleId}</small></section>}
          {Object.entries(state.summaries).slice(-1).map(([seq,summary]:[string,any])=><section className="history-detail" key={seq}>
            <div className="eyebrow">INNINGS HIGHLIGHTS · {summary.source==='model'?'AI':'RECORDED DATA'}</div><h3>Innings {summary.innings}</h3>
            {summary.highlights?.map((h:any)=><button className="feed-row" key={h.id??h.seq} onClick={async()=>{
              const r=await api<{balls:Ball[]}>('/matches/demo/evidence?asOfSeq='+seq+'&seqs='+h.seq)
              if(r.balls[0])inspect(r.balls[0])
            }}><span className="feed-copy">{h.text}</span><span className="feed-score">#{h.seq}</span></button>)}
          </section>)}
          {recap&&<section className="recap">
            <button className="recap-head" onClick={()=>setRecapOpen(!recapOpen)} aria-expanded={recapOpen}>
              <span><strong>Back live</strong> · {recap.count} deliveries · {recap.runs} runs · {recap.wickets} wickets</span><Icon name="chevron"/>
            </button>
            {recapOpen&&<div className="recap-body"><p>While you were away · #{recap.from}–{recap.to}</p>
              {recap.groups.length>1&&recap.groups.map(g=><p key={g.cycleId+'-'+g.innings}>Cycle {g.cycleId}, innings {g.innings} · {g.runs}/{g.wickets}</p>)}
              <div className="chips">{recapBalls.map(b=><button key={b.seq} className={chip(b)} onClick={()=>inspect(b)} aria-label={'Inspect delivery '+b.seq}>{label(b)}</button>)}</div>
              <div className="inline-actions">
                {recapBalls[0]?.seq>recap.from&&<button className="text-button" onClick={()=>void recapPage(Math.max(recap.from,recapBalls[0].seq-100))}>Previous deliveries</button>}
                {recapMore&&<button className="text-button" onClick={()=>void recapPage(recapBalls.at(-1)!.seq+1)}>Next deliveries</button>}
              </div>
              <div className="inline-actions"><button className="text-button" onClick={()=>{changeTab('Ask');setScope(recap);setHistorical(null);setQuestion('What changed while I was away?')}}>Ask about these balls <Icon name="arrow" size={16}/></button>
              <button className="text-button muted" onClick={clearRecap}>Dismiss</button></div>
            </div>}
          </section>}
          {historical&&<section className="history-detail historical-detail"><div className="eyebrow">AS OF #{historical.seq}</div><h3>{factualLine(historical)}</h3>
            <p>Before {historical.scoreAfter.runs-ballRuns(historical)}/{historical.scoreAfter.wickets-Number(historical.wicket)} · After {historical.scoreAfter.runs}/{historical.scoreAfter.wickets} · {historical.scoreAfter.overs} overs</p>
            <p>{historical.bowler} bowling</p>
            <div className="inline-actions"><button className="text-button" onClick={()=>{changeTab('Ask');setQuestion('What was the score after delivery '+historical.seq+'?')}}>Ask about this ball</button>
            <button className="text-button muted" onClick={()=>setHistorical(null)}>Return to live</button></div></section>}
          <section className="feed-panel">
            <div className="section-head"><div><div className="eyebrow">MATCH LOG</div><h2>{liveView==='Feed'?'Ball by ball':'Scorecard'}</h2></div>
              <div className="segmented" aria-label="Match view">{(['Feed','Scorecard'] as const).map(v=><button key={v} aria-pressed={liveView===v} className={liveView===v?'active':''} onClick={()=>setMatchView(v)}>{v}</button>)}</div></div>
            {liveView==='Feed'?<Feed state={state} inspect={inspect} selectedOver={selectedOver} mine={mine} clearOver={()=>setSelectedOver(null)}/>:
            <Scorecard state={state} selection={cardInnings} setSelection={setCardInnings} selectOver={f=>{setSelectedOver(f);setMatchView('Feed');requestAnimationFrame(()=>document.querySelector('.feed-panel')?.scrollIntoView({block:'start'}))}}/>}
          </section>
        </div>
        <aside className="side">
          <section className="fan-panel">
            <div className="fan-heading"><div className="eyebrow">MATCH INTERACTION</div><h2>Fan zone</h2></div>
            <nav className="fan-tabs" aria-label="Fan zone"><button className={'live-tab '+(mobileLive&&liveView==='Feed'?'active':'')} onClick={goLive} aria-current={mobileLive&&liveView==='Feed'?'page':undefined}><Icon name="live"/>Live</button>
              <button className={'card-tab '+(mobileLive&&liveView==='Scorecard'?'active':'')} onClick={goScorecard} aria-current={mobileLive&&liveView==='Scorecard'?'page':undefined}><Icon name="chart"/>Scorecard</button>
              {(['Predict','Chat','Ask'] as const).map(t=><button key={t} className={!mobileLive&&tab===t?'active':''} onClick={()=>changeTab(t)} aria-current={!mobileLive&&tab===t?'page':undefined}><Icon name={t.toLowerCase()}/>{t}</button>)}</nav>
            {tab==='Predict'&&<div className="fan-content">
              <h3>Predict the over</h3>
              <p className="subtext">Pick the total runs for the next open over.</p>
              {target&&<div className="target-line"><span>Innings {target.innings} · Over {target.over}<small>Cycle {target.cycleId}</small></span><b>OPEN</b></div>}
              <div className="bucket-list" role="group" aria-label="Predicted runs">{['0-5','6-10','11+'].map(b=><button key={b} aria-pressed={bucket===b} className={bucket===b?'chosen':''} onClick={()=>setBucket(b)} disabled={!!currentPrediction||!!historical||status!=='Live'}><span className="radio-dot"/><strong>{b}</strong><span>runs</span></button>)}</div>
              <button className="primary-button" disabled={busy||!bucket||!!currentPrediction||!!historical||status!=='Live'} onClick={()=>void submitPrediction()}>{currentPrediction?'Prediction submitted':'Commit prediction'}<Icon name="arrow" size={18}/></button>
              {(predictionMsg||historical)&&<p className={'feedback '+(predictionMsg==='Prediction accepted.'&&!historical?'success':'')} role="status">{historical?'Return to live to predict.':predictionMsg}</p>}
              <p className="fineprint">10 points for a match · 3 for an adjacent bucket</p>
              <div className="rule"/><div className="small-title"><Icon name="chart" size={18}/> Leaderboard</div>
              {rankings.length?<ol className="rank-list">{rankings.slice(0,5).map(r=><li key={r.id} className={r.id===user?.id?'your-rank':''}><span className="rank-number">{String(r.rank).padStart(2,'0')}</span><span className="rank-name">{r.name}{r.id===user?.id?' · You':''}</span><b>{r.points} pts</b></li>)}</ol>:<p className="empty-copy">Rankings appear when predictions settle.</p>}
              {rankings.find(r=>r.id===user?.id&&r.rank>5)&&<p className="subtext">Your rank · {rankings.find(r=>r.id===user?.id).rank} · {rankings.find(r=>r.id===user?.id).points} pts</p>}
              {rankings.length>0&&<p className="fineprint">Ties are ordered by name, then account ID.</p>}
              {mine.length>0&&<details><summary>Your prediction history</summary>{mine.slice(0,12).map(p=><p className="fineprint" key={p.id}>Cycle {p.cycle_id} · I{p.innings} O{p.over_no} · {p.bucket} · {p.status}{p.points!=null?' · '+p.points+' pts':''}</p>)}</details>}
            </div>}
            {tab==='Chat'&&<div className="fan-content"><h3>Match chat</h3><p className="subtext">Messages appear after moderation.</p>
              <div className="chat-list" aria-label="Chat messages">{messages.length?messages.slice(-60).map(m=><div className="message" key={m.id}><b>{m.name}</b><p>{m.text}</p></div>):<p className="empty-copy">No approved messages yet.</p>}</div>
              <form onSubmit={sendChat}><label htmlFor="chat-draft">Message</label><textarea id="chat-draft" maxLength={500} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Share your take…"/>
              <button className="primary-button" disabled={busy||!draft.trim()||status!=='Live'}>Send message <Icon name="arrow" size={18}/></button></form>
              {chatError&&<p className="feedback" role="alert">{chatError}</p>}
            </div>}
            {tab==='Ask'&&<div className="fan-content"><h3>Ask the match</h3>
              <p className="subtext">Answers use recorded deliveries.</p>
              {scope&&<p className="target-line">Scope #{scope.from}–{scope.to} <button className="text-button" onClick={()=>setScope(null)}>Clear</button></p>}
              {historical&&<p className="target-line">As of #{historical.seq}</p>}
              <div className="suggestions">{['Who is the top scorer?','What is the current score?','Who took the last wicket?'].map(q=><button key={q} onClick={()=>setQuestion(q)}>{q}</button>)}</div>
              <form onSubmit={askQuestion}><label htmlFor="question">Your question</label><textarea id="question" value={question} maxLength={500} onChange={e=>setQuestion(e.target.value)} placeholder="Ask about the match…"/>
                <div className="ask-actions"><button type="button" className="outline-button" onClick={startVoice}><Icon name="mic" size={18}/>{voice?'Cancel':'Voice'}</button><button className="primary-button" disabled={busy||!question.trim()||status!=='Live'}>Ask <Icon name="arrow" size={18}/></button></div></form>
              {(askError||voiceError)&&<p className="feedback" role="alert">{askError||voiceError}</p>}
                {answer&&<div className="answer" role="status"><div className="eyebrow">AS OF #{answer.asOf} · {answer.source==='model'?'AI interpretation':'Database fallback'}</div><p>{answer.text}</p>
                <div className="source-list">{answer.seqs.slice(-20).map(n=><button key={n} onClick={async()=>{const r=await api<{balls:Ball[]}>('/matches/demo/history?since='+(n-1)+'&limit=1');if(r.balls[0])inspect(r.balls[0])}}>#{n}</button>)}</div></div>}
            </div>}
          </section>
          <section className="notes-panel"><div className="small-title"><Icon name="bell" size={18}/> Wicket alerts</div><p className="subtext">Get a notification when a wicket falls.</p><button className="outline-button" onClick={()=>void togglePush()}>Manage alerts</button>{pushMsg&&<p className="fineprint" role="status">{pushMsg}</p>}</section>
        </aside>
      </div>}
      <footer>KRiKBUZZ LIVE <span>·</span> Simulated cricket match centre</footer>
    </main>}
    {auth&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAuth(false)}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="close" onClick={()=>setAuth(false)} aria-label="Close">×</button>
      {user?<><h2 id="auth-title">Your account</h2><p>{user.name} · {user.role}</p>{user.role==='admin'&&<a className="text-button" href="/admin">Open diagnostics</a>}<button className="primary-button" onClick={()=>{sessionStorage.removeItem('kb-token');setToken('');setUser(null);setAuth(false)}}>Sign out</button></>:
      <><div className="eyebrow">FAN ACCOUNT</div><h2 id="auth-title">{authMode==='login'?'Sign in':'Create account'}</h2>
        <form onSubmit={submitAuth}>{authMode==='signup'&&<><label htmlFor="name">Name</label><input id="name" name="name" required minLength={2} maxLength={50}/></>}
          <label htmlFor="email">Email</label><input id="email" name="email" type="email" required/>
          <label htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength={8} maxLength={128}/>
          {authError&&<p role="alert" className="feedback">{authError}</p>}<button className="primary-button" disabled={busy}>{authMode==='login'?'Sign in':'Create account'}</button>
        </form><button className="text-button" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setAuthError('')}}>{authMode==='login'?'Create an account':'Already registered? Sign in'}</button></>}
    </div></div>}
  </div>
}
function AdminPanel({token,user,signIn}:{token:string;user:User|null;signIn:()=>void}) {
  const [data,setData]=useState<any>(null),[error,setError]=useState('')
  useEffect(()=>{
    if(user?.role!=='admin')return
    const refresh=()=>void api('/admin/diagnostics',undefined,token).then(setData).catch(e=>setError(e.message))
    refresh();const timer=setInterval(refresh,5000);return ()=>clearInterval(timer)
  },[token,user?.role])
  return <main className="page admin-page"><section className="admin-panel"><div className="eyebrow">OPERATIONS</div><h1>Admin diagnostics</h1>
    {!user?<><p className="subtext">Sign in with an administrator account.</p><button className="outline-button" onClick={signIn}>Sign in</button></>:
    user.role!=='admin'?<p role="alert">Administrator access required.</p>:error?<p role="alert">{error}</p>:!data?<p>Loading diagnostics…</p>:<>
      <p className="subtext">{data.collection}</p>
      <div className="target-line">Sampled {new Date(data.sampledAt).toLocaleString()}</div>
      <table><tbody>{[['Instance',data.instance],['Local sockets',data.localSockets],['Hub sequence',data.hubSeq],['Durable sequence',data.durableSeq],['Last delivery gap (ms)',data.lastGapMs??'Unavailable'],['AI configured',data.aiEnabled?'Yes':'No'],['Commentary finalized',data.coverage.finalized+' / '+data.coverage.eligible]].map(([k,v])=><tr key={String(k)}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
      <h2>Instances</h2>{data.instances.length?data.instances.map((i:any)=><p key={i.instance}>{i.instance} · {i.sockets} sockets · hub #{i.hubSeq} · {i.sampledAt}</p>):<p>Redis instance metrics unavailable.</p>}
      <h2>AI usage today</h2>
      <p className="subtext">{data.ai.provider} · {data.ai.model||'No model'} · Live connectivity {data.ai.liveConnectivity}</p>
      {data.ai.cooldown&&<p>Provider cooling down until {new Date(data.ai.cooldown.retry_after).toLocaleString()} · {data.ai.cooldown.last_status}</p>}
      {data.ai.usage.length?<table><thead><tr><th>Lane</th><th>Requests</th><th>Input tokens</th><th>Output tokens</th><th>Failures</th></tr></thead>
        <tbody>{data.ai.usage.map((u:any)=><tr key={u.lane}><th>{u.lane}</th><td>{u.requests}</td><td>{u.inputTokens}</td><td>{u.outputTokens}</td><td>{u.failures}</td></tr>)}</tbody></table>:<p>No requests recorded today.</p>}
      <h2>Jobs</h2><table><thead><tr><th>Kind</th><th>Status</th><th>Count</th><th>Attempts</th></tr></thead><tbody>{data.jobs.map((j:any)=><tr key={j.kind+j.status}><th>{j.kind}</th><td>{j.status}</td><td>{j.count}</td><td>{j.attempts}</td></tr>)}</tbody></table>
      <h2>Recorded probe</h2>{data.probe?<><p>{data.probe.environment} · {data.probe.startedAt} · {data.probe.exitCode===0?'Pass':'Fail'}</p>
        <p className="subtext">Source {data.probe.sourceCommit.slice(0,12)} · {data.probe.stats?.clients??'—'} clients · {data.probe.stats?.balls??'—'} balls · max {data.probe.stats?.maxMs??'—'} ms</p>
        <p className="fineprint">Historical runner output. Server metrics above do not measure browser receipt.</p></>:<p>Recorded probe unavailable.</p>}
    </>}
    <p className="subtext"><a href="/">Return to match centre</a></p>
  </section></main>
}
function ScorePanel({state:s,status,onPredict}:{state:PublicState;status:string;onPredict:()=>void}) {
  const team=s.teams.find(t=>t.short===s.battingTeam)!, opponent=s.teams.find(t=>t.short===s.bowlingTeam)!
  const last=s.balls.at(-1)
  const over=last?.cycleId===s.cycleId&&last?.innings===s.innings?last.over:s.over
  const recent=s.balls.filter(b=>b.cycleId===s.cycleId&&b.innings===s.innings&&b.over===over)
  return <section className="score-panel" aria-label="Live scoreboard">
    <div className="score-top"><span className="live-pill"><i/>{status==='Live'?'LIVE SCORE':'LAST SCORE'}</span><span>INNINGS {s.innings} OF 2</span><span className="cycle">CYCLE {String(s.cycleId).padStart(2,'0')}</span></div>
    <div className="score-content">
      <div className="score-main">
        <div className="team-line"><TeamBadge short={team.short}/><div><strong>{team.name}</strong><span>Batting · {team.short}</span></div></div>
        <div className="score-line"><div className="score-number" aria-live="off" aria-label={s.score.runs+' runs, '+s.score.wickets+' wickets'}>{s.score.runs}<span>/</span>{s.score.wickets}</div><div className="score-unit">RUNS / WICKETS</div></div>
        <div className="metrics">
          <div><span>OVERS</span><strong>{s.score.overs} <small>/ 5</small></strong></div>
          <div><span>RUN RATE</span><strong>{s.score.crr?.toFixed(2)??'—'}</strong></div>
          {s.target&&<div><span>TARGET</span><strong>{s.target}</strong></div>}
          <div className="opponent"><span>BOWLING</span><strong>{opponent.short}</strong></div>
        </div>
        {s.target&&<div className="chase-line">Need {Math.max(0,s.target-s.score.runs)} from {Math.max(0,s.limit-s.score.legal)} balls</div>}
      </div>
      <div className="score-bottom"><div className="over-heading"><span>CURRENT OVER</span><strong>Over {over}</strong></div>
        <div className="chips dark">{recent.length?recent.map(b=><span key={b.seq} className={chip(b)}>{label(b)}</span>):<span className="waiting">Waiting for first delivery</span>}</div>
        {last&&<div className="latest-call"><span>LAST CALL</span><strong>{s.lines[last.seq]||factualLine(last)}</strong></div>}
      </div>
    </div>
    <div className="players">
      <div><span className="player-dot"/> <span><b>{s.striker}</b><small>Striker</small></span></div>
      <div><span className="player-dot hollow"/> <span><b>{s.nonStriker}</b><small>Non-striker</small></span></div>
      <div className="bowler"><span><b>{s.bowler}</b><small>Bowler</small></span></div>
    </div>
    <button className="mobile-predict" onClick={onPredict}>Predict next over <Icon name="arrow" size={16}/></button>
  </section>
}
function Feed({state,inspect,selectedOver,clearOver,mine}:{state:PublicState;inspect:(b:Ball)=>void;selectedOver:OverFilter|null;clearOver:()=>void;mine:any[]}) {
  const [filtered,setFiltered]=useState<Ball[]|null>(null)
  const [visibleHigh,setVisibleHigh]=useState(state.latestSeq)
  const feed=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!feed.current||feed.current.getBoundingClientRect().top>-80)setVisibleHigh(state.latestSeq)
  },[state.latestSeq])
  useEffect(()=>{
    let active=true
    if(!selectedOver){setFiltered(null);return}
    const q=new URLSearchParams(Object.entries(selectedOver).map(([k,v])=>[k,String(v)]))
    void api<{balls:Ball[]}>('/matches/demo/over?'+q).then(r=>{if(active)setFiltered(r.balls)}).catch(()=>{})
    return ()=>{active=false}
  },[selectedOver,state.latestSeq])
  const rows=selectedOver?(filtered??state.balls.filter(b=>b.over===selectedOver.over&&b.cycleId===selectedOver.cycleId&&b.innings===selectedOver.innings)).slice().reverse():
    state.balls.filter(b=>b.seq<=visibleHigh).reverse().slice(0,18)
  const prediction=selectedOver&&mine.find(p=>p.cycle_id===selectedOver.cycleId&&p.innings===selectedOver.innings&&p.over_no===selectedOver.over)
  return <div className="feed" ref={feed}>
    {!selectedOver&&state.latestSeq>visibleHigh&&<button className="outline-button" onClick={()=>{setVisibleHigh(state.latestSeq);feed.current?.scrollIntoView({block:'start'})}}>New balls · {state.latestSeq-visibleHigh}</button>}
    {selectedOver!==null&&<div className="filter-row">Cycle {selectedOver.cycleId} · I{selectedOver.innings} · Over {selectedOver.over} {prediction&&<b>{prediction.points??0} pts · {prediction.status}</b>}<button className="text-button" onClick={clearOver}>Clear filter</button></div>}
    {rows.length?rows.map(b=><button className="feed-row" key={b.seq} onClick={()=>inspect(b)}>
      <span className={chip(b)}>{label(b)}</span>
      <span className="feed-copy"><small>Over {b.over} · #{b.seq} · {state.lines[b.seq]?'AI-assisted commentary':'Score event'}</small><b>{state.lines[b.seq]||factualLine(b)}</b></span>
      <span className="feed-score"><small>Score</small>{b.scoreAfter.runs}/{b.scoreAfter.wickets}</span>
    </button>):<p className="subtext">The first delivery will appear here shortly.</p>}
  </div>
}
function Scorecard({state,selection,setSelection,selectOver}:{state:PublicState;selection:string;setSelection:(s:string)=>void;selectOver:(f:OverFilter)=>void}) {
  const m=state.state
  const options:{key:string;label:string;innings:typeof m.current;team:number}[]=[
    {key:'current',label:'Current innings',innings:m.current,team:battingTeam(m)}
  ]
  if(m.first)options.push({key:'first',label:'Innings 1',innings:m.first,team:(battingTeam(m)+1)%2})
  if(m.lastResult) {
    const r=m.lastResult, firstTeam=(r.cycleId-1)%2
    options.push({key:'last1',label:'Cycle '+r.cycleId+' · Innings 1',innings:r.first,team:firstTeam},
      {key:'last2',label:'Cycle '+r.cycleId+' · Innings 2',innings:r.innings,team:1-firstTeam})
  }
  const opt=options.find(o=>o.key===selection)||options[0], s=opt.innings
  const maxOver=Math.max(1,...Object.values(s.overRuns))
  return <div className="scorecard">
    <label htmlFor="innings">Innings</label><select id="innings" value={opt.key} onChange={e=>setSelection(e.target.value)}>{options.map(o=><option value={o.key} key={o.key}>{o.label}</option>)}</select>
    <h3>{teams[opt.team].name} · {s.runs}/{s.wickets}</h3>
    <div className="table-wrap"><table><thead><tr>{['Batter','R','B','4s','6s','SR'].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
      <tbody>{s.batters.map((b,i)=>({b,i})).filter(({b,i})=>b.balls||b.runs||b.out||i<2).map(({b,i})=><tr key={i}><th scope="row">{teams[opt.team].players[i]} {b.out?'':'*'}</th><td>{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td><td>{b.balls?(100*b.runs/b.balls).toFixed(1):'—'}</td></tr>)}</tbody></table></div>
    <p className="scorecard-note">* Not out</p><p className="scorecard-total"><span>Extras {s.extras}</span><strong>Total {s.runs}/{s.wickets}</strong><span>{overs(s.legal)} overs</span></p>
    <h3>Runs by over</h3><div className="over-chart">{[1,2,3,4,5].map(n=><button key={n} disabled={s.overEvents[n]===undefined} aria-label={'Over '+n+', '+(s.overEvents[n]===undefined?'not started':s.overRuns[n]+' runs')} onClick={()=>selectOver({over:n,cycleId:opt.key.startsWith('last')?m.lastResult!.cycleId:m.cycleId,innings:opt.key==='first'||opt.key==='last1'?1:opt.key==='last2'?2:m.innings})}><span className="chart-track"><span className="bar" style={{height:(s.overRuns[n]||0)/maxOver*64}}/></span><b>{s.overRuns[n]??'—'}</b><small>O{n}</small></button>)}</div>
    <h3>Bowling</h3><div className="table-wrap"><table><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead><tbody>
      {s.bowlers.map((b,i)=>({b,i})).filter(({b})=>b.legal||b.runs).map(({b,i})=><tr key={i}><th>{teams[1-opt.team].players[i]}</th><td>{overs(b.legal)}</td><td>{b.runs}</td><td>{b.wickets}</td></tr>)}
    </tbody></table></div>
    {m.result&&<p className="target-line">Last result · {m.result}</p>}
    {Object.entries(state.summaries).slice(-1).map(([seq,r]:[string,any])=><div className="summary" key={seq}><h3>Innings highlights</h3><p className="subtext">{r.source==='model'?'AI-selected highlights':'Database highlights'}</p>{r.highlights?.map((h:any)=><p key={h.id}>#{h.seq} · {h.text}</p>)}</div>)}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load',()=>void navigator.serviceWorker.register('/sw.js'))
