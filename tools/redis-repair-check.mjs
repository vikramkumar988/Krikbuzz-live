// Local Redis only. The caller owns and restarts the disposable Redis process.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Redis } from 'ioredis'
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function until(fn,label,ms=25000){
  const end=Date.now()+ms
  while(Date.now()<end){if(await fn())return;await sleep(100)}
  throw Error('Timed out: '+label)
}
export async function checkRedis({a,b,redisUrl,stopRedis,startRedis}){
  assert.equal(new URL(redisUrl).hostname,'127.0.0.1')
  const sub=new Redis(redisUrl), metrics=new Redis(redisUrl)
  sub.on('error',()=>{});metrics.on('error',()=>{})
  let publications=0
  sub.on('message',()=>publications++)
  const sockets=[],streams=[[],[]]
  async function post(base,path,body,token){
    const r=await fetch(base+'/api'+path,{method:'POST',headers:{'Content-Type':'application/json',
      ...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)})
    assert.equal(r.status,200,path);return r.json()
  }
  try{
    await sub.subscribe('krikbuzz:changes')
    for(const base of [a,b])assert.equal((await fetch(base+'/api/health/dependencies')).status,200)
    for(const [i,base] of [a,b].entries()){
      const list=await (await fetch(base+'/api/matches')).json()
      const high=list.find(m=>m.id==='demo').latestSeq
      const url=new URL('/ws?matchId=demo&since='+high,base);url.protocol='ws:'
      const ws=new WebSocket(url);sockets.push(ws)
      ws.onmessage=({data})=>streams[i].push(JSON.parse(data))
      await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j})
    }
    const fan=await post(a,'/auth/signup',{email:randomUUID()+'@example.test',password:randomUUID(),name:'Redis fan'})
    async function chat(text){
      const {message}=await post(a,'/matches/demo/chat',{text},fan.token)
      await until(()=>streams.every(s=>s.some(x=>x.type==='chat'&&x.message.id===message.id)),'cross-instance chat')
      return message.id
    }
    await chat('Before Redis interruption')
    await until(()=>publications>0,'Redis publication')
    await until(async()=>{
      const keys=await metrics.keys('krikbuzz:instance:eval-*')
      return keys.length===2
    },'two instance heartbeats')
    const before=(await (await fetch(a+'/api/matches')).json()).find(m=>m.id==='demo').latestSeq
    await stopRedis()
    await until(async()=> (await fetch(a+'/api/health/dependencies')).status===503,'Redis degradation health')
    await chat('During Redis interruption')
    await until(()=>streams.every(s=>s.filter(x=>x.type==='ball').some(x=>x.seq>=before+2)),'durable read repair')
    const outageThrough=Math.min(...streams.map(s=>s.filter(x=>x.type==='ball').at(-1).seq))
    const left=new Map(streams[0].filter(x=>x.type==='ball').map(x=>[x.seq,x]))
    for(const x of streams[1].filter(x=>x.type==='ball'&&x.seq>before&&x.seq<=outageThrough))
      assert.deepEqual(x,left.get(x.seq))
    const oldPublications=publications
    await startRedis()
    await until(async()=> (await fetch(a+'/api/health/dependencies')).status===200,'Redis health recovery')
    await until(()=>publications>oldPublications,'Redis publication after restart')
    await chat('After Redis restart')
    for(const s of streams){
      const balls=s.filter(x=>x.type==='ball')
      for(let i=1;i<balls.length;i++)assert.equal(balls[i].seq,balls[i-1].seq+1)
    }
    return {before,outageThrough,publications,instances:2}
  } finally {
    for(const ws of sockets)ws.close()
    sub.disconnect();metrics.disconnect()
  }
}
