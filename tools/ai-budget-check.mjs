// Run only against the disposable database created by evaluate-local.mjs.
import assert from 'node:assert/strict'
import { reserveAiRequest } from '../dist/server/apps/server/ai-budget.js'
import { pool } from '../dist/server/apps/server/db.js'
const url=new URL(process.env.DATABASE_URL || '')
if(process.env.ALLOW_DISPOSABLE_AI_BUDGET_TEST!=='1' ||
   !['localhost','127.0.0.1','[::1]'].includes(url.hostname) ||
   !/^\/krikbuzz_eval_[a-f0-9]{32}$/.test(url.pathname)) throw Error('Disposable local evaluation database required')
try {
  const results=await Promise.allSettled(Array.from({length:24},()=>reserveAiRequest(7)))
  assert.equal(results.filter(x=>x.status==='fulfilled').length,7)
  for(const r of results)if(r.status==='rejected')assert.equal(r.reason.status,503,
    'Unexpected reservation error '+(r.reason.code||r.reason.name)+': '+r.reason.message)
  assert.equal(Number((await pool.query('SELECT requests FROM ai_daily_usage')).rows[0].requests),7)
  console.log('PASS 24 concurrent reservations, exactly 7 admitted')
} finally { await pool.end() }
