import test from 'node:test'
import assert from 'node:assert/strict'
import { Hub, completeReplay, offerPeer, type Peer } from '../apps/server/hub.js'
function barrier() {
  let release!:()=>void, reached!:()=>void
  const wait=new Promise<void>(r=>release=r), entered=new Promise<void>(r=>reached=r)
  return {entered,release,stop:async()=>{reached();await wait}}
}
for(const stage of ['before-high','after-high','mid-read','drain','live'] as const) {
  test('replay handoff '+stage,async()=>{
    const gate=barrier(), output:any[]=[], socket={} as Peer['socket']
    const p:Peer={socket,cursor:41,buffering:true,pending:new Map()}
    const ball=(seq:number)=>({type:'ball',seq})
    const send=async(_:unknown,b:any)=>{
      if(stage==='drain'&&b.seq===45)await gate.stop()
      output.push(b)
    }
    const running=completeReplay(p,async()=>{
      if(stage==='before-high')await gate.stop()
      const high=44
      if(stage==='after-high')await gate.stop()
      return high
    },async(cursor,high)=>{
      if(stage==='mid-read'&&cursor===41)await gate.stop()
      return Array.from({length:Math.min(2,high-cursor)},(_,i)=>ball(cursor+i+1))
    },send)
    if(stage==='drain'){offerPeer(p,ball(44),send);offerPeer(p,ball(45),send)}
    if(stage!=='live'){
      await gate.entered
      if(stage!=='drain'){offerPeer(p,ball(44),send);offerPeer(p,ball(45),send)}
      else offerPeer(p,ball(46),send)
      gate.release()
    }
    await running
    if(stage==='live'){offerPeer(p,ball(45),send);offerPeer(p,ball(46),send)}
    else if(stage!=='drain')offerPeer(p,ball(46),send)
    await Promise.resolve()
    assert.deepEqual(output.filter(b=>b.type==='ball').map(b=>b.seq),[42,43,44,45,46])
    assert.deepEqual(output[0],{type:'replay_start',through:44})
    assert.deepEqual(output.find(b=>b.type==='replay_complete'),{type:'replay_complete',seq:44})
    assert.equal(p.cursor,46);assert.equal(p.buffering,false)
  })
}
test('future cursor and missing durable rows fail closed',async()=>{
  const p={socket:{} as Peer['socket'],cursor:9,buffering:true,pending:new Map()}
  await assert.rejects(()=>completeReplay(p,async()=>8,async()=>[]))
  await assert.rejects(()=>completeReplay(p,async()=>10,async()=>[]))
})
test('committed local deliveries never jump a gap or duplicate a racing poll',()=>{
  const hub=new Hub()
  hub.last=41
  const waiting:Peer={socket:{} as Peer['socket'],cursor:41,buffering:true,pending:new Map()}
  hub.peers.add(waiting)
  assert.equal(hub.acceptCommitted({seq:43}),false)
  assert.equal(hub.last,41)
  assert.equal(hub.acceptCommitted({seq:42}),true)
  assert.equal(hub.acceptCommitted({seq:42}),false)
  assert.equal(hub.acceptCommitted({seq:43}),true)
  assert.equal(hub.acceptCommitted({seq:41}),false)
  assert.deepEqual([...waiting.pending.keys()],[42,43])
  assert.equal(hub.last,43)
})
