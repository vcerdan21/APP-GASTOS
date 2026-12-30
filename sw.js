const C='misgastos-v4';
const F=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
/* lo que se espera a la red al abrir; pasado ese tiempo se abre la copia guardada en el movil */
const ESPERA=2000;
/* si la copia no se descarga entera, la instalacion falla y sigue valiendo la version anterior con su copia */
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
function copia(){return caches.open(C).then(c=>c.match('./index.html').then(r=>r||c.match('./')))}
/* descarga la app ENTERA antes de darla por buena: con cobertura H puede empezar a llegar y quedarse a medias */
async function deRed(req){
  const res=await fetch(req);
  if(!res.ok||res.redirected)throw new Error('respuesta no valida');
  const txt=await res.text();
  const nueva=()=>new Response(txt,{headers:{'Content-Type':'text/html; charset=utf-8'}});
  try{const c=await caches.open(C);await c.put('./index.html',nueva())}catch(e){}
  return nueva();
}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.origin!==location.origin)return;
  const esDoc = e.request.mode==='navigate' || e.request.destination==='document';
  if(esDoc){
    const base=new URL('./',location.href).pathname;
    if(u.pathname!==base&&u.pathname!==base+'index.html')return;
    /* la app: red primero (asi una version nueva se ve nada mas abrirla), pero sin esperar mas de ESPERA.
       Si la red llega tarde, la version nueva queda guardada para la proxima vez */
    const red=deRed(e.request);
    e.waitUntil(red.catch(()=>{}));
    const tarde=new Promise(ok=>setTimeout(ok,ESPERA)).then(copia);
    e.respondWith(Promise.race([red.catch(()=>copia()),tarde]).then(r=>r||red));
    return;
  }
  /* el resto (iconos, manifest): cache primero */
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{
    if(res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(e.request,cp).catch(()=>{}))}return res;
  })));
});
