/* Author: Omid Dabbaghchi Mokri
   The portfolio's arithmetic (assets/pro/portfolio.js, P.pf) against figures worked out by hand and against a second,
   separately written calculation on random ledgers; and the joining of two copies of the book (assets/account/merge.js).
   Run: node tests/test_pro_portfolio.js */
global.window = {}; require('../assets/pro/portfolio.js'); const M = window.PRO.pf, G = require('../assets/account/merge.js');
let n = 0, bad = 0;
const near = (a, b, what, tol) => { n++; if (!(Math.abs(a - b) <= (tol || 1e-9) * Math.max(1, Math.abs(b)))) { bad++; console.log('FAIL', what, 'got', a, 'want', b); } };
const is = (a, b, what) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL', what, 'got', JSON.stringify(a), 'want', JSON.stringify(b)); } };
const D = 86400, T0 = 20000 * D, Q = { BTC: 'USDT', ETH: 'USDT', IR_GERAM18: 'IRT', FX_EURUSD: 'USD' };
/* one tether is 100,000 toman on day 20000 and 1,000 more each day; one dollar is one tether */
const toman = t => 100000 + 1000 * ((t || T0 + 100 * D) - T0) / D, rate = (c, t) => c === 'USDT' || c === 'USD' ? 1 : c === 'IRT' ? 1 / toman(t) : null;
const env = (base, o) => Object.assign({ base, rate, quote: s => Q[s] || 'USDT', now: T0 + 100 * D }, o);
let id = 0; const tx = (k, s, q, p, day, f) => k === 'b' || k === 's' ? { id: 'x' + ++id, k, s, q, p, f: f || 0, t: T0 + day * D, u: 1 } : { id: 'x' + ++id, k, c: s, q, t: T0 + day * D, u: 1 };
const now = (T0 + 100 * D) * 1000 + 36e5, px = o => s => o[s] ? { c: o[s][0], o: o[s][1], t: o[s][2] || now } : null;

/* first in, first out, as TradingView counts: 1 at 100 (+1), 3 at 200 (+3); selling 2 at 250 (−2) takes the 1 (101) and one of the 3 (201)
   → 498 − 302 = 196; the 2 left had cost 402 */
{ const X = [tx('b', 'BTC', 1, 100, 0, 1), tx('b', 'BTC', 3, 200, 1, 3), tx('s', 'BTC', 2, 250, 2, 2)], g = M.holdings(X, env('USDT'), px({ BTC: [300, 290] }), now), o = g.rows[0], a = M.holdings(X, env('USDT', { how: 'avg' }), px({ BTC: [300, 290] }), now);
  near(o.real, 196, 'FIFO realised'); near(o.avg, 201, 'FIFO average of what is left'); near(o.un, 198, 'FIFO unrealised'); near(g.T.gain, a.T.gain, 'both ways of counting give the same profit in all');
  const lost = M.holdings([tx('b', 'BTC', 1, 100, 0), tx('b', 'BTC', 1, 200, 5), tx('s', 'BTC', 1, 300, 6)], { base: 'EUR', rate: (c, t) => c === 'EUR' ? (t === T0 ? null : 1) : 1, quote: () => 'USDT', now: T0 + 100 * D }, px({ BTC: [300, 290] }), now); near(lost.rows[0].un, 100, 'the first purchase had no rate that day: once sold, what is left counts again'); }
/* average cost with fees: 1 at 100 (+1), 3 at 200 (+3) → cost 704, average 176; sell 2 at 250 (−2) → 498 − 352 = 146 */
let L = [tx('b', 'BTC', 1, 100, 0, 1), tx('b', 'BTC', 3, 200, 1, 3), tx('s', 'BTC', 2, 250, 2, 2)], h = M.holdings(L, env('USDT', { how: 'avg' }), px({ BTC: [300, 290] }), now), r = h.rows[0];
near(r.avg, 176, 'average price with fees'); near(r.q, 2, 'held'); near(r.real, 146, 'realised'); near(r.val, 600, 'value'); near(r.un, 600 - 352, 'unrealised'); near(h.T.gain, 146 + 248, 'total'); near(r.day, 20, 'the day: 2 × 10'); near(h.T.bought, 704, 'bought in all');
/* order of entry does not matter, only the dates */
near(M.holdings([L[2], L[1], L[0]], env('USDT'), px({ BTC: [300, 290] }), now).rows[0].real, 196, 'typed in another order');
/* selling more than held, also when a later purchase would cover it; exactly all is fine and leaves nothing */
is(M.check([tx('b', 'BTC', 1, 100, 5), tx('s', 'BTC', 1.01, 100, 6)], env('USDT')).why, 'over', 'more than held'); is(M.check([tx('s', 'BTC', 1, 100, 1), tx('b', 'BTC', 1, 100, 2)], env('USDT')).why, 'over', 'sold before bought'); near(M.check([tx('b', 'BTC', 1, 100, 5), tx('s', 'BTC', 2, 100, 6)], env('USDT')).held, 1, 'says what was held');
is(M.check([tx('b', 'BTC', 0.1, 100, 1), tx('b', 'BTC', 0.2, 100, 2), tx('s', 'BTC', 0.3, 100, 3)], env('USDT')), null, '0.1 + 0.2 can all be sold'); near(M.holdings([tx('b', 'BTC', 0.1, 100, 1), tx('b', 'BTC', 0.2, 100, 2), tx('s', 'BTC', 0.3, 100, 3)], env('USDT'), px({}), now).rows[0].q, 0, 'nothing left');
/* a price that cannot be read: out of the total, named, the rest stands */
h = M.holdings([tx('b', 'BTC', 1, 100, 0), tx('b', 'ETH', 1, 50, 0)], env('USDT'), px({ BTC: [120, 110] }), now); is(h.T.left, ['ETH'], 'named'); near(h.T.val, 120, 'total without it'); near(h.T.cost, 100, 'cost without it'); near(h.T.un, 20, 'profit without it');
h = M.holdings([tx('b', 'BTC', 1, 100, 0)], env('XYZ'), px({ BTC: [120, 110] }), now); is(h.rows[0].out, 'rate', 'no rate for the currency'); is(isNaN(h.T.val) && isNaN(h.T.gain), true, 'nothing readable: no total, not a zero');
/* toman: 2 g at 5,000,000 toman on day 0 (rate 100,000: 100 USDT); now 9,000,000 at rate 200,000 → 90 USDT: a loss in dollars, a profit in toman */
L = [tx('b', 'IR_GERAM18', 2, 5e6, 0)]; const gp = px({ IR_GERAM18: [9e6, 9e6] });
near(M.holdings(L, env('USDT'), gp, now).T.un, -10, 'toman asset in dollars'); near(M.holdings(L, env('IRT'), gp, now).T.un, 8e6, 'the same in toman'); near(M.holdings(L, env('USDT'), gp, now).rows[0].avg, 5e6, 'the average price stays in the market\'s own currency');
/* cash: 1000 in, 1 at 600 (+1) → 399 left; sell at 700 (−1) → 1098; 98 out → 1000 */
L = [tx('d', 'USDT', 1000, 0, 0), tx('b', 'BTC', 1, 600, 1, 1), tx('s', 'BTC', 1, 700, 2, 1), tx('w', 'USDT', 98, 0, 3)]; h = M.holdings(L, env('USDT'), px({}), now); near(h.T.cash, 1000, 'cash'); near(h.T.real, 98, 'realised with both fees'); is(M.check(L.concat(tx('w', 'USDT', 1000.5, 0, 4)), env('USDT')).why, 'cash', 'more cash than there is');
/* a deposit in toman pays for a coin in tether: 50,000,000 at 100,000 = 500 USDT, 200 spent → 30,000,000 left */
h = M.holdings([tx('d', 'IRT', 5e7, 0, 0), tx('b', 'BTC', 2, 100, 0)], env('IRT'), px({ BTC: [100, 100] }), now); near(h.cash.find(c => c.c === 'IRT').q, 3e7, 'the other pocket pays at that day\'s rate');
/* bought today: the day counts from the price paid, not from the open */
L = [tx('b', 'BTC', 1, 100, 0), tx('b', 'BTC', 1, 115, 100)]; h = M.holdings(L, env('USDT'), px({ BTC: [120, 110] }), now); near(h.rows[0].day, 10 + 5, 'day with a purchase of today');
/* income and cost */
h = M.holdings([tx('b', 'BTC', 1, 100, 0), tx('i', 'USDT', 7, 0, 1), tx('c', 'USDT', 2, 0, 2)], env('USDT'), px({ BTC: [100, 100] }), now); near(h.T.gain, 5, 'income less cost');

/* ---- a second calculation, written another way (units in a queue of equal shares), on 300 random ledgers */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let k = 0; k < 300; k++) {
  const X = [], S = ['BTC', 'IR_GERAM18']; const held = { BTC: 0, IR_GERAM18: 0 };
  for (let i = 0; i < 25; i++) { const s = S[+(rnd() > 0.5)], sell = held[s] > 0 && rnd() > 0.55, q = sell ? held[s] * (rnd() > 0.8 ? 1 : rnd()) : 0.01 + rnd() * 5, p = (s === 'BTC' ? 100 : 5e6) * (0.5 + rnd()), f = rnd() > 0.5 ? q * p * 0.002 : 0; held[s] += sell ? -q : q; if (held[s] < 1e-9) held[s] = 0; X.push(tx(sell ? 's' : 'b', s, q, p, i, f)); }
  const base = rnd() > 0.5 ? 'IRT' : 'USDT', P2 = { BTC: 130, IR_GERAM18: 7e6 }, avg = k % 2 > 0, H = M.holdings(X, env(base, { how: avg ? 'avg' : '' }), px({ BTC: [130, 128], IR_GERAM18: [7e6, 6.9e6] }), now);
  const usd = (v, s, t) => s === 'BTC' ? v : v / toman(t), out = (u, t) => base === 'IRT' ? u * toman(t) : u;
  let val = 0, un = 0, re = 0, inn = 0, got = 0;
  S.forEach(s => { let q = 0, c = 0, sold = 0; const buys = []; X.filter(x => x.s === s).forEach(x => { if (x.k === 'b') { const a = out(usd(x.q * x.p + x.f, s, x.t), x.t); buys.push([q + sold, q + sold + x.q, a / x.q]); q += x.q; c += a; inn += a; } else { const a = out(usd(x.q * x.p - x.f, s, x.t), x.t), part = avg ? c * x.q / q : buys.reduce((z, b) => z + Math.max(0, Math.min(b[1], sold + x.q) - Math.max(b[0], sold)) * b[2], 0); sold += x.q; got += a; re += a - part; c -= part; q -= x.q; if (q < 1e-9) q = c = 0; } }); const v = out(usd(q * P2[s], s, 0), 0); val += v; un += v - c; });
  near(H.T.val, val, 'random ' + k + ' value', 1e-6); near(H.T.un, un, 'random ' + k + ' unrealised', 1e-6); near(H.T.real, re, 'random ' + k + ' realised', 1e-6);
  near(H.T.gain, val + got - inn, 'random ' + k + ': profit = value + money back − money in', 1e-6);
}

/* ---- over time: 100 in at 100, up 10%, 110 more in, up 10% → 21% whatever was paid in; the benchmark moves alone */
const C = { BTC: { 20000: 100, 20001: 110, 20002: 121, 20003: 60.5 } }, close = (s, d) => C[s][d] || null;
L = [tx('b', 'BTC', 1, 100, 0), tx('b', 'BTC', 1, 110, 1.5)]; let ser = M.series(L, env('USDT', { now: T0 + 3 * D }), close, 20003); is(ser.map(p => +p.v.toFixed(6)), [100, 220, 242, 121], 'value by day'); near(ser[1].r, 10 / 210 * 100, 'the second day: 10 earned on 100 + 110'); near(ser[3].r, ((220 / 210) * (242 / 220) * 0.5 - 1) * 100, 'chained'); is(ser.map(p => p.m), [100, 210, 210, 210], 'money put in');
let st = M.stretch(ser, 20002, d => ({ 20001: 10, 20002: 11, 20003: 22 })[d]); near(st.ret, (1.1 * 0.5 - 1) * 100, 'a stretch starts from the close before it'); near(st.bench, 120, 'benchmark from the same close'); near(st.dd, -50, 'deepest fall');
/* sold all at a price above yesterday's close: no negative or infinite day */
ser = M.series([tx('b', 'BTC', 1, 100, 0), tx('s', 'BTC', 1, 180, 1)], env('USDT', { now: T0 + 3 * D }), close, 20003); near(ser[1].r, 80, 'sold out on the way up'); near(ser[3].r, 80, 'and stays there');
is(M.series([{ id: 'o', k: 'b', s: 'BTC', q: 1, p: 1, t: 0, o: 1 }], env('USDT'), close, 20003), [], 'no dates at all: no invented history');

/* ---- the old saved shape: nothing lost, the same on two devices, the same code on both sides */
const old = { lists: [{ n: '', rows: [{ s: 'BTC', q: 0.5, p: 30000 }, { s: 'ETH', q: 2, p: 0 }] }, { n: 'بلندمدت', rows: [{ s: 'SOL', q: 10, p: 20 }] }, { n: 'empty', rows: [] }], cur: 1 };
let U = M.up(old); is(U.lists.map(l => [l.n, l.tx.length]), [['', 2], ['بلندمدت', 1], ['empty', 0]], 'every list and row'); h = M.holdings(U.lists[0].tx, env('USDT'), px({ BTC: [40000, 40000], ETH: [10, 10] }), now); near(h.T.un, 5000 + 20, 'the same profit as before'); is(M.up(old), M.up(JSON.parse(JSON.stringify(old))), 'the same ids every time'); is(M.up(old), G.pfUp(old), 'portfolio.js and merge.js upgrade alike'); is(M.up(U), U, 'a new book stays as it is');

/* ---- two copies */
const book = o => JSON.stringify(o), one = (tx, u, n) => ({ X: {}, cur: 0, lists: [{ cur: 'USDT', id: 'L1', n: n || 'a', rows: [], tx, u: u || 1 }], v: 2 });
const t1 = M.clean(tx('b', 'BTC', 1, 100, 1)), t2 = M.clean(tx('b', 'ETH', 1, 50, 2)), t3 = M.clean(tx('s', 'BTC', 1, 100, 3)), J = (a, b) => JSON.parse(G.mergePf(book(a), book(b)));
is(J(one([t1, t2]), one([t1, t3])).lists[0].tx.map(x => x.id).sort(), [t1.id, t2.id, t3.id].sort(), 'both devices\' transactions stay'); is(G.mergePf(book(one([t1, t2])), book(one([t1, t3]))), G.mergePf(book(one([t1, t3])), book(one([t1, t2]))), 'the same whichever comes first');
const m1 = G.mergePf(book(one([t1, t2])), book(one([t1, t3]))); is(G.mergePf(m1, book(one([t1, t2]))), m1, 'settles'); is(J(one([t1], 5, 'new name'), one([t1], 2, 'old')).lists[0].n, 'new name', 'the newer name');
const now2 = Date.now(), del = one([t2]); del.X[t1.id] = now2; is(J(del, one([t1, t2])).lists[0].tx.map(x => x.id), [t2.id], 'a deletion stays deleted'); is(J(del, one([Object.assign({}, t1, { u: now2 + 5 }), t2])).lists[0].tx.length, 2, 'changed after the deletion: it stays');
const gone = { X: { L1: now2 }, cur: 0, lists: [], v: 2 }; is(J(gone, one([t1])).lists.length, 0, 'a deleted portfolio stays deleted');
is(J(old, old).lists.length, 3, 'old and old: once, not twice'); is(J(old, { lists: [{ n: '', rows: [{ s: 'XRP', q: 1, p: 1 }] }], cur: 0 }).lists.length, 4, 'two different old copies: both kept');
{ const V = M.up(old); V.lists[0].tx.push(Object.assign({}, t1, { u: now2 })); is(J(old, V).lists.length, 3, 'an old copy joins its own upgrade'); is(J(old, V).lists.find(l => l.n === '').tx.length, 3, 'and adds nothing twice'); }
{ const V = one([t1]); V.lists[0].rows = [{ p: 100, q: 1, s: 'BTC' }]; is(J({ lists: [{ n: 'a', rows: [{ s: 'BTC', q: 1, p: 100 }] }], cur: 0 }, V).lists.length, 1, 'a page left open on the old version is no second portfolio'); }
is(JSON.parse(G.joinKey({ v: book(one([t1, t2])), t: 1 }, { v: book(one([t1, t3])), t: 2 }).v).lists[0].tx.length, 3, 'first contact with an account: joined too'); is([G.isJoin('ek_pro_pf'), G.isJoin('ek_pd_3'), G.isJoin('ek_pro_plans'), G.syncable('ek_pro_pf')], [true, true, false, true], 'the keys');

/* ---- CSV: out and in again without a loss; TradingView's own columns; bad lines named */
const find = s => ({ 'BINANCE:BTCUSDT': 'BTC', BTC: 'BTC', IR_GERAM18: 'IR_GERAM18', 'NASDAQ:AAPL': 'GM_AAPL' })[s] || null, op = { base: 'USDT', now: T0 / 1 + 200 * D, off: () => 0, cur: c => /^(USDT|USD|IRT|EUR)$/.test(c), quote: s => Q[s] || 'USD' }, stamp = t => t ? new Date(t * 1000).toISOString().slice(0, 19).replace('T', ' ') : '';
L = [Object.assign(tx('b', 'BTC', 0.123456789, 100.5, 1.25, 0.2), { n: '=1+1, "x"' }), tx('s', 'BTC', 0.1, 120, 2), tx('d', 'IRT', 5e6, 0, 0), { id: 'q', k: 'b', s: 'IR_GERAM18', q: 1, p: 5e6, t: 0, o: 1, u: 0 }]; let csv = M.toCSV(L, s => s === 'BTC' ? 'BINANCE:BTCUSDT' : '', true, stamp, 'USDT'), back = M.fromCSV(csv, find, op);
is(back.bad, [], 'our own file: no bad line'); const bare = x => { const y = M.clean(x); delete y.id; delete y.u; return y; }; is(back.tx.map(bare), L.slice().sort(M.order).map(bare), 'our own file: every value back'); n++; if (!/'=1\+1/.test(csv)) { bad++; console.log('FAIL a note is never a formula'); }
csv = M.toCSV(L, s => s === 'BTC' ? 'BINANCE:BTCUSDT' : '', false, stamp, 'USDT'); is(csv.split('\r\n')[0], '\uFEFFSymbol,Side,Qty,Fill Price,Commission,Closing Time', 'TradingView\'s columns'); n++; if (!/BINANCE:BTCUSDT,sell,0\.1,120,,/.test(csv)) { bad++; console.log('FAIL TradingView row', csv); }
back = M.fromCSV('Symbol,Side,Qty,Status,Fill Price,Commission,Closing Time\n$CASH,deposit,5000,Filled,,,2024-01-02\nNASDAQ:AAPL,buy,10,Filled,150.25,1.00,2024-03-01 10:30:00\nNASDAQ:AAPL,dividend,12.5,Filled,,,2024-05-15\nNASDAQ:AAPL,buy,1,Cancelled,1,,2024-05-15\nXX:NOPE,buy,1,Filled,1,,2024-05-15\nNASDAQ:AAPL,split,1,Filled,2,,2024-05-15\nNASDAQ:AAPL,buy,-1,Filled,2,,2024-05-15\nNASDAQ:AAPL,buy,1,Filled,2,,2024-13-15\n', find, op);
is(back.tx.map(x => x.k + (x.s || x.c)), ['dUSDT', 'bGM_AAPL', 'iGM_AAPL'], 'TradingView\'s sample'); near(back.tx[1].f, 1, 'commission'); is(back.bad.map(b => b.n + b.why), ['5status', '6sym', '7side', '8qty', '9time'], 'bad lines by number'); is(M.fromCSV('a,b\n1,2', find, op).bad[0].why, 'head', 'not such a file');
is([M.num('۱۲٬۳۴۵٫۵'), M.num('1,234.5'), M.num(' 0.5 ')], [12345.5, 1234.5, 0.5], 'digits'); is([M.num('12abc'), M.num('')].map(isNaN), [true, true], 'not a number');
console.log(n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
