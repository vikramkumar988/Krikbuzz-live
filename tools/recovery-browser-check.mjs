import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'

const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
const context=await browser.newContext({viewport:{width:390,height:844}})
const page=await context.newPage()
let armed=false,interrupted=false
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function cached(){
  return page.evaluate(()=>new Promise((resolve,reject)=>{
    const r=indexedDB.open('krikbuzz-public',1)
    r.onerror=()=>reject(r.error)
    r.onsuccess=()=>{
      const db=r.result,q=db.transaction('snapshots').objectStore('snapshots').get('demo')
      q.onsuccess=()=>{const s=q.result;db.close();resolve(s?{latestSeq:s.latestSeq,recoveryCursor:s.recoveryCursor}:null)}
      q.onerror=()=>reject(q.error)
    }
  }))
}
async function until(check,label){
  const end=Date.now()+30000
  while(Date.now()<end){const result=await check();if(result)return result;await sleep(100)}
  throw Error('Timed out: '+label)
}
try {
  await page.routeWebSocket(/\/ws\?/,route=>{
    const server=route.connectToServer(),cut=armed
    if(cut)armed=false
    let first=false
    server.onMessage(message=>{
      let event
      try{event=JSON.parse(String(message))}catch{route.send(message);return}
      if(!cut){route.send(message);return}
      if(event.type==='ball'&&!first){
        first=true;route.send(message)
        setTimeout(async()=>{
          await context.setOffline(true)
          await route.close()
          interrupted=true
        },300)
      }
      // Hold the rest of the replay until the connection is interrupted.
    })
  })
  await page.goto(process.argv[2]||'http://127.0.0.1:58080')
  await page.locator('.connection.online').waitFor()
  await page.evaluate(()=>navigator.serviceWorker.ready)
  await until(()=>cached(),'initial cache')
  await context.setOffline(true)
  await page.getByText('Offline',{exact:true}).first().waitFor()
  const initial=await until(async()=>{const s=await cached();return s?.recoveryCursor!==undefined?s:null},'original cursor')
  await sleep(8500)
  armed=true;await context.setOffline(false)
  await until(()=>interrupted,'interrupted replay')
  const partial=await until(async()=>{
    const s=await cached();return s&&s.latestSeq>initial.recoveryCursor&&s.recoveryCursor===initial.recoveryCursor?s:null
  },'partial replay persisted')
  await page.reload({waitUntil:'domcontentloaded'})
  await page.getByLabel('Live scoreboard').waitFor()
  assert.equal((await cached()).recoveryCursor,initial.recoveryCursor)
  await context.setOffline(false)
  await page.locator('.connection.online').waitFor({timeout:30000})
  await page.getByRole('button',{name:/Back live/}).click()
  await page.getByText(new RegExp('While you were away · #'+(initial.recoveryCursor+1)+'–')).waitFor()
  assert.ok(partial.latestSeq>initial.recoveryCursor)
  assert.equal(await page.locator('.recap-stats b').count(),4)
  const reel=page.locator('.reel-button')
  await reel.click()
  await page.locator('.recap-player small').filter({hasText:'#'+(initial.recoveryCursor+2)+' ·'}).waitFor()
  await reel.click()
  assert.match(await reel.textContent(),/Replay missed balls/)
  await page.getByRole('button',{name:'Ask about these balls'}).click()
  await page.locator('.target-line').filter({hasText:'Scope #'+(initial.recoveryCursor+1)+'–'}).waitFor()
  console.log('PASS browser interrupted replay, offline reload and original recap cursor retained')
} finally {await browser.close()}
