import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
const base=process.argv[2]||'http://127.0.0.1:58080'
const desktop=await browser.newContext({viewport:{width:1440,height:1000}})
const phone=await browser.newContext({viewport:{width:390,height:844},colorScheme:'light',isMobile:true,deviceScaleFactor:1,hasTouch:true})
try {
  const a=await desktop.newPage(), b=await phone.newPage()
  const errors=[]
  for(const p of [a,b])p.on('pageerror',e=>errors.push(e.message))
  await Promise.all([a.goto(base),b.goto(base)])
  await a.getByText('Predict the over').waitFor()
  await b.getByLabel('Live scoreboard').waitFor()
  await Promise.all([a,b].map(p=>p.locator('.connection.online').waitFor()))
  const output=process.env.EVAL_SCREENSHOT_DIR||'evidence'
  await a.screenshot({path:output+'/desktop.png'})
  await b.screenshot({path:output+'/mobile.png'})
  assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth),390)
  await a.getByRole('button',{name:'Sign in'}).click()
  await a.getByRole('button',{name:'Create an account'}).click()
  await a.getByLabel('Name',{exact:true}).fill('Browser test')
  await a.getByLabel('Email',{exact:true}).fill(randomUUID()+'@example.test')
  await a.getByLabel('Password',{exact:true}).fill(randomUUID())
  await a.getByRole('button',{name:'Create account',exact:true}).click()
  await a.getByRole('button',{name:'Browser test'}).waitFor()
  await a.getByRole('button',{name:'6-10 runs'}).click()
  await a.getByRole('button',{name:'Commit prediction'}).click()
  await a.getByRole('button',{name:'Prediction submitted'}).waitFor()
  await a.getByRole('button',{name:'Scorecard',exact:true}).click()
  await a.getByRole('heading',{name:'Runs by over'}).waitFor()
  await a.getByRole('button',{name:'Ask',exact:true}).click()
  const questions=['Who is the top scorer?','What is the current score?','Who took the last wicket?',
    'How many sixes have been hit?','What is the current run rate?','How many runs are required to win?',
    'What happened in the last over?','Which bowler has the most wickets?','Who scored the most boundaries?']
  for(const [i,question] of questions.entries()){
    if(i<3)await a.getByRole('button',{name:question,exact:true}).click()
    else await a.getByLabel('Your question').fill(question)
    const response=a.waitForResponse(r=>r.url().endsWith('/api/matches/demo/ask')&&r.request().method()==='POST')
    await a.getByRole('button',{name:'Ask',exact:true}).last().click()
    const r=await response
    assert.equal(r.status(),200,question)
    assert.equal((await r.json()).source,'deterministic',question)
    await a.getByText(/Database fallback/).waitFor()
  }
  await b.evaluate(()=>navigator.serviceWorker.ready)
  await b.getByRole('button',{name:'Switch to dark mode'}).click()
  await b.waitForFunction(()=>document.documentElement.dataset.theme==='dark')
  await b.waitForFunction(async()=>!!(await caches.match('/stadium.svg')))
  await phone.setOffline(true)
  await b.getByText('Offline',{exact:true}).first().waitFor()
  await b.reload({waitUntil:'domcontentloaded'})
  await b.getByLabel('Live scoreboard').waitFor()
  assert.equal(await b.evaluate(()=>document.documentElement.dataset.theme),'dark')
  await b.getByText(/Offline · Last delivery/).waitFor()
  await b.evaluate(async()=>{const img=new Image();img.src='/stadium.svg';await img.decode()})
  await b.getByRole('button',{name:'Highlights',exact:true}).click()
  await b.getByRole('heading',{name:'Key moments'}).waitFor()
  if(await b.locator('.moment').count()){
    const seq=await b.locator('.moment').first().getAttribute('data-seq')
    await b.locator('.moment').first().click()
    assert.match(await b.locator('.historical-detail').textContent(),new RegExp('As of #'+seq+' '))
    await b.getByRole('button',{name:'Return to live'}).click()
  }
  await b.waitForTimeout(8500)
  await phone.setOffline(false)
  await b.locator('.connection.online').waitFor({timeout:20000})
  await b.getByRole('button',{name:/Back live/}).waitFor({timeout:20000})
  await b.getByRole('button',{name:/Back live/}).click()
  await b.getByText(/While you were away/).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS browser desktop/mobile, signup, prediction, scorecard, 9 database-backed Ask questions, offline dark theme, cached stadium, highlights and recovery')
} finally {await browser.close()}
