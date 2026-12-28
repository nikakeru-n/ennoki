// Local startup checks only. No user information or conversation is transmitted.
export function isAppleMobile(nav){
 return /iPhone|iPad|iPod/i.test(nav.userAgent||'') ||
  (/MacIntel/i.test(nav.platform||'')&&Number(nav.maxTouchPoints||0)>1);
}
export function startupCode(error,stage){
 const name=String(error?.name||''), message=String(error?.message||error||'');
 if(/unsupported/i.test(message)||stage==='device')return 'E-DEVICE';
 if(name==='QuotaExceededError'||/quota|\bstorage capacity\b/i.test(message))return 'E-SPACE';
 if(/out of memory|memory access out of bounds|cannot allocate|memory allocation|allocation failed|wasm memory|oom/i.test(message))return 'E-MEMORY';
 if(stage==='opfs'||['SecurityError','NotAllowedError','NoModificationAllowedError'].includes(name)||/OPFS|getDirectory|SyncAccessHandle/i.test(message))return 'E-STORAGE';
 if(stage==='engine'&&/wasm|compile|instantiate|WebAssembly/i.test(message))return 'E-WASM';
 if(/Failed to fetch|load failed|network|HTTP |download|incomplete|range/i.test(message)||stage==='download')return 'E-NETWORK';
 if(stage==='engine')return 'E-ENGINE';
 return 'E-START';
}
export async function testSyncWrite(key,workerFactory=(url)=>new Worker(url)){
 const src=`self.onmessage=async ({data:key})=>{let h;try{
  const root=await navigator.storage.getDirectory();
  const file=await root.getFileHandle(key);
  h=await file.createSyncAccessHandle();h.write(new Uint8Array([1]),{at:0});h.flush();h.close();h=null;
  self.postMessage({ok:true});
 }catch(e){try{h?.close()}catch{}self.postMessage({ok:false,name:String(e?.name||'Error')})}}`;
 const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
 let worker,timer;
 try{
  worker=workerFactory(url);
  await new Promise((resolve,reject)=>{
   worker.onmessage=({data})=>{if(data?.ok)resolve();else{const e=new Error('OPFS sync write failed');e.name=String(data?.name||'Error');reject(e)}};
   worker.onerror=()=>reject(new Error('OPFS worker failed'));
   timer=setTimeout(()=>reject(new Error('OPFS worker timeout')),8000);
   worker.postMessage(key);
  });
 }finally{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)}
}
export async function checkLocalStorage(storage,probe=testSyncWrite){
 if(!storage||typeof storage.getDirectory!=='function')throw new Error('OPFS unavailable');
 const root=await storage.getDirectory();
 const key='ennoki-startup-probe-'+Math.random().toString(36).slice(2);
 let created=false;
 try{
  await root.getFileHandle(key,{create:true});created=true;await probe(key);
 }finally{
  if(created)await root.removeEntry(key).catch(()=>{});
 }
 let space=null;
 if(typeof storage.estimate==='function')try{space=await storage.estimate()}catch{}
 return space;
}
export function loadOptions(nav,isolated,controller,onProgress){
 const mobile=isAppleMobile(nav);
 return {n_ctx:mobile?512:1536,n_threads:mobile?1:isolated?Math.min(4,nav.hardwareConcurrency||1):1,n_gpu_layers:0,...(mobile?{n_batch:128,n_ubatch:32}:{}),signal:controller.signal,retries:2,connections:mobile?1:2,progressCallback:onProgress};
}
export const readable={
 'E-DEVICE':['この端末のブラウザは必要な機能に対応していません。','This browser does not support required model features.'],
 'E-SPACE':['モデル用の空き容量が足りない可能性があります。','The device may not have enough model storage.'],
 'E-STORAGE':['端末内にモデルを保存できませんでした。','Could not access local model storage.'],
 'E-MEMORY':['モデルを動かすメモリが不足した可能性があります。','The device may not have enough memory to run the model.'],
 'E-NETWORK':['モデルの読み込み通信に失敗しました。','The model download failed.'],
 'E-WASM':['モデルのエンジンを読み込めませんでした。','The browser could not initialize the model engine.'],
 'E-ENGINE':['モデルの初期化に失敗しました。','Model initialization failed.'],
 'E-START':['モデルを起動できませんでした。','The model could not start.']
};

export function availabilityText(state,lang){
 const ja={idle:'まだ会話モデルが起動していません。上の起動ボタンから始めてくださいね。',loading:'会話モデルを読み込み中です。完了するまで、もう少しお待ちください。',error:'会話モデルを起動できなかったため、今は会話にお返事できません。起動ボタンから再試行できます。',ready:'すみません。このお返事はうまく組み立てられませんでした。'};
 const en={idle:'The conversation model has not started yet. Please use the load button above.',loading:'The conversation model is still loading. Please wait a little longer.',error:'The conversation model could not start, so I cannot answer conversationally right now. You may retry using the load button.',ready:'I am sorry; I could not compose a satisfactory reply this time.'};
 return (lang==='en'?en:ja)[state]||(lang==='en'?en.error:ja.error)
}
