// Node 24. Run only against your own deployment. No external dependencies.
import assert from 'node:assert/strict'
const base = new URL(process.argv[2] || 'http://localhost:3000')
const n = Number(process.argv[3] || 50), count = Number(process.argv[4] || 30)
assert([n,count].every(Number.isSafeInteger) && n>=1 && n<=50 && count>=3 && count<=300)
const sleep = ms => new Promise(r=>setTimeout(r,ms))
const get = async path => {
 const r = await fetch(new URL('/api/'+path,base),{signal:AbortSignal.timeout(10000)})
 assert.equal(r.status,200,path)
 return r.json()
}
const sockets = new Set()
let failure
async function until(test,label,ms=15000){
 const end=Date.now()+ms
 while(!test()){
  if(failure) throw failure
  assert(Date.now()<end,'timeout '+label)
  await sleep(10)
 }
 if(failure) throw failure
}
function connect(since){
 const url = new URL('/ws?matchId=demo&since='+since,base)
 url.protocol=base.protocol==='https:'?'wss:':'ws:'
 const ws=new WebSocket(url), seen=new Map()
 sockets.add(ws)
 const client={ws,seen,last:since,closed:false}
 ws.onerror=()=>{failure ||= Error('socket error')}
 ws.onclose=()=>{if(!client.closed)failure ||= Error('unexpected disconnect')}
 ws.onmessage=({data})=>{
  const at=Date.now()
  try{
   const b=JSON.parse(data)
   if(b.type!=='ball')return
   assert.equal(b.seq,client.last+1,'gap, duplicate or reorder after '+client.last)
   assert(Number.isSafeInteger(b.recordedAtMs),'expected recordedAtMs in epoch ms')
   client.last=b.seq
   seen.set(b.seq,{at,time:b.recordedAtMs})
  }catch(e){failure ||= e}
 }
 client.stop=()=>{client.closed=true;ws.close()}
 return client
}
try {
 assert.deepEqual(await get('health'),{status:'ok'})
 const matches=await get('matches')
 const start=(matches.matches??matches).find(x=>x.id==='demo')?.latestSeq
 assert(Number.isSafeInteger(start)&&start>=0,'expected demo.latestSeq')
 const group=Array.from({length:n},()=>connect(start))
 await until(()=>group.every(c=>c.ws.readyState===1),'open')
 const high=()=>Math.max(...group.map(c=>c.last))
 const first=high()+2, last=first+count-1
 await until(()=>group.every(c=>c.last>=last),'live window',(count+3)*3200+5000)
 const delays=[], spreads=[]
 let maxGap=0
 for(let s=first;s<=last;s++){
  const row=group.map(c=>c.seen.get(s))
  const ts=row[0].time
  assert(row.every(x=>x.time===ts),'timestamps disagree')
  maxGap=Math.max(maxGap,ts-group[0].seen.get(s-1).time)
  delays.push(...row.map(x=>x.at-ts))
  spreads.push(Math.max(...row.map(x=>x.at))-Math.min(...row.map(x=>x.at)))
 }
 delays.sort((a,b)=>a-b)
 const stats={clients:n,balls:count,deliveries:delays.length,first,last,minMs:delays[0],
 p95Ms:delays[Math.ceil(.95*delays.length)-1],maxMs:delays.at(-1),
 worstSpreadMs:Math.max(...spreads),maxBallGapMs:maxGap,over1s:delays.filter(d=>d>1000).length}
 console.log(JSON.stringify(stats))
 const cursor=group[0].last
 group[0].stop()
 const history=async()=> (await get('matches/demo/balls?since='+cursor)).balls
 let missed=[]
 for(let i=0;i<18;i++){
  await sleep(750)
  missed=await history()
  if(missed.length>=3)break
 }
 assert(missed.length>=3,'insufficient REST replay')
 missed.forEach((b,i)=>assert.equal(b.seq,cursor+i+1))
 const re=connect(cursor), target=missed.at(-1).seq+2
 await until(()=>re.last>=target,'replay to live')
 for(const b of missed)assert.equal(re.seen.get(b.seq).time,b.recordedAtMs)
 console.log('Replay checked',cursor+1,'through',target)
 assert(stats.minMs>=0,'clock mismatch, synchronize both hosts')
 assert(stats.maxMs<=1000,'slow delivery')
 assert(maxGap<=3000,'simulator gap')
 if(failure)throw failure
 console.log('PASS for sampled window only. Absolute timing requires synchronized clocks.')
} finally {
 for(const ws of sockets)ws.close()
}
