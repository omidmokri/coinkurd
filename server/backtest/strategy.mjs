// Author: Omid Dabbaghchi Mokri
// A strategy trades by its own rules (long and short, its own exits, parts of a position) and remembers every trade since
// its first bar, so it is measured on its own trades over TradingView's history length. A sample of the trades is looked at
// again with the candles cut right after the trade's opening bar: the trade, and all before it, must already be the same.
// It sees only trades [opened, 1|-1, price, size, closed or 0, price] and candles; never any code.
import { FEE, SLIP } from './sim.mjs';
import { agree } from './report.mjs';
const COST = 2 * (FEE + SLIP), avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
// one position: all the parts opened on one candle on one side; closed when every part is
export function positions(q) {
  const M = new Map();
  for (const x of Array.isArray(q) ? q : []) {
    if (!(x[2] > 0) || !(x[3] > 0)) continue;
    const k = x[0] + '|' + x[1]; let p = M.get(k); if (!p) M.set(k, p = { t: x[0], d: x[1], z: 0, a: 0, b: 0, s: 0, open: false });
    p.s += x[3]; p.a += x[2] * x[3];
    if (x[4] && x[5] > 0) { p.b += x[5] * x[3]; p.z = Math.max(p.z, x[4]); } else p.open = true;
  }
  for (const p of M.values()) { p.a /= p.s; p.b = p.open ? 0 : p.b / p.s; }
  return M;
}
// one position at a time, in order: a turn closes what was open, more of the same side is not a new trade
export function line(q, end, last) {
  const L = [];
  for (const p of [...positions(q).values()].sort((x, y) => x.t - y.t)) {
    if (p.t >= end) continue;
    const w = L[L.length - 1], o = { ...p }; if (o.open || o.z > end) { o.open = true; o.z = end; o.b = last; }
    if (w && w.z > o.t) { if (w.d === o.d) continue; w.z = o.t; w.b = o.a; w.open = false; }
    L.push(o);
  }
  for (const p of L) p.r = p.d * (p.b / p.a - 1) - COST;
  return L;
}
const grow = L => L.reduce((e, p) => e * (1 + Math.max(-1, p.r)), 1) - 1;
function drawdown(L, rows, from) {
  let eq = 1, pk = 1, dd = 0, i = 0;
  for (const r of rows) {
    if (r[0] < from) continue;
    while (i < L.length && L[i].z <= r[0]) eq *= 1 + Math.max(-1, L[i++].r);
    const p = L[i], v = p && p.t <= r[0] ? eq * (1 + Math.max(-1, p.d * (r[4] / p.a - 1) - COST)) : eq;
    pk = Math.max(pk, v); dd = Math.max(dd, 1 - v / pk);
  }
  return dd;
}
// the same number of trades, lengths and sides at random places of the same candles: the share that did worse
export function luck(L, rows, from, sec, net, runs = 400) {
  const R = rows.filter(r => r[0] >= from), len = L.map(p => [Math.max(1, Math.round((p.z - p.t) / sec)), p.d]), tot = len.reduce((a, x) => a + x[0], 0), free = R.length - tot;
  if (!L.length || free < 2) return null;
  let s = 7, worse = 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let k = 0; k < runs; k++) {
    const g = len.map(() => Math.floor(rnd() * (free + 1))).sort((a, b) => a - b), o = len.slice();
    for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    let e = 1, u = 0; o.forEach(([n, d], i) => { const a = g[i] + u, z = Math.min(R.length - 1, a + n - 1); u += n; e *= 1 + Math.max(-1, d * (R[z][4] / R[a][1] - 1) - COST); });
    if (e - 1 < net) worse++;
  }
  return worse / runs;
}
const full = (done, id, s, tf, plan) => { const r = done.get([id, s, tf, plan.end[tf]].join('|')); return r && !r.e ? r : null; };
// n trades of each market and timeframe, spread over the tested candles: the moment right after each one's opening bar
export function deepProbes({ ids, plan, done, secOf, n = 4 }) {
  const by = new Map();
  for (const id of ids) for (const tf of Object.keys(plan.span)) for (const s of plan.syms) {
    const r = full(done, id, s, tf, plan), sec = secOf(tf); if (!r) continue;
    const u = [...new Set([...positions(r.q).values()].map(p => p.t))].filter(t => t >= plan.end[tf] - plan.span[tf][0] * sec && t + sec < plan.end[tf]).sort((a, b) => a - b), k = Math.min(n, u.length);
    for (let i = 0; i < k; i++) { const cut = u[Math.floor((i + 0.5) * u.length / k)] + sec, x = s + '|' + tf + '|' + cut; if (!by.has(x)) by.set(x, { s, tf, cut, ids: [] }); by.get(x).ids.push(id); }
  }
  return [...by.values()];
}
// at each looked-at moment: was the newest trade there, and is the whole past the same as it is today?
function honest({ id, tf, plan, done, sec }) {
  let there = 0, looked = 0, same = 0, all = 0;
  for (const r of done.values()) {
    if (r.id !== id || r.tf !== tf || r.e || r.cut === plan.end[tf]) continue; const f = full(done, id, r.k, tf, plan); if (!f) continue;
    const near = (a, b) => Math.abs(a / b - 1) < 1e-6, A = positions(r.q), B = positions(f.q); looked++; if (A.has((r.cut - sec) + '|1') && B.has((r.cut - sec) + '|1') || A.has((r.cut - sec) + '|-1') && B.has((r.cut - sec) + '|-1')) there++;
    for (const k of new Set([...A.keys(), ...B.keys()])) { if (+k.split('|')[0] >= r.cut) continue; all++; const a = A.get(k), b = B.get(k); if (a && b && near(a.a, b.a) && (b.open || b.z >= r.cut - sec || (a.z === b.z && near(a.b, b.b)))) same++; }
  }
  return { looked, there: looked ? there / looked : null, same: all ? same / all : null };
}
const pc = (x, w = 6, d = 1) => (Number.isFinite(x) ? (x * 100).toFixed(d) : '-').padStart(w), day = t => new Date(t * 1000).toISOString().slice(0, 10);
export function deepReport({ ids, plan, done, candles, secOf, live }) {
  const c = agree({ ids, plan, done, secOf, live }), rows = [], T = [`=== Entekhab backtest: strategy · ${plan.syms.join(', ')} spot prices · its own trades, long and short, all the money in each trade · costs ${(COST * 50).toFixed(2)}% each side ===`];
  T.push('--- its marks here against the live ones', c.text.trimEnd());
  for (const id of ids) for (const tf of Object.keys(plan.span)) {
    const sec = secOf(tf), end = plan.end[tf], h = honest({ id, tf, plan, done, sec });
    T.push('', `${id} [${tf}] · looked again at ${h.looked} moments: the new trade was there ${pc(h.there === null ? NaN : h.there, 1, 0)}%, earlier trades the same ${pc(h.same === null ? NaN : h.same, 1, 1)}%`);
    T.push('span                      trades long short  win%    PF     net%    long%    hold%   DD%  last30%  luck  ' + plan.syms.join('/') + ' net%  flag');
    const got = plan.syms.map(s => ({ s, C: candles[s + tf] || [], r: full(done, id, s, tf, plan) })).filter(x => x.r && x.C.length);
    if (!got.length) { rows.push({ id, tf, n: 0 }); T.push('did not run (or is not in the vault)'); continue; }
    for (const [what, from0] of [['same as the indicators', end - plan.span[tf][0] * sec], ['the whole history', 0]]) {
      const per = got.map(({ s, C, r }) => {
        const L0 = line(r.q, end, C[C.length - 1][4]), from = Math.max(from0, from0 ? 0 : L0.length ? L0[0].t : C[0][0], C[0][0]), L = L0.filter(p => p.t >= from), R = C.filter(x => x[0] >= from), mid = from + Math.round((end - from) / sec * 0.7) * sec, l = L.filter(p => p.t >= mid), net = grow(L);
        return { s, L, from, net, long: grow(L.filter(p => p.d > 0)), hold: R[R.length - 1][4] / R[0][1] * (1 - COST) - 1, dd: drawdown(L, C, from), net30: grow(l), luck: luck(L, C, from, sec, net) }; });
      const P = per.flatMap(p => p.L), g = P.filter(p => p.r > 0).reduce((a, p) => a + p.r, 0), b = -P.filter(p => p.r <= 0).reduce((a, p) => a + p.r, 0), lk = per.map(p => p.luck).filter(x => x !== null);
      const o = { id, tf, what, from: Math.min(...per.map(p => p.from)), n: P.length, long: P.filter(p => p.d > 0).length, win: P.length ? P.filter(p => p.r > 0).length / P.length : 0, pf: b > 0 ? g / b : g > 0 ? Infinity : 0, net: avg(per.map(p => p.net)), netLong: avg(per.map(p => p.long)), hold: avg(per.map(p => p.hold)), dd: Math.max(...per.map(p => p.dd)), net30: avg(per.map(p => p.net30)), luck: lk.length ? avg(lk) : null, ...h, per: per.map(({ L, ...p }) => ({ ...p, n: L.length })) };
      const fl = []; if (o.n < 30) fl.push('FEW'); if (h.looked && (h.there < 0.9 || h.same < 0.9)) fl.push('REDRAW'); if (!h.looked) fl.push('NOT-CHECKED-YET'); if (got.length < plan.syms.length) fl.push('GAP');
      if (!fl.length && o.net > 0 && o.pf >= 1.2 && o.net30 > 0 && o.luck >= 0.9 && per.filter(p => p.net > 0).length >= Math.min(2, per.length)) fl.push('GOOD');
      o.flag = fl.join(' '); rows.push(o);
      T.push((what === 'the whole history' ? 'all since ' : 'since ') + day(o.from).padEnd(what === 'the whole history' ? 15 : 19) + String(o.n).padStart(7) + String(o.long).padStart(5) + String(o.n - o.long).padStart(6) + pc(o.win, 6, 0) + (Number.isFinite(o.pf) ? o.pf.toFixed(2) : 'inf').padStart(6) + pc(o.net, 9) + pc(o.netLong, 9) + pc(o.hold, 9) + pc(o.dd, 6, 0) + pc(o.net30, 9) + (o.luck === null ? '-' : (o.luck * 100).toFixed(0)).padStart(6) + '  ' + per.map(p => (p.net * 100).toFixed(0)).join('/') + '  ' + o.flag);
    }
  }
  T.push('=== END ===');
  return { text: T.join('\n') + '\n', data: { rows, same: c.same, differ: c.differ } };
}
