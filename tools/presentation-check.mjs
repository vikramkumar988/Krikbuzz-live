// Serve the production build locally. Hold the simulated clock for exact
// over transitions and repeatable live headline and keyboard assertions.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { openBrowser } from './browser-session.mjs'
import { advance, describeMatch, newMatch } from '../dist/server/packages/cricket/engine.js'

const base = new URL(process.argv[2] || 'http://127.0.0.1:3000')
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname),'Use a local build only')
const out = process.env.EVAL_SCREENSHOT_DIR || '.local/presentation'
mkdirSync(out,{recursive:true})
const browser = await openBrowser()
async function check(width) {
  const context=await browser.newContext({viewport:{width,height:width>1000?1000:844},colorScheme:'dark',reducedMotion:'reduce'})
  const page=await context.newPage()
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  let match=newMatch(), socket
  const balls=[]
  function play(batRuns=0,wicket=false,extra='') {
    const wide=extra==='wd', noBall=extra==='nb'
    const next=advance(match,{batRuns,wicket,wide,noBall})
    match=next.match
    const ball={...next.detail,seq:balls.length+1,type:'ball',matchId:'demo',recordedAtMs:Date.now(),
      batRuns,wicket,extras:{wide:+wide,noBall:+noBall}}
    balls.push(ball)
    socket?.send(JSON.stringify(ball))
  }
  for(const runs of [4,0,2,0,0,1])play(runs)
  await page.route('**/api/matches/demo/snapshot',route=>route.fulfill({json:{
    ...describeMatch(match,balls.length),balls,ai:[],aiEnabled:false
  }}))
  await page.routeWebSocket(/\/ws\?/,ws=>{
    socket=ws
    ws.send(JSON.stringify({type:'replay_complete',seq:balls.length}))
  })
  const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width)
  const mode=()=>page.evaluate(()=>document.documentElement.dataset.theme)
  const shot=name=>page.screenshot({path:join(out,width+'-'+name+'.png'),animations:'disabled'})
  try {
    await page.goto(base.href)
    await page.locator('.connection.online').waitFor()
    assert.equal(await mode(),'dark')
    await page.emulateMedia({colorScheme:'light'})
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='light')
    await page.getByRole('button',{name:'Switch to dark mode'}).focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(()=>localStorage.getItem('krikbuzz-theme')==='dark')
    await page.reload()
    await page.locator('.connection.online').waitFor()
    assert.equal(await mode(),'dark')
    assert.match(await page.locator('.over-heading b').innerText(),/Over 1\s*Complete/)
    assert.equal(await page.locator('.over-heading .remaining').count(),0)
    assert.deepEqual(await page.locator('.over-heading .chip').allTextContents(),['4','0','2','0','0','1'])
    assert.equal(await page.locator('.over-heading>span').innerText(),'7 runs')
    await page.emulateMedia({reducedMotion:'no-preference'})
    play(6,false,'nb')
    await page.locator('.broadcast.six').waitFor()
    assert.equal(await page.locator('.broadcast.six strong').textContent(),'6')
    await page.locator('.score-panel').screenshot({path:join(out,width+'-six.png'),animations:'disabled'})
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.locator('.flash.six').waitFor()
    assert.equal(await page.locator('.over-heading .remaining').count(),6)
    assert.equal(await page.locator('.over-heading b').innerText(),'Over 2')
    assert.deepEqual(await page.locator('.over-heading .chip').allTextContents(),['Nb+6'])
    await page.getByText('Free hit',{exact:true}).waitFor()
    play(1)
    play(0,true)
    await page.locator('.flash.wicket').waitFor()
    await page.locator('.broadcast.wicket .stump').waitFor()
    assert.equal(await page.locator('.flash-story').getAttribute('data-seq'),'9')
    await noOverflow()
    await shot('wicket-dark')
    if(width>680) {
      await page.getByRole('button',{name:'Big screen',exact:true}).click()
      assert.equal(await page.locator('.fan-panel').isVisible(),false)
      await noOverflow()
      await shot('big-screen')
      await page.keyboard.press('Escape')
      await page.locator('.fan-panel').waitFor()
    }
    await page.getByRole('button',{name:'Switch to light mode'}).click()
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='light')
    await page.locator('.flash-story').click()
    const detail=page.locator('.historical-detail')
    await detail.waitFor()
    assert.match(await detail.textContent(),/As of #9.*Before 15\/0 · After 15\/1/s)
    assert.equal(await detail.evaluate(el=>document.activeElement===el),true)
    play(6)
    await page.locator('.flash.six').waitFor()
    assert.match(await detail.textContent(),/As of #9/)
    await page.getByRole('button',{name:'Return to live'}).click()
    await page.getByRole('button',{name:'View all highlights'}).click()
    await page.getByRole('heading',{name:'Key moments'}).waitFor()
    await page.getByRole('button',{name:'Wickets',exact:true}).click()
    assert.deepEqual(await page.locator('.moment').evaluateAll(nodes=>nodes.map(n=>n.dataset.seq)),['9'])
    await page.getByRole('button',{name:'Boundaries',exact:true}).click()
    assert.deepEqual(await page.locator('.moment').evaluateAll(nodes=>nodes.map(n=>n.dataset.seq)),['10','7','1'])
    await page.getByRole('button',{name:'All',exact:true}).click()
    await noOverflow()
    await shot('timeline')
    await page.locator('.moment[data-seq="7"]').click()
    assert.match(await detail.textContent(),/Before 7\/0 · After 14\/0/)
    await page.getByRole('button',{name:'Return to live'}).click()
    while(match.innings===1)play()
    const last=balls.at(-1)
    socket.send(JSON.stringify({type:'summary',seq:last.seq,source:'deterministic',cycleId:1,innings:1,score:last.scoreAfter,
      highlights:[{id:'total',seq:last.seq,text:'Innings total 21/1'}]}))
    await page.locator('.flash.innings').waitFor()
    await page.locator('.summary summary').click()
    await page.locator('.summary .feed-row').click()
    assert.match(await detail.textContent(),/As of #31/)
    await page.getByRole('button',{name:'Return to live'}).click()
    await page.locator('.segmented').getByText('Scorecard').click()
    await page.locator('#innings').waitFor()
    assert.equal(await page.locator('.scorecard .summary').count(),0)
    await page.locator('#innings').selectOption('first')
    await page.locator('.scorecard .summary').waitFor()
    await noOverflow()
    await page.evaluate(()=>window.scrollTo(0,0))
    for(let n=0;n<3;n++)play(0,true)
    await page.locator('.broadcast.hat-trick').waitFor()
    while(match.current.legal<24)play()
    await page.locator('.last-over').filter({hasText:'6 balls'}).waitFor()
    play(6);play(6);play(6);play(6)
    await page.locator('.broadcast.result').waitFor()
    assert.equal(await page.locator('.last-over').count(),0)
    await noOverflow()
    assert.deepEqual(errors,[])
    console.log('PASS presentation fixture',width)
  } finally { await context.close() }
}
try { for(const width of [390,1440,320,768])await check(width) }
finally { await browser.close() }
