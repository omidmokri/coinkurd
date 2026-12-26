// Author: Omid Dabbaghchi Mokri
/* The live market's words, one language to a reader (scripts/market_words.mjs). node tests/test_market_words.mjs
   Needs acorn: (cd scripts/squeeze && npm ci --ignore-scripts); without it only the rules that need no parser are looked at. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module'; import { spawnSync } from 'node:child_process';
import { split, chooser } from '../scripts/market_words.mjs';
const R = path.resolve(new URL('..', import.meta.url).pathname), rd = f => fs.readFileSync(path.join(R, f), 'utf8'); let bad = 0; const ok = (c, n, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c || x === undefined ? '' : '  -> ' + JSON.stringify(x))); if (!c) bad++; };

/* the line in the page asks for the language that detectLang() of the workspace will read */
const at = { fa: '/assets/pro/words-fa.js?v=1', ckb: '/assets/pro/words-ckb.js?v=1', ar: '/assets/pro/words-ar.js?v=1' }, js = chooser(at).replace(/^<script>|<\/script>$/g, '');
const asked = (search, store) => { let o = ''; vm.runInNewContext(js, { location: { search }, localStorage: { getItem: k => k in store ? store[k] : null }, document: { write: s => { o += s; } } }); return (o.match(/words-(\w+)\.js/) || [])[1] || ''; };
const app = rd('assets/pro/app.js'), i = app.indexOf('function detectLang()'), det = app.slice(i, app.indexOf('\n  }\n', i) + 5);
const reads = (search, store) => { const s = Object.assign({}, store); return vm.runInNewContext('(function(){var PAGE_LANG=null;' + det + ';return detectLang()})()', { location: { search }, localStorage: { getItem: k => k in s ? s[k] : null, setItem: (k, v) => { s[k] = v; }, removeItem: k => { delete s[k]; } } }); };
for (const [q, s] of [['', {}], ['', { ck_lang: 'fa' }], ['', { ck_lang: 'ckb' }], ['', { ck_lang: 'en' }], ['', { ck_lang: 'en', ek_ar: '1' }], ['?lang=krd', {}], ['?lang=fa', { ck_lang: 'en' }], ['?lang=en', { ck_lang: 'fa' }], ['?lang=ar', { ck_lang: 'fa' }], ['?sym=BTC&lang=ckb', { ek_ar: '1' }], ['?lang=de', { ck_lang: 'fa' }], ['', { ck_lang: 'xx' }]]) { const a = asked(q, s), b = reads(q, s); ok((a || 'en') === b, `«${q}» ${JSON.stringify(s)}: ${b}`, [a, b]); }
ok(!/<script[^>]+src="\/assets\/[^"?]+\.js/.test(chooser(at).slice(8)), 'the release guard (data_keep.py) does not take the line for a script of its own');
ok(/P\.words && P\.words\(l, turn\)/.test(app), 'a switch in place asks for the words first');

let acorn = null; try { acorn = createRequire(path.join(R, 'scripts/squeeze/package.json'))('acorn'); } catch (e) { }
if (!acorn) console.log('skip  acorn is not there: the pieces are not cut');
else {
  const a = rd('assets/pro/i18n.js'), b = rd('assets/pro/ind2s.js'); let r = null; try { r = split(a, b, acorn); } catch (e) { console.log(e.message); }
  ok(!!r, 'the pieces give word for word what the two files give');
  if (r) {
    ok(Buffer.byteLength(r.en) < .3 * (Buffer.byteLength(a) + Buffer.byteLength(b)), 'English alone is less than a third of the whole');
    const w = {}, tags = [], box = { window: w, document: { createElement: () => ({}), head: { appendChild: s => tags.push(s) } } }; vm.createContext(box); vm.runInContext(r.en, box); const P = w.PRO; let turned = 0;
    ok(P.tr('fa', 'resize') === P.tr('en', 'resize') && P.STR.fa && P.STR.ckb && P.STR.ar, 'a language without its words speaks English, and stands ready for words the other scripts add');
    ok(P.words('en', () => turned++) === false && P.words('de', () => turned++) === false, 'nothing is fetched for English');
    ok(P.words('fa', () => turned++) === true && tags[0].src === r.at.fa && turned === 0, 'Persian is fetched, and the switch waits'); vm.runInContext(r.pack.fa, box); tags[0].onload(); ok(turned === 1 && P.tr('fa', 'resize') !== P.tr('en', 'resize') && P.words('fa', () => turned++) === false, 'then it turns, and is not fetched again');
    ok(P.words('ckb', () => turned++) === true, 'Sorani'); tags[1].onerror(); ok(turned === 2, 'and it turns even when the words cannot be had');
    let t = ''; try { split(a.replace('P.STR = S;', 'P.STR = S; S.en.zz = S.fa.resize;'), b, acorn); } catch (e) { t = e.message; } ok(/pieces|stand alone/.test(t), 'words that lean on another language stop the cutting instead of being lost', t);
  }
  /* on a small site */
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mw-')); fs.mkdirSync(d + '/assets/pro', { recursive: true }); fs.mkdirSync(d + '/market/kr', { recursive: true }); for (const f of ['i18n', 'ind2s']) fs.copyFileSync(path.join(R, `assets/pro/${f}.js`), d + `/assets/pro/${f}.js`);
  const tag = rd('market/index.html').match(/<script src="\/assets\/pro\/i18n\.js[^\n]*\n/)[0]; fs.writeFileSync(d + '/market/index.html', '<!doctype html><html lang="fa"><body>' + tag + '</body></html>'); fs.writeFileSync(d + '/market/kr/index.html', '<!doctype html><html lang="ko" data-pro-lang="kr"><body>' + tag + '</body></html>');
  const go = () => spawnSync('node', [path.join(R, 'scripts/market_words.mjs'), d], { encoding: 'utf8' }).stdout, o1 = go(), m = fs.readFileSync(d + '/market/index.html', 'utf8'), k = fs.readFileSync(d + '/market/kr/index.html', 'utf8');
  ok(/2 pages/.test(o1) && /words-en\.js\?v=[0-9a-f]{10}" defer/.test(m) && !/pro\/i18n\.js/.test(m) && /words-fa/.test(m), 'the page asks for English and chooses the rest', o1); ok(/words-en/.test(k) && !/words-fa/.test(k), 'a page in another language asks for English only');
  ok(fs.readFileSync(d + '/assets/pro/i18n.js', 'utf8') === a, 'the whole file stays for a page from yesterday'); const again = go(); ok(/warning/.test(again) && fs.readFileSync(d + '/market/index.html', 'utf8') === m, 'a second pass changes nothing', again); fs.rmSync(d, { recursive: true });
}
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
