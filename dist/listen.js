// 聞き流し (owner request 2026-11-29): play the words of the current list one after another — Thai, then Japanese
// (optionally the example sentence too) — and keep going. A full-screen player laid over the app (its own DOM, so app
// re-renders do not stop it). Only the star (favourite) changes a record; listening itself never does.
//
// Screen off: timers are throttled or stopped when the screen is off, so the player does not wait between words with timers.
// It queues the speech for the next words in the device voice up front (speechSynthesis plays its queue on its own), marks
// progress from each utterance's start event, and tops the queue up as words finish. A silent looping <audio> keeps the
// page's media session alive and Media Session shows the word and controls on the lock screen. Speech itself still comes
// from the device voice: Android Chrome keeps going with the screen off; iPhone Safari pauses speech when locked.
//
// Japanese: device voices misread isolated kanji words (私 → 「し」), so glosses are spoken from the kana in
// listen-speech.js (scripts/build-listen-speech.py). Example sentences are spoken as written (a sentence gives context).
let listenS=null;
const LISTEN_AHEAD=12,LISTEN_PAUSE={short:1,normal:2,long:4};
function listenJa(m){return String(m&&m.ja||'').replace(/（[^）]*）|\([^)]*\)/g,'').replace(/[〜～~]/g,'').split(/[／/]/)[0].replace(/・/g,'、').trim()}
function listenJaSpoken(w){return typeof LISTEN_SPEECH!=='undefined'&&LISTEN_SPEECH[w.id]||listenJa(w.meanings[0])}
function listenVoice(re){loadVoices();return voices.find(v=>re.test(v.lang))}
function listenExample(w){const m=w&&w.meanings[0];return m&&typeof senseExamples!=='undefined'&&senseExamples?senseExamples[w.id+'#'+m.sourceSense]||null:null}
function listenWord(){return listenS&&bankMap.get(listenS.ids[listenS.i])}
// One second of silence as a WAV, looped while playing, so the browser keeps the page's media session alive.
function listenSilence(){const n=8000,b=new ArrayBuffer(44+n),d=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i))};
 w(0,'RIFF');d.setUint32(4,36+n,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,'data');d.setUint32(40,n,true);for(let i=0;i<n;i++)d.setUint8(44+i,128);
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}
async function startListen(){if(typeof bankStatus==='undefined'||bankStatus!=='ready')return;const ws=(wordQuery&&wordQuery.trim()?[]:selectedWords()).filter(w=>w.meanings&&w.meanings[0]);
 if(!ws.length){toast('聞き流す語がありません。範囲や絞り込みを変えてください。');return}
 if(!('speechSynthesis'in window)){toast('このブラウザは音声再生に対応していません。ChromeやSafariで開いてください。');return}
 stopListen();loadVoices();
 listenS={ids:ws.map(w=>w.id),order:ws.map(w=>w.id),i:0,playing:true,run:0,gap:'normal',thTimes:1,withEx:false,shuffle:false,loop:true,phase:'',queued:0,next:0,audio:null,
  label:typeof levelName==='function'&&wordDeck==='general'?levelName():wordDeck==='phrase'?'フレーズ':'口語・スラング'};
 // Start the silent audio inside the tap, before anything is awaited (browsers only allow playback from a user gesture).
 try{const a=new Audio(listenSilence());a.loop=true;a.volume=0.01;a.play().catch(()=>{});listenS.audio=a}catch{}
 listenDraw();const s=listenS;
 await Promise.all([typeof loadLazyScript==='function'?loadLazyScript('listen-speech.js').catch(()=>{}):0,typeof senseExamplesStatus!=='undefined'&&senseExamplesStatus==='idle'&&typeof loadSenseExamples==='function'?loadSenseExamples():0]);
 if(listenS===s){listenMedia();listenRestart()}}
// The utterances for one word: Thai (once or twice), Japanese, optionally the example (Thai, then its translation), then a pause.
function listenParts(w){const s=listenS,th=w.speechText||(typeof speechText==='function'?speechText(w.th,w.ro):w.th),hasJa=!!listenVoice(/^ja/i),parts=[];
 for(let k=0;k<s.thTimes;k++){parts.push({lang:'th-TH',text:th,phase:'th'});if(k<s.thTimes-1)parts.push({pause:1})}
 parts.push({pause:1});if(hasJa)parts.push({lang:'ja-JP',text:listenJaSpoken(w),phase:'ja'});
 const ex=s.withEx&&listenExample(w);if(ex){parts.push({pause:1},{lang:'th-TH',text:typeof speechText==='function'?speechText(ex.th,ex.ro):ex.th,phase:'ex-th'});if(hasJa&&ex.ja)parts.push({pause:1},{lang:'ja-JP',text:ex.ja,phase:'ex-ja'})}
 parts.push({pause:LISTEN_PAUSE[s.gap]});return parts}
function listenUtter(p){const u=new SpeechSynthesisUtterance(p.pause?'。':p.lang==='th-TH'?speechFix(p.text):p.text);
 // A pause is a full stop in the Japanese voice: it says nothing and leaves a sentence-length gap.
 const lang=p.pause?'ja-JP':p.lang;u.lang=lang;const v=lang==='th-TH'?(voices.find(v=>v.voiceURI===state.voice&&/^th/i.test(v.lang))||listenVoice(/^th/i)):listenVoice(/^ja/i);if(v)u.voice=v;
 u.rate=Number(state.speed)||1;if(p.pause&&!listenVoice(/^ja/i)){u.volume=0;u.text='.'}return u}
// Queue words from s.next until LISTEN_AHEAD words are waiting in the voice.
function listenFill(){const s=listenS;if(!s||!s.playing)return;const run=s.run;
 while(s.queued<LISTEN_AHEAD){if(s.next>=s.ids.length){if(!s.loop)break;s.next=0}const idx=s.next++,w=bankMap.get(s.ids[idx]);if(!w)continue;const parts=listenParts(w);s.queued++;
  parts.forEach((p,k)=>{const u=listenUtter(p);
   if(k===0)u.onstart=()=>{if(listenS!==s||s.run!==run)return;s.i=idx;listenMedia();listenDraw()};
   if(p.phase)u.addEventListener('start',()=>{if(listenS!==s||s.run!==run)return;s.phase=p.phase;listenDraw()});
   if(k===parts.length-1)u.onend=u.onerror=()=>{if(listenS!==s||s.run!==run)return;s.queued=Math.max(0,s.queued-1);s.phase='';
    if(!s.loop&&idx===s.ids.length-1&&s.queued===0){s.playing=false;listenDraw();listenMedia();return}listenFill()};
   speechSynthesis.speak(u)})}}
function listenRestart(){const s=listenS;if(!s)return;s.run++;speechSynthesis.cancel();s.queued=0;s.phase='';s.next=s.i;if(s.playing){s.audio&&s.audio.play().catch(()=>{});listenFill()}listenDraw()}
function listenToggle(){const s=listenS;if(!s)return;s.playing=!s.playing;if(s.playing)listenRestart();else{s.run++;speechSynthesis.cancel();s.queued=0;s.phase='';listenDraw()}listenMedia()}
function listenStep(d){const s=listenS;if(!s)return;s.i=(s.i+d+s.ids.length)%s.ids.length;listenRestart();listenMedia()}
function listenSet(k,v){const s=listenS;if(!s)return;if(k==='shuffle'){const cur=s.ids[s.i];s.shuffle=v;s.ids=v?[cur,...shuffle(s.order.filter(id=>id!==cur))]:[...s.order];s.i=Math.max(0,s.ids.indexOf(cur))}else s[k]=v;
 // New settings take effect from the word being played (the queue is rebuilt from it).
 if(s.playing)listenRestart();else listenDraw()}
function listenFav(){const w=listenWord();if(!w||typeof favoriteWord!=='function')return;favoriteWord(w.id);listenDraw()}
function stopListen(){const s=listenS;listenS=null;if(s){s.run++;if('speechSynthesis'in window)speechSynthesis.cancel();if(s.audio){s.audio.pause();try{URL.revokeObjectURL(s.audio.src)}catch{}}}
 if('mediaSession'in navigator){navigator.mediaSession.metadata=null;for(const a of['play','pause','nexttrack','previoustrack','stop'])try{navigator.mediaSession.setActionHandler(a,null)}catch{}}
 const el=document.getElementById('listen-player');if(el)el.remove();document.body.classList.remove('listen-open')}
function listenMedia(){if(!('mediaSession'in navigator)||!listenS)return;const w=listenWord();if(!w)return;
 try{navigator.mediaSession.metadata=new MediaMetadata({title:`${w.th}  ${w.ro}`,artist:listenJa(w.meanings[0]),album:'Thai Steps 聞き流し',artwork:[{src:'icon-192.png',sizes:'192x192',type:'image/png'}]})}catch{}
 navigator.mediaSession.playbackState=listenS.playing?'playing':'paused';
 const h={play:()=>{if(listenS&&!listenS.playing)listenToggle()},pause:()=>{if(listenS&&listenS.playing)listenToggle()},nexttrack:()=>listenStep(1),previoustrack:()=>listenStep(-1),stop:()=>stopListen()};
 for(const [a,f] of Object.entries(h))try{navigator.mediaSession.setActionHandler(a,f)}catch{}}
function listenDraw(){const s=listenS;if(!s)return;let el=document.getElementById('listen-player');if(!el){el=document.createElement('div');el.id='listen-player';el.setAttribute('role','dialog');el.setAttribute('aria-label','聞き流し');document.body.appendChild(el);document.body.classList.add('listen-open')}
 const w=listenWord(),m=w.meanings[0],ex=listenExample(w),fav=!!wordRec(w.id).favorite,noJa=!listenVoice(/^ja/i),opt=(k,v,t)=>`<button type="button" class="ls-opt ${s[k]===v?'on':''}" aria-pressed="${s[k]===v}" onclick="listenSet('${k}',${JSON.stringify(v)})">${t}</button>`;
 el.innerHTML=`<div class="ls-top"><button type="button" class="textbtn" onclick="stopListen()">← 終了する</button><span>${esc(s.label)} · ${s.i+1} / ${s.ids.length}</span></div>
 <div class="ls-track"><div style="width:${(s.i+1)/s.ids.length*100}%"></div></div>
 <section class="ls-card" aria-live="polite"><button type="button" class="w-iconbtn ls-fav ${fav?'on':''}" onclick="listenFav()" aria-pressed="${fav}" aria-label="${esc(w.th)}をお気に入り${fav?'から解除':'に登録'}">${icon('star')}</button><div class="ls-th ${s.phase==='th'?'is-on':''}" lang="th">${esc(w.th)}</div><div class="ls-ro">${toneRo(w.ro)}</div><div class="ls-ja ${s.phase==='ja'?'is-on':''}">${esc(m.ja)}</div>${s.withEx&&ex?`<div class="ls-ex"><p class="ls-ex-th ${s.phase==='ex-th'?'is-on':''}" lang="th">${esc(ex.th)}</p><p class="ls-ex-ro" lang="th-Latn">${esc(ex.ro||'')}</p><p class="ls-ex-ja ${s.phase==='ex-ja'?'is-on':''}">${esc(ex.ja||'')}</p></div>`:''}</section>
 <div class="ls-ctrl"><button type="button" class="ls-btn" onclick="listenStep(-1)" aria-label="前の語">◀◀</button><button type="button" class="ls-btn ls-main" onclick="listenToggle()" aria-label="${s.playing?'一時停止':'再生'}">${s.playing?'❚❚':'▶'}</button><button type="button" class="ls-btn" onclick="listenStep(1)" aria-label="次の語">▶▶</button></div>
 <div class="ls-opts"><div><span>間隔</span>${opt('gap','short','短い')}${opt('gap','normal','ふつう')}${opt('gap','long','長い')}</div><div><span>タイ語</span>${opt('thTimes',1,'1回')}${opt('thTimes',2,'2回')}</div><div><span>用例</span>${opt('withEx',false,'読まない')}${opt('withEx',true,'読む')}</div><div><span>順番</span>${opt('shuffle',false,'一覧の順')}${opt('shuffle',true,'ランダム')}</div><div><span>最後まで来たら</span>${opt('loop',true,'最初から')}${opt('loop',false,'止める')}</div></div>
 <p class="ls-note">${noJa?'この端末に日本語の音声が見つからないため、日本語は画面にだけ表示します。':''}速さは「設定」の再生の速さに合わせます。画面を消しても続くように、先の${LISTEN_AHEAD}語ぶんをまとめて読み上げに渡しています（Androidの Chrome は画面オフでも続きます。iPhone の Safari は画面を消すと読み上げが止まる仕組みのため、画面をつけたままでお使いください）。学習記録は変わりません。</p>`}
