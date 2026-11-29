#!/usr/bin/env node
/* /market/ community library (assets/pro/ind2.js): every indicator is checked on real BTC daily (2017 →), ETH 1h and a
   seeded random walk with flat stretches and zero volume:
   - its definition is well formed and every plot, band and shape key comes back as an array as long as the bars;
   - values are numbers or NaN (never Infinity), with enough defined ones after the warm-up;
   - on-price lines stay in the price's neighbourhood;
   - no look-ahead: computing on the bars up to k gives the same value at k as computing on all bars (indicators whose
     marks are confirmed bars later, like pivots, say rp: n and are checked only up to n bars back);
   - the same input gives the same output, settings at their bounds do not break it, and it runs fast;
   - names, descriptions and setting labels exist in ckb, fa, ar and en.
   Run: node tests/test_ind2.js [id …]        (python3 scripts/build_ind2.py first) */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'assets', 'pro');
global.window = globalThis; global.document = { addEventListener() { } }; if (!global.navigator) global.navigator = {};
require(path.join(DIR, 'i18n.js')); require(path.join(DIR, 'ind.js'));
const D2 = process.env.IND2_OUT || DIR;                 /* IND2_OUT: test a build made elsewhere (one part) */
require(path.join(D2, 'ind2s.js')); require(path.join(D2, 'ind2.js'));
const I = globalThis.PRO.ind, S = globalThis.PRO.STR, LANGS = ['ckb', 'fa', 'ar', 'en'];
function load(dir, files) { let out = []; files.forEach(f => { out = out.concat(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))); }); return out.map(r => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5], tb: r[6] })); }
const d1 = path.join(ROOT, 'data', 'ohlc', 'BTC', '1d'), BTC = load(d1, fs.readdirSync(d1).filter(f => f.endsWith('.json')).sort());
const e1 = path.join(ROOT, 'data', 'ohlc', 'ETH', '1h'), ef = fs.readdirSync(e1).filter(f => f.endsWith('.json')).sort(), ETH = load(e1, ef.slice(-1)).slice(-5000);
function walk() {
  let s = 12345, p = 100, out = [], t = 1700000000;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < 1500; i++) {
    const flat = i > 300 && i < 340, o = p; if (!flat) p *= 1 + (rnd() - 0.5) * 0.04;
    const h = flat ? o : Math.max(o, p) * (1 + rnd() * 0.01), l = flat ? o : Math.min(o, p) * (1 - rnd() * 0.01);
    out.push({ t: t + i * 3600, o: o, h: h, l: l, c: flat ? o : p, v: i > 600 && i < 650 ? 0 : 50 + rnd() * 100 });
  }
  return out;
}
const SETS = [['BTC 1d', BTC], ['ETH 1h', ETH], ['walk', walk()]];
const KINDS = new Set(['line', 'hist', 'dots', 'step']);
const only = process.argv.slice(2), ids = Object.keys(I.X).filter(id => !only.length || only.includes(id));
let fails = 0, warns = 0; const slow = [];
function fail(id, m) { fails++; console.log('FAIL ' + id + ': ' + m); }
function warn(id, m) { warns++; if (process.env.V) console.log('warn ' + id + ': ' + m); }
function keysOf(D) { return D.plots.map(p => p[0]).concat((D.shapes || []).map(s => s.key)); }
function same(a, b) { if (!(a === a) && !(b === b)) return true; if (typeof a !== 'number' || typeof b !== 'number') return a === b; return Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b)); }
for (const id of ids) {
  const D = I.DEF[id];
  if (!D || !Array.isArray(D.plots)) { fail(id, 'no definition'); continue; }
  if (!I.COMCAT[id]) fail(id, 'no style group');
  if (!I.ORDER_COM.includes(id)) fail(id, 'not in the community list');
  D.plots.forEach(p => { if (!Array.isArray(p) || typeof p[0] !== 'string' || !KINDS.has(p[1]) || typeof p[2] !== 'string') fail(id, 'bad plot ' + JSON.stringify(p)); });
  (D.shapes || []).forEach(s => { if (!s.key || typeof s.color !== 'string') fail(id, 'bad shape ' + JSON.stringify(s)); });
  if (D.band && (!keysOf(D).includes(D.band[0]) || !keysOf(D).includes(D.band[1]))) fail(id, 'band keys not plotted');
  if (!D.plots.length && !(D.shapes || []).length) fail(id, 'draws nothing');
  for (const k in D.p) { if (typeof D.p[k] !== 'number' || !isFinite(D.p[k])) fail(id, 'param ' + k + ' not a number'); }
  for (const lg of LANGS) {
    if (!S[lg] || !S[lg]['in_' + id]) fail(id, 'no name in ' + lg);
    if (!S[lg] || !S[lg]['ind_' + id]) fail(id, 'no description in ' + lg);
    for (const k in D.p) if (!S[lg]['p_' + k]) fail(id, 'no label for setting ' + k + ' in ' + lg);
  }
  const q0 = I.params(id, {});
  for (const k in D.p) if (!same(q0[k], D.p[k])) fail(id, 'default ' + k + '=' + D.p[k] + ' is clamped to ' + q0[k] + ' (give bounds in b)');
  for (const [nm, bars] of SETS) {
    let v, t0 = Date.now();
    try { v = I.compute(id, bars, {}); } catch (e) { fail(id, nm + ' throws ' + e.message); continue; }
    const ms = Date.now() - t0; if (ms > 120) slow.push(id + ' ' + nm + ' ' + ms + 'ms'); if (ms > 600) fail(id, nm + ' too slow ' + ms + 'ms');
    if (!v || typeof v !== 'object') { fail(id, nm + ' returns nothing'); continue; }
    const n = bars.length; let lo = Infinity, hi = -Infinity; bars.forEach(b => { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; });
    for (const k of keysOf(D)) {
      const a = v[k];
      if (!Array.isArray(a) || a.length !== n) { fail(id, nm + ' ' + k + ' is not ' + n + ' long'); continue; }
      let fin = 0, bad = 0, out = 0;
      for (let i = 0; i < n; i++) { const x = a[i]; if (typeof x !== 'number') { bad++; continue; } if (x === x) { if (!isFinite(x)) bad++; else { fin++; if (!D.pane && !D.free && (D.shapes || []).every(s => s.key !== k) && (x < lo * 0.2 || x > hi * 5)) out++; } } }
      if (bad) fail(id, nm + ' ' + k + ' has ' + bad + ' non-numbers or Infinity');
      if (out) fail(id, nm + ' ' + k + ' on the price but ' + out + ' values far from it');
      const isShape = (D.shapes || []).some(s => s.key === k);
      if (!isShape && nm === 'BTC 1d' && fin < n * 0.5 && !D.sparse) fail(id, nm + ' ' + k + ' only ' + fin + ' of ' + n + ' defined');
      if (!isShape && nm !== 'BTC 1d' && fin < n * 0.2 && !D.sparse) warn(id, nm + ' ' + k + ' only ' + fin + ' of ' + n + ' defined');
      if (isShape && nm === 'BTC 1d' && fin > 0 && a.filter(x => x > 0).length > n * 0.5) warn(id, 'shape ' + k + ' on more than half the bars');
    }
    let v2; try { v2 = I.compute(id, bars, {}); } catch (e) { v2 = {}; }
    for (const k of keysOf(D)) if (v[k] && v2[k] && v[k].some((x, i) => !same(x, v2[k][i]))) { fail(id, nm + ' ' + k + ' differs between two runs'); break; }
    if (nm !== 'walk') {                                        /* no look-ahead */
      const rp = D.rp || 0;
      for (const cut of [n - 1, n - 37, n - 400]) {
        if (cut < 50) continue;
        let w; try { w = I.compute(id, bars.slice(0, cut + 1), {}); } catch (e) { fail(id, 'prefix throws ' + e.message); break; }
        const at = cut - rp;
        for (const k of keysOf(D)) { if (w[k] && v[k] && !same(w[k][at], v[k][at])) { fail(id, nm + ' ' + k + ' looks ahead (bar ' + at + ': ' + w[k][at] + ' with bars to ' + cut + ' vs ' + v[k][at] + ' with all)'); break; } }
      }
    }
  }
  for (const side of [0, 1]) {                                /* settings at their bounds */
    const p = {}; for (const k in D.p) { const b = (D.b && D.b[k]) || null; p[k] = b ? b[side] : side ? D.p[k] * 3 : (D.p[k] % 1 ? D.p[k] / 3 : 1); }
    try { const v = I.compute(id, BTC.slice(-800), p); for (const k of keysOf(D)) if (v[k] && v[k].some(x => typeof x === 'number' && x === x && !isFinite(x))) fail(id, 'Infinity with settings ' + JSON.stringify(I.params(id, p))); } catch (e) { fail(id, 'throws with settings ' + JSON.stringify(I.params(id, p)) + ': ' + e.message); }
  }
}
if (slow.length) console.log('slow: ' + slow.join(', '));
console.log(ids.length + ' indicators checked on ' + SETS.map(s => s[0] + ' (' + s[1].length + ')').join(', ') + '; ' + (fails ? fails + ' problems' : 'OK') + (warns ? ', ' + warns + ' warnings (V=1 shows them)' : ''));
process.exit(fails ? 1 : 0);
