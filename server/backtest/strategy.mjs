// Author: Omid Dabbaghchi Mokri
// A strategy trades by its own rules (long and short, its own exits, parts of a position), so it is measured on its own
// trades, not on marks: of every run only the trades opened in the newest stretch before that moment count, and an exit
// is taken from the same run or from a later one. It sees only trades [opened, 1|-1, price, size, closed or 0, price]
// and candles; never any code.
import { FEE, SLIP } from './sim.mjs';
import { agree } from './report.mjs';
const COST = 2 * (FEE + SLIP), avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const key = q => q[0] + '|' + q[1];
// one position of a run: all the parts opened on one candle on one side; closed when every part is
export function positions(q) {
  const M = new Map();
  for (const x of Array.isArray(q) ? q : []) {
    if (!(x[2] > 0) || !(x[3] > 0)) continue;
    let p = M.get(key(x)); if (!p) M.set(key(x), p = { t: x[0], d: x[1], z: 0, a: 0, b: 0, s: 0, open: false });
    p.s += x[3]; p.a += x[2] * x[3];
    if (x[4] && x[5] > 0) { p.b += x[5] * x[3]; p.z = Math.max(p.z, x[4]); } else p.open = true;
  }
  for (const p of M.values()) { p.a /= p.s; p.b = p.open ? 0 : p.b / p.s; }
  return M;
}
export const cutsOf = (plan, tf, sec) => { const [n, st] = plan.span[tf], o = []; for (let i = Math.ceil(n / st) - 1; i >= 0; i--) o.push(plan.end[tf] - i * st * sec); return o; };
// the trades as they came: [{t, d, a, z, b, why}] in order, one position at a time
export function follow({ id, s, tf, plan, done, sec, rows }) {
  const cuts = cutsOf(plan, tf, sec), R = cuts.map(c => { const r = done.get([id, s, tf, c].join('|')); return r && !r.e ? positions(r.q) : null; });
  const px = t => { let c = null; for (const r of rows) { if (r[0] + sec > t) break; c = r[4]; } return c; };
  const all = []; let gone = 0, stay = 0, seen = 0;
  for (let i = 0; i < cuts.length; i++) {
    if (!R[i]) continue; const lo = cuts[i] - plan.span[tf][1] * sec;
    for (const [k, p] of R[i]) {
      if (p.t < lo || p.t >= cuts[i]) continue;
      if (R[i + 1]) { seen++; if (R[i + 1].has(k)) stay++; }
      let o = null, j = i;
      if (!p.open) o = { z: p.z, b: p.b, why: 'own' };
      while (!o) {
        j++; if (j >= cuts.length) { o = { z: cuts[cuts.length - 1], b: px(cuts[cuts.length - 1]), why: 'open' }; break; }
        if (!R[j]) continue;
        const q = R[j].get(k); if (!q) { gone++; o = { z: cuts[j], b: px(cuts[j]), why: 'gone' }; } else if (!q.open) o = { z: q.z, b: q.b, why: 'own' };
      }
      all.push({ t: p.t, d: p.d, a: p.a, ...o });
    }
  }
  all.sort((x, y) => x.t - y.t); const L = [];
  for (const p of all) {
    const w = L[L.length - 1];
    if (w && w.z > p.t) { if (w.d === p.d) continue; w.z = p.t; w.b = p.a; w.why = 'turned'; }     // a turn closes what was open; more of the same side is not a new trade
    L.push({ ...p });
  }
  for (const p of L) p.r = p.d * (p.b / p.a - 1) - COST;
  return { list: L, gone, stay: seen ? stay / seen : null, bad: R.filter(x => !x).length, runs: R.filter(Boolean).length };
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
// a sample of the openings, looked at again right after their own candle
export function probesOf({ ids, plan, done, secOf, n: want = 8 }) {
  const by = new Map();
  for (const id of ids) for (const tf of Object.keys(plan.span)) for (const s of plan.syms) {
    const sec = secOf(tf), T = [];
    for (const c of cutsOf(plan, tf, sec)) { const r = done.get([id, s, tf, c].join('|')); if (r && !r.e) for (const p of positions(r.q).values()) if (p.t >= c - plan.span[tf][1] * sec && p.t + sec < c) T.push(p.t); }
    const u = [...new Set(T)].sort((a, b) => a - b), k = Math.min(want, u.length);
    for (let i = 0; i < k; i++) { const cut = u[Math.floor((i + 0.5) * u.length / k)] + sec, x = s + '|' + tf + '|' + cut; if (!by.has(x)) by.set(x, { s, tf, cut, ids: [] }); by.get(x).ids.push(id); }
  }
  return [...by.values()];
}
function onTime({ id, tf, plan, done, sec }) {
  let hit = 0, all = 0; const walk = new Set(cutsOf(plan, tf, sec));
  for (const s of plan.syms) {
    const want = new Set(); for (const c of walk) { const r = done.get([id, s, tf, c].join('|')); if (r && !r.e) for (const [k, p] of positions(r.q)) if (p.t >= c - plan.span[tf][1] * sec && p.t < c) want.add(k); }
    for (const k of want) { const t = +k.split('|')[0], r = done.get([id, s, tf, t + sec].join('|')); if (!r || r.e || walk.has(t + sec)) continue; all++; if (positions(r.q).has(k)) hit++; }
  }
  return all ? hit / all : null;
}
const pc = (x, w = 6, d = 1) => (Number.isFinite(x) ? (x * 100).toFixed(d) : '-').padStart(w), day = t => new Date(t * 1000).toISOString().slice(0, 10);
export function strategyReport({ ids, plan, done, candles, secOf, live }) {
  const T = [`=== Entekhab backtest: strategies · ${plan.syms.join(', ')} spot prices · their own trades, long and short, full size each time · costs ${(COST * 50).toFixed(2)}% each side ===`], rows = [];
  T.push(agree({ ids, plan, done, secOf, live }).text.trimEnd());
  for (const tf of Object.keys(plan.span)) {
    const sec = secOf(tf), end = plan.end[tf], from = end - plan.span[tf][0] * sec;
    T.push('', `[${tf}] ${day(from)} to ${day(end)}`, 'strategy                         trades long short  win%    PF   net%  long%  hold%   DD% last30%  luck ontime stay gone  ' + plan.syms.join('/') + ' net%  flag');
    for (const id of ids) {
      const F = plan.syms.map(s => ({ s, C: candles[s + tf], ...follow({ id, s, tf, plan, done, sec, rows: candles[s + tf] }) }));
      const bad = F.reduce((a, f) => a + f.bad, 0), ran = F.reduce((a, f) => a + f.runs, 0), P = F.flatMap(f => f.list), name = id.slice(0, 32).padEnd(32);
      if (!ran || !P.length) { rows.push({ id, tf, n: 0, bad }); T.push(name + (!ran ? '  did not run (or is not in the vault)' : '  no trades in this span') + (bad ? ` GAP${bad}/${bad + ran}` : '')); continue; }
      const first = Math.min(...P.map(p => p.t)), a0 = first > from + 0.15 * (end - from) ? first : from, mid = a0 + Math.round((end - a0) / sec * 0.7) * sec;
      const per = F.map(f => { const R = f.C.filter(r => r[0] >= a0), l = f.list.filter(p => p.t >= mid), net = grow(f.list);
        return { s: f.s, net, long: grow(f.list.filter(p => p.d > 0)), hold: R[R.length - 1][4] / R[0][1] * (1 - COST) - 1, dd: drawdown(f.list, f.C, a0), net30: grow(l), luck: luck(f.list, f.C, a0, sec, net) }; });
      const g = P.filter(p => p.r > 0).reduce((a, p) => a + p.r, 0), b = -P.filter(p => p.r <= 0).reduce((a, p) => a + p.r, 0), lk = per.map(p => p.luck).filter(x => x !== null), st = F.map(f => f.stay).filter(x => x !== null);
      const o = { id, tf, n: P.length, long: P.filter(p => p.d > 0).length, win: P.filter(p => p.r > 0).length / P.length, pf: b > 0 ? g / b : Infinity, net: avg(per.map(p => p.net)), netLong: avg(per.map(p => p.long)), hold: avg(per.map(p => p.hold)), dd: Math.max(...per.map(p => p.dd)), net30: avg(per.map(p => p.net30)), luck: lk.length ? avg(lk) : null, onTime: onTime({ id, tf, plan, done, sec }), stay: st.length ? avg(st) : null, gone: F.reduce((a, f) => a + f.gone, 0), bad, per };
      const fl = []; if (o.n < 30) fl.push('FEW'); if (o.onTime !== null && o.onTime < 0.9) fl.push('REDRAW'); if (o.stay !== null && o.stay < 0.8) fl.push('UNSTEADY'); if (bad) fl.push(`GAP${bad}/${bad + ran}`); if (a0 > from) fl.push('SINCE ' + day(a0));
      if (!fl.some(x => /FEW|REDRAW|UNSTEADY/.test(x)) && o.net > 0 && o.pf >= 1.2 && o.net30 > 0 && o.luck >= 0.9 && per.filter(p => p.net > 0).length >= Math.min(2, per.length)) fl.push('GOOD');
      o.flag = fl.join(' '); rows.push(o);
      T.push(name + String(o.n).padStart(7) + String(o.long).padStart(5) + String(o.n - o.long).padStart(6) + pc(o.win, 6, 0) + (Number.isFinite(o.pf) ? o.pf.toFixed(2) : 'inf').padStart(6) + pc(o.net, 7) + pc(o.netLong, 7) + pc(o.hold, 7) + pc(o.dd, 6, 0) + pc(o.net30, 8) + (o.luck === null ? '-' : (o.luck * 100).toFixed(0)).padStart(6) + pc(o.onTime === null ? NaN : o.onTime, 7, 0) + pc(o.stay === null ? NaN : o.stay, 5, 0) + String(o.gone).padStart(5) + '  ' + per.map(p => (p.net * 100).toFixed(0)).join('/') + '  ' + o.flag);
    }
  }
  return { text: T.join('\n') + '\n', data: rows };
}
