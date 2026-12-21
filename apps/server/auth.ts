import { hash, verify } from '@node-rs/argon2'
import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { pool, transaction } from './db.js'
import type { FastifyRequest } from 'fastify'
import type { PoolClient } from 'pg'
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
const digest = (token: string) => createHash('sha256').update(token).digest('hex')
export async function session(userId: string) {
  const token = randomBytes(32).toString('base64url')
  await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '7 days')",[digest(token),userId])
  return token
}
export async function signup(email: string, password: string, name: string) {
  const passwordHash = await hash(password)
  const user = {id:randomUUID(),email:email.trim().toLowerCase(),name:name.trim(),role:'fan'}
  try { await pool.query('INSERT INTO users(id,email,name,password_hash) VALUES($1,$2,$3,$4)',[user.id,user.email,user.name,passwordHash]) }
  catch (e) { if ((e as {code?:string}).code === '23505') throw new HttpError(409,'Email already registered'); throw e }
  return {token:await session(user.id),user}
}
export async function login(email: string, password: string) {
  const r = await pool.query('SELECT * FROM users WHERE email=$1',[email.trim().toLowerCase()])
  const u = r.rows[0]
  if (!u || !(await verify(u.password_hash,password))) throw new HttpError(401,'Invalid email or password')
  return {token:await session(u.id),user:{id:u.id,email:u.email,name:u.name,role:u.role}}
}
export async function requireUser(req: FastifyRequest, admin = false) {
  const m = /^Bearer ([A-Za-z0-9_-]+)$/.exec(req.headers.authorization ?? '')
  if (!m) throw new HttpError(401,'Sign in required')
  const r = await pool.query('SELECT u.id,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',[digest(m[1])])
  if (!r.rows[0]) throw new HttpError(401,'Session expired')
  if (admin && r.rows[0].role !== 'admin') throw new HttpError(403,'Admin access required')
  return r.rows[0] as {id:string;name:string;role:string}
}
const databaseClock=async(c:PoolClient)=>Number((await c.query("SELECT floor(extract(epoch FROM clock_timestamp())*1000)::bigint AS ms")).rows[0].ms)
export async function admitChat(userId: string, clock: (c:PoolClient)=>Promise<number> = databaseClock) {
  await transaction(async c => {
    await c.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[userId])
    const now = await clock(c)
    await c.query('DELETE FROM chat_attempts WHERE user_id=$1 AND at_ms<=$2',[userId,now-10000])
    const r = await c.query('SELECT at_ms FROM chat_attempts WHERE user_id=$1 ORDER BY at_ms',[userId])
    if (r.rows.length >= 5) throw new HttpError(429,String(Math.max(1,Math.ceil((r.rows[0].at_ms+10000-now)/1000))))
    await c.query('INSERT INTO chat_attempts(user_id,at_ms) VALUES($1,$2)',[userId,now])
  })
}
