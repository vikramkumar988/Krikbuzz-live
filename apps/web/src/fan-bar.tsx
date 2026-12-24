import React, { useEffect, useRef, useState } from 'react'
import { api, ApiError } from './live'
import { kinds, mergeCrowd, type Crowd, type Vote, type Reaction } from '../../../packages/cricket/reactions'
import { cardText, paintCard, type Card } from './score-card'
import { Icon } from './match-display'

const faces={
  fire:<><path fill="#fc722d" d="M12 1c0 6-8 8-8 14a8 8 0 1 0 16 0c0-4-2-7-4-8 0 2-1 3-2 3 2-4 0-7-2-9Z"/><path fill="#ffe66b" d="M12 12c0 3-4 4-4 7a4 4 0 0 0 8 0c0-3-2-4-4-7Z"/></>,
  love:<path fill="#f04b68" d="M12 22 3 13C-3 6 6-2 12 5c6-7 15 1 9 8Z"/>,
  wow:<><circle cx="12" cy="12" r="11" fill="#ffc543"/><g fill="#532913"><ellipse cx="8" cy="9" rx="1.5" ry="2"/><ellipse cx="16" cy="9" rx="1.5" ry="2"/><ellipse cx="12" cy="16" rx="3" ry="4"/></g></>,
  nervous:<><circle cx="12" cy="12" r="11" fill="#ffca4b"/><path d="m5 9 4-1m4 0 4 1M7 17q5-6 10 0" stroke="#532913" strokeWidth="2" strokeLinecap="round" fill="none"/><path d="M20 1q-7 11 0 11t0-11" fill="#3eacf5"/></>
}
const names={fire:'On fire',love:'Love it',wow:'Wow',nervous:'Nervous'}
const path='/matches/demo/reactions'
type Props={cycle:number;latest:Crowd|null;live:boolean;token:string;signIn:()=>void;openCard?:()=>void;openTour:()=>void}

export function FanBar({cycle,latest,live,token,signIn,openCard,openTour}:Props){
  const [crowd,setCrowd]=useState<Crowd|null>(null),[mine,setMine]=useState<Reaction|null>(null)
  const [pending,setPending]=useState(false),[message,setMessage]=useState(''),[refresh,retry]=useState(0)
  const mineRevision=useRef(-1)
  const seen=useRef<Crowd|null>(null)
  const [rise,float]=useState<{key:Reaction;revision:number}|null>(null)
  useEffect(()=>{
    const previous=seen.current
    seen.current=live?crowd:null
    if(!previous||!crowd||crowd.revision<=previous.revision||!live||document.hidden)return
    const key=kinds.find(k=>crowd.counts[k]>previous.counts[k])
    if(key)float({key,revision:crowd.revision})
  },[crowd,live])
  function accept(v:Vote){
    if(v.cycleId!==cycle)return
    setCrowd(old=>mergeCrowd(old,v,cycle))
    if(v.revision>=mineRevision.current){mineRevision.current=v.revision;setMine(v.mine)}
    setMessage('')
  }
  useEffect(()=>{if(latest)setCrowd(old=>mergeCrowd(old,latest,cycle))},[latest,cycle])
  useEffect(()=>{
    if(!live)return
    let active=true
    const update=()=>{void api<Vote>(path,undefined,token).then(v=>{if(active)accept(v)}).catch(()=>{
      if(active)setMessage('Reactions unavailable.')
    })}
    update()
    window.addEventListener('focus',update)
    return ()=>{active=false;window.removeEventListener('focus',update)}
  },[live,cycle,token,refresh])
  async function react(key:Reaction){
    if(!token){signIn();return}
    if(!live||pending)return
    setPending(true)
    try{accept(await api<Vote>(path,{cycleId:cycle,reaction:mine===key?null:key},token))}
    catch(e){
      if(e instanceof ApiError&&e.status===401){signIn();return}
      setMessage(e instanceof ApiError&&e.status===429?'Wait one second to change your reaction.':
        e instanceof ApiError&&e.status===409?'This match has ended.':'Reaction could not be saved.')
    }finally{setPending(false)}
  }
  return <section className="fan-bar" aria-label="Match actions">
    <div className="pulse-row">
      <span className="pulse-label"><Icon name="live" size={17}/>Fan pulse</span>
      <div className="faces" role="group" aria-label={'One reaction per fan for match '+cycle}>
        {kinds.map(k=><button key={k} disabled={!live||pending} aria-pressed={mine===k}
          title={names[k]+(mine===k?' · Remove reaction':'')} onClick={()=>void react(k)}
          aria-label={names[k]+(crowd?', '+crowd.counts[k]:'')+(mine===k?', remove reaction':'')}>
          <svg aria-hidden="true" viewBox="0 0 24 24">{faces[k]}</svg>
          {rise?.key===k&&<svg className="rising-face" key={rise.revision} aria-hidden="true" viewBox="0 0 24 24"
            onAnimationEnd={()=>float(old=>old?.revision===rise.revision?null:old)}>{faces[k]}</svg>}
          <span>{crowd?new Intl.NumberFormat('en',{notation:'compact'}).format(crowd.counts[k]):'–'}</span>
        </button>)}
      </div>
      <div className="match-tools">
        <button className="tour-button" onClick={openTour} aria-label="Match tour"><Icon name="tour" size={17}/><span>Tour</span></button>
        <button className="share-button" onClick={openCard} disabled={!openCard} aria-label="Share scorecard"><Icon name="share" size={17}/><span>Share</span></button>
      </div>
    </div>
    {message&&live&&<div role="status" className="pulse-error">{message} {message==='Reactions unavailable.'&&<button onClick={()=>retry(n=>n+1)}>Retry</button>}</div>}
  </section>
}

export function Sheet({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dialog=ref.current!
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog className="fan-sheet" ref={ref} aria-labelledby="sheet-title" onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="sheet-body">
      <div className="sheet-heading"><h2 id="sheet-title">{title}</h2><button aria-label="Close" onClick={close}>×</button></div>
      {children}
    </div>
  </dialog>
}

export function ShareCard({card,close}:{card:Card;close:()=>void}){
  const ref=useRef<HTMLCanvasElement>(null)
  const [file,setFile]=useState<File|null>(null),[message,setMessage]=useState(''),[manual,setManual]=useState('')
  const b=card.ball, text=cardText(card)
  const url=new URL('/?ball='+b.seq,location.origin).href
  useEffect(()=>{
    let active=true
    const unavailable=()=>setMessage('Image unavailable. You can still copy the score.')
    try{
      const canvas=ref.current!
      paintCard(canvas,card)
      canvas.toBlob(blob=>{
        if(!active)return
        if(blob)setFile(new File([blob],'krikbuzz-'+b.cycleId+'-'+b.seq+'.png',{type:'image/png'}))
        else unavailable()
      },'image/png')
    }catch{unavailable()}
    return ()=>{active=false}
  },[card])
  function download(){
    if(!file)return
    const link=document.createElement('a')
    link.download=file.name;link.href=URL.createObjectURL(file);link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  async function copy(value:string){
    try{await navigator.clipboard.writeText(value);setManual('');setMessage(value===url?'Replay link copied.':'Score copied.')}
    catch{setManual(value);setMessage('Select and copy the text below.')}
  }
  async function share(){
    if(!file)return
    try{await navigator.share({title:'KrikBuzz Live',files:[file]})}
    catch(e){if((e as Error).name!=='AbortError')setMessage('Sharing unavailable. Download the image instead.')}
  }
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  return <Sheet title="Share scorecard" close={close}>
    <p className="sheet-note">Match {b.cycleId} · Frozen at delivery #{b.seq}</p>
    <canvas ref={ref} role="img" aria-label={text}>{text}</canvas>
    <div className="export-buttons">
      <button className="primary-button" disabled={!file} onClick={download}><Icon name="download"/>Download PNG</button>
      {file&&navigator.canShare?.({files:[file]})&&<button className="outline-button" onClick={()=>void share()}>Share image</button>}
    </div>
    <div className="copy-actions">
      <button onClick={()=>void copy(text)}>Copy score</button>
      <button onClick={()=>void copy(url)}>Copy replay link</button>
    </div>
    {local&&<p className="sheet-note">This replay link works on this computer. Send the PNG to share elsewhere.</p>}
    {message&&<p role="status" className="copy-status">{message}</p>}
    {manual&&<textarea readOnly aria-label="Copy manually" value={manual} autoFocus onFocus={e=>e.target.select()}/>}
  </Sheet>
}
