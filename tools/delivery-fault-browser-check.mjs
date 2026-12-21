// Inject duplicate and reordered deliveries into a real browser connection.
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
const context=await browser.newContext(),page=await context.newPage()
let connections=0,stage=0,held,missingSeq
try{
  await page.routeWebSocket(/\/ws\?/,route=>{
    const upstream=route.connectToServer()
    connections++
    upstream.onMessage(message=>{
      let event
      try{event=JSON.parse(String(message))}catch{route.send(message);return}
      if(event.type!=='ball'||stage>=3){route.send(message);return}
      if(stage===0){route.send(message);route.send(message);stage=1;return}
      if(stage===1){held=message;missingSeq=event.seq;stage=2;return}
      stage=3
      route.send(message)
      setTimeout(()=>{try{route.send(held)}catch{}},250)
    })
  })
  await page.goto(process.argv[2]||'http://127.0.0.1:3000')
  await page.locator('.connection.online').waitFor()
  await page.waitForFunction(()=>!!document.querySelector('.score-panel'))
  const end=Date.now()+45000
  while((stage<3||connections<2)&&Date.now()<end)await page.waitForTimeout(100)
  assert.equal(stage,3,'Faults were not injected')
  assert.ok(connections>=2,'Gap did not trigger reconnection')
  await page.locator('.connection.online').waitFor({timeout:30000})
  const snapshot=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const r=indexedDB.open('krikbuzz-public',1)
    r.onsuccess=()=>{
      const db=r.result,q=db.transaction('snapshots').objectStore('snapshots').get('demo')
      q.onsuccess=()=>{resolve(q.result);db.close()};q.onerror=()=>reject(q.error)
    }
    r.onerror=()=>reject(r.error)
  }))
  assert.ok(snapshot.latestSeq>=missingSeq+1,'Missing delivery was not recovered')
  const seqs=snapshot.balls.map(b=>b.seq)
  assert.equal(new Set(seqs).size,seqs.length)
  for(let i=1;i<seqs.length;i++)assert.equal(seqs[i],seqs[i-1]+1)
  console.log('PASS duplicate and reordered browser deliveries recover to a contiguous cursor')
}finally{await browser.close()}
