import { randomUUID } from 'node:crypto'
import { pool, transaction } from './db.js'
import { advance, generate, nextPrediction, points, type Delivery, type Match } from '../../packages/cricket/engine.js'
// Keep one second of scheduling headroom inside the three-second deadline.
export const tickMs = Number(process.env.TICK_MS || 2000)
// Only the writer can advance the sequence. Prepare the reducer result outside
// the lock and let PostgreSQL reject a stale input before any side effect.
type Source={latest_seq:number;state:Match;remaining:number}
async function source():Promise<Source>{
  const {rows:[row]}=await pool.query(`SELECT state,latest_seq,
    (extract(epoch FROM next_due_at-clock_timestamp())*1000)::float8 AS remaining
    FROM matches WHERE id='demo'`)
  return row
}

async function append(row:Source,force:boolean,supplied?:Delivery){
  const m=row.state,seq=row.latest_seq+1
  const input=supplied??generate(m,seq)
  const out=advance(m,input)
  const payload={type:'ball',matchId:'demo',seq,...out.detail,batRuns:input.batRuns,
    extras:{wide:Number(input.wide),noBall:Number(input.noBall)},wicket:input.wicket}
  const scores=out.overClosed?Object.fromEntries((['0-5','6-10','11+'] as const)
    .map(bucket=>[bucket,points(bucket,out.overTotal)])):null
  const push=!!(input.wicket&&process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT)
  const {rows:[{ball}]}=await pool.query('SELECT append_delivery($1,$2,$3,$4,$5,$6,$7,$8) AS ball',
    [row.latest_seq,force,tickMs,payload,out.match,scores,out.overTotal,push])
  return ball as (typeof payload & {recordedAtMs:number})|null
}

export async function writeBall(force = false, supplied?: Delivery) {
  for(;;){
    const row=await source()
    if(!force&&row.remaining>0)return null
    const ball=await append(row,force,supplied)
    if(ball||!force)return ball
    // Another writer won the race. An explicit admin simulation still owes a ball.
  }
}

// Wait using a monotonic local clock. Database time under lock decides eligibility.
// A simulation or second replica may invalidate this read, never its sequence guard.
export async function scheduledBall(){
  const start=performance.now()
  const row=await source()
  if(row.remaining>tickMs+100){
    await new Promise(resolve=>setTimeout(resolve,Math.min(1000,row.remaining)))
    return null
  }
  const wait=row.remaining-(performance.now()-start)
  if(wait>0)await new Promise(resolve=>setTimeout(resolve,Math.ceil(wait)))
  return append(row,false)
}
export async function predict(userId: string, id: string, body: {innings:number;over:number;bucket:string;cycleId?:number}) {
  return transaction(async c => {
    const r = await c.query('SELECT state FROM matches WHERE id=$1 FOR UPDATE',[id])
    if (!r.rows[0]) return {error:404}
    const target = nextPrediction(r.rows[0].state)
    if (target.innings !== body.innings || target.over !== body.over || (body.cycleId !== undefined && body.cycleId !== target.cycleId)) return {error:409}
    const p = await c.query("INSERT INTO predictions(id,user_id,match_id,cycle_id,innings,over_no,bucket) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING *",[randomUUID(),userId,id,target.cycleId,body.innings,body.over,body.bucket])
    if (!p.rows[0]) return {error:409}
    return {prediction:p.rows[0],target}
  })
}
