// KRAFTSPACE — офлайн работа на обекта. Първо мрежата (нова версия веднага), без интернет — последната свалена.
const C='kraftspace-v49';
const FILES=['./','index.html','manifest.webmanifest','libs/three.min.js','libs/OrbitControls.js','icons/kraftspace.svg','icons/kraftspace-192.png','icons/kraftspace-512.png','icons/kraftspace-maskable-192.png','icons/kraftspace-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
// кешовете са общи за целия dalgiq84.github.io – трий само старите на KRAFTSPACE, не на другите KRAFT програми
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('kraftspace-')&&k!==C).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  const same=new URL(e.request.url).origin===location.origin;
  e.respondWith(fetch(e.request,same?{cache:'no-cache'}:{}).then(r=>{if(r&&(r.ok||r.type==='opaque')){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(m=>m||caches.match('index.html'))))});
