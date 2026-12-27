// Read-only public verification. Run only after the owner authorizes the target.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'

const args=process.argv.slice(2), origin=args[0]
const revision=args[args.indexOf('--expected-revision')+1]
let base
try {
  base=new URL(origin)
  if(base.protocol!=='https:' || base.username || base.password || base.pathname!=='/' || base.search || base.hash ||
     !args.includes('--authorized') || !args.includes('--expected-revision') || !/^[a-f0-9]{40}$/i.test(revision||'')) throw Error()
} catch {
  console.error('Usage: node tools/verify-deployment.mjs https://host --authorized --expected-revision <40-character-sha> [--browser]')
  process.exit(1)
}
const report={origin:base.origin,expectedRevision:revision,startedAt:new Date().toISOString(),results:[],
  clockNote:'Absolute delivery delay requires synchronized client and server clocks.'}
const dir='evidence/private/hosted-'+report.startedAt.replace(/[:.]/g,'-')
await mkdir(dir,{recursive:true})
async function check(name,fn) {
  const start=Date.now()
  try { const details=await fn();report.results.push({name,status:'pass',durationMs:Date.now()-start,details}) }
  catch(e) { report.results.push({name,status:'fail',durationMs:Date.now()-start,error:String(e.message)}) }
  console.log(name,report.results.at(-1).status)
}
async function request(path,status=200) {
  const r=await fetch(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(15000)})
  assert.equal(r.status,status,path)
  return r
}
async function script(name,argv) {
  const child=spawn(process.execPath,argv,{stdio:['ignore','pipe','pipe'],env:process.env})
  let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',d=>{output+=d})
  const timer=setTimeout(()=>child.kill(),15*60*1000)
  const [code]=await once(child,'exit');clearTimeout(timer)
  await writeFile(dir+'/'+name+'.txt',output)
  assert.equal(code,0,name+' failed; see private evidence')
  return {exitCode:code}
}
await check('identity-and-health',async()=>{
  assert.equal((await (await request('/api/version')).json()).revision,revision)
  assert.deepEqual(await (await request('/api/health')).json(),{status:'ok'})
  assert.deepEqual(await (await request('/api/ready')).json(),{status:'ready'})
  const dependencies=await (await request('/api/health/dependencies')).json()
  assert.ok(dependencies.database&&dependencies.redis&&dependencies.simulation)
  const push=await (await request('/api/push/config')).json();assert.ok(push.publicKey)
  const snapshot=await (await request('/api/matches/demo/snapshot')).json();assert.equal(snapshot.aiEnabled,true)
  const html=await (await request('/')).text();assert.match(html,/\/assets\//)
  assert.match(await (await request('/sw.js')).text(),/serviceWorker|addEventListener/)
  assert.ok((await (await request('/manifest.webmanifest')).json()).start_url)
  return {revision,dependencies,aiConfigured:true,pushConfigured:true}
})
await check('read-contract',async()=>{
  await request('/api/matches/missing/balls?since=0',404)
  await request('/api/matches/demo/balls?since=-1',400)
  await request('/api/auth/me',401)
  await request('/api/admin/diagnostics',401)
  return script('public',['krikbuzz/checks/public.mjs',base.origin])
})
await check('live-50x30',()=>script('live-50x30',['krikbuzz/checks/live.mjs',base.origin,'50','30']))
await check('live-50x100',()=>script('live-50x100',['krikbuzz/checks/live.mjs',base.origin,'50','100']))
if(args.includes('--browser')) {
  await check('browser-scorecard',()=>script('browser-scorecard',['tools/hosted-scorecard-check.mjs',base.origin,'--authorized']))
  await check('browser-recovery',()=>script('browser-recovery',['tools/recovery-browser-check.mjs',base.origin]))
  await check('browser-delivery-faults',()=>script('browser-delivery-faults',['tools/delivery-fault-browser-check.mjs',base.origin]))
  await check('browser-push-fixture',()=>script('browser-push-fixture',['tools/push-browser-check.mjs',base.origin]))
  await check('browser-voice-fixture',()=>script('browser-voice-fixture',['tools/voice-browser-check.mjs',base.origin]))
}
report.finishedAt=new Date().toISOString()
await writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
console.log('Evidence saved to '+dir)
if(report.results.some(r=>r.status==='fail'))process.exitCode=1
