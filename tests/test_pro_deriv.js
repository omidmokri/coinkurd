/* Author: Omid Dabbaghchi Mokri. /market/ derivatives desk (assets/pro/deriv.js): the pure arithmetic. Run: node tests/test_pro_deriv.js */
'use strict';
const path = require('path'), fs = require('fs'); global.window = { PRO: {} }; global.document = {};
new Function('window', 'document', fs.readFileSync(path.join(__dirname, '..', 'assets', 'pro', 'deriv.js'), 'utf8'))(global.window, global.document);
const C = global.window.PRO.dcalc; let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } }, near = (a, b, e) => Math.abs(a - b) < (e || 1e-9), H = 3600;
ok(near(C.per8(0.0001, 8), 0.01) && near(C.per8(0.0001, 1), 0.08) && near(C.per8(0.0001, 4), 0.02) && C.per8(0.0001, null) === null && C.per8(null, 8) === null, 'a rate brought to eight hours, none without its interval');
ok(near(C.year(0.0001, 8), 10.95) && near(C.year(0.0001, 1), 87.6), 'and to a year');
ok(C.num('') === null && C.num('0') === 0 && C.num('x') === null && C.num('-0.5') === -0.5, 'an empty answer is not a zero');
const f = C.fund8([[0, 0.0001], [8 * H, 0.0001], [16 * H, 0.0001], [20 * H, 0.0001], [24 * H, 0.0001]]); ok(near(f[1][1], 0.01) && near(f[2][1], 0.01) && near(f[3][1], 0.02) && near(f[4][1], 0.02), 'a contract that goes from 8 to 4 hours: ' + JSON.stringify(f));
ok(near(C.fund8([[H + 0.04, 0.0001], [2 * H + 0.02, 0.0001]])[1][1], 0.08), 'hourly, a little off the hour'); ok(near(C.fund8([[5, 0.0001]])[0][1], 0.01), 'one settlement alone counts as eight hours');
const g = C.fund8([[0, 1e-4], [8 * H, 1e-4], [32 * H, 1e-4], [40 * H, 1e-4]]); ok(near(g[2][1], 0.01), 'a missing settlement does not turn the next one into a day: ' + g[2][1]);
ok(C.median([3, 1, null, 2]) === 2 && C.median([]) === null && C.median([1, 2]) === 1.5, 'median');
ok(near(C.weigh([{ usd: 3, v: 1 }, { usd: 1, v: 5 }, { usd: 9, v: null }, { usd: null, v: 7 }], r => r.v), 2), 'weighted by open interest, without the empty ones');
const day = (a, b) => Array.from({ length: 30 }, (_, i) => [i * H, i < 6 ? a : b]), now = 29 * H; ok(near(C.day([day(100, 110), day(50, 40)], now).pc, 0) && C.day([day(100, 110)], now).n === 1 && C.day([[[0, 1], [now, 2]].slice(1)], now) === null && C.day([day(1, 2)], now + 9 * H) === null, 'the change over a day needs both ends, and a fresh one');
ok(C.thin([[0, 1], [300, 2], [900, 3], [1500, 4]], 900).map(x => x[1]).join() === '2,4', 'the last reading of every step');
console.log('test_pro_deriv.js: ' + n + ' checks, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
