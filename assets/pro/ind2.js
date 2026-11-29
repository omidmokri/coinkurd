/* entekhab.net — /market/ community library: 300 of TradingView's most-used open-source indicators,
   each written here from its author's published method (the picker credits the author and the licence; no code is copied).
   BUILT by scripts/build_ind2.py from scripts/ind2/ — never edit by hand. Checked by tests/test_ind2.js. */
(function (root) {
  'use strict';
  var P = root.PRO = root.PRO || {}, I = P.ind; if (!I || !I.X) return;
  var L = I.lib, N = NaN, ok = L.ok, arr = L.arr;
  function X2(id, def, f) { I.DEF[id] = def; I.X[id] = f; }
/* sample (kept as the pattern for the others): Kaufman Adaptive Moving Average */
X2('kama', { p: { len: 10, fast: 2, slow: 30 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q) {
  var n = C.c.length, o = arr(n), a = N, fs = 2 / (q.fast + 1), ss = 2 / (q.slow + 1);
  for (var i = q.len; i < n; i++) {
    var ch = Math.abs(C.c[i] - C.c[i - q.len]), vol = 0;
    for (var k = 0; k < q.len; k++) vol += Math.abs(C.c[i - k] - C.c[i - k - 1]);
    var er = vol ? ch / vol : 0, sc = Math.pow(er * (fs - ss) + ss, 2);
    a = ok(a) ? a + sc * (C.c[i] - a) : C.c[i - 1] + sc * (C.c[i] - C.c[i - 1]); o[i] = a;
  }
  return { v: o };
});

/* batch 01: 50 community indicators, each written from its author's published method (no code copied) */
var B1 = {
  hlc3: function (C) { var o = arr(C.c.length); for (var i = 0; i < o.length; i++) o[i] = (C.h[i] + C.l[i] + C.c[i]) / 3; return o; },
  /* Hull MA as in TradingView: the last WMA length is round(sqrt(len)) (the shared L.hma floors it) */
  hma: function (x, n) { return L.wma(L.map2(L.wma(x, Math.max(1, Math.floor(n / 2))), L.wma(x, n), function (p, q) { return 2 * p - q; }), Math.max(1, Math.round(Math.sqrt(n)))); },
  cl: function (x, a, b) { return x < a ? a : x > b ? b : x; },
  /* TradingView-style pivots: x[j] strictly beyond the `left` bars before it and at least as extreme as the `right` bars after it */
  pivH: function (x, j, left, right) { if (j < left || j + right >= x.length || !ok(x[j])) return false; for (var k = 1; k <= left; k++) { if (!ok(x[j - k]) || !(x[j] > x[j - k])) return false; } for (k = 1; k <= right; k++) { if (!ok(x[j + k]) || !(x[j] >= x[j + k])) return false; } return true; },
  pivL: function (x, j, left, right) { if (j < left || j + right >= x.length || !ok(x[j])) return false; for (var k = 1; k <= left; k++) { if (!ok(x[j - k]) || !(x[j] < x[j - k])) return false; } for (k = 1; k <= right; k++) { if (!ok(x[j + k]) || !(x[j] <= x[j + k])) return false; } return true; },
  /* trailing stops used by OTT / PMax: m = the average, f = offset series; returns { line, dir, lo, sh } */
  stops: function (m, f) {
    var n = m.length, line = arr(n), dir = arr(n), lo = arr(n), sh = arr(n), pl = N, ps = N, d = 1;
    for (var i = 0; i < n; i++) {
      if (!ok(m[i]) || !ok(f[i])) continue;
      var l = m[i] - f[i], s = m[i] + f[i], lp = ok(pl) ? pl : l, sp = ok(ps) ? ps : s;
      if (m[i] > lp) l = Math.max(l, lp);
      if (m[i] < sp) s = Math.min(s, sp);
      if (d === -1 && m[i] > sp) d = 1; else if (d === 1 && m[i] < lp) d = -1;
      lo[i] = l; sh[i] = s; dir[i] = d; line[i] = d === 1 ? l : s; pl = l; ps = s;
    }
    return { line: line, dir: dir, lo: lo, sh: sh };
  },
  /* QQE core: smoothed RSI and its volatility trailing line (Pine cross() fires in both directions) */
  qqe: function (c, rl, sf, fac) {
    var n = c.length, r = L.ema(L.rsi(c, rl), sf), w = 2 * rl - 1, a = arr(n), i;
    for (i = 1; i < n; i++) if (ok(r[i]) && ok(r[i - 1])) a[i] = Math.abs(r[i - 1] - r[i]);
    var d = L.ema(L.ema(a, w), w), tl = arr(n), lb = arr(n), sb = arr(n), tr = 1;
    function cr(x1, x0, y1, y0) { return ok(x1) && ok(x0) && ok(y1) && ok(y0) && ((x1 > y1 && x0 <= y0) || (x1 < y1 && x0 >= y0)); }
    for (i = 0; i < n; i++) {
      if (!ok(r[i]) || !ok(d[i])) continue;
      var dar = d[i] * fac, nl = r[i] - dar, ns = r[i] + dar, lbp = i ? lb[i - 1] : N, sbp = i ? sb[i - 1] : N, rp = i ? r[i - 1] : N;
      lb[i] = ok(lbp) && ok(rp) && rp > lbp && r[i] > lbp ? Math.max(lbp, nl) : nl;
      sb[i] = ok(sbp) && ok(rp) && rp < sbp && r[i] < sbp ? Math.min(sbp, ns) : ns;
      if (cr(r[i], rp, sbp, i > 1 ? sb[i - 2] : N)) tr = 1;
      else if (cr(lbp, i > 1 ? lb[i - 2] : N, r[i], rp)) tr = -1;
      tl[i] = tr === 1 ? lb[i] : sb[i];
    }
    return { rsi: r, tl: tl };
  }
};

X2('lorentz', { p: { knn: 8, kback: 500 }, b: { knn: [1, 30], kback: [50, 4000] }, plots: [], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'L' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L, bars) {
  var n = C.c.length, c = C.c, i, j, f = [], buy = arr(n), sell = arr(n);
  var ap = B1.hlc3(C), esa = L.ema(ap, 10), ad = arr(n);
  for (i = 0; i < n; i++) if (ok(esa[i])) ad[i] = Math.abs(ap[i] - esa[i]);
  var dd = L.ema(ad, 10), wt = arr(n);
  for (i = 0; i < n; i++) if (ok(esa[i]) && ok(dd[i]) && dd[i] > 0) wt[i] = (ap[i] - esa[i]) / (0.015 * dd[i]);
  wt = L.ema(wt, 11);
  var r14 = L.rsi(c, 14), r9 = L.rsi(c, 9), cc = L.cci(C.h, C.l, c, 20), ax = L.adx(C.h, C.l, c, 20, 20).adx;
  for (i = 0; i < n; i++) f.push(ok(r14[i]) && ok(r9[i]) && ok(cc[i]) && ok(ax[i]) && ok(wt[i]) ? [r14[i], r9[i], B1.cl((cc[i] + 200) / 4, 0, 100), ax[i], B1.cl((wt[i] + 100) / 2, 0, 100)] : null);
  var st = 0, dist = new Array(q.knn), lab = new Array(q.knn);
  for (i = 0; i < n; i++) {
    var fi = f[i]; if (!fi) continue;
    var cnt = 0, lo = Math.max(0, i - q.kback); lo += (4 - lo % 4) % 4;
    for (j = lo; j <= i - 4; j += 4) {
      var fj = f[j]; if (!fj) continue;
      var d = Math.log(1 + Math.abs(fi[0] - fj[0])) + Math.log(1 + Math.abs(fi[1] - fj[1])) + Math.log(1 + Math.abs(fi[2] - fj[2])) + Math.log(1 + Math.abs(fi[3] - fj[3])) + Math.log(1 + Math.abs(fi[4] - fj[4]));
      var y = c[j + 4] > c[j] ? 1 : c[j + 4] < c[j] ? -1 : 0;
      if (cnt < q.knn) { var p = cnt++; while (p > 0 && dist[p - 1] > d) { dist[p] = dist[p - 1]; lab[p] = lab[p - 1]; p--; } dist[p] = d; lab[p] = y; }
      else if (d < dist[q.knn - 1]) { p = q.knn - 1; while (p > 0 && dist[p - 1] > d) { dist[p] = dist[p - 1]; lab[p] = lab[p - 1]; p--; } dist[p] = d; lab[p] = y; }
    }
    if (!cnt) continue;
    var pr = 0; for (j = 0; j < cnt; j++) pr += lab[j];
    var th = Math.max(1, Math.ceil(cnt / 2));   /* a clear majority (75% of the neighbours) is needed to change the state */
    var ns = pr >= th ? 1 : pr <= -th ? -1 : st;
    if (ns !== st && st !== 0) { if (ns > 0) buy[i] = 1; else sell[i] = 1; }
    st = ns;
  }
  return { buy: buy, sell: sell };
});

X2('wae', { pane: true, p: { fast: 20, slow: 40, waes: 150, len: 20, mult: 2 }, b: { waes: [1, 2000], mult: [0.1, 20, 1] }, plots: [['v', 'hist', ''], ['e', 'line', '#fb923c'], ['dz', 'line', 'rgba(156,163,175,.7)']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, a = L.ema(C.c, q.fast), b = L.ema(C.c, q.slow), m = arr(n), v = arr(n), e = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) m[i] = a[i] - b[i];
  var bb = L.bb(C.c, q.len, q.mult), dz = L.rma(L.tr(C.h, C.l, C.c), 100);
  for (i = 1; i < n; i++) if (ok(m[i]) && ok(m[i - 1])) v[i] = (m[i] - m[i - 1]) * q.waes;
  for (i = 0; i < n; i++) { if (ok(bb.up[i])) e[i] = bb.up[i] - bb.lo[i]; if (ok(dz[i])) dz[i] *= 3.7; }
  return { v: v, e: e, dz: dz };
});

X2('vmcb', { pane: true, p: { n1: 9, n2: 12, smooth: 3, len: 60 }, plots: [['vw', 'hist', ''], ['wt1', 'line', '#38bdf8'], ['wt2', 'line', '#c084fc'], ['mf', 'line', '#f59e0b']], levels: [60, 53, 0, -53, -60], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, ap = B1.hlc3(C), esa = L.ema(ap, q.n1), ad = arr(n), i;
  for (i = 0; i < n; i++) if (ok(esa[i])) ad[i] = Math.abs(ap[i] - esa[i]);
  var d = L.ema(ad, q.n1), ci = arr(n);
  for (i = 0; i < n; i++) if (ok(esa[i]) && ok(d[i]) && d[i] > 0) ci[i] = (ap[i] - esa[i]) / (0.015 * d[i]);
  var w1 = L.ema(ci, q.n2), w2 = L.sma(w1, q.smooth), vw = arr(n), raw = arr(n), buy = arr(n), sell = arr(n);
  for (i = 0; i < n; i++) { if (ok(w1[i]) && ok(w2[i])) vw[i] = w1[i] - w2[i]; raw[i] = C.h[i] !== C.l[i] ? (C.c[i] - C.o[i]) / (C.h[i] - C.l[i]) * 150 : 0; }
  var mf = L.sma(raw, q.len);
  for (i = 0; i < n; i++) if (ok(mf[i])) mf[i] -= 2.5;
  for (i = 1; i < n; i++) if (ok(w1[i]) && ok(w2[i]) && ok(w1[i - 1]) && ok(w2[i - 1])) {
    if (w1[i] > w2[i] && w1[i - 1] <= w2[i - 1] && w2[i] <= -53) buy[i] = 1;
    if (w1[i] < w2[i] && w1[i - 1] >= w2[i - 1] && w2[i] >= 53) sell[i] = 1;
  }
  return { vw: vw, wt1: w1, wt2: w2, mf: mf, buy: buy, sell: sell };
});

X2('sqzpro', { sparse: true, pane: true, p: { len: 20, mult: 2 }, plots: [['v', 'hist', ''], ['g', 'dots', '#34d399'], ['k', 'dots', 'rgba(156,163,175,.8)'], ['r', 'dots', '#ff5a4d'], ['o', 'dots', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), ma = L.sma(C.c, q.len), rg = L.sma(L.tr(C.h, C.l, C.c), q.len), hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len);
  var src = arr(n), g = arr(n), k = arr(n), r = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) {
    if (ok(hh[i]) && ok(ma[i])) src[i] = C.c[i] - ((hh[i] + ll[i]) / 2 + ma[i]) / 2;
    if (!ok(b.up[i]) || !ok(rg[i])) continue;
    var inK = function (m) { return b.lo[i] > ma[i] - rg[i] * m && b.up[i] < ma[i] + rg[i] * m; };
    if (inK(1)) o[i] = 0; else if (inK(1.5)) r[i] = 0; else if (inK(2)) k[i] = 0; else g[i] = 0;
  }
  return { v: L.linreg(src, q.len, 0), g: g, k: k, r: r, o: o };
});

X2('tmagic', { sparse: true, p: { len: 20, atr: 5, mult: 1 }, plots: [['up', 'line', '#2962ff'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, cc = L.cci(C.h, C.l, C.c, q.len), at = L.sma(L.tr(C.h, C.l, C.c), q.atr), mt = arr(n), dir = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) {
    if (!ok(cc[i]) || !ok(at[i])) continue;
    var pv = i ? mt[i - 1] : N, up = C.l[i] - at[i] * q.mult, dn = C.h[i] + at[i] * q.mult;
    mt[i] = cc[i] >= 0 ? (ok(pv) && up < pv ? pv : up) : (ok(pv) && dn > pv ? pv : dn);
    dir[i] = cc[i] >= 0 ? 1 : -1;
    if (i && ok(dir[i - 1])) { if (dir[i] === 1 && dir[i - 1] === -1) buy[i] = 1; if (dir[i] === -1 && dir[i - 1] === 1) sell[i] = 1; }
  }
  var t = L.trail(dir, mt);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

X2('ott', { p: { len: 2, pct: 1.4 }, plots: [['ott', 'line', '#fb923c'], ['var', 'line', '#38bdf8']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, va = arr(n), al = 2 / (q.len + 1), up = arr(n), dn = arr(n), i, k;
  for (i = 1; i < n; i++) { up[i] = Math.max(c[i] - c[i - 1], 0); dn[i] = Math.max(c[i - 1] - c[i], 0); }
  var su = L.sum(up, 9), sd = L.sum(dn, 9), pv = N;
  for (i = 0; i < n; i++) {
    if (!ok(pv)) pv = c[i];
    var cmo = ok(su[i]) && ok(sd[i]) && su[i] + sd[i] > 0 ? Math.abs((su[i] - sd[i]) / (su[i] + sd[i])) : 0;
    pv = al * cmo * c[i] + (1 - al * cmo) * pv; va[i] = pv;
  }
  var f = arr(n); for (i = 0; i < n; i++) f[i] = va[i] * q.pct * 0.01;
  var s = B1.stops(va, f), ott = arr(n), buy = arr(n), sell = arr(n);
  for (i = 0; i < n; i++) if (ok(s.line[i])) ott[i] = va[i] > s.line[i] ? s.line[i] * (200 + q.pct) / 200 : s.line[i] * (200 - q.pct) / 200;
  for (i = 3; i < n; i++) if (ok(ott[i - 2]) && ok(ott[i - 3])) {
    if (va[i] > ott[i - 2] && va[i - 1] <= ott[i - 3]) buy[i] = 1;
    if (va[i] < ott[i - 2] && va[i - 1] >= ott[i - 3]) sell[i] = 1;
  }
  return { ott: ott, 'var': va, buy: buy, sell: sell };
});

X2('pmax', { sparse: true, p: { len: 10, atr: 10, mult: 3 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ma', 'line', 'rgba(229,231,235,.8)']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, m = L.ema(L.hl2(C.h, C.l), q.len), at = L.atr(C.h, C.l, C.c, q.atr), f = arr(n), i;
  for (i = 0; i < n; i++) if (ok(at[i])) f[i] = at[i] * q.mult;
  var s = B1.stops(m, f), t = L.trail(s.dir, s.line), buy = arr(n), sell = arr(n);
  for (i = 1; i < n; i++) if (ok(s.line[i]) && ok(s.line[i - 1]) && ok(m[i - 1])) {
    if (m[i] > s.line[i] && m[i - 1] <= s.line[i - 1]) buy[i] = 1;
    if (m[i] < s.line[i] && m[i - 1] >= s.line[i - 1]) sell[i] = 1;
  }
  return { up: t.up, dn: t.dn, ma: m, buy: buy, sell: sell };
});

X2('twinrf', { sparse: true, p: { per: 27, mult: 1.6, rf2per: 55, rf2mult: 2 }, b: { rf2per: [2, 500], rf2mult: [0.1, 20, 1], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, i;
  function rf(per, m) {
    var ad = arr(n); for (i = 1; i < n; i++) ad[i] = Math.abs(c[i] - c[i - 1]);
    var r = L.ema(L.ema(ad, per), per * 2 - 1), f = arr(n), pv = N;
    for (i = 0; i < n; i++) {
      if (!ok(r[i])) continue; var rr = r[i] * m;
      if (!ok(pv)) { pv = c[i]; f[i] = pv; continue; }
      if (c[i] > pv) { var t = c[i] - rr; pv = t < pv ? pv : t; } else { t = c[i] + rr; pv = t > pv ? pv : t; }
      f[i] = pv;
    }
    return f;
  }
  var f1 = rf(q.per, q.mult), f2 = rf(q.rf2per, q.rf2mult), fl = arr(n), dir = arr(n), buy = arr(n), sell = arr(n), upw = 0, dnw = 0, ini = 0;
  for (i = 0; i < n; i++) {
    if (!ok(f1[i]) || !ok(f2[i])) continue; fl[i] = (f1[i] + f2[i]) / 2;
    if (!ok(fl[i - 1])) { continue; }
    if (fl[i] > fl[i - 1]) { upw++; dnw = 0; } else if (fl[i] < fl[i - 1]) { dnw++; upw = 0; }
    var lc = c[i] > fl[i] && c[i] !== c[i - 1] && upw > 0, sc = c[i] < fl[i] && c[i] !== c[i - 1] && dnw > 0, pi = ini;
    ini = lc ? 1 : sc ? -1 : ini;
    if (lc && pi === -1) buy[i] = 1; if (sc && pi === 1) sell[i] = 1;
    dir[i] = fl[i] >= fl[i - 1] ? 1 : -1;
  }
  var t2 = L.trail(dir, fl);
  return { up: t2.up, dn: t2.dn, buy: buy, sell: sell };
});

X2('coral', { sparse: true, p: { len: 21, ccd: 0.4 }, b: { ccd: [0.01, 1, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, d = q.ccd, di = (q.len - 1) / 2 + 1, c1 = 2 / (di + 1), c2 = 1 - c1;
  var k3 = 3 * (d * d + d * d * d), k4 = -3 * (2 * d * d + d + d * d * d), k5 = 3 * d + 1 + d * d * d + 3 * d * d, k6 = -d * d * d;
  var s = [N, N, N, N, N, N], o = arr(n), dir = arr(n), i, j;
  for (i = 0; i < n; i++) {
    if (!ok(s[0])) { for (j = 0; j < 6; j++) s[j] = C.c[i]; }
    s[0] = c1 * C.c[i] + c2 * s[0];
    for (j = 1; j < 6; j++) s[j] = c1 * s[j - 1] + c2 * s[j];
    if (i >= q.len) { o[i] = k6 * s[5] + k3 * s[4] + k4 * s[3] + k5 * s[2]; }
    if (ok(o[i]) && ok(o[i - 1])) dir[i] = o[i] >= o[i - 1] ? 1 : -1;
  }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

X2('imacd', { pane: true, p: { len: 34, sig: 9 }, plots: [['md', 'hist', ''], ['sb', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, src = B1.hlc3(C), hi = L.rma(C.h, q.len), lo = L.rma(C.l, q.len), mi = L.dema(src, q.len), md = arr(n), i;
  for (i = 0; i < n; i++) if (ok(hi[i]) && ok(lo[i]) && ok(mi[i])) md[i] = mi[i] > hi[i] ? mi[i] - hi[i] : mi[i] < lo[i] ? mi[i] - lo[i] : 0;
  return { md: md, sb: L.sma(md, q.sig) };
});

X2('sslh', { sparse: true, p: { len: 60, atr: 14, mult: 0.2 }, b: { mult: [0.1, 20, 1] }, plots: [['bu', 'line', '#34d399'], ['bd', 'line', '#ff5a4d'], ['su', 'line', 'rgba(52,211,153,.55)'], ['sd', 'line', 'rgba(255,90,77,.55)']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, bs = B1.hma(c, q.len), at = L.atr(C.h, C.l, c, q.atr), hh = B1.hma(C.h, q.len), ll = B1.hma(C.l, q.len);
  var st = arr(n), hl = arr(n), su = arr(n), sd = arr(n), buy = arr(n), sell = arr(n), cur = 0, hv = 0, i;
  for (i = 0; i < n; i++) {
    if (ok(bs[i]) && ok(at[i])) { if (c[i] > bs[i] + at[i] * q.mult) cur = 1; else if (c[i] < bs[i] - at[i] * q.mult) cur = -1; st[i] = cur || 1; }
    if (ok(hh[i]) && ok(ll[i])) {
      var pv = hv; hv = c[i] > hh[i] ? 1 : c[i] < ll[i] ? -1 : hv; hl[i] = hv;
      su[i] = hv < 0 ? ll[i] : hh[i]; sd[i] = hv < 0 ? hh[i] : ll[i];
      if (hv === 1 && pv !== 1 && ok(bs[i]) && c[i] > bs[i]) buy[i] = 1;
      if (hv === -1 && pv !== -1 && ok(bs[i]) && c[i] < bs[i]) sell[i] = 1;
    }
  }
  var t = L.trail(st, bs);
  return { bu: t.up, bd: t.dn, su: su, sd: sd, buy: buy, sell: sell };
});

X2('qqemod', { pane: true, p: { rsi: 6, sf: 5, qqe: 3, qqe2: 1.61, len: 50, mult: 0.35, qthr: 3 }, b: { qqe2: [0.1, 10, 1], mult: [0.1, 20, 1], qthr: [0, 50, 1] }, plots: [['v', 'hist', ''], ['tl', 'line', 'rgba(229,231,235,.8)']], levels: [0], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, a = B1.qqe(C.c, q.rsi, q.sf, q.qqe), b = B1.qqe(C.c, q.rsi, q.sf, q.qqe2), x = arr(n), v = arr(n), tl = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) { if (ok(a.tl[i])) x[i] = a.tl[i] - 50; if (ok(b.rsi[i])) v[i] = b.rsi[i] - 50; if (ok(b.tl[i])) tl[i] = b.tl[i] - 50; }
  var basis = L.sma(x, q.len), dev = L.stdev(x, q.len), pg = false, pr = false;
  for (i = 0; i < n; i++) {
    if (!ok(basis[i]) || !ok(v[i]) || !ok(a.rsi[i])) continue;
    var up = basis[i] + q.mult * dev[i], lo = basis[i] - q.mult * dev[i], r1 = a.rsi[i] - 50;
    var g = v[i] > q.qthr && r1 > up, r = v[i] < -q.qthr && r1 < lo;
    if (g && !pg) buy[i] = 1; if (r && !pr) sell[i] = 1; pg = g; pr = r;
  }
  return { v: v, tl: tl, buy: buy, sell: sell };
});

X2('ewo', { pane: true, p: { fast: 5, slow: 35 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.hl2(C.h, C.l);
  return { v: L.map2(L.sma(m, q.fast), L.sma(m, q.slow), function (a, b) { return a - b; }) };
});

X2('lrsi', { pane: true, p: { gamma: 0.5 }, b: { gamma: [0, 0.99, 1] }, plots: [['v', 'line', '#38bdf8']], levels: [0.8, 0.5, 0.2], range: [0, 1] }, function (C, q) {
  var n = C.c.length, g = q.gamma, o = arr(n), l0 = N, l1 = N, l2 = N, l3 = N;
  for (var i = 0; i < n; i++) {
    var p0 = l0, p1 = l1, p2 = l2, p3 = l3, x = C.c[i];
    if (!ok(p0)) { p0 = p1 = p2 = p3 = x; }
    l0 = (1 - g) * x + g * p0; l1 = -g * l0 + p0 + g * p1; l2 = -g * l1 + p1 + g * p2; l3 = -g * l2 + p2 + g * p3;
    var cu = 0, cd = 0;
    if (l0 >= l1) cu += l0 - l1; else cd += l1 - l0;
    if (l1 >= l2) cu += l1 - l2; else cd += l2 - l1;
    if (l2 >= l3) cu += l2 - l3; else cd += l3 - l2;
    if (i >= 5) o[i] = cu + cd !== 0 ? cu / (cu + cd) : 0.5;
  }
  return { v: o };
});

X2('rsidiv', { pane: true, p: { len: 14, left: 5, right: 5 }, rp: 5, plots: [['rsi', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'Bull' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'Bear' }] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.len), bull = arr(n), bear = arr(n), pl = -1, ph = -1, i;
  for (i = q.right; i < n; i++) {
    var j = i - q.right;
    if (B1.pivL(r, j, q.left, q.right)) {
      if (pl >= 0 && j - pl >= 5 && j - pl <= 60 && r[j] > r[pl] && C.l[j] < C.l[pl]) bull[j] = 1;
      pl = j;
    }
    if (B1.pivH(r, j, q.left, q.right)) {
      if (ph >= 0 && j - ph >= 5 && j - ph <= 60 && r[j] < r[ph] && C.h[j] > C.h[ph]) bear[j] = 1;
      ph = j;
    }
  }
  return { rsi: r, bull: bull, bear: bear };
});

X2('tdseq', { p: {}, plots: [], shapes: [{ key: 's9b', below: true, color: '#34d399', text: '9' }, { key: 's9s', below: false, color: '#ff5a4d', text: '9' }, { key: 'c13b', below: true, color: '#2dd4bf', text: '13' }, { key: 'c13s', below: false, color: '#f472b6', text: '13' }] }, function (C) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, s9b = arr(n), s9s = arr(n), c13b = arr(n), c13s = arr(n), bs = 0, ss = 0;
  var cb = { on: false, cnt: 0, c8: N }, cs = { on: false, cnt: 0, c8: N }, i;
  for (i = 4; i < n; i++) {
    bs = c[i] < c[i - 4] ? bs + 1 : 0; ss = c[i] > c[i - 4] ? ss + 1 : 0;
    if (bs === 9) { s9b[i] = 1; cb.on = true; cb.cnt = 0; cb.c8 = N; cs.on = false; }
    if (ss === 9) { s9s[i] = 1; cs.on = true; cs.cnt = 0; cs.c8 = N; cb.on = false; }
    if (i >= 2) {
      if (cb.on && c[i] <= l[i - 2]) {
        if (cb.cnt < 12) { cb.cnt++; if (cb.cnt === 8) cb.c8 = c[i]; }
        else if (ok(cb.c8) && l[i] <= cb.c8) { c13b[i] = 1; cb.on = false; }
      }
      if (cs.on && c[i] >= h[i - 2]) {
        if (cs.cnt < 12) { cs.cnt++; if (cs.cnt === 8) cs.c8 = c[i]; }
        else if (ok(cs.c8) && h[i] >= cs.c8) { c13s[i] = 1; cs.on = false; }
      }
    }
  }
  return { s9b: s9b, s9s: s9s, c13b: c13b, c13s: c13s };
});

X2('t3', { sparse: true, p: { len: 5, t3vf: 0.7 }, b: { t3vf: [0, 1, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, a = q.t3vf, e = C.c, k, i;
  var chain = []; for (k = 0; k < 6; k++) { e = L.ema(e, q.len); chain.push(e); }
  var c1 = -a * a * a, c2 = 3 * a * a + 3 * a * a * a, c3 = -6 * a * a - 3 * a - 3 * a * a * a, c4 = 1 + 3 * a + a * a * a + 3 * a * a, o = arr(n), dir = arr(n);
  for (i = 0; i < n; i++) if (ok(chain[5][i])) { o[i] = c1 * chain[5][i] + c2 * chain[4][i] + c3 * chain[3][i] + c4 * chain[2][i]; if (ok(o[i - 1])) dir[i] = o[i] >= o[i - 1] ? 1 : -1; }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

X2('vidya', { sparse: true, p: { len: 9, vlen: 9 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, up = arr(n), dn = arr(n), i;
  for (i = 1; i < n; i++) { up[i] = Math.max(c[i] - c[i - 1], 0); dn[i] = Math.max(c[i - 1] - c[i], 0); }
  var su = L.sum(up, q.vlen), sd = L.sum(dn, q.vlen), al = 2 / (q.len + 1), o = arr(n), dir = arr(n), pv = N;
  for (i = 0; i < n; i++) {
    if (!ok(su[i]) || !ok(sd[i])) continue;
    var cmo = su[i] + sd[i] > 0 ? Math.abs((su[i] - sd[i]) / (su[i] + sd[i])) : 0;
    pv = ok(pv) ? al * cmo * c[i] + (1 - al * cmo) * pv : c[i]; o[i] = pv;
    if (ok(o[i - 1])) dir[i] = o[i] >= o[i - 1] ? 1 : -1;
  }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

X2('mavilim', { sparse: true, p: { mvf: 3, mvs: 5 }, b: { mvf: [1, 60], mvs: [1, 60] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, a = q.mvf, b = q.mvs, ls = [a, b], k, i;
  for (k = 2; k < 6; k++) ls.push(ls[k - 1] + ls[k - 2]);
  var x = C.c; for (k = 0; k < 6; k++) x = L.wma(x, ls[k]);
  var dir = arr(n); for (i = 1; i < n; i++) if (ok(x[i]) && ok(x[i - 1])) dir[i] = x[i] >= x[i - 1] ? 1 : -1;
  var t = L.trail(dir, x);
  return { up: t.up, dn: t.dn };
});

X2('ppst', { sparse: true, p: { left: 2, atr: 10, mult: 3 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, q.atr), P = q.left, ctr = N, tu = arr(n), td = arr(n), dir = arr(n), line = arr(n), buy = arr(n), sell = arr(n), tr = 1, i;
  for (i = 0; i < n; i++) {
    var j = i - P, pv = N;
    if (j >= 0) { if (B1.pivH(C.h, j, P, P)) pv = C.h[j]; else if (B1.pivL(C.l, j, P, P)) pv = C.l[j]; }
    if (ok(pv)) ctr = ok(ctr) ? (ctr * 2 + pv) / 3 : pv;
    if (!ok(ctr) || !ok(at[i])) continue;
    var up = ctr - q.mult * at[i], dn = ctr + q.mult * at[i], pu = i ? tu[i - 1] : N, pd = i ? td[i - 1] : N;
    tu[i] = ok(pu) && c[i - 1] > pu ? Math.max(up, pu) : up;
    td[i] = ok(pd) && c[i - 1] < pd ? Math.min(dn, pd) : dn;
    var pt = tr;
    if (ok(pd) && c[i] > pd) tr = 1; else if (ok(pu) && c[i] < pu) tr = -1;
    dir[i] = tr; line[i] = tr === 1 ? tu[i] : td[i];
    if (ok(pu) && tr === 1 && pt === -1) buy[i] = 1; if (ok(pu) && tr === -1 && pt === 1) sell[i] = 1;
  }
  var t = L.trail(dir, line);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

X2('st3', { sparse: true, p: { l1: 10, l2: 11, l3: 12, stm1: 1, stm2: 2, stm3: 3 }, b: { stm1: [0.1, 20, 1], stm2: [0.1, 20, 1], stm3: [0.1, 20, 1] }, plots: [['u1', 'line', 'rgba(52,211,153,.5)'], ['d1', 'line', 'rgba(255,90,77,.5)'], ['u2', 'line', 'rgba(52,211,153,.75)'], ['d2', 'line', 'rgba(255,90,77,.75)'], ['u3', 'line', '#34d399'], ['d3', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, a = L.supertrend(C.h, C.l, C.c, q.l1, q.stm1), b = L.supertrend(C.h, C.l, C.c, q.l2, q.stm2), c = L.supertrend(C.h, C.l, C.c, q.l3, q.stm3), i;
  function neg(d) { var o = arr(n); for (var k = 0; k < n; k++) if (ok(d[k])) o[k] = -d[k]; return o; }
  var ta = L.trail(neg(a.dir), a.line), tb = L.trail(neg(b.dir), b.line), tc = L.trail(neg(c.dir), c.line), buy = arr(n), sell = arr(n), ps = 0;
  for (i = 0; i < n; i++) {
    if (!ok(a.dir[i]) || !ok(b.dir[i]) || !ok(c.dir[i])) continue;
    var s = a.dir[i] + b.dir[i] + c.dir[i], st = s === -3 ? 1 : s === 3 ? -1 : ps;
    if (st === 1 && ps === -1) buy[i] = 1; if (st === -1 && ps === 1) sell[i] = 1; ps = st;
  }
  return { u1: ta.up, d1: ta.dn, u2: tb.up, d2: tb.dn, u3: tc.up, d3: tc.dn, buy: buy, sell: sell };
});

X2('tlb', { p: { len: 14, mult: 1 }, b: { len: [2, 100], mult: [0.1, 20, 1] }, breaks: true, plots: [['up', 'line', '#ff5a4d'], ['lo', 'line', '#34d399']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, P = q.len, at = L.atr(C.h, C.l, c, P), up = arr(n), lo = arr(n), buy = arr(n), sell = arr(n);
  var uv = N, lv = N, su = 0, sl = 0, upos = 0, dpos = 0, i;
  for (i = 0; i < n; i++) {
    var j = i - P, phv = N, plv = N, sp = ok(at[i]) ? at[i] / P * q.mult : N;
    if (j >= 0 && ok(sp)) { if (B1.pivH(C.h, j, P, P)) phv = C.h[j]; if (B1.pivL(C.l, j, P, P)) plv = C.l[j]; }
    if (ok(phv)) { uv = phv; su = sp; } else if (ok(uv)) uv -= su;
    if (ok(plv)) { lv = plv; sl = sp; } else if (ok(lv)) lv += sl;
    var pu = upos, pd = dpos;
    if (ok(uv)) { upos = ok(phv) ? 0 : c[i] > uv - su * P ? 1 : upos; up[i] = uv - su * P; }
    if (ok(lv)) { dpos = ok(plv) ? 0 : c[i] < lv + sl * P ? 1 : dpos; lo[i] = lv + sl * P; }
    if (upos > pu) buy[i] = 1; if (dpos > pd) sell[i] = 1;
  }
  return { up: up, lo: lo, buy: buy, sell: sell };
});

X2('techr', { pane: true, p: {}, plots: [['all', 'hist', ''], ['ma', 'line', '#38bdf8'], ['osc', 'line', '#fb923c']], levels: [0.5, 0.1, 0, -0.1, -0.5], range: [-1, 1], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, i, k, mas = [];
  [10, 20, 30, 50, 100, 200].forEach(function (p) { mas.push(L.ema(c, p)); mas.push(L.sma(c, p)); });
  mas.push(L.ichimoku(h, l, c, 9, 26, 52).base); mas.push(L.vwma(c, C.v, 20)); mas.push(B1.hma(c, 9));
  var rs = L.rsi(c, 14), st = L.stoch(h, l, c, 14, 3, 3), cc = L.cci(h, l, c, 20), ad = L.adx(h, l, c, 14, 14), mo = L.map2(L.sma(L.hl2(h, l), 5), L.sma(L.hl2(h, l), 34), function (a, b) { return a - b; });
  var mom = arr(n), mc = L.macd(c, 12, 26, 9), wr = L.willr(h, l, c, 14), e13 = L.ema(c, 13), uo = L.uo(h, l, c, 7, 14, 28);
  for (i = 10; i < n; i++) mom[i] = c[i] - c[i - 10];
  var ma = arr(n), os = arr(n), all = arr(n), buy = arr(n), sell = arr(n);
  for (i = 2; i < n; i++) {
    var ok200 = true, s = 0;
    for (k = 0; k < mas.length; k++) { if (!ok(mas[k][i])) { ok200 = false; break; } s += c[i] > mas[k][i] ? 1 : c[i] < mas[k][i] ? -1 : 0; }
    if (!ok200) continue;
    ma[i] = s / mas.length;
    var nv = 0, tot = 0;
    function add(x) { nv++; tot += x; }
    if (ok(rs[i]) && ok(rs[i - 1])) add(rs[i] < 30 && rs[i] > rs[i - 1] ? 1 : rs[i] > 70 && rs[i] < rs[i - 1] ? -1 : 0);
    if (ok(st.k[i]) && ok(st.d[i])) add(st.k[i] < 20 && st.d[i] < 20 && st.k[i] > st.d[i] ? 1 : st.k[i] > 80 && st.d[i] > 80 && st.k[i] < st.d[i] ? -1 : 0);
    if (ok(cc[i]) && ok(cc[i - 1])) add(cc[i] < -100 && cc[i] > cc[i - 1] ? 1 : cc[i] > 100 && cc[i] < cc[i - 1] ? -1 : 0);
    if (ok(ad.adx[i]) && ok(ad.pdi[i - 1]) && ok(ad.mdi[i - 1])) add(ad.adx[i] > 20 && ad.pdi[i] > ad.mdi[i] && ad.pdi[i - 1] <= ad.mdi[i - 1] ? 1 : ad.adx[i] > 20 && ad.pdi[i] < ad.mdi[i] && ad.pdi[i - 1] >= ad.mdi[i - 1] ? -1 : 0);
    if (ok(mo[i]) && ok(mo[i - 1]) && ok(mo[i - 2])) add((mo[i] > 0 && mo[i - 1] < 0) || (mo[i] > 0 && mo[i] > mo[i - 1] && mo[i - 2] > mo[i - 1]) ? 1 : (mo[i] < 0 && mo[i - 1] > 0) || (mo[i] < 0 && mo[i] < mo[i - 1] && mo[i - 2] < mo[i - 1]) ? -1 : 0);
    if (ok(mom[i]) && ok(mom[i - 1])) add(mom[i] > mom[i - 1] ? 1 : mom[i] < mom[i - 1] ? -1 : 0);
    if (ok(mc.macd[i]) && ok(mc.signal[i])) add(mc.macd[i] > mc.signal[i] ? 1 : mc.macd[i] < mc.signal[i] ? -1 : 0);
    if (ok(wr[i]) && ok(wr[i - 1])) add(wr[i] < -80 && wr[i] > wr[i - 1] ? 1 : wr[i] > -20 && wr[i] < wr[i - 1] ? -1 : 0);
    if (ok(e13[i]) && ok(e13[i - 1]) && ok(e13[i - 2])) {
      var bull = h[i] - e13[i], bear = l[i] - e13[i], bullp = h[i - 1] - e13[i - 1], bearp = l[i - 1] - e13[i - 1];
      add(e13[i] > e13[i - 1] && bear < 0 && bear > bearp ? 1 : e13[i] < e13[i - 1] && bull > 0 && bull < bullp ? -1 : 0);
    }
    if (ok(uo[i])) add(uo[i] > 70 ? 1 : uo[i] < 30 ? -1 : 0);
    os[i] = nv ? tot / nv : N;
    if (ok(os[i])) all[i] = (ma[i] + os[i]) / 2;
    if (ok(all[i]) && ok(all[i - 1])) { if (all[i] > 0.5 && all[i - 1] <= 0.5) buy[i] = 1; if (all[i] < -0.5 && all[i - 1] >= -0.5) sell[i] = 1; }
  }
  return { all: all, ma: ma, osc: os, buy: buy, sell: sell };
});

X2('lrc', { p: { len: 100, mult: 2 }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.07)'] }, function (C, q) {
  var n = C.c.length, P = q.len, up = arr(n), mid = arr(n), lo = arr(n), sx = P * (P - 1) / 2, sxx = (P - 1) * P * (2 * P - 1) / 6, den = P * sxx - sx * sx;
  for (var i = P - 1; i < n; i++) {
    var sy = 0, sxy = 0, k;
    for (k = 0; k < P; k++) { var y = C.c[i - P + 1 + k]; sy += y; sxy += k * y; }
    var sl = den ? (P * sxy - sx * sy) / den : 0, ic = (sy - sl * sx) / P, ss = 0;
    for (k = 0; k < P; k++) { var e = C.c[i - P + 1 + k] - (ic + sl * k); ss += e * e; }
    var sd = Math.sqrt(ss / P), end = ic + sl * (P - 1);
    mid[i] = end; up[i] = end + q.mult * sd; lo[i] = end - q.mult * sd;
  }
  return { up: up, mid: mid, lo: lo };
});

X2('autofib', { p: { len: 10 }, b: { len: [2, 100] }, breaks: true, plots: [['f0', 'line', 'rgba(156,163,175,.7)'], ['f236', 'line', '#f472b6'], ['f382', 'line', '#fb923c'], ['f5', 'line', '#facc15'], ['f618', 'line', '#34d399'], ['f786', 'line', '#38bdf8'], ['f1', 'line', 'rgba(156,163,175,.7)']] }, function (C, q) {
  var n = C.c.length, P = q.len, R = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1], K = ['f0', 'f236', 'f382', 'f5', 'f618', 'f786', 'f1'], out = {}, i, k;
  K.forEach(function (key) { out[key] = arr(n); });
  var a = null, b = null;                                  /* the last two swing points, a before b */
  for (i = 0; i < n; i++) {
    var j = i - P;
    if (j >= 0) {
      var t = B1.pivH(C.h, j, P, P) ? 1 : B1.pivL(C.l, j, P, P) ? -1 : 0;
      if (t) {
        var v = t > 0 ? C.h[j] : C.l[j];
        if (!b) b = { t: t, v: v };
        else if (b.t === t) { if (t > 0 ? v > b.v : v < b.v) b.v = v; }
        else { a = b; b = { t: t, v: v }; }
      }
    }
    if (a && b) for (k = 0; k < 7; k++) out[K[k]][i] = b.v - R[k] * (b.v - a.v);
  }
  return out;
});

X2('pivhl', { p: { left: 10, right: 10 }, rp: 10, breaks: true, plots: [['hi', 'line', 'rgba(255,90,77,.6)'], ['lo', 'line', 'rgba(52,211,153,.6)']], shapes: [{ key: 'ph', below: false, color: '#ff5a4d', text: 'H' }, { key: 'pl', below: true, color: '#34d399', text: 'L' }] }, function (C, q) {
  var n = C.c.length, hi = arr(n), lo = arr(n), ph = arr(n), pl = arr(n), hv = N, lv = N;
  for (var i = 0; i < n; i++) {
    var j = i - q.right;
    if (j >= 0) {
      if (B1.pivH(C.h, j, q.left, q.right)) { ph[j] = 1; hv = C.h[j]; }
      if (B1.pivL(C.l, j, q.left, q.right)) { pl[j] = 1; lv = C.l[j]; }
    }
    hi[i] = hv; lo[i] = lv;
  }
  return { hi: hi, lo: lo, ph: ph, pl: pl };
});

X2('vstop', { sparse: true, p: { len: 20, mult: 2 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, q.len), line = arr(n), dir = arr(n), buy = arr(n), sell = arr(n), mx = N, mn = N, stop = 0, upt = true, i;
  for (i = 0; i < n; i++) {
    if (!ok(at[i])) continue;
    var am = at[i] * q.mult; mx = ok(mx) ? Math.max(mx, c[i]) : c[i]; mn = ok(mn) ? Math.min(mn, c[i]) : c[i];
    stop = upt ? Math.max(stop, mx - am) : Math.min(stop, mn + am);
    var pu = upt; upt = c[i] - stop >= 0;
    if (upt !== pu) { mx = c[i]; mn = c[i]; stop = upt ? mx - am : mn + am; if (ok(dir[i - 1])) { if (upt) buy[i] = 1; else sell[i] = 1; } }
    line[i] = stop; dir[i] = upt ? 1 : -1;
  }
  var t = L.trail(dir, line);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

X2('cks', { p: { len: 10, mult: 1, smooth: 9 }, b: { mult: [0.1, 20, 1], smooth: [1, 200] }, plots: [['sl', 'line', '#34d399'], ['ss', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, at = L.atr(C.h, C.l, C.c, q.len), hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), fh = arr(n), fl = arr(n);
  for (var i = 0; i < n; i++) if (ok(at[i]) && ok(hh[i])) { fh[i] = hh[i] - q.mult * at[i]; fl[i] = ll[i] + q.mult * at[i]; }
  function wx(x, w, hi) { var o = arr(n); for (var i = w - 1; i < n; i++) { var m = hi ? -Infinity : Infinity, good = true; for (var k = 0; k < w; k++) { var v = x[i - k]; if (!ok(v)) { good = false; break; } if (hi ? v > m : v < m) m = v; } if (good) o[i] = m; } return o; }
  return { ss: wx(fh, q.smooth, true), sl: wx(fl, q.smooth, false) };
});

X2('follow', { sparse: true, p: { len: 21, mult: 1, atr: 5 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, b = L.bb(c, q.len, q.mult), at = L.atr(C.h, C.l, c, q.atr), tl = arr(n), dir = arr(n), buy = arr(n), sell = arr(n), tr = 0, i;
  for (i = 0; i < n; i++) {
    if (!ok(b.up[i]) || !ok(at[i])) continue;
    var sg = c[i] > b.up[i] ? 1 : c[i] < b.lo[i] ? -1 : 0, pv = i ? tl[i - 1] : N, v = pv;
    if (sg === 1) { v = C.l[i] - at[i]; if (ok(pv) && tr === 1 && v < pv) v = pv; }
    else if (sg === -1) { v = C.h[i] + at[i]; if (ok(pv) && tr === -1 && v > pv) v = pv; }
    if (!ok(v)) continue;
    tl[i] = v; var pt = tr;
    if (ok(pv)) { if (v > pv) tr = 1; else if (v < pv) tr = -1; }
    dir[i] = tr === 0 ? 1 : tr;
    if (tr === 1 && pt === -1) buy[i] = 1; if (tr === -1 && pt === 1) sell[i] = 1;
  }
  var t = L.trail(dir, tl);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

X2('gannhl', { sparse: true, p: { len: 3 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, sh = L.sma(C.h, q.len), sl = L.sma(C.l, q.len), o = arr(n), dir = arr(n), hv = 0;
  for (var i = 1; i < n; i++) {
    if (!ok(sh[i - 1]) || !ok(sl[i - 1])) continue;
    var d = C.c[i] > sh[i - 1] ? 1 : C.c[i] < sl[i - 1] ? -1 : 0; if (d) hv = d;
    if (!hv) continue;
    o[i] = hv === -1 ? sh[i] : sl[i]; dir[i] = hv;
  }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

X2('nrtr', { sparse: true, p: { len: 40, mult: 2 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, q.len), line = arr(n), dir = arr(n), buy = arr(n), sell = arr(n), tr = 0, hp = N, lp = N, nr = N, i;
  for (i = 0; i < n; i++) {
    if (!ok(at[i])) continue; var k = at[i] * q.mult;
    if (!tr) { tr = 1; hp = c[i]; nr = c[i] - k; }
    else if (tr === 1) {
      if (c[i] > hp) hp = c[i]; nr = Math.max(nr, hp - k);
      if (c[i] < nr) { tr = -1; lp = c[i]; nr = lp + k; sell[i] = 1; }
    } else {
      if (c[i] < lp) lp = c[i]; nr = Math.min(nr, lp + k);
      if (c[i] > nr) { tr = 1; hp = c[i]; nr = hp - k; buy[i] = 1; }
    }
    line[i] = nr; dir[i] = tr;
  }
  var t = L.trail(dir, line);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

X2('vfi', { pane: true, p: { len: 130, coeff: 0.2, vfic: 2.5, sig: 5 }, b: { vfic: [0.1, 20, 1], coeff: [0.01, 10, 1] }, plots: [['v', 'hist', ''], ['s', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, ty = B1.hlc3(C), inter = arr(n), i;
  for (i = 1; i < n; i++) if (ty[i] > 0 && ty[i - 1] > 0) inter[i] = Math.log(ty[i]) - Math.log(ty[i - 1]);
  var vi = L.stdev(inter, 30), va = L.back(L.sma(C.v, q.len), 1), vcp = arr(n), o = arr(n);
  for (i = 1; i < n; i++) {
    if (!ok(vi[i]) || !ok(va[i])) continue;
    var cut = q.coeff * vi[i] * C.c[i], vc = Math.min(C.v[i], va[i] * q.vfic), mf = ty[i] - ty[i - 1];
    vcp[i] = mf > cut ? vc : mf < -cut ? -vc : 0;
  }
  var sm = L.sum(vcp, q.len);
  for (i = 0; i < n; i++) if (ok(sm[i]) && ok(va[i]) && va[i] > 0) o[i] = sm[i] / va[i];
  return { v: o, s: L.ema(o, q.sig) };
});

X2('wwv', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0], fmt: 'vol' }, function (C) {
  var n = C.c.length, o = arr(n), tr = 0, acc = 0;
  for (var i = 1; i < n; i++) {
    var d = C.c[i] > C.c[i - 1] ? 1 : C.c[i] < C.c[i - 1] ? -1 : tr;
    if (!d) continue;
    acc = d === tr ? acc + C.v[i] : C.v[i]; tr = d; o[i] = d * acc;
  }
  return { v: o };
});

X2('kvo', { pane: true, p: { fast: 34, slow: 55, sig: 13 }, plots: [['v', 'line', '#38bdf8'], ['s', 'line', '#fb923c']], levels: [0], fmt: 'vol' }, function (C, q, L) {
  var n = C.c.length, ty = B1.hlc3(C), sv = arr(n), o = arr(n);
  for (var i = 1; i < n; i++) sv[i] = ty[i] - ty[i - 1] >= 0 ? C.v[i] : -C.v[i];
  var a = L.ema(sv, q.fast), b = L.ema(sv, q.slow);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) o[i] = a[i] - b[i];
  return { v: o, s: L.ema(o, q.sig) };
});

X2('mama', { p: { mamaf: 0.5, mamas: 0.05 }, b: { mamaf: [0.01, 1, 1], mamas: [0.01, 1, 1] }, plots: [['mama', 'line', '#34d399'], ['fama', 'line', '#ff5a4d']], band: ['mama', 'fama', 'rgba(156,163,175,.06)'] }, function (C, q, L) {
  var n = C.c.length, pr = L.hl2(C.h, C.l), mama = arr(n), fama = arr(n), i;
  var sm = [], de = [], q1 = [], i1 = [], i2 = [], q2 = [], re = [], im = [], per = [], spr = [], ph = [];
  function g(a, k) { return k >= 0 && k < a.length ? a[k] : 0; }
  var mm = N, ff = N;
  for (i = 0; i < n; i++) {
    sm[i] = i >= 3 ? (4 * pr[i] + 3 * pr[i - 1] + 2 * pr[i - 2] + pr[i - 3]) / 10 : pr[i];
    var pp = i ? per[i - 1] : 0, adj = 0.075 * pp + 0.54;
    de[i] = (0.0962 * sm[i] + 0.5769 * g(sm, i - 2) - 0.5769 * g(sm, i - 4) - 0.0962 * g(sm, i - 6)) * adj;
    q1[i] = (0.0962 * de[i] + 0.5769 * g(de, i - 2) - 0.5769 * g(de, i - 4) - 0.0962 * g(de, i - 6)) * adj;
    var I1 = g(de, i - 3);
    var jI = (0.0962 * I1 + 0.5769 * g(de, i - 5) - 0.5769 * g(de, i - 7) - 0.0962 * g(de, i - 9)) * adj;
    var jQ = (0.0962 * q1[i] + 0.5769 * g(q1, i - 2) - 0.5769 * g(q1, i - 4) - 0.0962 * g(q1, i - 6)) * adj;
    i1[i] = I1;
    var a2 = I1 - jQ, b2 = q1[i] + jI;
    i2[i] = 0.2 * a2 + 0.8 * g(i2, i - 1); q2[i] = 0.2 * b2 + 0.8 * g(q2, i - 1);
    var r = i2[i] * g(i2, i - 1) + q2[i] * g(q2, i - 1), m = i2[i] * g(q2, i - 1) - q2[i] * g(i2, i - 1);
    re[i] = 0.2 * r + 0.8 * g(re, i - 1); im[i] = 0.2 * m + 0.8 * g(im, i - 1);
    var p = pp;
    if (im[i] !== 0 && re[i] !== 0) { var at = Math.atan(im[i] / re[i]); if (at !== 0) p = 2 * Math.PI / at; }
    if (pp > 0) { p = Math.min(p, 1.5 * pp); p = Math.max(p, 0.67 * pp); }
    p = Math.max(6, Math.min(50, p));
    per[i] = 0.2 * p + 0.8 * pp;
    var phase = I1 !== 0 ? Math.atan(q1[i] / I1) * 180 / Math.PI : (i ? ph[i - 1] : 0); ph[i] = phase;
    var dp = Math.max((i ? ph[i - 1] : phase) - phase, 1), al = Math.max(q.mamaf / dp, q.mamas);
    mm = ok(mm) ? al * pr[i] + (1 - al) * mm : pr[i]; ff = ok(ff) ? 0.5 * al * mm + (1 - 0.5 * al) * ff : mm;
    if (i >= 6) { mama[i] = mm; fama[i] = ff; }
  }
  return { mama: mama, fama: fama };
});

X2('frama', { sparse: true, p: { len: 16, fast: 1, slow: 200 }, b: { len: [2, 300], slow: [2, 500] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, P = Math.max(2, q.len - q.len % 2), H = P / 2, pr = L.hl2(C.h, C.l), o = arr(n), dir = arr(n), pv = N, w = Math.log(2 / (q.slow + 1)), amin = 2 / (q.slow + 1), amax = 2 / (q.fast + 1);
  for (var i = P - 1; i < n; i++) {
    var h1 = -Infinity, l1 = Infinity, h2 = -Infinity, l2 = Infinity, k;
    for (k = 0; k < H; k++) { h1 = Math.max(h1, C.h[i - k]); l1 = Math.min(l1, C.l[i - k]); h2 = Math.max(h2, C.h[i - H - k]); l2 = Math.min(l2, C.l[i - H - k]); }
    var n1 = (h1 - l1) / H, n2 = (h2 - l2) / H, n3 = (Math.max(h1, h2) - Math.min(l1, l2)) / P, al = amin;
    if (n1 + n2 > 0 && n3 > 0) { var D = (Math.log(n1 + n2) - Math.log(n3)) / Math.log(2); al = Math.exp(w * (D - 1)); al = Math.max(amin, Math.min(amax, al)); }
    pv = ok(pv) ? al * pr[i] + (1 - al) * pv : pr[i]; o[i] = pv;
    if (ok(o[i - 1])) dir[i] = o[i] >= o[i - 1] ? 1 : -1;
  }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

X2('jma', { sparse: true, p: { len: 7, jph: 50, jpow: 2 }, b: { jph: [-100, 100], jpow: [1, 10] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, be = 0.45 * (q.len - 1) / (0.45 * (q.len - 1) + 2), al = Math.pow(be, q.jpow), pr = q.jph < -100 ? 0.5 : q.jph > 100 ? 2.5 : q.jph / 100 + 1.5;
  var e0 = N, e1 = 0, e2 = 0, jm = N, o = arr(n), dir = arr(n);
  for (var i = 0; i < n; i++) {
    var x = C.c[i];
    if (!ok(jm)) { e0 = x; e1 = 0; e2 = 0; jm = x; }
    e0 = (1 - al) * x + al * e0;
    e1 = (x - e0) * (1 - be) + be * e1;
    e2 = (e0 + pr * e1 - jm) * (1 - al) * (1 - al) + al * al * e2;
    jm = e2 + jm; o[i] = jm;
    if (i) dir[i] = o[i] >= o[i - 1] ? 1 : -1;
  }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

X2('zlema', { p: { len: 20 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q, L) {
  var n = C.c.length, lag = Math.round((q.len - 1) / 2), d = arr(n);
  for (var i = lag; i < n; i++) d[i] = 2 * C.c[i] - C.c[i - lag];
  return { v: L.ema(d, q.len) };
});

X2('itrend', { p: { ialpha: 0.07 }, b: { ialpha: [0.005, 1, 1] }, plots: [['it', 'line', '#fb923c'], ['tr', 'line', '#60a5fa']] }, function (C, q, L) {
  var n = C.c.length, p = L.hl2(C.h, C.l), a = q.ialpha, it = arr(n), tg = arr(n), i;
  for (i = 0; i < n; i++) {
    if (i < 7) it[i] = i >= 2 ? (p[i] + 2 * p[i - 1] + p[i - 2]) / 4 : p[i];
    else it[i] = (a - a * a / 4) * p[i] + 0.5 * a * a * p[i - 1] - (a - 0.75 * a * a) * p[i - 2] + 2 * (1 - a) * it[i - 1] - (1 - a) * (1 - a) * it[i - 2];
    if (i >= 2) tg[i] = 2 * it[i] - it[i - 2];
  }
  for (i = 0; i < 7 && i < n; i++) { it[i] = N; tg[i] = N; }
  return { it: it, tr: tg };
});

X2('ssf', { sparse: true, p: { len: 20 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, a1 = Math.exp(-Math.SQRT2 * Math.PI / q.len), c2 = 2 * a1 * Math.cos(Math.SQRT2 * Math.PI / q.len), c3 = -a1 * a1, c1 = 1 - c2 - c3, o = arr(n), dir = arr(n);
  for (var i = 0; i < n; i++) {
    var f1 = i >= 1 ? o[i - 1] : C.c[0], f2 = i >= 2 ? o[i - 2] : C.c[0], x1 = i ? C.c[i - 1] : C.c[i];
    o[i] = c1 * (C.c[i] + x1) / 2 + c2 * f1 + c3 * f2;
    if (i) dir[i] = o[i] >= o[i - 1] ? 1 : -1;
  }
  for (i = 0; i < 2 && i < n; i++) { o[i] = N; dir[i] = N; }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

X2('nwrq', { sparse: true, p: { bw: 8, nwr: 8 }, b: { bw: [1, 50, 1], nwr: [0.25, 100, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, M = 250, w = [], i, k, h2 = q.bw * q.bw, o = arr(n), dir = arr(n), buy = arr(n), sell = arr(n);
  for (k = 0; k <= M; k++) w.push(Math.pow(1 + k * k / (h2 * 2 * q.nwr), -q.nwr));
  for (i = 0; i < n; i++) {
    var s = 0, ws = 0, m = Math.min(i, M);
    for (k = 0; k <= m; k++) { s += C.c[i - k] * w[k]; ws += w[k]; }
    if (i >= 10 && ws > 0) o[i] = s / ws;
  }
  for (i = 1; i < n; i++) if (ok(o[i]) && ok(o[i - 1])) {
    dir[i] = o[i] >= o[i - 1] ? 1 : -1;
    if (i > 1 && ok(o[i - 2])) { if (o[i] > o[i - 1] && o[i - 1] <= o[i - 2]) buy[i] = 1; if (o[i] < o[i - 1] && o[i - 1] >= o[i - 2]) sell[i] = 1; }
  }
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

X2('gch', { sparse: true, p: { per: 144, mult: 1.414, poles: 4 }, b: { poles: [1, 4], mult: [0.1, 20, 1] }, plots: [['hi', 'line', 'rgba(52,211,153,.55)'], ['lo', 'line', 'rgba(255,90,77,.55)'], ['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], band: ['hi', 'lo', 'rgba(156,163,175,.06)'] }, function (C, q, L) {
  var n = C.c.length, P = q.poles, be = (1 - Math.cos(2 * Math.PI / q.per)) / (Math.pow(1.414, 2 / P) - 1), a = -be + Math.sqrt(be * be + 2 * be), bn = [[], [1], [2, -1], [3, -3, 1], [4, -6, 4, -1]][P];
  function filt(x) {
    var o = arr(n), i, k;
    for (i = 0; i < n; i++) {
      var s = Math.pow(a, P) * x[i];
      for (k = 1; k <= P; k++) s += bn[k - 1] * Math.pow(1 - a, k) * (i - k >= 0 ? o[i - k] : x[0]);
      o[i] = s;
    }
    return o;
  }
  var f = filt(B1.hlc3(C)), r = filt(L.tr(C.h, C.l, C.c)), hi = arr(n), lo = arr(n), dir = arr(n), i;
  for (i = 0; i < n; i++) { hi[i] = f[i] + r[i] * q.mult; lo[i] = f[i] - r[i] * q.mult; if (i) dir[i] = f[i] >= f[i - 1] ? 1 : -1; }
  var t = L.trail(dir, f);
  return { hi: hi, lo: lo, up: t.up, dn: t.dn };
});

X2('bbwp', { pane: true, p: { len: 13, lb: 252, bbsm: 5 }, b: { lb: [20, 1000], bbsm: [1, 100] }, plots: [['v', 'line', '#60a5fa'], ['ma', 'line', '#fb923c']], levels: [98, 50, 2], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, 1), w = arr(n);
  for (var i = 0; i < n; i++) if (ok(b.mid[i]) && b.mid[i] !== 0) w[i] = (b.up[i] - b.lo[i]) / b.mid[i];
  var v = L.prank(w, q.lb);
  return { v: v, ma: L.sma(v, q.bbsm) };
});

X2('fibb', { p: { len: 200, mult: 3 }, plots: [['u1', 'line', '#ff5a4d'], ['u764', 'line', 'rgba(255,90,77,.5)'], ['u618', 'line', 'rgba(255,90,77,.45)'], ['u5', 'line', 'rgba(255,90,77,.35)'], ['u382', 'line', 'rgba(255,90,77,.3)'], ['u236', 'line', 'rgba(255,90,77,.25)'], ['b', 'line', '#f59e0b'], ['d236', 'line', 'rgba(52,211,153,.25)'], ['d382', 'line', 'rgba(52,211,153,.3)'], ['d5', 'line', 'rgba(52,211,153,.35)'], ['d618', 'line', 'rgba(52,211,153,.45)'], ['d764', 'line', 'rgba(52,211,153,.5)'], ['d1', 'line', '#34d399']], band: ['u1', 'd1', 'rgba(156,163,175,.04)'] }, function (C, q, L) {
  var n = C.c.length, src = B1.hlc3(C), b = L.vwma(src, C.v, q.len), sd = L.stdev(src, q.len), out = { b: b }, R = { 236: 0.236, 382: 0.382, 5: 0.5, 618: 0.618, 764: 0.764, 1: 1 };
  for (var key in R) { out['u' + key] = arr(n); out['d' + key] = arr(n); }
  for (var i = 0; i < n; i++) if (ok(b[i]) && ok(sd[i])) for (key in R) { out['u' + key][i] = b[i] + R[key] * q.mult * sd[i]; var dv = b[i] - R[key] * q.mult * sd[i]; if (dv > 0.25 * b[i]) out['d' + key][i] = dv; }
  return out;
});

X2('sha', { sparse: true, p: { len: 10, smooth: 10 }, plots: [['o', 'line', 'rgba(156,163,175,.7)'], ['cu', 'line', '#34d399'], ['cd', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, eo = L.ema(C.o, q.len), eh = L.ema(C.h, q.len), el = L.ema(C.l, q.len), ec = L.ema(C.c, q.len), ho = arr(n), hc = arr(n), i;
  for (i = 0; i < n; i++) {
    if (!ok(eo[i]) || !ok(ec[i])) continue;
    hc[i] = (eo[i] + eh[i] + el[i] + ec[i]) / 4; ho[i] = ok(ho[i - 1]) ? (ho[i - 1] + hc[i - 1]) / 2 : (eo[i] + ec[i]) / 2;
  }
  var so = L.ema(ho, q.smooth), sc = L.ema(hc, q.smooth), cu = arr(n), cd = arr(n);
  for (i = 0; i < n; i++) if (ok(so[i]) && ok(sc[i])) { if (sc[i] >= so[i]) cu[i] = sc[i]; else cd[i] = sc[i]; }
  return { o: so, cu: cu, cd: cd };
});

X2('ifrsi', { pane: true, p: { rsi: 5, wma: 9 }, plots: [['v', 'line', '#38bdf8']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), v1 = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (ok(r[i])) v1[i] = 0.1 * (r[i] - 50);
  var v2 = L.wma(v1, q.wma);
  for (i = 0; i < n; i++) if (ok(v2[i])) { var e = Math.exp(2 * v2[i]); o[i] = (e - 1) / (e + 1); }
  return { v: o };
});

X2('rsx', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#e879f9']], levels: [70, 50, 30], range: [0, 100] }, function (C, q) {
  var n = C.c.length, o = arr(n), f18 = 3 / (q.len + 2), f20 = 1 - f18, s = [], k, i;
  for (k = 0; k < 12; k++) s.push(0);
  function st(idx, x) { s[2 * idx] = f20 * s[2 * idx] + f18 * x; s[2 * idx + 1] = f18 * s[2 * idx] + f20 * s[2 * idx + 1]; return 1.5 * s[2 * idx] - 0.5 * s[2 * idx + 1]; }
  for (i = 1; i < n; i++) {
    var v8 = 100 * (C.c[i] - C.c[i - 1]);
    var vc = st(0, v8), v10 = st(1, vc), v14 = st(2, v10), v18 = st(3, Math.abs(v8)), v1c = st(4, v18), v20 = st(5, v1c);
    if (i >= q.len) { var v4 = v20 > 0 ? (v14 / v20 + 1) * 50 : 50; o[i] = v4 > 100 ? 100 : v4 < 0 ? 0 : v4; }
  }
  return { v: o };
});

X2('pmo', { pane: true, p: { long: 35, short: 20, sig: 10 }, plots: [['pmo', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, roc = arr(n), i;
  function ce(x, len) { var o = arr(n), m = 2 / len, pv = N; for (var k = 0; k < n; k++) { if (!ok(x[k])) continue; pv = ok(pv) ? (x[k] - pv) * m + pv : x[k]; o[k] = pv; } return o; }
  for (i = 1; i < n; i++) if (C.c[i - 1] !== 0) roc[i] = (C.c[i] / C.c[i - 1] - 1) * 100;
  var a = ce(roc, q.long); for (i = 0; i < n; i++) if (ok(a[i])) a[i] *= 10;
  var p = ce(a, q.short);
  for (i = 0; i < n; i++) if (i < q.long) p[i] = N;
  return { pmo: p, signal: L.ema(p, q.sig) };
});

X2('dmi', { pane: true, p: { len: 14, smooth: 14 }, plots: [['adx', 'line', '#f43f5e'], ['pdi', 'line', '#34d399'], ['mdi', 'line', '#ff8a65']], levels: [20] }, function (C, q, L) {
  var r = L.adx(C.h, C.l, C.c, q.len, q.smooth);
  return { adx: r.adx, pdi: r.pdi, mdi: r.mdi };
});

X2('picycle', { p: { fast: 111, slow: 350, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['a', 'line', '#fb923c'], ['b', 'line', '#f472b6']], shapes: [{ key: 'top', below: false, color: '#ff5a4d', text: 'Top' }] }, function (C, q, L) {
  var n = C.c.length, bs = L.barSec(C.t), f = Math.max(1, Math.round(q.fast * 86400 / bs)), s = Math.max(1, Math.round(q.slow * 86400 / bs));
  var a = L.sma(C.c, f), b = L.sma(C.c, s), top = arr(n), i;
  for (i = 0; i < n; i++) if (ok(b[i])) b[i] *= q.mult;
  for (i = 1; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]) top[i] = 1;
  return { a: a, b: b, top: top };
});

/* batch 02 — Bitcoin cycle multiples, signals, pivots, levels and moving averages (each from its published method) */
function h2_up(a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; }
function h2_dn(a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; }
function h2_bars(C, days) { return Math.max(1, Math.round(days * 86400 / L.barSec(C.t))); }
function h2_hlc3(C) { var o = arr(C.c.length); for (var i = 0; i < o.length; i++) o[i] = (C.h[i] + C.l[i] + C.c[i]) / 3; return o; }
function h2_perkey(C) {                       /* auto period of the pivot sets: <=15m day, intraday week, daily month, longer year */
  var sec = L.barSec(C.t), per = sec < 86400 ? (sec <= 900 ? 'D' : 'W') : sec < 7 * 86400 ? 'M' : 'Y';
  return function (t) { var d = new Date(t * 1000); return per === 'D' ? Math.floor(t / 86400) : per === 'W' ? Math.floor((Math.floor(t / 86400) + 3) / 7) : per === 'M' ? d.getUTCFullYear() * 12 + d.getUTCMonth() : d.getUTCFullYear(); };
}
function h2_pivset(C, keys, fn) {              /* levels of the finished period, shown over the next one */
  var n = C.c.length, o = {}, k, i, key = h2_perkey(C), cur = null, H = 0, Lo = 0, Cl = N, O0 = N, Op = N, lv = null;
  for (k = 0; k < keys.length; k++) o[keys[k]] = arr(n);
  for (i = 0; i < n; i++) {
    var kk = key(C.t[i]);
    if (kk !== cur) {
      if (cur !== null && ok(Cl)) lv = fn(H, Lo, Cl, O0, C.o[i]);
      cur = kk; H = C.h[i]; Lo = C.l[i]; O0 = C.o[i];
    } else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    Cl = C.c[i];
    if (lv) for (k = 0; k < keys.length; k++) o[keys[k]][i] = lv[keys[k]];
  }
  return o;
}
function h2_pvh(h, p, left, right) { for (var j = 1; j <= left; j++) if (!(h[p] > h[p - j])) return false; for (j = 1; j <= right; j++) if (!(h[p] >= h[p + j])) return false; return true; }
function h2_pvl(l, p, left, right) { for (var j = 1; j <= left; j++) if (!(l[p] < l[p - j])) return false; for (j = 1; j <= right; j++) if (!(l[p] <= l[p + j])) return false; return true; }
function h2_sinw(x, n) {
  var o = arr(x.length), w = [], s = 0, i, j;
  for (i = 0; i < n; i++) { w.push(Math.sin((i + 1) * Math.PI / (n + 1))); s += w[i]; }
  for (j = n - 1; j < x.length; j++) { var a = 0, g = true; for (i = 0; i < n; i++) { var v = x[j - (n - 1 - i)]; if (!ok(v)) { g = false; break; } a += v * w[i]; } if (g && s) o[j] = a / s; }
  return o;
}

X2('mayer', { pane: true, p: { len: 200 }, plots: [['v', 'line', '#f59e0b']], levels: [2.4, 1, 0.8] }, function (C, q) {
  var m = L.sma(C.c, q.len); return { v: L.map2(C.c, m, function (a, b) { return b > 0 ? a / b : N; }) };
});

X2('grm', { p: { days: 350 }, plots: [['ma', 'line', '#f59e0b'], ['x16', 'line', '#facc15'], ['x2', 'line', '#fb923c'], ['x3', 'line', '#ff5a4d']] }, function (C, q) {
  var m = L.sma(C.c, h2_bars(C, q.days));
  function mul(k) { return m.map(function (v) { return ok(v) ? v * k : N; }); }
  return { ma: m, x16: mul(1.6), x2: mul(2), x3: mul(3) };
});

X2('ma2y', { p: { days: 730 }, plots: [['ma', 'line', '#38bdf8'], ['x5', 'line', '#ff5a4d']] }, function (C, q) {
  var m = L.sma(C.c, h2_bars(C, q.days));
  return { ma: m, x5: m.map(function (v) { return ok(v) ? v * 5 : N; }) };
});

X2('wma200', { p: { weeks: 200 }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  return { v: L.sma(C.c, h2_bars(C, q.weeks * 7)) };
});

X2('rmi', { pane: true, p: { len: 14, mlen: 5 }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q) {
  var n = C.c.length, u = arr(n), d = arr(n), i;
  for (i = q.mlen; i < n; i++) { var df = C.c[i] - C.c[i - q.mlen]; u[i] = df > 0 ? df : 0; d[i] = df < 0 ? -df : 0; }
  var ru = L.rma(u, q.len), rd = L.rma(d, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(ru[i]) && ok(rd[i]) && ru[i] + rd[i] > 0) o[i] = 100 * ru[i] / (ru[i] + rd[i]);
  return { v: o };
});

X2('vmca', { pane: true, p: { n1: 9, n2: 12, sig: 3 }, plots: [['h', 'hist', ''], ['wt1', 'line', '#34d399'], ['wt2', 'line', '#ff5a4d'], ['mf', 'line', '#facc15']], levels: [60, 53, 0, -53, -60],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, ap = h2_hlc3(C), i, esa = L.ema(ap, q.n1), dd = L.ema(L.map2(ap, esa, function (a, e) { return Math.abs(a - e); }), q.n1), ci = arr(n);
  for (i = 0; i < n; i++) if (ok(esa[i]) && ok(dd[i]) && dd[i] > 0) ci[i] = (ap[i] - esa[i]) / (0.015 * dd[i]);
  var w1 = L.ema(ci, q.n2), w2 = L.sma(w1, q.sig), hs = arr(n), buy = arr(n), sell = arr(n), raw = arr(n);
  for (i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; raw[i] = r > 0 ? (C.c[i] - C.o[i]) / r * 150 : 0; }
  var mf = L.sma(raw, 60).map(function (v) { return ok(v) ? v - 2.5 : N; });
  for (i = 0; i < n; i++) {
    if (ok(w1[i]) && ok(w2[i])) hs[i] = w1[i] - w2[i];
    if (h2_up(w1, w2, i) && w2[i] < 0) buy[i] = 1;
    if (h2_dn(w1, w2, i) && w2[i] > 0) sell[i] = 1;
  }
  return { h: hs, wt1: w1, wt2: w2, mf: mf, buy: buy, sell: sell };
});

X2('sling', { p: { fast: 38, slow: 62 }, plots: [['f', 'line', '#facc15'], ['s', 'line', '#38bdf8']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, f = L.ema(C.c, q.fast), s = L.ema(C.c, q.slow), buy = arr(n), sell = arr(n), i;
  function pbu(k) { return ok(f[k]) && ok(s[k]) && C.c[k] > s[k] && C.c[k] < f[k]; }
  function pbd(k) { return ok(f[k]) && ok(s[k]) && C.c[k] < s[k] && C.c[k] > f[k]; }
  for (i = 1; i < n; i++) {
    if (!ok(f[i]) || !ok(s[i])) continue;
    if (f[i] > s[i] && pbu(i - 1) && C.c[i] > f[i]) buy[i] = 1;
    if (f[i] < s[i] && pbd(i - 1) && C.c[i] < f[i]) sell[i] = 1;
  }
  return { f: f, s: s, buy: buy, sell: sell };
});

X2('gx', { p: { fast: 50, slow: 200 }, plots: [['f', 'line', '#facc15'], ['s', 'line', '#a78bfa']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'GC' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'DC' }] }, function (C, q) {
  var n = C.c.length, f = L.sma(C.c, q.fast), s = L.sma(C.c, q.slow), buy = arr(n), sell = arr(n);
  for (var i = 1; i < n; i++) { if (h2_up(f, s, i)) buy[i] = 1; if (h2_dn(f, s, i)) sell[i] = 1; }
  return { f: f, s: s, buy: buy, sell: sell };
});

X2('turtle', { p: { len: 20, exit: 10 }, plots: [['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d'], ['xl', 'line', '#fb923c'], ['xs', 'line', '#60a5fa']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, up = L.back(L.highest(C.h, q.len), 1), lo = L.back(L.lowest(C.l, q.len), 1), xl = L.back(L.lowest(C.l, q.exit), 1), xs = L.back(L.highest(C.h, q.exit), 1), buy = arr(n), sell = arr(n);
  for (var i = 1; i < n; i++) {
    if (ok(up[i]) && C.c[i] > up[i] && !(ok(up[i - 1]) && C.c[i - 1] > up[i - 1])) buy[i] = 1;
    if (ok(lo[i]) && C.c[i] < lo[i] && !(ok(lo[i - 1]) && C.c[i - 1] < lo[i - 1])) sell[i] = 1;
  }
  return { up: up, lo: lo, xl: xl, xs: xs, buy: buy, sell: sell };
});

X2('emax', { p: { fast: 9, slow: 21 }, plots: [['f', 'line', '#34d399'], ['s', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, f = L.ema(C.c, q.fast), s = L.ema(C.c, q.slow), buy = arr(n), sell = arr(n);
  for (var i = 1; i < n; i++) { if (h2_up(f, s, i)) buy[i] = 1; if (h2_dn(f, s, i)) sell[i] = 1; }
  return { f: f, s: s, buy: buy, sell: sell };
});

X2('rsi2', { p: { rsi: 2, len: 200, exit: 5, lo: 10, hi: 90 }, plots: [['trend', 'line', '#facc15'], ['x', 'line', '#38bdf8']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), t = L.sma(C.c, q.len), x = L.sma(C.c, q.exit), buy = arr(n), sell = arr(n), pb = false, ps = false;
  for (var i = 0; i < n; i++) {
    var cb = ok(r[i]) && ok(t[i]) && C.c[i] > t[i] && r[i] < q.lo, cs = ok(r[i]) && ok(t[i]) && C.c[i] < t[i] && r[i] > q.hi;
    if (cb && !pb) buy[i] = 1; if (cs && !ps) sell[i] = 1; pb = cb; ps = cs;
  }
  return { trend: t, x: x, buy: buy, sell: sell };
});

X2('pivrev', { p: { left: 4, right: 2 }, breaks: true, plots: [['ph', 'line', 'rgba(255,90,77,.6)'], ['pl', 'line', 'rgba(52,211,153,.6)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, ph = arr(n), pl = arr(n), buy = arr(n), sell = arr(n), lh = N, ll = N, ah = false, al = false;
  for (var i = 0; i < n; i++) {
    if (ah && C.h[i] > lh) { buy[i] = 1; ah = false; }
    if (al && C.l[i] < ll) { sell[i] = 1; al = false; }
    var p = i - q.right;
    if (p >= q.left) {
      if (h2_pvh(C.h, p, q.left, q.right)) { lh = C.h[p]; ah = true; }
      if (h2_pvl(C.l, p, q.left, q.right)) { ll = C.l[p]; al = true; }
    }
    ph[i] = lh; pl[i] = ll;
  }
  return { ph: ph, pl: pl, buy: buy, sell: sell };
});

X2('macddiv', { pane: true, p: { fast: 12, slow: 26, sig: 9, left: 5, right: 5 }, plots: [['h', 'hist', ''], ['m', 'line', '#38bdf8'], ['s', 'line', '#fb923c']], levels: [0], fmt: 'price',
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q) {
  var n = C.c.length, M = L.macd(C.c, q.fast, q.slow, q.sig), bull = arr(n), bear = arr(n), pH = -1, pL = -1;
  for (var i = 0; i < n; i++) {
    var p = i - q.right; if (p < q.left) continue;
    if (h2_pvl(C.l, p, q.left, q.right) && ok(M.macd[p])) {
      if (pL >= 0 && p - pL <= 60 && C.l[p] < C.l[pL] && M.macd[p] > M.macd[pL]) bull[i] = 1;
      pL = p;
    }
    if (h2_pvh(C.h, p, q.left, q.right) && ok(M.macd[p])) {
      if (pH >= 0 && p - pH <= 60 && C.h[p] > C.h[pH] && M.macd[p] < M.macd[pH]) bear[i] = 1;
      pH = p;
    }
  }
  return { h: M.hist, m: M.macd, s: M.signal, bull: bull, bear: bear };
});

X2('rsima', { pane: true, p: { len: 14, ma: 14, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['rsi', 'line', '#a78bfa'], ['ma', 'line', '#facc15'], ['up', 'line', '#34d399'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(52,211,153,.08)'], levels: [70, 50, 30] }, function (C, q) {
  var r = L.rsi(C.c, q.len), m = L.sma(r, q.ma), sd = L.stdev(r, q.ma), n = r.length, up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(sd[i])) { up[i] = m[i] + q.mult * sd[i]; lo[i] = m[i] - q.mult * sd[i]; }
  return { rsi: r, ma: m, up: up, lo: lo };
});

X2('chopzone', { pane: true, p: { len: 34 }, plots: [['v', 'hist', '']], levels: [5, 0, -5] }, function (C, q) {
  var n = C.c.length, e = L.ema(C.c, q.len), hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), av = h2_hlc3(C), o = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(e[i]) || !ok(e[i - 1]) || !ok(hh[i]) || !(hh[i] > ll[i]) || !(av[i] > 0)) continue;
    var span = 25 / (hh[i] - ll[i]) * ll[i], y = (e[i - 1] - e[i]) / av[i] * span;
    o[i] = -Math.round(Math.atan(y) * 180 / Math.PI) + 0;
  }
  return { v: o };
});

X2('trama', { p: { len: 99 }, sparse: true, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, hi = L.highest(C.c, q.len), lo = L.lowest(C.c, q.len), fl = arr(n), i;
  for (i = 1; i < n; i++) if (ok(hi[i]) && ok(hi[i - 1])) fl[i] = (hi[i] > hi[i - 1] || lo[i] < lo[i - 1]) ? 1 : 0;
  var tc = L.sma(fl, q.len), am = arr(n), dir = arr(n), a = N;
  for (i = 0; i < n; i++) {
    if (!ok(tc[i])) continue;
    a = ok(a) ? a + tc[i] * tc[i] * (C.c[i] - a) : C.c[i];
    am[i] = a; dir[i] = ok(am[i - 1]) ? (a >= am[i - 1] ? 1 : -1) : 1;
  }
  return L.trail(dir, am);
});

X2('predr', { p: { len: 200, mult: 6 }, b: { mult: [0.1, 20, 1] }, breaks: true, plots: [['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['avg', 'line', '#facc15'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)']] }, function (C, q) {
  var n = C.c.length, a = L.atr(C.h, C.l, C.c, q.len), av = arr(n), r1 = arr(n), r2 = arr(n), s1 = arr(n), s2 = arr(n), m = N, hold = N;
  for (var i = 0; i < n; i++) {
    if (!ok(a[i])) continue;
    var A = a[i] * q.mult;
    if (!ok(m)) { m = C.c[i]; hold = A / 2; }
    else {
      var pm = m;
      if (C.c[i] - m > A) m = m + A; else if (m - C.c[i] > A) m = m - A;
      if (m !== pm) hold = A / 2;
    }
    av[i] = m; r1[i] = m + hold; r2[i] = m + 2 * hold; s1[i] = m - hold; s2[i] = m - 2 * hold;
  }
  return { avg: av, r1: r1, r2: r2, s1: s1, s2: s2 };
});

X2('liqsw', { p: { len: 14 }, sparse: true, breaks: true, plots: [['res', 'line', '#ff5a4d'], ['sup', 'line', '#34d399']] }, function (C, q) {
  var n = C.c.length, res = arr(n), sup = arr(n), rv = N, sv = N;
  for (var i = 0; i < n; i++) {
    var p = i - q.len;
    if (p >= q.len) {
      if (h2_pvh(C.h, p, q.len, q.len)) rv = C.h[p];
      if (h2_pvl(C.l, p, q.len, q.len)) sv = C.l[p];
    }
    if (ok(rv) && C.c[i] > rv) rv = N;
    if (ok(sv) && C.c[i] < sv) sv = N;
    res[i] = rv; sup[i] = sv;
  }
  return { res: res, sup: sup };
});

function h2_prev(C, keyf) {                    /* high and low of the previous period (UTC), open of the running one */
  var n = C.c.length, ph = arr(n), pl = arr(n), cur = null, H = N, Lo = N, lh = N, ll = N;
  for (var i = 0; i < n; i++) {
    var k = keyf(C.t[i]);
    if (k !== cur) { if (cur !== null) { lh = H; ll = Lo; } cur = k; H = C.h[i]; Lo = C.l[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    ph[i] = lh; pl[i] = ll;
  }
  return { h: ph, l: pl };
}
function h2_dayk(t) { return Math.floor(t / 86400); }
function h2_weekk(t) { return Math.floor((t / 86400 + 3) / 7); }
function h2_monk(t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }

X2('pdhl', { p: {}, breaks: true, plots: [['h', 'line', '#ff5a4d'], ['l', 'line', '#34d399']] }, function (C) { return h2_prev(C, h2_dayk); });
X2('pwhl', { p: {}, breaks: true, plots: [['h', 'line', '#fb923c'], ['l', 'line', '#38bdf8']] }, function (C) { return h2_prev(C, h2_weekk); });

X2('dwmo', { p: {}, breaks: true, plots: [['d', 'line', '#facc15'], ['w', 'line', '#38bdf8'], ['m', 'line', '#e879f9']] }, function (C) {
  var n = C.c.length, d = arr(n), w = arr(n), m = arr(n), kd = null, kw = null, km = null, od = N, ow = N, om = N;
  for (var i = 0; i < n; i++) {
    var a = h2_dayk(C.t[i]), b = h2_weekk(C.t[i]), c = h2_monk(C.t[i]);
    if (a !== kd) { kd = a; od = C.o[i]; } if (b !== kw) { kw = b; ow = C.o[i]; } if (c !== km) { km = c; om = C.o[i]; }
    d[i] = od; w[i] = ow; m[i] = om;
  }
  return { d: d, w: w, m: m };
});

X2('pivfib', { p: {}, breaks: true, plots: [['r3', 'line', 'rgba(255,90,77,.5)'], ['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)'], ['s3', 'line', 'rgba(52,211,153,.5)']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 'r2', 'r3', 's1', 's2', 's3'], function (H, Lo, Cl) {
    var P = (H + Lo + Cl) / 3, R = H - Lo;
    return { p: P, r1: P + 0.382 * R, r2: P + 0.618 * R, r3: P + R, s1: P - 0.382 * R, s2: P - 0.618 * R, s3: P - R };
  });
});

X2('pivcam', { p: {}, breaks: true, plots: [['r4', 'line', 'rgba(255,90,77,.45)'], ['r3', 'line', 'rgba(255,90,77,.7)'], ['r2', 'line', 'rgba(255,90,77,.5)'], ['r1', 'line', 'rgba(255,90,77,.35)'], ['p', 'line', '#f59e0b'], ['s1', 'line', 'rgba(52,211,153,.35)'], ['s2', 'line', 'rgba(52,211,153,.5)'], ['s3', 'line', 'rgba(52,211,153,.7)'], ['s4', 'line', 'rgba(52,211,153,.45)']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 'r2', 'r3', 'r4', 's1', 's2', 's3', 's4'], function (H, Lo, Cl) {
    var R = H - Lo, k = 1.1;
    return { p: (H + Lo + Cl) / 3, r1: Cl + k * R / 12, r2: Cl + k * R / 6, r3: Cl + k * R / 4, r4: Cl + k * R / 2, s1: Cl - k * R / 12, s2: Cl - k * R / 6, s3: Cl - k * R / 4, s4: Cl - k * R / 2 };
  });
});

X2('pivwood', { p: {}, breaks: true, plots: [['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 'r2', 's1', 's2'], function (H, Lo, Cl, Op, Oc) {
    var P = (H + Lo + 2 * Oc) / 4, R = H - Lo;
    return { p: P, r1: 2 * P - Lo, s1: 2 * P - H, r2: P + R, s2: P - R };
  });
});

X2('pivdm', { p: {}, breaks: true, plots: [['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 's1'], function (H, Lo, Cl, Op) {
    var X = Cl < Op ? H + 2 * Lo + Cl : Cl > Op ? 2 * H + Lo + Cl : H + Lo + 2 * Cl;
    return { p: X / 4, r1: X / 2 - Lo, s1: X / 2 - H };
  });
});

X2('satyatr', { p: { len: 14 }, breaks: true, plots: [['u1', 'line', '#34d399'], ['u618', 'line', 'rgba(52,211,153,.7)'], ['u382', 'line', 'rgba(52,211,153,.5)'], ['u236', 'line', 'rgba(52,211,153,.35)'], ['pc', 'line', 'rgba(156,163,175,.8)'], ['d236', 'line', 'rgba(255,90,77,.35)'], ['d382', 'line', 'rgba(255,90,77,.5)'], ['d618', 'line', 'rgba(255,90,77,.7)'], ['d1', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, ids = [], H = [], Lw = [], Cc = [], di = [], i, k;
  for (i = 0; i < n; i++) {
    var d = h2_dayk(C.t[i]), m = ids.length - 1;
    if (m < 0 || ids[m] !== d) { ids.push(d); H.push(C.h[i]); Lw.push(C.l[i]); Cc.push(C.c[i]); m++; }
    else { if (C.h[i] > H[m]) H[m] = C.h[i]; if (C.l[i] < Lw[m]) Lw[m] = C.l[i]; Cc[m] = C.c[i]; }
    di.push(m);
  }
  var tr = [];
  for (k = 0; k < ids.length; k++) tr.push(k === 0 ? H[0] - Lw[0] : Math.max(H[k] - Lw[k], Math.abs(H[k] - Cc[k - 1]), Math.abs(Lw[k] - Cc[k - 1])));
  var at = L.rma(tr, q.len), o = {}, keys = ['u1', 'u618', 'u382', 'u236', 'pc', 'd236', 'd382', 'd618', 'd1'], R = [1, 0.618, 0.382, 0.236, 0, -0.236, -0.382, -0.618, -1];
  keys.forEach(function (kk) { o[kk] = arr(n); });
  for (i = 0; i < n; i++) {
    var j = di[i] - 1; if (j < 0 || !ok(at[j])) continue;
    for (k = 0; k < keys.length; k++) o[keys[k]][i] = Cc[j] + R[k] * at[j];
  }
  return o;
});

X2('atrsl', { p: { len: 14, mult: 1.5 }, plots: [['ls', 'line', '#34d399'], ['ss', 'line', '#ff5a4d']] }, function (C, q) {
  var a = L.atr(C.h, C.l, C.c, q.len), n = a.length, ls = arr(n), ss = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i])) { ls[i] = C.h[i] - a[i] * q.mult; ss[i] = C.l[i] + a[i] * q.mult; }
  return { ls: ls, ss: ss };
});

X2('safezone', { p: { len: 10, mult: 2.5 }, plots: [['ls', 'dots', '#34d399'], ['ss', 'dots', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, ls = arr(n), ss = arr(n), pd = arr(n), pu = arr(n), i, j;
  for (i = 1; i < n; i++) { pd[i] = C.l[i - 1] > C.l[i] ? C.l[i - 1] - C.l[i] : 0; pu[i] = C.h[i] > C.h[i - 1] ? C.h[i] - C.h[i - 1] : 0; }
  for (i = q.len; i < n; i++) {
    var sd = 0, cd = 0, su = 0, cu = 0;
    for (j = i - q.len + 1; j <= i; j++) { if (pd[j] > 0) { sd += pd[j]; cd++; } if (pu[j] > 0) { su += pu[j]; cu++; } }
    ls[i] = C.l[i] - q.mult * (cd ? sd / cd : 0); ss[i] = C.h[i] + q.mult * (cu ? su / cu : 0);
  }
  return { ls: ls, ss: ss };
});

X2('vma', { p: { len: 6 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q) {
  var n = C.c.length, k = 1 / q.len, pS = 0, mS = 0, pI = 0, mI = 0, iS = 0, ind = arr(n), o = arr(n), v = N, i;
  for (i = 1; i < n; i++) {
    var d = C.c[i] - C.c[i - 1], pm = d > 0 ? d : 0, mm = d < 0 ? -d : 0;
    pS = (1 - k) * pS + k * pm; mS = (1 - k) * mS + k * mm;
    var s = pS + mS, pd = s > 0 ? pS / s : 0, md = s > 0 ? mS / s : 0;
    pI = (1 - k) * pI + k * pd; mI = (1 - k) * mI + k * md;
    var s1 = pI + mI, dd = s1 > 0 ? Math.abs(pI - mI) / s1 : 0;
    iS = (1 - k) * iS + k * dd; ind[i] = iS;
  }
  var hh = L.highest(ind, q.len), ll = L.lowest(ind, q.len);
  for (i = 1; i < n; i++) {
    if (!ok(hh[i]) || i < q.len) continue;
    var rg = hh[i] - ll[i], vi = rg > 0 ? (ind[i] - ll[i]) / rg : 0;
    v = ok(v) ? (1 - k * vi) * v + k * vi * C.c[i] : C.c[i]; o[i] = v;
  }
  return { v: o };
});

X2('emarib', { p: { first: 20, step: 5 }, b: { first: [2, 200], step: [1, 50] }, plots: [['e1', 'line', '#34d399'], ['e2', 'line', '#4ade80'], ['e3', 'line', '#a3e635'], ['e4', 'line', '#facc15'], ['e5', 'line', '#fbbf24'], ['e6', 'line', '#fb923c'], ['e7', 'line', '#f87171'], ['e8', 'line', '#ff5a4d']] }, function (C, q) {
  var o = {}; for (var k = 0; k < 8; k++) o['e' + (k + 1)] = L.ema(C.c, q.first + k * q.step); return o;
});

X2('rainbow', { p: { len: 2 }, plots: [['r1', 'line', '#ff5a4d'], ['r2', 'line', '#fb7185'], ['r3', 'line', '#fb923c'], ['r4', 'line', '#f59e0b'], ['r5', 'line', '#facc15'], ['r6', 'line', '#a3e635'], ['r7', 'line', '#34d399'], ['r8', 'line', '#2dd4bf'], ['r9', 'line', '#38bdf8'], ['r10', 'line', '#a78bfa']] }, function (C, q) {
  var o = {}, x = C.c; for (var k = 1; k <= 10; k++) { x = L.sma(x, q.len); o['r' + k] = x; } return o;
});

X2('kalman', { p: { len: 20, qn: 0.1 }, sparse: true, b: { qn: [0.001, 5, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, ch = L.change(C.c), sd = L.stdev(ch, q.len), x = N, v = 0, p00 = 0, p01 = 0, p11 = 0, o = arr(n), dir = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(sd[i]) || !(sd[i] > 0)) continue;
    var R = sd[i] * sd[i], Q = q.qn * q.qn * R;
    if (!ok(x)) { x = C.c[i]; v = 0; p00 = R; p01 = 0; p11 = R; o[i] = x; dir[i] = 1; continue; }
    var xp = x + v, a00 = p00 + 2 * p01 + p11 + Q, a01 = p01 + p11, a11 = p11 + Q * 0.1;
    var S = a00 + R, k0 = a00 / S, k1 = a01 / S, e = C.c[i] - xp;
    x = xp + k0 * e; v = v + k1 * e;
    p00 = (1 - k0) * a00; p01 = (1 - k0) * a01; p11 = a11 - k1 * a01;
    o[i] = x; dir[i] = ok(o[i - 1]) ? (x >= o[i - 1] ? 1 : -1) : 1;
  }
  return L.trail(dir, o);
});

X2('rema', { p: { len: 12, lam: 0.5 }, b: { lam: [0, 5, 1] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var n = C.c.length, o = arr(n), al = 2 / (q.len + 1), r1 = N, r2 = N;
  for (var i = 0; i < n; i++) {
    var r;
    if (!ok(r1)) { r = C.c[i]; r2 = r; }
    else { r = (r1 + al * (C.c[i] - r1) + q.lam * (2 * r1 - r2)) / (1 + q.lam); r2 = r1; }
    r1 = r; o[i] = r;
  }
  return { v: o };
});

X2('median', { p: { len: 3, ma: 14, atr: 14, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', 'rgba(156,163,175,.6)'], ['v', 'line', '#34d399'], ['ma', 'line', '#ff5a4d'], ['lo', 'line', 'rgba(156,163,175,.6)']], band: ['up', 'lo', 'rgba(156,163,175,.06)'] }, function (C, q) {
  var n = C.c.length, s = L.hl2(C.h, C.l), md = arr(n), i, j;
  for (i = q.len - 1; i < n; i++) {
    var w = []; for (j = 0; j < q.len; j++) w.push(s[i - j]);
    w.sort(function (a, b) { return a - b; }); var m = w.length >> 1;
    md[i] = w.length % 2 ? w[m] : (w[m - 1] + w[m]) / 2;
  }
  var e = L.ema(md, q.ma), a = L.atr(C.h, C.l, C.c, q.atr), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(e[i]) && ok(a[i])) { up[i] = e[i] + q.mult * a[i]; lo[i] = e[i] - q.mult * a[i]; }
  return { v: md, ma: e, up: up, lo: lo };
});

X2('hamma', { p: { len: 20 }, plots: [['v', 'line', '#e879f9']] }, function (C, q) {
  var n = q.len, w = [], s = 0, i, j, x = C.c, o = arr(x.length);
  for (i = 0; i < n; i++) { w.push(n > 1 ? 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1)) : 1); s += w[i]; }
  for (j = n - 1; j < x.length; j++) { var a = 0; for (i = 0; i < n; i++) a += x[j - (n - 1 - i)] * w[i]; if (s) o[j] = a / s; }
  return { v: o };
});

X2('trima', { p: { len: 20 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var a = q.len % 2 ? (q.len + 1) / 2 : q.len / 2, b = q.len % 2 ? a : a + 1;
  return { v: L.sma(L.sma(C.c, a), b) };
});

X2('ehma', { p: { len: 20 }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var a = L.ema(C.c, Math.max(1, Math.floor(q.len / 2))), b = L.ema(C.c, q.len);
  return { v: L.ema(L.map2(a, b, function (x, y) { return 2 * x - y; }), Math.max(1, Math.round(Math.sqrt(q.len)))) };
});

X2('evwma', { p: { len: 20 }, plots: [['v', 'line', '#fb923c']] }, function (C, q) {
  var n = C.c.length, nb = L.sum(C.v, q.len), o = arr(n), e = N;
  for (var i = 0; i < n; i++) {
    if (!ok(nb[i])) continue;
    if (!ok(e)) e = C.c[i];
    else if (nb[i] > 0) e = (nb[i] - C.v[i]) * e / nb[i] + C.v[i] * C.c[i] / nb[i];
    o[i] = e;
  }
  return { v: o };
});

X2('sinwma', { p: { len: 14 }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) { return { v: h2_sinw(C.c, q.len) }; });

X2('bw2', { p: { len: 20 }, plots: [['v', 'line', '#60a5fa']] }, function (C, q) {
  var n = C.c.length, o = arr(n), x = C.c, w = Math.SQRT2 * Math.PI / q.len, a1 = Math.exp(-w), c2 = 2 * a1 * Math.cos(w), c3 = -a1 * a1, c1 = (1 - c2 - c3) / 4;
  for (var i = 0; i < n; i++) o[i] = i < 2 ? x[i] : c1 * (x[i] + 2 * x[i - 1] + x[i - 2]) + c2 * o[i - 1] + c3 * o[i - 2];
  return { v: o };
});

X2('dsma', { p: { len: 40 }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var n = C.c.length, o = arr(n), f = arr(n), x = C.c, w = Math.SQRT2 * Math.PI / (0.5 * q.len), a1 = Math.exp(-w), c2 = 2 * a1 * Math.cos(w), c3 = -a1 * a1, c1 = 1 - c2 - c3, i, z = arr(n), sq = arr(n);
  for (i = 0; i < n; i++) { z[i] = i >= 2 ? x[i] - x[i - 2] : 0; f[i] = i < 2 ? 0 : c1 * (z[i] + z[i - 1]) / 2 + c2 * f[i - 1] + c3 * f[i - 2]; sq[i] = f[i] * f[i]; }
  var ss = L.sum(sq, q.len), d = N;
  for (i = 0; i < n; i++) {
    if (!ok(ss[i])) continue;
    var rms = Math.sqrt(ss[i] / q.len), al = rms > 0 ? Math.min(1, Math.abs(f[i] / rms) * 5 / q.len) : 0;
    d = ok(d) ? al * x[i] + (1 - al) * d : x[i]; o[i] = d;
  }
  return { v: o };
});

X2('lagf', { p: { gamma: 0.7 }, b: { gamma: [0.01, 0.99, 1] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var n = C.c.length, o = arr(n), g = q.gamma, l0 = 0, l1 = 0, l2 = 0, l3 = 0;
  for (var i = 0; i < n; i++) {
    if (i === 0) { l0 = l1 = l2 = l3 = C.c[0]; }
    else {
      var p0 = l0, p1 = l1, p2 = l2, p3 = l3;
      l0 = (1 - g) * C.c[i] + g * p0; l1 = -g * l0 + p0 + g * p1; l2 = -g * l1 + p1 + g * p2; l3 = -g * l2 + p2 + g * p3;
    }
    o[i] = (l0 + 2 * l1 + 2 * l2 + l3) / 6;
  }
  return { v: o };
});

X2('decyc', { p: { per: 125 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var n = C.c.length, o = arr(n), x = C.c, w = 0.707 * 2 * Math.PI / q.per, cs = Math.cos(w), al = cs !== 0 ? (cs + Math.sin(w) - 1) / cs : 0, hp = arr(n), g = (1 - al / 2) * (1 - al / 2);
  for (var i = 0; i < n; i++) {
    hp[i] = i < 2 ? 0 : g * (x[i] - 2 * x[i - 1] + x[i - 2]) + 2 * (1 - al) * hp[i - 1] - (1 - al) * (1 - al) * hp[i - 2];
    o[i] = x[i] - hp[i];
  }
  return { v: o };
});

X2('adxvma', { p: { len: 14 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q) {
  var n = C.c.length, ad = L.adx(C.h, C.l, C.c, q.len, q.len).adx, hh = L.highest(ad, q.len), o = arr(n), v = N, base = 2 / (q.len + 1);
  for (var i = 0; i < n; i++) {
    if (!ok(ad[i]) || !ok(hh[i])) continue;
    var k = hh[i] > 0 ? base * ad[i] / hh[i] : 0;
    v = ok(v) ? v + k * (C.c[i] - v) : C.c[i]; o[i] = v;
  }
  return { v: o };
});

X2('rvwap', { p: { days: 10 }, plots: [['v', 'line', '#e879f9']] }, function (C, q) {
  var n = h2_bars(C, q.days), pv = L.sum(L.map2(h2_hlc3(C), C.v, function (a, b) { return a * b; }), n), vv = L.sum(C.v, n), o = arr(C.c.length);
  for (var i = 0; i < o.length; i++) if (ok(pv[i]) && ok(vv[i]) && vv[i] > 0) o[i] = pv[i] / vv[i];
  return { v: o };
});

function h2_anch(C, keyf) {
  var n = C.c.length, o = arr(n), cur = null, pv = 0, vv = 0;
  for (var i = 0; i < n; i++) {
    var k = keyf(C.t[i]); if (k !== cur) { cur = k; pv = 0; vv = 0; }
    pv += (C.h[i] + C.l[i] + C.c[i]) / 3 * C.v[i]; vv += C.v[i];
    if (vv > 0) o[i] = pv / vv;
  }
  return { v: o };
}
X2('vwapw', { p: {}, breaks: true, plots: [['v', 'line', '#38bdf8']] }, function (C) { return h2_anch(C, h2_weekk); });
X2('vwapm', { p: {}, breaks: true, plots: [['v', 'line', '#fb923c']] }, function (C) { return h2_anch(C, h2_monk); });

X2('twap', { p: {}, breaks: true, plots: [['v', 'line', '#60a5fa']] }, function (C) {
  var n = C.c.length, o = arr(n), keyf = L.barSec(C.t) < 86400 ? h2_dayk : h2_monk, cur = null, s = 0, k = 0;
  for (var i = 0; i < n; i++) {
    var kk = keyf(C.t[i]); if (kk !== cur) { cur = kk; s = 0; k = 0; }
    s += (C.h[i] + C.l[i] + C.c[i]) / 3; k++; o[i] = s / k;
  }
  return { v: o };
});

X2('midp', { p: { len: 14 }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var h = L.highest(C.h, q.len), l = L.lowest(C.l, q.len), o = arr(h.length);
  for (var i = 0; i < o.length; i++) if (ok(h[i]) && ok(l[i])) o[i] = (h[i] + l[i]) / 2;
  return { v: o };
});

X2('stsig', { p: { len: 10, mult: 3 }, sparse: true, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var s = L.supertrend(C.h, C.l, C.c, q.len, q.mult), n = C.c.length, d = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) if (ok(s.dir[i])) d[i] = -s.dir[i];
  for (i = 1; i < n; i++) if (ok(s.dir[i]) && ok(s.dir[i - 1])) { if (s.dir[i] < 0 && s.dir[i - 1] > 0) buy[i] = 1; if (s.dir[i] > 0 && s.dir[i - 1] < 0) sell[i] = 1; }
  var t = L.trail(d, s.line);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

/* batch 03: momentum / trend / volume oscillators written from their authors' published formulas */
function b3dv(a, b) { return ok(a) && ok(b) && b !== 0 ? a / b : N; }
function b3all(x, i, n) { if (i < n - 1) return false; for (var k = 0; k < n; k++) if (!ok(x[i - k])) return false; return true; }
function b3stoch(x, n) {                      /* stochastic of a series over n values: 0..100, NaN on a flat window */
  var o = arr(x.length);
  for (var i = n - 1; i < x.length; i++) {
    if (!b3all(x, i, n)) continue; var hi = -Infinity, lo = Infinity;
    for (var k = 0; k < n; k++) { var v = x[i - k]; if (v > hi) hi = v; if (v < lo) lo = v; }
    if (hi > lo) o[i] = 100 * (x[i] - lo) / (hi - lo);
  }
  return o;
}
function b3reg(c, n) {                        /* slope per bar and R-squared of price against time over n bars */
  var sl = arr(c.length), r2 = arr(c.length), sx = n * (n - 1) / 2, sxx = (n - 1) * n * (2 * n - 1) / 6, den = n * sxx - sx * sx;
  for (var j = n - 1; j < c.length; j++) {
    if (!b3all(c, j, n)) continue; var sy = 0, sxy = 0, syy = 0;
    for (var i = 0; i < n; i++) { var v = c[j - (n - 1) + i]; sy += v; sxy += i * v; syy += v * v; }
    var dy = n * syy - sy * sy; if (den <= 0) continue;
    sl[j] = (n * sxy - sx * sy) / den;
    var nu = n * sxy - sx * sy; r2[j] = dy > 1e-12 * Math.max(1, syy * n) ? Math.min(1, (nu * nu) / (den * dy)) : 0;
  }
  return { slope: sl, r2: r2 };
}
function b3rci(c, n) {                        /* Spearman rank correlation of price with time, in percent */
  var o = arr(c.length), den = n * (n * n - 1);
  for (var i = n - 1; i < c.length; i++) {
    if (!b3all(c, i, n)) continue; var d2 = 0;
    for (var k = 0; k < n; k++) {
      var g = 0, e = 0, v = c[i - k];
      for (var m = 0; m < n; m++) { if (m === k) continue; var w = c[i - m]; if (w > v) g++; else if (w === v) e++; }
      var d = (k + 1) - (1 + g + e / 2); d2 += d * d;
    }
    o[i] = 100 * (1 - 6 * d2 / den);
  }
  return o;
}
function b3sub(a, b) { return L.map2(a, b, function (x, y) { return x - y; }); }

X2('ccidiv', { pane: true, p: { len: 20, left: 5, right: 5 }, plots: [['v', 'line', '#22d3ee']], levels: [100, 0, -100], rp: 5,
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q, L) {
  var n = C.c.length, v = L.cci(C.h, C.l, C.c, q.len), bull = arr(n), bear = arr(n), lp = -1, hp = -1, R = q.right, Lf = q.left;
  for (var i = Lf + R; i < n; i++) {
    var p = i - R; if (!b3all(v, i, Lf + R + 1)) continue;
    var isLo = true, isHi = true;
    for (var k = p - Lf; k <= p + R; k++) {
      if (k === p) continue;
      if (k < p) { if (v[k] <= v[p]) isLo = false; if (v[k] >= v[p]) isHi = false; }
      else { if (v[k] < v[p]) isLo = false; if (v[k] > v[p]) isHi = false; }
    }
    if (isLo) { if (lp >= 0 && p - lp <= 60 && C.l[p] < C.l[lp] && v[p] > v[lp]) bull[p] = 1; lp = p; }
    if (isHi) { if (hp >= 0 && p - hp <= 60 && C.h[p] > C.h[hp] && v[p] < v[hp]) bear[p] = 1; hp = p; }
  }
  return { v: v, bull: bull, bear: bear };
});

X2('ash', { pane: true, p: { len: 9, sm: 1 }, plots: [['v', 'hist', ''], ['bull', 'line', '#34d399'], ['bear', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n);
  for (var i = 1; i < n; i++) { var d = C.c[i] - C.c[i - 1]; bu[i] = 0.5 * (Math.abs(d) + d); be[i] = 0.5 * (Math.abs(d) - d); }
  var sb = L.ema(L.rma(bu, q.len), q.sm), se = L.ema(L.rma(be, q.len), q.sm);
  return { v: b3sub(sb, se), bull: sb, bear: se };
});

X2('pso', { pane: true, p: { len: 8 }, plots: [['v', 'line', '#38bdf8']], levels: [0.9, 0, -0.9], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, raw = L.stoch(C.h, C.l, C.c, q.len, 1, 1).k, x = arr(n), s = Math.max(1, Math.round(Math.sqrt(q.len)));
  for (var i = 0; i < n; i++) if (ok(raw[i])) x[i] = 0.1 * (raw[i] - 50);
  var ss = L.ema(L.ema(x, s), s), o = arr(n);
  for (i = 0; i < n; i++) if (ok(ss[i])) { var e = Math.exp(Math.max(-30, Math.min(30, ss[i]))); o[i] = (e - 1) / (e + 1); }
  return { v: o };
});

X2('rmo', { pane: true, p: { len: 10, ema: 30 }, plots: [['v', 'hist', ''], ['ma', 'line', '#fb923c'], ['sig', 'line', '#60a5fa']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, m = C.c, avg = arr(n), s = arr(n), i;
  var all = []; for (var k = 0; k < 10; k++) { m = L.sma(m, 2); all.push(m); }
  var hh = L.highest(C.c, q.len), ll = L.lowest(C.c, q.len);
  for (i = 0; i < n; i++) {
    var t = 0, good = true; for (k = 0; k < 10; k++) { if (!ok(all[k][i])) { good = false; break; } t += all[k][i]; }
    if (good && ok(hh[i]) && hh[i] > ll[i]) s[i] = 100 * (C.c[i] - t / 10) / (hh[i] - ll[i]);
  }
  var s2 = L.ema(s, q.ema); return { v: s, ma: s2, sig: L.ema(s2, q.ema) };
});

X2('derosc', { pane: true, p: { rsi: 14, e1: 5, e2: 3, sig: 9 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var e = L.ema(L.ema(L.rsi(C.c, q.rsi), q.e1), q.e2), sg = L.sma(e, q.sig);
  return { v: b3sub(e, sg) };
});

X2('cbci', { pane: true, p: { rsi: 14, mom: 9, sm: 3, fast: 13, slow: 33 }, plots: [['v', 'line', '#c084fc'], ['fast', 'line', '#34d399'], ['slow', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), s = L.sma(r, q.sm), v = arr(n);
  for (var i = q.mom; i < n; i++) if (ok(r[i]) && ok(r[i - q.mom]) && ok(s[i])) v[i] = r[i] - r[i - q.mom] + s[i];
  return { v: v, fast: L.sma(v, q.fast), slow: L.sma(v, q.slow) };
});

X2('specialk', { pane: true, p: { sig: 100 }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, S = [[10, 10, 1], [15, 10, 2], [20, 10, 3], [30, 15, 4], [40, 50, 1], [65, 65, 2], [75, 75, 3], [100, 100, 4], [195, 130, 1], [265, 130, 2], [390, 130, 3], [530, 195, 4]];
  var parts = S.map(function (s) { return L.sma(L.roc(C.c, s[0]), s[1]); }), v = arr(n);
  for (var i = 0; i < n; i++) {
    var t = 0, good = true;
    for (var k = 0; k < S.length; k++) { if (!ok(parts[k][i])) { good = false; break; } t += parts[k][i] * S[k][2]; }
    if (good) v[i] = t;
  }
  return { v: v, sig: L.sma(v, q.sig) };
});

X2('dymi', { pane: true, p: { len: 14, tmin: 5, tmax: 30 }, b: { tmin: [2, 100], tmax: [2, 500] }, plots: [['v', 'line', '#c084fc']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, sd = L.stdev(C.c, 5), av = L.sma(sd, 10), o = arr(n), lo = Math.min(q.tmin, q.tmax), hi = Math.max(q.tmin, q.tmax);
  for (var i = 1; i < n; i++) {
    var vi = b3dv(sd[i], av[i]); if (!ok(vi) || vi <= 0) continue;
    var td = Math.max(lo, Math.min(hi, Math.floor(q.len / vi))); if (i - td < 0) continue;
    var u = 0, d = 0;
    for (var k = 0; k < td; k++) { var ch = C.c[i - k] - C.c[i - k - 1]; if (!ok(ch)) { u = N; break; } if (ch > 0) u += ch; else d -= ch; }
    if (ok(u) && u + d > 0) o[i] = 100 * u / (u + d);
  }
  return { v: o };
});

X2('scci', { pane: true, p: { len: 20, sl: 14, k: 3, d: 3 }, plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var k = L.sma(b3stoch(L.cci(C.h, C.l, C.c, q.len), q.sl), q.k); return { k: k, d: L.sma(k, q.d) };
});

X2('woodie', { pane: true, p: { len: 14, fast: 6 }, plots: [['cci', 'hist', ''], ['turbo', 'line', '#fb923c']], levels: [200, 100, 0, -100, -200] }, function (C, q, L) {
  return { cci: L.cci(C.h, C.l, C.c, q.len), turbo: L.cci(C.h, C.l, C.c, q.fast) };
});

X2('smie', { pane: true, p: { long: 20, short: 5, sig: 5 }, plots: [['osc', 'hist', ''], ['erg', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var t = L.tsi(C.c, q.long, q.short).map(function (x) { return ok(x) ? x / 100 : N; }), sg = L.ema(t, q.sig);
  return { osc: b3sub(t, sg), erg: t, sig: sg };
});

X2('apo', { pane: true, p: { fast: 12, slow: 26 }, plots: [['v', 'line', '#38bdf8']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: b3sub(L.ema(C.c, q.fast), L.ema(C.c, q.slow)) };
});

X2('cfo', { pane: true, p: { len: 14, sig: 3 }, plots: [['v', 'line', '#2dd4bf'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var lr = L.linreg(C.c, q.len, 0), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(lr[i]) && C.c[i] !== 0) o[i] = 100 * (C.c[i] - lr[i]) / C.c[i];
  return { v: o, sig: L.sma(o, q.sig) };
});

X2('imi', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#a3e635']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 0; i < n; i++) { u[i] = Math.max(C.c[i] - C.o[i], 0); d[i] = Math.max(C.o[i] - C.c[i], 0); }
  var su = L.sum(u, q.len), sd = L.sum(d, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(su[i]) && ok(sd[i]) && su[i] + sd[i] > 0) o[i] = 100 * su[i] / (su[i] + sd[i]);
  return { v: o };
});

X2('qstick', { pane: true, p: { len: 8 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: L.sma(b3sub(C.c, C.o), q.len) };
});

X2('rwi', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, tr = L.trueRange(C.h, C.l, C.c), cs = [0], hi = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) cs.push(cs[i] + tr[i]);
  for (i = q.len; i < n; i++) {
    var bh = 0, bl = 0;
    for (var k = 2; k <= q.len; k++) {
      var a = (cs[i + 1] - cs[i + 1 - k]) / k, den = a * Math.sqrt(k); if (!(den > 0)) continue;
      var x = (C.h[i] - C.l[i - k]) / den, y = (C.h[i - k] - C.l[i]) / den; if (x > bh) bh = x; if (y > bl) bl = y;
    }
    hi[i] = bh; lo[i] = bl;
  }
  return { hi: hi, lo: lo };
});

X2('pgo', { pane: true, p: { len: 89 }, plots: [['v', 'line', '#fb923c']], levels: [3, 0, -3] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), a = L.ema(L.trueRange(C.h, C.l, C.c), q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) o[i] = b3dv(C.c[i] - m[i], a[i]);
  return { v: o };
});

X2('pfe', { pane: true, p: { len: 10, sm: 5 }, plots: [['v', 'line', '#2dd4bf']], levels: [50, 0, -50] }, function (C, q, L) {
  var n = C.c.length, raw = arr(n), c = C.c;
  for (var i = q.len + 1; i < n; i++) {
    var d = c[i] - c[i - q.len], s = 0;
    for (var k = 0; k < q.len; k++) { var e = c[i - k] - c[i - k - 1]; s += Math.sqrt(e * e + 1); }
    raw[i] = (d > 0 ? 1 : d < 0 ? -1 : 0) * 100 * Math.sqrt(d * d + q.len * q.len) / s;
  }
  return { v: L.ema(raw, q.sm) };
});

X2('er', { pane: true, p: { len: 10 }, plots: [['v', 'line', '#facc15']], levels: [0.6, 0.3], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, a = arr(n), o = arr(n);
  for (var i = 1; i < n; i++) a[i] = Math.abs(C.c[i] - C.c[i - 1]);
  var s = L.sum(a, q.len);
  for (i = q.len; i < n; i++) if (ok(s[i]) && s[i] > 0) o[i] = Math.min(1, Math.abs(C.c[i] - C.c[i - q.len]) / s[i]);
  return { v: o };
});

X2('tsix', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['v', 'line', '#38bdf8']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6;
  for (var j = m - 1; j < n; j++) {
    if (!b3all(C.c, j, m)) continue; var sy = 0, sxy = 0, syy = 0;
    for (var i = 0; i < m; i++) { var v = C.c[j - (m - 1) + i]; sy += v; sxy += i * v; syy += v * v; }
    var dx = m * sxx - sx * sx, dy = m * syy - sy * sy;
    if (dx > 0 && dy > 1e-12 * Math.max(1, syy * m)) o[j] = Math.max(-1, Math.min(1, (m * sxy - sx * sy) / Math.sqrt(dx * dy)));
    else o[j] = 0;
  }
  return { v: o };
});

X2('rci', { pane: true, p: { len: 9 }, b: { len: [2, 500] }, plots: [['v', 'line', '#e879f9']], levels: [80, 0, -80], range: [-100, 100] }, function (C, q) {
  return { v: b3rci(C.c, q.len) };
});

X2('rci3', { pane: true, p: { r1: 9, r2: 26, r3: 52 }, b: { r1: [2, 500], r2: [2, 500], r3: [2, 500] }, plots: [['a', 'line', '#34d399'], ['b', 'line', '#facc15'], ['c', 'line', '#ff5a4d']], levels: [80, 0, -80], range: [-100, 100] }, function (C, q) {
  return { a: b3rci(C.c, q.r1), b: b3rci(C.c, q.r2), c: b3rci(C.c, q.r3) };
});

X2('macdl', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['leader', 'line', '#facc15'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var ef = L.ema(C.c, q.fast), es = L.ema(C.c, q.slow), n = C.c.length, m = b3sub(ef, es);
  var d1 = L.ema(b3sub(C.c, ef), q.fast), d2 = L.ema(b3sub(C.c, es), q.slow), ld = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(d1[i]) && ok(d2[i])) ld[i] = m[i] + d1[i] - d2[i];
  var sg = L.ema(m, q.sig); return { hist: b3sub(m, sg), macd: m, leader: ld, signal: sg };
});

X2('zlmacd', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  function zl(x, k) { var a = L.ema(x, k), b = L.ema(a, k); return L.map2(a, b, function (p, r) { return 2 * p - r; }); }
  var m = b3sub(zl(C.c, q.fast), zl(C.c, q.slow)), sg = L.ema(m, q.sig); return { hist: b3sub(m, sg), macd: m, signal: sg };
});

X2('vwmacd', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = b3sub(L.vwma(C.c, C.v, q.fast), L.vwma(C.c, C.v, q.slow)), sg = L.ema(m, q.sig); return { hist: b3sub(m, sg), macd: m, signal: sg };
});

X2('elderray', { pane: true, p: { ema: 13 }, plots: [['bull', 'hist', ''], ['bear', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var e = L.ema(C.c, q.ema); return { bull: b3sub(C.h, e), bear: b3sub(C.l, e) };
});

X2('gator', { pane: true, p: { jaw: 13, teeth: 8, lips: 5, jawOff: 8, teethOff: 5, lipsOff: 3 }, plots: [['up', 'hist', ''], ['lo', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.hl2(C.h, C.l), n = C.c.length, jw = L.back(L.rma(m, q.jaw), q.jawOff), te = L.back(L.rma(m, q.teeth), q.teethOff), li = L.back(L.rma(m, q.lips), q.lipsOff), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) { if (ok(jw[i]) && ok(te[i])) up[i] = Math.abs(jw[i] - te[i]); if (ok(te[i]) && ok(li[i])) lo[i] = -Math.abs(te[i] - li[i]); }
  return { up: up, lo: lo };
});

X2('mfib', { pane: true, sparse: true, p: {}, plots: [['v', 'line', 'rgba(156,163,175,.6)'], ['g', 'dots', '#34d399'], ['f', 'dots', '#a16207'], ['k', 'dots', '#38bdf8'], ['s', 'dots', '#f472b6']] }, function (C) {
  var n = C.c.length, v = arr(n), g = arr(n), f = arr(n), k = arr(n), s = arr(n);
  for (var i = 0; i < n; i++) if (C.v[i] > 0) v[i] = (C.h[i] - C.l[i]) / C.v[i];
  for (i = 1; i < n; i++) {
    if (!ok(v[i]) || !ok(v[i - 1])) continue; var mu = v[i] > v[i - 1], vu = C.v[i] > C.v[i - 1];
    if (mu && vu) g[i] = v[i]; else if (!mu && !vu) f[i] = v[i]; else if (mu && !vu) k[i] = v[i]; else s[i] = v[i];
  }
  return { v: v, g: g, f: f, k: k, s: s };
});

X2('psy', { pane: true, p: { len: 12 }, plots: [['v', 'line', '#fbbf24']], levels: [75, 50, 25], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), o = arr(n); for (var i = 1; i < n; i++) u[i] = C.c[i] > C.c[i - 1] ? 1 : 0;
  var s = L.sum(u, q.len); for (i = 0; i < n; i++) if (ok(s[i])) o[i] = 100 * s[i] / q.len; return { v: o };
});

X2('disp', { pane: true, p: { len: 14 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var e = L.ema(C.c, q.len), n = C.c.length, o = arr(n); for (var i = 0; i < n; i++) if (ok(e[i]) && e[i] !== 0) o[i] = 100 * (C.c[i] - e[i]) / e[i]; return { v: o };
});

X2('lrslope', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q) { return { v: b3reg(C.c, q.len).slope }; });

X2('rsq', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['v', 'line', '#60a5fa']], levels: [0.7, 0.3], range: [0, 1] }, function (C, q) { return { v: b3reg(C.c, q.len).r2 }; });

X2('zscore', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#a78bfa']], levels: [2, 0, -2] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), s = L.stdev(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(s[i]) && s[i] > 0) o[i] = (C.c[i] - m[i]) / s[i];
  return { v: o };
});

X2('pctrank', { pane: true, p: { len: 100 }, plots: [['v', 'line', '#2dd4bf']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) { return { v: L.prank(C.c, q.len) }; });

X2('aroonosc', { pane: true, p: { len: 25 }, plots: [['v', 'hist', '']], levels: [50, 0, -50], range: [-100, 100] }, function (C, q, L) {
  var a = L.aroon(C.h, C.l, q.len); return { v: b3sub(a.up, a.dn) };
});

X2('vhf', { pane: true, p: { len: 28 }, plots: [['v', 'line', '#fb923c']], levels: [0.35] }, function (C, q, L) {
  var n = C.c.length, a = arr(n), o = arr(n); for (var i = 1; i < n; i++) a[i] = Math.abs(C.c[i] - C.c[i - 1]);
  var s = L.sum(a, q.len), hh = L.highest(C.c, q.len), ll = L.lowest(C.c, q.len);
  for (i = 0; i < n; i++) if (ok(s[i]) && s[i] > 0 && ok(hh[i])) o[i] = (hh[i] - ll[i]) / s[i];
  return { v: o };
});

X2('adxr', { pane: true, p: { len: 14, smooth: 14 }, plots: [['adx', 'line', '#f43f5e'], ['adxr', 'line', '#38bdf8']], levels: [25] }, function (C, q, L) {
  var a = L.adx(C.h, C.l, C.c, q.len, q.smooth).adx, n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) if (ok(a[i]) && ok(a[i - q.len])) o[i] = (a[i] + a[i - q.len]) / 2;
  return { adx: a, adxr: o };
});

X2('csi', { pane: true, p: { len: 14, cm: 0 }, b: { cm: [0, 10000] }, plots: [['v', 'line', '#facc15']] }, function (C, q, L) {
  var a = L.adx(C.h, C.l, C.c, q.len, q.len).adx, at = L.atr(C.h, C.l, C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) if (ok(a[i]) && ok(a[i - q.len]) && ok(at[i])) o[i] = (a[i] + a[i - q.len]) / 2 * at[i] * 100 / (150 + q.cm);
  return { v: o };
});

X2('ravi', { pane: true, p: { fast: 7, slow: 65 }, plots: [['v', 'line', '#e879f9']], levels: [3] }, function (C, q, L) {
  var f = L.sma(C.c, q.fast), s = L.sma(C.c, q.slow), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(f[i]) && ok(s[i]) && s[i] !== 0) o[i] = 100 * Math.abs(f[i] - s[i]) / Math.abs(s[i]);
  return { v: o };
});

X2('tii', { pane: true, p: { len: 60, minor: 30 }, plots: [['v', 'line', '#34d399']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), n = C.c.length, p = arr(n), d = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i])) { var x = C.c[i] - m[i]; p[i] = x > 0 ? x : 0; d[i] = x < 0 ? -x : 0; }
  var sp = L.sum(p, q.minor), sd = L.sum(d, q.minor);
  for (i = 0; i < n; i++) if (ok(sp[i]) && ok(sd[i]) && sp[i] + sd[i] > 0) o[i] = 100 * sp[i] / (sp[i] + sd[i]);
  return { v: o };
});

X2('ttf', { pane: true, p: { len: 15 }, plots: [['v', 'line', '#38bdf8']], levels: [100, 0, -100] }, function (C, q, L) {
  var hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i]) || !ok(hh[i - q.len]) || !ok(ll[i - q.len])) continue;
    var bp = hh[i] - ll[i - q.len], sp = hh[i - q.len] - ll[i];
    if (bp + sp !== 0) o[i] = 200 * (bp - sp) / (bp + sp);
  }
  return { v: o };
});

X2('impulse', { pane: true, sparse: true, p: { ema: 13, fast: 12, slow: 26, sig: 9 }, plots: [['v', 'hist', ''], ['n', 'dots', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var e = L.ema(C.c, q.ema), h = L.macd(C.c, q.fast, q.slow, q.sig).hist, n = C.c.length, v = arr(n), z = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(e[i]) || !ok(e[i - 1]) || !ok(h[i]) || !ok(h[i - 1])) continue;
    var up = e[i] > e[i - 1] && h[i] > h[i - 1], dn = e[i] < e[i - 1] && h[i] < h[i - 1];
    if (up) v[i] = 1; else if (dn) v[i] = -1; else z[i] = 0;
  }
  return { v: v, n: z };
});

X2('wolf', { pane: true, p: { fast: 3, slow: 8 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: b3sub(L.sma(C.c, q.fast), L.sma(C.c, q.slow)) };
});

X2('osc310', { pane: true, p: { fast: 3, slow: 10, sig: 16 }, plots: [['osc', 'line', '#38bdf8'], ['sig', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.hl2(C.h, C.l), o = b3sub(L.sma(m, q.fast), L.sma(m, q.slow)); return { osc: o, sig: L.sma(o, q.sig) };
});

X2('demark', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#22d3ee']], levels: [0.7, 0.5, 0.3], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, a = arr(n), b = arr(n), o = arr(n);
  for (var i = 1; i < n; i++) { a[i] = Math.max(C.h[i] - C.h[i - 1], 0); b[i] = Math.max(C.l[i - 1] - C.l[i], 0); }
  var sa = L.sma(a, q.len), sb = L.sma(b, q.len);
  for (i = 0; i < n; i++) if (ok(sa[i]) && ok(sb[i]) && sa[i] + sb[i] > 0) o[i] = sa[i] / (sa[i] + sb[i]);
  return { v: o };
});

X2('rei', { pane: true, p: { len: 8 }, plots: [['v', 'line', '#fb923c']], levels: [60, 0, -60], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, nu = arr(n), de = arr(n), o = arr(n), h = C.h, l = C.l, c = C.c;
  for (var i = 8; i < n; i++) {
    var ok1 = (h[i] >= l[i - 5] || h[i] >= l[i - 6]) && (l[i] <= h[i - 5] || l[i] <= h[i - 6]) && (h[i - 2] >= c[i - 7] || h[i - 2] >= c[i - 8]) && (l[i - 2] <= c[i - 7] || l[i - 2] <= c[i - 8]);
    var a = h[i] - h[i - 2], b = l[i] - l[i - 2];
    nu[i] = ok1 ? a + b : 0; de[i] = ok1 ? Math.abs(a) + Math.abs(b) : 0;
  }
  var sn = L.sum(nu, q.len), sd = L.sum(de, q.len);
  for (i = 0; i < n; i++) if (ok(sn[i]) && ok(sd[i])) o[i] = sd[i] > 0 ? 100 * sn[i] / sd[i] : 0;
  return { v: o };
});

X2('gapo', { pane: true, p: { len: 5 }, b: { len: [2, 500] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q, L) {
  var hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), n = C.c.length, o = arr(n), lg = Math.log(q.len);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i]) && hh[i] > ll[i]) o[i] = Math.log(hh[i] - ll[i]) / lg;
  return { v: o };
});

X2('inertia', { pane: true, p: { len: 20, sdl: 10, rv: 14 }, plots: [['v', 'line', '#34d399']], levels: [50] }, function (C, q, L) {
  var n = C.c.length, sd = L.stdev(C.c, q.sdl), u = arr(n), d = arr(n), r = arr(n);
  for (var i = 1; i < n; i++) if (ok(sd[i])) { u[i] = C.c[i] > C.c[i - 1] ? sd[i] : 0; d[i] = C.c[i] < C.c[i - 1] ? sd[i] : 0; }
  var eu = L.ema(u, q.rv), ed = L.ema(d, q.rv);
  for (i = 0; i < n; i++) if (ok(eu[i]) && ok(ed[i]) && eu[i] + ed[i] > 0) r[i] = 100 * eu[i] / (eu[i] + ed[i]);
  return { v: L.linreg(r, q.len, 0) };
});

X2('wavepm', { pane: true, p: { len: 20, lb: 100 }, b: { lb: [5, 500] }, plots: [['v', 'line', '#f472b6']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var sd = L.stdev(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) {
    if (!b3all(sd, i, q.lb)) continue; var hi = -Infinity, lo = Infinity;
    for (var k = 0; k < q.lb; k++) { var v = sd[i - k]; if (v > hi) hi = v; if (v < lo) lo = v; }
    o[i] = hi > lo ? 100 * (sd[i] - lo) / (hi - lo) : 50;
  }
  return { v: o };
});

X2('pvo', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['pvo', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var f = L.ema(C.v, q.fast), s = L.ema(C.v, q.slow), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(f[i]) && ok(s[i]) && s[i] !== 0) o[i] = 100 * (f[i] - s[i]) / s[i];
  var sg = L.ema(o, q.sig); return { hist: b3sub(o, sg), pvo: o, signal: sg };
});

/* batch 04: momentum, volatility, Ehlers cycle and volume-zone indicators, each written from its author's published method */
var P4 = {
  hi: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = -Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v > m) m = v; } if (g) o[i] = m; } return o; },
  lo: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v < m) m = v; } if (g) o[i] = m; } return o; },
  ann: function (t) { var s = L.barSec(t); return s > 0 ? 365 * 86400 / s : 365; },
  /* Ehlers two-pole high-pass (0.707 form), zero start */
  hp2: function (x, per) {
    var n = x.length, o = new Array(n), w = 0.707 * 2 * Math.PI / per, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w), b = (1 - a / 2) * (1 - a / 2), c = 1 - a;
    for (var i = 0; i < n; i++) {
      if (i < 2) { o[i] = 0; continue; }
      o[i] = b * (x[i] - 2 * x[i - 1] + x[i - 2]) + 2 * c * o[i - 1] - c * c * o[i - 2];
    }
    return o;
  },
  /* Ehlers one-pole high-pass */
  hp1: function (x, per) {
    var n = x.length, o = new Array(n), w = 2 * Math.PI / per, a = (1 - Math.sin(w)) / Math.cos(w);
    for (var i = 0; i < n; i++) o[i] = i < 1 ? 0 : 0.5 * (1 + a) * (x[i] - x[i - 1]) + a * o[i - 1];
    return o;
  },
  /* Ehlers SuperSmoother; start = 'x' copies the input on the first two bars, otherwise zero */
  ss: function (x, per, start) {
    var n = x.length, o = new Array(n), a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a, c1 = 1 - c2 - c3;
    for (var i = 0; i < n; i++) {
      if (i < 2) { o[i] = start === 'x' ? x[i] : 0; continue; }
      o[i] = c1 * (x[i] + x[i - 1]) / 2 + c2 * o[i - 1] + c3 * o[i - 2];
    }
    return o;
  },
  /* Hilbert-transform homodyne discriminator: dominant cycle period (whole bars), NaN while it settles */
  dcp: function (p) {
    var n = p.length, z = function () { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = 0; return a; };
    var sm = z(), de = z(), q1 = z(), i1 = z(), i2 = z(), q2 = z(), re = z(), im = z(), per = z(), sp = z(), o = arr(n);
    var g = function (x, i, k) { return i - k >= 0 ? x[i - k] : 0; };
    for (var i = 0; i < n; i++) {
      sm[i] = i >= 3 ? (4 * p[i] + 3 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 10 : 0;
      var adj = 0.075 * g(per, i, 1) + 0.54;
      de[i] = (0.0962 * sm[i] + 0.5769 * g(sm, i, 2) - 0.5769 * g(sm, i, 4) - 0.0962 * g(sm, i, 6)) * adj;
      q1[i] = (0.0962 * de[i] + 0.5769 * g(de, i, 2) - 0.5769 * g(de, i, 4) - 0.0962 * g(de, i, 6)) * adj;
      i1[i] = g(de, i, 3);
      var ji = (0.0962 * i1[i] + 0.5769 * g(i1, i, 2) - 0.5769 * g(i1, i, 4) - 0.0962 * g(i1, i, 6)) * adj;
      var jq = (0.0962 * q1[i] + 0.5769 * g(q1, i, 2) - 0.5769 * g(q1, i, 4) - 0.0962 * g(q1, i, 6)) * adj;
      i2[i] = 0.2 * (i1[i] - jq) + 0.8 * g(i2, i, 1);
      q2[i] = 0.2 * (q1[i] + ji) + 0.8 * g(q2, i, 1);
      var r0 = i2[i] * g(i2, i, 1) + q2[i] * g(q2, i, 1), m0 = i2[i] * g(q2, i, 1) - q2[i] * g(i2, i, 1);
      re[i] = 0.2 * r0 + 0.8 * g(re, i, 1); im[i] = 0.2 * m0 + 0.8 * g(im, i, 1);
      var pr = 0, prev = g(per, i, 1);
      if (im[i] !== 0 && re[i] !== 0) pr = 2 * Math.PI / Math.atan(im[i] / re[i]);
      if (prev > 0) { if (pr > 1.5 * prev) pr = 1.5 * prev; if (pr < 0.67 * prev) pr = 0.67 * prev; }
      if (!(pr >= 6)) pr = 6; if (pr > 50) pr = 50;
      per[i] = 0.2 * pr + 0.8 * prev;
      sp[i] = 0.33 * per[i] + 0.67 * g(sp, i, 1);
      if (i >= 32) o[i] = Math.floor(sp[i] + 0.5);
    }
    return o;
  },
  /* Widner projection bands: the regression slope of the highs (lows) projects every high (low) of the window to now */
  proj: function (h, l, len) {
    var n = h.length, up = arr(n), lo = arr(n), sk = len * (len - 1) / 2, skk = (len - 1) * len * (2 * len - 1) / 6, den = len * skk - sk * sk;
    for (var i = len - 1; i < n; i++) {
      var sh = 0, skh = 0, sl = 0, skl = 0;
      for (var k = 0; k < len; k++) { var a = h[i - len + 1 + k], b = l[i - len + 1 + k]; sh += a; skh += k * a; sl += b; skl += k * b; }
      var bh = den ? (len * skh - sk * sh) / den : 0, bl = den ? (len * skl - sk * sl) / den : 0, mx = -Infinity, mn = Infinity;
      for (var j = 0; j < len; j++) {
        var u = h[i - len + 1 + j] + bh * (len - 1 - j), d = l[i - len + 1 + j] + bl * (len - 1 - j);
        if (u > mx) mx = u; if (d < mn) mn = d;
      }
      up[i] = mx; lo[i] = mn;
    }
    return { up: up, lo: lo };
  }
};

X2('amom', { pane: true, p: { len: 8, sm: 6 }, b: { len: [1, 200], sm: [1, 200] }, plots: [['v', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.sm), m = L.sma(C.c, 2 * q.len + 1), o = arr(n);
  for (var i = 0; i < n; i++) if (ok(e[i]) && ok(m[i]) && m[i] !== 0) o[i] = 100 * (e[i] / m[i] - 1);
  return { v: o };
});

X2('aslrsi', { pane: true, p: { len: 14, sm: 5 }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  return { v: L.rsi(L.ema(C.c, q.sm), q.len) };
});

X2('aeco', { pane: true, p: { len: 14, fast: 5, slow: 32, sig: 9 }, b: { fast: [1, 200], slow: [2, 300] }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), a1 = N, a2 = N, b1 = N, b2 = N, f = Math.min(q.fast, q.slow), s = Math.max(q.fast, q.slow);
  for (var i = q.len; i < n; i++) {
    var ch = Math.abs(C.c[i] - C.c[i - q.len]), vol = 0;
    for (var k = 0; k < q.len; k++) vol += Math.abs(C.c[i - k] - C.c[i - k - 1]);
    var er = vol ? ch / vol : 0, al = 2 / (f + (s - f) * (1 - er) + 1), x = C.c[i] - C.o[i], y = C.h[i] - C.l[i];
    if (!ok(a1)) { a1 = x; a2 = x; b1 = y; b2 = y; }
    else { a1 += al * (x - a1); a2 += al * (a1 - a2); b1 += al * (y - b1); b2 += al * (b1 - b2); }
    if (b2 > 0) o[i] = 100 * a2 / b2;
  }
  return { v: o, sig: L.ema(o, q.sig) };
});

X2('bbimp', { pane: true, p: { len: 20, mult: 2, sm: 3 }, b: { mult: [0.1, 20, 1] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), raw = arr(n);
  for (var i = 1; i < n; i++) if (ok(b.up[i]) && b.up[i] > b.lo[i]) raw[i] = 100 * (C.c[i] - C.c[i - 1]) / (b.up[i] - b.lo[i]);
  return { v: L.ema(raw, q.sm) };
});

X2('cvi', { pane: true, p: { len: 8 }, plots: [['v', 'line', '#2dd4bf']], levels: [1, 0, -1] }, function (C, q, L) {
  var n = C.c.length, a = L.atr(C.h, C.l, C.c, q.len), m = L.sma(C.c, q.len), o = arr(n), r = Math.sqrt(q.len);
  for (var i = 0; i < n; i++) if (ok(a[i]) && ok(m[i]) && a[i] > 0) o[i] = (C.c[i] - m[i]) / (a[i] * r);
  return { v: o };
});

X2('dmistoch', { pane: true, p: { len: 10, stoch: 10, sm: 3 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len), d = arr(n), raw = arr(n);
  for (var i = 0; i < n; i++) if (ok(a.pdi[i]) && ok(a.mdi[i])) d[i] = a.pdi[i] - a.mdi[i];
  var hh = P4.hi(d, q.stoch), ll = P4.lo(d, q.stoch);
  for (i = 0; i < n; i++) if (ok(hh[i])) raw[i] = hh[i] > ll[i] ? (d[i] - ll[i]) / (hh[i] - ll[i]) * 100 : 50;
  return { v: L.sma(raw, q.sm) };
});

X2('projosc', { pane: true, p: { len: 14, sm: 3 }, plots: [['v', 'line', '#34d399'], ['sig', 'line', '#fb923c']], levels: [80, 50, 20] }, function (C, q, L) {
  var n = C.c.length, pb = P4.proj(C.h, C.l, q.len), o = arr(n);
  for (var i = 0; i < n; i++) if (ok(pb.up[i]) && pb.up[i] > pb.lo[i]) o[i] = 100 * (C.c[i] - pb.lo[i]) / (pb.up[i] - pb.lo[i]);
  return { v: o, sig: L.ema(o, q.sm) };
});

X2('projb', { p: { len: 14 }, plots: [['up', 'line', '#ff5a4d'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.06)'] }, function (C, q) {
  var pb = P4.proj(C.h, C.l, q.len); return { up: pb.up, lo: pb.lo };
});

X2('szo', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#c084fc']], levels: [70, 40, 0, -40, -70] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) r[i] = C.c[i] > C.c[i - 1] ? 1 : -1;
  return { v: L.ema(r, q.len).map(function (x) { return ok(x) ? 100 * x : N; }) };
});

X2('stiff', { pane: true, p: { len: 100, win: 60, sm: 3 }, b: { len: [5, 500], win: [2, 500] }, plots: [['v', 'line', '#facc15']], levels: [90, 50], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), s = L.stdev(C.c, q.len), ab = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(s[i])) ab[i] = C.c[i] > m[i] - 0.2 * s[i] ? 1 : 0;
  return { v: L.ema(L.sum(ab, q.win).map(function (x) { return ok(x) ? x * 100 / q.win : N; }), q.sm) };
});

X2('vqi', { pane: true, p: { fast: 9, slow: 200 }, b: { fast: [1, 200], slow: [2, 500] }, plots: [['cum', 'line', 'rgba(156,163,175,.6)'], ['fast', 'line', '#34d399'], ['slow', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, cum = arr(n), tr = L.tr(C.h, C.l, C.c), vq = 0, s = 0;
  for (var i = 1; i < n; i++) {
    var rg = C.h[i] - C.l[i];
    if (tr[i] > 0 && rg > 0) vq = ((C.c[i] - C.c[i - 1]) / tr[i] + (C.c[i] - C.o[i]) / rg) * 0.5;
    s += Math.abs(vq) * ((C.c[i] - C.c[i - 1]) + (C.c[i] - C.o[i])) * 0.5; cum[i] = s;
  }
  return { cum: cum, fast: L.sma(cum, q.fast), slow: L.sma(cum, q.slow) };
});

X2('volr', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#f59e0b']], levels: [2, 1] }, function (C, q, L) {
  var n = C.c.length, t = L.tr(C.h, C.l, C.c), e = L.ema(t, q.len), o = arr(n);
  for (var i = 1; i < n; i++) if (ok(e[i]) && e[i] > 0) o[i] = t[i] / e[i];
  return { v: o };
});

X2('obvosc', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'vol' }, function (C, q, L) {
  var ob = L.obv(C.c, C.v), e = L.ema(ob, q.len), o = arr(ob.length);
  for (var i = 0; i < o.length; i++) if (ok(ob[i]) && ok(e[i])) o[i] = ob[i] - e[i];
  return { v: o };
});

X2('cumrsi', { pane: true, p: { rsi: 2, len: 2 }, plots: [['v', 'line', '#2962ff']], levels: [65, 35] }, function (C, q, L) {
  return { v: L.sum(L.rsi(C.c, q.rsi), q.len) };
});

X2('ibs', { pane: true, p: { sm: 3 }, plots: [['v', 'line', 'rgba(156,163,175,.6)'], ['s', 'line', '#38bdf8']], levels: [0.8, 0.5, 0.2], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > C.l[i]) o[i] = (C.c[i] - C.l[i]) / (C.h[i] - C.l[i]);
  return { v: o, s: L.sma(o, q.sm) };
});

X2('clv', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0], range: [-1, 1] }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > C.l[i]) o[i] = ((C.c[i] - C.l[i]) - (C.h[i] - C.c[i])) / (C.h[i] - C.l[i]);
  return { v: o };
});

X2('cgosc', { pane: true, p: { len: 10 }, b: { len: [2, 200] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, s = L.hl2(C.h, C.l), o = arr(n), t = arr(n);
  for (var i = q.len - 1; i < n; i++) {
    var nu = 0, de = 0;
    for (var k = 0; k < q.len; k++) { nu += (k + 1) * s[i - k]; de += s[i - k]; }
    if (de !== 0) o[i] = (q.len + 1) / 2 - nu / de;
  }
  for (i = 1; i < n; i++) t[i] = o[i - 1];
  return { v: o, trig: t };
});

X2('cyber', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 1, 1] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, p = L.hl2(C.h, C.l), s = arr(n), cy = arr(n), o = arr(n), t = arr(n), a = q.alpha, k1 = (1 - 0.5 * a) * (1 - 0.5 * a), k2 = 1 - a;
  for (var i = 0; i < n; i++) {
    if (i >= 3) s[i] = (p[i] + 2 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 6;
    if (i < 2) cy[i] = 0;
    else if (i < 7) cy[i] = (p[i] - 2 * p[i - 1] + p[i - 2]) / 4;
    else cy[i] = k1 * (s[i] - 2 * s[i - 1] + s[i - 2]) + 2 * k2 * cy[i - 1] - k2 * k2 * cy[i - 2];
    if (i >= 3) o[i] = cy[i];
    if (i >= 4) t[i] = cy[i - 1];
  }
  return { v: o, trig: t };
});

X2('roof', { pane: true, p: { hp: 48, ss: 10 }, b: { hp: [4, 500], ss: [2, 200] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var f = P4.ss(P4.hp2(C.c, q.hp), q.ss, 0), o = arr(f.length);
  for (var i = 3; i < f.length; i++) o[i] = f[i];
  return { v: o };
});

X2('ebsw', { pane: true, p: { hp: 40, ss: 10 }, b: { hp: [4, 500], ss: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [1, 0, -1], range: [-1, 1] }, function (C, q) {
  var f = P4.ss(P4.hp1(C.c, q.hp), q.ss, 0), n = f.length, o = arr(n);
  for (var i = 3; i < n; i++) {
    var w = (f[i] + f[i - 1] + f[i - 2]) / 3, pw = (f[i] * f[i] + f[i - 1] * f[i - 1] + f[i - 2] * f[i - 2]) / 3;
    if (pw > 0) o[i] = w / Math.sqrt(pw);
  }
  return { v: o };
});

X2('univ', { pane: true, p: { ss: 20 }, b: { ss: [2, 300] }, plots: [['v', 'line', '#f472b6']], levels: [0] }, function (C, q) {
  var n = C.c.length, wn = new Array(n), o = arr(n), pk = 0;
  for (var i = 0; i < n; i++) wn[i] = i >= 2 ? (C.c[i] - C.c[i - 2]) / 2 : 0;
  var f = P4.ss(wn, q.ss, 0);
  for (i = 0; i < n; i++) {
    pk *= 0.991; if (Math.abs(f[i]) > pk) pk = Math.abs(f[i]);
    if (i >= 3 && pk > 0) o[i] = f[i] / pk;
  }
  return { v: o };
});

X2('reflex', { pane: true, p: { len: 20 }, b: { len: [4, 300] }, plots: [['v', 'line', '#38bdf8']], levels: [0] }, function (C, q) {
  var n = C.c.length, f = P4.ss(C.c, Math.max(2, q.len / 2), 'x'), o = arr(n), ms = 0;
  for (var i = q.len; i < n; i++) {
    var sl = (f[i - q.len] - f[i]) / q.len, sm = 0;
    for (var k = 1; k <= q.len; k++) sm += f[i] + k * sl - f[i - k];
    sm /= q.len; ms = 0.04 * sm * sm + 0.96 * ms;
    if (ms > 0) o[i] = sm / Math.sqrt(ms);
  }
  return { v: o };
});

X2('tflex', { pane: true, p: { len: 20 }, b: { len: [4, 300] }, plots: [['v', 'line', '#34d399']], levels: [0] }, function (C, q) {
  var n = C.c.length, f = P4.ss(C.c, Math.max(2, q.len / 2), 'x'), o = arr(n), ms = 0;
  for (var i = q.len; i < n; i++) {
    var sm = 0;
    for (var k = 1; k <= q.len; k++) sm += f[i] - f[i - k];
    sm /= q.len; ms = 0.04 * sm * sm + 0.96 * ms;
    if (ms > 0) o[i] = sm / Math.sqrt(ms);
  }
  return { v: o };
});

X2('decosc', { pane: true, p: { hp: 125, hp2: 100 }, b: { hp: [4, 500], hp2: [4, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  var a = P4.hp2(C.c, q.hp2), b = P4.hp2(C.c, q.hp), n = C.c.length, o = arr(n);
  for (var i = 3; i < n; i++) if (C.c[i] !== 0) o[i] = 100 * (a[i] - b[i]) / C.c[i];
  return { v: o };
});

X2('cti', { pane: true, p: { len: 20 }, b: { len: [3, 300] }, plots: [['v', 'line', '#facc15']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  var n = C.c.length, o = arr(n), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, syy = 0, sxy = 0;
    for (var k = 0; k < m; k++) { var y = C.c[i - m + 1 + k]; sy += y; syy += y * y; sxy += k * y; }
    var d = (m * sxx - sx * sx) * (m * syy - sy * sy);
    if (d > 0) o[i] = Math.max(-1, Math.min(1, (m * sxy - sx * sy) / Math.sqrt(d)));
  }
  return { v: o };
});

X2('eacgo', { pane: true, p: {}, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, s = L.hl2(C.h, C.l), dc = P4.dcp(s), o = arr(n), t = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(dc[i])) continue;
    var m = Math.max(2, Math.min(25, Math.round(dc[i] / 2)));
    if (i < m - 1) continue;
    var nu = 0, de = 0;
    for (var k = 0; k < m; k++) { nu += (k + 1) * s[i - k]; de += s[i - k]; }
    if (de !== 0) o[i] = (m + 1) / 2 - nu / de;
  }
  for (i = 1; i < n; i++) t[i] = o[i - 1];
  return { v: o, trig: t };
});

X2('eot', { pane: true, p: { hp: 100, ss: 10, k1: 0.8, k2: 0.4 }, b: { hp: [4, 500], ss: [2, 200], k1: [0.1, 0.99, 1], k2: [0.01, 0.99, 1] }, plots: [['q1', 'line', '#34d399'], ['q2', 'line', '#ff5a4d']], levels: [0], range: [-1, 1] }, function (C, q) {
  var n = C.c.length, f = P4.ss(P4.hp2(C.c, q.hp), q.ss, 0), q1 = arr(n), q2 = arr(n), pk = 0;
  for (var i = 0; i < n; i++) {
    pk *= 0.991; if (Math.abs(f[i]) > pk) pk = Math.abs(f[i]);
    if (i < 3 || !(pk > 0)) continue;
    var x = f[i] / pk, d1 = q.k1 * x + 1, d2 = q.k2 * x + 1;
    if (Math.abs(d1) > 1e-9) q1[i] = (x + q.k1) / d1;
    if (Math.abs(d2) > 1e-9) q2[i] = (x + q.k2) / d2;
  }
  return { q1: q1, q2: q2 };
});

X2('esam', { pane: true, p: { ss: 10 }, b: { ss: [2, 200] }, plots: [['v', 'line', '#e879f9']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, dc = P4.dcp(L.hl2(C.h, C.l)), mo = new Array(n), o = arr(n), first = -1;
  for (var i = 0; i < n; i++) {
    mo[i] = 0;
    if (ok(dc[i]) && i - dc[i] >= 0) { mo[i] = C.c[i] - C.c[i - dc[i]]; if (first < 0) first = i; }
  }
  if (first < 0) return { v: o };
  var f = P4.ss(mo, q.ss, 0);
  for (i = first + 3; i < n; i++) o[i] = f[i];
  return { v: o };
});

X2('fdi', { pane: true, p: { len: 16 }, b: { len: [4, 200] }, plots: [['v', 'line', '#2dd4bf']], levels: [1.6, 1.5, 1.4], range: [1, 2] }, function (C, q) {
  var n = C.c.length, o = arr(n), hf = Math.floor(q.len / 2), w = 2 * hf, l2 = Math.log(2);
  for (var i = w - 1; i < n; i++) {
    var h1 = -Infinity, l1 = Infinity, h2 = -Infinity, l2b = Infinity;
    for (var k = 0; k < hf; k++) { if (C.h[i - k] > h1) h1 = C.h[i - k]; if (C.l[i - k] < l1) l1 = C.l[i - k]; }
    for (k = hf; k < w; k++) { if (C.h[i - k] > h2) h2 = C.h[i - k]; if (C.l[i - k] < l2b) l2b = C.l[i - k]; }
    var n1 = (h1 - l1) / hf, n2 = (h2 - l2b) / hf, n3 = (Math.max(h1, h2) - Math.min(l1, l2b)) / w;
    if (n1 + n2 > 0 && n3 > 0) o[i] = Math.max(1, Math.min(2, (Math.log(n1 + n2) - Math.log(n3)) / l2));
  }
  return { v: o };
});

X2('dco', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), sh = Math.floor(q.len / 2) + 1, o = arr(n);
  for (var i = sh; i < n; i++) if (ok(m[i]) && m[i] !== 0) o[i] = 100 * (C.c[i - sh] - m[i]) / m[i];
  return { v: o };
});

X2('hcc', { p: { scl: 10, scm: 1, mcl: 30, mcm: 3 }, b: { scl: [2, 200], mcl: [2, 300], scm: [0.1, 20, 1], mcm: [0.1, 20, 1] }, plots: [['mu', 'line', '#fb923c'], ['ml', 'line', '#fb923c'], ['su', 'line', '#38bdf8'], ['sl', 'line', '#38bdf8']], band: ['mu', 'ml', 'rgba(251,146,60,.06)'] }, function (C, q, L) {
  var n = C.c.length;
  function chan(len, mult) {
    var hf = Math.max(1, Math.floor(len / 2)), m = L.sma(C.c, hf), a = L.atr(C.h, C.l, C.c, hf), u = arr(n), d = arr(n);
    for (var i = hf; i < n; i++) if (ok(m[i - hf]) && ok(a[i - hf])) { u[i] = m[i - hf] + mult * a[i - hf]; d[i] = m[i - hf] - mult * a[i - hf]; }
    return { u: u, d: d };
  }
  var s = chan(q.scl, q.scm), m2 = chan(q.mcl, q.mcm);
  return { mu: m2.u, ml: m2.d, su: s.u, sl: s.d };
});

X2('atrp', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#f87171']] }, function (C, q, L) {
  var a = L.atr(C.h, C.l, C.c, q.len), o = arr(a.length);
  for (var i = 0; i < o.length; i++) if (ok(a[i]) && C.c[i] > 0) o[i] = 100 * a[i] / C.c[i];
  return { v: o };
});

X2('chvol', { pane: true, p: { len: 10, roc: 10 }, plots: [['v', 'line', '#60a5fa']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(L.map2(C.h, C.l, function (a, b) { return a - b; }), q.len), o = arr(n);
  for (var i = q.roc; i < n; i++) if (ok(e[i]) && ok(e[i - q.roc]) && e[i - q.roc] > 0) o[i] = 100 * (e[i] - e[i - q.roc]) / e[i - q.roc];
  return { v: o };
});

X2('ulcer', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.c, q.len), r2 = arr(n);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && hh[i] > 0) { var r = 100 * (C.c[i] - hh[i]) / hh[i]; r2[i] = r * r; }
  return { v: L.sma(r2, q.len).map(function (x) { return ok(x) ? Math.sqrt(x) : N; }) };
});

X2('seb', { p: { len: 21, mult: 2, sm: 3 }, b: { len: [3, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, m = q.len, fit = arr(n), se = arr(n), sk = m * (m - 1) / 2, skk = (m - 1) * m * (2 * m - 1) / 6, den = m * skk - sk * sk;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, sky = 0;
    for (var k = 0; k < m; k++) { var y = C.c[i - m + 1 + k]; sy += y; sky += k * y; }
    var b = den ? (m * sky - sk * sy) / den : 0, a = (sy - b * sk) / m, sse = 0;
    for (k = 0; k < m; k++) { var r = C.c[i - m + 1 + k] - a - b * k; sse += r * r; }
    fit[i] = a + b * (m - 1); se[i] = Math.sqrt(sse / (m - 2));
  }
  var mid = L.sma(fit, q.sm), sd = L.sma(se, q.sm), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(mid[i]) && ok(sd[i])) { up[i] = mid[i] + q.mult * sd[i]; lo[i] = mid[i] - q.mult * sd[i]; }
  return { up: up, mid: mid, lo: lo };
});

P4.ve = function (term, C, q, L) {
  var m = L.sma(term, q.len), f = Math.sqrt(P4.ann(C.t)), o = arr(m.length);
  for (var i = 0; i < o.length; i++) if (ok(m[i])) o[i] = 100 * Math.sqrt(Math.max(0, m[i])) * f;
  return { v: o };
};

X2('parkv', { pane: true, p: { len: 30 }, plots: [['v', 'line', '#38bdf8']] }, function (C, q, L) {
  var n = C.c.length, t = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0) { var x = Math.log(C.h[i] / C.l[i]); t[i] = x * x / (4 * Math.LN2); }
  return P4.ve(t, C, q, L);
});

X2('gkv', { pane: true, p: { len: 30 }, plots: [['v', 'line', '#a78bfa']] }, function (C, q, L) {
  var n = C.c.length, t = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0 && C.o[i] > 0 && C.c[i] > 0) {
    var x = Math.log(C.h[i] / C.l[i]), y = Math.log(C.c[i] / C.o[i]);
    t[i] = 0.5 * x * x - (2 * Math.LN2 - 1) * y * y;
  }
  return P4.ve(t, C, q, L);
});

X2('yzv', { pane: true, p: { len: 30 }, b: { len: [2, 500] }, plots: [['v', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, m = q.len, oo = arr(n), cc = arr(n), rs = arr(n), o = arr(n), f = Math.sqrt(P4.ann(C.t)), k = 0.34 / (1.34 + (m + 1) / (m - 1));
  for (var i = 1; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0 && C.o[i] > 0 && C.c[i] > 0 && C.c[i - 1] > 0) {
    oo[i] = Math.log(C.o[i] / C.c[i - 1]); cc[i] = Math.log(C.c[i] / C.o[i]);
    rs[i] = Math.log(C.h[i] / C.c[i]) * Math.log(C.h[i] / C.o[i]) + Math.log(C.l[i] / C.c[i]) * Math.log(C.l[i] / C.o[i]);
  }
  for (i = m; i < n; i++) {
    var mo = 0, mc = 0, mr = 0, g = true;
    for (var j = 0; j < m; j++) { var a = i - j; if (!ok(oo[a]) || !ok(cc[a]) || !ok(rs[a])) { g = false; break; } mo += oo[a]; mc += cc[a]; mr += rs[a]; }
    if (!g) continue;
    mo /= m; mc /= m; mr /= m;
    var vo = 0, vc = 0;
    for (j = 0; j < m; j++) { vo += (oo[i - j] - mo) * (oo[i - j] - mo); vc += (cc[i - j] - mc) * (cc[i - j] - mc); }
    vo /= (m - 1); vc /= (m - 1);
    o[i] = 100 * Math.sqrt(Math.max(0, vo + k * vc + (1 - k) * mr)) * f;
  }
  return { v: o };
});

X2('atrb', { p: { len: 20, atr: 14, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), a = L.atr(C.h, C.l, C.c, q.atr), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(a[i])) { up[i] = m[i] + q.mult * a[i]; lo[i] = m[i] - q.mult * a[i]; }
  return { up: up, mid: m, lo: lo };
});

X2('starc', { p: { len: 6, atr: 15, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), a = L.atr(C.h, C.l, C.c, q.atr), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(a[i])) { up[i] = m[i] + q.mult * a[i]; lo[i] = m[i] - q.mult * a[i]; }
  return { up: up, mid: m, lo: lo };
});

X2('fcb', { p: { n: 2 }, b: { n: [1, 20] }, plots: [['up', 'step', '#ff5a4d'], ['lo', 'step', '#34d399']] }, function (C, q) {
  var n = C.c.length, up = arr(n), lo = arr(n), u = N, d = N, r = q.n;
  for (var i = 0; i < n; i++) {
    var j = i - r;
    if (j >= r) {
      var fh = true, fl = true;
      for (var k = 1; k <= r; k++) {
        if (!(C.h[j] > C.h[j - k] && C.h[j] > C.h[j + k])) fh = false;
        if (!(C.l[j] < C.l[j - k] && C.l[j] < C.l[j + k])) fl = false;
      }
      if (fh) u = C.h[j]; if (fl) d = C.l[j];
    }
    up[i] = u; lo[i] = d;
  }
  return { up: up, lo: lo };
});

X2('accb', { p: { len: 20, mult: 4 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] + C.l[i] > 0) {
    var w = q.mult * (C.h[i] - C.l[i]) / (C.h[i] + C.l[i]);
    u[i] = C.h[i] * (1 + w); d[i] = C.l[i] * (1 - w);
  }
  return { up: L.sma(u, q.len), mid: L.sma(C.c, q.len), lo: L.sma(d, q.len) };
});

X2('kco', { p: { len: 10, mult: 1 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, tp = arr(n), rg = arr(n), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) { tp[i] = (C.h[i] + C.l[i] + C.c[i]) / 3; rg[i] = C.h[i] - C.l[i]; }
  var m = L.sma(tp, q.len), w = L.sma(rg, q.len);
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(w[i])) { up[i] = m[i] + q.mult * w[i]; lo[i] = m[i] - q.mult * w[i]; }
  return { up: up, mid: m, lo: lo };
});

X2('autoenv', { p: { len: 26, win: 100, mult: 2.7 }, b: { win: [5, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.len), dv = arr(n), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(e[i])) dv[i] = C.c[i] - e[i];
  var sd = L.stdev(dv, q.win);
  for (i = 0; i < n; i++) if (ok(e[i]) && ok(sd[i])) { up[i] = e[i] + q.mult * sd[i]; lo[i] = e[i] - q.mult * sd[i]; }
  return { up: up, mid: e, lo: lo };
});

X2('variance', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#60a5fa']] }, function (C, q, L) {
  return { v: L.stdev(C.c, q.len).map(function (x) { return ok(x) ? x * x : N; }) };
});

X2('therm', { pane: true, sparse: true, p: { len: 22, mult: 3 }, b: { mult: [0.1, 20, 1] }, plots: [['v', 'line', 'rgba(156,163,175,.6)'], ['ma', 'line', '#38bdf8'], ['hot', 'dots', '#ff5a4d']], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, t = arr(n), hot = arr(n);
  for (var i = 1; i < n; i++) t[i] = (C.h[i] < C.h[i - 1] && C.l[i] > C.l[i - 1]) ? 0 : Math.max(Math.abs(C.h[i] - C.h[i - 1]), Math.abs(C.l[i] - C.l[i - 1]));
  var e = L.ema(t, q.len);
  for (i = 0; i < n; i++) if (ok(e[i]) && t[i] > q.mult * e[i]) hot[i] = t[i];
  return { v: t, ma: e, hot: hot };
});

X2('tmf', { pane: true, p: { len: 21 }, plots: [['v', 'hist', '']], levels: [0.25, 0, -0.25] }, function (C, q, L) {
  var n = C.c.length, adv = arr(n), vv = arr(n);
  for (var i = 1; i < n; i++) {
    var th = Math.max(C.h[i], C.c[i - 1]), tl = Math.min(C.l[i], C.c[i - 1]);
    vv[i] = C.v[i]; adv[i] = th > tl ? C.v[i] * ((C.c[i] - tl) - (th - C.c[i])) / (th - tl) : 0;
  }
  var a = L.rma(adv, q.len), b = L.rma(vv, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = a[i] / b[i];
  return { v: o };
});

X2('vzo', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#2dd4bf']], levels: [60, 40, 5, -5, -40, -60] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) r[i] = C.c[i] > C.c[i - 1] ? C.v[i] : -C.v[i];
  var a = L.ema(r, q.len), b = L.ema(C.v, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

X2('pzo', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#facc15']], levels: [60, 40, 15, -15, -40, -60] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) r[i] = C.c[i] > C.c[i - 1] ? C.c[i] : -C.c[i];
  var a = L.ema(r, q.len), b = L.ema(C.c, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

X2('nvi', { pane: true, p: { len: 255 }, plots: [['v', 'line', '#60a5fa'], ['ma', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), x = 1000;
  if (n) o[0] = x;
  for (var i = 1; i < n; i++) {
    if (C.v[i] < C.v[i - 1] && C.c[i - 1] > 0) x = x * C.c[i] / C.c[i - 1];
    o[i] = x;
  }
  return { v: o, ma: L.ema(o, q.len) };
});

/* batch 05: volume, patterns, averages and momentum */

/* Positive Volume Index (Fosback) */
X2('pvi', { pane: true, p: { len: 255 }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), p = 1000;
  if (n) o[0] = p;
  for (var i = 1; i < n; i++) {
    if (C.v[i] > C.v[i - 1] && C.c[i - 1] > 0) p = p * (C.c[i] / C.c[i - 1]);
    o[i] = p;
  }
  return { v: o, sig: L.ema(o, q.len) };
});

/* Accumulative Swing Index (Wilder) */
X2('asi', { pane: true, p: { lim: 0.5 }, b: { lim: [0.01, 1000000, 1] }, plots: [['v', 'line', '#a78bfa']], levels: [0] }, function (C, q) {
  var n = C.c.length, o = arr(n), acc = 0;
  for (var i = 1; i < n; i++) {
    var c1 = C.c[i - 1], o1 = C.o[i - 1], a = Math.abs(C.h[i] - c1), b = Math.abs(C.l[i] - c1), r = Math.abs(C.h[i] - C.l[i]), R;
    var k = Math.max(a, b);
    if (a >= b && a >= r) R = a - 0.5 * b + 0.25 * Math.abs(c1 - o1);
    else if (b >= a && b >= r) R = b - 0.5 * a + 0.25 * Math.abs(c1 - o1);
    else R = r + 0.25 * Math.abs(c1 - o1);
    var si = R > 0 ? 50 * (C.c[i] - c1 + 0.5 * (C.c[i] - C.o[i]) + 0.25 * (c1 - o1)) / R * (k / q.lim) : 0;
    acc += si; o[i] = acc;
  }
  return { v: o };
});

/* Net Volume */
X2('netvol', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0], fmt: 'vol' }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 1; i < n; i++) { var d = C.c[i] - C.c[i - 1]; o[i] = d > 0 ? C.v[i] : d < 0 ? -C.v[i] : 0; }
  return { v: o };
});

/* Volume Price Confirmation Indicator (Dormeier) */
X2('vpci', { pane: true, p: { short: 5, long: 25, sig: 8 }, plots: [['v', 'line', '#2dd4bf'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, o = arr(n);
  var vl = L.vwma(C.c, C.v, q.long), sl = L.sma(C.c, q.long), vs = L.vwma(C.c, C.v, q.short), ss = L.sma(C.c, q.short);
  var mv = L.sma(C.v, q.short), lv = L.sma(C.v, q.long);
  for (var i = 0; i < n; i++) {
    var vpr = L.dv(vs[i], ss[i]), vm = L.dv(mv[i], lv[i]);
    if (ok(vl[i]) && ok(sl[i]) && ok(vpr) && ok(vm)) o[i] = (vl[i] - sl[i]) * vpr * vm;
  }
  return { v: o, sig: L.sma(o, q.sig) };
});

/* Relative Volume */
X2('rvol', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#fb923c']], levels: [1] }, function (C, q, L) {
  var m = L.sma(C.v, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) o[i] = L.dv(C.v[i], m[i]);
  return { v: o };
});

/* Trade Volume Index */
X2('tvi', { pane: true, p: { tick: 0.5 }, b: { tick: [0, 100000, 1] }, plots: [['v', 'line', '#60a5fa']], fmt: 'vol' }, function (C, q) {
  var n = C.c.length, o = arr(n), dir = 0, s = 0;
  for (var i = 1; i < n; i++) {
    var d = C.c[i] - C.c[i - 1];
    if (d > q.tick) dir = 1; else if (d < -q.tick) dir = -1;
    s += dir * C.v[i]; o[i] = s;
  }
  return { v: o };
});

/* Williams Accumulation/Distribution */
X2('wad', { pane: true, p: {}, plots: [['v', 'line', '#34d399']], fmt: 'price' }, function (C) {
  var n = C.c.length, o = arr(n), s = 0;
  for (var i = 1; i < n; i++) {
    var c1 = C.c[i - 1], trh = Math.max(C.h[i], c1), trl = Math.min(C.l[i], c1), ad = 0;
    if (C.c[i] > c1) ad = C.c[i] - trl; else if (C.c[i] < c1) ad = C.c[i] - trh;
    s += ad; o[i] = s;
  }
  return { v: o };
});

/* Intraday Intensity % (Bostian) */
X2('iii', { pane: true, p: { len: 21 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, ii = arr(n);
  for (var i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; ii[i] = r > 0 ? (2 * C.c[i] - C.h[i] - C.l[i]) / r * C.v[i] : 0; }
  var a = L.sum(ii, q.len), b = L.sum(C.v, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

/* Volume Rate of Change */
X2('vroc', { pane: true, p: { len: 25 }, plots: [['v', 'line', '#e879f9']], levels: [0] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) if (C.v[i - q.len] > 0) o[i] = (C.v[i] - C.v[i - q.len]) / C.v[i - q.len] * 100;
  return { v: o };
});

/* Majority Rule: share of up candles minus down candles over the window, in percent */
X2('majority', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, s = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) s[i] = C.c[i] > C.o[i] ? 1 : C.c[i] < C.o[i] ? -1 : 0;
  var a = L.sum(s, q.len);
  for (i = 0; i < n; i++) if (ok(a[i])) o[i] = 100 * a[i] / q.len;
  return { v: o };
});

/* Murrey Math Lines */
X2('murrey', {
  p: { len: 64 }, breaks: true, sparse: true,
  plots: [['m0', 'line', 'rgba(156,163,175,.7)'], ['m1', 'line', '#facc15'], ['m2', 'line', '#ff5a4d'], ['m3', 'line', '#38bdf8'], ['m4', 'line', '#34d399'],
    ['m5', 'line', '#38bdf8'], ['m6', 'line', '#ff5a4d'], ['m7', 'line', '#facc15'], ['m8', 'line', 'rgba(156,163,175,.7)']]
}, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), o = [], k;
  for (k = 0; k < 9; k++) o.push(arr(n));
  for (var i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i])) continue;
    var R = hh[i] - ll[i]; if (!(R > 0)) continue;
    var S = Math.pow(2, Math.ceil(Math.log(R) / Math.LN2)), bot = Math.floor(ll[i] / (S / 4)) * (S / 4), g = 0;
    while (hh[i] > bot + S * 1.000001 && g++ < 60) { S *= 2; bot = Math.floor(ll[i] / (S / 4)) * (S / 4); }
    var fl = Math.max(ll[i] - 0.25 * R, 0.5 * ll[i]), ce = hh[i] + 0.25 * R;
    for (k = 0; k < 9; k++) { var lv = bot + S * k / 8; if (lv >= fl && lv <= ce) o[k][i] = lv; }
  }
  var r = {}; for (k = 0; k < 9; k++) r['m' + k] = o[k];
  return r;
});

/* Darvas Box */
X2('darvas', {
  p: { n: 3 }, breaks: true, sparse: true, plots: [['top', 'line', '#34d399'], ['bot', 'line', '#ff5a4d']], band: ['top', 'bot', 'rgba(250,204,21,.07)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }]
}, function (C, q) {
  var n = C.c.length, top = arr(n), bot = arr(n), buy = arr(n), sell = arr(n);
  if (!n) return { top: top, bot: bot, buy: buy, sell: sell };
  var cand = C.h[0], ci = 0, cnt = 0, act = false, bt = N, bb = N;
  for (var i = 1; i < n; i++) {
    if (act) {
      if (C.c[i] > bt) { buy[i] = 1; act = false; cand = C.h[i]; ci = i; cnt = 0; }
      else if (C.c[i] < bb) { sell[i] = 1; act = false; cand = C.h[i]; ci = i; cnt = 0; }
      else { top[i] = bt; bot[i] = bb; }
    } else if (C.h[i] > cand) { cand = C.h[i]; ci = i; cnt = 0; }
    else {
      cnt++;
      if (cnt >= q.n) {
        act = true; bt = cand; bb = C.l[ci];
        for (var j = ci; j <= i; j++) if (C.l[j] < bb) bb = C.l[j];
        top[i] = bt; bot[i] = bb;
      }
    }
  }
  return { top: top, bot: bot, buy: buy, sell: sell };
});

/* Time Series Forecast */
X2('tsf', { p: { len: 14 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q, L) {
  return { v: L.linreg(C.c, q.len, -1) };
});

/* Linear Regression Angle */
X2('lrangle', { pane: true, p: { len: 14 }, plots: [['v', 'hist', '']], levels: [0], range: [-90, 90] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), at = L.atr(C.h, C.l, C.c, q.len), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6, den = m * sxx - sx * sx;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, sxy = 0;
    for (var k = 0; k < m; k++) { var v = C.c[i - m + 1 + k]; sy += v; sxy += k * v; }
    var sl = den ? (m * sxy - sx * sy) / den : 0;
    if (ok(at[i]) && at[i] > 0) o[i] = Math.atan(sl / at[i]) * 180 / Math.PI;
  }
  return { v: o };
});

/* Pin Bar */
X2('pinbar', {
  p: { pct: 66 }, b: { pct: [34, 95] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'PB' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'PB' }]
}, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n), f = q.pct / 100;
  for (var i = 1; i < n; i++) {
    var r = C.h[i] - C.l[i]; if (!(r > 0)) continue;
    var lo = Math.min(C.o[i], C.c[i]) - C.l[i], up = C.h[i] - Math.max(C.o[i], C.c[i]);
    if (lo >= f * r && C.l[i] < C.l[i - 1]) bu[i] = 1;
    if (up >= f * r && C.h[i] > C.h[i - 1]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Three Line Strike */
X2('tls', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: '3LS' }, { key: 'bear', below: false, color: '#ff5a4d', text: '3LS' }]
}, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c;
  for (var i = 3; i < n; i++) {
    if (c[i - 3] < o[i - 3] && c[i - 2] < o[i - 2] && c[i - 1] < o[i - 1] && c[i - 2] < c[i - 3] && c[i - 1] < c[i - 2] && c[i] > o[i] && o[i] <= c[i - 1] && c[i] > o[i - 3]) bu[i] = 1;
    if (c[i - 3] > o[i - 3] && c[i - 2] > o[i - 2] && c[i - 1] > o[i - 1] && c[i - 2] > c[i - 3] && c[i - 1] > c[i - 2] && c[i] < o[i] && o[i] >= c[i - 1] && c[i] < o[i - 3]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* NR7 */
X2('nr7', { p: { len: 7 }, plots: [], shapes: [{ key: 'v', below: true, color: '#facc15', text: 'NR' }] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len - 1; i < n; i++) {
    var r = C.h[i] - C.l[i], is = true;
    for (var k = 1; k < q.len; k++) if (!(r < C.h[i - k] - C.l[i - k])) { is = false; break; }
    if (is) o[i] = 1;
  }
  return { v: o };
});

/* Swing Failure Pattern */
X2('sfp', {
  p: { len: 20 }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'SFP' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'SFP' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len);
  for (var i = q.len; i < n; i++) {
    var ph = hh[i - 1], pl = ll[i - 1];
    if (ok(ph) && C.h[i] > ph && C.c[i] < ph) be[i] = 1;
    if (ok(pl) && C.l[i] < pl && C.c[i] > pl) bu[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Outside Bar */
X2('outside', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'OB' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'OB' }]
}, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n);
  for (var i = 1; i < n; i++) if (C.h[i] > C.h[i - 1] && C.l[i] < C.l[i - 1]) { if (C.c[i] > C.o[i]) bu[i] = 1; else if (C.c[i] < C.o[i]) be[i] = 1; }
  return { bull: bu, bear: be };
});

/* Hikkake */
X2('hikkake', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'HK' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'HK' }]
}, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n), dir = 0, lvl = 0, exp = -1;
  for (var i = 2; i < n; i++) {
    if (dir && i <= exp) {
      if (dir > 0 && C.c[i] > lvl) { bu[i] = 1; dir = 0; }
      else if (dir < 0 && C.c[i] < lvl) { be[i] = 1; dir = 0; }
    } else dir = 0;
    if (C.h[i - 1] < C.h[i - 2] && C.l[i - 1] > C.l[i - 2]) {
      if (C.h[i] < C.h[i - 1] && C.l[i] < C.l[i - 1]) { dir = 1; lvl = C.h[i - 1]; exp = i + 3; }
      else if (C.h[i] > C.h[i - 1] && C.l[i] > C.l[i - 1]) { dir = -1; lvl = C.l[i - 1]; exp = i + 3; }
    }
  }
  return { bull: bu, bear: be };
});

/* Three Inside Up / Down */
X2('threein', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: '3IU' }, { key: 'bear', below: false, color: '#ff5a4d', text: '3ID' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, body = arr(n);
  for (var i = 0; i < n; i++) body[i] = Math.abs(c[i] - o[i]);
  var ab = L.sma(body, 10);
  for (i = 2; i < n; i++) {
    if (!ok(ab[i - 2]) || !(body[i - 2] > ab[i - 2])) continue;
    if (c[i - 2] < o[i - 2] && c[i - 1] > o[i - 1] && o[i - 1] >= c[i - 2] && c[i - 1] <= o[i - 2] && body[i - 1] < body[i - 2] && c[i] > o[i] && c[i] > c[i - 1] && c[i] > o[i - 2]) bu[i] = 1;
    if (c[i - 2] > o[i - 2] && c[i - 1] < o[i - 1] && o[i - 1] <= c[i - 2] && c[i - 1] >= o[i - 2] && body[i - 1] < body[i - 2] && c[i] < o[i] && c[i] < c[i - 1] && c[i] < o[i - 2]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Spinning Top */
X2('spin', { p: { pct: 30 }, b: { pct: [5, 60] }, plots: [], shapes: [{ key: 'v', below: false, color: '#facc15', text: 'ST' }] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) {
    var r = C.h[i] - C.l[i]; if (!(r > 0)) continue;
    var body = Math.abs(C.c[i] - C.o[i]), up = C.h[i] - Math.max(C.o[i], C.c[i]), lo = Math.min(C.o[i], C.c[i]) - C.l[i];
    if (body <= q.pct / 100 * r && up > body && lo > body) o[i] = 1;
  }
  return { v: o };
});

/* Dragonfly and Gravestone Doji */
X2('dfgd', {
  p: { pct: 10 }, b: { pct: [1, 30] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'DF' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'GS' }]
}, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n), f = q.pct / 100;
  for (var i = 0; i < n; i++) {
    var r = C.h[i] - C.l[i]; if (!(r > 0)) continue;
    var body = Math.abs(C.c[i] - C.o[i]), up = C.h[i] - Math.max(C.o[i], C.c[i]), lo = Math.min(C.o[i], C.c[i]) - C.l[i];
    if (body <= f * r) { if (up <= f * r) bu[i] = 1; else if (lo <= f * r) be[i] = 1; }
  }
  return { bull: bu, bear: be };
});

/* Rising / Falling Three Methods */
X2('r3m', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'R3' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'F3' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, h = C.h, l = C.l, body = arr(n), i, j;
  for (i = 0; i < n; i++) body[i] = Math.abs(c[i] - o[i]);
  var ab = L.sma(body, 10);
  for (i = 4; i < n; i++) {
    var b = i - 4; if (!ok(ab[b]) || !(body[b] > ab[b])) continue;
    var ub = c[b] > o[b] && c[i] > o[i] && c[i] > c[b], db = c[b] < o[b] && c[i] < o[i] && c[i] < c[b];
    for (j = b + 1; j < i; j++) {
      if (!(h[j] <= h[b] && l[j] >= l[b] && body[j] < body[b])) { ub = false; db = false; }
      if (!(c[j] < o[j] && c[j] < c[j - 1])) ub = false;
      if (!(c[j] > o[j] && c[j] > c[j - 1])) db = false;
    }
    if (ub) bu[i] = 1; else if (db) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Abandoned Baby */
X2('ababy', {
  p: { pct: 10 }, b: { pct: [1, 30] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'AB' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'AB' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, h = C.h, l = C.l, body = arr(n);
  for (var i = 0; i < n; i++) body[i] = Math.abs(c[i] - o[i]);
  var ab = L.sma(body, 10), f = q.pct / 100;
  for (i = 2; i < n; i++) {
    if (!ok(ab[i - 2]) || !(body[i - 2] > ab[i - 2])) continue;
    var r2 = h[i - 1] - l[i - 1]; if (!(r2 > 0) || body[i - 1] > f * r2) continue;
    var mid = (o[i - 2] + c[i - 2]) / 2;
    /* 24/7 crypto bars do not gap, so this is the morning/evening doji star form: the doji's body does not enter the first body */
    var bt = Math.max(o[i - 1], c[i - 1]), bb = Math.min(o[i - 1], c[i - 1]);
    if (c[i - 2] < o[i - 2] && bt <= c[i - 2] && c[i] > o[i] && c[i] > mid) bu[i] = 1;
    if (c[i - 2] > o[i - 2] && bb >= c[i - 2] && c[i] < o[i] && c[i] < mid) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Kicker */
X2('kick', {
  p: { pct: 80 }, b: { pct: [50, 99] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'KK' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'KK' }]
}, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, f = q.pct / 100;
  function mar(j) { var r = C.h[j] - C.l[j]; return r > 0 && Math.abs(c[j] - o[j]) >= f * r; }
  for (var i = 1; i < n; i++) {
    if (!mar(i) || !mar(i - 1)) continue;
    /* no gaps on 24/7 data: the opposite marubozu has to close beyond the open of the previous one */
    if (c[i - 1] < o[i - 1] && c[i] > o[i] && c[i] > o[i - 1]) bu[i] = 1;
    if (c[i - 1] > o[i - 1] && c[i] < o[i] && c[i] < o[i - 1]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Ehlers Ultimate Smoother */
X2('usmooth', { p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#c084fc']] }, function (C, q) {
  var n = C.c.length, o = arr(n), x = C.c, r2 = 1.414, a1 = Math.exp(-r2 * Math.PI / q.len), c2 = 2 * a1 * Math.cos(r2 * Math.PI / q.len), c3 = -a1 * a1, c1 = (1 + c2 - c3) / 4;
  for (var i = 0; i < n; i++) {
    if (i < 2) { o[i] = x[i]; continue; }
    o[i] = (1 - c1) * x[i] + (2 * c1 - c2) * x[i - 1] - (c1 + c3) * x[i - 2] + c2 * o[i - 1] + c3 * o[i - 2];
  }
  for (i = 0; i < Math.min(n, q.len); i++) o[i] = N;
  return { v: o };
});

/* EMA 20/50/100/200 */
X2('ema4', { p: { l1: 20, l2: 50, l3: 100, l4: 200 }, plots: [['m1', 'line', '#facc15'], ['m2', 'line', '#fb923c'], ['m3', 'line', '#f472b6'], ['m4', 'line', '#a78bfa']] }, function (C, q, L) {
  return { m1: L.ema(C.c, q.l1), m2: L.ema(C.c, q.l2), m3: L.ema(C.c, q.l3), m4: L.ema(C.c, q.l4) };
});

/* Geometric Moving Average */
X2('gma', { p: { len: 20 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q, L) {
  var n = C.c.length, lg = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) if (C.c[i] > 0) lg[i] = Math.log(C.c[i]);
  var m = L.sma(lg, q.len);
  for (i = 0; i < n; i++) if (ok(m[i])) o[i] = Math.exp(m[i]);
  return { v: o };
});

/* Kijun-sen baseline */
X2('kijun', { p: { len: 26 }, sparse: true, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), up = arr(n), dn = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i])) continue;
    var v = (hh[i] + ll[i]) / 2;
    if (C.c[i] >= v) up[i] = v; else dn[i] = v;
  }
  return { up: up, dn: dn };
});

/* MACD-V */
X2('macdv', {
  pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [150, 50, 0, -50, -150]
}, function (C, q, L) {
  var n = C.c.length, a = L.ema(C.c, q.fast), b = L.ema(C.c, q.slow), at = L.atr(C.h, C.l, C.c, q.slow), v = arr(n), h = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(at[i]) && at[i] > 0) v[i] = (a[i] - b[i]) / at[i] * 100;
  var sg = L.ema(v, q.sig);
  for (i = 0; i < n; i++) if (ok(v[i]) && ok(sg[i])) h[i] = v[i] - sg[i];
  return { hist: h, v: v, sig: sg };
});

/* Stochastic Divergence */
X2('stochdiv', {
  pane: true, p: { len: 14, k: 3, d: 3, left: 5, right: 5 }, rp: 5, levels: [80, 50, 20], range: [0, 100],
  plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }]
}, function (C, q, L) {
  var n = C.c.length, st = L.stoch(C.h, C.l, C.c, q.len, q.k, q.d), K = st.k, bu = arr(n), be = arr(n), lo = null, hi = null, lim = 100;
  for (var p = q.left; p < n - q.right; p++) {
    var good = ok(K[p]), isL = true, isH = true, j;
    for (j = p - q.left; good && j <= p + q.right; j++) {
      if (j === p) continue;
      if (!ok(K[j])) { good = false; break; }
      if (j < p) { if (!(K[j] > K[p])) isL = false; if (!(K[j] < K[p])) isH = false; }
      else { if (!(K[j] >= K[p])) isL = false; if (!(K[j] <= K[p])) isH = false; }
    }
    if (!good) continue;
    if (isL) {
      if (lo && p - lo.p <= lim && C.l[p] < lo.pr && K[p] > lo.k) bu[p] = 1;
      lo = { p: p, k: K[p], pr: C.l[p] };
    }
    if (isH) {
      if (hi && p - hi.p <= lim && C.h[p] > hi.pr && K[p] < hi.k) be[p] = 1;
      hi = { p: p, k: K[p], pr: C.h[p] };
    }
  }
  return { k: K, d: st.d, bull: bu, bear: be };
});

/* Distance from moving average % */
X2('madist', { pane: true, p: { len: 50 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && m[i] > 0) o[i] = (C.c[i] / m[i] - 1) * 100;
  return { v: o };
});

/* Drawdown from all-time high */
X2('athdd', { pane: true, p: {}, plots: [['v', 'line', '#ff5a4d']], levels: [0, -20, -50] }, function (C) {
  var n = C.c.length, o = arr(n), mx = 0;
  for (var i = 0; i < n; i++) {
    if (C.h[i] > mx) mx = C.h[i];
    if (mx > 0) o[i] = (C.c[i] / mx - 1) * 100;
  }
  return { v: o };
});

/* Rolling Sharpe and Sortino share the return series */
X2('sharpe', { pane: true, p: { len: 60, ann: 1 }, b: { ann: [0, 1] }, plots: [['v', 'line', '#38bdf8']], levels: [2, 1, 0, -1] }, function (C, q, L) {
  var n = C.c.length, r = arr(C.c.length), m, sd = L.stdev(r, q.len), o = arr(n);
  var f = q.ann ? Math.sqrt(365 * 86400 / L.barSec(C.t)) : 1;
  for (var i = 1; i < n; i++) if (C.c[i - 1] > 0) r[i] = C.c[i] / C.c[i - 1] - 1;
  m = L.sma(r, q.len); sd = L.stdev(r, q.len);
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(sd[i]) && sd[i] > 0) o[i] = m[i] / sd[i] * f;
  return { v: o };
});

X2('sortino', { pane: true, p: { len: 60, ann: 1 }, b: { ann: [0, 1] }, plots: [['v', 'line', '#2dd4bf']], levels: [3, 1, 0, -1] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), neg = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) if (C.c[i - 1] > 0) r[i] = C.c[i] / C.c[i - 1] - 1;
  for (i = 1; i < n; i++) if (ok(r[i])) neg[i] = Math.min(r[i], 0) * Math.min(r[i], 0);
  var m = L.sma(r, q.len), dd = L.sma(neg, q.len), f = q.ann ? Math.sqrt(365 * 86400 / L.barSec(C.t)) : 1;
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(dd[i]) && dd[i] > 0) o[i] = m[i] / Math.sqrt(dd[i]) * f;
  return { v: o };
});

/* Rolling skewness of log returns */
X2('skew', { pane: true, p: { len: 30 }, b: { len: [5, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  var m = L.sma(r, q.len), sd = L.stdev(r, q.len);
  for (i = q.len; i < n; i++) {
    if (!ok(m[i]) || !ok(sd[i]) || !(sd[i] > 0)) continue;
    var s = 0;
    for (var k = 0; k < q.len; k++) { var d = r[i - k] - m[i]; s += d * d * d; }
    o[i] = s / q.len / (sd[i] * sd[i] * sd[i]);
  }
  return { v: o };
});

/* Heikin Ashi RSI oscillator */
X2('harsi', { pane: true, p: { rsi: 7, smooth: 7 }, plots: [['hc', 'line', '#34d399'], ['ho', 'line', '#ff5a4d']], band: ['hc', 'ho', 'rgba(156,163,175,.1)'], levels: [20, 0, -20] }, function (C, q, L) {
  var n = C.c.length, ro = L.rsi(C.o, q.rsi), rh = L.rsi(C.h, q.rsi), rl = L.rsi(C.l, q.rsi), rc = L.rsi(C.c, q.rsi), hc = arr(n), ho = arr(n), po = N, pc = N;
  for (var i = 0; i < n; i++) {
    if (!ok(ro[i]) || !ok(rh[i]) || !ok(rl[i]) || !ok(rc[i])) continue;
    var c = (ro[i] + rh[i] + rl[i] + rc[i]) / 4 - 50;
    var op = ok(po) ? (po * q.smooth + pc) / (q.smooth + 1) : (ro[i] + rc[i]) / 2 - 50;
    hc[i] = c; ho[i] = op; po = op; pc = c;
  }
  return { hc: hc, ho: ho };
});

/* Cyclic Smoothed RSI */
X2('cyrsi', { pane: true, p: { cyc: 20, vib: 10, lev: 10 }, b: { cyc: [4, 100], vib: [2, 100], lev: [1, 49] }, plots: [['v', 'line', '#38bdf8'], ['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(56,189,248,.06)'] }, function (C, q, L) {
  var n = C.c.length, rs = L.rsi(C.c, Math.max(2, Math.round(q.cyc / 2))), cr = arr(n), up = arr(n), lo = arr(n);
  var tq = 2 / (q.vib + 1), lag = Math.floor((q.vib - 1) / 2), mem = q.cyc * 2, prev = N, i;
  for (i = 0; i < n; i++) {
    if (!ok(rs[i])) continue;
    var rl = i - lag >= 0 && ok(rs[i - lag]) ? rs[i - lag] : rs[i];
    cr[i] = ok(prev) ? tq * (2 * rs[i] - rl) + (1 - tq) * prev : rs[i];
    prev = cr[i];
  }
  for (i = mem - 1; i < n; i++) {
    var w = [], good = true;
    for (var k = 0; k < mem; k++) { if (!ok(cr[i - k])) { good = false; break; } w.push(cr[i - k]); }
    if (!good) continue;
    w.sort(function (a, b) { return a - b; });
    lo[i] = w[Math.floor(q.lev / 100 * (mem - 1))]; up[i] = w[Math.ceil((1 - q.lev / 100) * (mem - 1))];
  }
  return { v: cr, up: up, lo: lo };
});

/* MACD ReLoaded */
X2('macdrl', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.macd(C.c, q.fast, q.slow, q.sig);
  return { hist: m.hist, macd: m.macd, signal: m.signal };
});

/* Larry Williams Large Trade Index (volume weighted body-to-range) */
X2('lwti', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, w = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; w[i] = r > 0 ? (C.c[i] - C.o[i]) / r * C.v[i] : 0; }
  var a = L.sum(w, q.len), b = L.sum(C.v, q.len);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

/* TTM Wave */
X2('ttmw', { pane: true, p: { l1: 8, l2: 34, l3: 89, sig: 5 }, plots: [['a', 'hist', ''], ['b', 'line', '#38bdf8'], ['c', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { a: L.macd(C.c, q.l1, q.l2, q.sig).hist, b: L.macd(C.c, q.l2, q.l3, q.sig).hist, c: L.macd(C.c, q.l1, q.l3, q.sig).hist };
});

/* Stochastic MACD */
X2('stochmacd', { pane: true, p: { fast: 12, slow: 26, len: 45, sig: 9 }, plots: [['k', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, a = L.ema(C.c, q.fast), b = L.ema(C.c, q.slow), m = arr(n), k = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) m[i] = a[i] - b[i];
  var hh = L.highest(m, q.len), ll = L.lowest(m, q.len);
  for (i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i]) && hh[i] > ll[i]) k[i] = (m[i] - ll[i]) / (hh[i] - ll[i]) * 100;
  return { k: k, sig: L.ema(k, q.sig) };
});

/* Smoothed Rate of Change */
X2('sroc', { pane: true, p: { ema: 13, len: 21 }, plots: [['v', 'line', '#fbbf24']], levels: [0] }, function (C, q, L) {
  var e = L.ema(C.c, q.ema), b = L.back(e, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(e[i]) && ok(b[i]) && b[i] !== 0) o[i] = (e[i] / b[i] - 1) * 100;
  return { v: o };
});

/* Volume Weighted RSI */
X2('vwrsi', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n), o = arr(n);
  for (var i = 1; i < n; i++) { var ch = C.c[i] - C.c[i - 1]; u[i] = Math.max(ch, 0) * C.v[i]; d[i] = Math.max(-ch, 0) * C.v[i]; }
  var a = L.rma(u, q.len), b = L.rma(d, q.len);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) o[i] = a[i] + b[i] > 0 ? 100 * a[i] / (a[i] + b[i]) : 50;
  return { v: o };
});

/* OsMA */
X2('osma', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: L.macd(C.c, q.fast, q.slow, q.sig).hist };
});

/* CM Laguerre PPO */
X2('lagppo', { pane: true, p: { fast: 4, slow: 8 }, plots: [['v', 'hist', ''], ['sig', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length;
  function lag(len) {
    var g = 1 - 2 / (len + 1), o = arr(n), l0 = N, l1 = N, l2 = N, l3 = N;
    for (var i = 0; i < n; i++) {
      var x = C.c[i];
      if (!ok(l0)) { l0 = l1 = l2 = l3 = x; }
      else {
        var p0 = l0, p1 = l1, p2 = l2, p3 = l3;
        l0 = (1 - g) * x + g * p0; l1 = -g * l0 + p0 + g * p1; l2 = -g * l1 + p1 + g * p2; l3 = -g * l2 + p2 + g * p3;
      }
      o[i] = (l0 + 2 * l1 + 2 * l2 + l3) / 6;
    }
    return o;
  }
  var f = lag(q.fast), s = lag(q.slow), o = arr(n);
  for (var i = 0; i < n; i++) if (s[i] !== 0) o[i] = (f[i] - s[i]) / s[i] * 100;
  for (i = 0; i < Math.min(n, q.slow); i++) o[i] = N;
  return { v: o, sig: L.ema(o, 9) };
});

/* DiNapoli Preferred Stochastic */
X2('dnstoch', { pane: true, p: { len: 8, k: 3, d: 3 }, plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']], levels: [75, 50, 25], range: [0, 100] }, function (C, q, L) {
  var s = L.stoch(C.h, C.l, C.c, q.len, q.k, q.d);
  return { k: s.k, d: s.d };
});

/* MACD Bollinger Bands */
X2('macdbb', { pane: true, p: { fast: 12, slow: 26, len: 20, mult: 2 }, b: { mult: [0.1, 10, 1] }, plots: [['up', 'line', 'rgba(156,163,175,.7)'], ['mid', 'line', 'rgba(156,163,175,.45)'], ['lo', 'line', 'rgba(156,163,175,.7)'], ['v', 'line', '#38bdf8']], band: ['up', 'lo', 'rgba(156,163,175,.07)'], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.macd(C.c, q.fast, q.slow, 9).macd, n = C.c.length, mid = L.sma(m, q.len), sd = L.stdev(m, q.len), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(mid[i]) && ok(sd[i])) { up[i] = mid[i] + q.mult * sd[i]; lo[i] = mid[i] - q.mult * sd[i]; }
  return { up: up, mid: mid, lo: lo, v: m };
});

/* BBTrend */
X2('bbtrend', { pane: true, p: { short: 20, long: 50, mult: 2 }, b: { mult: [0.1, 10, 1] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var s = L.bb(C.c, q.short, q.mult), g = L.bb(C.c, q.long, q.mult), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(s.mid[i]) || !ok(g.up[i]) || !ok(s.up[i]) || s.mid[i] === 0) continue;
    o[i] = (Math.abs(s.lo[i] - g.lo[i]) - Math.abs(s.up[i] - g.up[i])) / s.mid[i] * 100;
  }
  return { v: o };
});

/* batch 06: volume, volatility, trend, Ehlers, levels, candle patterns and signal indicators */
var h06 = {};
h06.xo = function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; };
h06.xu = function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; };
h06.roll = function (x, win, mx) {            /* expanding then rolling max/min of finite values */
  var n = x.length, o = arr(n), q = [], s = 0;
  for (var i = 0; i < n; i++) {
    while (q.length > s && (mx ? x[q[q.length - 1]] <= x[i] : x[q[q.length - 1]] >= x[i])) q.pop();
    q.push(i); while (q[s] <= i - win) s++;
    o[i] = x[q[s]];
  }
  return o;
};
h06.vidya = function (x, len) {               /* Chande's VIDYA as used in the OTT family ("VAR") */
  var n = x.length, o = arr(n), a = 2 / (len + 1), prev = N, i, k;
  for (i = 0; i < n; i++) {
    if (!ok(x[i])) continue;
    if (!ok(prev)) { prev = x[i]; o[i] = prev; continue; }
    var su = 0, sd = 0;
    for (k = 0; k < 9 && i - k >= 1; k++) { var d = x[i - k] - x[i - k - 1]; if (!ok(d)) continue; if (d > 0) su += d; else sd -= d; }
    var cmo = su + sd > 0 ? (su - sd) / (su + sd) : 0, w = a * Math.abs(cmo);
    prev = w * x[i] + (1 - w) * prev; o[i] = prev;
  }
  return o;
};
h06.ott = function (ma, pc) {                 /* trailing-percent stop of a series: { mt: stop line, ott: stop shifted by pc/2 % } */
  var n = ma.length, mt = arr(n), ott = arr(n), lg = N, sh = N, dir = 1;
  for (var i = 0; i < n; i++) {
    if (!ok(ma[i])) continue;
    var f = ma[i] * pc * 0.01, ls = ma[i] - f, ss = ma[i] + f, pl = ok(lg) ? lg : ls, ps = ok(sh) ? sh : ss;
    if (ma[i] > pl) ls = Math.max(ls, pl);
    if (ma[i] < ps) ss = Math.min(ss, ps);
    if (dir === -1 && ma[i] > ps) dir = 1; else if (dir === 1 && ma[i] < pl) dir = -1;
    lg = ls; sh = ss;
    var m = dir === 1 ? ls : ss; mt[i] = m;
    ott[i] = ma[i] > m ? m * (200 + pc) / 200 : m * (200 - pc) / 200;
  }
  return { mt: mt, ott: ott };
};
h06.hp2 = function (x, per) {                 /* Ehlers 2-pole high-pass filter */
  var n = x.length, o = arr(n), a = Math.cos(0.707 * 2 * Math.PI / per), s = Math.sin(0.707 * 2 * Math.PI / per), al = (a + s - 1) / a;
  var c1 = (1 - al / 2) * (1 - al / 2), c2 = 2 * (1 - al), c3 = -(1 - al) * (1 - al), h1 = 0, h2 = 0, x1 = N, x2 = N;
  for (var i = 0; i < n; i++) {
    if (!ok(x[i])) continue;
    if (!ok(x1)) { x1 = x[i]; x2 = x[i]; }
    var hp = c1 * (x[i] - 2 * x1 + x2) + c2 * h1 + c3 * h2; o[i] = hp; h2 = h1; h1 = hp; x2 = x1; x1 = x[i];
  }
  return o;
};
h06.ss = function (x, per) {                  /* Ehlers SuperSmoother */
  var n = x.length, o = arr(n), a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a, c1 = 1 - c2 - c3, f1 = N, f2 = N, px = N;
  for (var i = 0; i < n; i++) {
    if (!ok(x[i])) continue;
    if (!ok(f1)) { f1 = x[i]; f2 = x[i]; px = x[i]; }
    var f = c1 * (x[i] + px) / 2 + c2 * f1 + c3 * f2; o[i] = f; f2 = f1; f1 = f; px = x[i];
  }
  return o;
};
h06.pivot = function (h, l, len, i) {         /* pivot at bar j = i - len, known at bar i: 1 high, -1 low, 0 none (high wins) */
  var j = i - len, k; if (j < len) return 0;
  var ph = true, pl = true;
  for (k = 1; k <= len; k++) {
    if (!(h[j] > h[j - k]) || !(h[j] >= h[j + k])) ph = false;
    if (!(l[j] < l[j - k]) || !(l[j] <= l[j + k])) pl = false;
    if (!ph && !pl) return 0;
  }
  return ph ? 1 : pl ? -1 : 0;
};
h06.rawk = function (c, h, l, len) {
  var n = c.length, o = arr(n), hh = L.highest(h, len), ll = L.lowest(l, len);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) o[i] = hh[i] > ll[i] ? 100 * (c[i] - ll[i]) / (hh[i] - ll[i]) : 50;
  return o;
};
h06.pivlv = function (C, keyf) {              /* classic pivot levels from the previous completed period (week or month) */
  var n = C.c.length, r3 = arr(n), r2 = arr(n), r1 = arr(n), p = arr(n), s1 = arr(n), s2 = arr(n), s3 = arr(n);
  var ck = null, H = 0, Lo = 0, Cl = 0, pr = null;
  for (var i = 0; i < n; i++) {
    var k = keyf(C.t[i]);
    if (k !== ck) { if (ck !== null) pr = { h: H, l: Lo, c: Cl }; ck = k; H = C.h[i]; Lo = C.l[i]; Cl = C.c[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; Cl = C.c[i]; }
    if (pr) {
      var P = (pr.h + pr.l + pr.c) / 3, R = pr.h - pr.l;
      p[i] = P; r1[i] = 2 * P - pr.l; s1[i] = 2 * P - pr.h; r2[i] = P + R; s2[i] = P - R; r3[i] = pr.h + 2 * (P - pr.l); s3[i] = pr.l - 2 * (pr.h - P);
    }
  }
  [r3, r2, r1, s1, s2, s3].forEach(function (a) { for (var i = 0; i < n; i++) if (ok(a[i]) && a[i] <= 0.3 * p[i]) a[i] = N; });
  return { r3: r3, r2: r2, r1: r1, p: p, s1: s1, s2: s2, s3: s3 };
};
var h06PIV = [['r3', 'line', 'rgba(255,90,77,.5)'], ['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)'], ['s3', 'line', 'rgba(52,211,153,.5)']];

/* ---------- momentum ---------- */
X2('insync', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), r = L.rsi(C.c, q.len), m = L.mfi(C.h, C.l, C.c, C.v, q.len), s = L.stoch(C.h, C.l, C.c, q.len, 1, 1).k, w = L.willr(C.h, C.l, C.c, q.len), cc = L.cci(C.h, C.l, C.c, q.len);
  for (var i = 0; i < n; i++) if (ok(r[i]) && ok(m[i]) && ok(s[i]) && ok(w[i]) && ok(cc[i])) o[i] = (r[i] + m[i] + s[i] + (w[i] + 100) + Math.max(0, Math.min(100, 50 + cc[i] / 4))) / 5;
  return { v: o };
});

/* ---------- volume ---------- */
X2('obvdiv', { pane: true, p: { len: 20, sig: 20 }, plots: [['obv', 'line', '#60a5fa'], ['sig', 'line', '#fb923c']], fmt: 'vol',
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q, L) {
  var n = C.c.length, ob = L.obv(C.c, C.v), sg = L.ema(ob, q.sig), bu = arr(n), be = arr(n);
  for (var i = q.len; i < n; i++) {
    var pl = Infinity, ph = -Infinity, ol = Infinity, oh = -Infinity;
    for (var k = 1; k <= q.len; k++) { var j = i - k; if (C.l[j] < pl) pl = C.l[j]; if (C.h[j] > ph) ph = C.h[j]; if (ob[j] < ol) ol = ob[j]; if (ob[j] > oh) oh = ob[j]; }
    if (C.l[i] < pl && ob[i] > ol) bu[i] = 1;
    if (C.h[i] > ph && ob[i] < oh) be[i] = 1;
  }
  return { obv: ob, sig: sg, bull: bu, bear: be };
});
X2('vspike', { sparse: true, pane: true, p: { len: 20, mult: 2 }, b: { mult: [0.5, 10, 1] }, plots: [['v', 'hist', ''], ['sp', 'dots', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.v, q.len), o = arr(n), sp = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i]) && a[i] > 0) { var r = C.v[i] / a[i]; o[i] = r - 1; if (r >= q.mult) sp[i] = r - 1; }
  return { v: o, sp: sp };
});
X2('obvmacd', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'vol' }, function (C, q, L) {
  var m = L.macd(L.obv(C.c, C.v), q.fast, q.slow, q.sig);
  return { hist: m.hist, macd: m.macd, signal: m.signal };
});
X2('bspress', { pane: true, p: { len: 14 }, plots: [['buy', 'line', '#34d399'], ['sell', 'line', '#ff5a4d']], fmt: 'vol' }, function (C, q, L) {
  var n = C.c.length, b = arr(n), s = arr(n);
  for (var i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; if (r > 0) { b[i] = C.v[i] * (C.c[i] - C.l[i]) / r; s[i] = C.v[i] * (C.h[i] - C.c[i]) / r; } else { b[i] = C.v[i] / 2; s[i] = C.v[i] / 2; } }
  return { buy: L.sma(b, q.len), sell: L.sma(s, q.len) };
});

/* ---------- volatility ---------- */
X2('volsw', { pane: true, p: { len: 20, rank: 100 }, plots: [['v', 'line', '#a78bfa']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  return { v: L.prank(L.stdev(r, q.len), q.rank) };
});
X2('adrp', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), bs = L.barSec(C.t), comp = [], ck = null, H = 0, Lo = 0;
  for (var i = 0; i < n; i++) {
    var k = bs < 86400 ? Math.floor(C.t[i] / 86400) : i;
    if (k !== ck) { if (ck !== null) comp.push(Lo > 0 ? (H / Lo - 1) * 100 : 0); ck = k; H = C.h[i]; Lo = C.l[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    if (comp.length >= q.len) { var s = 0; for (var j = comp.length - q.len; j < comp.length; j++) s += comp[j]; o[i] = s / q.len; }
  }
  return { v: o };
});
X2('raff', { p: { len: 100 }, b: { len: [5, 500] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q) {
  var n = C.c.length, up = arr(n), mid = arr(n), lo = arr(n), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6, den = m * sxx - sx * sx;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, sxy = 0, x, st = i - m + 1;
    for (x = 0; x < m; x++) { sy += C.c[st + x]; sxy += x * C.c[st + x]; }
    var b = den ? (m * sxy - sx * sy) / den : 0, a = (sy - b * sx) / m, d = 0;
    for (x = 0; x < m; x++) { var f = a + b * x; d = Math.max(d, C.h[st + x] - f, f - C.l[st + x]); }
    var e = a + b * (m - 1); mid[i] = e; up[i] = e + d; lo[i] = e - d;
  }
  return { up: up, mid: mid, lo: lo };
});
X2('hvp', { pane: true, p: { len: 20, lb: 252 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), hv, i;
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  hv = L.stdev(r, q.len); for (i = 0; i < n; i++) if (ok(hv[i])) hv[i] *= Math.sqrt(365) * 100;
  return { v: L.prank(hv, q.lb) };
});
X2('tmab', { p: { len: 20, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q, L) {
  var n = C.c.length, tm = L.sma(L.sma(C.c, Math.ceil((q.len + 1) / 2)), Math.floor(q.len / 2) + 1), at = L.atr(C.h, C.l, C.c, q.len), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(tm[i]) && ok(at[i])) { up[i] = tm[i] + q.mult * at[i]; lo[i] = tm[i] - q.mult * at[i]; }
  return { up: up, mid: tm, lo: lo };
});
X2('pac', { p: { len: 34 }, plots: [['up', 'line', '#34d399'], ['mid', 'line', 'rgba(156,163,175,.6)'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(156,163,175,.06)'] }, function (C, q, L) {
  return { up: L.ema(C.h, q.len), mid: L.ema(C.c, q.len), lo: L.ema(C.l, q.len) };
});
X2('pchan', { p: { len: 20 }, plots: [['up', 'line', '#2962ff'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#2962ff']], band: ['up', 'lo', 'rgba(41,98,255,.06)'] }, function (C, q, L) {
  var d = L.donchian(C.h, C.l, q.len); return { up: d.up, mid: d.mid, lo: d.lo };
});

/* ---------- trend ---------- */
X2('tscore', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) { var s = 0; for (var k = 1; k <= q.len; k++) s += C.c[i] > C.c[i - k] ? 1 : C.c[i] < C.c[i - k] ? -1 : 0; o[i] = s; }
  return { v: o };
});
X2('tcf', { pane: true, p: { len: 35 }, plots: [['plus', 'line', '#34d399'], ['minus', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, pc = arr(n), mc = arr(n), pf = arr(n), mf = arr(n), i;
  for (i = 1; i < n; i++) {
    var d = C.c[i] - C.c[i - 1]; pc[i] = Math.max(d, 0); mc[i] = Math.max(-d, 0);
    pf[i] = pc[i] > 0 ? (ok(pf[i - 1]) ? pf[i - 1] : 0) + pc[i] : 0; mf[i] = mc[i] > 0 ? (ok(mf[i - 1]) ? mf[i - 1] : 0) + mc[i] : 0;
  }
  var sp = L.sum(pc, q.len), sm = L.sum(mc, q.len), spf = L.sum(pf, q.len), smf = L.sum(mf, q.len), a = arr(n), b = arr(n);
  for (i = 0; i < n; i++) if (ok(sp[i]) && ok(smf[i])) { a[i] = sp[i] - smf[i]; b[i] = sm[i] - spf[i]; }
  return { plus: a, minus: b };
});
X2('hurst', { pane: true, p: { len: 100 }, b: { len: [16, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [0.5] }, function (C, q) {
  var n = C.c.length, o = arr(n), r = arr(n), i, sizes = [], s = q.len;
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  while (s >= 8) { sizes.push(s); s = Math.floor(s / 2); }
  for (i = q.len; i < n; i++) {
    var pts = [], si, j, k;
    for (si = 0; si < sizes.length; si++) {
      var sz = sizes[si], m = Math.floor(q.len / sz), rs = 0, cnt = 0;
      for (j = 0; j < m; j++) {
        var st = i - q.len + 1 + j * sz, mean = 0;
        for (k = 0; k < sz; k++) mean += r[st + k]; mean /= sz;
        var cu = 0, mx = 0, mn = 0, vv = 0;
        for (k = 0; k < sz; k++) { var dd = r[st + k] - mean; cu += dd; if (cu > mx) mx = cu; if (cu < mn) mn = cu; vv += dd * dd; }
        var sd = Math.sqrt(vv / sz);
        if (sd > 1e-12 && mx - mn > 0) { rs += (mx - mn) / sd; cnt++; }
      }
      if (cnt) pts.push([Math.log(sz), Math.log(rs / cnt)]);
    }
    if (pts.length >= 2) {
      var mx2 = 0, my = 0, sxy = 0, sxx = 0; pts.forEach(function (p) { mx2 += p[0]; my += p[1]; }); mx2 /= pts.length; my /= pts.length;
      pts.forEach(function (p) { sxy += (p[0] - mx2) * (p[1] - my); sxx += (p[0] - mx2) * (p[0] - mx2); });
      if (sxx > 0) o[i] = sxy / sxx;
    }
  }
  return { v: o };
});
X2('mmi', { pane: true, p: { len: 300 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#f472b6']], levels: [75] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len - 1; i < n; i++) {
    var w = C.c.slice(i - q.len + 1, i + 1), srt = Float64Array.from(w).sort(), m = q.len % 2 ? srt[(q.len - 1) / 2] : (srt[q.len / 2 - 1] + srt[q.len / 2]) / 2, cnt = 0;
    for (var j = 0; j < q.len - 1; j++) if ((w[j] > m && w[j + 1] < w[j]) || (w[j] < m && w[j + 1] > w[j])) cnt++;
    o[i] = 100 * cnt / (q.len - 1);
  }
  return { v: o };
});
X2('most', { sparse: true, p: { len: 3, pct: 2 }, b: { pct: [0.1, 50, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ma', 'line', 'rgba(156,163,175,.6)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, ma = L.ema(C.c, q.len), r = h06.ott(ma, q.pct), dir = arr(n), bu = arr(n), se = arr(n), i;
  for (i = 0; i < n; i++) if (ok(r.mt[i])) { dir[i] = ma[i] > r.mt[i] ? 1 : -1; if (h06.xo(ma, r.mt, i)) bu[i] = 1; if (h06.xu(ma, r.mt, i)) se[i] = 1; }
  var t = L.trail(dir, r.mt);
  return { up: t.up, dn: t.dn, ma: ma, buy: bu, sell: se };
});
X2('tott', { p: { len: 40, pct: 0.5, coeff: 0.001 }, b: { pct: [0.05, 20, 1], coeff: [0.0001, 1, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ma', 'line', 'rgba(156,163,175,.6)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, ma = h06.vidya(C.c, q.len), r = h06.ott(ma, q.pct), ot = L.back(r.ott, 2), up = arr(n), dn = arr(n), bu = arr(n), se = arr(n), i;
  for (i = 0; i < n; i++) if (ok(ot[i])) { up[i] = ot[i] * (1 + q.coeff); dn[i] = ot[i] * (1 - q.coeff); }
  for (i = 1; i < n; i++) { if (h06.xo(ma, up, i)) bu[i] = 1; if (h06.xu(ma, dn, i)) se[i] = 1; }
  return { up: up, dn: dn, ma: ma, buy: bu, sell: se };
});
X2('sott', { pane: true, p: { len: 500, pct: 0.5 }, b: { len: [5, 1000], pct: [0.05, 20, 1] }, plots: [['k', 'line', '#38bdf8'], ['ott', 'line', '#fb923c']], levels: [80, 50, 20],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, i, raw = h06.rawk(C.c, C.h, C.l, q.len), k = h06.vidya(raw.map(function (x) { return ok(x) ? x + 1000 : N; }), 2), r = h06.ott(k, q.pct), ot = L.back(r.ott, 2);
  var kk = arr(n), oo = arr(n), bu = arr(n), se = arr(n);
  for (i = 0; i < n; i++) { if (ok(k[i])) kk[i] = k[i] - 1000; if (ok(ot[i])) oo[i] = ot[i] - 1000; }
  for (i = 1; i < n; i++) { if (h06.xo(kk, oo, i)) bu[i] = 1; if (h06.xu(kk, oo, i)) se[i] = 1; }
  return { k: kk, ott: oo, buy: bu, sell: se };
});
X2('dtr', { pane: true, p: { len: 20 }, b: { len: [11, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), tr = [], hh = [], ll = [], k, i;
  for (k = 0; k < 10; k++) { tr.push(0); hh.push(L.highest(C.h, q.len - k)); ll.push(L.lowest(C.l, q.len - k)); }
  for (i = 1; i < n; i++) {
    var s = 0, good = false;
    for (k = 0; k < 10; k++) {
      if (ok(hh[k][i - 1]) && ok(ll[k][i - 1])) { good = true; if (C.c[i] > hh[k][i - 1]) tr[k] = 1; else if (C.c[i] < ll[k][i - 1]) tr[k] = -1; }
      s += tr[k];
    }
    if (good) o[i] = s;
  }
  return { v: o };
});
X2('ttmt', { sparse: true, p: { len: 6 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(L.hl2(C.h, C.l), q.len), d = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i])) d[i] = C.c[i] > a[i] ? 1 : -1;
  var t = L.trail(d, a); return { up: t.up, dn: t.dn };
});

/* ---------- moving average ---------- */
X2('modf', { sparse: true, p: { len: 20 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, a = 2 / (q.len + 1), U = C.c[0], Lw = C.c[0], os = 0, dir = arr(n), f = arr(n);
  for (var i = 1; i < n; i++) {
    var x = C.c[i], pu = U, pl = Lw;
    U = x > pu ? x : pu + a * (x - pu); Lw = x < pl ? x : pl + a * (x - pl);
    if (x >= pu) os = 1; else if (x <= pl) os = -1;
    if (os !== 0) { dir[i] = os; f[i] = os === 1 ? Lw : U; }
  }
  var t = L.trail(dir, f); return { up: t.up, dn: t.dn };
});

/* ---------- Ehlers ---------- */
X2('estoch', { pane: true, p: { len: 20, hpf: 48, lpf: 10 }, b: { hpf: [4, 500], lpf: [3, 200] }, plots: [['v', 'line', '#e879f9']], levels: [80, 50, 20] }, function (C, q, L) {
  var n = C.c.length, f = h06.ss(h06.hp2(C.c, q.hpf), q.lpf), hh = L.highest(f, q.len), ll = L.lowest(f, q.len), s = arr(n);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) s[i] = hh[i] > ll[i] ? 100 * (f[i] - ll[i]) / (hh[i] - ll[i]) : 50;
  var o = h06.ss(s, q.lpf); for (i = 0; i < n; i++) if (!ok(s[i])) o[i] = N;
  return { v: o };
});
X2('ehp', { pane: true, p: { len: 48 }, b: { len: [4, 500] }, plots: [['v', 'line', '#38bdf8']], levels: [0], fmt: 'price' }, function (C, q) {
  return { v: h06.hp2(C.c, q.len) };
});
X2('bpf', { pane: true, p: { len: 20, bw: 0.3 }, b: { len: [4, 500], bw: [0.05, 0.9, 1] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var n = C.c.length, o = arr(n), be = Math.cos(2 * Math.PI / q.len), ga = 1 / Math.cos(4 * Math.PI * q.bw / q.len);
  var al = ga - Math.sqrt(Math.max(0, ga * ga - 1)), b1 = 0, b2 = 0;
  for (var i = 2; i < n; i++) { var v = 0.5 * (1 - al) * (C.c[i] - C.c[i - 2]) + be * (1 + al) * b1 - al * b2; o[i] = v; b2 = b1; b1 = v; }
  return { v: o };
});

/* ---------- levels and structure ---------- */
X2('h52', { p: { len: 52 }, b: { len: [1, 260] }, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, w = Math.min(n, Math.max(1, Math.round(q.len * 7 * 86400 / L.barSec(C.t))));
  return { hi: h06.roll(C.h, w, true), lo: h06.roll(C.l, w, false) };
});
X2('gaps', { p: { pct: 0.1 }, b: { pct: [0, 20, 1] }, plots: [], shapes: [{ key: 'up', below: true, color: '#34d399', text: 'G+' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'G-' }] }, function (C, q) {
  var n = C.c.length, u = arr(n), d = arr(n), t = q.pct / 100;
  for (var i = 1; i < n; i++) {
    if (C.l[i] > C.h[i - 1] * (1 + t)) u[i] = 1;
    if (C.h[i] < C.l[i - 1] * (1 - t)) d[i] = 1;
  }
  return { up: u, dn: d };
});
X2('fibext', { p: { len: 10 }, breaks: true, plots: [['f1', 'line', '#fb923c'], ['f2', 'line', '#facc15'], ['f3', 'line', '#34d399'], ['f4', 'line', '#38bdf8']] }, function (C, q) {
  var n = C.c.length, zz = [], o = [arr(n), arr(n), arr(n), arr(n)], R = [0.618, 1, 1.618, 2.618];
  for (var i = 0; i < n; i++) {
    var pv = h06.pivot(C.h, C.l, q.len, i);
    if (pv) {
      var j = i - q.len, v = pv > 0 ? C.h[j] : C.l[j], ls = zz[zz.length - 1];
      if (ls && ls.t === pv) { if (pv > 0 ? v > ls.v : v < ls.v) { ls.v = v; ls.i = j; } } else zz.push({ t: pv, v: v, i: j });
    }
    if (zz.length >= 3) {
      var A = zz[zz.length - 3], B = zz[zz.length - 2], Cc = zz[zz.length - 1], dd = B.v - A.v;
      for (var k = 0; k < 4; k++) { var x = Cc.v + dd * R[k]; if (x > Cc.v * 0.25 && x < Cc.v * 4) o[k][i] = x; }
    }
  }
  return { f1: o[0], f2: o[1], f3: o[2], f4: o[3] };
});
X2('pivw', { p: {}, breaks: true, plots: h06PIV }, function (C) {
  return h06.pivlv(C, function (t) { return Math.floor((t / 86400 + 3) / 7); });
});
X2('pivm', { p: {}, breaks: true, plots: h06PIV }, function (C) {
  return h06.pivlv(C, function (t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); });
});
X2('orb', { p: { len: 30 }, b: { len: [1, 720] }, sparse: true, breaks: true, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, hi = arr(n), lo = arr(n), bu = arr(n), se = arr(n), cd = null, oh = -Infinity, ol = Infinity;
  for (var i = 0; i < n; i++) {
    var day = Math.floor(C.t[i] / 86400), off = C.t[i] - day * 86400;
    if (day !== cd) { cd = day; oh = -Infinity; ol = Infinity; }
    if (off < q.len * 60) { if (C.h[i] > oh) oh = C.h[i]; if (C.l[i] < ol) ol = C.l[i]; }
    else if (oh > -Infinity) {
      hi[i] = oh; lo[i] = ol;
      if (C.c[i] > oh && i > 0 && C.c[i - 1] <= oh) bu[i] = 1;
      if (C.c[i] < ol && i > 0 && C.c[i - 1] >= ol) se[i] = 1;
    }
  }
  return { hi: hi, lo: lo, buy: bu, sell: se };
});
X2('hod', { p: {}, breaks: true, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d'], ['phi', 'line', 'rgba(52,211,153,.45)'], ['plo', 'line', 'rgba(255,90,77,.45)']] }, function (C) {
  var n = C.c.length, hi = arr(n), lo = arr(n), ph = arr(n), pl = arr(n), cd = null, H = 0, Lw = 0, PH = N, PL = N;
  for (var i = 0; i < n; i++) {
    var day = Math.floor(C.t[i] / 86400);
    if (day !== cd) { if (cd !== null) { PH = H; PL = Lw; } cd = day; H = C.h[i]; Lw = C.l[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lw) Lw = C.l[i]; }
    hi[i] = H; lo[i] = Lw; ph[i] = PH; pl[i] = PL;
  }
  return { hi: hi, lo: lo, phi: ph, plo: pl };
});
X2('fractsr', { p: { n: 2 }, breaks: true, plots: [['res', 'line', '#ff5a4d'], ['sup', 'line', '#34d399']] }, function (C, q) {
  var n = C.c.length, res = arr(n), sup = arr(n), r = N, s = N;
  for (var i = 0; i < n; i++) {
    var j = i - q.n;
    if (j >= q.n) {
      var fh = true, fl = true;
      for (var k = 1; k <= q.n; k++) {
        if (!(C.h[j] > C.h[j - k]) || !(C.h[j] > C.h[j + k])) fh = false;
        if (!(C.l[j] < C.l[j - k]) || !(C.l[j] < C.l[j + k])) fl = false;
      }
      if (fh) r = C.h[j]; if (fl) s = C.l[j];
    }
    res[i] = r; sup[i] = s;
  }
  return { res: res, sup: sup };
});
X2('dthrust', { p: { len: 4, mult: 0.7 }, b: { mult: [0.1, 5, 1] }, plots: [['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), hc = L.highest(C.c, q.len), lc = L.lowest(C.c, q.len), up = arr(n), lo = arr(n), bu = arr(n), se = arr(n), i;
  for (i = 1; i < n; i++) if (ok(hh[i - 1])) { var r = Math.max(hh[i - 1] - lc[i - 1], hc[i - 1] - ll[i - 1]); up[i] = C.o[i] + q.mult * r; lo[i] = C.o[i] - q.mult * r; }
  for (i = 1; i < n; i++) {
    if (ok(up[i]) && C.c[i] > up[i] && !(ok(up[i - 1]) && C.c[i - 1] > up[i - 1])) bu[i] = 1;
    if (ok(lo[i]) && C.c[i] < lo[i] && !(ok(lo[i - 1]) && C.c[i - 1] < lo[i - 1])) se[i] = 1;
  }
  return { up: up, lo: lo, buy: bu, sell: se };
});
X2('hhll', { p: { len: 5 }, rp: 5, plots: [], shapes: [{ key: 'hh', below: false, color: '#34d399', text: 'HH' }, { key: 'lh', below: false, color: '#fb923c', text: 'LH' }, { key: 'hl', below: true, color: '#38bdf8', text: 'HL' }, { key: 'll', below: true, color: '#ff5a4d', text: 'LL' }] }, function (C, q) {
  var n = C.c.length, hh = arr(n), lh = arr(n), hl = arr(n), ll = arr(n), pH = N, pL = N;
  for (var i = 0; i < n; i++) {
    var pv = h06.pivot(C.h, C.l, q.len, i), j = i - q.len;
    if (pv > 0) { if (ok(pH)) { if (C.h[j] > pH) hh[j] = 1; else if (C.h[j] < pH) lh[j] = 1; } pH = C.h[j]; }
    else if (pv < 0) { if (ok(pL)) { if (C.l[j] > pL) hl[j] = 1; else if (C.l[j] < pL) ll[j] = 1; } pL = C.l[j]; }
  }
  return { hh: hh, lh: lh, hl: hl, ll: ll };
});

/* ---------- Bitcoin ---------- */
X2('bmsb', { p: { wsma: 20, wema: 21 }, b: { wsma: [1, 100], wema: [1, 100] }, plots: [['sma', 'line', '#34d399'], ['ema', 'line', '#ff5a4d']], band: ['sma', 'ema', 'rgba(52,211,153,.10)'] }, function (C, q, L) {
  var n = C.c.length, bs = L.barSec(C.t), a = Math.max(1, Math.round(q.wsma * 7 * 86400 / bs)), b = Math.max(1, Math.round(q.wema * 7 * 86400 / bs));
  return { sma: L.sma(C.c, a), ema: L.ema(C.c, b) };
});

/* ---------- candle patterns ---------- */
X2('wrb', { p: { len: 7 }, b: { len: [2, 100] }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'W' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'W' }] }, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n);
  for (var i = q.len; i < n; i++) {
    var r = C.h[i] - C.l[i], m = 0; for (var k = 1; k <= q.len; k++) m = Math.max(m, C.h[i - k] - C.l[i - k]);
    if (r > m && r > 0) { if (C.c[i] > C.o[i]) bu[i] = 1; else if (C.c[i] < C.o[i]) be[i] = 1; }
  }
  return { bull: bu, bear: be };
});
X2('hcross', { p: { len: 10 }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'HC' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'HC' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), body = arr(n), i;
  for (i = 0; i < n; i++) body[i] = Math.abs(C.c[i] - C.o[i]);
  var av = L.sma(body, q.len);
  for (i = 1; i < n; i++) {
    var rg = C.h[i] - C.l[i], doji = rg > 0 && body[i] <= 0.1 * rg, pb = body[i - 1], top = Math.max(C.o[i - 1], C.c[i - 1]), bot = Math.min(C.o[i - 1], C.c[i - 1]);
    if (!doji || !ok(av[i - 1]) || !(pb > av[i - 1])) continue;
    if (Math.max(C.o[i], C.c[i]) <= top && Math.min(C.o[i], C.c[i]) >= bot) { if (C.c[i - 1] < C.o[i - 1]) bu[i] = 1; else if (C.c[i - 1] > C.o[i - 1]) be[i] = 1; }
  }
  return { bull: bu, bear: be };
});
X2('tasuki', { p: {}, plots: [], shapes: [{ key: 'up', below: true, color: '#34d399', text: 'T+' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'T-' }] }, function (C) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 2; i < n; i++) {
    var o1 = C.o[i - 2], c1 = C.c[i - 2], o2 = C.o[i - 1], c2 = C.c[i - 1], o3 = C.o[i], c3 = C.c[i];
    if (c1 > o1 && c2 > o2 && Math.min(o2, c2) > Math.max(o1, c1) && c3 < o3 && o3 < c2 && o3 > o2 && c3 < o2 && c3 > c1) u[i] = 1;
    if (c1 < o1 && c2 < o2 && Math.max(o2, c2) < Math.min(o1, c1) && c3 > o3 && o3 > c2 && o3 < o2 && c3 > o2 && c3 < c1) d[i] = 1;
  }
  return { up: u, dn: d };
});
X2('belt', { p: { len: 10 }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'BH' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'BH' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), body = arr(n), i;
  for (i = 0; i < n; i++) body[i] = Math.abs(C.c[i] - C.o[i]);
  var av = L.sma(body, q.len);
  for (i = 5; i < n; i++) {
    var rg = C.h[i] - C.l[i]; if (!(rg > 0) || !ok(av[i - 1]) || !(body[i] > av[i - 1]) || body[i] < 0.6 * rg) continue;
    if (C.c[i] > C.o[i] && C.o[i] - C.l[i] <= 0.05 * rg && C.c[i - 1] < C.c[i - 4]) bu[i] = 1;
    if (C.c[i] < C.o[i] && C.h[i] - C.o[i] <= 0.05 * rg && C.c[i - 1] > C.c[i - 4]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});
X2('threeout', { p: {}, plots: [], shapes: [{ key: 'up', below: true, color: '#34d399', text: '3U' }, { key: 'dn', below: false, color: '#ff5a4d', text: '3D' }] }, function (C) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 2; i < n; i++) {
    var o1 = C.o[i - 2], c1 = C.c[i - 2], o2 = C.o[i - 1], c2 = C.c[i - 1], c3 = C.c[i], o3 = C.o[i];
    if (c1 < o1 && c2 > o2 && o2 <= c1 && c2 >= o1 && (c2 > o1 || o2 < c1) && c3 > o3 && c3 > c2) u[i] = 1;
    if (c1 > o1 && c2 < o2 && o2 >= c1 && c2 <= o1 && (c2 < o1 || o2 > c1) && c3 < o3 && c3 < c2) d[i] = 1;
  }
  return { up: u, dn: d };
});

/* ---------- signals ---------- */
X2('tkx', { p: { conv: 9, base: 26, span: 52 }, plots: [['conv', 'line', '#2962ff'], ['base', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, ic = L.ichimoku(C.h, C.l, C.c, q.conv, q.base, q.span), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) { if (h06.xo(ic.conv, ic.base, i)) bu[i] = 1; if (h06.xu(ic.conv, ic.base, i)) se[i] = 1; }
  return { conv: ic.conv, base: ic.base, buy: bu, sell: se };
});
X2('macdx', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price',
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, m = L.macd(C.c, q.fast, q.slow, q.sig), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) { if (h06.xo(m.macd, m.signal, i)) bu[i] = 1; if (h06.xu(m.macd, m.signal, i)) se[i] = 1; }
  return { hist: m.hist, macd: m.macd, signal: m.signal, buy: bu, sell: se };
});
X2('stochx', { pane: true, p: { len: 14, k: 3, d: 3, lo: 20, hi: 80 }, plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, s = L.stoch(C.h, C.l, C.c, q.len, q.k, q.d), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) {
    if (h06.xo(s.k, s.d, i) && s.k[i - 1] < q.lo) bu[i] = 1;
    if (h06.xu(s.k, s.d, i) && s.k[i - 1] > q.hi) se[i] = 1;
  }
  return { k: s.k, d: s.d, buy: bu, sell: se };
});
X2('bbrev', { p: { len: 20, mult: 2 }, b: { mult: [0.1, 10, 1] }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) if (ok(b.lo[i - 1])) {
    if (C.c[i - 1] < b.lo[i - 1] && C.c[i] > b.lo[i]) bu[i] = 1;
    if (C.c[i - 1] > b.up[i - 1] && C.c[i] < b.up[i]) se[i] = 1;
  }
  return { up: b.up, mid: b.mid, lo: b.lo, buy: bu, sell: se };
});
X2('kcbo', { p: { len: 20, mult: 2, atr: 10 }, b: { mult: [0.1, 10, 1] }, plots: [['up', 'line', '#2962ff'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#2962ff']], band: ['up', 'lo', 'rgba(41,98,255,.06)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, k = L.keltner(C.h, C.l, C.c, q.len, q.mult, q.atr), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) { if (h06.xo(C.c, k.up, i)) bu[i] = 1; if (h06.xu(C.c, k.lo, i)) se[i] = 1; }
  return { up: k.up, mid: k.mid, lo: k.lo, buy: bu, sell: se };
});
X2('knox', { p: { len: 150, mom: 20, rsi: 21, lo: 30, hi: 70 }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'KD+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'KD-' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), rs = L.rsi(C.c, q.rsi), mo = arr(n), i, k;
  for (i = q.mom; i < n; i++) mo[i] = C.c[i] - C.c[i - q.mom];
  for (i = q.len + q.mom; i < n; i++) {
    var pl = Infinity, ph = -Infinity, ml = Infinity, mh = -Infinity;
    for (k = 1; k <= q.len; k++) { var v = C.c[i - k], m = mo[i - k]; if (v < pl) pl = v; if (v > ph) ph = v; if (m < ml) ml = m; if (m > mh) mh = m; }
    if (!ok(rs[i])) continue;
    if (C.c[i] < pl && mo[i] > ml && rs[i] < q.lo) bu[i] = 1;
    if (C.c[i] > ph && mo[i] < mh && rs[i] > q.hi) be[i] = 1;
  }
  return { bull: bu, bear: be };
});
X2('rbrev', { p: { len: 20, mult: 2, lo: 20, hi: 80 }, b: { mult: [0.1, 10, 1] }, plots: [], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'R+' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'R-' }] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), s = L.stoch(C.h, C.l, C.c, 14, 3, 3), bu = arr(n), se = arr(n);
  for (var i = 3; i < n; i++) if (ok(b.lo[i]) && ok(s.d[i - 1])) {
    if (h06.xo(s.k, s.d, i) && s.k[i - 1] < q.lo && Math.min(C.l[i], C.l[i - 1], C.l[i - 2]) <= b.lo[i - 2] ) bu[i] = 1;
    if (h06.xu(s.k, s.d, i) && s.k[i - 1] > q.hi && Math.max(C.h[i], C.h[i - 1], C.h[i - 2]) >= b.up[i - 2]) se[i] = 1;
  }
  return { buy: bu, sell: se };
});
X2('ttms', { p: {}, breaks: true, plots: [['res', 'line', 'rgba(255,90,77,.6)'], ['sup', 'line', 'rgba(52,211,153,.6)']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C) {
  var n = C.c.length, res = arr(n), sup = arr(n), bu = arr(n), se = arr(n), r = N, s = N, st = 0;
  for (var i = 2; i < n; i++) {
    var j = i - 1;
    if (C.h[j] > C.h[j - 1] && C.h[j] > C.h[i]) r = C.h[j];
    if (C.l[j] < C.l[j - 1] && C.l[j] < C.l[i]) s = C.l[j];
    if (ok(r) && C.c[i] > r && st !== 1) { st = 1; bu[i] = 1; }
    else if (ok(s) && C.c[i] < s && st !== -1) { st = -1; se[i] = 1; }
    res[i] = r; sup[i] = s;
  }
  return { res: res, sup: sup, buy: bu, sell: se };
});

  var CAT = {"lorentz":"sig","wae":"mom","vmcb":"mom","sqzpro":"mom","tmagic":"trend","ott":"trend","pmax":"trend","twinrf":"trend","coral":"trend","imacd":"mom","sslh":"trend","qqemod":"mom","ewo":"mom","lrsi":"mom","rsidiv":"mom","tdseq":"sig","kama":"ma","t3":"ma","vidya":"ma","mavilim":"trend","ppst":"trend","st3":"trend","tlb":"sr","techr":"sig","lrc":"vola","autofib":"sr","pivhl":"sr","vstop":"trend","cks":"trend","follow":"trend","gannhl":"trend","nrtr":"trend","vfi":"vol","wwv":"vol","kvo":"vol","mama":"ma","frama":"ma","jma":"ma","zlema":"ma","itrend":"ma","ssf":"ma","nwrq":"ma","gch":"vola","bbwp":"vola","fibb":"vola","sha":"trend","ifrsi":"mom","rsx":"mom","pmo":"mom","dmi":"mom","picycle":"btc","mayer":"btc","grm":"btc","ma2y":"btc","wma200":"btc","rmi":"mom","vmca":"sig","sling":"sig","gx":"sig","turtle":"sig","emax":"sig","rsi2":"sig","pivrev":"sig","macddiv":"mom","rsima":"mom","chopzone":"trend","trama":"ma","predr":"vola","liqsw":"sr","pdhl":"sr","pwhl":"sr","dwmo":"sr","pivfib":"sr","pivcam":"sr","pivwood":"sr","pivdm":"sr","satyatr":"sr","atrsl":"trend","safezone":"trend","vma":"ma","emarib":"ma","rainbow":"ma","kalman":"ma","rema":"ma","median":"ma","hamma":"ma","trima":"ma","ehma":"ma","evwma":"ma","sinwma":"ma","bw2":"ma","dsma":"ma","lagf":"ma","decyc":"ma","adxvma":"ma","rvwap":"ma","vwapw":"ma","vwapm":"ma","twap":"ma","midp":"ma","stsig":"sig","ccidiv":"mom","ash":"mom","pso":"mom","rmo":"mom","derosc":"mom","cbci":"mom","specialk":"mom","dymi":"mom","scci":"mom","woodie":"mom","smie":"mom","apo":"mom","cfo":"mom","imi":"mom","qstick":"mom","rwi":"trend","pgo":"mom","pfe":"trend","er":"trend","tsix":"trend","rci":"mom","rci3":"mom","macdl":"mom","zlmacd":"mom","vwmacd":"vol","elderray":"mom","gator":"mom","mfib":"vol","psy":"mom","disp":"mom","lrslope":"trend","rsq":"trend","zscore":"mom","pctrank":"mom","aroonosc":"trend","vhf":"trend","adxr":"trend","csi":"trend","ravi":"trend","tii":"trend","ttf":"trend","impulse":"trend","wolf":"mom","osc310":"mom","demark":"mom","rei":"mom","gapo":"vola","inertia":"trend","wavepm":"vola","pvo":"vol","amom":"mom","aslrsi":"mom","aeco":"mom","bbimp":"mom","cvi":"mom","dmistoch":"mom","projosc":"mom","projb":"vola","szo":"mom","stiff":"trend","vqi":"vola","volr":"vola","obvosc":"vol","cumrsi":"mom","ibs":"mom","clv":"vol","cgosc":"cycle","cyber":"cycle","roof":"cycle","ebsw":"cycle","univ":"cycle","reflex":"cycle","tflex":"cycle","decosc":"cycle","cti":"cycle","eacgo":"cycle","eot":"cycle","esam":"cycle","fdi":"cycle","dco":"cycle","hcc":"cycle","atrp":"vola","chvol":"vola","ulcer":"vola","seb":"vola","parkv":"vola","gkv":"vola","yzv":"vola","atrb":"vola","starc":"vola","fcb":"vola","accb":"vola","kco":"vola","autoenv":"vola","variance":"vola","therm":"vola","tmf":"vol","vzo":"vol","pzo":"mom","nvi":"vol","pvi":"vol","asi":"mom","netvol":"vol","vpci":"vol","rvol":"vol","tvi":"vol","wad":"vol","iii":"vol","vroc":"vol","majority":"trend","murrey":"sr","darvas":"sr","tsf":"trend","lrangle":"trend","pinbar":"pat","tls":"pat","nr7":"pat","sfp":"pat","outside":"pat","hikkake":"pat","threein":"pat","spin":"pat","dfgd":"pat","r3m":"pat","ababy":"pat","kick":"pat","usmooth":"ma","ema4":"ma","gma":"ma","kijun":"ma","macdv":"mom","stochdiv":"mom","madist":"mom","athdd":"mom","sharpe":"mom","sortino":"mom","skew":"mom","harsi":"mom","cyrsi":"mom","macdrl":"mom","lwti":"mom","ttmw":"mom","stochmacd":"mom","sroc":"mom","vwrsi":"mom","osma":"mom","lagppo":"mom","dnstoch":"mom","macdbb":"mom","bbtrend":"mom","insync":"mom","obvdiv":"vol","vspike":"vol","obvmacd":"vol","bspress":"vol","volsw":"vola","adrp":"vola","raff":"vola","hvp":"vola","tmab":"vola","pac":"vola","pchan":"vola","tscore":"trend","tcf":"trend","hurst":"trend","mmi":"trend","most":"trend","tott":"trend","sott":"trend","dtr":"trend","ttmt":"trend","modf":"ma","estoch":"cycle","ehp":"cycle","bpf":"cycle","h52":"sr","gaps":"sr","fibext":"sr","pivw":"sr","pivm":"sr","orb":"sr","hod":"sr","fractsr":"sr","dthrust":"sr","hhll":"sr","bmsb":"btc","wrb":"pat","hcross":"pat","tasuki":"pat","belt":"pat","threeout":"pat","tkx":"sig","macdx":"sig","stochx":"sig","bbrev":"sig","kcbo":"sig","knox":"sig","rbrev":"sig","ttms":"sig","sqz":"mom","wt":"mom","ut":"sig","halft":"trend","ce":"trend","ssl":"trend","alpha":"trend","qqe":"mom","nwe":"vola","vixfix":"vola","rf":"trend","hull":"ma","zlsma":"ma","tdi":"mom","stc":"mom","kdj":"mom","smi":"mom","vwapb":"vola","emacloud":"ma","gmma":"ma","srlux":"sr","atrts":"trend"};
  for (var k in CAT) if (I.DEF[k]) I.COMCAT[k] = CAT[k];
  I.COMCATS = ["trend", "ma", "mom", "vol", "vola", "sr", "cycle", "sig", "pat", "btc"];
  var O = ["lorentz","sqz","wae","wt","vmcb","ut","sqzpro","halft","tmagic","ce","ott","ssl","pmax","alpha","twinrf","qqe","coral","nwe","imacd","vixfix","sslh","rf","qqemod","hull","ewo","zlsma","lrsi","tdi","rsidiv","stc","tdseq","kdj","kama","smi","t3","vwapb","vidya","emacloud","mavilim","gmma","ppst","srlux","st3","atrts","tlb","techr","lrc","autofib","pivhl","vstop","cks","follow","gannhl","nrtr","vfi","wwv","kvo","mama","frama","jma","zlema","itrend","ssf","nwrq","gch","bbwp","fibb","sha","ifrsi","rsx","pmo","dmi","picycle","mayer","grm","ma2y","wma200","rmi","vmca","sling","gx","turtle","emax","rsi2","pivrev","macddiv","rsima","chopzone","trama","predr","liqsw","pdhl","pwhl","dwmo","pivfib","pivcam","pivwood","pivdm","satyatr","atrsl","safezone","vma","emarib","rainbow","kalman","rema","median","hamma","trima","ehma","evwma","sinwma","bw2","dsma","lagf","decyc","adxvma","rvwap","vwapw","vwapm","twap","midp","stsig","ccidiv","ash","pso","rmo","derosc","cbci","specialk","dymi","scci","woodie","smie","apo","cfo","imi","qstick","rwi","pgo","pfe","er","tsix","rci","rci3","macdl","zlmacd","vwmacd","elderray","gator","mfib","psy","disp","lrslope","rsq","zscore","pctrank","aroonosc","vhf","adxr","csi","ravi","tii","ttf","impulse","wolf","osc310","demark","rei","gapo","inertia","wavepm","pvo","amom","aslrsi","aeco","bbimp","cvi","dmistoch","projosc","projb","szo","stiff","vqi","volr","obvosc","cumrsi","ibs","clv","cgosc","cyber","roof","ebsw","univ","reflex","tflex","decosc","cti","eacgo","eot","esam","fdi","dco","hcc","atrp","chvol","ulcer","seb","parkv","gkv","yzv","atrb","starc","fcb","accb","kco","autoenv","variance","therm","tmf","vzo","pzo","nvi","pvi","asi","netvol","vpci","rvol","tvi","wad","iii","vroc","majority","murrey","darvas","tsf","lrangle","pinbar","tls","nr7","sfp","outside","hikkake","threein","spin","dfgd","r3m","ababy","kick","usmooth","ema4","gma","kijun","macdv","stochdiv","madist","athdd","sharpe","sortino","skew","harsi","cyrsi","macdrl","lwti","ttmw","stochmacd","sroc","vwrsi","osma","lagppo","dnstoch","macdbb","bbtrend","insync","obvdiv","vspike","obvmacd","bspress","volsw","adrp","raff","hvp","tmab","pac","pchan","tscore","tcf","hurst","mmi","most","tott","sott","dtr","ttmt","modf","estoch","ehp","bpf","h52","gaps","fibext","pivw","pivm","orb","hod","fractsr","dthrust","hhll","bmsb","wrb","hcross","tasuki","belt","threeout","tkx","macdx","stochx","bbrev","kcbo","knox","rbrev","ttms"].filter(function (k) { return I.DEF[k]; });
  I.ORDER_COM.length = 0; O.forEach(function (k) { I.ORDER_COM.push(k); });
})(typeof window !== 'undefined' ? window : globalThis);
