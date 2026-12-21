import { chromium } from '@playwright/test'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const base=process.env.AUDIT_URL||'http://127.0.0.1:58080'
const out=process.argv[2]||'.local/design-audit/before'
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:existsSync(edge)?{executablePath:edge}:{})})
const sizes=[['mobile',390,844],['tablet',768,1024],['desktop',1440,1000]]
async function audit([name,width,height]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'})
  const page=await context.newPage()
  const shot=async label=>page.screenshot({path:join(out,name+'-'+label+'.png'),animations:'disabled'})
  const top=()=>page.evaluate(()=>window.scrollTo(0,0))
  const panel=async()=>{if(width>680&&width<=1050)await page.locator('.fan-panel').evaluate(el=>el.scrollIntoView({block:'start'}));else await top()}
  const tab=async label=>{await page.getByRole('button',{name:label,exact:true}).first().click();await panel()}
  try {
    await page.goto(base);await page.locator('.connection.online').waitFor();await top();await shot('live')
    await page.getByRole('button',{name:'Sign in'}).click();await shot('auth')
    await page.getByRole('button',{name:'Create an account'}).click()
    await page.getByLabel('Name',{exact:true}).fill('Design '+name)
    await page.getByLabel('Email',{exact:true}).fill(randomUUID()+'@example.test')
    await page.getByLabel('Password',{exact:true}).fill(randomUUID())
    await page.getByRole('button',{name:'Create account',exact:true}).click()
    await page.getByRole('button',{name:'Design '+name}).waitFor()
    await tab('Predict');await shot('predict')
    await page.getByRole('button',{name:'6-10 runs'}).click()
    await shot('predict-selected')
    await page.getByRole('button',{name:'Commit prediction'}).click()
    await tab('Chat');await shot('chat')
    await page.getByLabel('Message',{exact:true}).fill('A civil cricket discussion')
    await page.getByRole('button',{name:'Send message'}).click()
    await page.locator('.fan-content [role="alert"], .fan-content .message').first().waitFor({timeout:45000});await shot('chat-result')
    await tab('Ask');await shot('ask')
    await page.getByLabel('Your question').fill('Who is the top scorer?')
    await page.getByRole('button',{name:'Ask',exact:true}).last().click()
    await page.locator('.fan-content [role="alert"], .fan-content .answer').first().waitFor({timeout:45000});await shot('ask-result')
    await top();await page.getByRole('button',{name:'Scorecard',exact:true}).first().click()
    await page.locator('.feed-panel').evaluate(el=>el.scrollIntoView({block:'start'}));await shot('scorecard')
    await page.locator('.over-chart button:not(:disabled)').first().click()
    await page.locator('.feed .feed-row').first().click()
    await page.locator('.historical-detail').evaluate(el=>el.scrollIntoView({block:'start'}));await shot('history')
    await page.getByRole('button',{name:'Return to live'}).click()
    await page.getByRole('button',{name:'Clear filter'}).click()
    await tab('Predict')
    await page.locator('.rank-list').waitFor({timeout:45000})
    await page.getByText('Leaderboard',{exact:true}).evaluate(el=>el.scrollIntoView({block:'center'}));await shot('leaderboard')
    await context.setOffline(true);await page.getByText('Offline',{exact:true}).first().waitFor()
    await page.waitForTimeout(8500);await context.setOffline(false)
    await page.locator('.connection.online').waitFor({timeout:25000})
    if(width<=680)await page.getByRole('button',{name:'Live',exact:true}).click()
    await page.getByRole('button',{name:/Back live/}).click()
    await page.locator('.recap').evaluate(el=>el.scrollIntoView({block:'center'}));await shot('recovery')
    await page.evaluate(()=>sessionStorage.removeItem('kb-token'))
    await page.goto(base+'/admin');await page.getByRole('heading',{name:'Admin diagnostics'}).waitFor()
    if(process.env.AUDIT_ADMIN_EMAIL&&process.env.AUDIT_ADMIN_PASSWORD){
      await page.getByRole('button',{name:'Sign in'}).first().click()
      await page.getByLabel('Email',{exact:true}).fill(process.env.AUDIT_ADMIN_EMAIL)
      await page.getByLabel('Password',{exact:true}).fill(process.env.AUDIT_ADMIN_PASSWORD)
      await page.getByRole('dialog').getByRole('button',{name:'Sign in'}).click()
      await page.getByText('Recorded probe',{exact:true}).waitFor()
    }
    await top();await shot('admin')
    const slow=await browser.newContext({viewport:{width,height}})
    let release
    const hold=new Promise(r=>release=r)
    await slow.route('**/api/matches/demo/snapshot',async route=>{await hold;await route.abort()})
    const p=await slow.newPage()
    await p.goto(base,{waitUntil:'domcontentloaded'})
    await p.getByText('Loading match centre').waitFor()
    await p.screenshot({path:join(out,name+'-loading.png')})
    release();await p.getByText('Retry',{exact:true}).waitFor()
    await p.waitForTimeout(300);await p.screenshot({path:join(out,name+'-error.png')})
    await slow.close()
    console.log('PASS visual capture',name)
  } finally {await context.close()}
}
try {await Promise.all(sizes.map(audit))} finally {await browser.close()}
