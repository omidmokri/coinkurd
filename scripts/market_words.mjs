// Author: Omid Dabbaghchi Mokri
/* The live market's words, one language to a reader.

   /market/ keeps the words of its workspace and of its 800 community indicators in four languages (assets/pro/i18n.js, assets/pro/ind2s.js),
   and every reader downloaded all four: 550 KB of the page's 1,900, compressed, on every first visit, in all 47 languages. On the finished
   site this puts them apart: words-en.js holds the English (which every other language falls back to) and the functions, words-fa.js,
   words-ckb.js and words-ar.js one language each. A line in the page asks for the reader's own before the workspace starts, by the same rule
   as detectLang() in assets/pro/app.js; a switch to another of the four asks for its words first (P.words). A reader of English or of one
   of the 43 other languages downloads 430 KB less, a reader of Persian, Kurdish or Arabic 290 KB less (measured 2026-12-26).

     node scripts/market_words.mjs [site root]        after npm ci in scripts/squeeze/, before squeeze_assets.mjs

   The repository keeps the two files whole and so does the site: a page from yesterday still finds them. Nothing is written unless the
   pieces, put together, give word for word what the two files give. Test: tests/test_market_words.mjs */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import crypto from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OWN = ['fa', 'ckb', 'ar'], BY = '/* Author: Omid Dabbaghchi Mokri */\n';
const A = 'assets/pro/i18n.js', B = 'assets/pro/ind2s.js';
const TAGS = /<script src="\/assets\/pro\/i18n\.js\?v=\w+" defer><\/script>\s*<script src="\/assets\/pro\/ind2s\.js\?v=\w+" defer><\/script>/;
const run = (...src) => { const w = {}, box = { window: w }; vm.createContext(box); for (const s of src) vm.runInContext(s, box); return w.PRO; };
const plain = x => JSON.parse(JSON.stringify(x)), hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

/* the statements of i18n.js that give words to one of the three: S.fa = {…}; and Object.assign(S.fa, {…}); */
export function without(src, acorn) {
  const t = acorn.parse(src, { ecmaVersion: 'latest' }), body = t.body.map(n => n.expression && n.expression.callee && n.expression.callee.body && n.expression.callee.body.body).find(Boolean);
  if (!body) throw new Error('i18n.js is no longer one function that is called at once');
  const of = n => n && n.type === 'MemberExpression' && n.object.name === 'S' && !n.computed && OWN.includes(n.property.name), cut = [];
  for (const n of body) { const e = n.type === 'ExpressionStatement' && n.expression; if (!e) continue; if (e.type === 'AssignmentExpression' && of(e.left)) cut.push(n); else if (e.type === 'CallExpression' && e.callee.type === 'MemberExpression' && e.callee.object.name === 'Object' && e.callee.property.name === 'assign' && of(e.arguments[0])) cut.push(n); }
  const first = body.find(n => n.type === 'VariableDeclaration' && n.declarations.some(d => d.id.name === 'S')); if (!first || cut.length < OWN.length) throw new Error('the words of i18n.js are not where they were');
  let o = '', at = 0; for (const n of cut) { o += src.slice(at, n.start); at = n.end; } o += src.slice(at);
  return o.slice(0, first.end) + ' ' + OWN.map(l => `S.${l} = {};`).join(' ') + o.slice(first.end);
}

export function split(a, b, acorn) {
  const whole = run(a, b), W = plain(whole.STR), two = run('var P = window.PRO = { STR: {} };', b).STR, pack = {}, at = {};
  for (const l of OWN) { pack[l] = `${BY}(function () { var P = window.PRO = window.PRO || {}, S = P.STR = P.STR || {}; S.${l} = Object.assign(S.${l} || {}, ${JSON.stringify(W[l])}); (P.HAVE = P.HAVE || {}).${l} = 1; })();\n`; at[l] = `/assets/pro/words-${l}.js?v=${hash(pack[l])}`; }
  const en = `${without(a, acorn)}
/* the community indicators' names, English */
(function () { var S = window.PRO.STR; S.en = Object.assign(S.en, ${JSON.stringify(plain(two.en))}); })();
/* the words of the other three languages stand in files of their own (scripts/market_words.mjs). words(l, then): true when they have to be
   fetched first, then() is called when they are here, or when they cannot be had: the workspace speaks English for them */
(function () {
  var P = window.PRO, W = ${JSON.stringify(at)}, H = P.HAVE = P.HAVE || {};
  P.words = function (l, then) {
    if (!W[l] || H[l]) return false;
    var s = document.createElement('script'); s.src = W[l]; s.onload = s.onerror = function () { H[l] = 1; then(); }; document.head.appendChild(s); return true;
  };
})();
`;
  /* the pieces against the whole */
  const put = run(en, ...OWN.map(l => pack[l])), only = run(en), same = (x, y) => { const X = plain(x), Y = plain(y), k = Object.keys(X); return k.length === Object.keys(Y).length && k.every(i => X[i] === Y[i]); };
  for (const l of ['en', ...OWN]) if (!same(whole.STR[l], put.STR[l])) throw new Error('the pieces do not give the words of ' + l);
  if (Object.keys(whole.STR).sort().join() !== Object.keys(put.STR).sort().join()) throw new Error('a language is missing');
  if (!same(whole.STR.en, only.STR.en) || only.tr('fa', 'save') !== only.tr('en', 'save') || typeof only.tr !== 'function') throw new Error('English does not stand alone');
  for (const k of Object.keys(whole).filter(k => k !== 'STR')) if (typeof whole[k] !== typeof put[k] || String(whole[k]) !== String(put[k])) throw new Error('i18n.js gives ' + k + ', the pieces do not');
  return { en, pack, at };
}

/* asked for in the page itself, in its place among the scripts that wait for the page (a written «defer» keeps its turn). The same rule as
   detectLang() of assets/pro/app.js */
export function chooser(at) {
  return `<script>(function(){var W=${JSON.stringify(at)},q=/[?&]lang=(fa|ckb|krd|en|ar)\\b/.exec(location.search),l=q&&q[1];try{if(!l)l=localStorage.getItem('ek_ar')==='1'?'ar':localStorage.getItem('ck_lang')}catch(e){}if(l==='krd')l='ckb';`
    + `if(W[l])document.write('<scr'+'ipt defer src="'+W[l]+'"><\\/scr'+'ipt>')})()</script>`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(process.argv[2] || '.'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
  try {
    const acorn = createRequire(path.join(HERE, 'squeeze', 'package.json'))('acorn'), r = split(rd(A), rd(B), acorn), en = `/assets/pro/words-en.js?v=${hash(r.en)}`, todo = [];
    const pages = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) pages(p); else if (f.name === 'index.html') { const s = fs.readFileSync(p, 'utf8'); if (TAGS.test(s)) todo.push([p, s]); } } };
    pages(path.join(root, 'market')); if (!todo.some(x => x[0] === path.join(root, 'market', 'index.html'))) throw new Error('/market/ does not ask for the two files as it did');
    fs.writeFileSync(path.join(root, 'assets/pro/words-en.js'), r.en); for (const l of OWN) fs.writeFileSync(path.join(root, `assets/pro/words-${l}.js`), r.pack[l]);
    /* a page in one of the 43 other languages has its own pack beside the English; only the pages of the site's four choose */
    for (const [p, s] of todo) fs.writeFileSync(p, s.replace(TAGS, () => `<script src="${en}" defer></script>` + (/<html[^>]*\sdata-pro-lang=/.test(s) ? '' : chooser(r.at))));
    console.log(`market_words: ${todo.length} pages, English ${Math.round(r.en.length / 1024)} KB, ` + OWN.map(l => `${l} ${Math.round(Buffer.byteLength(r.pack[l]) / 1024)} KB`).join(', '));
  } catch (e) { console.log('::warning title=market_words::the four languages stay together: ' + String(e && e.message || e).slice(0, 300)); }
}
