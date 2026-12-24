/* Author: Omid Dabbaghchi Mokri. node tests/test_journal.js — the arithmetic of /journal/ against answers worked out by hand. */
'use strict';
const J = require('../assets/journal/core.js'), zlib = require('zlib');
let n = 0, bad = 0;
const eq = (a, b, m) => { n++; const ok = typeof b === 'number' && typeof a === 'number' ? Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)) : JSON.stringify(a) === JSON.stringify(b); if (!ok) { bad++; console.log('✗', m, 'got', JSON.stringify(a), 'want', JSON.stringify(b)); } };
const near = (a, b, d, m) => { n++; if (!(Math.abs(a - b) <= d)) { bad++; console.log('✗', m, 'got', a, 'want', b); } };
const U = (...a) => Date.UTC(...a);

// numbers and dates
[['1,234.56', 1234.56], ['1.234,56', 1234.56], ['0,25', 0.25], ['(12.3)', -12.3], ['-0.5 USDT', -0.5], ['$1,200', 1200], ['۱۲٬۳۴۵٫۶', 12345.6], ['60,000', 60000], ['0.00001234', 0.00001234], ['1e-5', 1e-5], ['+3', 3], ['1 234 567', 1234567], ['0.5BTC', 0.5], ['12 %', 12], ['−7', -7], ['0.001 1000PEPE', 0.001]].forEach(([a, b]) => eq(J.num(a), b, 'num ' + a));
['', 'abc', '--', '1.2.x', 'BTC'].forEach(a => eq(isNaN(J.num(a)), true, 'not a number: ' + a));
eq(J.num('1,234', ','), 1.234, 'comma decimals'); eq(J.j2g(1405, 10, 3), [2026, 12, 24], 'jalali'); eq(J.g2j(2026, 12, 24), [1405, 10, 3], 'to jalali'); eq(J.j2g(1403, 12, 30), [2025, 3, 20], 'leap year end'); eq(J.g2j(2025, 3, 21), [1404, 1, 1], 'nowruz');
for (let d = U(2019, 0, 1); d < U(2032, 0, 1); d += 864e5) { const x = new Date(d), j = J.g2j(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()), g = J.j2g(...j); if (g[0] !== x.getUTCFullYear() || g[1] !== x.getUTCMonth() + 1 || g[2] !== x.getUTCDate()) { eq(g, 'round trip', String(x)); break; } }
const t0 = U(2026, 0, 2, 13, 4, 5);
[['2026-01-02 13:04:05'], ['2026-01-02T13:04:05Z'], ['2026/01/02 13:04:05'], ['2026.01.02 13:04:05'], ['01/02/2026 01:04:05 PM'], ['02/01/2026 - 13:04:05', { dmy: true }], [String(t0)], [t0 / 1000], ['2026-01-02 16:34:05+03:30'], ['2026-01-02 16:34:05', { off: 210 }], ['Jan 2, 2026, 13:04:05'], ['2 Jan 2026 13:04:05'], ['1404/10/12 13:04:05'], ['۱۴۰۴/۱۰/۱۲ ۱۳:۰۴:۰۵'], ['2026-01-02 13:04:05 (UTC)'], ['26-01-02 13:04:05']].forEach(([a, o]) => eq(J.time(a, o), t0, 'time ' + a));
eq(isNaN(J.time('hello')), true, 'no date'); eq(isNaN(J.time('2026-13-40')), true, 'bad date'); eq(J.time(46024.5), U(2026, 0, 2, 12), 'spreadsheet day'); eq(J.dayFirst(['03/04/2026', '25/04/2026']), true, 'day first'); eq(J.dayFirst(['04/25/2026']), false, 'month first'); eq(J.dayFirst(['03/04/2026']), null, 'undecided');

// symbols
[['BTCUSDT', 'BTC'], ['BTC-USDT-SWAP', 'BTC'], ['BINANCE:BTCUSDT.P', 'BTC'], ['ETH/USDT:USDT', 'ETH'], ['1000PEPEUSDT', '1000PEPE'], ['SOL', 'SOL'], ['SOLUSDC', 'SOL'], ['BTC-26DEC26', null], ['XBTUSDTM', 'BTC'], ['BTCUSDT_260327', 'BTC'], ['ETH_USDT', 'ETH'], ['BTCUSDT Perpetual', 'BTC'], ['XAUUSD.m', 'XAUUSD'], ['EURUSD', 'EURUSD'], ['TONUSDT', 'TON'], ['USDCUSDT', 'USDC']].forEach(([a, b]) => b && eq(J.sym(a).c, b, 'sym ' + a));
eq(J.sym('BTCIRT'), { c: 'BTC', k: 'irt' }, 'toman market'); eq(J.sym('EURUSD').k, 'fx', 'forex');

// files. Rows are made up; the header lines follow the exports' own
function run(txt, o = {}) { const rows = J.csv(txt), s = J.sniff(rows, o.name); if (!s) return null; const r = J.read(s.body, Object.assign({ map: s.map, head: s.head, kind: s.kind, tv: s.tv, dmy: s.dmy, spot: s.spot, sym: s.sym, src: s.src }, o)); r.s = s; return r; }
let r = run('Contracts,Closing Direction,Qty,Entry Price,Exit Price,Closed P&L,Exit Type,Filled/Settlement Time(UTC+0),Create Time\nBTCUSDT,Sell,0.1,60000,61000,93.4,Trade,2026-03-02 10:00:00,2026-03-01 09:00:00\nETHUSDT,Buy,2,3000,3100,-206,Trade,2026-03-03 10:00:00,2026-03-02 09:00:00');
eq([r.s.src, r.s.kind, r.trades.length, r.trades[0].s, r.trades[1].s, r.trades[0].e, r.trades[0].x, r.trades[0].t0], ['Bybit', 'trades', 2, 1, -1, 60000, 61000, U(2026, 2, 1, 9)], 'closing direction'); eq(r.bad.length, 0, 'no rejects'); eq(r.agree, 1, 'results agree');
r = run('Futures;Open Time;Close Time;Margin Mode;Avg Entry Price;Avg Close Price;Direction;Closing Qty (Cont.);Trading Fee;Realized PNL;Status\n' + 'X');
r = run('Symbol,Position Side,Entry Price,Avg. Close Price,Max Open Interest,Closed Vol.,Closing PNL,Opened,Closed,Status\nBTCUSDT,Long,"60,000.5",61000,"0.5 BTC","0.5 BTC",499.75 USDT,2026-03-01 09:00:00,2026-03-02 09:00:00,Closed');
eq([r.trades.length, r.trades[0].e, r.trades[0].q, r.trades[0].g, r.trades[0].t1], [1, 60000.5, 0.5, 499.75, U(2026, 2, 2, 9)], 'position history');
// a file whose "Buy" is the closing side, without saying so
r = run('Symbol,Side,Qty,Entry Price,Exit Price,PnL,Close Time\n' + [1, 2, 3, 4].map(i => `BTCUSDT,Sell,1,100,${100 + i},${i},2026-03-0${i} 10:00:00`).join('\n'));
eq([r.flip, r.trades.every(t => t.s === 1), r.trades[0].t0], [true, true, null], 'side read from the results');
// fills: add, partial close, flip
r = run('Date(UTC),Symbol,Side,Price,Quantity,Amount,Fee,Fee Coin,Realized Profit,Quote Asset\n2026-03-01 10:00:00,BTCUSDT,BUY,100,1,100,0.04,USDT,0,USDT\n2026-03-01 11:00:00,BTCUSDT,BUY,110,1,110,0.04,USDT,0,USDT\n2026-03-01 12:00:00,BTCUSDT,SELL,120,1,120,0.05,USDT,15,USDT\n2026-03-01 13:00:00,BTCUSDT,SELL,130,2,260,0.10,USDT,25,USDT\n2026-03-01 14:00:00,BTCUSDT,BUY,125,1,125,0.05,USDT,5,USDT');
eq([r.s.src, r.s.kind, r.trades.length], ['Binance', 'fills', 2], 'fills → positions');
eq([r.trades[0].q, r.trades[0].e, r.trades[0].x, r.trades[0].g], [2, 105, 125, 27.5], 'average entry and exit'); eq(r.trades[0].f, 0.04 + 0.04 + 0.05 + 0.05, 'fees split at the crossing'); eq([r.trades[1].s, r.trades[1].e, r.trades[1].x], [-1, 130, 125], 'the other side after zero');
// spot: a sale with nothing bought in the file is refused, never read as a short
r = run('Date(UTC),Pair,Side,Price,Executed,Amount,Fee\n2026-03-01 10:00:00,ETHUSDT,SELL,3000,1ETH,3000USDT,3USDT\n2026-03-02 10:00:00,ETHUSDT,BUY,2900,2ETH,5800USDT,0.002ETH\n2026-03-03 10:00:00,ETHUSDT,SELL,3100,2ETH,6200USDT,6.2USDT');
eq([r.s.spot, r.trades.length, r.trades[0].s, r.trades[0].e, r.bad[0][1]], [true, 1, 1, 2900, 'open'], 'spot');
// Hyperliquid's file, day first
r = run('time,coin,dir,px,sz,ntl,fee,closedPnl\n02/01/2026 - 13:04:05,SOL,Open Short,200,10,2000,0.7,0\n03/01/2026 - 13:04:05,SOL,Close Short,190,10,1900,0.66,100');
eq([r.s.src, r.trades.length, r.trades[0].s, r.trades[0].g, r.trades[0].t0], ['Hyperliquid', 1, -1, 100, t0], 'hyperliquid csv');
r = J.hyper([{ coin: 'BTC', px: '100', sz: '2', side: 'A', time: t0, dir: 'Close Long', closedPnl: '20', fee: '0.1', feeToken: 'USDC' }, { coin: 'kPEPE', px: '0.01', sz: '1000', side: 'B', time: t0 + 1, dir: 'Open Long', closedPnl: '0', fee: '0.01' }, { coin: 'kPEPE', px: '0.012', sz: '1000', side: 'A', time: t0 + 2, dir: 'Close Long', closedPnl: '2', fee: '0.01' }]);
eq([r.trades.length, r.trades[0].e, r.trades[0].pt, r.trades[1].y, r.trades[1].g], [2, 90, 1, '1000PEPE', 2], 'wallet fills; an opening before the list is rebuilt from its result');
// TradingView
r = run('Trade #,Type,Date/Time,Signal,Price USDT,Contracts,Profit USDT\n1,Exit Long,2026-03-02 00:00,TP,110,2,20\n1,Entry Long,2026-03-01 00:00,Buy,100,2,\n2,Entry Short,2026-03-03 00:00,Sell,110,1,', { name: 'My_Strategy_BINANCE_ETHUSDT_2026-03-05.csv', k: 'b' });
eq([r.s.tv, r.trades.length, r.trades[0].y, r.trades[0].e, r.trades[0].x, r.trades[0].g, r.trades[0].k], [true, 1, 'ETH', 100, 110, 20, 'b'], 'TradingView list of trades');
// NinjaTrader, Tradovate
r = run('Trade number;Instrument;Account;Strategy;Market pos.;Qty;Entry price;Exit price;Entry time;Exit time;Entry name;Exit name;Profit;Commission;MAE;MFE\n1;ES 03-26;Sim;S;Long;1;6000,25;6010,25;02/03/2026 15:30:00;02/03/2026 16:00:00;E;X;$500,00;$4,12;$50;$600', { dmy: true });
eq([r.trades.length, r.trades[0].e, r.trades[0].g, r.trades[0].f], [1, 6000.25, 500, 4.12], 'ninjatrader with decimal commas'); eq(J.calc(Object.assign(r.trades[0], { sl: 5995.25 }), 0).risk, 250, 'contract size from the file (50 a point)');
r = run('symbol,_priceFormat,buyFillId,sellFillId,qty,buyPrice,sellPrice,pnl,boughtTimestamp,soldTimestamp,duration\nMESH6,-2,1,2,1,6010,6000,$(50.00),03/02/2026 15:40:00,03/02/2026 15:30:00,10min');
eq([r.trades[0].s, r.trades[0].e, r.trades[0].x], [-1, 6000, 6010], 'tradovate: sold first is a short');
// MetaTrader html: time and price twice
const mt = '<html><table><tr><td colspan=3>Trade History Report</td></tr><tr><th>Time</th><th>Position</th><th>Symbol</th><th>Type</th><th>Volume</th><th>Price</th><th>S / L</th><th>T / P</th><th>Time</th><th>Price</th><th>Commission</th><th>Swap</th><th>Profit</th></tr><tr><td>2026.03.02 10:00:00</td><td>1</td><td>XAUUSD</td><td>buy</td><td>0.10</td><td>4000.00</td><td>3990.00</td><td>4030.00</td><td>2026.03.02 12:00:00</td><td>4020.00</td><td>-0.70</td><td>0.00</td><td>200.00</td></tr></table></html>';
let sn = J.sniff(J.html(mt)[0]), q = J.read(sn.body, { map: sn.map, head: sn.head, kind: sn.kind, off: 120 }); eq([sn.src, q.trades.length, q.trades[0].e, q.trades[0].x, q.trades[0].sl, q.trades[0].t0], ['MetaTrader', 1, 4000, 4020, 3990, U(2026, 2, 2, 8)], 'metatrader html, server clock +2');
let c = J.calc(q.trades[0], 0); eq([c.m, c.risk, c.R], [100, 100, 1.993], 'gold: 100 ounces a lot, 1R = $100');
// Persian headers and dates
r = run('تاریخ,بازار,نوع معامله,قیمت,مقدار,کارمزد\n۱۴۰۴/۱۰/۱۲ ۱۳:۰۴:۰۵,BTCIRT,خرید,۹٬۰۰۰٬۰۰۰٬۰۰۰,۰٫۰۱,0\n۱۴۰۴/۱۰/۱۳ ۱۳:۰۴:۰۵,BTCIRT,فروش,۹٬۹۰۰٬۰۰۰٬۰۰۰,۰٫۰۱,0'); eq([r.trades.length, r.trades[0].e, J.calc(r.trades[0], 0).net, r.trades[0].mk], [1, 9e9, 9e6, 'irt'], 'an Iranian exchange');
eq(J.sniff([['a', 'b'], ['1', '2']]), null, 'unknown table');
eq(J.csv('a;"b;\n1";c\r\n1;2;3'), [['a', 'b;\n1', 'c'], ['1', '2', '3']], 'csv quotes');

// one trade
const T = o => J.clean(Object.assign({ id: 'a', j: '1', y: 'BTC', s: 1, q: 1, e: 100, x: 120, t0: t0, t1: t0 + 36e5, f: 0 }, o));
c = J.calc(T({ sl: 90, f: 1, u: -1 }), 0); eq([c.net, c.risk, c.R], [18, 10, 1.8], 'net and R'); eq(J.calc(T({}), 0).R, null, 'no stop, no R'); c = J.calc(T({}), 40); eq([c.R, c.est], [0.5, true], 'own money unit');
c = J.calc(T({ s: -1, sl: 110, x: 90 }), 0); eq(c.R, 1, 'short'); eq(J.calc(T({ sl: 101 }), 0).risk, null, 'a stop on the wrong side is no stop');
const A = J.rows([1, -1, 2, -1, -1, 3].map((v, i) => T({ id: 'x' + i, rr: v, t1: t0 + i * 864e5, t0: t0 + i * 864e5 - 36e5 })), {}), st = J.stats(A);
eq([st.sum, st.exp, st.win, st.pf, st.dd, st.sw, st.sl, st.now], [3, 0.5, 0.5, 2, 2, 1, 2, 1], 'stats by hand');
near(J.tcdf(2.015, 5), 0.95, 1e-3, 't table'); near(J.tcdf(-1.812, 10), 0.05, 1e-3, 't table'); near(J.tinv(0.975, 30), 2.042, 2e-3, 't table'); near(J.kelly([1, 1, 1, 1, 1, 1, -1, -1, -1, -1]), 0.2, 1e-4, 'kelly of 60/40 at 1:1 is 20%'); eq(J.kelly([-1, -1, 1, -1, -1, 1, -1, -1, 1, -1]), 0, 'no edge, no bet');
near(J.welch([1, 2, 3, 4], [2, 3, 4, 5]).p, 0.3153, 1e-3, 'welch');

// heat and run on candles
const B = (i, o, h, l, cl) => [t0 + i * 6e4, o, h, l, cl, 6e4], P = [B(0, 100, 101, 99, 100), B(1, 100, 104, 95, 103), B(2, 103, 125, 102, 121), B(3, 121, 130, 118, 129), B(4, 129, 140, 125, 126), B(5, 126, 127, 80, 82), B(6, 82, 200, 82, 190)];
let t = T({ sl: 90, x: 121, t1: t0 + 3 * 6e4 }), h = J.heat(t, P); eq([h.lo, h.hi, h.af.b, h.af.x], [95, 125, 140, 1], 'heat, run and the watch that ends at the old stop'); Object.assign(t, h); let z = J.rows([t], {})[0]; eq([z.heat, z.run, z.R], [-0.5, 2.5, 2.1], 'in R');
eq(J.heat(T({ e: 50, x: 60 }), P).hs, 'm', 'a price that is not on the candles');
eq(J.replay(t, P, { sl: 'orig', ts: [[2, 100]] }), { R: 2, why: 'target', end: P[2][0] }, 'target 2R'); eq(J.replay(t, P, { sl: 'orig', ts: [[1, 50], [20, 50]], be: 1 }).R, 0.5, 'half at 1R, the rest at break-even'); eq(J.replay(t, P, { sl: 5, ts: [[3, 100]] }).why, 'stop', 'a tighter stop (95) is hit first'); eq(J.replay(t, P, { sl: 'orig', ts: [[50, 100]] }).R, -1, 'the gap-free stop costs 1R');
eq(J.replay(t, [B(0, 100, 101, 99, 100), B(1, 80, 85, 70, 84)], { sl: 'orig', ts: [] }).R, -2, 'a gap through the stop fills at the open');
const xr = J.xray(J.rows([T(Object.assign({ id: 'a1', sl: 90, x: 121, t1: t0 + 3 * 6e4 }, h)), T({ id: 'a2', sl: 90, x: 95, lo: 94, hi: 112, hs: 1, t1: t0 + 9e5 })], {})); eq([+xr.left.toFixed(9), xr.trips, xr.pts[1].pot], [2.1, 1, 3.7], 'x-ray');

// sessions across the clock change
eq(J.session(U(2026, 2, 6, 14, 30), 30), 'ny', 'New York before summer time'); eq(J.session(U(2026, 2, 10, 13, 30), 30), 'ny', '…and after'); eq(J.session(U(2026, 2, 10, 14, 30), 30), 'off', 'an hour later'); eq(J.session(U(2026, 6, 1, 7, 10), 30), 'london', 'London in summer'); eq(J.session(U(2026, 6, 1, 0, 0), 30), 'tokyo', 'Tokyo'); eq(J.session(U(2026, 2, 7, 14, 30), 30), 'off', 'no New York on a Saturday');

// Monte Carlo: known answers
let m = J.monte({ R: [1], n: 10, risk: 1, paths: 200 }); near(m.med, Math.pow(1.01, 10), 1e-9, 'always +1R'); eq(m.dd95, 0, 'no fall'); m = J.monte({ win: 0.5, aw: 1, al: 1, n: 1, risk: 10, paths: 20000 }); near(m.neg, 0.5, 0.015, 'a coin'); m = J.monte({ R: [-1], n: 80, risk: 1, paths: 50, ruin: 50 }); eq(m.ruin, 1, 'certain ruin');

// planted habits are found, chance is not
const day = i => t0 + i * 864e5 * 1.37, rnd = J.rng(3), mkT = (i, R, o) => J.clean(Object.assign({ id: 'p' + i, y: 'BTC', s: i % 2 ? 1 : -1, q: 1, e: 100, x: 101, rr: R, t0: day(i), t1: day(i) + 36e5 }, o));
let L = []; for (let i = 0; i < 80; i++) L.push(mkT(i, (rnd() < .5 ? 1.2 : -1) + rnd() * .2, { md: i % 4 ? 'calm' : 'fomo' })); let ins = J.insights(J.rows(L, {})); eq(ins.some(x => x.lv === 3), false, 'no strong finding in noise');
L = L.map(x => x.md === 'fomo' ? Object.assign({}, x, { rr: x.rr - 1.5 }) : x); ins = J.insights(J.rows(L, {})); eq(ins.some(x => x.id === 'mood' && x.k === 'fomo' && x.lv === 3 && x.d < 0), true, 'a planted cost of one mood');
L = []; for (let i = 0; i < 60; i++) { L.push(mkT(2 * i, i % 2 ? 1 : -1, { t0: day(i), t1: day(i) + 36e5 })); if (!(i % 2)) L.push(mkT(2 * i + 1, i % 6 ? -1 : -0.6, { t0: day(i) + 36e5 + 5 * 6e4, t1: day(i) + 72e5 })); } eq(J.insights(J.rows(L, {})).some(x => x.id === 'revenge' && x.d < 0 && x.lv === 3), true, 'trades right after a loss');

// plans
eq(J.plan({ s: 'long', e: 100, sl: 95, lad: [[110, 50], [120, 50]], rk: 1 }, 1000), { d: .05, w: 100, rr: 3, risk: 10, q: 2, size: 200 }, 'plan'); eq(J.plan({ s: 'short', e: 100, sl: 95 }), null, 'stop on the wrong side');
eq(J.link([{ id: 'P1', at: t0 - 36e5, c: 'BTC', s: 'long', e: 100.3, sl: 95 }], [T({ id: 'far', e: 130 }), T({ id: 'hit' })]), { hit: 'P1' }, 'a plan finds its trade');

// names of indices, oil and silver; the platform read from a file's own name
eq(['NAS100.cash', 'USTEC', 'US100', 'SPX500USD', 'US500', 'DJ30', 'DE40', 'XTIUSD', 'WTICO_USD', 'BRENT', 'BCO_USD', 'SILVER', 'SPXUSDT', 'AAPL', 'NVDAUSDT'].map(x => J.sym(x).c), ['US100', 'US100', 'US100', 'US500', 'US500', 'US30', 'GER40', 'USOIL', 'USOIL', 'UKOIL', 'UKOIL', 'XAGUSD', 'SPX', 'AAPL', 'NVDA'], 'one name for one market');
eq(['GMX-trades.csv', 'variational_omni.csv', 'breakout prop export.csv', 'CryptoFundTrader_2026.csv', 'NinjaTrader Grid 2026.csv', 'mygmxx.csv'].map(J.named), ['GMX', 'Variational', 'Breakout', 'Crypto Fund Trader', 'NinjaTrader', ''], 'named by the file');
r = run('Symbol,Side,Qty,Entry Price,Exit Price,Open Time,Close Time\nBTCUSDT,Long,1,100,110,2026-03-01 09:00:00,2026-03-01 10:00:00\nBTCUSDT,Short,2,100,95,2026-03-01 09:00:00,2026-03-01 11:00:00', { name: 'gmx-2026.csv' }); eq([r.s.src, r.trades[0].src, J.total(r.trades)], ['GMX', 'GMX', { n: 2, net: 20, der: 2 }], 'general reader, name from the file, 10 + 10 worked out from prices');
r.trades[1].g = 9; r.trades[1].f = 1; eq(J.total(r.trades), { n: 2, net: 18, der: 1 }, '10 + (9 − 1)');

// the same trade from an address and from a file
{ const a = T({ id: 'h1', src: 'Hyperliquid', im: '0xabc', q: 2 }), b = T({ id: 'h2', src: 'Hyperliquid', q: 2.01, e: 100.05, t1: a.t1 + 6e4, t0: a.t0 + 3e4 }), L2 = [Object.assign(a, { j: '1' })]; eq(J.twin(a, b), true, 'twins'); let m2 = J.merge(L2, [b], '1'); eq([m2.add, m2.dup, m2.near, L2.length], [0, 1, 1, 1], 'not counted twice'); eq(J.merge(L2, [b, Object.assign({}, b, { id: 'h3', e: 100.06 })], '1').add, 1, 'one trade has one twin, the second stays'); eq([J.twin(a, T({ id: 'x', src: 'Bybit', q: 2.05 })), J.twin(a, T({ id: 'x', src: 'Bybit', q: 2, t1: a.t1 + 3 * 6e4 })), J.twin(a, T({ id: 'x', src: 'Hyperliquid', im: '0xabc', q: 2, e: 100.01 }))], [false, false, false], 'size, time, same source'); }

// closes one by one, and beside the plan's levels
r = J.fills([[100, 1, 4, 0], [110, -1, 1, 1], [110.001, -1, 1, 2], [120, -1, 2, 3]].map((x, i) => ({ i, y: 'BTCUSDT', p: x[0], b: x[1], q: x[2], t: t0 + x[3] * 36e5, f: 0, g: NaN, book: 0, op: 0 })), {}); eq(r.trades[0].xs, [[110.0005, 50], [120, 50]], 'two closes: half and half'); eq(J.clean(r.trades[0]).xs, [[110.0005, 50], [120, 50]], 'kept');
eq(J.hits({ e: 100, sl: 90, lad: [[110, 50], [130, 50]] }, { e: 100, x: 114, xs: [[110.5, 40], [118, 30], [100.2, 20], [90.4, 10]] }).map(x => x.k + x.n), ['tp1', 'own0', 'be0', 'sl0'], 'met first target, own exit, entry, stop'); eq(J.hits({ e: 100, sl: 90, tp: 120 }, { e: 100, x: 120 }), [{ p: 120, w: 100, k: 'tp', n: 1, pw: 100 }], 'one close');

// levels in R, several entries, plans that ran out
eq([J.level('2R', 100, 90, 1), J.level('۱٫۵ r', 100, 110, -1), J.level('61,200', 1, 1, 1), J.level('2R', 100, 110, 1), J.level('x', 1, 1, 1)], [120, 85, 61200, null, null], 'a target in R'); eq(J.mid([[100, 50], [90, 50], ['', 10]]), 95, 'average entry'); eq(J.mid([[100, 75], [80, 25]]), 95, 'by share');
{ const P = [{ id: 'P1', at: t0, xp: 24, c: 'BTC', s: 'long', e: 100, sl: 95 }], late = T({ id: 'l', t0: t0 + 30 * 36e5, t1: t0 + 40 * 36e5 }); eq(J.link(P, [late]), {}, 'not joined after its time'); eq(J.late(P, [late]), { l: 'P1' }, 'but seen'); eq(J.late(P, [T({ id: 'l', t0: t0 + 9 * 24 * 36e5, t1: t0 + 10 * 24 * 36e5 })]), {}, 'a week later it is another trade'); eq([J.wasLate(P[0], late), J.wasLate(P[0], { t0: t0 + 36e5 })], [true, false], 'late or not'); }
{ const by = { a: { R: 2 }, b: { R: 1 }, c: { R: -1 }, d: { R: 5 } }, k = J.kept([{ id: 'a', ck: [1, 1], pb: 'x' }, { id: 'b', ck: [1, 1], pb: 'x' }, { id: 'c', ck: [1, 0], pb: 'x' }, { id: 'd' }], by); eq([k.a.length, k.ea, k.b.length, k.eb, k.per], [2, 1.5, 1, -1, [{ pb: 'x', i: 1, n: 1, e: -1 }]], 'rules kept 1.5R, rule 2 skipped −1R'); }

// habits, sureness, sorting
const RR = (R, o, x) => Object.assign({ t: Object.assign({ e: 100, x: 100 + R * 10, sl: 90, s: 1, q: 1, t0: t0, t1: t0 + 36e5 * 5 }, o), R: R, risk: 10, m: 1, net: R * 10, at: t0, run: null, heat: null, full: null }, x);
eq(J.streaks([1, 2, -1, -1, -1, 3].map(R => RR(R))), [[1, 2], [-1, 3], [1, 1]], 'rows of wins and losses');
{ const b = J.bias([RR(-1, {}, { run: 1.5 }), RR(-1, { afs: 125 }, { run: 0.2 }), RR(1, { af: { b: 145, w: 90, h: 5, x: 0 } }, { run: 1.2 }), RR(2, { af: { b: 125, w: 90, h: 5, x: 0 } }, { run: 2 })]); eq([b.trips.of, b.trips.L.length, b.trips.sum], [4, 1, 2.5], 'gave back 1.5R and lost 1R'); eq([b.tight.of, b.tight.L.length, b.tight.sum], [1, 1, 3.5], 'stopped at −1R, then +2.5R'); eq([b.early.of, b.early.L.length, b.early.sum, b.early.share], [2, 1, 3.5, 0.5], 'took 1R of 4.5R; 2R of 2.5R is no mistake'); }
eq(J.moodBias([1, 2, 3, 4, 5].map(i => RR(i < 3 ? -0.5 : 1, { md: 'fear' }, { run: 1.5 }))).map(x => [x.k, x.b, x.share]), [['fear', 'trips', 0.4]], 'fear: 2 of 5 gave a gain back');
{ const c = J.calib([1, 1, 1, 2, 2, 3, 3, 4, 5, 5].map((cv, i) => RR(cv * 0.5 - 1, { cv }))); eq([c.v, +c.b.toFixed(6), c.p, c.by.length, c.by[4].exp], ['up', 0.5, 0, 5, 1.5], 'half an R a step'); const f = J.calib([1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 5].map((cv, i) => RR(i % 2 ? 1 : -1, { cv }))); eq(f.v, 'flat', 'no slope'); eq(J.calib([RR(1, { cv: 5 })]).v, null, 'too few'); }
{ const s = J.sorter([RR(1, { t1: t0 + 18e5 }), RR(1), RR(1, { t1: t0 + 864e5 * 3 }), RR(-1, { sl: 99.6 }), RR(-1, { sl: 99.4 }), RR(-1, { sl: 98.5 }), RR(-1, { sl: 97.5 }), RR(-1, { sl: 95 }), RR(-1, { sl: null }), RR(1, { st: 'day' })]); eq([s.scalp, s.day, s.swing, s.un, s.list.length], [2, 2, 2, 3, 6], 'by hold time and by stop; 0.6%, 2.5% and no stop stay open'); }
eq(J.disc([[1, 2], [0, 1], [2, 2], [-1, 0], [1, 1.5]].map(z => ({ me: z[0], pl: z[1] }))), Object.assign(J.disc([[1, 2], [0, 1], [2, 2], [-1, 0], [1, 1.5]].map(z => ({ me: z[0], pl: z[1] }))), { n: 5, me: 0.6, pl: 1.3, d: -0.7, up: 0 }), 'own exits cost 0.7R a trade'); near(J.disc([[1, 2], [0, 1], [2, 2], [-1, 0], [1, 1.5]].map(z => ({ me: z[0], pl: z[1] }))).lo, -0.7 - 2.1318 * 0.44721 / Math.sqrt(5), 1e-3, 'its range');
eq(J.runners([RR(1, { t1: t0 + 6e5, af: { b: 1 } }, { full: 4 }), RR(1, { af: { b: 1 } }, { full: 4 }), RR(1, { t1: t0 + 6e5, af: { b: 1 } }, { full: 2 })]).length, 1, 'a scalp that ran on'); eq(J.eff([RR(1, { pb: 'a' }, { run: 2 }), RR(2, { pb: 'a' }, { run: 2 }), RR(1, { pb: 'a' }, { run: 4 })]), [{ k: 'a', n: 3, v: 0.5 }], '4R kept of 8R');
eq(J.rows([J.clean({ id: 'f', y: 'BTC', q: 1, e: 100, x: 105, sl: 90, t0, t1: t0 + 36e5, lo: 97, hi: 108, hs: 1, af: { b: 125, w: 99, h: 4, x: 0 } })], {})[0].full, 2.5, 'run with what came after the exit');
{ const A = [['a', 1], ['a', -1], ['b', 1], ['b', 1]].map((z, i) => RR(1, { pb: z[0], s: z[1], tg: i ? ['x'] : ['x', 'y'] })), F = { pb: r => r.t.pb, s: r => r.t.s, tg: r => r.t.tg }, c = J.cohort(A, F, { pb: { a: 1 }, s: { 1: 1 } }); eq([c.rows.length, c.n], [1, { pb: { a: 1, b: 2 }, s: { 1: 1, '-1': 1 }, tg: { x: 1, y: 1 } }], 'counts under the other filters'); eq(J.cohort(A, F, { pb: { a: 1, b: 1 } }).rows.length, 4, 'either'); }

// rules and futures
eq(J.replay({ e: 100, sl: 90, s: 1, q: 1, f: 0 }, [[t0, 100, 101, 94, 95, 6e4]], { sl: 'orig', k: 0.5, ts: [[2, 100]] }), { R: -1, why: 'stop', end: t0 }, 'half your own distance is hit at 95'); eq([J.rule({ sl: 'orig', k: 1, ts: [[2, 100], ['x', 1]], be: NaN, n: ' a ' }), J.rule({ sl: 2, k: 3, ts: [] }), J.rule({ sl: 0 }), J.rule(null)], [{ sl: 'orig', ts: [[2, 100]], be: 0, h: 0, n: 'a' }, { sl: 2, ts: [], be: 0, h: 0 }, null, null], 'a stored rule');
m = J.monte({ R: [1, 1], f: [1, 1], n: 10, risk: 5, paths: 50 }); near(m.med, Math.pow(1.01, 10), 1e-9, 'its own risk, not the common one'); m = J.monte({ R: [-1, 1], f: [0, 2], n: 1, risk: 1, paths: 20000 }); near(m.neg, 0, 0, 'the loser risks nothing'); near(m.med, 1, 0.021, 'one or 1.02');
{ const o = J.odds({ win: 0.5, aw: 1, al: 1, risk: 1 }, 12 / 52); eq(o.n, 1, 'one trade a month'); near(o.m, 0.5, 0.035, 'a coin a month'); near(o.q, 0.5, 0.035, 'three coins'); eq(J.odds({ R: [1], risk: 1 }, 3), { n: 13, m: 0, q: 0 }, 'only winners'); eq(J.odds({ R: [-1], risk: 1 }, 3).q, 1, 'only losers'); eq(J.odds({ R: [1], risk: 1 }, null), null, 'no pace, no odds'); }
eq(J.ladder({ e: 100, sl: 90, s: 1, q: 1, f: 0 }, [[t0, 100, 111, 99, 110, 6e4], [t0 + 6e4, 110, 110, 89, 95, 6e4]], [[1, 50], [2, 50]]), { a: 0, b: -1 }, 'half sold at 110, half stopped; held whole: −1R'); eq(J.ladder({ e: 100, sl: 90, s: 1, q: 1 }, [[t0, 100, 111, 99, 110, 6e4]], [[1, 100]]), null, 'one target is no ladder'); eq(J.partials([{ a: 0, b: -1 }, { a: 1, b: 2 }, { a: 1, b: 1 }]), { n: 3, a: 2 / 3, b: 2 / 3, up: 1 / 3, eq: 1 }, 'ahead once in three'); eq(J.grow([1, -1], 10), 0.99, 'up a tenth, down a tenth');
eq(J.perWeek([0, 7, 14, 21, 28].map(d => ({ at: t0 + d * 864e5 }))), 1.25, 'five trades in four weeks');

// storage, export, share
function LS() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; }, m }; }
const ls = LS(), S = J.Store(ls); ls.setItem('ek_journal', JSON.stringify([{ d: '2026-03-01', p: 'BTCUSDT', s: 'long', q: 1, e: 100, x: 110, f: 0, sl: 95, n: 'x' }]));
let all = S.load(); eq([all.length, all[0].y, J.calc(all[0], 0).R, all[0].d0], [1, 'BTC', 2, 1], 'the quick journal is read'); all[0].md = 'calm'; all[0].x = 105; S.saveQuick(all[0]); all = S.load(); eq([all[0].md, all[0].x, JSON.parse(ls.getItem('ek_journal'))[0].x], ['calm', 105, 105], 'a change goes back to it');
const big = []; for (let i = 0; i < 1500; i++) big.push(T({ id: 'b' + i, t1: t0 + i * 6e4, t0: t0 + i * 6e4 - 1e4, nt: 'n'.repeat(100), j: '1' })); let me = J.merge(all, big, '1'); eq(me.add, 1500, 'added'); S.save(all); eq([...ls.m].filter(x => /^ek_jx_t/.test(x[0])).every(x => x[1].length <= 1e5), true, 'every entry small enough for the account'); eq(S.load().length, 1501, 'all back'); me = J.merge(S.load(), big, '1'); eq([me.add, me.dup], [0, 1500], 'no doubles'); const M2 = require('../assets/account/merge.js'); eq([...ls.m.keys()].every(k => M2.syncable(k)), true, 'the account carries the keys');
let one = S.load().filter(x => x.id !== 'b3'); S.save(one, { [S.month(big[3])]: 1 }); eq(S.load().length, 1500, 'deleting one'); 
const src = [T({ id: 'c1', sl: 90, nt: '=cmd|"x"\nline, 2', tg: ['a', 'b'], md: 'fomo', cv: 4, lo: 95, hi: 125, hs: 1, af: { b: 130, w: 90, h: 3, x: 1 }, g: 20, src: 'Bybit' }), T({ id: 'c2', s: -1, x: 90, nt: '-dash' })], csv = J.toCsv(J.rows(src, {}), {}), back = J.fromCsv(J.csv(csv)); eq(back.map(x => JSON.stringify(Object.entries(x).filter(e => !['j', 'pbn'].includes(e[0])).sort())), src.map(x => JSON.stringify(Object.entries(x).filter(e => e[0] !== 'j').sort())), 'csv out and back without loss'); eq(/(^|,)"?=cmd/m.test(csv), false, 'no formula in the csv');
const code = J.share({ n: 'شکست 4h', d: 'rule', c: ['a', 'b'], r: 1 }, st), un = J.unshare('x ' + code + ' y'); eq([un.n, un.c, un.o], ['شکست 4h', ['a', 'b'], [6, 50, 0.5, 2]], 'share code'); eq(J.unshare('EPB1.!!!!'), null, 'junk code'); eq(J.clean({ id: '<img>', q: 1, e: 1, x: 1, t1: t0 }), null, 'bad id refused');

// zip and xlsx, made by hand here
function zip(files) { const parts = [], cd = []; let off = 0; for (const [n, d] of files) { const nm = Buffer.from(n), raw = Buffer.from(d), z = zlib.deflateRawSync(raw), l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(8, 8); l.writeUInt32LE(z.length, 18); l.writeUInt32LE(raw.length, 22); l.writeUInt16LE(nm.length, 26); const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(8, 10); e.writeUInt32LE(z.length, 20); e.writeUInt32LE(raw.length, 24); e.writeUInt16LE(nm.length, 28); e.writeUInt32LE(off, 42); parts.push(l, nm, z); cd.push(e, nm); off += 30 + nm.length + z.length; } const c = Buffer.concat(cd), t = Buffer.alloc(22); t.writeUInt32LE(0x06054b50, 0); t.writeUInt16LE(files.length, 8); t.writeUInt16LE(files.length, 10); t.writeUInt32LE(c.length, 12); t.writeUInt32LE(off, 16); return Buffer.concat([...parts, c, t]); }
const xl = zip([['xl/sharedStrings.xml', '<sst><si><t>Symbol</t></si><si><r><t>Entry </t></r><r><t>Price</t></r></si><si><t>BTC &amp; co</t></si></sst>'], ['xl/worksheets/sheet1.xml', '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2"><v>60000.5</v></c></row></sheetData>']]);
// ---- found by the line-by-line review of 24 Dec 2026
const HR = 36e5, DAY = 864e5;
r = run('Futures,Open Time,Close Time,Margin Mode,Avg Entry Price,Avg Close Price,Direction,Closing Qty (Cont.),Trading Fee,Closing PNL,Status\nBTC_USDT,2026-03-01 09:00:00,2026-03-02 09:00:00,Cross,60000,61000,Long,50,0.36,5,All Closed');
eq([r.s.src, r.trades.length, r.trades[0].q, r.trades[0].g, J.calc(Object.assign(r.trades[0], { sl: 59000 }), 0).risk], ['MEXC', 1, 50, 5, 5], 'MEXC position history: 50 contracts of 0.0001');
r = run('tradeCreatedAt,symbol,side,price,size,funds,fee,feeCurrency\n2026-03-01 10:00:00,SOL-USDT,buy,100,2,200,0.2,USDT\n2026-03-01 12:00:00,SOL-USDT,sell,110,2,220,0.22,USDT');
eq([r.s.src, r.trades.length, r.trades[0].e, r.trades[0].x, r.trades[0].t0], ['KuCoin', 1, 100, 110, U(2026, 2, 1, 10)], 'KuCoin fills');
r = run('Date,Futures,Direction,Average Price,Transaction amount,Realized P/L,Transaction fee\n2026-03-01 10:00:00,BTCUSDT,Open long,60000,0.1,0,3.6\n2026-03-01 12:00:00,BTCUSDT,Close long,61000,0.1,100,3.66');
eq([r.s.src, r.trades.length, r.trades[0].q, r.trades[0].g, +r.trades[0].f.toFixed(2)], ['Bitget', 1, 0.1, 100, 7.26], 'Bitget fills');
['KCEX', 'Blofin', 'Bitunix', 'Lighter'].forEach(x => eq(J.named(x.toLowerCase() + '_export_2026.csv'), x, 'told by its file name: ' + x));
// hedge mode: a long and a short open at once, side and position side in two columns, in either order
[['Side,Position Side', (a, b) => a + ',' + b], ['Position Side,Side', (a, b) => b + ',' + a]].forEach(([h, f]) => {
  r = run(`Time,Symbol,${h},Price,Qty,Realized Profit,Fee\n2026-03-01 10:00:00,BTCUSDT,${f('BUY', 'LONG')},100,1,0,0\n2026-03-01 11:00:00,BTCUSDT,${f('SELL', 'SHORT')},105,1,0,0\n2026-03-01 12:00:00,BTCUSDT,${f('SELL', 'LONG')},110,1,10,0\n2026-03-01 13:00:00,BTCUSDT,${f('BUY', 'SHORT')},108,1,-3,0`);
  eq(r.trades.map(t => [t.s, t.e, t.x, t.g]), [[1, 100, 110, 10], [-1, 105, 108, -3]], 'hedge mode: ' + h);
});
r = run('Time,Symbol,Side,Position Side,Price,Qty\n2026-03-01 10:00:00,BTCUSDT,BUY,BOTH,100,1\n2026-03-01 12:00:00,BTCUSDT,SELL,BOTH,110,1'); eq([r.trades.length, r.trades[0].s, r.trades[0].x], [1, 1, 110], 'one-way mode says BOTH');
// an unreadable cell refuses its row; an empty one or a dash does not
r = run('Symbol,Side,Qty,Entry Price,Exit Price,PnL,Fee,Stop Loss,Open Time,Close Time\n' + ['10,1,95,2026-03-01 09:00:00', '#REF!,1,95,2026-03-01 09:00:00', '10,??,95,2026-03-01 09:00:00', '10,1,#N/A,2026-03-01 09:00:00', '10,1,95,#VALUE!', '--,,-,'].map(z => { const [g, f, s, t] = z.split(','); return `BTCUSDT,Long,1,100,110,${g},${f},${s},${t},2026-03-02 09:00:00`; }).join('\n'));
eq([r.trades.length, r.bad.map(b => b.join(':'))], [2, ['1:cell', '2:cell', '3:cell', '4:time']], 'unreadable cells'); eq([r.trades[1].g, r.trades[1].f, r.trades[1].sl, r.trades[1].t0], [undefined, 0, undefined, null], 'dashes are empty'); eq(J.num('$(50.00)'), -50, 'a loss in dollars and brackets');
// a table in words nobody knows opens the mapper
{ const s = J.sniff(J.csv('foo,bar,baz,qux\na,1,2,3\nb,2,3,4'), 'x.csv', 1); eq([s.head, s.body.length, Object.keys(s.map).length], [['foo', 'bar', 'baz', 'qux'], 2, 0], 'unknown words, own mapping'); }
// refresh: the same file with its clock, entry or size put right
{ const mk = (o, i) => J.clean(Object.assign({ id: 'i' + J.hash(JSON.stringify(o) + i), y: 'BTC', s: 1, q: 1, e: 100 + i, x: 110 + i, f: 0, k: 'l', src: 'F', t0: U(2026, 2, 1 + i, 9), t1: U(2026, 2, 1 + i, 12) }, o)), A = [0, 1, 2].map(i => mk({}, i));
  const go = (f, ref) => { const L = A.map(t => Object.assign({}, t, { j: '1', md: 'calm', hs: 1, lo: 1, hi: 200, rd: 9.5e11 })), m = J.merge(L, A.map((t, i) => Object.assign({}, t, { id: 'n' + i }, f(t))), '1', ref); return [L.length, m.add, m.upd, L.every(t => t.md === 'calm'), L[0].hs || 0]; };
  const clock = t => ({ t0: t.t0 + 3.5 * HR, t1: t.t1 + 3.5 * HR }); eq(go(clock, 1), [3, 0, 3, true, 0], 'clock put right'); eq(go(t => ({ e: t.e + 0.5 }), 1), [3, 0, 3, true, 0], 'entry put right'); eq(go(t => ({ q: 2 }), 1), [3, 0, 3, true, 0], 'size put right'); eq(go(clock, 0).slice(0, 2), [6, 3], 'without the option they are new trades'); eq(go(t => ({ e: t.e + 5, q: 3 }), 1).slice(0, 2), [6, 3], 'two things differ: another trade'); eq(go(t => ({ t0: t.t0 + 3 * DAY, t1: t.t1 + 3 * DAY }), 1).slice(0, 2), [6, 3], 'days later: another trade'); }
// a paper journal keeps its mark, name and currency through a file
{ const t = J.clean({ id: 'a1', y: 'BTC', s: 1, q: 1, e: 100, x: 110, t1: U(2026, 2, 1), k: 'l' }); t.j = '2'; const js = { 2: { id: '2', n: 'Practice, "A"', cu: 'T', ru: 50, pa: 1 } }, b = J.fromCsv(J.csv(J.toCsv(J.rows([t], js), {}, js)))[0]; eq([b.k, b.ji], ['p', { n: 'Practice, "A"', cu: 'T', ru: 50, pa: 1 }], 'journal in the file'); }
// when is there more to read?
{ const now = U(2026, 5, 1), t = (o) => J.clean(Object.assign({ id: 'b', y: 'BTC', s: 1, q: 1, e: 100, x: 110, sl: 95, t0: now - 40 * HR, t1: now - 30 * HR, hs: 1, lo: 99, hi: 111 }, o)), af = { b: 111, w: 109, h: 1, x: 0 };
  eq(J.stale(t({ rd: now - 30 * HR + 6e4 }), now), true, 'read before the first candle after the exit'); eq(J.stale(t({ rd: now - 4 * HR }), now), false, 'nothing came after, and that was seen late enough'); eq(J.stale(t({ rd: now - 29 * HR, af }), now), true, 'the watch moved on'); eq(J.stale(t({ rd: now - 5 * HR, af: { b: 111, w: 109, h: 25, x: 0 } }), now), false, 'read lately');
  const so = { x: 95, af: { b: 96, w: 95, h: 1, x: 1 } }; eq(J.stale(t(Object.assign({ rd: now - 29.5 * HR }, so)), now), true, 'a stop-out read half an hour after'); eq(J.stale(t(Object.assign({ rd: now - 9 * HR }, so)), now), false, 'its watch (20 hours) was over'); eq(J.stale(t(so), now), true, 'read before this was noted'); eq(J.stale(t({ hs: 'm' }), now), false, 'no candles'); }
// how sure a finding sounds follows from how many trades it rests on
{ const mk = (n, f) => J.rows(Array.from({ length: n }, (_, i) => J.clean({ id: 'c' + i, y: 'BTC', s: 1, q: 1, e: 100, x: i % 2 ? 112 : 95, sl: 95, f, t0: U(2026, 0, 1 + i, 9), t1: U(2026, 0, 1 + i, 12), k: 'l' })), {}), lv = (n) => (J.insights(mk(n, 2), {}).find(f => f.id === 'fees') || {}).lv; eq([lv(8), lv(12), lv(24)], [1, 2, 3], 'fees');
  const A = mk(24, 0), P = A.slice(0, 12).map((r, i) => ({ r, me: r.R, pl: 0, rb: i < 8 ? 1 : 0 })), d = J.insights(A, { pairs: P }).find(f => f.id === 'disc'), d2 = J.insights(A, { pairs: P.map(z => Object.assign({}, z, { rb: 0, me: 1 })) }).find(f => f.id === 'disc'); eq([!!d, d2.n], [false, 12], 'plans written afterwards are no evidence'); }
/* longs or shorts: the side the sentence praises comes first, with its own trades */
for (const g of [1, -1]) { const A = J.rows(Array.from({ length: 21 }, (_, i) => mkT(i, 0, { s: i % 3 ? 1 : -1, rr: (i % 3 ? 1 : -1) === g ? 1 : -1 })), {}), f = J.insights(A).find(x => x.id === 'side'); eq([f.d > 0 ? 1 : -1, f.a, f.b, f.n, f.rows.every(r => r.t.s === g)], [g, 1, -1, g > 0 ? 14 : 7, true], 'side ' + g); }
J.xlsx(xl).then(s => { eq(s, [[['Symbol', '', 'Entry Price'], ['BTC & co', '', '60000.5']]], 'xlsx'); return J.unzip(zip([['a.csv', 'x'.repeat(1e6)]]), () => true, 1e5).then(() => eq(1, 2, 'cap'), e => eq(e.message, 'big', 'a zip bomb is stopped')); }).then(() => { console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks`); process.exit(bad ? 1 : 0); });
