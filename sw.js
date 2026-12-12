const C='salidas-bici-v6',APP=['./','index.html','manifest.json','icon-192.png','icon-512.png','vendor/leaflet/leaflet.min.js','vendor/leaflet/leaflet.min.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(APP)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('salidas-bici-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET')return;
 /* version.json y las URL con parámetros (?t=…, ?v=…) no se guardan: antes cada consulta creaba una entrada nueva y la caché crecía sin límite */
 if(u.origin===location.origin&&(u.pathname.endsWith('/version.json')||u.search)){if(u.search&&!u.pathname.endsWith('/version.json'))e.respondWith(fetch(e.request).catch(()=>caches.match(u.pathname,{ignoreSearch:true})));return}
 /* la tipografía Satoshi (Fontshare) también queda guardada para usar la app sin señal */
 if(u.origin===location.origin||u.host==='cdnjs.cloudflare.com'||u.host==='api.fontshare.com'||u.host==='cdn.fontshare.com'){e.respondWith(fetch(e.request,u.origin===location.origin?{cache:'no-cache'}:{}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request)))}});
