/* /charts/halving-cycles/: the cuts (assets/obs/epochmath.js) on the site's own data file, and every view drawn on a
   stand-in canvas so a mistake in any mode or layer shows here, not on the page.
   Author: Omid Dabbaghchi Mokri
   Run: python3 scripts/obs_cycles.py && node tests/test_obs_cycles.js */
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const EP = require(path.join(ROOT, 'assets/obs/epochmath.js'));
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/obs/cycles_btc.json'), 'utf8'));
let fail = 0, ok = 0;
function check(c, m) { if (c) ok++; else { fail++; console.log('FAIL', m); } }
const iso = (D, i) => new Date(D.d0 + i * 864e5).toISOString().slice(0, 10);

/* ---- the cuts: the known tops and bottoms of the four finished cycles */
const D = EP.prep(raw, null), E = EP.cut(D);
const want = [['2011-06-08', '2011-11-18'], ['2013-12-04', '2015-01-14'], ['2017-12-17', '2018-12-15'], ['2021-11-10', '2022-11-21']];
want.forEach((w, i) => { check(iso(D, E[i].P) === w[0], `cycle ${i + 1} top ${iso(D, E[i].P)} ≠ ${w[0]}`); check(iso(D, E[i].L) === w[1], `cycle ${i + 1} bottom ${iso(D, E[i].L)} ≠ ${w[1]}`); });
check(iso(D, E[4].P) === '2025-10-06', 'cycle 5 top ' + iso(D, E[4].P));
check(E[3].P - E[3].h0 === 548 && E[2].P - E[2].h0 === 526, 'halving-to-top days of cycles 3 and 4');
check(E[3].L - E[3].P === 376 && E[2].L - E[2].P === 363, 'top-to-bottom days of cycles 3 and 4');
check(Math.abs(D.H[E[3].P] - 69000) < 100, 'cycle 4 top near $69k: ' + D.H[E[3].P]);
check(Math.abs(D.H[E[4].P] - 126200) < 300, 'cycle 5 top near $126k: ' + D.H[E[4].P]);
check(D.h5 > D.last && iso(D, D.h5) > '2028-01-01' && iso(D, D.h5) < '2028-08-01', 'next halving in 2028: ' + iso(D, D.h5));
for (const mode of ['halving', 'bear', 'next']) {
  const R = EP.rows(D, E, mode);
  check(R.length >= 4, mode + ': rows ' + R.length);
  check(R[0].k > R[R.length - 1].k, mode + ': newest on top');
  R.forEach(r => {
    check(r.a < r.b, `${mode} ${r.k}: empty row`);
    r.segs.forEach((s, j) => { check(s.a <= s.b, `${mode} ${r.k} seg ${j} backwards`); if (j) check(s.a === r.segs[j - 1].b, `${mode} ${r.k} seg ${j} not joined`); });
    check(r.segs[0].a === r.a && r.segs[r.segs.length - 1].b === r.b, `${mode} ${r.k}: phases do not fill the row`);
  });
}
/* the labels */
check(EP.px(0.08584) === '$0.086' && EP.px(1.99) === '$1.99' && EP.px(12.31) === '$12.3' && EP.px(658) === '$658' && EP.px(8601) === '$8.6k' && EP.px(15476) === '$15.5k' && EP.px(126198) === '$126k', 'price labels');
check(EP.pct(0.94) === '+94%' && EP.pct(-0.56) === '\u221256%' && EP.pct(0.098) === '+9.8%' && EP.pct(370.74) === '+37,074%', 'percent labels');
/* live days past the file: appended, and the high/low of today kept */
const lastT = D.d0 + D.last * 864e5;
const D2 = EP.prep(raw, { t: lastT + 2 * 864e5, p: 50000, h: 51000, l: 49000 });
check(D2.last === D.last + 2 && D2.C[D2.last] === 50000 && D2.H[D2.last] === 51000, 'live day appended');

/* ---- the overlay: every cycle from the same kind of day */
const OT = EP.overlay(D, E, 'top'), OBo = EP.overlay(D, E, 'bottom'), OH = EP.overlay(D, E, 'halving');
check(OT.series.length === 5 && OT.cur && OT.cur.k === 5, 'overlay top: five cycles, the current one last');
check(OT.series.every(s => Math.abs(s.v[0] * s.base - D.C[s.p]) < 1e-6 && s.v.length === s.n + 1), 'overlay top: paths start at the pivot');
check(OT.win && OT.win.a === 363 && OT.win.b === 406, 'overlay top: bottom window 363–406 days (cycles 2–4)');
check(OT.levels.length === 3 && OT.levels.every(l => l.price > 10000 && l.price < 40000), 'overlay top: three price levels from past depths');
check(OT.best && OT.match.length === 4 && OT.match.every(m => m.pct > 0 && m.pct <= 100), 'overlay top: a match for every past cycle');
check(OBo.win && OBo.win.a >= 1000 && OBo.win.b <= 1100 && OBo.cur && OBo.cur.prov, 'overlay bottom: top window ~1,050 days, current bottom provisional');
check(OH.series.length === 4 && OH.series[0].k === 2 && OH.win.a === 371 && OH.win.b === 548 && OH.levels.length === 0, 'overlay halving: cycles 2–5, top window 371–548');
OT.series.forEach(s => { if (!s.cur) check(s.ev && s.ev.done && s.ev.r < 1 && s.ev.r > 0, 'overlay top: cycle ' + s.k + ' bottom'); });

/* ---- every view drawn on a stand-in canvas (no browser needed) */
const store = {};
const ctx = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s => ({ width: String(s).length * 7 })) : k in t ? t[k] : (k === 'createLinearGradient' ? () => ({ addColorStop() { } }) : () => { }), set: (t, k, v) => { t[k] = v; return true; } });
global.window = global;
global.document = { hidden: false, createElement: () => ({ getContext: () => ctx }), getElementById: () => null, documentElement: {} };
global.location = { search: '', href: 'http://x/charts/halving-cycles/' };
global.URLSearchParams = URLSearchParams;
for (const lang of ['fa', 'ckb', 'ar', 'en']) {
  const OB = global.OB = { EP, views: {} };
  Object.assign(OB, {
    T: (k, a) => k + (a ? JSON.stringify(a) : ''), esc: s => String(s), $: () => null, $$: () => [], rtl: () => lang !== 'en', lang: () => lang,
    loc: s => String(s), fmtDate: ms => new Date(ms).toISOString().slice(0, 10), fmtP: p => String(p), clamp: (x, a, b) => x < a ? a : x > b ? b : x,
    debounce: f => f, store: { get: (k, d) => store[k] || d, set: (k, v) => { store[k] = v; } }, on() { }, off() { }, ui: { seg: () => '', setSeg() { } }, icon: () => ''
  });
  delete require.cache[require.resolve(path.join(ROOT, 'assets/obs/epochs.js'))];
  require(path.join(ROOT, 'assets/obs/epochs.js'));
  const X = OB._ep;
  X.V.raw = raw;
  for (const al of ['top', 'bottom', 'halving']) for (const log of [true, false]) for (const ox of ['near', 'all']) for (const off of ['', '134']) {
    Object.assign(X.S, { mode: 'ov', al, log, ox, off, win: !!off, lvl: !!off, evd: !!off });
    try {
      X.compute();
      for (const W of [360, 1280]) { const g = X.paintOv(ctx, W, 420, false); check(g && g.span > 0 && g.x1 > g.x0, 'overlay geometry'); }
      X.paintOv(ctx, 1080, 1214, true);
      ok++;
    } catch (e) { fail++; console.log('FAIL overlay', lang, al, log, ox, off, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
  for (const mode of ['halving', 'bear', 'next']) for (const log of [true, false]) for (const x of ['fit', 'days']) for (const all of [true, false]) {
    Object.assign(X.S, { mode, log, x, days: all, big: all, dots: all, halv: all, today: all, next: all, rp: all, ma: all, ma128: all, ma365: all, mw200: all, years: all });
    try {
      X.compute();
      for (const W of [360, 1280]) { const G = X.layout(W, 0, X.V.rows.length, false); X.paint(ctx, G, X.V.rows, false); }
      const G = X.layout(1080, 1214, X.V.rows.length, true); X.paint(ctx, G, X.V.rows, true);
      ok++;
    } catch (e) { fail++; console.log('FAIL draw', lang, mode, log, x, all, e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
}
console.log(`halving cycles: ${ok} checks passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
