"""Build dist/listen-speech.js: how the 聞き流し player says each word's Japanese gloss.

Device voices read an isolated kanji word by guesswork (私 → 「し」), so the first gloss of every general word is spoken
from kana: each SudachiPy morpheme that contains kanji is replaced by its reading, everything else (kana, digits, latin)
stays as written. SPEECH_FIX holds readings checked by hand where the dictionary or the voice goes wrong
(scripts/listen-speech/fixes.json, term → kana; it wins over Sudachi). Example sentences are not converted: whole sentences
give the voice enough context.

Dev-only dependency: SudachiPy (see build-ja-readings.py). Run after the word banks change.
Output: const LISTEN_SPEECH={id:"kana gloss"} — only words whose spoken form differs from the written one.
"""
import json,pathlib,re
from sudachipy import dictionary,tokenizer
P=pathlib.Path(__file__).resolve().parents[1]
S=dictionary.Dictionary(dict='core').create();MODE=tokenizer.Tokenizer.SplitMode.C
KANJI=re.compile(r'[㐀-鿿々〆ヶ]')
FIX=json.loads((P/'scripts/listen-speech/fixes.json').read_text())
# Readings the voice needs in everyday Japanese (Sudachi gives a formal or wrong one); longest match first.
BASE={'私':'わたし','何':'なに','方':'かた','人':'ひと','一人':'ひとり','二人':'ふたり','大人':'おとな','今日':'きょう','明日':'あした','昨日':'きのう',
      '明後日':'あさって','一昨日':'おととい','今年':'ことし','今朝':'けさ','上手':'じょうず','下手':'へた','部屋':'へや','時計':'とけい','果物':'くだもの',
      '眼鏡':'めがね','風邪':'かぜ','田舎':'いなか','美味しい':'おいしい','可愛い':'かわいい','面白い':'おもしろい','お土産':'おみやげ','土産':'みやげ','人々':'ひとびと'}
TERMS={**BASE,**FIX}
# A term read two ways by meaning (時 じ/とき, 間 あいだ/ま…): the whole spoken gloss for that word id (scripts/listen-speech/by-id.json).
BY_ID=json.loads((P/'scripts/listen-speech/by-id.json').read_text())
def hira(s):return ''.join(chr(ord(c)-0x60) if 'ァ'<=c<='ヶ' else c for c in s)
def clean(ja):
    # Same text the player speaks (listenJa in dist/listen.js).
    ja=re.sub(r'（[^）]*）|\([^)]*\)','',str(ja));ja=re.sub('[〜～~]','',ja);ja=re.split(r'[／/]',ja)[0];return ja.replace('・','、').strip()
def speak(text):
    """Each 、-separated term: a hand-checked whole-term reading if there is one, else Sudachi morpheme by morpheme
    (a morpheme that is itself a checked term, such as 私 in 私は, uses the checked reading)."""
    parts=[]
    for term in text.split('、'):
        if term in TERMS:parts.append(TERMS[term]);continue
        out=''
        for m in S.tokenize(term,MODE):
            s=m.surface()
            out+=TERMS[s] if s in TERMS else hira(m.reading_form()) if KANJI.search(s) else s
        parts.append(out)
    return '、'.join(parts)
def main():
    out={}
    for n in ('word-bank.json','word-bank-more.json'):
        for w in json.loads((P/'dist'/n).read_text()):
            ms=[m for m in w['meanings'] if not m.get('isSlang')] or w['meanings']
            t=clean(ms[0]['ja'])
            if w['id'] in BY_ID:out[w['id']]=BY_ID[w['id']];continue
            if KANJI.search(t):
                r=speak(t)
                if r!=t:out[w['id']]=r
    (P/'dist/listen-speech.js').write_text('// Kana for the 聞き流し player\'s Japanese (scripts/build-listen-speech.py); device voices misread isolated kanji words.\nconst LISTEN_SPEECH='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
    print(len(out),'glosses spoken from kana')
if __name__=='__main__':main()
