/* Author: Omid Dabbaghchi Mokri. entekhab.net — /journal/: entry models and the fill model. Pure functions, no page and no network
   (window.JXF; node tests/test_journal_model.js).

   A model is the shape of a plan without its prices:
     {id, n name, k kind, legs [[offset, weight %]…], ts [[R, share %]…], be, h, sd}
     k 's' swing: an offset is a part of the stop distance (0.5 = half way to the stop); the stop comes with the trade
     k 'f' fixed scalp: offsets and the stop distance sd are distances in price
     k 'p' percent scalp: offsets and the stop distance sd are % of the entry price
     offset 0 = the entry price itself, larger = nearer to the stop · be: the stop goes to the average entry after this R (0: never)
     h: the entry orders stand this many hours (0: until something ends them)
     sf: the stop stands this many times as far as given (left out: as written) · hh: the position is closed after this many hours (left out: no limit)
   A model made from an exit rule: JXF.ofRule(rule, id, name), rule as in J.replay {sl, k, ts, be, h}. F.clean also takes the rule's own two
   names on a model: a NUMBER in k is the stop factor, and h beside it is the longest hold; they are kept as sf and hh, because k is the kind
   here and h the life of the entry orders. As in J.replay, the factor comes first and 1R is the distance AFTER it: entry 100, stop 90,
   factor 0.5 → stop 95, target 2R = 110.

   For the plan ticket:  JXF.fill(model, {entry: 100, stop: 95, side: 1 or -1 or 'long' or 'short'})
     → {side, entry, stop, avg (average entry), d (avg to stop), legs [{p price, w share of the size 0–1, off, at0}],
        targets [{p price, R, w share %}], beP (price at which the stop moves, or null), hours, hold, rr (blended reward to risk), bad}
     → null when the stop is missing or on the wrong side, a leg would sit at or behind the stop, or the first target would sit nearer
       than the first leg (a deep average with a small R: such an order cannot stand).
     For kinds 'f' and 'p' the stop may be left out: it is entry ∓ sd. A stop that is given is used in its place only with {own: 1}.
     The saved models: JXF.load(localStorage) → [model…], JXF.save(localStorage, list). The page's own list (also in the sample): JXFM.list().

   The rule of R here: 1R = the full size × the distance from the average entry of ALL legs to the stop. So
     · all legs filled and stopped = −1R exactly
     · only the near part filled and stopped = that part × its own distance to the stop, over 1R (often less than −1R, because the size is smaller)
     · nothing filled = 0R
   Targets stand at fixed prices, worked out from the average entry of all legs, whatever part is filled.

   How a ladder is played on candles, and what is assumed when one candle leaves the order of things open (always the worse case):
     1. a leg at offset 0 is filled at once at the entry price; the others when price touches them (a gap through a leg fills at the open)
     2. the stop comes first when a candle holds the stop and anything else; every leg on the way to it is filled before it
     3. a candle that opens beyond the stop closes at that open, and legs still waiting are called off
     4. once the first target or the break-even level is reached, the legs still waiting are called off; when a candle holds both a
        waiting leg and the first target, the leg counts as not filled
     5. price reaching the first target before anything is filled: the set-up is gone, 0R (only when that target lies beyond the entry price)
     6. a leg filled in a candle cannot take a target in that same candle (the leg at offset 0 can: it was there from the start)
     7. the stop moved to break-even counts from the next candle
     8. what is still open at the last candle is valued at its close
     9. with a longest hold, the first candle that begins that long after the first fill closes the rest at its open, before anything else */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.JXF = factory(root.JX);
})(typeof self !== 'undefined' ? self : this, function (J) {
  'use strict';
  var F = {}, HR = 36e5, KEY = 'ek_jx_models', MAX = 24;
  /* can the first target stand beyond the first leg? In parts of the stop distance: a depends on nothing but the shape */
  function reach(m) { var D = m.k === 's' ? 1 : m.sd, W = sum(m.legs.map(function (l) { return l[1]; })), a = sum(m.legs.map(function (l) { return l[0] * l[1]; })) / W; return !m.ts.length || m.ts[0][0] * (D - a) - (a - m.legs[0][0]) > 1e-9 * D; }
  F.reach = reach;
  F.KEY = KEY; F.MAX = MAX; F.KINDS = ['s', 'f', 'p'];
  function sum(a) { return a.reduce(function (p, x) { return p + x; }, 0); }
  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function side(s) { return s === 'short' || s === -1 ? -1 : 1; }
  function r6(v) { return +v.toPrecision(10); }

  /* ---------------------------------------------------------------- a model from storage, a form or a link: known fields, sane values, or null */
  F.clean = function (m) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !/^[\w-]{1,24}$/.test(m.id)) return null;
    if (typeof m.k === 'number') m = Object.assign({}, m, { k: m.sd > 0 ? 'p' : 's', sf: m.k, hh: m.h, h: 0 });                       /* the names of a rule */
    var o = { id: m.id, n: String(m.n == null ? '' : m.n).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40), k: m.k === 'f' || m.k === 'p' ? m.k : 's' };
    var pair = function (a, lo) { return (Array.isArray(a) ? a : []).filter(function (x) { return Array.isArray(x) && ok(x[0]) && ok(x[1]) && x[0] >= lo && x[0] <= 1e9 && x[1] > 0 && x[1] <= 1000; }).map(function (x) { return [r6(x[0]), r6(x[1])]; }).sort(function (a2, b) { return a2[0] - b[0]; }).slice(0, 10); };
    o.legs = pair(m.legs, 0); o.ts = pair(m.ts, 1e-6).filter(function (x) { return x[0] <= 1000; }); if (!o.legs.length) return null;
    if (o.k !== 's') { if (!(ok(m.sd) && m.sd > 0 && m.sd <= (o.k === 'p' ? 90 : 1e9))) return null; o.sd = r6(m.sd); }
    if (o.legs[o.legs.length - 1][0] >= (o.k === 's' ? 1 : o.sd)) return null;                       /* a leg behind the stop */
    if (!reach(o)) return null;
    o.be = ok(m.be) && m.be > 0 && m.be <= 1000 ? r6(m.be) : 0; o.h = ok(m.h) && m.h > 0 && m.h <= 8784 ? r6(m.h) : 0;
    if (ok(m.sf) && m.sf >= 0.01 && m.sf <= 20 && m.sf !== 1) o.sf = r6(m.sf); if (ok(m.hh) && m.hh > 0 && m.hh <= 9000) o.hh = r6(m.hh); return o;
  };
  F.ofRule = function (g, id, n) { return F.clean({ id: id, n: n, k: g.sl === 'orig' ? 's' : 'p', sd: g.sl === 'orig' ? undefined : g.sl, legs: [[0, 100]], ts: g.ts, be: g.be || 0, h: 0, sf: g.sl === 'orig' ? g.k : undefined, hh: g.h }); };
  F.load = function (ls) { var a; try { a = JSON.parse(ls.getItem(KEY)); } catch (e) { a = null; } var seen = {}; return (Array.isArray(a) ? a : []).map(F.clean).filter(function (m) { if (!m || seen[m.id]) return false; seen[m.id] = 1; return true; }).slice(0, MAX); };
  F.save = function (ls, list) { ls.setItem(KEY, JSON.stringify(list.map(F.clean).filter(Boolean).slice(0, MAX))); };
  F.copy = function (m) { return JSON.parse(JSON.stringify(m)); };

  /* ---------------------------------------------------------------- a model with prices */
  F.fill = function (m, o) {
    var s = side(o.side), e = +o.entry, dist = m.k === 's' || (o.own && o.stop > 0) ? (e - o.stop) * s : m.k === 'f' ? m.sd : e * m.sd / 100, W = sum(m.legs.map(function (l) { return l[1]; }));
    if (m.sf > 0) dist *= m.sf; if (!(e > 0) || !(dist > 0) || !(W > 0)) return null; var unit = m.k === 's' ? dist : m.k === 'f' ? 1 : e / 100;
    var L = m.legs.map(function (l) { return { p: e - s * l[0] * unit, w: l[1] / W, off: l[0], at0: l[0] === 0 }; }); if (L.some(function (l) { return l.off * unit >= dist * (1 - 1e-9); })) return null;
    var f = finish(s, e, e - s * dist, L, m.ts.map(function (x) { return { R: x[0], w: x[1] }; }), m.be, m.h, m.hh); return f && f.targets.length && (f.targets[0].p - L[0].p) * s <= 1e-9 * dist ? null : f;
  };
  function finish(s, e, stop, L, T, be, h, hh) {
    var avg = sum(L.map(function (l) { return l.p * l.w; })), d = (avg - stop) * s; if (!(d > 0) || !(stop > 0)) return null;
    T.forEach(function (x) { if (x.p == null) x.p = avg + s * x.R * d; else x.R = (x.p - avg) * s / d; }); T = T.filter(function (x) { return x.R > 0 && x.w > 0; }).sort(function (a, b) { return a.R - b.R; }); var w = sum(T.map(function (x) { return x.w; }));
    return { side: s, entry: e, stop: stop, avg: avg, d: d, legs: L, targets: T, be: be > 0 ? be : 0, beP: be > 0 ? avg + s * be * d : null, hours: h > 0 ? h : 0, hold: hh > 0 ? hh : 0, rr: w > 0 ? sum(T.map(function (x) { return x.R * x.w; })) / Math.max(100, w) : null, bad: T.some(function (x) { return !(x.p > 0); }) ? 1 : 0 };
  }
  /* the same shape from a plan's own levels, for a trade that was really taken: one entry at once, targets as [[price, share %]…] */
  F.levels = function (o) { var s = side(o.side); if (!(o.entry > 0) || !(o.stop > 0) || !((o.entry - o.stop) * s > 0)) return null; return finish(s, +o.entry, +o.stop, [{ p: +o.entry, w: 1, off: 0, at0: true }], (o.lad || []).filter(function (l) { return l[0] > 0 && l[1] > 0; }).map(function (l) { return { p: +l[0], w: +l[1] }; }), o.be, 0); };

  /* ---------------------------------------------------------------- the one engine: a plan with prices, played on candles [[t, o, h, l, c, len]…] from the signal on.
     o.cost: what the trade paid per unit of size, in price (fees less funding, over quantity and contract size).
     → {R net, gross, filled 0–1, out (share of the filled part sold at targets) 0–1, why 'none'|'target'|'be'|'stop'|'time'|'open', miss 'time'|'away'|'gap'|'end',
        gap (closed beyond the stop), avg of what was filled, xp average exit, end ms, beAt ms, legs [{p, w, fill, at, R}], hits [{p, R, w, at, fill}]} */
  F.run = function (f, P, o) {
    if (!f || !P || !P.length) return null; o = o || {};
    var s = f.side, start = P[0][0], stop = f.stop, q = 0, v = 0, wait = true, left = 1, xv = 0, out = 0, k = 0, be = false, beAt = null, why = null, miss = null, gap = 0, end = null, since = null, last = P[0][4], i;
    var L = f.legs.map(function (l) { return { p: l.p, w: l.w, off: l.off, at0: l.at0, fill: null, at: null, R: 0 }; }), T = f.targets.map(function (x) { return { p: x.p, R: x.R, w: x.w, at: null, fill: null }; }), all = sum(T.map(function (x) { return x.w; })) >= 99.9;
    function take(l, px, t) { if (since == null) since = t; l.fill = px; l.at = t; q += l.w; v += l.w * px; }
    L.forEach(function (l) { if (l.at0) take(l, l.p, start); });
    for (i = 0; i < P.length; i++) {
      var b = P[i], op = b[1], bad = s > 0 ? b[3] : b[2], good = s > 0 ? b[2] : b[3];
      if (f.hold && q && left > 0 && b[0] - since >= f.hold * HR) { xv += left * op; left = 0; why = 'time'; end = b[0]; break; }
      if (wait && f.hours && b[0] >= start + f.hours * HR) { wait = false; if (!q) { miss = 'time'; end = b[0]; break; } }
      if ((bad - stop) * s <= 0) {                                                                    /* the stop, before anything else */
        var thru = i > 0 && (op - stop) * s < 0;
        if (wait && !thru) L.forEach(function (l) { if (l.fill == null) take(l, i > 0 && (op - l.p) * s < 0 ? op : l.p, b[0]); });
        end = b[0]; if (!q) { miss = 'gap'; break; }
        xv += left * (thru ? op : stop); left = 0; gap = thru ? 1 : 0; why = be ? 'be' : 'stop'; break;
      }
      if (!q) {
        if (T.length && (T[0].p - f.entry) * s > 0 && (good - T[0].p) * s >= 0) { miss = 'away'; end = b[0]; break; }
        L.forEach(function (l) { if (l.fill == null && (bad - l.p) * s <= 0) take(l, i > 0 && (op - l.p) * s < 0 ? op : l.p, b[0]); }); last = b[4]; continue;
      }
      var trig = f.be && !be && (good - (s > 0 ? Math.max(f.beP, v / q) : Math.min(f.beP, v / q))) * s >= 0;
      if (wait && (trig || (k < T.length && (good - T[k].p) * s >= 0))) wait = false;
      while (k < T.length && left > 1e-9 && (good - T[k].p) * s >= 0) {
        var x = T[k], sh = k === T.length - 1 && all ? left : Math.min(left, x.w / 100), px = i > 0 && (op - x.p) * s > 0 ? op : x.p;
        x.at = b[0]; x.fill = px; xv += sh * px; left -= sh; out += sh; k++; if (left <= 1e-9) { left = 0; why = 'target'; end = b[0]; }
      }
      if (why) break;
      if (trig) { be = true; beAt = b[0]; stop = v / q; }
      if (wait) L.forEach(function (l) { if (l.fill == null && (bad - l.p) * s <= 0) take(l, i > 0 && (op - l.p) * s < 0 ? op : l.p, b[0]); });
      last = b[4];
    }
    if (!q) return { R: 0, gross: 0, filled: 0, out: 0, why: 'none', miss: miss || 'end', gap: 0, avg: null, xp: null, end: end, beAt: null, legs: L, hits: T };
    if (!why) { xv += left * last; why = 'open'; end = P[P.length - 1][0] + (P[P.length - 1][5] || 0); }
    var c = ok(o.cost) ? o.cost : 0, g = 0; L.forEach(function (l) { if (l.fill == null) return; var z = l.w * s * (xv - l.fill) / f.d; g += z; l.R = z - l.w * c / f.d; });
    return { R: g - q * c / f.d, gross: g, filled: Math.min(1, q), out: out, why: why, miss: null, gap: gap, avg: v / q, xp: xv, end: end, beAt: beAt, legs: L, hits: T };
  };
  /* how a run ended, in one word: none · full (every target, all sold) · bep (part sold, the rest out at break-even) · be · stopp (part sold, then the stop) · stop · time (the longest hold was over) · open */
  F.END = ['full', 'bep', 'be', 'stopp', 'stop', 'time', 'open', 'none'];
  F.ended = function (r) { return r.why === 'target' ? 'full' : r.why === 'be' ? (r.out > 0 ? 'bep' : 'be') : r.why === 'stop' ? (r.out > 0 ? 'stopp' : 'stop') : r.why; };
  /* how the trade itself ended beside its plan: R before costs, the plan's run, the exit time. full · be · over (beyond −1R) · loss (the planned one) · hand */
  F.really = function (R, run, t1) {
    if (!ok(R)) return null; var done = run && run.end != null && run.end <= t1, near = done && Math.abs(R - run.gross) <= 0.1;
    if (R < -1.05) return 'over'; if (R <= -0.95) return 'loss'; if (near && run.why === 'target') return 'full'; if (near && run.why === 'be') return 'be'; return 'hand';
  };

  /* ---------------------------------------------------------------- one model on many trades. Z: [{r: a row of JX.rows, p: its candles, sl: the stop to use}…] */
  F.cost = function (r) { var t = r.t; return t.q > 0 ? ((t.f || 0) - (t.u || 0)) / (t.q * (r.m || 1)) : 0; };
  F.one = function (m, z) { var t = z.r.t, f = F.fill(m, { entry: t.e, stop: z.sl || t.sl, side: t.s }); return f ? F.run(f, z.p, { cost: F.cost(z.r) }) : null; };
  F.stats = function (L) { return J.stats(L.map(function (x) { return { R: x.R, net: null, t: x.r.t, at: x.r.at }; })); };
  F.every = function (m, Z) {
    var A = []; Z.forEach(function (z) { var o = F.one(m, z); if (o) A.push({ r: z.r, run: o, R: o.R }); }); var n = A.length, hit = A.filter(function (a) { return a.run.filled > 0; }), ends = {};
    F.END.forEach(function (k) { ends[k] = 0; }); A.forEach(function (a) { ends[F.ended(a.run)]++; });
    return { n: n, A: A, ends: ends, none: n ? (n - hit.length) / n : null, fill: n ? sum(A.map(function (a) { return a.run.filled; })) / n : null, out: hit.length ? sum(hit.map(function (a) { return a.run.out; })) / hit.length : null,
      s: F.stats(A), me: J.stats(A.map(function (a) { return a.r; })), W: sum(m.legs.map(function (l) { return l[1]; })),
      legs: m.legs.map(function (l, i) { var c = 0, R = 0; A.forEach(function (a) { var x = a.run.legs[i]; if (x.fill != null) { c++; R += x.R; } }); return { off: l[0], w: l[1] / sum(m.legs.map(function (x) { return x[1]; })), n: c, rate: n ? c / n : null, R: R, avg: c ? R / c : null, rare: n >= 5 && c / n < 0.25 ? 1 : 0 }; }) };
  };

  /* ---------------------------------------------------------------- shapes: n legs evenly from a to z, weights from near-heavy (−1) to deep-heavy (+1) */
  F.weights = function (n, skew) {
    var w = [], i; for (i = 0; i < n; i++) w.push(Math.exp(1.5 * skew * (n > 1 ? 2 * i / (n - 1) - 1 : 0))); var t = sum(w), o = w.map(function (x) { return Math.max(1, Math.floor(100 * x / t)); }), rest = 100 - sum(o), by = w.map(function (x, j) { return [100 * x / t - o[j], j]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
    for (i = 0; rest > 0; i++, rest--) o[by[i % n][1]]++; return o;
  };
  F.shape = function (n, a, z, skew) { var w = F.weights(n, skew); return w.map(function (x, i) { return [r6(n > 1 ? a + (z - a) * i / (n - 1) : a), x]; }); };
  F.depth = function (m) { return m.k === 's' ? 1 : m.sd; };
  F.SKEWS = [-1, -0.5, 0, 0.5, 1]; F.WIDTHS = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9];
  /* the shapes the search tries: every skew of the weights with every width of the zone (a part of the stop distance); the spacing pattern of the legs and all exits stay */
  F.grid = function (m) {
    var n = m.legs.length, D = F.depth(m), a = m.legs[0][0], z = m.legs[n - 1][0], O = []; if (n < 2 || !(z > a)) return O;
    F.WIDTHS.forEach(function (wd) { if (wd * D <= a) return; F.SKEWS.forEach(function (sk) { var w = F.weights(n, sk), c = F.copy(m); c.legs = m.legs.map(function (l, i) { return [r6(a + (l[0] - a) * (wd * D - a) / (z - a)), w[i]]; }); if (reach(c)) O.push({ sk: sk, wd: wd, m: c }); }); }); return O;
  };
  /* average R on the first half of the trades (in time) and on the second; trades never filled count as 0R */
  F.score = function (m, Z) { var R = [], f = 0; Z.forEach(function (z) { var o = F.one(m, z); if (o) { R.push(o.R); f += o.filled; } }); var h = Math.floor(R.length / 2); return { n: R.length, a: J.mean(R.slice(0, h)), b: J.mean(R.slice(h)), all: J.mean(R), fill: R.length ? f / R.length : null }; };
  /* chosen on the first half only. Pass done (scores already worked out, in the order of F.grid) to spread the work over time */
  F.rank = function (m, Z, done) {
    var g = F.grid(m), base = F.score(m, Z), L = g.map(function (c, i) { var s = done ? done[i] : F.score(c.m, Z); return { sk: c.sk, wd: c.wd, m: c.m, s: s, da: s.a - base.a, db: s.b - base.b }; }).filter(function (x) { return x.s.n && x.s.a != null; }).sort(function (x, y) { return y.s.a - x.s.a || x.wd - y.wd || Math.abs(x.sk) - Math.abs(y.sk); });
    return { base: base, list: L, hint: base.n < 30 ? 1 : 0, n: base.n };
  };
  return F;
});
