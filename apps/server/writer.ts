import { randomUUID } from 'node:crypto'
import { transaction } from './db.js'
import { advance, generate, nextPrediction, points, type Delivery, type Match } from '../../packages/cricket/engine.js'
export const tickMs = Number(process.env.TICK_MS || 2400)
export async function writeBall(force = false, supplied?: Delivery) {
  return transaction(async c => {
    // PostgreSQL rechecks the due predicate after any competing writer commits.
    const r=await c.query("SELECT state,latest_seq FROM matches WHERE id='demo' AND ($1::boolean OR next_due_at<=clock_timestamp()) FOR UPDATE",[force])
    const row=r.rows[0]
    if(!row)return null
    const m = row.state as Match, seq = row.latest_seq + 1
    const input=supplied??generate(m,seq)
    const out=advance(m,input)
    const payload={type:'ball',matchId:'demo',seq,...out.detail,batRuns:input.batRuns,
      extras:{wide:Number(input.wide),noBall:Number(input.noBall)},wicket:input.wicket}
    // Timestamp the durable insert itself. Use that identical payload for the
    // queued commentary and sockets. The transaction still covers settlement.
    const {rows:[{payload:ball}]}=await c.query(`WITH recorded AS (
      INSERT INTO balls(match_id,seq,payload) VALUES('demo',$1,$2::jsonb ||
        jsonb_build_object('recordedAtMs',floor(extract(epoch FROM clock_timestamp())*1000)::bigint))
      RETURNING match_id,seq,payload
    ), advanced AS (
      UPDATE matches SET latest_seq=$1,state=$3,
        next_due_at=(CASE WHEN $5::boolean OR next_due_at < clock_timestamp()-interval '3 seconds'
          THEN clock_timestamp() ELSE next_due_at END)+($4::int * interval '1 millisecond')
        WHERE id='demo'
    )
    INSERT INTO jobs(kind,match_id,seq,payload)
      SELECT 'commentary',match_id,seq,payload FROM recorded RETURNING payload`,
      [seq,JSON.stringify(payload),JSON.stringify(out.match),tickMs,force])
    if (out.overClosed) {
      const scores=(['0-5','6-10','11+'] as const).map(bucket=>points(bucket,out.overTotal))
      await c.query(`UPDATE predictions SET status='settled',actual=$4,
        points=CASE bucket WHEN '0-5' THEN $5::int WHEN '6-10' THEN $6::int ELSE $7::int END
        WHERE match_id='demo' AND cycle_id=$1 AND innings=$2 AND over_no=$3 AND status='pending'`,
        [m.cycleId,m.innings,out.detail.over,out.overTotal,...scores])
    }
    if (out.inningsDone) {
      await c.query("UPDATE predictions SET status='void' WHERE match_id='demo' AND cycle_id=$1 AND innings=$2 AND status='pending'",[m.cycleId,m.innings])
      await c.query("INSERT INTO jobs(kind,match_id,seq,payload,status) VALUES('summary','demo',$1,$2,'pending') ON CONFLICT DO NOTHING",[seq,JSON.stringify({cycleId:m.cycleId,innings:m.innings,score:out.detail.scoreAfter})])
    }
    if (input.wicket && process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && process.env.VAPID_SUBJECT)
      await c.query("INSERT INTO jobs(kind,match_id,seq,payload) VALUES('push','demo',$1,$2)",[seq,JSON.stringify(ball)])
    return ball
  })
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
