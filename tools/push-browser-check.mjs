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
  const worker=context.serviceWorkers()[0]
  assert.ok(worker,'service worker missing')
  await worker.evaluate(()=>{
    globalThis.__pushEvents=0;globalThis.__showCalls=0
    self.addEventListener('push',()=>globalThis.__pushEvents++)
    const show=ServiceWorkerRegistration.prototype.showNotification
    ServiceWorkerRegistration.prototype.showNotification=function(...args){
      globalThis.__showCalls++;return show.apply(this,args)
    }
  })
  async function push(seq){
    await cdp.send('ServiceWorker.deliverPushMessage',{origin:new URL(base).origin,
      registrationId:registrations.get(scope),data:JSON.stringify({seq,body:'Synthetic wicket '+seq})})
  }
  await push(101)
  await page.waitForFunction(async()=>((await (await navigator.serviceWorker.ready).getNotifications()).some(n=>n.tag==='demo-101')))
  // Count service-worker display calls because OS notification lists can lag.
  await page.evaluate(async()=>{for(const n of await (await navigator.serviceWorker.ready).getNotifications())n.close()})
  await push(101);await push(100)
  for(let i=0;i<100&&await worker.evaluate(()=>globalThis.__pushEvents)<3;i++)await page.waitForTimeout(100)
  await page.waitForTimeout(500)
  assert.equal(await worker.evaluate(()=>globalThis.__pushEvents),3)
  assert.equal(await worker.evaluate(()=>globalThis.__showCalls),1)
  await push(102)
  await page.waitForFunction(async()=>((await (await navigator.serviceWorker.ready).getNotifications()).some(n=>n.tag==='demo-102')))
  assert.equal(await worker.evaluate(()=>globalThis.__showCalls),2)
  console.log('PASS synthetic browser push events, duplicate and stale suppression. No external push delivery tested.')
} finally {await browser.close()}
