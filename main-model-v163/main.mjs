import {Wllama} from './package/esm/index.js';
import {checkLocalStorage,startupCode,loadOptions,readable,isAppleMobile,availabilityText} from './startup.mjs';
const bytes=Number(document.querySelector('meta[name=trial-model-bytes]')?.content);
const modelUrl='https://huggingface.co/SakanaAI/TinySwallow-1.5B-Instruct-GGUF/resolve/38c003aaf8be9d17af11dece1fbabeb873c567fa/tinyswallow-1.5b-instruct-q5_k_m.gguf';
const panel=document.createElement('aside');
panel.id='trialMainModelPanel';panel.style.cssText='position:fixed;z-index:36;top:calc(env(safe-area-inset-top,0px) + 87px);left:8px;max-width:min(83vw,330px);font:11px/1.35 system-ui;color:#333;background:#fffe;padding:5px 7px;border:1px solid #aaa;border-radius:5px';
const button=document.createElement('button'),status=document.createElement('output'),warning=document.createElement('div'); warning.id='ennoki-model-warning';warning.style.cssText='margin-bottom:4px';
button.style.cssText='font:inherit;color:#333;background:white;border:1px solid #999;padding:5px;border-radius:3px';
status.setAttribute('aria-live','polite');status.style.display='block';panel.append(warning,button,status);document.body.append(panel);
let stage='idle',lastStartError=null,state='idle',engine=null,generation=0,controller=null,history=[],enabled=true,historyEpoch=0,inferenceController=null;
const en=()=>document.documentElement.lang==='en';
const notice=()=>{warning.textContent=en()?'This conversation model is under development. Replies may take longer or be incorrect.':'開発中の会話モデルです。返答に時間がかかる場合や、誤った返答をすることがあります。'};
const set=(s,j,e)=>{state=s;notice();status.textContent=en()?e:j;button.hidden=s==='ready';warning.style.display='block';button.textContent=en()?(s==='loading'?'Cancel':'Load model (~1.1 GB)'):(s==='loading'?'中止':'会話モデルを起動（約1.1GB）')};
set('idle','初回はWi-Fi推奨。端末内で処理します。','Wi-Fi recommended for initial loading. Runs on-device.');
const close=async()=>{generation++;historyEpoch++;inferenceController?.abort();inferenceController=null;controller?.abort();controller=null;const old=engine;engine=null;history=[];if(old)try{await old.exit()}catch{}};
async function stop(){enabled=false;await close();set('idle','読み込みを中止しました。世界案内は利用できます。','Cancelled. World guidance is available.')}
async function start(){
 if(state==='loading'||state==='ready')return;
 enabled=true;lastStartError=null;stage='device'; const token=++generation;controller=new AbortController();
 set('loading','端末の空き容量を確認中…','Checking device storage…');
 try{
  if(!window.Worker||!window.WebAssembly||!window.ReadableStream||!window.TransformStream)throw Error('unsupported browser features');
  stage='opfs';
  const space=await checkLocalStorage(navigator.storage);
  if(token!==generation)return;
  // Estimates are advisory; a partial or complete cached file may already occupy storage.
  if(!isAppleMobile(navigator)&&Number(navigator.deviceMemory||4)<2)throw Error('unsupported memory/device');
  const lowSpace=space&&space.quota&&space.quota-space.usage<bytes*1.1;
  if(lowSpace)set('loading','空き容量が少ないため、保存済みのモデルを確認します…','Storage is low; checking for cached model data…');
  if(token!==generation)return;
  engine=new Wllama({default:'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm/wasm/wllama.wasm'},{allowOffline:true,parallelDownloads:1});
  engine.setCompat({wasm:'https://cdn.jsdelivr.net/npm/@wllama/wllama-compat@4.1.0/wasm/wllama.wasm'});
  stage='download';
  set('loading','モデルファイルを読み込み中…','Reading model file…');
  const opts=loadOptions(navigator,crossOriginIsolated,controller,(p)=>{
   if(token!==generation)return;
   const downloaded=Number(p.loaded??p.downloaded??p.downloadedBytes??0),total=Number(p.total??p.totalBytes??bytes);
   let n=total>0?Math.floor(downloaded/total*100):0;
   if(n>=100){stage='engine';set('loading','ファイル読込完了。エンジン初期化中…','File read complete. Initializing engine…');}
   else set('loading','モデルファイル読込 '+n+'%','Reading model file '+n+'%');
  });
  await engine.loadModelFromUrl(modelUrl,opts);
  if(token!==generation)return;stage='ready';
  set('ready','会話モデル動作中（端末内処理）','Conversation model active (on-device).');
 }catch(e){if(token!==generation)return;const failedStage=stage,code=startupCode(e,failedStage);lastStartError=code;console.warn('Ennoki model startup failed',code,failedStage);void close();const [j,eText]=readable[code];set('error',j+'（'+code+'） 世界案内は利用できます。',eText+' ('+code+') World guidance is available.')}
}
button.addEventListener('click',()=>state==='loading'?stop():start());
new MutationObserver(()=>{if(state==='ready')set('ready','会話モデル動作中（端末内処理）','Conversation model active (on-device).');else if(state==='idle')set('idle','初回はWi-Fi推奨。端末内で処理します。','Wi-Fi recommended for initial loading. Runs on-device.');else if(state==='error'&&lastStartError){const [j,e]=readable[lastStartError];set('error',j+'（'+lastStartError+'） 世界案内は利用できます。',e+' ('+lastStartError+') World guidance is available.');}}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.addEventListener('pagehide',close);
const system=(lang)=>lang==='en'?'Ennoki: brief, courteous English. Never invent facts.':'苑ノ記として自然で丁寧な日本語で短く返す。知らない事実は推測しない。';
const sensitive=/(?:住所|電話番号|パスワード|個人情報|本名|メールアドレス|https?:\/\/|@|秘密|魔術|手品|音楽|レコード|曲|検索|調べ|ヒント|正解|作者|住人|世界|エンノキ|苑ノ記|飛行機|ホログラム|時計|太陽|カメレオン|ソクラテス|作品|帰る|さようなら|別れ|切り替|言語|会話記録|リセット|モアレ|暴力|自殺|死にたい|攻撃|殺す|薬|病気|診断|医師|お金|投資|契約|法律|\b(?:address|phone|password|privacy|email|secret|magic|music|record|song|search|look up|hint|solution|author|creator|resident|world|ennoki|plane|hologram|clock|sun|chameleon|socrates|artwork|bye|farewell|language|switch|reset|suicide|kill|attack|weapon|medicine|diagnos|doctor|money|invest|contract|law)\b)/iu;
function eligible(raw,local,lang,contextFlags){
 if(!raw||raw.length>160||sensitive.test(raw)||contextFlags||!local||local.links?.length||local.musicAction||local.volumeControl||local.lookupBoard||local.publicLookup||local.guideFollowup||local.priorVisitMemory||local.explicitReviewRepair||local.declinedAction||local.groundedContinuation||local.languageOffer||!['guide','unsure','joy','sad','idle'].includes(local.mood))return false;
 return true;
}
function safe(text,lang){return typeof text==='string'&&text.trim().length>=2&&text.length<=240&&!/(?:https?:\/\/|<\/?\w+>|\[INST\]|<\|im_|^assistant:|\b(?:As an AI|TinySwallow|Qwen)\b)/i.test(text)&&!sensitive.test(text)&&(lang==='ja'?/[ぁ-んァ-ン]/.test(text):!/[ぁ-んァ-ン一-龯]/.test(text));}
function remember(raw,text){if(!sensitive.test(raw)&&typeof text==='string'&&!sensitive.test(text))history=[...history,{role:'user',content:raw.slice(0,160)},{role:'assistant',content:text.slice(0,240)}].slice(-4);else history=[];}
function unavailable(local,lang){return {...local,text:availabilityText(state,lang),mood:'guide',links:[],unanswered:true,semanticPreference:'trial-main-unavailable',actionAuthorized:false,storeAuthorized:false}}
async function reply(raw,local,lang){
 if(state!=='ready'||!engine)return unavailable(local,lang);
 const id=generation,epoch=historyEpoch,ac=new AbortController();let timer;inferenceController=ac;
 try{
  const startTime=performance.now();
  status.textContent=en()?'Thinking… replies may take a while.':'考えています…返答に時間がかかる場合があります。';console.info('TrialMain start inference');
  const infer=(async()=>{const chunks=await engine.createChatCompletion({messages:[{role:'system',content:system(lang)},...history,{role:'user',content:raw}],temperature:0.2,max_tokens:lang==='en'?16:28,cache_prompt:true,stream:true,abortSignal:ac.signal});let text='',first=false;for await(const chunk of chunks){const part=chunk?.choices?.[0]?.delta?.content||'';if(part){if(!first){console.info('TrialMain first token ms',Math.round(performance.now()-startTime));first=true;status.textContent=en()?'Preparing reply…':'返答を組み立てています…';}text+=part;}}return text;})();
  const textResult=await Promise.race([infer,new Promise((_,reject)=>{timer=setTimeout(()=>{ac.abort();reject(Error('generation timeout'));},lang==='en'?70000:55000);})]);
  if(id!==generation||epoch!==historyEpoch)return local;
  let text=textResult.trim();
  if(/(?:[\n\r]\s*[*#-]|\*\*|例えば、|For example,)/.test(text)){const m=[...text.matchAll(/[。！？.!?](?=\s|$|[ぁ-んァ-ン一-龯])/gu)];if(m.length){const end=m.at(-1).index+1;text=text.slice(0,end).trim();}}
  if(lang==='en'&&/[.!?]/.test(text)&&!/[.!?]$/.test(text))text=text.slice(0,Math.max(text.lastIndexOf('.'),text.lastIndexOf('!'),text.lastIndexOf('?'))+1).trim();
  if(lang==='ja'&&/[。！？]/.test(text)&&!/[。！？]$/.test(text))text=text.slice(0,Math.max(text.lastIndexOf('。'),text.lastIndexOf('！'),text.lastIndexOf('？'))+1).trim();
  if(!safe(text,lang))return unavailable(local,lang);
  console.info('TrialMain generated ms',Math.round(performance.now()-startTime));
  remember(raw,text);return {...local,text,mood:'guide',links:[],unanswered:false,semanticPreference:'trial-main-local',actionAuthorized:false,storeAuthorized:false};
 }catch(e){console.warn('Trial generation fallback',String(e));if(id===generation&&epoch===historyEpoch){void close();set('error','モデルの応答を待ちきれなかったため、世界案内を表示します。','Model response timed out. Showing world guidance.');}return unavailable(local,lang);}
 finally{clearTimeout(timer);if(inferenceController===ac)inferenceController=null;if(state==='ready')status.textContent=en()?'Conversation model active (on-device).':'会話モデル動作中（端末内処理）';}
}
globalThis.__trialMain={eligible,reply,reset:()=>{historyEpoch++;inferenceController?.abort();inferenceController=null;history=[]},get state(){return state},start,stop};
