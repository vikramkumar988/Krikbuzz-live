import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'

const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
const base=process.env.AUDIT_URL||'http://127.0.0.1:58080'
try {
  for(const width of [320,390,768,1024,1440]) {
    const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'})
    const page=await context.newPage(), errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    try {
      await page.goto(base)
      await page.locator('.connection.online').waitFor()
      const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`horizontal overflow at ${width}px`)
      await noOverflow()
      const signIn=page.getByRole('button',{name:'Sign in'})
      await signIn.click()
      await page.getByRole('dialog').waitFor()
      assert.equal(await page.evaluate(()=>document.activeElement?.id),'email')
      await page.keyboard.press('Shift+Tab')
      assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Close')
      await page.keyboard.press('Shift+Tab')
      assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'Create an account')
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Close')
      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({state:'hidden'})
      assert.equal(await signIn.evaluate(el=>el===document.activeElement),true)
      await page.getByRole('button',{name:'Scorecard',exact:true}).first().click()
      await page.getByRole('heading',{name:'Runs by over'}).waitFor()
      await noOverflow()
      await page.locator('.over-chart button:not(:disabled)').first().click()
      await page.getByRole('button',{name:'Clear filter'}).waitFor()
      await page.getByRole('button',{name:'Clear filter'}).click()
      if(width<=680) {
        const nav=page.getByRole('navigation',{name:'Fan zone'})
        assert.equal(await nav.locator('[aria-current="page"]').innerText(),'Live')
        await nav.getByRole('button',{name:'Predict'}).click()
        await page.getByRole('heading',{name:'Predict the over'}).waitFor()
        assert.equal(await nav.locator('[aria-current="page"]').innerText(),'Predict')
        await nav.getByRole('button',{name:'Chat'}).click()
        await page.getByLabel('Message',{exact:true}).fill('A saved draft')
        await nav.getByRole('button',{name:'Ask'}).click()
        await page.getByLabel('Your question').fill('What is the current score?')
        await nav.getByRole('button',{name:'Chat'}).click()
        assert.equal(await page.getByLabel('Message',{exact:true}).inputValue(),'A saved draft')
        await nav.getByRole('button',{name:'Scorecard'}).click()
        await page.getByRole('heading',{name:'Runs by over'}).waitFor()
        assert.equal(await nav.locator('[aria-current="page"]').innerText(),'Scorecard')
      }
      await noOverflow()
      assert.deepEqual(errors,[])
      console.log('PASS responsive and keyboard interaction',width)
    } finally {await context.close()}
  }
} finally {await browser.close()}
