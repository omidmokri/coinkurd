/* batch 23: Technical Analysis of Stocks & Commodities (TASC) 2015–2026, articles and Traders' Tips (Ehlers excluded); each written from its author's published method (no code copied) */
var B23 = {
  /* highest / lowest over n values; NaN while any value in the window is NaN */
  hh: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = -Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v > m) m = v; } if (g) o[i] = m; } return o; },
  ll: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v < m) m = v; } if (g) o[i] = m; } return o; },
  up: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  dn: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; },
  /* level crosses: x crosses above / below the constant y */
  upk: function (x, y, i) { return i > 0 && ok(x[i]) && ok(x[i - 1]) && x[i] > y && x[i - 1] <= y; },
  dnk: function (x, y, i) { return i > 0 && ok(x[i]) && ok(x[i - 1]) && x[i] < y && x[i - 1] >= y; },
  cl: function (x, a, b) { return x < a ? a : x > b ? b : x; },
  hlc3: function (C) { var o = arr(C.c.length); for (var i = 0; i < o.length; i++) o[i] = (C.h[i] + C.l[i] + C.c[i]) / 3; return o; },
  /* Apirine's adjusted EMAs: seeded with the close on the first bar where the rate exists, then v += rate·(c − v); rate capped at 1 */
  adapt: function (c, rate) {
    var o = arr(c.length), v = N;
    for (var i = 0; i < c.length; i++) {
      if (!ok(rate[i])) { if (ok(v)) o[i] = v; continue; }
      if (!ok(v)) v = c[i]; else v += Math.min(1, rate[i]) * (c[i] - v);
      o[i] = v;
    }
    return o;
  },
  /* x scaled to 0…1 inside its own n-bar range (0 when the range is flat) */
  norm: function (x, n) { var a = B23.hh(x, n), b = B23.ll(x, n), o = arr(x.length); for (var i = 0; i < x.length; i++) if (ok(a[i]) && ok(x[i])) o[i] = a[i] > b[i] ? (x[i] - b[i]) / (a[i] - b[i]) : 0; return o; },
  sh: function (b, s) { return [{ key: 'buy', below: true, color: '#34d399', text: b || 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: s || 'S' }]; },
  /* Points & Line box size by price (Ashraf & Meregy) */
  plbox: function (p) { var T = [[0.25, 0.025], [0.5, 0.05], [1, 0.1], [5, 0.25], [20, 0.5], [100, 1], [200, 2], [500, 5], [1000, 10], [2000, 20], [5000, 50], [10000, 100], [20000, 200]]; for (var k = 0; k < T.length; k++) if (p < T[k][0]) return T[k][1]; return 500; },
  /* Katsanos' volume flow indicator (raw, before smoothing) */
  vfi: function (C, len, coef, vcoef) {
    var n = C.c.length, tp = B23.hlc3(C), inter = arr(n), i;
    for (i = 1; i < n; i++) if (tp[i] > 0 && tp[i - 1] > 0) inter[i] = Math.log(tp[i]) - Math.log(tp[i - 1]);
    var vin = L.stdev(inter, 30), va = L.sma(C.v, len), vcp = arr(n), o = arr(n);
    for (i = 1; i < n; i++) {
      if (!ok(vin[i]) || !ok(va[i - 1])) continue;
      var cut = coef * vin[i] * C.c[i], vc = Math.min(C.v[i], va[i - 1] * vcoef), mf = tp[i] - tp[i - 1];
      vcp[i] = mf > cut ? vc : mf < -cut ? -vc : 0;
    }
    var s = L.sum(vcp, len);
    for (i = 1; i < n; i++) if (ok(s[i]) && ok(va[i - 1]) && va[i - 1] > 0) o[i] = s[i] / va[i - 1];
    return o;
  }
};

/* ---------------- Vitali Apirine ---------------- */

X2('svsi', { pane: true, p: { ema: 6, len: 14 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, e = L.ema(c, q.ema), pos = arr(n), neg = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (ok(e[i])) { pos[i] = c[i] > e[i] ? C.v[i] : 0; neg[i] = c[i] < e[i] ? C.v[i] : 0; }
  var ap = L.rma(pos, q.len), an = L.rma(neg, q.len), prev = N;
  for (i = 0; i < n; i++) {
    if (!ok(ap[i]) || !ok(an[i])) continue;
    var s = an[i] !== 0 ? ap[i] / an[i] : 100;
    if (s !== 0) prev = 100 - 100 / (1 + s);
    o[i] = prev;
  }
  return { v: o };
});

X2('hhlls', { pane: true, p: { len: 20 }, b: { len: [2, 500] }, plots: [['hhs', 'line', '#34d399'], ['lls', 'line', '#ff5a4d']], levels: [60, 50, 10], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, a = B23.hh(h, q.len), b = B23.ll(h, q.len), d = B23.hh(l, q.len), e = B23.ll(l, q.len), x = arr(n), y = arr(n), i;
  for (i = 1; i < n; i++) {
    if (!ok(a[i]) || !ok(e[i])) continue;
    x[i] = h[i] > h[i - 1] && a[i] > b[i] ? (h[i] - b[i]) / (a[i] - b[i]) : 0;
    y[i] = l[i] < l[i - 1] && d[i] > e[i] ? (d[i] - l[i]) / (d[i] - e[i]) : 0;
  }
  var hs = L.ema(x, q.len), ls = L.ema(y, q.len);
  for (i = 0; i < n; i++) { if (ok(hs[i])) hs[i] *= 100; if (ok(ls[i])) ls[i] *= 100; }
  return { hhs: hs, lls: ls };
});

X2('mhlma', { p: { len: 3, ma: 10 }, plots: [['v', 'line', '#f59e0b'], ['cma', 'line', '#38bdf8']], shapes: B23.sh() }, function (C, q, L) {
  var n = C.c.length, a = B23.hh(C.h, q.len), b = B23.ll(C.l, q.len), m = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i])) m[i] = (a[i] + b[i]) / 2;
  var v = L.sma(m, q.ma), cm = L.sma(C.c, q.ma), buy = arr(n), sell = arr(n);
  for (i = 1; i < n; i++) { if (B23.up(cm, v, i)) buy[i] = 1; else if (B23.dn(cm, v, i)) sell[i] = 1; }
  return { v: v, cma: cm, buy: buy, sell: sell };
});

X2('esdb', { p: { len: 20, mult: 2 }, b: { len: [2, 500] }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.08)'] }, function (C, q, L) {
  var n = C.c.length, c = C.c, m = L.ema(c, q.len), up = arr(n), lo = arr(n);
  for (var i = q.len - 1; i < n; i++) {
    if (!ok(m[i])) continue;
    var s = 0; for (var k = 0; k < q.len; k++) { var d = c[i - k] - m[i]; s += d * d; }
    var sd = Math.sqrt(s / q.len); up[i] = m[i] + q.mult * sd; lo[i] = m[i] - q.mult * sd;
  }
  return { up: up, mid: m, lo: lo };
});

X2('edb', { p: { len: 20, mult: 2 }, b: { len: [2, 500] }, plots: [['up', 'line', '#a78bfa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#a78bfa']], band: ['up', 'lo', 'rgba(167,139,250,.08)'] }, function (C, q, L) {
  var n = C.c.length, m = L.ema(C.c, q.len), pd = arr(n), up = arr(n), lo = arr(n), i;
  for (i = 0; i < n; i++) if (ok(m[i])) pd[i] = Math.abs(m[i] - C.c[i]);
  var ed = L.ema(pd, q.len);
  for (i = 0; i < n; i++) if (ok(ed[i])) { up[i] = m[i] + q.mult * ed[i]; lo[i] = m[i] - q.mult * ed[i]; }
  return { up: up, mid: m, lo: lo };
});

X2('wdmacd', { pane: true, p: { fast: 12, slow: 26, wkmul: 5 }, b: { wkmul: [1, 10] }, plots: [['wk', 'line', '#fb923c'], ['rel', 'line', '#38bdf8']], levels: [0], shapes: B23.sh() }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = L.ema(c, q.fast * q.wkmul), b = L.ema(c, q.slow * q.wkmul), e = L.ema(c, q.fast), f = L.ema(c, q.slow), wk = arr(n), rel = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(e[i]) && ok(f[i])) { wk[i] = a[i] - b[i]; rel[i] = wk[i] + e[i] - f[i]; }
  for (i = 1; i < n; i++) { if (B23.up(rel, wk, i)) buy[i] = 1; else if (B23.dn(rel, wk, i)) sell[i] = 1; }
  return { wk: wk, rel: rel, buy: buy, sell: sell };
});

X2('apama', { p: { len: 10, fast: 2, slow: 30 }, plots: [['ama', 'line', '#f472b6'], ['kama', 'line', '#38bdf8']], shapes: B23.sh() }, function (C, q, L) {
  var n = C.c.length, c = C.c, pds = q.len + 1, a = B23.hh(C.h, pds), b = B23.ll(C.l, pds), fs = 2 / (q.fast + 1), ss = 2 / (q.slow + 1);
  var ama = arr(n), kama = arr(n), buy = arr(n), sell = arr(n), pa = N, pk = N, i, k;
  for (i = 0; i < n; i++) {
    if (ok(a[i])) {
      var m = a[i] > b[i] ? Math.abs((c[i] - b[i]) - (a[i] - c[i])) / (a[i] - b[i]) : 0, sc = m * (fs - ss) + ss;
      if (!ok(pa)) pa = i > 0 ? c[i - 1] : c[i];
      pa += sc * sc * (c[i] - pa); ama[i] = pa;
    }
    if (i >= q.len) {
      var vol = 0; for (k = 0; k < q.len; k++) vol += Math.abs(c[i - k] - c[i - k - 1]);
      var er = vol > 0 ? Math.abs(c[i] - c[i - q.len]) / vol : 0, sk = er * (fs - ss) + ss;
      if (!ok(pk)) pk = c[i - 1];
      pk += sk * sk * (c[i] - pk); kama[i] = pk;
    }
  }
  for (i = 1; i < n; i++) { if (B23.up(ama, kama, i)) buy[i] = 1; else if (B23.dn(ama, kama, i)) sell[i] = 1; }
  return { ama: ama, kama: kama, buy: buy, sell: sell };
});

X2('aema', { p: { len: 10, rngl: 10 }, b: { len: [3, 500], rngl: [2, 500] }, plots: [['v', 'line', '#22d3ee']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = B23.hh(C.h, q.rngl), b = B23.ll(C.l, q.rngl), s = L.sma(c, q.len), m1 = 2 / (q.len + 1), o = arr(n), v = N;
  var i0 = Math.max(q.len, q.rngl) - 1;
  for (var i = i0; i < n; i++) {
    if (!ok(v)) { v = s[i]; o[i] = v; continue; }
    var m2 = a[i] > b[i] ? Math.abs((c[i] - b[i]) - (a[i] - c[i])) / (a[i] - b[i]) : 0;
    v += m1 * (1 + m2) * (c[i] - v); o[i] = v;
  }
  return { v: o };
});

X2('rocbands', { pane: true, p: { roc: 12, sm: 3, len: 12 }, plots: [['v', 'line', '#38bdf8'], ['up', 'line', '#9ca3af'], ['lo', 'line', '#9ca3af']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, r = L.roc(C.c, q.roc), r2 = arr(n), up = arr(n), lo = arr(n), i;
  for (i = 0; i < n; i++) if (ok(r[i])) r2[i] = r[i] * r[i];
  var ms = L.sma(r2, q.len);
  for (i = 0; i < n; i++) if (ok(ms[i])) { up[i] = Math.sqrt(ms[i]); lo[i] = -up[i]; }
  return { v: L.ema(r, q.sm), up: up, lo: lo };
});

X2('mab', { p: { slow: 50, fast: 10, mult: 1 }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa'], ['fast', 'line', '#f472b6']], band: ['up', 'lo', 'rgba(96,165,250,.08)'] }, function (C, q, L) {
  var n = C.c.length, a = L.ema(C.c, q.slow), b = L.ema(C.c, q.fast), d2 = arr(n), up = arr(n), lo = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) d2[i] = (a[i] - b[i]) * (a[i] - b[i]);
  var s = L.sum(d2, q.fast);
  for (i = 0; i < n; i++) if (ok(s[i])) { var dv = Math.sqrt(s[i] / q.fast) * q.mult; up[i] = a[i] + dv; lo[i] = a[i] - dv; }
  return { up: up, mid: a, lo: lo, fast: b };
});

X2('mabw', { pane: true, p: { slow: 50, fast: 10, mult: 1 }, plots: [['v', 'line', '#38bdf8'], ['llv', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, a = L.ema(C.c, q.slow), b = L.ema(C.c, q.fast), d2 = arr(n), w = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) d2[i] = (a[i] - b[i]) * (a[i] - b[i]);
  var s = L.sum(d2, q.fast);
  for (i = 0; i < n; i++) if (ok(s[i]) && a[i] !== 0) w[i] = 200 * Math.sqrt(s[i] / q.fast) * q.mult / a[i];
  return { v: w, llv: B23.ll(w, q.slow) };
});

X2('rsema', { p: { len: 50, adjlen: 50, adjmul: 10 }, b: { len: [2, 500], adjmul: [0, 50, 1] }, plots: [['v', 'line', '#facc15']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, u = arr(n), d = arr(n), r = arr(n), i;
  for (i = 1; i < n; i++) { u[i] = c[i] > c[i - 1] ? c[i] - c[i - 1] : 0; d[i] = c[i] < c[i - 1] ? c[i - 1] - c[i] : 0; }
  var eu = L.ema(u, q.adjlen), ed = L.ema(d, q.adjlen), m1 = 2 / (q.len + 1);
  for (i = 0; i < n; i++) if (ok(eu[i]) && ok(ed[i])) r[i] = m1 * (1 + q.adjmul * Math.abs(eu[i] - ed[i]) / (eu[i] + ed[i] + 0.00001));
  return { v: B23.adapt(c, r) };
});

X2('rsvaema', { p: { len: 10, adjlen: 10, adjmul: 10 }, b: { len: [2, 500], adjmul: [0, 50, 1] }, plots: [['v', 'line', '#a3e635']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, u = arr(n), d = arr(n), r = arr(n), i;
  for (i = 1; i < n; i++) { u[i] = c[i] > c[i - 1] ? C.v[i] : 0; d[i] = c[i] < c[i - 1] ? C.v[i] : 0; }
  var eu = L.ema(u, q.adjlen), ed = L.ema(d, q.adjlen), m1 = 2 / (q.len + 1);
  for (i = 0; i < n; i++) if (ok(eu[i]) && ok(ed[i])) r[i] = m1 * (1 + q.adjmul * Math.abs(eu[i] - ed[i]) / (eu[i] + ed[i] + 0.00001));
  return { v: B23.adapt(c, r) };
});

X2('lradjema', { p: { len: 50, adjlen: 50, adjmul: 3 }, b: { len: [2, 500], adjlen: [2, 500], adjmul: [0, 50, 1] }, plots: [['v', 'line', '#fb7185']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, lr = L.linreg(c, q.adjlen, 0), dist = arr(n), r = arr(n), i;
  for (i = 0; i < n; i++) if (ok(lr[i])) dist[i] = Math.abs(lr[i] - c[i]);
  var st = B23.norm(dist, q.adjlen), m1 = 2 / (q.len + 1);
  for (i = 0; i < n; i++) if (ok(st[i])) r[i] = m1 * (1 + st[i] * q.adjmul);
  return { v: B23.adapt(c, r) };
});

X2('tradjema', { p: { len: 40, adjlen: 40, adjmul: 10 }, b: { len: [2, 500], adjlen: [2, 500], adjmul: [0, 50, 1] }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, t = arr(n), r = arr(n), i;
  for (i = 1; i < n; i++) t[i] = Math.max(c[i - 1], C.h[i]) - Math.min(c[i - 1], C.l[i]);
  var st = B23.norm(t, q.adjlen), m1 = 2 / (q.len + 1);
  for (i = 0; i < n; i++) if (ok(st[i])) r[i] = m1 * (1 + st[i] * q.adjmul);
  return { v: B23.adapt(c, r) };
});

X2('sdo', { pane: true, p: { sdolb: 200, len: 12, sm: 3 }, b: { sdolb: [5, 2000] }, plots: [['v', 'line', '#c084fc']], levels: [40, 0, -40], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, d = arr(n), s = arr(n), i;
  for (i = q.len; i < n; i++) d[i] = Math.abs(c[i] - c[i - q.len]);
  var z = B23.norm(d, q.sdolb);
  for (i = 0; i < n; i++) if (ok(z[i])) s[i] = c[i] > c[i - q.len] ? z[i] : c[i] < c[i - q.len] ? -z[i] : 0;
  var v = L.ema(s, q.sm);
  for (i = 0; i < n; i++) if (ok(v[i])) v[i] *= 100;
  return { v: v };
});

/* ---------------- Barbara Star ---------------- */

X2('camind', { sparse: true, p: { len: 10, fast: 12, slow: 26 }, plots: [['cup', 'dots', '#22c55e'], ['cdn', 'dots', '#ef4444'], ['cpb', 'dots', '#facc15'], ['cct', 'dots', '#3b82f6']] }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len).adx, e = L.ema(C.c, q.fast), f = L.ema(C.c, q.slow);
  var up = arr(n), dn = arr(n), pb = arr(n), ct = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(a[i]) || !ok(a[i - 1]) || !ok(e[i]) || !ok(f[i]) || !ok(e[i - 1]) || !ok(f[i - 1])) continue;
    var ar = a[i] > a[i - 1], mr = e[i] - f[i] > e[i - 1] - f[i - 1];
    if (ar && mr) up[i] = C.c[i]; else if (!ar && !mr) pb[i] = C.c[i]; else if (ar) dn[i] = C.c[i]; else ct[i] = C.c[i];
  }
  return { cup: up, cdn: dn, cpb: pb, cct: ct };
});

X2('starmacd', { p: { wma: 34, ema: 55, len: 25 }, plots: [['wma', 'line', '#e879f9'], ['ema', 'line', '#60a5fa']], shapes: [{ key: 'top', below: false, color: '#e879f9', text: '▼' }, { key: 'bot', below: true, color: '#60a5fa', text: '▲' }, { key: 'aup', below: true, color: '#34d399', text: 'A' }, { key: 'adn', below: false, color: '#ff5a4d', text: 'Q' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, w = L.wma(c, q.wma), e = L.ema(c, q.ema), au = arr(n), ad = arr(n), top = arr(n), bot = arr(n), aup = arr(n), adn = arr(n), i, k, N2 = q.len, zt = false, zb = false, pt = false, pb = false;
  for (i = N2; i < n; i++) {
    var bh = 0, bl = 0; for (k = 1; k <= N2; k++) { if (C.h[i - k] > C.h[i - bh]) bh = k; if (C.l[i - k] < C.l[i - bl]) bl = k; }
    au[i] = 100 * (N2 - bh) / N2; ad[i] = 100 * (N2 - bl) / N2;
  }
  for (i = 0; i < n; i++) {
    if (ok(w[i]) && ok(e[i])) { zt = c[i] < w[i] && c[i] >= e[i]; zb = e[i] > w[i] && c[i] > w[i]; if (zt && !pt) top[i] = 1; if (zb && !pb) bot[i] = 1; pt = zt; pb = zb; }
    if (B23.up(au, ad, i)) aup[i] = 1; else if (B23.dn(au, ad, i)) adn[i] = 1;
  }
  return { wma: w, ema: e, top: top, bot: bot, aup: aup, adn: adn };
});

/* ---------------- Sylvain Vervoort ---------------- */

X2('svestrsi', { pane: true, p: { rsi: 13, sl: 5, sm: 8 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), a = B23.hh(r, q.sl), b = B23.ll(r, q.sl), x = arr(n), y = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i])) { x[i] = r[i] - b[i]; y[i] = a[i] - b[i]; }
  var sx = L.sma(x, q.sm), sy = L.sma(y, q.sm);
  for (i = 0; i < n; i++) if (ok(sx[i]) && ok(sy[i])) o[i] = sx[i] / (0.1 + sy[i]) * 100;
  return { v: o };
});

/* ---------------- Scott Cong ---------------- */

X2('congama', { p: { len: 20 }, plots: [['v', 'line', '#f472b6']], shapes: B23.sh('V', 'P') }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = B23.hh(C.h, q.len), b = B23.ll(C.l, q.len), ef = L.sum(L.tr(C.h, C.l, c), q.len), o = arr(n), buy = arr(n), sell = arr(n), i, v = N;
  for (i = q.len - 1; i < n; i++) {
    if (!ok(a[i]) || !ok(ef[i])) continue;
    var al = ef[i] !== 0 ? (a[i] - b[i]) / ef[i] : 1;
    if (!ok(v)) v = i > 0 ? c[i - 1] : c[i];
    v = al === 1 ? c[i] : al * c[i] + (1 - al) * v; o[i] = v;
  }
  for (i = 2; i < n; i++) if (ok(o[i]) && ok(o[i - 1]) && ok(o[i - 2])) {
    if (o[i] > o[i - 1] && o[i - 1] < o[i - 2]) buy[i] = 1; else if (o[i] < o[i - 1] && o[i - 1] > o[i - 2]) sell[i] = 1;
  }
  return { v: o, buy: buy, sell: sell };
});

X2('vacc', { pane: true, p: { len: 21, sm: 5 }, b: { len: [2, 300] }, plots: [['a', 'hist', ''], ['v', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, c = C.c, N2 = q.len, raw = arr(n), acc = arr(n), vel = arr(n), i, k;
  for (i = N2; i < n; i++) { var s = 0; for (k = 1; k <= N2; k++) s += (c[i] - c[i - k]) / k; raw[i] = s / N2; }
  var av = L.ema(raw, q.sm);
  for (i = 0; i < n; i++) {
    if (!ok(av[i])) continue;
    vel[i] = 100 * av[i] / N2 * 2;
    if (i < N2 || !ok(av[i - N2])) continue;
    var sa = 0; for (k = 1; k <= N2; k++) sa += (av[i] - av[i - k]) / k;
    acc[i] = 100 * sa / N2;
  }
  return { v: vel, a: acc };
});

/* ---------------- Buff Pelz Dormeier ---------------- */

X2('tti', { pane: true, p: { fast: 13, slow: 26, sig: 9 }, plots: [['h', 'hist', ''], ['tti', 'line', '#38bdf8'], ['sg', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, f = L.vwma(C.c, C.v, q.fast), s = L.vwma(C.c, C.v, q.slow), t = arr(n), h = arr(n), i;
  for (i = 0; i < n; i++) if (ok(f[i]) && ok(s[i]) && f[i] !== 0 && s[i] !== 0) { var m = (f[i] / s[i]) * (f[i] / s[i]); t[i] = f[i] * m - s[i] / m; }
  var g = L.sma(t, q.sig);
  for (i = 0; i < n; i++) if (ok(t[i]) && ok(g[i])) h[i] = t[i] - g[i];
  return { h: h, tti: t, sg: g };
});

X2('dormsys', { p: { len: 14, adxth: 30, fast: 13, slow: 26, sig: 9, short: 5, long: 25 }, b: { adxth: [1, 99] }, plots: [], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'exit', below: false, color: '#fb923c', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, v = C.v, ax = L.adx(C.h, C.l, c, q.len, q.len).adx, f = L.vwma(c, v, q.fast), s = L.vwma(c, v, q.slow), t = arr(n), i;
  for (i = 0; i < n; i++) if (ok(f[i]) && ok(s[i]) && f[i] !== 0 && s[i] !== 0) { var m = (f[i] / s[i]) * (f[i] / s[i]); t[i] = f[i] * m - s[i] / m; }
  var g = L.sma(t, q.sig), vl = L.vwma(c, v, q.long), sl = L.sma(c, q.long), vs = L.vwma(c, v, q.short), ss = L.sma(c, q.short), ms = L.sma(v, q.short), ml = L.sma(v, q.long);
  var buy = arr(n), ex = arr(n), pos = 0;
  for (i = 0; i < n; i++) {
    if (!ok(vl[i]) || !ok(vs[i]) || !ok(ml[i]) || ss[i] === 0 || ml[i] === 0) continue;
    var vp = (vl[i] - sl[i]) * (vs[i] / ss[i]) * (ms[i] / ml[i]);
    if (pos) { if (vp < 0) { ex[i] = 1; pos = 0; } }
    else if (ok(ax[i]) && ok(g[i]) && ax[i] > q.adxth && t[i] > g[i] && vp > 0) { buy[i] = 1; pos = 1; }
  }
  return { buy: buy, exit: ex };
});

/* ---------------- Richard Poster ---------------- */

X2('tpr', { pane: true, p: { len: 20, sm: 5, tprthr: 0.2 }, b: { tprthr: [0, 10, 1] }, plots: [['v', 'line', '#38bdf8']], levels: [50], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, s = L.sma(C.c, q.sm), u = arr(n), d = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) if (ok(s[i]) && ok(s[i - 1]) && s[i - 1] !== 0) { var sl = 100 * (s[i] - s[i - 1]) / s[i - 1]; u[i] = sl > q.tprthr ? 1 : 0; d[i] = sl < -q.tprthr ? 1 : 0; }
  var cu = L.sum(u, q.len), cd = L.sum(d, q.len);
  for (i = 0; i < n; i++) if (ok(cu[i]) && ok(cd[i])) o[i] = Math.abs(100 * (cu[i] - cd[i]) / q.len);
  return { v: o };
});

X2('rodc', { pane: true, p: { win: 30, rodcpct: 3, sm: 3 }, b: { win: [3, 300], rodcpct: [0.05, 50, 1] }, plots: [['v', 'line', '#f59e0b']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, W = q.win, ex = arr(n), i, j;
  for (i = W; i < n; i++) {
    var x = c[i - W], nu = 1, up = true, good = x > 0;
    for (j = i - W + 1; j < i && good; j++) {
      var y = c[j];
      if (up) { if (x < y) x = y; else if ((y - x) / x * 100 <= -q.rodcpct) { up = false; nu++; x = y; } }
      else { if (x > y) x = y; else if ((y - x) / x * 100 >= q.rodcpct) { up = true; nu++; x = y; } }
      if (!(x > 0)) good = false;
    }
    if (good) ex[i] = 100 * nu / W;
  }
  return { v: L.sma(ex, q.sm) };
});

/* ---------------- Neil Jon Harrington ---------------- */

X2('adxosc', { pane: true, sparse: true, p: { len: 10, lo: 15, hi: 40 }, b: { lo: [1, 99], hi: [1, 99] }, plots: [['up', 'hist', '#22c55e'], ['dn', 'hist', '#ef4444'], ['nt', 'hist', '#9ca3af']], levels: [40, 15, 0, -15, -40] }, function (C, q, L) {
  var n = C.c.length, r = L.adx(C.h, C.l, C.c, q.len, q.len), up = arr(n), dn = arr(n), nt = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(r.adx[i]) || !ok(r.pdi[i]) || !ok(r.mdi[i])) continue;
    var v = r.pdi[i] - r.mdi[i] >= 0 ? r.adx[i] : -r.adx[i];
    if (r.adx[i] < q.lo) nt[i] = v; else if (v >= 0) up[i] = v; else dn[i] = v;
  }
  return { up: up, dn: dn, nt: nt };
});

/* ---------------- Francesco Bufi ---------------- */

X2('batrsi', { pane: true, p: { rsi: 2, lo: 14, batk: 6, len: 8, exit: 29 }, b: { lo: [0, 100], batk: [0, 50, 1], len: [2, 200], exit: [1, 500] }, plots: [['v', 'line', '#c084fc'], ['th', 'line', '#fb923c']], levels: [0], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'exit', below: false, color: '#fb923c', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, r = L.rsi(c, q.rsi), sd = L.stdev(c, q.len), th = arr(n), buy = arr(n), ex = arr(n), bat = 0, ent = -1, i;
  for (i = q.len; i < n; i++) {
    if (!ok(sd[i])) continue;
    if (sd[i] !== 0) bat = B23.cl((c[i] - c[i - q.len]) / q.len / sd[i], -0.5, 0.5);
    th[i] = q.lo * q.batk * bat;
  }
  for (i = 0; i < n; i++) {
    if (ent >= 0) { if (i - ent > q.exit) { ex[i] = 1; ent = -1; } continue; }
    if (ok(r[i]) && ok(th[i]) && r[i] < th[i]) { buy[i] = 1; ent = i; }
  }
  return { v: r, th: th, buy: buy, exit: ex };
});

/* ---------------- Mohamed Ashraf & Mohamed Meregy ---------------- */

X2('plchart', { sparse: true, p: { plrev: 3 }, b: { plrev: [1, 20] }, plots: [['up', 'step', '#34d399'], ['dn', 'step', '#ff5a4d']], shapes: B23.sh() }, function (C, q, L) {
  var n = C.c.length, c = C.c, up = arr(n), dn = arr(n), buy = arr(n), sell = arr(n), last = N, dir = 1;
  for (var i = 0; i < n; i++) {
    if (!(c[i] > 0)) continue;
    var bx = B23.plbox(c[i]), base = Math.floor(c[i] / bx) * bx;
    if (!ok(last)) last = base;
    else if (dir === 1) { if (base >= last + bx) last = base; else if (c[i] <= last - bx * q.plrev) { dir = -1; last = base; sell[i] = 1; } }
    else { if (base <= last - bx) last = base; else if (c[i] >= last + bx * q.plrev) { dir = 1; last = base; buy[i] = 1; } }
    if (dir === 1) up[i] = last; else dn[i] = last;
  }
  return { up: up, dn: dn, buy: buy, sell: sell };
});

/* ---------------- F. Arden Thomas ---------------- */

X2('mtfvote', { pane: true, p: { stoch: 21, hi: 80, lo: 20 }, b: { stoch: [2, 100], hi: [1, 99], lo: [1, 99] }, plots: [['bp', 'step', '#34d399'], ['sp', 'step', '#ff5a4d']], levels: [5, 0], range: [0, 7] }, function (C, q, L) {
  var n = C.c.length, c = C.c, Q = [63, 31, 15, 21, 10, 5], S = Q.map(function () { return []; }), a = B23.hh(C.h, q.stoch), b = B23.ll(C.l, q.stoch), bp = arr(n), sp = arr(n), i, k, j;
  for (i = 0; i < n; i++) {
    var nb = 0, ns = 0, any = false;
    for (k = 0; k < Q.length; k++) {
      if (i % Q[k] === 0) S[k].push(c[i]);
      var s = S[k]; if (s.length < q.stoch) continue;
      var hi = -Infinity, lo = Infinity; for (j = s.length - q.stoch; j < s.length; j++) { if (s[j] > hi) hi = s[j]; if (s[j] < lo) lo = s[j]; }
      var K = hi > lo ? 100 * (c[i] - lo) / (hi - lo) : 0;
      if (K < q.lo) nb++; if (K > q.hi) ns++;
    }
    if (ok(a[i])) { var D = a[i] > b[i] ? 100 * (c[i] - b[i]) / (a[i] - b[i]) : 0; if (D < q.lo) nb++; if (D > q.hi) ns++; any = true; }
    if (any) { bp[i] = nb; sp[i] = ns; }
  }
  return { bp: bp, sp: sp };
});

/* ---------------- Alfred François Tagher ---------------- */

X2('tagwk', { pane: true, sparse: true, p: {}, plots: [['up', 'hist', '#22c55e'], ['dn', 'hist', '#ef4444']], levels: [0], shapes: B23.sh() }, function (C, q, L) {
  var n = C.c.length, c = C.c, up = arr(n), dn = arr(n), buy = arr(n), sell = arr(n), wk = function (t) { return Math.floor((Math.floor(t / 86400) + 3) / 7); };
  var hW = N, lW = N, hP = N, lP = N, tr = 0, cnt = 0;
  for (var i = 0; i < n; i++) {
    if (i > 0 && wk(C.t[i]) !== wk(C.t[i - 1])) {
      if (ok(hP)) {
        var nt = c[i - 1] > hP ? 1 : c[i - 1] < lP ? -1 : tr;
        if (nt !== tr) { if (tr !== 0) { if (nt > 0) buy[i] = 1; else sell[i] = 1; } tr = nt; cnt = 0; }
      }
      hP = hW; lP = lW; hW = C.h[i]; lW = C.l[i];
    } else if (i === 0) { hW = C.h[0]; lW = C.l[0]; }
    else { if (C.h[i] > hW) hW = C.h[i]; if (C.l[i] < lW) lW = C.l[i]; }
    if (tr === 1) up[i] = ++cnt; else if (tr === -1) dn[i] = -(++cnt);
  }
  return { up: up, dn: dn, buy: buy, sell: sell };
});

/* ---------------- Markos Katsanos ---------------- */

X2('katrate', { pane: true, p: { len: 130, ma: 100 }, b: { len: [10, 500] }, plots: [['v', 'step', '#facc15']], levels: [4, 2, 0], range: [0, 4] }, function (C, q, L) {
  var n = C.c.length, c = C.c, vf = L.ema(B23.vfi(C, q.len, 0.2, 2.5), 3), m = L.sma(c, q.ma), bl = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (ok(m[i])) bl[i] = c[i] < m[i] ? 1 : 0;
  var st = L.sum(bl, 63);
  for (i = 4; i < n; i++) if (ok(vf[i]) && ok(st[i]) && ok(m[i - 4])) o[i] = (vf[i] > 0 ? 1 : 0) + (c[i] > m[i] ? 1 : 0) + (m[i] > m[i - 4] ? 1 : 0) + (st[i] < 7 ? 1 : 0);
  return { v: o };
});

/* ---------------- Ken Calhoun ---------------- */

X2('calatrbo', { p: { atr: 14, len: 14, ma: 100, mult: 1.5, wrlb: 5 }, b: { wrlb: [1, 100] }, plots: [['ma', 'line', '#f59e0b']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.sma(L.tr(C.h, C.l, c), q.atr), m = L.sma(c, q.ma), rg = arr(n), buy = arr(n), i, k;
  for (i = 0; i < n; i++) rg[i] = C.h[i] - C.l[i];
  var ra = L.sma(rg, q.wrlb);
  for (i = Math.max(1, q.len); i < n; i++) {
    if (!B23.up(c, m, i) || !ok(at[i]) || !ok(ra[i]) || !(rg[i] > ra[i] * q.mult)) continue;
    var hi = -Infinity, g = true; for (k = 1; k <= q.len; k++) { if (!ok(at[i - k])) { g = false; break; } if (at[i - k] > hi) hi = at[i - k]; }
    if (g && at[i] >= hi) buy[i] = 1;
  }
  return { ma: m, buy: buy };
});

X2('caladxbo', { p: { len: 14, adxth: 40, volavg: 20, volmul: 1.1 }, b: { adxth: [1, 99], volmul: [0, 20, 1] }, plots: [], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len).adx, va = L.sma(C.v, q.volavg), buy = arr(n);
  for (var i = 1; i < n; i++) if (B23.upk(a, q.adxth, i) && ok(va[i]) && C.v[i] >= va[i] * q.volmul) buy[i] = 1;
  return { buy: buy };
});

X2('calgcbo', { p: { fast: 50, slow: 200, len: 20, volmul: 1.5 }, b: { volmul: [0, 20, 1] }, sparse: true, plots: [['fast', 'line', '#38bdf8'], ['slow', 'line', '#fb923c'], ['lvl', 'step', '#facc15']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'exit', below: false, color: '#fb923c', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, f = L.sma(c, q.fast), s = L.sma(c, q.slow), hh = L.highest(C.h, q.len), va = L.sma(C.v, q.fast), lvl = arr(n), buy = arr(n), ex = arr(n), armed = false, bo = N, pos = 0;
  for (var i = 1; i < n; i++) {
    if (B23.up(f, s, i)) { bo = hh[i]; armed = true; }
    if (B23.dn(f, s, i)) armed = false;
    if (pos && B23.dn(c, f, i)) { ex[i] = 1; pos = 0; }
    else if (armed && !pos && c[i] > bo && ok(va[i]) && C.v[i] >= va[i] * q.volmul) { buy[i] = 1; pos = 1; armed = false; }
    if (armed) lvl[i] = bo;
  }
  return { fast: f, slow: s, lvl: lvl, buy: buy, exit: ex };
});

X2('cal4day', { p: { maxwait: 2 }, b: { maxwait: [1, 20] }, sparse: true, plots: [['lvl', 'step', '#facc15']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, o = C.o, lvl = arr(n), buy = arr(n), pb = -1, bs = N, i;
  function pat(j) { return j >= 3 && c[j] > o[j] && c[j - 1] > o[j - 1] && c[j - 2] > o[j - 2] && c[j - 3] > o[j - 3]; }
  for (i = 0; i < n; i++) {
    if (pb >= 0 && i > pb && i - pb <= q.maxwait && C.h[i] > bs) { buy[i] = 1; pb = -1; }
    if (pat(i) && !pat(i - 1)) { pb = i; bs = Math.max(C.h[i], C.h[i - 1], C.h[i - 2], C.h[i - 3]); }
    if (pb >= 0 && i - pb < q.maxwait) lvl[i] = bs;
  }
  return { lvl: lvl, buy: buy };
});

X2('calmr', { p: { len: 20, ma: 50 }, plots: [['up', 'line', '#60a5fa'], ['lo', 'line', '#60a5fa'], ['trig', 'line', '#facc15'], ['ma', 'line', '#f59e0b']], shapes: B23.sh() }, function (C, q, L) {
  var n = C.c.length, c = C.c, ub = L.highest(C.h, q.len), lb = L.lowest(C.l, q.len), m = L.sma(c, q.ma), tg = arr(n), buy = arr(n), sell = arr(n);
  var hr = N, lr = N, lok = false, sok = false, plok = false, psok = false;
  for (var i = q.len - 1; i < n; i++) {
    if (C.l[i] === lb[i]) { lr = C.l[i]; lok = false; sok = true; }
    if (C.h[i] === ub[i]) { hr = C.h[i]; lok = true; sok = false; }
    if (ok(hr) && ok(lr)) tg[i] = 0.5 * (hr + lr);
    if (ok(m[i]) && ok(tg[i]) && ok(tg[i - 1])) {
      if (plok && lok && c[i] > tg[i] && c[i - 1] <= tg[i - 1] && c[i] > m[i]) { buy[i] = 1; lok = false; }
      else if (psok && sok && c[i] < tg[i] && c[i - 1] >= tg[i - 1] && c[i] < m[i]) { sell[i] = 1; sok = false; }
    }
    plok = lok; psok = sok;
  }
  return { up: ub, lo: lb, trig: tg, ma: m, buy: buy, sell: sell };
});

/* ---------------- Pawel Kosinski ---------------- */

X2('bbengulf', { p: { len: 20, mult: 2 }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, o = C.o, b = L.bb(c, q.len, q.mult), buy = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(b.lo[i]) || !ok(b.lo[i - 1])) continue;
    var eng = c[i] > o[i] && c[i - 1] < o[i - 1] && c[i] > o[i - 1] && o[i] < c[i - 1];
    if (eng && c[i - 1] < b.lo[i - 1] && c[i] > b.lo[i] && C.l[i] < b.lo[i]) buy[i] = 1;
  }
  return { up: b.up, mid: b.mid, lo: b.lo, buy: buy };
});

/* ---------------- Anthony Garner ---------------- */

X2('garnerzs', { pane: true, p: { len: 10, fast: 10, slow: 100, zent: 1, zexit: 0.5 }, b: { len: [2, 500], zent: [0.1, 5, 1], zexit: [0, 5, 1] }, plots: [['z', 'line', '#38bdf8']], levels: [1, 0.5, 0, -0.5, -1], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }, { key: 'exit', below: false, color: '#fb923c', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, m = L.sma(c, q.len), f = L.sma(c, q.fast), s = L.sma(c, q.slow), z = arr(n), buy = arr(n), sell = arr(n), ex = arr(n), pos = 0, i, k;
  for (i = q.len - 1; i < n; i++) {
    if (!ok(m[i])) continue;
    var ss = 0; for (k = 0; k < q.len; k++) ss += (c[i - k] - m[i]) * (c[i - k] - m[i]);
    var sd = Math.sqrt(ss / (q.len - 1));
    if (sd > 1e-12 * Math.max(1, Math.abs(m[i]))) z[i] = (c[i] - m[i]) / sd;
  }
  for (i = 1; i < n; i++) {
    if (!ok(f[i]) || !ok(s[i])) continue;
    if (pos === 1) { if (B23.dn(f, s, i) || B23.upk(z, -q.zexit, i)) { ex[i] = 1; pos = 0; } }
    else if (pos === -1) { if (B23.up(f, s, i) || B23.dnk(z, q.zexit, i)) { ex[i] = 1; pos = 0; } }
    else if (B23.dnk(z, -q.zent, i) && f[i] > s[i]) { buy[i] = 1; pos = 1; }
    else if (B23.upk(z, q.zent, i) && f[i] < s[i]) { sell[i] = 1; pos = -1; }
  }
  return { z: z, buy: buy, sell: sell, exit: ex };
});

/* ---------------- Kevin Luo ---------------- */

X2('luorsi', { pane: true, p: { rsi: 14, lo: 30, hi: 70, luoret: 20 }, b: { lo: [1, 99], hi: [1, 99], luoret: [1, 90, 1] }, plots: [['v', 'line', '#c084fc']], levels: [70, 50, 30], range: [0, 100], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'exit', below: false, color: '#fb923c', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, r = L.rsi(c, q.rsi), buy = arr(n), ex = arr(n), dir = 0, sp = N, pos = 0, up = 1 + q.luoret / 100, dn = 1 - q.luoret / 100;
  for (var i = 2; i < n; i++) {
    var j = i - 1, p = N, hi = false;
    if (c[j] > c[j - 1] && c[j] >= c[i]) { p = c[j]; hi = true; }
    else if (c[j] < c[j - 1] && c[j] <= c[i]) p = c[j];
    if (ok(p)) {
      if (!ok(sp)) sp = p;
      else if (hi) { if (dir <= 0 && p >= sp * up) { dir = 1; sp = p; } else if (dir === 1 && p >= sp) sp = p; }
      else { if (dir >= 0 && p <= sp * dn) { dir = -1; sp = p; } else if (dir === -1 && p <= sp) sp = p; }
    }
    if (pos) { if (B23.upk(r, q.hi, i) || dir === -1) { ex[i] = 1; pos = 0; } }
    else if (B23.dnk(r, q.lo, i) && dir === 1) { buy[i] = 1; pos = 1; }
  }
  return { v: r, buy: buy, exit: ex };
});

/* ---------------- David Cline ---------------- */

X2('condcandle', { pane: true, p: { len: 12, segs: 5 }, b: { len: [2, 200], segs: [2, 20] }, plots: [['ho', 'step', '#34d399'], ['hc', 'step', '#fb923c'], ['ol', 'step', '#38bdf8']] }, function (C, q, L) {
  var n = C.c.length, rg = arr(n), ho = arr(n), hc = arr(n), ol = arr(n), i;
  for (i = 0; i < n; i++) rg[i] = C.h[i] - C.l[i];
  var ar = L.sma(rg, q.len), sg = 100 / q.segs;
  for (i = 0; i < n; i++) {
    if (!ok(ar[i]) || !(ar[i] > 0) || !(rg[i] > 0)) continue;
    var rm = Math.min(1, rg[i] / ar[i]), cr = rg[i] / 100;
    ho[i] = Math.floor((C.h[i] - C.o[i]) / cr * rm / sg + 0.5);
    hc[i] = Math.floor((C.h[i] - C.c[i]) / cr * rm / sg + 0.5);
    ol[i] = Math.floor((C.o[i] - C.l[i]) / cr * rm / sg + 0.5);
  }
  return { ho: ho, hc: hc, ol: ol };
});
