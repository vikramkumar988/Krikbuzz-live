import test from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { model, moderate, line } from '../apps/server/ai.js'
test('provider fails closed and validates structured responses',async()=>{
  const original=globalThis.fetch
  const env={enabled:process.env.AI_ENABLED,key:process.env.OPENAI_API_KEY,model:process.env.OPENAI_MODEL}
  try {
    process.env.AI_ENABLED='0'
    await assert.rejects(()=>moderate('Civil criticism'),(e:any)=>e.status===503)
    process.env.AI_ENABLED='1';process.env.OPENAI_API_KEY='fixture';process.env.OPENAI_MODEL='fixture'
    let content='{"allowed":false}'
    globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{message:{content}}]}),{status:200})
    await assert.rejects(()=>moderate('Fixture message'),(e:any)=>e.status===422)
    content='{"allowed":true}';await moderate('Fixture message')
    content='{"allowed":"yes","extra":"invented"}'
    await assert.rejects(()=>moderate('Fixture message'),(e:any)=>e.status===503)
    globalThis.fetch=async()=>{throw Error('timeout')}
    await assert.rejects(()=>model('Test',{},z.object({ok:z.boolean()})),(e:any)=>e.status===503)
  } finally {
    globalThis.fetch=original
    for(const [key,value] of Object.entries({AI_ENABLED:env.enabled,OPENAI_API_KEY:env.key,OPENAI_MODEL:env.model}))
      if(value===undefined)delete process.env[key];else process.env[key]=value
  }
})
test('factual fallback uses recorded outcomes',()=>{
  assert.equal(line({striker:'Asha',wicket:false,extras:{wide:1,noBall:0},batRuns:0}),'Asha · wide')
  assert.equal(line({striker:'Asha',wicket:true,extras:{wide:0,noBall:0},batRuns:0}),'Asha · wicket')
  assert.equal(line({striker:'Asha',wicket:false,extras:{wide:0,noBall:1},batRuns:2}),'Asha · no-ball + 2 off the bat')
})
test('targeted abuse is rejected before the provider is called',async()=>{
  const original=globalThis.fetch
  let called=false
  globalThis.fetch=async()=>{called=true;throw Error('Provider should not be called')}
  try{
    await assert.rejects(()=>moderate('You are an i\u200bdiot'),(e:any)=>e.status===422)
    await assert.rejects(()=>moderate('tum bewakoof ho'),(e:any)=>e.status===422)
    assert.equal(called,false)
  }finally{globalThis.fetch=original}
})
