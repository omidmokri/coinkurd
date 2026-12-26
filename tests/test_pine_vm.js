/* The Pine engine of /market/'s script editor (assets/pro/pvm.js), checked in Node.
   Author: Omid Dabbaghchi Mokri
   node tests/test_pine_vm.js            every check, no network
   The numbers are compared with plain formulas written here a second time, orders with cases worked out by hand. */
'use strict';
const path = require('path'), P = require(path.join(__dirname, '..', 'assets', 'pro', 'pvm.js'));
let bad = 0, good = 0;
const ok = (n, c, x) => { if (c) good++; else { bad++; console.log('✗ ' + n + (x === undefined ? '' : '  → ' + JSON.stringify(x))); } };
const near = (a, b) => a === b || (a !== a && b !== b) || Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b));
function bars(n, tf, seed) { let s = seed || 7; const R = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; }, b = { t: [], o: [], h: [], l: [], c: [], v: [] }; let p = 100; for (let i = 0; i < n; i++) { const o = p, c = Math.max(1, o * (1 + (R() - 0.5) * 0.03 + Math.sin(i / 30) * 0.004)); b.t.push(1735689600 + i * (tf || 3600)); b.o.push(o); b.h.push(Math.max(o, c) * (1 + R() * 0.008)); b.l.push(Math.min(o, c) * (1 - R() * 0.008)); b.c.push(c); b.v.push(100 + R() * 1000); p = c; } return b; }
function rows(a) { const b = { t: [], o: [], h: [], l: [], c: [], v: [] }; a.forEach((r, i) => { b.t.push(1735689600 + i * 3600); b.o.push(r[0]); b.h.push(r[1]); b.l.push(r[2]); b.c.push(r[3]); b.v.push(1); }); return b; }
function agg(b, sec) { const o = { t: [], o: [], h: [], l: [], c: [], v: [] }; for (let i = 0; i < b.t.length; i++) { const t = Math.floor(b.t[i] / sec) * sec, k = o.t.length - 1; if (k < 0 || o.t[k] !== t) { o.t.push(t); o.o.push(b.o[i]); o.h.push(b.h[i]); o.l.push(b.l[i]); o.c.push(b.c[i]); o.v.push(b.v[i]); } else { o.h[k] = Math.max(o.h[k], b.h[i]); o.l[k] = Math.min(o.l[k], b.l[i]); o.c[k] = b.c[i]; o.v[k] += b.v[i]; } } return o; }
const SY = { tickerid: 'BINANCE:BTCUSDT', ticker: 'BTCUSDT', prefix: 'BINANCE', currency: 'USDT', basecurrency: 'BTC', mintick: 0.01 };
function run(src, o) { const opt = Object.assign({ bars: bars(400), tf: '60', sy: SY, open: false, data: {}, now: 1.76e12 }, o); let r = P.run(src, opt), k = 0; while (r.ok && r.needs.length && k++ < 9) { r.needs.forEach(q => { opt.data[q.sym + '|' + q.tf] = /NOPE/.test(q.sym) ? null : { bars: agg(opt.bars, P.tfSec(q.tf)), sy: Object.assign({}, SY, { tickerid: q.sym }) }; }); r = P.run(src, opt); } return r; }
const I = (body, v) => '//@version=' + (v || 5) + '\n' + ((v || 5) < 5 ? 'study' : 'indicator') + '("t")\n' + body;
const vals = (e, o, v) => { const r = run(I('plot(' + e + ')', v), o); if (!r.ok) throw new Error(e + ': ' + r.errors[0].text); return r.scene.p[r.scene.p.length - 1].v; };

/* ---- the numbers */
const b = bars(400), C = b.c, H = b.h, L = b.l, V = b.v, N = C.length;
const at = (f, from) => C.map((x, i) => i < from ? NaN : f(i)), sum = (a, i, n) => { let s = 0; for (let k = 0; k < n; k++) s += a[i - k]; return s; }, sma = (a, n, i) => sum(a, i, n) / n;
function ema(a, n, k) { const r = []; let e = NaN, c = 0, s = 0; a.forEach(v => { if (v !== v) { r.push(e); return; } if (c < n) { s += v; if (++c === n) e = s / n; } else e = k * v + (1 - k) * e; r.push(c >= n ? e : NaN); }); return r; }
const rma = (a, n) => ema(a, n, 1 / n), TR = C.map((c, i) => i ? Math.max(H[i] - L[i], Math.abs(H[i] - C[i - 1]), Math.abs(L[i] - C[i - 1])) : H[i] - L[i]);
const up = rma(C.map((c, i) => i ? Math.max(c - C[i - 1], 0) : NaN), 14), dn = rma(C.map((c, i) => i ? Math.max(C[i - 1] - c, 0) : NaN), 14);
const std = (a, n, i) => { const m = sma(a, n, i); let s = 0; for (let k = 0; k < n; k++) s += (a[i - k] - m) ** 2; return Math.sqrt(s / n); };
const hh = (a, n, i) => Math.max(...a.slice(i - n + 1, i + 1)), ll = (a, n, i) => Math.min(...a.slice(i - n + 1, i + 1)), TP = C.map((c, i) => (H[i] + L[i] + c) / 3);
const REF = {
  'ta.sma(close, 20)': at(i => sma(C, 20, i), 19), 'ta.sma(close, 90)': at(i => sma(C, 90, i), 89), 'ta.ema(close, 10)': ema(C, 10, 2 / 11), 'ta.rma(close, 10)': rma(C, 10), 'ta.rsi(close, 14)': C.map((c, i) => 100 - 100 / (1 + up[i] / dn[i])), 'ta.atr(14)': rma(TR, 14),
  'ta.stdev(close, 20)': at(i => std(C, 20, i), 19), 'ta.wma(close, 9)': at(i => { let s = 0; for (let k = 0; k < 9; k++) s += C[i - k] * (9 - k); return s / 45; }, 8), 'ta.vwma(close, 12)': at(i => { let s = 0, w = 0; for (let k = 0; k < 12; k++) { s += C[i - k] * V[i - k]; w += V[i - k]; } return s / w; }, 11),
  'ta.highest(15)': at(i => hh(H, 15, i), 14), 'ta.lowest(low, 15)': at(i => ll(L, 15, i), 14), 'ta.stoch(close, high, low, 14)': at(i => 100 * (C[i] - ll(L, 14, i)) / (hh(H, 14, i) - ll(L, 14, i)), 13), 'ta.cci(hlc3, 20)': at(i => { const m = sma(TP, 20, i); let s = 0; for (let k = 0; k < 20; k++) s += Math.abs(TP[i - k] - m); return (TP[i] - m) / (0.015 * s / 20); }, 19),
  'ta.mom(close, 10)': at(i => C[i] - C[i - 10], 10), 'ta.roc(close, 9)': at(i => 100 * (C[i] - C[i - 9]) / C[i - 9], 9), 'ta.change(close)': at(i => C[i] - C[i - 1], 1), 'math.sum(volume, 7)': at(i => sum(V, i, 7), 6), 'ta.cum(volume)': at(i => sum(V, i, i + 1), 0), 'ta.wpr(14)': at(i => -100 * (hh(H, 14, i) - C[i]) / (hh(H, 14, i) - ll(L, 14, i)), 13),
  'ta.linreg(close, 20, 0)': at(i => { let sx = 0, sy = 0, xy = 0, xx = 0; for (let k = 0; k < 20; k++) { const y = C[i - 19 + k]; sx += k; sy += y; xy += k * y; xx += k * k; } const m = (20 * xy - sx * sy) / (20 * xx - sx * sx); return (sy - m * sx) / 20 + m * 19; }, 19),
  'ta.tr(true)': TR, 'close[3]': at(i => C[i - 3], 3), 'hl2': C.map((c, i) => (H[i] + L[i]) / 2), 'ta.barssince(bar_index % 7 == 0)': C.map((c, i) => i % 7), 'math.round(close, 1)': C.map(c => Math.round(c * 10) / 10), 'bar_index': C.map((c, i) => i)
};
for (const e in REF) { let r; try { r = vals(e); } catch (x) { ok(e, false, x.message); continue; } const k = REF[e].findIndex((v, i) => !near(r[i], v)); ok(e, k < 0 && r.length === N, k < 0 ? undefined : { bar: k, have: r[k], want: REF[e][k] }); }
{ const r = run(I('[m, s, h] = ta.macd(close, 12, 26, 9)\nplot(m)\nplot(s)\nplot(h)\n[a, u, d] = ta.bb(close, 20, 2)\nplot(u)')).scene.p, f = ema(C, 12, 2 / 13), g = ema(C, 26, 2 / 27), m = f.map((v, i) => v - g[i]), s = ema(m, 9, 0.2); ok('macd', m.every((v, i) => near(r[0].v[i], v) && near(r[1].v[i], s[i])) && near(r[3].v[399], sma(C, 20, 399) + 2 * std(C, 20, 399))); }
{ const v = vals('ta.pivothigh(high, 3, 3)'); ok('pivothigh', v.every((x, i) => { const c = i - 3, p = c >= 3 && [1, 2, 3].every(k => H[c - k] < H[c] && H[c + k] <= H[c]); return p ? near(x, H[c]) : x !== x; })); }
{ const [f, s, n] = [5, 13, 21]; const r = run(I('[p, m, a] = ta.dmi(14, 14)\nplot(p)\nplot(a)')).scene.p; ok('dmi in range', r[1].v.slice(60).every(x => x > 0 && x < 100)); void f; void s; void n; }

/* ---- the language */
const last = (body, v, o) => { const r = run(I(body, v), o); if (!r.ok) return r.errors[0].text; const p = r.scene.p[r.scene.p.length - 1].v; return p[p.length - 1]; };
ok('var counts bars', last('var n = 0\nn += 1\nplot(n)') === 400);
ok('if / else if value', last('x = if close < 0\n    1\nelse if close > 0\n    2\nelse\n    3\nplot(x)') === 2);
ok('switch', last('a = "b"\nx = switch a\n    "a" => 1\n    "b" => 2\n    => 3\nplot(x)') === 2);
ok('for by, break, continue', last('s = 0\nfor i = 10 to 0 by 2\n    if i == 4\n        continue\n    if i == 0\n        break\n    s += i\nplot(s)') === 26);
ok('while', last('i = 0\nwhile i < 7\n    i += 1\nplot(i)') === 7);
ok('own history per call', near(last('f(x) => ta.ema(x, 5)\nplot(f(close) - f(open))'), ema(C, 5, 1 / 3)[399] - ema(b.o, 5, 1 / 3)[399]));
ok('function keeps var', last('f() =>\n    var c = 0\n    c += 1\n    c\na = f()\nb = f()\nplot(a + b)') === 800);
ok('int division before 6', last('plot(5 / 2)', 5) === 2 && last('plot(5 / 2)', 6) === 2.5);
ok('na in a comparison', last('x = float(na)\nplot(x > 1 ? 1 : x <= 1 ? 2 : 3)') === 3);
ok('lazy and in 6', last('a = array.new_float(0)\nplot(array.size(a) > 0 and array.get(a, 0) > 1 ? 1 : 0)', 6) === 0);
ok('method, type, enum', last('type P\n    float x = 2\n    int n\nmethod dbl(P p) => p.x * 2\nq = P.new(n = 3)\nq.x += 1\nplot(q.dbl() + q.n)', 6) === 9);
ok('array methods', last('a = array.from(3, 1, 2)\na.sort(order.descending)\nplot(a.first() * 100 + a.get(1) * 10 + a.last())') === 321);
ok('matrix', last('m = matrix.new<float>(2, 2, 1)\nm.set(0, 0, 3)\nplot(m.det())') === 2);
ok('map', last('m = map.new<string, int>()\nm.put("a", 4)\nplot(m.get("a") + m.size())') === 5);
ok('str.format', (() => { const r = run(I('if barstate.islast\n    label.new(bar_index, 1, str.format("{0,number,#.##} {1}", 3.14159, "x") + str.tostring(2.5, "#.00"))')); return r.ok && r.scene.L[0].tx === '3.14 x2.50'; })());
ok('version 4 names', near(last('plot(sma(close, 5))', 4), sma(C, 5, 399)));
ok('version 2 own past', last('c = nz(c[1]) + 1\nplot(c)', 2) === 400);
ok('line over several rows', last('x = close > 0\n     ? 1\n     : 2\nplot(x)') === 1);
ok('inputs from the visitor', (() => { const s = I('n = input.int(5, "N", minval=1, maxval=50)\ns = input.source(close, "S")\nplot(ta.sma(s, n))'), r = run(s, { inputs: { in_0: 9, in_1: 'high' } }); return near(r.scene.p[0].v[399], sma(H, 9, 399)) && r.inputs[0].v === 9 && r.inputs[0].df === 5 && r.inputs[0].mx === 50; })());

/* ---- another timeframe: only finished candles are read */
{ const d = agg(b, 14400), v = vals('request.security(syminfo.tickerid, "240", close)'), r = C.map((c, i) => { const e = b.t[i] + 3600; let k = -1; d.t.forEach((t, j) => { if (t + 14400 <= e) k = j; }); return k < 0 ? NaN : d.c[k]; }); ok('security, higher timeframe', v.every((x, i) => near(x, r[i]))); }
{ const d = agg(b, 14400).c, v = vals('request.security(syminfo.tickerid, "240", ta.sma(close, 3))'); ok('security, function of its own candles', near(v[398], sma(d, 3, 98))); }
{ const v = vals('request.security(syminfo.tickerid, "D", open, lookahead=barmerge.lookahead_on)'), d = agg(b, 86400); ok('security, lookahead', near(v[25], d.o[1]) && near(v[0], d.o[0])); }
{ const r = run(I('g(t, x) => request.security(syminfo.tickerid, t, x)\nm = ta.sma(close, 3)\nplot(g("240", m))')); const d = agg(b, 14400).c; ok('security inside a function', r.ok && near(r.scene.p[0].v[398], sma(d, 3, 98))); }
ok('unknown market', run(I('plot(request.security("NOPE:X", "D", close))')).errors[0].code === 'sym');

/* ---- orders */
const S = (head, body) => '//@version=5\nstrategy("s", initial_capital=1000' + head + ')\n' + body;
const st = (head, body, r) => { const q = run(S(head, body), { bars: rows(r) }); if (!q.ok) throw new Error(q.errors[0].text); return q.strat; };
const R0 = [[10, 11, 9, 10], [10, 12, 9, 11], [12, 14, 11, 13], [13, 15, 12, 14], [14, 14, 8, 9], [9, 10, 8, 9], [9, 9, 9, 9]];
{ const q = st('', 'if bar_index == 1\n    strategy.entry("L", strategy.long, qty=2)\nif bar_index == 3\n    strategy.close("L")', R0); ok('market order fills at the next open', q.trades.length === 1 && q.trades[0].ep === 12 && q.trades[0].xp === 14 && q.net === 4, q.trades); }
{ const q = st('', 'if bar_index == 0\n    strategy.entry("L", strategy.long, qty=1)\nif bar_index == 2\n    strategy.entry("S", strategy.short, qty=1)', R0); ok('an opposite entry reverses', q.trades.length === 1 && q.trades[0].xp === 13 && q.open.length === 1 && q.open[0].d === -1 && q.open[0].q === 1, q); }
{ const q = st('', 'if bar_index == 0\n    strategy.entry("L", strategy.long, qty=1)\n    strategy.exit("X", "L", stop=8.5, limit=14.5)', R0); ok('limit of an exit', q.trades.length === 1 && q.trades[0].xp === 14.5 && q.trades[0].xb === 3, q.trades); }
{ const q = st('', 'if bar_index == 0\n    strategy.entry("L", strategy.long, qty=1)\n    strategy.exit("X", "L", stop=8.5, limit=99)', R0); ok('stop of an exit', q.trades.length === 1 && q.trades[0].xp === 8.5 && q.trades[0].xb === 4, q.trades); }
{ const q = st('', 'if bar_index == 0\n    strategy.entry("L", strategy.long, qty=1, stop=11.5)', R0); ok('entry on a stop', q.open.length === 1 && q.open[0].ep === 11.5 && q.open[0].eb === 1, q.open); }
{ const q = st('', 'if bar_index == 0\n    strategy.entry("L", strategy.long, qty=1)\n    strategy.exit("X", "L", trail_points=300, trail_offset=100)', R0); ok('trailing stop', q.trades.length === 1 && q.trades[0].xp === 13 && q.trades[0].xb === 2, q.trades); }
{ const q = st(', pyramiding=2', 'if bar_index < 4\n    strategy.entry("L", strategy.long, qty=1)', R0); ok('pyramiding', q.open.length === 2, q.open); }
{ const q = st(', commission_type=strategy.commission.percent, commission_value=1, slippage=10', 'if bar_index == 1\n    strategy.entry("L", strategy.long, qty=1)\nif bar_index == 3\n    strategy.close("L")', R0); ok('commission and slippage', near(q.trades[0].ep, 12.1) && near(q.trades[0].xp, 13.9) && near(q.net, 1.8 - 0.121 - 0.139), q.trades); }
{ const q = st(', default_qty_type=strategy.percent_of_equity, default_qty_value=50', 'if bar_index == 1\n    strategy.entry("L", strategy.long)', R0); ok('size from equity', near(q.open[0].q, 45.454545), q.open); }
{ const q = st('', 'if bar_index == 0\n    strategy.entry("L", strategy.long, qty=4)\nstrategy.exit("A", "L", qty_percent=50, limit=11.5)\nstrategy.exit("B", "L", limit=14.5)', R0); ok('two exits share the position', q.trades.length === 2 && q.trades[0].q === 2 && q.trades[0].xp === 11.5 && q.trades[1].q === 2 && q.trades[1].xp === 14.5, q.trades); }
{ const q = st(', process_orders_on_close=true', 'if bar_index == 1\n    strategy.entry("L", strategy.long, qty=1)', R0); ok('orders on the close', q.open[0].ep === 11 && q.open[0].eb === 1, q.open); }

/* ---- mistakes: the line is named, nothing hangs, nothing gets out */
const err = (src, code, line) => { const t = Date.now(), r = run(src); ok('mistake ' + code + ' ' + line, !r.ok && r.errors[0].code === code && r.errors[0].line === line && Date.now() - t < 1500, r.errors); };
err(I('x = 1\nplot(foo)'), 'name', 4); err(I('plot(ta.nope(close))'), 'fn', 3); err(I('plot(close'), 'expect', 3); err(I('x := 3\nplot(x)'), 'assign', 3); err(I('plot(close, colour=color.red)'), 'arg', 3); err('//@version=5\nplot(close)', 'nodecl', 1); err(I('x = close'), 'nodraw', 2);
err(I('while true\n    x = 1\nplot(close)'), 'loop', 3); err(I('f(x) => f(x)\nplot(f(1))'), 'recur', 3); err(I('a = array.new_float(2)\nplot(array.get(a, 9))'), 'idx', 4); err('//@version=5\nimport a/b/1\nindicator("x")', 'lib', 2);
['window', 'self', 'globalThis', 'constructor', '__proto__', 'postMessage', 'localStorage', 'fetch', 'syminfo.constructor', 'math.__proto__', 'color.constructor', 'strategy.constructor', 'input.constructor', 'plot.__proto__', 'ta.toString'].forEach(w => { const r = run(I('x = ' + w + '\nplot(close)')); ok('closed door: ' + w, !r.ok && r.errors[0].code === 'name', r.errors); });
['eval("1")', 'Function("1")', 'constructor("1")', 'toString()', 'math.constructor("x")', 'fetch("x")', 'array.constructor(1)', 'hasOwnProperty("a")'].forEach(w => { const r = run(I('x = ' + w + '\nplot(close)')); ok('closed door: ' + w, !r.ok && r.errors[0].code === 'fn', r.errors); });
ok('closed door: a field', (() => { const r = run(I('type T\n    float a\nt = T.new(1)\nplot(t.constructor)')); return !r.ok && r.errors[0].code === 'field'; })());
for (const k of ['line', 'label', 'box']) { const r = run('//@version=5\nindicator("t", overlay = true, max_' + (k === 'box' ? 'boxes' : k + 's') + '_count = 300)\n' + (k === 'label' ? 'label.new(bar_index, high, "x")' : k + '.new(bar_index - 1, high, bar_index, low)')); ok('max count of ' + k + ' is kept', r.ok && r.scene[k === 'line' ? 'G' : k === 'label' ? 'L' : 'B'].length === 300, r.ok ? [r.scene.L.length, r.scene.G.length, r.scene.B.length] : r.errors); }
{ const w = b => run(I(b, 6)).warns.map(q => q.code + q.line), a = w('if barstate.islast\n    x = ta.sma(close, 20)\n    label.new(bar_index, x, "x")'), b = w('x = ta.sma(close, 20)\nif barstate.islast\n    label.new(bar_index, x, "x")\ny = true ? ta.ema(close, 3) : ta.rma(close, 3)'); ok('a look-back function that runs only on some candles is pointed out', a.join() === 'every4' && b.length === 0, [a, b]); }
{ const src = require('fs').readFileSync(path.join(__dirname, '..', 'assets', 'pro', 'pvm.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); ok('no eval, no Function, no network in the engine', !/\beval\s*\(|new Function|\bFunction\s*\(|fetch\s*\(|XMLHttpRequest|localStorage|document\.|importScripts/.test(src)); }

console.log((bad ? '✗ ' + bad + ' wrong, ' : '✓ all right, ') + good + ' checks passed'); process.exit(bad ? 1 : 0);
