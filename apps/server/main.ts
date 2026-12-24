import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import fastifyStatic from '@fastify/static'
import { z, ZodError } from 'zod'
import { randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { migrate, pool, getMatch, readBalls, transaction } from './db.js'
import { HttpError, signup, login, requireUser, admitChat } from './auth.js'
import { Hub } from './hub.js'
import { writeBall, predict } from './writer.js'
import { aiEnabled, moderate, ask, workOne, notice } from './ai.js'
import { providerHealth } from './provider.js'
import { pushEnabled, subscribe, unsubscribe, workPush } from './push.js'
import { describeMatch } from '../../packages/cricket/engine.js'
import { choice, readVotes, vote } from './reactions.js'
import { serializeHistory } from './history.js'

const app = Fastify({logger:process.env.NODE_ENV === 'production',bodyLimit:16384})
const hub = new Hub()
const parse = <T>(schema: z.ZodType<T>, data: unknown): T => schema.parse(data)
const credentials = z.object({email:z.string().trim().email().max(254),password:z.string().min(8).max(128)})
const idParams = z.object({id:z.string().min(1).max(80)})
const cursor = z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
async function matchId(raw: unknown) {
  const {id}=parse(idParams,raw)
  if (!(await getMatch(id))) throw new HttpError(404,'Match not found')
  return id
}
function describe(row: NonNullable<Awaited<ReturnType<typeof getMatch>>>) {
  return describeMatch(row.state,row.latest_seq,row.id)
}
app.setErrorHandler((error,req,reply)=>{
  if (error instanceof HttpError) {
    if (error.status===429) reply.header('Retry-After',error.message)
    return reply.code(error.status).send({error:error.status===429?'Rate limit exceeded':error.message})
  }
  if (error instanceof ZodError) return reply.code(400).send({error:'Invalid request'})
  req.log.error(error)
  return reply.code(500).send({error:'Internal server error'})
})
await migrate()
await app.register(websocket,{options:{maxPayload:16384}})
app.get('/api/health',async()=>({status:'ok'}))
app.get('/api/ready',async()=>{ await pool.query('SELECT 1'); return {status:'ready'} })
app.get('/api/health/dependencies',async (_req,reply)=>{
  const redis=await hub.redisHealthy()
  let database=false, simulation=false
  try {
    const row=(await pool.query("SELECT next_due_at > clock_timestamp() - interval '15 seconds' AS fresh FROM matches WHERE id='demo'")).rows[0]
    database=true; simulation=Boolean(row?.fresh)
  } catch {}
  const healthy=database&&redis&&simulation
  return reply.code(healthy?200:503).send({status:healthy?'ok':'degraded',database,redis,simulation})
})
app.get('/api/version',async()=>{
  const revision=process.env.RENDER_GIT_COMMIT||process.env.APP_REVISION||''
  return {revision:/^[a-f0-9]{40}$/i.test(revision)?revision:null}
})
app.post('/api/auth/signup',async req=>{
  const b=parse(credentials.extend({name:z.string().trim().min(2).max(50)}),req.body)
  return signup(b.email,b.password,b.name)
})
app.post('/api/auth/login',async req=>{
  const b=parse(credentials,req.body); return login(b.email,b.password)
})
app.get('/api/auth/me',async req=>({user:await requireUser(req)}))
app.get('/api/push/config',async()=>({publicKey:pushEnabled()?process.env.VAPID_PUBLIC_KEY:null}))
app.post('/api/push/subscribe',async req=>{const u=await requireUser(req);await subscribe(u.id,req.body);return {ok:true}})
app.post('/api/push/unsubscribe',async req=>{const u=await requireUser(req);const b=parse(z.object({endpoint:z.string().url()}),req.body);await unsubscribe(u.id,b.endpoint);return {ok:true}})
app.get('/api/matches',async()=>{
  const rows=(await pool.query('SELECT * FROM matches ORDER BY id')).rows
  return rows.map(describe)
})
app.get('/api/matches/:id/snapshot',async req=>{
  const id=await matchId(req.params), row=(await getMatch(id))!
  const balls=await readBalls(id,Math.max(0,row.latest_seq-60),row.latest_seq,60)
  const ai=(await pool.query("SELECT seq,kind,result FROM jobs WHERE match_id=$1 AND status='done' AND seq>$2 ORDER BY seq",[id,Math.max(0,row.latest_seq-60)])).rows
  return {...describe(row),balls,ai,aiEnabled:aiEnabled()}
})
app.get('/api/matches/:id/balls',async (req,reply)=>{
  const id=await matchId(req.params), q=parse(z.object({since:cursor.default(0)}),req.query)
  const high=(await getMatch(id))!.latest_seq
  if (q.since>high) throw new HttpError(400,'Cursor is ahead of match')
  const body=serializeHistory(q.since,high,(at,h)=>readBalls(id,at,h))
  return reply.type('application/json; charset=utf-8').send(Readable.from(body,{objectMode:false,highWaterMark:65536}))
})
app.get('/api/matches/:id/history',async req=>{
  const id=await matchId(req.params), q=parse(z.object({since:cursor.default(0),limit:z.coerce.number().int().min(1).max(200).default(60)}),req.query)
  return {balls:await readBalls(id,q.since,(await getMatch(id))!.latest_seq,q.limit)}
})
app.get('/api/matches/:id/evidence',async req=>{
  const id=await matchId(req.params)
  const q=parse(z.object({asOfSeq:cursor,seqs:z.string().regex(/^\d+(,\d+)*$/).max(1200)}),req.query)
  const seqs=[...new Set(q.seqs.split(',').map(Number))]
  if(seqs.length>100||seqs.some(n=>!Number.isSafeInteger(n)||n<1||n>q.asOfSeq)||q.asOfSeq>(await getMatch(id))!.latest_seq)throw new HttpError(400,'Invalid evidence scope')
  return {matchId:id,asOfSeq:q.asOfSeq,balls:(await pool.query('SELECT payload FROM balls WHERE match_id=$1 AND seq=ANY($2::bigint[]) ORDER BY seq',[id,seqs])).rows.map(r=>r.payload)}
})
app.get('/api/matches/:id/over',async req=>{
  const id=await matchId(req.params)
  const q=parse(z.object({cycleId:cursor.refine(n=>n>0),innings:cursor.refine(n=>n===1||n===2),over:cursor.refine(n=>n>=1&&n<=5)}),req.query)
  const r=await pool.query("SELECT payload FROM balls WHERE match_id=$1 AND (payload->>'cycleId')::int=$2 AND (payload->>'innings')::int=$3 AND (payload->>'over')::int=$4 ORDER BY seq",[id,q.cycleId,q.innings,q.over])
  return {balls:r.rows.map(r=>r.payload)}
})
app.get('/ws',{websocket:true,preValidation:async req=>{
  const q=parse(z.object({matchId:z.string(),since:cursor.default(0)}),req.query)
  if (!(await getMatch(q.matchId)) || q.matchId!=='demo') throw new HttpError(404,'Match not found')
  if (q.since>(await getMatch(q.matchId))!.latest_seq) throw new HttpError(400,'Cursor is ahead of match')
}},(socket,req)=>{
  const q=parse(z.object({since:cursor.default(0)}),req.query)
  void hub.connect(socket,q.since)
})
app.post('/api/matches/:id/predictions',async req=>{
  const user=await requireUser(req), id=await matchId(req.params)
  const b=parse(z.object({innings:z.number().int().min(1).max(2),over:z.number().int().min(1).max(5),
    bucket:z.enum(['0-5','6-10','11+']),cycleId:z.number().int().positive().optional()}),req.body)
  const r=await predict(user.id,id,b)
  if ('error' in r) throw new HttpError(r.error!,'Prediction locked or already submitted')
  return r
})
app.get('/api/matches/:id/predictions/me',async req=>{
  const u=await requireUser(req), id=await matchId(req.params)
  return {predictions:(await pool.query('SELECT * FROM predictions WHERE user_id=$1 AND match_id=$2 ORDER BY cycle_id DESC,innings DESC,over_no DESC',[u.id,id])).rows}
})
app.get('/api/matches/:id/leaderboard',async req=>{
  const id=await matchId(req.params), cycle=(await getMatch(id))!.state.cycleId
  const rows=(await pool.query("SELECT u.id,u.name,sum(p.points)::int AS points,count(*)::int AS settled FROM predictions p JOIN users u ON u.id=p.user_id WHERE p.match_id=$1 AND p.cycle_id=$2 AND p.status='settled' GROUP BY u.id,u.name ORDER BY points DESC,u.name,u.id",[id,cycle])).rows
  return {cycleId:cycle,rankings:rows.map((r,i)=>({...r,rank:i+1}))}
})
app.get('/api/matches/:id/reactions',async (req,reply)=>{
  reply.header('Cache-Control','no-store')
  const user=req.headers.authorization?await requireUser(req):null
  const {id}=parse(idParams,req.params), match=await getMatch(id)
  if(!match)throw new HttpError(404,'Match not found')
  return readVotes(id,match.state.cycleId,user?.id??null)
})
app.post('/api/matches/:id/reactions',async (req,reply)=>{
  reply.header('Cache-Control','no-store')
  const user=await requireUser(req), id=await matchId(req.params)
  const result=await vote(id,user.id,parse(choice,req.body))
  void hub.notify()
  return result
})
app.get('/api/matches/:id/chat',async req=>{
  const id=await matchId(req.params), q=parse(z.object({since:cursor.default(0)}),req.query)
  const rows=req.query&&'since' in (req.query as object)?
    (await pool.query('SELECT c.id,c.text,c.created_at,u.name FROM chat c JOIN users u ON u.id=c.user_id WHERE c.match_id=$1 AND c.id>$2 ORDER BY c.id LIMIT 200',[id,q.since])).rows:
    (await pool.query('SELECT c.id,c.text,c.created_at,u.name FROM chat c JOIN users u ON u.id=c.user_id WHERE c.match_id=$1 ORDER BY c.id DESC LIMIT 200',[id])).rows.reverse()
  return {messages:rows}
})
app.post('/api/matches/:id/chat',async req=>{
  const u=await requireUser(req), id=await matchId(req.params)
  const b=parse(z.object({text:z.string().trim().min(1).max(500),requestId:z.string().uuid().optional()}),req.body)
  if (b.requestId) {
    const old=(await pool.query('SELECT id,text,created_at,match_id FROM chat WHERE user_id=$1 AND request_id=$2',[u.id,b.requestId])).rows[0]
    if (old) {
      if (old.match_id!==id || old.text!==b.text) throw new HttpError(409,'Request ID already used')
      const {match_id,...message}=old
      return {message:{...message,name:u.name}}
    }
  }
  await admitChat(u.id)
  const moderationSource=await moderate(b.text)
  const message=await transaction(async c=>{
    // Serialize insertion and notification IDs across concurrent chat requests.
    await c.query('SELECT pg_advisory_xact_lock(73148)')
    const row=(await c.query('INSERT INTO chat(match_id,user_id,text,request_id) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,request_id) DO NOTHING RETURNING id,text,created_at',[id,u.id,b.text,b.requestId??null])).rows[0]
    if (!row) {
      const old=(await c.query('SELECT id,text,created_at,match_id FROM chat WHERE user_id=$1 AND request_id=$2',[u.id,b.requestId])).rows[0]
      if (old.match_id!==id || old.text!==b.text) throw new HttpError(409,'Request ID already used')
      const {match_id,...message}=old
      return {...message,name:u.name}
    }
    const msg={...row,name:u.name}
    await notice(c,{type:'chat',message:msg},id)
    return msg
  })
  await hub.notify()
  return {message,moderationSource}
})
app.post('/api/matches/:id/ask',async (req,reply)=>{
  await requireUser(req); const id=await matchId(req.params)
  const b=parse(z.object({question:z.string().trim().min(1).max(500),
    scope:z.object({fromSeq:cursor.optional(),toSeq:cursor.optional(),asOfSeq:cursor.optional()}).strict().optional()}),req.body)
  const r=await ask(id,b.question,b.scope)
  reply.header('X-As-Of-Seq',r.asOf).header('X-Source-Seqs',r.seqs.slice(-100).join(','))
  return {answer:r.answer,source:r.source}
})
app.post('/api/matches/:id/simulate',async req=>{
  await requireUser(req,true); const id=await matchId(req.params)
  if (id!=='demo') throw new HttpError(404,'Match not found')
  const ball=await writeBall(true); await hub.notify(ball??undefined); return {ball}
})
app.get('/api/admin/diagnostics',async req=>{
  await requireUser(req,true)
  const row=(await pool.query("SELECT latest_seq,next_due_at FROM matches WHERE id='demo'")).rows[0]
  const jobs=(await pool.query("SELECT kind,status,count(*)::int AS count,sum(attempts)::int AS attempts FROM jobs GROUP BY kind,status")).rows
  const balls=(await pool.query("SELECT payload->>'recordedAtMs' AS ms FROM balls WHERE match_id='demo' ORDER BY seq DESC LIMIT 2")).rows
  const coverage=(await pool.query("SELECT count(*) FILTER(WHERE status='done')::int AS finalized,count(*)::int AS eligible FROM jobs WHERE kind='commentary'")).rows[0]
  let probe:unknown=null
  try {
    const report=JSON.parse(await readFile(process.env.PROBE_REPORT_PATH||'evidence/probe-report.json','utf8'))
    probe=z.object({startedAt:z.string().datetime(),sourceCommit:z.string().regex(/^[a-f0-9]{40}$/),
      environment:z.string(),exitCode:z.number().int(),
      stats:z.object({clients:z.number(),balls:z.number(),deliveries:z.number(),maxMs:z.number(),p95Ms:z.number(),over1s:z.number()})}).parse(report)
  } catch {}
  return {instance:hub.instance,localSockets:hub.peers.size,hubSeq:hub.last,durableSeq:row.latest_seq,
    lastGapMs:balls.length===2?Number(balls[0].ms)-Number(balls[1].ms):null,
    nextDueAt:row.next_due_at,jobs,coverage,probe,instances:await hub.instances(),aiEnabled:aiEnabled(),ai:await providerHealth(),sampledAt:new Date().toISOString(),
    collection:'PostgreSQL on request; Redis instance heartbeats every 5 seconds, expire after 15 seconds. Hub sequence is server-side.'}
})

const production = import.meta.url.includes('/dist/server/') || process.env.NODE_ENV==='production'
if (production) {
  await app.register(fastifyStatic,{root:resolve('dist/web'),wildcard:false})
} else {
  const {createServer}=await import('vite')
  const vite=await createServer({server:{middlewareMode:true},appType:'spa'})
  app.addHook('onClose',async()=>{await vite.close()})
  app.get('/*',async (req,reply)=>{
    if (/^\/(api|ws)(\/|\?|$)/.test(req.url)) return reply.code(404).send({error:'Not found'})
    reply.hijack()
    vite.middlewares(req.raw,reply.raw,()=>{reply.raw.statusCode=404; reply.raw.end()})
  })
}
if (production) app.get('/*',async (req,reply)=>{
  if (/^\/(api|ws)(\/|\?|$)/.test(req.url)) return reply.code(404).send({error:'Not found'})
  const path=req.url.split('?')[0]
  if (path.includes('.')) return reply.sendFile(path.slice(1))
  return reply.sendFile('index.html')
})
await hub.start()
let ticking=false,checkAfter=0
const tick=setInterval(async()=>{
  const start=performance.now()
  if (ticking || process.env.TICK_ENABLED==='0'||start<checkAfter) return
  ticking=true
  try {
    // Read the database deadline without opening an idle writer transaction.
    // writeBall rechecks it under lock even when two replicas wake together.
    const {rows:[clock]}=await pool.query("SELECT extract(epoch FROM next_due_at-clock_timestamp())*1000 AS remaining FROM matches WHERE id='demo'")
    const remaining=Number(clock.remaining)
    if(remaining>0){checkAfter=start+Math.min(remaining,1000);return}
    const ball=await writeBall()
    if(ball)await hub.notify(ball)
  } catch(e) { console.error('Tick failed',(e as Error).message) } finally { ticking=false }
},100)
const concurrency=Math.max(1,Math.min(8,Number(process.env.AI_WORKER_CONCURRENCY)||6))
let working=0,claiming=false,closing=false
function fillWorkers(){
  if(closing||claiming||working>=concurrency||process.env.WORKER_ENABLED==='0')return
  working++;claiming=true
  let claimed=false
  // Only one idle poll per replica. Open another slot once actual work is found.
  void workOne(hub,()=>{claimed=true;claiming=false;fillWorkers()})
    .catch(e=>console.error('AI worker failed',(e as Error).message))
    .finally(()=>{
      working--
      if(!claimed)claiming=false
      else fillWorkers()
    })
}
const workers=setInterval(fillWorkers,500)
let pushing=false
const pushWorker=setInterval(async()=>{
  if (pushing || process.env.WORKER_ENABLED==='0' || !pushEnabled()) return
  pushing=true
  try { await workPush() } catch(e) { console.error('Push worker failed',(e as Error).message) } finally { pushing=false }
},500)
app.addHook('onClose',async()=>{
  closing=true;clearInterval(tick);clearInterval(workers);clearInterval(pushWorker)
  await hub.close();await pool.end()
})
for (const signal of ['SIGINT','SIGTERM'] as const) process.once(signal,()=>void app.close().then(()=>process.exit(0)))
await app.listen({port:Number(process.env.PORT||3000),host:process.env.HOST||'0.0.0.0'})
