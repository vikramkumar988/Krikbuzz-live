import test from 'node:test'
import assert from 'node:assert/strict'
import { serializeHistory } from '../apps/server/history.js'

test('history streams bounded batches through a fixed high-water mark',async()=>{
  const cursors:number[]=[]
  const stream=serializeHistory(0,1001,async cursor=>{
    cursors.push(cursor)
    return Array.from({length:Math.min(500,1001-cursor)},(_,i)=>({seq:cursor+i+1}))
  })
  const start=await stream.next()
  assert.equal(start.value,'{"balls":[');assert.deepEqual(cursors,[])
  let json=String(start.value)
  for await(const part of stream)json+=part
  assert.deepEqual(cursors,[0,500,1000])
  assert.deepEqual(JSON.parse(json).balls.map((b:{seq:number})=>b.seq),Array.from({length:1001},(_,i)=>i+1))
})
test('history refuses missing or reordered durable rows',async()=>{
  for(const rows of [[],[{seq:2}],[{seq:1},{seq:3}]]){
    const consume=async()=>{for await(const _ of serializeHistory(0,2,async()=>rows)){}}
    await assert.rejects(consume)
  }
})
