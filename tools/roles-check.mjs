// Local-only integration test for independently running web, simulator and worker roles.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import pg from 'pg'
const adminUrl=new URL(process.env.TEST_PG_ADMIN_URL||'postgres://krikbuzz@127.0.0.1:55433/postgres')
const redisUrl=new URL(process.env.TEST_ROLE_REDIS_URL||'redis://127.0.0.1:56379')
for(const u of [adminUrl,redisUrl])assert.ok(['localhost','127.0.0.1','[::1]'].includes(u.hostname))
assert.equal(adminUrl.pathname,'/postgres')
const name='krikbuzz_roles_'+randomUUID().replaceAll('-','')
const dbUrl=new URL(adminUrl);dbUrl.pathname='/'+name
const admin=new pg.Client({connectionString:adminUrl.href})
const children=[]
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let created=false,pool
async function port(){
  const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening')
  const p=s.address().port;await new Promise(r=>s.close(r));return p
}
function start(file,args=[],extra={}){
  const child=spawn(process.execPath,[file,...args],{env:{...process.env,NODE_ENV:'test',
    DATABASE_URL:dbUrl.href,REDIS_URL:redisUrl.href,AI_ENABLED:'0',VAPID_PUBLIC_KEY:'',
    VAPID_PRIVATE_KEY:'',VAPID_SUBJECT:'',TICK_MS:'250',TICK_ENABLED:'0',WORKER_ENABLED:'0',...extra},
    stdio:'ignore'})
  children.push(child);return child
}
async function stop(child){
  if(child.exitCode!==null||child.signalCode!==null)return
  const done=once(child,'exit');child.kill();await done
}
async function until(fn,label){
  const end=Date.now()+20000
  while(Date.now()<end){try{if(await fn())return}catch{};await sleep(100)}
  throw Error('Timed out: '+label)
}
try{
  await admin.connect();await admin.query('CREATE DATABASE "'+name+'"');created=true
  const a=await port(),b=await port()
  const file='dist/server/apps/server/main.js',runner='dist/server/apps/server/runner.js'
  start(file,[],{PORT:String(a),HOST:'127.0.0.1',INSTANCE_ID:'role-a'})
  start(file,[],{PORT:String(b),HOST:'127.0.0.1',INSTANCE_ID:'role-b'})
  for(const p of [a,b])await until(async()=> (await fetch('http://127.0.0.1:'+p+'/api/ready')).ok,'web ready')
  pool=new pg.Pool({connectionString:dbUrl.href,max:2})
  const simulator=start(runner,['simulator']),worker=start(runner,['worker'])
  const seq=async()=>Number((await pool.query("SELECT latest_seq FROM matches WHERE id='demo'")).rows[0].latest_seq)
  await until(async()=>await seq()>=4,'simulator')
  const received=[[],[]],sockets=[]
  for(const [i,p] of [a,b].entries()){
    const ws=new WebSocket('ws://127.0.0.1:'+p+'/ws?matchId=demo&since=0')
    ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.type==='ball')received[i].push(m.seq)}
    sockets.push(ws)
  }
  await until(async()=>received.every(a=>a.length>=4),'both sockets')
  await until(async()=>Number((await pool.query("SELECT count(*) FROM jobs WHERE kind='commentary' AND status='done'")).rows[0].count)>=4,'worker')
  await stop(simulator);const high=await seq();await sleep(600);assert.equal(await seq(),high)
  await stop(worker)
  start(runner,['simulator']);start(runner,['worker'])
  await until(async()=>await seq()>=high+3,'simulator restart')
  await until(async()=>Number((await pool.query("SELECT count(*) FROM jobs WHERE kind='commentary' AND status='done'")).rows[0].count)>=high+2,'worker restart')
  await until(async()=>received.every(a=>a.includes(high+2)),'redis cross-instance fanout')
  for(const list of received)assert.deepEqual(list,Array.from({length:list.length},(_,i)=>i+1))
  for(const ws of sockets)ws.close()
  console.log('PASS separate simulator, worker and two web instances, Redis fanout and role restarts')
}finally{
  for(const child of children.reverse())await stop(child)
  if(pool)await pool.end()
  if(created)await admin.query('DROP DATABASE "'+name+'"')
  await admin.end()
}
