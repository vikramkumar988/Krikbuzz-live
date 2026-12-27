// Read the actual release in two independent browser profiles. No API or asset mocks.
import assert from 'node:assert/strict'
import { openBrowser } from './browser-session.mjs'

const url=new URL(process.argv[2])
assert.ok(url.protocol==='https:' && url.href===url.origin+'/' && process.argv[3]==='--authorized')
const browser=await openBrowser()
try{
  for(const width of [390,1440]){
    const context=await browser.newContext({viewport:{width,height:900}})
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const snapshot=page.waitForResponse(response=>response.url()===url.origin+'/api/matches/demo/snapshot')
    const socket=page.waitForEvent('websocket',{predicate:ws=>new URL(ws.url()).pathname==='/ws'})
    const [,response,ws]=await Promise.all([page.goto(url.href,{waitUntil:'domcontentloaded'}),snapshot,socket])
    assert.equal(response.status(),200)
    const {ai,latestSeq}=await response.json()
    assert.ok(ai.every(row=>['commentary','summary'].includes(row.kind)&&row.result&&typeof row.result==='object'))
    await page.locator('.connection.online').waitFor()
    const tab=page.locator(width===390?'.fan-tabs':'.segmented').getByRole('button',{name:'Scorecard',exact:true})
    await tab.click()
    await page.locator('.scorecard').waitFor()
    const next=await ws.waitForEvent('framereceived',{timeout:10000,predicate:frame=>{
      const msg=JSON.parse(String(frame.payload))
      return msg.type==='ball'&&msg.seq>latestSeq
    }})
    await page.locator('.segmented').getByRole('button',{name:'Highlights'}).click()
    await page.locator('.highlight-list').waitFor()
    await tab.click()
    await page.locator('.scorecard').waitFor()
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    assert.deepEqual(errors,[])
    console.log('PASS hosted Scorecard, live ball, Highlights and return',width,latestSeq,JSON.parse(String(next.payload)).seq)
    await context.close()
  }
}finally{await browser.close()}
