const C='life-shell-ant-18',F=['./','index.html','manifest.json','icon.svg','jarvis.js','studio.css','storage.js','studio.js','overnight.js','coach.js','ai.js','context.js','money.js','ant.js','ant.css','vault.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(!e.request.url.startsWith(self.registration.scope)||e.request.method!=='GET')return;
 e.respondWith(fetch(e.request).catch(()=>caches.open(C).then(c=>c.match(e.request)).then(r=>r||Response.error())))
});
