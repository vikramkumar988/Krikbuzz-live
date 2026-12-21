// Exercises the UI lifecycle with a controlled SpeechRecognition implementation.
// Physical microphone capture still requires a supported device.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
const page=await browser.newPage()
await page.addInitScript(()=>{
  window.__voiceMode='denied';window.__aborts=0
  window.SpeechRecognition=class {
    start(){
      if(window.__voiceMode==='hold')return
      setTimeout(()=>{
        if(window.__voiceMode==='denied')this.onerror?.({error:'not-allowed'})
        else this.onresult?.({results:[[{transcript:'Who is batting?'}]]})
        this.onend?.()
      },30)
    }
    abort(){window.__aborts++;setTimeout(()=>{this.onerror?.({error:'aborted'});this.onend?.()},10)}
  }
})
try {
  await page.goto(process.argv[2]||'http://127.0.0.1:58080')
  await page.locator('.connection.online').waitFor()
  await page.getByRole('button',{name:'Ask',exact:true}).first().click()
  await page.getByRole('button',{name:'Voice'}).click()
  await page.getByRole('alert').getByText(/permission denied/).waitFor()
  await page.evaluate(()=>{window.__voiceMode='success'})
  await page.getByRole('button',{name:'Voice'}).click()
  await page.waitForFunction(()=>document.querySelector('#question')?.value==='Who is batting?')
  await page.getByLabel('Your question').fill('Who is batting now?')
  assert.equal(await page.getByLabel('Your question').inputValue(),'Who is batting now?')
  await page.evaluate(()=>{window.__voiceMode='hold'})
  await page.getByRole('button',{name:'Voice'}).click()
  await page.getByRole('button',{name:'Cancel'}).click()
  await page.waitForTimeout(100)
  assert.equal(await page.getByRole('alert').count(),0)
  await page.getByRole('button',{name:'Voice'}).click()
  await page.getByRole('button',{name:'Predict',exact:true}).first().click()
  await page.waitForFunction(()=>window.__aborts===2)
  console.log('PASS voice UI with simulated permission denial, editable transcript, cancel and navigation cleanup')
} finally {await browser.close()}
