// Read-only check of the original local app. No signup, mutation or model requests.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const base='http://localhost:58080'
const output=process.env.EVAL_SCREENSHOT_DIR||'.local/phase12-original'
mkdirSync(output,{recursive:true})
const bundle=readFileSync('dist/web/index.html','utf8').match(/src="(\/assets\/index-[^"]+\.js)"/)[1]
for(const port of [58080,58082,58081]){
  const origin='http://127.0.0.1:'+port
  const html=await (await fetch(origin)).text()
  assert.ok(html.includes(bundle),'Unexpected release on '+port)
  assert.ok((await fetch(origin+'/api/ready')).ok)
  assert.ok((await fetch(origin+bundle)).ok)
  console.log('Ready',port,bundle)
}
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||(existsSync(edge)?edge:undefined),timeout:60000})
try {
  for(const width of [1440,390,320,768,1024]){
    const context=await browser.newContext({viewport:{width,height:width===1440?1000:844},colorScheme:width===390?'dark':'light',reducedMotion:'reduce'})
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.method()!=='GET')errors.push(r.method()+' request')})
    await page.addInitScript(()=>{
      // Observe native synthesis. No fabricated start or completion events.
      window.speechLog=[]
      if(window.speechSynthesis){
        const speak=speechSynthesis.speak.bind(speechSynthesis)
        speechSynthesis.speak=u=>{
          for(const t of ['start','end','error'])u.addEventListener(t,e=>window.speechLog.push(t+(e.error?' '+e.error:'')))
          window.speechLog.push('requested '+u.lang+' local='+u.voice?.localService)
          speak(u)
        }
      }
    })
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
    const click=async name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first().click()
    await page.goto(base,{timeout:45000})
    await page.locator('.connection.online').waitFor()
    await fit()
    if(width===1440){
      await click('Audio commentary')
      await page.waitForTimeout(3900)
      console.log('Native speech',await page.evaluate(()=>window.speechLog),await page.locator('.audio-control').innerText())
      if(await page.locator('.audio-control button').getAttribute('aria-pressed')==='true')await click('Audio commentary')
    }
    await click('Insights')
    await page.locator('.curve').waitFor()
    await page.locator('.feed-panel').evaluate(e=>e.scrollIntoView({block:'start'}))
    await page.waitForTimeout(270)
    await fit()
    const tree=await page.locator('.curve').ariaSnapshot()
    assert.ok(tree.includes('Select delivery')&&tree.includes('Replay'))
    await page.locator('.scrub').focus()
    await page.keyboard.press('Home')
    await page.locator('.graph-event').click()
    await page.locator('.historical-detail').waitFor()
    const before=await page.locator('.historical-detail .eyebrow').innerText()
    await page.waitForTimeout(3100)
    assert.equal(await page.locator('.historical-detail .eyebrow').innerText(),before)
    await click('Return to live')
    await click('Last report')
    await page.locator('.report').waitFor()
    await fit()
    await page.locator('.feed-panel').evaluate(e=>e.scrollIntoView({block:'start'}))
    await page.waitForTimeout(320)
    if([390,1440].includes(width)){
      // Capture only the public match section, excluding the live leaderboard.
      await page.locator('.report').evaluate(e=>e.scrollIntoView({block:'center'}))
      await page.waitForTimeout(300)
      await page.locator('.report').screenshot({path:join(output,width+'-report.png')})
      await page.locator('.curve').evaluate(e=>e.scrollIntoView({block:'center'}))
      await page.waitForTimeout(300)
      await page.locator('.curve').screenshot({path:join(output,width+'-momentum.png')})
    }
    await page.locator('.fan-tabs').getByRole('button',{name:'Ask',exact:true}).click()
    await click('Hinglish')
    await click('Pichle over mein kya hua?')
    assert.equal(await page.locator('#question').inputValue(),'Pichle over mein kya hua?')
    await fit()
    await click('हिन्दी')
    await click('अभी स्कोर क्या है?')
    await fit()
    await page.locator('.connection.online').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS original app',width,'live, insights, keyboard, accessibility tree, pinned replay, report, question presets')
    await context.close()
  }
} finally {await browser.close()}
