// Read-only HTTP cross-check for our proposed extensions, Node 24.
import assert from 'node:assert/strict'
const base=new URL(process.argv[2]||'http://localhost:3000')
async function get(path){
 const r=await fetch(new URL('/api/'+path,base),{signal:AbortSignal.timeout(10000),redirect:'error'})
 assert.equal(r.status,200,path)
 return r.json()
}
assert.deepEqual(await get('health'),{status:'ok'})
const latest=async()=>{
 const list=await get('matches')
 const m=(list.matches??list).find(x=>x.id==='demo')
 assert(Number.isSafeInteger(m?.latestSeq)&&m.latestSeq>=0)
 return m.latestSeq
}
const before=await latest()
const since=Math.max(0,before-12)
const balls=async cursor=>{
 const {balls}=await get('matches/demo/balls?since='+cursor)
 assert(Array.isArray(balls))
 balls.forEach((b,i)=>{
  assert.equal(b.seq,cursor+i+1)
  assert.equal(b.type,'ball')
  assert.equal(b.matchId,'demo')
  assert(Number.isSafeInteger(b.recordedAtMs))
 })
 return balls
}
const first=await balls(since)
assert(first.length>=before-since)
await new Promise(r=>setTimeout(r,6500))
const after=await latest()
assert(after>=before+2,'demo did not progress by two balls in 6.5 seconds')
const second=await balls(since)
assert(second.length>=after-since)
const core=({seq,matchId,recordedAtMs,batRuns,innings,over,cycleId,scoreAfter})=>
 ({seq,matchId,recordedAtMs,batRuns,innings,over,cycleId,scoreAfter})
assert.deepEqual(second.slice(0,first.length).map(core),first.map(core),'history changed')
const tail=await balls(after-1)
assert.equal(tail[0]?.seq,after)
await get('matches/demo/leaderboard')
console.log(JSON.stringify({result:'PASS public read sample',since,before,after}))
