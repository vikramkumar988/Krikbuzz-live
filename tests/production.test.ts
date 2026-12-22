import test from 'node:test'
import assert from 'node:assert/strict'
import { createECDH } from 'node:crypto'
import { configurePrivateRedis, validateProductionConfig } from '../apps/server/production-config.js'
import { reserveAiRequest } from '../apps/server/ai-budget.js'

function config() {
  const key = createECDH('prime256v1'); key.generateKeys()
  return {DATABASE_URL:'postgresql://user:password@db.internal:5432/krikbuzz',
    REDIS_URL:'redis://cache.internal:6379', AI_ENABLED:'1', OPENAI_API_KEY:'test-only',
    OPENAI_MODEL:'test-model', AI_DAILY_REQUEST_LIMIT:'45000', REQUIRE_PUSH:'1',
    VAPID_PUBLIC_KEY:key.getPublicKey().toString('base64url'),
    VAPID_PRIVATE_KEY:key.getPrivateKey().toString('base64url'), VAPID_SUBJECT:'mailto:test@example.com'}
}
test('production configuration rejects missing, local and mismatched credentials',()=>{
  const env=config()
  assert.deepEqual(validateProductionConfig(env),[])
  const errors=validateProductionConfig({...env,DATABASE_URL:'postgres://user:secret@localhost/db',
    REDIS_URL:'not-a-url',VAPID_PRIVATE_KEY:config().VAPID_PRIVATE_KEY,AI_DAILY_REQUEST_LIMIT:'0'})
  assert.equal(errors.length,4)
  assert.ok(!errors.join(' ').includes('secret'))
  assert.ok(validateProductionConfig({...env,OPENAI_BASE_URL:'http://provider.test'}).length)
  assert.ok(validateProductionConfig({...env,TICK_ENABLED:'0'}).length)
})
test('AI budget reserves atomically before a call and rejects exhausted limits',async()=>{
  let calls=0
  await reserveAiRequest(7,async(sql,values)=>{
    calls++;assert.match(sql,/ON CONFLICT\(utc_day\) DO UPDATE/)
    assert.match(sql,/WHERE ai_daily_usage.requests<\$1/);assert.deepEqual(values,[7])
    return {rowCount:1}
  })
  assert.equal(calls,1)
  await assert.rejects(()=>reserveAiRequest(7,async()=>({rowCount:0})),(e:any)=>e.status===503)
  await assert.rejects(()=>reserveAiRequest(0,async()=>{throw Error('must not query')}),/Invalid AI request limit/)
})
test('private Redis references are encoded without overriding an existing URL',()=>{
  const env:NodeJS.ProcessEnv={REDIS_HOST:'redis.internal',REDIS_PASSWORD:'a@b:/c'}
  configurePrivateRedis(env)
  assert.equal(decodeURIComponent(new URL(env.REDIS_URL!).password),'a@b:/c')
  assert.equal(new URL(env.REDIS_URL!).hostname,'redis.internal')
  env.REDIS_URL='rediss://external.example:6379';configurePrivateRedis(env)
  assert.equal(env.REDIS_URL,'rediss://external.example:6379')
  assert.throws(()=>configurePrivateRedis({REDIS_HOST:'bad/host',REDIS_PASSWORD:'test'}))
})
