import { validateProductionConfig } from './production-config.js'
import { migrate, pool } from './db.js'
import { Redis } from 'ioredis'
import { writeBall } from './writer.js'
import { workOne } from './ai.js'
import { pushEnabled, workPush } from './push.js'

const role=process.argv[2]
if(role!=='simulator' && role!=='worker')throw Error('Expected simulator or worker')
process.env.PROCESS_ROLE=role
const errors=process.env.NODE_ENV==='production'?validateProductionConfig(process.env):[]
if(errors.length)throw Error('Invalid production configuration: '+errors.join(', '))
await migrate()
const redis=new Redis(process.env.REDIS_URL!,{maxRetriesPerRequest:1,enableOfflineQueue:false})
redis.on('error',()=>{})
const notify=async()=>{await redis.publish('krikbuzz:changes','changed').catch(()=>{})}
let stopping=false
const active=new Set<Promise<unknown>>()
const timers:NodeJS.Timeout[]=[]
function schedule(ms:number,fn:()=>Promise<unknown>) {
  let busy=false
  timers.push(setInterval(()=>{
    if(busy||stopping)return
    busy=true
    const task=fn().catch(e=>console.error(role+' task failed',e instanceof Error?e.message:'unknown error'))
    active.add(task)
    void task.finally(()=>{active.delete(task);busy=false})
  },ms))
}
if(role==='simulator')schedule(100,async()=>{if(await writeBall())await notify()})
else {
  const concurrency=Math.max(1,Math.min(8,Number(process.env.AI_WORKER_CONCURRENCY)||3))
  for(let i=0;i<concurrency;i++)schedule(500,()=>workOne({notify}))
  if(pushEnabled())schedule(500,workPush)
}
async function stop() {
  if(stopping)return
  stopping=true
  for(const timer of timers)clearInterval(timer)
  await Promise.allSettled(active)
  redis.disconnect()
  await pool.end()
}
for(const signal of ['SIGINT','SIGTERM'] as const)process.once(signal,()=>void stop().then(()=>process.exit(0)))
