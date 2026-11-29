// Japanese lines break between phrases, not inside a word (owner request 2026-11-29: 「省けま／す」「なりま／す」).
// Browsers break Japanese between any two characters. For each block of running text this marks phrase boundaries with
// <wbr> and sets word-break:keep-all (class .jwrap, theme.css), so a line can only end at a boundary: the text is cut into
// words with Intl.Segmenter, and a word starting with hiragana (particles, verb endings: は・に・なり・ます) stays joined
// to the word before it, which gives phrase-sized units (「述語になります」). overflow-wrap:anywhere still breaks a unit
// too long for the line. The last 3 characters are also held together (<span class="nobr">) so no line is one character.
// Runs on every render (a MutationObserver), once per element.
const WRAP_SEL='p,li,dd,dt,blockquote,figcaption,h1,h2,h3,h4,h5,td,th,div';
const WRAP_SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('ja',{granularity:'word'}):null;
const WRAP_JA=/[\u3040-\u30ff\u3400-\u9fff]/;
// A phrase may start at a word that does not begin with hiragana, a small kana, a long-vowel mark or closing punctuation,
// or right after punctuation.
const WRAP_JOIN=/^[\u3040-\u309fー・、。，．！？!?」』）)\]】〕…〜～:：;；.,%％ゃゅょっァィゥェォャュョッ]/;
const WRAP_AFTER=/[、。，！？」』）】〕…]$/;
// Offsets in the text where a line may break (between phrases).
function wrapCuts(all){const cuts=[];if(!WRAP_SEG||!WRAP_JA.test(all))return cuts;let prev='';
 for(const g of WRAP_SEG.segment(all)){const w=g.segment;
  if(prev&&g.index>0&&WRAP_JA.test(prev+w)&&!/\s$/.test(prev)&&!/^\s/.test(w)&&(!WRAP_JOIN.test(w)||WRAP_AFTER.test(prev)))cuts.push(g.index);prev=w}
 return cuts}
function wrapPhrases(el,nodes){const all=nodes.map(n=>n.nodeValue).join(''),cuts=wrapCuts(all);if(!cuts.length)return;el.classList.add('jwrap');
 // Insert from the end so earlier offsets stay valid.
 const starts=[];{let o=0;for(const n of nodes){starts.push(o);o+=n.nodeValue.length}}
 for(let c=cuts.length-1;c>=0;c--){const at=cuts[c];let i=nodes.length-1;while(i>0&&starts[i]>at)i--;const n=nodes[i],off=at-starts[i];
  if(off<=0||off>=n.nodeValue.length){if(off===0&&n.parentNode)n.parentNode.insertBefore(document.createElement('wbr'),n);continue}
  const rest=n.splitText(off);n.parentNode.insertBefore(document.createElement('wbr'),rest)}}
const WRAP_PUNCT=/[、。，．・！？!?」』）)\]】〕…ー〜～:：;；.,]/;
function wrapGuard(el){if(el.dataset.nobr)return;el.dataset.nobr='1';
 if(el.closest('[contenteditable],input,textarea,button,select,.nobr'))return;
 // Only leaf blocks of running text: nested blocks get their own pass.
 if(el.querySelector('p,li,div,ul,ol,table,section,details,br,button,input,select,textarea,svg,img'))return;
 const text=el.textContent.replace(/\s+/g,'');if(text.length<8)return;
 const nodes=[],tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);for(let n;(n=tw.nextNode());)if(n.nodeValue)nodes.push(n);
 wrapPhrases(el,nodes);
 let need=3,started=false;const tw2=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);nodes.length=0;for(let n;(n=tw2.nextNode());)if(n.nodeValue)nodes.push(n);
 for(let i=nodes.length-1;i>=0&&need>0;i--){const n=nodes[i],v=n.nodeValue;let cut=v.length;
  while(cut>0&&need>0){const ch=v[cut-1];if(/\s/.test(ch)){if(started)break;cut--;continue}started=true;if(!WRAP_PUNCT.test(ch))need--;cut--}
  // Never cut between a Thai letter and its vowel or tone mark (they would render apart).
  while(cut>0&&/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(v[cut]||''))cut--;
  if(cut>0&&/\s/.test(v[cut-1])&&need>0)need=0; // a space before: a word boundary is a fine place to break
  const tail=v.slice(cut);if(!tail.trim())continue;
  // Latin words never split mid-word anyway; a Thai or Japanese run is what needs holding together.
  const tailNode=cut>0?n.splitText(cut):n,sp=document.createElement('span');sp.className='nobr';tailNode.parentNode.insertBefore(sp,tailNode);sp.appendChild(tailNode)}}
function wrapGuardAll(root){if(!root||!root.querySelectorAll)return;if(root.matches&&root.matches(WRAP_SEL))wrapGuard(root);root.querySelectorAll(WRAP_SEL).forEach(wrapGuard)}
if(typeof document!=='undefined'&&typeof MutationObserver!=='undefined'){let pend=false;
 const run=()=>{pend=false;wrapGuardAll(document.body)};
 new MutationObserver(()=>{if(!pend){pend=true;requestAnimationFrame(run)}}).observe(document.documentElement,{childList:true,subtree:true});
 document.addEventListener('DOMContentLoaded',run)}
