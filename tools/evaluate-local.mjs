// Run after building. Uses a disposable database on a local PostgreSQL server.
// No external AI or push service is contacted.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import pg from 'pg'
import assert from 'node:assert/strict'
import { Redis } from 'ioredis'
import { checkRedis } from './redis-repair-check.mjs'

const adminUrl=new URL(process.env.TEST_PG_ADMIN_URL||'postgres://krikbuzz@127.0.0.1:55433/postgres')
assert.ok(['localhost','127.0.0.1','[::1]'].includes(adminUrl.hostname)&&adminUrl.pathname==='/postgres',
  'Use a local PostgreSQL administrative connection')
const name='krikbuzz_eval_'+randomUUID().replaceAll('-','')
const dbUrl=new URL(adminUrl);dbUrl.pathname='/'+name
const admin=new pg.Client({connectionString:adminUrl.href})
const children=[], results=[], sleep=ms=>new Promise(r=>setTimeout(r,ms))
const out=process.env.EVAL_OUTPUT_DIR||'evidence/independent'
await mkdir(out,{recursive:true})
let created=false, pool, redis, redisUrl, browserServer
async function port(){
  const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening')
  const p=s.address().port;await new Promise((r,j)=>s.close(e=>e?j(e):r()));return p
}
function service(file,env){
  const child=spawn(process.execPath,[file],{env:{...process.env,...env},stdio:'ignore'})
  children.push(child);return child
}
async function ready(url,child){
  for(let i=0;i<150;i++){
    if(child.exitCode!==null)throw Error('Service exited '+child.exitCode)
    try{if((await fetch(url)).ok)return}catch{}
    await sleep(200)
  }
  throw Error('Service not ready '+url)
}
async function stop(child){
  if(child.exitCode!==null||child.signalCode!==null)return
  const done=once(child,'exit');child.kill();await done
}
async function run(label,args,env={}){
  const startedAt=new Date().toISOString(), start=Date.now()
  const browserEnv=browserServer&&!args[0].startsWith('krikbuzz/')?{KB_BROWSER_WS:browserServer.wsEndpoint()}:{}
  const child=spawn(process.execPath,args,{env:{...process.env,...env,...browserEnv},stdio:['ignore','pipe','pipe']})
  let output=''
  for(const stream of [child.stdout,child.stderr])stream.on('data',d=>{output+=d})
  const [code]=await once(child,'exit')
  await writeFile(out+'/'+label+'.txt',output)
  const row={label,command:'node '+args.join(' '),startedAt,durationMs:Date.now()-start,exitCode:code,status:code===0?'local pass':'failed'}
  results.push(row);console.log(label,row.status,Math.round(row.durationMs/1000)+'s')
  return row
}
try {
  await admin.connect()
  await admin.query('CREATE DATABASE "'+name+'"');created=true
  if(process.env.EVAL_REGRESSION_ONLY!=='1'&&process.env.EVAL_FAN_ONLY!=='1')
    await run('domain-proof',['tools/domain-proof-check.mjs'],{TEST_PG_ADMIN_URL:adminUrl.href,DB_POOL_MAX:'4'})
  const providerPort=await port(), aPort=await port(), bPort=await port(), cPort=await port()
  let startRedis
  if(process.env.EVAL_REDIS_BIN){
    const redisPort=await port()
    redisUrl='redis://127.0.0.1:'+redisPort
    startRedis=async()=>{
      redis=spawn(process.env.EVAL_REDIS_BIN,['--bind','127.0.0.1','--port',String(redisPort),
        '--save','','--appendonly','no','--protected-mode','yes'],{stdio:'ignore'})
      children.push(redis)
      for(let i=0;i<100;i++){
        if(redis.exitCode!==null)throw Error('Local Redis exited '+redis.exitCode)
        const client=new Redis(redisUrl,{lazyConnect:true,connectTimeout:500,maxRetriesPerRequest:0,retryStrategy:()=>null})
        client.on('error',()=>{})
        try {await client.connect();if(await client.ping()==='PONG')return}
        catch {} finally {client.disconnect()}
        await sleep(100)
      }
      throw Error('Local Redis did not start')
    }
    await startRedis()
  }
  const a='http://127.0.0.1:'+aPort,b='http://127.0.0.1:'+bPort,c='http://127.0.0.1:'+cPort
  const provider=service('tools/provider-fixture.mjs',{FIXTURE_LISTEN_HOST:'127.0.0.1',FIXTURE_LISTEN_PORT:String(providerPort)})
  await ready('http://127.0.0.1:'+providerPort+'/health',provider)
  const common={DATABASE_URL:dbUrl.href,DB_POOL_MAX:'4',REDIS_URL:redisUrl||'',HOST:'127.0.0.1',NODE_ENV:'production',
    TICK_MS:'',AI_ENABLED:'1',AI_PROVIDER:'compatible',AI_MODEL:'fixture',AI_API_KEY:'fixture-only',
    AI_BASE_URL:'http://127.0.0.1:'+providerPort+'/v1',VAPID_PUBLIC_KEY:'',VAPID_PRIVATE_KEY:'',VAPID_SUBJECT:''}
  const appA=service('dist/server/apps/server/main.js',{...common,PORT:String(aPort),INSTANCE_ID:'eval-a'})
  await ready(a+'/api/ready',appA)
  const appB=service('dist/server/apps/server/main.js',{...common,PORT:String(bPort),INSTANCE_ID:'eval-b'})
  await ready(b+'/api/ready',appB)
  const appC=service('dist/server/apps/server/main.js',{...common,PORT:String(cPort),TICK_ENABLED:'0',WORKER_ENABLED:'0',AI_ENABLED:'0'})
  await ready(c+'/api/ready',appC)
  pool=new pg.Pool({connectionString:dbUrl.href,max:2})
  pool.on('error',()=>console.error('Disposable evaluation connection lost'))
  const email=randomUUID()+'@example.test',password=randomUUID()
  const signup=await fetch(a+'/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email,password,name:'Evaluation admin'})})
  assert.equal(signup.status,200)
  await pool.query("UPDATE users SET role='admin' WHERE email=$1",[email])
  const auth={TEST_ADMIN_EMAIL:email,TEST_ADMIN_PASSWORD:password}
  const checkFans=async()=>{
    await run('reactions',['tools/reactions-check.mjs',a,b],{DISPOSABLE_FAN_TEST:'1'})
    if(process.env.EVAL_BROWSER!=='0')await run('fan-browser',['tools/fan-browser.mjs',a],{EVAL_SCREENSHOT_DIR:out,DISPOSABLE_FAN_TEST:'1'})
  }
  if(process.env.EVAL_FAN_ONLY==='1'){
    await checkFans()
  }else if(process.env.EVAL_REGRESSION_ONLY==='1'){
    await run('isolation',['tools/evaluator-regression.mjs',a,b],{DATABASE_URL:dbUrl.href})
  } else {
  await checkFans()
  await run('oracle-self',['krikbuzz/checks/oracle.mjs'])
  await run('free-ai',['tools/free-ai-check.mjs'],{TEST_PG_ADMIN_URL:adminUrl.href})
  if(redisUrl)await run('roles',['tools/roles-check.mjs'],{TEST_PG_ADMIN_URL:adminUrl.href,TEST_ROLE_REDIS_URL:redisUrl})
  await run('ai-budget',['tools/ai-budget-check.mjs'],{DATABASE_URL:dbUrl.href,DB_POOL_MAX:'2',ALLOW_DISPOSABLE_AI_BUDGET_TEST:'1'})
  await run('db-recovery',['tools/db-recovery-check.mjs',a,b],{DATABASE_URL:dbUrl.href,ALLOW_DISPOSABLE_DB_RECOVERY_TEST:'1'})
  await run('contract',['tools/contract-check.mjs',a],auth)
  await run('disabled-ai',['tools/contract-check.mjs',c],{TEST_AI_DISABLED:'1'})
  await run('isolation',['tools/evaluator-regression.mjs',a,b],{DATABASE_URL:dbUrl.href})
  await run('fixture-ai',['tools/ai-fixture-check.mjs',a],{FIXTURE_B:b,...auth})
  if(redisUrl){
    const startedAt=new Date().toISOString(),start=Date.now()
    try{
      const stats=await checkRedis({a,b,redisUrl,stopRedis:()=>stop(redis),startRedis})
      await writeFile(out+'/redis.json',JSON.stringify(stats,null,2)+'\n')
      results.push({label:'redis',command:'tools/redis-repair-check.mjs via evaluate-local',startedAt,
        durationMs:Date.now()-start,exitCode:0,status:'local pass'})
      console.log('redis local pass')
    }catch(e){
      await writeFile(out+'/redis.txt',String(e.stack))
      results.push({label:'redis',command:'tools/redis-repair-check.mjs via evaluate-local',startedAt,
        durationMs:Date.now()-start,exitCode:1,status:'failed'})
      console.log('redis failed')
    }
  }
  await run('public',['krikbuzz/checks/public.mjs',a])
  if(process.env.EVAL_QUICK!=='1')await run('live-50x30',['krikbuzz/checks/live.mjs',a,'50','30'])
  const runLong=()=>process.env.EVAL_QUICK==='1'?Promise.resolve():run('live-50x100',['krikbuzz/checks/live.mjs',a,'50','100'])
  if(process.env.EVAL_BROWSER!=='0'&&process.env.EVAL_COLD_BROWSER!=='1'){
    const {startBrowserServer}=await import('./browser-session.mjs')
    browserServer=await startBrowserServer()
  }
  const long=process.env.EVAL_SERIAL==='1'?null:runLong()
  if(process.env.EVAL_BROWSER!=='0'){
    await run('browser',['tools/browser-check.mjs',c],{EVAL_SCREENSHOT_DIR:out})
    await run('presentation',['tools/presentation-check.mjs',c],{EVAL_SCREENSHOT_DIR:out})
    await run('responsive',['tools/design-interaction-check.mjs'],{AUDIT_URL:c})
    await run('voice-fixture',['tools/voice-browser-check.mjs',c])
    await run('push-fixture',['tools/push-browser-check.mjs',c])
    await run('recovery-browser',['tools/recovery-browser-check.mjs',c])
    await run('pwa-update',['tools/pwa-update-check.mjs',c])
    await run('delivery-fault-browser',['tools/delivery-fault-browser-check.mjs',c])
  }
  if(long)await long
  else await runLong()
  if(process.env.EVAL_BROWSER!=='0')await run('insights',['tools/insights-check.mjs'],{EVAL_SCREENSHOT_DIR:out})
  }
} finally {
  await browserServer?.close()
  for(const child of children.reverse())await stop(child)
  if(pool)await pool.end()
  if(created)await admin.query('DROP DATABASE "'+name+'"')
  await admin.end()
  let commit='unknown'
  try{commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()}catch{}
  await writeFile(out+'/runs.json',JSON.stringify({commit,browserMode:browserServer?'shared process, isolated contexts':'standalone or disabled',environment:'local PostgreSQL, two app instances, '+(redisUrl?'local Redis':'no Redis')+'; AI provider fixture',results},null,2)+'\n')
}
if(results.some(r=>r.exitCode!==0))process.exitCode=1
