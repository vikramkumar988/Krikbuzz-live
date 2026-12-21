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
    await page.goto(base)
    await page.locator('.connection.online').waitFor()
    await context.setOffline(true)
    await page.getByText('Offline',{exact:true}).first().waitFor()
    for(let i=0;i<205;i++)await append()
    await context.setOffline(false)
    await page.locator('.connection.online').waitFor({timeout:60000})
    await page.getByRole('button',{name:/Back live.*205 deliveries/}).click({timeout:60000})
    const chips=page.locator('.recap-body button[aria-label^="Inspect delivery"]')
    assert.equal(await chips.count(),100)
    await page.getByRole('button',{name:'Next deliveries'}).click()
    await page.waitForFunction(()=>document.querySelectorAll('.recap-body button[aria-label^="Inspect delivery"]').length===100)
    await page.getByRole('button',{name:'Next deliveries'}).click()
    await page.waitForFunction(()=>document.querySelectorAll('.recap-body button[aria-label^="Inspect delivery"]').length===5)
    await page.getByRole('button',{name:'Previous deliveries'}).click()
    await page.waitForFunction(()=>document.querySelectorAll('.recap-body button[aria-label^="Inspect delivery"]').length===100)
    console.log('PASS 205-delivery offline replay with bounded recap pages and backward navigation')
  } finally {await browser.close()}
}
