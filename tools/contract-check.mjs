import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const base=process.argv[2]||'http://127.0.0.1:58080'
async function req(path,body,token) {
  const r=await fetch(base+'/api'+path,{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})})
  return {status:r.status,body:await r.json()}
}
assert.deepEqual((await req('/health')).body,{status:'ok'})
const list=(await req('/matches')).body, match=list.find(m=>m.id==='demo')
assert.ok(match)
assert.equal((await req('/matches/no-such-match/balls?since=0')).status,404)
assert.equal((await req('/matches/demo/balls?since=-1')).status,400)
const history=(await req('/matches/demo/balls?since=0')).body.balls
assert.ok(history.length>=match.latestSeq)
history.forEach((b,i)=>{assert.equal(b.seq,i+1);assert.equal(b.type,'ball')})
const email=randomUUID()+'@example.test',password=randomUUID()
const signup=await req('/auth/signup',{email,password,name:'Contract fan',role:'admin'})
assert.equal(signup.status,200);assert.equal(signup.body.user.role,'fan')
assert.equal((await req('/auth/signup',{email,password,name:'Contract fan'})).status,409)
assert.equal((await req('/auth/login',{email,password:'wrong-password'})).status,401)
const login=await req('/auth/login',{email,password})
assert.equal(login.status,200);assert.ok(login.body.token)
const token=login.body.token
assert.equal((await req('/auth/me',undefined,token)).body.user.role,'fan')
assert.equal((await req('/matches/demo/simulate',{},token)).status,403)
assert.equal((await req('/matches/demo/ask',{question:'What is the score?'})).status,401)
assert.equal((await req('/admin/diagnostics',undefined,token)).status,403)
let accepted=false
for(let i=0;i<8&&!accepted;i++){
  const target=(await req('/matches')).body[0].nextPrediction
  const payload={innings:target.innings,over:target.over,cycleId:target.cycleId,bucket:'6-10'}
  const results=await Promise.all([req('/matches/demo/predictions',payload,token),req('/matches/demo/predictions',payload,token)])
  const successes=results.filter(r=>r.status===200).length
  assert.ok(successes<=1)
  if(successes===1){assert.equal(results.find(r=>r.status!==200).status,409);accepted=true}
}
assert.ok(accepted,'prediction window continually changed')
assert.ok((await req('/matches/demo/predictions/me',undefined,token)).body.predictions.length)
assert.ok(Array.isArray((await req('/matches/demo/leaderboard')).body.rankings))
if(process.env.TEST_AI_DISABLED==='1'){
  const results=await Promise.all(Array.from({length:6},()=>req('/matches/demo/chat',{text:'Civil cricket discussion'},token)))
  assert.equal(results.filter(r=>r.status===503).length,5)
  assert.equal(results.filter(r=>r.status===429).length,1)
  const fallback=await req('/matches/demo/ask',{question:'Who is the top scorer?'},token)
  assert.equal(fallback.status,200);assert.equal(fallback.body.source,'deterministic')
}
if(process.env.TEST_ADMIN_EMAIL&&process.env.TEST_ADMIN_PASSWORD){
  const admin=await req('/auth/login',{email:process.env.TEST_ADMIN_EMAIL,password:process.env.TEST_ADMIN_PASSWORD})
  assert.equal(admin.status,200);assert.equal(admin.body.user.role,'admin')
  assert.equal((await req('/admin/diagnostics',undefined,admin.body.token)).status,200)
  const sim=await req('/matches/demo/simulate',{},admin.body.token)
  assert.equal(sim.status,200);assert.equal(sim.body.ball.type,'ball')
}
console.log('PASS local contract, authorization, concurrent predictions'+(process.env.TEST_AI_DISABLED==='1'?', fail-closed AI and rolling limiter':'')+(process.env.TEST_ADMIN_EMAIL?', admin simulation':''))
