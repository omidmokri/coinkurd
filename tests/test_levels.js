/* Author: Omid Dabbaghchi Mokri. node tests/test_levels.js — the levels of /market/ (assets/pro/levels-core.js) against
   candles worked out by hand: swing points, where and when a level is born, touch, held, broken, reaction, the visitor's
   own line before and after it was drawn, Wilson and Newcombe ranges, random prices, nothing read ahead, and the speed. */
'use strict';
const L = require('../assets/pro/levels-core.js'); let n = 0, bad = 0;
function ok(c, m, x) { n++; if (!c) { bad++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } }
function near(a, b, m, tol) { ok(typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-9), m + ' (want ' + b + ')', a); }
/* columns with ATR fixed at 2, so zone = 0.2, away = 2 and beyond = 1 around the price; rows are [h, l, c] */
function cols(R, atr) { const C = { n: R.length }; ['t', 'h', 'l', 'c', 'atr'].forEach(k => C[k] = new Float64Array(R.length)); R.forEach((r, i) => { C.t[i] = 1000 + i * 60; C.h[i] = r[0]; C.l[i] = r[1]; C.c[i] = r[2]; C.atr[i] = atr || 2; }); return C; }
const rec = (R, o, from) => L.record(cols(R), 100, from || 1, null, o, 1);

/* 1) ATR as Wilder: 14 candles of range 2 → 2; then a candle of range 16 → (2 × 13 + 16) / 14 = 3; a gap counts from the last close */
{ const B = []; for (let i = 0; i < 14; i++) B.push({ t: i, o: 100, h: 101, l: 99, c: 100 }); B.push({ t: 14, o: 100, h: 108, l: 92, c: 100 }); B.push({ t: 15, o: 117, h: 117, l: 116, c: 116 });
  const C = L.cols(B); ok(C.atr[12] === 0, 'no ATR before 14 candles'); near(C.atr[13], 2, 'first ATR'); near(C.atr[14], 3, 'next ATR'); near(C.atr[15], (3 * 13 + 17) / 14, 'a gap up from 100 to 117 is a range of 17'); }

/* 2) swing points, 2 candles each side. Highs 1 2 5 3 2: a top at candle 2, known at candle 4. Two equal highs: the first one only */
{ const hi = a => cols(a.map(x => [x, x - 50, x - 1])), S = a => L.swings(hi(a), 2).filter(s => s.k > 0).map(s => [s.i, s.at, s.p]);
  ok(JSON.stringify(S([1, 2, 5, 3, 2])) === '[[2,4,5]]', 'top at 2, known at 4', S([1, 2, 5, 3, 2])); ok(S([1, 2, 5, 3]).length === 0, 'not known one candle earlier');
  ok(JSON.stringify(S([1, 2, 5, 5, 2, 1])) === '[[2,4,5]]', 'equal tops: the first', S([1, 2, 5, 5, 2, 1])); ok(S([1, 2, 5, 3, 6, 1, 1]).every(x => x[0] !== 2), 'a higher high two candles later: no top');
  const lo = L.swings(cols([9, 8, 5, 6, 7].map(x => [x + 50, x, x + 1])), 2).filter(s => s.k < 0); ok(lo.length === 1 && lo[0].i === 2 && lo[0].at === 4 && lo[0].p === 5, 'the bottom the other way round', lo); }

/* 3) a level: tops of 110 (candle 2) and 110.8 (candle 7), ATR 2 → band 1. Born at candle 9 at 110.4; a third top at 111 joins it;
      a top 1.2 away does not make one */
{ const hs = [100, 102, 110, 103, 102, 101, 104, 110.8, 103, 102, 101, 104, 111, 103, 102], mk = a => cols(a.map((x, i) => [x, x - 1 - i % 2 * 0.1, x - 0.5])), F = a => L.find(mk(a), 2).filter(v => v.p > 108), V = F(hs);
  ok(V.length === 1, 'one level', V); near(V[0].p, 110.4, 'between the two tops'); ok(V[0].i === 9 && V[0].a === 2 && V[0].b === 7, 'born when the second top is known', V[0]); near(V[0].w, 1, 'half an ATR'); ok(V[0].m === 3, 'the third top belongs to it');
  ok(F(hs.slice(0, 9)).length === 0, 'one candle earlier there is no level'); ok(F(hs.slice(0, 10)).length === 1, 'and on its candle there is'); const far = hs.slice(0, 11); far[7] = 111.2; ok(F(far).length === 0, 'tops 1.2 apart make none', F(far));
  const edge = hs.slice(0, 11); edge[7] = 111; ok(F(edge).length === 1, 'tops exactly 1 apart do'); }

/* 4) touch, held, broken at 100 with ATR 2: zone 99.8 to 100.2, held at 2 away, broken by a close 1 beyond */
let r = rec([[106, 104, 105], [103, 100.1, 101], [102.5, 100.5, 102], [104, 101.5, 103]], { look: 2 });
ok(r.touches === 1 && r.held === 1 && r.broken === 0 && r.ev[0].i === 1 && r.ev[0].j === 2 && r.ev[0].s === 1, 'from above, held on the next candle (high 102.5)', r); near(r.ratr, 2, 'reaction: 104 within 2 candles = 4 = 2 ATR'); near(r.rpct, 4, 'and 4%'); ok(r.last === 1060 && r.first === 1060, 'last touch time');
r = rec([[106, 104, 105], [102, 99.4, 99.5], [101, 98.5, 98.9]]); ok(r.touches === 1 && r.broken === 1 && r.held === 0, 'close at 98.9 breaks it', r); near(r.ratr, 0.5, 'reaction before the break: high 101 = 0.5 ATR');
r = rec([[106, 104, 105], [102, 99.4, 99.5], [101, 98.5, 99.1]]); ok(r.touches === 1 && r.done === 0 && r.open === 1 && r.ratr === null, 'a close at 99.1 is not beyond far enough: undecided', r);
r = rec([[106, 104, 105], [101.5, 100, 101], [102, 97.5, 98]]); ok(r.held === 1 && r.broken === 0, 'on a later candle the high (102) comes before the close (98): held', r);
r = rec([[106, 104, 105], [103, 100, 101], [101, 98, 98.5]]); ok(r.held === 0 && r.broken === 1, 'the high of the touch candle itself proves nothing', r);
r = rec([[106, 104, 105], [103, 100, 102]]); ok(r.held === 1 && r.ev[0].j === 1, 'but its close does'); r = rec([[106, 104, 105], [104, 97, 98]]); ok(r.broken === 1 && r.ev[0].r === 0, 'closed beyond at once: broken, reaction 0', r.ev);
ok(rec([[106, 104, 105], [103, 100.2, 102.5]]).touches === 1 && rec([[106, 104, 105], [103, 100.21, 102.5]]).touches === 0, 'the zone ends at 100.2');
r = rec([[96, 94, 95], [99.9, 98, 99], [99, 97.9, 98.2]]); ok(r.touches === 1 && r.held === 1 && r.ev[0].s === -1, 'from below: low 97.9 is 2.1 away', r); r = rec([[96, 94, 95], [99.9, 98, 99], [101.2, 99, 101]]); ok(r.broken === 1, 'from below, closed at 101: broken');
/* broken, then back from the other side: two touches, the second from below */
r = rec([[106, 104, 105], [101, 97.5, 98], [99.9, 98, 99.4], [99, 97, 97.5]]); ok(r.touches === 2 && r.broken === 1 && r.held === 1 && r.ev[1].s === -1, 'a broken support is judged as a resistance next', r.ev);
/* held by the high but closed inside the zone: no new touch until a close outside it */
r = rec([[106, 104, 105], [102, 100, 101], [102.4, 100, 100.1], [101, 99.9, 100], [101.2, 99.9, 101], [101.5, 100.1, 101.2]]); ok(r.touches === 2 && r.ev[1].i === 5, 'a close inside the zone does not arm it again', r.ev);
ok(rec([[101, 99, 100.1], [101, 99.9, 100], [101, 99.8, 100.2]]).touches === 0, 'price that never left has not come back'); { const C = cols([[106, 104, 105], [103, 100, 102.5]]); C.atr[0] = 0; ok(L.record(C, 100, 1).touches === 0, 'no ATR yet, no touch'); }
/* a touch whose window has not passed is left out of the average, unless it broke */
r = rec([[106, 104, 105], [103, 100, 102], [104, 102, 103]]); ok(r.held === 1 && r.rn === 0 && r.ratr === null, 'reaction waits for its 10 candles', r);

/* 5) the visitor's own line at 100, drawn at 1185 s: candles opened from 1240 on count as after, the rest as before */
{ const R = [[106, 104, 105], [103, 100, 102], [105, 103, 104], [106, 104, 105], [103, 100, 101], [101, 98, 98.5]], C = cols(R), q = L.line(C, 100, 1185); ok(q.i === 4, 'first candle that opened after it', q.i); ok(q.back.touches === 1 && q.back.held === 1 && q.back.last === 1060, 'before: one touch, held', q.back); ok(q.now.touches === 1 && q.now.broken === 1 && q.now.held === 0, 'after: one touch, broken', q.now);
  ok(L.line(C, 100, 9e9).now.n === 0 && L.line(C, 100, 0).back.touches === 0, 'drawn after everything, or before'); const e = L.line(C, 100, 1060); ok(e.i === 1 && e.now.touches === 2, 'a candle that opens on the very second counts as after', e); }
ok(L.flat({ k: 'hline', pts: [{ t: 1, p: 5 }] }) === 5 && L.flat({ k: 'hray', pts: [{ t: 1, p: 5 }] }) === 5 && L.flat({ k: 'ray', pts: [{ t: 1, p: 5 }, { t: 2, p: 5 }] }) === 5 && L.flat({ k: 'ray', pts: [{ t: 1, p: 5 }, { t: 2, p: 6 }] }) === null && L.flat({ k: 'trend', pts: [{ t: 1, p: 5 }, { t: 2, p: 5 }] }) === null && L.flat({}) === null, 'only horizontal lines and rays');

/* 6) ranges: 5 of 7 (Wilson); Newcombe's own printed example, 56 of 70 against 48 of 80 → 0.0524 to 0.3339 */
{ const w = L.wilson(5, 7); near(w.lo, 0.3589, 'Wilson low', 5e-4); near(w.hi, 0.9178, 'Wilson high', 5e-4); const z = L.wilson(0, 10); near(z.lo, 0, 'none of ten, low', 1e-12); near(z.hi, 0.2775, 'none of ten, high', 5e-4); ok(L.wilson(0, 0) === null, 'nothing of nothing'); const d = L.diff(56, 70, 48, 80); near(d.d, 0.2, 'difference', 1e-12); near(d.lo, 0.0524, 'Newcombe low', 1e-4); near(d.hi, 0.3339, 'Newcombe high', 1e-4); }

/* 7) a long made-up market */
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; function walk(N, vol) { let p = 100; const B = []; for (let i = 0; i < N; i++) { const o = p; let h = p, l = p; for (let k = 0; k < 20; k++) { p *= 1 + (rnd() - 0.5) * vol; h = Math.max(h, p); l = Math.min(l, p); } B.push({ t: 1.6e9 + i * 3600, o, h, l, c: p }); } return B; }
const B = walk(5000, 0.004), full = L.run(B, { n: 5 }); ok(full.levels.length > 20, 'levels in 5000 candles', full.levels.length); L.run(B, { n: 3 });
/* nothing read ahead: on the first k candles the levels are exactly those the full history knows as born by candle k, and so are the random prices */
for (const k of [700, 1801, 3333]) { const a = L.run(B.slice(0, k), { n: 5 }), b = full.levels.filter(v => v.i < k); ok(a.levels.length === b.length && a.levels.every((v, i) => v.p === b[i].p && v.i === b[i].i), 'levels known at candle ' + k, [a.levels.length, b.length]);
  ok(a.levels.every((v, i) => { const q = L.record(full.C, b[i].p, b[i].i + 1, k, full.opt); return q.touches === v.r.touches && q.held === v.r.held && q.broken === v.r.broken; }), 'their record at candle ' + k); ok(a.levels.every((v, i) => L.twin(a.C, v, 2) === L.twin(full.C, b[i], 2)), 'and the random prices'); }
ok(full.levels.every(v => { const e = L.record(full.C, v.p, v.i + 1, full.n, full.opt, 1).ev; return !e.length || e[0].i > v.i; }), 'no touch on or before the candle a level was born on');
{ const s = full.sum; ok(s.held + s.broken + s.open === s.touches && s.done === s.held + s.broken, 'every touch ends one way or is open', s); ok(s.say === 'same', 'on a random walk levels are no better than random prices', s); ok(JSON.stringify(L.run(B, { n: 5 }).sum) === JSON.stringify(s), 'the same chart gives the same figures');
  const t = full.levels.map(v => L.twin(full.C, v, 0)); ok(t.every((p, i) => { const v = full.levels[i]; let lo = Infinity, hi = 0; for (let j = Math.max(0, v.i - 199); j <= v.i; j++) { lo = Math.min(lo, B[j].l); hi = Math.max(hi, B[j].h); } return p >= lo && p <= hi; }), 'random prices stay inside the 200 candles before'); ok(new Set(t).size > t.length * 0.9, 'and differ'); let m = 0; for (let i = 0; i < 4000; i++) m += L.rnd(i * 60, 3); near(m / 4000, 0.5, 'drawn evenly', 0.02); }
/* a market that swings between 100 and 110 and turns exactly there: its levels must beat random prices */
{ const S = []; for (let i = 0; i < 3000; i++) { const z = i % 40, p = z < 20 ? 100 + z / 2 : 110 - (z - 20) / 2, q = (i + 1) % 40, c = q < 20 ? 100 + q / 2 : 110 - (q - 20) / 2; S.push({ t: i * 3600, o: p, h: Math.max(p, c) + 0.02 * (i % 3), l: Math.min(p, c) - 0.02 * (i % 3), c }); } const x = L.run(S, { n: 5 }).sum; ok(x.say === 'more' && x.w.p > 0.9, 'a market that really turns at its levels', x); }
ok(L.run(walk(150, 0.004), { n: 10 }).sum.say === 'few', 'too few touches: no verdict'); ok(L.run([], {}).levels.length === 0 && L.run(walk(10, 0.01), {}).sum.w === null, 'no candles, no levels'); ok(L.run(walk(6000, 0.004), { n: 5 }).n === 5000, 'at most the newest 5000');
{ const lv = [90, 95, 99, 101, 104, 108, 120].map(p => ({ p })), s = (p, m) => L.near(lv, p, m).map(v => v.p).join(); ok(s(100, 4) === '104,101,99,95', 'two above, two below', s(100, 4)); ok(s(89, 4) === '101,99,95,90', 'all above', s(89, 4)); ok(s(121, 4) === '120,108,104,101', 'all below', s(121, 4)); ok(s(100, 12).split(',').length === 7, 'fewer than asked'); }
{ const T = []; for (let i = 0; i < 25; i++) { const a = performance.now(); L.run(B, { n: 3 }); T.push(performance.now() - a); } T.sort((a, b) => a - b); ok(T[12] < 50, '5000 candles under 50 ms', T[12]); console.log('  5000 candles, most sensitive setting: ' + T[12].toFixed(1) + ' ms'); }

/* 8) a tested setup: long from 200, stop 2%, target 5% → 196 and 210; short → 204 and 190 */
{ const a = L.setup({ side: 'long', sl: 2, tp: 5 }, 200), b = L.setup({ side: 'short', sl: '2', tp: 5 }, 200); near(a.sl, 196, 'long stop', 1e-9); near(a.tp, 210, 'long target', 1e-9); near(b.sl, 204, 'short stop', 1e-9); near(b.tp, 190, 'short target', 1e-9); ok(L.setup({ side: 'long', sl: 2 }, 200).tp === null, 'no target given');
  ok([[null, 1], [{ side: 'x', sl: 1, tp: 1 }, 1], [{ side: 'long', sl: 100, tp: 1 }, 1], [{ side: 'long', sl: -1, tp: 1 }, 1], [{ side: 'long', sl: 'a' }, 1], [{ side: 'long', sl: 1 }, NaN], [{ side: 'long', sl: 1 }, 0]].every(x => L.setup(x[0], x[1]) === null), 'unusable values draw nothing'); ok(L.setup({ side: 'short', sl: 1, tp: 100 }, 5).tp === null, 'a short cannot aim at zero');
  /* tested without a stop: the entry, and the target when there is one: 200 + 5% = 210 */
  const c = L.setup({ side: 'long', sl: 0, tp: 5 }, 200), d = L.setup({ side: 'short' }, 200); ok(c.e === 200 && c.sl === null && c.slp === null && Math.abs(c.tp - 210) < 1e-9, 'no stop, a target', c); ok(d.e === 200 && d.sl === null && d.tp === null, 'an entry alone', d); }
/* 8b) a plan in the address */
{ const J = (t, s) => JSON.stringify(L.planLine(t, s)), p = (side, e, sl, ...tps) => JSON.stringify({ side, e, sl, tps });
  ok(J('100,90,110,120') === p('long', 100, 90, 110, 120), 'long with two targets'); ok(J('100,105,90') === p('short', 100, 105, 90), 'the stop above says short'); ok(J('100,,110') === p('long', 100, null, 110) && J('100,,90,80') === p('short', 100, null, 90, 80), 'no stop: the first target says'); ok(J('100') === p('', 100, null) && J('100', 'short') === p('short', 100, null), 'an entry alone');
  ok(J('100,90,95,110,110,abc,-5,1e99,<b>,120,Infinity,0x99') === p('long', 100, 90, 110, 120), 'junk, twins and wrong-side targets are left out', J('100,90,95,110,110,abc,-5,1e99,<b>,120')); ok(J('0.0000012,1.1e-6,1.5e-6') === p('long', 0.0000012, 0.0000011, 0.0000015), 'very small prices');
  ok(['', null, 'x,90', '100,100', '100,abc,110', '0,1', '-1,2', '100,90,110x'].slice(0, 7).every(x => L.planLine(x) === null) && L.planLine('100,90', 'short') === null, 'unusable plans are refused'); ok(L.planLine('100,90,' + Array.from({ length: 30 }, (_, i) => 101 + i).join()).tps.length === 8, 'eight targets at most'); ok(L.planLine('100,90,200000').tps.length === 0, 'not a thousand times away');
  const N = ['BTC', 'T', 'TUSD', 'FX_XAUUSD', 'FX_EURUSD', 'BTC_IRT', 'IR_USD', 'IR_USDT', 'ETH_BTC', 'BTC_PERP']; for (const [a, b] of [['BTCUSDT', 'BTC'], ['BTC', 'BTC'], ['btc/usdt', 'BTC'], ['BTCUSD', 'BTC'], ['TUSD', 'TUSD'], ['TUSDUSDT', 'TUSD'], ['XAUUSD', 'FX_XAUUSD'], ['EURUSD', 'FX_EURUSD'], ['BTCIRT', 'BTC_IRT'], ['USDIRT', 'IR_USD'], ['USDTIRT', 'IR_USDT'], ['ETHBTC', 'ETH_BTC'], ['BTC_PERP', 'BTC_PERP'], ['NOPEUSDT', null], ['<b>', null], ['', null], [null, null]]) ok(L.symOf(a, N) === b, 'market ' + a, L.symOf(a, N)); }
/* 9) the way to the plan */
{ const c = (k, b, q) => L.coin({ kind: k, base: b, quote: q }); ok(c('usdt', 'BTC') === 'BTC' && c('perp', 'XAU') === 'XAUUSD' && c('perp', '1000PEPE') === '1000PEPE' && c('bs', 'ETH') === 'ETH' && c('fx2', 'EUR', 'USD') === 'EURUSD', 'coins as the journal writes them'); ok(c('irt', 'BTC') === null && c('ir', 'USD') === null && c('ratio', 'BTC') === null && c('xq', 'ETH', 'BTC') === null && c('usdt', 'USDT') === null && L.coin(null) === null, 'a chart not in dollars has no plan');
  const back = u => JSON.parse(decodeURIComponent(u.slice(6))), o = back(L.planHash({ c: 'BTC', s: 'long', e: 100, sl: 95, tp: 110, lad: [[110, 50], [90, 20], [120, 50], ['x', 1]] })); ok(JSON.stringify(o) === '{"c":"BTC","s":"long","e":100,"sl":95,"tp":110,"lad":[[110,50],[120,50]]}', 'the plan link', o);
  ok(JSON.stringify(back(L.planHash({ c: 'BTC', s: 'short', e: 100, sl: 105, tp: 90 })).lad) === '[[90,100]]', 'one target takes all'); ok(back(L.planHash({ c: 'BTC', s: 'short', e: 100, sl: 105, tp: 120 })).tp === null, 'a target on the wrong side is left out'); ok(L.planHash({ c: 'BTC', s: 'long', e: 100, sl: 105 }) === null && L.planHash({ c: 'b"', s: 'long', e: 100, sl: 95 }) === null && L.planHash({ c: 'BTC', s: 'up', e: 100, sl: 95 }) === null && L.planHash(null) === null, 'broken plans go nowhere'); }
console.log('test_levels.js: ' + (bad ? bad + ' of ' + n + ' FAILED' : 'ok: ' + n + ' checks')); process.exit(bad ? 1 : 0);
