/* Author: Omid Dabbaghchi Mokri
   The risk centre's formulas (assets/pro/calc.js) against a second calculation that shares no code with them: the account is
   walked through the trade step by step (buy, pay the fee, hit the stop, count the money), chances are counted over every
   possible sequence, and known answers of the usual calculators are repeated. Run: node tests/test_pro_risk.js */
global.window = {}; require('../assets/pro/calc.js'); const C = window.PRO.calc; let n = 0, bad = 0;
const near = (a, b, what, tol) => { n++; if (!(Math.abs(a - b) <= (tol || 1e-9) * Math.max(1, Math.abs(b)))) { bad++; console.log('FAIL', what, 'got', a, 'want', b); } }, is = (a, b, what) => { n++; if (a !== b) { bad++; console.log('FAIL', what, 'got', a, 'want', b); } };
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

/* the usual forex example: 10,000 dollars, 2%, 50 pips on EURUSD → 40,000 units, 0.4 lot, 4 dollars a pip */
let r = C.size({ balance: 10000, risk: 2, entry: 1.1, stop: 1.095, lot: 1e5, step: 0.01, leverage: 30 }); near(r.lots, 0.4, 'EURUSD lots'); near(r.risk, 200, 'EURUSD loss'); near(r.margin, 40000 * 1.1 / 30, 'EURUSD margin');
/* USDJPY at 150, a dollar account: one yen is 1/150 dollar; 100 pips = 1 yen → 200 ÷ (1/150) = 30,000 units */
r = C.size({ balance: 10000, risk: 2, entry: 150, stop: 149, rate: 1 / 150, lot: 1e5, step: 0.01, leverage: 1 }); near(r.lots, 0.3, 'USDJPY lots');
/* gold: 5,000 dollars, 1%, a stop 10 dollars away → 5 ounces, 0.05 lot */
r = C.size({ balance: 5000, risk: 1, entry: 4300, stop: 4290, lot: 100, step: 0.01, leverage: 20 }); near(r.lots, 0.05, 'gold lots');
/* always rounded down, and said when nothing is left */
r = C.size({ balance: 10000, risk: 1.99, entry: 1.1, stop: 1.095, lot: 1e5, step: 0.01, leverage: 30 }); near(r.lots, 0.39, 'rounded down'); is(r.risk <= 199 && r.rounded, true, 'never more than the risk chosen'); r = C.size({ balance: 100, risk: 1, entry: 4300, stop: 4290, lot: 100, step: 0.01, leverage: 20 }); is(r.tooSmall, true, 'too small for one step'); near(r.smallest, 10, 'and what the smallest would lose');

/* 400 random trades: walk the account through them */
for (let k = 0; k < 400; k++) {
  const long = rnd() > 0.5, e = Math.pow(10, rnd() * 8 - 3), s = e * (long ? 1 - 0.001 - rnd() * 0.3 : 1 + 0.001 + rnd() * 0.3), t = e * (long ? 1 + 0.02 + rnd() : 1 - 0.02 - rnd() * 0.9), bal = 100 + rnd() * 1e5, pc = 0.1 + rnd() * 5, fee = rnd() * 0.2, slip = rnd() > 0.5 ? e * 0.0005 * rnd() : 0, rate = rnd() > 0.5 ? 1 : Math.pow(10, rnd() * 6 - 1), lev = 1 + Math.floor(rnd() * 50), money = rnd() > 0.5;
  const x = C.size({ balance: bal, risk: money ? bal * pc / 100 : pc, riskUnit: money ? 'm' : '%', entry: e, stop: s, target: t, side: long ? 'long' : 'short', rate, leverage: lev, feePct: fee, slip, fundingPct: 0.01, hours: 25, mmrPct: 0.5 }), dir = long ? 1 : -1;
  const trade = out => { let acc = bal; acc -= x.qty * e * fee / 100 * rate; acc += dir * x.qty * (out - e) * rate; acc -= x.qty * out * fee / 100 * rate; return acc - bal; };
  near(-trade(s) + x.qty * slip * rate, bal * pc / 100, k + ' the loss at the stop is the risk chosen', 1e-7); near(trade(t), x.profit, k + ' the profit at the target', 1e-7); near(trade(x.breakeven), 0, k + ' break-even', 1e-7 * bal); near(x.profit / x.risk, x.rr, k + ' reward to risk', 1e-7);
  near(x.margin * lev, x.qty * e * rate, k + ' margin', 1e-9); near(x.funding, dir * x.qty * e * rate * 0.0001 * 3, k + ' three fundings in 25 hours', 1e-9);
  /* liquidation: at that price what is left of the margin is just the maintenance margin */
  if (x.liq != null) near(x.margin / rate + dir * x.qty * (x.liq - e), 0.005 * x.qty * x.liq, k + ' liquidation leaves the maintenance margin', 1e-7);
  /* the win rate needed: with it the account neither grows nor shrinks */
  const p = x.winNeed / 100; near(p * x.profit - (1 - p) * x.risk, 0, k + ' win rate needed', 1e-7 * bal);
}
is(C.size({ balance: 1000, risk: 1, entry: 100, stop: 95, rate: null, leverage: 1 }).err, undefined, 'one currency: no rate needed'); is(C.size({ balance: 1000, risk: 1, entry: 100, stop: 95, rate: NaN }).err, 'rate', 'no rate: no figure'); is(C.size({ balance: 1000, risk: 1200, riskUnit: 'm', entry: 100, stop: 95 }).err, 'risk', 'more than the account');

/* Kelly: the best point of the growth curve, searched by trying every share */
for (const [w, rr] of [[45, 2], [60, 1], [55, 1.3], [30, 4]]) { let best = 0, at = 0; for (let f = 0; f < 0.99; f += 0.0001) { const g = Math.pow(1 + f * rr, w) * Math.pow(1 - f, 100 - w); if (g > best) { best = g; at = f; } } near(C.kelly({ winPct: w, rr }).full / 100, at, 'Kelly ' + w + '/' + rr + ' found by search', 2e-4); near(C.growth(w, rr, at), Math.log(best) / 100, 'growth per trade', 1e-9); }
/* expectancy by a hundred trades */
for (const [w, rr] of [[45, 2], [33, 2], [70, 0.4]]) { let sum = 0, won = 0, lost = 0; for (let i = 0; i < 100; i++) if (i < w) { sum += rr; won += rr; } else { sum--; lost++; } r = C.expectancy({ winPct: w, rr }); near(r.ev, sum / 100, 'expectancy'); near(r.profitFactor, won / lost, 'profit factor'); }
/* drawdown and compounding, one step at a time */
{ let a = 1; for (let i = 0; i < 7; i++) a -= a * 0.03; r = C.drawdown({ ddPct: 20, riskPct: 3, losses: 7 }); near(r.afterStreak, (1 - a) * 100, 'seven losses'); near(a * (1 + r.streakRecover / 100), 1, 'and back'); near(0.8 * (1 + r.recover / 100), 1, 'recovery'); let b = 500; for (let i = 0; i < 36; i++) b = b + b * 0.021 + 40; near(C.compound({ start: 500, ratePct: 2.1, periods: 36, add: 40 }).final, b, 'compounding'); }
/* a run of losses: every sequence of 14 trades counted */
for (const [q, k] of [[55, 3], [40, 5], [55, 1], [70, 14]]) { let p = 0; for (let m = 0; m < 16384; m++) { let run = 0, hit = false, pr = 1; for (let i = 0; i < 14; i++) { if (m >> i & 1) { pr *= q / 100; if (++run >= k) hit = true; } else { pr *= 1 - q / 100; run = 0; } } if (hit) p += pr; } near(C.runs(q, k, 14), p * 100, `a run of ${k} at ${q}%`, 1e-9); }
is(C.runs(55, 20, 10), 0, 'no room for the run');
/* ruin: every sequence of 14 trades counted, against the simulation (4,000 paths: within 3 points) */
for (const [w, rr, risk, D] of [[45, 1.5, 5, 20], [35, 2, 4, 15], [50, 1, 3, 12]]) {
  let p = 0; for (let m = 0; m < 16384; m++) { let e = 1, pk = 1, pr = 1, dead = false; for (let i = 0; i < 14; i++) { if (m >> i & 1) { pr *= w / 100; if (!dead) e *= 1 + risk / 100 * rr; } else { pr *= 1 - w / 100; if (!dead) e *= 1 - risk / 100; } pk = Math.max(pk, e); if (e <= pk * (1 - D / 100)) dead = true; } if (dead) p += pr; }
  r = C.ruin({ winPct: w, rr, riskPct: risk, ddPct: D, trades: 14, fan: 1 }); n++; if (Math.abs(r.prob - p * 100) > 3) { bad++; console.log('FAIL ruin', w, rr, r.prob, p * 100); } is(r.fan[r.fan.length - 1].n, 14, 'the fan ends with the last trade'); near(r.fan[r.fan.length - 1].q[2], r.median, 'its middle is the median'); is(r.fan.every(x => x.q.every((v, i) => !i || v >= x.q[i - 1])), true, 'the bands never cross');
}
/* ATR against its definition written out in full */
{ const B = []; let c = 100; for (let i = 0; i < 80; i++) { const o = c; c = o * (1 + (rnd() - 0.5) * 0.05); B.push({ o, c, h: Math.max(o, c) * (1 + rnd() * 0.01), l: Math.min(o, c) * (1 - rnd() * 0.01) }); } const tr = B.slice(1).map((b, i) => Math.max(b.h, B[i].c) - Math.min(b.l, B[i].c)); let a = tr.slice(0, 14).reduce((x, y) => x + y, 0) / 14; tr.slice(14).forEach(t => { a += (t - a) / 14; }); near(C.atr(B, 14), a, 'ATR 14'); is(C.atr(B.slice(0, 10), 14), null, 'too few candles: none'); }
is(C.minLev(2500, 1000), 2.5, 'the leverage that fits'); is(C.minLev(500, 1000), 1, 'none needed'); is(C.num('۱۲٬۳۴۵٫۵'), 12345.5, 'Persian digits'); is(isNaN(C.num('1,2x')), true, 'not a number'); is(C.num('-3'), -3, 'minus');
console.log(n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
