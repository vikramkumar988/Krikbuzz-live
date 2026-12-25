// Only run against the isolated app-fixture Compose service.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const base=process.argv[2]||'http://127.0.0.1:58083'
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw Error('Local fixture only')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function ready(origin){
  const end=Date.now()+30000
  while(Date.now()<end){
    try{const r=await fetch(origin+'/api/ready');if(r.ok)return}catch{}
    await sleep(500)
  }
  throw Error('Fixture service did not become ready')
}
await ready(base)
if(process.env.FIXTURE_B)await ready(process.env.FIXTURE_B)
async function req(path,body,token) {
  const r=await fetch(base+'/api'+path,{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})})
  return {status:r.status,body:await r.json(),headers:r.headers}
}
async function fan(){
  return (await req('/auth/signup',{email:randomUUID()+'@example.test',password:randomUUID(),name:'Fixture fan'})).body.token
}
assert.equal((await req('/matches/demo/snapshot')).body.aiEnabled,true)
const a=await fan(),b=await fan(),c=await fan()
const high=(await req('/matches')).body.find(m=>m.id==='demo').latestSeq
const url=new URL('/ws?matchId=demo&since='+high,base);url.protocol='ws:'
const ws=new WebSocket(url), notices=[]
ws.onmessage=({data})=>{const x=JSON.parse(data);if(x.type==='chat')notices.push(x.message)}
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j})
let other
if(process.env.FIXTURE_B){
  const u=new URL('/ws?matchId=demo&since='+high,process.env.FIXTURE_B);u.protocol='ws:'
  other=new WebSocket(u)
  other.onmessage=({data})=>{const x=JSON.parse(data);if(x.type==='chat')notices.push({...x.message,replica:true})}
  await new Promise((r,j)=>{other.onopen=r;other.onerror=j})
}
try {
  const calls=await Promise.all(Array.from({length:6},()=>req('/matches/demo/chat',{text:'Civil cricket discussion'},a)))
  const windowStart=Date.now()
  assert.equal(calls.filter(x=>x.status===200).length,5);assert.equal(calls.filter(x=>x.status===429).length,1)
  assert.equal((await req('/matches/demo/chat',{text:'fixture abuse'},b)).status,422)
  assert.equal((await req('/matches/demo/chat',{text:'fixture malformed'},b)).status,503)
  const id=randomUUID(), first=await req('/matches/demo/chat',{text:'Civil second fan',requestId:id},c)
  const retry=await req('/matches/demo/chat',{text:'Civil second fan',requestId:id},c)
  assert.equal(first.status,200);assert.equal(retry.body.message.id,first.body.message.id)
  const messages=(await req('/matches/demo/chat')).body.messages
  assert.ok(!messages.some(m=>['fixture abuse','fixture malformed'].includes(m.text)))
  for(let i=0;i<100&&!notices.some(m=>m.id===first.body.message.id);i++)await sleep(50)
  assert.ok(notices.some(m=>m.id===first.body.message.id))
  if(other){
    for(let i=0;i<100&&!notices.some(m=>m.id===first.body.message.id&&m.replica);i++)await sleep(50)
    assert.ok(notices.some(m=>m.id===first.body.message.id&&m.replica),'cross-replica chat missing')
  }
  const slow=req('/matches/demo/chat',{text:'fixture slow'},c)
  const answer=await req('/matches/demo/ask',{question:'Who will win?'},c)
  assert.equal(answer.status,200);assert.match(answer.body.answer,/No deliveries|recorded match data/)
  if(process.env.TEST_ADMIN_EMAIL&&process.env.TEST_ADMIN_PASSWORD){
    const admin=await req('/auth/login',{email:process.env.TEST_ADMIN_EMAIL,password:process.env.TEST_ADMIN_PASSWORD})
    assert.equal(admin.status,200)
    const token=admin.body.token
    const initial=(await req('/matches')).body.find(m=>m.id==='demo')
    let last=initial
    for(let i=0;i<100&&last.cycleId===initial.cycleId&&last.innings===initial.innings;i++){
      assert.equal((await req('/matches/demo/simulate',{},token)).status,200)
      last=(await req('/matches')).body.find(m=>m.id==='demo')
    }
    assert.ok(last.cycleId!==initial.cycleId||last.innings!==initial.innings,'innings did not close')
    const top=await req('/matches/demo/ask',{question:'Who is the top scorer?'},c)
    assert.equal(top.status,200)
    const future=await req('/matches/demo/ask',{question:'Who will win?'},c)
    assert.match(future.body.answer,/recorded match data/)
    const recap=await req('/matches/demo/ask',{question:'What changed while I was away?',scope:{fromSeq:1,toSeq:last.latestSeq,asOfSeq:last.latestSeq}},c)
    assert.equal(recap.status,200);assert.match(recap.body.answer,/deliveries/)
    const end=Date.now()+90000
    while(true){
      const d=(await req('/admin/diagnostics',undefined,token)).body
      const summaries=d.jobs.filter(j=>j.kind==='summary'&&j.status==='done').reduce((n,j)=>n+j.count,0)
      if(summaries&&d.coverage.finalized===d.coverage.eligible)break
      assert.ok(Date.now()<end,'fixture worker did not drain');await sleep(1000)
    }
    const snapshot=(await req('/matches/demo/snapshot')).body
    const summary=snapshot.ai.find(x=>x.kind==='summary'&&x.result.cycleId===initial.cycleId&&x.result.innings===initial.innings)
    assert.ok(summary,'newly completed innings was not summarized')
    assert.equal(summary.result.source,'model')
    assert.equal(summary.result.highlights.length,3)
    assert.equal(new Set(summary.result.highlights.map(h=>h.id)).size,3)
    for(const h of summary.result.highlights){
      const ball=snapshot.balls.find(b=>b.seq===h.seq)
      assert.ok(ball&&ball.cycleId===initial.cycleId&&ball.innings===initial.innings&&h.seq<=summary.seq)
      if(h.id.startsWith('ball:'))assert.ok(h.text.includes(ball.striker))
    }
    assert.ok(snapshot.ai.some(x=>x.kind==='commentary'&&x.result.source==='model-cache'))
  }
  await sleep(Math.max(0,10100-(Date.now()-windowStart)))
  assert.equal((await req('/matches/demo/chat',{text:'Civil after window'},a)).status,200)
  assert.equal((await slow).status,200)
  console.log('PASS isolated provider fixture: moderation, rate limits, idempotency, chat WS and grounded refusal'+(process.env.TEST_ADMIN_EMAIL?', commentary and innings summary':''))
} finally {ws.close();other?.close()}
