// Author: Omid Dabbaghchi Mokri
// The arithmetic of the backtest: which signals can be trusted, the trades they make, and how those compare with
// holding the coin and with luck. It sees only marks ([time, b|s|e]) and candles; never any indicator code.
export const FEE = 0.001, SLIP = 0.0005, STOP = 0.10;      // each side; the stop is the trade bot's own

// rows: [t, o, h, l, c, v]; marks: Map(bar time -> {b, x}) ; the trade rule of the bot: buy only, out on a sell or exit
// mark or at the stop. A signal is known when its bar closes, so it fills at the open `lag` bars later (1 = the next bar).
export function trades(rows, marks, sec, from, to, lag = 1) {
  const out = [], cost = FEE + SLIP; let pos = null, eq = 1, peak = 1, dd = 0, inBars = 0;
  const i0 = rows.findIndex(r => r[0] >= from);
  if (i0 < 0) return { list: out, net: 0, dd: 0, inBars: 0, bars: 0, hold: 0 };
  let n = 0, end = i0;
  const close = (px, t, why) => { const r = px * (1 - cost) / (pos.px * (1 + cost)) - 1; eq = pos.eq * (1 + r); out.push({ a: pos.t, z: t, r, why }); pos = null; };
  for (let i = i0; i < rows.length && rows[i][0] < to; i++) {
    const [t, o, , l, c] = rows[i], q = i - lag >= 0 ? marks.get(rows[i - lag][0]) : null;
    n++; end = i;
    if (q) {
      if (pos && q.x) close(o, t, 'signal');
      if (!pos && q.b && !q.x) pos = { px: o, t, eq };
    }
    if (pos) {
      const stop = pos.px * (1 - STOP);
      if (l <= stop) close(Math.min(o, stop), t, 'stop');     // a gap under the stop fills at the open
    }
    let v = eq; if (pos) { inBars++; v = pos.eq * (c * (1 - cost) / (pos.px * (1 + cost))); }
    peak = Math.max(peak, v); dd = Math.max(dd, 1 - v / peak);
  }
  if (pos) close(rows[end][4], rows[end][0] + sec, 'open');   // still open at the end: counted at the last price
  const hold = rows[end][4] * (1 - cost) / (rows[i0][1] * (1 + cost)) - 1;
  return { list: out, net: eq - 1, dd, inBars, bars: n, hold };
}
export function sum(r) {
  const w = r.list.filter(x => x.r > 0), l = r.list.filter(x => x.r <= 0), g = w.reduce((a, x) => a + x.r, 0), b = -l.reduce((a, x) => a + x.r, 0);
  return { n: r.list.length, win: r.list.length ? w.length / r.list.length : 0, g, b, pf: b > 0 ? g / b : g > 0 ? Infinity : 0, net: r.net, dd: r.dd, hold: r.hold, inMkt: r.bars ? r.inBars / r.bars : 0 };
}
// luck: the same number of trades with the same lengths, put at random places in the same candles; the share of those
// runs that did worse than the real one
export function luck(rows, from, to, r, sec, runs = 400, seed = 7) {
  const R = rows.filter(x => x[0] >= from && x[0] < to), len = r.list.map(x => Math.max(1, Math.round((x.z - x.a) / sec))), tot = len.reduce((a, b) => a + b, 0);
  if (!len.length || R.length - tot < 2) return null;
  let s = seed; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const cost = FEE + SLIP, free = R.length - tot; let worse = 0;
  for (let k = 0; k < runs; k++) {
    const gaps = len.map(() => Math.floor(rnd() * (free + 1))).sort((a, b) => a - b), ord = len.slice();
    for (let i = ord.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; }
    let eq = 1, used = 0;
    for (let i = 0; i < ord.length; i++) {
      const a = gaps[i] + used, z = Math.min(R.length - 1, a + ord[i] - 1); used += ord[i];
      const stop = R[a][1] * (1 - STOP); let px = R[z][4];
      for (let j = a; j <= z; j++) if (R[j][3] <= stop) { px = Math.min(R[j][1], stop); break; }
      eq *= px * (1 - cost) / (R[a][1] * (1 + cost));
    }
    if (eq - 1 < r.net) worse++;
  }
  return worse / runs;
}
// marks as seen at the time: each run's own newest stretch only. Also how many of them a later run still shows.
export function merge(runs, sec, stepBars) {
  const R = runs.slice().sort((a, b) => a.cut - b.cut), marks = new Map(), have = r => new Set(r.s.map(q => q[0] + q[1]));
  let kept = 0, all = 0, late = 0, lateAll = 0;
  for (let i = 0; i < R.length; i++) {
    const lo = R[i].cut - stepBars * sec, mine = R[i].s.filter(q => q[0] >= lo && q[0] < R[i].cut), nx = R[i + 1], set = nx && nx.cut - R[i].cut <= stepBars * sec ? have(nx) : null, own = have(R[i]), back = nx && nx.s.length >= 50 ? Math.min(...nx.s.map(q => q[0])) : 0;   // a long list may be cut at its old end
    for (const q of mine) {
      const m = marks.get(q[0]) || { b: false, x: false }; if (q[1] === 'b') m.b = true; else m.x = true; marks.set(q[0], m);
      if (set && q[0] >= back) { all++; if (set.has(q[0] + q[1])) kept++; }
    }
    if (set) for (const q of nx.s) if (q[0] >= lo && q[0] < R[i].cut) { lateAll++; if (!own.has(q[0] + q[1])) late++; }
  }
  return { marks, stay: all ? kept / all : null, late: lateAll ? late / lateAll : null, count: [...marks.values()].length };
}
