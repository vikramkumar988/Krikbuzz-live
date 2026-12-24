// With no arguments, exercise the original app as a read-only guest.
// The isolated evaluation may explicitly opt in to creating one test account.
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
const base=process.argv[2]||'http://localhost:58080'
assert.match(base,/^http:\/\/(localhost|127\.0\.0\.1):\d+$/)
const out=process.env.EVAL_SCREENSHOT_DIR||'.local/phase34-browser'
mkdirSync(out,{recursive:true})
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||(existsSync(edge)?edge:undefined)})
try{
  const widths=[390,1440,320,768,1024]
  for(const width of widths){
    const context=await browser.newContext({viewport:{width,height:width>1000?950:844},reducedMotion:'reduce',colorScheme:width===390?'dark':'light'})
    const page=await context.newPage()
    page.setDefaultTimeout(20000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const click=name=>page.getByRole('button',{name,exact:typeof name==='string'}).filter({visible:true}).first().click()
    const fit=async()=>assert.ok(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.fan-bar,dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth+1)),'Overflow '+width)
    const shot=async(name,selector)=>{if(width===390||width===1440)await page.locator(selector).screenshot({path:join(out,width+'-'+name+'.png')})}
    // Keep the user's system clipboard untouched.
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async text=>{window.copied=text},readText:async()=>window.copied
    }}))
    await page.goto(base)
    await page.locator('.connection.online').waitFor()
    await page.locator('.share-button:enabled').waitFor()
    await page.waitForFunction(()=>document.querySelector('.faces span')?.textContent!=='–')
    await fit()
    await shot('actions','.fan-bar')
    await click(/^On fire/)
    await page.getByRole('dialog',{name:'Sign in'}).waitFor()
    await page.keyboard.press('Escape')
    await click('Match tour')
    await page.getByRole('dialog',{name:'Match tour'}).waitFor()
    await fit()
    await shot('tour','.fan-sheet')
    await click(/Replay a moment/)
    const pinned=page.locator('.historical-detail .eyebrow')
    await pinned.waitFor()
    const seq=Number((await pinned.innerText()).match(/#(\d+)/)[1])
    await click('Share this ball')
    const canvas=page.locator('dialog canvas')
    await canvas.waitFor()
    assert.ok((await canvas.getAttribute('aria-label')).includes('#'+seq+' ·'))
    const pixels=()=>canvas.evaluate(c=>c.toDataURL())
    const first=await pixels()
    await fit()
    await shot('card','.fan-sheet')
    if(width===390||width===1440){
      await page.waitForTimeout(2900)
      assert.ok((await pixels())===first,'Score changed in frozen export')
      const download=page.waitForEvent('download')
      await click('Download PNG')
      const local=await download
      assert.ok(local.suggestedFilename().endsWith('-'+seq+'.png'))
      const data=readFileSync(await local.path())
      assert.equal(data.readUInt32BE(16),1200)
      assert.equal(data.readUInt32BE(20),675)
      assert.ok(first.endsWith(data.toString('base64')))
      await local.saveAs(join(out,width+'-score.png'))
      await click('Copy score')
      await page.getByText('Score copied.').waitFor()
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await canvas.getAttribute('aria-label'))
      await click('Copy replay link')
      await page.getByText('Replay link copied.').waitFor()
      const link=await page.evaluate(()=>navigator.clipboard.readText())
      assert.equal(link,base+'/?ball='+seq)
      await page.goto(link)
      await page.locator('.connection.online').waitFor()
      await pinned.waitFor()
      assert.equal(Number((await pinned.innerText()).match(/#(\d+)/)[1]),seq)
    }else await page.keyboard.press('Escape')
    await click('Return to live')
    await click('Match tour')
    await click(/Read the run chase/)
    await page.locator('.curve').waitFor()
    if(await page.getByRole('button',{name:'Last report',exact:true}).count()){
      await click('Match tour')
      await click(/See the last result/)
      await click('Share result')
      await canvas.waitFor()
      const result=await page.locator('.report h3').innerText()
      assert.ok((await canvas.getAttribute('aria-label')).includes(result))
      await page.keyboard.press('Escape')
      console.log('PASS',width,'last match report and final scorecard')
    }
    await click('Share scorecard')
    await canvas.waitFor()
    await page.keyboard.press('Escape')
    await click('Match tour')
    await click(/Ask about the score/)
    await page.locator('#question').waitFor()
    assert.equal(await page.locator('#question').inputValue(),'What is the current score?')
    await fit()
    if(width===390&&process.env.DISPOSABLE_FAN_TEST==='1'){
      assert.ok(process.argv[2]&&base.startsWith('http://127.0.0.1:'))
      const signup=await context.request.post(base+'/api/auth/signup',{data:{name:'Local fan',email:randomUUID()+'@example.test',password:randomUUID()}})
      assert.equal(signup.status(),200)
      const {token}=await signup.json()
      await page.evaluate(t=>sessionStorage.setItem('kb-token',t),token)
      await page.goto(base)
      await page.locator('.account.signed-in').waitFor()
      await page.getByRole('button',{name:'On fire, 0'}).click()
      await page.locator('.faces button[aria-pressed=true]').waitFor()
      await context.setOffline(true)
      await page.waitForFunction(()=>document.querySelector('.faces button')?.disabled)
      await context.setOffline(false)
      await page.locator('.connection.online').waitFor()
      await page.reload()
      await page.locator('.faces button[aria-pressed=true]').waitFor()
      await click('Match tour')
      await click(/Make a prediction/)
      await page.locator('.bucket-list').waitFor()
      console.log('PASS isolated signed-in reaction, offline write lock, reconnect, reload and prediction shortcut')
      // Only this disposable, newly registered account can place a local pick.
      const picksUrl=base+'/api/matches/demo/predictions'
      const readPicks=async()=>{
        const r=await context.request.get(picksUrl+'/me',{headers:{Authorization:'Bearer '+token}})
        assert.equal(r.status(),200)
        return (await r.json()).predictions
      }
      assert.equal((await readPicks()).length,0)
      const deadline=Date.now()+85000
      let pick
      while(!pick&&Date.now()<deadline){
        const latest=(await readPicks())[0]
        if(latest?.status==='settled'){pick=latest;break}
        if(!latest||latest.status==='void'){
          await page.locator('.bucket-list button').first().click()
          const commit=page.locator('.fan-content .primary-button')
          if(await commit.isEnabled()){
            const response=page.waitForResponse(r=>r.url()===picksUrl&&r.request().method()==='POST',{timeout:5000})
            await commit.click()
            assert.ok([200,409].includes((await response).status()))
          }
        }
        await page.waitForTimeout(800)
      }
      assert.ok(pick,'expected a settled prediction during the simulation')
      assert.equal(pick.bucket,'0-5')
      const points=pick.actual<=5?10:pick.actual<=10?3:0
      assert.equal(pick.points,points)
      await page.locator('.personal-stats').waitFor()
      const expected=points===10?'100%':'0%'
      const readings=page.locator('.personal-stats b')
      assert.equal(await readings.first().innerText(),expected)
      assert.equal(await readings.last().innerText(),String(points))
      await page.reload()
      await page.locator('.fan-tabs').getByRole('button',{name:'Predict',exact:true}).click()
      await page.locator('.personal-stats').waitFor()
      assert.equal(await readings.first().innerText(),expected)
      console.log('PASS disposable prediction, saved over runs',pick.actual,'points',points,'accuracy after reload',expected)
    }
    assert.deepEqual(errors,[])
    console.log('PASS',width,'guest sign-in, tour, replay, share, chart, Ask, viewport fit'+([390,1440].includes(width)?', frozen PNG and replay link':''))
    await context.close()
  }
}finally{await browser.close()}
