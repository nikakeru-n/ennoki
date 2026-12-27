import {populateVerifiedCache,missingModelBytes} from './local-ai/optional-model-harness/cache.mjs';
if(location.origin==='https://nikakeru-n.github.io'&&location.pathname.startsWith('/ennoki/')){
 const wrap=document.createElement('div');wrap.id='optionalPreviewPanel';
 wrap.style.cssText='position:fixed;left:8px;top:calc(env(safe-area-inset-top, 0px) + 87px);z-index:35;display:flex;align-items:flex-start;flex-direction:column;gap:3px;max-width:min(73vw, 310px);pointer-events:none';
 const button=document.createElement('button');button.id='optionalLocalResearch';button.type='button';
 button.style.cssText='pointer-events:auto;font:inherit;font-size:10px;line-height:1.25;padding:5px 8px;color:#353535;background:rgba(255,255,255,.80);border:1px solid #999;border-radius:5px;box-shadow:0 1px 4px #0001;cursor:pointer';
 const status=document.createElement('output');status.id='optionalLocalStatus';status.setAttribute('aria-live','polite');status.style.cssText='font-size:10px;line-height:1.25;color:#444;background:rgba(255,255,255,.85);border-radius:3px;max-width:100%;white-space:normal';
 const credits=document.createElement('a');credits.href='/ennoki/model-preview-credits.html';credits.textContent='モデル情報';credits.target='_blank';credits.rel='noopener noreferrer';credits.style.cssText='pointer-events:auto;color:#555;font-size:9px;background:rgba(255,255,255,.8);padding:0 3px;border-radius:2px';wrap.append(button,status,credits);document.body.append(wrap);
 const en=()=>document.documentElement.lang==='en',off=()=>en()?'Try preview model (~125 MB)':'試作モデルを使う（約125MB）';
 let loading=false,owned=true,controller=null,ended=false;
 const cancel=()=>en()?'Cancel download':'読み込みを中止';
 button.textContent=off();
 const sync=()=>{if(owned)button.textContent=loading?cancel():off();credits.textContent=en()?'Model info':'モデル情報'};sync();
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 async function readySW(){
  if(!navigator.serviceWorker||!window.caches||!window.isSecureContext)throw Error('unavailable');
  await navigator.serviceWorker.register('/ennoki/sw-local-ai.mjs',{scope:'/ennoki/',type:'module'});
  await navigator.serviceWorker.ready;
  if(!navigator.serviceWorker.controller?.scriptURL.endsWith('/ennoki/sw-local-ai.mjs'))await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('controller')),10000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve()},{once:true})});
  if(!navigator.serviceWorker.controller?.scriptURL.endsWith('/ennoki/sw-local-ai.mjs'))throw Error('wrong scope');
 }
 button.onclick=async()=>{
  if(loading){controller?.abort();return}
  loading=true;ended=false;controller=new AbortController();sync();status.textContent=en()?'Preparing…':'準備しています…';
  const ac=controller;
  try{
   if(!navigator.serviceWorker||!window.caches||!window.isSecureContext)throw Error('unavailable');
   const missing=await missingModelBytes();const space=await navigator.storage?.estimate?.();
   if(space&&Number.isFinite(space.quota)&&Number.isFinite(space.usage)&&space.quota-space.usage<missing.bytes*1.25)throw Error('space');
   await readySW();
   await populateVerifiedCache({consent:true,signal:ac.signal,onProgress:(bytes,total)=>{status.textContent=(en()?'Downloading: ':'読み込み中：')+Math.floor(bytes/total*100)+'%'}});
   if(ac.signal.aborted||ended)throw Error('cancelled');
   status.textContent=en()?'Starting model…':'モデルを起動しています…';
   await import('/ennoki/local-ai/preference-overlay.mjs');
   if(ac.signal.aborted||ended)throw Error('cancelled');
   owned=false;loading=false;controller=null;
   // The loaded overlay defines the ON action; this second click is within
   // the already-explicit opt-in, not an automatic download.
   button.click();
  }catch(e){loading=false;controller=null;if(!owned)return;sync();status.textContent=ac.signal.aborted?(en()?'Download cancelled.':'読み込みを中止しました。'):(String(e).includes('space')?(en()?'Not enough storage. Standard chat is ready.':'空き容量が不足しています。通常の会話は使えます。'):(en()?'Preview unavailable. Standard chat still works.':'試作モデルは読み込めませんでした。通常の会話は使えます。'));}
 };
 window.addEventListener('pagehide',()=>{ended=true;controller?.abort()});
}
