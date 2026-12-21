// Controlled local Compose restart. Preserves the project database volume.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
const a=process.env.APP_A||'http://127.0.0.1:58080',b=process.env.APP_B||'http://127.0.0.1:58082'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const docker=(...args)=>execFileSync('docker',['compose',...args],{stdio:'pipe'})
async function req(base,path,body,token){
  const r=await fetch(base+'/api'+path,{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})})
  if(!r.ok)throw Error(path+' '+r.status)
  return r.json()
}
const user=await req(a,'/auth/signup',{email:randomUUID()+'@example.test',password:randomUUID(),name:'Restart test'})
const before=(await req(a,'/matches'))[0].latestSeq
const original=(await req(a,'/matches/demo/balls?since=0')).balls[0]
let stopped=false
try{
  docker('stop','app');stopped=true
  const until=Date.now()+20000
  while((await req(b,'/matches'))[0].latestSeq<=before){assert.ok(Date.now()<until);await sleep(500)}
  docker('start','app');stopped=false
  while(true){try{await req(a,'/health');break}catch{assert.ok(Date.now()<until);await sleep(500)}}
  assert.equal((await req(a,'/auth/me',undefined,user.token)).user.id,user.user.id)
  const first=(await req(a,'/matches/demo/balls?since=0')).balls[0]
  assert.deepEqual(first,original)
  assert.ok((await req(a,'/matches'))[0].latestSeq>before)
  console.log('PASS app restart preserves session and immutable history while replica advances')
}finally{if(stopped)docker('start','app')}
