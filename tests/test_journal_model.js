/* Author: Omid Dabbaghchi Mokri. node tests/test_journal_model.js — entry models and the fill model of /journal/ against answers worked out by hand. */
'use strict';
const J = require('../assets/journal/core.js'), F = require('../assets/journal/model-core.js'); let n = 0, bad = 0;
const cut = x => JSON.stringify(x, (k, v) => typeof v === 'number' ? +v.toFixed(9) : v);
const eq = (a, b, m) => { n++; const ok = typeof b === 'number' && typeof a === 'number' ? Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)) : cut(a) === cut(b); if (!ok) { bad++; console.log('✗', m, 'got', JSON.stringify(a), 'want', JSON.stringify(b)); } };
const H = 36e5, T0 = Date.UTC(2026, 2, 2, 10), P = (...a) => a.map((x, i) => [T0 + i * H, ...x, H]);
const sw = { id: 'a', n: 'x', k: 's', legs: [[0, 50], [0.5, 50]], ts: [[1, 50], [2, 50]], be: 1, h: 0 };

/* prices of a model. Entry 100, stop 90, legs at 100 and 95 with half each: average 97.5, 7.5 to the stop. Targets 1R = 105, 2R = 112.5; blended 1.5 */
let f = F.fill(sw, { entry: 100, stop: 90, side: 'long' }); eq([f.legs.map(l => l.p), f.avg, f.d, f.targets.map(t => t.p), f.beP, f.rr], [[100, 95], 97.5, 7.5, [105, 112.5], 105, 1.5], 'swing, long');
f = F.fill(sw, { entry: 100, stop: 110, side: -1 }); eq([f.legs.map(l => l.p), f.avg, f.d, f.targets.map(t => t.p)], [[100, 105], 102.5, 7.5, [95, 87.5]], 'swing, short');
eq(F.fill(sw, { entry: 100, stop: 110, side: 1 }), null, 'stop on the wrong side'); eq(F.fill(sw, { entry: 100, side: 1 }), null, 'swing needs a stop');
/* fixed scalp: legs 0 and 20 under 2000 (75/25), stop 50 away → 1950, average 1995, 45 to the stop, 2R = 2085 */
f = F.fill({ k: 'f', sd: 50, legs: [[0, 75], [20, 25]], ts: [[2, 100]], be: 0 }, { entry: 2000, side: 1 }); eq([f.stop, f.legs.map(l => l.p), f.avg, f.d, f.targets[0].p, f.beP], [1950, [2000, 1980], 1995, 45, 2085, null], 'fixed distance');
eq(F.fill({ k: 'f', sd: 50, legs: [[0, 1]], ts: [], be: 0 }, { entry: 2000, stop: 1900, side: 1, own: 1 }).stop, 1900, 'own stop in place of the model’s');
/* percent scalp, short from 200: legs 0 and 0.5% (201), stop 1% (202); average 200.5, 1.5 to the stop; 1R = 199 */
f = F.fill({ k: 'p', sd: 1, legs: [[0, 1], [0.5, 1]], ts: [[1, 100]], be: 0 }, { entry: 200, side: 'short' }); eq([f.stop, f.legs.map(l => l.p), f.avg, f.d, f.targets[0].p], [202, [200, 201], 200.5, 1.5, 199], 'percent, short');
eq(F.fill({ k: 's', legs: [[0, 1]], ts: [[1, 60], [3, 20]], be: 0 }, { entry: 100, stop: 90, side: 1 }).rr, 1.2, 'shares under 100: the rest counts as nothing');

/* cleaning */
eq(F.clean({ id: 'a', legs: [[1, 50]], k: 's' }), null, 'a leg on the stop'); eq(F.clean({ id: 'a', legs: [], k: 's' }), null, 'no legs'); eq(F.clean({ id: 'a', legs: [[0, 1]], k: 'p' }), null, 'percent without a stop distance'); eq(F.clean({ id: 'a', k: 's', legs: [[0, 10], [0.9, 90]], ts: [[1, 100]] }), null, 'average 0.81 deep: 1R lies nearer than the first leg'); eq(F.fill({ k: 's', legs: [[0, 10], [0.9, 90]], ts: [[1, 100]] }, { entry: 100, stop: 90, side: 1 }), null, 'and has no prices'); eq(!!F.clean({ id: 'a', k: 's', legs: [[0.9, 90]], ts: [[1, 100]] }), true, 'one deep leg alone can');
eq(F.clean({ id: '<b>', legs: [[0, 1]] }), null, 'bad id');
eq(F.clean({ id: 'a', n: ' n\n', k: 's', legs: [[0.5, 40], [0, 60], ['x', 1], [0.2, -1]], ts: [[2, 50], [1, 50], [-1, 5]], be: 'x', h: 24, zz: 1 }), { id: 'a', n: 'n', k: 's', legs: [[0, 60], [0.5, 40]], ts: [[1, 50], [2, 50]], be: 0, h: 24 }, 'sorted, only known fields');
{ const m = {}, ls = { getItem: k => m[k] || null, setItem: (k, v) => { m[k] = v; } }; F.save(ls, Array.from({ length: 30 }, (_, i) => Object.assign({}, sw, { id: 'm' + i }))); eq(F.load(ls).length, 24, 'at most 24'); m.ek_jx_models = '{bad'; eq(F.load(ls), [], 'broken storage'); m.ek_jx_models = JSON.stringify([sw, sw, null, 5]); eq(F.load(ls).length, 1, 'doubles and rubbish left out'); eq(JSON.stringify(Array(24).fill(Object.assign({}, sw, { n: 'x'.repeat(40), legs: Array(10).fill([0.123456, 10]), ts: Array(10).fill([1.23456, 10]) }))).length < 9e4, true, 'fits one storage value'); }

/* the engine. f: long 100/95, stop 90, average 97.5, d 7.5, targets 105 and 112.5, break-even at 105 */
f = F.fill(sw, { entry: 100, stop: 90, side: 1 }); let r;
/* all filled, then both targets: 1R·½ + 2R·½ = 1.5R */
r = F.run(f, P([100, 101, 94, 96], [96, 104, 96, 103], [103, 113, 102, 112])); eq([r.R, r.filled, r.out, r.why, F.ended(r), r.avg], [1.5, 1, 1, 'target', 'full', 97.5], 'full ladder, both targets');
eq(r.legs.map(l => +l.R.toFixed(9)), [+(0.5 * (108.75 - 100) / 7.5).toFixed(9), +(0.5 * (108.75 - 95) / 7.5).toFixed(9)], 'R per leg'); eq(r.hits.map(h => h.at), [T0 + 2 * H, T0 + 2 * H], 'when the targets came');
/* all filled and stopped = −1R exactly */
r = F.run(f, P([100, 101, 94, 96], [96, 97, 89, 91])); eq([r.R, r.filled, r.why, r.out], [-1, 1, 'stop', 0], 'planned loss');
/* price falls through the second leg and the stop in one candle: the leg was on the way, so it is filled: −1R */
r = F.run(f, P([100, 101, 97, 98], [98, 98, 88, 89])); eq([r.R, r.filled, F.ended(r)], [-1, 1, 'stop'], 'leg and stop in one candle');
/* a gap below the stop: the waiting leg is called off, the first half leaves at the open 85: ½·(85 − 100)/7.5 = −1R */
r = F.run(f, P([100, 101, 97, 98], [85, 87, 84, 86])); eq([r.R, r.filled, r.gap, r.legs[1].fill], [-1, 0.5, 1, null], 'gap through the stop, half filled'); r = F.run(f, P([100, 101, 94, 96], [80, 82, 79, 81])); eq([r.R, r.gap], [-17.5 / 7.5, 1], 'gap through the stop, all filled: worse than −1R');
/* only the near half filled, then both targets: ½·((105 + 112.5)/2 − 100)/7.5 = 0.58333R */
r = F.run(f, P([100, 106, 99, 105.5], [105.5, 113, 105, 112])); eq([r.R, r.filled, r.why, r.legs[1].fill], [0.5 * 8.75 / 7.5, 0.5, 'target', null], 'partly filled'); eq(r.R, r.legs[0].R, 'the filled leg brought it all');
/* target and stop in one candle: the stop */
r = F.run(f, P([100, 101, 94, 96], [96, 120, 89, 110])); eq([r.R, r.why], [-1, 'stop'], 'both in one candle: the stop first');
/* a waiting leg and the first target in one candle: the leg does not count, the target does; then the stop is at the average filled (100) */
r = F.run(f, P([100, 101, 97, 98], [98, 106, 94, 105], [105, 105, 99, 100])); eq([r.filled, r.legs[1].fill, r.out, F.ended(r), r.R], [0.5, null, 0.5, 'bep', 0.5 * 0.5 * 5 / 7.5], 'leg and target in one candle; the rest out at break-even');
/* after the first target the waiting leg is gone: a later dip to 95 does not fill it (no break-even here) */
let g = F.fill(Object.assign({}, sw, { be: 0 }), { entry: 100, stop: 90, side: 1 }); r = F.run(g, P([100, 106, 99, 105], [105, 105, 94, 96], [96, 97, 89, 90])); eq([r.filled, F.ended(r), r.R], [0.5, 'stopp', 0.5 * (0.5 * 5 - 0.5 * 10) / 7.5], 'part sold, then the first stop');
/* break-even after all was filled: ½ at +1R, ½ at the average = 0.5R; the same candle cannot stop at break-even */
r = F.run(f, P([100, 101, 94, 96], [96, 106, 96, 104], [104, 105, 97, 98])); eq([r.R, F.ended(r), r.beAt], [0.5, 'bep', T0 + H], 'break-even from the next candle');
r = F.run(F.fill({ k: 's', legs: [[0, 1]], ts: [[3, 100]], be: 1 }, { entry: 100, stop: 90, side: 1 }), P([100, 111, 99, 110], [110, 111, 99, 100])); eq([r.R, F.ended(r)], [0, 'be'], 'nothing sold, out at the entry');
r = F.run(F.fill({ k: 's', legs: [[0, 1]], ts: [[3, 100]], be: 1 }, { entry: 100, stop: 90, side: 1 }), P([100, 111, 99, 110], [97, 98, 96, 97])); eq([r.R, r.gap], [-0.3, 1], 'gap through break-even closes at the open');
/* never filled: too late, price gone, gap beyond the stop, candles over. Always 0R */
const deep = h => F.fill({ k: 's', legs: [[0.5, 100]], ts: [[1, 100]], be: 0, h }, { entry: 100, stop: 90, side: 1 });       /* leg 95, d 5, target 100 */
r = F.run(deep(2), P([98, 99, 97, 98], [98, 99, 97, 98], [98, 98, 94, 95])); eq([r.R, r.why, r.miss, r.filled], [0, 'none', 'time', 0], 'the order ran out before price came'); eq(F.run(deep(3), P([98, 99, 97, 98], [98, 99, 97, 98], [98, 98, 94, 95])).filled, 1, 'one hour more and it fills');
const far = F.fill({ k: 's', legs: [[0.5, 100]], ts: [[1.4, 100]], be: 0 }, { entry: 100, stop: 90, side: 1 });       /* leg 95, target 102, beyond the entry price */
eq(F.run(far, P([98, 99, 97, 98], [98, 103, 97, 100], [100, 100, 94, 95])).miss, 'away', 'price left without the order'); eq(F.run(far, P([98, 103, 94, 100])).miss, 'away', 'leg and target in one candle, nothing held: not filled'); eq(F.run(deep(0), P([98, 101, 97, 98], [98, 98, 94, 95], [95, 100, 95, 99])).R, 1, 'a target between the leg and the entry price waits for the leg'); eq(F.run(deep(0), P([98, 99, 97, 98], [85, 86, 84, 85])).miss, 'gap', 'gap beyond the stop'); eq(F.run(deep(0), P([98, 99, 97, 98])).miss, 'end', 'candles over');
/* a gap through a leg fills at the open (better): leg 95 filled at 93; stop 90 → (90 − 93)/5 = −0.6R */
r = F.run(deep(0), P([98, 99, 97, 98], [93, 94, 92, 93], [93, 93, 89, 90])); eq([r.legs[0].fill, r.R], [93, -0.6], 'gap through a leg');
/* a leg filled in a candle takes no target in it, the leg at offset 0 does */
r = F.run(F.fill({ k: 's', legs: [[0, 1]], ts: [[1, 100]], be: 0 }, { entry: 100, stop: 90, side: 1 }), P([100, 111, 95, 110])); eq([r.R, r.why], [1, 'target'], 'first candle, entry at once');
/* a gap over the target sells at the open */
r = F.run(F.fill({ k: 's', legs: [[0, 1]], ts: [[1, 100]], be: 0 }, { entry: 100, stop: 90, side: 1 }), P([100, 101, 99, 100], [115, 116, 114, 115])); eq(r.R, 1.5, 'gap over the target');
/* still open: valued at the last close; targets under 100% leave a rest */
r = F.run(F.fill({ k: 's', legs: [[0, 1]], ts: [[1, 40]], be: 0 }, { entry: 100, stop: 90, side: 1 }), P([100, 111, 95, 110], [110, 112, 104, 105])); eq([r.R, r.why, r.out], [0.4 + 0.6 * 0.5, 'open', 0.4], 'rest open at the last close');
/* short, mirrored; and costs: 0.75 in price per unit on d 7.5 = 0.1R, half of it when half is filled */
f = F.fill(sw, { entry: 100, stop: 110, side: -1 }); r = F.run(f, P([100, 106, 99, 104], [104, 104, 96, 97], [97, 98, 87, 88]), { cost: 0.75 }); eq([r.gross, r.R, r.filled], [1.5, 1.4, 1], 'short with costs'); r = F.run(f, P([100, 101, 94, 95], [95, 95, 87, 88]), { cost: 0.75 }); eq([r.gross - r.R, r.legs[1].R], [0.05, 0], 'costs only on what was filled');
eq(F.run(f, []), null, 'no candles'); eq(F.run(null, P([1, 1, 1, 1])), null, 'no plan');

/* one entry, the same rule: the ladder engine and the exit test of core.js must agree on 3000 made-up paths */
{ const rnd = J.rng(5); let worst = 0; for (let k = 0; k < 3000; k++) { const s = rnd() < 0.5 ? 1 : -1, B = []; let p = 100; for (let i = 0; i < 60; i++) { const o = p + (rnd() < 0.1 ? (rnd() - 0.5) * 6 : 0); let hi = o, lo = o; p = o; for (let j = 0; j < 4; j++) { p += (rnd() - 0.5) * 3; hi = Math.max(hi, p); lo = Math.min(lo, p); } B.push([T0 + i * H, o, hi, lo, p, H]); } B[0][1] = 100; B[0][2] = Math.max(B[0][2], 100); B[0][3] = Math.min(B[0][3], 100);
    const ts = rnd() < 0.5 ? [[1, 50], [2.5, 50]] : [[0.7, 30], [1.4, 30]], be = rnd() < 0.5 ? 1 : 0, t = { s, q: 2, e: 100, sl: 100 - s * 4, f: 0.8, u: 0 }, a = J.replay(t, B, { sl: 'orig', ts, be, h: 0 }), b = F.run(F.fill({ k: 's', legs: [[0, 100]], ts, be }, { entry: 100, stop: t.sl, side: s }), B, { cost: 0.4 }); worst = Math.max(worst, Math.abs(a.R - b.R)); } eq(worst < 1e-9, true, 'agrees with the exit test: ' + worst); }

/* a stop factor and a longest hold, from an exit rule. Entry 100, stop 90, factor 0.5: stop 95, 1R = 5; targets 2R and 3R = 110 and 115, break-even at 1R = 105 */
{ const g = { sl: 'orig', k: 0.5, ts: [[2, 50], [3, 50]], be: 1, h: 6 }, m = F.ofRule(g, 'w1', 'SL ×0.5'); eq(m, { id: 'w1', n: 'SL ×0.5', k: 's', legs: [[0, 100]], ts: [[2, 50], [3, 50]], be: 1, h: 0, sf: 0.5, hh: 6 }, 'a model from a rule');
  eq(F.clean({ id: 'w1', n: 'SL ×0.5', k: 0.5, legs: [[0, 100]], ts: g.ts, be: 1, h: 6 }), m, 'the rule’s own names: a number in k, the hold in h'); eq(F.clean(F.clean(m)), m, 'cleaned twice the same'); let q = F.clean({ id: 'a', k: 1, legs: [[0, 1]], ts: [[1, 1]], h: 0 }); eq([q.k, 'sf' in q, 'hh' in q, q.h], ['s', false, false, 0], 'factor 1 and no hold: a plain model'); q = F.clean({ id: 'a', k: 's', legs: [[0, 1]], ts: [[1, 1]], h: 24, sf: -2, hh: 'x' }); eq([q.h, 'sf' in q, 'hh' in q], [24, false, false], 'a kind in words: h stays the life of the orders, rubbish is dropped'); q = F.ofRule({ sl: 2, ts: [[1, 100]], be: 0, h: 12 }, 'a', ''); eq([q.k, q.sd, q.hh, 'sf' in q], ['p', 2, 12, false], 'a stop in percent'); eq(F.clean({ id: 'a', k: 1, sd: 2, legs: [[0, 1]], ts: [[1, 1]], h: 12 }), { id: 'a', n: '', k: 'p', legs: [[0, 1]], ts: [[1, 1]], sd: 2, be: 0, h: 0, hh: 12 }, 'percent, with the rule’s own names');
  const ls = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } }; F.save(ls, [m]); eq(F.load(ls), [m], 'through storage');
  let x = F.fill(m, { entry: 100, stop: 90, side: 1 }); eq([x.stop, x.d, x.targets.map(t => t.p), x.beP, x.hold, x.rr], [95, 5, [110, 115], 105, 6, 2.5], 'half the stop: long'); x = F.fill(m, { entry: 100, stop: 110, side: 'short' }); eq([x.stop, x.targets.map(t => t.p), x.beP], [105, [90, 85], 95], 'short'); x = F.fill(Object.assign({}, m, { sf: 1.5 }), { entry: 100, stop: 90, side: 1 }); eq([x.stop, x.targets.map(t => t.p)], [85, [130, 145]], 'one and a half: stop 85, 1R = 15'); x = F.fill({ k: 's', legs: [[0, 100]], ts: [[2, 100]], be: 0 }, { entry: 100, stop: 90, side: 1 }); eq([x.stop, x.targets[0].p, x.hold], [90, 120, 0], 'without the two fields nothing changes'); x = F.fill({ k: 's', sf: 0.5, legs: [[0, 50], [0.5, 50]], ts: [[1, 100]], be: 0 }, { entry: 100, stop: 90, side: 1 }); eq([x.legs.map(l => l.p), x.avg, x.d, x.targets[0].p], [[100, 97.5], 98.75, 3.75, 102.5], 'steps are parts of the new distance');
  /* the hold: 2 hours. Candles at 0, 1, 2 h; the third opens at 104 → 4 of 10 = 0.4R */
  r = F.run(F.fill({ k: 's', legs: [[0, 1]], ts: [[3, 100]], be: 0, hh: 2 }, { entry: 100, stop: 90, side: 1 }), P([100, 101, 99, 101], [101, 105, 100, 104], [104, 131, 80, 90])); eq([r.R, r.why, F.ended(r), r.end], [0.4, 'time', 'time', T0 + 2 * H], 'out at the open after two hours, before anything in that candle'); r = F.run(F.fill({ k: 's', legs: [[0.5, 1]], ts: [[3, 100]], be: 0, hh: 2 }, { entry: 100, stop: 90, side: 1 }), P([98, 99, 97, 98], [98, 98, 94, 95], [95, 96, 94, 95], [96, 97, 91, 92])); eq([r.R, r.end], [0.2, T0 + 3 * H], 'counted from the first fill: 95 → 96 of 5');
  const rnd = J.rng(6); let worst = 0, ways = {}, mism = 0; for (let k = 0; k < 3000; k++) { const s = rnd() < 0.5 ? 1 : -1, B = []; let p = 100; for (let i = 0; i < 60; i++) { const o = p + (rnd() < 0.1 ? (rnd() - 0.5) * 6 : 0); let hi = o, lo = o; p = o; for (let j = 0; j < 4; j++) { p += (rnd() - 0.5) * 3; hi = Math.max(hi, p); lo = Math.min(lo, p); } B.push([T0 + i * H, o, hi, lo, p, H]); } B[0][1] = 100; B[0][2] = Math.max(B[0][2], 100); B[0][3] = Math.min(B[0][3], 100);
    const g2 = { sl: 'orig', k: [0.5, 0.75, 1.5, 2][Math.floor(rnd() * 4)], ts: rnd() < 0.5 ? [[1, 50], [2.5, 50]] : [[2, 100]], be: rnd() < 0.5 ? 1 : 0, h: rnd() < 0.5 ? 12 : 0 }, t = { s, q: 2, e: 100, sl: 100 - s * 4, f: 0.8, u: 0 }, a = J.replay(t, B, g2), b = F.run(F.fill(F.ofRule(g2, 'a', ''), { entry: 100, stop: t.sl, side: s }), B, { cost: 0.4 }); worst = Math.max(worst, Math.abs(a.R - b.R)); if (a.why !== b.why && !(a.why === 'target' && b.why === 'open')) mism++; ways[a.why] = 1; } eq([worst < 1e-9, mism, Object.keys(ways).sort()], [true, 0, ['be', 'open', 'stop', 'target', 'time']], 'a model from a rule gives what the exit test gave, on 3000 paths: ' + worst); }

/* a plan's own levels: entry 101, stop 91, targets 111 (1R) half and 121 (2R) half */
f = F.levels({ side: 1, entry: 101, stop: 91, lad: [[121, 50], [111, 50]], be: 1 }); eq([f.targets.map(t => t.R), f.beP, f.rr], [[1, 2], 111, 1.5], 'levels in R'); eq(F.levels({ side: 1, entry: 101, stop: 105 }), null, 'levels: wrong stop');
/* how it really ended */
r = F.run(f, P([101, 112, 100, 111], [111, 122, 110, 121])); eq([F.really(1.5, r, T0 + 3 * H), F.really(0.4, r, T0 + 3 * H), F.really(1.5, r, T0), F.really(-1.3, r, T0), F.really(-1.02, r, T0), F.really(null, r, T0)], ['full', 'hand', 'hand', 'over', 'loss', null], 'how it really ended');

/* many trades. Model: 100 and 95, half each. Trade 1 full 1.5R, trade 2 −1R, trade 3 half filled 0.58333R, trade 4 stop missing → left out */
const tr = (i, sl) => ({ t: { id: 't' + i, s: 1, q: 1, e: 100, x: 101, sl, f: 0, u: 0, t0: T0, t1: T0 + H }, R: i, m: 1, net: i, gross: i, risk: 10, at: T0 + i, heat: null, run: null });
const Z = [{ r: tr(1, 90), p: P([100, 101, 94, 96], [96, 104, 96, 103], [103, 113, 102, 112]) }, { r: tr(2, 90), p: P([100, 101, 94, 96], [96, 97, 89, 91]) }, { r: tr(3, 90), p: P([100, 106, 99, 105.5], [105.5, 113, 105, 112]) }, { r: tr(4), p: P([100, 101, 99, 100]) }];
let E = F.every(sw, Z); eq([E.n, E.none, E.fill, E.ends.full, E.ends.stop], [3, 0, 2.5 / 3, 2, 1], 'every trade'); eq(E.out, 2 / 3, 'share sold at targets'); eq(E.s.exp, (1.5 - 1 + 0.5 * 8.75 / 7.5) / 3, 'average R'); eq(E.me.exp, 2, 'own results of the same trades'); eq(E.legs.map(l => l.n), [3, 2], 'fills per leg'); eq(E.legs[0].R + E.legs[1].R, E.s.sum, 'the legs add up to the total'); eq(E.legs[1].avg, E.legs[1].R / 2, 'average per fill');
E = F.every({ id: 'd', k: 's', legs: [[0.9, 1]], ts: [[1, 100]], be: 0, h: 0 }, Z); eq([E.none, E.s.nR, E.ends.none, E.s.sum], [2 / 3, 3, 2, Z.slice(0, 3).map(z => 0)[0] - 1], 'never filled counts as 0R'); eq(E.n < 5 && !E.legs[0].rare, true, 'no mark under five trades');
E = F.every({ id: 'd', k: 's', legs: [[0, 1], [0.9, 1]], ts: [[1, 100]], be: 0, h: 0 }, Array(6).fill(Z[2])); eq([E.legs[0].rare, E.legs[1].rare, E.legs[1].rate], [0, 1, 0], 'a leg that never fills is marked');

/* shapes and the search */
eq(F.weights(3, 0), [34, 33, 33], 'even'); eq([F.weights(4, 1).reduce((a, b) => a + b), F.weights(4, 1)[3] > F.weights(4, 1)[0], F.weights(1, 1)], [100, true, [100]], 'skew'); eq(F.shape(3, 0, 0.6, 0).map(x => x[0]), [0, 0.3, 0.6], 'even steps');
eq(F.grid(Object.assign({}, sw, { legs: [[0, 1]] })).length, 0, 'one leg: nothing to search'); let G = F.grid(sw); eq([G.length, G[0].m.legs[1][0], G[0].m.ts, G.every(c => F.clean(c.m))], [25, 0.15, sw.ts, true], 'widths × skews, exits unchanged; the 5 deep-heavy shapes whose 1R target cannot stand are left out');
G = F.grid({ id: 'x', k: 'p', sd: 2, legs: [[0.4, 50], [0.6, 30], [1, 20]], ts: [[1, 100]], be: 0, h: 0 }); eq(G.filter(c => c.wd === 0.6)[2].m.legs.map(l => l[0]), [0.4, 0.4 + 0.2 * 0.8 / 0.6, 1.2], 'spacing kept, first leg kept'); eq(G.some(c => c.wd === 0.15), false, 'no width inside the first leg');
/* first half of the trades falls to 95 and runs: deeper weight earns more there. The choice uses only that half */
const Z2 = Array.from({ length: 8 }, (_, i) => ({ r: tr(i, 90), p: i < 4 ? Z[0].p : Z[1].p })), K = F.rank(sw, Z2); eq([K.n, K.hint, K.base.a, K.base.b], [8, 1, 1.5, -1], 'halves in order'); eq(K.list.every((x, i) => !i || K.list[i - 1].s.a >= x.s.a), true, 'ranked on the first half'); eq(K.list[0].da, K.list[0].s.a - 1.5, 'difference to the saved shape'); eq(F.rank(sw, Z2, F.grid(sw).map(c => F.score(c.m, Z2))).list[0].s, K.list[0].s, 'the same in steps');
eq(F.rank(sw, Array(30).fill(Z2[0])).hint, 0, '30 trades: no longer only a hint');
console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks`); process.exit(bad ? 1 : 0);
