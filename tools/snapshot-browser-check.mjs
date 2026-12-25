// Isolate the handshake race with a recent real public snapshot. No server writes.
import assert from 'node:assert/strict'
import { openBrowser } from './browser-session.mjs'
const base='http://localhost:58080'
const path='/api/matches/demo/snapshot'
let data
for(let i=0;i<20;i++){
  data=await (await fetch(base+path)).json()
  if(data.balls.length===60&&data.balls.every(b=>data.ai.some(a=>a.seq===b.seq&&a.kind==='commentary')&&
    (!b.inningsDone||data.ai.some(a=>a.seq===b.seq&&a.kind==='summary'))))break
  await new Promise(r=>setTimeout(r,150))
}
const last=data.balls.at(-1)
const comment=data.ai.find(a=>a.kind==='commentary'&&a.seq===last.seq)
const summary=data.ai.find(a=>a.kind==='summary')
assert.ok(comment&&summary)
const browser=await openBrowser()
try{
  for(const missing of [null,comment,summary]){
    let requests=0
    const p=await browser.newPage({viewport:{width:320,height:780},serviceWorkers:'block'})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/api/matches/demo/snapshot',r=>{
      requests++
      return r.fulfill({json:{...data,ai:requests===1?data.ai.filter(a=>a!==missing):data.ai}})
    })
    await p.routeWebSocket(/\/ws\?/,ws=>ws.send(JSON.stringify({type:'replay_complete',seq:data.latestSeq})))
    await p.goto(base)
    await p.locator('.connection.online').waitFor()
    const latest=p.locator('.feed > .feed-row').first()
    await latest.locator('.feed-copy b').filter({hasText:comment.result.text}).waitFor()
    if(missing===summary){
      await p.locator('.segmented button').filter({hasText:'Highlights'}).click()
      await p.locator('.highlight-list .summary').waitFor()
      await p.locator('.segmented button').filter({hasText:'Feed'}).click()
    }
    await p.waitForTimeout(500)
    assert.equal(requests,missing?2:1)
    assert.equal(await p.locator('.feed .feed-key').count(),1)
    assert.ok((await latest.innerText()).includes('#'+last.seq))
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const old=p.locator('.feed > .feed-row').nth(16)
    await old.click()
    assert.ok((await p.locator('.historical-detail').innerText()).includes('#'+(last.seq-16)))
    assert.deepEqual(errors,[])
    console.log('PASS',missing?.kind??'complete','snapshot reads',requests,'cursor',data.latestSeq,'offscreen delivery accessible at 320px')
    await p.close()
  }
}finally{await browser.close()}
