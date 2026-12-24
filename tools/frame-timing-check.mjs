// Observe the local guest UI without intercepting requests or generating deliveries.
// The browser callback is the first observable client timestamp, not a wire timestamp.
import assert from 'node:assert/strict'
import { openBrowser } from './browser-session.mjs'
const browser=await openBrowser()
try{
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'no-preference'})
  // Optional control: measure the new browser on the tiny health response first.
  // Still sample from the first live delivery and retain the normal threshold.
  if(process.argv.includes('--startup-control')){
    const response=await page.goto('http://localhost:58080/api/health')
    assert.deepEqual(await response.json(),{status:'ok'})
    const control=await page.evaluate(()=>new Promise(resolve=>{
      let last=performance.now()
      const start=last, gaps=[]
      function tick(){
        const now=performance.now()
        gaps.push(Math.round(now-last))
        last=now
        if(now-start<10000)requestAnimationFrame(tick)
        else resolve({path:location.pathname,visibility:document.visibilityState,
          elapsedMs:Math.round(now-start),frames:gaps.length,maxGapMs:Math.max(...gaps),
          gapsOver100Ms:gaps.filter(n=>n>100)})
      }
      requestAnimationFrame(tick)
    }))
    console.log(JSON.stringify({control}))
  }
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.method()!=='GET')errors.push('Unexpected '+r.method())})
  await page.addInitScript(()=>{
    const sockets=new Map()
    window.measured=[]
    window.WebSocket=class extends WebSocket{
      constructor(...args){
        super(...args)
        this.addEventListener('message',event=>{
          const at=performance.now(), stamp=Date.now()
          const b=JSON.parse(event.data)
          if(b.type==='ball')sockets.set(b.seq,{at,recordToCallback:stamp-b.recordedAtMs})
        })
      }
    }
    window.observeFrame=()=>{
      const score=document.querySelector('.score-panel')
      const read=()=>Number(score.querySelector('.over-heading .chip:last-of-type')?.dataset.seq)
      let seq=read()
      new MutationObserver(()=>{
        const next=read()
        if(!next||next===seq)return
        const event=sockets.get(next)
        seq=next
        const reached=performance.now()
        requestAnimationFrame(()=>{
          const raf=performance.now()
          window.measured.push({seq:next,rendered:read(),recordToCallback:event?.recordToCallback,
            callbackToDom:Math.round(reached-event?.at),callbackToFrame:Math.round(raf-event?.at)})
        })
      }).observe(score,{childList:true,subtree:true})
    }
  })
  await page.goto('http://localhost:58080/')
  await page.locator('.connection.online').waitFor()
  await page.locator('.over-heading .chip').last().waitFor()
  await page.evaluate(()=>window.observeFrame())
  for(const [i,button] of ['Partnership','Previous over'].entries()){
    await page.locator('.extra-actions button').filter({hasText:button}).click()
    await page.waitForFunction(total=>window.measured.length>=total,12*(i+1),{timeout:46000})
  }
  const samples=await page.evaluate(()=>window.measured.slice(0,24))
  const stats={}
  for(const key of ['recordToCallback','callbackToDom','callbackToFrame']){
    const values=samples.map(v=>v[key]).sort((a,b)=>a-b)
    assert.ok(values.every(Number.isFinite))
    stats[key]={medianMs:(values[11]+values[12])/2,p95Ms:values[22],maxMs:values[23]}
  }
  console.log(JSON.stringify({samples,stats}))
  assert.deepEqual(errors,[])
  assert.ok(samples.every((row,i)=>row.seq===samples[0].seq+i&&row.rendered===row.seq))
  assert.ok(samples.every(row=>row.recordToCallback+row.callbackToFrame<=1000))
  console.log('PASS 24 consecutive deliveries to 390px Edge with partnership and previous over open in turn.')
}finally{await browser.close()}
