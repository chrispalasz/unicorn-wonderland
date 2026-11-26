const version = "1e84f4f0a6c4f3eb";
const precache = ["./","style.css","config.js","navigation.js","game.js","art.js","walking.js","characters.js","flowers.js","dinosaurs.js","audio.js","snacks.js","landscape.js","world-layout.js","farewell.js","scoreboard.js","offline.js","site.webmanifest","phaser.min.js","assets/animal-duo.png","assets/icon-180.png","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable.png","assets/meadow-atlas.png","assets/meadow-music.wav","assets/snack-trio.png","assets/voice-bump-0.wav","assets/voice-bump-1.wav","assets/voice-bump-2.wav","assets/voice-farewell-0.wav","assets/voice-rex-0.wav","assets/voice-rex-1.wav","assets/voice-rex-2.wav","assets/voice-snack-0.wav","assets/voice-snack-1.wav","assets/voice-snack-2.wav"];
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