// 聞き流し (dist/listen.js): Thai then Japanese for each word of the current list, advancing on its own; no learning records change.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('dist/listen.js','utf8');const c={console,setTimeout,clearTimeout,Promise,window:{},document:{}};vm.createContext(c);vm.runInContext(src+';this.t={listenJa,LISTEN_PAUSE,LISTEN_AHEAD,listenJaSpoken}',c);
const {listenJa,LISTEN_PAUSE,LISTEN_AHEAD,listenJaSpoken}=c.t;
assert.equal(listenJa({ja:'私（男性話者）'}),'私');assert.equal(listenJa({ja:'〜ね・〜よ（確認）'}),'ね、よ');assert.equal(listenJa({ja:'多い・たくさん・とても'}),'多い、たくさん、とても');assert.equal(listenJa({ja:'行く／出かける'}),'行く');
assert(['short','normal','long'].every(k=>LISTEN_PAUSE[k]>=1));assert(LISTEN_AHEAD>=8,'several words are queued ahead so playback survives a screen-off');
// Japanese is spoken from kana (device voices read an isolated 私 as 「し」).
vm.runInContext(fs.readFileSync('dist/listen-speech.js','utf8').replace('const LISTEN_SPEECH','var LISTEN_SPEECH'),c);assert.equal(c.LISTEN_SPEECH['tl-00023'],'なに');assert.equal(listenJaSpoken({id:'tl-00023',meanings:[{ja:'何'}]}),'なに');
{const B=JSON.parse(fs.readFileSync('dist/word-bank.json','utf8'));const me=B.find(w=>w.th==='ผม');assert(/^わたし/.test(c.LISTEN_SPEECH[me.id]),'ผม 私 → わたし: '+c.LISTEN_SPEECH[me.id])}
assert(src.includes('listenFav()')&&src.includes("icon('star')"),'favourite (star) button in the player');
assert(/withEx:false/.test(src)&&/opt\('withEx',true,'読む'\)/.test(src),'example sentences are an option, off by default');
assert(!/applyWordResult|saveWords|wordState\.records/.test(src),'聞き流し does not touch learning records (only the star, via favoriteWord)');
const html=fs.readFileSync('dist/index.html','utf8');assert(/<script src="listen\.js\?v=/.test(html));
assert(fs.readFileSync('dist/words-app.js','utf8').includes('onclick="startListen()"'),'聞き流し button in 一覧から練習');
assert(fs.readFileSync('dist/app.js','utf8').includes("stopListen()"),'leaving the page stops the player');
console.log('PASS: 聞き流し — Japanese gloss cleaned for speech, gaps defined, no record changes, button and script wired, stops on navigation');
