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
