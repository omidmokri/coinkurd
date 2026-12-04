/* batch 12: volatility, bands, channels and envelopes; each written from its author's published method (no code copied) */
var B12 = {
  /* bars per year from the median bar spacing (365 days, crypto trades every day) */
  ann: function (t) { var s = L.barSec(t); return s > 0 ? 365 * 86400 / s : 365; },
  /* log returns ln(c[i]/c[i-1]), NaN on the first bar or a non-positive price */
  lr: function (c) { var n = c.length, r = arr(n); for (var i = 1; i < n; i++) if (c[i] > 0 && c[i - 1] > 0) r[i] = Math.log(c[i] / c[i - 1]); return r; },
  /* annualised percent volatility from a per-bar variance term averaged over len bars */
  ve: function (term, len, t) {
    var m = L.sma(term, len), f = B12.ann(t), o = arr(m.length);
    for (var i = 0; i < o.length; i++) if (ok(m[i])) o[i] = 100 * Math.sqrt(Math.max(0, m[i]) * f);
    return o;
  },
  /* sample standard deviation (n − 1) of the last n values; NaN if any is missing */
  sstd: function (x, n) {
    var o = arr(x.length);
    if (n < 2) return o;
    for (var i = n - 1; i < x.length; i++) {
      var s = 0, g = true, k;
      for (k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } s += v; }
      if (!g) continue;
      var m = s / n, d = 0;
      for (k = 0; k < n; k++) { var e = x[i - k] - m; d += e * e; }
      o[i] = Math.sqrt(d / (n - 1));
    }
    return o;
  },
  /* exponential average with a given alpha, seeded with the first defined value */
  ex: function (x, a) {
    var o = arr(x.length), p = N;
    for (var i = 0; i < x.length; i++) {
      var v = x[i]; if (!ok(v)) continue;
      p = ok(p) ? a * v + (1 - a) * p : v; o[i] = p;
    }
    return o;
  },
  med: function (w) { w.sort(function (a, b) { return a - b; }); var m = w.length >> 1; return w.length % 2 ? w[m] : (w[m - 1] + w[m]) / 2; },
  /* x where x is defined and t (bar index) >= from */
  from: function (x, k) { for (var i = 0; i < Math.min(k, x.length); i++) x[i] = N; return x; }
};

/* ---------------- volatility estimators ---------------- */

X2('rsvol', { pane: true, p: { len: 30 }, b: { len: [2, 500] }, plots: [['v', 'line', '#22d3ee']] }, function (C, q) {
  var n = C.c.length, t = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0 && C.o[i] > 0 && C.c[i] > 0)
    t[i] = Math.log(C.h[i] / C.c[i]) * Math.log(C.h[i] / C.o[i]) + Math.log(C.l[i] / C.c[i]) * Math.log(C.l[i] / C.o[i]);
  return { v: B12.ve(t, q.len, C.t) };
});

X2('gkyzv', { pane: true, p: { len: 30 }, b: { len: [2, 500] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var n = C.c.length, t = arr(n);
  for (var i = 1; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0 && C.o[i] > 0 && C.c[i] > 0 && C.c[i - 1] > 0) {
    var g = Math.log(C.o[i] / C.c[i - 1]), x = Math.log(C.h[i] / C.l[i]), y = Math.log(C.c[i] / C.o[i]);
    t[i] = g * g + 0.5 * x * x - (2 * Math.LN2 - 1) * y * y;
  }
  return { v: B12.ve(t, q.len, C.t) };
});

X2('ewmav', { pane: true, p: { ewlam: 0.94 }, b: { ewlam: [0.5, 0.999, 1] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var n = C.c.length, r = B12.lr(C.c), r2 = arr(n), o = arr(n), f = B12.ann(C.t), i;
  for (i = 0; i < n; i++) if (ok(r[i])) r2[i] = r[i] * r[i];
  var seed = L.sma(r2, 20), s = N;
  for (i = 0; i < n; i++) {
    if (!ok(s)) { if (ok(seed[i])) s = seed[i]; else continue; }
    else if (ok(r2[i])) s = q.ewlam * s + (1 - q.ewlam) * r2[i];
    o[i] = 100 * Math.sqrt(s * f);
  }
  return { v: o };
});

X2('rvbv', { pane: true, p: { len: 30 }, b: { len: [3, 500] }, plots: [['rv', 'line', '#38bdf8'], ['bv', 'line', '#fb923c']] }, function (C, q) {
  var n = C.c.length, r = B12.lr(C.c), r2 = arr(n), ab = arr(n), f = B12.ann(C.t), m = q.len, i;
  for (i = 0; i < n; i++) if (ok(r[i])) { r2[i] = r[i] * r[i]; if (i && ok(r[i - 1])) ab[i] = Math.abs(r[i]) * Math.abs(r[i - 1]); }
  var S = L.sum(r2, m), B = L.sum(ab, m - 1), rv = arr(n), bv = arr(n);
  for (i = 0; i < n; i++) {
    if (ok(S[i])) rv[i] = 100 * Math.sqrt(Math.max(0, S[i]) / m * f);
    if (ok(B[i]) && ok(S[i])) bv[i] = 100 * Math.sqrt(Math.max(0, Math.PI / 2 * m / (m - 1) * B[i]) / m * f);
  }
  return { rv: rv, bv: bv };
});

X2('semivol', { pane: true, p: { len: 30 }, b: { len: [2, 500] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, r = B12.lr(C.c), a = arr(n), b = arr(n), f = B12.ann(C.t), i;
  for (i = 0; i < n; i++) if (ok(r[i])) { a[i] = r[i] > 0 ? r[i] * r[i] : 0; b[i] = r[i] < 0 ? r[i] * r[i] : 0; }
  var A = L.sum(a, q.len), Bs = L.sum(b, q.len), up = arr(n), dn = arr(n);
  for (i = 0; i < n; i++) if (ok(A[i]) && ok(Bs[i])) { up[i] = 100 * Math.sqrt(A[i] / q.len * f); dn[i] = 100 * Math.sqrt(Bs[i] / q.len * f); }
  return { up: up, dn: dn };
});

X2('hvr', { pane: true, sparse: true, p: { fast: 6, slow: 100, hvrth: 0.5 }, b: { fast: [2, 200], slow: [5, 500], hvrth: [0.05, 2, 1] }, plots: [['v', 'line', '#facc15']], levels: [1, 0.5], shapes: [{ key: 'set', below: true, color: '#38bdf8', text: 'HV' }] }, function (C, q) {
  var n = C.c.length, r = B12.lr(C.c), a = B12.sstd(r, q.fast), b = B12.sstd(r, q.slow), v = arr(n), set = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) v[i] = a[i] / b[i];
  for (i = 3; i < n; i++) if (ok(v[i]) && v[i] < q.hvrth) {
    var rg = C.h[i] - C.l[i], inside = C.h[i] < C.h[i - 1] && C.l[i] > C.l[i - 1];
    var nr4 = rg < C.h[i - 1] - C.l[i - 1] && rg < C.h[i - 2] - C.l[i - 2] && rg < C.h[i - 3] - C.l[i - 3];
    if (inside || nr4) set[i] = 1;
  }
  return { v: v, set: set };
});

X2('hvrank', { pane: true, p: { len: 20, hvrlb: 252 }, b: { len: [2, 500], hvrlb: [10, 1000] }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q) {
  var n = C.c.length, hv = B12.sstd(B12.lr(C.c), q.len), f = Math.sqrt(B12.ann(C.t)) * 100, v = arr(n), m = q.hvrlb, i;
  for (i = 0; i < n; i++) if (ok(hv[i])) hv[i] *= f;
  for (i = m - 1; i < n; i++) {
    if (!ok(hv[i])) continue;
    var mx = -Infinity, mn = Infinity, g = true;
    for (var k = 0; k < m; k++) { var x = hv[i - k]; if (!ok(x)) { g = false; break; } if (x > mx) mx = x; if (x < mn) mn = x; }
    if (g && mx > mn) v[i] = 100 * (hv[i] - mn) / (mx - mn);
  }
  return { v: v };
});

X2('damiani', { pane: true, p: { dvatr: 13, dvstd: 20, dsatr: 40, dsstd: 100, dthr: 1.4, dlag: 0.5 }, b: { dvatr: [1, 200], dvstd: [2, 300], dsatr: [2, 500], dsstd: [2, 500], dthr: [0.1, 10, 1], dlag: [0, 2, 1] }, plots: [['vol', 'line', '#34d399'], ['t', 'line', 'rgba(156,163,175,.9)']] }, function (C, q, L) {
  var n = C.c.length, a1 = L.atr(C.h, C.l, C.c, q.dvatr), a2 = L.atr(C.h, C.l, C.c, q.dsatr), s1 = L.stdev(C.c, q.dvstd), s2 = L.stdev(C.c, q.dsstd), vol = arr(n), t = arr(n);
  for (var i = 0; i < n; i++) {
    if (ok(a1[i]) && ok(a2[i]) && a2[i] > 0) {
      var p1 = i >= 1 && ok(vol[i - 1]) ? vol[i - 1] : 0, p3 = i >= 3 && ok(vol[i - 3]) ? vol[i - 3] : 0;
      vol[i] = a1[i] / a2[i] + q.dlag * (p1 - p3);
    }
    if (ok(s1[i]) && ok(s2[i]) && s2[i] > 0) t[i] = q.dthr - s1[i] / s2[i];
  }
  return { vol: vol, t: t };
});

X2('rangeind', { pane: true, p: { len: 10, sm: 3 }, b: { len: [2, 200], sm: [1, 50] }, plots: [['v', 'line', '#f59e0b']], levels: [70, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, tr = L.tr(C.h, C.l, C.c), v1 = arr(n), st = arr(n), i;
  for (i = 1; i < n; i++) { var d = C.c[i] - C.c[i - 1]; v1[i] = d > 0 ? tr[i] / d : tr[i]; }
  for (i = q.len; i < n; i++) {
    var hh = -Infinity, ll = Infinity;
    for (var k = 0; k < q.len; k++) { var x = v1[i - k]; if (x > hh) hh = x; if (x < ll) ll = x; }
    if (hh > ll) st[i] = 100 * (v1[i] - ll) / (hh - ll);
  }
  return { v: L.ema(st, q.sm) };
});

X2('sigspike', { pane: true, p: { len: 20 }, b: { len: [3, 500] }, plots: [['v', 'hist', '']], levels: [3, 0, -3] }, function (C, q) {
  var n = C.c.length, r = arr(n), v = arr(n), i;
  for (i = 1; i < n; i++) if (C.c[i - 1] > 0) r[i] = C.c[i] / C.c[i - 1] - 1;
  var sd = B12.sstd(r, q.len);
  for (i = 1; i < n; i++) if (ok(r[i]) && ok(sd[i - 1]) && sd[i - 1] > 0) v[i] = r[i] / sd[i - 1];
  return { v: v };
});

X2('corwin', { pane: true, p: { len: 20 }, b: { len: [1, 500] }, plots: [['v', 'line', '#c084fc']] }, function (C, q, L) {
  var n = C.c.length, s = arr(n), k = 3 - 2 * Math.SQRT2, o = arr(n), i;
  for (i = 1; i < n; i++) if (C.l[i] > 0 && C.l[i - 1] > 0) {
    var a = Math.log(C.h[i] / C.l[i]), b = Math.log(C.h[i - 1] / C.l[i - 1]), be = a * a + b * b;
    var g = Math.log(Math.max(C.h[i], C.h[i - 1]) / Math.min(C.l[i], C.l[i - 1])), ga = g * g;
    var al = (Math.sqrt(2 * be) - Math.sqrt(be)) / k - Math.sqrt(ga / k), e = Math.exp(al);
    s[i] = Math.max(0, 2 * (e - 1) / (1 + e));
  }
  var m = L.sma(s, q.len);
  for (i = 0; i < n; i++) if (ok(m[i])) o[i] = 100 * m[i];
  return { v: o };
});

/* ---------------- band and channel oscillators ---------------- */

X2('volosc', { pane: true, p: { len: 100 }, b: { len: [2, 500] }, plots: [['v', 'line', '#38bdf8'], ['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, sp = arr(n), i;
  for (i = 0; i < n; i++) sp[i] = C.c[i] - C.o[i];
  var up = L.stdev(sp, q.len), dn = arr(n);
  for (i = 0; i < n; i++) if (ok(up[i])) dn[i] = -up[i];
  return { v: sp, up: up, dn: dn };
});

X2('bbsqz', { pane: true, sparse: true, p: { len: 20, mult: 2, sqlb: 125 }, b: { mult: [0.1, 20, 1], sqlb: [10, 1000] }, plots: [['bw', 'line', '#60a5fa'], ['low', 'line', 'rgba(251,146,60,.8)']], shapes: [{ key: 'sq', below: true, color: '#facc15', text: 'SQ' }] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), bw = arr(n), low = arr(n), sq = arr(n), m = q.sqlb, i;
  for (i = 0; i < n; i++) if (ok(b.mid[i]) && b.mid[i] !== 0) bw[i] = 100 * (b.up[i] - b.lo[i]) / b.mid[i];
  for (i = m - 1; i < n; i++) {
    var mn = Infinity, g = true;
    for (var k = 0; k < m; k++) { var x = bw[i - k]; if (!ok(x)) { g = false; break; } if (x < mn) mn = x; }
    if (!g) continue;
    low[i] = mn; if (bw[i] <= mn) sq[i] = 1;
  }
  return { bw: bw, low: low, sq: sq };
});

X2('kcpb', { pane: true, p: { len: 20, mult: 2, atr: 10 }, b: { mult: [0.1, 20, 1] }, plots: [['v', 'line', '#2962ff']], levels: [1, 0.5, 0] }, function (C, q, L) {
  var n = C.c.length, k = L.keltner(C.h, C.l, C.c, q.len, q.mult, q.atr), v = arr(n);
  for (var i = 0; i < n; i++) if (ok(k.up[i]) && k.up[i] > k.lo[i]) v[i] = (C.c[i] - k.lo[i]) / (k.up[i] - k.lo[i]);
  return { v: v };
});

X2('dcw', { pane: true, p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#f59e0b']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), v = arr(n);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && hh[i] + ll[i] > 0) v[i] = 100 * (hh[i] - ll[i]) / ((hh[i] + ll[i]) / 2);
  return { v: v };
});

/* ---------------- bands on the price ---------------- */

X2('dbb', { p: { len: 20, dbin: 1, dbout: 2 }, b: { len: [2, 500], dbin: [0.1, 10, 1], dbout: [0.1, 10, 1] }, plots: [['u2', 'line', '#ff5a4d'], ['u1', 'line', 'rgba(255,90,77,.55)'], ['mid', 'line', '#f59e0b'], ['l1', 'line', 'rgba(52,211,153,.55)'], ['l2', 'line', '#34d399']], band: ['u1', 'l1', 'rgba(156,163,175,.06)'] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), sd = L.stdev(C.c, q.len), o = { mid: m, u1: arr(n), u2: arr(n), l1: arr(n), l2: arr(n) };
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(sd[i])) {
    o.u1[i] = m[i] + q.dbin * sd[i]; o.l1[i] = m[i] - q.dbin * sd[i];
    o.u2[i] = m[i] + q.dbout * sd[i]; o.l2[i] = m[i] - q.dbout * sd[i];
  }
  return o;
});

X2('kirsh', { p: { len: 20, mult: 2 }, b: { len: [3, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, m = q.len, e = L.ema(C.c, m), up = arr(n), lo = arr(n), sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6, den = m * sxx - sx * sx;
  for (var i = m - 1; i < n; i++) {
    if (!ok(e[i])) continue;
    var sy = 0, sxy = 0, k;
    for (k = 0; k < m; k++) { var y = C.c[i - m + 1 + k]; sy += y; sxy += k * y; }
    var b = den ? (m * sxy - sx * sy) / den : 0, a = (sy - b * sx) / m, sse = 0;
    for (k = 0; k < m; k++) { var rr = C.c[i - m + 1 + k] - a - b * k; sse += rr * rr; }
    var se = Math.sqrt(sse / (m - 2));
    up[i] = e[i] + q.mult * se; lo[i] = e[i] - q.mult * se;
  }
  return { up: up, mid: e, lo: lo };
});

X2('apz', { p: { len: 20, mult: 2 }, b: { len: [2, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', 'rgba(245,158,11,.7)'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q) {
  var n = C.c.length, a = 2 / (Math.sqrt(q.len) + 1), rg = arr(n), i;
  for (i = 0; i < n; i++) rg[i] = C.h[i] - C.l[i];
  var mid = B12.ex(B12.ex(C.c, a), a), r2 = B12.ex(B12.ex(rg, a), a), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(mid[i]) && ok(r2[i])) { up[i] = mid[i] + q.mult * r2[i]; lo[i] = mid[i] - q.mult * r2[i]; }
  var k = q.len - 1;
  return { up: B12.from(up, k), mid: B12.from(mid.slice(), k), lo: B12.from(lo, k) };
});

X2('bbb', { p: { len: 20, mult: 2 }, b: { len: [2, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q) {
  var n = C.c.length, al = 2 / (q.len + 1), up = arr(n), mid = arr(n), lo = arr(n), mt = N, ut = N, mt2 = 0, ut2 = 0;
  for (var i = 0; i < n; i++) {
    var c = C.c[i];
    if (!ok(mt)) { mt = c; ut = c; }
    else { mt = al * c + (1 - al) * mt; ut = al * mt + (1 - al) * ut; }
    var dt = ((2 - al) * mt - ut) / (1 - al);
    mt2 = al * Math.abs(c - dt) + (1 - al) * mt2; ut2 = al * mt2 + (1 - al) * ut2;
    var dt2 = ((2 - al) * mt2 - ut2) / (1 - al);
    if (i >= q.len - 1) { mid[i] = dt; up[i] = dt + q.mult * dt2; lo[i] = dt - q.mult * dt2; }
  }
  return { up: up, mid: mid, lo: lo };
});

X2('hvband', { p: { len: 20, dbin: 1, dbout: 2 }, b: { len: [3, 500], dbin: [0.1, 10, 1], dbout: [0.1, 10, 1] }, plots: [['u2', 'step', '#ff5a4d'], ['u1', 'step', 'rgba(255,90,77,.55)'], ['l1', 'step', 'rgba(52,211,153,.55)'], ['l2', 'step', '#34d399']], band: ['u1', 'l1', 'rgba(156,163,175,.06)'] }, function (C, q) {
  var n = C.c.length, sd = B12.sstd(B12.lr(C.c), q.len), o = { u1: arr(n), u2: arr(n), l1: arr(n), l2: arr(n) };
  for (var i = 1; i < n; i++) if (ok(sd[i - 1]) && C.c[i - 1] > 0) {
    var b = C.c[i - 1], s = sd[i - 1];
    o.u1[i] = b * Math.exp(q.dbin * s); o.l1[i] = b * Math.exp(-q.dbin * s);
    o.u2[i] = b * Math.exp(q.dbout * s); o.l2[i] = b * Math.exp(-q.dbout * s);
  }
  return o;
});

X2('hampel', { sparse: true, p: { len: 20, mult: 3 }, b: { len: [3, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'], shapes: [{ key: 'ohi', below: false, color: '#ff5a4d', text: 'O' }, { key: 'olo', below: true, color: '#34d399', text: 'O' }] }, function (C, q) {
  var n = C.c.length, m = q.len, x = arr(n), up = arr(n), mid = arr(n), lo = arr(n), ohi = arr(n), olo = arr(n), i, k;
  for (i = 0; i < n; i++) if (C.c[i] > 0) x[i] = Math.log(C.c[i]);
  for (i = m - 1; i < n; i++) {
    var w = [], g = true;
    for (k = 0; k < m; k++) { if (!ok(x[i - k])) { g = false; break; } w.push(x[i - k]); }
    if (!g) continue;
    var md = B12.med(w.slice()), d = [];
    for (k = 0; k < m; k++) d.push(Math.abs(w[k] - md));
    var s = 1.4826 * B12.med(d);
    mid[i] = Math.exp(md); up[i] = Math.exp(md + q.mult * s); lo[i] = Math.exp(md - q.mult * s);
    if (x[i] > md + q.mult * s) ohi[i] = 1; else if (x[i] < md - q.mult * s) olo[i] = 1;
  }
  return { up: up, mid: mid, lo: lo, ohi: ohi, olo: olo };
});
