// Daily automatic file export (owner request 2026-12-01: 「自動バックアップは、書き出しのことです」): once a day the same
// file as 「データを書き出す」 is saved on its own. Browsers only allow a download from a user action, so it is started by the
// first tap (or key press) of the day. On by default; 設定 can turn it off.
const AUTO_EXPORT_DAY='thai-steps-autoexport-day',AUTO_EXPORT_OFF='thai-steps-autoexport-off';
function autoExportOn(){try{return localStorage.getItem(AUTO_EXPORT_OFF)!=='1'}catch(e){return false}}
function autoExportLast(){try{return localStorage.getItem(AUTO_EXPORT_DAY)||''}catch(e){return ''}}
function autoExportSet(on){try{if(on)localStorage.removeItem(AUTO_EXPORT_OFF);else localStorage.setItem(AUTO_EXPORT_OFF,'1')}catch(e){}toast(on?'毎日1回、自動で書き出します。':'自動の書き出しをオフにしました。')}
function autoExportDue(){return autoExportOn()&&autoExportLast()!==autoBackupDay()&&typeof hasProgress==='function'&&hasProgress()&&typeof exportData==='function'}
function autoExportOnTap(){if(!autoExportDue())return;try{localStorage.setItem(AUTO_EXPORT_DAY,autoBackupDay())}catch(e){return}
 // Same file and checks as the button; exportData also resets the 14-day reminder.
 exportData();toast('今日の学習記録を自動で書き出しました（設定でオフにできます）。')}
// In-browser daily copies (2026-11-30): once a day, when the app is opened or put away, a copy of the
// learning records (grammar, words, script — the same data as 「データを書き出す」) is kept in this browser's IndexedDB,
// apart from the localStorage the app writes to. The last AUTO_BACKUP_KEEP days are kept, plus copies taken just before
// a reset, an import or a restore. 設定 lists them and can put one back (through importData, so the same checks apply) or save it as
// a file.
const AUTO_BACKUP_DB='thai-steps-backup',AUTO_BACKUP_STORE='daily',AUTO_BACKUP_KEEP=14,AUTO_BACKUP_BEFORE=5,AUTO_BACKUP_AT='thai-steps-autobackup-day';
function autoBackupDay(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function autoBackupData(){return {app:KEY,version:1,state,words:wordState,script:typeof scriptState!=='undefined'?scriptState:undefined}}
function autoBackupSummary(d){const s=d&&d.state||{},w=d&&d.words&&d.words.records||{},sc=d&&d.script&&d.script.done||[];
 return {lessons:(s.done||[]).length,words:Object.keys(w).length,favs:Object.values(w).filter(r=>r&&r.favorite).length,script:sc.length}}
function autoBackupOpen(){return new Promise((res,rej)=>{if(typeof indexedDB==='undefined')return rej(Error('no idb'));const r=indexedDB.open(AUTO_BACKUP_DB,1);
 r.onupgradeneeded=()=>{r.result.createObjectStore(AUTO_BACKUP_STORE,{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function autoBackupTx(mode,fn){return autoBackupOpen().then(db=>new Promise((res,rej)=>{const t=db.transaction(AUTO_BACKUP_STORE,mode),st=t.objectStore(AUTO_BACKUP_STORE);let out;
 const q=fn(st);if(q)q.onsuccess=()=>{out=q.result};t.oncomplete=()=>{db.close();res(out)};t.onerror=t.onabort=()=>{db.close();rej(t.error)}}))}
function autoBackupList(){return autoBackupTx('readonly',st=>st.getAll()).then(a=>(a||[]).sort((x,y)=>y.at-x.at))}
// Save a copy now. 'daily' replaces today's daily copy; each 'before' copy (taken just before a reset, an import or a
// restore) is kept on its own, the newest AUTO_BACKUP_BEFORE of them. A copy identical to the newest one is not repeated.
async function autoBackupSave(kind='daily'){if(typeof hasProgress!=='function'||!hasProgress())return false;const day=autoBackupDay(),now=Date.now(),id=kind==='daily'?day:'before-'+now;
 const data=JSON.parse(JSON.stringify(autoBackupData())),json=JSON.stringify(data),prev=(await autoBackupList())[0];
 if(kind==='before'&&prev&&JSON.stringify(prev.data)===json)return false;
 await autoBackupTx('readwrite',st=>st.put({id,day,kind,at:now,data}));
 const all=await autoBackupList(),old=[...all.filter(b=>b.kind==='daily').slice(AUTO_BACKUP_KEEP),...all.filter(b=>b.kind==='before').slice(AUTO_BACKUP_BEFORE)];
 if(old.length)await autoBackupTx('readwrite',st=>{old.forEach(b=>st.delete(b.id))});
 if(kind==='daily')try{localStorage.setItem(AUTO_BACKUP_AT,day)}catch(e){}
 return true}
function autoBackupDue(){let last='';try{last=localStorage.getItem(AUTO_BACKUP_AT)||''}catch(e){}return last!==autoBackupDay()}
function autoBackupTick(){if(autoBackupDue())autoBackupSave('daily').catch(()=>{})}
// A copy just before the records are replaced or cleared, so a mistaken reset can be undone the same day.
function autoBackupWrap(name){const f=window[name];if(typeof f!=='function')return;
 window[name]=async function(...a){try{await autoBackupSave('before')}catch(e){}return f.apply(this,a)}}
function autoBackupLabel(b){const d=new Date(b.at),s=autoBackupSummary(b.data);
 return `${d.toLocaleDateString('ja-JP',{month:'numeric',day:'numeric',weekday:'short'})} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}${b.kind==='before'?'（リセット・読み込み・戻す操作の直前）':''}`+
  `<small>文法 ${s.lessons}課・単語 ${s.words.toLocaleString()}語（お気に入り ${s.favs}）${s.script?`・文字 ${s.script}課`:''}</small>`}
async function fillAutoBackups(){const el=document.getElementById('auto-backups');if(!el)return;let list=[];
 try{list=await autoBackupList()}catch(e){el.innerHTML='<p class="subtext">このブラウザでは自動バックアップを使えません（プライベートブラウズなど）。「データを書き出す」でファイルに保存してください。</p>';return}
 el.innerHTML=list.length?`<ul class="ab-list">${list.map(b=>`<li><span>${autoBackupLabel(b)}</span><span class="ab-act"><button class="textbtn" onclick="autoBackupRestore('${b.id}')">この時点に戻す</button><button class="textbtn" onclick="autoBackupDownload('${b.id}')">ファイルに保存</button></span></li>`).join('')}</ul>`:'<p class="subtext">まだありません。学習を始めると、1日1回ここに保存されます。</p>'}
async function autoBackupGet(id){return autoBackupTx('readonly',st=>st.get(id))}
async function autoBackupRestore(id){const b=await autoBackupGet(id).catch(()=>null);if(!b){toast('バックアップが見つかりません。');return}
 // importData asks for confirmation, checks the data and replaces the records.
 const json=JSON.stringify(b.data);await importData({text:async()=>json});fillAutoBackups()}
async function autoBackupDownload(id){const b=await autoBackupGet(id).catch(()=>null);if(!b)return;
 const blob=new Blob([JSON.stringify(b.data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='thai-steps-progress-'+b.day+'.json';a.click();
 try{localStorage.setItem(BACKUP_KEY,String(Date.now()))}catch(e){}setTimeout(()=>URL.revokeObjectURL(url),3000);toast('バックアップをファイルに保存しました。')}
if(typeof window!=='undefined'&&typeof document!=='undefined'){
 for(const n of['resetData','resetWordData','importData','resetReviewWords'])autoBackupWrap(n);
 setTimeout(autoBackupTick,3000);
 for(const ev of['click','keydown'])document.addEventListener(ev,autoExportOnTap,true);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')autoBackupTick()});
 // A tab left open past midnight takes the next day's copy too.
 setInterval(autoBackupTick,30*60*1000)}
