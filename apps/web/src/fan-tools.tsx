import React, { useEffect, useRef, useState } from 'react'
import { accuracy, type Range, type Entry } from './match-extras'
import { api, label, type Ball, type PublicState } from './live'
import { chip } from './match-display'

export function PredictionForm({picks,rank,cycle}:{picks:Entry[];rank?:{rank:number;points:number};cycle:number}){
  const [range,setRange]=useState<Range>('All matches')
  const [expanded,expand]=useState(false), [limit,more]=useState(10)
  const form=React.useMemo(()=>accuracy(picks,cycle,range),[picks,cycle,range])
  const badges=[form.exact&&'First exact pick',form.best>=3&&'Three in a row',form.points>=50&&'50 points'].filter(Boolean)
  return <section className="personal" aria-label="Your prediction results">
    <div className="personal-head"><strong>Your accuracy</strong><span>Match {cycle} · {rank?'#'+rank.rank+' · '+rank.points+' pts':'Unranked'}</span></div>
    <div className="switch-seven samples" role="group" aria-label="Accuracy range">
      {(['All matches','This match','Last 10'] as const).map(r=><button key={r} aria-pressed={range===r} onClick={()=>setRange(r)}>{r}</button>)}
    </div>
    {!form.count?<p className="fineprint">{range==='This match'?'No settled predictions in this match.':'Your stats appear after your first over settles.'}</p>:<>
      <div className="personal-stats"><div><b>{form.accuracy}%</b>Exact</div><div><b>{form.streak}</b>Streak</div><div><b>{form.best}</b>Best</div><div><b>{form.points}</b>Points</div></div>
      <div className="accuracy-line" aria-hidden="true">{[form.exact,form.adjacent,form.miss].map((count,i)=><i key={i} style={{width:100*count/form.count+'%'}}/>)}</div>
      <div className="accuracy-key"><span>{form.exact} exact</span><span>{form.adjacent} adjacent</span><span>{form.miss} missed</span></div>
      <div className="by-bucket">
        <b>Runs picked</b><b>Exact / settled</b><b>Hit rate</b>
        {form.breakdown.map(row=><React.Fragment key={row.bucket}>
          <span>{row.bucket}</span><span>{row.exact} / {row.count}</span>
          <strong>{row.accuracy===null?'—':row.accuracy+'%'}</strong>
        </React.Fragment>)}
      </div>
      <p className="fineprint">{form.count} settled · Only exact picks count toward accuracy and streaks. Pending and void picks are excluded.</p>
      {!!badges.length&&<div className="badges">{badges.map(name=><span key={String(name)}>{name}</span>)}</div>}
    </>}
    <details onToggle={e=>expand(e.currentTarget.open)}><summary>Your prediction history</summary>
      {expanded&&<div className="pick-history">{!picks.length&&<p>No predictions yet.</p>}{picks.slice(0,limit).map(p=><div key={p.id}>
        <small>Match {p.cycle_id} · Inn {p.innings} · Over {p.over_no}</small>
        <div>Pick {p.bucket} {p.status==='settled'&&<>· Actual {p.actual}</>}<strong>{p.status==='settled'?(p.points===10?'Exact':p.points===3?'Adjacent':'Miss')+' · '+p.points+' pts':p.status==='void'?'Void · excluded':'Pending'}</strong></div>
      </div>)}{limit<picks.length&&<button className="text-button" onClick={()=>more(n=>n+10)}>Show older picks</button>}</div>}
    </details>
  </section>
}

const prompts={
  English:['Who is the top scorer?','What is the current score?','Who took the last wicket?','Current partnership','Who scored the most runs through boundaries?','Which over changed the match the most?','Explain the current match situation','Which bowler had the best economy?','Compare both teams after 3 overs','What happened in the last over?'],
  हिन्दी:['अभी स्कोर क्या है?','कितने रन चाहिए?','पिछले ओवर में क्या हुआ?','सबसे ज्यादा छक्के किसने मारे?','साझेदारी कितनी है?','आखिरी विकेट किसने लिया?','सबसे ज्यादा रन किसने बनाए?','रन रेट क्या है?'],
  Hinglish:['Abhi kitne run chahiye?','Pichle over mein kya hua?','Sabse zyada six kisne maare?','Score kya hai?','Partnership kitni hai?','Last wicket kisne liya?','Top scorer kaun hai?','Run rate kya hai?']
}
export type Language=keyof typeof prompts
export function Suggestions({language,choose,setLanguage,scope}:{language:Language;choose:(q:string)=>void;setLanguage:(v:Language)=>void;scope:'recap'|'ball'|'live'}) {
  const [more,setMore]=useState(false)
  const list=prompts[language]
  const recap=language==='English'?['What changed while I was away?','How many runs came from boundaries?','How many extras in the recap?']:language==='हिन्दी'?['मैंने क्या मिस किया?','कितने छक्के लगे?']:['Maine kya miss kiya?','Kitne six lage?']
  const options=scope==='recap'?recap:scope==='ball'?[list[language==='English'?1:language==='हिन्दी'?0:3],'How many extras?','How many runs came from boundaries?']:list
  return <>
    <div className="languages" role="group" aria-label="Question language">{(Object.keys(prompts) as Language[]).map(l=><button key={l} type="button" aria-pressed={language===l} onClick={()=>{setMore(false);setLanguage(l)}}>{l}</button>)}</div>
    <div className="suggestions">{options.slice(0,more?undefined:3).map(q=><button type="button" key={q} onClick={()=>choose(q)}>{q}</button>)}
      {options.length>3&&<button className="more-prompts" aria-expanded={more} onClick={()=>setMore(!more)}>{more?'Fewer questions':'+ More questions'}</button>}
    </div>
  </>
}

export function Replay({ball,state,step,paused,resume}:{ball:Ball;state:PublicState;step:(b:Ball)=>void;paused:boolean;resume:()=>void}){
  // Freeze this over on entry. Live deliveries do not change the end of playback.
  const [start]=useState(()=>({ball,cutoff:state.latestSeq,rows:state.balls.filter(b=>b.cycleId===ball.cycleId&&b.innings===ball.innings&&b.over===ball.over)}))
  const [rows,setRows]=useState(start.rows)
  const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1)
  const [problem,setProblem]=useState('')
  const index=rows.findIndex(b=>b.seq===ball.seq)
  useEffect(()=>{
    let active=true
    const first=start.rows[0]
    if(first&&(first.seq===1||state.balls.some(b=>b.seq===first.seq-1))&&start.rows.some(b=>b.seq===start.ball.seq))return
    const query=new URLSearchParams({cycleId:String(start.ball.cycleId),innings:String(start.ball.innings),over:String(start.ball.over)})
    void api<{balls:Ball[]}>('/matches/demo/over?'+query).then(r=>{
      if(!active)return
      const events=r.balls.filter(b=>b.seq<=start.cutoff)
      if(!events.some(b=>b.seq===start.ball.seq))throw Error()
      setRows(events)
    }).catch(()=>{if(active)setProblem('Full over unavailable. Showing saved deliveries only.')})
    return ()=>{active=false}
  },[start])
  useEffect(()=>{if(paused)setPlaying(false)},[paused])
  useEffect(()=>{
    if(!playing||paused)return
    if(index<0||index+1>=rows.length){setPlaying(false);return}
    const timer=setTimeout(()=>step(rows[index+1]),1600/speed)
    return ()=>clearTimeout(timer)
  },[index,playing,speed,rows,paused,step])
  const seek=(i:number)=>{setPlaying(false);if(rows[i])step(rows[i])}
  return <div className="replay" aria-label="Over replay" role="group">
    <div className="replay-head"><b>Replay · Over {ball.over}</b><small>{index>=0?'Delivery '+(index+1)+' of '+rows.length:'Loading over'}</small></div>
    {problem&&<p role="status">{problem}</p>}
    {index>=0&&<>
      <div className="replay-steps">{rows.map((b,i)=><button key={b.seq} aria-label={'Replay delivery '+b.seq+', '+label(b)} className={chip(b)} aria-current={i===index?'step':undefined} onClick={()=>seek(i)}>{label(b)}</button>)}</div>
      <div className="playback">
        <button aria-label="Previous ball" disabled={index===0} onClick={()=>seek(index-1)}>‹</button>
        <button className="play" disabled={rows.length<2} onClick={()=>{resume();if(index===rows.length-1)step(rows[0]);setPlaying(!playing)}}>{playing?'Pause':index===rows.length-1?'Replay':'Play'}</button>
        <button aria-label="Next ball" disabled={index===rows.length-1} onClick={()=>seek(index+1)}>›</button>
        <select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[0.5,1,2].map(n=><option key={n} value={n}>{n}×</option>)}</select>
      </div>
    </>}
  </div>
}

function spokenLine(b:Ball) {
  const outcome=b.wicket?'wicket':b.extras.wide?'wide':b.extras.noBall?'no ball, '+b.batRuns+' off the bat':
    b.batRuns===0?'dot ball':b.batRuns===4?'four':b.batRuns===6?'six':b.batRuns+(b.batRuns===1?' run':' runs')
  return b.striker+', '+outcome
}
export function Listen({ball,live,muted}:{ball?:Ball;live:boolean;muted:boolean}) {
  const [enabled,setEnabled]=useState(false),[error,setError]=useState('')
  const last=useRef(ball?.seq),active=useRef<SpeechSynthesisUtterance|null>(null)
  const pending=useRef<Ball|null>(null),deadline=useRef<number|undefined>(undefined)
  const cancel=()=>{
    clearTimeout(deadline.current)
    pending.current=null
    if(active.current){active.current=null;window.speechSynthesis.cancel()}
  }
  function speak(b:Ball){
    // Preserve the current sentence and keep only the freshest waiting ball.
    if(active.current){pending.current=b;return}
    try{
      const synth=window.speechSynthesis
      if(!synth||!window.SpeechSynthesisUtterance)throw Error()
      const voices=synth.getVoices().filter(v=>v.localService&&/^en[-_]/i.test(v.lang))
      const voice=voices.find(v=>v.default)||voices.find(v=>v.lang==='en-IN')||voices[0]
      if(!voice)throw Error()
      const phrase=new SpeechSynthesisUtterance(spokenLine(b))
      phrase.lang=voice.lang;phrase.voice=voice;phrase.rate=1.1
      phrase.onend=()=>{
        if(active.current!==phrase)return
        clearTimeout(deadline.current)
        active.current=null
        const next=pending.current
        pending.current=null
        if(next)speak(next)
      }
      const unavailable=()=>{
        if(active.current!==phrase)return
        cancel();setEnabled(false);setError('Audio unavailable. Check your device voice and try again.')
      }
      phrase.onerror=unavailable
      active.current=phrase
      deadline.current=window.setTimeout(unavailable,8000)
      synth.speak(phrase)
    }catch{cancel();setEnabled(false);setError('No local English voice available. Try a browser with an installed voice.')}
  }
  useEffect(()=>{window.speechSynthesis?.getVoices();return cancel},[])
  useEffect(()=>{
    if(!live||muted){cancel();setEnabled(false)}
    else if(enabled&&ball&&last.current!==undefined&&ball.seq===last.current+1)speak(ball)
    last.current=ball?.seq
  },[live,muted,enabled,ball?.seq])
  return <div className="audio-control">
    <button disabled={!live||!ball||muted} aria-label="Audio commentary" title="On-device audio commentary" aria-pressed={enabled} onClick={()=>{
      setError('')
      if(enabled){cancel();setEnabled(false)}
      else if(ball){last.current=ball.seq;setEnabled(true);speak(ball)}
    }}>
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/></svg>
      {enabled?'Mute':'Listen'}
    </button>
    {error&&<small role="status">{error}</small>}
  </div>
}
