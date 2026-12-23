const CACHE='krikbuzz-shell-__BUILD_ID__'
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  const page=await fetch('/',{cache:'reload'})
  if(!page.ok)throw Error('Shell unavailable')
  const html=await page.clone().text()
  await cache.put('/',page)
  const assets=[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1])
  await cache.addAll(['/icon.svg','/stadium.svg','/manifest.webmanifest',...assets])
  await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('krikbuzz-shell-')&&key!==CACHE)await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).catch(()=>caches.match('/')))
  }else if(url.pathname.startsWith('/assets/')||['/icon.svg','/stadium.svg','/manifest.webmanifest'].includes(url.pathname)){
    event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request)))
  }
})
self.addEventListener('push',event=>event.waitUntil((async()=>{
  let data
  try{data=event.data.json()}catch{return}
  if(!Number.isSafeInteger(data.seq))return
  const db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('krikbuzz-push',1)
    r.onupgradeneeded=()=>r.result.createObjectStore('seen')
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
  })
  const fresh=await new Promise((resolve,reject)=>{
    const t=db.transaction('seen','readwrite'),s=t.objectStore('seen'),r=s.get('demo')
    let ok=false
    r.onsuccess=()=>{if((r.result||0)<data.seq){ok=true;s.put(data.seq,'demo')}}
    t.oncomplete=()=>resolve(ok);t.onerror=()=>reject(t.error)
  })
  db.close()
  if(fresh)await self.registration.showNotification('Krikbuzz Live · Wicket',{body:data.body,icon:'/icon.svg',tag:'demo-'+data.seq,data:{url:'/'}})
})()))
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/'))
})
