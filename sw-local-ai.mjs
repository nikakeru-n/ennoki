import {ASSETS,REVISION} from './local-ai/optional-model-harness/manifest.mjs';
import {populateVerifiedCache,CACHE_NAME,MARKER} from './local-ai/optional-model-harness/cache.mjs';
import {cacheAssetResponse} from './local-ai/optional-model-harness/content-cache.mjs';
const name=CACHE_NAME,marker=MARKER;
const paths=new Map(ASSETS.map(x=>[x.path,x]));
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
// No prefetch on service-worker installation. Intercept only exact static
// allowlisted model assets, no app/API requests or visitor text.
self.addEventListener('fetch',ev=>{
 const u=new URL(ev.request.url);if(ev.request.method!=='GET'||u.origin!==self.location.origin||u.search||!paths.has(u.pathname))return;
 ev.respondWith((async()=>{
  const c=await caches.open(name);
  if(!await c.match(marker))return new Response('Optional model not verified',{status:412});
  const r=await cacheAssetResponse(paths.get(u.pathname));
  return r||new Response('Optional model cache incomplete',{status:412});
 })());
});

// An explicit new enable action can repair incomplete static files without
// relying on an unregistered worker or hidden network access. The SW's own
// same-origin integrity fetch bypasses its fetch interceptor.
self.addEventListener('message',ev=>{
 const port=ev.ports?.[0],data=ev.data||{};
 const u=ev.source?.url?new URL(ev.source.url):null;
 if(!port||data.type!=='repair-cache'||data.consent!==true||!u||u.origin!==self.location.origin||!['/ennoki/','/ennoki/index.html'].includes(u.pathname))return;
 const ac=new AbortController();
 port.onmessage=e=>{if(e.data?.type==='cancel')ac.abort()};
 ev.waitUntil(populateVerifiedCache({consent:true,signal:ac.signal,onProgress:(bytes,total)=>port.postMessage({type:'progress',bytes,total})}).then(result=>port.postMessage({type:'result',result})).catch(e=>port.postMessage({type:'error',message:String(e).slice(0,160)})).finally(()=>port.close()));
});
