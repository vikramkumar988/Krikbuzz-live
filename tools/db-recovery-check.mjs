// Terminates connections only to the isolated database created by evaluate-local.mjs.
import assert from 'node:assert/strict'
import pg from 'pg'
const url=new URL(process.env.DATABASE_URL || '')
if(process.env.ALLOW_DISPOSABLE_DB_RECOVERY_TEST!=='1' ||
   !['localhost','127.0.0.1','[::1]'].includes(url.hostname) ||
   !/^\/krikbuzz_eval_[a-f0-9]{32}$/.test(url.pathname)) throw Error('Disposable local evaluation database required')
const origins=process.argv.slice(2).map(x=>new URL(x))
assert.equal(origins.length,2)
assert.ok(origins.every(x=>x.protocol==='http:' && x.hostname==='127.0.0.1'))
const admin=new pg.Client({connectionString:url.href})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
try {
  await admin.connect()
  for(const origin of origins)assert.equal((await fetch(new URL('/api/ready',origin))).status,200)
  const terminated=await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname=$1 AND application_name='krikbuzz-app' AND pid<>pg_backend_pid()",[url.pathname.slice(1)])
  assert.ok(terminated.rowCount>0)
  for(const origin of origins){
    let ready=false
    for(let i=0;i<30;i++){
      try{if((await fetch(new URL('/api/ready',origin))).ok){ready=true;break}}catch{}
      await sleep(500)
    }
    assert.ok(ready,'Instance failed to reconnect')
  }
  const seq=async origin=>(await (await fetch(new URL('/api/matches',origin))).json())[0].latestSeq
  const start=await seq(origins[0])
  let advanced=false
  for(let i=0;i<30;i++){await sleep(500);if(await seq(origins[1])>start){advanced=true;break}}
  assert.ok(advanced,'Simulation did not resume')
  console.log('PASS terminated '+terminated.rowCount+' disposable connections; both instances and simulation recovered')
} finally {await admin.end().catch(()=>{})}
