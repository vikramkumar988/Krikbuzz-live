// Read-only guest on the original app. Record native socket frames through
// Playwright and compare them to the actual feed DOM on the next frame.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const out=process.env.EVAL_SCREENSHOT_DIR||'.local/phase56-original'
mkdirSync(out,{recursive:true})
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||(existsSync(edge)?edge:undefined)})
try {
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'no-preference'})
  const balls=new Map(), errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.method()!=='GET')errors.push('Unexpected '+r.method())})
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const event=JSON.parse(String(payload))
    if(event.type==='ball')balls.set(event.seq,event)
  }))
  await page.goto('http://localhost:58080/')
  await page.locator('.connection.online').waitFor()
  await page.locator('.feed-row .feed-copy small').first().waitFor()
  const initial=await page.evaluate(()=>{
    const seq=()=>Number(document.querySelector('.feed-row .feed-copy small')?.textContent.match(/#(\d+)/)?.[1])
    const base=seq()
    let prev=base
    window.samples=[]
    const observer=new MutationObserver(()=>{
      const next=seq()
      if(!next||prev===next)return
      prev=next
      requestAnimationFrame(()=>{
        window.samples.push({seq:next,time:Date.now(),score:document.querySelector('.score-number')?.textContent,
          width:document.documentElement.scrollWidth,over:document.querySelector('.score-unit strong')?.textContent})
      })
    })
    observer.observe(document.querySelector('.feed-panel'),{subtree:true,childList:true,characterData:true})
    return base
  })
  assert.ok(Number.isInteger(initial))
  const event=page.locator('.broadcast')
  const capture=event.waitFor({timeout:21500}).then(async()=>{
    const type=await event.getAttribute('class')
    await page.locator('.score-panel').screenshot({path:join(out,'390-live-event.png'),animations:'disabled'})
    return type
  },()=>null)
  await page.waitForFunction(()=>window.samples.length>=12,null,{timeout:40000})
  const samples=await page.evaluate(()=>window.samples.slice(0,12))
  const delays=samples.map(({seq,time,score,width,over},i)=>{
    assert.equal(seq,initial+i+1)
    const frame=balls.get(seq)
    assert.ok(frame)
    assert.equal(width,390)
    assert.equal(score,frame.inningsDone?'0/0':frame.scoreAfter.runs+'/'+frame.scoreAfter.wickets)
    assert.equal(over,frame.inningsDone?'0.0':frame.scoreAfter.overs)
    return time-frame.recordedAtMs
  })
  const effect=await capture
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({origin:'http://localhost:58080',width:390,first:samples[0].seq,last:samples.at(-1).seq,effect,
    recordToAnimationFrameMs:delays,maxMs:Math.max(...delays)}))
  console.log('PASS 12 consecutive live scores and over positions matched native WebSocket deliveries in the original app.')
} finally {await browser.close()}
