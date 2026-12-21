import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
const a=process.env.APP_A||'http://127.0.0.1:58080',b=process.env.APP_B||'http://127.0.0.1:58082',proxy=process.env.APP_PROXY||'http://127.0.0.1:58081'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function get(base,path,body,token) {
  const r=await fetch(base+'/api'+path,{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})})
  assert.equal(r.status,200,path);return r.json()
}
const start=(await get(a,'/matches'))[0].latestSeq
const sockets=[], received=[new Map(),new Map(),new Map()]
let failed
function connect(base,i){
  const url=new URL('/ws?matchId=demo&since='+start,base);url.protocol='ws:'
  const ws=new WebSocket(url);sockets.push(ws);let last=start
  ws.onmessage=({data})=>{try{
    const x=JSON.parse(data)
    if(x.type==='ball'){assert.equal(x.seq,last+1);last=x.seq;received[i].set(x.seq,x)}
  }catch(e){failed=e}}
  ws.onerror=()=>{failed=Error('socket error')}
  return ws
}
async function through(seq) {
  const end=Date.now()+30000
  while(received.some(m=>!m.has(seq))){if(failed)throw failed;assert.ok(Date.now()<end,'delivery timeout');await sleep(30)}
  const first=received[0].get(seq)
  for(const m of received)assert.deepEqual(m.get(seq),first)
}
let stopped=false
try {
  for(const [i,base] of [a,b,proxy].entries())connect(base,i)
  await through(start+2)
  const email=randomUUID()+'@example.test',password=randomUUID()
  const user=await get(a,'/auth/signup',{email,password,name:'Replica test'})
  assert.equal((await get(b,'/auth/me',undefined,user.token)).user.id,user.user.id)
  const target=(await get(a,'/matches'))[0].nextPrediction
  const prediction=await fetch(a+'/api/matches/demo/predictions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+user.token},
    body:JSON.stringify({...target,bucket:'0-5'})})
  if(prediction.status===200)assert.ok((await get(b,'/matches/demo/predictions/me',undefined,user.token)).predictions.length)
  else assert.equal(prediction.status,409)
  if(process.env.TEST_REDIS_OUTAGE==='1'){
    execFileSync('docker',['compose','stop','redis'],{stdio:'pipe'});stopped=true
    const at=Math.max(...received.map(m=>Math.max(...m.keys())))
    await through(at+3)
    execFileSync('docker',['compose','start','redis'],{stdio:'pipe'});stopped=false
    await through(at+5)
  }
  console.log('PASS shared durable stream across A, B and proxy; shared session and prediction'+(process.env.TEST_REDIS_OUTAGE==='1'?'; Redis outage read repair':''))
} finally {
  for(const ws of sockets)ws.close()
  if(stopped)execFileSync('docker',['compose','start','redis'],{stdio:'pipe'})
}
