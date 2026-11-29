// 聞き流し (dist/listen.js): Thai then Japanese for each word of the current list, advancing on its own; no learning records change.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('dist/listen.js','utf8');const c={console,setTimeout,clearTimeout,Promise,window:{},document:{}};vm.createContext(c);vm.runInContext(src+';this.t={listenJa,LISTEN_GAPS,LISTEN_AHEAD,listenJaSpoken,listenParts,setS:v=>{listenS=v}}',c);
const {listenJa,LISTEN_GAPS,LISTEN_AHEAD,listenJaSpoken,listenParts}=c.t;
assert.equal(listenJa({ja:'私（男性話者）'}),'私');assert.equal(listenJa({ja:'〜ね・〜よ（確認）'}),'ね、よ');assert.equal(listenJa({ja:'多い・たくさん・とても'}),'多い、たくさん、とても');assert.equal(listenJa({ja:'行く／出かける'}),'行く');
assert(['short','normal','long'].every(k=>LISTEN_GAPS[k][0]>0&&LISTEN_GAPS[k][1]>=LISTEN_GAPS[k][0]));assert(LISTEN_AHEAD>=8,'several words are queued ahead so playback survives a screen-off');
// No spoken pause: a lone 「。」 is read aloud as 「まる」. Example order: Thai, Japanese, Thai again.
assert(!/['"]。['"]/.test(src),'no utterance of a bare 。');
c.voices=[{lang:'th-TH'},{lang:'ja-JP'}];c.loadVoices=()=>{};c.senseExamples={'tl-x#s1':{th:'ไปไหน',ro:'pai nǎi',ja:'どこ行くの'}};
c.t.setS({thTimes:1,withEx:true});{const ps=listenParts({id:'tl-x',th:'ไป',ro:'pai',meanings:[{ja:'行く',sourceSense:'s1'}]});
 assert.deepEqual(ps.map(p=>p.phase),['th','ja','ex-th','ex-ja','ex-th'],'word Thai, Japanese, then example Thai, Japanese, Thai');assert(ps.every(p=>p.text&&p.text!=='。'))}
// Option buttons: a string value must not be written in double quotes inside the double-quoted onclick (間隔 buttons did nothing).
assert(!/onclick="listenSet\('\$\{k\}',\$\{JSON\.stringify/.test(src),'option values are quoted safely in onclick');
assert(/#listen-player>\*\{flex-shrink:0\}/.test(fs.readFileSync('dist/theme.css','utf8')),'player parts keep their height (the card does not shrink and spill)');
// Japanese is spoken from kana (device voices read an isolated 私 as 「し」).
vm.runInContext(fs.readFileSync('dist/listen-speech.js','utf8').replace('const LISTEN_SPEECH','var LISTEN_SPEECH'),c);assert.equal(c.LISTEN_SPEECH['tl-00023'],'なに');assert.equal(listenJaSpoken({id:'tl-00023',meanings:[{ja:'何'}]}),'なに');
{const B=JSON.parse(fs.readFileSync('dist/word-bank.json','utf8'));const me=B.find(w=>w.th==='ผม');assert(/^わたし/.test(c.LISTEN_SPEECH[me.id]),'ผม 私 → わたし: '+c.LISTEN_SPEECH[me.id])}
assert(src.includes('listenFav()')&&src.includes("icon('star')"),'favourite (star) button in the player');
assert(/withEx:false/.test(src)&&/opt\('withEx',true,'読む'\)/.test(src),'example sentences are an option, off by default');
assert(!/applyWordResult|saveWords|wordState\.records/.test(src),'聞き流し does not touch learning records (only the star, via favoriteWord)');
const html=fs.readFileSync('dist/index.html','utf8');assert(/<script src="listen\.js\?v=/.test(html));
assert(fs.readFileSync('dist/words-app.js','utf8').includes('onclick="startListen()"'),'聞き流し button in 一覧から練習');
assert(fs.readFileSync('dist/app.js','utf8').includes("stopListen()"),'leaving the page stops the player');
console.log('PASS: 聞き流し — Japanese gloss cleaned for speech, no spoken 「。」, example Thai→Japanese→Thai, no record changes, button and script wired, stops on navigation');
