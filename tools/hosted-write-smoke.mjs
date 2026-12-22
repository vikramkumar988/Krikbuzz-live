// Creates a test account, prediction and chat. AI calls incur provider usage.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const args=process.argv.slice(2)
let base
try {
  base=new URL(args[0])
  if(base.protocol!=='https:' || base.username || base.password || base.pathname!=='/' || base.search || base.hash ||
     !args.includes('--allow-test-writes') || !args.includes('--allow-ai-spend'))throw Error()
}catch {
  console.error('Usage: node tools/hosted-write-smoke.mjs https://host --allow-test-writes --allow-ai-spend')
  process.exit(1)
}
async function req(path,body,token) {
  const r=await fetch(new URL('/api'+path,base),{method:body===undefined?'GET':'POST',redirect:'error',
    signal:AbortSignal.timeout(20000),headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),
      ...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})})
  return {status:r.status,body:await r.json(),headers:r.headers}
}
const email=randomUUID()+'@example.test',password=randomUUID()
const signup=await req('/auth/signup',{email,password,name:'Release smoke',role:'admin'})
assert.equal(signup.status,200);assert.equal(signup.body.user.role,'fan')
const login=await req('/auth/login',{email,password});assert.equal(login.status,200)
const token=login.body.token
assert.equal((await req('/auth/me',undefined,token)).body.user.role,'fan')
assert.equal((await req('/admin/diagnostics',undefined,token)).status,403)
assert.equal((await req('/matches/demo/simulate',{},token)).status,403)
let accepted=false
for(let i=0;i<8&&!accepted;i++) {
  const target=(await req('/matches')).body[0].nextPrediction
  const body={...target,bucket:'6-10'}
  const pair=await Promise.all([req('/matches/demo/predictions',body,token),req('/matches/demo/predictions',body,token)])
  const count=pair.filter(r=>r.status===200).length
  assert.ok(count<=1);if(count===1){assert.equal(pair.find(r=>r.status!==200).status,409);accepted=true}
}
assert.ok(accepted,'Prediction window repeatedly changed')
assert.ok((await req('/matches/demo/predictions/me',undefined,token)).body.predictions.length)
const chat=await req('/matches/demo/chat',{text:'A well played over.',requestId:randomUUID()},token)
assert.equal(chat.status,200)
const ask=await req('/matches/demo/ask',{question:'Who is the top scorer?'},token)
assert.equal(ask.status,200);assert.ok(ask.body.answer);assert.ok(ask.headers.has('X-As-Of-Seq'))
console.log('PASS hosted signup, login, role enforcement, concurrent prediction, moderated chat and Ask')
