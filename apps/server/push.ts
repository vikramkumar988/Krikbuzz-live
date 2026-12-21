import * as webpush from 'web-push'
import { z } from 'zod'
import { pool, transaction } from './db.js'
import { HttpError } from './auth.js'
export const pushEnabled=()=>Boolean(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY&&process.env.VAPID_SUBJECT)
const subscription=z.object({endpoint:z.string().url().max(2048),expirationTime:z.number().nullable().optional(),
  keys:z.object({p256dh:z.string().min(10).max(200),auth:z.string().min(10).max(100)})})
export async function subscribe(userId:string,raw:unknown) {
  if(!pushEnabled())throw new HttpError(503,'Push is not configured')
  const s=subscription.parse(raw), url=new URL(s.endpoint)
  if(url.protocol!=='https:'||url.username||url.password||url.port||!['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com'].some(h=>url.hostname===h||url.hostname.endsWith('.'+h)))
    throw new HttpError(400,'Unsupported push endpoint')
  const r=await pool.query("INSERT INTO subscriptions(endpoint,user_id,data) VALUES($1,$2,$3) ON CONFLICT(endpoint) DO UPDATE SET data=EXCLUDED.data WHERE subscriptions.user_id=EXCLUDED.user_id RETURNING endpoint",[s.endpoint,userId,JSON.stringify(s)])
  if(!r.rowCount)throw new HttpError(409,'Subscription belongs to another account')
}
export async function unsubscribe(userId:string,endpoint:string) {
  await pool.query('DELETE FROM subscriptions WHERE user_id=$1 AND endpoint=$2',[userId,endpoint])
}
export async function workPush() {
  if(!pushEnabled())return
  const job=await transaction(async c=>{
    await c.query('SELECT pg_advisory_xact_lock(73149)')
    await c.query("UPDATE jobs SET status='failed',lease_until=NULL WHERE kind='push' AND status='running' AND lease_until<now() AND attempts>=4")
    // Preserve wicket order even when an earlier notification needs a retry.
    const r=await c.query("SELECT *, ((status='pending' AND available_at<=now()) OR (status='running' AND lease_until<now())) AS claimable FROM jobs WHERE kind='push' AND status IN ('pending','running') ORDER BY seq,id FOR UPDATE LIMIT 1")
    if(!r.rows[0]||!r.rows[0].claimable||r.rows[0].attempts>=4)return null
    await c.query("UPDATE jobs SET status='running',attempts=attempts+1,lease_until=now()+interval '45 seconds' WHERE id=$1",[r.rows[0].id])
    return r.rows[0]
  })
  if(!job)return
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT!,process.env.VAPID_PUBLIC_KEY!,process.env.VAPID_PRIVATE_KEY!)
    const rows=(await pool.query('SELECT endpoint,data FROM subscriptions WHERE last_seq<$1',[job.seq])).rows
    for(const s of rows) {
      const lease=await pool.query("UPDATE jobs SET lease_until=now()+interval '45 seconds' WHERE id=$1 AND status='running' AND attempts=$2 RETURNING id",[job.id,job.attempts+1])
      if(!lease.rowCount)return
      try {
        await webpush.sendNotification(s.data,JSON.stringify({seq:job.seq,body:job.payload.striker+' is out.'}),{TTL:60,topic:'wicket-'+job.seq,timeout:10000})
        await pool.query('UPDATE subscriptions SET last_seq=greatest(last_seq,$1) WHERE endpoint=$2',[job.seq,s.endpoint])
      } catch(e) {
        if([404,410].includes((e as {statusCode:number}).statusCode))await pool.query('DELETE FROM subscriptions WHERE endpoint=$1',[s.endpoint])
        else throw e
      }
    }
    await pool.query("UPDATE jobs SET status='done',lease_until=NULL WHERE id=$1 AND status='running' AND attempts=$2",[job.id,job.attempts+1])
  } catch {
    await pool.query("UPDATE jobs SET status=CASE WHEN attempts>=4 THEN 'failed' ELSE 'pending' END,available_at=now()+interval '15 seconds',lease_until=NULL WHERE id=$1 AND status='running' AND attempts=$2",[job.id,job.attempts+1])
  }
}
