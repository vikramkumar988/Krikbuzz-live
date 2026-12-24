// Read-only on the original two-replica app. Run one browser process on a
// memory-limited laptop, with fresh contexts for each separate scenario.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { startBrowserServer } from './browser-session.mjs'

const base='http://localhost:58080'
const out=process.env.EVAL_OUTPUT_DIR||'.local/match-performance'
const build=await readFile('dist/web/index.html','utf8')
const asset=build.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1]
assert.ok(asset)
assert.ok((await (await fetch(base)).text()).includes(asset),'Original app must serve the local build')
await mkdir(out,{recursive:true})
const browser=await startBrowserServer()
const runs=[]
async function run(name,args,ui=false){
  const dir=join(out,name)
  if(ui)await mkdir(dir,{recursive:true})
  const start=Date.now()
  const env={...process.env, EVAL_SCREENSHOT_DIR:dir}
  if(ui)env.KB_BROWSER_WS=browser.wsEndpoint()
  const child=spawn(process.execPath,args,{env,stdio:['ignore','pipe','pipe']})
  let output=''
  for(const stream of [child.stdout,child.stderr])stream.on('data',d=>{output+=d})
  const [code]=await once(child,'close')
  const log=output.trimEnd()+'\n'
  await writeFile(join(out,name+'.txt'),log)
  runs.push({name,command:'node '+args.join(' '),startedAt:new Date(start).toISOString(),durationMs:Date.now()-start,code})
  console.log(name,code===0?'pass':'failed',log.trimEnd().split('\n').at(-1))
  if(code!==0)process.exitCode=1
}
async function exercise(){
  await run('frames',['tools/frame-timing-check.mjs'],true)
  await run('fixture',['tools/match-details-check.mjs'],true)
  await run('guest',['tools/match-details-check.mjs','--original'],true)
  await run('lineups',['tools/lineup-browser-check.mjs'],true)
}
try{
  await Promise.all([run('socket',['krikbuzz/checks/live.mjs',base,'50','100']),exercise()])
}finally{
  await browser.close()
  await writeFile(join(out,'runs.json'),JSON.stringify({base,asset,mode:'one Edge process, separate contexts',runs},null,2)+'\n')
}
