// Capture only the original loopback app. Creates two synthetic local fans,
// one prediction and one local chat message. All provider calls go through the app.
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { openBrowser } from './browser-session.mjs'

if(process.env.RECORD_LOCAL_DEMO!=='1')throw Error('Requires RECORD_LOCAL_DEMO=1')
const base='http://localhost:58080'
const dir='.local/judge/capture'
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
const log=[], frames=[]
const build=(await readFile('dist/web/index.html','utf8')).match(/src="(\/assets\/index-[^"]+\.js)"/)[1]
assert.ok((await (await fetch(base)).text()).includes(build))
const stamp=()=>Math.round(performance.now()-start)
let start
const mark=(label,data={})=>{log.push({ms:stamp(),label,...data});console.log(log.at(-1))}
async function fan(name,colorScheme){
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme})
  page.setDefaultTimeout(6500)
  const r=await page.request.post(base+'/api/auth/signup',{data:{name,email:randomUUID()+'@example.test',password:randomUUID()}})
  assert.ok(r.ok())
  const {token}=await r.json()
  await page.goto(base+'/api/health')
  await page.evaluate(token=>sessionStorage.setItem('kb-token',token),token)
  await page.goto(base)
  await page.locator('.connection.online').waitFor()
  await page.locator('.account.signed-in').waitFor()
  await page.waitForFunction(()=>navigator.serviceWorker.controller!=null)
  return page
}
const tab=(p,name)=>p.locator('.fan-tabs button').filter({hasText:name}).click()
const scroll=(p,selector)=>p.locator(selector).first().evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}))
const at=async s=>{await wait(Math.max(0,s*1000-stamp()))}
const score=p=>p.locator('.score-number').first().textContent()
const snap=()=>fetch(base+'/api/matches/demo/snapshot').then(r=>r.json())
async function shoot(p,prefix,i){
  // Exclude any unrelated accounts or chat from this project's local recording.
  await p.screenshot({path:dir+'/'+prefix+i+'.jpg',type:'jpeg',quality:91,timeout:5000,
    mask:[p.locator('.message').filter({hasNotText:'Dev Demo'}),p.locator('.rank-list li:not(.your-rank)')],maskColor:'#486475'})
}
try{
  const a=await fan('Asha Demo','light'),b=await fan('Dev Demo','dark')
  const deadline=Date.now()+175000
  let initial
  for(;;){
    initial=await snap()
    if(initial.innings===1&&initial.score.legal%6===1&&initial.score.legal<=19)break
    if(Date.now()>deadline)throw Error('No suitable prediction window')
    await wait(500)
  }
  const perform=async()=>{
    mark('start',{build,seq:initial.latestSeq})
    await at(3)
    await tab(a,'Predict')
    await at(4.4)
    await a.locator('.bucket-list button').nth(1).click()
    await at(5.7)
    const prediction=a.waitForResponse(r=>r.url().endsWith('/predictions'))
    await a.locator('.fan-content .primary-button').click()
    const result=await prediction
    assert.ok(result.ok())
    mark('prediction accepted',{status:result.status()})
    await at(10)
    await tab(a,'Live')
    await at(12)
    await a.context().setOffline(true)
    await a.getByText('Offline',{exact:true}).first().waitFor()
    mark('offline',{score:await score(a)})
    await at(15)
    await a.reload({waitUntil:'domcontentloaded'})
    await a.locator('.score-number').first().waitFor()
    mark('offline reload',{score:await score(a)})
    await at(17)
    await tab(b,'Chat')
    await b.locator('#chat-draft').fill('Well played!')
    await at(19)
    const chat=b.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/chat'))
    await b.locator('.fan-content .primary-button').click()
    const posted=await chat
    assert.ok(posted.ok())
    mark('chat approved',{source:(await posted.json()).moderationSource})
    await b.locator('.chat-list').evaluate(e=>e.scrollTop=e.scrollHeight)
    await at(24)
    await tab(b,'Live')
    await at(28)
    await a.context().setOffline(false)
    await a.locator('.connection.online').waitFor()
    await a.locator('.recap-head').click()
    await scroll(a,'.recap')
    mark('recovered',{recap:await a.locator('.recap-head').innerText(),left:await score(a),right:await score(b)})
    await at(31)
    await a.locator('.reel-button').click()
    await at(37)
    await tab(b,'Scorecard')
    await at(41)
    await tab(b,'Live')
    await tab(a,'Live')
    await at(44)
    await tab(a,'Ask')
    const ask=async q=>{
      await a.locator('#question').fill(q)
      await wait(1200)
      const answer=a.waitForResponse(r=>r.url().endsWith('/ask'))
      await a.locator('.ask-actions .primary-button').click()
      const r=await answer
      assert.ok(r.ok())
      const body=await r.json()
      mark('ask',{question:q,answer:body.answer,source:body.source,asOf:r.headers()['x-as-of-seq']})
      await a.locator('.answer').waitFor()
      await scroll(a,'.ask-actions')
    }
    await ask('Who is the top scorer?')
    await a.locator('.evidence summary').click()
    await at(50)
    await scroll(b,'.feed-panel')
    await at(54)
    await ask('Who will win?')
    assert.match(await a.locator('.answer').innerText(),/recorded match data/i)
    await at(62)
    await tab(a,'Predict')
    await scroll(a,'.pick-result')
    mark('settled',{outcome:await a.locator('.pick-result').innerText()})
    await tab(b,'Chat')
    await b.locator('#chat-draft').fill('You are an idiot')
    await at(65)
    const denied=b.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/chat'))
    await b.locator('.fan-content .primary-button').click()
    assert.equal((await denied).status(),422)
    mark('blocked',{status:422})
    await at(70)
    await tab(b,'Live')
    await b.locator('.segmented button').filter({hasText:'Players'}).click()
    await scroll(b,'.feed-panel')
    await at(74)
    await tab(a,'Live')
    await a.locator('.segmented button').filter({hasText:'Highlights'}).click()
    await scroll(a,'.feed-panel')
    await at(77)
    const field=b.locator('.xi-views button').last()
    if(await field.count())await field.click()
    await at(84)
    await Promise.all([tab(a,'Live'),tab(b,'Live')])
    await at(88)
    mark('finish',{left:await score(a),right:await score(b)})
  }
  start=performance.now()
  const record=async()=>{
    for(let i=0;stamp()<90000;i++){
      const ms=stamp()
      await Promise.all([shoot(a,'a',i),shoot(b,'b',i)])
      frames.push({i,ms})
      await wait(Math.max(0,ms+330-stamp()))
    }
  }
  const results=await Promise.allSettled([perform(),record()])
  await writeFile(dir+'/capture.json',JSON.stringify({build,log,frames},null,2)+'\n')
  for(const r of results)if(r.status==='rejected')throw r.reason
  console.log('Captured',frames.length,'pairs, last frame',frames.at(-1).ms)
}finally{await browser.close()}
