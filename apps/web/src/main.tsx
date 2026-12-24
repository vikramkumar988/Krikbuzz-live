import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api, ApiError, useLive, label, ballRuns, factualLine, type Ball, type PublicState, type Recap } from './live'
import { battingTeam, teams, overs } from '../../../packages/cricket/engine'
import { matchHighlights } from './highlights'
import { chip, Flash, HighlightList, Icon, Mark, MomentAnnouncement, ScorePanel, TeamBadge, ThemeSwitch } from './match-display'
import { Listen, PredictionForm, Replay, Suggestions, type Language } from './fan-tools'
import { Analysis } from './analysis'
import './style.css'
import './insights.css'
import { FanBar, ShareCard } from './fan-bar'
import { MatchTour } from './match-tour'
import { replayNumber, type Card } from './score-card'
import type { Crowd } from '../../../packages/cricket/reactions'
import './social.css'
import { Broadcast, CatchUp, Initials, ResultNote } from './broadcast'
import './broadcast.css'
import { Lineups } from './lineups'
import type { PlayerTarget } from './match-view'
import './match-centre.css'
import './match-details.css'
import type { Entry } from './match-extras'

const views={Feed:'live',Scorecard:'chart',Players:'players',Highlights:'flash',Insights:'trend'} as const
type MatchView=keyof typeof views
type Tab = 'Predict'|'Chat'|'Ask'
type Message = {id:number;text:string;name:string;created_at:string}
type User = {id:string;name:string;role:string}
type OverFilter = {over:number;cycleId:number;innings:number}
function App() {
  const [tab,setTab]=useState<Tab>('Predict'), [liveView,setLiveView]=useState<MatchView>('Feed')
  const [mobileLive,setMobileLive]=useState(()=>matchMedia('(max-width:680px)').matches), [compact,setCompact]=useState(false)
  const [language,setLanguage]=useState<Language>('English')
  const [previous,setPrevious]=useState(false)
  const [roster,setRoster]=useState<PlayerTarget>({team:teams[0].short})
  const [replayId,setReplayId]=useState(0)
  const [pauseReplay,setPauseReplay]=useState(false)
  const [card,setCard]=useState<Card|null>(null), [tour,setTour]=useState(false)
  const [crowd,setCrowd]=useState<Crowd|null>(null)
  const linkedBall=useRef(replayNumber(location.search))
  const [bigScreen,setBigScreen]=useState(false)
  useEffect(()=>{
    if(!bigScreen)return
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setBigScreen(false)}
    const narrow=matchMedia('(max-width:680px)')
    const exit=()=>{if(narrow.matches)setBigScreen(false)}
    document.addEventListener('keydown',escape)
    narrow.addEventListener('change',exit)
    return ()=>{document.removeEventListener('keydown',escape);narrow.removeEventListener('change',exit)}
  },[bigScreen])
  const [token,setToken]=useState(()=>sessionStorage.getItem('kb-token')||'')
  const [user,setUser]=useState<User|null>(null), [auth,setAuth]=useState(false), [authMode,setAuthMode]=useState<'login'|'signup'>('login')
  const [authError,setAuthError]=useState(''), [busy,setBusy]=useState(false)
  const [messages,setMessages]=useState<Message[]>([]), [draft,setDraft]=useState(''), [chatError,setChatError]=useState('')
  const [retrySeconds,setRetrySeconds]=useState(0), [sourceError,setSourceError]=useState('')
  const [question,setQuestion]=useState(''), [answer,setAnswer]=useState<{text:string;asOf:string;seqs:number[];source?:string}|null>(null), [askError,setAskError]=useState('')
  const [scope,setScope]=useState<Recap|null>(null), [historical,setHistorical]=useState<Ball|null>(null)
  const [recapIssue,setRecapIssue]=useState(false)
  const recapRequest=useRef(0)
  const [recapOpen,setRecapOpen]=useState(false), [recapBalls,setRecapBalls]=useState<Ball[]>([]), [recapMore,setRecapMore]=useState(false)
  const [bucket,setBucket]=useState(''), [predictionMsg,setPredictionMsg]=useState(''), [rankings,setRankings]=useState<any[]>([]), [mine,setMine]=useState<Entry[]>([])
  const picksVersion=useRef(0)
  const [cardInnings,setCardInnings]=useState('current'), [selectedOver,setSelectedOver]=useState<OverFilter|null>(null)
  const [voice,setVoice]=useState(false), [voiceError,setVoiceError]=useState(''), [pushMsg,setPushMsg]=useState('')
  const recognition=useRef<any>(null), requestId=useRef(''), lastDraft=useRef('')
  const chatCursor=useRef<number|null>(null)
  const addMessage=(m:Message)=>setMessages(old=>[...old.filter(x=>x.id!==m.id),m].sort((a,b)=>a.id-b.id).slice(-200))
  const {state,status,error,recap,progress,fresh,clearRecap}=useLive(e=>{
    if(e.type==='chat')addMessage(e.message)
    if(e.type==='reactions')setCrowd(e)
  })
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
    picksVersion.current++
    if (!token) {setUser(null);setMine([]);setPredictionMsg('');setAnswer(null);setAskError('');return}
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
    let refreshing=false
    const refresh=async()=>{
      if(refreshing)return
      refreshing=true
      const version=picksVersion.current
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
          fetchChat(),api<{rankings:any[];cycleId:number}>('/matches/demo/leaderboard'),
          token?api<{predictions:Entry[]}>('/matches/demo/predictions/me',undefined,token):Promise.resolve({predictions:[]})
        ])
        if(active){
          if(chat.messages.length)setMessages(old=>[...new Map([...old,...chat.messages].map(m=>[m.id,m])).values()].sort((a,b)=>a.id-b.id).slice(-200))
          setRankings(board.cycleId===state?.cycleId?board.rankings:[])
          if(token&&version===picksVersion.current)setMine(personal.predictions)
        }
      } catch(e) {
        if(active&&e instanceof ApiError&&e.status===401){sessionStorage.removeItem('kb-token');setToken('');setUser(null)}
      } finally {refreshing=false}
    }
    void refresh(); const t=setInterval(()=>void refresh(),5000)
    return ()=>{active=false;clearInterval(t)}
  },[status,token,state?.cycleId,target?.cycleId,target?.innings,target?.over])
  useEffect(()=>{setRankings([])},[state?.cycleId])
  useEffect(()=>{setBucket('');setPredictionMsg('')},[target?.cycleId,target?.innings,target?.over])
  useEffect(()=>{if((tab!=='Ask'||mobileLive||bigScreen)&&recognition.current){recognition.current.abort();recognition.current=null;setVoice(false)}},[tab,mobileLive,bigScreen])
  useEffect(()=>{
    if(!retrySeconds)return
    const timer=setTimeout(()=>setRetrySeconds(n=>Math.max(0,n-1)),1000)
    return ()=>clearTimeout(timer)
  },[retrySeconds])
  useEffect(()=>{
    setRecapBalls([]);setRecapMore(false);setRecapOpen(false);setRecapIssue(false)
    if(recap)void recapPage(recap.from)
    return ()=>{recapRequest.current++}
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
    if (!target || !bucket || historical || scope || status!=='Live' || needAuth()) return
    setBusy(true)
    const submittedTarget=targetKey
    const version=picksVersion.current
    try {
      await api('/matches/demo/predictions',{innings:target.innings,over:target.over,cycleId:target.cycleId,bucket},token)
      if(version!==picksVersion.current)return
      if(currentTarget.current===submittedTarget)setPredictionMsg('Prediction accepted.')
      const write=++picksVersion.current
      const result=await api<{predictions:Entry[]}>('/matches/demo/predictions/me',undefined,token)
      if(write===picksVersion.current)setMine(result.predictions)
    }
    catch(e){if(currentTarget.current===submittedTarget)setPredictionMsg((e as Error).message)} finally{setBusy(false)}
  }
  async function sendChat(e:React.FormEvent) {
    e.preventDefault(); if(!draft.trim()||retrySeconds>0||needAuth())return
    if(lastDraft.current!==draft){lastDraft.current=draft;requestId.current=crypto.randomUUID()}
    setBusy(true);setChatError('')
    try {const r=await api<{message:Message}>('/matches/demo/chat',{text:draft,requestId:requestId.current},token);addMessage(r.message);setDraft('');lastDraft.current=''}
    catch(e){if(e instanceof ApiError&&e.status===429)setRetrySeconds(e.retryAfter||10)
      else if(e instanceof ApiError&&e.status===503)setChatError('Moderation is unavailable. Your message was not posted. Try again or send a quick cheer.')
      else setChatError((e as Error).message)} finally{setBusy(false)}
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
    const r=new Speech();recognition.current=r;r.lang=language==='English'?'en-IN':'hi-IN';r.interimResults=false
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
  const inspect=React.useCallback((b:Ball)=>{
    setReplayId(n=>n+1);setPauseReplay(false)
    setBigScreen(false);setHistorical(b);setScope(null);setSourceError('')
    if(matchMedia('(max-width:680px)').matches)setMobileLive(true)
    requestAnimationFrame(()=>{
      const detail=document.querySelector<HTMLElement>('.historical-detail')
      detail?.focus({preventScroll:true});detail?.scrollIntoView({block:'start'})
    })
  },[])
  async function inspectSource(seq:number,asOf:number) {
    if(seq>asOf||seq<1)return
    const cached=state?.balls.find(b=>b.seq===seq)
    if(cached){inspect(cached);return}
    try {
      const r=await api<{balls:Ball[]}>('/matches/demo/evidence?asOfSeq='+asOf+'&seqs='+seq)
      if(r.balls[0]?.seq!==seq)throw Error()
      inspect(r.balls[0])
    } catch {setSourceError('This delivery is unavailable. Reconnect and try again.')}
  }
  useEffect(()=>{
    const seq=linkedBall.current
    if(!seq||!state||location.pathname!=='/'||(status!=='Live'&&status!=='Offline'))return
    const saved=state.balls.find(b=>b.seq===seq)
    if(!saved&&status==='Offline'){setSourceError('Reconnect to open this delivery.');return}
    linkedBall.current=undefined
    const url=new URL(location.href)
    url.searchParams.delete('ball')
    history.replaceState(history.state,'',url)
    if(seq>state.latestSeq){setSourceError('This delivery has not been recorded yet.');return}
    void inspectSource(seq,state.latestSeq)
  },[state?.latestSeq,status])
  function showCard(ball:Ball){
    const last=state?.state.lastResult
    setCard({ball,result:last&&last.cycleId===ball.cycleId&&ball.innings===2&&ball.inningsDone?last.text:undefined})
  }
  async function recapPage(first:number) {
    if(!recap)return
    const ticket=++recapRequest.current
    setRecapIssue(false)
    try{
      const r=await api<{balls:Ball[]}>('/matches/demo/history?since='+(first-1)+'&limit=100')
      const page=r.balls.filter(b=>b.seq<=recap.to)
      if(page.length!==Math.min(100,recap.to-first+1)||page.some((b,i)=>b.seq!==first+i))throw Error()
      if(ticket===recapRequest.current){setRecapBalls(page);setRecapMore(page.at(-1)!.seq<recap.to)}
    }catch{if(ticket===recapRequest.current)setRecapIssue(true)}
  }
  const currentPrediction=mine.find(p=>p.cycle_id===target?.cycleId&&p.innings===target?.innings&&p.over_no===target?.over)
  const changeTab=(t:Tab)=>{
    setTab(t);setMobileLive(false);setPauseReplay(true)
    if(t!=='Ask'){setScope(null);setHistorical(null)}
    if(t==='Ask'&&!matchMedia('(max-width:1050px)').matches)requestAnimationFrame(()=>document.getElementById('question')?.focus())
    if(matchMedia('(max-width:680px)').matches)requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'auto'}))
    else if(matchMedia('(max-width:1050px)').matches)requestAnimationFrame(()=>document.querySelector('.fan-panel')?.scrollIntoView({block:'start'}))
  }
  const goLive=()=>{setMobileLive(matchMedia('(max-width:680px)').matches);setLiveView('Feed');setSelectedOver(null);setScope(null);setHistorical(null);requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'auto'}))}
  const goScorecard=()=>{
    setMobileLive(true);setLiveView('Scorecard');setScope(null);setHistorical(null)
    requestAnimationFrame(()=>document.querySelector('.feed-panel')?.scrollIntoView({block:'start'}))
  }
  const setMatchView=(view:MatchView)=>{
    setLiveView(view)
    if(matchMedia('(max-width:680px)').matches)setMobileLive(true)
  }
  function openPlayers(team:string,player?:string){
    setBigScreen(false);setHistorical(null);setScope(null);setSelectedOver(null)
    setRoster({team,player});setMatchView('Players')
    requestAnimationFrame(()=>{
      const row=document.querySelector<HTMLElement>('.xi-player[aria-expanded=true]')
      const anchor=row??document.querySelector<HTMLElement>('.segmented .active')
      anchor?.focus({preventScroll:true})
      if(row)row.scrollIntoView({block:'center'})
      else document.querySelector('.feed-panel')?.scrollIntoView({block:'start'})
    })
  }
  function openReport(){
    setMatchView('Insights');setPrevious(true);setHistorical(null);setScope(null)
    requestAnimationFrame(()=>document.querySelector('.feed-panel')?.scrollIntoView({block:'start'}))
  }
  const highlights=React.useMemo(()=>state?matchHighlights(state):[],[state?.balls,state?.state,state?.latestSeq])
  return <div className={bigScreen?'app presenting':'app'}>
    <header className="topbar"><div className="top-inner">
      <a className="brand" href="/" aria-label="Krikbuzz Live home"><Mark/><span>Krikbuzz <b>Live</b></span></a>
      <div className="top-context"><span className="top-divider"/>Match centre</div>
      <div className="top-actions"><span role="status" className={'connection '+(status==='Live'?'online':'')}><i/>{status}</span>
        {state&&location.pathname!=='/admin'&&<button className="screen-button" aria-pressed={bigScreen} onClick={()=>{
          window.scrollTo({top:0});setBigScreen(!bigScreen)
        }}><Icon name={bigScreen?'collapse':'expand'} size={17}/>{bigScreen?'Exit big screen':'Big screen'}</button>}
        <ThemeSwitch/>
        <button className={'account '+(user?'signed-in':'')} aria-label={user?user.name:'Sign in'} onClick={()=>setAuth(true)}><Icon name="user" size={18}/><span>{user?user.name:'Sign in'}</span></button>
      </div>
    </div></header>
    {state&&(compact||(!mobileLive&&matchMedia('(max-width:680px)').matches))&&<div className="compact-score" aria-hidden="true">{state.battingTeam} <b>{state.score.runs}/{state.score.wickets}</b> <span>{state.score.overs} ov</span></div>}
    {location.pathname==='/admin'?<AdminPanel token={token} user={user} signIn={()=>setAuth(true)}/>:
    <main className={'page '+(mobileLive?'mobile-live':'')}>
      <div className="page-heading"><h1>{teams.map((t,i)=><React.Fragment key={t.short}>
        {i===1&&<span className="versus">vs</span>}
        <button className="team-link" disabled={!state} onClick={()=>openPlayers(t.short)}
          aria-label={t.name+' playing XI'} title={'View '+t.name+' players'}>
          <TeamBadge short={t.short}/>{t.name}<Icon name="chevron" size={15}/>
        </button>
      </React.Fragment>)}</h1>
        <div className="format"><Icon name="stadium" size={17}/>Simulated T5{state&&<span>Match {state.cycleId}</span>}</div></div>
      {!state?<section className="load-state" role="status">
        <div className="eyebrow">MATCH FEED</div>
        <h2>{status==='Offline'?'You are offline':error?'Match feed unavailable':'Loading match centre'}</h2>
        <p>{error?'We could not connect. Check your connection and try again.':status==='Offline'?'Connect to load the match.':'Connecting to the live match…'}</p>
        {!error&&status!=='Offline'&&<div className="loading-lines" aria-hidden="true"><i/><i/><i/></div>}
        {(error||status==='Offline')&&<button className="outline-button" onClick={()=>location.reload()}>Retry</button>}
      </section>:
      <div className="layout">
        <div className="primary">
          <ScorePanel state={state} status={status} fresh={fresh} openPlayers={openPlayers} inspect={inspect}
            effect={<Broadcast muted={!!(historical||scope||auth||tour||card)} story={highlights[0]} fresh={status==='Live'?fresh:null}/>} onPredict={()=>changeTab('Predict')} audio={<Listen ball={state.balls.at(-1)} live={status==='Live'} muted={!!historical||voice}/>}/>
          {progress&&<section className="history-detail"><label htmlFor="replay-progress">Recovering deliveries · {Math.max(0,progress.at-progress.from)} of {progress.through-progress.from}</label>
            <progress id="replay-progress" value={Math.max(0,progress.at-progress.from)} max={progress.through-progress.from}/></section>}
          <MomentAnnouncement story={highlights[0]} status={status} seq={state.latestSeq}/>
          {highlights[0]&&<Flash story={highlights[0]} inspect={inspect} currentMatch={state.cycleId} showAll={()=>{
            setBigScreen(false);setHistorical(null);setScope(null);setMatchView('Highlights')
            requestAnimationFrame(()=>{
              document.querySelector<HTMLElement>('.segmented .active')?.focus({preventScroll:true})
              document.querySelector('.feed-panel')?.scrollIntoView({block:'start'})
            })
          }}/>}
          <FanBar key={state.cycleId+'-'+(user?.id??'guest')} cycle={state.cycleId} latest={crowd}
            live={status==='Live'} token={user?token:''} signIn={()=>{
              if(user){sessionStorage.removeItem('kb-token');setUser(null);setToken('')}
              setAuthError('');setAuth(true)
            }} openTour={()=>setTour(true)} openCard={state.balls.length?()=>showCard(state.balls.at(-1)!):undefined}/>
          {sourceError&&<p className="feedback" role="alert">{sourceError}</p>}
          {recap&&<section className="recap">
            <button className="recap-head" type="button" onClick={()=>setRecapOpen(!recapOpen)} aria-expanded={recapOpen}>
              <span><strong><Icon name="live" size={16}/> Back live</strong> · {recap.count} {recap.count===1?'delivery':'deliveries'} · {recap.runs} {recap.runs===1?'run':'runs'} · {recap.wickets} {recap.wickets===1?'wicket':'wickets'}</span><Icon name="chevron"/>
            </button>
            {recapOpen&&<div className="recap-body"><p>While you were away · #{recap.from}–{recap.to}</p>
              {recapIssue&&<button className="text-button" onClick={()=>void recapPage(recap.from)}>Retry missed deliveries</button>}
              <CatchUp paused={!!(historical||scope||auth||tour||card)} key={recap.from} recap={recap} rows={recapBalls} inspect={inspect} clear={clearRecap} ask={()=>{
                changeTab('Ask');setScope(recap);setHistorical(null);setAnswer(null)
                setQuestion(language==='English'?'What changed while I was away?':language==='हिन्दी'?'मैंने क्या मिस किया?':'Maine kya miss kiya?')
              }}/>
              <div className="chips">{recapBalls.map(b=><button key={b.seq} className={chip(b)} onClick={()=>inspect(b)} aria-label={'Inspect delivery '+b.seq}>{label(b)}</button>)}</div>
              <div className="inline-actions">
                {recapBalls[0]?.seq>recap.from&&<button className="text-button" onClick={()=>void recapPage(Math.max(recap.from,recapBalls[0].seq-100))}>Previous deliveries</button>}
                {recapMore&&<button className="text-button" onClick={()=>void recapPage(recapBalls.at(-1)!.seq+1)}>Next deliveries</button>}
              </div>
            </div>}
          </section>}
          {historical&&<section className="history-detail historical-detail" tabIndex={-1}><div className="eyebrow">As of #{historical.seq} · Match {historical.cycleId} · Innings {historical.innings}</div><h3>{factualLine(historical)}</h3>
            <p>Before {historical.scoreAfter.runs-ballRuns(historical)}/{historical.scoreAfter.wickets-Number(historical.wicket)} · After {historical.scoreAfter.runs}/{historical.scoreAfter.wickets} · {historical.scoreAfter.overs} overs</p>
            <p>{historical.bowler} bowling · {historical.battingTeam} batting</p>
            <Replay key={replayId} ball={historical} state={state} step={setHistorical} paused={pauseReplay||bigScreen||auth||!!card||tour} resume={()=>setPauseReplay(false)}/>
            <div className="inline-actions"><button className="text-button" onClick={()=>{changeTab('Ask');setQuestion('What was the score after delivery '+historical.seq+'?')}}>Ask about this ball</button>
            <button className="text-button" onClick={()=>showCard(historical)}>Share this ball</button>
            <button className="text-button muted" onClick={()=>{setHistorical(null);setScope(null);window.scrollTo({top:0})}}>Return to live</button></div></section>}
          <section className="feed-panel">
            <div className="section-head">
            <div className="segmented" role="group" aria-label="Match view">
              {(Object.keys(views) as MatchView[]).map(v=><button key={v} aria-pressed={liveView===v} className={liveView===v?'active':''}
                onClick={()=>{
                  if(v==='Players'){openPlayers(state.battingTeam);return}
                  setMatchView(v);setSelectedOver(null);setPrevious(false)
                }}><Icon name={views[v]} size={17}/>{v}</button>)}
            </div>
            </div>
            {liveView==='Players'?<Lineups state={state} target={roster} select={setRoster} inspect={inspect}/>:
            liveView==='Insights'?<Analysis share={showCard} state={state} inspect={inspect} previous={previous} setPrevious={setPrevious} jump={inspectSource}/>:
            liveView==='Highlights'?<HighlightList state={state} stories={highlights} inspect={inspect} inspectSource={inspectSource}/>:
            liveView==='Feed'?<Feed state={state} inspect={inspect} selectedOver={selectedOver} mine={mine} clearOver={()=>setSelectedOver(null)}/>:
            <Scorecard state={state} inspectSource={inspectSource} selection={cardInnings} setSelection={setCardInnings} selectOver={f=>{setSelectedOver(f);setMatchView('Feed');requestAnimationFrame(()=>document.querySelector('.feed-panel')?.scrollIntoView({block:'start'}))}}/>}
          </section>
        </div>
        <aside className="side">
          <section className="fan-panel">
            <div className="fan-heading"><h2>Fan zone</h2><span><Icon name="ball" size={15}/> T5</span></div>
            <nav className="fan-tabs" aria-label="Fan zone"><button className={'live-tab '+(mobileLive&&liveView!=='Scorecard'?'active':'')} onClick={goLive} aria-current={mobileLive&&liveView!=='Scorecard'?'page':undefined}><Icon name="live"/>Live</button>
              <button className={'card-tab '+(mobileLive&&liveView==='Scorecard'?'active':'')} onClick={goScorecard} aria-current={mobileLive&&liveView==='Scorecard'?'page':undefined}><Icon name="chart"/>Scorecard</button>
              {(['Predict','Chat','Ask'] as const).map(t=><button key={t} className={!mobileLive&&tab===t?'active':''} onClick={()=>changeTab(t)} aria-current={!mobileLive&&tab===t?'page':undefined}><Icon name={t.toLowerCase()}/>{t}</button>)}</nav>
            {tab==='Predict'&& <div className="fan-content">
              <h3>Predict the over</h3>
              <p className="subtext">Pick the total runs for the next open over.</p>
              {target&&<div className="target-line"><span>Innings {target.innings} · Over {target.over}<small>Match {target.cycleId}</small></span><b>{status!=='Live'?'PAUSED':currentPrediction?'LOCKED':'OPEN'}</b></div>}
              <div className="bucket-list" role="group" aria-label="Predicted runs">{['0-5','6-10','11+'].map(b=><button key={b} aria-pressed={(currentPrediction?.bucket??bucket)===b} className={(currentPrediction?.bucket??bucket)===b?'chosen':''} onClick={()=>setBucket(b)} disabled={!target||!!currentPrediction||!!historical||status!=='Live'}><i aria-hidden="true"/><strong>{b}</strong><span>runs</span></button>)}</div>
              <button className="primary-button" disabled={busy||!target||!bucket||!!currentPrediction||!!historical||status!=='Live'} onClick={()=>void submitPrediction()}>{currentPrediction?'Prediction submitted':'Commit prediction'}<Icon name="arrow" size={18}/></button>
              {(predictionMsg||historical)&&<p className={'feedback '+(predictionMsg==='Prediction accepted.'&&!historical?'success':'')} role="status">{historical?'Return to live to predict.':predictionMsg}</p>}
              <p className="fineprint">10 pts for an exact pick · 3 pts for an adjacent range</p>
              {user&&<ResultNote picks={mine}/>}
              {user&&<PredictionForm key={user.id} picks={mine} rank={rankings.find(r=>r.id===user.id)} cycle={state.cycleId}/>}
              <div className="rule"/><div className="small-title"><Icon name="trophy" size={19}/> Leaderboard</div>
              {rankings.length?<ol className="rank-list">{rankings.slice(0,5).map(r=><li key={r.id} className={r.id===user?.id?'your-rank':''}><span className="rank-number" data-rank={r.rank}>{r.rank}</span><Initials name={r.name}/><span className="rank-name">{r.name}{r.id===user?.id?' · You':''}</span><b>{r.points} pts</b></li>)}</ol>:<div className="empty-ranks"><p>Rankings appear after the first over with predictions.</p></div>}
              {rankings.length>0&&<p className="fineprint">Ties are ordered by name, then account ID.</p>}
            </div>}
            {tab==='Chat'&&<div className="fan-content"><h3>Match chat</h3><p className="subtext">Messages appear after moderation.</p>
              <div className="chat-list" aria-label="Chat messages">{messages.length?messages.slice(-60).map(m=><div className="message" key={m.id}><Initials name={m.name}/><b>{m.name}</b><p>{m.text}</p></div>):<p className="empty-copy">No approved messages yet.</p>}</div>
              <div className="cheers" role="group" aria-label="Quick cheers">{['Great shot!','Well played!','क्या शॉट है!'].map(q=><button key={q} onClick={()=>{setDraft(q);setChatError('');document.getElementById('chat-draft')?.focus()}}>{q}</button>)}</div>
              <form onSubmit={sendChat}><label htmlFor="chat-draft">Message</label><textarea id="chat-draft" maxLength={500} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Share your take…"/>
              <button className="primary-button" disabled={busy||retrySeconds>0||!draft.trim()||status!=='Live'}>{retrySeconds?'Try again in '+retrySeconds+'s':'Send message'} <Icon name="arrow" size={18}/></button></form>
              {retrySeconds>0&&<p className="feedback" role="alert">Five messages in ten seconds. Your draft is saved.</p>}
              {chatError&&<p className="feedback" role="alert">{chatError}</p>}
            </div>}
            {tab==='Ask'&&<div className="fan-content intelligence">
              <div className="intel-head"><span><Icon name="ask" size={23}/></span>
                <div><small>Match intelligence</small><h3>Ask the match</h3></div>
              </div>
              <p className="subtext">Answers use recorded deliveries.</p>
              {!historical&&!scope&&state.balls.length>0&&<button className="ask-moment" onClick={()=>{
                const ball=state.balls.at(-1)!
                setHistorical(ball);setAnswer(null);setPauseReplay(true);setReplayId(id=>id+1)
                setQuestion(language==='English'?'What was the score after delivery '+ball.seq+'?':language==='हिन्दी'?'अभी स्कोर क्या है?':'Score kya hai?')
                document.getElementById('question')?.focus()
              }}><span className={chip(state.balls.at(-1)!)}>{label(state.balls.at(-1)!)}</span><span>
              <small>Ask about #{state.latestSeq}</small><b>{factualLine(state.balls.at(-1)!)}</b></span><Icon name="arrow" size={16}/></button>}
              {scope&&<p className="target-line">Scope #{scope.from}–{scope.to} <button className="text-button" onClick={()=>setScope(null)}>Clear</button></p>}
              {historical&&<p className="target-line">As of #{historical.seq} <button className="text-button" onClick={()=>setHistorical(null)}>Clear</button></p>}
              <Suggestions language={language} choose={q=>{setQuestion(q);setAnswer(null);document.getElementById('question')?.focus()}} setLanguage={setLanguage} scope={scope?'recap':historical?'ball':'live'}/>
              <form onSubmit={askQuestion}><label htmlFor="question">Your question</label><textarea id="question" value={question} maxLength={500} onChange={e=>setQuestion(e.target.value)} placeholder="Ask about the match…"/>
                <div className="ask-actions"><button type="button" className="outline-button" onClick={startVoice}><Icon name="mic" size={18}/>{voice?'Cancel':'Voice'}</button><button className="primary-button" disabled={busy||!question.trim()||status!=='Live'}>Ask <Icon name="arrow" size={18}/></button></div></form>
              {(askError||voiceError)&&<p className="feedback" role="alert">{askError||voiceError}</p>}
                {answer&&<div className="answer" role="status"><div className="eyebrow"><Icon name="ask" size={16}/> AS OF #{answer.asOf} · {answer.source==='model'?'AI interpretation':'Database fallback'}</div><p>{answer.text}</p>
                {answer.seqs.length>0&&<details className="evidence"><summary>View evidence · {answer.seqs.length} {answer.seqs.length===1?'delivery':'deliveries'}</summary><div className="source-list">{answer.seqs.map(n=><button key={n} onClick={()=>void inspectSource(n,Number(answer.asOf))}>#{n}</button>)}</div></details>}</div>}
            </div>}
          </section>
          {state.state.lastResult&&<section className="previous"><Icon name="trophy" size={18}/><div><small>Previous result · Match {state.state.lastResult.cycleId}</small><strong>{state.state.lastResult.text}</strong><button className="text-button" onClick={openReport}>Read match report <Icon name="arrow" size={15}/></button></div></section>}
          <section className="notes-panel"><div className="small-title"><Icon name="bell" size={18}/> Wicket alerts</div><p className="subtext">Get a notification when a wicket falls.</p><button className="outline-button" onClick={()=>void togglePush()}>Manage alerts</button>{pushMsg&&<p className="fineprint" role="status">{pushMsg}</p>}</section>
        </aside>
      </div>}
      <footer>KRIKBUZZ LIVE <span>·</span> Simulated cricket match centre</footer>
    </main>}
    {card&&<ShareCard card={card} close={()=>setCard(null)}/>}
    {tour&&state&&<MatchTour state={state} highlight={highlights[0]?.ball} close={()=>setTour(false)}
      inspect={inspect} report={openReport} insights={()=>{
        setMatchView('Insights');setPrevious(false);setHistorical(null);setScope(null)
        requestAnimationFrame(()=>{
          document.querySelector<HTMLButtonElement>('.segmented .active')?.focus({preventScroll:true})
          document.querySelector('.feed-panel')?.scrollIntoView({block:'start'})
        })
      }} predict={()=>{changeTab('Predict');requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.fan-tabs .active')?.focus())}}
      ask={()=>{
        setHistorical(null);setScope(null);changeTab('Ask')
        if(!question)setQuestion(language==='English'?'What is the current score?':language==='हिन्दी'?'अभी स्कोर क्या है?':'Score kya hai?')
        requestAnimationFrame(()=>document.getElementById('question')?.focus())
      }}/>}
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
const FeedRow=React.memo(function FeedRow({ball:b,text,cached,cycle,inspect}:{
  ball:Ball;text?:string;cached:boolean;cycle:number;inspect:(b:Ball)=>void
}) {
  const source=cached?'Cached AI style':'Match data'
  return <button className="feed-row" onClick={()=>inspect(b)} title={source}>
    <span className={chip(b)}>{label(b)}</span>
    <span className="feed-copy"><b>{text||factualLine(b)}</b>
      <small>{b.battingTeam} · {b.cycleId!==cycle?'Match '+b.cycleId+' · ':''}Over {b.over} · #{b.seq}
        <span className="sr-only"> · {source}</span>
      </small>
    </span>
    <span className="feed-score">{b.scoreAfter.runs}/{b.scoreAfter.wickets}<small>{b.scoreAfter.overs} ov</small></span><Icon name="right" size={15}/>
  </button>
})
function Feed({state,inspect,selectedOver,clearOver,mine}:{state:PublicState;inspect:(b:Ball)=>void;selectedOver:OverFilter|null;clearOver:()=>void;mine:any[]}) {
  const [filtered,setFiltered]=useState<{scope:OverFilter;balls:Ball[]}|null>(null)
  const [visibleHigh,setVisibleHigh]=useState(state.latestSeq)
  const feed=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!feed.current||feed.current.getBoundingClientRect().top>-80)setVisibleHigh(state.latestSeq)
  },[state.latestSeq])
  useEffect(()=>{
    let active=true
    if(!selectedOver){setFiltered(null);return}
    const q=new URLSearchParams(Object.entries(selectedOver).map(([k,v])=>[k,String(v)]))
    void api<{balls:Ball[]}>('/matches/demo/over?'+q).then(r=>{if(active)setFiltered({scope:selectedOver,balls:r.balls})}).catch(()=>{})
    return ()=>{active=false}
  },[selectedOver,state.latestSeq])
  const rows=selectedOver?(filtered?.scope===selectedOver?filtered.balls:state.balls.filter(b=>b.over===selectedOver.over&&b.cycleId===selectedOver.cycleId&&b.innings===selectedOver.innings)).slice().reverse():
    state.balls.filter(b=>b.seq<=visibleHigh).reverse().slice(0,18)
  const prediction=selectedOver&&mine.find(p=>p.cycle_id===selectedOver.cycleId&&p.innings===selectedOver.innings&&p.over_no===selectedOver.over)
  const styled=rows.filter(b=>state.origins?.[b.seq]==='model-cache').length
  return <div className="feed" ref={feed}>
    <div className="feed-key"><h2>Ball by ball</h2><span>{styled===0?'Match data':styled===rows.length?'Cached AI style':styled+' of '+rows.length+' · Cached AI style'}</span></div>
    {!selectedOver&&state.latestSeq>visibleHigh&&<button className="outline-button" onClick={()=>{setVisibleHigh(state.latestSeq);feed.current?.scrollIntoView({block:'start'})}}>New balls · {state.latestSeq-visibleHigh}</button>}
    {selectedOver!==null&&<div className="filter-row">Cycle {selectedOver.cycleId} · I{selectedOver.innings} · Over {selectedOver.over} {prediction&&<b>{prediction.points??0} pts · {prediction.status}</b>}<button className="text-button" onClick={clearOver}>Clear filter</button></div>}
    {rows.length?rows.map(b=><FeedRow key={b.seq} ball={b} text={state.lines[b.seq]} cached={state.origins?.[b.seq]==='model-cache'}
      cycle={state.cycleId} inspect={inspect}/>):<p className="subtext">The first delivery will appear here shortly.</p>}
  </div>
}
function Scorecard({state,selection,setSelection,selectOver,inspectSource}:{state:PublicState;inspectSource:(seq:number,at:number)=>Promise<void>;selection:string;setSelection:(s:string)=>void;selectOver:(f:OverFilter)=>void}) {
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
    {opt.key.startsWith('last')&&m.lastResult&&<p className="target-line">Result · {m.lastResult.text}</p>}
    {Object.entries(state.summaries).filter(([,r])=>r.cycleId===(opt.key.startsWith('last')?m.lastResult?.cycleId:m.cycleId)&&r.innings===(opt.key==='first'||opt.key==='last1'?1:opt.key==='last2'?2:m.innings)).map(([seq,r]:[string,any])=><div className="summary" key={seq}><h3>Innings highlights</h3><p className="subtext">{r.source==='model'?'AI-selected highlights':'Database highlights'}</p>{r.highlights?.map((h:any)=><button className="feed-row" key={h.id} onClick={()=>void inspectSource(h.seq,Number(seq))}>#{h.seq} · {h.text}</button>)}</div>)}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load',()=>void navigator.serviceWorker.register('/sw.js'))
