/* batch 18: complete buy/sell signal systems from published trading rules; each written from its author's published method (no code copied) */
var B18 = {
  SH2: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }],
  SH4: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' },
    { key: 'xl', below: false, color: 'rgba(156,163,175,.9)', text: 'X' }, { key: 'xs', below: true, color: 'rgba(156,163,175,.9)', text: 'X' }],
  xo: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  xu: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; },
  /* position machine: exits of the open position first, then entries (a long entry while short reverses it);
     le/se/lx/sx are arrays of booleans (lx/sx may be null); returns the four mark arrays */
  run: function (n, le, se, lx, sx) {
    var buy = arr(n), sell = arr(n), xl = arr(n), xs = arr(n), pos = 0;
    for (var i = 0; i < n; i++) {
      if (pos === 1 && lx && lx[i]) { xl[i] = 1; pos = 0; } else if (pos === -1 && sx && sx[i]) { xs[i] = 1; pos = 0; }
      var a = !!le[i] && !se[i], b = !!se[i] && !le[i];
      if (a && pos !== 1) { buy[i] = 1; pos = 1; } else if (b && pos !== -1) { sell[i] = 1; pos = -1; }
    }
    return { buy: buy, sell: sell, xl: xl, xs: xs };
  },
  bools: function (n) { var o = new Array(n); for (var i = 0; i < n; i++) o[i] = false; return o; },
  pctb: function (c, n, k) {
    var b = L.bb(c, n, k), o = arr(c.length);
    for (var i = 0; i < c.length; i++) if (ok(b.up[i]) && b.up[i] > b.lo[i]) o[i] = (c[i] - b.lo[i]) / (b.up[i] - b.lo[i]);
    return o;
  },
  ins: function (C, i) { return i > 0 && C.h[i] < C.h[i - 1] && C.l[i] > C.l[i - 1]; },
  /* x shifted forward by k bars (value of bar i - k drawn at bar i) */
  sh: function (x, k) { return L.back(x, k); },
  hl2: function (C) { var o = arr(C.c.length); for (var i = 0; i < o.length; i++) o[i] = (C.h[i] + C.l[i]) / 2; return o; },
  ao: function (C, f, s) { var m = B18.hl2(C); return L.map2(L.sma(m, f), L.sma(m, s), function (a, b) { return a - b; }); },
  /* TradingView-style pivots: strictly beyond the left bars, at least as extreme as the right bars */
  pvH: function (h, p, left, right) { if (p < left || p + right >= h.length) return false; for (var j = 1; j <= left; j++) if (!(h[p] > h[p - j])) return false; for (j = 1; j <= right; j++) if (!(h[p] >= h[p + j])) return false; return true; },
  pvL: function (l, p, left, right) { if (p < left || p + right >= l.length) return false; for (var j = 1; j <= left; j++) if (!(l[p] < l[p - j])) return false; for (j = 1; j <= right; j++) if (!(l[p] <= l[p + j])) return false; return true; },
  /* Ross 1-2-3: armed on a confirmed higher pivot low (point 3), fires when the high passes point 2 */
  r123: function (C, left, right) {
    var n = C.c.length, h = C.h, l = C.l, buy = arr(n), sell = arr(n), lvL = arr(n), lvS = arr(n), pl = -1, ph = -1, aL = N, sL = N, aS = N, sS = N, i, k;
    for (i = 0; i < n; i++) {
      if (ok(aL)) { if (l[i] < sL) aL = N; else if (h[i] > aL) { buy[i] = 1; aL = N; } }
      if (ok(aS)) { if (h[i] > sS) aS = N; else if (l[i] < aS) { sell[i] = 1; aS = N; } }
      var p = i - right;
      if (p >= left && B18.pvL(l, p, left, right)) {
        if (pl >= 0 && p - pl >= 2 && l[p] > l[pl]) {
          var p2 = -Infinity, br = -Infinity; for (k = pl + 1; k < p; k++) if (h[k] > p2) p2 = h[k];
          for (k = p + 1; k <= i; k++) if (h[k] > br) br = h[k];
          if (br <= p2) { aL = p2; sL = l[p]; }
        }
        pl = p;
      }
      if (p >= left && B18.pvH(h, p, left, right)) {
        if (ph >= 0 && p - ph >= 2 && h[p] < h[ph]) {
          var p2s = Infinity, bs = Infinity; for (k = ph + 1; k < p; k++) if (l[k] < p2s) p2s = l[k];
          for (k = p + 1; k <= i; k++) if (l[k] < bs) bs = l[k];
          if (bs >= p2s) { aS = p2s; sS = h[p]; }
        }
        ph = p;
      }
      lvL[i] = aL; lvS[i] = aS;
    }
    return { buy: buy, sell: sell, lvL: lvL, lvS: lvS };
  },
  /* Alligator lines as drawn: SMMA of the median price shifted forward */
  gator: function (C) { var m = B18.hl2(C); return { jaw: L.back(L.rma(m, 13), 8), teeth: L.back(L.rma(m, 8), 5), lips: L.back(L.rma(m, 5), 3) }; },
  tl: function (C, i) { return Math.min(C.l[i], C.c[i - 1]); },
  th: function (C, i) { return Math.max(C.h[i], C.c[i - 1]); },
  /* mean and population deviation of x over the m values ending at i (NaN if any is missing) */
  win: function (x, i, m) {
    if (i - m + 1 < 0) return null; var s = 0, k;
    for (k = 0; k < m; k++) { if (!ok(x[i - k])) return null; s += x[i - k]; }
    var mu = s / m, v = 0, eps = 1e-10 * Math.max(1, Math.abs(mu));
    for (k = 0; k < m; k++) { var d = x[i - k] - mu; if (Math.abs(d) > eps) v += d * d; }
    return { mean: mu, sd: Math.sqrt(v / m) };
  }
};

/* ---------- Larry Connors ---------- */
X2('cdbl7', { p: { len: 200, pd: 7 }, b: { pd: [2, 100] }, plots: [['trend', 'line', '#facc15']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), lo = L.lowest(c, q.pd), hi = L.highest(c, q.pd), le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) {
    var d = ok(lo[i]) && ok(hi[i]);
    le[i] = d && ok(t[i]) && c[i] > t[i] && c[i] <= lo[i]; se[i] = d && ok(t[i]) && c[i] < t[i] && c[i] >= hi[i];
    lx[i] = d && c[i] >= hi[i]; sx[i] = d && c[i] <= lo[i];
  }
  var r = B18.run(n, le, se, lx, sx);
  return { trend: t, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('cpctb', { p: { len: 200, bbl: 5, mult: 1, lo: 0.2, hi: 0.8, days: 3 }, b: { lo: [0, 1, 1], hi: [0, 1, 1], days: [1, 10] }, plots: [['trend', 'line', '#facc15']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), pb = B18.pctb(c, q.bbl, q.mult), le = [], se = [], lx = [], sx = [], i, k;
  for (i = 0; i < n; i++) {
    var a = ok(t[i]) && i >= q.days - 1, b = a;
    for (k = 0; k < q.days && (a || b); k++) { var v = pb[i - k]; if (!ok(v)) { a = b = false; break; } if (!(v < q.lo)) a = false; if (!(v > q.hi)) b = false; }
    le[i] = a && c[i] > t[i]; se[i] = b && c[i] < t[i];
    lx[i] = ok(pb[i]) && pb[i] > q.hi; sx[i] = ok(pb[i]) && pb[i] < q.lo;
  }
  var r = B18.run(n, le, se, lx, sx);
  return { trend: t, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('c3hl', { p: { len: 200, ma: 5, days: 3 }, b: { days: [1, 10] }, plots: [['trend', 'line', '#facc15'], ['x', 'line', '#38bdf8']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), m = L.sma(c, q.ma), le = [], se = [], lx = [], sx = [], i, k;
  for (i = 0; i < n; i++) {
    var d = ok(t[i]) && ok(m[i]) && i >= q.days, a = d, b = d;
    for (k = 0; k < q.days && d; k++) { var j = i - k; if (!(C.h[j] < C.h[j - 1] && C.l[j] < C.l[j - 1])) a = false; if (!(C.h[j] > C.h[j - 1] && C.l[j] > C.l[j - 1])) b = false; }
    le[i] = a && c[i] > t[i] && c[i] < m[i]; se[i] = b && c[i] < t[i] && c[i] > m[i];
    lx[i] = ok(m[i]) && c[i] > m[i]; sx[i] = ok(m[i]) && c[i] < m[i];
  }
  var r = B18.run(n, le, se, lx, sx);
  return { trend: t, x: m, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('ctps', { p: { len: 200, rsi: 2, lo: 25, hi: 75, xhi: 70, xlo: 30 }, b: { lo: [1, 99], hi: [1, 99], xhi: [1, 99], xlo: [1, 99] }, plots: [['trend', 'line', '#facc15']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), r = L.rsi(c, q.rsi), le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) {
    var d = i > 0 && ok(t[i]) && ok(r[i]) && ok(r[i - 1]);
    le[i] = d && c[i] > t[i] && r[i] < q.lo && r[i - 1] < q.lo; se[i] = d && c[i] < t[i] && r[i] > q.hi && r[i - 1] > q.hi;
    lx[i] = ok(r[i]) && r[i] > q.xhi; sx[i] = ok(r[i]) && r[i] < q.xlo;
  }
  var o = B18.run(n, le, se, lx, sx);
  return { trend: t, buy: o.buy, sell: o.sell, xl: o.xl, xs: o.xs };
});
X2('crsi4', { p: { len: 200, rsi: 4, lo: 25, hi: 75, xhi: 55, xlo: 45 }, b: { lo: [1, 99], hi: [1, 99], xhi: [1, 99], xlo: [1, 99] }, plots: [['trend', 'line', '#facc15']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), r = L.rsi(c, q.rsi), le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) {
    var d = ok(t[i]) && ok(r[i]);
    le[i] = d && c[i] > t[i] && r[i] < q.lo; se[i] = d && c[i] < t[i] && r[i] > q.hi;
    lx[i] = ok(r[i]) && r[i] > q.xhi; sx[i] = ok(r[i]) && r[i] < q.xlo;
  }
  var o = B18.run(n, le, se, lx, sx);
  return { trend: t, buy: o.buy, sell: o.sell, xl: o.xl, xs: o.xs };
});
X2('cmdu', { p: { len: 200, ma: 5 }, plots: [['trend', 'line', '#facc15'], ['x', 'line', '#38bdf8']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), m = L.sma(c, q.ma), le = [], se = [], lx = [], sx = [], i, k;
  for (i = 0; i < n; i++) {
    var dn = 0, up = 0, d = ok(t[i]) && ok(m[i]) && i >= 5;
    if (d) for (k = 0; k < 5; k++) { if (c[i - k] < c[i - k - 1]) dn++; else if (c[i - k] > c[i - k - 1]) up++; }
    le[i] = d && c[i] > t[i] && c[i] < m[i] && dn >= 4; se[i] = d && c[i] < t[i] && c[i] > m[i] && up >= 4;
    lx[i] = ok(m[i]) && c[i] > m[i]; sx[i] = ok(m[i]) && c[i] < m[i];
  }
  var r = B18.run(n, le, se, lx, sx);
  return { trend: t, x: m, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('cr3', { p: { len: 200, rsi: 2, lo: 10, hi: 90, xhi: 70, xlo: 30 }, b: { lo: [1, 99], hi: [1, 99], xhi: [1, 99], xlo: [1, 99] }, plots: [['trend', 'line', '#facc15']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), r = L.rsi(c, q.rsi), le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) {
    var d = i >= 3 && ok(t[i]) && ok(r[i]) && ok(r[i - 1]) && ok(r[i - 2]) && ok(r[i - 3]);
    le[i] = d && c[i] > t[i] && r[i] < r[i - 1] && r[i - 1] < r[i - 2] && r[i - 2] < r[i - 3] && r[i - 2] < 60 && r[i] < q.lo;
    se[i] = d && c[i] < t[i] && r[i] > r[i - 1] && r[i - 1] > r[i - 2] && r[i - 2] > r[i - 3] && r[i - 2] > 40 && r[i] > q.hi;
    lx[i] = ok(r[i]) && r[i] > q.xhi; sx[i] = ok(r[i]) && r[i] < q.xlo;
  }
  var o = B18.run(n, le, se, lx, sx);
  return { trend: t, buy: o.buy, sell: o.sell, xl: o.xl, xs: o.xs };
});
X2('ccumrsi', { p: { len: 200, rsi: 2, lo: 35, hi: 165, xhi: 65, xlo: 35 }, b: { lo: [1, 199], hi: [1, 199], xhi: [1, 99], xlo: [1, 99] }, plots: [['trend', 'line', '#facc15']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), r = L.rsi(c, q.rsi), le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) {
    var d = i > 0 && ok(t[i]) && ok(r[i]) && ok(r[i - 1]), cu = d ? r[i] + r[i - 1] : N;
    le[i] = d && c[i] > t[i] && cu < q.lo; se[i] = d && c[i] < t[i] && cu > q.hi;
    lx[i] = ok(r[i]) && r[i] > q.xhi; sx[i] = ok(r[i]) && r[i] < q.xlo;
  }
  var o = B18.run(n, le, se, lx, sx);
  return { trend: t, buy: o.buy, sell: o.sell, xl: o.xl, xs: o.xs };
});

/* ---------- Linda Raschke ---------- */
X2('holyg', { p: { len: 14, ema: 20, adxth: 30 }, b: { adxth: [1, 99] }, plots: [['ema', 'line', '#facc15']], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len), e = L.ema(C.c, q.ema), buy = arr(n), sell = arr(n), sl = false, ss = false;
  for (var i = 0; i < n; i++) {
    if (sl && C.h[i] > C.h[i - 1]) buy[i] = 1;
    if (ss && C.l[i] < C.l[i - 1]) sell[i] = 1;
    var d = ok(a.adx[i]) && ok(e[i]) && a.adx[i] > q.adxth;
    sl = d && a.pdi[i] > a.mdi[i] && C.l[i] <= e[i]; ss = d && a.mdi[i] > a.pdi[i] && C.h[i] >= e[i];
  }
  return { ema: e, buy: buy, sell: sell };
});
X2('tsoup', { p: { len: 20, tsgap: 4 }, b: { tsgap: [1, 50] }, plots: [['up', 'line', 'rgba(255,90,77,.6)'], ['lo', 'line', 'rgba(52,211,153,.6)']], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, up = arr(n), lo = arr(n), buy = arr(n), sell = arr(n);
  for (var i = q.len; i < n; i++) {
    var pl = Infinity, jl = -1, ph = -Infinity, jh = -1;
    for (var k = i - q.len; k < i; k++) { if (C.l[k] <= pl) { pl = C.l[k]; jl = k; } if (C.h[k] >= ph) { ph = C.h[k]; jh = k; } }
    up[i] = ph; lo[i] = pl;
    if (C.l[i] < pl && i - jl >= q.tsgap && C.c[i] > pl) buy[i] = 1;
    if (C.h[i] > ph && i - jh >= q.tsgap && C.c[i] < ph) sell[i] = 1;
  }
  return { up: up, lo: lo, buy: buy, sell: sell };
});
X2('tsoup1', { p: { len: 20, tsgap: 3 }, b: { tsgap: [1, 50] }, plots: [['up', 'line', 'rgba(255,90,77,.6)'], ['lo', 'line', 'rgba(52,211,153,.6)']], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, up = arr(n), lo = arr(n), buy = arr(n), sell = arr(n), bl = N, bh = N;
  for (var i = q.len; i < n; i++) {
    if (ok(bl) && C.h[i] >= bl) buy[i] = 1;
    if (ok(bh) && C.l[i] <= bh) sell[i] = 1;
    var pl = Infinity, jl = -1, ph = -Infinity, jh = -1;
    for (var k = i - q.len; k < i; k++) { if (C.l[k] <= pl) { pl = C.l[k]; jl = k; } if (C.h[k] >= ph) { ph = C.h[k]; jh = k; } }
    up[i] = ph; lo[i] = pl;
    bl = C.l[i] < pl && i - jl >= q.tsgap && C.c[i] <= pl ? pl : N;
    bh = C.h[i] > ph && i - jh >= q.tsgap && C.c[i] >= ph ? ph : N;
  }
  return { up: up, lo: lo, buy: buy, sell: sell };
});
X2('r8020', { p: { pct: 20 }, b: { pct: [1, 49] }, plots: [], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, buy = arr(n), sell = arr(n), f = q.pct / 100;
  for (var i = 1; i < n; i++) {
    var s = i - 1, R = C.h[s] - C.l[s]; if (!(R > 0)) continue;
    if (C.o[s] >= C.l[s] + (1 - f) * R && C.c[s] <= C.l[s] + f * R && C.l[i] < C.l[s] && C.c[i] > C.l[s]) buy[i] = 1;
    if (C.o[s] <= C.l[s] + f * R && C.c[s] >= C.l[s] + (1 - f) * R && C.h[i] > C.h[s] && C.c[i] < C.h[s]) sell[i] = 1;
  }
  return { buy: buy, sell: sell };
});
X2('ranti', { pane: true, p: { len: 7, d: 10 }, plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), K = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) if (ok(hh[i]) && hh[i] > ll[i]) K[i] = 100 * (C.c[i] - ll[i]) / (hh[i] - ll[i]);
  var D = L.sma(K, q.d);
  for (i = 2; i < n; i++) {
    if (!ok(D[i]) || !ok(D[i - 1]) || !ok(D[i - 2]) || !ok(K[i]) || !ok(K[i - 1]) || !ok(K[i - 2])) continue;
    if (D[i] > D[i - 1] && D[i - 1] > D[i - 2] && K[i - 1] < K[i - 2] && K[i] > K[i - 1]) buy[i] = 1;
    if (D[i] < D[i - 1] && D[i - 1] < D[i - 2] && K[i - 1] > K[i - 2] && K[i] < K[i - 1]) sell[i] = 1;
  }
  return { k: K, d: D, buy: buy, sell: sell };
});
X2('boomer', { p: { len: 14, adxth: 30 }, b: { adxth: [1, 99] }, plots: [], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len), buy = arr(n), sell = arr(n);
  for (var i = 4; i < n; i++) {
    var s = i - 1; if (!B18.ins(C, s) || !B18.ins(C, s - 1) || !ok(a.adx[s]) || !(a.adx[s] > q.adxth)) continue;
    if (a.pdi[s] > a.mdi[s] && C.h[i] > C.h[s - 1]) buy[i] = 1;
    if (a.mdi[s] > a.pdi[s] && C.l[i] < C.l[s - 1]) sell[i] = 1;
  }
  return { buy: buy, sell: sell };
});

/* ---------- Toby Crabel, Larry Williams, R-Breaker ---------- */
X2('crabstr', { p: { len: 10 }, plots: [['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, m = arr(n), up = arr(n), lo = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) m[i] = Math.min(C.h[i] - C.o[i], C.o[i] - C.l[i]);
  var st = L.sma(m, q.len);
  for (i = 1; i < n; i++) {
    if (!ok(st[i - 1])) continue;
    up[i] = C.o[i] + st[i - 1]; lo[i] = C.o[i] - st[i - 1];
    var a = C.h[i] >= up[i], b = C.l[i] <= lo[i];
    if (a && !b) buy[i] = 1; if (b && !a) sell[i] = 1;
  }
  return { up: up, lo: lo, buy: buy, sell: sell };
});
X2('wvbo', { p: { mult: 0.5 }, b: { mult: [0.05, 5, 1] }, plots: [['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, up = arr(n), lo = arr(n), buy = arr(n), sell = arr(n);
  for (var i = 1; i < n; i++) {
    var r = C.h[i - 1] - C.l[i - 1]; up[i] = C.o[i] + q.mult * r; lo[i] = C.o[i] - q.mult * r;
    var a = C.h[i] >= up[i], b = C.l[i] <= lo[i];
    if (a && !b) buy[i] = 1; if (b && !a) sell[i] = 1;
  }
  return { up: up, lo: lo, buy: buy, sell: sell };
});
X2('rbreak', { p: {}, plots: [['bbk', 'step', '#34d399'], ['sse', 'step', 'rgba(255,90,77,.55)'], ['sen', 'step', '#fb923c'], ['ben', 'step', '#38bdf8'], ['bse', 'step', 'rgba(52,211,153,.55)'], ['sbk', 'step', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }, { key: 'rbuy', below: true, color: '#38bdf8', text: 'R' }, { key: 'rsell', below: false, color: '#fb923c', text: 'R' }] }, function (C, q, L) {
  var n = C.c.length, intra = L.barSec(C.t) < 86400, K = ['bbk', 'sse', 'sen', 'ben', 'bse', 'sbk'], o = {}, i, k;
  K.forEach(function (x) { o[x] = arr(n); });
  o.buy = arr(n); o.sell = arr(n); o.rbuy = arr(n); o.rsell = arr(n);
  var pH = N, pL = N, pC = N, cH = N, cL = N, day = null, dH = N, dL = N;
  for (i = 0; i < n; i++) {
    if (intra) {
      var d = Math.floor(C.t[i] / 86400);
      if (d !== day) { if (day !== null) { pH = cH; pL = cL; pC = C.c[i - 1]; } day = d; cH = C.h[i]; cL = C.l[i]; }
      else { cH = Math.max(cH, C.h[i]); cL = Math.min(cL, C.l[i]); }
      dH = cH; dL = cL;
    } else { if (i > 0) { pH = C.h[i - 1]; pL = C.l[i - 1]; pC = C.c[i - 1]; } dH = C.h[i]; dL = C.l[i]; }
    if (!ok(pH)) continue;
    var P = (pH + pL + pC) / 3, R = pH - pL;
    o.bbk[i] = pH + 2 * (P - pL); o.sse[i] = P + R; o.sen[i] = 2 * P - pL; o.ben[i] = 2 * P - pH; o.bse[i] = P - R; o.sbk[i] = pL - 2 * (pH - P);
    for (k = 0; k < 6; k++) if (!(o[K[k]][i] > 0)) o[K[k]][i] = N;            /* a level at or below zero is not a price */
    var c = C.c[i], cp = i > 0 ? C.c[i - 1] : N;
    var was = function (key, above) { var v = o[key][i - 1]; return i > 0 && ok(v) && (above ? cp > v : cp < v); };
    if (c > o.bbk[i] && !was('bbk', true)) o.buy[i] = 1;
    if (c < o.sbk[i] && !was('sbk', false)) o.sell[i] = 1;
    if (dL < o.bse[i] && c > o.ben[i] && !was('ben', true)) o.rbuy[i] = 1;
    if (dH > o.sse[i] && c < o.sen[i] && !was('sen', false)) o.rsell[i] = 1;
  }
  return o;
});

/* ---------- John Bollinger, R. C. Allen, Alexander Elder ---------- */
X2('bbsqbo', { p: { len: 20, mult: 2, sqlb: 125 }, b: { sqlb: [5, 1000] }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), bw = arr(n), buy = arr(n), sell = arr(n), armed = false, i, k;
  for (i = 0; i < n; i++) if (ok(b.mid[i]) && b.mid[i] > 0) bw[i] = (b.up[i] - b.lo[i]) / b.mid[i];
  for (i = 0; i < n; i++) {
    if (!ok(bw[i])) continue;
    if (i >= q.sqlb - 1 && ok(bw[i - q.sqlb + 1])) { var lo = Infinity; for (k = 0; k < q.sqlb; k++) if (bw[i - k] < lo) lo = bw[i - k]; if (bw[i] <= lo) armed = true; }
    if (armed) { if (C.c[i] > b.up[i]) { buy[i] = 1; armed = false; } else if (C.c[i] < b.lo[i]) { sell[i] = 1; armed = false; } }
  }
  return { up: b.up, mid: b.mid, lo: b.lo, buy: buy, sell: sell };
});
X2('bbm2', { p: { len: 20, mult: 2, mfil: 10 }, b: { mfil: [2, 200] }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), pb = B18.pctb(C.c, q.len, q.mult), mf = L.mfi(C.h, C.l, C.c, C.v, q.mfil), le = [], se = [];
  for (var i = 0; i < n; i++) { var d = ok(pb[i]) && ok(mf[i]); le[i] = d && pb[i] > 0.8 && mf[i] > 80; se[i] = d && pb[i] < 0.2 && mf[i] < 20; }
  var r = B18.run(n, le, se, null, null);
  return { up: b.up, mid: b.mid, lo: b.lo, buy: r.buy, sell: r.sell };
});
X2('triscr', { p: { ema: 65, len: 2 }, b: { ema: [2, 500] }, plots: [['tide', 'line', '#facc15']], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.ema), fr = arr(n), buy = arr(n), sell = arr(n), sl = false, ss = false, i;
  for (i = 1; i < n; i++) fr[i] = (C.c[i] - C.c[i - 1]) * C.v[i];
  var f = L.ema(fr, q.len);
  for (i = 1; i < n; i++) {
    if (sl && C.h[i] > C.h[i - 1]) buy[i] = 1;
    if (ss && C.l[i] < C.l[i - 1]) sell[i] = 1;
    var d = ok(e[i]) && ok(e[i - 1]) && ok(f[i]);
    sl = d && e[i] > e[i - 1] && f[i] < 0; ss = d && e[i] < e[i - 1] && f[i] > 0;
  }
  return { tide: e, buy: buy, sell: sell };
});

/* ---------- oscillator systems ---------- */
X2('stpop', { pane: true, p: { len: 14, k: 3, lo: 20, hi: 80 }, b: { lo: [1, 99], hi: [1, 99] }, plots: [['k', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, K = L.stoch(C.h, C.l, C.c, q.len, q.k, 1).k, le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) {
    var d = i > 0 && ok(K[i]) && ok(K[i - 1]);
    le[i] = d && K[i] > q.hi && K[i - 1] <= q.hi; se[i] = d && K[i] < q.lo && K[i - 1] >= q.lo;
    lx[i] = ok(K[i]) && K[i] < q.hi; sx[i] = ok(K[i]) && K[i] > q.lo;
  }
  var r = B18.run(n, le, se, lx, sx);
  return { k: K, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('rsixs', { pane: true, p: { rsi: 14, lo: 30, hi: 70 }, b: { lo: [1, 99], hi: [1, 99] }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), le = [], se = [];
  for (var i = 0; i < n; i++) { var d = i > 0 && ok(r[i]) && ok(r[i - 1]); le[i] = d && r[i] > q.lo && r[i - 1] <= q.lo; se[i] = d && r[i] < q.hi && r[i - 1] >= q.hi; }
  var o = B18.run(n, le, se, null, null);
  return { v: r, buy: o.buy, sell: o.sell };
});
X2('ccilam', { pane: true, p: { len: 20, hi: 100 }, b: { hi: [1, 400] }, plots: [['v', 'line', '#22d3ee']], levels: [100, 0, -100], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, v = L.cci(C.h, C.l, C.c, q.len), le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) {
    var d = i > 0 && ok(v[i]) && ok(v[i - 1]);
    le[i] = d && v[i] > q.hi && v[i - 1] <= q.hi; se[i] = d && v[i] < -q.hi && v[i - 1] >= -q.hi;
    lx[i] = ok(v[i]) && v[i] < q.hi; sx[i] = ok(v[i]) && v[i] > -q.hi;
  }
  var r = B18.run(n, le, se, lx, sx);
  return { v: v, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('dixw', { pane: true, p: { len: 14 }, plots: [['pdi', 'line', '#34d399'], ['mdi', 'line', '#ff5a4d'], ['adx', 'line', '#facc15']], levels: [25], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len), P = a.pdi, M = a.mdi, buy = arr(n), sell = arr(n), eL = N, eS = N;
  for (var i = 0; i < n; i++) {
    if (ok(eL)) { if (ok(P[i]) && P[i] > M[i]) { if (C.h[i] > eL) { buy[i] = 1; eL = N; } } else eL = N; }
    if (ok(eS)) { if (ok(P[i]) && M[i] > P[i]) { if (C.l[i] < eS) { sell[i] = 1; eS = N; } } else eS = N; }
    if (B18.xo(P, M, i)) eL = C.h[i];
    if (B18.xo(M, P, i)) eS = C.l[i];
  }
  return { pdi: P, mdi: M, adx: a.adx, buy: buy, sell: sell };
});
X2('vtxsys', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['vp', 'line', '#34d399'], ['vm', 'line', '#ff5a4d']], levels: [1], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, a = arr(n), b = arr(n), t = L.tr(C.h, C.l, C.c), i;
  for (i = 1; i < n; i++) { a[i] = Math.abs(C.h[i] - C.l[i - 1]); b[i] = Math.abs(C.l[i] - C.h[i - 1]); }
  t[0] = N;
  var sa = L.sum(a, q.len), sb = L.sum(b, q.len), st = L.sum(t, q.len), P = arr(n), M = arr(n), buy = arr(n), sell = arr(n), eL = N, eS = N;
  for (i = 0; i < n; i++) if (ok(st[i]) && st[i] > 0) { P[i] = sa[i] / st[i]; M[i] = sb[i] / st[i]; }
  for (i = 0; i < n; i++) {
    if (ok(eL)) { if (ok(P[i]) && P[i] > M[i]) { if (C.h[i] > eL) { buy[i] = 1; eL = N; } } else eL = N; }
    if (ok(eS)) { if (ok(P[i]) && M[i] > P[i]) { if (C.l[i] < eS) { sell[i] = 1; eS = N; } } else eS = N; }
    if (B18.xo(P, M, i)) eL = C.h[i];
    if (B18.xo(M, P, i)) eS = C.l[i];
  }
  return { vp: P, vm: M, buy: buy, sell: sell };
});
X2('rsifs', { pane: true, p: { rsi: 14, lo: 30, hi: 70 }, b: { lo: [1, 99], hi: [1, 99] }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), buy = arr(n), sell = arr(n), sb = 0, B = N, ss = 0, S = N;
  for (var i = 1; i < n; i++) {
    var x = r[i], xp = r[i - 1]; if (!ok(x)) continue;
    if (sb === 0) { if (x < q.lo) sb = 1; }
    else if (sb === 1) { if (x >= q.lo) { sb = 2; B = x; } }
    else if (sb === 2) { if (x < q.lo) sb = 1; else if (x > B) B = x; else if (x < xp) sb = 3; }
    else if (x < q.lo) sb = 1; else if (x > B) { buy[i] = 1; sb = 0; }
    if (ss === 0) { if (x > q.hi) ss = 1; }
    else if (ss === 1) { if (x <= q.hi) { ss = 2; S = x; } }
    else if (ss === 2) { if (x > q.hi) ss = 1; else if (x < S) S = x; else if (x > xp) ss = 3; }
    else if (x > q.hi) ss = 1; else if (x < S) { sell[i] = 1; ss = 0; }
  }
  return { v: r, buy: buy, sell: sell };
});
X2('coppbuy', { pane: true, p: { wma: 10, long: 14, short: 11 }, plots: [['v', 'line', '#38bdf8']], levels: [0], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, a = L.roc(C.c, q.long), b = L.roc(C.c, q.short), v = L.wma(L.map2(a, b, function (x, y) { return x + y; }), q.wma), buy = arr(n);
  for (var i = 2; i < n; i++) if (ok(v[i]) && ok(v[i - 1]) && ok(v[i - 2]) && v[i - 1] < 0 && v[i] > v[i - 1] && v[i - 1] <= v[i - 2]) buy[i] = 1;
  return { v: v, buy: buy };
});

/* ---------- Ichimoku, Joe Ross ---------- */
X2('kumobo', { p: { conv: 9, base: 26, span: 52 }, plots: [['top', 'line', 'rgba(52,211,153,.7)'], ['bot', 'line', 'rgba(255,90,77,.7)']], band: ['top', 'bot', 'rgba(167,139,250,.10)'], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, ic = L.ichimoku(C.h, C.l, C.c, q.conv, q.base, q.span), A = L.back(ic.spanA, 25), Bs = L.back(ic.spanB, 25), top = arr(n), bot = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) if (ok(A[i]) && ok(Bs[i])) { top[i] = Math.max(A[i], Bs[i]); bot[i] = Math.min(A[i], Bs[i]); }
  for (i = 1; i < n; i++) {
    if (!ok(top[i]) || !ok(top[i - 1])) continue;
    if (C.c[i] > top[i] && C.c[i - 1] <= top[i - 1]) buy[i] = 1;
    if (C.c[i] < bot[i] && C.c[i - 1] >= bot[i - 1]) sell[i] = 1;
  }
  return { top: top, bot: bot, buy: buy, sell: sell };
});
X2('r123', { sparse: true, p: { left: 3, right: 3 }, plots: [['lvl', 'dots', '#34d399'], ['lvs', 'dots', '#ff5a4d']], shapes: B18.SH2 }, function (C, q) {
  var r = B18.r123(C, q.left, q.right);
  return { lvl: r.lvL, lvs: r.lvS, buy: r.buy, sell: r.sell };
});
X2('rhook', { sparse: true, p: { left: 3, right: 3 }, plots: [['hk', 'dots', '#facc15']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'H' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'H' }] }, function (C, q) {
  var n = C.c.length, r = B18.r123(C, q.left, q.right), buy = arr(n), sell = arr(n), hk = arr(n), tr = 0, ex = N, hook = N;
  for (var i = 0; i < n; i++) {
    if (r.buy[i] === 1) { tr = 1; ex = C.h[i]; hook = N; }
    else if (r.sell[i] === 1) { tr = -1; ex = C.l[i]; hook = N; }
    else if (tr === 1) {
      if (ok(hook)) { if (C.h[i] > hook) { buy[i] = 1; hook = N; ex = C.h[i]; } }
      else if (C.h[i] > ex) ex = C.h[i]; else hook = ex;
    } else if (tr === -1) {
      if (ok(hook)) { if (C.l[i] < hook) { sell[i] = 1; hook = N; ex = C.l[i]; } }
      else if (C.l[i] < ex) ex = C.l[i]; else hook = ex;
    }
    hk[i] = hook;
  }
  return { hk: hk, buy: buy, sell: sell };
});

/* ---------- Bill Williams ---------- */
X2('bwfrac', { sparse: true, p: {}, plots: [['teeth', 'line', '#ff5a4d'], ['fu', 'dots', '#34d399'], ['fd', 'dots', '#fb923c']], shapes: B18.SH2 }, function (C) {
  var n = C.c.length, g = B18.gator(C), T = g.teeth, h = C.h, l = C.l, fu = arr(n), fd = arr(n), buy = arr(n), sell = arr(n), U = N, D = N;
  for (var i = 0; i < n; i++) {
    if (ok(U) && h[i] > U) { buy[i] = 1; U = N; }
    if (ok(D) && l[i] < D) { sell[i] = 1; D = N; }
    var j = i - 2;
    if (j >= 2) {
      if (h[j] > h[j - 1] && h[j] > h[j - 2] && h[j] > h[j + 1] && h[j] > h[j + 2] && ok(T[j]) && h[j] > T[j]) U = h[j];
      if (l[j] < l[j - 1] && l[j] < l[j - 2] && l[j] < l[j + 1] && l[j] < l[j + 2] && ok(T[j]) && l[j] < T[j]) D = l[j];
    }
    fu[i] = U; fd[i] = D;
  }
  return { teeth: T, fu: fu, fd: fd, buy: buy, sell: sell };
});
X2('aosig', { pane: true, p: { fast: 5, slow: 34 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price',
  shapes: [{ key: 'zb', below: true, color: '#34d399', text: 'Z' }, { key: 'zs', below: false, color: '#ff5a4d', text: 'Z' }, { key: 'sb', below: true, color: '#22d3ee', text: 'SC' },
    { key: 'ss', below: false, color: '#fb923c', text: 'SC' }, { key: 'tb', below: true, color: '#a3e635', text: 'TP' }, { key: 'ts', below: false, color: '#f472b6', text: 'TP' }] }, function (C, q) {
  var n = C.c.length, a = B18.ao(C, q.fast, q.slow), o = { v: a, zb: arr(n), zs: arr(n), sb: arr(n), ss: arr(n), tb: arr(n), ts: arr(n) }, T1 = N, P1 = N;
  for (var i = 2; i < n; i++) {
    var x = a[i], y = a[i - 1], z = a[i - 2];
    if (!ok(x) || !ok(y)) { T1 = N; P1 = N; continue; }
    if (x > 0 && y <= 0) o.zb[i] = 1; if (x < 0 && y >= 0) o.zs[i] = 1;
    if (ok(z) && x > 0 && y > 0 && z > 0 && y < z && x > y) o.sb[i] = 1;
    if (ok(z) && x < 0 && y < 0 && z < 0 && y > z && x < y) o.ss[i] = 1;
    if (x >= 0) T1 = N; if (x <= 0) P1 = N;
    if (ok(z) && x < 0 && y < 0 && y < z && x > y) { if (ok(T1) && y > T1) o.tb[i] = 1; T1 = y; }
    if (ok(z) && x > 0 && y > 0 && y > z && x < y) { if (ok(P1) && y < P1) o.ts[i] = 1; P1 = y; }
  }
  return o;
});
X2('acsig', { pane: true, p: { fast: 5, slow: 34, sm: 5 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price', shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, a = B18.ao(C, q.fast, q.slow), s = L.sma(a, q.sm), ac = L.map2(a, s, function (x, y) { return x - y; }), buy = arr(n), sell = arr(n), g = 0, r = 0, fg = false, fr = false;
  for (var i = 1; i < n; i++) {
    if (!ok(ac[i]) || !ok(ac[i - 1])) { g = r = 0; fg = fr = false; continue; }
    if (ac[i] > ac[i - 1]) { g++; r = 0; fr = false; } else if (ac[i] < ac[i - 1]) { r++; g = 0; fg = false; } else { g = r = 0; fg = fr = false; }
    if (g && !fg && ((g >= 2 && ac[i] > 0 && ac[i - 1] > 0) || g >= 3)) { buy[i] = 1; fg = true; }
    if (r && !fr && ((r >= 2 && ac[i] < 0 && ac[i - 1] < 0) || r >= 3)) { sell[i] = 1; fr = true; }
  }
  return { v: ac, buy: buy, sell: sell };
});


/* ---------- breakout systems (Fitschen, Pruitt) ---------- */
X2('aberr', { p: { len: 35, mult: 2 }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), le = [], se = [], lx = [], sx = [];
  for (var i = 0; i < n; i++) { var d = ok(b.mid[i]), c = C.c[i]; le[i] = d && c > b.up[i]; se[i] = d && c < b.lo[i]; lx[i] = d && c < b.mid[i]; sx[i] = d && c > b.mid[i]; }
  var r = B18.run(n, le, se, lx, sx);
  return { up: b.up, mid: b.mid, lo: b.lo, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('dynbo', { p: { dvlen: 30, tmin: 20, tmax: 60, mult: 2 }, b: { tmin: [2, 400], tmax: [2, 400] }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, hv = L.stdev(c, q.dvlen), lo0 = Math.min(q.tmin, q.tmax), hi0 = Math.max(q.tmin, q.tmax), lb = q.tmin;
  var up = arr(n), mid = arr(n), dn = arr(n), bp = arr(n), sp = arr(n), le = [], se = [], lx = [], sx = [], i, k;
  for (i = 0; i < n; i++) {
    if (i > 0 && ok(hv[i]) && ok(hv[i - 1]) && hv[i] > 0) { lb = lb * (1 + (hv[i] - hv[i - 1]) / hv[i]); lb = Math.max(lo0, Math.min(hi0, lb)); }
    if (!ok(hv[i])) continue;
    var m = Math.round(lb), w = B18.win(c, i, m); if (!w) continue;
    mid[i] = w.mean; up[i] = w.mean + q.mult * w.sd; dn[i] = w.mean - q.mult * w.sd;
    var a = -Infinity, b = Infinity; for (k = 0; k < m; k++) { if (C.h[i - k] > a) a = C.h[i - k]; if (C.l[i - k] < b) b = C.l[i - k]; }
    bp[i] = a; sp[i] = b;
  }
  for (i = 0; i < n; i++) {
    var p = i - 1, d = p >= 0 && ok(mid[p]);
    le[i] = d && c[p] > up[p] && C.h[i] >= bp[p]; se[i] = d && c[p] < dn[p] && C.l[i] <= sp[p];
    lx[i] = d && C.l[i] <= mid[p]; sx[i] = d && C.h[i] >= mid[p];
  }
  var r = B18.run(n, le, se, lx, sx);
  return { up: up, mid: mid, lo: dn, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});
X2('bbandit', { sparse: true, p: { len: 50, mult: 1, roc: 30, liqmin: 10 }, b: { liqmin: [2, 400] }, plots: [['up', 'line', '#60a5fa'], ['lo', 'line', '#60a5fa'], ['liq', 'dots', '#f59e0b']], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, c = C.c, b = L.bb(c, q.len, q.mult), liq = arr(n), buy = arr(n), sell = arr(n), xl = arr(n), xs = arr(n);
  var pos = 0, ld = q.len, oL = N, oS = N, mn = Math.min(q.liqmin, q.len);
  for (var i = 1; i < n; i++) {
    if (pos === 1 && ok(oL) && C.l[i] <= oL) { xl[i] = 1; pos = 0; } else if (pos === -1 && ok(oS) && C.h[i] >= oS) { xs[i] = 1; pos = 0; }
    var p = i - 1, rc = p >= q.roc ? c[p] - c[p - q.roc] : N, d = ok(b.up[p]) && ok(rc);
    var a = d && pos !== 1 && rc > 0 && C.h[i] >= b.up[p], s = d && pos !== -1 && rc < 0 && C.l[i] <= b.lo[p];
    if (a) { buy[i] = 1; pos = 1; } else if (s) { sell[i] = 1; pos = -1; }
    ld = pos === 0 ? q.len : Math.max(ld - 1, mn);
    oL = N; oS = N;
    if (pos !== 0 && ok(b.up[i])) {
      var w = B18.win(c, i, ld);
      if (w) { liq[i] = w.mean; if (pos === 1 && w.mean < b.up[i]) oL = w.mean; if (pos === -1 && w.mean > b.lo[i]) oS = w.mean; }
    }
  }
  return { up: b.up, lo: b.lo, liq: liq, buy: buy, sell: sell, xl: xl, xs: xs };
});
X2('kingk', { p: { len: 40, mult: 1 }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'], shapes: B18.SH4 }, function (C, q, L) {
  var n = C.c.length, tp = arr(n), i;
  for (i = 0; i < n; i++) tp[i] = (C.h[i] + C.l[i] + C.c[i]) / 3;
  var m = L.sma(tp, q.len), at = L.sma(L.tr(C.h, C.l, C.c), q.len), up = arr(n), lo = arr(n), le = [], se = [], lx = [], sx = [];
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(at[i])) { up[i] = m[i] + q.mult * at[i]; lo[i] = m[i] - q.mult * at[i]; }
  for (i = 0; i < n; i++) {
    var p = i - 1, d = p >= 1 && ok(up[p]) && ok(m[p - 1]);
    le[i] = d && m[p] > m[p - 1] && C.h[i] >= up[p]; se[i] = d && m[p] < m[p - 1] && C.l[i] <= lo[p];
    lx[i] = p >= 0 && ok(m[p]) && C.l[i] <= m[p]; sx[i] = p >= 0 && ok(m[p]) && C.h[i] >= m[p];
  }
  var r = B18.run(n, le, se, lx, sx);
  return { up: up, mid: m, lo: lo, buy: r.buy, sell: r.sell, xl: r.xl, xs: r.xs };
});

/* ---------- trend templates and timing rules ---------- */
X2('minerv', { p: { l1: 50, l2: 150, l3: 200, pd: 252 }, b: { pd: [10, 1000] }, plots: [['a', 'line', '#facc15'], ['b', 'line', '#38bdf8'], ['c', 'line', '#a78bfa']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'TT' }, { key: 'xl', below: false, color: 'rgba(156,163,175,.9)', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = L.sma(c, q.l1), b = L.sma(c, q.l2), s = L.sma(c, q.l3), hh = L.highest(C.h, q.pd), ll = L.lowest(C.l, q.pd), le = [], lx = [], se = [];
  for (var i = 0; i < n; i++) {
    var d = i >= 21 && ok(a[i]) && ok(b[i]) && ok(s[i]) && ok(s[i - 21]) && ok(hh[i]) && ok(ll[i]);
    var t = d && c[i] > b[i] && c[i] > s[i] && b[i] > s[i] && s[i] > s[i - 21] && a[i] > b[i] && a[i] > s[i] && c[i] > a[i] && c[i] >= 1.3 * ll[i] && c[i] >= 0.75 * hh[i];
    le[i] = t; lx[i] = d && !t; se[i] = false;
  }
  var r = B18.run(n, le, se, lx, null);
  return { a: a, b: b, c: s, buy: r.buy, xl: r.xl };
});
X2('alexflt', { sparse: true, p: { pct: 5 }, b: { pct: [0.1, 50, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, c = C.c, f = q.pct / 100, up = arr(n), dn = arr(n), buy = arr(n), sell = arr(n), st = 0, hi = c[0], lo = c[0];
  for (var i = 1; i < n; i++) {
    if (st === 1) { hi = Math.max(hi, c[i]); if (c[i] <= hi * (1 - f)) { sell[i] = 1; st = -1; lo = c[i]; } }
    else if (st === -1) { lo = Math.min(lo, c[i]); if (c[i] >= lo * (1 + f)) { buy[i] = 1; st = 1; hi = c[i]; } }
    else { hi = Math.max(hi, c[i]); lo = Math.min(lo, c[i]); if (c[i] >= lo * (1 + f)) { buy[i] = 1; st = 1; hi = c[i]; } else if (c[i] <= hi * (1 - f)) { sell[i] = 1; st = -1; lo = c[i]; } }
    if (st === 1) up[i] = hi * (1 - f); else if (st === -1) dn[i] = lo * (1 + f);
  }
  return { up: up, dn: dn, buy: buy, sell: sell };
});
X2('faber', { sparse: true, p: { months: 10 }, b: { months: [2, 60] }, plots: [['ma', 'step', '#facc15']], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, ma = arr(n), mc = [], cur = N, le = [], se = [], st = -1;
  function mk(t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }
  for (var i = 0; i < n; i++) {
    if (i > 0 && mk(C.t[i]) !== mk(C.t[i - 1])) {
      mc.push(C.c[i - 1]);
      if (mc.length >= q.months) { var s = 0; for (var k = mc.length - q.months; k < mc.length; k++) s += mc[k]; cur = s / q.months; st = C.c[i - 1] > cur ? 1 : 0; }
    }
    ma[i] = cur; le[i] = st === 1; se[i] = st === 0;
  }
  var r = B18.run(n, le, se, null, null);
  return { ma: ma, buy: r.buy, sell: r.sell };
});
X2('pocketp', { p: { pd: 10, len: 50 }, b: { pd: [2, 60] }, plots: [['ma', 'line', '#facc15']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'PP' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, m = L.sma(c, q.len), buy = arr(n);
  for (var i = q.pd + 1; i < n; i++) {
    if (!ok(m[i]) || !(c[i] > c[i - 1]) || !(c[i] > m[i])) continue;
    var mx = 0; for (var k = 1; k <= q.pd; k++) if (c[i - k] < c[i - k - 1] && C.v[i - k] > mx) mx = C.v[i - k];
    if (C.v[i] > mx && C.v[i] > 0) buy[i] = 1;
  }
  return { ma: m, buy: buy };
});

/* ---------- TradingView's built-in strategies ---------- */
X2('tvmom', { p: { mom: 12 }, plots: [], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, c = C.c, le = [], se = [], m0p = N, m1p = N;
  for (var i = 0; i < n; i++) {
    le[i] = false; se[i] = false;
    if (i > 0 && ok(m0p) && ok(m1p)) { le[i] = m0p > 0 && m1p > 0 && C.h[i] > C.h[i - 1]; se[i] = m0p < 0 && m1p < 0 && C.l[i] < C.l[i - 1]; }
    var m0 = i >= q.mom ? c[i] - c[i - q.mom] : N, m1 = i > q.mom ? m0 - (c[i - 1] - c[i - 1 - q.mom]) : N;
    m0p = m0; m1p = m1;
  }
  var r = B18.run(n, le, se, null, null);
  return { buy: r.buy, sell: r.sell };
});
X2('tvconsec', { p: { cup: 3, cdn: 3 }, b: { cup: [1, 20], cdn: [1, 20] }, plots: [], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, c = C.c, le = [], se = [], u = 0, d = 0;
  for (var i = 0; i < n; i++) {
    u = i > 0 && c[i] > c[i - 1] ? u + 1 : 0; d = i > 0 && c[i] < c[i - 1] ? d + 1 : 0;
    le[i] = u >= q.cup; se[i] = d >= q.cdn;
  }
  var r = B18.run(n, le, se, null, null);
  return { buy: r.buy, sell: r.sell };
});
X2('tvvolty', { p: { len: 5, mult: 0.75 }, b: { mult: [0.05, 10, 1] }, plots: [['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, t = L.tr(C.h, C.l, C.c); t[0] = N;
  var a = L.sma(t, q.len), up = arr(n), lo = arr(n), le = [], se = [];
  for (var i = 0; i < n; i++) {
    le[i] = false; se[i] = false; var p = i - 1;
    if (p < q.len || !ok(a[p])) continue;
    up[i] = C.c[p] + a[p] * q.mult; lo[i] = C.c[p] - a[p] * q.mult;
    le[i] = C.h[i] >= up[i]; se[i] = C.l[i] <= lo[i];
  }
  var r = B18.run(n, le, se, null, null);
  return { up: up, lo: lo, buy: r.buy, sell: r.sell };
});

/* ---------- more published rule sets ---------- */
X2('crsistr', { p: { len: 200, rsi: 3, streak: 2, rank: 100, lo: 10, xhi: 70 }, b: { lo: [1, 99], xhi: [1, 99] }, plots: [['trend', 'line', '#facc15']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'xl', below: false, color: 'rgba(156,163,175,.9)', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = L.sma(c, q.len), r1 = L.rsi(c, q.rsi), r2 = L.rsi(L.streak(c), q.streak), r3 = L.prank(L.roc(c, 1), q.rank), le = [], se = [], lx = [];
  for (var i = 0; i < n; i++) {
    var d = ok(r1[i]) && ok(r2[i]) && ok(r3[i]), v = d ? (r1[i] + r2[i] + r3[i]) / 3 : N;
    le[i] = d && ok(t[i]) && c[i] > t[i] && v < q.lo; lx[i] = d && v > q.xhi; se[i] = false;
  }
  var o = B18.run(n, le, se, lx, null);
  return { trend: t, buy: o.buy, xl: o.xl };
});
X2('uosys', { pane: true, p: { fast: 7, mid: 14, slow: 28, left: 5, right: 5, lo: 30, hi: 70 }, b: { lo: [1, 99], hi: [1, 99] }, plots: [['v', 'line', '#22d3ee']], levels: [70, 50, 30], range: [0, 100], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, u = L.uo(C.h, C.l, C.c, q.fast, q.mid, q.slow), buy = arr(n), sell = arr(n), pl = -1, ph = -1, tL = N, cL = N, tS = N, cS = N, i, k;
  for (i = 0; i < n; i++) {
    if (ok(tL)) { if (C.l[i] < cL) tL = N; else if (ok(u[i]) && u[i] > tL) { buy[i] = 1; tL = N; } }
    if (ok(tS)) { if (C.h[i] > cS) tS = N; else if (ok(u[i]) && u[i] < tS) { sell[i] = 1; tS = N; } }
    var p = i - q.right;
    if (p >= q.left && B18.pvL(C.l, p, q.left, q.right)) {
      if (pl >= 0 && ok(u[pl]) && ok(u[p]) && C.l[p] < C.l[pl] && u[p] > u[pl] && u[pl] < q.lo) {
        var m = -Infinity, good = true; for (k = pl + 1; k < p; k++) { if (!ok(u[k])) good = false; else if (u[k] > m) m = u[k]; }
        if (good && p - pl >= 2) { tL = m; cL = C.l[p]; if (ok(u[i]) && u[i] > tL) { buy[i] = 1; tL = N; } }
      }
      pl = p;
    }
    if (p >= q.left && B18.pvH(C.h, p, q.left, q.right)) {
      if (ph >= 0 && ok(u[ph]) && ok(u[p]) && C.h[p] > C.h[ph] && u[p] < u[ph] && u[ph] > q.hi) {
        var mn = Infinity, gd = true; for (k = ph + 1; k < p; k++) { if (!ok(u[k])) gd = false; else if (u[k] < mn) mn = u[k]; }
        if (gd && p - ph >= 2) { tS = mn; cS = C.h[p]; if (ok(u[i]) && u[i] < tS) { sell[i] = 1; tS = N; } }
      }
      ph = p;
    }
  }
  return { v: u, buy: buy, sell: sell };
});
X2('eraysig', { p: { ema: 13 }, plots: [['ema', 'line', '#facc15']], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.ema), buy = arr(n), sell = arr(n), pb = false, ps = false;
  for (var i = 1; i < n; i++) {
    var d = ok(e[i]) && ok(e[i - 1]), bu = C.h[i] - e[i], be = C.l[i] - e[i], bup = C.h[i - 1] - e[i - 1], bep = C.l[i - 1] - e[i - 1];
    var cb = d && e[i] > e[i - 1] && be < 0 && be > bep, cs = d && e[i] < e[i - 1] && bu > 0 && bu < bup;
    if (cb && !pb) buy[i] = 1; if (cs && !ps) sell[i] = 1; pb = cb; ps = cs;
  }
  return { ema: e, buy: buy, sell: sell };
});
X2('ftd', { sparse: true, p: { len: 20, ftdday: 4, pct: 1.5 }, b: { ftdday: [1, 30], pct: [0.1, 20, 1] }, plots: [['bot', 'dots', 'rgba(52,211,153,.7)']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'FTD' }] }, function (C, q, L) {
  var n = C.c.length, ll = L.lowest(C.l, q.len), bot = arr(n), buy = arr(n), b = N, day = 0;
  for (var i = 1; i < n; i++) {
    if (ok(ll[i]) && C.l[i] <= ll[i]) { b = C.l[i]; day = 0; }
    else if (ok(b)) {
      if (C.l[i] < b) { b = C.l[i]; day = 0; }
      else if (day === 0) { if (C.c[i] > C.c[i - 1]) day = 1; }
      else {
        day++;
        if (day >= q.ftdday && C.c[i - 1] > 0 && (C.c[i] / C.c[i - 1] - 1) * 100 >= q.pct && C.v[i] > C.v[i - 1]) { buy[i] = 1; b = N; day = 0; }
      }
    }
    bot[i] = b;
  }
  return { bot: bot, buy: buy };
});
X2('tvmacx', { p: { len: 9, cfb: 1 }, b: { cfb: [1, 20] }, plots: [['ma', 'line', '#facc15']], shapes: B18.SH2 }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), le = [], se = [], bc = 0, sc = 0;
  for (var i = 0; i < n; i++) {
    var d = ok(m[i]); bc = d && C.c[i] > m[i] ? bc + 1 : 0; sc = d && C.c[i] < m[i] ? sc + 1 : 0;
    le[i] = bc === q.cfb; se[i] = sc === q.cfb;
  }
  var r = B18.run(n, le, se, null, null);
  return { ma: m, buy: r.buy, sell: r.sell };
});
X2('pivext', { p: { left: 4, right: 2 }, plots: [], shapes: B18.SH2 }, function (C, q) {
  var n = C.c.length, le = [], se = [];
  for (var i = 0; i < n; i++) { var p = i - q.right; le[i] = p >= q.left && B18.pvL(C.l, p, q.left, q.right); se[i] = p >= q.left && B18.pvH(C.h, p, q.left, q.right); }
  var r = B18.run(n, le, se, null, null);
  return { buy: r.buy, sell: r.sell };
});
