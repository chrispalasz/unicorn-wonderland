const scope=new URL(self.registration.scope);
const prefix='unicorn-wonderland:'+scope.pathname+':';
const name=prefix+version;
const urls=precache.map(path=>new URL(path,scope));

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(name);
    await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==name).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=='GET' || url.origin!==scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if(request.mode==='navigate' && (url.pathname===scope.pathname || url.pathname===scope.pathname+'index.html')){
    event.respondWith((async()=>{
      const cache=await caches.open(name);
      return (await cache.match(scope.href)) ?? fetch(request);
    })());
    return;
  }
  if(!urls.some(asset=>asset.pathname===url.pathname)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(name);
    return (await cache.match(request,{ignoreSearch:true})) ?? fetch(request);
  })());
});