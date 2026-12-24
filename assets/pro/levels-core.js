/* Author: Omid Dabbaghchi Mokri. entekhab.net — /market/: automatic support and resistance levels with their own track
   record. Pure arithmetic: no page, no network (node tests/test_levels.js).

   A candle is {t (s, open time), o, h, l, c}. Everything here is given CLOSED candles only, oldest first.

   HOW A LEVEL IS FOUND: swing points. Candle i is a swing high when its high is above the highs of the n candles before
   it and not below the highs of the n candles after it (a swing low the other way round); it is known only when candle
   i + n has closed. When a new swing point lands within band × ATR(14) of an earlier one, the market has turned twice at
   about the same price: a level is born at the average of the two, on the candle that confirmed the second one. From then
   on its price never moves. A later swing point inside the band of a living level belongs to that level and makes no new one.
   Why swing points and not the busy prices of a volume profile: a volume node moves with every new candle, so it has no
   moment from which it can be judged, and many markets here (currencies, Iran's market) have no traded volume at all.
   No looking ahead: what is computed on the first k candles is exactly what the full history shows as known at candle k.

   HOW A LEVEL IS JUDGED, only on candles after the one it was born on, with a = ATR(14) of the candle before the touch:
     side     the last close further than zone × a from the level says where price is coming from (above: support)
     touch    price then comes back to within zone × a of the level
     held     it moves away × a back to the side it came from before any candle closes beyond × a on the other side
     broken   a candle closes beyond × a on the other side first
     The touch candle itself is judged by its close alone, because the order of its high and low is not known. On a later
     candle the high or low always comes before the close, so moving away is looked at first.
     After either end a new touch needs a new close outside the zone.
     reaction the furthest price got from the level, on the side it came from, within `look` candles of the touch and not
              past the close that broke it; averaged over the touches whose `look` candles have all passed (or that broke). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.LVC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var L = {}, Z95 = 1.959963984540054;
  L.OPT = { atr: 14, band: 0.5, zone: 0.1, away: 1, beyond: 0.5, look: 10 };
  L.SENS = { low: 10, mid: 5, high: 3 };                 /* candles on each side of a swing point */
  L.MAX = 5000;                                          /* the newest closed candles that are read */
  L.SETS = 5; L.WIN = 200; L.FEW = 20;
  function opt(o) { var r = {}; Object.keys(L.OPT).forEach(function (k) { r[k] = o && isFinite(o[k]) ? +o[k] : L.OPT[k]; }); return r; }

  /* candles → typed columns with Wilder's ATR beside them (atr[i] is 0 until there are enough candles) */
  L.cols = function (B, len) {
    var n = B.length, C = { n: n, t: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), atr: new Float64Array(n) }, i, s = 0, a = 0;
    len = len || L.OPT.atr;
    for (i = 0; i < n; i++) {
      var b = B[i]; C.t[i] = b.t; C.h[i] = b.h; C.l[i] = b.l; C.c[i] = b.c;
      var tr = i ? Math.max(b.h, C.c[i - 1]) - Math.min(b.l, C.c[i - 1]) : b.h - b.l;
      if (i < len) { s += tr; if (i === len - 1) C.atr[i] = a = s / len; } else C.atr[i] = a = (a * (len - 1) + tr) / len;
    }
    return C;
  };
  /* swing points in the order they became known: {i, at, p, k: 1 high | -1 low} */
  L.swings = function (C, n) {
    var out = [], i, j, hi, lo;
    for (i = n; i + n < C.n; i++) {
      hi = lo = true;
      for (j = 1; j <= n && (hi || lo); j++) {
        if (!(C.h[i] > C.h[i - j] && C.h[i] >= C.h[i + j])) hi = false;
        if (!(C.l[i] < C.l[i - j] && C.l[i] <= C.l[i + j])) lo = false;
      }
      if (hi) out.push({ i: i, at: i + n, p: C.h[i], k: 1 });
      if (lo) out.push({ i: i, at: i + n, p: C.l[i], k: -1 });
    }
    return out;
  };
  /* swing points → levels {p, i (the candle it was born on), t, w (its band in price), a, b (the two swing candles), m (swing points in all)} */
  L.find = function (C, n, o) {
    o = opt(o); var S = L.swings(C, n), LV = [], free = [], i, j;
    for (i = 0; i < S.length; i++) {
      var s = S[i], a = C.atr[s.at], w = o.band * a, best = -1, bd = Infinity, own = null; if (!(a > 0)) continue;
      for (j = 0; j < LV.length; j++) { var d0 = Math.abs(LV[j].p - s.p); if (d0 <= w && d0 < bd) { bd = d0; own = LV[j]; } }
      if (own) { own.m++; continue; }
      for (j = 0, bd = Infinity; j < free.length; j++) { var d = Math.abs(free[j].p - s.p); if (d <= w && d <= bd) { bd = d; best = j; } }
      if (best < 0) { free.push(s); continue; }
      var f = free.splice(best, 1)[0];
      LV.push({ p: (f.p + s.p) / 2, i: s.at, t: C.t[s.at], w: w, a: f.i, b: s.i, m: 2 });
    }
    return LV;
  };
  /* the record of one price on the candles from..to-1 (a candle before `from` may only say which side price is on) */
  L.record = function (C, p, from, to, o, keep) {
    o = o && o.away && o.look ? o : opt(o); to = to == null ? C.n : Math.min(to, C.n); from = Math.max(from, 1);
    var r = { touches: 0, held: 0, broken: 0, open: 0, first: null, last: null, n: Math.max(0, to - from), ratr: null, rpct: null, rn: 0, ev: keep ? [] : null };
    var side = 0, i, a, z, e = null, sa = 0, sp = 0, X = C.atr, Q = C.c, U = C.h, N = C.l, M = C.t, zone = o.zone;
    for (i = from; i < to; i++) {
      if (!e) {
        a = X[i - 1]; if (!(a > 0)) continue; z = zone * a;
        var g = Q[i - 1] - p; if (g > z) side = 1; else if (g < -z) side = -1;
        if (!side || !(side > 0 ? N[i] <= p + z : U[i] >= p - z)) continue;
        r.touches++; r.last = M[i]; if (r.first == null) r.first = M[i];
        e = { i: i, t: M[i], s: side, a: a, out: 0, j: null };
        var c0 = side * (Q[i] - p); if (c0 >= o.away * a) e.out = 1; else if (c0 <= -o.beyond * a) e.out = -1;
      } else {
        var far = e.s > 0 ? U[i] - p : p - N[i];
        if (far >= o.away * e.a) e.out = 1; else if (e.s * (Q[i] - p) <= -o.beyond * e.a) e.out = -1;
      }
      if (e.out) { e.j = i; if (e.out > 0) r.held++; else r.broken++; react(e); e = null; side = 0; }
    }
    if (e) { r.open = 1; react(e); }
    function react(e) {
      var m = Math.max(0, e.s * (Q[e.i] - p)), k, end = Math.min(e.i + o.look, to - 1), full = e.i + o.look <= to - 1;
      if (m === 0 && e.s * (Q[e.i] - p) <= -o.beyond * e.a) full = true;
      else for (k = e.i + 1; k <= end; k++) {
        var x = e.s > 0 ? U[k] - p : p - N[k]; if (x > m) m = x;
        if (e.s * (Q[k] - p) <= -o.beyond * e.a) { full = true; break; }
      }
      e.r = full ? m / e.a : null; if (full) { r.rn++; sa += m / e.a; sp += m / p * 100; }
      if (keep) r.ev.push(e);
    }
    if (r.rn) { r.ratr = sa / r.rn; r.rpct = sp / r.rn; }
    r.done = r.held + r.broken;
    return r;
  };
  /* 95% range of a share k of n (Wilson), and of the difference of two shares (Newcombe's method on Wilson's ranges) */
  L.wilson = function (k, n) {
    if (!(n > 0)) return null; var p = k / n, z = Z95, z2 = z * z, m = (p + z2 / (2 * n)) / (1 + z2 / n), h = z / (1 + z2 / n) * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n));
    return { p: p, lo: Math.max(0, m - h), hi: Math.min(1, m + h) };
  };
  L.diff = function (k1, n1, k2, n2) {
    var a = L.wilson(k1, n1), b = L.wilson(k2, n2); if (!a || !b) return null; var d = a.p - b.p;
    return { d: d, lo: d - Math.sqrt(Math.pow(a.p - a.lo, 2) + Math.pow(b.hi - b.p, 2)), hi: d + Math.sqrt(Math.pow(a.hi - a.p, 2) + Math.pow(b.p - b.lo, 2)) };
  };
  /* a number in 0..1 that depends only on its seeds, so the same chart always meets the same random prices */
  L.rnd = function (a, b) {
    var x = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b + 1) | 0, 0xc2b2ae35)) >>> 0;
    x = (x + 0x6d2b79f5) | 0; var t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* the random twin of a level: born on the same candle, at a price drawn evenly between the lowest low and the highest
     high of the `win` candles up to it (all of it known on that candle) */
  L.twin = function (C, lv, set, win) {
    var lo = Infinity, hi = -Infinity; for (var i = Math.max(0, lv.i - (win || L.WIN) + 1); i <= lv.i; i++) { if (C.l[i] < lo) lo = C.l[i]; if (C.h[i] > hi) hi = C.h[i]; }
    return lo + (hi - lo) * L.rnd(Math.floor(lv.t / 60) | 0, set * 7919 + (lv.a % 97) * 131);
  };
  /* everything a chart needs. cfg: {n: candles each side, sets} */
  L.run = function (B, cfg) {
    cfg = cfg || {}; var o = opt(cfg), n = cfg.n || L.SENS.mid, sets = cfg.sets || L.SETS; if (B.length > L.MAX) B = B.slice(B.length - L.MAX);
    var C = L.cols(B, o.atr), LV = L.find(C, n, o), S = { n: LV.length, touches: 0, held: 0, broken: 0, open: 0 }, R = { held: 0, broken: 0 }, k;
    LV.forEach(function (v) {
      v.r = L.record(C, v.p, v.i + 1, C.n, o); S.touches += v.r.touches; S.held += v.r.held; S.broken += v.r.broken; S.open += v.r.open;
      for (k = 0; k < sets; k++) { var q = L.twin(C, v, k), z = q > 0 ? L.record(C, q, v.i + 1, C.n, o) : null; if (z) { R.held += z.held; R.broken += z.broken; } }
    });
    S.done = S.held + S.broken; S.w = L.wilson(S.held, S.done);
    /* the random prices are drawn several times so their share is steady, but they count as ONE draw when judging the difference */
    R.sets = sets; R.done = (R.held + R.broken) / sets; R.w = R.done ? L.wilson(R.held / sets, R.done) : null;
    S.rnd = R; S.diff = S.done && R.done ? L.diff(S.held, S.done, R.held / sets, R.done) : null;
    S.say = S.done < L.FEW || R.done < L.FEW ? 'few' : S.diff.lo > 0 ? 'more' : S.diff.hi < 0 ? 'less' : 'same';
    return { C: C, levels: LV, sum: S, from: C.n ? C.t[0] : null, to: C.n ? C.t[C.n - 1] : null, n: C.n, opt: o, side: n };
  };
  /* the levels to show: the nearest above and below the price, half each, filled from the other side when one runs out.
     Chosen by distance alone, never by a good record: picking the best-looking ones would flatter the method */
  L.near = function (LV, price, many) {
    var up = [], dn = []; LV.forEach(function (v) { (v.p >= price ? up : dn).push(v); });
    up.sort(function (a, b) { return a.p - b.p; }); dn.sort(function (a, b) { return b.p - a.p; });
    var h = Math.floor(many / 2), u = Math.min(up.length, many - Math.min(h, dn.length)), d = Math.min(dn.length, many - u);
    return up.slice(0, u).reverse().concat(dn.slice(0, d));
  };

  /* ---- a line the visitor drew. The horizontal price it stands at, or null when it is not a horizontal line */
  L.flat = function (d) {
    var p = d && d.pts; if (!p || !p[0] || !(p[0].p > 0)) return null;
    if (d.k === 'hline' || d.k === 'hray') return p[0].p;
    if ((d.k === 'ray' || d.k === 'ext') && p[1] && Math.abs(p[1].p - p[0].p) <= 1e-9 * p[0].p && (d.k === 'ext' || p[1].t >= p[0].t)) return p[0].p;
    return null;
  };
  /* two separate records: `now` on candles that opened after the line was drawn (atSec), `back` on the candles before that */
  L.line = function (C, p, atSec, o) {
    o = opt(o); var i = 0, hi = C.n; while (i < hi) { var m = (i + hi) >> 1; if (C.t[m] >= atSec) hi = m; else i = m + 1; }
    return { now: L.record(C, p, i, C.n, o), back: L.record(C, p, 1, i, o), i: i };
  };

  /* ---- entry, stop and target of a tested setup, from the price its alert fired at. st: {side, sl %, tp %}. A rule tested
     without a stop (0 or nothing) has an entry and perhaps a target; a stop that is there but makes no sense spoils it */
  L.setup = function (st, price) {
    if (!st || typeof st !== 'object' || (st.side !== 'long' && st.side !== 'short') || !(price > 0) || !isFinite(price)) return null;
    var s = st.side === 'long' ? 1 : -1, sl = +st.sl, tp = +st.tp, has = function (v) { return isFinite(v) && v > 0; }, bare = st.sl == null || st.sl === '' || sl === 0;
    if (!bare && (!has(sl) || sl > 1000 || (s > 0 && sl >= 100))) return null;
    var o = { side: st.side, e: price, sl: bare ? null : price * (1 - s * sl / 100), tp: null, slp: bare ? null : sl, tpp: null };
    if (has(tp) && tp <= 10000 && !(s < 0 && tp >= 100)) { o.tp = price * (1 + s * tp / 100); o.tpp = tp; }
    return o;
  };

  /* ---- a plan that came in the address: "entry,stop,target 1,target 2 …". The stop may be left empty. Every part is a plain
     positive number, at most 1000 times away from the entry; anything else is left out. The stop says the direction, else
     the word in `side`, else the first target. A stop at the entry, or on the wrong side for `side`, spoils the plan.
     → {side ('' when nothing says it), e, sl, tps} or null */
  L.PLAN_TP = 8;
  L.planLine = function (txt, side) {
    var a = String(txt == null ? '' : txt).slice(0, 400).split(','), e, n = function (v) { v = String(v == null ? '' : v).trim(); if (!/^\d{1,15}(\.\d{1,20})?(e[-+]?\d{1,2})?$/i.test(v)) return null; v = +v; return isFinite(v) && v > 0 && (!e || (v / e <= 1000 && e / v <= 1000)) ? v : null; };
    e = n(a[0]); if (!e) return null; side = side === 'long' || side === 'short' ? side : ''; var raw = String(a[1] == null ? '' : a[1]).trim(), sl = raw ? n(raw) : null; if (raw && (!sl || sl === e)) return null;
    if (sl) { var d = sl < e ? 'long' : 'short'; if (side && side !== d) return null; side = d; }
    var t = a.slice(2).map(n).filter(function (v, i, A) { return v && v !== e && A.indexOf(v) === i; }); if (!side && t.length) side = t[0] > e ? 'long' : 'short';
    return { side: side, e: e, sl: sl, tps: t.filter(function (v) { return (v - e) * (side === 'long' ? 1 : -1) > 0; }).slice(0, L.PLAN_TP) };
  };
  /* a market's name in the address → this page's own name for it, or null. list: the names the page has. The page's own names
     come first (BTC, FX_EURUSD, BTC_IRT), then the way exchanges and journals write them: BTCUSDT, BTC-USD, EURUSD, XAUUSD */
  L.symOf = function (txt, list) {
    var s = String(txt == null ? '' : txt).toUpperCase().replace(/[\/\-:\s]/g, ''), m, T; if (!/^[A-Z0-9_]{1,40}$/.test(s)) return null;
    T = [s, 'FX_' + s]; if ((m = /^([A-Z0-9]+)(USDT|USDC|USD)$/.exec(s))) T.push(m[1]); if ((m = /^([A-Z0-9]+)(IRT|BTC|ETH|BNB)$/.exec(s))) T.push(m[1] + '_' + m[2], m[2] === 'IRT' ? 'IR_' + m[1] : '');
    return T.filter(function (x) { return list.indexOf(x) >= 0; })[0] || null;
  };

  /* ---- the way to the trade plan. The coin as the journal writes it, or null when the chart's price is not in dollars */
  L.coin = function (i) {
    if (!i || !i.base) return null; var b = String(i.base), c = null;
    if (i.kind === 'perp' && /^(XAU|XAG)$/.test(b)) c = b + 'USD';
    else if (i.kind === 'usdt' || i.kind === 'perp' || i.kind === 'bs' || i.kind === 'fut') c = b === 'USDT' ? null : b;
    else if (i.kind === 'fx2') c = b + String(i.quote || '');
    return c && /^[A-Z0-9]{1,12}$/.test(c) ? c : null;
  };
  L.planHash = function (o) {
    if (!o || !/^[A-Z0-9]{1,12}$/.test(o.c || '') || (o.s !== 'long' && o.s !== 'short')) return null;
    var s = o.s === 'long' ? 1 : -1, n = function (v) { v = +v; return isFinite(v) && v > 0 ? +v.toPrecision(10) : null; }, e = n(o.e), sl = n(o.sl); if (!e || !sl || (e - sl) * s <= 0) return null;
    var lad = (Array.isArray(o.lad) ? o.lad : []).slice(0, 10).map(function (x) { return [n(x && x[0]), Math.round(+(x && x[1]) * 100) / 100]; }).filter(function (x) { return x[0] && (x[0] - e) * s > 0 && x[1] > 0 && x[1] <= 100; });
    var tp = n(o.tp); if (tp && (tp - e) * s <= 0) tp = null; if (!tp && lad.length) tp = lad[0][0]; if (tp && !lad.length) lad = [[tp, 100]];
    return '#plan=' + encodeURIComponent(JSON.stringify({ c: o.c, s: o.s, e: e, sl: sl, tp: tp, lad: lad }));
  };
  return L;
});
