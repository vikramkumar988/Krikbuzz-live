import { advance, describeMatch, type Delivery } from '../../../packages/cricket/engine'
import { beginRecovery, recoveryRange } from './recovery'
export type Ball = {
  type:'ball'; matchId:string; seq:number; recordedAtMs:number; cycleId:number; innings:number; over:number
  striker:string; nonStriker:string; bowler:string; battingTeam:string; bowlingTeam:string
  batRuns:number; extras:{wide:number;noBall:number}; wicket:boolean; legalBalls:number
  scoreAfter:{runs:number;wickets:number;legal:number;overs:string;crr:number|null}; inningsDone:boolean
}
export type MatchView = ReturnType<typeof describeMatch>
type Summary = {
  cycleId:number; innings:1|2; source:string; score:Ball['scoreAfter']
  highlights:{id:string;seq:number;text:string}[]
}
type Job = {seq:number;kind:string;result:unknown}
export type PublicState = MatchView & {balls:Ball[]; lines:Record<number,string>; origins?:Record<number,string>; summaries:Record<number,Summary>; aiEnabled:boolean}

// Old servers returned completed push jobs among the AI rows. Old browsers
// also persisted their null results under the delivery number in IndexedDB.
function isSummary(r:any):r is Summary {
  return Number.isSafeInteger(r?.cycleId)&&r.cycleId>0&&(r.innings===1||r.innings===2)
    &&Number.isSafeInteger(r.score?.runs)&&Number.isSafeInteger(r.score?.wickets)
    &&Array.isArray(r.highlights)&&r.highlights.every((h:any)=>
      typeof h?.id==='string'&&Number.isSafeInteger(h.seq)&&typeof h.text==='string')
}
function recentSummaries(values:Record<number,Summary>) {
  return Object.fromEntries(Object.entries(values).filter(([,r])=>isSummary(r))
    .sort(([a],[b])=>Number(a)-Number(b)).slice(-6))
}
function matchContent(jobs:Job[],previous?:PublicState) {
  const lines={...previous?.lines},origins={...previous?.origins},summaries={...previous?.summaries}
  for(const job of jobs){
    if(!Number.isSafeInteger(job?.seq)||job.seq<1)continue
    const {kind,seq,result}=job
    if(kind==='summary'&&isSummary(result))summaries[seq]=result
    if(kind==='commentary'&&result&&typeof result==='object'&&'text' in result&&typeof result.text==='string'){
      lines[seq]=result.text
      origins[seq]='source' in result&&result.source==='model-cache'?'model-cache':'deterministic'
    }
  }
  return {lines,origins,summaries:recentSummaries(summaries)}
}
export type Recap = {from:number;to:number;count:number;runs:number;wickets:number;boundaries:number;legal:number;groups:{cycleId:number;innings:number;runs:number;wickets:number;count:number}[]}
export const ballRuns = (b:Ball) => b.batRuns+b.extras.wide+b.extras.noBall
export const label = (b:Ball) => b.wicket?'W':b.extras.wide?'Wd':b.extras.noBall?'Nb'+(b.batRuns?'+'+b.batRuns:''):String(b.batRuns)
export function factualLine(b:Ball) {
  return b.striker+' · '+(b.wicket?'wicket':b.extras.wide?'wide':b.extras.noBall?'no-ball'+(b.batRuns?' + '+b.batRuns+' off the bat':''):b.batRuns===4?'four':b.batRuns===6?'six':b.batRuns===0?'dot ball':b.batRuns+' run'+(b.batRuns===1?'':'s'))
}
let database: Promise<IDBDatabase> | undefined
function db() {
  return database??=new Promise((resolve,reject)=>{
    const r=indexedDB.open('krikbuzz-public',1)
    r.onupgradeneeded=()=>r.result.createObjectStore('snapshots')
    r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error)
  })
}
async function load(): Promise<(PublicState & {recoveryCursor?:number})|undefined> {
  const d=await db()
  return new Promise((resolve,reject)=>{
    const r=d.transaction('snapshots').objectStore('snapshots').get('demo')
    r.onsuccess=()=>{
      const cached=r.result
      if(cached)cached.summaries=recentSummaries(cached.summaries??{})
      resolve(cached)
    }
    r.onerror=()=>reject(r.error)
  })
}
async function save(s:PublicState,recoveryCursor?:number) {
  const d=await db()
  await new Promise<void>((resolve,reject)=>{
    const t=d.transaction('snapshots','readwrite')
    const store=t.objectStore('snapshots'), get=store.get('demo')
    get.onsuccess=()=>{
      const old=get.result as PublicState|undefined
      if(!old||s.latestSeq>=old.latestSeq){
        const lines=Object.fromEntries(Object.entries({...old?.lines,...s.lines}).filter(([n])=>Number(n)>s.latestSeq-240))
        const summaries=recentSummaries({...old?.summaries,...s.summaries})
        const origins=Object.fromEntries(Object.entries({...old?.origins,...s.origins}).filter(([n])=>Number(n)>s.latestSeq-240))
        store.put({...s,recoveryCursor,lines,summaries,origins},'demo')
      }
    }
    t.oncomplete=()=>resolve(); t.onerror=()=>reject(t.error)
  })
}
export class ApiError extends Error {
  constructor(public status:number,message:string,public retryAfter?:number) { super(message) }
}
export async function api<T=any>(path:string, body?:unknown, token?:string):Promise<T> {
  const r=await fetch('/api'+path,{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})})
  const data=await r.json()
  if (!r.ok) throw new ApiError(r.status,data.error||'Request failed',Number(r.headers.get('Retry-After')))
  return data
}
export function useLive(onNotice:(v:any)=>void) {
  const {useEffect,useState,useRef}=ReactHooks
  const [state,setState]=useState<PublicState|null>(null)
  const [fresh,setFresh]=useState<number|null>(null)
  const [status,setStatus]=useState('Connecting')
  const [error,setError]=useState('')
  const [recap,setRecap]=useState<Recap|null>(null)
  const [progress,setProgress]=useState<{from:number;through:number;at:number}|null>(null)
  const noticeRef=useRef(onNotice); noticeRef.current=onNotice
  useEffect(()=>{
    let active=true, socket:WebSocket|undefined, current:PublicState|undefined, away:number|undefined
    let retry:ReturnType<typeof setTimeout>|undefined, attempts=0
    const commit=(s:PublicState,checkpoint=true)=>{
      current=s
      if(!active||!checkpoint)return
      setState(s)
      void save(s,away).catch(()=>{})
    }
    const markAway=()=>{
      if(!current)return
      setState(current)
      away=beginRecovery(away,current.latestSeq)
      void save(current,away).catch(()=>{})
    }
    const makeRecap=async(from:number,to:number)=>{
      const groups:Recap['groups']=[]
      let at=from-1, count=0,runs=0,wickets=0,boundaries=0,legal=0
      while (at<to && active) {
        const {balls}=await api<{balls:Ball[]}>('/matches/demo/history?since='+at+'&limit=200')
        if (!balls.length) throw Error('Incomplete recovery')
        for (const b of balls) {
          if (b.seq>to) break
          if (b.seq!==at+1) throw Error('Recovery gap')
          let g=groups.at(-1)
          if (!g || g.cycleId!==b.cycleId || g.innings!==b.innings) {
            g={cycleId:b.cycleId,innings:b.innings,runs:0,wickets:0,count:0}; groups.push(g)
          }
          const n=ballRuns(b); g.runs+=n; g.wickets+=Number(b.wicket); g.count++
          runs+=n; wickets+=Number(b.wicket); count++; at=b.seq
          boundaries+=Number(b.batRuns===4||b.batRuns===6)
          legal+=Number(!b.extras.wide&&!b.extras.noBall)
        }
      }
      if(active && at===to)setRecap({from,to,count,runs,wickets,groups,boundaries,legal})
    }
    const schedule=()=>{
      if (!active) return
      setStatus(navigator.onLine?'Reconnecting':'Offline')
      clearTimeout(retry)
      retry=setTimeout(()=>void connect(),Math.min(10000,700*2**Math.min(attempts++,4))+Math.random()*300)
    }
    const connect=async()=>{
      if (!active) return
      if (!navigator.onLine) { schedule(); return }
      try {
        const freshSnapshot=!current
        if (!current) {
          const snap=await api<MatchView & {balls:Ball[];ai:Job[];aiEnabled:boolean}>('/matches/demo/snapshot')
          if (!active) return
          const {ai,...match}=snap
          commit({...match,...matchContent(ai)})
        }
        const url=new URL('/ws',location.href); url.protocol=location.protocol==='https:'?'wss:':'ws:'
        url.searchParams.set('matchId','demo'); url.searchParams.set('since',String(current!.latestSeq))
        let caughtUp=false,replayed=0
        socket=new WebSocket(url)
        socket.onopen=()=>{if(active){setStatus('Recovering');setError('');attempts=0}}
        socket.onmessage=({data})=>{
          if (!active || !current) return
          try {
            const event=JSON.parse(data)
            if (event.type==='ball') {
              const b=event as Ball
              if (b.seq<=current.latestSeq) return
              if (b.seq!==current.latestSeq+1) throw Error('Sequence gap')
              if(caughtUp&&document.visibilityState==='visible')setFresh(b.seq)
              const input:Delivery={batRuns:b.batRuns,wide:!!b.extras.wide,noBall:!!b.extras.noBall,wicket:b.wicket}
              const m=advance(current.state,input).match
              const lines=Object.fromEntries(Object.entries(current.lines).filter(([n])=>Number(n)>b.seq-240))
              const origins=Object.fromEntries(Object.entries(current.origins??{}).filter(([n])=>Number(n)>b.seq-240))
              // Apply every ball in order. Publish the first replayed ball and batches,
              // then flush the exact cursor at interruption or replay completion.
              const checkpoint=caughtUp||++replayed===1||replayed%32===0
              commit({...current,...describeMatch(m,b.seq),lines,origins,balls:[...current.balls,b].slice(-240)},checkpoint)
              if(!caughtUp&&checkpoint)setProgress(p=>p?{...p,at:Math.min(b.seq,p.through)}:null)
            } else if(event.type==='replay_start') {
              if(away!==undefined&&event.through>away)setProgress({from:away,through:event.through,at:current.latestSeq})
            } else if (event.type==='replay_complete') {
              setProgress(null)
              if(replayed)commit(current)
              caughtUp=true
              setStatus('Live')
              // A complete cold snapshot already covers every event through this
              // cursor. A replay or an unfinished job can race the handshake.
              const needsRefresh=!freshSnapshot||replayed>0||current.balls.some(b=>
                !current!.lines[b.seq]||(b.inningsDone&&!current!.summaries[b.seq]))
              if(needsRefresh)void api<{ai:Job[];aiEnabled:boolean}>('/matches/demo/snapshot').then(snap=>{
                if(!active||!current)return
                commit({...current,...matchContent(snap.ai,current),aiEnabled:snap.aiEnabled})
              }).catch(()=>{})
              const range=recoveryRange(away,event.seq), original=away, recoveringSocket=socket
              if (range) {
                void makeRecap(range.from,range.to).then(()=>{
                  if(active&&socket===recoveringSocket&&socket?.readyState===WebSocket.OPEN&&away===original){
                    away=undefined
                    if(current)void save(current).catch(()=>{})
                  }
                }).catch(()=>{if(active)setError('Recovery recap could not be loaded. It will be retried on reconnect.')})
              } else if(away!==undefined) {
                away=undefined
                void save(current).catch(()=>{})
              }
            } else if (event.type==='commentary') {
              if(event.seq>current.latestSeq-240)commit({...current,lines:{...current.lines,[event.seq]:event.text},origins:{...current.origins,[event.seq]:event.source}})
            } else if (event.type==='summary') {
              const seq=event.seq
              if(Number.isSafeInteger(seq)&&seq>0&&isSummary(event))
                commit({...current,summaries:recentSummaries({...current.summaries,[seq]:event})})
            } else noticeRef.current(event)
          } catch { socket?.close() }
        }
        socket.onclose=()=>{
          if (!active) return
          setProgress(null)
          setFresh(null)
          markAway()
          schedule()
        }
        socket.onerror=()=>socket?.close()
      } catch (e) { if(active){setError((e as Error).message);schedule()} }
    }
    const offline=()=>{setFresh(null);markAway();setStatus('Offline');socket?.close()}
    const online=()=>{clearTimeout(retry); if (!socket || socket.readyState===WebSocket.CLOSED) void connect()}
    window.addEventListener('offline',offline); window.addEventListener('online',online)
    void (async()=>{
      try { const cached=await load(); if(cached&&active){away=beginRecovery(cached.recoveryCursor,cached.latestSeq);current=cached;setState(cached)} } catch {}
      if(active) await connect()
    })()
    return ()=>{active=false;clearTimeout(retry);socket?.close();window.removeEventListener('offline',offline);window.removeEventListener('online',online)}
  },[])
  return {state,status,error,recap,progress,fresh,clearRecap:()=>setRecap(null)}
}
// Keep the hook imports together for the connection lifecycle.
import * as ReactHooks from 'react'
