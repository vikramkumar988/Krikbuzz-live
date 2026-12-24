// Read-only against the original app. In fixture mode all HTTP and WebSocket
// traffic is fulfilled in the browser. No accounts, writes or preview server.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { openBrowser } from './browser-session.mjs'
import { advance, describeMatch, newMatch } from '../dist/server/packages/cricket/engine.js'
const output=process.env.EVAL_SCREENSHOT_DIR||'.local/details'
mkdirSync(output,{recursive:true})
const original=process.argv.includes('--original')
const browser=await openBrowser()
const base='http://localhost:58080/'
async function verify(width){
  const context=await browser.newContext({viewport:{width,height:width<700?844:1010},colorScheme:width===390?'dark':'light',
    reducedMotion:'reduce',serviceWorkers:original?'allow':'block'})
  const page=await context.newPage()
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.method()!=='GET')errors.push('Unexpected '+r.method())})
  let match=newMatch(),socket,history=0
  const balls=[]
  function send(token){
    const input={batRuns:typeof token==='number'?token:token==='nb' ? 4 : 0,wide:token==='wd',noBall:token==='nb',wicket:token==='W'}
    const next=advance(match,input)
    const event={type:'ball',seq:balls.length+1,recordedAtMs:Date.now(),matchId:'demo',...next.detail,
      batRuns:input.batRuns,extras:{wide:+input.wide,noBall:+input.noBall},wicket:input.wicket}
    match=next.match;balls.push(event);socket?.send(JSON.stringify(event))
  }
  if(!original){
    for(const t of [6,6,6,6,6,'W',...Array(24).fill(0),...Array(30).fill(0),2,'wd',0,1,0,4,0,'nb',2,1])send(t)
    await page.addInitScript(()=>sessionStorage.setItem('kb-token','test-only'))
    await page.routeWebSocket(/\/ws\?/,ws=>{socket=ws;ws.send(JSON.stringify({type:'replay_complete',seq:balls.length}))})
    await page.route('**/*',route=>{
      const url=new URL(route.request().url()),path=url.pathname
      if(url.origin!==new URL(base).origin)return route.abort()
      if(!path.startsWith('/api/'))return route.fulfill({path:join('dist/web',path==='/'?'index.html':path)})
      let json
      if(path.endsWith('/snapshot'))json={...describeMatch(match,balls.length),balls:balls.slice(-60),ai:[],aiEnabled:false}
      else if(path.endsWith('/reactions'))json={cycleId:match.cycleId,revision:0,mine:null,counts:{fire:0,love:0,wow:0,nervous:0}}
      else if(path.endsWith('/leaderboard'))json={cycleId:match.cycleId,rankings:[]}
      else if(path.endsWith('/auth/me'))json={user:{id:'test',name:'Demo fan',role:'fan'}}
      else if(path.endsWith('/predictions/me'))json={predictions:[null,10,3,0,null,10,10,10,10,10,3,0,10].map((points,i)=>({
        id:String(i),cycle_id:i<3?2:1,innings:i<3||i>=8?1:2,over_no:i<3?3-i:i<8?8-i:13-i,
        status:i===0?'pending':i===4?'void':'settled',points,bucket:i===2?'6-10':'0-5',actual:points===null?null:points===0?15:3
      }))}
      else if(path.endsWith('/chat'))json={messages:[]}
      else if(path.endsWith('/history')){
        history++
        const start=Number(url.searchParams.get('since'))
        json={balls:balls.slice(start,start+Number(url.searchParams.get('limit')))}
      }else if(path.endsWith('/over'))json={balls:balls.filter(b=>['cycleId','innings','over'].every(k=>b[k]===Number(url.searchParams.get(k))))}
      else return route.abort()
      return route.fulfill({json})
    })
  }
  const find=s=>page.locator(s)
  const click=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first().click()
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
    '.score-extras,.extra-actions,.stand-details,.over-compare,.field-view,.field-canvas,.timeline,.personal,.match-award,.by-bucket,.highlight-list,.fan-panel,.feed-panel'
  )].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className)),[],'overflow at '+width)
  const shot=async(name,selector)=>{
    if(original||![390,1440,320].includes(width))return
    await page.mouse.move(0,0)
    const el=find(selector)
    await el.evaluate(e=>e.scrollIntoView({block:'center'}))
    await el.screenshot({path:join(output,width+'-'+name+'.png'),animations:'disabled',
      style:'.topbar,.compact-score,.fan-tabs {visibility:hidden!important}'})
  }
  try{
    await page.goto(base)
    await find('.connection.online').waitFor()
    await find('.extra-actions button').first().click()
    await find('.stand-details').waitFor()
    if(!original){
      assert.match(await find('.stand-details').innerText(),/16 runs off 8 legal balls/)
      assert.equal(await find('.stand-meter i').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s')
    }
    await fit();await shot('stand','.score-panel')
    await find('.extra-actions button').last().click()
    await find('.over-compare').waitFor();await fit()
    if(!original){
      assert.match(await find('.over-compare').innerText(),/8 vs 3 \(\+5\)/)
      assert.deepEqual(await find('.compare-balls button').allTextContents(),['2','Wd','0','1','0','4','0'])
      await shot('compare','.score-panel')
      await find('.compare-balls button').first().click()
      await find('.historical-detail').filter({hasText:'As of #61'}).waitFor()
      await click('Return to live')
    }
    await click('Players')
    await click('Field map')
    assert.equal(await find('.field-pin').count(),11)
    const pins=async()=>{
      assert.equal(new Set(await find('.field-pin').evaluateAll(a=>a.map(b=>b.title.split(' · ')[1]))).size,11)
      assert.equal(await find('.field-pin').evaluateAll(a=>a.every(b=>{
        const r=b.getBoundingClientRect()
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b
      })),true)
    }
    await fit();await shot('field','.lineups');await pins()
    if(!original){
      assert.equal(history,0)
      await page.emulateMedia({reducedMotion:'no-preference'})
      await click('Defend')
      await find('.field-pin').last().evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
      await page.emulateMedia({reducedMotion:'reduce'})
      send('W')
      for(let i=0;i<3;i++)send(0)
      await find('.field-role strong').filter({hasText:'Rohan Roy'}).waitFor()
      assert.match(await find('.extra-actions button').first().innerText(),/0 \(3\)/)
    }else await click('Defend')
    await pins()
    await find('.field-pin').nth(5).focus()
    await page.keyboard.press('Enter')
    assert.match(await find('.field-role').textContent(),/Deep cover/i)
    await shot('defend','.field-view')
    await click('View player')
    await find('.xi-player[aria-expanded=true]').waitFor()
    await click('Highlights')
    await click('Timeline')
    await find('.timeline').waitFor()
    if(!original||await find('.timeline button').filter({hasText:'Previous'}).count()){
      await click('Previous')
      await find('.timeline .mark-close').last().waitFor()
      await fit();await shot('timeline','.timeline')
      const seqs=await find('.timeline li button').evaluateAll(a=>a.map(b=>Number(b.dataset.seq)))
      assert.ok(seqs.every((n,i)=>!i||n>seqs[i-1]))
      if(!original){
        assert.ok(history>0)
        assert.match(await find('.timeline').innerText(),/Arjun Rao reaches 25/)
        assert.equal(await find('.mark-close').count(),2)
        assert.equal(await find('.timeline li [data-seq="5"]').count(),1)
        await find('.timeline li [data-seq="5"]').click()
        await find('.historical-detail').filter({hasText:'As of #5'}).waitFor()
        await click('Return to live')
      }
      await click('Insights')
      await click('Last report')
      await find('.match-award').waitFor()
      await fit();await shot('award','.match-award')
      if(!original){
        assert.match(await find('.match-award').innerText(),/Arjun Rao · KAS/)
        assert.match(await find('.match-award').innerText(),/30 runs · 0 wickets · 30 pts/)
        await find('.match-award button').click()
        await find('.historical-detail').filter({hasText:'As of #1'}).waitFor()
        await click('Return to live')
      }
    }
    if(!original){
      await find('.fan-tabs').getByRole('button',{name:'Predict',exact:true}).click()
      await find('.personal-stats').waitFor()
      assert.equal(await find('.personal-stats b').first().innerText(),'64%')
      await fit();await shot('accuracy','.personal')
      await find('.samples').getByRole('button',{name:'This match',exact:true}).click()
      assert.equal(await find('.personal-stats b').first().innerText(),'50%')
      await click('Last 10')
      assert.equal(await find('.personal-stats b').first().innerText(),'60%')
      await find('.personal summary').click()
      await find('.pick-history>div').last().waitFor()
      assert.equal(await find('.pick-history>div').count(),10)
      await click('Show older picks')
      assert.equal(await find('.pick-history>div').count(),13)
      await fit()
      await find('.account.signed-in').click();await click('Sign out')
      await find('.personal').waitFor({state:'detached'})
    }else assert.equal(await find('.personal').count(),0)
    assert.deepEqual(errors,[])
    console.log('PASS',original?'original guest and private dashboard hidden':'fixture with settled accuracy, range controls, pagination, sign-out, replay and milestones',width,'field, partnership, comparison, timeline and award')
  }finally{await context.close()}
}
try{
  for(const width of (original?[390,1440]:[390,1440,320,768,1024]))await verify(width)
}finally{await browser.close()}
