// Run after npm run build. Fixtures intercept all requests, including the socket.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { openBrowser } from './browser-session.mjs'
import { advance, describeMatch, newMatch } from '../dist/server/packages/cricket/engine.js'

const base='http://localhost:58080'
let match=newMatch()
const balls=[]
for(let seq=1;seq<=31;seq++){
  const input={batRuns:seq===30?0:1,noBall:false,wide:false,wicket:seq===30}
  const next=advance(match,input)
  balls.push({...next.detail,seq,type:'ball',matchId:'demo',recordedAtMs:Date.now(),
    batRuns:input.batRuns,wicket:input.wicket,extras:{wide:0,noBall:0}})
  match=next.match
}
const summary={cycleId:1,innings:1,score:balls[29].scoreAfter,source:'deterministic',
  highlights:[{id:'ball:30',seq:30,text:'Wicket on the last ball'}]}
const ai=[
  {kind:'commentary',seq:31,result:{text:'One run',source:'deterministic'}},
  {kind:'summary',seq:30,result:summary},
  {kind:'push',seq:30,result:null},
  {kind:'push',seq:31,result:{...summary,cycleId:2}},
  {kind:'commentary',seq:29,result:null},
  {kind:'summary',seq:29,result:null},
  {kind:'summary',seq:28,result:{...summary,highlights:[null]}}
]
const snapshot={...describeMatch(match,31),balls,ai,aiEnabled:true}
const browser=await openBrowser()
try{
  for(const width of [390,1440]){
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'})
    const p=await context.newPage()
    p.setDefaultTimeout(14000)
    const errors=[]
    let snapshots=0
    p.on('pageerror',e=>errors.push(e.message))
    await p.routeWebSocket(/\/ws\?/,socket=>{
      socket.send(JSON.stringify({type:'replay_complete',seq:31}))
      socket.send(JSON.stringify({type:'summary',seq:30,cycleId:1,innings:1,highlights:[null]}))
    })
    await p.route('**/*',r=>{
      const url=new URL(r.request().url()),path=url.pathname
      if(url.origin!==base)return r.abort()
      if(!path.startsWith('/api/'))return r.fulfill({path:join('dist/web',path==='/'?'index.html':path)})
      if(path.endsWith('/snapshot'))snapshots++
      const json=path.endsWith('/snapshot')?snapshot:path.endsWith('/chat')?{messages:[]}:
        path.endsWith('/leaderboard')?{cycleId:1,rankings:[]}:
        path.endsWith('/reactions')?{cycleId:1,revision:0,mine:null,counts:{fire:0,love:0,wow:0,nervous:0}}:{balls}
      return r.fulfill({json})
    })
    const checkViews=async()=>{
      const tabs=p.locator(width===390?'.fan-tabs':'.segmented')
      await tabs.getByRole('button',{name:'Scorecard',exact:true}).click()
      await p.locator('#innings').selectOption('first')
      assert.equal(await p.locator('.scorecard .summary .feed-row').count(),1)
      assert.match(await p.locator('.scorecard .summary').innerText(),/Wicket on the last ball/)
      await p.locator('.segmented').getByRole('button',{name:'Highlights'}).click()
      assert.match(await p.locator('.highlight-list .summary summary').innerText(),/Match 1 · Innings 1/)
      assert.deepEqual(errors,[])
    }
    await p.goto(base)
    await p.locator('.connection.online').waitFor()
    await checkViews()
    assert.equal(snapshots,2,'expected a reconciliation request for missing lines')
    // Inject the old client’s invalid entries into this isolated profile only.
    const cache=async inject=>p.evaluate(async inject=>new Promise((resolve,reject)=>{
      const open=indexedDB.open('krikbuzz-public',1)
      open.onsuccess=()=>{
        const db=open.result
        const t=db.transaction('snapshots','readwrite')
        const s=t.objectStore('snapshots'),r=s.get('demo')
        r.onsuccess=()=>{
          const row=r.result
          if(inject){row.summaries[31]=null;row.summaries[28]={...row.summaries[30],highlights:[null]};s.put(row,'demo')}
        }
        t.oncomplete=()=>{db.close();resolve(Object.keys(r.result.summaries))}
        t.onerror=()=>reject(t.error)
      }
    }),inject)
    assert.deepEqual(await cache(false),['30'])
    await cache(true)
    // Simulate offline status while the router supplies the previously cached shell.
    await p.addInitScript(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false}))
    await p.reload()
    await p.locator('.connection').filter({hasText:'Offline'}).waitFor()
    await checkViews()
    assert.equal(snapshots,2)
    await p.evaluate(()=>{
      delete navigator.onLine
      window.dispatchEvent(new Event('online'))
    })
    await p.locator('.connection.online').waitFor()
    await checkViews()
    assert.deepEqual(await cache(false),['30'])
    assert.equal(snapshots,3)
    console.log('PASS',width,'Scorecard and Highlights, mixed jobs, same-ball push, invalid socket summary, legacy cache, reconnect and cleaned storage')
    await context.close()
  }
}finally{await browser.close()}
