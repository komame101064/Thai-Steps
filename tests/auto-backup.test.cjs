// Daily automatic backup (dist/auto-backup.js): once a day into IndexedDB, copies before resets/imports, restore via importData.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('dist/auto-backup.js','utf8');const c={KEY:'thai-steps-v1',JSON,Promise,Date,Object,Set};vm.createContext(c);vm.runInContext(src+';this.t={autoBackupDay,autoBackupSummary,AUTO_BACKUP_KEEP,AUTO_BACKUP_BEFORE}',c);
const t=c.t;assert.equal(t.autoBackupDay(new Date(2026,0,5)),'2026-01-05');assert(t.AUTO_BACKUP_KEEP>=7&&t.AUTO_BACKUP_BEFORE>=3);
assert.deepEqual({...t.autoBackupSummary({state:{done:[1,2]},words:{records:{a:{favorite:true},b:{}}},script:{done:['s01']}})},{lessons:2,words:2,favs:1,script:1});
assert(/indexedDB\.open\(AUTO_BACKUP_DB/.test(src)&&!/localStorage\.setItem\((KEY|'thai-steps-v1'|'thai-steps-words-v1')/.test(src),'copies go to IndexedDB; the app\'s own storage keys are untouched');
for(const n of['resetData','resetWordData','importData','resetReviewWords'])assert(src.includes(`'${n}'`),'a copy is taken before '+n);
assert(/await importData\(\{text:/.test(src),'restore goes through importData (same checks and confirmation)');
assert(/kind==='before'&&prev&&JSON\.stringify\(prev\.data\)===json/.test(src),'a restore does not overwrite the copy taken before a reset');
const html=fs.readFileSync('dist/index.html','utf8');assert(html.indexOf('auto-backup.js?v=')>html.indexOf('app.js?v='),'loaded after app.js');
const app=fs.readFileSync('dist/app.js','utf8');assert(app.includes('id="auto-backups"')&&app.includes('fillAutoBackups'),'listed in 設定');
assert(app.includes('function exportData(')&&app.includes('function importData('),'file export/import kept');
// Daily automatic file export (2026-12-01): started by the first tap of the day (browsers need a user action), on by default.
assert(/document\.addEventListener\(ev,autoExportOnTap,true\)/.test(src)&&/exportData\(\);toast\(/.test(src),'the first tap of the day exports the file');
assert(/AUTO_EXPORT_OFF\)!=='1'/.test(src),'on unless turned off');assert(app.includes('autoExportSet(this.checked)'),'switch in 設定');
console.log('PASS: auto backup — daily file export on the first tap (switch in 設定); daily copy in IndexedDB ('+t.AUTO_BACKUP_KEEP+' days + '+t.AUTO_BACKUP_BEFORE+' pre-change copies), before resets/imports, restore through importData, listed in 設定');
