// Supplement the independent checker with per-client receipts and a clock range.
// Target only an authorized deployment whose frontend and database share one VM.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
const origin=new URL(process.argv[2])
assert.ok(origin.protocol==='https:'&&origin.href===origin.origin+'/'&&process.argv[3]==='--authorized')
const count=Number(process.argv[4]||30)
assert.ok([30,100].includes(count))
const start=Date.now(),directory='evidence/private/delivery-'+start
await mkdir(directory,{recursive:true})
const samples=[], clients=[], errors=[]
let finished=false
const read=async path=>{
  const r=await fetch(new URL(path,origin),{redirect:'error',signal:AbortSignal.timeout(12000)})
  assert.equal(r.status,200)
  return r.json()
}
const revision=(await read('/api/version')).revision
async function sample(){
  const sent=Date.now()
  try{
    const r=await fetch(new URL('/index.html',origin),{method:'HEAD',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)})
    const received=Date.now(),date=Date.parse(r.headers.get('date'))
    if(r.ok&&Number.isFinite(date))samples.push({sent,received,date})
  }catch{} // A failed sample cannot narrow the clock interval.
}
const clock=(async()=>{while(!finished){await sample();await sleep(900)}})()
const report={origin:origin.origin,start,revision,clients:50,balls:count,errors,samples}
try{
  const {latestSeq:cursor}=await read('/api/matches/demo/snapshot')
  const ws=new URL('/ws?matchId=demo&since='+cursor,origin)
  ws.protocol='wss:'
  for(let i=0;i<50;i++){
    const socket=new WebSocket(ws)
    const peer={socket,last:cursor,rows:[],live:false}
    clients.push(peer)
    socket.onmessage=e=>{
      const at=Date.now(),m=JSON.parse(e.data)
      if(m.type==='replay_complete')peer.live=true
      if(m.type!=='ball')return
      if(m.seq!==peer.last+1)errors.push({i,after:peer.last,received:m.seq})
      peer.last=m.seq
      peer.rows.push([m.seq,m.recordedAtMs,at])
    }
    socket.onerror=()=>errors.push({i,error:'socket'})
    socket.onclose=()=>{if(!finished)errors.push({i,error:'closed'})}
    await sleep(100)
  }
  async function until(test,ms){
    const deadline=Date.now()+ms
    while(!test()){
      assert.equal(errors.length,0)
      assert.ok(Date.now()<deadline,'timeout')
      await sleep(50)
    }
  }
  await until(()=>clients.every(p=>p.live),30000)
  const first=Math.max(...clients.map(c=>c.last))+2,last=first+count-1
  await until(()=>clients.every(c=>c.last>=last),count*3200+14000)
  const delays=[]
  let spread=0
  for(let seq=first;seq<=last;seq++){
    const rows=clients.map(c=>c.rows.find(r=>r[0]===seq))
    assert.ok(rows.every(r=>r&&Number.isSafeInteger(r[1])&&r[1]===rows[0][1]))
    const received=rows.map(r=>r[2])
    spread=Math.max(spread,Math.max(...received)-Math.min(...received))
    delays.push(...rows.map(r=>r[2]-r[1]))
  }
  delays.sort((a,b)=>a-b)
  // Nginx truncates Date to seconds. The server generated it between send and
  // receive. Assume a stable clock difference throughout the sample.
  const lower=Math.max(...samples.map(s=>s.date-s.received))
  const upper=Math.min(...samples.map(s=>s.date+1000-s.sent))
  const bounded=samples.length>=5&&lower<=upper&&delays[0]+upper>=0
  const stats={first,last,receipts:delays.length,spread,rawMin:delays[0],rawMax:delays.at(-1),
    samples:samples.length,lower,upper,bounded,p95Upper:bounded?delays[Math.ceil(.95*delays.length)-1]+upper:null,
    maxUpper:bounded?delays.at(-1)+upper:null,definitelyLate:bounded?delays.filter(d=>d+lower>1000).length:null}
  report.stats=stats
  console.log(stats)
  assert.equal(errors.length,0)
  if(!bounded||stats.maxUpper>1000)process.exitCode=1
}finally{
  finished=true
  report.end=Date.now()
  for(const c of clients)c.socket.close()
  await clock
  await writeFile(directory+'/sample.json',JSON.stringify({...report,receipts:clients.map(p=>p.rows)}))
  console.log('Saved',directory)
}
