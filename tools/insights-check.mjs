// Browser-only fixture. Serve compiled assets directly to Edge without listening on a port.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from '@playwright/test'
import {advance,describeMatch,newMatch} from '../dist/server/packages/cricket/engine.js'
const out=process.env.EVAL_SCREENSHOT_DIR||'.local/phase12'
mkdirSync(out,{recursive:true})
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||(existsSync(edge)?edge:undefined)})
async function verify(width){
  const context=await browser.newContext({viewport:{width,height:width>1000?940:844},serviceWorkers:'block',reducedMotion:'reduce',colorScheme:width===390?'dark':'light'})
  const page=await context.newPage()
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  let match=newMatch(),socket,askBody,readHistory=0
  const balls=[]
  function play(batRuns=0,wicket=false,extra=''){
    const wide=extra==='wd',noBall=extra==='nb'
    const next=advance(match,{batRuns,wicket,wide,noBall})
    match=next.match
    const ball={...next.detail,seq:balls.length+1,type:'ball',matchId:'demo',recordedAtMs:Date.now(),
      batRuns,wicket,extras:{wide:+wide,noBall:+noBall}}
    balls.push(ball)
    socket?.send(JSON.stringify(ball))
  }
  function first(){
    play(1);play(0,false,'wd');play(4);play(6,false,'nb');play(0);play(0,true)
    for(let i=4;i<30;i++)play([0,2,4,1,0,6][i%6])
  }
  first()
  while(match.cycleId===1)play(1)
  first()
  for(let i=0;i<15;i++)play([4,1,0,6,2,0][i%6],i===8)
  const user={id:'u',name:'Fan',role:'fan'}
  await page.addInitScript(()=>{
    sessionStorage.setItem('kb-token','fixture')
    window.calls=[]
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[{lang:'en-IN',localService:true}],cancel:()=>window.calls.push('cancel'),
      speak:u=>{window.utterance=u;window.calls.push(u.text)}
    }})
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(text){this.text=text}}})
  })
  await page.routeWebSocket(/\/ws\?/,ws=>{socket=ws;ws.send(JSON.stringify({type:'replay_complete',seq:balls.length}))})
  await page.route('**/*',async route=>{
    const request=route.request(), url=new URL(request.url()), path=url.pathname
    if(url.hostname!=='localhost')return route.abort()
    if(!path.startsWith('/api/'))return route.fulfill({path:join('dist/web',path==='/'?'index.html':path)})
    let json
    if(path.endsWith('/snapshot'))json={...describeMatch(match,balls.length),balls:balls.slice(-60),ai:[],aiEnabled:false}
    else if(path.endsWith('/reactions'))json={cycleId:match.cycleId,revision:0,mine:null,counts:{fire:0,love:0,wow:0,nervous:0}}
    else if(path.endsWith('/history')){
      readHistory++
      const since=Number(url.searchParams.get('since'))
      json={balls:balls.slice(since,since+Number(url.searchParams.get('limit')))}
    }else if(path.endsWith('/over'))json={balls:balls.filter(b=>['cycleId','innings','over'].every(k=>b[k]===Number(url.searchParams.get(k))))}
    else if(path.endsWith('/evidence'))json={balls:[balls[Number(url.searchParams.get('seqs'))-1]]}
    else if(path.endsWith('/auth/me'))json={user}
    else if(path.endsWith('/predictions/me'))json={predictions:[10,10,3,0,null].map((points,i)=>({id:i,points,status:points===null?'void':'settled',bucket:'6-10',actual:[8,9,4,14,null][i],cycle_id:2,innings:1,over_no:5-i}))}
    else if(path.endsWith('/leaderboard'))json={cycleId:2,rankings:Array.from({length:7},(_,i)=>({id:i===6?'u':String(i),points:29-i,rank:i+1,name:'Player '+(i+1)}))}
    else if(path.endsWith('/chat'))json={messages:[]}
    else if(path.endsWith('/ask')){
      askBody=request.postDataJSON()
      return route.fulfill({json:{answer:'A recorded answer',source:'deterministic'},headers:{'X-As-Of-Seq':String(balls.length),'X-Source-Seqs':'1,2'}})
    }else return route.abort()
    return route.fulfill({json})
  })
  const click=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first().click()
  const nav=name=>page.locator('.fan-tabs').getByRole('button',{name,exact:true}).click()
  const shot=async(name,selector)=>{
    const el=page.locator(selector)
    await el.evaluate(e=>e.scrollIntoView({block:'center'}))
    await page.waitForTimeout(200)
    await el.screenshot({path:join(out,width+'-'+name+'.png'),animations:'disabled'})
  }
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
  try{
    await page.goto('http://localhost:58080/')
    await page.locator('.connection.online').waitFor()
    await fit()
    await page.locator('.faces button span').first().filter({hasText:'0'}).waitFor()
    await page.screenshot({path:join(out,width+'-home.png')})
    assert.equal(await page.locator('.broadcast').count(),0)
    assert.equal(await page.locator('.rising-face').count(),0)
    await page.emulateMedia({reducedMotion:'no-preference'})
    const cheer={type:'reactions',cycleId:match.cycleId,revision:1,counts:{fire:1,love:0,wow:0,nervous:0}}
    socket.send(JSON.stringify(cheer))
    await page.locator('.rising-face').waitFor()
    await page.locator('.rising-face').waitFor({state:'detached'})
    socket.send(JSON.stringify(cheer))
    await page.emulateMedia({reducedMotion:'reduce'})
    await click('Audio commentary')
    await page.waitForFunction(()=>window.calls.length>0)
    const n=balls.length
    play(4)
    await page.locator('.flash-story[data-seq="'+(n+1)+'"]').waitFor()
    assert.equal(await page.locator('.rising-face').count(),0)
    assert.equal(await page.locator('.broadcast.four .burst').evaluate(el=>getComputedStyle(el).animationName),'none')
    await page.locator('.broadcast.four').click()
    assert.equal(await page.evaluate(()=>window.calls.length),1,'A new ball must not interrupt the current sentence')
    await page.evaluate(()=>window.utterance.onend())
    await page.waitForFunction(()=>window.calls.at(-1).includes('four'))
    socket.send(JSON.stringify(balls.at(-1)))
    socket.send(JSON.stringify({type:'commentary',seq:n+1,text:'Verified fixture',source:'model-cache'}))
    await page.getByText('Verified fixture',{exact:true}).first().waitFor()
    assert.equal(await page.locator('.broadcast').count(),0)
    assert.equal(await page.evaluate(()=>window.calls.filter(x=>x!=='cancel').length),2)
    await click('Audio commentary')
    assert.equal(await page.evaluate(()=>window.calls.at(-1)),'cancel')
    await click('Insights')
    await page.locator('.graph').waitFor()
    await page.locator('.graph').hover()
    await page.locator('.graph-tip').waitFor()
    assert.match(await page.locator('.graph-tip').textContent(),/(KAS|HOW) \d+\/\d+ · \d+\.\d ov/)
    const tooltip=await page.locator('.graph-tip').textContent()
    await page.locator('.graph').click()
    assert.ok((await page.locator('.graph-event').innerText()).includes(tooltip))
    await page.locator('.series button').last().click()
    assert.equal(await page.locator('.series button').count(),2)
    await fit()
    await page.getByLabel('Select delivery').focus()
    await page.keyboard.press('Home')
    assert.match(await page.locator('.graph-event').innerText(),/#95 /)
    await page.locator('.series button').first().click()
    await page.getByLabel('Select delivery').focus()
    await page.keyboard.press('Home')
    assert.match(await page.locator('.graph-event').innerText(),/#63 /)
    await page.locator('#profile-player').selectOption({label:'Kabir Dey'})
    await page.getByText('Economy',{exact:true}).waitFor()
    await shot('insights','.analysis')
    await page.locator('.graph-event').click()
    const detail=page.locator('.historical-detail')
    await detail.waitFor()
    await page.locator('.playback select').selectOption('2')
    await page.locator('.play').click()
    await page.waitForFunction(()=>document.querySelector('.historical-detail').textContent.includes('As of #64'))
    await click('Pause')
    const pinned=await page.locator('.historical-detail .eyebrow').innerText()
    play(2)
    await page.waitForTimeout(925)
    assert.equal(await page.locator('.historical-detail .eyebrow').innerText(),pinned)
    await click('Next ball')
    await click('Previous ball')
    await fit()
    await shot('replay','.historical-detail')
    await click('Ask about this ball')
    await page.locator('.ask-actions .primary-button').click()
    await page.locator('.answer').waitFor()
    assert.equal(askBody.scope.asOfSeq,Number(pinned.match(/#(\d+)/)[1]))
    await page.locator('.evidence summary').click()
    await page.locator('.source-list button').first().click()
    await page.getByText(/As of #1 · Match 1/).waitFor()
    await click('Return to live')
    await click('Last report')
    await page.locator('.report').waitFor()
    assert.ok(readHistory>0)
    assert.match(await page.locator('.report').innerText(),/Kashi Kites won by/)
    await fit()
    assert.equal(await page.locator('.report-scores>div').count(),2)
    await shot('report','.report')
    await page.locator('#delivery-number').fill('3')
    await click('Inspect ball')
    await page.getByText(/As of #3 · Match 1/).waitFor()
    await click('Return to live')
    await nav('Predict')
    assert.match(await page.locator('.personal').innerText(),/#7 · 23 pts/)
    assert.match(await page.locator('.personal-stats').innerText(),/50%/)
    assert.match(await page.locator('.pick-result').innerText(),/\+10 pts/)
    assert.equal(await page.locator('.rank-number[data-rank="1"]').count(),1)
    await page.locator('.personal summary').click()
    await page.getByText('Void · excluded').waitFor()
    await fit()
    await nav('Chat')
    await click('क्या शॉट है!')
    assert.equal(await page.locator('#chat-draft').inputValue(),'क्या शॉट है!')
    await nav('Ask')
    await click('Hinglish')
    await click('Pichle over mein kya hua?')
    assert.equal(await page.locator('#question').inputValue(),'Pichle over mein kya hua?')
    await click('हिन्दी')
    await click('अभी स्कोर क्या है?')
    await page.locator('.ask-actions .primary-button').click()
    await page.locator('.answer').waitFor()
    assert.deepEqual(askBody,{question:'अभी स्कोर क्या है?'})
    await fit()
    await shot('ask','.fan-content')
    await page.locator('.ask-moment').click()
    assert.equal(await page.locator('#question').inputValue(),'अभी स्कोर क्या है?')
    await page.locator('.ask-actions .primary-button').click()
    await page.locator('.answer').waitFor()
    assert.equal(askBody.scope.asOfSeq,balls.length)
    assert.deepEqual(errors,[])
    console.log('PASS local UI fixture',width,'chart, replay controls, report, player, personal rank, language, evidence, cheer, simulated speech')
  }finally{await context.close()}
}
try{for(const w of [390,1440,320,768,1024])await verify(w)}
finally{await browser.close()}
