// Pages stamps this together with the HTML and script URLs.
const release='Local preview'
const root=self.registration.scope
const prefix='island-passage:'+root+':'
const current=prefix+release
const home=new URL('index.html',root).href

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const response=await fetch(home,{cache:'no-store'})
 const html=await response.clone().text()
 if(!response.ok||!html.includes('Island Passage · '+release))throw Error('Release not yet available')
 const files=Array.from(html.matchAll(/<script\b[^>]*\bsrc="([\w-]+\.js[^"]*)"/g),m=>m[1])
 if(!files.some(f=>f.startsWith('game.js')))throw Error('Missing game script')
 const cache=await caches.open(current)
 await cache.addAll([...files,...['sunset','morning','storm','night'].map(key=>'score-'+key+'.mp3'),'manifest.webmanifest','sunset-crossing.jpg','ferry-180.png','ferry-192.png','ferry-512.png','ferry-maskable.png']
  .map(file=>new Request(new URL(file,root),{cache:'reload'})))
 await cache.put(home,response)
 await self.skipWaiting()
})()))

self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==current)await caches.delete(name)
})()))

self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||!request.url.startsWith(root))return
 const path=request.url.slice(root.length).split('?')[0]
 if(path===''||path==='index.html'){
  // Always check Pages on launch. Never interrupt a running voyage.
  event.respondWith((async()=>{
   const response=await fetch(request,{cache:'no-store'}).catch(()=>null)
   if(response?.ok)return response
   return await (await caches.open(current)).match(home)||response||Response.error()
  })())
 }else if(/^[\w-]+\.(js|png|jpg|mp3|webmanifest)$/.test(path)){
  event.respondWith((async()=>{
   const cached=await (await caches.open(current)).match(request)
   if(release==='Local preview')return fetch(request).catch(()=>cached||Response.error())
   return cached||fetch(request)
  })())
 }
})
