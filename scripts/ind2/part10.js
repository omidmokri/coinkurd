/* batch 10: classic momentum oscillators; each written from its author's published method (no code copied) */
var B10 = {
  /* highest / lowest of the last n values; NaN unless all n are defined */
  hi: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = -Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v > m) m = v; } if (g) o[i] = m; } return o; },
  lo: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v < m) m = v; } if (g) o[i] = m; } return o; },
  /* raw stochastic 0..100 of x inside the n-bar range of h/l; a flat range keeps the previous value (50 before any) */
  stoch: function (x, h, l, n) {
    var hh = B10.hi(h, n), ll = B10.lo(l, n), o = arr(x.length), p = N;
    for (var i = 0; i < x.length; i++) {
      if (!ok(x[i]) || !ok(hh[i]) || !ok(ll[i])) continue;
      p = hh[i] > ll[i] ? 100 * (x[i] - ll[i]) / (hh[i] - ll[i]) : (ok(p) ? p : 50); o[i] = p;
    }
    return o;
  },
  /* linear-interpolation percentile (p in 0..100) of a sorted array */
  pct: function (s, p) { var m = s.length, pos = p / 100 * (m - 1), f = Math.floor(pos); return f + 1 < m ? s[f] + (pos - f) * (s[f + 1] - s[f]) : s[m - 1]; },
  ema3: function (L, x, a, b, c) { return L.ema(L.ema(L.ema(x, a), b), c); }
};

X2('dssbress', { pane: true, p: { len: 13, sm: 8 }, b: { len: [2, 200], sm: [1, 100] }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var s1 = L.ema(B10.stoch(C.c, C.h, C.l, q.len), q.sm);
  return { v: L.ema(B10.stoch(s1, s1, s1, q.len), q.sm) };
});

X2('dssblau', { pane: true, p: { len: 5, e1: 20, e2: 5, sig: 5 }, b: { len: [2, 200], e1: [1, 200], e2: [1, 200], sig: [1, 100] }, plots: [['v', 'line', '#a78bfa'], ['sig', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, hh = B10.hi(C.h, q.len), ll = B10.lo(C.l, q.len), a = arr(n), b = arr(n), v = arr(n), i;
  for (i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) { a[i] = C.c[i] - ll[i]; b[i] = hh[i] - ll[i]; }
  var ea = L.ema(L.ema(a, q.e1), q.e2), eb = L.ema(L.ema(b, q.e1), q.e2);
  for (i = 0; i < n; i++) if (ok(ea[i]) && ok(eb[i]) && eb[i] > 0) v[i] = 100 * ea[i] / eb[i];
  return { v: v, sig: L.ema(v, q.sig) };
});

X2('dtiblau', { pane: true, p: { e1: 14, e2: 10, e3: 5, sig: 5 }, b: { e1: [1, 200], e2: [1, 200], e3: [1, 200], sig: [1, 100] }, plots: [['v', 'line', '#22d3ee'], ['sig', 'line', '#fb923c']], levels: [25, 0, -25], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, m = arr(n), a = arr(n), v = arr(n), i;
  for (i = 1; i < n; i++) { m[i] = Math.max(C.h[i] - C.h[i - 1], 0) - Math.max(C.l[i - 1] - C.l[i], 0); a[i] = Math.abs(m[i]); }
  var nu = B10.ema3(L, m, q.e1, q.e2, q.e3), de = B10.ema3(L, a, q.e1, q.e2, q.e3);
  for (i = 0; i < n; i++) if (ok(nu[i]) && ok(de[i]) && de[i] > 0) v[i] = 100 * nu[i] / de[i];
  return { v: v, sig: L.ema(v, q.sig) };
});

X2('rainbosc', { pane: true, p: { len: 2, pd: 10 }, b: { len: [1, 50], pd: [2, 200] }, plots: [['v', 'hist', ''], ['up', 'line', 'rgba(156,163,175,.8)'], ['dn', 'line', 'rgba(156,163,175,.8)']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, ma = [L.sma(C.c, q.len)], k, i;
  for (k = 1; k < 10; k++) ma.push(L.sma(ma[k - 1], q.len));
  var hh = B10.hi(C.c, q.pd), ll = B10.lo(C.c, q.pd), v = arr(n), up = arr(n), dn = arr(n);
  for (i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i]) || !(hh[i] > ll[i]) || !ok(ma[9][i])) continue;
    var s = 0, mx = -Infinity, mn = Infinity;
    for (k = 0; k < 10; k++) { var x = ma[k][i]; s += x; if (x > mx) mx = x; if (x < mn) mn = x; }
    var r = hh[i] - ll[i]; v[i] = 100 * (C.c[i] - s / 10) / r; up[i] = 100 * (mx - mn) / r; dn[i] = -up[i];
  }
  return { v: v, up: up, dn: dn };
});

X2('tdipee', { pane: true, p: { mom: 20, len: 20 }, b: { mom: [1, 250], len: [2, 250] }, plots: [['tdi', 'hist', ''], ['dir', 'line', '#38bdf8']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, m = arr(n), a = arr(n), tdi = arr(n), i;
  for (i = q.mom; i < n; i++) { m[i] = C.c[i] - C.c[i - q.mom]; a[i] = Math.abs(m[i]); }
  var s1 = L.sum(m, q.len), a1 = L.sum(a, q.len), a2 = L.sum(a, 2 * q.len);
  for (i = 0; i < n; i++) if (ok(s1[i]) && ok(a1[i]) && ok(a2[i])) tdi[i] = Math.abs(s1[i]) - (a2[i] - a1[i]);
  return { tdi: tdi, dir: s1 };
});

X2('mpinball', { pane: true, p: { len: 3, roc: 1 }, b: { len: [2, 50], roc: [1, 50] }, plots: [['v', 'line', '#f472b6']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, m = arr(n);
  for (var i = q.roc; i < n; i++) m[i] = C.c[i] - C.c[i - q.roc];
  return { v: L.rsi(m, q.len) };
});

X2('brar', { pane: true, p: { len: 26 }, b: { len: [2, 250] }, plots: [['ar', 'line', '#fbbf24'], ['br', 'line', '#38bdf8']], levels: [150, 100, 50] }, function (C, q, L) {
  var n = C.c.length, a1 = arr(n), a2 = arr(n), b1 = arr(n), b2 = arr(n), ar = arr(n), br = arr(n), i;
  for (i = 0; i < n; i++) {
    a1[i] = C.h[i] - C.o[i]; a2[i] = C.o[i] - C.l[i];
    if (i) { b1[i] = Math.max(0, C.h[i] - C.c[i - 1]); b2[i] = Math.max(0, C.c[i - 1] - C.l[i]); }
  }
  var s1 = L.sum(a1, q.len), s2 = L.sum(a2, q.len), t1 = L.sum(b1, q.len), t2 = L.sum(b2, q.len);
  for (i = 0; i < n; i++) {
    if (ok(s1[i]) && ok(s2[i]) && s2[i] > 0) ar[i] = 100 * s1[i] / s2[i];
    if (ok(t1[i]) && ok(t2[i]) && t2[i] > 0) br[i] = 100 * t1[i] / t2[i];
  }
  return { ar: ar, br: br };
});

X2('crenergy', { pane: true, p: { len: 26, l1: 10, l2: 20, l3: 40, l4: 62 }, b: { len: [2, 250], l1: [1, 250], l2: [1, 250], l3: [1, 250], l4: [1, 250] }, plots: [['cr', 'line', '#e5e7eb'], ['a', 'line', '#fbbf24'], ['b', 'line', '#c084fc'], ['c', 'line', '#34d399'], ['d', 'line', '#38bdf8']], levels: [100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n), cr = arr(n), i;
  for (i = 1; i < n; i++) { var mid = (C.h[i - 1] + C.l[i - 1]) / 2; u[i] = Math.max(0, C.h[i] - mid); d[i] = Math.max(0, mid - C.l[i]); }
  var su = L.sum(u, q.len), sd = L.sum(d, q.len);
  for (i = 0; i < n; i++) if (ok(su[i]) && ok(sd[i]) && sd[i] > 0) cr[i] = 100 * su[i] / sd[i];
  function sh(M) { var s = L.sma(cr, M), k = Math.floor(M / 2.5 + 1), o = arr(n); for (var j = k; j < n; j++) o[j] = s[j - k]; return o; }
  return { cr: cr, a: sh(q.l1), b: sh(q.l2), c: sh(q.l3), d: sh(q.l4) };
});

X2('adtm', { pane: true, p: { len: 23, ma: 8 }, b: { len: [2, 250], ma: [1, 100] }, plots: [['v', 'line', '#22d3ee'], ['ma', 'line', '#fb923c']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, o = C.o, dt = arr(n), db = arr(n), v = arr(n), i;
  for (i = 1; i < n; i++) {
    dt[i] = o[i] <= o[i - 1] ? 0 : Math.max(C.h[i] - o[i], o[i] - o[i - 1]);
    db[i] = o[i] >= o[i - 1] ? 0 : Math.max(o[i] - C.l[i], o[i] - o[i - 1]);
  }
  var st = L.sum(dt, q.len), sb = L.sum(db, q.len);
  for (i = 0; i < n; i++) if (ok(st[i]) && ok(sb[i])) v[i] = st[i] > sb[i] ? (st[i] - sb[i]) / st[i] : st[i] === sb[i] ? 0 : (st[i] - sb[i]) / sb[i];
  return { v: v, ma: L.sma(v, q.ma) };
});

X2('dbcd', { pane: true, p: { len: 5, mom: 16, sm: 17, sig: 5 }, b: { len: [2, 250], mom: [1, 250], sm: [1, 250], sig: [1, 100] }, plots: [['v', 'line', '#a3e635'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, ma = L.sma(C.c, q.len), bi = arr(n), df = arr(n), i;
  for (i = 0; i < n; i++) if (ok(ma[i]) && ma[i] !== 0) bi[i] = 100 * (C.c[i] - ma[i]) / ma[i];
  for (i = q.mom; i < n; i++) if (ok(bi[i]) && ok(bi[i - q.mom])) df[i] = bi[i] - bi[i - q.mom];
  var v = L.rma(df, q.sm);
  return { v: v, sig: L.sma(v, q.sig) };
});

X2('progo', { pane: true, p: { len: 14 }, b: { len: [1, 250] }, plots: [['pro', 'line', '#34d399'], ['pub', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, a = arr(n), b = arr(n);
  for (var i = 0; i < n; i++) { a[i] = C.c[i] - C.o[i]; if (i) b[i] = C.o[i] - C.c[i - 1]; }
  return { pro: L.sma(a, q.len), pub: L.sma(b, q.len) };
});

X2('tmomob', { pane: true, p: { len: 14, e1: 5, e2: 3 }, b: { len: [2, 100], e1: [1, 100], e2: [1, 100] }, plots: [['main', 'line', '#34d399'], ['sig', 'line', '#ff5a4d']], levels: [10, 0, -10] }, function (C, q, L) {
  var n = C.c.length, d = arr(n), i, k;
  for (i = q.len - 1; i < n; i++) { var s = 0; for (k = 0; k < q.len; k++) { var x = C.c[i] - C.o[i - k]; s += x > 0 ? 1 : x < 0 ? -1 : 0; } d[i] = s; }
  var main = L.ema(L.ema(d, q.e1), q.e2);
  return { main: main, sig: L.ema(main, q.e2) };
});

X2('rsscopsey', { pane: true, p: { fast: 10, slow: 40, rsi: 5, sm: 5 }, b: { fast: [1, 250], slow: [2, 500], rsi: [2, 100], sm: [1, 100] }, plots: [['v', 'line', '#facc15']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var sp = L.map2(L.ema(C.c, q.fast), L.ema(C.c, q.slow), function (a, b) { return a - b; });
  return { v: L.sma(L.rsi(sp, q.rsi), q.sm) };
});

X2('cutrsi', { pane: true, p: { len: 14 }, b: { len: [2, 250] }, plots: [['v', 'line', '#c084fc']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) { var ch = C.c[i] - C.c[i - 1]; u[i] = Math.max(ch, 0); d[i] = Math.max(-ch, 0); }
  var su = L.sma(u, q.len), sd = L.sma(d, q.len);
  for (i = 0; i < n; i++) if (ok(su[i]) && ok(sd[i])) o[i] = sd[i] === 0 ? 100 : su[i] === 0 ? 0 : 100 - 100 / (1 + su[i] / sd[i]);
  return { v: o };
});

X2('dzrsi', { pane: true, p: { len: 14, pd: 70, dzp: 20 }, b: { len: [2, 250], pd: [10, 500], dzp: [1, 49] }, plots: [['v', 'line', '#c084fc'], ['up', 'line', '#ff5a4d'], ['mid', 'line', 'rgba(156,163,175,.7)'], ['lo', 'line', '#34d399']], range: [0, 100],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.len), up = arr(n), lo = arr(n), mid = arr(n), buy = arr(n), sell = arr(n), i, k;
  for (i = q.pd - 1; i < n; i++) {
    var w = [], g = true;
    for (k = 0; k < q.pd; k++) { var x = r[i - k]; if (!ok(x)) { g = false; break; } w.push(x); }
    if (!g) continue;
    w.sort(function (a, b) { return a - b; });
    up[i] = B10.pct(w, 100 - q.dzp); lo[i] = B10.pct(w, q.dzp); mid[i] = B10.pct(w, 50);
    if (ok(lo[i - 1])) {
      if (r[i] > lo[i] && r[i - 1] <= lo[i - 1]) buy[i] = 1;
      if (r[i] < up[i] && r[i - 1] >= up[i - 1]) sell[i] = 1;
    }
  }
  return { v: r, up: up, mid: mid, lo: lo, buy: buy, sell: sell };
});
