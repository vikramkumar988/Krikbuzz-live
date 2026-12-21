import { hash } from '@node-rs/argon2'
import { randomUUID } from 'node:crypto'
import { migrate, pool } from './db.js'
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(), password = process.env.ADMIN_PASSWORD
if (!email || !password || password.length < 12) throw Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in the environment')
try {
  await migrate()
  await pool.query("INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,'Administrator',$3,'admin') ON CONFLICT(email) DO UPDATE SET role='admin',password_hash=EXCLUDED.password_hash",[randomUUID(),email,await hash(password)])
  console.log('Admin provisioned')
} finally { await pool.end() }
