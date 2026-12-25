/* «جان روند» (Trend Life): the worked example of the owner's paper, on the site's own BTC 4h candles, and the grey of an undecided
   candle in every theme of the market page. Author: Omid Dabbaghchi Mokri
   Run: node tests/test_life_rule.js */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path'), R = path.join(__dirname, '..'), TL = require(path.join(R, 'assets/pro/life.js')), D = path.join(R, 'data/ohlc/BTC/4h');
const B = fs.readdirSync(D).filter(f => /^\d/.test(f)).sort().flatMap(f => JSON.parse(fs.readFileSync(path.join(D, f)))).map(r => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] })), M = new TL.Model().set(B);
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + x)); };
[['2026-12-15T04', 44134.03, 10, 48634.12, 43675], ['2026-12-15T08', 45349.48, 35, 48634.12, 43675], ['2026-12-15T12', 45062.89, 29, 48634.12, 43675], ['2026-12-15T16', 45474.36, 38, 48634.12, 43675], ['2026-12-15T20', 44306.35, 13, 48634.12, 43675], ['2026-12-16T00', 44830.40, 24, 48634.12, 43675], ['2026-12-16T04', 44574.74, 19, 48634.12, 43675], ['2026-12-16T08', 43969.50, 11, 48568.04, 43411]].forEach(([t, c, p, top, low]) => {
  const i = B.findIndex(b => b.t === Date.parse(t + ':00:00Z') / 1000), q = M.at(i); ok(t, q && q.bar.c === c && Math.round(q.p * 100) === p && Math.abs(q.top - top) < .006 && Math.abs(q.low - low) < .006, JSON.stringify(q)); });
{ const i = B.findIndex(b => b.t === Date.parse('2026-12-15T04:00:00Z') / 1000); ok('its usual range is 2.689 %', (M.main.T[i] / 4 * 100).toFixed(3) === '2.689', M.main.T[i]); }
{ let d = 0; for (const n of [B.length - 1, B.length - 40, 9000]) { const X = new TL.Model().set(B.slice(0, n)); for (let i = 0; i < n - 1; i++) d = Math.max(d, Math.abs(X.main.p[i] - M.main.p[i])); } ok('a closed candle never changes', d < 1e-9, d); }
/* the guide says «grey means undecided»: no theme may tint it with the colour of its text, and it stays apart from both candle colours */
{ const A = fs.readFileSync(path.join(R, 'assets/pro/app.js'), 'utf8'), cut = n => { const i = A.indexOf('var ' + n + ' = {'); return i < 0 ? '' : A.slice(i, A.indexOf(n === 'THEMES' ? '\n  };' : '};', i)) + '\n};\n'; }, c = { out: null };
  vm.createContext(c); vm.runInContext(cut('LOOK0').replace('\n};\n', '};\n') + cut('THEMES') + 'out = { L: typeof LOOK0 === "undefined" ? {} : LOOK0, T: THEMES };', c);
  const N = Object.keys(c.out.T); ok('the themes are found', N.length >= 15, N.join()); let sat = 0, near = 1e9, ws = '', wn = '';
  for (const k of N) { const t = Object.assign({}, c.out.L, c.out.T[k]), P = TL.palette(t.up, t.dn, t.text, t.bg), g = P.c[50], s = Math.max(...g) - Math.min(...g), d = Math.min(...[P.c[0], P.c[100]].map(q => Math.hypot(q[0] - g[0], q[1] - g[1], q[2] - g[2]))); if (s > sat) { sat = s; ws = k; } if (d < near) { near = d; wn = k; } }
  ok('undecided is grey in all ' + N.length + ' themes', sat <= 26, ws + ' ' + sat.toFixed(0)); ok('and apart from both candle colours', near >= 60, wn + ' ' + near.toFixed(0)); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
