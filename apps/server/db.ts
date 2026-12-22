import pg from 'pg'
import type { PoolClient } from 'pg'
import { readFile, readdir } from 'node:fs/promises'
import { newMatch } from '../../packages/cricket/engine.js'

pg.types.setTypeParser(20, Number)
const requestedPoolMax=Number(process.env.DB_POOL_MAX||12)
export const pool = new pg.Pool({connectionString:process.env.DATABASE_URL || 'postgres://krikbuzz@127.0.0.1:55433/krikbuzz',
  application_name:'krikbuzz-app',max:Number.isSafeInteger(requestedPoolMax)&&requestedPoolMax>0?Math.min(requestedPoolMax,50):12,connectionTimeoutMillis:5000})
// pg removes an errored idle connection. Keep the process alive so the pool can reconnect.
pool.on('error', (error: Error & {code?:string}) => console.error('Idle database connection lost', error.code || 'connection error'))
export async function transaction<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  let broken: Error | undefined
  const onError = (error: Error) => { broken=error }
  c.on('error',onError)
  try { await c.query('BEGIN'); const result = await fn(c); await c.query('COMMIT'); return result }
  catch (e) {
    if (!broken) try { await c.query('ROLLBACK') } catch (error) { broken=error as Error }
    throw e
  } finally { c.removeListener('error',onError); c.release(broken) }
}
export async function migrate() {
  await transaction(async c => {
    await c.query('SELECT pg_advisory_xact_lock(842931)')
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)')
    for (const name of (await readdir('db/migrations')).filter(x=>x.endsWith('.sql')).sort()) {
      if ((await c.query('SELECT 1 FROM schema_migrations WHERE name=$1',[name])).rowCount) continue
      await c.query(await readFile('db/migrations/'+name,'utf8'))
      await c.query('INSERT INTO schema_migrations(name) VALUES($1)',[name])
    }
    await c.query('INSERT INTO matches(id,state) VALUES($1,$2) ON CONFLICT DO NOTHING',['demo',JSON.stringify(newMatch())])
  })
}
export async function getMatch(id: string) {
  const r = await pool.query('SELECT * FROM matches WHERE id=$1',[id])
  return r.rows[0] as {id:string;latest_seq:number;state:import('../../packages/cricket/engine.js').Match;next_due_at:Date} | undefined
}
export async function readBalls(id: string, since: number, high: number, limit = 500) {
  return (await pool.query('SELECT payload FROM balls WHERE match_id=$1 AND seq>$2 AND seq<=$3 ORDER BY seq LIMIT $4',[id,since,high,limit])).rows.map(r=>r.payload)
}
