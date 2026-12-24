// Run with --original for the real, read-only local site. Otherwise use
// the compiled client and a controlled stream to inspect exact ball transitions.
import { openBrowser } from './browser-session.mjs'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { advance, describeMatch, newMatch, teams } from '../dist/server/packages/cricket/engine.js'

const original=process.argv.includes('--original')
const output=process.env.EVAL_SCREENSHOT_DIR||'.local/lineup'
mkdirSync(output,{recursive:true})
const browser=await openBrowser()
const base='http://localhost:58080/'
async function check(width){
  const context=await browser.newContext({viewport:{width,height:width>=1000?1000:844},colorScheme:'light',
    reducedMotion:'reduce',serviceWorkers:original?'allow':'block'})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{if(req.method()!=='GET')errors.push(req.method())})
  page.setDefaultTimeout(15000)
  let match=newMatch(),socket
  const balls=[]
  function deliver(batRuns=0,extra=''){
    const input={batRuns,wide:extra==='wd',noBall:extra==='nb',wicket:extra==='W'}
    const next=advance(match,input)
    const event={...next.detail,seq:balls.length+1,type:'ball',matchId:'demo',recordedAtMs:Date.now(),
      batRuns,wicket:input.wicket,extras:{wide:+input.wide,noBall:+input.noBall}}
    match=next.match;balls.push(event);socket?.send(JSON.stringify(event))
  }
  if(!original){
    for(const n of [4,0,2,0,1])deliver(n)
    await page.routeWebSocket(/\/ws\?/,ws=>{socket=ws;ws.send(JSON.stringify({type:'replay_complete',seq:balls.length}))})
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),path=url.pathname
      if(url.origin!==new URL(base).origin)return route.abort()
      if(!path.startsWith('/api/'))return route.fulfill({path:join('dist/web',path==='/'?'index.html':path)})
      const json=path.endsWith('/snapshot')?{...describeMatch(match,balls.length),balls,ai:[],aiEnabled:false}:
        path.endsWith('/reactions')?{cycleId:match.cycleId,revision:0,mine:null,counts:{fire:0,love:0,wow:0,nervous:0}}:
        path.endsWith('/leaderboard')?{cycleId:match.cycleId,rankings:[]}:
        path.endsWith('/chat')?{messages:[]}:path.endsWith('/over')?{balls:balls.filter(b=>b.over===Number(url.searchParams.get('over')))}:{balls}
      return route.fulfill({json})
    })
  }
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    '.over-heading,.xi-player,.xi-team,.xi-switch,.xi-detail,.segmented,.page-heading,.fan-panel,.score-panel'
  )].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className)),[],'overflow at '+width)
  const shot=async(name,selector)=>{
    if(![320,390,1440].includes(width))return
    const path=join(output,width+'-'+name+'.png')
    if(selector)await page.locator(selector).screenshot({path,animations:'disabled'})
    else await page.screenshot({path,animations:'disabled',mask:original?[page.locator('.rank-list')]:[]})
  }
  try{
    await page.goto(base)
    await page.locator('.connection.online').waitFor()
    await fit()
    assert.equal(await page.locator('.brand').evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)')
    assert.ok(await page.locator('.segmented svg').first().isVisible())
    const chips=page.locator('.over-heading .chip'), left=page.locator('.over-heading .remaining')
    if(!original){
      assert.equal(await left.count(),1)
      deliver(0,'wd');deliver(4,'nb')
      await page.locator('.over-heading [data-seq="7"]').waitFor()
      assert.equal(await left.count(),1)
      deliver(6)
      await page.locator('.over-heading.complete [data-seq="8"]').waitFor()
      assert.deepEqual(await chips.allTextContents(),['4','0','2','0','1','Wd','Nb+4','6'])
      assert.equal(await left.count(),0)
      const tops=await chips.evaluateAll(all=>all.map(el=>Math.round(el.getBoundingClientRect().top)))
      assert.equal(new Set(tops).size,1,'Avoid a stranded final ball')
      assert.equal(await page.locator('.over-heading>span').innerText(),'19 runs')
      assert.equal(await page.locator('.score-unit strong').innerText(),'1.0')
      await fit()
      await shot('light')
      if(width===390){
        await page.reload()
        await page.locator('.connection.online').waitFor()
        await page.locator('.over-heading.complete [data-seq="8"]').waitFor()
        assert.deepEqual(await chips.allTextContents(),['4','0','2','0','1','Wd','Nb+4','6'])
        assert.equal(await left.count(),0)
        console.log('PASS completed over restored from snapshot after reload at 390')
      }
      await chips.last().click()
      await page.locator('.historical-detail').filter({hasText:'As of #8'}).waitFor()
      await page.getByRole('button',{name:'Return to live'}).click()
      deliver(0,'W')
      await page.locator('.over-heading [data-seq="9"]').waitFor()
      assert.deepEqual(await chips.allTextContents(),['W'])
      assert.equal(await left.count(),5)
    }
    await page.getByRole('button',{name:'Players',exact:true}).click()
    await page.getByRole('heading',{name:'Playing XI',exact:true}).waitFor()
    for(const team of teams){
      assert.deepEqual(await page.locator('.xi-'+team.short+' .xi-name b').allTextContents(),[...team.players])
    }
    assert.equal(await page.locator('.xi-team .on-field').count(),3)
    await fit()
    await page.mouse.move(1,1)
    await shot('xi',width<=680?undefined:'.lineups')
    await page.getByRole('button',{name:'Howrah Hawks playing XI',exact:true}).click()
    await page.locator('.xi-HOW.selected').waitFor()
    if(width<=680){
      await page.locator('.xi-switch button').first().click()
      assert.equal(await page.locator('.xi-HOW').isVisible(),false)
      assert.equal(await page.locator('.xi-KAS').isVisible(),true)
    }
    const name=await page.locator('.player-link').first().innerText()
    await page.locator('.player-link').first().click()
    const opened=page.locator('.xi-player[aria-expanded=true]')
    await opened.waitFor()
    if(!original)assert.equal(await opened.locator('.xi-name b').innerText(),name)
    await page.locator('.xi-detail').waitFor()
    if(!original)assert.match(await page.locator('.xi-detail').innerText(),/0 runs · 0 balls · 0 fours · 0 sixes/)
    await fit()
    await page.keyboard.press('Enter')
    assert.equal(await page.locator('.xi-detail').count(),0)
    await page.locator('.player-link').last().click()
    await opened.waitFor()
    if(!original){
      assert.equal(await opened.locator('.xi-name b').innerText(),'Kabir Dey')
      assert.match(await page.locator('.xi-detail').innerText(),/1\/0 \(0.1\)/)
      assert.match(await page.locator('.xi-detail').innerText(),/1 wicket · 0 runs · Economy 0\.00/)
      await page.locator('.xi-replay').click()
      await page.locator('.historical-detail').filter({hasText:'As of #9'}).waitFor()
      await page.getByRole('button',{name:'Return to live'}).click()
    }
    await page.getByRole('button',{name:'Switch to dark mode'}).click()
    await page.locator('html[data-theme="dark"]').waitFor()
    await fit()
    await shot('dark-player',width<=680?undefined:'.lineups')
    assert.deepEqual(errors,[])
    console.log('PASS',original?'original guest':'fixture with sixth ball, wide, no-ball and replay',width,'both XIs, active trio, keyboard, player shortcuts and themes')
  }finally{await context.close()}
}
try{
  for(const width of [390,1440,320,768,1024])await check(width)
}finally{await browser.close()}
