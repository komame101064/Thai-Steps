// 聞き流し (owner request 2026-11-29): play the words of the current list one after another — Thai, then Japanese — and keep going.
// A full-screen player laid over the app (its own DOM, so app re-renders do not stop it). It does not change learning records.
// Background play: speech comes from the device voice (Web Speech API). While the player runs, a silent looping <audio> keeps an
// audio session open and Media Session shows the word with play/pause/next controls on the lock screen. Whether speech keeps going
// with the screen off depends on the device: Android Chrome usually continues, iPhone Safari usually pauses speech when locked.
let listenS=null;
const LISTEN_GAPS={short:[350,700],normal:[600,1300],long:[1000,2200]};
function listenJa(m){return String(m&&m.ja||'').replace(/（[^）]*）|\([^)]*\)/g,'').replace(/[〜～~]/g,'').split(/[／/]/)[0].replace(/・/g,'、').trim()}
function listenVoice(re){loadVoices();return voices.find(v=>re.test(v.lang))}
function listenSay(text,lang){return new Promise(res=>{if(!('speechSynthesis'in window)||!text)return res();const u=new SpeechSynthesisUtterance(lang==='th-TH'?speechFix(text):text);u.lang=lang;
 const v=lang==='th-TH'?(voices.find(v=>v.voiceURI===state.voice&&/^th/i.test(v.lang))||listenVoice(/^th/i)):listenVoice(/^ja/i);if(v)u.voice=v;u.rate=Number(state.speed)||1;
 let done=false;const fin=()=>{if(done)return;done=true;clearTimeout(t);res()};u.onend=fin;u.onerror=fin;
 // Some voices never fire onend (long text, background tabs): give up after a generous estimate of the speaking time.
 const t=setTimeout(fin,1500+String(text).length*(lang==='th-TH'?260:220)/(u.rate||1));speechSynthesis.speak(u)})}
const listenWait=ms=>new Promise(r=>{const t=setTimeout(r,ms);if(listenS)listenS.timer=t});
// One second of silence as a WAV, looped while playing, so the browser keeps the page's audio session alive.
function listenSilence(){const n=8000,b=new ArrayBuffer(44+n),d=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i))};
 w(0,'RIFF');d.setUint32(4,36+n,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,'data');d.setUint32(40,n,true);for(let i=0;i<n;i++)d.setUint8(44+i,128);
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}
function startListen(){if(typeof bankStatus==='undefined'||bankStatus!=='ready')return;const ws=(wordQuery&&wordQuery.trim()?[]:selectedWords()).filter(w=>w.meanings&&w.meanings[0]);
 if(!ws.length){toast('聞き流す語がありません。範囲や絞り込みを変えてください。');return}
 if(!('speechSynthesis'in window)){toast('このブラウザは音声再生に対応していません。ChromeやSafariで開いてください。');return}
 stopListen(true);loadVoices();if(typeof senseExamplesStatus!=='undefined'&&senseExamplesStatus==='idle'&&typeof loadSenseExamples==='function')loadSenseExamples();
 listenS={ids:ws.map(w=>w.id),order:ws.map(w=>w.id),i:0,playing:true,run:0,gap:'normal',thTimes:1,withEx:false,shuffle:false,loop:true,phase:'',timer:null,audio:null,label:typeof levelName==='function'&&wordDeck==='general'?levelName():wordDeck==='phrase'?'フレーズ':'口語・スラング'};
 try{const a=new Audio(listenSilence());a.loop=true;a.volume=0.01;a.play().catch(()=>{});listenS.audio=a}catch{}
 listenMedia();listenDraw();listenLoop()}
function listenExample(w){const m=w&&w.meanings[0];return m&&typeof senseExamples!=='undefined'&&senseExamples?senseExamples[w.id+'#'+m.sourceSense]||null:null}
function listenWord(){return listenS&&bankMap.get(listenS.ids[listenS.i])}
async function listenLoop(){const s=listenS;if(!s)return;const run=++s.run;
 while(listenS===s&&s.playing&&run===s.run){const w=listenWord();if(!w)break;listenDraw();listenMedia();
  for(let k=0;k<s.thTimes;k++){s.phase='th';listenDraw();await listenSay(w.speechText||(typeof speechText==='function'?speechText(w.th,w.ro):w.th),'th-TH');if(run!==s.run||!s.playing)return;if(k<s.thTimes-1)await listenWait(LISTEN_GAPS[s.gap][0])}
  if(run!==s.run||!s.playing)return;await listenWait(LISTEN_GAPS[s.gap][0]);if(run!==s.run||!s.playing)return;
  s.phase='ja';listenDraw();if(listenVoice(/^ja/i))await listenSay(listenJa(w.meanings[0]),'ja-JP');else await listenWait(1200);
  // Optional: the example sentence of the same sense, Thai then its Japanese translation.
  const ex=s.withEx&&listenExample(w);
  if(ex){if(run!==s.run||!s.playing)return;await listenWait(LISTEN_GAPS[s.gap][0]);if(run!==s.run||!s.playing)return;s.phase='ex-th';listenDraw();await listenSay(typeof speechText==='function'?speechText(ex.th,ex.ro):ex.th,'th-TH');if(run!==s.run||!s.playing)return;await listenWait(LISTEN_GAPS[s.gap][0]);if(run!==s.run||!s.playing)return;s.phase='ex-ja';listenDraw();if(listenVoice(/^ja/i)&&ex.ja)await listenSay(ex.ja,'ja-JP');else await listenWait(1500)}
  if(run!==s.run||!s.playing)return;s.phase='';await listenWait(LISTEN_GAPS[s.gap][1]);if(run!==s.run||!s.playing)return;
  if(s.i<s.ids.length-1)s.i++;else if(s.loop)s.i=0;else{s.playing=false;listenDraw();return}}}
function listenToggle(){const s=listenS;if(!s)return;s.playing=!s.playing;if(s.playing){s.audio&&s.audio.play().catch(()=>{});listenLoop()}else{s.run++;clearTimeout(s.timer);speechSynthesis.cancel();s.phase=''}listenDraw();listenMedia()}
function listenStep(d){const s=listenS;if(!s)return;s.run++;clearTimeout(s.timer);speechSynthesis.cancel();s.i=(s.i+d+s.ids.length)%s.ids.length;s.phase='';if(s.playing)listenLoop();else listenDraw();listenMedia()}
function listenSet(k,v){const s=listenS;if(!s)return;if(k==='shuffle'){const cur=s.ids[s.i];s.shuffle=v;s.ids=v?[cur,...shuffle(s.order.filter(id=>id!==cur))]:[...s.order];s.i=Math.max(0,s.ids.indexOf(cur))}else s[k]=v;listenDraw()}
function stopListen(silent){const s=listenS;if(!s){const el=document.getElementById('listen-player');if(el)el.remove();return}listenS=null;s.run++;clearTimeout(s.timer);if('speechSynthesis'in window)speechSynthesis.cancel();if(s.audio){s.audio.pause();try{URL.revokeObjectURL(s.audio.src)}catch{}}
 if('mediaSession'in navigator){navigator.mediaSession.metadata=null;for(const a of['play','pause','nexttrack','previoustrack','stop'])try{navigator.mediaSession.setActionHandler(a,null)}catch{}}
 const el=document.getElementById('listen-player');if(el)el.remove();document.body.classList.remove('listen-open')}
function listenMedia(){if(!('mediaSession'in navigator)||!listenS)return;const w=listenWord();if(!w)return;
 try{navigator.mediaSession.metadata=new MediaMetadata({title:`${w.th}  ${w.ro}`,artist:listenJa(w.meanings[0]),album:'Thai Steps 聞き流し',artwork:[{src:'icon-192.png',sizes:'192x192',type:'image/png'}]})}catch{}
 navigator.mediaSession.playbackState=listenS.playing?'playing':'paused';
 const h={play:()=>{if(!listenS.playing)listenToggle()},pause:()=>{if(listenS.playing)listenToggle()},nexttrack:()=>listenStep(1),previoustrack:()=>listenStep(-1),stop:()=>stopListen()};
 for(const [a,f] of Object.entries(h))try{navigator.mediaSession.setActionHandler(a,f)}catch{}}
function listenDraw(){const s=listenS;if(!s)return;let el=document.getElementById('listen-player');if(!el){el=document.createElement('div');el.id='listen-player';el.setAttribute('role','dialog');el.setAttribute('aria-label','聞き流し');document.body.appendChild(el);document.body.classList.add('listen-open')}
 const w=listenWord(),m=w.meanings[0],ex=listenExample(w),noJa=!listenVoice(/^ja/i),opt=(k,v,t)=>`<button type="button" class="ls-opt ${s[k]===v?'on':''}" aria-pressed="${s[k]===v}" onclick="listenSet('${k}',${JSON.stringify(v)})">${t}</button>`;
 el.innerHTML=`<div class="ls-top"><button type="button" class="textbtn" onclick="stopListen()">← 終了する</button><span>${esc(s.label)} · ${s.i+1} / ${s.ids.length}</span></div>
 <div class="ls-track"><div style="width:${(s.i+1)/s.ids.length*100}%"></div></div>
 <section class="ls-card" aria-live="polite"><div class="ls-th ${s.phase==='th'?'is-on':''}" lang="th">${esc(w.th)}</div><div class="ls-ro">${toneRo(w.ro)}</div><div class="ls-ja ${s.phase==='ja'?'is-on':''}">${esc(m.ja)}</div>${s.withEx&&ex?`<div class="ls-ex"><p class="ls-ex-th ${s.phase==='ex-th'?'is-on':''}" lang="th">${esc(ex.th)}</p><p class="ls-ex-ro" lang="th-Latn">${esc(ex.ro||'')}</p><p class="ls-ex-ja ${s.phase==='ex-ja'?'is-on':''}">${esc(ex.ja||'')}</p></div>`:''}</section>
 <div class="ls-ctrl"><button type="button" class="ls-btn" onclick="listenStep(-1)" aria-label="前の語">◀◀</button><button type="button" class="ls-btn ls-main" onclick="listenToggle()" aria-label="${s.playing?'一時停止':'再生'}">${s.playing?'❚❚':'▶'}</button><button type="button" class="ls-btn" onclick="listenStep(1)" aria-label="次の語">▶▶</button></div>
 <div class="ls-opts"><div><span>間隔</span>${opt('gap','short','短い')}${opt('gap','normal','ふつう')}${opt('gap','long','長い')}</div><div><span>タイ語</span>${opt('thTimes',1,'1回')}${opt('thTimes',2,'2回')}</div><div><span>用例</span>${opt('withEx',false,'読まない')}${opt('withEx',true,'読む')}</div><div><span>順番</span>${opt('shuffle',false,'一覧の順')}${opt('shuffle',true,'ランダム')}</div><div><span>最後まで来たら</span>${opt('loop',true,'最初から')}${opt('loop',false,'止める')}</div></div>
 <p class="ls-note">${noJa?'この端末に日本語の音声が見つからないため、日本語は画面にだけ表示します。':''}速さは「設定」の再生の速さに合わせます。画面を消しても続くかは端末によります（Androidの Chrome はたいてい続き、iPhone の Safari は止まることがあります）。学習記録は変わりません。</p>`}
