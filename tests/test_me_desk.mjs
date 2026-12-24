/* Author: Omid Dabbaghchi Mokri. node tests/test_me_desk.mjs [folder with node_modules/jsdom] — «My space» (/me/) in jsdom with its real page and
   scripts: the desk card with the way to every trading part and what this browser holds of each, the one name of the visitor, and the figures
   at the top that also count the full journal. Nothing may be sent anywhere by any of it. */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const at = process.argv[2] || '/tmp/jt', req = createRequire(path.resolve(at, 'x.js')), { JSDOM } = req('jsdom');
const ROOT = path.resolve(new URL('..', import.meta.url).pathname), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), wait = ms => new Promise(r => setTimeout(r, ms));
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗', m); } };
const html = rd('me/index.html');
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const bare = html.replace(/<script\b[^>]*src=[^>]*><\/script>/g, '').replace(/<script>[\s\S]*?<\/script>/g, '');

async function open(lang, store) {
  const d = new JSDOM(bare, { url: 'https://entekhab.net/me/', runScripts: 'outside-only', pretendToBeVisual: true }), w = d.window, errs = [], asked = [];
  w.addEventListener('error', e => errs.push(e.message)); w.console.error = (...a) => errs.push(a.join(' '));
  w.localStorage.setItem('ck_lang', lang); for (const k in store) w.localStorage.setItem(k, JSON.stringify(store[k]));
  w.fetch = (u, o) => { asked.push([String(u), o && o.method]); return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve(null) }); };
  w.scrollTo = () => 0; w.HTMLElement.prototype.scrollIntoView = () => 0;
  w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() { }, addListener() { } }));
  w.IntersectionObserver = class { observe() { } disconnect() { } unobserve() { } };
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({ measureText: () => ({ width: 5 }), createLinearGradient: () => ({ addColorStop() { } }) }, { get: (o, k) => k in o ? o[k] : () => 0, set: () => true });
  w.document.documentElement.lang = lang; w.document.documentElement.dataset.lang = lang;
  try { w.eval([rd('assets/ui.js'), ...inline, rd('me/mine.js'), rd('me/trade.js')].join('\n;\n')); } catch (e) { errs.push('script: ' + e.stack.slice(0, 300)); }
  await wait(120);
  return { w, errs, asked, $: s => w.document.querySelector(s), $$: s => [...w.document.querySelectorAll(s)] };
}

const T = Date.now() - 864e5, tr = (i, o) => Object.assign({ id: 't' + i, s: 1, y: 'BTC', k: 'l', q: 1, e: 100, x: 110, t1: T, f: 0 }, o);
const store = {
  ek_journal: [{ d: '2026-12-01', p: 'BTCUSDT', s: 'long', q: 1, e: 100, x: 90, f: 0, sl: null, n: '' }], ek_jx: { js: [], act: '1', pb: [{ id: 'a' }, { id: 'b' }] },
  ek_jx_t_1_202612: [tr(1), tr(2, { s: -1 }), tr(3, { k: 'p' }), tr(4, { rr: 1.5, q: undefined })], ek_jx_t_1_202612_1: [tr(5)],
  ek_ideas: [{ id: 'i1', c: 'BTC', s: 'long', e: 1, sl: 0.5, tp: null, why: '', at: T, st: 'idea' }], ek_pad_3: [{ id: 'n1', k: 'n', x: 'hi' }, { id: 'b1', k: 'b' }], ek_pad_7: [{ id: 'n2', k: 'n', x: 'yo' }],
  ek_floor_own0_cache: [{ id: 'q', kind: 30078, tags: [['d', 'pb:x']] }, { id: 'q2', kind: 30078, tags: [['d', 'pb:x']] }, { id: 'z', kind: 7, tags: [] }], ek_chat_nick: 'anon1234'
};
const latin = s => s.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

for (const lang of ['fa', 'ckb', 'en']) {
  const p = await open(lang, store); ok(p.$('#mnD .mn-dk'), lang + ' the desk is there');
  if (!p.$('#mnD .mn-dk')) { console.log(p.errs.slice(0, 3)); continue; }
  const L = p.$$('#mnD .mn-dk a');
  ok(L.map(a => a.getAttribute('href')).join() === '/journal/,/journal/#plan,/journal/#book,/notes/,/floor/,/strategy-lab/,/market/,/calendar/', lang + ' every part');
  const num = L.map(a => (latin(a.querySelector('small').textContent).match(/\d+/) || ['-'])[0]).join(); ok(num === '6,1,2,2,1,-,-,-', lang + ' what is held of each: ' + num);
  ok(p.$('#mnNi').value === '', lang + ' the chat’s own anon name is not a name');
  const go = v => { p.$('#mnNi').value = v; p.$('#mnNf').dispatchEvent(new p.w.Event('submit', { cancelable: true, bubbles: true })); }, now = () => JSON.parse(p.w.localStorage.getItem('ek_chat_nick'));
  for (const b of ['x', 'me@mail.com', '0912 345 6789', '۰۹۱۲۳۴۵۶۷۸۹', 'https://t.co', '  ']) { go(b); ok(now() === 'anon1234' && p.$('.mn-nmm').textContent.length > 5, lang + ' refused: ' + b); }
  go(' @Rojan <b>x</b> '); ok(now() === 'Rojan <b>x</b>' && p.$('#mnNi').value === 'Rojan <b>x</b>' && !p.$('#mnD input b') && p.$('.mn-nmm').textContent.length > 5, lang + ' saved, as plain text'); ok(p.$('#ch-nick').value === 'Rojan <b>x</b>', lang + ' the chat’s box too');
  const win = latin(p.$$('#mxKpi .mx-k')[2].querySelector('b').textContent); ok(/60/.test(win), lang + ' win rate over both journals, no paper: ' + win);
  ok(!/undefined|NaN|\[object/.test(p.$('#mnD').textContent + p.$('#mxKpi').textContent + p.$('#mxFlow').textContent + p.$('#hub').textContent), lang + ' no holes');
  ok(['/floor/', '/journal/', '/notes/', '/strategy-lab/'].every(u => p.$$('#hub .hb-f').some(a => a.getAttribute('href') === u)), lang + ' on the map');
  ok(p.asked.every(a => !a[1] || a[1] === 'GET'), 'nothing is sent'); ok(!p.errs.length, lang + ' errors: ' + p.errs.slice(0, 3).join(' | '));
}
const none = await open('fa', {});
ok(none.$$('#mnD .mn-dk small').every(s => s.textContent.length > 3 && !/\d/.test(latin(s.textContent))), 'empty: what each part is for'); ok(!none.errs.length, 'errors: ' + none.errs.slice(0, 2));
const odd = await open('fa', { ek_journal: 5, ek_jx: 'x', ek_jx_t_1_202612: { a: 1 }, ek_pad_0: [null, 3], ek_chat_nick: { a: 1 }, ek_ideas: 'z', ek_floor_own0_cache: [1, null, { kind: 30078 }] });
ok(odd.$$('#mnD .mn-dk a').length === 8 && !odd.errs.length, 'spoiled storage: ' + odd.errs.slice(0, 2));
console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks`);
process.exit(bad ? 1 : 0);
