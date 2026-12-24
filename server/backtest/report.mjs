// Author: Omid Dabbaghchi Mokri
// Turns the runs into results: which indicators' signals were really there on time, what trading them would have made
// after costs, and how that compares with holding the coin and with luck. Names, numbers and flags only.
import * as S from './sim.mjs';

const walkCuts = (plan, tf, sec) => { const [n, st] = plan.span[tf], o = []; for (let i = Math.ceil(n / st) - 1; i >= 0; i--) o.push(plan.end[tf] - i * st * sec); return o; };
const side = q => (q === 'b' ? 'b' : 'x');
export function marksOf({ id, s, tf, plan, done, secOf }) {
  const sec = secOf(tf), runs = [];
  let bad = 0, bars = 0;
  for (const cut of walkCuts(plan, tf, sec)) { const r = done.get([id, s, tf, cut].join('|')); if (!r || r.e) { bad++; continue; } bars = Math.max(bars, r.n); runs.push(r); }
  return { ...S.merge(runs, sec, plan.span[tf][1]), runs: runs.length, bad, bars };
}
// marks looked at again with the candles cut right after their own candle: were they there?
export function checked({ id, tf, plan, done, secOf }) {
  const sec = secOf(tf), miss = []; let hit = 0; const M = {};
  for (const s of plan.syms) M[s] = marksOf({ id, s, tf, plan, done, secOf }).marks;
  for (const r of IDX(done).get(id + '|' + tf) || []) {
    if (r.e) continue; const m = M[r.k] && M[r.k].get(r.cut - sec); if (!m) continue;
    const there = r.s.filter(q => q[0] === r.cut - sec).map(q => side(q[1]));
    for (const k of ['b', 'x']) if (m[k]) { if (there.includes(k)) hit++; else miss.push([r.k, r.cut - sec, k]); }
  }
  return { hit, miss };
}
let idx = null, idxN = -1;
function IDX(done) { if (idxN !== done.size) { idx = new Map(); for (const r of done.values()) { const k = r.id + '|' + r.tf; if (!idx.has(k)) idx.set(k, []); idx.get(k).push(r); } idxN = done.size; } return idx; }
// how many candles late a mark of this indicator comes: the most seen among the marks followed; null when some never came
function lateBy({ id, tf, miss, done, sec }) {
  const L = []; let followed = 0;
  for (const [s, t, k] of miss) {
    const rs = (IDX(done).get(id + '|' + tf) || []).filter(r => !r.e && r.k === s && r.cut > t + sec && r.cut <= t + 21 * sec).sort((a, b) => a.cut - b.cut);
    if (![2, 3, 4, 6].every(d => rs.some(r => r.cut === t + d * sec))) continue;   // only the marks followed candle by candle
    followed++;
    const f = rs.find(r => r.s.some(q => q[0] === t && side(q[1]) === k)); if (f) L.push((f.cut - t) / sec - 1);
  }
  return followed >= 3 && L.length === followed ? Math.max(...L) : null;
}
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pc = (x, w = 6, d = 1) => (Number.isFinite(x) ? (x * 100).toFixed(d) : '-').padStart(w);

// a script with a start date of its own gives no mark before it: its test, and the holding beside it, begin at its first mark
function test({ marksBy, tf, plan, candles, secOf, lag }) {
  const sec = secOf(tf), end = plan.end[tf], n0 = plan.span[tf][0], per = {}; let from = end - n0 * sec, since = 0;
  const first = Math.min(...plan.syms.flatMap(s => [...marksBy[s].keys()])); if (first > from + 0.15 * n0 * sec) { from = first; since = first; }
  const mid = from + Math.round((end - from) / sec * 0.7) * sec;
  let g = 0, b = 0, n = 0, wins = 0, n30 = 0;
  for (const s of plan.syms) {
    const rows = candles[s + tf], r = S.trades(rows, marksBy[s], sec, from, end, lag), a = S.sum(r), l = S.sum(S.trades(rows, marksBy[s], sec, mid, end, lag));
    per[s] = { n: a.n, net: a.net, hold: a.hold, dd: a.dd, inMkt: a.inMkt, net30: l.net, hold30: l.hold, n30: l.n, luck: S.luck(rows, from, end, r, sec) };
    g += a.g; b += a.b; n += a.n; wins += Math.round(a.win * a.n); n30 += l.n;
  }
  const P = Object.values(per), lk = P.map(x => x.luck).filter(x => x !== null);
  return { since, n, win: n ? wins / n : 0, pf: b > 0 ? g / b : g > 0 ? Infinity : 0, net: avg(P.map(x => x.net)), hold: avg(P.map(x => x.hold)), dd: Math.max(...P.map(x => x.dd)), n30, net30: avg(P.map(x => x.net30)), hold30: avg(P.map(x => x.hold30)), luck: lk.length ? avg(lk) : null, up: P.filter(x => x.net > 0).length, inMkt: avg(P.map(x => x.inMkt)), per };
}
// the newest run beside the live indicator's own newest result, over the last 900 candles
export function agree({ ids, plan, done, secOf, live }) {
  let same = 0, differ = 0; const T = ['indicator                          tf    same/only here/only live, per coin (' + plan.syms.join(' ') + ')'];
  for (const id of ids) for (const tf of Object.keys(plan.span)) {
    const sec = secOf(tf), hi = plan.end[tf], lo = hi - 900 * sec, c = [];
    for (const s of plan.syms) {
      const r = done.get([id, s, tf, hi].join('|')); if (!r || r.e) { c.push(r ? 'error:' + r.e : 'no run'); continue; }
      let v; try { v = JSON.parse(live(s, tf)[id]); } catch { c.push('no live'); continue; }
      const A = r.s.filter(q => q[0] >= lo && q[0] < hi).map(q => q[0] + q[1]), B = (v.s || []).filter(q => q[0] >= lo && q[0] < hi).map(q => q[0] + q[1]), b = new Set(B), n = A.filter(x => b.has(x)).length;
      if (!(v.a >= hi - sec)) { c.push('live is old'); continue; }
      same += n; differ += A.length - n + B.length - n; c.push(n + '/' + (A.length - n) + '/' + (B.length - n));
    }
    T.push(id.slice(0, 34).padEnd(35) + tf.padEnd(6) + c.join('  '));
  }
  T.push(`all together: ${same} same, ${differ} different`);
  return { same, differ, text: T.join('\n') + '\n' };
}
export function report({ name, ids, plan, done, candles, secOf }) {
  const rows = [], usable = {};
  for (const tf of Object.keys(plan.span)) {
    usable[tf] = [];
    for (const id of ids) {
      const marksBy = {}, sec = secOf(tf); let bad = 0, runs = 0, stay = [], late = [], nb = 0, nx = 0;
      for (const s of plan.syms) { const m = marksOf({ id, s, tf, plan, done, secOf }); marksBy[s] = m.marks; bad += m.bad; runs += m.runs; if (m.stay !== null) stay.push(m.stay); if (m.late !== null) late.push(m.late); for (const v of m.marks.values()) { if (v.b) nb++; if (v.x) nx++; } }
      const c = checked({ id, tf, plan, done, secOf }), looked = c.hit + c.miss.length, onTime = looked ? c.hit / looked : null;
      const o = { id, tf, runs, bad, buys: nb, exits: nx, onTime, looked, stay: stay.length ? avg(stay) : null, lag: 0, flag: '' };
      if (!runs) o.flag = 'NORUN'; else if (!nb) o.flag = 'NOBUY'; else if (!nx) o.flag = 'NOEXIT';
      else if (onTime !== null && onTime < 0.9) { const L = lateBy({ id, tf, miss: c.miss, done, sec }); if (L === null) o.flag = 'REDRAW'; else { o.lag = L; o.flag = 'LATE' + L; } }
      if (['', 'LATE'].includes(o.flag.replace(/\d+/, ''))) {
        Object.assign(o, test({ marksBy, tf, plan, candles, secOf, lag: 1 + o.lag }));
        if (o.n < 30) o.flag += (o.flag ? '+' : '') + 'FEW';
        o.good = o.n >= 30 && o.net > 0 && o.pf >= 1.2 && o.net30 > 0 && o.luck >= 0.9 && o.up >= Math.min(2, plan.syms.length);
        if (!o.lag) usable[tf].push([id, marksBy]);
      }
      rows.push(o);
    }
    // the trade bot's own rule: at least two of them on the same closed candle, none on the other side
    for (const min of [2, 3]) {
      const U = usable[tf], marksBy = {}; if (U.length < min) continue;
      for (const s of plan.syms) {
        const cnt = new Map(); for (const [, M] of U) for (const [t, v] of M[s]) { const z = cnt.get(t) || [0, 0]; if (v.b) z[0]++; if (v.x) z[1]++; cnt.set(t, z); }
        marksBy[s] = new Map([...cnt].filter(([, z]) => (z[0] >= min && !z[1]) || z[1] >= min).map(([t, z]) => [t, { b: z[0] >= min && !z[1], x: z[1] >= min }]));
      }
      const o = { id: 'BOT-RULE>=' + min, tf, runs: 0, bad: 0, onTime: null, stay: null, lag: 0, flag: '', ...test({ marksBy, tf, plan, candles, secOf, lag: 1 }) };
      if (o.n < 30) o.flag = 'FEW'; rows.push(o);
    }
  }
  const day = t => new Date(t * 1000).toISOString().slice(0, 10), T = [];
  T.push(`=== Entekhab backtest: ${name} · ${plan.syms.join(', ')} spot · costs ${((S.FEE + S.SLIP) * 100).toFixed(2)}% each side · buy only, stop -${S.STOP * 100}% ===`);
  for (const tf of Object.keys(plan.span)) {
    const from = plan.end[tf] - plan.span[tf][0] * secOf(tf), R = rows.filter(r => r.tf === tf), t = R.filter(r => r.n !== undefined).sort((a, b) => b.net - a.net), h = t.find(r => !r.since);
    T.push('', `[${tf}] ${day(from)} to ${day(plan.end[tf])}` + (h ? ` · just holding ${(h.hold * 100).toFixed(1)}% · last 30%: ${(h.hold30 * 100).toFixed(1)}%` : ''));
    T.push('indicator                        trades  win%    PF   net%  hold%   DD% last30%  luck ontime stay  ' + plan.syms.join('/') + ' net%  flag');
    for (const r of t) T.push(r.id.slice(0, 32).padEnd(32) + String(r.n).padStart(7) + pc(r.win, 6, 0) + (Number.isFinite(r.pf) ? r.pf.toFixed(2) : 'inf').padStart(6) + pc(r.net, 7) + pc(r.hold, 7) + pc(r.dd, 6, 0) + pc(r.net30, 8) + (r.luck === null ? '-' : (r.luck * 100).toFixed(0)).padStart(6) + pc(r.onTime === null ? NaN : r.onTime, 7, 0) + pc(r.stay === null ? NaN : r.stay, 5, 0) + '  ' + plan.syms.map(s => (r.per[s].net * 100).toFixed(0)).join('/') + '  ' + r.flag + (r.since ? ' SINCE ' + day(r.since) : '') + (r.good ? ' GOOD' : '') + (r.bad ? ` GAP${r.bad}/${r.runs + r.bad}` : ''));
    for (const [f, w] of [['REDRAW', 'signals not there on time, cannot be tested'], ['NOEXIT', 'only buy marks, no exit'], ['NOBUY', 'no buy marks'], ['NORUN', 'did not run']]) { const x = R.filter(r => r.flag === f); if (x.length) T.push(`${f} (${w}): ` + x.map(r => r.id + (f === 'REDRAW' ? `(${Math.round(r.onTime * 100)}%)` : '')).join(', ')); }
  }
  const tw = Object.entries(plan.twins || {}); if (tw.length) T.push('', 'copies, tested once: ' + tw.map(([a, b]) => a + ' = ' + b).join(', '));
  const err = {}, gap = {}; for (const r of done.values()) if (r.e) { err[r.e] = (err[r.e] || 0) + 1; if (r.e === 'data') { const k = r.id + ' ' + r.tf + ' (' + (r.w || '?') + ')'; gap[k] = (gap[k] || 0) + 1; } }
  if (Object.keys(gap).length) T.push('', 'runs without candles: ' + Object.entries(gap).map(([k, n]) => k + ' ' + n).join(', '));
  T.push('', `runs ${done.size}, with an error ${Object.values(err).reduce((a, b) => a + b, 0)} ${JSON.stringify(err)}`, '=== END ===');
  return { text: T.join('\n') + '\n', data: { name, plan, rows } };
}
