// Integration checks for an isolated database and two local application instances.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import NativeWebSocket from 'ws'
import { newMatch, advance } from '../dist/server/packages/cricket/engine.js'
const [a,b]=process.argv.slice(2)
for(const url of [a,b,process.env.DATABASE_URL])
  assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname),'Local infrastructure only')
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:2})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function req(base,path,body,token){
  const r=await fetch(base+'/api'+path,{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})})
  return {status:r.status,body:await r.json()}
}
const email=randomUUID()+'@example.test',password=randomUUID()
let socket
try {
  const signup=await req(a,'/auth/signup',{email,password,name:'Isolation fan',role:'admin'})
  assert.equal(signup.status,200);assert.equal(signup.body.user.role,'fan')
  const token=signup.body.token
  assert.equal((await req(b,'/auth/me',undefined,token)).status,200)
  const state=(await pool.query("SELECT state FROM matches WHERE id='demo'")).rows[0].state
  await pool.query('INSERT INTO matches(id,state) VALUES($1,$2)',['other-match',state])
  const high=(await req(a,'/matches')).body.find(m=>m.id==='demo').latestSeq
  assert.equal((await req(a,'/matches/demo/balls?since='+String(high+1000))).status,400)
  const current=await req(a,'/matches/demo/balls?since='+high)
  assert.equal(current.status,200)
  const missingApi=await fetch(a+'/api/no-such-route')
  assert.equal(missingApi.status,404)
  async function upgradeStatus(path){
    return new Promise((resolve,reject)=>{
      const ws=new NativeWebSocket(a.replace('http:','ws:')+path)
      ws.on('unexpected-response',(req,res)=>{resolve(res.statusCode);req.destroy()})
      ws.on('open',()=>{ws.close();reject(Error('Unexpected successful upgrade'))})
      ws.on('error',e=>{if(!e.message.includes('closed before the connection'))reject(e)})
    })
  }
  assert.equal(await upgradeStatus('/ws?matchId=missing&since=0'),404)
  assert.equal(await upgradeStatus('/ws?matchId=demo&since='+String(high+1000)),400)
  const url=new URL('/ws?matchId=demo&since='+high,b);url.protocol='ws:'
  socket=new WebSocket(url)
  const notices=[],balls=[]
  socket.onmessage=({data})=>{const x=JSON.parse(data);if(x.type==='chat')notices.push(x);if(x.type==='ball')balls.push(x)}
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject})
  const requestId=randomUUID()
  const msg=await req(a,'/matches/other-match/chat',{text:'Other match discussion',requestId},token)
  assert.equal(msg.status,200)
  assert.equal((await req(a,'/matches/demo/chat',{text:'Other match discussion',requestId},token)).status,409)
  assert.equal((await req(a,'/matches/other-match/chat',{text:'Changed text',requestId},token)).status,409)
  const local=await req(a,'/matches/demo/chat',{text:'Demo match discussion'},token)
  assert.equal(local.status,200)
  for(let i=0;i<100&&!notices.some(n=>n.message.id===local.body.message.id);i++)await sleep(50)
  assert.ok(notices.some(n=>n.message.id===local.body.message.id),'Cross-instance chat missing')
  await sleep(300)
  assert.ok(!notices.some(n=>n.message.id===msg.body.message.id),'Other match chat leaked')
  for(let i=0;i<150&&!balls.length;i++)await sleep(50)
  assert.ok(balls.length,'No live delivery received')
  const history=(await req(a,'/matches/demo/balls?since='+(balls[0].seq-1))).body.balls
  assert.deepEqual(balls[0],history.find(b=>b.seq===balls[0].seq),'REST and WS payloads differ')
  assert.ok(!(await req(a,'/matches/demo/chat')).body.messages.some(m=>m.id===msg.body.message.id))
  assert.equal((await req(a,'/matches/other-match/chat')).body.messages[0].id,msg.body.message.id)
  // A boundary question without a selected range belongs to the current innings.
  let match=newMatch()
  await pool.query('INSERT INTO matches(id,state) VALUES($1,$2)',['ask-scope',match])
  for(let seq=1;seq<=31;seq++){
    const input={batRuns:seq===1?6:seq===31?4:0,wide:false,noBall:false,wicket:false}
    const out=advance(match,input);match=out.match
    const ball={type:'ball',matchId:'ask-scope',seq,recordedAtMs:1,...out.detail,
      batRuns:input.batRuns,extras:{wide:0,noBall:0},wicket:false}
    await pool.query('INSERT INTO balls(match_id,seq,payload) VALUES($1,$2,$3)',['ask-scope',seq,ball])
  }
  await pool.query('UPDATE matches SET state=$1,latest_seq=31 WHERE id=$2',[match,'ask-scope'])
  const boundaries=await req(a,'/matches/ask-scope/ask',{question:'How many runs came from fours and sixes?'},token)
  assert.equal(boundaries.status,200)
  assert.match(boundaries.body.answer,/^4 runs came from fours and sixes\./)
  const recap=await req(a,'/matches/ask-scope/ask',{question:'How many runs came from fours and sixes?',
    scope:{fromSeq:1,toSeq:31,asOfSeq:31}},token)
  assert.match(recap.body.answer,/^10 runs came from fours and sixes\./)
  // The fixture deliberately classifies this as a wicket question.
  const unsupported=await req(a,'/matches/ask-scope/ask',{question:'Who caught the last wicket?'},token)
  assert.match(unsupported.body.answer,/recorded match data/)
  const empty=await req(a,'/matches/ask-scope/ask',{question:'What is the score?',scope:{asOfSeq:0}},token)
  assert.match(empty.body.answer,/No deliveries/)
  await pool.query('UPDATE sessions SET expires_at=now()-interval \'1 second\' WHERE user_id=$1',[signup.body.user.id])
  assert.equal((await req(b,'/auth/me',undefined,token)).status,401)
  console.log('PASS cross-instance sessions, expired token, chat match isolation and request ID conflicts')
} finally {
  socket?.close()
  await pool.end()
}
