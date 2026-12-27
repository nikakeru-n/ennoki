/** Experimental content-addressed static model cache. A new model manifest
 * reuses unchanged weights/runtime by their pinned SRI digest; no visitor data.
 * No fetch is made unless caller explicitly permits it.
 */
export const CONTENT_CACHE='ennoki-optional-model-content-v1';
const DIGEST=/^sha256-[A-Za-z0-9+/]{43}=$/;
export function contentAssetKey(a){if(!DIGEST.test(a.integrity))throw Error('invalid digest');return '/ennoki/local-ai/.asset/'+a.integrity.slice(7).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')}
export function contentManifestKey(rev){if(!/^[a-f0-9]{20,64}$/.test(rev))throw Error('bad manifest revision');return '/ennoki/local-ai/.manifest-'+rev}
function validateManifest(assets,rev){
 contentManifestKey(rev);if(!Array.isArray(assets)||!assets.length||assets.length>100)return false;const seen=new Set();
 for(const a of assets){if(!a||typeof a.path!=='string'||!a.path.startsWith('/ennoki/local-ai/')||a.path.startsWith('//')||a.path.includes('?')||a.path.includes('#')||a.path.startsWith('/api/')||a.path.includes('..')||seen.has(a.path)||!DIGEST.test(a.integrity)||!Number.isSafeInteger(a.bytes)||a.bytes<=0)return false;seen.add(a.path)}
 return true;
}
function okSize(r,a){const encoding=r?.headers.get('content-encoding');return r?.ok&&((encoding&&encoding!=='identity')||!r.headers.has('content-length')||Number(r.headers.get('content-length'))===a.bytes)}
export async function estimateMissing(assets,rev){
 if(!validateManifest(assets,rev))throw Error('invalid model manifest');
 const cache=await caches.open(CONTENT_CACHE);let missing=0,count=0;for(const a of assets)if(!okSize(await cache.match(contentAssetKey(a)),a)){missing+=a.bytes;count++}
 return {bytes:missing,assets:count,total:assets.reduce((s,a)=>s+a.bytes,0)};
}
export async function contentReady(assets,rev){
 if(!validateManifest(assets,rev))return false;
 const cache=await caches.open(CONTENT_CACHE);const r=await cache.match(contentManifestKey(rev));if(!r)return false;
 try{const j=await r.json();if(j.revision!==rev||j.count!==assets.length||j.bytes!==assets.reduce((s,a)=>s+a.bytes,0))return false}catch{return false}
 return (await estimateMissing(assets,rev)).assets===0;
}
export async function cacheAssetResponse(a){
 const c=await caches.open(CONTENT_CACHE);const r=await c.match(contentAssetKey(a));return okSize(r,a)?r:null;
}
export async function populateContent(assets,rev,{consent=false,signal,onProgress=()=>{}}={}){
 if(consent!==true)throw Error('download not approved');
 if(!validateManifest(assets,rev))throw Error('invalid model manifest');
 const c=await caches.open(CONTENT_CACHE),mark=contentManifestKey(rev);
 if(await contentReady(assets,rev))return {downloadedBytes:0,reusedBytes:assets.reduce((s,a)=>s+a.bytes,0)};
 await c.delete(mark);let downloadedBytes=0,reusedBytes=0;
 try{
  for(const a of assets){
   if(signal?.aborted)throw Error('aborted');
   const k=contentAssetKey(a),stored=await c.match(k);
   if(okSize(stored,a)){reusedBytes+=a.bytes;onProgress({downloadedBytes,reusedBytes});continue}
   if(!/^[0-9a-f]{64}$/.test(a.digest))throw Error('bad asset digest');
   const r=await fetch('https://solar-system-guide-draft.solnia-st.chatgpt.site/model-assets/'+a.digest,{integrity:a.integrity,cache:'default',mode:'cors',credentials:'omit',signal});
   if(!okSize(r,a)||r.redirected||r.type==='opaque')throw Error('asset verification failed');
   const headers=new Headers();headers.set('content-type',r.headers.get('content-type')||'application/octet-stream');headers.set('content-length',String(a.bytes));await c.put(k,new Response(r.body,{status:200,headers}));downloadedBytes+=a.bytes;onProgress({downloadedBytes,reusedBytes});
  }
  const total=assets.reduce((s,a)=>s+a.bytes,0);
  await c.put(mark,new Response(JSON.stringify({revision:rev,count:assets.length,bytes:total}),{headers:{'content-type':'application/json'}}));
  if(!await contentReady(assets,rev))throw Error('incomplete content cache');
  return {downloadedBytes,reusedBytes};
 }catch(e){await c.delete(mark);throw e}
}
export async function clearOptionalContent(explicit){
 if(explicit!==true)throw Error('cache deletion not approved');
 return caches.delete(CONTENT_CACHE);
}
