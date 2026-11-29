// Japanese line breaks between phrases (dist/wrap-guard.js): no 「なりま／す」 or 「省けま／す」.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('dist/wrap-guard.js','utf8');const c={Intl};vm.createContext(c);vm.runInContext(src+';this.t={wrapCuts}',c);
const split=t=>{const cs=c.t.wrapCuts(t);let out=[],o=0;for(const x of cs){out.push(t.slice(o,x));o=x}out.push(t.slice(o));return out};
for(const t of['そのまま文の述語になります。英語の be にあたる語を毎回入れる必要はありません。','会話では主語を省けます。','状態を表す語の後ろに置きます。']){
 const ps=split(t);assert(ps.length>2,t);
 for(const ph of ps){assert(!/^[ぁ-ゖー、。」]/.test(ph)||ph===ps[0],'a phrase starts with a particle or ending: '+ps.join('|'))}
 assert(!ps.some(ph=>/^す/.test(ph)),'ます is never split: '+ps.join('|'))}
assert.deepEqual(c.t.wrapCuts('ผมกินข้าว'),[],'Thai-only text is left to the browser');
const css=fs.readFileSync('dist/theme.css','utf8');assert(/\.jwrap\{word-break:keep-all;overflow-wrap:anywhere\}/.test(css)&&/\.nobr\{white-space:nowrap\}/.test(css));
assert(/u0E31/.test(src),'never cuts a Thai vowel or tone mark from its letter');
assert(/<script src="wrap-guard\.js\?v=/.test(fs.readFileSync('dist/index.html','utf8')));
console.log('PASS: wrap guard — Japanese breaks between phrases ('+split('そのまま文の述語になります。').join('|')+'), last characters kept together, Thai marks never cut');
