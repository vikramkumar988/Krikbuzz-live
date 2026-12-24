import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const options={headless:true,executablePath:process.env.BROWSER_PATH||(existsSync(edge)?edge:undefined)}

// Only the mixed local suite shares a browser process. Each test still creates
// its own browser contexts and closes its own Playwright connection.
export const startBrowserServer=()=>chromium.launchServer({...options,host:'127.0.0.1'})
export async function openBrowser(){
  const endpoint=process.env.KB_BROWSER_WS
  if(!endpoint)return chromium.launch(options)
  const url=new URL(endpoint)
  if(url.protocol!=='ws:'||url.hostname!=='127.0.0.1')throw Error('Expected a local test browser')
  return chromium.connect(endpoint)
}

// Explicitly await the result of each page-side read. A promise object is
// truthy even when its eventual value is false (cache and notification APIs).
export async function waitForBrowserState(page,read,description){
  const deadline=Date.now()+30000
  do{
    if(await page.evaluate(read))return
    await page.waitForTimeout(75)
  }while(Date.now()<deadline)
  throw Error('Browser state unavailable after 30 s: '+description)
}
