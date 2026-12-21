// Delivers synthetic push events through Chromium's service-worker protocol.
// This checks the worker and deduplication without contacting a push service.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
const context=await browser.newContext({permissions:['notifications']})
const page=await context.newPage()
const base=process.argv[2]||'http://127.0.0.1:58080'
try {
  const cdp=await context.newCDPSession(page), registrations=new Map()
  cdp.on('ServiceWorker.workerRegistrationUpdated',({registrations:rows})=>{
    for(const r of rows)if(!r.isDeleted)registrations.set(r.scopeURL,r.registrationId)
  })
  await cdp.send('ServiceWorker.enable')
  await page.goto(base)
  await page.evaluate(()=>navigator.serviceWorker.ready)
  const scope=new URL('/',base).href
  const end=Date.now()+20000
  while(!registrations.has(scope)&&Date.now()<end)await page.waitForTimeout(100)
  assert.ok(registrations.has(scope),'service worker registration missing')
  async function push(seq){
    await cdp.send('ServiceWorker.deliverPushMessage',{origin:new URL(base).origin,
      registrationId:registrations.get(scope),data:JSON.stringify({seq,body:'Synthetic wicket '+seq})})
  }
  const notifications=()=>page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready
    return (await reg.getNotifications()).map(n=>n.tag).sort()
  })
  await push(101)
  await page.waitForFunction(async()=>((await (await navigator.serviceWorker.ready).getNotifications()).length===1))
  await push(101);await push(100);await push(102)
  await page.waitForFunction(async()=>((await (await navigator.serviceWorker.ready).getNotifications()).length===2))
  assert.deepEqual(await notifications(),['demo-101','demo-102'])
  console.log('PASS synthetic browser push events, duplicate and stale suppression. No external push delivery tested.')
} finally {await browser.close()}
