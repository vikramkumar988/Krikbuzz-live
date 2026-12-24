import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'

// Called by domain-proof-check against its private database and stopped ticker.
export async function checkLongReplay(base,append) {
  const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
  const context=await browser.newContext()
  const page=await context.newPage()
  try {
    await page.addInitScript(()=>{
      window.checkpoints=[]
      const put=IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put=function(value,...rest){
        if(this.name==='snapshots')window.checkpoints.push(value.latestSeq)
        return put.call(this,value,...rest)
      }
    })
    await page.goto(base)
    await page.locator('.connection.online').waitFor()
    await context.setOffline(true)
    await page.getByText('Offline',{exact:true}).first().waitFor()
    for(let i=0;i<205;i++)await append()
    const start=await page.evaluate(()=>window.checkpoints.at(-1))
    assert.ok(Number.isInteger(start))
    await context.setOffline(false)
    await page.locator('.connection.online').waitFor({timeout:60000})
    await page.getByRole('button',{name:/Back live.*205 deliveries/}).click({timeout:60000})
    const chips=page.locator('.recap-body button[aria-label^="Inspect delivery"]')
    await page.waitForFunction(()=>document.querySelectorAll('.recap-body button[aria-label^="Inspect delivery"]').length===100)
    assert.equal(await chips.count(),100)
    await page.waitForFunction(n=>window.checkpoints.includes(n),start+205)
    const checkpoints=await page.evaluate(n=>window.checkpoints.filter(v=>v>n&&v<n+205),start)
    assert.deepEqual(checkpoints,[1,32,64,96,128,160,192].map(i=>i+start))
    assert.equal(await page.locator('.broadcast').count(),0)
    console.log('PASS seven intermediate offline checkpoints for 205 ordered deliveries, final snapshot reached')
    await page.getByRole('button',{name:'Next deliveries'}).click()
    await page.waitForFunction(n=>document.querySelector('.recap-body button[aria-label^="Inspect delivery"]')?.ariaLabel==='Inspect delivery '+n,start+101)
    assert.equal(await chips.count(),100)
    await page.getByRole('button',{name:'Next deliveries'}).click()
    await page.waitForFunction(()=>document.querySelectorAll('.recap-body button[aria-label^="Inspect delivery"]').length===5)
    await page.getByRole('button',{name:'Previous deliveries'}).click()
    await page.waitForFunction(()=>document.querySelectorAll('.recap-body button[aria-label^="Inspect delivery"]').length===100)
    console.log('PASS 205-delivery offline replay with bounded recap pages and backward navigation')
  } finally {await browser.close()}
}
