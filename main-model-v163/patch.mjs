export function patchFrontend(html){
 if(html.includes('id="ennoki-runtime-v165"'))return html;
 const patch=(before,after)=>{if(!html.includes(before))throw Error('frontend compatibility');html=html.replace(before,after)};
 patch('</head>','<meta name="trial-model-bytes" content="1125051232"></head>');
 patch('function socialModelWarmup(){','function socialModelWarmup(){return;');
 patch('function reset(){if(departureActive)return;','function reset(){if(departureActive)return;globalThis.__trialMain?.reset();');
 const needle=' const lookup=publicKnowledgePlan(v,detected,response);';
 const main=` const trialMain=globalThis.__trialMain;
 const constrained=!!(quotedRow||languageTurn||guideQuiz||noSpoilerContext()||departureFarewell(v)||publicKnowledgePlan(v,detected,response)||(projectedPrior&&!/^(?:私は|わたしは|僕は|ぼくは|俺は|最近|今日|昨日|明日|I(?:['’]m| am| feel| have| enjoy| like| love| made| was| draw| read)|My\\s)/iu.test(v))||response.mood?.startsWith('spell-'));
 if(!failed&&trialMain?.eligible(v,response,detected,constrained)&&['idle','loading','ready','error'].includes(trialMain.state)){
  trialMain.reply(v,response,detected).then(r=>{if(stamp!==turn)return;if(['trial-main-local','trial-main-unavailable'].includes(r.semanticPreference)&&projectedBefore)restoreReplyContext(projectedBefore,detected);response=r;dialog.previous=r;renderReply()}).catch(()=>{if(stamp===turn)renderReply()});return;
 }
 if(trialMain&&constrained)trialMain.reset();
`;
 patch(needle,main+needle);
 const old='<script type="module">if(location.origin===\'https://nikakeru-n.github.io\'&&location.pathname.startsWith(\'/ennoki/\'))import(\'/ennoki/model-preview-bootstrap.mjs\').catch(()=>{});</script>';
 if(html.includes(old))html=html.replace(old,'');
 patch('</body>','<script type="module" src="./main-model-v163/main.mjs"></script></body>');
 return html;
}
