// Exercises a service-worker update through a local versioned reverse proxy.
import { createServer, request } from 'node:http'
import { connect } from 'node:net'
import { once } from 'node:events'
import { openBrowser, waitForBrowserState } from './browser-session.mjs'
import assert from 'node:assert/strict'
const upstream=new URL(process.argv[2]||'http://127.0.0.1:3000')
assert.ok(['localhost','127.0.0.1'].includes(upstream.hostname)&&upstream.protocol==='http:')
let version=1, stalled=false
const proxy=createServer((req,res)=>{
  if(req.url==='/?stalled'){
    stalled=true
    const release=setTimeout(()=>res.writeHead(504).end(),15000)
    res.on('close',()=>clearTimeout(release))
    return
  }
  const upstreamReq=request({hostname:upstream.hostname,port:upstream.port,path:req.url,
    method:req.method,headers:req.headers},up=>{
    if(req.url?.split('?')[0]==='/sw.js'&&up.statusCode===200){
      let body='';up.setEncoding('utf8');up.on('data',d=>body+=d)
      up.on('end',()=>{
        const sw=body.replace(/const CACHE='krikbuzz-shell-[^']+'/, "const CACHE='krikbuzz-shell-eval-v"+version+"'")
        res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store'}).end(sw)
      })
    }else{res.writeHead(up.statusCode,up.headers);up.pipe(res)}
  })
  upstreamReq.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end()})
  req.pipe(upstreamReq)
})
proxy.on('upgrade',(req,socket,head)=>{
  const remote=connect(Number(upstream.port||80),upstream.hostname,()=>{
    const headers=Object.entries(req.headers).map(([k,v])=>k+': '+v).join('\r\n')
    remote.write(req.method+' '+req.url+' HTTP/'+req.httpVersion+'\r\n'+headers+'\r\n\r\n')
    if(head.length)remote.write(head)
    socket.pipe(remote).pipe(socket)
  })
  remote.on('error',()=>socket.destroy());socket.on('error',()=>remote.destroy())
})
proxy.listen(0,'127.0.0.1');await once(proxy,'listening')
const base='http://127.0.0.1:'+proxy.address().port
let browser
try{
  browser=await openBrowser()
  const context=await browser.newContext(),page=await context.newPage()
  const issues=[]
  const assets=[]
  page.on('pageerror',e=>issues.push(e.message))
  page.on('requestfailed',r=>{
    if(!new URL(r.url()).pathname.startsWith('/api/'))issues.push([new URL(r.url()).pathname,r.failure()?.errorText])
  })
  page.on('response',r=>{
    const path=new URL(r.url()).pathname
    if(!path.startsWith('/api/'))assets.push([path,r.status(),r.fromServiceWorker()])
  })
  await page.goto(base)
  await page.locator('.connection.online').waitFor()
  await page.evaluate(()=>navigator.serviceWorker.ready)
  await waitForBrowserState(page,async()=>{
    const active=(await navigator.serviceWorker.ready).active
    return active?.state==='activated'&&active===navigator.serviceWorker.controller&&
      (await caches.keys()).includes('krikbuzz-shell-eval-v1')
  },'first version active and controlling the page')
  version=2
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()})
  await waitForBrowserState(page,async()=>{
    const keys=await caches.keys()
    const active=(await navigator.serviceWorker.ready).active
    return active?.state==='activated'&&active===navigator.serviceWorker.controller&&keys.includes('krikbuzz-shell-eval-v2')&&!keys.includes('krikbuzz-shell-eval-v1')
  },'updated worker controlling the page and old cache removed')
  const keys=await page.evaluate(async()=>{
    const cache=await caches.open('krikbuzz-shell-eval-v2')
    return (await cache.keys()).map(r=>new URL(r.url).pathname)
  })
  console.log('Cached paths',keys)
  assert.ok(!keys.some(k=>k.startsWith('/api/')),'Private API traffic cached')
  assert.ok(keys.includes('/')&&keys.some(k=>k.endsWith('.js'))&&keys.some(k=>k.endsWith('.css')))
  const start=Date.now()
  await page.goto(base+'/?stalled',{waitUntil:'domcontentloaded',timeout:10000})
  assert.ok(stalled)
  const duration=Date.now()-start
  await page.locator('.connection.online').waitFor()
  console.log('PASS stalled navigation served from the updated shell after '+duration+' ms')
  const readCursor=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('krikbuzz-public',1)
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result
      const query=db.transaction('snapshots').objectStore('snapshots').get('demo')
      query.onerror=()=>reject(query.error)
      query.onsuccess=()=>{db.close();resolve(query.result?.latestSeq)}
    }
  }))
  for(let n=0;n<Number(process.env.PWA_REPEATS||1);n++){
    const seq=await readCursor()
    assert.ok(Number.isInteger(seq))
    assets.length=0
    await context.setOffline(true)
    try{
      await page.reload({waitUntil:'domcontentloaded'})
      await page.getByLabel('Live scoreboard').waitFor()
      await page.locator('.feed-copy small').first().waitFor()
      const after=await readCursor()
      assert.ok(after>=seq)
      assert.ok(assets.some(([name,status,fromWorker])=>name.endsWith('.js')&&status===200&&fromWorker))
      console.log('PASS offline reload '+(n+1)+' loaded cached JavaScript and cursor '+after)
    }catch(error){
      console.error({seq,keys,issues,assets,ready:await page.evaluate(()=>({
        online:navigator.onLine,state:document.readyState,controller:navigator.serviceWorker.controller?.state,
        scripts:document.scripts.length,root:!!document.querySelector('#root'),status:document.querySelector('.connection')?.textContent
      })).catch(()=>null),current:await readCursor().catch(()=>null)})
      throw error
    }
    await context.setOffline(false)
    await page.locator('.connection.online').waitFor({timeout:30000})
  }
  console.log('PASS service-worker version update, old cache removal, offline reload and reconnect')
}finally{
  await browser?.close()
  await new Promise(r=>proxy.close(r))
}
