/* «جان روند» (Trend Life): the worked example of the owner's paper, on the site's own BTC 4h candles. Author: Omid Dabbaghchi Mokri
   Run: node tests/test_life_rule.js */
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), TL = require(path.join(R, 'assets/pro/life.js')), D = path.join(R, 'data/ohlc/BTC/4h');
const B = fs.readdirSync(D).filter(f => /^\d/.test(f)).sort().flatMap(f => JSON.parse(fs.readFileSync(path.join(D, f)))).map(r => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] })), M = new TL.Model().set(B);
let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  ' + x)); };
[['2026-12-15T04', 44134.03, 10, 48634.12, 43675], ['2026-12-15T08', 45349.48, 35, 48634.12, 43675], ['2026-12-15T12', 45062.89, 29, 48634.12, 43675], ['2026-12-15T16', 45474.36, 38, 48634.12, 43675], ['2026-12-15T20', 44306.35, 13, 48634.12, 43675], ['2026-12-16T00', 44830.40, 24, 48634.12, 43675], ['2026-12-16T04', 44574.74, 19, 48634.12, 43675], ['2026-12-16T08', 43969.50, 11, 48568.04, 43411]].forEach(([t, c, p, top, low]) => {
  const i = B.findIndex(b => b.t === Date.parse(t + ':00:00Z') / 1000), q = M.at(i); ok(t, q && q.bar.c === c && Math.round(q.p * 100) === p && Math.abs(q.top - top) < .006 && Math.abs(q.low - low) < .006, JSON.stringify(q)); });
{ const i = B.findIndex(b => b.t === Date.parse('2026-12-15T04:00:00Z') / 1000); ok('its usual range is 2.689 %', (M.main.T[i] / 4 * 100).toFixed(3) === '2.689', M.main.T[i]); }
{ let d = 0; for (const n of [B.length - 1, B.length - 40, 9000]) { const X = new TL.Model().set(B.slice(0, n)); for (let i = 0; i < n - 1; i++) d = Math.max(d, Math.abs(X.main.p[i] - M.main.p[i])); } ok('a closed candle never changes', d < 1e-9, d); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
