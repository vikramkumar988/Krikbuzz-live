// Uses the disposable evaluation database only.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
const [a,b]=process.argv.slice(2)
for(const base of [a,b])assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
assert.equal(process.env.DISPOSABLE_FAN_TEST,'1')
const path='/api/matches/demo/reactions'
async function request(base,token,body,status=200,resource=path){
  const headers={'Content-Type':'application/json'}
  if(token)headers.Authorization='Bearer '+token
  const r=await fetch(base+resource,{method:body?'POST':'GET',headers,body:JSON.stringify(body)})
  assert.equal(r.status,status)
  if(status===429)assert.equal(r.headers.get('Retry-After'),'1')
  if(resource===path&&status===200)assert.equal(r.headers.get('Cache-Control'),'no-store')
  return r.json()
}
const create=async base=>(await request(base,null,{name:'Local fan',email:randomUUID()+'@example.test',password:randomUUID()},200,'/api/auth/signup')).token
const fan=await create(a),other=await create(b)
const snapshot=await (await fetch(a+'/api/matches/demo/snapshot')).json()
const {cycleId}=snapshot
const vote=reaction=>({cycleId,reaction})
const events=[]
const socket=new WebSocket(b.replace('http','ws')+'/ws?matchId=demo&since='+snapshot.latestSeq)
socket.addEventListener('message',e=>events.push(JSON.parse(e.data)))
async function until(check){
  for(let i=0;i<180;i++){if(check())return;await sleep(50)}
  throw Error('No matching event on the other replica')
}
try{
  await until(()=>events.some(e=>e.type==='replay_complete'))
  await request(a,null,vote('wow'),401)
  await request(a,'bad-token',undefined,401)
  await request(a,fan,vote('arbitrary text'),400)
  await request(a,fan,{...vote('love'),cycleId:cycleId+1},409)
  await request(a,fan,vote('fire'),404,path.replace('demo','unknown'))
  const responses=await Promise.all([request(a,fan,vote('fire')),request(b,fan,vote('fire')),request(a,other,vote('wow'))])
  const max=Math.max(...responses.map(v=>v.revision))
  await until(()=>events.some(e=>e.type==='reactions'&&e.revision===max))
  const reactions=events.filter(e=>e.type==='reactions')
  assert.equal(reactions.length,2)
  assert.deepEqual(Object.keys(reactions[0]).sort(),['counts','cycleId','revision','type'])
  const total={fire:1,love:0,wow:1,nervous:0}
  assert.deepEqual(reactions.at(-1).counts,total)
  assert.equal((await request(b,fan)).mine,'fire')
  assert.equal((await request(a)).mine,null)
  assert.deepEqual((await request(b)).counts,total)
  await sleep(1100)
  const changed=await request(b,fan,vote('love'))
  assert.deepEqual(changed.counts,{...total,love:1,fire:0})
  await request(a,fan,vote('nervous'),429)
  socket.close()
  await sleep(1100)
  const removed=await request(a,fan,vote(null))
  assert.equal(removed.mine,null)
  assert.ok(removed.revision>changed.revision)
  assert.deepEqual((await request(b,fan)).counts,{...total,fire:0})
  await request(b,other,vote(null))
  assert.deepEqual((await request(a)).counts,{fire:0,wow:0,love:0,nervous:0})
  console.log('PASS bearer, stale match, fixed choices, concurrent retries, cross-instance counts, privacy, throttle, change and withdrawal')
}finally{socket.close()}
