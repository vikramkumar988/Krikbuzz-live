// Disposable local PostgreSQL and HTTP fixture only. No external provider calls.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import pg from 'pg'

const adminUrl=new URL(process.env.TEST_PG_ADMIN_URL||'postgres://krikbuzz@127.0.0.1:55433/postgres')
assert.ok(['localhost','127.0.0.1','[::1]'].includes(adminUrl.hostname)&&adminUrl.pathname==='/postgres')
const name='krikbuzz_free_'+randomUUID().replaceAll('-','')
const url=new URL(adminUrl);url.pathname='/'+name
const admin=new pg.Client({connectionString:adminUrl.href})
let created=false,pool,server
const calls=[]
let mode='ok'
try {
  await admin.connect()
  await admin.query('CREATE DATABASE "'+name+'"');created=true
  Object.assign(process.env,{DATABASE_URL:url.href,AI_ENABLED:'0',AI_PROVIDER:'compatible',
    AI_MODEL:'fixture',AI_API_KEY:'fixture-only',AI_QUOTA_ENABLED:'1',AI_DAILY_REQUEST_LIMIT:'6',
    AI_COMMENTARY_RPD:'2',AI_ASK_RPD:'2',AI_MODERATION_RPD:'2',AI_RPM:'8',AI_TPM:'7000',AI_TPD:'180000',AI_MAX_OUTPUT_TOKENS:'256'})
  server=createServer(async(req,res)=>{
    let raw='';for await(const part of req)raw+=part
    const body=JSON.parse(raw),instruction=body.messages[0].content
    calls.push(instruction.split(' ')[0])
    if(mode==='429'){res.writeHead(429).end();return}
    const result=mode==='invalid'?{bad:true}:instruction.startsWith('Classify')?{intent:'score'}:
      instruction.startsWith('Choose')?{styles:Object.fromEntries(['wicket','wide','no-ball','dot','four','six','runs'].map(x=>[x,'plain']))}:{allowed:true}
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({choices:[{message:{content:JSON.stringify(result)}}],
      usage:{prompt_tokens:100,completion_tokens:20}}))
  })
  server.listen(0,'127.0.0.1');await once(server,'listening')
  process.env.AI_BASE_URL='http://127.0.0.1:'+server.address().port+'/v1'
  const db=await import('../dist/server/apps/server/db.js');pool=db.pool
  const {writeBall}=await import('../dist/server/apps/server/writer.js')
  const {ask,moderate,workOne}=await import('../dist/server/apps/server/ai.js')
  const {providerHealth}=await import('../dist/server/apps/server/provider.js')
  await db.migrate()
  const d=(batRuns=0,wicket=false)=>({batRuns,wicket,wide:false,noBall:false})
  for(let i=1;i<=30;i++)await writeBall(true,i===1?d(6):i===2?d(0,true):i===3?d(4):i===8?d(0,true):d())
  await pool.query("UPDATE jobs SET status='unavailable' WHERE kind IN ('summary','commentary') AND seq IN (1,30)")
  const repair=()=>execFileSync(process.execPath,['tools/recover-commentary.mjs','--apply'],{encoding:'utf8'})
  assert.match(repair(),/commentary: 2, summary: 1/)
  assert.match(repair(),/commentary: 0, summary: 0/)
  const fixed=(await pool.query("SELECT kind,result FROM jobs WHERE status='done' ORDER BY seq,kind")).rows
  assert.equal(fixed.length,3)
  assert.ok(fixed.every(x=>x.result.recoveredFrom==='unavailable'&&x.result.source==='deterministic'))
  assert.equal(fixed.at(-1).result.highlights.length,3)
  console.log('PASS idempotent local repair of legacy empty commentary and summary jobs')
  const cases=[
    ['Who is the top scorer?',/Arjun Rao leads with 6 runs/],
    ['What is the current score?',/10\/2 after 5\.0 overs/],
    ['Who took the last wicket?',/dismissed/],
    ['How many sixes have been hit?','1 six recorded'],
    ['What is the current run rate?','2 runs per over'],
    ['How many runs are required to win?','first innings'],
    ['What happened in the last over?','Over 5 produced 0 runs'],
    ['Which bowler has the most wickets?','took 1 wicket'],
    ['Who scored the most boundaries?','hit 1 boundary']
  ]
  for(const [question,expected] of cases){
    const result=await ask('demo',question,{asOfSeq:30})
    assert.equal(result.source,'deterministic',question)
    if(expected instanceof RegExp)assert.match(result.answer,expected,question)
    else assert.ok(result.answer.includes(expected),question+': '+result.answer)
  }
  await writeBall(true,d(6))
  assert.match((await ask('demo','How many runs are required to win?')).answer,/5 runs were needed from 29 legal balls/)
  assert.match((await ask('demo','Who will win?')).answer,/recorded match data/)
  const regionalCases=[
    ['Abhi kitne run chahiye?',/29 balls mein 5 run/],
    ['जीतने के लिए कितने रन चाहिए?',/29 गेंदों पर 5 रन/],
    ['सबसे ज्यादा छक्के किसने मारे?',/Ayan Bose.*1/],
    ['Sabse zyada six kisne maare?',/Ayan Bose.*1/],
    ['Current partnership',/added 6 runs in 1 legal/],
    ['How did both teams perform after three overs?',/Both teams must/],
    ['Who scored the most runs through boundaries?',/Ayan Bose led with 6/]
  ]
  for(const [question,expected] of regionalCases){
    const result=await ask('demo',question)
    assert.match(result.answer,expected,question)
    assert.equal(result.source,'deterministic')
  }
  for(const [question,expected] of [['Pichle over mein kya hua?',/Over 5 mein 0/],['पिछले ओवर में क्या हुआ?',/ओवर 5 में 0/],
    ['Which over changed the match the most?',/over 1 with 10/],['Which bowler conceded the fewest runs per over?',/at 0.00/]]){
    const r=await ask('demo',question,{asOfSeq:30})
    assert.match(r.answer,expected)
    assert.ok(r.seqs.every(n=>n<=30))
  }
  await writeBall(true,{...d(6),noBall:true})
  const extras=await ask('demo','How many extras?',{fromSeq:31,toSeq:32,asOfSeq:32})
  assert.match(extras.answer,/1 extra was/)
  assert.deepEqual(extras.seqs,[32])
  assert.match((await ask('demo','Abhi kitne run chahiye?',{asOfSeq:32})).answer,/Innings khatam/)
  assert.match((await ask('demo','How many runs came from boundaries?',{fromSeq:31,toSeq:32,asOfSeq:32})).answer,/12 runs/)
  assert.equal(calls.length,0)
  console.log('PASS English, Hindi and Hinglish analysis, scope cutoff, winning no-ball and extras')
  process.env.AI_ENABLED='1'
  // This fixture returns "score" regardless of the question. No unknown
  // entity can be silently converted to an unrelated aggregate by the model.
  for(const question of ['How many runs did Nobody Example score?', 'What is the weather?', 'Is Pluto the top scorer?']){
    const refused=await ask('demo',question)
    assert.deepEqual(refused.seqs,[])
    assert.match(refused.answer,/recorded match data/)
  }
  assert.equal(calls.length,0)
  console.log('PASS unknown entities and unrelated questions refused before classification')
  const parallel=await Promise.all(Array.from({length:8},()=>ask('demo','What is the current score?')))
  assert.equal(parallel.filter(x=>x.source==='model').length,2)
  assert.equal(parallel.filter(x=>x.source==='deterministic').length,6)
  mode='429';await assert.rejects(()=>moderate('Civil cricket discussion'),e=>e.status===503)
  const after429=calls.length
  await assert.rejects(()=>moderate('Civil cricket discussion'),e=>e.status===503&&/cooling down/.test(e.message))
  assert.equal(calls.length,after429)
  await pool.query('DELETE FROM ai_provider_state')
  mode='invalid';await assert.rejects(()=>moderate('Civil cricket discussion'),e=>e.status===503)
  await pool.query('DELETE FROM ai_provider_state')
  mode='ok';await assert.rejects(()=>moderate('Civil cricket discussion'),e=>e.status===503&&/quota/.test(e.message))
  assert.equal(await moderate('Great shot!'),'rules')
  await pool.query("UPDATE jobs SET status='done' WHERE kind='summary'")
  for(let i=0;i<10;i++)await workOne({notify:async()=>{}})
  const results=(await pool.query("SELECT result FROM jobs WHERE kind='commentary' AND status='done' AND attempts>0")).rows
  assert.ok(results.length>=10)
  assert.ok(results.every(r=>r.result.source==='model-cache'))
  assert.equal(calls.filter(x=>x==='Choose').length,1)
  // Two commentary calls are allowed per day in this fixture, one per hour.
  const {providerModel}=await import('../dist/server/apps/server/provider.js')
  const {z}=await import('zod')
  const before=calls.length
  await assert.rejects(()=>providerModel('Select',{},z.unknown(),'commentary'),e=>e.status===503&&/hour/.test(e.message))
  assert.equal(calls.length,before)
  console.log('PASS shared hourly background limit leaves capacity for later viewers')
  const health=await providerHealth()
  assert.equal(health.usage.reduce((n,r)=>n+r.requests,0),5)
  assert.equal(health.usage.reduce((n,r)=>n+r.failures,0),2)
  // The invalid JSON schema response still reported usage, while HTTP 429 did not.
  assert.equal(health.usage.reduce((n,r)=>n+r.inputTokens,0),400)
  console.log('PASS 9 grounded questions, chase, unsupported, atomic quotas, 429/invalid, shared commentary cache',JSON.stringify(health.usage))
} finally {
  if(pool)await pool.end()
  if(server)await new Promise(r=>server.close(r))
  if(created)await admin.query('DROP DATABASE "'+name+'"')
  await admin.end()
}
