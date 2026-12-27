// Delivers synthetic push events through Chromium's service-worker protocol.
// This checks the worker and deduplication without contacting a push service.
import { openBrowser, waitForBrowserState } from './browser-session.mjs'
import assert from 'node:assert/strict'
const browser=await openBrowser()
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
  // The registration can be ready before activation and clients.claim() finish.
  // Inject the first event only after the worker actually controls the page.
  await waitForBrowserState(page, async()=>{
    const reg=await navigator.serviceWorker.getRegistration()
    return reg?.active?.state==='activated' && navigator.serviceWorker.controller===reg.active
  },'activated service worker controlling this page')
  const scope=new URL('/',base).href
  const end=Date.now()+20000
  while(!registrations.has(scope)&&Date.now()<end)await page.waitForTimeout(100)
  assert.ok(registrations.has(scope),'service worker registration missing')
  const activeUrl=await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL)
  const worker=context.serviceWorkers().find(item=>item.url()===activeUrl)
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
  await waitForBrowserState(page,async()=>(await (await navigator.serviceWorker.ready).getNotifications()).some(n=>n.tag==='demo-101'),'notification 101')
  // Count service-worker display calls because OS notification lists can lag.
  await page.evaluate(async()=>{for(const n of await (await navigator.serviceWorker.ready).getNotifications())n.close()})
  await push(101);await push(100)
  for(let i=0;i<100&&await worker.evaluate(()=>globalThis.__pushEvents)<3;i++)await page.waitForTimeout(100)
  await page.waitForTimeout(500)
  assert.equal(await worker.evaluate(()=>globalThis.__pushEvents),3)
  assert.equal(await worker.evaluate(()=>globalThis.__showCalls),1)
  await push(102)
  await waitForBrowserState(page,async()=>(await (await navigator.serviceWorker.ready).getNotifications()).some(n=>n.tag==='demo-102'),'notification 102')
  assert.equal(await worker.evaluate(()=>globalThis.__showCalls),2)
  console.log('PASS synthetic browser push events, duplicate and stale suppression. No external push delivery tested.')
} finally {await browser.close()}
