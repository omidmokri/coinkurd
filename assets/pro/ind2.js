/* entekhab.net — /market/ community library: 800 of TradingView's most-used open-source indicators,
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

/* batch 07: candlestick patterns and price-action bar types; each written from its author's published method (no code copied) */

/* Shared helpers of batch 07. Candle geometry and TA-Lib's default candle settings: an average is taken over the
   `per` candles BEFORE bar i (per 0 = the candle itself), times the factor, halved for the 'sh' (both shadows) kind.
   24/7 markets never gap (a bar opens at the last close), so a real-body "gap" is read as "the bodies do not overlap
   by more than TA-Lib's Equal tolerance" (gu/gd). */
var B07 = {
  S: { BodyLong: ['rb', 10, 1], BodyShort: ['rb', 10, 1], BodyDoji: ['hl', 10, 0.1], ShadowLong: ['rb', 0, 1], ShadowVeryLong: ['rb', 0, 2],
    ShadowShort: ['sh', 10, 1], ShadowVeryShort: ['hl', 10, 0.1], Near: ['hl', 5, 0.2], Far: ['hl', 5, 0.6], Equal: ['hl', 5, 0.05] },
  geo: function (C) {
    var n = C.c.length, G = { n: n, o: C.o, h: C.h, l: C.l, c: C.c, rb: new Array(n), hl: new Array(n), sh: new Array(n), us: new Array(n), ls: new Array(n), col: new Array(n), top: new Array(n), bot: new Array(n) };
    for (var i = 0; i < n; i++) {
      var t = Math.max(C.o[i], C.c[i]), b = Math.min(C.o[i], C.c[i]);
      G.top[i] = t; G.bot[i] = b; G.rb[i] = t - b; G.hl[i] = C.h[i] - C.l[i]; G.us[i] = C.h[i] - t; G.ls[i] = b - C.l[i];
      G.sh[i] = G.us[i] + G.ls[i]; G.col[i] = C.c[i] >= C.o[i] ? 1 : -1;
    }
    return G;
  },
  a: function (G, name, i) {
    var s = B07.S[name], k = s[0], per = s[1], d = k === 'sh' ? 2 : 1;
    if (i < per || i < 0) return NaN;
    if (!per) return s[2] * G[k][i] / d;
    var t = 0; for (var j = i - per; j < i; j++) t += G[k][j];
    return s[2] * (t / per) / d;
  },
  gu: function (G, a, b) { return G.bot[a] >= G.top[b] - B07.a(G, 'Equal', b); },
  gd: function (G, a, b) { return G.top[a] <= G.bot[b] + B07.a(G, 'Equal', b); },
  sh2: function (tb, ts) { return [{ key: 'bull', below: true, color: '#34d399', text: tb }, { key: 'bear', below: false, color: '#ff5a4d', text: ts || tb }]; },
  inb: function (h, l, i, j) { return h[i] <= h[j] && l[i] >= l[j] && (h[i] < h[j] || l[i] > l[j]); },
  outb: function (h, l, i, j) { return h[i] >= h[j] && l[i] <= l[j] && (h[i] > h[j] || l[i] < l[j]); }
};

/* Doji Star (Nison; TA-Lib CDLDOJISTAR) */
X2('dojistar', { p: {}, plots: [], shapes: B07.sh2('DS') }, function (C) {
  var G = B07.geo(C), n = G.n, bu = arr(n), be = arr(n);
  for (var i = 1; i < n; i++) {
    if (!(G.rb[i - 1] > B07.a(G, 'BodyLong', i - 1) && G.rb[i] <= B07.a(G, 'BodyDoji', i))) continue;
    if (G.col[i - 1] === 1 && B07.gu(G, i, i - 1)) be[i] = 1;
    else if (G.col[i - 1] === -1 && B07.gd(G, i, i - 1)) bu[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Tri-Star (Nison; TA-Lib CDLTRISTAR) */
X2('tristar', { p: {}, plots: [], shapes: B07.sh2('TS') }, function (C) {
  var G = B07.geo(C), n = G.n, bu = arr(n), be = arr(n);
  for (var i = 2; i < n; i++) {
    var d = B07.a(G, 'BodyDoji', i - 2);
    if (!(G.rb[i - 2] <= d && G.rb[i - 1] <= d && G.rb[i] <= d)) continue;
    if (B07.gu(G, i - 1, i - 2) && G.top[i] < G.top[i - 1]) be[i] = 1;
    else if (B07.gd(G, i - 1, i - 2) && G.bot[i] > G.bot[i - 1]) bu[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Advance Block (Nison; TA-Lib CDLADVANCEBLOCK) and its mirror, Bulkowski's Descent Block */
X2('advblock', { p: {}, plots: [], shapes: [{ key: 'adv', below: false, color: '#ff5a4d', text: 'AB' }, { key: 'desc', below: true, color: '#34d399', text: 'DB' }] }, function (C) {
  var G = B07.geo(C), n = G.n, ad = arr(n), de = arr(n), o = C.o, c = C.c, rb = G.rb, A = B07.a;
  function weak(sh, i) {
    return (rb[i - 1] < rb[i - 2] - A(G, 'Far', i - 2) && rb[i] < rb[i - 1] + A(G, 'Near', i - 1)) || (rb[i] < rb[i - 1] - A(G, 'Far', i - 1)) ||
      (rb[i] < rb[i - 1] && rb[i - 1] < rb[i - 2] && (sh[i] > A(G, 'ShadowShort', i) || sh[i - 1] > A(G, 'ShadowShort', i - 1))) ||
      (rb[i] < rb[i - 1] && sh[i] > A(G, 'ShadowLong', i));
  }
  for (var i = 2; i < n; i++) {
    if (G.col[i - 2] === 1 && G.col[i - 1] === 1 && G.col[i] === 1 && c[i] > c[i - 1] && c[i - 1] > c[i - 2] &&
        o[i - 1] > o[i - 2] && o[i - 1] <= c[i - 2] + A(G, 'Near', i - 2) && o[i] > o[i - 1] && o[i] <= c[i - 1] + A(G, 'Near', i - 1) &&
        rb[i - 2] > A(G, 'BodyLong', i - 2) && G.us[i - 2] < A(G, 'ShadowShort', i - 2) && weak(G.us, i)) ad[i] = 1;
    if (G.col[i - 2] === -1 && G.col[i - 1] === -1 && G.col[i] === -1 && c[i] < c[i - 1] && c[i - 1] < c[i - 2] &&
        o[i - 1] < o[i - 2] && o[i - 1] >= c[i - 2] - A(G, 'Near', i - 2) && o[i] < o[i - 1] && o[i] >= c[i - 1] - A(G, 'Near', i - 1) &&
        rb[i - 2] > A(G, 'BodyLong', i - 2) && G.ls[i - 2] < A(G, 'ShadowShort', i - 2) && weak(G.ls, i)) de[i] = 1;
  }
  return { adv: ad, desc: de };
});

/* Stalled Pattern / Deliberation (Nison; TA-Lib CDLSTALLEDPATTERN) */
X2('stalled', { p: {}, plots: [], shapes: [{ key: 'bear', below: false, color: '#ff5a4d', text: 'SP' }] }, function (C) {
  var G = B07.geo(C), n = G.n, be = arr(n), o = C.o, c = C.c, rb = G.rb, A = B07.a;
  for (var i = 2; i < n; i++) {
    if (G.col[i - 2] === 1 && G.col[i - 1] === 1 && G.col[i] === 1 && c[i] > c[i - 1] && c[i - 1] > c[i - 2] &&
        rb[i - 2] > A(G, 'BodyLong', i - 2) && rb[i - 1] > A(G, 'BodyLong', i - 1) && G.us[i - 1] < A(G, 'ShadowVeryShort', i - 1) &&
        o[i - 1] > o[i - 2] && o[i - 1] <= c[i - 2] + A(G, 'Near', i - 2) &&
        rb[i] < A(G, 'BodyShort', i) && o[i] >= c[i - 1] - rb[i] - A(G, 'Near', i - 1)) be[i] = 1;
  }
  return { bear: be };
});

/* Upside / Downside Gap Three Methods (Nison; TA-Lib CDLXSIDEGAP3METHODS) */
X2('xgap3m', { p: {}, plots: [], shapes: B07.sh2('UG3', 'DG3') }, function (C) {
  var G = B07.geo(C), n = G.n, bu = arr(n), be = arr(n), o = C.o, c = C.c;
  for (var i = 2; i < n; i++) {
    if (G.col[i - 2] !== G.col[i - 1] || G.col[i] !== -G.col[i - 1]) continue;
    var eq = B07.a(G, 'Equal', i - 1);
    if (!(o[i] < G.top[i - 1] + eq && o[i] > G.bot[i - 1] - eq && c[i] < G.top[i - 2] && c[i] > G.bot[i - 2])) continue;
    if (G.col[i - 2] === 1 && B07.gu(G, i - 1, i - 2)) bu[i] = 1;
    else if (G.col[i - 2] === -1 && B07.gd(G, i - 1, i - 2)) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Closing Marubozu (Nison; TA-Lib CDLCLOSINGMARUBOZU) */
X2('clmaru', { p: {}, plots: [], shapes: B07.sh2('CM') }, function (C) {
  var G = B07.geo(C), n = G.n, bu = arr(n), be = arr(n);
  for (var i = 0; i < n; i++) {
    if (!(G.rb[i] > B07.a(G, 'BodyLong', i))) continue;
    var vs = B07.a(G, 'ShadowVeryShort', i);
    if (G.col[i] === 1 && G.us[i] < vs) bu[i] = 1; else if (G.col[i] === -1 && G.ls[i] < vs) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Long Line Candle (Morris; TA-Lib CDLLONGLINE) */
X2('longline', { p: {}, plots: [], shapes: B07.sh2('LL') }, function (C) {
  var G = B07.geo(C), n = G.n, bu = arr(n), be = arr(n);
  for (var i = 0; i < n; i++) {
    var ss = B07.a(G, 'ShadowShort', i);
    if (G.rb[i] > B07.a(G, 'BodyLong', i) && G.us[i] < ss && G.ls[i] < ss) { if (G.col[i] === 1) bu[i] = 1; else be[i] = 1; }
  }
  return { bull: bu, bear: be };
});

/* Short Line Candle (Morris; TA-Lib CDLSHORTLINE) */
X2('shortline', { p: {}, plots: [], shapes: B07.sh2('SL') }, function (C) {
  var G = B07.geo(C), n = G.n, bu = arr(n), be = arr(n);
  for (var i = 0; i < n; i++) {
    var ss = B07.a(G, 'ShadowShort', i);
    if (G.rb[i] < B07.a(G, 'BodyShort', i) && G.us[i] < ss && G.ls[i] < ss) { if (G.col[i] === 1) bu[i] = 1; else be[i] = 1; }
  }
  return { bull: bu, bear: be };
});

/* High-Wave Candle (Nison; TA-Lib CDLHIGHWAVE) */
X2('highwave', { p: {}, plots: [], shapes: [{ key: 'v', below: false, color: '#facc15', text: 'HW' }] }, function (C) {
  var G = B07.geo(C), n = G.n, v = arr(n);
  for (var i = 0; i < n; i++) {
    var vl = B07.a(G, 'ShadowVeryLong', i);
    if (G.rb[i] < B07.a(G, 'BodyShort', i) && G.us[i] > vl && G.ls[i] > vl) v[i] = 1;
  }
  return { v: v };
});

/* Rickshaw Man (Morris; TA-Lib CDLRICKSHAWMAN) */
X2('rickshaw', { p: {}, plots: [], shapes: [{ key: 'v', below: false, color: '#facc15', text: 'RM' }] }, function (C) {
  var G = B07.geo(C), n = G.n, v = arr(n);
  for (var i = 0; i < n; i++) {
    var sl = B07.a(G, 'ShadowLong', i), mid = C.l[i] + G.hl[i] / 2, nr = B07.a(G, 'Near', i);
    if (G.rb[i] <= B07.a(G, 'BodyDoji', i) && G.ls[i] > sl && G.us[i] > sl && G.bot[i] <= mid + nr && G.top[i] >= mid - nr) v[i] = 1;
  }
  return { v: v };
});

/* Modified Hikkake (TA-Lib CDLHIKKAKEMOD, after Dan Chesler): marks the confirmation bar */
X2('hikkmod', { p: {}, plots: [], shapes: B07.sh2('MH') }, function (C) {
  var G = B07.geo(C), n = G.n, bu = arr(n), be = arr(n), h = C.h, l = C.l, c = C.c, pidx = -9, pres = 0;
  for (var i = 3; i < n; i++) {
    var nr = B07.a(G, 'Near', i - 2);
    if (h[i - 2] < h[i - 3] && l[i - 2] > l[i - 3] && h[i - 1] < h[i - 2] && l[i - 1] > l[i - 2] &&
        ((h[i] < h[i - 1] && l[i] < l[i - 1] && c[i - 2] <= l[i - 2] + nr) || (h[i] > h[i - 1] && l[i] > l[i - 1] && c[i - 2] >= h[i - 2] - nr))) {
      pres = h[i] < h[i - 1] ? 1 : -1; pidx = i;
    } else if (i <= pidx + 3 && ((pres > 0 && c[i] > h[pidx - 1]) || (pres < 0 && c[i] < l[pidx - 1]))) {
      if (pres > 0) bu[i] = 1; else be[i] = 1;
      pidx = -9;
    }
  }
  return { bull: bu, bear: be };
});

/* Eight New Price Lines (Nison): the nlines-th higher high (or lower low) in a row */
X2('newlines8', { p: { nlines: 8 }, b: { nlines: [3, 20] }, plots: [], shapes: [{ key: 'top', below: false, color: '#ff5a4d', text: '8H' }, { key: 'bot', below: true, color: '#34d399', text: '8L' }] }, function (C, q) {
  var n = C.c.length, tp = arr(n), bt = arr(n), ru = 0, rd = 0;
  for (var i = 1; i < n; i++) {
    ru = C.h[i] > C.h[i - 1] ? ru + 1 : 0; rd = C.l[i] < C.l[i - 1] ? rd + 1 : 0;
    if (ru === q.nlines) tp[i] = 1;
    if (rd === q.nlines) bt[i] = 1;
  }
  return { top: tp, bot: bt };
});

/* Heikin-Ashi Trend Candles (Valcu): first Heikin-Ashi candle of a run without a lower (upper) shadow */
X2('hatrend', { p: {}, plots: [], shapes: B07.sh2('HA') }, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n), ho = N, hc = N, pb = false, ps = false;
  for (var i = 0; i < n; i++) {
    var no = i === 0 ? (C.o[0] + C.c[0]) / 2 : (ho + hc) / 2, nc = (C.o[i] + C.h[i] + C.l[i] + C.c[i]) / 4;
    ho = no; hc = nc;
    var sb = hc > ho && C.l[i] >= ho, ss = hc < ho && C.h[i] <= ho;
    if (i > 0 && sb && !pb) bu[i] = 1;
    if (i > 0 && ss && !ps) be[i] = 1;
    pb = sb; ps = ss;
  }
  return { bull: bu, bear: be };
});

/* Key Reversal Day (Schwager's reversal day) */
X2('keyrev', { p: { len: 10 }, b: { len: [2, 100] }, plots: [], shapes: B07.sh2('KR') }, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n);
  for (var i = q.len; i < n; i++) {
    var hh = -Infinity, ll = Infinity;
    for (var k = 1; k <= q.len; k++) { if (C.h[i - k] > hh) hh = C.h[i - k]; if (C.l[i - k] < ll) ll = C.l[i - k]; }
    if (C.l[i] < ll && C.c[i] > C.c[i - 1]) bu[i] = 1;
    if (C.h[i] > hh && C.c[i] < C.c[i - 1]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Three-Bar Reversal */
X2('threebar', { p: {}, plots: [], shapes: B07.sh2('3BR') }, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, h = C.h, l = C.l, c = C.c;
  for (var i = 2; i < n; i++) {
    if (c[i - 2] < o[i - 2] && l[i - 1] < l[i - 2] && l[i - 1] < l[i] && c[i] > o[i] && c[i] > h[i - 1]) bu[i] = 1;
    if (c[i - 2] > o[i - 2] && h[i - 1] > h[i - 2] && h[i - 1] > h[i] && c[i] < o[i] && c[i] < l[i - 1]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Hidden Smash Day (Larry Williams) */
X2('hsmash', { p: { pct: 25 }, b: { pct: [5, 45, 1] }, plots: [], shapes: B07.sh2('HS') }, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n), h = C.h, l = C.l, c = C.c, f = q.pct / 100;
  for (var i = 2; i < n; i++) {
    var j = i - 1, r = h[j] - l[j]; if (!(r > 0)) continue;
    if (c[j] > c[j - 1] && c[j] - l[j] <= f * r && h[i] > h[j]) bu[i] = 1;
    if (c[j] < c[j - 1] && h[j] - c[j] <= f * r && l[i] < l[j]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Inventory Retracement Bar (Rob Hoffman) */
X2('irb', { p: { pct: 45, len: 20 }, b: { pct: [20, 49, 1], len: [2, 200] }, plots: [], shapes: B07.sh2('IRB') }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), e = L.ema(C.c, q.len), f = q.pct / 100;
  for (var i = 1; i < n; i++) {
    var r = C.h[i] - C.l[i]; if (!(r > 0) || !ok(e[i]) || !ok(e[i - 1])) continue;
    var t = Math.max(C.o[i], C.c[i]), b = Math.min(C.o[i], C.c[i]);
    if (!(t - b < f * r)) continue;
    if (e[i] > e[i - 1] && t < C.h[i] - f * r) bu[i] = 1;
    if (e[i] < e[i - 1] && b > C.l[i] + f * r) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* ii / iii inside-bar clusters (Al Brooks) */
X2('iipat', { p: {}, plots: [], shapes: [{ key: 'ii', below: true, color: '#facc15', text: 'ii' }, { key: 'iii', below: true, color: '#fb923c', text: 'iii' }] }, function (C) {
  var n = C.c.length, a = arr(n), b = arr(n), h = C.h, l = C.l, I = B07.inb;
  for (var i = 2; i < n; i++) {
    if (!(I(h, l, i, i - 1) && I(h, l, i - 1, i - 2))) continue;
    if (i >= 3 && I(h, l, i - 2, i - 3)) b[i] = 1; else a[i] = 1;
  }
  return { ii: a, iii: b };
});

/* ioi and oo bar sequences (Al Brooks) */
X2('ioi', { p: {}, plots: [], shapes: [{ key: 'ioi', below: true, color: '#facc15', text: 'ioi' }, { key: 'oo', below: false, color: '#a78bfa', text: 'oo' }] }, function (C) {
  var n = C.c.length, a = arr(n), b = arr(n), h = C.h, l = C.l, I = B07.inb, O = B07.outb;
  for (var i = 2; i < n; i++) {
    if (i >= 3 && I(h, l, i, i - 1) && O(h, l, i - 1, i - 2) && I(h, l, i - 2, i - 3)) a[i] = 1;
    if (O(h, l, i, i - 1) && O(h, l, i - 1, i - 2)) b[i] = 1;
  }
  return { ioi: a, oo: b };
});

/* Run Days (Jack Schwager): confirmed len bars later */
X2('rundays', { p: { len: 5 }, b: { len: [2, 20] }, rp: 20, plots: [], shapes: [{ key: 'up', below: true, color: '#34d399', text: 'RU' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'RD' }] }, function (C, q) {
  var n = C.c.length, u = arr(n), d = arr(n), h = C.h, l = C.l, c = C.c, m = q.len, th = arr(n), tl = arr(n), j, k;
  for (j = 1; j < n; j++) { th[j] = Math.max(h[j], c[j - 1]); tl[j] = Math.min(l[j], c[j - 1]); }
  for (j = m + 1; j + m < n; j++) {
    var ph = -Infinity, pl = Infinity, fh = -Infinity, fl = Infinity;
    for (k = 1; k <= m; k++) {
      ph = Math.max(ph, th[j - k]); pl = Math.min(pl, tl[j - k]); fh = Math.max(fh, th[j + k]); fl = Math.min(fl, tl[j + k]);
    }
    if (th[j] > ph && tl[j] < fl) u[j] = 1;
    if (tl[j] < pl && th[j] > fh) d[j] = 1;
  }
  return { up: u, dn: d };
});

/* batch 08: moving averages and smoothing filters; each written from its author's published method (no code copied) */
var B08 = {
  /* weighted window: w[0] is the oldest bar of the window, w[m-1] the newest; divided by the sum of the weights */
  fir: function (x, w) {
    var m = w.length, n = x.length, o = arr(n), s = 0, k, i;
    for (k = 0; k < m; k++) s += w[k];
    if (!s) return o;
    for (i = m - 1; i < n; i++) {
      var a = 0, g = true;
      for (k = 0; k < m; k++) { var v = x[i - m + 1 + k]; if (!ok(v)) { g = false; break; } a += v * w[k]; }
      if (g) o[i] = a / s;
    }
    return o;
  },
  /* exponential smoothing seeded with the first value (Brown's convention), alpha given directly */
  es: function (x, a) {
    var n = x.length, o = arr(n), p = N;
    for (var i = 0; i < n; i++) { if (!ok(x[i])) continue; p = ok(p) ? p + a * (x[i] - p) : x[i]; o[i] = p; }
    return o;
  },
  /* end point of a least-squares polynomial of degree d fitted to the last m bars, as fixed window weights */
  polyw: function (m, d) {
    var X = [], A = [], k, j, r, c;
    for (k = 0; k < m; k++) { var x = (k - (m - 1)) / m, row = []; for (j = 0; j <= d; j++) row.push(Math.pow(x, j)); X.push(row); }
    for (r = 0; r <= d; r++) { A.push([]); for (c = 0; c <= d; c++) { var s = 0; for (k = 0; k < m; k++) s += X[k][r] * X[k][c]; A[r].push(s); } A[r].push(r === 0 ? 1 : 0); }
    for (c = 0; c <= d; c++) {                                  /* Gauss-Jordan with partial pivoting: solves (X'X) z = e0 */
      var p = c; for (r = c + 1; r <= d; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      var t = A[c]; A[c] = A[p]; A[p] = t;
      if (!A[c][c]) return null;
      for (r = 0; r <= d; r++) if (r !== c) { var f = A[r][c] / A[c][c]; for (j = c; j <= d + 1; j++) A[r][j] -= f * A[c][j]; }
    }
    var z = [], w = [];
    for (r = 0; r <= d; r++) z.push(A[r][d + 1] / A[r][r]);
    for (k = 0; k < m; k++) { var a = 0; for (j = 0; j <= d; j++) a += z[j] * X[k][j]; w.push(a); }
    return w;
  },
  /* the line split in two keys by its direction against the value k bars back (rising or flat = up) */
  slope: function (v, k) {
    var n = v.length, d = arr(n);
    for (var i = 0; i < n; i++) if (ok(v[i])) d[i] = i >= k && ok(v[i - k]) ? (v[i] >= v[i - k] ? 1 : -1) : 1;
    return L.trail(d, v);
  }
};

/* Triple Hull Moving Average (THMA), the third mode of InSilico's Hull Suite */
X2('thma', { sparse: true, p: { len: 27 }, b: { len: [3, 500] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = q.len, a = L.wma(C.c, Math.max(1, Math.floor(n / 3))), b = L.wma(C.c, Math.max(1, Math.floor(n / 2))), c = L.wma(C.c, n), r = arr(C.c.length);
  for (var i = 0; i < r.length; i++) if (ok(a[i]) && ok(b[i]) && ok(c[i])) r[i] = 3 * a[i] - b[i] - c[i];
  return B08.slope(L.wma(r, n), 2);
});

/* Holt's linear trend exponential smoothing (with Gardner's damping factor) */
X2('holtlin', { p: { holta: 0.2, holtb: 0.1, holtphi: 1 }, b: { holta: [0.01, 1, 1], holtb: [0.01, 1, 1], holtphi: [0.8, 1, 1] }, plots: [['v', 'line', '#38bdf8'], ['f', 'line', 'rgba(250,204,21,.8)']] }, function (C, q) {
  var n = C.c.length, v = arr(n), f = arr(n), lv = N, tr = 0, a = q.holta, b = q.holtb, ph = q.holtphi;
  for (var i = 0; i < n; i++) {
    var x = C.c[i]; if (!ok(x)) continue;
    if (!ok(lv)) { lv = x; tr = 0; }
    else { var l0 = lv; lv = a * x + (1 - a) * (l0 + ph * tr); tr = b * (lv - l0) + (1 - b) * ph * tr; }
    v[i] = lv; f[i] = lv + ph * tr;
  }
  return { v: v, f: f };
});

/* Holt-Winter Moving Average (pandas-ta hwma): level, velocity and acceleration */
X2('hwma', { p: { hwna: 0.2, hwnb: 0.1, hwnc: 0.1 }, b: { hwna: [0.01, 1, 1], hwnb: [0.01, 1, 1], hwnc: [0.01, 1, 1] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var n = C.c.length, o = arr(n), F = N, V = 0, A = 0;
  for (var i = 0; i < n; i++) {
    var x = C.c[i]; if (!ok(x)) continue;
    if (!ok(F)) F = x;
    var f = (1 - q.hwna) * (F + V + 0.5 * A) + q.hwna * x, v = (1 - q.hwnb) * (V + A) + q.hwnb * (f - F), a = (1 - q.hwnc) * A + q.hwnc * (v - V);
    F = f; V = v; A = a; o[i] = F + V + 0.5 * A;
  }
  return { v: o };
});

/* Brown's double (linear) or triple (quadratic) exponential smoothing: the one-bar-ahead forecast */
X2('brownes', { p: { len: 20, brord: 2 }, b: { len: [2, 500], brord: [2, 3] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var n = C.c.length, a = 2 / (q.len + 1), s1 = B08.es(C.c, a), s2 = B08.es(s1, a), o = arr(n), i;
  if (q.brord === 2) {
    for (i = 0; i < n; i++) if (ok(s2[i])) o[i] = 2 * s1[i] - s2[i] + a / (1 - a) * (s1[i] - s2[i]);
  } else {
    var s3 = B08.es(s2, a), k = 1 - a;
    for (i = 0; i < n; i++) if (ok(s3[i])) {
      var A = 3 * s1[i] - 3 * s2[i] + s3[i], B = a / (2 * k * k) * ((6 - 5 * a) * s1[i] - (10 - 8 * a) * s2[i] + (4 - 3 * a) * s3[i]), G = a * a / (k * k) * (s1[i] - 2 * s2[i] + s3[i]);
      o[i] = A + B + 0.5 * G;
    }
  }
  for (i = 0; i < Math.min(n, q.len); i++) o[i] = N;
  return { v: o };
});

/* Holt-Winters additive seasonal smoothing */
X2('hwseas', { p: { hwm: 7, holta: 0.2, holtb: 0.05, hwg: 0.1 }, b: { hwm: [2, 100], holta: [0.01, 1, 1], holtb: [0.01, 1, 1], hwg: [0.01, 1, 1] }, plots: [['v', 'line', '#2dd4bf'], ['f', 'line', 'rgba(250,204,21,.8)']] }, function (C, q) {
  var n = C.c.length, m = q.hwm, x = C.c, v = arr(n), f = arr(n), S = new Array(n), lv = 0, tr = 0, i;
  if (n < m) return { v: v, f: f };
  for (i = 0; i < m; i++) lv += x[i];
  lv /= m;
  for (i = 0; i < m; i++) S[i] = x[i] - lv;
  v[m - 1] = lv; f[m - 1] = lv + S[0];
  for (i = m; i < n; i++) {
    var l0 = lv;
    lv = q.holta * (x[i] - S[i - m]) + (1 - q.holta) * (l0 + tr);
    tr = q.holtb * (lv - l0) + (1 - q.holtb) * tr;
    S[i] = q.hwg * (x[i] - lv) + (1 - q.hwg) * S[i - m];
    v[i] = lv; f[i] = lv + tr + S[i - m + 1];
  }
  return { v: v, f: f };
});

/* Harmonic moving average */
X2('harmma', { p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (C.c[i] > 0) r[i] = 1 / C.c[i];
  var s = L.sum(r, q.len);
  for (i = 0; i < n; i++) if (ok(s[i]) && s[i] > 0) o[i] = q.len / s[i];
  return { v: o };
});

/* Polynomial (quadratic / cubic) regression moving average: the end point of the least-squares curve */
X2('polyreg', { p: { len: 20, pdeg: 2 }, b: { len: [5, 300], pdeg: [2, 3] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var w = B08.polyw(q.len, q.pdeg);
  return { v: w ? B08.fir(C.c, w) : arr(C.c.length) };
});

/* McNicholl's zero-lag EMA */
X2('mcnema', { p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#60a5fa']] }, function (C, q, L) {
  var a = 2 / (q.len + 1), e1 = L.ema(C.c, q.len), e2 = L.ema(e1, q.len);
  return { v: L.map2(e1, e2, function (p, r) { return ((2 - a) * p - r) / (1 - a); }) };
});

/* Ahrens moving average */
X2('ahrens', { p: { len: 9 }, b: { len: [2, 500] }, plots: [['v', 'line', '#e879f9']] }, function (C, q) {
  var n = C.c.length, m = q.len, ma = new Array(n), o = arr(n);
  for (var i = 0; i < n; i++) {
    if (i < m) { ma[i] = C.c[i]; continue; }
    ma[i] = ma[i - 1] + (C.c[i] - (ma[i - 1] + ma[i - m]) / 2) / m;
    o[i] = ma[i];
  }
  return { v: o };
});

/* Corrected Average (A. Uhl) */
X2('corrma', { p: { len: 35 }, b: { len: [2, 500] }, plots: [['v', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, s = L.sma(C.c, q.len), sd = L.stdev(C.c, q.len), o = arr(n), ca = N;
  for (var i = 0; i < n; i++) {
    if (!ok(s[i]) || !ok(sd[i])) continue;
    if (!ok(ca)) ca = s[i];
    else {
      var v1 = sd[i] * sd[i], v2 = (ca - s[i]) * (ca - s[i]), k = v2 < v1 || v2 === 0 ? 0 : 1 - v1 / v2;
      ca = ca + k * (s[i] - ca);
    }
    o[i] = ca;
  }
  return { v: o };
});

/* Tillson's Generalized DEMA (GD) */
X2('gdema', { p: { len: 20, t3vf: 0.7 }, b: { len: [2, 500], t3vf: [0, 1, 1] }, plots: [['v', 'line', '#f59e0b']] }, function (C, q, L) {
  var e1 = L.ema(C.c, q.len), e2 = L.ema(e1, q.len);
  return { v: L.map2(e1, e2, function (p, r) { return (1 + q.t3vf) * p - q.t3vf * r; }) };
});

/* Fibonacci's weighted moving average (pandas-ta fwma) */
X2('fwma', { p: { len: 10 }, b: { len: [2, 60] }, plots: [['v', 'line', '#fbbf24']] }, function (C, q) {
  var w = [1, 1]; while (w.length < q.len) w.push(w[w.length - 1] + w[w.length - 2]);
  return { v: B08.fir(C.c, w.slice(0, q.len)) };
});

/* Pascal's weighted moving average (pandas-ta pwma) */
X2('pwma', { p: { len: 10 }, b: { len: [2, 60] }, plots: [['v', 'line', '#22d3ee']] }, function (C, q) {
  var w = [1]; for (var k = 1; k < q.len; k++) w.push(w[k - 1] * (q.len - k) / k);
  return { v: B08.fir(C.c, w) };
});

/* DiNapoli displaced moving averages: 3x3, 7x5 and 25x5 */
X2('dinapoli', { p: { l1: 3, l2: 7, l3: 25 }, b: { l1: [1, 200], l2: [1, 200], l3: [1, 300] }, plots: [['d1', 'line', '#facc15'], ['d2', 'line', '#38bdf8'], ['d3', 'line', '#f472b6']] }, function (C, q, L) {
  return { d1: L.back(L.sma(C.c, q.l1), 3), d2: L.back(L.sma(C.c, q.l2), 5), d3: L.back(L.sma(C.c, q.l3), 5) };
});

/* R. C. Allen's 4-9-18 moving averages */
X2('ma4918', { p: { l1: 4, l2: 9, l3: 18 }, b: { l1: [1, 200], l2: [2, 300], l3: [3, 500] }, plots: [['m1', 'line', '#facc15'], ['m2', 'line', '#38bdf8'], ['m3', 'line', '#f472b6']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.c, q.l1), b = L.sma(C.c, q.l2), c = L.sma(C.c, q.l3), buy = arr(n), sell = arr(n), st = N;
  for (var i = 0; i < n; i++) {
    if (!ok(a[i]) || !ok(b[i]) || !ok(c[i])) { st = N; continue; }
    var s = a[i] > b[i] && b[i] > c[i] ? 1 : a[i] < b[i] && b[i] < c[i] ? -1 : 0;
    if (ok(st) && s === 1 && st !== 1) buy[i] = 1;
    if (ok(st) && s === -1 && st !== -1) sell[i] = 1;
    st = s;
  }
  return { m1: a, m2: b, m3: c, buy: buy, sell: sell };
});

/* Vervoort's zero-lagging TEMA */
X2('zltema', { p: { len: 20 }, b: { len: [2, 300] }, plots: [['v', 'line', '#c084fc']] }, function (C, q, L) {
  var t1 = L.tema(C.c, q.len), t2 = L.tema(t1, q.len);
  return { v: L.map2(t1, t2, function (p, r) { return 2 * p - r; }) };
});

/* Volatility Adjusted Moving Average (VAMA) [Duyck] */
X2('vamad', { p: { len: 55, pd: 200 }, b: { len: [2, 500], pd: [2, 1000] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q, L) {
  var n = C.c.length, mid = L.ema(C.c, q.len), dev = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (ok(mid[i])) dev[i] = C.c[i] - mid[i];
  var hi = L.highest(dev, q.pd), lo = L.lowest(dev, q.pd);
  for (i = q.pd - 1; i < n; i++) if (ok(dev[i - q.pd + 1]) && ok(mid[i]) && ok(hi[i]) && ok(lo[i])) o[i] = mid[i] + (hi[i] + lo[i]) / 2;   /* a full window of deviations */
  return { v: o };
});

/* Trigg and Leach adaptive-response-rate exponential smoothing */
X2('triggma', { p: { trigb: 0.2 }, b: { trigb: [0.01, 1, 1] }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var n = C.c.length, o = arr(n), F = N, E = 0, M = 0, b = q.trigb;
  for (var i = 0; i < n; i++) {
    var x = C.c[i]; if (!ok(x)) continue;
    if (!ok(F)) { F = x; o[i] = F; continue; }
    var e = x - F; E = b * e + (1 - b) * E; M = b * Math.abs(e) + (1 - b) * M;
    var a = M > 0 ? Math.abs(E / M) : b;
    F = F + a * e; o[i] = F;
  }
  return { v: o };
});

/* Natural Moving Average (Jim Sloman) */
X2('slomnma', { p: { len: 40 }, b: { len: [2, 300] }, plots: [['v', 'line', '#fb7185']] }, function (C, q) {
  var n = C.c.length, m = q.len, d = arr(n), o = arr(n), w = [], i, k, v = N;
  for (k = 0; k < m; k++) w.push(Math.sqrt(k + 1) - Math.sqrt(k));
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) d[i] = Math.abs(Math.log(C.c[i]) - Math.log(C.c[i - 1]));
  for (i = m; i < n; i++) {
    var num = 0, den = 0, g = true;
    for (k = 0; k < m; k++) { var z = d[i - k]; if (!ok(z)) { g = false; break; } num += z * w[k]; den += z; }
    if (!g) { v = N; continue; }
    var r = den > 0 ? num / den : 0;
    v = ok(v) ? v + r * (C.c[i] - v) : C.c[i]; o[i] = v;
  }
  return { v: o };
});

/* Spencer's 15-point moving average */
X2('spencer', { p: {}, plots: [['v', 'line', '#a3e635']] }, function (C) {
  return { v: B08.fir(C.c, [-3, -6, -5, 3, 21, 46, 67, 74, 67, 46, 21, 3, -5, -6, -3]) };
});

/* Trimmed-mean moving average */
X2('trimma', { p: { len: 20, trimp: 20 }, b: { len: [3, 300], trimp: [0, 45] }, plots: [['v', 'line', '#94a3b8']] }, function (C, q) {
  var n = C.c.length, m = q.len, t = Math.floor(m * q.trimp / 100), o = arr(n), i, k;
  if (m - 2 * t < 1) t = Math.floor((m - 1) / 2);
  for (i = m - 1; i < n; i++) {
    var w = [], g = true;
    for (k = 0; k < m; k++) { var v = C.c[i - k]; if (!ok(v)) { g = false; break; } w.push(v); }
    if (!g) continue;
    w.sort(function (a, b) { return a - b; });
    var s = 0; for (k = t; k < m - t; k++) s += w[k];
    o[i] = s / (m - 2 * t);
  }
  return { v: o };
});

/* batch 09: John Ehlers' DSP library (filters, cycle measurement, cycle oscillators); each written from its author's published method (no code copied) */
var B09 = {
  hl2: function (C) { var n = C.c.length, o = new Array(n); for (var i = 0; i < n; i++) o[i] = (C.h[i] + C.l[i]) / 2; return o; },
  cl: function (x, a, b) { return x < a ? a : x > b ? b : x; },
  med: function (a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; },
  deg: Math.PI / 180,
  /* SuperSmoother c1*(x+x1)/2 + c2*f1 + c3*f2; the first two bars are 0 (or the input when copy is true) */
  ssk: function (per) { var a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a; return [1 - c2 - c3, c2, c3]; },
  ss: function (x, per, copy) {
    var n = x.length, o = new Array(n), k = B09.ssk(per);
    for (var i = 0; i < n; i++) o[i] = i < 2 ? (copy ? x[i] : 0) : k[0] * (x[i] + x[i - 1]) / 2 + k[1] * o[i - 1] + k[2] * o[i - 2];
    return o;
  },
  /* Ultimate Smoother (TASC Apr 2024); the first two bars copy the input */
  us: function (x, per) {
    var n = x.length, o = new Array(n), a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a, c1 = (1 + c2 - c3) / 4;
    for (var i = 0; i < n; i++) o[i] = i < 2 ? x[i] : (1 - c1) * x[i] + (2 * c1 - c2) * x[i - 1] - (c1 + c3) * x[i - 2] + c2 * o[i - 1] + c3 * o[i - 2];
    return o;
  },
  /* two-pole high-pass (0.707 form) and one-pole high-pass, zero start */
  hp2: function (x, per) {
    var n = x.length, o = new Array(n), w = 0.707 * 2 * Math.PI / per, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w), b = (1 - a / 2) * (1 - a / 2), c = 1 - a;
    for (var i = 0; i < n; i++) o[i] = i < 2 ? 0 : b * (x[i] - 2 * x[i - 1] + x[i - 2]) + 2 * c * o[i - 1] - c * c * o[i - 2];
    return o;
  },
  hp1: function (x, per) {
    var n = x.length, o = new Array(n), w = 2 * Math.PI / per, a = (1 - Math.sin(w)) / Math.cos(w);
    for (var i = 0; i < n; i++) o[i] = i < 1 ? 0 : 0.5 * (1 + a) * (x[i] - x[i - 1]) + a * o[i - 1];
    return o;
  },
  /* two-pole bandpass on x[i]-x[i-2], zero start */
  bp: function (x, per, bw) {
    var n = x.length, o = new Array(n), l1 = Math.cos(2 * Math.PI / per), g1 = Math.cos(bw * 2 * Math.PI / per), s1 = 1 / g1 - Math.sqrt(Math.max(0, 1 / (g1 * g1) - 1));
    for (var i = 0; i < n; i++) o[i] = i < 2 ? 0 : 0.5 * (1 - s1) * (x[i] - x[i - 2]) + l1 * (1 + s1) * o[i - 1] - s1 * o[i - 2];
    return o;
  },
  /* Cyber Cycle (Cybernetic Analysis): zero for i<2, (p-2p1+p2)/4 for i<7, then the two-pole high-pass of the 4-bar smooth */
  cyber: function (p, a) {
    var n = p.length, s = new Array(n), cy = new Array(n), k1 = (1 - 0.5 * a) * (1 - 0.5 * a), k2 = 1 - a;
    for (var i = 0; i < n; i++) {
      s[i] = i >= 3 ? (p[i] + 2 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 6 : p[i];
      cy[i] = i < 2 ? 0 : i < 7 ? (p[i] - 2 * p[i - 1] + p[i - 2]) / 4 : k1 * (s[i] - 2 * s[i - 1] + s[i - 2]) + 2 * k2 * cy[i - 1] - k2 * k2 * cy[i - 2];
    }
    return { s: s, cy: cy };
  },
  /* Cycle Period of the cyber cycle (Cybernetic Analysis ch. 9) */
  cper: function (cy) {
    var n = cy.length, per = new Array(n), dp = new Array(n), ip = 0, pr = 0, q1p = 0, i1p = 0, d = 0;
    function g(j) { return j >= 0 ? cy[j] : 0; }
    for (var i = 0; i < n; i++) {
      var q1 = (0.0962 * g(i) + 0.5769 * g(i - 2) - 0.5769 * g(i - 4) - 0.0962 * g(i - 6)) * (0.5 + 0.08 * ip), i1 = g(i - 3);
      if (q1 !== 0 && q1p !== 0) { var den = 1 + (i1 * i1p) / (q1 * q1p); if (den !== 0) d = (i1 / q1 - i1p / q1p) / den; }
      if (d < 0.1) d = 0.1; if (d > 1.1) d = 1.1;
      dp[i] = d;
      var md = i < 4 ? d : B09.med(dp.slice(i - 4, i + 1)), dc = md === 0 ? 15 : 6.28318 / md + 0.5;
      ip = 0.33 * dc + 0.67 * ip; pr = 0.15 * ip + 0.85 * pr; per[i] = pr; q1p = q1; i1p = i1;
    }
    return per;
  },
  /* Hilbert transform pipeline (Rocket Science for Traders): mode 0 homodyne, 1 dual differentiator, 2 phase accumulation */
  ht: function (x, mode) {
    var n = x.length, sp = new Array(n), det = new Array(n), q1 = new Array(n), i1 = new Array(n), i2 = new Array(n), q2 = new Array(n), re = new Array(n), im = new Array(n);
    var per = new Array(n), sper = new Array(n), si1 = new Array(n), sq1 = new Array(n), ph = new Array(n), dph = new Array(n), ip = new Array(n), i;
    function hb(a, j) { return 0.0962 * a[j] + 0.5769 * a[j - 2] - 0.5769 * a[j - 4] - 0.0962 * a[j - 6]; }
    for (i = 0; i < n; i++) {
      sp[i] = i >= 3 ? (4 * x[i] + 3 * x[i - 1] + 2 * x[i - 2] + x[i - 3]) / 10 : 0;
      if (i < 6) { det[i] = q1[i] = i1[i] = i2[i] = q2[i] = re[i] = im[i] = per[i] = sper[i] = si1[i] = sq1[i] = ph[i] = dph[i] = ip[i] = 0; continue; }
      var pp = per[i - 1], adj = 0.075 * pp + 0.54, p;
      det[i] = hb(sp, i) * adj; q1[i] = hb(det, i) * adj; i1[i] = det[i - 3];
      i2[i] = q2[i] = re[i] = im[i] = si1[i] = sq1[i] = ph[i] = dph[i] = ip[i] = 0;
      if (mode < 2) {
        var ji = hb(i1, i) * adj, jq = hb(q1, i) * adj;
        i2[i] = 0.2 * (i1[i] - jq) + 0.8 * i2[i - 1]; q2[i] = 0.2 * (q1[i] + ji) + 0.8 * q2[i - 1];
        p = pp;
        if (mode === 0) {
          re[i] = 0.2 * (i2[i] * i2[i - 1] + q2[i] * q2[i - 1]) + 0.8 * re[i - 1];
          im[i] = 0.2 * (i2[i] * q2[i - 1] - q2[i] * i2[i - 1]) + 0.8 * im[i - 1];
          if (im[i] !== 0 && re[i] !== 0) p = 2 * Math.PI / Math.atan(im[i] / re[i]);
        } else {
          var v1 = q2[i] * (i2[i] - i2[i - 1]) - i2[i] * (q2[i] - q2[i - 1]);
          if (v1 > 0.01) p = 2 * Math.PI * (i2[i] * i2[i] + q2[i] * q2[i]) / v1;
        }
        if (p > 1.5 * pp) p = 1.5 * pp; if (p < 0.67 * pp) p = 0.67 * pp; if (p < 6) p = 6; if (p > 50) p = 50;
        per[i] = 0.2 * p + 0.8 * pp; sper[i] = 0.33 * per[i] + 0.67 * sper[i - 1];
      } else {
        si1[i] = 0.15 * i1[i] + 0.85 * si1[i - 1]; sq1[i] = 0.15 * q1[i] + 0.85 * sq1[i - 1];
        var f = ph[i - 1];
        if (Math.abs(si1[i]) > 0) {
          f = Math.atan(Math.abs(sq1[i] / si1[i])) / B09.deg;
          if (si1[i] < 0 && sq1[i] > 0) f = 180 - f; else if (si1[i] < 0 && sq1[i] < 0) f = 180 + f; else if (si1[i] > 0 && sq1[i] < 0) f = 360 - f;
        }
        ph[i] = f;
        var d = ph[i - 1] - f; if (ph[i - 1] < 90 && f > 270) d = 360 + ph[i - 1] - f;
        dph[i] = B09.cl(d, 7, 60);
        var ins = 0, sum = 0;
        for (var k = 0; k <= 40 && i - k >= 0; k++) { sum += dph[i - k]; if (sum > 360) { ins = k; break; } }
        ip[i] = ins === 0 ? ip[i - 1] : ins;
        per[i] = 0.25 * ip[i] + 0.75 * pp; sper[i] = per[i];
      }
    }
    return { sp: sp, i1: i1, q1: q1, per: per, sper: sper };
  },
  /* dominant cycle phase (TA-Lib HT_DCPHASE form) from the homodyne smooth period; computed from bar 50 */
  phase: function (h) {
    var n = h.sp.length, o = new Array(n), ph = 0;
    for (var i = 0; i < n; i++) {
      o[i] = N; var sp = h.sper[i]; if (i < 50 || !(sp > 0)) continue;
      var m = Math.floor(sp + 0.5), re = 0, im = 0;
      for (var k = 0; k < m; k++) { var w = 2 * Math.PI * k / m; re += Math.sin(w) * h.sp[i - k]; im += Math.cos(w) * h.sp[i - k]; }
      if (Math.abs(im) > 0) ph = Math.atan(re / im) / B09.deg; else if (re < 0) ph -= 90; else if (re > 0) ph += 90;
      ph += 90; ph += 360 / sp; if (im < 0) ph += 180; if (ph > 315) ph -= 360;
      o[i] = ph;
    }
    return o;
  },
  /* Pearson correlation of a[0..m-1] and b[0..m-1]; NaN when either side is flat */
  pear: function (xs, ys, m) {
    var sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (var k = 0; k < m; k++) { var x = xs[k], y = ys[k]; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
    var d = (m * sxx - sx * sx) * (m * syy - sy * sy);
    return d > 0 ? (m * sxy - sx * sy) / Math.sqrt(d) : N;
  },
  /* autocorrelation periodogram (Cycle Analytics ch. 8): roofing-filtered close and its dominant cycle */
  acp: function (c, lo, hi) {
    var n = c.length, f = B09.ss(B09.hp2(c, hi), lo), dc = new Array(n), corr = [], R = [], cs = [], sn = [], mx = 0, d = 0, p, N3, lag;
    for (lag = 0; lag <= hi; lag++) corr.push(0);
    for (p = lo; p <= hi; p++) { R[p] = 0; cs[p] = []; sn[p] = []; for (N3 = 3; N3 <= hi; N3++) { cs[p][N3] = Math.cos(2 * Math.PI * N3 / p); sn[p][N3] = Math.sin(2 * Math.PI * N3 / p); } }
    for (var i = 0; i < n; i++) {
      for (lag = 0; lag <= hi; lag++) {
        if (i - lag - 2 < 0) continue;
        var r = B09.pear([f[i], f[i - 1], f[i - 2]], [f[i - lag], f[i - lag - 1], f[i - lag - 2]], 3);
        if (r === r) corr[lag] = r;
      }
      mx *= 0.995;
      for (p = lo; p <= hi; p++) {
        var a = 0, b = 0;
        for (N3 = 3; N3 <= hi; N3++) { a += corr[N3] * cs[p][N3]; b += corr[N3] * sn[p][N3]; }
        var sq = a * a + b * b; R[p] = 0.2 * sq * sq + 0.8 * R[p]; if (R[p] > mx) mx = R[p];
      }
      var sx = 0, s = 0;
      if (mx > 0) for (p = lo; p <= hi; p++) { var w = R[p] / mx; if (w >= 0.5) { sx += p * w; s += w; } }
      if (s !== 0) d = sx / s; if (d < lo) d = lo;
      dc[i] = d;
    }
    return { f: f, dc: dc };
  },
  /* adaptive indicators of Cycle Analytics ch. 11: SuperSmoother (period lo) of a ratio held when undefined */
  adapt: function (c, lo, hi, kind) {
    var A = B09.acp(c, lo, hi), f = A.f, n = c.length, r = new Array(n), last = 0, o = arr(n);
    for (var i = 0; i < n; i++) {
      var dc = A.dc[i] + 1e-9, m, k;   /* a cycle that is one whole period must not drop a bar to rounding */
      if (kind === 'rsi') {
        m = Math.max(1, Math.floor(dc / 2));
        if (i - m >= 0) { var up = 0, dn = 0; for (k = 0; k < m; k++) { var df = f[i - k] - f[i - k - 1]; if (df > 0) up += df; else dn -= df; } if (up + dn !== 0) last = up / (up + dn); }
      } else {
        m = Math.max(2, Math.floor(dc));
        if (i - m + 1 >= 0) {
          var hh = -Infinity, ll = Infinity, sm = 0, md = 0;
          for (k = 0; k < m; k++) { var v = f[i - k]; if (v > hh) hh = v; if (v < ll) ll = v; sm += v; }
          if (kind === 'stoch') { if (hh > ll) last = (f[i] - ll) / (hh - ll); }
          else { sm /= m; for (k = 0; k < m; k++) md += Math.abs(f[i - k] - sm); md /= m; if (md > 0) last = (f[i] - sm) / (0.015 * md); }
        }
      }
      r[i] = last;
    }
    var s = B09.ss(r, lo);
    for (i = hi + 10; i < n; i++) o[i] = s[i];
    return o;
  },
  /* Cybernetic Analysis 'stochasticize' (v in -1..1, trigger .96*(v[1]+.02)) and 'Fisherize' (Fisher of the 4-3-2-1 smoothed stochastic) */
  stoch: function (x, len, fisher, from) {
    var n = x.length, v1 = arr(n), o = arr(n), t = arr(n), last = 0, i;
    for (i = from + len - 1; i < n; i++) {
      var hh = -Infinity, ll = Infinity;
      for (var k = 0; k < len; k++) { var v = x[i - k]; if (v > hh) hh = v; if (v < ll) ll = v; }
      if (hh > ll) last = (x[i] - ll) / (hh - ll);
      v1[i] = last;
    }
    for (i = from + len + 2; i < n; i++) {
      var v2 = (4 * v1[i] + 3 * v1[i - 1] + 2 * v1[i - 2] + v1[i - 3]) / 10;
      o[i] = fisher ? 0.5 * Math.log((1 + 1.98 * (v2 - 0.5)) / (1 - 1.98 * (v2 - 0.5))) : 2 * (v2 - 0.5);
      if (ok(o[i - 1])) t[i] = fisher ? o[i - 1] : 0.96 * (o[i - 1] + 0.02);
    }
    return { v: o, trig: t };
  },
  cg: function (p, len) {
    var n = p.length, o = arr(n);
    for (var i = len - 1; i < n; i++) { var nu = 0, de = 0; for (var k = 0; k < len; k++) { nu += (k + 1) * p[i - k]; de += p[i - k]; } if (de !== 0) o[i] = (len + 1) / 2 - nu / de; }
    return o;
  },
  /* Ehlers RVI parts: v1 = 1-2-2-1 weighted (c-o)/6, v2 = the same of (h-l), from bar 3 */
  rviv: function (C) {
    var n = C.c.length, a = new Array(n), b = new Array(n);
    for (var i = 0; i < n; i++) {
      if (i < 3) { a[i] = b[i] = 0; continue; }
      a[i] = ((C.c[i] - C.o[i]) + 2 * (C.c[i - 1] - C.o[i - 1]) + 2 * (C.c[i - 2] - C.o[i - 2]) + (C.c[i - 3] - C.o[i - 3])) / 6;
      b[i] = ((C.h[i] - C.l[i]) + 2 * (C.h[i - 1] - C.l[i - 1]) + 2 * (C.h[i - 2] - C.l[i - 2]) + (C.h[i - 3] - C.l[i - 3])) / 6;
    }
    return { a: a, b: b };
  },
  rvi: function (C, len) {
    var V = B09.rviv(C), n = C.c.length, o = arr(n), last = N;
    for (var i = len + 2; i < n; i++) { var nu = 0, de = 0; for (var k = 0; k < len; k++) { nu += V.a[i - k]; de += V.b[i - k]; } if (de !== 0) last = nu / de; o[i] = last; }
    return o;
  },
  /* Hann-weighted average over len bars (weights 1-cos(2πk/(len+1)), k=1 is the current bar) */
  hann: function (x, len) {
    var n = x.length, o = arr(n), w = [], sw = 0, k;
    for (k = 1; k <= len; k++) { w.push(1 - Math.cos(2 * Math.PI * k / (len + 1))); sw += w[k - 1]; }
    for (var i = len - 1; i < n; i++) { var s = 0; for (k = 0; k < len; k++) s += w[k] * x[i - k]; o[i] = s / sw; }
    return o;
  },
  /* Correlation Cycle (TASC Jun 2020): Pearson of the last len closes with a cosine (re) and a negative sine (im) of that period; held when flat */
  ccyc: function (c, len) {
    var n = c.length, re = arr(n), im = arr(n), lr = 0, li = 0, cs = [], sn = [], xs = [];
    for (var k = 0; k < len; k++) { cs.push(Math.cos(2 * Math.PI * k / len)); sn.push(-Math.sin(2 * Math.PI * k / len)); }
    for (var i = len - 1; i < n; i++) {
      for (k = 0; k < len; k++) xs[k] = c[i - k];
      var a = B09.pear(xs, cs, len), b = B09.pear(xs, sn, len);
      if (a === a) lr = a; if (b === b) li = b; re[i] = lr; im[i] = li;
    }
    return { re: re, im: im };
  },
  cross: function (a, b, i) { return ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  from: function (x, s) { var o = arr(x.length); for (var i = Math.max(0, s); i < x.length; i++) o[i] = x[i]; return o; }
};

/* ---------- filters on price ---------- */
X2('ehbw3', { p: { len: 20 }, b: { len: [3, 300] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) {
  var n = C.c.length, x = C.c, o = new Array(n), a = Math.exp(-Math.PI / q.len), b = 2 * a * Math.cos(1.738 * Math.PI / q.len), c = a * a;
  var k2 = b + c, k3 = -(c + b * c), k4 = c * c, k1 = (1 - b + c) * (1 - c) / 8;
  for (var i = 0; i < n; i++) o[i] = i < 3 ? x[i] : k1 * (x[i] + 3 * x[i - 1] + 3 * x[i - 2] + x[i - 3]) + k2 * o[i - 1] + k3 * o[i - 2] + k4 * o[i - 3];
  return { v: B09.from(o, 3) };
});

X2('ehss3', { p: { len: 20 }, b: { len: [3, 300] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var n = C.c.length, x = C.c, o = new Array(n), a = Math.exp(-Math.PI / q.len), b = 2 * a * Math.cos(1.738 * Math.PI / q.len), c = a * a;
  var k2 = b + c, k3 = -(c + b * c), k4 = c * c, k1 = 1 - k2 - k3 - k4;
  for (var i = 0; i < n; i++) o[i] = i < 3 ? x[i] : k1 * x[i] + k2 * o[i - 1] + k3 * o[i - 2] + k4 * o[i - 3];
  return { v: B09.from(o, 3) };
});

X2('ehalag', { p: { len: 20 }, b: { len: [3, 200] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, o = arr(n), df = arr(n), r = arr(n), al = N, l0 = 0, l1 = 0, l2 = 0, l3 = 0, f = N, i, k;
  for (i = 0; i < n; i++) {
    if (i >= 1) df[i] = Math.abs(p[i] - f);
    var flat = true;
    if (i >= q.len) {
      var hh = -Infinity, ll = Infinity;
      for (k = 0; k < q.len; k++) { if (df[i - k] > hh) hh = df[i - k]; if (df[i - k] < ll) ll = df[i - k]; }
      if (hh > ll) { r[i] = (df[i] - ll) / (hh - ll); flat = false; }
    }
    if (!flat && i >= 4 && ok(r[i - 1]) && ok(r[i - 2]) && ok(r[i - 3]) && ok(r[i - 4])) al = B09.med([r[i], r[i - 1], r[i - 2], r[i - 3], r[i - 4]]);
    if (!ok(al)) { l0 = l1 = l2 = l3 = f = p[i]; continue; }
    var n0 = al * p[i] + (1 - al) * l0, n1 = -(1 - al) * n0 + l0 + (1 - al) * l1, n2 = -(1 - al) * n1 + l1 + (1 - al) * l2, n3 = -(1 - al) * n2 + l2 + (1 - al) * l3;
    l0 = n0; l1 = n1; l2 = n2; l3 = n3; f = (l0 + 2 * l1 + 2 * l2 + l3) / 6; o[i] = f;
  }
  return { v: o };
});

X2('ehlead', { p: { ldal1: 0.25, ldal2: 0.33 }, b: { ldal1: [0.01, 1, 1], ldal2: [0.01, 1, 1] }, plots: [['lead', 'line', '#facc15'], ['ema', 'line', '#38bdf8']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, ld = new Array(n), nl = new Array(n), em = new Array(n);
  for (var i = 0; i < n; i++) {
    if (i === 0) { ld[i] = nl[i] = em[i] = p[i]; continue; }
    ld[i] = 2 * p[i] + (q.ldal1 - 2) * p[i - 1] + (1 - q.ldal1) * ld[i - 1];
    nl[i] = q.ldal2 * ld[i] + (1 - q.ldal2) * nl[i - 1];
    em[i] = 0.5 * p[i] + 0.5 * em[i - 1];
  }
  return { lead: B09.from(nl, 5), ema: B09.from(em, 5) };
});

X2('ehpma', { p: {}, plots: [['pred', 'line', '#34d399'], ['trig', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'P+' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'P-' }] }, function (C) {
  var p = B09.hl2(C), n = p.length, w1 = arr(n), w2 = arr(n), pr = arr(n), tg = arr(n), buy = arr(n), sell = arr(n), i, k;
  function w7(x, j) { var s = 0; for (k = 0; k < 7; k++) s += (7 - k) * x[j - k]; return s / 28; }
  for (i = 6; i < n; i++) w1[i] = w7(p, i);
  for (i = 12; i < n; i++) { w2[i] = w7(w1, i); pr[i] = 2 * w1[i] - w2[i]; }
  for (i = 15; i < n; i++) tg[i] = (4 * pr[i] + 3 * pr[i - 1] + 2 * pr[i - 2] + pr[i - 3]) / 10;
  for (i = 16; i < n; i++) { if (B09.cross(pr, tg, i)) buy[i] = 1; else if (B09.cross(tg, pr, i)) sell[i] = 1; }
  return { pred: pr, trig: tg, buy: buy, sell: sell };
});

X2('ehfilt', { p: { len: 15 }, b: { len: [2, 50] }, plots: [['v', 'line', '#fb923c']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, L = q.len, sm = arr(n), d2 = arr(n), o = arr(n), i, k;
  for (i = 3; i < n; i++) sm[i] = (p[i] + 2 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 6;
  for (i = L + 2; i < n; i++) { var s = 0; for (k = 1; k < L; k++) { var d = sm[i] - sm[i - k]; s += d * d; } d2[i] = s; }
  for (i = 2 * L + 1; i < n; i++) {
    var nu = 0, de = 0;
    for (k = 0; k < L; k++) { nu += d2[i - k] * sm[i - k]; de += d2[i - k]; }
    o[i] = de !== 0 ? nu / de : sm[i];
  }
  return { v: o };
});

X2('ehrmf', { p: { lpf: 12 }, b: { lpf: [3, 300] }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var c = C.c, n = c.length, o = arr(n), w = 2 * Math.PI / q.lpf, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w);
  for (var i = 4; i < n; i++) { var m = B09.med(c.slice(i - 4, i + 1)); o[i] = i === 4 ? m : a * m + (1 - a) * o[i - 1]; }
  return { v: o };
});

/* ---------- channels ---------- */
X2('ehuchan', { p: { len: 20, strlen: 20, mult: 1 }, b: { len: [2, 300], strlen: [2, 300], mult: [0.1, 10, 1] }, plots: [['up', 'line', '#34d399'], ['mid', 'line', '#facc15'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q) {
  var n = C.c.length, tr = new Array(n), up = arr(n), lo = arr(n), md = arr(n), i;
  for (i = 0; i < n; i++) tr[i] = i === 0 ? C.h[i] - C.l[i] : Math.max(C.h[i], C.c[i - 1]) - Math.min(C.l[i], C.c[i - 1]);
  var st = B09.us(tr, q.strlen), m = B09.us(C.c, q.len);
  for (i = Math.max(q.len, q.strlen); i < n; i++) { md[i] = m[i]; up[i] = m[i] + q.mult * st[i]; lo[i] = m[i] - q.mult * st[i]; }
  return { up: up, mid: md, lo: lo };
});

X2('ehubands', { p: { len: 20, mult: 1 }, b: { len: [2, 300], mult: [0.1, 10, 1] }, plots: [['up', 'line', '#34d399'], ['mid', 'line', '#c084fc'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(192,132,252,.05)'] }, function (C, q) {
  var c = C.c, n = c.length, m = B09.us(c, q.len), up = arr(n), lo = arr(n), md = arr(n);
  for (var i = q.len; i < n; i++) {
    var s = 0; for (var k = 0; k < q.len; k++) { var d = c[i - k] - m[i - k]; s += d * d; }
    var sd = Math.sqrt(s / q.len); md[i] = m[i]; up[i] = m[i] + q.mult * sd; lo[i] = m[i] - q.mult * sd;
  }
  return { up: up, mid: md, lo: lo };
});

/* ---------- Cybernetic Analysis oscillators ---------- */
X2('ehacyc', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 0.5, 1] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q) {
  var p = B09.hl2(C), n = p.length, X = B09.cyber(p, q.alpha), per = B09.cper(X.cy), s = X.s, ac = new Array(n), o = arr(n), t = arr(n);
  for (var i = 0; i < n; i++) {
    if (i < 2) { ac[i] = 0; continue; }
    if (i < 7) { ac[i] = (p[i] - 2 * p[i - 1] + p[i - 2]) / 4; continue; }
    var a = 2 / (per[i] + 1), k1 = (1 - 0.5 * a) * (1 - 0.5 * a), k2 = 1 - a;
    ac[i] = k1 * (s[i] - 2 * s[i - 1] + s[i - 2]) + 2 * k2 * ac[i - 1] - k2 * k2 * ac[i - 2];
  }
  for (i = 40; i < n; i++) { o[i] = ac[i]; t[i] = ac[i - 1]; }
  return { v: o, trig: t };
});

X2('ehcper', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 0.5, 1] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  return { v: B09.from(B09.cper(B09.cyber(B09.hl2(C), q.alpha).cy), 40) };
});

X2('ehscyc', { pane: true, p: { alpha: 0.07, stoch: 8 }, b: { alpha: [0.01, 1, 1], stoch: [2, 100] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0.8, 0, -0.8], range: [-1, 1] }, function (C, q) {
  return B09.stoch(B09.cyber(B09.hl2(C), q.alpha).cy, q.stoch, false, 7);
});

X2('ehfcyc', { pane: true, p: { alpha: 0.07, stoch: 8 }, b: { alpha: [0.01, 1, 1], stoch: [2, 100] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  return B09.stoch(B09.cyber(B09.hl2(C), q.alpha).cy, q.stoch, true, 7);
});

X2('ehscg', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [2, 100], stoch: [2, 100] }, plots: [['v', 'line', '#a78bfa'], ['trig', 'line', '#fb923c']], levels: [0.8, 0, -0.8], range: [-1, 1] }, function (C, q) {
  return B09.stoch(B09.cg(B09.hl2(C), q.len), q.stoch, false, q.len - 1);
});

X2('ehfcg', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [2, 100], stoch: [2, 100] }, plots: [['v', 'line', '#a78bfa'], ['trig', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  return B09.stoch(B09.cg(B09.hl2(C), q.len), q.stoch, true, q.len - 1);
});

X2('ehsrvi', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [1, 100], stoch: [2, 100] }, plots: [['v', 'line', '#2dd4bf'], ['trig', 'line', '#fb923c']], levels: [0.8, 0, -0.8], range: [-1, 1] }, function (C, q) {
  var r = B09.rvi(C, q.len), s = 0; while (s < r.length && !ok(r[s])) s++;
  return B09.stoch(r, q.stoch, false, s);
});

X2('ehfrvi', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [1, 100], stoch: [2, 100] }, plots: [['v', 'line', '#2dd4bf'], ['trig', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  var r = B09.rvi(C, q.len), s = 0; while (s < r.length && !ok(r[s])) s++;
  return B09.stoch(r, q.stoch, true, s);
});

X2('eharvi', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 0.5, 1] }, plots: [['v', 'line', '#2dd4bf'], ['trig', 'line', '#fb923c']], levels: [0] }, function (C, q) {
  var per = B09.cper(B09.cyber(B09.hl2(C), q.alpha).cy), V = B09.rviv(C), n = C.c.length, o = arr(n), t = arr(n), last = N;
  for (var i = 6; i < n; i++) {
    var m = Math.max(1, Math.floor((4 * per[i] + 3 * per[i - 1] + 2 * per[i - 2] + per[i - 3]) / 20));
    if (i - m + 1 < 3) continue;
    var nu = 0, de = 0; for (var k = 0; k < m; k++) { nu += V.a[i - k]; de += V.b[i - k]; }
    if (de !== 0) last = nu / de;
    if (i >= 40) { o[i] = last; t[i] = o[i - 1]; }
  }
  return { v: o, trig: t };
});

/* ---------- Hilbert transform family (Rocket Science for Traders; TA-Lib HT_*) on the close ---------- */
X2('htdcper', { pane: true, p: {}, plots: [['v', 'line', '#facc15']] }, function (C) {
  return { v: B09.from(B09.ht(C.c, 0).sper, 40) };
});

X2('htdcphase', { pane: true, p: {}, plots: [['v', 'line', '#38bdf8']], levels: [0], range: [-45, 315] }, function (C) {
  return { v: B09.phase(B09.ht(C.c, 0)) };
});

X2('htsine', { pane: true, p: {}, plots: [['sine', 'line', '#38bdf8'], ['lead', 'line', '#fb923c']], levels: [0], range: [-1, 1] }, function (C) {
  var ph = B09.phase(B09.ht(C.c, 0)), n = ph.length, s = arr(n), l = arr(n);
  for (var i = 50; i < n; i++) if (ok(ph[i])) { s[i] = Math.sin(ph[i] * B09.deg); l[i] = Math.sin((ph[i] + 45) * B09.deg); }
  return { sine: s, lead: l };
});

X2('httrend', { pane: true, p: {}, plots: [['v', 'step', '#34d399']], range: [0, 1] }, function (C) {
  var x = C.c, h = B09.ht(x, 0), ph = B09.phase(h), n = x.length, o = arr(n), it1 = 0, it2 = 0, it3 = 0, days = 0, ps = N, pl = N, pp = N;
  for (var i = 50; i < n; i++) {
    var sp = h.sper[i]; if (!ok(ph[i]) || !(sp > 0)) continue;
    var m = Math.floor(sp + 0.5), a = 0; for (var k = 0; k < m; k++) a += x[i - k]; if (m > 0) a /= m;
    var tl = (4 * a + 3 * it1 + 2 * it2 + it3) / 10; it3 = it2; it2 = it1; it1 = a;
    var s = Math.sin(ph[i] * B09.deg), l = Math.sin((ph[i] + 45) * B09.deg), tr = 1;
    if (ok(ps) && ((s > l && ps <= pl) || (s < l && ps >= pl))) { days = 0; tr = 0; }
    days++;
    if (days < 0.5 * sp) tr = 0;
    var d = ph[i] - pp; if (ok(d) && d > 0.67 * 360 / sp && d < 1.5 * 360 / sp) tr = 0;
    if (tl !== 0 && Math.abs((h.sp[i] - tl) / tl) >= 0.015) tr = 1;
    ps = s; pl = l; pp = ph[i];
    if (i >= 53) o[i] = tr;
  }
  return { v: o };
});

X2('htphasor', { pane: true, p: {}, plots: [['inph', 'line', '#38bdf8'], ['quad', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C) {
  var h = B09.ht(C.c, 0);
  return { inph: B09.from(h.i1, 40), quad: B09.from(h.q1, 40) };
});

X2('ehdualdiff', { pane: true, p: {}, plots: [['v', 'line', '#facc15']] }, function (C) {
  return { v: B09.from(B09.ht(B09.hl2(C), 1).sper, 40) };
});

X2('ehphacc', { pane: true, p: {}, plots: [['v', 'line', '#facc15']] }, function (C) {
  return { v: B09.from(B09.ht(B09.hl2(C), 2).sper, 60) };
});

X2('ehsnr', { pane: true, p: {}, plots: [['v', 'line', '#2dd4bf']], levels: [6] }, function (C) {
  var h = B09.ht(B09.hl2(C), 0), n = C.c.length, o = arr(n), rg = 0, s = 0;
  for (var i = 0; i < n; i++) {
    rg = i === 0 ? C.h[0] - C.l[0] : 0.1 * (C.h[i] - C.l[i]) + 0.9 * rg;
    var pw = h.i1[i] * h.i1[i] + h.q1[i] * h.q1[i];
    if (rg > 0 && pw > 0) s = 0.25 * (10 * Math.log(pw / (rg * rg)) / Math.LN10 + 6) + 0.75 * s;
    if (i >= 40) o[i] = s;
  }
  return { v: o };
});

/* ---------- spectral dominant cycle ---------- */
X2('ehacp', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var lo = Math.min(q.tmin, q.tmax - 2), A = B09.acp(C.c, lo, q.tmax);
  return { v: B09.from(A.dc, q.tmax + 10) };
});

X2('ehdft', { pane: true, p: { tmin: 8, tmax: 50, win: 50, hp: 40 }, b: { tmin: [4, 30], tmax: [20, 100], win: [20, 150], hp: [10, 200] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, lo = Math.min(q.tmin, q.tmax - 2), hi = q.tmax, W = q.win, hp = B09.hp1(p, q.hp), cd = new Array(n), o = arr(n), cs = [], sn = [], pw = [], d = N, P, k;
  for (var i = 0; i < n; i++) cd[i] = i < 5 ? 0 : (hp[i] + 2 * hp[i - 1] + 3 * hp[i - 2] + 3 * hp[i - 3] + 2 * hp[i - 4] + hp[i - 5]) / 12;
  for (P = lo; P <= hi; P++) { cs[P] = []; sn[P] = []; for (k = 0; k < W; k++) { cs[P][k] = Math.cos(2 * Math.PI * k / P); sn[P][k] = Math.sin(2 * Math.PI * k / P); } }
  for (i = W + 4; i < n; i++) {
    var mx = 0;
    for (P = lo; P <= hi; P++) { var a = 0, b = 0; for (k = 0; k < W; k++) { a += cd[i - k] * cs[P][k]; b += cd[i - k] * sn[P][k]; } pw[P] = a * a + b * b; if (pw[P] > mx) mx = pw[P]; }
    var nu = 0, de = 0;
    if (mx > 0) for (P = lo; P <= hi; P++) { var db = -10 * Math.log(0.01 / (1 - 0.99 * pw[P] / mx)) / Math.LN10; if (db > 20) db = 20; if (db < 3) { nu += P * (3 - db); de += 3 - db; } }
    if (de !== 0) d = nu / de;
    if (i >= W + 10) o[i] = d;
  }
  return { v: o };
});

/* ---------- cycle and band-pass tools ---------- */
X2('ehvoss', { pane: true, p: { cyc: 20, vpred: 3, bw: 0.25 }, b: { cyc: [4, 200], vpred: [1, 10], bw: [0.05, 0.9, 1] }, plots: [['filt', 'line', '#38bdf8'], ['voss', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, f = new Array(n), v = new Array(n), ord = 3 * q.vpred, f1 = Math.cos(2 * Math.PI / q.cyc), g1 = Math.cos(q.bw * 2 * Math.PI / q.cyc), s1 = 1 / g1 - Math.sqrt(Math.max(0, 1 / (g1 * g1) - 1));
  for (var i = 0; i < n; i++) {
    if (i <= 5) { f[i] = v[i] = 0; continue; }
    f[i] = 0.5 * (1 - s1) * (c[i] - c[i - 2]) + f1 * (1 + s1) * f[i - 1] - s1 * f[i - 2];
    var sc = 0; for (var k = 0; k < ord; k++) { var j = i - (ord - k); sc += ((k + 1) / ord) * (j >= 0 ? v[j] : 0); }
    v[i] = ((3 + ord) / 2) * f[i] - sc;
  }
  return { filt: B09.from(f, 10), voss: B09.from(v, 10) };
});

X2('ehemd', { pane: true, p: { cyc: 20, bw: 0.5, emdfr: 0.1 }, b: { cyc: [4, 200], bw: [0.05, 1, 1], emdfr: [0.01, 1, 1] }, plots: [['mean', 'line', '#facc15'], ['pk', 'line', '#34d399'], ['vl', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q) {
  var p = B09.hl2(C), n = p.length, be = Math.cos(2 * Math.PI / q.cyc), ga = 1 / Math.cos(4 * Math.PI * q.bw / q.cyc), al = ga - Math.sqrt(Math.max(0, ga * ga - 1));
  var bp = new Array(n), pk = new Array(n), vl = new Array(n), mean = arr(n), ap = arr(n), av = arr(n), P = 0, V = 0, m = 2 * q.cyc, i, k;
  for (i = 0; i < n; i++) {
    bp[i] = i < 2 ? 0 : 0.5 * (1 - al) * (p[i] - p[i - 2]) + be * (1 + al) * bp[i - 1] - al * bp[i - 2];
    if (i >= 2) { if (bp[i - 1] > bp[i] && bp[i - 1] > bp[i - 2]) P = bp[i - 1]; if (bp[i - 1] < bp[i] && bp[i - 1] < bp[i - 2]) V = bp[i - 1]; }
    pk[i] = P; vl[i] = V;
  }
  for (i = Math.max(m, 50) - 1; i < n; i++) {
    var s = 0; for (k = 0; k < m; k++) s += bp[i - k]; mean[i] = s / m;
    var a = 0, b = 0; for (k = 0; k < 50; k++) { a += pk[i - k]; b += vl[i - k]; } ap[i] = q.emdfr * a / 50; av[i] = q.emdfr * b / 50;
  }
  return { mean: mean, pk: ap, vl: av };
});

X2('ehtvigor', { pane: true, p: { cyc: 20 }, b: { cyc: [6, 200] }, plots: [['v', 'line', '#34d399']], levels: [1, 0, -1], range: [-2, 2] }, function (C, q) {
  var c = C.c, n = c.length, P = q.cyc, bp = B09.bp(c, P, 0.1), qd = Math.floor(P / 4), o = arr(n);
  for (var i = P + qd - 1; i < n; i++) {
    var pw = 0; for (var k = 0; k < P; k++) pw += bp[i - k] * bp[i - k] + bp[i - k - qd] * bp[i - k - qd];
    var pp = 2 * 1.414 * Math.sqrt(pw / P);
    if (i >= 2 * P && pp > 0) o[i] = B09.cl((c[i] - c[i - P]) / pp, -2, 2);
  }
  return { v: o };
});

X2('ehccyc', { pane: true, p: { cyc: 20 }, b: { cyc: [4, 200] }, plots: [['re', 'line', '#38bdf8'], ['im', 'line', '#fb923c']], levels: [0], range: [-1, 1] }, function (C, q) {
  return B09.ccyc(C.c, q.cyc);
});

X2('ehcangle', { pane: true, p: { cyc: 20 }, b: { cyc: [4, 200] }, plots: [['ang', 'line', '#a78bfa']], levels: [0], range: [-180, 180],
  shapes: [{ key: 'tup', below: true, color: '#34d399', text: 'T+' }, { key: 'tdn', below: false, color: '#ff5a4d', text: 'T-' }] }, function (C, q) {
  var X = B09.ccyc(C.c, q.cyc), n = C.c.length, o = arr(n), up = arr(n), dn = arr(n), a = 0, ps = 0;
  for (var i = q.cyc - 1; i < n; i++) {
    var pa = a, r = X.re[i], m = X.im[i];
    if (m !== 0) { a = 90 + Math.atan(r / m) / B09.deg; if (m > 0) a -= 180; }
    if (pa - a < 270 && a < pa) a = pa;
    var st = Math.abs(a - pa) < 9 ? (a < 0 ? -1 : 1) : 0;
    if (i >= q.cyc) { o[i] = a; if (st === 1 && ps !== 1) up[i] = 1; if (st === -1 && ps !== -1) dn[i] = 1; }
    ps = st;
  }
  return { ang: o, tup: up, tdn: dn };
});

X2('ehtbpf', { pane: true, p: { cyc: 20, bw: 0.1, trlen: 10 }, b: { cyc: [4, 200], bw: [0.05, 0.9, 1], trlen: [3, 100] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, L = q.trlen, l1 = Math.cos(2 * Math.PI / q.cyc), g1 = Math.cos(q.bw * 2 * Math.PI / q.cyc), s1 = 1 / g1 - Math.sqrt(Math.max(0, 1 / (g1 * g1) - 1)), o = arr(n), t = new Array(L + 3);
  for (var i = L + 1; i < n; i++) {
    t[L + 2] = 0; t[L + 1] = 0;
    for (var k = L; k >= 1; k--) t[k] = 0.5 * (1 - s1) * (c[i - k + 1] - c[i - k - 1]) + l1 * (1 + s1) * t[k + 1] - s1 * t[k + 2];
    o[i] = t[1];
  }
  return { v: o };
});

X2('ehfsm', { pane: true, p: { cyc: 20, bw: 0.1 }, b: { cyc: [6, 200], bw: [0.05, 0.5, 1] }, plots: [['wave', 'line', '#38bdf8'], ['roc', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, F = q.cyc, b1 = B09.bp(c, F, q.bw), b2 = B09.bp(c, F / 2, q.bw), b3 = B09.bp(c, F / 3, q.bw), g = F / 6.28, wv = new Array(n), w = arr(n), r = arr(n), last = 0, i, k;
  function qd(b, j) { return j >= 1 ? g * (b[j] - b[j - 1]) : 0; }
  for (i = 0; i < n; i++) {
    if (i >= F - 1) {
      var p1 = 0, p2 = 0, p3 = 0;
      for (k = 0; k < F; k++) { var j = i - k, x1 = qd(b1, j), x2 = qd(b2, j), x3 = qd(b3, j); p1 += b1[j] * b1[j] + x1 * x1; p2 += b2[j] * b2[j] + x2 * x2; p3 += b3[j] * b3[j] + x3 * x3; }
      if (p1 !== 0) last = b1[i] + Math.sqrt(p2 / p1) * b2[i] + Math.sqrt(p3 / p1) * b3[i];
    }
    wv[i] = last;
  }
  for (i = 2 * F; i < n; i++) { w[i] = wv[i]; r[i] = (F / 12.57) * (wv[i] - wv[i - 2]); }
  return { wave: w, roc: r };
});

X2('ehspb', { pane: true, p: { fast: 40, slow: 60, win: 50 }, b: { fast: [5, 300], slow: [5, 300], win: [5, 300] }, plots: [['pb', 'line', '#38bdf8'], ['rp', 'line', 'rgba(156,163,175,.8)'], ['rn', 'line', 'rgba(156,163,175,.8)']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, a1 = 5 / q.fast, a2 = 5 / q.slow, pb = new Array(n), o = arr(n), rp = arr(n), rn = arr(n), i;
  for (i = 0; i < n; i++) pb[i] = i < 2 ? 0 : (a1 - a2) * c[i] + (a2 * (1 - a1) - a1 * (1 - a2)) * c[i - 1] + ((1 - a1) + (1 - a2)) * pb[i - 1] - (1 - a1) * (1 - a2) * pb[i - 2];
  for (i = Math.max(q.win - 1, 20); i < n; i++) {
    var s = 0; for (var k = 0; k < q.win; k++) s += pb[i - k] * pb[i - k];
    var r = Math.sqrt(s / q.win); o[i] = pb[i]; rp[i] = r; rn[i] = -r;
  }
  return { pb: o, rp: rp, rn: rn };
});

X2('ehrevema', { pane: true, p: { alpha: 0.1 }, b: { alpha: [0.01, 0.9, 1] }, plots: [['v', 'line', '#f472b6']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, a = q.alpha, cc = 1 - a, e = 0, pin = [], g = [], o = arr(n), k;
  for (k = 0; k < 8; k++) g.push(Math.pow(cc, Math.pow(2, k)));
  for (var i = 0; i < n; i++) {
    e = i === 0 ? c[0] : a * c[i] + cc * e;
    var x = e;
    for (k = 0; k < 8; k++) { var y = g[k] * x + (i === 0 ? x : pin[k]); pin[k] = x; x = y; }
    if (i >= 20) o[i] = e - a * x;
  }
  return { v: o };
});

/* ---------- oscillators ---------- */
X2('ehmadh', { pane: true, p: { short: 8, cyc: 27 }, b: { short: [2, 100], cyc: [4, 200] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  var lg = Math.floor(q.short + q.cyc / 2), f1 = B09.hann(C.c, q.short), f2 = B09.hann(C.c, lg), n = C.c.length, o = arr(n);
  for (var i = lg - 1; i < n; i++) if (f2[i] !== 0) o[i] = 100 * (f1[i] - f2[i]) / f2[i];
  return { v: o };
});

X2('ehusi', { pane: true, p: { len: 28 }, b: { len: [4, 300] }, plots: [['v', 'line', '#facc15']], levels: [0], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, su = new Array(n), sd = new Array(n), au = new Array(n), ad = new Array(n), o = arr(n), last = N, i;
  for (i = 0; i < n; i++) { var d = i ? c[i] - c[i - 1] : 0; su[i] = d > 0 ? d : 0; sd[i] = d < 0 ? -d : 0; }
  for (i = 0; i < n; i++) { var a = 0, b = 0; for (var k = 0; k < 4; k++) if (i - k >= 0) { a += su[i - k]; b += sd[i - k]; } au[i] = a / 4; ad[i] = b / 4; }
  var U = B09.us(au, q.len), D = B09.us(ad, q.len);
  for (i = 0; i < n; i++) { if (U[i] > 0 && D[i] > 0) last = (U[i] - D[i]) / (U[i] + D[i]); if (i >= q.len) o[i] = last; }
  return { v: o };
});

X2('eharsi', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#38bdf8']], levels: [0.7, 0.5, 0.3], range: [0, 1] }, function (C, q) {
  return { v: B09.adapt(C.c, Math.min(q.tmin, q.tmax - 2), q.tmax, 'rsi') };
});

X2('ehastoch', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#a78bfa']], levels: [0.8, 0.5, 0.2], range: [0, 1] }, function (C, q) {
  return { v: B09.adapt(C.c, Math.min(q.tmin, q.tmax - 2), q.tmax, 'stoch') };
});

X2('ehacci', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#2dd4bf']], levels: [100, 0, -100] }, function (C, q) {
  return { v: B09.adapt(C.c, Math.min(q.tmin, q.tmax - 2), q.tmax, 'cci') };
});

X2('ehrmo', { pane: true, p: { lpf: 12, hp: 30 }, b: { lpf: [3, 300], hp: [4, 500] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, rm = arr(n), o = arr(n), w = 2 * Math.PI / q.lpf, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w);
  var w2 = 0.707 * 2 * Math.PI / q.hp, a2 = (Math.cos(w2) + Math.sin(w2) - 1) / Math.cos(w2), k1 = (1 - a2 / 2) * (1 - a2 / 2), k2 = 1 - a2, r = new Array(n), i;
  for (i = 4; i < n; i++) { var m = B09.med(c.slice(i - 4, i + 1)); rm[i] = i === 4 ? m : a * m + (1 - a) * rm[i - 1]; }
  for (i = 0; i < n; i++) r[i] = i < 6 ? 0 : k1 * (rm[i] - 2 * rm[i - 1] + rm[i - 2]) + 2 * k2 * r[i - 1] - k2 * k2 * r[i - 2];
  return { v: B09.from(r, 10) };
});

X2('ehnet', { pane: true, p: { rsi: 14, netlen: 14 }, b: { rsi: [2, 100], netlen: [2, 60] }, plots: [['rsi', 'line', 'rgba(156,163,175,.8)'], ['net', 'line', '#facc15']], levels: [0], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, R = arr(n), net = arr(n), last = 0, N2 = q.netlen, de = 0.5 * N2 * (N2 - 1), i, k;
  for (i = q.rsi; i < n; i++) {
    var cu = 0, cd = 0; for (k = 0; k < q.rsi; k++) { var d = c[i - k] - c[i - k - 1]; if (d > 0) cu += d; else if (d < 0) cd -= d; }
    if (cu + cd !== 0) last = (cu - cd) / (cu + cd); R[i] = last;
  }
  for (i = q.rsi + N2 - 1; i < n; i++) {
    var nu = 0;
    for (var a = 2; a <= N2; a++) for (var b = 1; b < a; b++) { var d2 = R[i - a + 1] - R[i - b + 1]; nu -= d2 > 0 ? 1 : d2 < 0 ? -1 : 0; }
    net[i] = nu / de;
  }
  return { rsi: R, net: net };
});

X2('rocketrsi', { pane: true, p: { rsi: 10, ss: 10 }, b: { rsi: [2, 100], ss: [2, 100] }, plots: [['v', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  var c = C.c, n = c.length, L = q.rsi, mo = new Array(n), o = arr(n), last = 0, i;
  for (i = 0; i < n; i++) mo[i] = i >= L - 1 ? c[i] - c[i - L + 1] : 0;
  var f = B09.ss(mo, q.ss);
  for (i = L; i < n; i++) {
    var cu = 0, cd = 0; for (var k = 0; k < L; k++) { var d = f[i - k] - f[i - k - 1]; if (d > 0) cu += d; else if (d < 0) cd -= d; }
    if (cu + cd !== 0) last = B09.cl((cu - cd) / (cu + cd), -0.999, 0.999);
    if (i >= 2 * L + q.ss) o[i] = 0.5 * Math.log((1 + last) / (1 - last));
  }
  return { v: o };
});

X2('ehrsih', { pane: true, p: { len: 14 }, b: { len: [2, 100] }, plots: [['v', 'line', '#38bdf8']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, L = q.len, o = arr(n), w = [], last = 0;
  for (var k = 1; k <= L; k++) w.push(1 - Math.cos(2 * Math.PI * k / (L + 1)));
  for (var i = L; i < n; i++) {
    var cu = 0, cd = 0; for (k = 1; k <= L; k++) { var d = c[i - k + 1] - c[i - k]; if (d > 0) cu += w[k - 1] * d; else if (d < 0) cd -= w[k - 1] * d; }
    if (cu + cd !== 0) last = (cu - cd) / (cu + cd); o[i] = last;
  }
  return { v: o };
});

X2('ehelegant', { pane: true, p: { ss: 20 }, b: { ss: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, dv = new Array(n), fi = new Array(n), i;
  for (i = 0; i < n; i++) { dv[i] = i >= 2 ? c[i] - c[i - 2] : 0; fi[i] = 0; }
  for (i = 51; i < n; i++) { var s = 0; for (var k = 0; k < 50; k++) s += dv[i - k] * dv[i - k]; var r = Math.sqrt(s / 50); if (r > 0) fi[i] = Math.tanh(dv[i] / r); }
  return { v: B09.from(B09.ss(fi, q.ss), 55) };
});

X2('ehfdso', { pane: true, p: { len: 40 }, b: { len: [4, 300] }, plots: [['v', 'line', '#2dd4bf']], levels: [2, 0, -2] }, function (C, q) {
  var c = C.c, n = c.length, z = new Array(n), o = arr(n), last = N, i;
  for (i = 0; i < n; i++) z[i] = i >= 2 ? c[i] - c[i - 2] : 0;
  var f = B09.ss(z, 0.5 * q.len);
  for (i = q.len - 1; i < n; i++) {
    var s = 0; for (var k = 0; k < q.len; k++) s += f[i - k] * f[i - k];
    var r = Math.sqrt(s / q.len);
    if (r > 0) { var x = f[i] / r; if (Math.abs(x) < 2) last = 0.5 * Math.log((1 + x / 2) / (1 - x / 2)); }
    if (i >= q.len + 2) o[i] = last;
  }
  return { v: o };
});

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

/* batch 11: volume and money flow; each written from its author's published method (no code copied) */
var B11 = {
  ncdf: function (x) {                       /* standard normal CDF, Hart's double-precision rational approximation */
    var a = Math.abs(x), c;
    if (a > 37) c = 0;
    else {
      var e = Math.exp(-a * a / 2), b;
      if (a < 7.07106781186547) {
        b = 3.52624965998911e-02 * a + 0.700383064443688; b = b * a + 6.37396220353165; b = b * a + 33.912866078383; b = b * a + 112.079291497871; b = b * a + 221.213596169931; b = b * a + 220.206867912376;
        c = e * b;
        b = 8.83883476483184e-02 * a + 1.75566716318264; b = b * a + 16.064177579207; b = b * a + 86.7807322029461; b = b * a + 296.564248779674; b = b * a + 637.333633378831; b = b * a + 793.826512519948; b = b * a + 440.413735824752;
        c = c / b;
      } else { b = a + 0.65; b = a + 4 / b; b = a + 3 / b; b = a + 2 / b; b = a + 1 / b; c = e / b / 2.506628274631; }
    }
    return x > 0 ? 1 - c : c;
  },
  ols: function (x, y, i, n) {               /* slope of y on x (with intercept) over the n bars ending at i; NaN if a value is missing or x is flat */
    if (i < n - 1) return N; var mx = 0, my = 0, k;
    for (k = i - n + 1; k <= i; k++) { if (!ok(x[k]) || !ok(y[k])) return N; mx += x[k]; my += y[k]; }
    mx /= n; my /= n; var vx = 0, cv = 0, sq = 0;
    for (k = i - n + 1; k <= i; k++) { var a = x[k] - mx; vx += a * a; cv += a * (y[k] - my); sq += x[k] * x[k]; }
    return vx > 1e-12 * Math.max(1e-300, sq) ? cv / vx : N;
  },
  tick: function (c) {                       /* tick rule: sign of the close change, the previous sign when unchanged (0 before the first change) */
    var n = c.length, b = arr(n), s = 0;
    for (var i = 1; i < n; i++) { var d = c[i] - c[i - 1]; if (d > 0) s = 1; else if (d < 0) s = -1; b[i] = s; }
    return b;
  },
  mean: function (x, n) {                    /* mean of the defined values among the last n bars (NaN before bar n-1 or when none is defined) */
    var o = arr(x.length);
    for (var i = n - 1; i < x.length; i++) { var s = 0, c = 0; for (var k = i - n + 1; k <= i; k++) if (ok(x[k])) { s += x[k]; c++; } if (c) o[i] = s / c; }
    return o;
  }
};

/* Demand Index (James Sibbet), in the widely used TradeStation formulation */
X2('dmdidx', { pane: true, p: { len: 10 }, b: { len: [2, 200] }, plots: [['v', 'line', '#38bdf8']], levels: [0], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, wc = arr(n), rg = arr(n), bp = arr(n), sp = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) wc[i] = C.h[i] + C.l[i] + 2 * C.c[i];
  for (i = 1; i < n; i++) rg[i] = Math.max(C.h[i], C.h[i - 1]) - Math.min(C.l[i], C.l[i - 1]);
  var ar = L.sma(rg, q.len), va = L.sma(C.v, q.len);
  for (i = 1; i < n; i++) {
    if (!ok(ar[i]) || !ok(va[i]) || ar[i] <= 0 || va[i] <= 0) continue;
    var mn = Math.min(wc[i], wc[i - 1]); if (!(mn > 0)) continue;
    var r = (wc[i] - wc[i - 1]) / mn, vr = C.v[i] / va[i], k = Math.min(88, 3 * wc[i] / ar[i] * Math.abs(r)), pr = vr / Math.exp(k);
    if (r > 0) { bp[i] = vr; sp[i] = pr; } else { bp[i] = pr; sp[i] = vr; }
  }
  var B = L.ema(bp, q.len), S = L.ema(sp, q.len);
  for (i = 0; i < n; i++) if (ok(B[i]) && ok(S[i])) o[i] = S[i] > B[i] ? 100 * (B[i] / S[i] - 1) : B[i] > 0 ? 100 * (1 - S[i] / B[i]) : 0;
  return { v: o };
});

/* Better Volume (an approximation of Barry Taylor's emini-watch rules, whose exact code is not public) */
X2('betvol', { pane: true, sparse: true, p: { len: 20 }, b: { len: [2, 200] }, fmt: 'vol',
  plots: [['v', 'hist', ''], ['ma', 'line', 'rgba(148,163,184,.8)'], ['cc', 'dots', '#e879f9'], ['cu', 'dots', '#ef4444'], ['cd', 'dots', '#f8fafc'], ['ch', 'dots', '#22c55e'], ['lo', 'dots', '#facc15']] }, function (C, q, L) {
  var n = C.c.length, vr = arr(n), vd = arr(n), cc = arr(n), cu = arr(n), cd = arr(n), ch = arr(n), lo = arr(n), i, k;
  for (i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; vr[i] = C.v[i] * r; if (r > 0) vd[i] = C.v[i] / r; }
  for (i = q.len - 1; i < n; i++) {
    var hv = -Infinity, hd = -Infinity, lv = Infinity;
    for (k = i - q.len + 1; k <= i; k++) { if (vr[k] > hv) hv = vr[k]; if (ok(vd[k]) && vd[k] > hd) hd = vd[k]; if (C.v[k] < lv) lv = C.v[k]; }
    var up = C.c[i] > C.o[i] || (C.c[i] === C.o[i] && i > 0 && C.c[i] >= C.c[i - 1]), v = C.v[i];
    var clx = vr[i] > 0 && vr[i] >= hv, chu = ok(vd[i]) && vd[i] > 0 && vd[i] >= hd;
    if (clx && chu) cc[i] = v; else if (clx && up) cu[i] = v; else if (clx) cd[i] = v; else if (chu) ch[i] = v; else if (v <= lv) lo[i] = v;
  }
  return { v: C.v.slice(), ma: L.sma(C.v, q.len), cc: cc, cu: cu, cd: cd, ch: ch, lo: lo };
});

/* Up/Down Volume Ratio (Investor's Business Daily) */
X2('udvr', { pane: true, p: { len: 50 }, b: { len: [2, 500] }, plots: [['v', 'line', '#2dd4bf']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) { u[i] = C.c[i] > C.c[i - 1] ? C.v[i] : 0; d[i] = C.c[i] < C.c[i - 1] ? C.v[i] : 0; }
  var su = L.sum(u, q.len), sd = L.sum(d, q.len);
  for (i = 0; i < n; i++) if (ok(su[i]) && ok(sd[i]) && sd[i] > 0) o[i] = su[i] / sd[i];
  return { v: o };
});

/* VSA No Demand / No Supply (Tom Williams, Master the Markets) */
X2('vsand', { p: { len: 20 }, b: { len: [2, 200] }, plots: [],
  shapes: [{ key: 'ns', below: true, color: '#34d399', text: 'NS' }, { key: 'nd', below: false, color: '#ff5a4d', text: 'ND' }] }, function (C, q, L) {
  var n = C.c.length, rg = L.map2(C.h, C.l, function (a, b) { return a - b; }), ar = L.sma(rg, q.len), ma = L.sma(C.c, q.len), nd = arr(n), ns = arr(n);
  for (var i = 2; i < n; i++) {
    if (!ok(ar[i]) || !ok(ma[i]) || !(rg[i] < ar[i]) || !(C.v[i] < C.v[i - 1] && C.v[i] < C.v[i - 2])) continue;
    var cp = C.c[i] - C.l[i], hf = 0.5 * rg[i];
    if (C.c[i] > C.c[i - 1] && cp <= hf && C.c[i] > ma[i]) nd[i] = 1;
    else if (C.c[i] < C.c[i - 1] && cp >= hf && C.c[i] < ma[i]) ns[i] = 1;
  }
  return { nd: nd, ns: ns };
});

/* VSA Stopping Volume / Upthrust (Tom Williams) */
X2('vsasv', { p: { len: 20, mult: 2 }, b: { len: [2, 200], mult: [1, 10, 1] }, plots: [],
  shapes: [{ key: 'sv', below: true, color: '#34d399', text: 'SV' }, { key: 'ut', below: false, color: '#ff5a4d', text: 'UT' }] }, function (C, q, L) {
  var n = C.c.length, va = L.sma(C.v, q.len), ma = L.sma(C.c, q.len), sv = arr(n), ut = arr(n);
  for (var i = q.len; i < n; i++) {
    if (!ok(va[i]) || !ok(ma[i])) continue;
    var r = C.h[i] - C.l[i]; if (!(r > 0)) continue;
    var hh = -Infinity; for (var k = i - q.len; k < i; k++) if (C.h[k] > hh) hh = C.h[k];
    if (C.c[i] < C.c[i - 1] && C.c[i] < ma[i] && C.v[i] > q.mult * va[i] && C.c[i] - C.l[i] >= 0.5 * r) sv[i] = 1;
    if (C.h[i] > hh && C.v[i] > va[i] && C.c[i] - C.l[i] <= r / 3) ut[i] = 1;
  }
  return { sv: sv, ut: ut };
});

/* Wyckoff Effort vs Result: relative volume (effort) against relative spread (result) */
X2('effres', { pane: true, sparse: true, p: { len: 20, mult: 1.5 }, b: { len: [2, 200], mult: [1, 10, 1] },
  plots: [['e', 'line', '#38bdf8'], ['res', 'line', '#fb923c'], ['ab', 'dots', '#ff5a4d'], ['ez', 'dots', '#34d399']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, rg = L.map2(C.h, C.l, function (a, b) { return a - b; }), mv = L.sma(C.v, q.len), mr = L.sma(rg, q.len);
  var e = arr(n), res = arr(n), ab = arr(n), ez = arr(n);
  for (var i = 0; i < n; i++) {
    e[i] = L.dv(C.v[i], mv[i]); res[i] = L.dv(rg[i], mr[i]);
    if (!ok(e[i]) || !ok(res[i])) continue;
    if (e[i] >= q.mult && res[i] < 1) ab[i] = e[i]; else if (res[i] >= q.mult && e[i] < 1) ez[i] = res[i];
  }
  return { e: e, res: res, ab: ab, ez: ez };
});

/* Volume Positive Negative (Markos Katsanos, TASC 2021) */
X2('vpn', { pane: true, p: { len: 30, ma: 30, sm: 3 }, b: { len: [2, 500], ma: [2, 500], sm: [1, 50] }, plots: [['v', 'line', '#22d3ee'], ['ma', 'line', '#fb923c']], levels: [10, 0] }, function (C, q, L) {
  var n = C.c.length, at = L.atr(C.h, C.l, C.c, q.len), mav = L.sma(C.v, q.len), vp = arr(n), vn = arr(n), raw = arr(n), i;
  for (i = 1; i < n; i++) {
    if (!ok(at[i])) continue;
    var mf = (C.h[i] + C.l[i] + C.c[i]) / 3 - (C.h[i - 1] + C.l[i - 1] + C.c[i - 1]) / 3, mc = 0.1 * at[i];
    vp[i] = mf > mc ? C.v[i] : 0; vn[i] = mf < -mc ? C.v[i] : 0;
  }
  var sp = L.sum(vp, q.len), sn = L.sum(vn, q.len);
  for (i = 0; i < n; i++) if (ok(sp[i]) && ok(sn[i]) && ok(mav[i]) && mav[i] > 0) raw[i] = 100 * (sp[i] - sn[i]) / (mav[i] * q.len);
  var v = L.ema(raw, q.sm); return { v: v, ma: L.sma(v, q.ma) };
});

/* Money Flow Oscillator (Vitali Apirine, TASC 2015) */
X2('mfo', { pane: true, p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, mv = arr(n), vv = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) {
    var a = C.h[i] - C.l[i - 1], b = C.h[i - 1] - C.l[i], d = a + b;
    mv[i] = d > 0 ? (a - b) / d * C.v[i] : 0; vv[i] = C.v[i];
  }
  var s1 = L.sum(mv, q.len), s2 = L.sum(vv, q.len);
  for (i = 0; i < n; i++) if (ok(s1[i]) && ok(s2[i]) && s2[i] > 0) o[i] = s1[i] / s2[i];
  return { v: o };
});

/* Price Volume Rank */
X2('pvrank', { pane: true, p: { fast: 5, slow: 10 }, b: { fast: [1, 100], slow: [1, 200] }, plots: [['fast', 'line', '#38bdf8'], ['slow', 'line', '#fb923c']], levels: [2.5], range: [1, 4] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) {
    var dc = C.c[i] - C.c[i - 1], dv = C.v[i] - C.v[i - 1];
    r[i] = dc >= 0 ? (dv >= 0 ? 1 : 2) : (dv < 0 ? 3 : 4);
  }
  return { fast: L.sma(r, q.fast), slow: L.sma(r, q.slow) };
});

/* Heatmap Volume [xdecow]: volume in standard deviations from its long average */
X2('heatvol', { pane: true, sparse: true, p: { len: 610, sdl: 610 }, b: { len: [10, 2000], sdl: [10, 2000] },
  plots: [['z', 'hist', ''], ['xh', 'dots', '#ef4444'], ['hi', 'dots', '#fb923c'], ['md', 'dots', '#facc15'], ['lo', 'dots', '#38bdf8']], levels: [4, 2.5, 1, -0.5] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.v, q.len), s = L.stdev(C.v, q.sdl), z = arr(n), xh = arr(n), hi = arr(n), md = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(m[i]) || !ok(s[i]) || !(s[i] > 0)) continue;
    var x = (C.v[i] - m[i]) / s[i]; z[i] = x;
    if (x > 4) xh[i] = x; else if (x > 2.5) hi[i] = x; else if (x > 1) md[i] = x; else if (x <= -0.5) lo[i] = x;
  }
  return { z: z, xh: xh, hi: hi, md: md, lo: lo };
});

/* Relative Volume at Time (TradingView built-in, cumulative mode) */
X2('rvat', { pane: true, p: { rvatn: 10 }, b: { rvatn: [1, 100] }, plots: [['v', 'hist', '']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), sec = L.barSec(C.t), P = [], cur = null, cum = 0;
  function anchor(t) {
    var d = Math.floor(t / 86400);
    if (sec < 86400) return d * 86400;
    if (sec < 604800) return (d - ((d + 3) % 7 + 7) % 7) * 86400;
    var D = new Date(t * 1000); return Date.UTC(D.getUTCFullYear(), D.getUTCMonth(), 1) / 1000;
  }
  function at(p, off) {                       /* cumulative volume of period p by the time offset off */
    var a = 0, b = p.off.length - 1, r = -1;
    while (a <= b) { var m = (a + b) >> 1; if (p.off[m] <= off) { r = m; a = m + 1; } else b = m - 1; }
    return r < 0 ? 0 : p.cum[r];
  }
  for (var i = 0; i < n; i++) {
    var a0 = anchor(C.t[i]);
    if (!cur || cur.s !== a0) { cur = { s: a0, off: [], cum: [] }; P.push(cur); cum = 0; }
    cum += C.v[i]; var off = C.t[i] - a0; cur.off.push(off); cur.cum.push(cum);
    var k = P.length - 1; if (k < q.rvatn) continue;
    var s = 0; for (var j = k - q.rvatn; j < k; j++) s += at(P[j], off);
    if (s > 0) o[i] = cum / (s / q.rvatn);
  }
  return { v: o };
});

/* Taker Buy/Sell Volume Ratio: Binance's taker-buy volume against taker-sell volume (estimated from the candle where the feed has none) */
X2('tbsr', { pane: true, p: { len: 14, sig: 9 }, b: { len: [1, 500], sig: [1, 100] }, plots: [['v', 'line', '#34d399'], ['sig', 'line', '#fb923c']], levels: [1] }, function (C, q, L, bars) {
  var n = C.c.length, bu = arr(n), se = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) {
    var v = C.v[i], t = bars && bars[i] ? bars[i].tb : null, b;
    if (t != null && isFinite(+t)) b = Math.min(Math.max(+t, 0), v);
    else b = C.h[i] > C.l[i] ? v * (C.c[i] - C.l[i]) / (C.h[i] - C.l[i]) : v / 2;
    bu[i] = b; se[i] = v - b;
  }
  var sb = L.sum(bu, q.len), ss = L.sum(se, q.len);
  for (i = 0; i < n; i++) if (ok(sb[i]) && ok(ss[i]) && ss[i] > 0) o[i] = sb[i] / ss[i];
  return { v: o, sig: L.ema(o, q.sig) };
});

/* Volume RSI: Wilder's RSI computed on volume */
X2('vrsi', { pane: true, p: { len: 14 }, b: { len: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  return { v: L.rsi(C.v, q.len) };
});

/* VPIN with bulk volume classification on time bars (Easley, López de Prado and O'Hara, 2012) */
X2('vpin', { pane: true, p: { len: 50, sdl: 50 }, b: { len: [2, 500], sdl: [2, 500] }, plots: [['v', 'line', '#f472b6']], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, dp = arr(n), im = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) dp[i] = C.c[i] - C.c[i - 1];
  var sd = L.stdev(dp, q.sdl);
  for (i = 1; i < n; i++) { if (!ok(sd[i])) continue; var f = sd[i] > 0 ? B11.ncdf(dp[i] / sd[i]) : 0.5; im[i] = C.v[i] * Math.abs(2 * f - 1); }
  var si = L.sum(im, q.len), sv = L.sum(C.v, q.len);
  for (i = 0; i < n; i++) if (ok(si[i]) && ok(sv[i]) && sv[i] > 0) o[i] = si[i] / sv[i];
  return { v: o };
});

/* Amihud Illiquidity (2002): |return| per unit of traded value, in basis points per million of quote volume */
X2('amihud', { pane: true, p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#fbbf24']] }, function (C, q) {
  var n = C.c.length, x = arr(n);
  for (var i = 1; i < n; i++) { var dvol = C.c[i] * C.v[i]; if (C.c[i - 1] > 0 && dvol > 0) x[i] = 1e10 * Math.abs(C.c[i] / C.c[i - 1] - 1) / dvol; }
  return { v: B11.mean(x, q.len) };
});

/* Kyle's lambda: price change regressed on signed volume (tick rule), shown as the % move of an average bar's one-sided volume */
X2('kylelam', { pane: true, p: { len: 50 }, b: { len: [5, 500] }, plots: [['v', 'line', '#60a5fa']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, b = B11.tick(C.c), dp = arr(n), x = arr(n), mv = L.sma(C.v, q.len), o = arr(n), i;
  for (i = 1; i < n; i++) { dp[i] = C.c[i] - C.c[i - 1]; x[i] = b[i] * C.v[i]; }
  for (i = q.len; i < n; i++) { var s = B11.ols(x, dp, i, q.len); if (ok(s) && ok(mv[i]) && C.c[i] > 0) o[i] = 100 * s * mv[i] / C.c[i]; }
  return { v: o };
});

/* Hasbrouck's lambda: log return regressed on signed square-root traded value, shown per average square-root traded value in % */
X2('hasblam', { pane: true, p: { len: 50 }, b: { len: [5, 500] }, plots: [['v', 'line', '#c084fc']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, b = B11.tick(C.c), r = arr(n), x = arr(n), sq = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) sq[i] = C.c[i] > 0 && C.v[i] > 0 ? Math.sqrt(C.c[i] * C.v[i]) : 0;
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) { r[i] = Math.log(C.c[i] / C.c[i - 1]); x[i] = b[i] * sq[i]; }
  var ms = L.sma(sq, q.len);
  for (i = q.len; i < n; i++) { var s = B11.ols(x, r, i, q.len); if (ok(s) && ok(ms[i])) o[i] = 100 * s * ms[i]; }
  return { v: o };
});

/* Distribution and accumulation days (William O'Neil, IBD) */
X2('distdays', { pane: true, p: { len: 25, pct: 0.2 }, b: { len: [2, 200], pct: [0, 5, 1] }, plots: [['dd', 'step', '#ff5a4d'], ['ad', 'step', '#34d399']], levels: [5] }, function (C, q, L) {
  var n = C.c.length, d = arr(n), a = arr(n), f = q.pct / 100;
  for (var i = 1; i < n; i++) {
    var hv = C.v[i] > C.v[i - 1];
    d[i] = hv && C.c[i] < C.c[i - 1] * (1 - f) ? 1 : 0; a[i] = hv && C.c[i] > C.c[i - 1] * (1 + f) ? 1 : 0;
  }
  return { dd: L.sum(d, q.len), ad: L.sum(a, q.len) };
});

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

/* batch 13: trend-following lines, trailing stops and trend-strength/regime measures; each written from its author's published method (no code copied) */
var B13 = {};
B13.flips = function (dir) {                  /* buy where dir turns +1 from -1, sell where it turns -1 from +1 */
  var n = dir.length, bu = arr(n), se = arr(n), p = 0;
  for (var i = 0; i < n; i++) {
    var d = dir[i]; if (!(d === 1 || d === -1)) continue;
    if (p === -1 && d === 1) bu[i] = 1; else if (p === 1 && d === -1) se[i] = 1;
    p = d;
  }
  return { buy: bu, sell: se };
};
B13.inr = function (v, c) { return ok(v) && v > 0 && v >= c / 3 && v <= c * 3 ? v : N; };   /* projected lines: keep them near price */
B13.igorad = function (c, smax0, smin0, adj) { /* igorad's channel-stop core: trend from a close beyond the previous bar's (ratcheted) channel */
  var n = c.length, dir = arr(n), line = arr(n), pmax = N, pmin = N, pbmax = N, pbmin = N, tr = 0;
  for (var i = 0; i < n; i++) {
    if (!ok(smax0[i]) || !ok(smin0[i])) continue;
    var smax = smax0[i], smin = smin0[i];
    if (ok(pmax)) { if (c[i] > pmax) tr = 1; else if (c[i] < pmin) tr = -1; else if (!tr) tr = c[i] >= (pmax + pmin) / 2 ? 1 : -1; }
    if (tr > 0 && ok(pmin) && smin < pmin) smin = pmin;
    if (tr < 0 && ok(pmax) && smax > pmax) smax = pmax;
    var b = adj(smax, smin), bmax = b[0], bmin = b[1];
    if (tr > 0 && ok(pbmin) && bmin < pbmin) bmin = pbmin;
    if (tr < 0 && ok(pbmax) && bmax > pbmax) bmax = pbmax;
    pmax = smax; pmin = smin; pbmax = bmax; pbmin = bmin;
    if (tr) { dir[i] = tr; line[i] = tr > 0 ? bmin : bmax; }
  }
  return { dir: dir, line: line };
};
B13.out = function (L, dir, line, extra) {    /* up/dn trail plus flip signals */
  var t = L.trail(dir, line), f = B13.flips(dir), o = { up: t.up, dn: t.dn, buy: f.buy, sell: f.sell };
  for (var k in extra || {}) o[k] = extra[k];
  return o;
};
B13.TR = [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']];
B13.BS = [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }];

/* ---------- trailing stops ---------- */
X2('kasedev', { p: { len: 30, fast: 10, slow: 21 }, b: { len: [5, 200] },
  plots: [['w', 'line', 'rgba(156,163,175,.8)'], ['d1', 'line', '#facc15'], ['d2', 'line', '#fb923c'], ['d3', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, r2 = arr(n), i, k;
  for (i = 2; i < n; i++) r2[i] = Math.max(h[i], h[i - 1], c[i - 2]) - Math.min(l[i], l[i - 1], c[i - 2]);
  var av = L.sma(r2, q.len), sd = L.stdev(r2, q.len), fm = L.sma(c, q.fast), sm = L.sma(c, q.slow), K = [0, 1, 2.2, 3.6], o = [arr(n), arr(n), arr(n), arr(n)], pd = 0;
  for (i = 1; i < n; i++) {
    if (!ok(av[i]) || !ok(sd[i]) || !ok(fm[i]) || !ok(sm[i])) continue;
    var d = fm[i] > sm[i] ? 1 : -1;
    for (k = 0; k < 4; k++) {
      var w = av[i] + K[k] * sd[i], v = d > 0 ? Math.max(h[i], h[i - 1]) - w : Math.min(l[i], l[i - 1]) + w, pv = o[k][i - 1];
      if (d === pd && ok(pv)) v = d > 0 ? Math.max(v, pv) : Math.min(v, pv);
      o[k][i] = v;
    }
    pd = d;
  }
  return { w: o[0], d1: o[1], d2: o[2], d3: o[3] };
});

X2('vervatr', { sparse: true, p: { len: 5, mult: 3.5 }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, rg = arr(n), i;
  for (i = 0; i < n; i++) rg[i] = h[i] - l[i];
  var ar = L.sma(rg, q.len), df = arr(n);
  for (i = 1; i < n; i++) {
    if (!ok(ar[i])) continue;
    var hilo = Math.min(rg[i], 1.5 * ar[i]);
    var href = l[i] <= h[i - 1] ? h[i] - c[i - 1] : (h[i] - c[i - 1]) - 0.5 * (l[i] - h[i - 1]);
    var lref = h[i] >= l[i - 1] ? c[i - 1] - l[i] : (c[i - 1] - l[i]) - 0.5 * (l[i - 1] - h[i]);
    df[i] = Math.max(hilo, href, lref);
  }
  var am = L.rma(df, q.len), ts = arr(n), dir = arr(n), pv = N;
  for (i = 1; i < n; i++) {
    if (!ok(am[i])) continue;
    var loss = q.mult * am[i], v;
    if (!ok(pv)) v = c[i] - loss;
    else if (c[i] > pv && c[i - 1] > pv) v = Math.max(pv, c[i] - loss);
    else if (c[i] < pv && c[i - 1] < pv) v = Math.min(pv, c[i] + loss);
    else v = c[i] > pv ? c[i] - loss : c[i] + loss;
    ts[i] = v; dir[i] = c[i] > v ? 1 : -1; pv = v;
  }
  return B13.out(L, dir, ts);
});

X2('guppycbl', { sparse: true, p: { len: 10 }, b: { len: [3, 200] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, dir = arr(n), line = arr(n), d = 0, i, j;
  for (i = q.len - 1; i < n; i++) {
    var mh = i, ml = i;
    for (j = i - q.len + 1; j <= i; j++) { if (h[j] >= h[mh]) mh = j; if (l[j] <= l[ml]) ml = j; }
    var rl = l[mh], cl = 1, rh = h[ml], ch = 1, lo = Math.max(0, mh - 100), lo2 = Math.max(0, ml - 100);
    for (j = mh - 1; j >= lo && cl < 3; j--) if (l[j] < rl) { rl = l[j]; cl++; }
    for (j = ml - 1; j >= lo2 && ch < 3; j--) if (h[j] > rh) { rh = h[j]; ch++; }
    var cbL = cl === 3 ? rl : N, cbS = ch === 3 ? rh : N;
    if (ok(cbS) && c[i] > cbS) d = 1; else if (ok(cbL) && c[i] < cbL) d = -1;
    if (d) { dir[i] = d; line[i] = d > 0 ? cbL : cbS; }
  }
  return B13.out(L, dir, line);
});

X2('bbstop', { sparse: true, p: { len: 20, mult: 2, mrisk: 1 }, b: { mrisk: [0.5, 5, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var b = L.bb(C.c, q.len, q.mult), m = q.mrisk;
  var r = B13.igorad(C.c, b.up, b.lo, function (mx, mn) { var w = 0.5 * (m - 1) * (mx - mn); return [mx + w, mn - w]; });
  return B13.out(L, r.dir, r.line);
});

X2('pcstop', { sparse: true, p: { len: 9, pcrisk: 0.3 }, b: { pcrisk: [0, 0.49, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), n = C.c.length, a = arr(n), b = arr(n), i;
  for (i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) { var d = (hh[i] - ll[i]) * q.pcrisk; a[i] = hh[i] - d; b[i] = ll[i] + d; }
  var r = B13.igorad(C.c, a, b, function (mx, mn) { return [mx, mn]; });
  return B13.out(L, r.dir, r.line);
});

X2('vcstop', { sparse: true, p: { len: 1, atr: 10, mult: 4 }, b: { len: [1, 200] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var ma = L.sma(C.c, q.len), at = L.atr(C.h, C.l, C.c, q.atr), n = C.c.length, a = arr(n), b = arr(n), i;
  for (i = 0; i < n; i++) if (ok(ma[i]) && ok(at[i])) { a[i] = ma[i] + q.mult * at[i]; b[i] = ma[i] - q.mult * at[i]; }
  var r = B13.igorad(C.c, a, b, function (mx, mn) { return [mx, mn]; });
  return B13.out(L, r.dir, r.line);
});

X2('bullbear', { sparse: true, p: { bbrise: 20, bbdrop: 20 }, b: { bbrise: [1, 90, 1], bbdrop: [1, 90, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, ru = q.bbrise / 100, dr = q.bbdrop / 100, dir = arr(n), line = arr(n), st = 0, hi = c[0], lo = c[0], pk = N, tg = N;
  for (var i = 0; i < n; i++) {
    var x = c[i];
    if (st === 0) {
      if (x > hi) hi = x; if (x < lo) lo = x;
      if (x >= lo * (1 + ru)) { st = 1; pk = x; } else if (x <= hi * (1 - dr)) { st = -1; tg = x; }
    } else if (st === 1) {
      if (x > pk) pk = x;
      if (x <= pk * (1 - dr)) { st = -1; tg = x; }
    } else {
      if (x < tg) tg = x;
      if (x >= tg * (1 + ru)) { st = 1; pk = x; }
    }
    if (st) { dir[i] = st; line[i] = st > 0 ? pk * (1 - dr) : tg * (1 + ru); }
  }
  return B13.out(L, dir, line);
});

/* ---------- price-only chart methods drawn on the time chart ---------- */
X2('renkotr', { sparse: true, p: { pct: 2 }, b: { pct: [0.1, 50, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, bx = Math.log(1 + q.pct / 100), x0 = Math.log(C.c[0]), d = 0, top = N, bot = N, dir = arr(n), line = arr(n), E = 1e-9, k;
  for (var i = 0; i < n; i++) {
    var x = Math.log(C.c[i]);
    if (d === 0) {
      if (x >= x0 + bx) { k = Math.floor((x - x0) / bx + E); top = x0 + k * bx; bot = top - bx; d = 1; }
      else if (x <= x0 - bx) { k = Math.floor((x0 - x) / bx + E); bot = x0 - k * bx; top = bot + bx; d = -1; }
    } else if (d === 1) {
      if (x >= top + bx) { k = Math.floor((x - top) / bx + E); top += k * bx; bot = top - bx; }
      else if (x <= bot - bx) { k = Math.floor((bot - x) / bx + E); bot -= k * bx; top = bot + bx; d = -1; }
    } else {
      if (x <= bot - bx) { k = Math.floor((bot - x) / bx + E); bot -= k * bx; top = bot + bx; }
      else if (x >= top + bx) { k = Math.floor((x - top) / bx + E); top += k * bx; bot = top - bx; d = 1; }
    }
    if (d) { dir[i] = d; line[i] = Math.exp(d > 0 ? top : bot); }
  }
  return B13.out(L, dir, line);
});

X2('lbtrend', { sparse: true, p: { lbn: 3 }, b: { lbn: [1, 10] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, ln = [], dir = arr(n), line = arr(n), ref = c[0];
  for (var i = 1; i < n; i++) {
    var x = c[i];
    if (!ln.length) { if (x !== ref) ln.push({ o: ref, c: x }); }
    else {
      var a = ln[ln.length - 1], up = a.c > a.o, k0 = Math.max(0, ln.length - q.lbn), hi = -Infinity, lo = Infinity;
      for (var j = k0; j < ln.length; j++) { hi = Math.max(hi, ln[j].o, ln[j].c); lo = Math.min(lo, ln[j].o, ln[j].c); }
      if (up ? x > a.c : x < a.c) ln.push({ o: a.c, c: x });
      else if (up ? x < lo : x > hi) ln.push({ o: a.o, c: x });
      if (ln.length > 50) ln.shift();
    }
    if (!ln.length) continue;
    var b = ln[ln.length - 1], u = b.c > b.o, s = Math.max(0, ln.length - q.lbn), H = -Infinity, Lo = Infinity;
    for (j = s; j < ln.length; j++) { H = Math.max(H, ln[j].o, ln[j].c); Lo = Math.min(Lo, ln[j].o, ln[j].c); }
    dir[i] = u ? 1 : -1; line[i] = u ? Lo : H;
  }
  return B13.out(L, dir, line);
});

X2('kagitr', { sparse: true, p: { pct: 4 }, b: { pct: [0.2, 50, 1] }, plots: B13.TR.concat([['lv', 'dots', 'rgba(250,204,21,.8)']]), shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, r = q.pct / 100, st = c[0], up = 0, ext = N, yang = false, sh = N, wa = N, dir = arr(n), line = arr(n), lv = arr(n);
  for (var i = 0; i < n; i++) {
    var x = c[i];
    if (!up) { if (Math.abs(x - st) >= st * r && x !== st) { up = x > st ? 1 : -1; ext = x; yang = up > 0; } }
    else if (up > 0) {
      if (x > ext) { ext = x; if (!yang && ok(sh) && ext > sh) yang = true; }
      else if (x <= ext * (1 - r)) { sh = ext; up = -1; ext = x; if (yang && ok(wa) && x < wa) yang = false; }
    } else {
      if (x < ext) { ext = x; if (yang && ok(wa) && ext < wa) yang = false; }
      else if (x >= ext * (1 + r)) { wa = ext; up = 1; ext = x; if (!yang && ok(sh) && x > sh) yang = true; }
    }
    if (!up) continue;
    dir[i] = yang ? 1 : -1; line[i] = ext; lv[i] = yang ? wa : sh;
  }
  return B13.out(L, dir, line, { lv: lv });
});

X2('pnftr', { sparse: true, p: { pct: 1, pnfrev: 3 }, b: { pct: [0.1, 50, 1], pnfrev: [1, 10] }, plots: B13.TR,
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'DT' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'DB' }] }, function (C, q, L) {
  var n = C.c.length, bx = Math.log(1 + q.pct / 100), R = q.pnfrev, E = 1e-9, k0 = Math.round(Math.log(C.c[0]) / bx), col = 0, hi = 0, lo = 0, pxh = N, pol = N, fired = false;
  var dir = arr(n), line = arr(n), bu = arr(n), se = arr(n);
  for (var i = 0; i < n; i++) {
    var x = Math.log(C.c[i]) / bx, u = Math.floor(x + E), dn = Math.ceil(x - E);
    if (!col) {
      if (u >= k0 + 1) { col = 1; lo = k0; hi = u; } else if (dn <= k0 - 1) { col = -1; hi = k0; lo = dn; }
    } else if (col > 0) {
      if (u > hi) hi = u;
      else if (dn <= hi - R) { pxh = hi; col = -1; hi = hi - 1; lo = dn; fired = false; }
    } else {
      if (dn < lo) lo = dn;
      else if (u >= lo + R) { pol = lo; col = 1; lo = lo + 1; hi = u; fired = false; }
    }
    if (!col) continue;
    if (!fired && col > 0 && ok(pxh) && hi > pxh) { bu[i] = 1; fired = true; }
    if (!fired && col < 0 && ok(pol) && lo < pol) { se[i] = 1; fired = true; }
    dir[i] = col; line[i] = Math.exp((col > 0 ? hi - R : lo + R) * bx);
  }
  var t = L.trail(dir, line);
  return { up: t.up, dn: t.dn, buy: bu, sell: se };
});

/* ---------- trend strength and regime ---------- */
X2('trendq', { pane: true, p: { fast: 7, slow: 15, tqtrend: 4, tqnoise: 250, coeff: 2 }, b: { tqnoise: [10, 1000] }, plots: [['v', 'hist', '']], levels: [5, 2, 1, 0, -1, -2, -5] }, function (C, q, L) {
  var n = C.c.length, c = C.c, f = L.ema(c, q.fast), s = L.ema(c, q.slow), cpc = arr(n), pm = N, acc = 0, i;
  for (i = 0; i < n; i++) {
    if (!ok(f[i]) || !ok(s[i])) continue;
    var m = f[i] - s[i];
    if (!ok(pm)) acc = 0; else if ((m >= 0) !== (pm >= 0)) acc = 0; else acc += c[i] - c[i - 1];
    cpc[i] = acc; pm = m;
  }
  var tr = L.ema(cpc, q.tqtrend), d2 = arr(n), o = arr(n);
  for (i = 0; i < n; i++) if (ok(tr[i])) { var dt = cpc[i] - tr[i]; d2[i] = dt * dt; }
  var ns = L.sma(d2, q.tqnoise);
  for (i = 0; i < n; i++) if (ok(ns[i]) && ns[i] > 0) o[i] = tr[i] / (q.coeff * Math.sqrt(ns[i]));
  return { v: o };
});

X2('trendilo', { pane: true, p: { chgbars: 1, len: 50, offset: 0.85, sigma: 6, mult: 1 }, b: { len: [2, 500], chgbars: [1, 50] }, plots: [['v', 'line', '#38bdf8'], ['up', 'line', 'rgba(156,163,175,.7)'], ['lo', 'line', 'rgba(156,163,175,.7)']],
  levels: [0], shapes: [{ key: 'buy', below: true, color: '#34d399', text: '▲' }, { key: 'sell', below: false, color: '#ff5a4d', text: '▼' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, pc = arr(n), i;
  for (i = q.chgbars; i < n; i++) if (c[i] !== 0) pc[i] = (c[i] - c[i - q.chgbars]) / c[i] * 100;
  var av = L.alma(pc, q.len, q.offset, q.sigma), sq = arr(n), up = arr(n), lo = arr(n), dir = arr(n), bu = arr(n), se = arr(n), pd = null;
  for (i = 0; i < n; i++) if (ok(av[i])) sq[i] = av[i] * av[i];
  var ss = L.sum(sq, q.len);
  for (i = 0; i < n; i++) {
    if (!ok(ss[i])) continue;
    var r = q.mult * Math.sqrt(ss[i] / q.len), d = av[i] > r ? 1 : av[i] < -r ? -1 : 0;
    up[i] = r; lo[i] = -r;
    if (pd !== null && d !== pd) { if (d === 1) bu[i] = 1; else if (d === -1) se[i] = 1; }
    pd = d;
  }
  return { v: av, up: up, lo: lo, buy: bu, sell: se };
});

X2('wzones', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0], range: [-1.2, 1.2] }, function (C, q, L) {
  var n = C.c.length, m = L.hl2(C.h, C.l), ao = L.map2(L.sma(m, 5), L.sma(m, 34), function (a, b) { return a - b; }), as = L.sma(ao, 5), o = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(as[i]) || !ok(as[i - 1])) continue;
    var ac = ao[i] - as[i], pa = ao[i - 1] - as[i - 1];
    o[i] = ao[i] > ao[i - 1] && ac > pa ? 1 : ao[i] < ao[i - 1] && ac < pa ? -1 : 0;
  }
  return { v: o };
});

X2('dmiosc', { pane: true, p: { len: 14 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var d = L.adx(C.h, C.l, C.c, q.len, q.len);
  return { v: L.map2(d.pdi, d.mdi, function (a, b) { return a - b; }) };
});

X2('adxbo', { sparse: true, p: { len: 14, smooth: 14, pd: 20, rbadx: 18 }, b: { pd: [2, 300], rbadx: [5, 60] }, plots: [['top', 'line', '#38bdf8'], ['bot', 'line', '#38bdf8']], shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = L.adx(C.h, C.l, c, q.len, q.chgbarsooth).adx, hb = L.back(L.highest(C.h, q.pd), 1), lb = L.back(L.lowest(C.l, q.pd), 1);
  var top = arr(n), bot = arr(n), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(a[i]) || !ok(hb[i])) continue;
    if (a[i] < q.rbadx) { top[i] = hb[i]; bot[i] = lb[i]; }
    if (!ok(a[i - 1]) || !(a[i - 1] < q.rbadx) || !ok(hb[i - 1])) continue;
    if (c[i] > hb[i] && c[i - 1] <= hb[i - 1]) bu[i] = 1;
    if (c[i] < lb[i] && c[i - 1] >= lb[i - 1]) se[i] = 1;
  }
  return { top: top, bot: bot, buy: bu, sell: se };
});

X2('ichiscore', { pane: true, p: { conv: 9, base: 26, span: 52, disp: 26 }, b: { disp: [1, 200] }, plots: [['v', 'hist', '']], levels: [3, 0, -3], range: [-5, 5] }, function (C, q, L) {
  var n = C.c.length, c = C.c, I = L.ichimoku(C.h, C.l, c, q.conv, q.base, q.span), D = q.disp - 1, o = arr(n);
  function sg(x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }
  for (var i = D; i < n; i++) {
    var A = I.spanA[i - D], B = I.spanB[i - D];
    if (!ok(A) || !ok(B) || !ok(I.conv[i]) || !ok(I.base[i]) || !ok(I.spanA[i]) || !ok(I.spanB[i])) continue;
    var s1 = c[i] > Math.max(A, B) ? 1 : c[i] < Math.min(A, B) ? -1 : 0;
    o[i] = s1 + sg(I.conv[i] - I.base[i]) + sg(c[i] - I.base[i]) + sg(c[i] - c[i - D]) + sg(I.spanA[i] - I.spanB[i]);
  }
  return { v: o };
});

X2('weinstein', { pane: true, p: { len: 150, slp: 10, wth: 1 }, b: { len: [10, 500], slp: [1, 100], wth: [0.05, 20, 1] }, plots: [['v', 'step', '#c084fc']], levels: [1, 2, 3, 4], range: [0.5, 4.5] }, function (C, q, L) {
  var n = C.c.length, c = C.c, ma = L.sma(c, q.len), o = arr(n), st = 0;
  for (var i = q.slp; i < n; i++) {
    if (!ok(ma[i]) || !ok(ma[i - q.slp]) || ma[i - q.slp] === 0) continue;
    var s = 100 * (ma[i] / ma[i - q.slp] - 1), up = s > q.wth, dn = s < -q.wth;
    if (up && c[i] > ma[i]) st = 2; else if (dn && c[i] < ma[i]) st = 4; else if (st === 2 || st === 3) st = 3; else st = 1;
    o[i] = st;
  }
  return { v: o };
});

X2('haco', { pane: true, p: { len: 34 }, b: { len: [2, 200] }, plots: [['v', 'step', '#38bdf8']], levels: [0], range: [-1.2, 1.2], shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, o = C.o, h = C.h, l = C.l, c = C.c, hO = arr(n), hC = arr(n), m4 = arr(n), i;
  for (i = 0; i < n; i++) m4[i] = (o[i] + h[i] + l[i] + c[i]) / 4;
  for (i = 0; i < n; i++) {
    hO[i] = i ? (m4[i - 1] + hO[i - 1]) / 2 : (o[0] + c[0]) / 2;
    hC[i] = (m4[i] + hO[i] + Math.max(h[i], hO[i]) + Math.min(l[i], hO[i])) / 4;
  }
  function zl(x) { var t1 = L.tema(x, q.len), t2 = L.tema(t1, q.len); return L.map2(t1, t2, function (a, b) { return 2 * a - b; }); }
  var zd = L.map2(zl(L.hl2(h, l)), zl(hC), function (a, b) { return a - b; });
  var ku = arr(n), kd = arr(n), au = arr(n), ad = arr(n), ut = arr(n), dt = arr(n), v = arr(n), st = 0;
  for (i = 1; i < n; i++) {
    if (!ok(zd[i])) continue;
    var k1u = hC[i] >= hO[i] || hC[i - 1] >= hO[i - 1], k1d = hC[i] < hO[i] || hC[i - 1] < hO[i - 1];
    ku[i] = k1u || zd[i] >= 0 ? 1 : 0; kd[i] = k1d || zd[i] < 0 ? 1 : 0;
    if (!ok(ku[i - 1])) continue;
    au[i] = ku[i] || (ku[i - 1] && c[i] >= o[i]) || c[i] >= c[i - 1] ? 1 : 0;
    ad[i] = kd[i] || (kd[i - 1] && c[i] < o[i]) || c[i] < c[i - 1] ? 1 : 0;
    if (!ok(au[i - 1])) continue;
    var k3u = Math.abs(c[i] - o[i]) < (h[i] - l[i]) * 0.35 && h[i] >= l[i - 1], k3d = Math.abs(c[i] - o[i]) < (h[i] - l[i]) * 0.35 && l[i] <= h[i - 1];
    ut[i] = au[i] || (au[i - 1] && k3u) ? 1 : 0; dt[i] = ad[i] || (ad[i - 1] && k3d) ? 1 : 0;
    if (!ok(ut[i - 1])) continue;
    if (!dt[i] && dt[i - 1] && ut[i]) st = 1; else if (!ut[i] && ut[i - 1] && dt[i]) st = -1;
    if (st) v[i] = st;
  }
  var f = B13.flips(v);
  return { v: v, buy: f.buy, sell: f.sell };
});

X2('tsmom', { pane: true, p: { len: 365, volcom: 60 }, b: { len: [5, 1000], volcom: [2, 500] }, plots: [['v', 'hist', '']], levels: [2, 1, 0, -1, -2], shapes: B13.BS }, function (C, q) {
  var n = C.c.length, c = C.c, a = 1 / (1 + q.volcom), s2 = N, o = arr(n), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) {
    if (!(c[i] > 0) || !(c[i - 1] > 0)) continue;
    var r = Math.log(c[i] / c[i - 1]);
    s2 = ok(s2) ? a * r * r + (1 - a) * s2 : r * r;
    if (i >= q.len && c[i - q.len] > 0 && s2 > 0) o[i] = Math.log(c[i] / c[i - q.len]) / (Math.sqrt(s2) * Math.sqrt(q.len));
    if (ok(o[i]) && ok(o[i - 1])) { if (o[i] > 0 && o[i - 1] <= 0) bu[i] = 1; else if (o[i] < 0 && o[i - 1] >= 0) se[i] = 1; }
  }
  return { v: o, buy: bu, sell: se };
});

/* batch 14: LazyBear's open-source TradingView library; each written from its author's published method (no code copied) */
var B14 = {
  all: function (x, i, n) { if (i < n - 1) return false; for (var k = 0; k < n; k++) if (!ok(x[i - k])) return false; return true; },
  zvwap: function (C, n, L) {                 /* (close − rolling VWAP) / rolling deviation of close around that VWAP */
    var len = C.c.length, pv = arr(len), i;
    for (i = 0; i < len; i++) pv[i] = C.c[i] * C.v[i];
    var spv = L.sum(pv, n), sv = L.sum(C.v, n), m = arr(len), d2 = arr(len), z = arr(len);
    for (i = 0; i < len; i++) if (ok(spv[i]) && ok(sv[i]) && sv[i] > 0) { m[i] = spv[i] / sv[i]; var e = C.c[i] - m[i]; d2[i] = e * e; }
    var sd = L.sma(d2, n);
    for (i = 0; i < len; i++) if (ok(sd[i]) && ok(m[i])) { var s = Math.sqrt(sd[i]); if (s > 1e-10 * Math.max(1, Math.abs(m[i]))) z[i] = (C.c[i] - m[i]) / s; }
    return z;
  },
  ccis: function (x, n) {                     /* Pine cci(src, n) on one series: (x − sma) / (0.015 · mean deviation) */
    var o = arr(x.length);
    for (var i = n - 1; i < x.length; i++) {
      if (!B14.all(x, i, n)) continue; var m = 0, k; for (k = 0; k < n; k++) m += x[i - k]; m /= n;
      var md = 0; for (k = 0; k < n; k++) md += Math.abs(x[i - k] - m); md /= n;
      if (md > 1e-12 * Math.max(1, Math.abs(m))) o[i] = (x[i] - m) / (0.015 * md);
    }
    return o;
  },
  rsiLine: function (C, r, x, sm, L) {        /* Wilson: close shifted by the smoothed RSI distance from a level, in percent */
    var n = C.c.length, d = arr(n), i;
    for (i = 0; i < n; i++) if (ok(r[i])) d[i] = r[i] - x;
    var e = L.ema(d, sm), o = arr(n);
    for (i = 0; i < n; i++) if (ok(e[i])) o[i] = C.c[i] - C.c[i] * e[i] / 100;
    return o;
  }
};

X2('zvwaplb', { pane: true, p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#38bdf8']], levels: [2.5, 0, -2.5] }, function (C, q, L) {
  return { v: B14.zvwap(C, q.len, L) };
});

X2('maczlb', { pane: true, p: { fast: 12, slow: 25, sig: 9, vwzlen: 25, sdl: 25, maczw: 1, macmw: 1 },
  b: { fast: [1, 200], slow: [2, 500], sig: [1, 100], vwzlen: [2, 500], sdl: [2, 500], maczw: [-2, 2, 1], macmw: [0.1, 2, 1] },
  plots: [['hist', 'hist', ''], ['macz', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, z = B14.zvwap(C, q.vwzlen, L), fm = L.sma(C.c, q.fast), sm = L.sma(C.c, q.slow), sd = L.stdev(C.c, q.sdl), t = arr(n), i;
  for (i = 0; i < n; i++) {
    if (!ok(z[i]) || !ok(fm[i]) || !ok(sm[i]) || !ok(sd[i])) continue;
    var den = sd[i] * q.macmw; if (!(Math.abs(den) > 1e-12 * Math.max(1, Math.abs(sm[i])))) continue;
    t[i] = z[i] * q.maczw + (fm[i] - sm[i]) / den;
  }
  var sg = L.sma(t, q.sig), h = arr(n);
  for (i = 0; i < n; i++) if (ok(t[i]) && ok(sg[i])) h[i] = t[i] - sg[i];
  return { hist: h, macz: t, sig: sg };
});

X2('wilsonrpc', { p: { len: 34, sm: 1, hi: 70, lo: 30, wrpnzh: 55, wrpnzl: 45 }, b: { len: [2, 500], sm: [1, 100], hi: [51, 99], lo: [1, 49], wrpnzh: [1, 99], wrpnzl: [1, 99] },
  plots: [['up', 'line', '#ff5a4d'], ['nzu', 'line', 'rgba(156,163,175,.7)'], ['nzl', 'line', 'rgba(156,163,175,.7)'], ['lo', 'line', '#34d399']],
  band: ['nzu', 'nzl', 'rgba(156,163,175,.08)'] }, function (C, q, L) {
  var r = L.rsi(C.c, q.len);
  return { up: B14.rsiLine(C, r, q.hi, q.sm, L), lo: B14.rsiLine(C, r, q.lo, q.sm, L), nzu: B14.rsiLine(C, r, q.wrpnzh, q.sm, L), nzl: B14.rsiLine(C, r, q.wrpnzl, q.sm, L) };
});

X2('rsibandslb', { p: { len: 14, hi: 70, lo: 30 }, b: { len: [2, 250], hi: [51, 99], lo: [1, 49] },
  plots: [['ub', 'line', '#ff5a4d'], ['mid', 'line', 'rgba(156,163,175,.8)'], ['lb', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, up = arr(n), dn = arr(n), i, ep = 2 * q.len - 1;
  for (i = 1; i < n; i++) { up[i] = Math.max(C.c[i] - C.c[i - 1], 0); dn[i] = Math.max(C.c[i - 1] - C.c[i], 0); }
  var auc = L.ema(up, ep), adc = L.ema(dn, ep), ub = arr(n), lb = arr(n), mid = arr(n);
  function band(lv, i) {
    var x = (q.len - 1) * (adc[i] * lv / (100 - lv) - auc[i]);
    return x >= 0 ? C.c[i] + x : C.c[i] + x * (100 - lv) / lv;
  }
  function shown(x, c) { return x > 0.5 * c && x < 2 * c ? x : N; }   /* a band more than half the price away is hidden (it would crush the chart's scale) */
  for (i = 0; i < n; i++) if (ok(auc[i]) && ok(adc[i])) {
    var u = band(q.hi, i), d = band(q.lo, i); ub[i] = shown(u, C.c[i]); lb[i] = shown(d, C.c[i]); if (ok(ub[i]) && ok(lb[i])) mid[i] = (u + d) / 2;
  }
  return { ub: ub, mid: mid, lb: lb };
});

X2('pivdetosc', { pane: true, p: { ma: 200, rsi: 14 }, b: { ma: [2, 500], rsi: [2, 100] }, plots: [['v', 'line', '#c084fc']], levels: [100, 0] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.ma), r = L.rsi(C.c, q.rsi), o = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(r[i])) o[i] = C.c[i] > m[i] ? (r[i] - 35) * 2 : (r[i] - 20) * 2;
  return { v: o };
});

X2('mktdirlb', { pane: true, p: { fast: 13, slow: 55 }, b: { fast: [2, 200], slow: [3, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, f = q.fast, s = q.slow, o = arr(n), cp = arr(n), i;
  if (f === s) return { v: o };
  var sf = L.sum(C.c, f - 1), ss = L.sum(C.c, s - 1);
  for (i = 0; i < n; i++) if (ok(sf[i]) && ok(ss[i])) cp[i] = (f * ss[i] - s * sf[i]) / (s - f);
  for (i = 1; i < n; i++) { var a = (C.c[i] + C.c[i - 1]) / 2; if (ok(cp[i]) && ok(cp[i - 1]) && a > 0) o[i] = 100 * (cp[i - 1] - cp[i]) / a; }
  return { v: o };
});

X2('rangeidlb', { p: {}, breaks: true, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', 'rgba(156,163,175,.8)'], ['dn', 'line', '#34d399']] }, function (C) {
  var n = C.c.length, up = arr(n), dn = arr(n), mid = arr(n);
  for (var i = 0; i < n; i++) {
    var keep = i > 0 && C.c[i] < up[i - 1] && C.c[i] > dn[i - 1];
    up[i] = keep ? up[i - 1] : C.h[i]; dn[i] = keep ? dn[i - 1] : C.l[i]; mid[i] = (up[i] + dn[i]) / 2;
  }
  return { up: up, mid: mid, dn: dn };
});

X2('colvolbars', { pane: true, sparse: true, p: { pd: 10 }, b: { pd: [1, 200] }, plots: [['v', 'hist', ''], ['vu', 'dots', '#facc15']], fmt: 'vol', levels: [0] }, function (C, q) {
  var n = C.c.length, v = arr(n), vu = arr(n), k = q.pd;
  for (var i = k; i < n; i++) {
    var dp = C.c[i] - C.c[i - k], dv = C.v[i] - C.v[i - k];
    v[i] = dp > 0 && dv !== 0 ? C.v[i] : dp < 0 && dv !== 0 ? -C.v[i] : 0;
    if (dp !== 0 && dv > 0) vu[i] = v[i];
  }
  return { v: v, vu: vu };
});

X2('tironelb', { sparse: true, p: { len: 20, tirmode: 1 }, b: { len: [2, 500], tirmode: [1, 2] },
  plots: [['top', 'line', '#ff5a4d'], ['cen', 'line', 'rgba(156,163,175,.8)'], ['bot', 'line', '#34d399'],
    ['eh', 'line', '#ff5a4d'], ['rh', 'line', 'rgba(255,90,77,.6)'], ['am', 'line', 'rgba(156,163,175,.8)'], ['rl', 'line', 'rgba(52,211,153,.6)'], ['el', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), o = {}, i;
  ['top', 'cen', 'bot', 'eh', 'rh', 'am', 'rl', 'el'].forEach(function (k) { o[k] = arr(n); });
  for (i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i])) continue; var r = hh[i] - ll[i];
    if (q.tirmode === 1) { o.top[i] = hh[i] - r / 3; o.cen[i] = ll[i] + r / 2; o.bot[i] = ll[i] + r / 3; }
    else { var a = (hh[i] + ll[i] + C.c[i]) / 3; o.am[i] = a; o.eh[i] = a + r; o.rh[i] = 2 * a - ll[i]; o.rl[i] = 2 * a - hh[i]; o.el[i] = a - r; }
  }
  return o;
});

X2('fireflyosc', { pane: true, p: { len: 10, sm: 3 }, b: { len: [2, 200], sm: [1, 50] }, plots: [['ww', 'line', '#facc15'], ['d', 'line', 'rgba(96,165,250,.8)']], levels: [80, 50, 20] }, function (C, q, L) {
  var n = C.c.length, v2 = arr(n), i;
  for (i = 0; i < n; i++) v2[i] = (C.h[i] + C.l[i] + 2 * C.c[i]) / 4;
  var v3 = L.ema(v2, q.len), v4 = L.stdev(v2, q.len), v5 = arr(n);
  for (i = 0; i < n; i++) if (ok(v3[i]) && ok(v4[i])) v5[i] = (v2[i] - v3[i]) * 100 / (v4[i] === 0 ? 1 : v4[i]);
  var v6 = L.ema(v5, q.sm), e = L.ema(v6, q.len), ww = arr(n);
  for (i = 0; i < n; i++) if (ok(e[i])) ww[i] = (e[i] + 100) / 2 - 4;
  var mm = L.highest(ww, q.sm), lw = L.lowest(ww, q.sm), d = arr(n);
  for (i = 0; i < n; i++) if (ok(ww[i]) && B14.all(ww, i, q.sm)) d[i] = ww[i] > 50 ? mm[i] : lw[i];
  return { ww: ww, d: d };
});

X2('cciobvlb', { pane: true, sparse: true, p: { len: 20 }, b: { len: [2, 500] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], fmt: 'vol' }, function (C, q, L) {
  var n = C.c.length, o = L.obv(C.c, C.v), cc = B14.ccis(C.c, q.len), up = arr(n), dn = arr(n);
  for (var i = 0; i < n; i++) { if (ok(cc[i]) && cc[i] >= 0) up[i] = o[i]; else dn[i] = o[i]; }
  return { up: up, dn: dn };
});

X2('lbrpaint', { p: { len: 16, atr: 9, mult: 2.5 }, b: { len: [2, 500], atr: [1, 200] }, plots: [['b1', 'line', 'rgba(52,211,153,.8)'], ['b2', 'line', 'rgba(255,90,77,.8)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, aa = L.sma(L.atr(C.h, C.l, C.c, q.atr), q.atr), ll = L.lowest(C.l, q.len), hh = L.highest(C.h, q.len);
  var b1 = arr(n), b2 = arr(n), buy = arr(n), sell = arr(n), i, pu = null, pl = null;
  for (i = 0; i < n; i++) {
    if (!ok(aa[i]) || !ok(ll[i]) || !ok(hh[i])) { pu = pl = null; continue; }
    b1[i] = ll[i] + q.mult * aa[i]; b2[i] = hh[i] - q.mult * aa[i];
    var u = C.c[i] > b1[i] && C.c[i] > b2[i], d = C.c[i] < b1[i] && C.c[i] < b2[i];
    if (pu === false && u) buy[i] = 1; if (pl === false && d) sell[i] = 1;
    pu = u; pl = d;
  }
  return { b1: b1, b2: b2, buy: buy, sell: sell };
});

X2('belkhtime', { pane: true, p: {}, plots: [['c', 'line', '#38bdf8'], ['h', 'dots', 'rgba(52,211,153,.6)'], ['l', 'dots', 'rgba(255,90,77,.6)']], levels: [8, 4, 0, -4, -8] }, function (C) {
  var n = C.c.length, c = arr(n), h = arr(n), l = arr(n);
  for (var i = 4; i < n; i++) {
    var m = 0, s = 0; for (var k = 0; k < 5; k++) { m += (C.h[i - k] + C.l[i - k]) / 2; s += C.h[i - k] - C.l[i - k]; }
    m /= 5; s = s / 5 * 0.2;
    if (!(s > 1e-12 * Math.max(1, Math.abs(m)))) continue;
    c[i] = (C.c[i] - m) / s; h[i] = (C.h[i] - m) / s; l[i] = (C.l[i] - m) / s;
  }
  return { c: c, h: h, l: l };
});

X2('fvelb', { pane: true, p: { len: 22, fvecut: 0.3 }, b: { len: [2, 500], fvecut: [0, 5, 1] }, plots: [['v', 'line', '#2dd4bf']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, pm = arr(n), i;
  for (i = 1; i < n; i++) {
    var tp = (C.h[i] + C.l[i] + C.c[i]) / 3, tp1 = (C.h[i - 1] + C.l[i - 1] + C.c[i - 1]) / 3, mf = C.c[i] - (C.h[i] + C.l[i]) / 2 + tp - tp1, cut = q.fvecut * C.c[i] / 100;
    pm[i] = mf > cut ? C.v[i] : mf < -cut ? -C.v[i] : 0;
  }
  var s = L.sum(pm, q.len), sv = L.sum(C.v, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(s[i]) && ok(sv[i]) && sv[i] > 0) o[i] = 100 * s[i] / sv[i];
  return { v: o };
});

/* batch 15: KivancOzbilgic's and everget's open-source TradingView libraries; each written from its author's published method (no code copied) */
var B15 = {
  xo: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  xu: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; },
  /* VAR, the CMO-steered average of the OTT family: alpha = 2/(len+1) scaled by |CMO| of the last 9 changes; seeded with the first value */
  vvar: function (x, len) {
    var n = x.length, o = arr(n), a = 2 / (len + 1), f = -1, prev = N, i, k;
    for (i = 0; i < n; i++) {
      if (!ok(x[i])) continue;
      if (f < 0) { f = i; prev = x[i]; o[i] = prev; continue; }
      var su = 0, sd = 0, cmo = 0, good = i - 9 >= f;
      for (k = 0; good && k < 9; k++) {
        var p = x[i - k], q = x[i - k - 1]; if (!ok(p) || !ok(q)) { good = false; break; }
        var d = p - q; if (Math.abs(d) <= 1e-10 * Math.max(1, Math.abs(p))) continue;
        if (d > 0) su += d; else sd -= d;
      }
      if (good && su + sd > 0) cmo = (su - sd) / (su + sd);
      var w = a * Math.abs(cmo); prev = w * x[i] + (1 - w) * prev; o[i] = prev;
    }
    return o;
  },
  /* OTT: percentage trailing stop of the average (mt) and the OTT line shifted by pct/2 % to the side of the trend */
  ott: function (m, pct) {
    var n = m.length, mt = arr(n), ot = arr(n), pl = N, ps = N, d = 1;
    for (var i = 0; i < n; i++) {
      if (!ok(m[i])) continue;
      var f = m[i] * pct * 0.01, l = m[i] - f, s = m[i] + f, lp = ok(pl) ? pl : l, sp = ok(ps) ? ps : s;
      if (m[i] > lp) l = Math.max(l, lp);
      if (m[i] < sp) s = Math.min(s, sp);
      if (d === -1 && m[i] > sp) d = 1; else if (d === 1 && m[i] < lp) d = -1;
      mt[i] = d === 1 ? l : s; ot[i] = m[i] > mt[i] ? mt[i] * (200 + pct) / 200 : mt[i] * (200 - pct) / 200; pl = l; ps = s;
    }
    return { mt: mt, ott: ot };
  },
  /* raw stochastic of the close (NaN when the range is flat) */
  stk: function (C, len) {
    var n = C.c.length, hh = L.highest(C.h, len), ll = L.lowest(C.l, len), o = arr(n);
    for (var i = 0; i < n; i++) if (ok(hh[i]) && hh[i] > ll[i]) o[i] = 100 * (C.c[i] - ll[i]) / (hh[i] - ll[i]);
    return o;
  },
  /* CCI of one series (close): (x - mean) / (0.015 * mean deviation) */
  cci: function (x, len) {
    var n = x.length, o = arr(n), i, k;
    for (i = len - 1; i < n; i++) {
      var m = 0; for (k = 0; k < len; k++) m += x[i - k]; m /= len;
      var md = 0; for (k = 0; k < len; k++) md += Math.abs(x[i - k] - m); md /= len;
      if (md > 1e-12 * Math.max(1, Math.abs(m))) o[i] = (x[i] - m) / (0.015 * md);
    }
    return o;
  }
};

/* HOTT-LOTT [KivancOzbilgic] (Anil Ozeksi): OTT of the n-bar highest high and lowest low */
X2('hottlott', { p: { len: 2, pct: 0.6, hllen: 10 }, b: { len: [1, 100], pct: [0.05, 20, 1], hllen: [2, 300] }, plots: [['hott', 'line', '#34d399'], ['lott', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, a = B15.ott(B15.vvar(L.highest(C.h, q.hllen), q.len), q.pct).ott, b = B15.ott(B15.vvar(L.lowest(C.l, q.hllen), q.len), q.pct).ott;
  var ho = L.back(a, 2), lo = L.back(b, 2), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) { if (B15.xo(C.h, ho, i)) bu[i] = 1; if (B15.xu(C.l, lo, i)) se[i] = 1; }
  return { hott: ho, lott: lo, buy: bu, sell: se };
});

/* RISOTTO [KivancOzbilgic] (Anil Ozeksi): OTT applied to a long RSI */
X2('risotto', { pane: true, p: { rsi: 100, len: 2, pct: 0.2 }, b: { rsi: [2, 500], len: [1, 100], pct: [0.05, 20, 1] }, plots: [['k', 'line', '#38bdf8'], ['ott', 'line', '#fb923c']], levels: [50],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), x = arr(n), i;
  for (i = 0; i < n; i++) if (ok(r[i])) x[i] = r[i] + 1000;
  var v = B15.vvar(x, q.len), o = L.back(B15.ott(v, q.pct).ott, 2), k = arr(n), ot = arr(n), bu = arr(n), se = arr(n);
  for (i = 0; i < n; i++) { if (ok(v[i])) k[i] = v[i] - 1000; if (ok(o[i])) ot[i] = o[i] - 1000; }
  for (i = 1; i < n; i++) { if (B15.xo(k, ot, i)) bu[i] = 1; if (B15.xu(k, ot, i)) se[i] = 1; }
  return { k: k, ott: ot, buy: bu, sell: se };
});

/* Bull Bear Power Trend [KivancOzbilgic] (Andreas Thalassinos): distance from the n-bar low and high in ATRs */
X2('bbpt', { pane: true, p: { len: 50, atr: 5 }, plots: [['bull', 'hist', ''], ['bear', 'hist', ''], ['trend', 'line', '#facc15']], levels: [2, 0, -2] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), a = L.atr(C.h, C.l, C.c, q.atr), bu = arr(n), be = arr(n), tr = arr(n);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(a[i]) && a[i] > 0) { bu[i] = (C.c[i] - ll[i]) / a[i]; be[i] = -(hh[i] - C.c[i]) / a[i]; tr[i] = bu[i] + be[i]; }
  return { bull: bu, bear: be, trend: tr };
});

/* Fibonacci Zone [KivancOzbilgic]: n-bar high and low with the 23.6 / 38.2 / 61.8 / 76.4 % levels between them */
X2('fibzone', { p: { len: 21 }, b: { len: [2, 500] }, plots: [['hh', 'line', '#34d399'], ['f236', 'line', 'rgba(52,211,153,.6)'], ['f382', 'line', 'rgba(156,163,175,.7)'], ['f618', 'line', 'rgba(156,163,175,.7)'], ['f764', 'line', 'rgba(255,90,77,.6)'], ['ll', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), a = arr(n), b = arr(n), c = arr(n), d = arr(n);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) { var r = hh[i] - ll[i]; a[i] = hh[i] - r * 0.236; b[i] = hh[i] - r * 0.382; c[i] = hh[i] - r * 0.618; d[i] = hh[i] - r * 0.764; }
  return { hh: hh, f236: a, f382: b, f618: c, f764: d, ll: ll };
});

/* TKE [KivancOzbilgic] (Yasar Erdinc): mean of seven oscillators with an EMA */
X2('tke', { pane: true, p: { len: 14, ema: 5 }, b: { len: [2, 300], ema: [1, 100] }, plots: [['tke', 'line', '#38bdf8'], ['ema', 'line', '#fb923c']], levels: [80, 20] }, function (C, q, L) {
  var n = C.c.length, cc = L.cci(C.h, C.l, C.c, q.len), r = L.rsi(C.c, q.len), wr = L.willr(C.h, C.l, C.c, q.len), st = B15.stk(C, q.len);
  var mf = L.mfi(C.h, C.l, C.c, C.v, q.len), uo = L.uo(C.h, C.l, C.c, 7, 14, 28), t = arr(n);
  for (var i = q.len; i < n; i++) {
    var p = C.c[i - q.len]; if (!(p !== 0)) continue;
    var m = 100 * C.c[i] / p, s = uo[i] + mf[i] + m + cc[i] + r[i] + wr[i] + st[i];
    if (ok(s)) t[i] = s / 7;
  }
  return { tke: t, ema: L.ema(t, q.ema) };
});

/* Inverse Fisher Transform COMBO STO+RSI+CCI v2 [KivancOzbilgic]: tanh of WMA-smoothed, rescaled oscillators, averaged */
X2('iftcombo', { pane: true, p: { rsi: 5, stoch: 5, ccilen: 5, wma: 9 }, b: { rsi: [2, 200], stoch: [2, 200], ccilen: [2, 200], wma: [1, 100] }, plots: [['v', 'line', '#c084fc']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), s = B15.stk(C, q.stoch), c = B15.cci(C.c, q.ccilen), a = arr(n), b = arr(n), d = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) { if (ok(r[i])) a[i] = 0.1 * (r[i] - 50); if (ok(s[i])) b[i] = 0.1 * (s[i] - 50); if (ok(c[i])) d[i] = 0.1 * (c[i] / 4); }
  a = L.wma(a, q.wma); b = L.wma(b, q.wma); d = L.wma(d, q.wma);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(d[i])) o[i] = (Math.tanh(a[i]) + Math.tanh(b[i]) + Math.tanh(d[i])) / 3;
  return { v: o };
});

/* Didi Index [everget] (Odir Aguiar): short and long SMA divided by the middle SMA; their cross is the "needle" */
X2('didi', { pane: true, p: { short: 3, mid: 8, long: 20 }, b: { short: [1, 100], mid: [2, 200], long: [2, 500] }, plots: [['s', 'line', '#34d399'], ['l', 'line', '#ff5a4d']], levels: [1],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.c, q.short), m = L.sma(C.c, q.mid), b = L.sma(C.c, q.long), s = arr(n), l = arr(n), bu = arr(n), se = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(m[i]) && m[i] !== 0) { s[i] = a[i] / m[i]; l[i] = b[i] / m[i]; }
  for (i = 1; i < n; i++) { if (B15.xo(s, l, i)) bu[i] = 1; if (B15.xu(s, l, i)) se[i] = 1; }
  return { s: s, l: l, buy: bu, sell: se };
});

/* batch 16: other famous TradingView authors' open-source scripts (alexgrover, LuxAlgo, jdehorty, LonesomeTheBlue, AlgoAlpha, Julien_Eche, loxx); each written from its author's published method (no code copied) */
var B16 = {
  xo: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  xu: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; },
  /* pivot at j = i - n (n bars each side): strictly beyond the left bars, at least equal to the right ones */
  pivH: function (x, i, n) {
    var j = i - n; if (j - n < 0 || !ok(x[j])) return false;
    for (var k = 1; k <= n; k++) { if (!ok(x[j - k]) || !ok(x[j + k]) || !(x[j] > x[j - k]) || !(x[j] >= x[j + k])) return false; }
    return true;
  },
  pivL: function (x, i, n) {
    var j = i - n; if (j - n < 0 || !ok(x[j])) return false;
    for (var k = 1; k <= n; k++) { if (!ok(x[j - k]) || !ok(x[j + k]) || !(x[j] < x[j - k]) || !(x[j] <= x[j + k])) return false; }
    return true;
  },
  /* Pearson correlation of x with the bar index over the last n bars (NaN when x is flat or not all defined) */
  corrT: function (x, n) {
    var o = arr(x.length), mt = (n - 1) / 2;
    for (var i = n - 1; i < x.length; i++) {
      var s = 0, good = true, k;
      for (k = 0; k < n; k++) { var v = x[i - n + 1 + k]; if (!ok(v)) { good = false; break; } s += v; }
      if (!good) continue;
      var m = s / n, sxy = 0, syy = 0, sxx = 0;
      for (k = 0; k < n; k++) { var dy = x[i - n + 1 + k] - m, dx = k - mt; sxy += dx * dy; syy += dy * dy; sxx += dx * dx; }
      if (syy > 1e-24 * Math.max(1, m * m) * n && sxx > 0) o[i] = sxy / Math.sqrt(sxx * syy);
    }
    return o;
  },
  /* TradingView's supertrend logic (src hl2) on a given ATR series a; dir -1 = up-trend */
  stx: function (h, l, c, a, f) {
    var len = c.length, st = arr(len), dir = arr(len), pu = N, pl = N, pst = N;
    for (var i = 0; i < len; i++) {
      if (!ok(a[i])) { pu = N; pl = N; pst = N; continue; }
      var src = (h[i] + l[i]) / 2, ub = src + f * a[i], lb = src - f * a[i], d;
      if (ok(pl)) lb = (lb > pl || c[i - 1] < pl) ? lb : pl;
      if (ok(pu)) ub = (ub < pu || c[i - 1] > pu) ? ub : pu;
      if (i === 0 || !ok(a[i - 1])) d = 1; else if (pst === pu) d = c[i] > ub ? -1 : 1; else d = c[i] < lb ? 1 : -1;
      st[i] = d === -1 ? lb : ub; dir[i] = d; pu = ub; pl = lb; pst = st[i];
    }
    return { line: st, dir: dir };
  },
  /* CCI and MFI of a chosen source (Pine's ta.cci(src, n) / ta.mfi(src, n)) */
  cci: function (x, n) {
    var o = arr(x.length);
    for (var i = n - 1; i < x.length; i++) {
      var m = 0, k; for (k = 0; k < n; k++) m += x[i - k]; m /= n;
      var md = 0; for (k = 0; k < n; k++) md += Math.abs(x[i - k] - m); md /= n;
      if (md > 1e-12 * Math.max(1, Math.abs(m))) o[i] = (x[i] - m) / (0.015 * md);
    }
    return o;
  },
  mfi: function (x, v, n) {
    var o = arr(x.length);
    for (var i = n; i < x.length; i++) {
      var pos = 0, neg = 0;
      for (var k = 0; k < n; k++) { var j = i - k; if (x[j] > x[j - 1]) pos += x[j] * v[j]; else if (x[j] < x[j - 1]) neg += x[j] * v[j]; }
      if (neg !== 0) o[i] = 100 - 100 / (1 + pos / neg); else if (pos !== 0) o[i] = 100;
    }
    return o;
  },
  /* jdehorty's two-pole smoothing filter of WaveTrend 3D (missing history counts as 0) */
  dpf: function (x, lb) {
    var n = x.length, o = arr(n), om = -99 * Math.PI / (70 * lb), al = Math.exp(om), be = -al * al, ga = Math.cos(om) * 2 * al, de = 1 - ga - be;
    for (var i = 0; i < n; i++) {
      if (!ok(x[i])) continue;
      var x1 = i > 0 && ok(x[i - 1]) ? x[i - 1] : 0, f1 = i > 0 && ok(o[i - 1]) ? o[i - 1] : 0, f2 = i > 1 && ok(o[i - 2]) ? o[i - 2] : 0;
      o[i] = 0.5 * de * (x[i] + x1) + ga * f1 + be * f2;
    }
    return o;
  },
  /* percentile with linear interpolation between the sorted values (numpy's default) */
  pct: function (s, p) { var r = p / 100 * (s.length - 1), lo = Math.floor(r), hi = Math.ceil(r); return s[lo] + (s[hi] - s[lo]) * (r - lo); }
};

X2('andean', { pane: true, p: { len: 50, sig: 9 }, b: { len: [2, 500], sig: [1, 200] }, plots: [['bull', 'line', '#34d399'], ['bear', 'line', '#ff5a4d'], ['sig', 'line', '#fb923c']], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, a = 2 / (q.len + 1), bu = arr(n), be = arr(n), mx = arr(n), u1 = N, u2 = N, d1 = N, d2 = N;
  for (var i = 0; i < n; i++) {
    var c = C.c[i], o = C.o[i], c2 = c * c, o2 = o * o;
    if (i === 0) { u1 = c; u2 = c2; d1 = c; d2 = c2; }
    else { u1 = Math.max(c, o, u1 - (u1 - c) * a); u2 = Math.max(c2, o2, u2 - (u2 - c2) * a); d1 = Math.min(c, o, d1 + (c - d1) * a); d2 = Math.min(c2, o2, d2 + (c2 - d2) * a); }
    bu[i] = Math.sqrt(Math.max(0, d2 - d1 * d1)); be[i] = Math.sqrt(Math.max(0, u2 - u1 * u1)); mx[i] = Math.max(bu[i], be[i]);
  }
  return { bull: bu, bear: be, sig: L.ema(mx, q.sig) };
});

X2('ursi', { pane: true, p: { len: 14, sig: 14 }, b: { len: [2, 500], sig: [1, 200] }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, up = L.highest(c, q.len), lo = L.lowest(c, q.len), d = arr(n), ad = arr(n), v = arr(n), i;
  for (i = 1; i < n; i++) {
    var r = up[i] - lo[i];
    d[i] = ok(up[i]) && ok(up[i - 1]) && up[i] > up[i - 1] ? r : ok(lo[i]) && ok(lo[i - 1]) && lo[i] < lo[i - 1] ? -r : c[i] - c[i - 1];
    ad[i] = Math.abs(d[i]);
  }
  var nu = L.rma(d, q.len), de = L.rma(ad, q.len);
  for (i = 0; i < n; i++) if (ok(nu[i]) && ok(de[i]) && de[i] > 0) v[i] = nu[i] / de[i] * 50 + 50;
  return { v: v, sig: L.ema(v, q.sig) };
});

X2('sqzidx', { pane: true, p: { sqconv: 50, len: 20 }, b: { sqconv: [1.5, 1000, 1], len: [3, 500] }, plots: [['v', 'line', '#facc15']], levels: [80, 50, 20], range: [0, 100] }, function (C, q) {
  var n = C.c.length, d = arr(n), mx = N, mn = N, i;
  for (i = 0; i < n; i++) {
    var s = C.c[i];
    if (i === 0) { mx = s; mn = s; } else { mx = Math.max(s, mx - (mx - s) / q.sqconv); mn = Math.min(s, mn + (s - mn) / q.sqconv); }
    if (mx - mn > 0) d[i] = Math.log(mx - mn);
  }
  var r = B16.corrT(d, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(r[i])) o[i] = -50 * r[i] + 50;
  return { v: o };
});

X2('stosclux', { pane: true, p: { len: 10, mult: 2, sm: 72 }, b: { len: [1, 500], mult: [0.1, 20, 1], sm: [1, 500] }, plots: [['hist', 'hist', ''], ['osc', 'line', '#38bdf8'], ['ama', 'line', '#fb923c']], levels: [50, 0, -50], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, q.len), osc = arr(n), am = arr(n), df = arr(n), up = N, lo = N, t = 0, ama = N;
  for (var i = 0; i < n; i++) {
    if (!ok(at[i])) continue;
    var hl = (C.h[i] + C.l[i]) / 2, u = hl + at[i] * q.mult, d = hl - at[i] * q.mult;
    if (!ok(up)) { up = u; lo = d; }
    else { t = c[i] > up ? 1 : c[i] < lo ? 0 : t; up = c[i - 1] < up ? Math.min(u, up) : u; lo = c[i - 1] > lo ? Math.max(d, lo) : d; }
    var spt = t ? lo : up, w = up - lo, o = w !== 0 ? Math.max(-1, Math.min(1, (c[i] - spt) / w)) : 0;
    ama = ok(ama) ? ama + o * o / q.len * (o - ama) : o;
    osc[i] = 100 * o; am[i] = 100 * ama; df[i] = osc[i] - am[i];
  }
  return { osc: osc, ama: am, hist: L.ema(df, q.sm) };
});

X2('rangedet', { sparse: true, breaks: true, p: { len: 20, mult: 1, atr: 500 }, b: { len: [2, 500], mult: [0.1, 20, 1], atr: [1, 2000] }, plots: [['top', 'line', '#38bdf8'], ['mid', 'line', 'rgba(156,163,175,.7)'], ['bot', 'line', '#38bdf8']],
  band: ['top', 'bot', 'rgba(56,189,248,.07)'], shapes: [{ key: 'up', below: true, color: '#34d399', text: 'R+' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'R-' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, q.atr), ma = L.sma(c, q.len), top = arr(n), bot = arr(n), mid = arr(n), up = arr(n), dn = arr(n);
  var tp = N, bt = N, t = 0, os = 0, pc = -1, i, k;
  for (i = 0; i < n; i++) {
    var cnt = -1;
    if (ok(at[i]) && ok(ma[i]) && i >= q.len - 1) {
      var w = at[i] * q.mult; cnt = 0;
      for (k = 0; k < q.len; k++) if (Math.abs(c[i - k] - ma[i]) > w) cnt++;
      if (cnt === 0 && pc !== 0) {
        if (ok(tp) && i - q.len <= t) { tp = Math.max(ma[i] + w, tp); bt = Math.min(ma[i] - w, bt); }
        else { tp = ma[i] + w; bt = ma[i] - w; os = 0; }
        t = i;
      } else if (cnt === 0) t = i;
    }
    pc = cnt;
    if (!ok(tp)) continue;
    if (c[i] > tp && os !== 1) { os = 1; up[i] = 1; } else if (c[i] < bt && os !== -1) { os = -1; dn[i] = 1; }
    top[i] = tp; bot[i] = bt; mid[i] = (tp + bt) / 2;
  }
  return { top: top, mid: mid, bot: bot, up: up, dn: dn };
});

X2('stai', { sparse: true, p: { len: 10, stmin: 1, stmax: 5, ststep: 0.5, perfa: 10, stclus: 2 }, b: { len: [1, 500], stmin: [0.1, 20, 1], stmax: [0.1, 20, 1], ststep: [0.1, 5, 1], perfa: [2, 500], stclus: [0, 2] },
  plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ama', 'line', 'rgba(250,204,21,.7)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, at = L.atr(h, l, c, q.len), i, k, it;
  var lo = Math.min(q.stmin, q.stmax), hi = Math.max(q.stmin, q.stmax), K = Math.min(50, Math.floor((hi - lo) / q.ststep + 1e-9) + 1);
  var F = [], U = [], D = [], T = [], O = [], P = [];
  for (k = 0; k < K; k++) { F.push(lo + k * q.ststep); U.push(N); D.push(N); T.push(0); O.push(N); P.push(0); }
  var ab = 2 / (q.perfa + 1), ach = arr(n), ts = arr(n), dir = arr(n), am = arr(n), buy = arr(n), sell = arr(n), fu = N, fd = N, fos = 0, ama = N;
  for (i = 1; i < n; i++) ach[i] = Math.abs(c[i] - c[i - 1]);
  var den = L.ema(ach, q.perfa);
  for (i = 0; i < n; i++) {
    if (!ok(at[i])) continue;
    var hl = (h[i] + l[i]) / 2;
    for (k = 0; k < K; k++) {
      var up = hl + at[i] * F[k], dn = hl - at[i] * F[k];
      if (!ok(U[k])) { U[k] = up; D[k] = dn; O[k] = up; continue; }
      T[k] = c[i] > U[k] ? 1 : c[i] < D[k] ? 0 : T[k];
      U[k] = c[i - 1] < U[k] ? Math.min(up, U[k]) : up;
      D[k] = c[i - 1] > D[k] ? Math.max(dn, D[k]) : dn;
      var sg = c[i - 1] > O[k] ? 1 : c[i - 1] < O[k] ? -1 : 0;
      P[k] += ab * ((c[i] - c[i - 1]) * sg - P[k]);
      O[k] = T[k] === 1 ? D[k] : U[k];
    }
    /* k-means of the factors' performances into 3 clusters, started at the 25th/50th/75th percentiles */
    var srt = P.slice().sort(function (x, y) { return x - y; }), cen = [B16.pct(srt, 25), B16.pct(srt, 50), B16.pct(srt, 75)], mem;
    for (it = 0; it < 1000; it++) {
      mem = [[], [], []];
      for (k = 0; k < K; k++) { var bj = 0, bd = Math.abs(P[k] - cen[0]); for (var j = 1; j < 3; j++) { var dd = Math.abs(P[k] - cen[j]); if (dd < bd) { bd = dd; bj = j; } } mem[bj].push(k); }
      var nc = cen.slice(), same = true;
      for (j = 0; j < 3; j++) if (mem[j].length) { var s = 0; for (k = 0; k < mem[j].length; k++) s += P[mem[j][k]]; nc[j] = s / mem[j].length; if (nc[j] !== cen[j]) same = false; }
      cen = nc; if (same) break;
    }
    var cl = q.stclus; while (cl > 0 && !mem[cl].length) cl--; if (!mem[cl].length) cl = mem[1].length ? 1 : 2;
    var sf = 0, sp = 0; for (k = 0; k < mem[cl].length; k++) { sf += F[mem[cl][k]]; sp += P[mem[cl][k]]; }
    var tf = sf / mem[cl].length, pidx = ok(den[i]) && den[i] > 0 ? Math.min(1, Math.max(sp / mem[cl].length, 0) / den[i]) : 0;
    var u2 = hl + at[i] * tf, d2 = hl - at[i] * tf;
    if (!ok(fu)) { fu = u2; fd = d2; } else { fu = c[i - 1] < fu ? Math.min(u2, fu) : u2; fd = c[i - 1] > fd ? Math.max(d2, fd) : d2; }
    var pos = fos;
    fos = c[i] > fu ? 1 : c[i] < fd ? 0 : fos;
    ts[i] = fos ? fd : fu; dir[i] = fos ? 1 : -1;
    ama = ok(ama) ? ama + pidx * (ts[i] - ama) : ts[i]; am[i] = ama;
    if (fos === 1 && pos === 0 && ok(ts[i - 1])) buy[i] = 1; else if (fos === 0 && pos === 1) sell[i] = 1;
  }
  var tr = L.trail(dir, ts);
  return { up: tr.up, dn: tr.dn, ama: am, buy: buy, sell: sell };
});

X2('rsiml', { pane: true, p: { tmin: 10, tmax: 20, lo: 30, hi: 70 }, b: { tmin: [1, 200], tmax: [1, 200], lo: [1, 99], hi: [1, 99] }, plots: [['v', 'line', '#38bdf8'], ['ub', 'line', '#ff5a4d'], ['lb', 'line', '#34d399']], levels: [70, 50, 30], range: [0, 100] }, function (C, q) {
  var n = C.c.length, a0 = Math.min(q.tmin, q.tmax), a1 = Math.max(q.tmin, q.tmax), M = a1 - a0 + 1, nu = [], de = [], v = arr(n), ub = arr(n), lb = arr(n), bm = N, sm = N, i, k;
  for (k = 0; k < M; k++) { nu.push(0); de.push(0); }
  for (i = 0; i < n; i++) {
    var d = i > 0 ? C.c[i] - C.c[i - 1] : 0, s = 0, ob = 0, os = 0, good = true;
    for (k = 0; k < M; k++) {
      var al = 1 / (a0 + k); nu[k] = al * d + (1 - al) * nu[k]; de[k] = al * Math.abs(d) + (1 - al) * de[k];
      if (!(de[k] > 0)) { good = false; continue; }
      var r = 50 * nu[k] / de[k] + 50; s += r; if (r > q.hi) ob++; if (r < q.lo) os++;
    }
    if (!good) { bm = N; sm = N; continue; }
    var av = s / M;
    bm = ok(bm) ? bm + ob / M * (av - bm) : av; sm = ok(sm) ? sm + os / M * (av - sm) : av;
    v[i] = av; ub[i] = bm; lb[i] = sm;
  }
  return { v: v, ub: ub, lb: lb };
});

X2('bbbo', { pane: true, p: { len: 14, mult: 1 }, b: { len: [2, 500], mult: [0.1, 20, 1] }, plots: [['bull', 'line', '#34d399'], ['bear', 'line', '#ff5a4d']], levels: [50], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, sd = L.stdev(c, q.len), e = L.ema(c, q.len), bu = arr(n), be = arr(n), i, k;
  for (i = 0; i < n; i++) {
    var b1 = 0, b2 = 0, r1 = 0, r2 = 0, good = i >= q.len - 1;
    for (k = 0; good && k < q.len; k++) {
      var j = i - k; if (!ok(sd[j]) || !ok(e[j])) { good = false; break; }
      var u = e[j] + sd[j] * q.mult, w = e[j] - sd[j] * q.mult;
      b1 += Math.max(c[j] - u, 0); b2 += Math.abs(c[j] - u); r1 += Math.max(w - c[j], 0); r2 += Math.abs(w - c[j]);
    }
    if (!good) continue;
    if (b2 > 0) bu[i] = 100 * b1 / b2; if (r2 > 0) be[i] = 100 * r1 / r2;
  }
  return { bull: bu, bear: be };
});

X2('wt3d', { pane: true, p: { len: 20, wtqm: 50, wtff: 0.75, wtfn: 1, wtfs: 1.75 }, b: { len: [2, 500], wtqm: [2, 1000], wtff: [0.05, 10, 1], wtfn: [0.05, 10, 1], wtfs: [0.05, 10, 1] },
  plots: [['fast', 'line', '#22d3ee'], ['norm', 'line', '#facc15'], ['slow', 'line', '#c084fc']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, c = C.c, d = arr(n), d2 = arr(n), th = arr(n), i;
  for (i = 2; i < n; i++) { d[i] = c[i] - c[i - 2]; d2[i] = d[i] * d[i]; }
  var sq = L.sum(d2, q.wtqm);
  for (i = 0; i < n; i++) if (ok(sq[i]) && sq[i] > 0) { var x = d[i] / Math.sqrt(sq[i] / q.wtqm); th[i] = -1 + 2 / (1 + Math.exp(-2 * x)); }
  return { fast: B16.dpf(th, q.len * q.wtff), norm: B16.dpf(th, q.len * q.wtfn), slow: B16.dpf(th, q.len * q.wtfs) };
});

X2('bofind', { p: { n: 5, kback: 200, pct: 3, botests: 2 }, b: { n: [1, 50], kback: [10, 1000], pct: [0.1, 100, 1], botests: [1, 20] }, plots: [],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'BO' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'BD' }] }, function (C, q) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, o = C.o, P = q.n, buy = arr(n), sell = arr(n), hv = [], hp = [], lv = [], lp = [], i, x;
  for (i = 0; i < n; i++) {
    var ll = Math.max(Math.min(i, 300), 1), H = -Infinity, Lw = Infinity;
    for (x = i - ll + 1; x <= i; x++) { if (h[x] > H) H = h[x]; if (l[x] < Lw) Lw = l[x]; }
    var cw = (H - Lw) * q.pct / 100;
    if (B16.pivH(h, i, P)) { hv.unshift(h[i - P]); hp.unshift(i - P); }
    if (B16.pivL(l, i, P)) { lv.unshift(l[i - P]); lp.unshift(i - P); }
    while (hp.length && i - hp[hp.length - 1] > q.kback) { hp.pop(); hv.pop(); }
    while (lp.length && i - lp[lp.length - 1] > q.kback) { lp.pop(); lv.pop(); }
    if (i < P) continue;
    var hg = -Infinity, lw = Infinity; for (x = i - P; x < i; x++) { if (h[x] > hg) hg = h[x]; if (l[x] < lw) lw = l[x]; }
    if (hv.length >= q.botests && c[i] > o[i] && c[i] > hg) {
      var bm = hv[0], xx = 0, num = 0;
      for (x = 0; x < hv.length; x++) { if (hv[x] >= c[i]) break; xx = x; bm = Math.max(bm, hv[x]); }
      if (xx >= q.botests && o[i] <= bm) {
        for (x = 0; x <= xx; x++) if (hv[x] <= bm && hv[x] >= bm - cw) num++;
        if (num >= q.botests && hg < bm) buy[i] = 1;
      }
    }
    if (lv.length >= q.botests && c[i] < o[i] && c[i] < lw) {
      var bn = lv[0], yy = 0, nm = 0;
      for (x = 0; x < lv.length; x++) { if (lv[x] <= c[i]) break; yy = x; bn = Math.min(bn, lv[x]); }
      if (yy >= q.botests && o[i] >= bn) {
        for (x = 0; x <= yy; x++) if (lv[x] >= bn && lv[x] <= bn + cw) nm++;
        if (nm >= q.botests && lw > bn) sell[i] = 1;
      }
    }
  }
  return { buy: buy, sell: sell };
});

X2('divmany', { p: { n: 5, kback: 100, maxpiv: 10 }, b: { n: [1, 50], kback: [10, 500], maxpiv: [1, 50] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, v = C.v, P = q.n, i, x, y, k, md = L.macd(c, 12, 26, 9), st = L.stoch(C.h, C.l, c, 14, 3, 1).k, mo = arr(n);
  for (i = 10; i < n; i++) mo[i] = c[i] - c[i - 10];
  var vw = L.map2(L.vwma(c, v, 12), L.vwma(c, v, 26), function (a, b) { return a - b; });
  var S = [md.macd, md.hist, L.rsi(c, 14), st, B16.cci(c, 10), mo, L.obv(c, v), vw, L.cmf(C.h, C.l, c, v, 21), B16.mfi(c, v, 14)];
  var lpos = [], lval = [], hpos = [], hval = [], bull = arr(n), bear = arr(n), pb = 0, pr = 0;
  function div(s, i, pos, val, pos2) {
    var cf = pos2 ? (s[i] > s[i - 1] || c[i] > c[i - 1]) : (s[i] < s[i - 1] || c[i] < c[i - 1]);
    if (!ok(s[i]) || !ok(s[i - 1]) || !cf) return false;
    for (var x = 0; x < pos.length; x++) {
      var len = i - pos[x]; if (len > q.kback) break;
      if (len <= 5 || !ok(s[pos[x]])) continue;
      var cond = pos2 ? (s[i - 1] > s[pos[x]] && c[i - 1] < val[x]) : (s[i - 1] < s[pos[x]] && c[i - 1] > val[x]);
      if (!cond) continue;
      var s1 = (s[i - 1] - s[pos[x]]) / (len - 1), v1 = s[i - 1] - s1, s2 = (c[i - 1] - c[pos[x]]) / (len - 1), v2 = c[i - 1] - s2, okk = true;
      for (var y = 2; y <= len - 1; y++) {
        var a = s[i - y], b = c[i - y];
        if (!ok(a) || (pos2 ? (a < v1 || b < v2) : (a > v1 || b > v2))) { okk = false; break; }
        v1 -= s1; v2 -= s2;
      }
      if (okk) return true;
    }
    return false;
  }
  for (i = 0; i < n; i++) {
    if (B16.pivL(c, i, P)) { lpos.unshift(i - P); lval.unshift(c[i - P]); if (lpos.length > q.maxpiv) { lpos.pop(); lval.pop(); } }
    if (B16.pivH(c, i, P)) { hpos.unshift(i - P); hval.unshift(c[i - P]); if (hpos.length > q.maxpiv) { hpos.pop(); hval.pop(); } }
    var nb = 0, nr = 0;
    if (i > 0) for (k = 0; k < S.length; k++) { if (div(S[k], i, lpos, lval, true)) nb++; if (div(S[k], i, hpos, hval, false)) nr++; }
    if (nb > 0 && pb === 0) bull[i] = 1; if (nr > 0 && pr === 0) bear[i] = 1;
    pb = nb; pr = nr;
  }
  return { bull: bull, bear: bear };
});

X2('mlast', { sparse: true, p: { len: 10, mult: 3, mltrain: 100 }, b: { len: [1, 500], mult: [0.1, 20, 1], mltrain: [10, 1000] },
  plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, T = q.mltrain, at = L.atr(C.h, C.l, C.c, q.len), ac = arr(n), i, k, j, it;
  for (i = T - 1; i < n; i++) {
    var hi = -Infinity, lo = Infinity, good = true;
    for (k = 0; k < T; k++) { var v = at[i - k]; if (!ok(v)) { good = false; break; } if (v > hi) hi = v; if (v < lo) lo = v; }
    if (!good) continue;
    var cen = [lo + (hi - lo) * 0.75, lo + (hi - lo) * 0.5, lo + (hi - lo) * 0.25];
    for (it = 0; it < 100; it++) {
      var s = [0, 0, 0], m = [0, 0, 0];
      for (k = 0; k < T; k++) {
        var x = at[i - k], e0 = Math.abs(x - cen[0]), e1 = Math.abs(x - cen[1]), e2 = Math.abs(x - cen[2]);
        if (e0 < e1 && e0 < e2) { s[0] += x; m[0]++; } else if (e1 < e0 && e1 < e2) { s[1] += x; m[1]++; } else if (e2 < e0 && e2 < e1) { s[2] += x; m[2]++; }
      }
      var nc = cen.slice(), same = true;
      for (j = 0; j < 3; j++) { if (m[j]) nc[j] = s[j] / m[j]; if (nc[j] !== cen[j]) same = false; }
      cen = nc; if (same) break;
    }
    var bj = 0, bd = Math.abs(at[i] - cen[0]);
    for (j = 1; j < 3; j++) { var dd = Math.abs(at[i] - cen[j]); if (dd < bd) { bd = dd; bj = j; } }
    ac[i] = cen[bj];
  }
  var r = B16.stx(C.h, C.l, C.c, ac, q.mult), dir = arr(n), buy = arr(n), sell = arr(n);
  for (i = 0; i < n; i++) if (ok(r.dir[i])) {
    dir[i] = -r.dir[i];
    if (i > 0 && ok(r.dir[i - 1])) { if (r.dir[i] === -1 && r.dir[i - 1] === 1) buy[i] = 1; else if (r.dir[i] === 1 && r.dir[i - 1] === -1) sell[i] = 1; }
  }
  var tr = L.trail(dir, r.line);
  return { up: tr.up, dn: tr.dn, buy: buy, sell: sell };
});

X2('zlts', { sparse: true, p: { len: 70, mult: 1.2 }, b: { len: [2, 500], mult: [0.1, 20, 1] },
  plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ub', 'line', 'rgba(255,90,77,.45)'], ['lb', 'line', 'rgba(52,211,153,.45)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }, { key: 'ebuy', below: true, color: 'rgba(52,211,153,.6)', text: '+' }, { key: 'esell', below: false, color: 'rgba(255,90,77,.6)', text: '-' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, lag = Math.floor((q.len - 1) / 2), x = arr(n), i;
  for (i = lag; i < n; i++) x[i] = 2 * c[i] - c[i - lag];
  var zl = L.ema(x, q.len), vh = L.highest(L.atr(C.h, C.l, c, q.len), q.len * 3), U = arr(n), D = arr(n), tr = arr(n), ub = arr(n), lb = arr(n), dir = arr(n);
  var buy = arr(n), sell = arr(n), eb = arr(n), es = arr(n), t = 0, pt = 0;
  for (i = 0; i < n; i++) if (ok(zl[i]) && ok(vh[i])) { U[i] = zl[i] + vh[i] * q.mult; D[i] = zl[i] - vh[i] * q.mult; }
  for (i = 0; i < n; i++) {
    pt = t;
    if (B16.xo(c, U, i)) t = 1;
    if (B16.xu(c, D, i)) t = -1;
    tr[i] = t;
    if (!ok(zl[i])) continue;
    dir[i] = t > 0 ? 1 : -1;
    if (t === -1 && ok(U[i])) ub[i] = U[i]; if (t === 1 && ok(D[i])) lb[i] = D[i];
    if (t > 0 && pt <= 0) buy[i] = 1; else if (t < 0 && pt >= 0) sell[i] = 1;
    if (B16.xo(c, zl, i) && t === 1 && pt === 1) eb[i] = 1; if (B16.xu(c, zl, i) && t === -1 && pt === -1) es[i] = 1;
  }
  var w = L.trail(dir, zl);
  return { up: w.up, dn: w.dn, ub: ub, lb: lb, buy: buy, sell: sell, ebuy: eb, esell: es };
});

X2('atfind', { p: { mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q) {
  var n = C.c.length, y = arr(n), up = arr(n), mid = arr(n), lo = arr(n), i, k, p;
  for (i = 0; i < n; i++) if (C.c[i] > 0) y[i] = Math.log(C.c[i]);
  for (i = 19; i < n; i++) {
    var best = -1, bf = N, bs = N;
    for (p = 20; p <= 200 && p <= i + 1; p += 10) {
      var sy = 0, good = true;
      for (k = 0; k < p; k++) { var v = y[i - p + 1 + k]; if (!ok(v)) { good = false; break; } sy += v; }
      if (!good) continue;
      var my = sy / p, mx = (p - 1) / 2, sxx = 0, sxy = 0, syy = 0;
      for (k = 0; k < p; k++) { var dx = k - mx, dy = y[i - p + 1 + k] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
      var r = syy > 0 ? Math.abs(sxy) / Math.sqrt(sxx * syy) : 0;
      if (r > best) { best = r; var b = sxy / sxx; bf = my + b * mx; bs = Math.sqrt(Math.max(0, syy - b * sxy) / (p - 1)); }
    }
    if (best < 0) continue;
    mid[i] = Math.exp(bf); up[i] = Math.exp(bf + q.mult * bs); lo[i] = Math.exp(bf - q.mult * bs);
  }
  return { up: up, mid: mid, lo: lo };
});

X2('stdgauss', { sparse: true, p: { len: 25, poles: 4, sdl: 10, mult: 1 }, b: { len: [2, 500], poles: [1, 9], sdl: [2, 500], mult: [0, 20, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, N2 = q.poles, w = 2 * Math.PI / q.len, b = (1 - Math.cos(w)) / (Math.pow(1.414, 2 / N2) - 1), a = -b + Math.sqrt(b * b + 2 * b);
  var g = arr(n), cf = [], i, r, f = 1, an = Math.pow(a, N2);
  for (r = 1; r <= N2; r++) { f = f * (N2 - r + 1) / r; cf.push(f * Math.pow(1 - a, r)); }
  for (i = 0; i < n; i++) {
    var s = an * C.c[i], sg = 1;
    for (r = 1; r <= N2; r++) { s += sg * cf[r - 1] * (i - r >= 0 ? g[i - r] : 0); sg = -sg; }
    g[i] = s;
  }
  var sd = L.stdev(g, q.sdl), o = arr(n), dir = arr(n), pv = N;
  for (i = 0; i < n; i++) {
    var th = ok(sd[i]) ? q.mult * sd[i] : N, pp = ok(pv) ? pv : 0;
    pv = ok(th) && Math.abs(g[i] - pp) < th ? pp : g[i]; o[i] = pv;
    dir[i] = i > 0 && o[i] < o[i - 1] ? -1 : i > 0 && o[i] > o[i - 1] ? 1 : (i > 0 && ok(dir[i - 1]) ? dir[i - 1] : 1);
  }
  for (i = 0; i < Math.min(n, 2 * q.len); i++) o[i] = N;
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});

/* batch 17: levels and market structure; each written from its author's published method (no code copied) */
var B17 = {
  /* UTC period keys: D day, W week (Monday start), M month, Q quarter, Y year */
  key: function (t, per) {
    if (per === 'D') return Math.floor(t / 86400);
    if (per === 'W') return Math.floor((Math.floor(t / 86400) + 3) / 7);
    var d = new Date(t * 1000), y = d.getUTCFullYear(), m = d.getUTCMonth();
    return per === 'M' ? y * 12 + m : per === 'Q' ? y * 4 + Math.floor(m / 3) : y;
  },
  /* the automatic pivot period of TradingView: <=15m day, other intraday week, daily month, longer year */
  auto: function (t) { var s = L.barSec(t); return s < 86400 ? (s <= 900 ? 'D' : 'W') : s < 7 * 86400 ? 'M' : 'Y'; },
  /* open, high, low and close of the previous completed period, on every bar of the running one */
  prev: function (C, per) {
    var n = C.c.length, o = { o: arr(n), h: arr(n), l: arr(n), c: arr(n) }, cur = null, O = N, H = N, Lo = N, Cl = N, po = N, ph = N, pl = N, pc = N;
    for (var i = 0; i < n; i++) {
      var k = B17.key(C.t[i], per);
      if (k !== cur) { if (cur !== null) { po = O; ph = H; pl = Lo; pc = Cl; } cur = k; O = C.o[i]; H = C.h[i]; Lo = C.l[i]; }
      else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
      Cl = C.c[i]; o.o[i] = po; o.h[i] = ph; o.l[i] = pl; o.c[i] = pc;
    }
    return o;
  },
  phl: function (C, per) {
    var p = B17.prev(C, per), n = C.c.length, m = arr(n);
    for (var i = 0; i < n; i++) if (ok(p.h[i])) m[i] = (p.h[i] + p.l[i]) / 2;
    return { h: p.h, l: p.l, m: m };
  },
  /* TradingView-style pivots: strictly beyond the left bars, at least as extreme as the right bars */
  pvH: function (x, j, a, b) { if (j < a || j + b >= x.length) return false; for (var k = 1; k <= a; k++) if (!(x[j] > x[j - k])) return false; for (k = 1; k <= b; k++) if (!(x[j] >= x[j + k])) return false; return true; },
  pvL: function (x, j, a, b) { if (j < a || j + b >= x.length) return false; for (var k = 1; k <= a; k++) if (!(x[j] < x[j - k])) return false; for (k = 1; k <= b; k++) if (!(x[j] <= x[j + k])) return false; return true; },
  /* pivots confirmed at each bar (len bars after the pivot): high first, then low */
  pivs: function (C, len) {
    var n = C.c.length, ev = new Array(n);
    for (var i = 0; i < n; i++) {
      var j = i - len, e = null;
      if (j >= len) {
        if (B17.pvH(C.h, j, len, len)) (e = e || []).push({ t: 1, j: j, v: C.h[j] });
        if (B17.pvL(C.l, j, len, len)) (e = e || []).push({ t: -1, j: j, v: C.l[j] });
      }
      ev[i] = e;
    }
    return ev;
  },
  /* alternating swing list: a pivot of the same kind as the last one replaces it only when more extreme */
  zz: function (C, len, cb) {
    var ev = B17.pivs(C, len), z = [], n = C.c.length;
    for (var i = 0; i < n; i++) {
      var ch = false;
      if (ev[i]) for (var k = 0; k < ev[i].length; k++) {
        var p = ev[i][k], ls = z[z.length - 1];
        if (ls && ls.t === p.t) { if (p.t > 0 ? p.v > ls.v : p.v < ls.v) { z[z.length - 1] = p; ch = true; } }
        else { z.push(p); ch = true; }
      }
      cb(i, z, ch);
    }
  },
  /* sloped lines are drawn only while they stay within a third and three times the close */
  g: function (x, c) { return ok(x) && x >= c / 3 && x <= 3 * c ? x : N; },
  /* New York offset from UTC in seconds (US daylight time: second Sunday of March 07:00 UTC to first Sunday of November 06:00 UTC) */
  dst: {},
  ny: function (t) {
    var y = new Date(t * 1000).getUTCFullYear(), r = B17.dst[y];
    if (!r) {
      var m = new Date(Date.UTC(y, 2, 1)).getUTCDay(), v = new Date(Date.UTC(y, 10, 1)).getUTCDay();
      r = B17.dst[y] = [Date.UTC(y, 2, 1 + (7 - m) % 7 + 7, 7) / 1000, Date.UTC(y, 10, 1 + (7 - v) % 7, 6) / 1000];
    }
    return t >= r[0] && t < r[1] ? -14400 : -18000;
  },
  /* high and low of time windows of the (local) day: running inside the window, then held until the next one starts */
  sess: function (C, shift, Z) {
    var n = C.c.length, o = [], i, z;
    for (z = 0; z < Z.length; z++) o.push({ h: arr(n), l: arr(n), d: null, H: N, Lo: N });
    if (L.barSec(C.t) > 3600) return o;
    for (i = 0; i < n; i++) {
      var s = C.t[i] + (shift ? shift(C.t[i]) : 0), day = Math.floor(s / 86400), tod = s - day * 86400;
      for (z = 0; z < Z.length; z++) {
        var S = o[z];
        if (tod >= Z[z][0] * 3600 && tod < Z[z][1] * 3600) {
          if (S.d !== day) { S.d = day; S.H = C.h[i]; S.Lo = C.l[i]; }
          else { if (C.h[i] > S.H) S.H = C.h[i]; if (C.l[i] < S.Lo) S.Lo = C.l[i]; }
        }
        S.h[i] = S.H; S.l[i] = S.Lo;
      }
    }
    return o;
  },
  /* the latest zone of each side that is still in the list: [d > 0 top, bottom, d < 0 top, bottom] */
  last: function (Z, o, i, k1, k2, k3, k4) {
    var b = null, s = null;
    for (var k = Z.length - 1; k >= 0 && (!b || !s); k--) { if (Z[k].d > 0) { if (!b) b = Z[k]; } else if (!s) s = Z[k]; }
    if (b) { o[k1][i] = b.top; o[k2][i] = b.bot; }
    if (s) { o[k3][i] = s.top; o[k4][i] = s.bot; }
  },
  zo: function (n) { return { bt: arr(n), bb: arr(n), st: arr(n), sb: arr(n), bu: arr(n), be: arr(n) }; },
  /* volume at price of a set of bars: each bar's volume spread evenly over its range; POC = middle of the fullest row */
  poc: function (C, idx, rows) {
    var lo = Infinity, hi = -Infinity, T = 0, k, b;
    for (k = 0; k < idx.length; k++) { var i = idx[k]; if (C.l[i] < lo) lo = C.l[i]; if (C.h[i] > hi) hi = C.h[i]; T += C.v[i]; }
    if (!(T > 0)) return N;
    if (hi === lo) return lo;
    var bs = (hi - lo) / rows, vol = new Array(rows);
    for (b = 0; b < rows; b++) vol[b] = 0;
    for (k = 0; k < idx.length; k++) {
      var j = idx[k], h = C.h[j], l = C.l[j], v = C.v[j];
      if (h === l) { vol[Math.min(rows - 1, Math.floor((l - lo) / bs))] += v; continue; }
      var b0 = Math.min(rows - 1, Math.floor((l - lo) / bs)), b1 = Math.min(rows - 1, Math.floor((h - lo) / bs));
      for (b = b0; b <= b1; b++) { var ov = Math.min(h, lo + (b + 1) * bs) - Math.max(l, lo + b * bs); if (ov > 0) vol[b] += v * ov / (h - l); }
    }
    var best = 0; for (b = 1; b < rows; b++) if (vol[b] > vol[best]) best = b;
    return lo + (best + 0.5) * bs;
  }
};

var B17C = { r: '#ff5a4d', g: '#34d399', a: '#f59e0b', b: '#38bdf8', p: '#c084fc', y: '#facc15', o: '#fb923c' };

/* ---------- period levels ---------- */
X2('pmhl', { p: {}, breaks: true, plots: [['h', 'step', B17C.r], ['m', 'step', 'rgba(245,158,11,.7)'], ['l', 'step', B17C.g]] }, function (C) { return B17.phl(C, 'M'); });
X2('pqhl', { p: {}, breaks: true, plots: [['h', 'step', B17C.o], ['m', 'step', 'rgba(250,204,21,.7)'], ['l', 'step', B17C.b]] }, function (C) { return B17.phl(C, 'Q'); });
X2('pyhl', { p: {}, breaks: true, plots: [['h', 'step', B17C.p], ['m', 'step', 'rgba(192,132,252,.6)'], ['l', 'step', '#2dd4bf']] }, function (C) { return B17.phl(C, 'Y'); });

X2('monr', { p: {}, breaks: true, plots: [['h', 'step', B17C.r], ['m', 'step', 'rgba(245,158,11,.7)'], ['l', 'step', B17C.g]] }, function (C) {
  var n = C.c.length, h = arr(n), l = arr(n), m = arr(n), cw = null, MH = N, ML = N;
  for (var i = 0; i < n; i++) {
    var d = Math.floor(C.t[i] / 86400), wk = Math.floor((d + 3) / 7);
    if (wk !== cw) { cw = wk; MH = N; ML = N; }
    if ((d + 3) % 7 === 0) { MH = ok(MH) ? Math.max(MH, C.h[i]) : C.h[i]; ML = ok(ML) ? Math.min(ML, C.l[i]) : C.l[i]; }
    else if (ok(MH)) { h[i] = MH; l[i] = ML; m[i] = (MH + ML) / 2; }
  }
  return { h: h, l: l, m: m };
});

X2('cpr', { p: {}, breaks: true, plots: [['tc', 'step', B17C.b], ['p', 'step', B17C.a], ['bc', 'step', B17C.b]] }, function (C) {
  var P = B17.prev(C, B17.auto(C.t)), n = C.c.length, tc = arr(n), p = arr(n), bc = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(P.h[i])) continue;
    var pv = (P.h[i] + P.l[i] + P.c[i]) / 3, b = (P.h[i] + P.l[i]) / 2, t = 2 * pv - b;
    p[i] = pv; tc[i] = Math.max(t, b); bc[i] = Math.min(t, b);
  }
  return { tc: tc, p: p, bc: bc };
});

X2('gann9', { p: { gdeg: 90 }, b: { gdeg: [15, 360] }, breaks: true, plots: [['u3', 'step', 'rgba(255,90,77,.45)'], ['u2', 'step', 'rgba(255,90,77,.7)'], ['u1', 'step', B17C.r], ['a', 'step', B17C.a], ['d1', 'step', B17C.g], ['d2', 'step', 'rgba(52,211,153,.7)'], ['d3', 'step', 'rgba(52,211,153,.45)']] }, function (C, q) {
  var P = B17.prev(C, B17.auto(C.t)), n = C.c.length, o = { a: arr(n), u1: arr(n), u2: arr(n), u3: arr(n), d1: arr(n), d2: arr(n), d3: arr(n) }, st = q.gdeg / 180;
  for (var i = 0; i < n; i++) {
    var A = P.c[i]; if (!(A > 0)) continue;
    var sc = 1; while (A * sc < 100) sc *= 10;              /* small prices: shift the decimal point, as Gann traders do */
    var s = Math.sqrt(A * sc); o.a[i] = A;
    for (var k = 1; k <= 3; k++) { var u = s + k * st, d = s - k * st; o['u' + k][i] = u * u / sc; if (d > 0) o['d' + k][i] = d * d / sc; }
  }
  return o;
});

X2('adrlv', { p: { len: 14 }, b: { len: [1, 100] }, breaks: true, plots: [['up', 'step', B17C.r], ['oh', 'step', 'rgba(255,90,77,.5)'], ['ol', 'step', 'rgba(52,211,153,.5)'], ['dn', 'step', B17C.g]] }, function (C, q) {
  var n = C.c.length, o = { up: arr(n), dn: arr(n), oh: arr(n), ol: arr(n) }, rg = [], cd = null, O = N, H = N, Lo = N, adr = N;
  for (var i = 0; i < n; i++) {
    var d = Math.floor(C.t[i] / 86400);
    if (d !== cd) {
      if (cd !== null) { rg.push(H - Lo); if (rg.length >= q.len) { var s = 0; for (var k = rg.length - q.len; k < rg.length; k++) s += rg[k]; adr = s / q.len; } }
      cd = d; O = C.o[i]; H = C.h[i]; Lo = C.l[i];
    } else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    if (ok(adr)) { o.up[i] = Lo + adr; o.dn[i] = H - adr; o.oh[i] = O + adr / 2; o.ol[i] = O - adr / 2; }
  }
  return o;
});

X2('round', { p: { rdiv: 4 }, b: { rdiv: [1, 20] }, breaks: true, plots: [['u2', 'step', 'rgba(255,90,77,.5)'], ['u1', 'step', B17C.r], ['d1', 'step', B17C.g], ['d2', 'step', 'rgba(52,211,153,.5)']] }, function (C, q) {
  var n = C.c.length, o = { u1: arr(n), u2: arr(n), d1: arr(n), d2: arr(n) };
  for (var i = 0; i < n; i++) {
    var c = C.c[i]; if (!(c > 0)) continue;
    var st = Math.pow(10, Math.floor(Math.log10(c))) / q.rdiv, b = Math.floor(c / st) * st;
    o.d1[i] = b; o.u1[i] = b + st; o.u2[i] = b + 2 * st; if (b - st > 0) o.d2[i] = b - st;
  }
  return o;
});

/* ---------- sessions (intraday charts, 1 hour or shorter) ---------- */
X2('sess', { p: {}, sparse: true, breaks: true, plots: [['ah', 'step', B17C.p], ['al', 'step', 'rgba(192,132,252,.6)'], ['lh', 'step', B17C.b], ['ll', 'step', 'rgba(56,189,248,.6)'], ['nh', 'step', B17C.o], ['nl', 'step', 'rgba(251,146,60,.6)']] }, function (C) {
  var s = B17.sess(C, null, [[0, 9], [7, 16], [13, 22]]);
  return { ah: s[0].h, al: s[0].l, lh: s[1].h, ll: s[1].l, nh: s[2].h, nl: s[2].l };
});
X2('killz', { p: {}, sparse: true, breaks: true, plots: [['ah', 'step', B17C.p], ['al', 'step', 'rgba(192,132,252,.6)'], ['lh', 'step', B17C.b], ['ll', 'step', 'rgba(56,189,248,.6)'], ['nh', 'step', B17C.o], ['nl', 'step', 'rgba(251,146,60,.6)']] }, function (C) {
  var s = B17.sess(C, B17.ny, [[20, 24], [2, 5], [7, 10]]);
  return { ah: s[0].h, al: s[0].l, lh: s[1].h, ll: s[1].l, nh: s[2].h, nl: s[2].l };
});
X2('nymo', { p: {}, sparse: true, breaks: true, plots: [['mo', 'step', B17C.y], ['o830', 'step', B17C.b]] }, function (C) {
  var n = C.c.length, mo = arr(n), o8 = arr(n), cd = null, M = N, E = N;
  if (L.barSec(C.t) > 3600) return { mo: mo, o830: o8 };
  for (var i = 0; i < n; i++) {
    var s = C.t[i] + B17.ny(C.t[i]), day = Math.floor(s / 86400), tod = s - day * 86400;
    if (day !== cd) { M = cd === null ? N : C.o[i]; E = N; cd = day; }
    if (ok(M) && !ok(E) && tod >= 30600) E = C.o[i];
    mo[i] = M; o8[i] = E;
  }
  return { mo: mo, o830: o8 };
});
X2('ibal', { p: { len: 60 }, b: { len: [5, 720] }, sparse: true, breaks: true, plots: [['u2', 'step', 'rgba(52,211,153,.45)'], ['u1', 'step', 'rgba(52,211,153,.7)'], ['ibh', 'step', B17C.g], ['ibm', 'step', B17C.a], ['ibl', 'step', B17C.r], ['d1', 'step', 'rgba(255,90,77,.7)'], ['d2', 'step', 'rgba(255,90,77,.45)']] }, function (C, q) {
  var n = C.c.length, o = { ibh: arr(n), ibl: arr(n), ibm: arr(n), u1: arr(n), u2: arr(n), d1: arr(n), d2: arr(n) }, cd = null, H = N, Lo = N;
  for (var i = 0; i < n; i++) {
    var day = Math.floor(C.t[i] / 86400), off = C.t[i] - day * 86400;
    if (day !== cd) { cd = day; H = N; Lo = N; }
    if (off < q.len * 60) { H = ok(H) ? Math.max(H, C.h[i]) : C.h[i]; Lo = ok(Lo) ? Math.min(Lo, C.l[i]) : C.l[i]; }
    else if (ok(H)) {
      var R = H - Lo; o.ibh[i] = H; o.ibl[i] = Lo; o.ibm[i] = (H + Lo) / 2;
      o.u1[i] = H + 0.5 * R; o.u2[i] = H + R; o.d1[i] = Lo - 0.5 * R; o.d2[i] = Lo - R;
    }
  }
  return o;
});

/* ---------- swing structure ---------- */
X2('lwswing', { p: {}, breaks: true, plots: [['lth', 'step', B17C.r], ['ith', 'step', 'rgba(255,90,77,.6)'], ['itl', 'step', 'rgba(52,211,153,.6)'], ['ltl', 'step', B17C.g]] }, function (C) {
  var n = C.c.length, o = { ith: arr(n), itl: arr(n), lth: arr(n), ltl: arr(n) }, sh = [], sl = [], ih = [], il = [], IH = N, IL = N, LH = N, LL = N;
  function mid(a, hi) { var x = a[a.length - 3], y = a[a.length - 2], z = a[a.length - 1]; return hi ? y > x && y > z : y < x && y < z; }
  for (var i = 2; i < n; i++) {
    var j = i - 1;
    if (C.h[j] > C.h[j - 1] && C.h[j] > C.h[i]) { sh.push(C.h[j]); if (sh.length >= 3 && mid(sh, true)) { IH = sh[sh.length - 2]; ih.push(IH); if (ih.length >= 3 && mid(ih, true)) LH = ih[ih.length - 2]; } }
    if (C.l[j] < C.l[j - 1] && C.l[j] < C.l[i]) { sl.push(C.l[j]); if (sl.length >= 3 && mid(sl, false)) { IL = sl[sl.length - 2]; il.push(IL); if (il.length >= 3 && mid(il, false)) LL = il[il.length - 2]; } }
    o.ith[i] = IH; o.itl[i] = IL; o.lth[i] = LH; o.ltl[i] = LL;
  }
  return o;
});

X2('pdz', { p: { len: 10 }, b: { len: [2, 50] }, breaks: true, plots: [['top', 'step', B17C.r], ['eq', 'step', B17C.a], ['bot', 'step', B17C.g]] }, function (C, q) {
  var n = C.c.length, ev = B17.pivs(C, q.len), o = { top: arr(n), eq: arr(n), bot: arr(n) }, T = N, B = N;
  for (var i = 0; i < n; i++) {
    if (ev[i]) ev[i].forEach(function (p) { if (p.t > 0) T = p.v; else B = p.v; });
    if (ok(T) && C.h[i] > T) T = C.h[i];
    if (ok(B) && C.l[i] < B) B = C.l[i];
    if (ok(T) && ok(B)) { o.top[i] = T; o.bot[i] = B; o.eq[i] = (T + B) / 2; }
  }
  return o;
});

X2('aavwap', { p: { len: 20 }, b: { len: [2, 100] }, breaks: true, plots: [['hi', 'line', B17C.r], ['lo', 'line', B17C.g]] }, function (C, q) {
  var n = C.c.length, ev = B17.pivs(C, q.len), hi = arr(n), lo = arr(n), PV = new Array(n), V = new Array(n), sp = 0, sv = 0, aH = -1, aL = -1, i;
  for (i = 0; i < n; i++) { sp += (C.h[i] + C.l[i] + C.c[i]) / 3 * C.v[i]; sv += C.v[i]; PV[i] = sp; V[i] = sv; }
  function vw(a, i) { var v = V[i] - (a ? V[a - 1] : 0); return v > 0 ? (PV[i] - (a ? PV[a - 1] : 0)) / v : N; }
  for (i = 0; i < n; i++) {
    if (ev[i]) ev[i].forEach(function (p) { if (p.t > 0) aH = p.j; else aL = p.j; });
    if (aH >= 0) hi[i] = vw(aH, i);
    if (aL >= 0) lo[i] = vw(aL, i);
  }
  return { hi: hi, lo: lo };
});

X2('tdst', { p: {}, breaks: true, plots: [['res', 'step', B17C.r], ['sup', 'step', B17C.g]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'B' }, { key: 'sell', below: false, color: B17C.r, text: 'S' }] }, function (C) {
  var n = C.c.length, c = C.c, res = arr(n), sup = arr(n), bu = arr(n), se = arr(n), bc = 0, sc = 0, R = N, S = N, k;
  for (var i = 5; i < n; i++) {
    if (ok(R) && c[i] > R && c[i - 1] <= R) bu[i] = 1;
    if (ok(S) && c[i] < S && c[i - 1] >= S) se[i] = 1;
    if (bc === 0) { if (c[i] < c[i - 4] && c[i - 1] > c[i - 5]) bc = 1; } else if (c[i] < c[i - 4]) bc++; else bc = 0;
    if (sc === 0) { if (c[i] > c[i - 4] && c[i - 1] < c[i - 5]) sc = 1; } else if (c[i] > c[i - 4]) sc++; else sc = 0;
    if (bc === 9) { R = -Infinity; for (k = i - 8; k <= i; k++) R = Math.max(R, C.h[k], c[k - 1]); bc = 0; }
    if (sc === 9) { S = Infinity; for (k = i - 8; k <= i; k++) S = Math.min(S, C.l[k], c[k - 1]); sc = 0; }
    res[i] = R; sup[i] = S;
  }
  return { res: res, sup: sup, buy: bu, sell: se };
});

X2('srch', { p: { n: 10, chw: 5, loopb: 290 }, b: { n: [2, 50], chw: [1, 8], loopb: [50, 1000] }, sparse: true, breaks: true,
  plots: [['z1t', 'step', 'rgba(250,204,21,.9)'], ['z1b', 'step', 'rgba(250,204,21,.9)'], ['z2t', 'step', 'rgba(56,189,248,.8)'], ['z2b', 'step', 'rgba(56,189,248,.8)'], ['z3t', 'step', 'rgba(192,132,252,.7)'], ['z3b', 'step', 'rgba(192,132,252,.7)'], ['z4t', 'step', 'rgba(156,163,175,.7)'], ['z4b', 'step', 'rgba(156,163,175,.7)']],
  shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'B' }, { key: 'sell', below: false, color: B17C.r, text: 'S' }] }, function (C, q) {
  var n = C.c.length, ev = B17.pivs(C, q.n), o = { buy: arr(n), sell: arr(n) }, pv = [], Z = [], i, x, y, k;
  for (k = 1; k <= 4; k++) { o['z' + k + 't'] = arr(n); o['z' + k + 'b'] = arr(n); }
  for (i = 0; i < n; i++) {
    if (i > 0) for (k = 0; k < Z.length; k++) { if (C.c[i - 1] <= Z[k].t && C.c[i] > Z[k].t) o.buy[i] = 1; if (C.c[i - 1] >= Z[k].b && C.c[i] < Z[k].b) o.sell[i] = 1; }
    if (ev[i]) {
      ev[i].forEach(function (p) { pv.push(p); });
      pv = pv.filter(function (p) { return i - p.j <= q.loopb; });
      var hh = -Infinity, ll = Infinity;
      for (k = Math.max(0, i - 299); k <= i; k++) { if (C.h[k] > hh) hh = C.h[k]; if (C.l[k] < ll) ll = C.l[k]; }
      var cw = (hh - ll) * q.chw / 100, P = pv.slice().reverse(), S = [];
      for (x = 0; x < P.length; x++) {
        var hi = P[x].v, lo = P[x].v, s = 0;
        for (y = 0; y < P.length; y++) {
          var cp = P[y].v, wd = cp <= hi ? hi - cp : cp - lo;
          if (wd <= cw) { if (cp <= hi) lo = Math.min(lo, cp); else hi = Math.max(hi, cp); s += 20; }
        }
        for (y = 0; y <= q.loopb && i - y >= 0; y++) { k = i - y; if ((C.h[k] <= hi && C.h[k] >= lo) || (C.l[k] <= hi && C.l[k] >= lo)) s++; }
        S.push({ t: hi, b: lo, s: s });
      }
      var st = S.map(function (z) { return z.s; });
      Z = [];
      for (var r = 0; r < 4; r++) {
        var best = -1, bi = -1;
        for (y = 0; y < S.length; y++) if (st[y] > best && st[y] >= 20) { best = st[y]; bi = y; }
        if (bi < 0) break;
        var Zs = S[bi]; Z.push({ t: Zs.t, b: Zs.b });
        for (y = 0; y < S.length; y++) if ((S[y].t <= Zs.t && S[y].t >= Zs.b) || (S[y].b <= Zs.t && S[y].b >= Zs.b)) st[y] = -1;
      }
    }
    for (k = 0; k < Z.length; k++) { o['z' + (k + 1) + 't'][i] = Z[k].t; o['z' + (k + 1) + 'b'][i] = Z[k].b; }
  }
  return o;
});

/* ---------- ICT / smart-money zones (approximations of discretionary concepts, from confirmed data only) ---------- */
X2('ifvg', { p: { len: 100 }, b: { len: [5, 1000] }, sparse: true, breaks: true, plots: [['bt', 'step', 'rgba(52,211,153,.9)'], ['bb', 'step', 'rgba(52,211,153,.6)'], ['st', 'step', 'rgba(255,90,77,.9)'], ['sb', 'step', 'rgba(255,90,77,.6)']],
  shapes: [{ key: 'bu', below: true, color: B17C.g, text: 'IF' }, { key: 'be', below: false, color: B17C.r, text: 'IF' }] }, function (C, q) {
  var n = C.c.length, c = C.c, o = B17.zo(n), cand = [], act = [], k;
  for (var i = 0; i < n; i++) {
    act = act.filter(function (z) { return !(z.d > 0 ? c[i] < z.bot : c[i] > z.top); });
    var keep = [];
    for (k = 0; k < cand.length; k++) {
      var z = cand[k]; if (i - z.i0 > q.len) continue;
      if (z.d > 0 && c[i] < z.bot) { act.push({ d: -1, top: z.top, bot: z.bot }); o.be[i] = 1; }
      else if (z.d < 0 && c[i] > z.top) { act.push({ d: 1, top: z.top, bot: z.bot }); o.bu[i] = 1; }
      else keep.push(z);
    }
    cand = keep;
    if (i >= 2) {
      if (C.l[i] > C.h[i - 2]) cand.push({ d: 1, top: C.l[i], bot: C.h[i - 2], i0: i });
      else if (C.h[i] < C.l[i - 2]) cand.push({ d: -1, top: C.l[i - 2], bot: C.h[i], i0: i });
    }
    if (act.length > 100) act = act.slice(-100);
    B17.last(act, o, i, 'bt', 'bb', 'st', 'sb');
  }
  return o;
});

X2('bpr', { p: { len: 20 }, b: { len: [2, 200] }, sparse: true, breaks: true, plots: [['bt', 'step', 'rgba(52,211,153,.9)'], ['bb', 'step', 'rgba(52,211,153,.6)'], ['st', 'step', 'rgba(255,90,77,.9)'], ['sb', 'step', 'rgba(255,90,77,.6)']],
  shapes: [{ key: 'bu', below: true, color: B17C.g, text: 'BPR' }, { key: 'be', below: false, color: B17C.r, text: 'BPR' }] }, function (C, q) {
  var n = C.c.length, c = C.c, o = B17.zo(n), fv = [], act = [];
  for (var i = 0; i < n; i++) {
    act = act.filter(function (z) { return !(z.d > 0 ? c[i] < z.bot : c[i] > z.top); });
    fv = fv.filter(function (f) { return i - f.i0 <= q.len; });
    var F = null;
    if (i >= 2) {
      if (C.l[i] > C.h[i - 2]) F = { d: 1, top: C.l[i], bot: C.h[i - 2], i0: i, u: false };
      else if (C.h[i] < C.l[i - 2]) F = { d: -1, top: C.l[i - 2], bot: C.h[i], i0: i, u: false };
    }
    if (F) {
      for (var k = fv.length - 1; k >= 0; k--) {
        var G = fv[k]; if (G.d !== -F.d || G.u) continue;
        var t = Math.min(F.top, G.top), b = Math.max(F.bot, G.bot);
        if (t > b) { act.push({ d: F.d, top: t, bot: b }); G.u = true; F.u = true; if (F.d > 0) o.bu[i] = 1; else o.be[i] = 1; }
        break;
      }
      fv.push(F);
    }
    if (act.length > 100) act = act.slice(-100);
    B17.last(act, o, i, 'bt', 'bb', 'st', 'sb');
  }
  return o;
});

X2('breaker', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, breaks: true, plots: [['bt', 'step', 'rgba(52,211,153,.9)'], ['bb', 'step', 'rgba(52,211,153,.6)'], ['st', 'step', 'rgba(255,90,77,.9)'], ['sb', 'step', 'rgba(255,90,77,.6)']],
  shapes: [{ key: 'bu', below: true, color: B17C.g, text: 'BB' }, { key: 'be', below: false, color: B17C.r, text: 'BB' }] }, function (C, q) {
  var n = C.c.length, c = C.c, ev = B17.pivs(C, q.len), o = B17.zo(n), SH = null, SL = null, obs = [], brk = [], z, k;
  for (var i = 0; i < n; i++) {
    if (ev[i]) ev[i].forEach(function (p) { if (p.t > 0) SH = { j: p.j, v: p.v, u: false }; else SL = { j: p.j, v: p.v, u: false }; });
    brk = brk.filter(function (b) { return !(b.d > 0 ? c[i] < b.bot : c[i] > b.top); });
    var keep = [];
    for (k = 0; k < obs.length; k++) {
      var b = obs[k];
      if (b.d > 0 && c[i] < b.bot) { brk.push({ d: -1, top: b.top, bot: b.bot }); o.be[i] = 1; }
      else if (b.d < 0 && c[i] > b.top) { brk.push({ d: 1, top: b.top, bot: b.bot }); o.bu[i] = 1; }
      else keep.push(b);
    }
    obs = keep;
    if (SH && !SH.u && c[i] > SH.v) {
      SH.u = true;
      for (z = i - 1; z >= Math.max(0, SH.j - q.len); z--) if (c[z] < C.o[z]) { obs.push({ d: 1, top: C.h[z], bot: C.l[z] }); break; }
    } else if (SL && !SL.u && c[i] < SL.v) {
      SL.u = true;
      for (z = i - 1; z >= Math.max(0, SL.j - q.len); z--) if (c[z] > C.o[z]) { obs.push({ d: -1, top: C.h[z], bot: C.l[z] }); break; }
    }
    if (obs.length > 100) obs = obs.slice(-100);
    if (brk.length > 100) brk = brk.slice(-100);
    B17.last(brk, o, i, 'bt', 'bb', 'st', 'sb');
  }
  return o;
});

X2('sdzone', { p: { mult: 1.5, basen: 3 }, b: { mult: [0.5, 5, 1], basen: [1, 6] }, sparse: true, breaks: true, plots: [['sd', 'step', 'rgba(255,90,77,.6)'], ['sp', 'step', 'rgba(255,90,77,.9)'], ['dp', 'step', 'rgba(52,211,153,.9)'], ['dd', 'step', 'rgba(52,211,153,.6)']],
  shapes: [{ key: 'dz', below: true, color: B17C.g, text: 'D' }, { key: 'sz', below: false, color: B17C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), o = { dp: arr(n), dd: arr(n), sp: arr(n), sd: arr(n), dz: arr(n), sz: arr(n) }, Z = [], k;
  for (var i = 0; i < n; i++) {
    Z = Z.filter(function (z) { return !(z.d > 0 ? c[i] < z.ds : c[i] > z.ds); });
    if (i >= 1 && ok(at[i - 1])) {
      var rg = C.h[i] - C.l[i];
      if (rg >= q.mult * at[i - 1] && Math.abs(c[i] - C.o[i]) >= 0.5 * rg && rg > 0) {
        var m = 0; while (m < q.basen && i - 1 - m >= 0) { var b = i - 1 - m; if (Math.abs(c[b] - C.o[b]) <= 0.5 * (C.h[b] - C.l[b])) m++; else break; }
        if (m >= 1) {
          var up = c[i] > C.o[i], P = up ? -Infinity : Infinity, D = up ? Infinity : -Infinity;
          for (k = i - m; k <= i - 1; k++) {
            if (up) { P = Math.max(P, C.o[k], c[k]); D = Math.min(D, C.l[k]); } else { P = Math.min(P, C.o[k], c[k]); D = Math.max(D, C.h[k]); }
          }
          if (up && c[i] > P) { Z.push({ d: 1, p: P, ds: D }); o.dz[i] = 1; }
          if (!up && c[i] < P) { Z.push({ d: -1, p: P, ds: D }); o.sz[i] = 1; }
        }
      }
    }
    if (Z.length > 100) Z = Z.slice(-100);
    for (k = Z.length - 1; k >= 0; k--) if (Z[k].d > 0) { o.dp[i] = Z[k].p; o.dd[i] = Z[k].ds; break; }
    for (k = Z.length - 1; k >= 0; k--) if (Z[k].d < 0) { o.sp[i] = Z[k].p; o.sd[i] = Z[k].ds; break; }
  }
  return o;
});

X2('npoc', { p: { rows: 24 }, sparse: true, breaks: true, plots: [['up', 'step', 'rgba(250,204,21,.9)'], ['dn', 'step', 'rgba(250,204,21,.6)']] }, function (C, q) {
  var n = C.c.length, per = L.barSec(C.t) < 86400 ? 'D' : 'M', up = arr(n), dn = arr(n), cur = null, idx = [], nk = [], k;
  for (var i = 0; i < n; i++) {
    var kk = B17.key(C.t[i], per);
    if (kk !== cur) { if (cur !== null) { var p = B17.poc(C, idx, q.rows); if (ok(p)) { nk.push(p); if (nk.length > 200) nk.shift(); } } cur = kk; idx = []; }
    idx.push(i);
    nk = nk.filter(function (x) { return !(C.l[i] <= x && x <= C.h[i]); });
    var a = Infinity, b = -Infinity;
    for (k = 0; k < nk.length; k++) { if (nk[k] > C.c[i] && nk[k] < a) a = nk[k]; if (nk[k] < C.c[i] && nk[k] > b) b = nk[k]; }
    if (a < Infinity) up[i] = a; if (b > -Infinity) dn[i] = b;
  }
  return { up: up, dn: dn };
});

/* ---------- chart patterns from the confirmed swing list ---------- */
X2('dbltop', { p: { len: 5, eqatr: 0.5 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, breaks: true, plots: [['nl', 'step', B17C.a]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'DB' }, { key: 'sell', below: false, color: B17C.r, text: 'DT' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), nl = arr(n), bu = arr(n), se = arr(n), P = null;
  B17.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 3 && ok(at[i])) {
        var a = z[z.length - 3], m = z[z.length - 2], b = z[z.length - 1];
        if (Math.abs(b.v - a.v) <= q.eqatr * at[i]) P = b.t > 0 ? { d: -1, nl: m.v, inv: Math.max(a.v, b.v) } : { d: 1, nl: m.v, inv: Math.min(a.v, b.v) };
      }
    }
    if (!P) return;
    if (P.d < 0) { if (c[i] < P.nl) { se[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] > P.inv) P = null; else nl[i] = P.nl; }
    else { if (c[i] > P.nl) { bu[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] < P.inv) P = null; else nl[i] = P.nl; }
  });
  return { nl: nl, buy: bu, sell: se };
});

X2('hns', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [['nl', 'line', B17C.a]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'iHS' }, { key: 'sell', below: false, color: B17C.r, text: 'HS' }] }, function (C, q) {
  var n = C.c.length, c = C.c, nl = arr(n), bu = arr(n), se = arr(n), P = null;
  B17.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 5) {
        var a = z[z.length - 5], b = z[z.length - 4], h = z[z.length - 3], d = z[z.length - 2], e = z[z.length - 1];
        if (e.t > 0 && h.v > a.v && h.v > e.v && Math.min(a.v, e.v) > Math.max(b.v, d.v) && Math.abs(a.v - e.v) <= 0.5 * (h.v - Math.max(b.v, d.v))) P = { d: -1, j2: b.j, v2: b.v, j4: d.j, v4: d.v, inv: h.v };
        if (e.t < 0 && h.v < a.v && h.v < e.v && Math.max(a.v, e.v) < Math.min(b.v, d.v) && Math.abs(a.v - e.v) <= 0.5 * (Math.min(b.v, d.v) - h.v)) P = { d: 1, j2: b.j, v2: b.v, j4: d.j, v4: d.v, inv: h.v };
      }
    }
    if (!P) return;
    var v = P.v4 + (P.v4 - P.v2) / (P.j4 - P.j2) * (i - P.j4);
    if (P.d < 0) { if (c[i] < v) { se[i] = 1; nl[i] = B17.g(v, c[i]); P = null; } else if (c[i] > P.inv) P = null; else nl[i] = B17.g(v, c[i]); }
    else { if (c[i] > v) { bu[i] = 1; nl[i] = B17.g(v, c[i]); P = null; } else if (c[i] < P.inv) P = null; else nl[i] = B17.g(v, c[i]); }
  });
  return { nl: nl, buy: bu, sell: se };
});

X2('tri', { p: { len: 5, eqatr: 0.5 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, plots: [['tu', 'line', B17C.r], ['tl', 'line', B17C.g]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'B' }, { key: 'sell', below: false, color: B17C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), tu = arr(n), tl = arr(n), bu = arr(n), se = arr(n), P = null;
  B17.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 4 && ok(at[i])) {
        var w = z.slice(-4), H = w.filter(function (p) { return p.t > 0; }), Lw = w.filter(function (p) { return p.t < 0; }), tol = q.eqatr * at[i];
        var dh = H[1].v - H[0].v, dl = Lw[1].v - Lw[0].v, su = dh / (H[1].j - H[0].j), sl = dl / (Lw[1].j - Lw[0].j);
        var fH = Math.abs(dh) <= tol, fL = Math.abs(dl) <= tol, ty = 0;
        if (fH && dl > tol) ty = 1; else if (dh < -tol && fL) ty = 2; else if (dh < -tol && dl > tol) ty = 3;
        else if (dh > tol && dl > tol && sl > su) ty = 4; else if (dh < -tol && dl < -tol && sl > su) ty = 5; else if (fH && fL) ty = 6;
        if (ty) P = { hj: H[1].j, hv: H[1].v, su: su, lj: Lw[1].j, lv: Lw[1].v, sl: sl };
      }
    }
    if (!P) return;
    var u = P.hv + P.su * (i - P.hj), d = P.lv + P.sl * (i - P.lj);
    if (u <= d) { P = null; return; }
    if (c[i] > u) { bu[i] = 1; P = null; } else if (c[i] < d) { se[i] = 1; P = null; }
    tu[i] = B17.g(u, c[i]); tl[i] = B17.g(d, c[i]);
  });
  return { tu: tu, tl: tl, buy: bu, sell: se };
});

X2('harm', { p: { len: 5, htol: 0.1 }, b: { len: [2, 50], htol: [0.01, 0.3, 1] }, rp: 5, sparse: true, plots: [],
  shapes: [{ key: 'gb', below: true, color: B17C.g, text: 'Gartley' }, { key: 'gs', below: false, color: B17C.r, text: 'Gartley' }, { key: 'tb', below: true, color: B17C.g, text: 'Bat' }, { key: 'ts', below: false, color: B17C.r, text: 'Bat' }, { key: 'fb', below: true, color: B17C.g, text: 'Butterfly' }, { key: 'fs', below: false, color: B17C.r, text: 'Butterfly' }, { key: 'cb', below: true, color: B17C.g, text: 'Crab' }, { key: 'cs', below: false, color: B17C.r, text: 'Crab' }] }, function (C, q) {
  var n = C.c.length, o = { gb: arr(n), gs: arr(n), tb: arr(n), ts: arr(n), fb: arr(n), fs: arr(n), cb: arr(n), cs: arr(n) }, T = q.htol;
  function In(r, a, b) { return r >= a * (1 - T) && r <= b * (1 + T); }
  var PAT = [['g', 0.618, 0.618, 1.272, 1.618, 0.786, 0.786], ['t', 0.382, 0.5, 1.618, 2.618, 0.886, 0.886], ['f', 0.786, 0.786, 1.618, 2.24, 1.27, 1.618], ['c', 0.382, 0.618, 2.24, 3.618, 1.618, 1.618]];
  B17.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 5) return;
    var X = z[z.length - 5].v, A = z[z.length - 4].v, B = z[z.length - 3].v, Cc = z[z.length - 2].v, D = z[z.length - 1];
    var xa = Math.abs(A - X), ab = Math.abs(A - B), bc = Math.abs(Cc - B), cd = Math.abs(Cc - D.v), ad = Math.abs(A - D.v);
    if (!(xa > 0 && ab > 0 && bc > 0)) return;
    var rAB = ab / xa, rBC = bc / ab, rCD = cd / bc, rAD = ad / xa;
    for (var k = 0; k < PAT.length; k++) {
      var p = PAT[k];
      if (In(rAB, p[1], p[2]) && In(rBC, 0.382, 0.886) && In(rCD, p[3], p[4]) && In(rAD, p[5], p[6])) { o[p[0] + (D.t < 0 ? 'b' : 's')][D.j] = 1; break; }
    }
  });
  return o;
});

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

/* batch 19: statistics and quant measures; each written from its author's published method (no code copied) */
var B19 = {
  /* log and simple returns of the close (NaN at bar 0 and where a price is not positive) */
  lr: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) if (c[i] > 0 && c[i - 1] > 0) o[i] = Math.log(c[i] / c[i - 1]); return o; },
  sr: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) if (c[i - 1] > 0) o[i] = c[i] / c[i - 1] - 1; return o; },
  /* o[i] = f(window of the last n values, i) where all n are defined; only finite results are kept */
  roll: function (x, n, f) {
    var o = arr(x.length), run = 0;
    for (var i = 0; i < x.length; i++) {
      if (ok(x[i])) run++; else run = 0;
      if (run < n) continue;
      var v = f(x.slice(i - n + 1, i + 1), i);
      if (ok(v)) o[i] = v;
    }
    return o;
  },
  mean: function (w) { var s = 0; for (var k = 0; k < w.length; k++) s += w[k]; return s / w.length; },
  /* population central moments */
  cm: function (w) {
    var n = w.length, m = B19.mean(w), m2 = 0, m3 = 0, m4 = 0;
    for (var k = 0; k < n; k++) { var d = w[k] - m, d2 = d * d; m2 += d2; m3 += d2 * d; m4 += d2 * d2; }
    return { m: m, m2: m2 / n, m3: m3 / n, m4: m4 / n };
  },
  srt: function (w) { return w.slice().sort(function (a, b) { return a - b; }); },
  /* quantile of a sorted array, linear interpolation between order statistics (position p·(n−1)) */
  q: function (s, p) { var pos = p * (s.length - 1), lo = Math.floor(pos), f = pos - lo; return lo + 1 < s.length ? s[lo] + (s[lo + 1] - s[lo]) * f : s[lo]; },
  med: function (w) { return B19.q(B19.srt(w), 0.5); },
  /* least squares of y on x = 0..n−1: slope b, intercept a, residuals e and the centred sums */
  ols: function (y) {
    var n = y.length, mx = (n - 1) / 2, my = B19.mean(y), sxx = 0, sxy = 0, syy = 0, k;
    for (k = 0; k < n; k++) { var dx = k - mx, dy = y[k] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    var b = sxy / sxx, a = my - b * mx, e = new Array(n);
    for (k = 0; k < n; k++) e[k] = y[k] - a - b * k;
    return { b: b, a: a, sxx: sxx, sxy: sxy, syy: syy, e: e };
  },
  /* AR(1) regression y[t] = a + b·y[t−1] over the n−1 pairs of a window: b, a, residual sum of squares, centred sum of the lagged values */
  ar: function (y) {
    var m = y.length - 1, mx = 0, mz = 0, sxx = 0, sxz = 0, sse = 0, k;
    for (k = 0; k < m; k++) { mx += y[k]; mz += y[k + 1]; }
    mx /= m; mz /= m;
    for (k = 0; k < m; k++) { var dx = y[k] - mx; sxx += dx * dx; sxz += dx * (y[k + 1] - mz); }
    if (!(sxx > 0)) return null;
    var b = sxz / sxx, a = mz - b * mx;
    for (k = 0; k < m; k++) { var e = y[k + 1] - a - b * y[k]; sse += e * e; }
    return { b: b, a: a, sse: sse, sxx: sxx, m: m };
  },
  /* drawdowns (fractions ≥ 0) of a window of closes from the running peak since the window's first bar */
  dd: function (w) { var o = new Array(w.length), pk = w[0]; for (var k = 0; k < w.length; k++) { if (w[k] > pk) pk = w[k]; o[k] = pk > 0 ? 1 - w[k] / pk : 0; } return o; },
  /* bars per year from the bar spacing (365-day year: crypto trades every day) */
  ppy: function (t) { return 365 * 86400 / L.barSec(t); },
  /* return over a window, annualised (compound) when ann = 1 */
  ret: function (w, ann, ppy) { var r = w[w.length - 1] / w[0]; return ann ? Math.pow(r, ppy / (w.length - 1)) - 1 : r - 1; },
  /* standard normal cumulative distribution (Hart's double-precision rational approximation, as given by G. West) */
  ncdf: function (x) {
    var a = Math.abs(x), c;
    if (a > 37) c = 0;
    else {
      var e = Math.exp(-a * a / 2);
      if (a < 7.07106781186547) {
        var b = 3.52624965998911e-2 * a + 0.700383064443688;
        b = b * a + 6.37396220353165; b = b * a + 33.912866078383; b = b * a + 112.079291497871; b = b * a + 221.213596169931; b = b * a + 220.206867912376;
        c = e * b;
        b = 8.83883476483184e-2 * a + 1.75566716318264;
        b = b * a + 16.064177579207; b = b * a + 86.7807322029461; b = b * a + 296.564248779674; b = b * a + 637.333633378831; b = b * a + 793.826512519948; b = b * a + 440.413735824752;
        c = c / b;
      } else {
        var d = a + 0.65; d = a + 4 / d; d = a + 3 / d; d = a + 2 / d; d = a + 1 / d;
        c = e / d / 2.506628274631;
      }
    }
    return x > 0 ? 1 - c : c;
  },
  /* average of the returns in the lower (side −1) or upper (side +1) tail cut at quantile p of the sorted window */
  tail: function (s, p, side) {
    var th = B19.q(s, p), t = 0, cnt = 0;
    for (var k = 0; k < s.length; k++) if (side < 0 ? s[k] <= th : s[k] >= th) { t += s[k]; cnt++; }
    return cnt ? t / cnt : N;
  },
  up: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) o[i] = c[i] > c[i - 1] ? 1 : 0; return o; },
  ci: function (v, x) { var n = v.length, a = arr(n), b = arr(n); for (var i = 0; i < n; i++) if (ok(v[i])) { a[i] = x; b[i] = -x; } return { a: a, b: b }; }
};

/* ---------- distribution of returns ---------- */
X2('zscoreret', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [2, 0, -2] }, function (C, q, L) {
  var r = B19.lr(C.c), m = L.sma(r, q.len), s = L.stdev(r, q.len), n = r.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(r[i]) && ok(m[i]) && ok(s[i]) && s[i] > 0) o[i] = (r[i] - m[i]) / s[i];
  return { v: o };
});

X2('kurtosis', { pane: true, p: { len: 30 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#f472b6']], levels: [0] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) { var m = B19.cm(w); return m.m2 > 0 ? m.m4 / (m.m2 * m.m2) - 3 : N; }) };
});

X2('jarquebera', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#fb923c']], levels: [5.99] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var m = B19.cm(w); if (!(m.m2 > 0)) return N;
    var s = m.m3 / Math.pow(m.m2, 1.5), k = m.m4 / (m.m2 * m.m2);
    return w.length / 6 * (s * s + (k - 3) * (k - 3) / 4);
  }) };
});

X2('tukeyfence', { pane: true, sparse: true, p: { len: 100, mult: 1.5 }, b: { len: [10, 1000], mult: [0.5, 5, 1] }, plots: [['v', 'hist', ''], ['up', 'line', 'rgba(156,163,175,.7)'], ['lo', 'line', 'rgba(156,163,175,.7)'], ['ext', 'dots', '#facc15']], levels: [0] }, function (C, q) {
  var r = B19.lr(C.c), n = r.length, v = arr(n), up = arr(n), lo = arr(n), ext = arr(n), run = 0;
  for (var i = 0; i < n; i++) {
    if (ok(r[i])) run++; else run = 0;
    if (run < q.len) continue;
    var s = B19.srt(r.slice(i - q.len + 1, i + 1)), q1 = B19.q(s, 0.25), q3 = B19.q(s, 0.75), iq = q3 - q1;
    v[i] = 100 * r[i]; up[i] = 100 * (q3 + q.mult * iq); lo[i] = 100 * (q1 - q.mult * iq);
    if (r[i] > q3 + q.mult * iq || r[i] < q1 - q.mult * iq) ext[i] = v[i];
  }
  return { v: v, up: up, lo: lo, ext: ext };
});

X2('hilltail', { pane: true, p: { len: 100, hillk: 10 }, b: { len: [20, 1000], hillk: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [3, 2] }, function (C, q) {
  var k = Math.min(q.hillk, q.len - 1);
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var s = w.map(Math.abs).sort(function (a, b) { return b - a; }), xk = s[k], t = 0;
    if (!(xk > 0)) return N;
    for (var j = 0; j < k; j++) t += Math.log(s[j] / xk);
    t /= k; return t > 0 ? 1 / t : N;
  }) };
});

/* ---------- dependence and randomness tests ---------- */
X2('autocorr', { pane: true, p: { len: 50, acflag: 1 }, b: { len: [10, 1000], acflag: [1, 50] }, plots: [['v', 'hist', ''], ['up', 'line', 'rgba(156,163,175,.7)'], ['dn', 'line', 'rgba(156,163,175,.7)']], levels: [0], range: [-1, 1] }, function (C, q) {
  var lag = Math.min(q.acflag, q.len - 2);
  var v = B19.roll(B19.lr(C.c), q.len, function (w) {
    var n = w.length, m = B19.mean(w), d = 0, s = 0, j;
    for (j = 0; j < n; j++) d += (w[j] - m) * (w[j] - m);
    for (j = lag; j < n; j++) s += (w[j] - m) * (w[j - lag] - m);
    return d > 0 ? s / d : N;
  }), b = B19.ci(v, 1.96 / Math.sqrt(q.len));
  return { v: v, up: b.a, dn: b.b };
});

X2('ljungbox', { pane: true, p: { len: 100, lblags: 10 }, b: { len: [20, 1000], lblags: [1, 50] }, plots: [['v', 'line', '#38bdf8'], ['crit', 'line', '#ff5a4d']] }, function (C, q) {
  var h = Math.min(q.lblags, q.len - 2), z = 1.6448536269514722, cr = h * Math.pow(1 - 2 / (9 * h) + z * Math.sqrt(2 / (9 * h)), 3);
  var v = B19.roll(B19.lr(C.c), q.len, function (w) {
    var n = w.length, m = B19.mean(w), d = 0, qs = 0, j, k;
    for (j = 0; j < n; j++) d += (w[j] - m) * (w[j] - m);
    if (!(d > 0)) return N;
    for (k = 1; k <= h; k++) { var s = 0; for (j = k; j < n; j++) s += (w[j] - m) * (w[j - k] - m); var rho = s / d; qs += rho * rho / (n - k); }
    return n * (n + 2) * qs;
  });
  return { v: v, crit: B19.ci(v, cr).a };
});

X2('varratio', { pane: true, p: { len: 100, vrq: 4 }, b: { len: [20, 1000], vrq: [2, 50] }, plots: [['v', 'line', '#2dd4bf']], levels: [1] }, function (C, q) {
  var k = Math.min(q.vrq, Math.floor(q.len / 2));
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var n = w.length, m = B19.mean(w), s1 = 0, sq = 0, cnt = 0, s = 0, j;
    for (j = 0; j < n; j++) s1 += (w[j] - m) * (w[j] - m);
    s1 /= n; if (!(s1 > 0)) return N;
    for (j = 0; j < n; j++) { s += w[j]; if (j >= k) s -= w[j - k]; if (j >= k - 1) { sq += (s - k * m) * (s - k * m); cnt++; } }
    return sq / cnt / (k * s1);
  }) };
});

X2('runstest', { pane: true, p: { len: 50 }, b: { len: [10, 1000] }, plots: [['v', 'hist', '']], levels: [1.96, 0, -1.96] }, function (C, q, L) {
  return { v: B19.roll(L.change(C.c), q.len, function (w) {
    var n1 = 0, n2 = 0, runs = 0, prev = 0;
    for (var k = 0; k < w.length; k++) {
      var s = w[k] > 0 ? 1 : w[k] < 0 ? -1 : 0; if (!s) continue;
      if (s > 0) n1++; else n2++;
      if (s !== prev) runs++; prev = s;
    }
    var n = n1 + n2; if (!n1 || !n2 || n < 2) return N;
    var mu = 2 * n1 * n2 / n + 1, va = 2 * n1 * n2 * (2 * n1 * n2 - n) / (n * n * (n - 1));
    return va > 0 ? (runs - mu) / Math.sqrt(va) : N;
  }) };
});

X2('markovud', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['uu', 'line', '#34d399'], ['du', 'line', '#ff5a4d']], levels: [50], range: [0, 100] }, function (C, q) {
  var u = B19.up(C.c), n = u.length, uu = arr(n), du = arr(n);
  for (var i = q.len + 1; i < n; i++) {
    var a = 0, a1 = 0, b = 0, b1 = 0;
    for (var t = i - q.len + 1; t <= i; t++) { if (u[t - 1]) { a++; if (u[t]) a1++; } else { b++; if (u[t]) b1++; } }
    if (a) uu[i] = 100 * a1 / a;
    if (b) du[i] = 100 * b1 / b;
  }
  return { uu: uu, du: du };
});

X2('lzcomplex', { pane: true, p: { len: 64 }, b: { len: [16, 500] }, plots: [['v', 'line', '#e879f9']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.up(C.c), q.len, function (s) {
    /* Lempel-Ziv (1976) complexity counted with the Kaspar-Schuster scan, normalised by n / log2(n) */
    var n = s.length, i = 0, k = 1, l = 1, c = 1, km = 1;
    for (;;) {
      if (s[i + k - 1] === s[l + k - 1]) { k++; if (l + k > n) { c++; break; } }
      else {
        if (k > km) km = k;
        i++;
        if (i === l) { c++; l += km; if (l + 1 > n) break; i = 0; k = 1; km = 1; } else k = 1;
      }
    }
    return c * Math.log(n) / Math.LN2 / n;
  }) };
});

/* ---------- complexity: entropy and fractal dimension ---------- */
X2('shannonent', { pane: true, p: { len: 50, entbins: 10 }, b: { len: [10, 1000], entbins: [2, 100] }, plots: [['v', 'line', '#facc15']], levels: [0.8], range: [0, 1] }, function (C, q) {
  var nb = q.entbins;
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var mn = Infinity, mx = -Infinity, k, cnt = new Array(nb).fill(0), h = 0;
    for (k = 0; k < w.length; k++) { if (w[k] < mn) mn = w[k]; if (w[k] > mx) mx = w[k]; }
    if (!(mx > mn)) return 0;
    for (k = 0; k < w.length; k++) cnt[Math.min(nb - 1, Math.floor((w[k] - mn) / (mx - mn) * nb))]++;
    for (k = 0; k < nb; k++) if (cnt[k]) { var p = cnt[k] / w.length; h -= p * Math.log(p); }
    return h / Math.log(nb);
  }) };
});

X2('sampleent', { pane: true, p: { len: 60, entr: 0.2 }, b: { len: [10, 300], entr: [0.05, 2, 1] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (x) {
    var n = x.length, r = q.entr * Math.sqrt(B19.cm(x).m2), mt = n - 2, A = 0, B = 0;
    for (var i = 0; i < mt; i++) for (var j = i + 1; j < mt; j++) {
      if (Math.abs(x[i] - x[j]) <= r && Math.abs(x[i + 1] - x[j + 1]) <= r) { B++; if (Math.abs(x[i + 2] - x[j + 2]) <= r) A++; }
    }
    return A > 0 && B > 0 ? -Math.log(A / B) : N;
  }) };
});

X2('approxent', { pane: true, p: { len: 60, entr: 0.2 }, b: { len: [10, 300], entr: [0.05, 2, 1] }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (x) {
    /* Pincus: phi(m) = mean of ln(share of templates within r of template i, itself included), ApEn = phi(2) − phi(3) */
    var n = x.length, r = q.entr * Math.sqrt(B19.cm(x).m2), n2 = n - 1, n3 = n - 2, c2 = new Array(n2).fill(1), c3 = new Array(n3).fill(1), i, j, p2 = 0, p3 = 0;
    for (i = 0; i < n2; i++) for (j = i + 1; j < n2; j++) {
      if (Math.abs(x[i] - x[j]) > r || Math.abs(x[i + 1] - x[j + 1]) > r) continue;
      c2[i]++; c2[j]++;
      if (j < n3 && Math.abs(x[i + 2] - x[j + 2]) <= r) { c3[i]++; c3[j]++; }
    }
    for (i = 0; i < n2; i++) p2 += Math.log(c2[i] / n2);
    for (i = 0; i < n3; i++) p3 += Math.log(c3[i] / n3);
    return p2 / n2 - p3 / n3;
  }) };
});

X2('permentropy', { pane: true, p: { len: 50, pemord: 3 }, b: { len: [10, 1000], pemord: [3, 6] }, plots: [['v', 'line', '#fb923c']], levels: [0.9], range: [0, 1] }, function (C, q) {
  var d = q.pemord, nf = 1; for (var f = 2; f <= d; f++) nf *= f;
  var len = Math.max(q.len, d + 1);
  return { v: B19.roll(C.c, len, function (w) {
    var cnt = {}, np = w.length - d + 1, h = 0, key;
    for (var t = 0; t < np; t++) {
      key = 0;
      for (var a = 0; a < d; a++) { var rk = 0; for (var b = 0; b < d; b++) if (w[t + b] < w[t + a] || (w[t + b] === w[t + a] && b < a)) rk++; key = key * d + rk; }
      cnt[key] = (cnt[key] || 0) + 1;
    }
    for (key in cnt) { var p = cnt[key] / np; h -= p * Math.log(p); }
    return h / Math.log(nf);
  }) };
});

X2('sevcikfd', { pane: true, p: { len: 30 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [1.5], range: [1, 2] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var n = w.length, mn = Math.min.apply(null, w), mx = Math.max.apply(null, w), dx = 1 / (n - 1), s = 0;
    if (!(mx > mn)) return N;
    for (var k = 1; k < n; k++) { var dy = (w[k] - w[k - 1]) / (mx - mn); s += Math.sqrt(dy * dy + dx * dx); }
    return 1 + (Math.log(s) + Math.LN2) / Math.log(2 * (n - 1));
  }) };
});

X2('katzfd', { pane: true, p: { len: 30 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#a78bfa']], levels: [1.5] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var n = w.length - 1, s = 0, d = 0;
    for (var k = 1; k <= n; k++) { s += Math.abs(w[k] - w[k - 1]); var e = Math.abs(w[k] - w[0]); if (e > d) d = e; }
    if (!(s > 0) || !(d > 0)) return N;
    var ln = Math.log10(n), den = ln + Math.log10(d / s);
    return den > 1e-9 ? ln / den : N;
  }) };
});

X2('higuchifd', { pane: true, p: { len: 100, higk: 10 }, b: { len: [20, 1000], higk: [2, 50] }, plots: [['v', 'line', '#f472b6']], levels: [1.5], range: [1, 2] }, function (C, q) {
  var km = Math.max(2, Math.min(q.higk, Math.floor(q.len / 2)));
  return { v: B19.roll(C.c, q.len, function (x) {
    var N1 = x.length - 1, px = [], py = [];
    for (var k = 1; k <= km; k++) {
      var lk = 0, cm = 0;
      for (var m = 0; m < k; m++) {
        var cnt = Math.floor((N1 - m) / k); if (cnt < 1) continue;
        var s = 0; for (var j = 1; j <= cnt; j++) s += Math.abs(x[m + j * k] - x[m + (j - 1) * k]);
        lk += s * N1 / (cnt * k) / k; cm++;
      }
      if (cm && lk > 0) { px.push(Math.log(1 / k)); py.push(Math.log(lk / cm)); }
    }
    if (px.length < 2) return N;
    var mx = B19.mean(px), my = B19.mean(py), sxy = 0, sxx = 0;
    for (k = 0; k < px.length; k++) { sxy += (px[k] - mx) * (py[k] - my); sxx += (px[k] - mx) * (px[k] - mx); }
    return sxy / sxx;
  }) };
});

X2('petrosianfd', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#60a5fa']] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var n = w.length, nd = 0;
    for (var k = 2; k < n; k++) if ((w[k] - w[k - 1]) * (w[k - 1] - w[k - 2]) < 0) nd++;
    var ln = Math.log10(n); return ln / (ln + Math.log10(n / (n + 0.4 * nd)));
  }) };
});

X2('dfalpha', { pane: true, p: { len: 100 }, b: { len: [32, 1000] }, plots: [['v', 'line', '#facc15']], levels: [0.5] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (r) {
    var n = r.length, m = B19.mean(r), y = new Array(n), cs = 0, px = [], py = [], s, k;
    for (k = 0; k < n; k++) { cs += r[k] - m; y[k] = cs; }
    for (s = 4; s <= Math.floor(n / 4); s *= 2) {
      var nb = Math.floor(n / s), f2 = 0;
      for (var b = 0; b < nb; b++) { var e = B19.ols(y.slice(b * s, b * s + s)).e, t = 0; for (k = 0; k < s; k++) t += e[k] * e[k]; f2 += t / s; }
      var F = Math.sqrt(f2 / nb);
      if (F > 0) { px.push(Math.log(s)); py.push(Math.log(F)); }
    }
    if (px.length < 2) return N;
    var mx = B19.mean(px), my = B19.mean(py), sxy = 0, sxx = 0;
    for (k = 0; k < px.length; k++) { sxy += (px[k] - mx) * (py[k] - my); sxx += (px[k] - mx) * (px[k] - mx); }
    return sxy / sxx;
  }) };
});

X2('hjorth', { pane: true, p: { len: 50 }, b: { len: [10, 1000] }, plots: [['mob', 'line', '#38bdf8'], ['comp', 'line', '#fb923c']] }, function (C, q) {
  var r = B19.lr(C.c), n = r.length, mob = arr(n), comp = arr(n), run = 0;
  function va(w) { return B19.cm(w).m2; }
  for (var i = 0; i < n; i++) {
    if (ok(r[i])) run++; else run = 0;
    if (run < q.len) continue;
    var x = r.slice(i - q.len + 1, i + 1), d1 = [], d2 = [], k;
    for (k = 1; k < x.length; k++) d1.push(x[k] - x[k - 1]);
    for (k = 1; k < d1.length; k++) d2.push(d1[k] - d1[k - 1]);
    var v0 = va(x), v1 = va(d1), v2 = va(d2);
    if (!(v0 > 0) || !(v1 > 0)) continue;
    var m1 = Math.sqrt(v1 / v0); mob[i] = m1; comp[i] = Math.sqrt(v2 / v1) / m1;
  }
  return { mob: mob, comp: comp };
});

/* ---------- trend statistics ---------- */
X2('regtstat', { pane: true, p: { len: 20 }, b: { len: [5, 500] }, plots: [['v', 'hist', '']], levels: [2, 0, -2] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var r = B19.ols(w), sse = 0; for (var k = 0; k < w.length; k++) sse += r.e[k] * r.e[k];
    if (!(sse > 1e-12 * r.syy)) return N;
    return r.b / Math.sqrt(sse / (w.length - 2) / r.sxx);
  }) };
});

X2('mannkendall', { pane: true, p: { len: 30 }, b: { len: [5, 300] }, plots: [['v', 'hist', '']], levels: [1.96, 0, -1.96] }, function (C, q) {
  var n = q.len, sd = Math.sqrt(n * (n - 1) * (2 * n + 5) / 18);
  return { v: B19.roll(C.c, n, function (w) {
    var s = 0; for (var a = 0; a < n - 1; a++) for (var b = a + 1; b < n; b++) s += w[b] > w[a] ? 1 : w[b] < w[a] ? -1 : 0;
    return s > 0 ? (s - 1) / sd : s < 0 ? (s + 1) / sd : 0;
  }) };
});

X2('theilsen', { pane: true, p: { len: 20 }, b: { len: [3, 200] }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var sl = []; for (var a = 0; a < w.length - 1; a++) for (var b = a + 1; b < w.length; b++) sl.push((w[b] - w[a]) / (b - a));
    return B19.med(sl);
  }) };
});

X2('durbinwat', { pane: true, p: { len: 20 }, b: { len: [5, 500] }, plots: [['v', 'line', '#a78bfa']], levels: [2], range: [0, 4] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var e = B19.ols(w).e, a = 0, b = 0; for (var k = 0; k < e.length; k++) { b += e[k] * e[k]; if (k) a += (e[k] - e[k - 1]) * (e[k] - e[k - 1]); }
    return b > 0 ? a / b : N;
  }) };
});

X2('clenowmom', { pane: true, p: { len: 90, ann: 1 }, b: { len: [10, 500], ann: [0, 1] }, plots: [['v', 'line', '#34d399'], ['raw', 'line', 'rgba(156,163,175,.7)']], levels: [0] }, function (C, q) {
  var ppy = B19.ppy(C.t), y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; }), n = y.length, v = arr(n), raw = arr(n), run = 0;
  for (var i = 0; i < n; i++) {
    if (ok(y[i])) run++; else run = 0;
    if (run < q.len) continue;
    var r = B19.ols(y.slice(i - q.len + 1, i + 1)), g = 100 * Math.expm1(q.ann ? r.b * ppy : r.b);
    if (!ok(g)) continue;
    raw[i] = g; v[i] = r.syy > 0 ? g * r.sxy * r.sxy / (r.sxx * r.syy) : 0;
  }
  return { v: v, raw: raw };
});

/* ---------- mean reversion ---------- */
X2('mrhalflife', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) {
  var y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; });
  return { v: B19.roll(y, q.len, function (w) { var r = B19.ar(w); if (!r || !(r.b < 1)) return N; return Math.min(1000, -Math.LN2 / (r.b - 1)); }) };
});

X2('dickeyful', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#fb923c']], levels: [-2.57, -2.86, -3.43] }, function (C, q) {
  var y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; });
  return { v: B19.roll(y, q.len, function (w) { var r = B19.ar(w); if (!r || !(r.sse > 0) || r.m < 3) return N; return (r.b - 1) / Math.sqrt(r.sse / (r.m - 2) / r.sxx); }) };
});

X2('ousscore', { pane: true, p: { len: 60 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [1.25, 0, -1.25] }, function (C, q) {
  var y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; });
  return { v: B19.roll(y, q.len, function (w) {
    var r = B19.ar(w); if (!r || !(r.b > 0 && r.b < 1) || !(r.sse > 0)) return N;
    var m = r.a / (1 - r.b), se = Math.sqrt(r.sse / r.m / (1 - r.b * r.b));
    return (w[w.length - 1] - m) / se;
  }) };
});

X2('modzscore', { pane: true, p: { len: 20 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [3.5, 0, -3.5] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var m = B19.med(w), md = B19.med(w.map(function (x) { return Math.abs(x - m); }));
    return md > 0 ? 0.6745 * (w[w.length - 1] - m) / md : N;
  }) };
});

/* ---------- dispersion ---------- */
X2('coefvar', { pane: true, p: { len: 20 }, b: { len: [2, 1000] }, plots: [['v', 'line', '#60a5fa']] }, function (C, q, L) {
  var s = L.stdev(C.c, q.len), m = L.sma(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(s[i]) && ok(m[i]) && m[i] > 0) o[i] = 100 * s[i] / m[i];
  return { v: o };
});

X2('meanabsdev', { pane: true, p: { len: 20 }, b: { len: [2, 1000] }, plots: [['v', 'line', '#facc15']], fmt: 'price' }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) { var m = B19.mean(w), s = 0; for (var k = 0; k < w.length; k++) s += Math.abs(w[k] - m); return s / w.length; }) };
});

X2('pvcorr', { pane: true, p: { len: 20 }, b: { len: [3, 1000] }, plots: [['v', 'line', '#e879f9']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w, i) {
    var vv = C.v.slice(i - q.len + 1, i + 1), mx = B19.mean(w), my = B19.mean(vv), sxx = 0, syy = 0, sxy = 0;
    for (var k = 0; k < w.length; k++) { var a = w[k] - mx, b = vv[k] - my; sxx += a * a; syy += b * b; sxy += a * b; }
    return sxx > 0 && syy > 0 ? Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))) : N;
  }) };
});

/* ---------- risk and performance ratios of the returns ---------- */
X2('rollmaxdd', { pane: true, p: { len: 100 }, b: { len: [5, 2000] }, plots: [['mdd', 'line', '#ff5a4d'], ['dd', 'line', '#fb923c']], levels: [0] }, function (C, q) {
  var n = C.c.length, mdd = arr(n), dd = arr(n), run = 0;
  for (var i = 0; i < n; i++) {
    if (C.c[i] > 0) run++; else run = 0;
    if (run < q.len) continue;
    var w = C.c.slice(i - q.len + 1, i + 1), d = B19.dd(w), mx = 0, hi = 0;
    for (var k = 0; k < w.length; k++) { if (d[k] > mx) mx = d[k]; if (w[k] > hi) hi = w[k]; }
    mdd[i] = -100 * mx; dd[i] = 100 * (C.c[i] / hi - 1);
  }
  return { mdd: mdd, dd: dd };
});

X2('ddduration', { pane: true, p: {}, plots: [['v', 'line', '#ff5a4d']] }, function (C) {
  var n = C.c.length, o = arr(n), pk = -Infinity, at = 0;
  for (var i = 0; i < n; i++) { if (C.c[i] >= pk) { pk = C.c[i]; at = i; } o[i] = i - at; }
  return { v: o };
});

X2('painindex', { pane: true, p: { len: 100 }, b: { len: [5, 2000] }, plots: [['v', 'line', '#ff5a4d']] }, function (C, q) {
  var pos = C.c.map(function (x) { return x > 0 ? x : N; });
  return { v: B19.roll(pos, q.len, function (w) { return 100 * B19.mean(B19.dd(w)); }) };
});

X2('calmarr', { pane: true, p: { len: 365, ann: 1 }, b: { len: [20, 2000], ann: [0, 1] }, plots: [['v', 'line', '#38bdf8']], levels: [1, 0] }, function (C, q) {
  var ppy = B19.ppy(C.t), pos = C.c.map(function (x) { return x > 0 ? x : N; });
  return { v: B19.roll(pos, q.len + 1, function (w) { var d = B19.dd(w), mx = Math.max.apply(null, d); return mx > 0 ? B19.ret(w, q.ann, ppy) / mx : N; }) };
});

X2('martinratio', { pane: true, p: { len: 365, ann: 1 }, b: { len: [20, 2000], ann: [0, 1] }, plots: [['v', 'line', '#2dd4bf']], levels: [1, 0] }, function (C, q) {
  var ppy = B19.ppy(C.t), pos = C.c.map(function (x) { return x > 0 ? x : N; });
  return { v: B19.roll(pos, q.len + 1, function (w) {
    var d = B19.dd(w), s = 0; for (var k = 0; k < d.length; k++) s += 10000 * d[k] * d[k];
    var ui = Math.sqrt(s / d.length); return ui > 0 ? 100 * B19.ret(w, q.ann, ppy) / ui : N;
  }) };
});

X2('kellyf', { pane: true, p: { len: 60 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var m = B19.cm(w); return m.m2 > 0 ? m.m / m.m2 : N; }) };
});

X2('omegaratio', { pane: true, p: { len: 60, omthr: 0 }, b: { len: [5, 1000], omthr: [-5, 5, 1] }, plots: [['v', 'line', '#34d399']], levels: [1] }, function (C, q) {
  var th = q.omthr / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var a = 0, b = 0; for (var k = 0; k < w.length; k++) { if (w[k] > th) a += w[k] - th; else b += th - w[k]; } return b > 0 ? a / b : N; }) };
});

X2('upsidepot', { pane: true, p: { len: 60 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var a = 0, b = 0; for (var k = 0; k < w.length; k++) { if (w[k] > 0) a += w[k]; else b += w[k] * w[k]; } return b > 0 ? (a / w.length) / Math.sqrt(b / w.length) : N; }) };
});

X2('payoffr', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#facc15']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) {
    var g = 0, ng = 0, l = 0, nl = 0; for (var k = 0; k < w.length; k++) { if (w[k] > 0) { g += w[k]; ng++; } else if (w[k] < 0) { l -= w[k]; nl++; } }
    return ng && nl ? (g / ng) / (l / nl) : N;
  }) };
});

X2('tharpexp', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) {
    var l = 0, nl = 0; for (var k = 0; k < w.length; k++) if (w[k] < 0) { l -= w[k]; nl++; }
    return nl && l > 0 ? B19.mean(w) / (l / nl) : N;
  }) };
});

X2('probsharpe', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#38bdf8']], levels: [95, 50, 5], range: [0, 100] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) {
    var m = B19.cm(w); if (!(m.m2 > 0)) return N;
    var sd = Math.sqrt(m.m2), sr = m.m / sd, g3 = m.m3 / (sd * sd * sd), g4 = m.m4 / (m.m2 * m.m2), den = 1 - g3 * sr + (g4 - 1) / 4 * sr * sr;
    return den > 0 ? 100 * B19.ncdf(sr * Math.sqrt(w.length - 1) / Math.sqrt(den)) : N;
  }) };
});

X2('histvar', { pane: true, p: { len: 100, varconf: 95 }, b: { len: [10, 1000], varconf: [80, 99.9, 1] }, plots: [['v', 'line', '#ff5a4d']], levels: [0] }, function (C, q) {
  var p = (100 - q.varconf) / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { return 100 * B19.q(B19.srt(w), p); }) };
});

X2('expshort', { pane: true, p: { len: 100, varconf: 95 }, b: { len: [10, 1000], varconf: [80, 99.9, 1] }, plots: [['v', 'line', '#ff5a4d']], levels: [0] }, function (C, q) {
  var p = (100 - q.varconf) / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { return 100 * B19.tail(B19.srt(w), p, -1); }) };
});

X2('tailratio', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#a78bfa']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var s = B19.srt(w), lo = Math.abs(B19.q(s, 0.05)); return lo > 0 ? Math.abs(B19.q(s, 0.95)) / lo : N; }) };
});

X2('rachevratio', { pane: true, p: { len: 100, racht: 5 }, b: { len: [10, 1000], racht: [1, 25, 1] }, plots: [['v', 'line', '#f472b6']], levels: [1] }, function (C, q) {
  var p = q.racht / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var s = B19.srt(w), lo = B19.tail(s, p, -1), hi = B19.tail(s, 1 - p, 1); return lo < 0 ? hi / -lo : N; }) };
});

/* ---------- events ---------- */
X2('cusumflt', { p: { len: 50, mult: 2 }, b: { len: [5, 1000], mult: [0.5, 10, 1] }, plots: [],
  shapes: [{ key: 'up', below: true, color: '#34d399', text: 'U' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'D' }] }, function (C, q, L) {
  var r = B19.lr(C.c), sd = L.stdev(r, q.len), n = r.length, up = arr(n), dn = arr(n), sp = 0, sm = 0;
  for (var i = 0; i < n; i++) {
    if (!ok(r[i]) || !ok(sd[i])) continue;
    var h = q.mult * sd[i];
    sp = Math.max(0, sp + r[i]); sm = Math.min(0, sm + r[i]);
    if (sp > h) { sp = 0; up[i] = 1; }
    if (sm < -h) { sm = 0; dn[i] = 1; }
  }
  return { up: up, dn: dn };
});

/* batch 20: Bitcoin long-cycle valuation from price alone, and calendar / seasonality measures; each written from its author's published method (no code copied) */
var B20 = {
  GEN: 1230940800,                                   /* 2009-01-03 00:00 UTC: the day of the genesis block (power-law time axis) */
  /* Bitcoin block-height anchors: genesis block, then the four halvings (heights 210 000 · k) at their UTC times;
     later halvings are projected at the 600 s target block time */
  HT: [1231006505, 1354116278, 1468082773, 1589225023, 1713571767],
  HREAL: 4,                                          /* halvings 1..4 are real; HT[5] onwards are projections */
  epoch: function (k) { var H = B20.HT; return k < H.length ? H[k] : H[H.length - 1] + (k - H.length + 1) * 210000 * 600; },
  height: function (t) {                             /* block height at time t, linear between the anchors */
    if (!(t > B20.HT[0])) return 0;
    for (var k = 0; ; k++) { var a = B20.epoch(k), b = B20.epoch(k + 1); if (t < b) return 210000 * (k + (t - a) / (b - a)); if (k > 60) return 210000 * 60; }
  },
  supply: function (t) {                             /* coins issued up to time t: 50 per block, halved every 210 000 blocks */
    var h = B20.height(t), s = 0, r = 50, e = 0;
    while (h > 210000 && e < 64) { s += 210000 * r; h -= 210000; r /= 2; e++; }
    return s + h * r;
  },
  /* PlanB (2019): ln(market value) = 3.3 ln(SF) + 14.6, SF = stock / coins issued in the last 365 days; model price = value / stock */
  s2f: function (t) {
    var s = B20.supply(t), f = s - B20.supply(t - 365 * 86400);
    if (!(s > 0) || !(f > 0)) return N;
    return Math.exp(14.6) * Math.pow(s / f, 3.3) / s;
  },
  days: function (t) { return Math.floor(t / 86400); },
  wday: function (t) { return ((Math.floor(t / 86400) + 4) % 7 + 7) % 7; },          /* 0 = Sunday … 6 = Saturday (UTC) */
  mkey: function (t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); },
  bars: function (C, days) { return Math.max(1, Math.round(days * 86400 / L.barSec(C.t))); },
  ret: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) if (c[i - 1] > 0 && ok(c[i])) o[i] = (c[i] / c[i - 1] - 1) * 100; return o; },
  /* mean of the last `m` values seen per group, before the current bar: returns per-bar { cur (own group), grp (all group means) } */
  groups: function (x, g, ng, m, need) {
    var n = x.length, q = [], sm = [], cur = arr(n), all = arr(n), i, k;
    for (k = 0; k < ng; k++) { q.push([]); sm.push(0); }
    for (i = 0; i < n; i++) {
      var gi = g[i];
      if (gi >= 0) {
        if (q[gi].length >= need) cur[i] = sm[gi] / q[gi].length;
        var s = 0, c = 0; for (k = 0; k < ng; k++) if (q[k].length >= need) { s += sm[k] / q[k].length; c++; }
        if (c && ok(cur[i])) all[i] = s / c;
      }
      if (gi >= 0 && ok(x[i])) { q[gi].push(x[i]); sm[gi] += x[i]; if (q[gi].length > m) sm[gi] -= q[gi].shift(); }
    }
    return { cur: cur, all: all };
  },
  /* completed calendar-month returns: R[k] for month key k = last close of k / last close of k-1 - 1 (%), and lc = last close per key */
  months: function (C) {
    var n = C.c.length, lc = {}, keys = [], i;
    for (i = 0; i < n; i++) { var k = B20.mkey(C.t[i]); if (!(k in lc)) keys.push(k); lc[k] = C.c[i]; }
    return { lc: lc, keys: keys };
  },
  /* expanding least-squares fit of log10(close) on log10(days since 2009-01-03) (power law), stable running co-moments */
  plfit: function (C, minp) {
    var n = C.c.length, a = arr(n), b = arr(n), sd = arr(n), x = arr(n), y = arr(n), m = 0, mx = 0, my = 0, cxx = 0, cxy = 0, cyy = 0;
    for (var i = 0; i < n; i++) {
      var d = (C.t[i] - B20.GEN) / 86400;
      if (d > 0 && C.c[i] > 0) {
        x[i] = Math.log(d) / Math.LN10; y[i] = Math.log(C.c[i]) / Math.LN10; m++;
        var dx = x[i] - mx; mx += dx / m; var dy = y[i] - my; my += dy / m;
        cxx += dx * (x[i] - mx); cxy += dx * (y[i] - my); cyy += dy * (y[i] - my);
      }
      if (m >= minp && cxx > 0) { b[i] = cxy / cxx; a[i] = my - b[i] * mx; sd[i] = Math.sqrt(Math.max(0, (cyy - b[i] * cxy) / m)); }
    }
    return { a: a, b: b, sd: sd, x: x, y: y };
  },
  /* incremental convex hull of points with rising x; best(s) = max (upper) or min (lower) of y - s·x over all points so far */
  hull: function (upper) {
    var X = [], Y = [];
    return {
      add: function (x, y) {
        while (X.length >= 2) {
          var k = X.length, cr = (X[k - 1] - X[k - 2]) * (y - Y[k - 2]) - (Y[k - 1] - Y[k - 2]) * (x - X[k - 2]);
          if (upper ? cr >= 0 : cr <= 0) { X.pop(); Y.pop(); } else break;
        }
        X.push(x); Y.push(y);
      },
      best: function (s) {
        var lo = 0, hi = X.length - 1;
        while (lo < hi) {                       /* first vertex whose next edge no longer improves y - s·x */
          var md = (lo + hi) >> 1, e = (Y[md + 1] - Y[md]) / (X[md + 1] - X[md]);
          if (upper ? e > s : e < s) lo = md + 1; else hi = md;
        }
        return Y[lo] - s * X[lo];
      }
    };
  },
  /* Meeus, Astronomical Algorithms ch. 49: time (unix s, UT ≈ TT - 69 s) of the new moon (f = 0) or full moon (f = 0.5) of lunation k */
  moon: function (k, f) {
    k += f; var T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T, R = Math.PI / 180;
    var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var M = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * R;
    var Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * R;
    var F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * R;
    var Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * R, s = Math.sin;
    var c = f ? [-0.40614, 0.17302, 0.01614, 0.01043, 0.00734, -0.00515, 0.00209] : [-0.40720, 0.17241, 0.01608, 0.01039, 0.00739, -0.00514, 0.00208];
    jde += c[0] * s(Mp) + c[1] * E * s(M) + c[2] * s(2 * Mp) + c[3] * s(2 * F) + c[4] * E * s(Mp - M) + c[5] * E * s(Mp + M) + c[6] * E * E * s(2 * M)
      - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M) - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F)
      + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om);
    return (jde - 2440587.5) * 86400 - 69;
  },
  /* index of the bar that holds time T (t[i] <= T < t[i] + bar), or -1 */
  barAt: function (t, T, bs) {
    var lo = 0, hi = t.length - 1, r = -1;
    while (lo <= hi) { var md = (lo + hi) >> 1; if (t[md] <= T) { r = md; lo = md + 1; } else hi = md - 1; }
    return r >= 0 && T < t[r] + bs ? r : -1;
  }
};

/* ---------- Bitcoin long cycle ---------- */
X2('pibottom', { p: { fast: 150, slow: 471, mult: 0.745 }, plots: [['a', 'line', '#38bdf8'], ['b', 'line', '#34d399']], shapes: [{ key: 'bot', below: true, color: '#34d399', text: 'Bottom' }] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.c, B20.bars(C, q.slow)), b = L.ema(C.c, B20.bars(C, q.fast)), bot = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i])) a[i] *= q.mult;
  for (i = 1; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && b[i] < a[i] && b[i - 1] >= a[i - 1]) bot[i] = 1;
  return { a: a, b: b, bot: bot };
});

X2('btclogreg', { p: { mult: 2 }, plots: [['mid', 'line', '#facc15'], ['u1', 'line', '#fb923c'], ['l1', 'line', '#34d399'], ['u2', 'line', '#ff5a4d'], ['l2', 'line', '#38bdf8']] }, function (C, q) {
  var n = C.c.length, f = B20.plfit(C, 100), o = { mid: arr(n), u1: arr(n), l1: arr(n), u2: arr(n), l2: arr(n) };
  for (var i = 0; i < n; i++) {
    if (!ok(f.b[i]) || !ok(f.x[i])) continue;
    var m = f.a[i] + f.b[i] * f.x[i], s = f.sd[i];
    o.mid[i] = Math.pow(10, m); o.u1[i] = Math.pow(10, m + s); o.l1[i] = Math.pow(10, m - s); o.u2[i] = Math.pow(10, m + q.mult * s); o.l2[i] = Math.pow(10, m - q.mult * s);
  }
  return o;
});

X2('btcplcorr', { p: {}, plots: [['top', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['floor', 'line', '#34d399']], band: ['top', 'floor', 'rgba(250,204,21,.06)'] }, function (C) {
  var n = C.c.length, f = B20.plfit(C, 100), up = B20.hull(true), dn = B20.hull(false), top = arr(n), mid = arr(n), fl = arr(n);
  for (var i = 0; i < n; i++) {
    if (ok(f.x[i])) { up.add(f.x[i], f.y[i]); dn.add(f.x[i], f.y[i]); }
    if (!ok(f.b[i]) || !ok(f.x[i])) continue;
    var b = f.b[i], bx = b * f.x[i];
    mid[i] = Math.pow(10, f.a[i] + bx); top[i] = Math.pow(10, bx + up.best(b)); fl[i] = Math.pow(10, bx + dn.best(b));
  }
  return { top: top, mid: mid, floor: fl };
});

X2('btcs2f', { free: true, p: {}, plots: [['v', 'line', '#e879f9']] }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) o[i] = B20.s2f(C.t[i]);
  return { v: o };
});

X2('btcs2fdev', { pane: true, p: {}, plots: [['v', 'line', '#e879f9']], levels: [1] }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) { var m = B20.s2f(C.t[i]); if (ok(m) && m > 0 && ok(C.c[i])) o[i] = C.c[i] / m; }
  return { v: o };
});

X2('halvprog', { pane: true, p: {}, plots: [['v', 'line', '#f59e0b']], levels: [25, 50, 75], range: [0, 100] }, function (C) {
  var n = C.c.length, o = arr(n), k = 0;
  for (var i = 0; i < n; i++) {
    var t = C.t[i]; if (!(t >= B20.HT[0])) continue;
    while (t >= B20.epoch(k + 1)) k++;
    var a = B20.epoch(k), b = B20.epoch(k + 1); o[i] = 100 * (t - a) / (b - a);
  }
  return { v: o };
});

X2('halvmarks', { sparse: true, p: {}, plots: [], shapes: [{ key: 'h', below: false, color: '#f59e0b', text: 'Halving' }] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), bs = L.barSec(C.t);
  for (var k = 1; k <= B20.HREAL; k++) { var r = B20.barAt(C.t, B20.HT[k], bs); if (r >= 0) o[r] = 1; }
  return { h: o };
});

X2('halvroi', { sparse: true, pane: true, p: {}, plots: [['v', 'line', '#f59e0b']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), bs = L.barSec(C.t), ref = N, k = 0;
  for (var i = 0; i < n; i++) {
    while (k < B20.HREAL && B20.HT[k + 1] < C.t[i] + bs) {     /* a halving that falls in this bar or before it */
      k++; var r = B20.barAt(C.t, B20.HT[k], bs); ref = r >= 0 && r <= i ? C.c[r] : N;
    }
    if (ok(ref) && ref > 0 && ok(C.c[i])) o[i] = C.c[i] / ref;
  }
  return { v: o };
});

X2('athdays', { pane: true, p: {}, plots: [['v', 'line', '#ff5a4d']], levels: [0] }, function (C) {
  var n = C.c.length, o = arr(n), mx = -Infinity, at = -1;
  for (var i = 0; i < n; i++) { if (C.h[i] > mx) { mx = C.h[i]; at = i; } if (at >= 0) o[i] = (C.t[i] - C.t[at]) / 86400; }
  return { v: o };
});

X2('wma200heat', { pane: true, p: { weeks: 200, chgweeks: 4 }, b: { weeks: [1, 400], chgweeks: [1, 52] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, ma = L.sma(C.c, B20.bars(C, q.weeks * 7)), k = B20.bars(C, q.chgweeks * 7), o = arr(n);
  for (var i = k; i < n; i++) if (ok(ma[i]) && ok(ma[i - k]) && ma[i - k] > 0) o[i] = (ma[i] / ma[i - k] - 1) * 100;
  return { v: o };
});

X2('profdays', { pane: true, p: {}, plots: [['v', 'line', '#34d399']], levels: [50], range: [0, 100] }, function (C) {
  var n = C.c.length, o = arr(n), s = [], i, rk = {}, u = 0, fw, cnt = 0;
  for (i = 0; i < n; i++) if (ok(C.c[i])) s.push(C.c[i]);
  s.sort(function (a, b) { return a - b; });
  for (i = 0; i < s.length; i++) if (i === 0 || s[i] !== s[i - 1]) rk[s[i]] = ++u;
  fw = new Array(u + 1).fill(0);
  for (i = 0; i < n; i++) {
    if (!ok(C.c[i])) continue;
    var r = rk[C.c[i]], below = 0, j;
    for (j = r - 1; j > 0; j -= j & -j) below += fw[j];                  /* closes strictly lower than this one */
    for (j = r; j <= u; j += j & -j) fw[j]++;
    cnt++; o[i] = 100 * below / cnt;
  }
  return { v: o };
});

/* ---------- calendar and seasonality ---------- */
X2('seasdow', { pane: true, p: { samples: 52 }, b: { samples: [1, 500] }, plots: [['avg', 'hist', ''], ['base', 'line', '#9ca3af']], levels: [0] }, function (C, q) {
  var n = C.c.length, g = C.t.map(B20.wday), r = B20.groups(B20.ret(C.c), g, 7, q.samples, Math.min(3, q.samples));
  return { avg: r.cur, base: r.all };
});

X2('seashod', { sparse: true, pane: true, p: { samples: 30 }, b: { samples: [1, 500] }, plots: [['avg', 'hist', ''], ['base', 'line', '#9ca3af']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, bs = L.barSec(C.t);
  if (bs >= 86400) return { avg: arr(n), base: arr(n) };
  var g = C.t.map(function (t) { return Math.floor((((t % 86400) + 86400) % 86400) / 3600); }), r = B20.groups(B20.ret(C.c), g, 24, q.samples, Math.min(3, q.samples));
  return { avg: r.cur, base: r.all };
});

X2('hodvola', { sparse: true, pane: true, p: { samples: 30 }, b: { samples: [1, 500] }, plots: [['v', 'line', '#fb923c']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, bs = L.barSec(C.t), o = arr(n), rg = arr(n), i;
  if (bs >= 86400) return { v: o };
  for (i = 0; i < n; i++) if (C.o[i] > 0) rg[i] = (C.h[i] - C.l[i]) / C.o[i] * 100;
  var g = C.t.map(function (t) { return Math.floor((((t % 86400) + 86400) % 86400) / 3600); }), r = B20.groups(rg, g, 24, q.samples, Math.min(3, q.samples));
  for (i = 0; i < n; i++) if (ok(r.cur[i]) && ok(r.all[i]) && r.all[i] > 0) o[i] = r.cur[i] / r.all[i];
  return { v: o };
});

X2('wkendrng', { pane: true, p: { weeks: 12 }, b: { weeks: [1, 260] }, plots: [['v', 'line', '#a78bfa']], levels: [1] }, function (C, q) {
  var n = C.c.length, W = B20.bars(C, q.weeks * 7), o = arr(n), se = 0, ce = 0, sw = 0, cw = 0, rg = arr(n), we = [], i;
  for (i = 0; i < n; i++) { if (C.o[i] > 0) rg[i] = (C.h[i] - C.l[i]) / C.o[i] * 100; var d = B20.wday(C.t[i]); we.push(d === 0 || d === 6); }
  for (i = 0; i < n; i++) {
    if (ok(rg[i])) { if (we[i]) { se += rg[i]; ce++; } else { sw += rg[i]; cw++; } }
    var j = i - W; if (j >= 0 && ok(rg[j])) { if (we[j]) { se -= rg[j]; ce--; } else { sw -= rg[j]; cw--; } }
    if (i >= W - 1 && ce > 0 && cw > 0 && sw > 1e-12) o[i] = (se / ce) / (sw / cw);
  }
  return { v: o };
});

X2('tomeffect', { pane: true, p: { days: 730 }, b: { days: [30, 5000] }, plots: [['tom', 'line', '#34d399'], ['rest', 'line', '#9ca3af']], levels: [0] }, function (C, q) {
  var n = C.c.length, W = B20.bars(C, q.days), r = B20.ret(C.c), tm = [], tom = arr(n), rest = arr(n), st = 0, ct = 0, sr = 0, cr = 0, i;
  for (i = 0; i < n; i++) {
    var d = new Date(C.t[i] * 1000), dm = d.getUTCDate(), nx = new Date(C.t[i] * 1000 + 86400000).getUTCDate();
    tm.push(dm <= 3 || nx === 1);
  }
  for (i = 0; i < n; i++) {
    if (i >= W && ct > 0 && cr > 0) { tom[i] = st / ct; rest[i] = sr / cr; }
    if (ok(r[i])) { if (tm[i]) { st += r[i]; ct++; } else { sr += r[i]; cr++; } }      /* the next bar averages bars i-W+1 .. i */
    var k = i - W; if (k >= 0 && ok(r[k])) { if (tm[k]) { st -= r[k]; ct--; } else { sr -= r[k]; cr--; } }
  }
  return { tom: tom, rest: rest };
});

X2('halloween', { pane: true, p: {}, plots: [['win', 'line', '#38bdf8'], ['sum', 'line', '#fb923c']], levels: [0] }, function (C) {
  var n = C.c.length, M = B20.months(C), win = arr(n), sum = arr(n), sw = 0, cw = 0, ss = 0, cs = 0, done = {}, i;
  for (i = 0; i < n; i++) {
    var k = B20.mkey(C.t[i]);
    if (!done[k]) {                                   /* entering month k: every month before it is complete */
      done[k] = 1; var p = k - 1;
      if ((p in M.lc) && ((p - 1) in M.lc) && M.lc[p - 1] > 0) {
        var R = (M.lc[p] / M.lc[p - 1] - 1) * 100, mo = ((p % 12) + 12) % 12;
        if (mo >= 4 && mo <= 9) { ss += R; cs++; } else { sw += R; cw++; }
      }
    }
    if (cw) win[i] = sw / cw; if (cs) sum[i] = ss / cs;
  }
  return { win: win, sum: sum };
});

X2('seasmoy', { pane: true, p: {}, plots: [['avg', 'hist', ''], ['mtd', 'line', '#38bdf8']], levels: [0] }, function (C) {
  var n = C.c.length, lc = {}, s = [], c = [], avg = arr(n), mtd = arr(n), cur = null, i;
  for (i = 0; i < 12; i++) { s.push(0); c.push(0); }
  for (i = 0; i < n; i++) {
    var k = B20.mkey(C.t[i]);
    if (k !== cur) {                                  /* month cur is complete: add its return to its calendar month */
      if (cur !== null && ((cur - 1) in lc) && lc[cur - 1] > 0) { var mo = ((cur % 12) + 12) % 12; s[mo] += (lc[cur] / lc[cur - 1] - 1) * 100; c[mo]++; }
      cur = k;
    }
    lc[k] = C.c[i];
    var m = ((k % 12) + 12) % 12;
    if (c[m]) avg[i] = s[m] / c[m];
    if (((k - 1) in lc) && lc[k - 1] > 0) mtd[i] = (C.c[i] / lc[k - 1] - 1) * 100;
  }
  return { avg: avg, mtd: mtd };
});

X2('seasytd', { pane: true, p: {}, plots: [['ytd', 'line', '#38bdf8'], ['avg', 'line', '#facc15']], levels: [0] }, function (C) {
  var n = C.c.length, ytd = arr(n), avg = arr(n), Y = {}, done = [], cy = null, ref = N, i;
  for (i = 0; i < n; i++) {
    var y = new Date(C.t[i] * 1000).getUTCFullYear(), off = C.t[i] - Date.UTC(y, 0, 1) / 1000;
    if (y !== cy) { if (cy !== null && Y[cy]) done.push(Y[cy]); ref = cy === y - 1 && i > 0 ? C.c[i - 1] : N; cy = y; }
    if (ok(ref) && ref > 0 && ok(C.c[i])) { ytd[i] = (C.c[i] / ref - 1) * 100; (Y[y] = Y[y] || { o: [], v: [] }).o.push(off); Y[y].v.push(ytd[i]); }
    var s = 0, c = 0;
    for (var k = 0; k < done.length; k++) {           /* past years: their YTD at the last bar not later in the year than this one */
      var A = done[k], lo = 0, hi = A.o.length - 1, r = -1;
      while (lo <= hi) { var md = (lo + hi) >> 1; if (A.o[md] <= off) { r = md; lo = md + 1; } else hi = md - 1; }
      if (r >= 0) { s += A.v[r]; c++; }
    }
    if (c) avg[i] = s / c;
  }
  return { ytd: ytd, avg: avg };
});

X2('moonphase', { sparse: true, p: {}, plots: [], shapes: [{ key: 'full', below: false, color: '#facc15', text: '○' }, { key: 'new', below: true, color: '#9ca3af', text: '●' }] }, function (C, q, L) {
  var n = C.c.length, fu = arr(n), nw = arr(n); if (!n) return { full: fu, 'new': nw };
  var bs = L.barSec(C.t), k0 = Math.floor((C.t[0] / 86400 / 365.25 + 1970 - 2000) * 12.3685) - 2, k1 = Math.ceil((C.t[n - 1] / 86400 / 365.25 + 1970 - 2000) * 12.3685) + 2;
  for (var k = k0; k <= k1; k++) {
    var a = B20.barAt(C.t, B20.moon(k, 0), bs), b = B20.barAt(C.t, B20.moon(k, 0.5), bs);
    if (a >= 0) nw[a] = 1; if (b >= 0) fu[b] = 1;
  }
  return { full: fu, 'new': nw };
});

/* batch 21: Technical Analysis of Stocks & Commodities (1990-2004): price-target, reverse-engineered and candle-balance studies; each written from its author's published method (no code copied) */
var B21 = {
  /* Gimelfarb's bull / bear power of one bar from its open, high, low, close and the previous close (TASC Oct 2003) */
  power: function (o, h, l, c, p) {
    var M = Math.max;
    if (c < o) return p < o ? [M(h - p, c - l), h - l] : [M(h - o, c - l), M(p - o, h - l)];
    if (c > o) return p > o ? [h - l, M(p - l, h - c)] : [M(o - p, h - l), M(o - l, h - c)];
    if (h - c > c - l) return p < o ? [M(h - p, c - l), h - l] : [h - o, M(p - o, h - l)];
    if (h - c < c - l) return p > o ? [h - l, M(p - l, h - c)] : [M(o - p, h - l), o - l];
    if (p > o) return [M(h - o, c - l), M(p - o, h - l)];
    if (p < o) return [M(o - p, h - l), M(o - l, h - c)];
    return [h - l, h - l];
  },
  up: function (x, i) { return ok(x[i]) && ok(x[i - 1]) && x[i] > x[i - 1]; },
  dn: function (x, i) { return ok(x[i]) && ok(x[i - 1]) && x[i] < x[i - 1]; }
};

X2('bogiepx', { pane: true, p: { fast: 10, slow: 20 }, b: { fast: [2, 200], slow: [3, 400] }, plots: [['pct', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, x = q.fast, y = q.slow, o = arr(n), i;
  if (x === y) return { pct: o };
  var sx = L.sum(C.c, x - 1), sy = L.sum(C.c, y - 1);
  for (i = 0; i < n; i++) {
    var a = x > 1 ? sx[i] : 0, b = y > 1 ? sy[i] : 0;
    if (!ok(a) || !ok(b) || !(C.c[i] > 0) || i < Math.max(x, y) - 2) continue;
    o[i] = 100 * ((y * a - x * b) / (x - y) - C.c[i]) / C.c[i];
  }
  return { pct: o };
});

X2('bbtarget', { p: { len: 20, mult: 2 }, b: { len: [10, 300], mult: [0.5, 3, 1] }, plots: [['up', 'line', '#ff5a4d'], ['dn', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, m = q.len - 1, k = q.mult, up = arr(n), dn = arr(n), den = m - k * k;
  if (!(den > 0)) return { up: up, dn: dn };
  var mu = L.sma(C.c, m), sd = L.stdev(C.c, m), f = Math.sqrt(q.len / den);
  for (var i = 0; i < n; i++) if (ok(mu[i]) && ok(sd[i])) { up[i] = mu[i] + k * sd[i] * f; dn[i] = mu[i] - k * sd[i] * f; }
  return { up: up, dn: dn };
});

X2('revrsi', { p: { rsi: 14, hi: 70, lo: 30 }, b: { rsi: [2, 100], hi: [51, 95], lo: [5, 49] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#94a3b8'], ['dn', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, ch = L.change(C.c), u = arr(n), d = arr(n), i;
  for (i = 1; i < n; i++) { u[i] = Math.max(ch[i], 0); d[i] = Math.max(-ch[i], 0); }
  var au = L.rma(u, q.rsi), ad = L.rma(d, q.rsi), out = {}, lv = { up: q.hi, mid: 50, dn: q.lo };
  for (var key in lv) {
    var V = lv[key], o = arr(n);
    for (i = 0; i < n; i++) {
      if (!ok(au[i]) || !ok(ad[i])) continue;
      var x = (q.rsi - 1) * (ad[i] * V / (100 - V) - au[i]), p = x >= 0 ? C.c[i] + x : C.c[i] + x * (100 - V) / V;
      if (p > 0 && Math.abs(p - C.c[i]) <= C.c[i] / 2) o[i] = p;
    }
    out[key] = o;
  }
  return out;
});

X2('ics', { pane: true, p: { len: 55, ma: 24 }, b: { len: [10, 300], ma: [2, 100] }, plots: [['ics', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, B = arr(n), Ls = arr(n), Us = arr(n), w = arr(n), i;
  for (i = 0; i < n; i++) {
    var o = C.o[i], h = C.h[i], l = C.l[i], c = C.c[i];
    B[i] = Math.abs(o - c); Ls[i] = c >= o ? o - l : c - l; Us[i] = c >= o ? h - c : h - o;
  }
  var mB = L.sma(B, q.len), sB = L.stdev(B, q.len), mL = L.sma(Ls, q.len), sL = L.stdev(Ls, q.len), mU = L.sma(Us, q.len), sU = L.stdev(Us, q.len);
  for (i = 0; i < n; i++) {
    if (!ok(mB[i]) || !ok(sB[i]) || !ok(mL[i]) || !ok(sL[i]) || !ok(mU[i]) || !ok(sU[i])) continue;
    var bt = mB[i] - sB[i] / 2, bT = mB[i] + sB[i] / 2, lt = mL[i] - sL[i] / 2, lT = mL[i] + sL[i] / 2, ut = mU[i] - sU[i] / 2, uT = mU[i] + sU[i] / 2;
    var O = C.o[i], Cc = C.c[i], b = B[i], ls = Ls[i], us = Us[i], s = 0;
    if (Cc === O) s += us >= ls ? 64 : -64;
    else s += (Cc > O ? 1 : -1) * (b <= bt ? 80 : (b <= bT ? 96 : 112));
    s += (Cc >= O ? -4 : 4) * (ls === 0 ? 3 : (ls > 0 && ls < lt ? 2 : (ls > lt && ls <= lT ? 1 : 0)));
    s += (Cc >= O ? 1 : -1) * (us > 0 && us <= ut ? 4 : (us > ut && us <= uT ? 8 : (us > uT ? 12 : 0)));
    w[i] = s;
  }
  return { ics: L.sma(L.sma(w, q.ma), q.ma) };
});

X2('bbbal', { pane: true, p: { ema: 20, ma: 30 }, b: { ema: [2, 200], ma: [1, 200] }, plots: [['bbb', 'line', '#38bdf8']], levels: [0],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'Buy' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'Sell' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 1; i < n; i++) { var pw = B21.power(C.o[i], C.h[i], C.l[i], C.c[i], C.c[i - 1]); bu[i] = pw[0]; be[i] = pw[1]; }
  var bbb = L.sma(L.map2(L.ema(bu, q.ema), L.ema(be, q.ema), function (a, b) { return a - b; }), q.ma);
  for (i = 2; i < n; i++) {
    if (B21.up(bbb, i) && !B21.up(bbb, i - 1) && ok(bbb[i - 2]) && bbb[i] < 0) buy[i] = 1;
    if (B21.dn(bbb, i) && !B21.dn(bbb, i - 1) && ok(bbb[i - 2]) && bbb[i] > 0) sell[i] = 1;
  }
  return { bbb: bbb, buy: buy, sell: sell };
});

X2('trsv', { pane: true, p: { mult: 1.5 }, b: { mult: [1, 10, 1] }, plots: [['v', 'hist', '#a78bfa']], shapes: [{ key: 'spike', below: true, color: '#facc15', text: 'V' }] }, function (C, q, L) {
  var n = C.c.length, tr = L.tr(C.h, C.l, C.c), v = arr(n), sp = arr(n), i;
  for (i = 0; i < n; i++) if (tr[i] > 0 && ok(C.v[i])) v[i] = C.v[i] / tr[i];
  for (i = 1; i < n; i++) if (ok(v[i]) && v[i - 1] > 0 && v[i] > q.mult * v[i - 1]) sp[i] = 1;
  return { v: v, spike: sp };
});

X2('landry220', { p: { ema: 20 }, b: { ema: [2, 200] }, plots: [['e', 'line', '#facc15']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'Buy' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'Sell' }, { key: 'ex', below: false, color: '#94a3b8', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.ema), buy = arr(n), sell = arr(n), ex = arr(n), pos = 0, H = C.h, Lo = C.l;
  for (var i = 2; i < n; i++) {
    if (!ok(e[i]) || !ok(e[i - 1]) || !ok(e[i - 2])) continue;
    if (pos === 1) { if (Lo[i] <= e[i]) { ex[i] = 1; pos = 0; } continue; }
    if (pos === -1) { if (H[i] >= e[i]) { ex[i] = 1; pos = 0; } continue; }
    if (Lo[i - 1] > e[i - 1] && Lo[i - 2] > e[i - 2] && H[i] > Math.max(H[i - 1], H[i - 2])) { buy[i] = 1; pos = 1; }
    else if (H[i - 1] < e[i - 1] && H[i - 2] < e[i - 2] && Lo[i] < Math.min(Lo[i - 1], Lo[i - 2])) { sell[i] = 1; pos = -1; }
  }
  return { e: e, buy: buy, sell: sell, ex: ex };
});

X2('brkrange', { pane: true, p: { brklb: 4 }, b: { brklb: [2, 100] }, plots: [['v', 'hist', '#38bdf8']], shapes: [{ key: 'brk', below: true, color: '#34d399', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, k = q.brklb, hh = L.back(L.highest(C.h, k), 1), v = arr(n), brk = arr(n), last = -1;
  for (var i = 0; i < n; i++) {
    if (!ok(hh[i])) continue;
    var ev = C.h[i] > hh[i], bs = last >= 0 ? i - 1 - last : -1;
    v[i] = ev && bs >= k ? bs : 0;
    if (v[i] > 0) brk[i] = 1;
    if (ev) last = i;
  }
  return { v: v, brk: brk };
});

X2('tfssys', { p: { len: 50, tfsvol: 7, fast: 25, slow: 200 }, b: { len: [2, 300], tfsvol: [1, 100], fast: [2, 200], slow: [3, 400] }, plots: [['tether', 'line', '#facc15']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'Buy' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'Exit' }] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), t = arr(n), sv = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) { if (ok(hh[i]) && ok(ll[i])) t[i] = (hh[i] + ll[i]) / 2; sv[i] = C.c[i] > C.o[i] ? C.v[i] : C.c[i] < C.o[i] ? -C.v[i] : 0; }
  var vo = L.sma(sv, q.tfsvol), mbo = L.map2(L.sma(C.c, q.fast), L.sma(C.c, q.slow), function (a, b) { return a - b; });
  for (i = 1; i < n; i++) {
    if (!ok(t[i]) || !ok(t[i - 1])) continue;
    var cu = C.c[i] > t[i] && C.c[i - 1] <= t[i - 1], cd = C.c[i] < t[i] && C.c[i - 1] >= t[i - 1];
    if (cu && vo[i] > 0 && ok(mbo[i]) && ok(mbo[i - 1]) && mbo[i] > mbo[i - 1]) buy[i] = 1;
    if (cd) sell[i] = 1;
  }
  return { tether: t, buy: buy, sell: sell };
});

X2('cringdev', { pane: true, p: { len: 40 }, b: { len: [2, 250] }, plots: [['osc', 'line', '#38bdf8']], levels: [-100, 0, 100], range: [-105, 105] }, function (C, q, L) {
  var n = C.c.length, pd = L.map2(C.c, L.ema(C.c, q.len), function (a, b) { return a - b; }), hi = L.highest(pd, 2 * q.len), lo = L.lowest(pd, 2 * q.len), o = arr(n);
  for (var i = 0; i < n; i++) if (i >= 2 * q.len - 1 && ok(pd[i - 2 * q.len + 1]) && ok(pd[i]) && hi[i] > lo[i]) o[i] = (pd[i] - lo[i]) * 200 / (hi[i] - lo[i]) - 100;
  return { osc: o };
});

X2('hadiff', { pane: true, p: { ma: 3 }, b: { ma: [1, 50] }, plots: [['d', 'hist', '#38bdf8'], ['s', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, d = arr(n), ho = N, hc = N;
  for (var i = 0; i < n; i++) {
    var c4 = (C.o[i] + C.h[i] + C.l[i] + C.c[i]) / 4;
    ho = i === 0 ? (C.o[0] + C.c[0]) / 2 : (ho + hc) / 2; hc = c4;
    d[i] = hc - ho;
  }
  return { d: d, s: L.sma(d, q.ma) };
});

X2('ie2', { p: { len: 15 }, b: { len: [3, 300] }, plots: [['ie', 'line', '#a78bfa']] }, function (C, q, L) {
  var lr = L.linreg(C.c, q.len, 0), lr1 = L.linreg(C.c, q.len, 1), ma = L.sma(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(lr[i]) && ok(lr1[i]) && ok(ma[i])) o[i] = (ma[i] + (lr[i] - lr1[i]) + lr[i]) / 2;
  return { ie: o };
});

X2('armsvama', { p: { len: 20, inc: 0.67, vamavol: 50 }, b: { len: [2, 200], inc: [0.05, 5, 1], vamavol: [5, 500] }, plots: [['vama', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, av = L.sma(C.v, q.vamavol), o = arr(n), N0 = q.len;
  for (var i = 0; i < n; i++) {
    if (!ok(av[i])) continue;
    var inc = q.inc * av[i], cum = 0, s = 0, done = false;
    for (var j = i; j >= 0 && j > i - 500; j--) {
      var w = inc > 0 ? C.v[j] / inc : 1;
      if (!(w >= 0)) break;
      if (cum + w >= N0) { s += C.c[j] * (N0 - cum); done = true; break; }
      cum += w; s += C.c[j] * w;
    }
    if (done) o[i] = s / N0;
  }
  return { vama: o };
});

/* batch 22: indicators published in Technical Analysis of Stocks & Commodities (TASC), articles and Traders' Tips 2005–2014 (Ehlers excluded); each written from its author's published method (no code copied) */
var B22 = {
  /* all n values x[i-n+1..i] defined */
  all: function (x, i, n) { if (i < n - 1) return false; for (var k = 0; k < n; k++) if (!ok(x[i - k])) return false; return true; },
  hi: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { if (!B22.all(x, i, n)) continue; var m = -Infinity; for (var k = 0; k < n; k++) if (x[i - k] > m) m = x[i - k]; o[i] = m; } return o; },
  lo: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { if (!B22.all(x, i, n)) continue; var m = Infinity; for (var k = 0; k < n; k++) if (x[i - k] < m) m = x[i - k]; o[i] = m; } return o; },
  /* least-squares slope per bar of the last n values (time ascending) */
  slope: function (x, n) {
    var o = arr(x.length), sx = n * (n - 1) / 2, sxx = (n - 1) * n * (2 * n - 1) / 6, den = n * sxx - sx * sx;
    if (!(den > 0)) return o;
    for (var j = n - 1; j < x.length; j++) {
      if (!B22.all(x, j, n)) continue; var sy = 0, sxy = 0;
      for (var i = 0; i < n; i++) { var v = x[j - (n - 1) + i]; sy += v; sxy += i * v; }
      o[j] = (n * sxy - sx * sy) / den;
    }
    return o;
  },
  /* Vervoort's Heikin-Ashi: haOpen = (previous (O+H+L+C)/4 + previous haOpen)/2 (first bar: the open);
     haClose = ((O+H+L+C)/4 + haOpen + max(H, haOpen) + min(L, haOpen))/4 */
  ha: function (C) {
    var n = C.c.length, ho = arr(n), hc = arr(n);
    for (var i = 0; i < n; i++) {
      var ap = (C.o[i] + C.h[i] + C.l[i] + C.c[i]) / 4;
      ho[i] = i === 0 ? C.o[0] : ((C.o[i - 1] + C.h[i - 1] + C.l[i - 1] + C.c[i - 1]) / 4 + ho[i - 1]) / 2;
      hc[i] = (ap + ho[i] + Math.max(C.h[i], ho[i]) + Math.min(C.l[i], ho[i])) / 4;
    }
    return { o: ho, c: hc };
  },
  /* Vervoort's rainbow: ten successive WMAs of length len, weighted 5,4,3,2,1,1,1,1,1,1 over 20 */
  rainbow: function (L, x, len) {
    var W = [5, 4, 3, 2, 1, 1, 1, 1, 1, 1], m = x, ms = [], o = arr(x.length), i, k;
    for (k = 0; k < 10; k++) { m = L.wma(m, len); ms.push(m); }
    for (i = 0; i < x.length; i++) { var s = 0, good = true; for (k = 0; k < 10; k++) { if (!ok(ms[k][i])) { good = false; break; } s += W[k] * ms[k][i]; } if (good) o[i] = s / 20; }
    return o;
  },
  flips: function (dir) {
    var n = dir.length, bu = arr(n), se = arr(n), p = 0;
    for (var i = 0; i < n; i++) { var d = dir[i]; if (!(d === 1 || d === -1)) continue; if (p === -1 && d === 1) bu[i] = 1; else if (p === 1 && d === -1) se[i] = 1; p = d; }
    return { buy: bu, sell: se };
  },
  xup: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  xdn: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; },
  lvl: function (n, v) { var o = arr(n); for (var i = 0; i < n; i++) o[i] = v; return o; },
  out: function (L, dir, line, extra) {
    var t = L.trail(dir, line), f = B22.flips(dir), o = { up: t.up, dn: t.dn, buy: f.buy, sell: f.sell };
    for (var k in extra || {}) o[k] = extra[k];
    return o;
  },
  TR: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']],
  BS: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }]
};

/* ---------- Jim Berg, "The Truth About Volatility" (Feb 2005) ---------- */
X2('bergvol', { p: { atr: 10, len: 20, mult: 2, bgtrail: 15, ema: 13 }, b: { atr: [2, 100], len: [2, 200], bgtrail: [2, 100], ema: [2, 100] },
  plots: [['ent', 'line', '#34d399'], ['ext', 'line', '#ff5a4d'], ['stop', 'line', '#facc15'], ['ptk', 'line', '#a78bfa']], shapes: B22.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = L.atr(C.h, C.l, c, q.atr), ll = B22.lo(C.l, q.len), hh = B22.hi(C.h, q.len), eh = L.ema(C.h, q.ema);
  var ent = arr(n), ext = arr(n), cs = arr(n), ptk = arr(n), i;
  for (i = 0; i < n; i++) {
    if (!ok(a[i])) continue;
    cs[i] = c[i] - q.mult * a[i];
    if (ok(ll[i])) { ent[i] = ll[i] + q.mult * a[i]; ext[i] = hh[i] - q.mult * a[i]; }
    if (ok(eh[i])) ptk[i] = eh[i] + q.mult * a[i];
  }
  var stop = B22.hi(cs, q.bgtrail), bu = arr(n), se = arr(n);
  for (i = 1; i < n; i++) { if (B22.xup(c, ent, i)) bu[i] = 1; if (B22.xdn(c, stop, i)) se[i] = 1; }
  return { ent: ent, ext: ext, stop: stop, ptk: ptk, buy: bu, sell: se };
});

/* ---------- Barbara Star, "Directional Breakout" (Feb 2005) ---------- */
X2('stardirbo', { pane: true, p: { len: 20 }, b: { len: [2, 300] }, plots: [['v', 'hist', '']], levels: [0], range: [-1.2, 1.2],
  shapes: [{ key: 'bu', below: true, color: '#34d399', text: '▲' }, { key: 'bd', below: false, color: '#ff5a4d', text: '▼' }] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), v = arr(n), bu = arr(n), bd = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(m[i])) continue;
    v[i] = C.l[i] > m[i] ? 1 : C.h[i] < m[i] ? -1 : 0;
    if (i > 0 && ok(v[i - 1]) && v[i] !== v[i - 1]) { if (v[i] === 1) bu[i] = 1; else if (v[i] === -1) bd[i] = 1; }
  }
  return { v: v, bu: bu, bd: bd };
});

/* ---------- Steve Palmquist, moving average pullbacks (Apr 2005 long side, Sep 2005 short side) ---------- */
X2('palmpb', { p: { ma: 30, pct: 1.5, pbsma: 35, pbspct: 1 }, b: { ma: [5, 200], pct: [0.1, 10, 1], pbsma: [5, 200], pbspct: [0.1, 10, 1] },
  plots: [['ml', 'line', '#38bdf8'], ['ms', 'line', '#fb923c']], shapes: B22.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, ml = L.sma(c, q.ma), ms = L.sma(c, q.pbsma), k14 = L.stoch(C.h, C.l, c, 14, 1, 1).k, setL = arr(n), bu = arr(n), se = arr(n), i, k;
  for (i = 40; i < n; i++) {
    var lo5 = Infinity, hi5 = -Infinity, hiP = -Infinity, loP = Infinity;
    for (k = 0; k < 5; k++) { lo5 = Math.min(lo5, c[i - k]); hi5 = Math.max(hi5, c[i - k]); }
    for (k = 20; k < 40; k++) { hiP = Math.max(hiP, c[i - k]); loP = Math.min(loP, c[i - k]); }
    if (B22.all(ml, i, q.ma) && lo5 > hiP && c[i] - ml[i] < q.pct / 100 * c[i]) {
      var above = true; for (k = 0; k < q.ma; k++) if (c[i - k] < ml[i - k]) { above = false; break; }
      if (above) setL[i] = 1;
    }
    if (setL[i - 1] === 1 && C.h[i] > C.h[i - 1] && bu[i - 1] !== 1) bu[i] = 1;
    if (B22.all(ms, i, 15) && hi5 < loP && ms[i] - c[i] < q.pbspct / 100 * c[i] && C.l[i] < C.l[i - 1] && ok(k14[i - 1]) && k14[i - 1] < 80) {
      var below = true; for (k = 0; k < 15; k++) if (c[i - k] > ms[i - k]) { below = false; break; }
      if (below && se[i - 1] !== 1) se[i] = 1;
    }
  }
  return { ml: ml, ms: ms, buy: bu, sell: se };
});

/* ---------- Stuart Belknap, "Cycles In Time And Money" (May 2005): Universal Cycle Index ---------- */
X2('belkuci', { pane: true, p: { len: 25 }, b: { len: [8, 200] }, plots: [['v', 'line', '#38bdf8']], levels: [50, 0, -50] }, function (C, q, L) {
  var n = C.c.length, c = C.c, mid = Math.floor(q.len / 2), sh = Math.max(1, Math.floor(mid / 2)), ma = L.sma(c, q.len), yom = arr(n), y2 = arr(n), i;
  for (i = mid; i < n; i++) if (ok(ma[i]) && ma[i] !== 0) { yom[i] = 100 * (c[i - mid] - ma[i]) / ma[i]; y2[i] = yom[i] * yom[i]; }
  var av = L.sma(yom, 50), av2 = L.sma(y2, 50), som = arr(n);
  for (i = mid; i < n; i++) if (ok(av[i - mid])) som[i] = Math.sqrt(Math.max(0, av2[i - mid] - av[i - mid] * av[i - mid]));
  var sig = L.sma(som, q.len), es = L.ema(c, sh), em = L.ema(c, mid), yme = arr(n), v = arr(n);
  for (i = 0; i < n; i++) if (ok(es[i]) && ok(em[i]) && em[i] !== 0) yme[i] = 100 * (es[i] - em[i]) / em[i];
  var ys = L.linreg(yme, 6, 0);
  for (i = 0; i < n; i++) if (ok(ys[i]) && ok(sig[i]) && sig[i] > 0) v[i] = 100 * ys[i] / sig[i];
  return { v: v };
});

/* ---------- Ron McEwan, "Entropic Analysis Of Equity Prices" (Nov 2006) ---------- */
X2('mcentropy', { pane: true, p: { len: 30 }, b: { len: [5, 300] }, plots: [['v', 'line', '#22d3ee']], levels: [50], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, r = arr(n), r2 = arr(n), i;
  for (i = 1; i < n; i++) if (c[i] > 0 && c[i - 1] > 0) { r[i] = Math.log(c[i] / c[i - 1]); r2[i] = r[i] * r[i]; }
  var m = L.sma(r, q.len), m2 = L.sma(r2, q.len), v = arr(n);
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(m2[i])) { var rms = Math.sqrt(m2[i]); v[i] = rms > 0 ? 100 * (m[i] / rms + 1) / 2 : 50; }
  return { v: v };
});

/* ---------- Lee Leibfarth, "Developing Your Own Indicators" (Jan 2006): four-switch trigger ---------- */
X2('leibtrig', { pane: true, p: { rsi: 14, fast: 5, slow: 10, len: 10 }, b: { rsi: [2, 100], fast: [1, 100], slow: [2, 200], len: [2, 100] },
  plots: [['v', 'step', '#38bdf8']], levels: [4, 0, -4], range: [-4.5, 4.5], shapes: B22.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, sar = L.psar(C.h, C.l, c, 0.02, 0.02, 0.2).sar, r = L.rsi(c, q.rsi), f = L.sma(c, q.fast), s = L.sma(c, q.slow), hl = arr(n), i;
  for (i = 0; i < n; i++) hl[i] = C.h[i] - C.l[i];
  var e = L.ema(hl, q.len), v = arr(n), bu = arr(n), se = arr(n), st = 0;
  for (i = q.len; i < n; i++) {
    if (!ok(sar[i]) || !ok(r[i]) || !ok(f[i]) || !ok(s[i]) || !ok(e[i]) || !ok(e[i - q.len]) || e[i - q.len] === 0) continue;
    var cv = 100 * (e[i] - e[i - q.len]) / e[i - q.len];
    v[i] = (c[i] > sar[i] ? 1 : -1) + (r[i] > 50 ? 1 : -1) + (f[i] > s[i] ? 1 : -1) + (cv > 0 ? 1 : -1);
    if (v[i] === 4 && st !== 1) { bu[i] = 1; st = 1; } else if (v[i] === -4 && st !== -1) { se[i] = 1; st = -1; }
  }
  return { v: v, buy: bu, sell: se };
});

/* ---------- Sylvain Vervoort, "Short-Term Volume And Price Oscillator" (Nov 2007): SVAPO ---------- */
X2('svapo', { pane: true, p: { len: 8, svcut: 1, svdevh: 1.5, svdevl: 1.3, sdl: 100 }, b: { len: [2, 100], svcut: [0, 50, 1], svdevh: [0.1, 5, 1], svdevl: [0.1, 5, 1], sdl: [10, 500] },
  plots: [['v', 'line', '#38bdf8'], ['up', 'line', '#ff5a4d'], ['lo', 'line', '#34d399']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, V = C.v, hc = L.tema(B22.ha(C).c, Math.max(1, Math.round(q.len / 1.6))), va = L.back(L.sma(V, q.len * 5), 1);
  var vtr = L.tema(B22.slope(V, q.len), q.len), t = arr(n), cu = q.svcut / 1000, i;
  for (i = 2; i < n; i++) {
    if (!ok(hc[i]) || !ok(hc[i - 1]) || !ok(va[i]) || !ok(vtr[i]) || !ok(vtr[i - 1]) || !ok(vtr[i - 2])) continue;
    var vc = Math.min(V[i], 2 * va[i]);
    if (hc[i] > hc[i - 1] * (1 + cu) && (vtr[i] >= vtr[i - 1] || vtr[i - 1] >= vtr[i - 2])) t[i] = vc;
    else if (hc[i] < hc[i - 1] * (1 - cu) && (vtr[i] > vtr[i - 1] || vtr[i - 1] > vtr[i - 2])) t[i] = -vc;
    else t[i] = 0;
  }
  var sm = L.sum(t, q.len), x = arr(n);
  for (i = 0; i < n; i++) if (ok(sm[i]) && ok(va[i])) x[i] = sm[i] / (va[i] + 1);
  var v = L.tema(x, q.len), sd = L.stdev(v, q.sdl), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(sd[i])) { up[i] = q.svdevh * sd[i]; lo[i] = -q.svdevl * sd[i]; }
  return { v: v, up: up, lo: lo };
});

/* ---------- Sylvain Vervoort, "ARSI, The Asymmetrical RSI" (Oct 2008) ---------- */
X2('arsi', { pane: true, p: { len: 14 }, b: { len: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, N1 = q.len, v = arr(n), um = 0, dm = 0, i, k;
  for (i = N1; i < n; i++) {
    var uc = 0; for (k = 0; k < N1; k++) if (c[i - k] >= c[i - k - 1]) uc++;
    var dc = N1 - uc, d = c[i] - c[i - 1], ub = d >= 0 ? d : 0, db = d < 0 ? -d : 0;
    if (uc > 0) um += (ub - um) / uc;
    if (dc > 0) dm += (db - dm) / dc;
    v[i] = dm > 0 ? 100 - 100 / (1 + um / dm) : um > 0 ? 100 : 50;
  }
  return { v: v };
});

/* ---------- Sylvain Vervoort, "Trailing Resistance & Support Stops" (Jul 2009): TR&NDS ---------- */
X2('svetrends', { sparse: true, p: { atr: 10, mult: 2.8 }, b: { atr: [2, 100], mult: [0.5, 10, 1] }, plots: B22.TR, shapes: B22.BS }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, hl = arr(n), i;
  for (i = 0; i < n; i++) hl[i] = h[i] - l[i];
  var ahl = L.sma(hl, q.atr), df = arr(n);
  for (i = 1; i < n; i++) {
    if (!ok(ahl[i])) continue;
    var hilo = Math.min(hl[i], 1.5 * ahl[i]);
    var href = l[i] <= h[i - 1] ? h[i] - c[i - 1] : (h[i] - c[i - 1]) - 0.5 * (l[i] - h[i - 1]);
    var lref = h[i] >= l[i - 1] ? c[i - 1] - l[i] : (c[i - 1] - l[i]) - 0.5 * (l[i - 1] - h[i]);
    df[i] = Math.max(hilo, href, lref);
  }
  var am = L.rma(df, q.atr), sup = arr(n), tr = arr(n), dir = arr(n), ps = N, pt = N;
  for (i = 4; i < n; i++) {
    var s;
    if (l[i] >= l[i - 2] && l[i - 1] >= l[i - 2] && l[i - 3] >= l[i - 2] && l[i - 4] >= l[i - 2]) s = l[i - 2];
    else if (l[i] > h[i - 1] * 1.0013) s = h[i - 1] * 0.9945;
    else if (ok(ps) && l[i] > ps * 1.1) s = ps * 1.05;
    else s = ps;
    sup[i] = s; ps = s;
    if (!ok(am[i]) || !ok(s)) continue;
    var res = c[i] + q.mult * am[i], t;
    if (!ok(pt)) t = s;
    else if (h[i] > pt && h[i - 1] > pt) t = Math.max(pt, s);
    else if (h[i] < pt && h[i - 1] < pt) t = Math.min(pt, res);
    else if (h[i] >= pt) t = s;
    else t = res;
    tr[i] = t; dir[i] = c[i] > t ? 1 : -1; pt = t;
  }
  return B22.out(L, dir, tr);
});

/* ---------- Sylvain Vervoort, "Smoothing The Bollinger %b" (May 2010): SVE BB%b ---------- */
X2('svebbpb', { pane: true, p: { len: 18, svtema: 8, sdl: 63, mult: 1.6 }, b: { len: [3, 200], svtema: [1, 100], sdl: [5, 500], mult: [0.1, 5, 1] },
  plots: [['v', 'line', '#38bdf8'], ['up', 'line', '#ff5a4d'], ['lo', 'line', '#34d399']], levels: [50] }, function (C, q, L) {
  var n = C.c.length, t1 = L.tema(B22.ha(C).c, q.svtema), t2 = L.tema(t1, q.svtema), zl = arr(n), i;
  for (i = 0; i < n; i++) if (ok(t1[i]) && ok(t2[i])) zl[i] = 2 * t1[i] - t2[i];
  var z = L.tema(zl, q.svtema), sd = L.stdev(z, q.len), w = L.wma(z, q.len), v = arr(n);
  for (i = 0; i < n; i++) if (ok(sd[i]) && ok(w[i]) && sd[i] > 1e-12 * Math.max(1, Math.abs(z[i]))) v[i] = 25 * (z[i] + 2 * sd[i] - w[i]) / sd[i];
  var s2 = L.stdev(v, q.sdl), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(s2[i])) { up[i] = 50 + q.mult * s2[i]; lo[i] = 50 - q.mult * s2[i]; }
  return { v: v, up: up, lo: lo };
});

/* ---------- Ron Black, "Getting Clear With Short-Term Swings" (Sep 2010): Clear method swing line ---------- */
X2('clearswing', { sparse: true, p: {}, plots: B22.TR, shapes: B22.BS }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, line = arr(n), dir = arr(n), up = 0, hH = h[0], lL = l[0], lH = h[0], hL = l[0];
  for (var i = 0; i < n; i++) {
    if (up === 1) { if (h[i] > hH) hH = h[i]; if (l[i] > hL) hL = l[i]; if (h[i] < hL) { up = 0; lL = l[i]; lH = h[i]; } }
    if (up === 0) { if (l[i] < lL) lL = l[i]; if (h[i] < lH) lH = h[i]; if (l[i] > lH) { up = 1; hH = h[i]; hL = l[i]; } }
    line[i] = up === 1 ? hL : lH; dir[i] = up === 1 ? 1 : -1;
  }
  return B22.out(L, dir, line);
});

/* ---------- Peter Konner, "Combining RSI With RSI" (Jan 2011) ---------- */
X2('konnerrsi', { pane: true, p: { slow: 17, fast: 5, long: 40, short: 10, hi: 60, lo: 40 }, b: { slow: [2, 100], fast: [2, 100], long: [2, 300], short: [2, 300], hi: [50, 95], lo: [5, 50] },
  plots: [['rs', 'line', '#38bdf8'], ['rq', 'line', '#fb923c']], levels: [60, 40], range: [0, 100],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'qbuy', below: true, color: '#2dd4bf', text: 'Q' }, { key: 'ex', below: false, color: '#ff5a4d', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, rs = L.rsi(c, q.slow), rq = L.rsi(c, q.fast), ml = L.sma(c, q.long), mq = L.sma(c, q.short), H = B22.lvl(n, q.hi), Lo = B22.lvl(n, q.lo);
  var bu = arr(n), qb = arr(n), ex = arr(n), sp = 0, qp = 0;
  for (var i = 1; i < n; i++) {
    if (!ok(ml[i]) || !ok(mq[i]) || !ok(rs[i]) || !ok(rq[i])) continue;
    if (sp && (B22.xdn(rs, Lo, i) || c[i] < ml[i])) { sp = 0; ex[i] = 1; }
    if (qp && (B22.xdn(rq, Lo, i) || c[i] < mq[i])) { qp = 0; ex[i] = 1; }
    if (!sp && B22.xup(rs, H, i) && c[i] > ml[i]) { sp = 1; qp = 0; bu[i] = 1; ex[i] = N; }
    else if (!sp && !qp && B22.xup(rq, H, i) && c[i] > mq[i]) { qp = 1; qb[i] = 1; ex[i] = N; }
  }
  return { rs: rs, rq: rq, buy: bu, qbuy: qb, ex: ex };
});

/* ---------- Johnan Prathap, "Three-Bar Inside Bar Pattern" (Mar 2011) ---------- */
X2('ib3bar', { p: {}, plots: [], shapes: B22.BS }, function (C) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, bu = arr(n), se = arr(n);
  for (var i = 3; i < n; i++) {
    var ins = h[i - 1] < h[i - 2] && l[i - 1] > l[i - 2];
    if (!ins) continue;
    if (c[i] > c[i - 1] && c[i - 2] > c[i - 3]) bu[i] = 1;
    else if (c[i] < c[i - 1] && c[i - 2] < c[i - 3]) se[i] = 1;
  }
  return { buy: bu, sell: se };
});

/* ---------- Sylvain Vervoort, "Applying The Put/Call Ratio Indicator" (Dec 2011): SVE stochastic IFT on price ---------- */
X2('svestochift', { pane: true, p: { stoch: 30, k: 5, rbwlen: 2 }, b: { stoch: [3, 300], k: [1, 50], rbwlen: [1, 20] },
  plots: [['v', 'line', '#22d3ee']], levels: [60, 30], range: [0, 100], shapes: B22.BS }, function (C, q, L) {
  var n = C.c.length, rb = B22.rainbow(L, C.c, q.rbwlen), hh = B22.hi(rb, q.stoch), ll = B22.lo(rb, q.stoch), a = arr(n), b = arr(n), i;
  for (i = 0; i < n; i++) if (ok(hh[i]) && ok(rb[i])) { a[i] = rb[i] - ll[i]; b[i] = hh[i] - ll[i]; }
  var sa = L.sum(a, q.k), sb = L.sum(b, q.k), v = arr(n), bu = arr(n), se = arr(n);
  for (i = 0; i < n; i++) if (ok(sa[i]) && ok(sb[i]) && sb[i] > 0) { var x = 0.1 * (100 * sa[i] / sb[i] - 50), e = Math.exp(2 * x); v[i] = ((e - 1) / (e + 1) + 1) * 50; }
  var l30 = B22.lvl(n, 30), l60 = B22.lvl(n, 60);
  for (i = 1; i < n; i++) { if (B22.xup(v, l30, i)) bu[i] = 1; if (B22.xdn(v, l60, i)) se[i] = 1; }
  return { v: v, buy: bu, sell: se };
});

/* ---------- Johnny Dough, "Reversing MACD" (Jan 2012) and "Reversing MACD: The Sequel" (Nov 2013) ---------- */
X2('revmacd', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, b: { fast: [2, 200], slow: [3, 400], sig: [1, 100] },
  plots: [['eq', 'line', '#facc15'], ['zero', 'line', '#38bdf8'], ['sg', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, c = C.c, ax = 2 / (q.fast + 1), ay = 2 / (q.slow + 1), ex = L.ema(c, q.fast), ey = L.ema(c, q.slow), m = arr(n), i;
  for (i = 0; i < n; i++) if (ok(ex[i]) && ok(ey[i])) m[i] = ex[i] - ey[i];
  var s = L.ema(m, q.sig), eq = arr(n), z = arr(n), sg = arr(n), d = ax - ay;
  if (d !== 0) for (i = 0; i < n; i++) {
    if (!ok(m[i]) || !(c[i] > 0)) continue;
    var base = (1 - ay) * ey[i] - (1 - ax) * ex[i];
    eq[i] = 100 * ((m[i] + base) / d / c[i] - 1);
    z[i] = 100 * (base / d / c[i] - 1);
    if (ok(s[i])) sg[i] = 100 * ((s[i] + base) / d / c[i] - 1);
  }
  return { eq: eq, zero: z, sg: sg };
});

/* ---------- Barbara Star, "Trade Breakouts And Retracements With TMV" (Feb 2012): bar colouring and volume surges ---------- */
X2('startmv', { pane: true, p: { len: 10, ma: 8, tmvvol: 20 }, b: { len: [2, 100], ma: [2, 200], tmvvol: [2, 300] }, plots: [['v', 'hist', '']], levels: [0], range: [-1.2, 1.2],
  shapes: [{ key: 'vs', below: false, color: '#facc15', text: 'V' }] }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len).adx, m = L.sma(C.c, q.ma), va = L.sma(C.v, q.tmvvol), v = arr(n), vs = arr(n);
  for (var i = 1; i < n; i++) {
    if (ok(a[i]) && ok(a[i - 1]) && ok(m[i])) v[i] = a[i] > a[i - 1] ? (C.c[i] > m[i] ? 1 : C.c[i] < m[i] ? -1 : 0) : 0;
    if (ok(va[i]) && va[i] > 0 && 100 * (C.v[i] - va[i]) / va[i] > 50) vs[i] = 1;
  }
  return { v: v, vs: vs };
});

/* ---------- Sylvain Vervoort, "Within The Volatility Band" (Aug 2013): SVE volatility bands ---------- */
X2('svevolb', { p: { len: 8, svsum: 13, mult: 3.55, svlow: 0.9 }, b: { len: [2, 100], svsum: [2, 200], mult: [0.1, 10, 1], svlow: [0.1, 2, 1] },
  plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#94a3b8'], ['lo', 'line', '#34d399']], band: ['up', 'lo'] }, function (C, q, L) {
  var n = C.c.length, tp = arr(n), r = arr(n), i;
  for (i = 0; i < n; i++) tp[i] = (C.h[i] + C.l[i] + C.c[i]) / 3;
  for (i = 1; i < n; i++) r[i] = tp[i] >= tp[i - 1] ? tp[i] - C.l[i - 1] : tp[i - 1] - C.l[i];
  var dv = L.sma(r, q.svsum), d = arr(n);
  for (i = 0; i < n; i++) if (ok(dv[i])) d[i] = dv[i] * q.mult;
  var dh = L.ema(d, q.len), ma = L.ema(tp, q.len), mm = L.ema(ma, q.len), md = L.sma(ma, q.len), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(dh[i]) && ok(mm[i])) { up[i] = mm[i] + dh[i]; lo[i] = mm[i] - q.svlow * dh[i]; }
  return { up: up, mid: md, lo: lo };
});

/* ---------- Sylvain Vervoort, "An Expert Of A System" (Oct 2013): SVEHaTypCross ---------- */
X2('svehatyp', { p: { fast: 5, slow: 8 }, b: { fast: [1, 200], slow: [1, 200] }, plots: [['ty', 'line', '#38bdf8'], ['hac', 'line', '#fb923c']], shapes: B22.BS }, function (C, q, L) {
  var n = C.c.length, tp = arr(n), i;
  for (i = 0; i < n; i++) tp[i] = (C.h[i] + C.l[i] + C.c[i]) / 3;
  var ty = L.ema(tp, q.fast), hc = L.ema(B22.ha(C).c, q.slow), st = arr(n), p = 0;
  for (i = 0; i < n; i++) {
    if (!ok(ty[i]) || !ok(hc[i])) continue;
    if (ty[i] > hc[i] && C.c[i] > C.o[i]) p = 1; else if (ty[i] < hc[i] && C.c[i] < C.o[i]) p = -1;
    if (p) st[i] = p;
  }
  var f = B22.flips(st);
  return { ty: ty, hac: hc, buy: f.buy, sell: f.sell };
});

/* ---------- Melvin Dickover, "Evidence-Based Support & Resistance" (Apr 2014): relative volume and freedom of movement ---------- */
X2('dickfom', { pane: true, p: { len: 60, hi: 2 }, b: { len: [10, 500], hi: [0.5, 10, 1] }, plots: [['fom', 'line', '#a78bfa'], ['rv', 'line', 'rgba(148,163,184,.8)']], levels: [2, 0],
  shapes: [{ key: 'sr', below: false, color: '#facc15', text: '◆' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, V = C.v, P = q.len, mv = L.sma(V, P), sv = L.stdev(V, P), rv = arr(n), am = arr(n), i;
  for (i = 0; i < n; i++) if (ok(mv[i]) && sv[i] > 0) rv[i] = (V[i] - mv[i]) / sv[i];
  for (i = 1; i < n; i++) if (c[i - 1] > 0) am[i] = Math.abs((c[i] - c[i - 1]) / c[i - 1]);
  function sc(x) { var hi = B22.hi(x, P), lo = B22.lo(x, P), o = arr(n); for (var j = 0; j < n; j++) if (ok(hi[j]) && hi[j] > lo[j]) o[j] = 1 + 9 * (x[j] - lo[j]) / (hi[j] - lo[j]); return o; }
  var ef = sc(am), eo = sc(rv), vm = arr(n);
  for (i = 0; i < n; i++) if (ok(ef[i]) && ok(eo[i])) vm[i] = eo[i] / ef[i];
  var m2 = L.sma(vm, P), s2 = L.stdev(vm, P), fom = arr(n), sr = arr(n);
  for (i = 0; i < n; i++) if (ok(m2[i]) && s2[i] > 0) { fom[i] = (vm[i] - m2[i]) / s2[i]; if (fom[i] > q.hi) sr[i] = 1; }
  return { fom: fom, rv: rv, sr: sr };
});

/* ---------- Perry Kaufman, "Slope Divergence: Capitalizing On Uncertainty" (Jun 2014) ---------- */
X2('kaufsdiv', { pane: true, p: { stoch: 10, kslope1: 5, kslope2: 8, kslope3: 13 }, b: { stoch: [2, 200], kslope1: [2, 100], kslope2: [2, 100], kslope3: [2, 100] },
  plots: [['v', 'hist', '']], levels: [0], range: [-3.2, 3.2],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }, { key: 'ex', below: false, color: '#94a3b8', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, k = L.stoch(C.h, C.l, C.c, q.stoch, 1, 1).k, lens = [q.kslope1, q.kslope2, q.kslope3];
  var ps = lens.map(function (m) { return B22.slope(C.c, m); }), ms = lens.map(function (m) { return B22.slope(k, m); });
  var v = arr(n), bu = arr(n), se = arr(n), ex = arr(n), pos = 0;
  for (var i = 0; i < n; i++) {
    var nb = 0, ns = 0, pu = 0, pd = 0, mu = 0, md = 0, good = true;
    for (var j = 0; j < 3; j++) {
      var a = ps[j][i], b = ms[j][i]; if (!ok(a) || !ok(b)) { good = false; break; }
      if (a > 0 && b < 0) nb++; if (a < 0 && b > 0) ns++;
      if (a > 0) pu++; if (a < 0) pd++; if (b > 0) mu++; if (b < 0) md++;
    }
    if (!good) continue;
    v[i] = nb - ns;
    if (pos !== 0 && ((pu === 3 && mu === 3) || (pd === 3 && md === 3))) { pos = 0; ex[i] = 1; }
    if (nb > ns && pos !== 1) { pos = 1; bu[i] = 1; } else if (ns > nb && pos !== -1) { pos = -1; se[i] = 1; }
  }
  return { v: v, buy: bu, sell: se, ex: ex };
});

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

/* batch 24: open-source indicator libraries (TA-Lib, Jesse, finta, pandas-ta, TTR, backtrader, QuantConnect LEAN, Skender Stock.Indicators); each written from its author's published method (no code copied) */
var B24 = {
  /* TA-Lib candle context: real body, high-low range, shadows and the default candle settings
     (BodyLong/BodyShort: real body, 10 bars, x1; ShadowLong: the bar's own real body; ShadowVeryShort: range, 10 bars, x0.1;
     Near: range, 5 bars, x0.2; Equal: range, 5 bars, x0.05). The average for reference bar k uses the bars k-period … k-1. */
  cs: function (C) {
    var n = C.c.length, o = C.o, h = C.h, l = C.l, c = C.c, rb = arr(n), hl = arr(n), i;
    for (i = 0; i < n; i++) { rb[i] = Math.abs(c[i] - o[i]); hl[i] = h[i] - l[i]; }
    var S = { BL: [rb, 10, 1], BS: [rb, 10, 1], SL: [rb, 0, 1], SVS: [hl, 10, 0.1], NEAR: [hl, 5, 0.2], EQ: [hl, 5, 0.05] };
    return {
      n: n, o: o, h: h, l: l, c: c, rb: rb,
      w: function (k) { return c[k] >= o[k]; },                                   /* TA-Lib colour: white when close >= open */
      up: function (k) { return h[k] - Math.max(c[k], o[k]); },
      lo: function (k) { return Math.min(c[k], o[k]) - l[k]; },
      gu: function (k) { return o[k] > o[k - 1] && o[k] > c[k - 1] && c[k] > o[k - 1] && c[k] > c[k - 1]; },   /* body k gaps above body k-1 */
      gd: function (k) { return o[k] < o[k - 1] && o[k] < c[k - 1] && c[k] < o[k - 1] && c[k] < c[k - 1]; },
      av: function (nm, k) {
        var s = S[nm], p = s[1];
        if (!p) return s[2] * s[0][k];
        var t = 0; for (var j = k - p; j < k; j++) t += s[0][j];
        return s[2] * (t / p);
      }
    };
  },
  /* run a TA-Lib pattern test from bar `start`; f returns +1 (bullish), -1 (bearish) or 0 */
  pat: function (C, start, f) {
    var K = B24.cs(C), n = K.n, bu = arr(n), be = arr(n);
    for (var i = start; i < n; i++) { var r = f(K, i); if (r > 0) bu[i] = 1; else if (r < 0) be[i] = 1; }
    return { bull: bu, bear: be };
  },
  sh: function (bull, bear, tb, ts) {
    var s = [];
    if (bull) s.push({ key: 'bull', below: true, color: '#34d399', text: tb });
    if (bear) s.push({ key: 'bear', below: false, color: '#ff5a4d', text: ts || tb });
    return s;
  },
  /* percent rank as TTR's runPercentRank(x, n, cumulative = FALSE, exact.multiplier = 1): window of n values ending at i */
  prankTTR: function (x, n) {
    var L = x.length, o = arr(L);
    for (var i = n - 1; i < L; i++) {
      var cnt = 1, good = ok(x[i]);
      for (var j = i - n + 1; j < i && good; j++) {
        if (!ok(x[j])) { good = false; break; }
        var d = x[j] - x[i]; if (d < 0) cnt += 1; else if (Math.abs(d) < 1e-8) cnt += 1;
      }
      if (good) o[i] = cnt / n;
    }
    return o;
  },
  /* percent rank as backtrader's PercentRank: share of the n values (current included) strictly below the current one */
  prankBT: function (x, n) {
    var L = x.length, o = arr(L);
    for (var i = n - 1; i < L; i++) {
      if (!ok(x[i])) continue;
      var cnt = 0, good = true;
      for (var j = i - n + 1; j <= i; j++) { if (!ok(x[j])) { good = false; break; } if (x[j] < x[i]) cnt++; }
      if (good) o[i] = cnt / n;
    }
    return o;
  }
};

/* ---------------- TA-Lib candlestick patterns (default candle settings) ---------------- */
X2('tl2crows', { p: {}, plots: [], shapes: B24.sh(false, true, '2C') }, function (C) {
  return B24.pat(C, 12, function (K, i) {
    var o = K.o, c = K.c;
    return K.w(i - 2) && !K.w(i - 1) && K.gu(i - 1) && K.rb[i - 2] > K.av('BL', i - 2) && !K.w(i) &&
      o[i] < o[i - 1] && o[i] > c[i - 1] && c[i] > o[i - 2] && c[i] < c[i - 2] ? -1 : 0;
  });
});
X2('tlug2crows', { p: {}, plots: [], shapes: B24.sh(false, true, 'U2C') }, function (C) {
  return B24.pat(C, 12, function (K, i) {
    var o = K.o, c = K.c;
    return K.w(i - 2) && !K.w(i - 1) && K.gu(i - 1) && K.rb[i - 2] > K.av('BL', i - 2) && K.rb[i - 1] <= K.av('BS', i - 1) &&
      !K.w(i) && o[i] > o[i - 1] && c[i] < c[i - 1] && c[i] > c[i - 2] ? -1 : 0;
  });
});
X2('tl3stars', { p: {}, plots: [], shapes: B24.sh(true, false, '3SS') }, function (C) {
  return B24.pat(C, 12, function (K, i) {
    var o = K.o, c = K.c, h = K.h, l = K.l, rb = K.rb;
    return !K.w(i - 2) && !K.w(i - 1) && !K.w(i) &&
      rb[i - 2] > K.av('BL', i - 2) && K.lo(i - 2) > K.av('SL', i - 2) &&
      rb[i - 1] < rb[i - 2] && o[i - 1] > c[i - 2] && o[i - 1] <= h[i - 2] && l[i - 1] < c[i - 2] && l[i - 1] >= l[i - 2] &&
      K.lo(i - 1) > K.av('SVS', i - 1) &&
      rb[i] < K.av('BS', i) && K.lo(i) < K.av('SVS', i) && K.up(i) < K.av('SVS', i) && l[i] > l[i - 1] && h[i] < h[i - 1] ? 1 : 0;
  });
});
X2('tlbreakaw', { p: {}, plots: [], shapes: B24.sh(true, true, 'BA') }, function (C) {
  return B24.pat(C, 14, function (K, i) {
    var o = K.o, c = K.c, h = K.h, l = K.l;
    if (!(K.w(i - 4) === K.w(i - 3) && K.w(i - 3) === K.w(i - 1) && K.w(i - 1) !== K.w(i))) return 0;
    if (!(K.rb[i - 4] > K.av('BL', i - 4))) return 0;
    var ok1 = (!K.w(i - 4) && K.gd(i - 3) && h[i - 2] < h[i - 3] && l[i - 2] < l[i - 3] && h[i - 1] < h[i - 2] && l[i - 1] < l[i - 2] &&
      c[i] > o[i - 3] && c[i] < c[i - 4]) ||
      (K.w(i - 4) && K.gu(i - 3) && h[i - 2] > h[i - 3] && l[i - 2] > l[i - 3] && h[i - 1] > h[i - 2] && l[i - 1] > l[i - 2] &&
      c[i] < o[i - 3] && c[i] > c[i - 4]);
    return ok1 ? (K.w(i) ? 1 : -1) : 0;
  });
});
X2('tlcbswal', { p: {}, plots: [], shapes: B24.sh(true, false, 'CBS') }, function (C) {
  return B24.pat(C, 13, function (K, i) {
    var c = K.c, h = K.h, l = K.l;
    return !K.w(i - 3) && !K.w(i - 2) && !K.w(i - 1) && !K.w(i) &&
      K.lo(i - 3) < K.av('SVS', i - 3) && K.up(i - 3) < K.av('SVS', i - 3) &&
      K.lo(i - 2) < K.av('SVS', i - 2) && K.up(i - 2) < K.av('SVS', i - 2) &&
      K.gd(i - 1) && K.up(i - 1) > K.av('SVS', i - 1) && h[i - 1] > c[i - 2] &&
      h[i] > h[i - 1] && l[i] < l[i - 1] ? 1 : 0;
  });
});
X2('tlcounter', { p: {}, plots: [], shapes: B24.sh(true, true, 'CA') }, function (C) {
  return B24.pat(C, 11, function (K, i) {
    var c = K.c, e = K.av('EQ', i - 1);
    return K.w(i - 1) !== K.w(i) && K.rb[i - 1] > K.av('BL', i - 1) && K.rb[i] > K.av('BL', i) &&
      c[i] <= c[i - 1] + e && c[i] >= c[i - 1] - e ? (K.w(i) ? 1 : -1) : 0;
  });
});
X2('tlgapside', { p: {}, plots: [], shapes: B24.sh(true, true, 'GS') }, function (C) {
  return B24.pat(C, 7, function (K, i) {
    var o = K.o, c = K.c, rb = K.rb;
    if (!(K.w(i - 1) && K.w(i))) return 0;
    var upg = Math.min(o[i - 1], c[i - 1]) > Math.max(o[i - 2], c[i - 2]) && Math.min(o[i], c[i]) > Math.max(o[i - 2], c[i - 2]);
    var dng = Math.max(o[i - 1], c[i - 1]) < Math.min(o[i - 2], c[i - 2]) && Math.max(o[i], c[i]) < Math.min(o[i - 2], c[i - 2]);
    var nr = K.av('NEAR', i - 1), e = K.av('EQ', i - 1);
    var ok1 = (upg || dng) && rb[i] >= rb[i - 1] - nr && rb[i] <= rb[i - 1] + nr && o[i] >= o[i - 1] - e && o[i] <= o[i - 1] + e;
    return ok1 ? (Math.min(o[i - 1], c[i - 1]) > Math.max(o[i - 2], c[i - 2]) ? 1 : -1) : 0;
  });
});
X2('tlhoming', { p: {}, plots: [], shapes: B24.sh(true, false, 'HP') }, function (C) {
  return B24.pat(C, 11, function (K, i) {
    var o = K.o, c = K.c;
    return !K.w(i - 1) && !K.w(i) && c[i] > c[i - 1] && K.rb[i - 1] > K.av('BL', i - 1) && K.rb[i] <= K.av('BS', i) && o[i] < o[i - 1] ? 1 : 0;
  });
});
X2('tlinneck', { p: {}, plots: [], shapes: B24.sh(false, true, 'IN') }, function (C) {
  return B24.pat(C, 11, function (K, i) {
    var o = K.o, c = K.c;
    return !K.w(i - 1) && K.w(i) && o[i] < K.l[i - 1] && K.rb[i - 1] > K.av('BL', i - 1) &&
      c[i] <= c[i - 1] + K.av('EQ', i - 1) && c[i] >= c[i - 1] ? -1 : 0;
  });
});
X2('tlonneck', { p: {}, plots: [], shapes: B24.sh(false, true, 'ON') }, function (C) {
  return B24.pat(C, 11, function (K, i) {
    var o = K.o, c = K.c, l = K.l, e = K.av('EQ', i - 1);
    return !K.w(i - 1) && K.w(i) && o[i] < l[i - 1] && K.rb[i - 1] > K.av('BL', i - 1) &&
      c[i] <= l[i - 1] + e && c[i] >= l[i - 1] - e ? -1 : 0;
  });
});
X2('tlthrust', { p: {}, plots: [], shapes: B24.sh(false, true, 'TH') }, function (C) {
  return B24.pat(C, 11, function (K, i) {
    var o = K.o, c = K.c;
    return !K.w(i - 1) && K.w(i) && o[i] < K.l[i - 1] && K.rb[i - 1] > K.av('BL', i - 1) &&
      c[i] > c[i - 1] + K.av('EQ', i - 1) && c[i] <= c[i - 1] + K.rb[i - 1] * 0.5 ? -1 : 0;
  });
});
X2('tlladder', { p: {}, plots: [], shapes: B24.sh(true, false, 'LB') }, function (C) {
  return B24.pat(C, 14, function (K, i) {
    var o = K.o, c = K.c;
    return !K.w(i - 4) && !K.w(i - 3) && !K.w(i - 2) && o[i - 4] > o[i - 3] && o[i - 3] > o[i - 2] && c[i - 4] > c[i - 3] && c[i - 3] > c[i - 2] &&
      !K.w(i - 1) && K.up(i - 1) > K.av('SVS', i - 1) && K.w(i) && o[i] > o[i - 1] && c[i] > K.h[i - 1] ? 1 : 0;
  });
});
X2('tlmatchlo', { p: {}, plots: [], shapes: B24.sh(true, false, 'ML') }, function (C) {
  return B24.pat(C, 6, function (K, i) {
    var c = K.c, e = K.av('EQ', i - 1);
    return !K.w(i - 1) && !K.w(i) && c[i] <= c[i - 1] + e && c[i] >= c[i - 1] - e ? 1 : 0;
  });
});
X2('tlmathold', { p: { mhpen: 0.5 }, b: { mhpen: [0, 1, 1] }, plots: [], shapes: B24.sh(true, false, 'MH') }, function (C, q) {
  return B24.pat(C, 14, function (K, i) {
    var o = K.o, c = K.c, h = K.h, rb = K.rb, lim = c[i - 4] - rb[i - 4] * q.mhpen;
    return K.w(i - 4) && !K.w(i - 3) && K.w(i) && K.gu(i - 3) &&
      (o[i - 2] < c[i - 4] || c[i - 2] < c[i - 4]) && (o[i - 1] < c[i - 4] || c[i - 1] < c[i - 4]) &&
      o[i - 2] > lim && c[i - 2] > lim && o[i - 1] > lim && c[i - 1] > lim &&
      c[i - 2] < o[i - 3] && o[i - 2] < o[i - 3] && (c[i - 1] < c[i - 2] || c[i - 1] < o[i - 2]) && (o[i - 1] < c[i - 2] || o[i - 1] < o[i - 2]) &&
      o[i] > c[i - 1] && c[i] > h[i - 3] && c[i] > h[i - 2] && c[i] > h[i - 1] &&
      rb[i - 4] > K.av('BL', i - 4) && rb[i - 3] < K.av('BS', i - 3) && rb[i - 2] < K.av('BS', i - 2) && rb[i - 1] < K.av('BS', i - 1) ? 1 : 0;
  });
});
X2('tlseplines', { p: {}, plots: [], shapes: B24.sh(true, true, 'SL') }, function (C) {
  return B24.pat(C, 11, function (K, i) {
    var o = K.o, e = K.av('EQ', i - 1);
    if (!(K.w(i - 1) !== K.w(i) && o[i] <= o[i - 1] + e && o[i] >= o[i - 1] - e)) return 0;
    var v = K.av('SVS', i);
    return K.rb[i] > K.av('BL', i) && ((K.w(i) && K.lo(i) < v) || (!K.w(i) && K.up(i) < v)) ? (K.w(i) ? 1 : -1) : 0;
  });
});
X2('tlsticks', { p: {}, plots: [], shapes: B24.sh(true, false, 'SS') }, function (C) {
  return B24.pat(C, 7, function (K, i) {
    var c = K.c, e = K.av('EQ', i - 2);
    return !K.w(i - 2) && K.w(i - 1) && !K.w(i) && K.l[i - 1] > c[i - 2] && c[i] <= c[i - 2] + e && c[i] >= c[i - 2] - e ? 1 : 0;
  });
});
X2('tlu3river', { p: {}, plots: [], shapes: B24.sh(true, false, 'U3R') }, function (C) {
  return B24.pat(C, 12, function (K, i) {
    var o = K.o, c = K.c, l = K.l;
    return !K.w(i - 2) && !K.w(i - 1) && K.w(i) && c[i - 1] > c[i - 2] && o[i - 1] <= o[i - 2] && l[i - 1] < l[i - 2] && o[i] > l[i - 1] &&
      K.rb[i - 2] > K.av('BL', i - 2) && K.rb[i] < K.av('BS', i) ? 1 : 0;
  });
});

/* ---------------- other library indicators ---------------- */
/* finta VBM: momentum in ATR units; finta's ATR is the simple average of the true range */
X2('vbmom', { pane: true, p: { len: 12, atr: 26 }, plots: [['v', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, c = C.c, tr = L.tr(C.h, C.l, c), at = L.sma(tr, q.atr), v = arr(n);
  for (var i = q.len; i < n; i++) if (ok(at[i]) && at[i] > 0) v[i] = (c[i] - c[i - q.len]) / at[i];
  return { v: v };
});
/* Jesse VPWMA: weights (len - k)^power on the newest len - 1 closes (power 2 = sqwma, 3 = cwma, 0.5 = srwma) */
X2('vpwma', { p: { len: 14, vpwpow: 0.382 }, b: { len: [2, 500], vpwpow: [0, 5, 1] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var n = C.c.length, c = C.c, v = arr(n), m = q.len - 1, w = [], ws = 0, k;
  for (k = 0; k < m; k++) { w.push(Math.pow(q.len - k, q.vpwpow)); ws += w[k]; }
  for (var j = m - 1; j < n; j++) { var s = 0; for (k = 0; k < m; k++) s += c[j - k] * w[k]; v[j] = s / ws; }
  return { v: v };
});
/* Jesse VLMA: EMA whose length grows inside the ±0.25σ zone and shrinks outside ±1.75σ around the SMA */
X2('vlma', { p: { tmin: 5, tmax: 50 }, b: { tmin: [2, 200], tmax: [3, 500] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q, L) {
  var n = C.c.length, c = C.c, lo = Math.min(q.tmin, q.tmax), hi = Math.max(q.tmin, q.tmax), m = L.sma(c, hi), v = arr(n), per = 0, i, k;
  if (!n) return { v: v };
  v[0] = c[0];
  for (i = 1; i < n; i++) {
    var nz = per !== 0 ? per : hi, p = nz;
    if (ok(m[i])) {
      var s = 0; for (k = 0; k < hi; k++) { var d = c[i - k] - m[i]; s += d * d; }
      var sd = Math.sqrt(s / hi), a = m[i] - 1.75 * sd, b = m[i] - 0.25 * sd, cc = m[i] + 0.25 * sd, dd = m[i] + 1.75 * sd;
      if (b <= c[i] && c[i] <= cc) p = nz + 1; else if (c[i] < a || c[i] > dd) p = nz - 1;
    }
    per = Math.max(Math.min(p, hi), lo);
    var sc = 2 / (per + 1);
    v[i] = c[i] * sc + (1 - sc) * v[i - 1];
  }
  return { v: v };
});
/* QuantConnect LEAN Relative Moving Average: SMA(3n) − SMA(2n) + SMA(n) */
X2('relma', { p: { len: 10 }, b: { len: [1, 160] }, plots: [['v', 'line', '#fbbf24']] }, function (C, q, L) {
  var c = C.c, a = L.sma(c, q.len), b = L.sma(c, 2 * q.len), d = L.sma(c, 3 * q.len), n = c.length, v = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(d[i])) v[i] = d[i] - b[i] + a[i];
  return { v: v };
});
/* Skender Rolling Pivot Points (standard floor pivots P, R1, R2, S1, S2 from a rolling window of `win` bars that ends `offset` bars back) */
X2('rpivots', { p: { win: 14, offset: 0 }, b: { win: [1, 500], offset: [0, 200] }, plots: [['r2', 'line', 'rgba(255,90,77,.6)'], ['r1', 'line', '#ff5a4d'], ['pp', 'line', '#fbbf24'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.6)']], fmt: 'price' }, function (C, q) {
  var n = C.c.length, K = ['pp', 'r1', 'r2', 's1', 's2'], o = {}, i, p;
  K.forEach(function (k) { o[k] = arr(n); });
  for (i = q.win + q.offset; i < n; i++) {
    var s = i - q.win - q.offset, e = i - q.offset - 1, H = C.h[s], Lw = C.l[s], Cl = C.c[e];
    for (p = s; p <= e; p++) { if (C.h[p] > H) H = C.h[p]; if (C.l[p] < Lw) Lw = C.l[p]; }
    var pp = (H + Lw + Cl) / 3;
    o.pp[i] = pp; o.r1[i] = pp * 2 - Lw; o.s1[i] = pp * 2 - H; o.r2[i] = pp + (H - Lw); o.s2[i] = pp - (H - Lw);
  }
  return o;
});
/* pandas-ta Price Distance: 2·(high − low) + |open − previous close| − |close − open| */
X2('pdist', { pane: true, p: {}, plots: [['v', 'hist', 'rgba(56,189,248,.7)']], fmt: 'price' }, function (C) {
  var n = C.c.length, v = arr(n);
  for (var i = 1; i < n; i++) v[i] = 2 * (C.h[i] - C.l[i]) + Math.abs(C.o[i] - C.c[i - 1]) - Math.abs(C.c[i] - C.o[i]);
  return { v: v };
});
/* pandas-ta Holt-Winter Channel: Holt-Winters F/V/A filter with an EWMA band of the one-step error */
X2('hwchan', { p: { hwna: 0.2, hwnb: 0.1, hwnc: 0.1, hwcnd: 0.1, mult: 1 }, b: { hwna: [0.01, 1, 1], hwnb: [0.01, 1, 1], hwnc: [0.01, 1, 1], hwcnd: [0.01, 1, 1] }, plots: [['up', 'line', 'rgba(56,189,248,.8)'], ['mid', 'line', '#fbbf24'], ['lo', 'line', 'rgba(56,189,248,.8)']], band: ['up', 'lo', 'rgba(56,189,248,.06)'] }, function (C, q) {
  var n = C.c.length, c = C.c, mid = arr(n), up = arr(n), lo = arr(n);
  if (!n) return { mid: mid, up: up, lo: lo };
  var la = 0, lv = 0, lvar = 0, lf = c[0], lp = c[0], lr = c[0];
  for (var i = 0; i < n; i++) {
    var F = (1 - q.hwna) * (lf + lv + 0.5 * la) + q.hwna * c[i], V = (1 - q.hwnb) * (lv + la) + q.hwnb * (F - lf), A = (1 - q.hwnc) * la + q.hwnc * (V - lv);
    var r = F + V + 0.5 * A, vr = (1 - q.hwcnd) * lvar + q.hwcnd * (lp - lr) * (lp - lr), sd = Math.sqrt(lvar);
    mid[i] = r; up[i] = r + q.mult * sd; lo[i] = r - q.mult * sd;
    lp = c[i]; la = A; lf = F; lv = V; lvar = vr; lr = r;
  }
  return { mid: mid, up: up, lo: lo };
});
/* TTR DVI (David Varadi): percent-ranked magnitude and stretch, weighted 0.8 / 0.2 */
X2('dvivar', { pane: true, p: { rank: 252 }, plots: [['dvi', 'line', '#38bdf8'], ['mag', 'line', 'rgba(251,146,60,.6)'], ['str', 'line', 'rgba(167,139,250,.6)']], levels: [0.5], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, c = C.c, s3 = L.sma(c, 3), r = arr(n), b = arr(n), t = arr(n), u = arr(n), i;
  for (i = 0; i < n; i++) if (ok(s3[i]) && s3[i] !== 0) r[i] = c[i] / s3[i] - 1;
  var m5 = L.sma(r, 5), m100 = L.sma(r, 100);
  for (i = 0; i < n; i++) if (ok(m5[i]) && ok(m100[i])) t[i] = (m5[i] + m100[i] / 10) / 2;
  var mag = L.sma(t, 5);
  for (i = 1; i < n; i++) b[i] = c[i] > c[i - 1] ? 1 : -1;
  var b10 = L.sum(b, 10), b100 = L.sum(b, 100);
  for (i = 0; i < n; i++) if (ok(b10[i]) && ok(b100[i])) u[i] = (b10[i] + b100[i] / 10) / 2;
  var st = L.sma(u, 2), pm = B24.prankTTR(mag, q.rank), ps = B24.prankTTR(st, q.rank), d = arr(n);
  for (i = 0; i < n; i++) if (ok(pm[i]) && ok(ps[i])) d[i] = 0.8 * pm[i] + 0.2 * ps[i];
  return { dvi: d, mag: pm, str: ps };
});
/* backtrader DV2 (David Varadi): percent rank of the 2-bar average of close / (high+low)/2 */
X2('dv2var', { pane: true, p: { rank: 252, ma: 2 }, plots: [['v', 'line', '#38bdf8']], levels: [50], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, x = arr(n), i;
  for (i = 0; i < n; i++) { var m = (C.h[i] + C.l[i]) / 2; if (m !== 0) x[i] = C.c[i] / m; }
  var p = B24.prankBT(L.sma(x, q.ma), q.rank), v = arr(n);
  for (i = 0; i < n; i++) if (ok(p[i])) v[i] = p[i] * 100;
  return { v: v };
});
/* backtrader haDelta (Dan Valcu): Heikin-Ashi close − open, with its 3-bar SMA */

/* batch 25: the reference books (Colby, Achelis, Kaufman, Murphy, Bulkowski) — single-symbol entries not yet on the page; each written from its author's published method (no code copied) */
var B25 = {
  /* confirmed swing points: a pivot high at j has h[j] > the `len` highs before it and >= the `len` highs after it (low mirrored);
     it becomes known at bar j + len. Alternating zigzag: a new pivot of the same type replaces the last one if it is more extreme. */
  zz: function (C, len) {
    var n = C.c.length, ev = new Array(n), i, j, k;
    function isH(j) { for (k = 1; k <= len; k++) { if (!(C.h[j] > C.h[j - k]) || !(C.h[j] >= C.h[j + k])) return false; } return true; }
    function isL(j) { for (k = 1; k <= len; k++) { if (!(C.l[j] < C.l[j - k]) || !(C.l[j] <= C.l[j + k])) return false; } return true; }
    var zz = [];
    for (i = 0; i < n; i++) {
      j = i - len;
      if (j >= len) {
        var t = isH(j) ? 1 : isL(j) ? -1 : 0;
        if (t) {
          var v = t > 0 ? C.h[j] : C.l[j], ls = zz[zz.length - 1];
          if (ls && ls.t === t) { if (t > 0 ? v > ls.v : v < ls.v) zz[zz.length - 1] = { t: t, v: v, i: j }; }
          else zz.push({ t: t, v: v, i: j });
        }
      }
      ev[i] = zz.slice(-3);                                   /* the last three swing points known at bar i */
    }
    return ev;
  },
  near: function (x, c) { return ok(x) && x >= 0.5 * c && x <= 2 * c ? x : N; },     /* projected lines are drawn only near price */
  body: function (C, i) { return Math.abs(C.c[i] - C.o[i]); },
  /* the body of bar b covers the body of bar a and is larger */
  engulfs: function (C, b, a) {
    return Math.max(C.o[b], C.c[b]) >= Math.max(C.o[a], C.c[a]) && Math.min(C.o[b], C.c[b]) <= Math.min(C.o[a], C.c[a]) && B25.body(C, b) > B25.body(C, a);
  },
  /* twin spikes (pipe: bars i-1, i) or spikes around a shallower middle bar (horn: bars i-2, i); confirmed by a close beyond the pattern */
  spikes: function (C, q, L, gap) {
    var n = C.c.length, rg = arr(n), i, bu = arr(n), be = arr(n);
    for (i = 0; i < n; i++) rg[i] = C.h[i] - C.l[i];
    var av = L.sma(rg, q.len), ll = L.lowest(C.l, q.len), hh = L.highest(C.h, q.len), cb = null, cs = null;
    for (i = 0; i < n; i++) {
      if (cb) { if (C.c[i] > cb.top) { bu[i] = 1; cb = null; } else if (C.c[i] < cb.bot || i - cb.at > q.cfb) cb = null; }
      if (cs) { if (C.c[i] < cs.bot) { be[i] = 1; cs = null; } else if (C.c[i] > cs.top || i - cs.at > q.cfb) cs = null; }
      var a = i - gap, p = a - 1; if (p < 0 || !ok(av[p]) || !(av[p] > 0)) continue;
      var A = av[p], big = rg[a] >= q.mult * A && rg[i] >= q.mult * A, top = -Infinity, bot = Infinity;
      if (!big) continue;
      for (var k = a; k <= i; k++) { if (C.h[k] > top) top = C.h[k]; if (C.l[k] < bot) bot = C.l[k]; }
      var midL = gap === 2 ? C.l[i - 1] > Math.max(C.l[a], C.l[i]) : true, midH = gap === 2 ? C.h[i - 1] < Math.min(C.h[a], C.h[i]) : true;
      if (Math.max(C.l[a], C.l[i]) < ll[p] && Math.abs(C.l[a] - C.l[i]) <= 0.3 * A && midL) cb = { top: top, bot: bot, at: i };
      if (Math.min(C.h[a], C.h[i]) > hh[p] && Math.abs(C.h[a] - C.h[i]) <= 0.3 * A && midH) cs = { top: top, bot: bot, at: i };
    }
    return { bull: bu, bear: be };
  },
  sh: function (b, s) { return [{ key: 'bull', below: true, color: '#34d399', text: b }, { key: 'bear', below: false, color: '#ff5a4d', text: s }]; }
};

/* Andrews' Pitchfork (Alan Andrews' median-line "action and reaction"; Schiff and modified Schiff variants) */
X2('pitchfork', { p: { len: 10, pfmode: 0 }, b: { len: [2, 100], pfmode: [0, 2] }, breaks: true, sparse: true,
  plots: [['hi', 'line', 'rgba(255,90,77,.75)'], ['mid', 'line', '#facc15'], ['lo', 'line', 'rgba(52,211,153,.75)']] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), hi = arr(n), mid = arr(n), lo = arr(n), md = Math.round(q.pfmode);
  for (var i = 0; i < n; i++) {
    var z = ev[i]; if (z.length < 3) continue;
    var A = z[0], B = z[1], P = z[2], x0 = A.i, y0 = A.v;
    if (md >= 1) y0 = (A.v + B.v) / 2;
    if (md === 2) x0 = (A.i + B.i) / 2;
    var mx = (B.i + P.i) / 2, my = (B.v + P.v) / 2, s = (my - y0) / (mx - x0);
    var H = B.v > P.v ? B : P, Lw = B.v > P.v ? P : B;
    mid[i] = B25.near(y0 + s * (i - x0), C.c[i]);
    hi[i] = B25.near(H.v + s * (i - H.i), C.c[i]);
    lo[i] = B25.near(Lw.v + s * (i - Lw.i), C.c[i]);
  }
  return { hi: hi, mid: mid, lo: lo };
});

/* Fibonacci Fan (Achelis; Murphy): from the start of the last swing through its 38.2 / 50 / 61.8 % retracements at the swing's end */
X2('fibfan', { p: { len: 10 }, b: { len: [2, 100] }, breaks: true, sparse: true,
  plots: [['f0', 'line', 'rgba(156,163,175,.7)'], ['f382', 'line', '#fb923c'], ['f5', 'line', '#facc15'], ['f618', 'line', '#34d399']] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), R = [1, 0.618, 0.5, 0.382], K = ['f0', 'f382', 'f5', 'f618'], o = {}, k;
  K.forEach(function (x) { o[x] = arr(n); });
  for (var i = 0; i < n; i++) {
    var z = ev[i]; if (z.length < 2) continue;
    var A = z[z.length - 2], B = z[z.length - 1], d = (B.v - A.v) / (B.i - A.i);
    for (k = 0; k < 4; k++) o[K[k]][i] = B25.near(A.v + R[k] * d * (i - A.i), C.c[i]);
  }
  return o;
});

/* Speed Resistance Lines (Edson Gould; Achelis, Murphy): lines from the start of the last swing through 1/3 and 2/3 of its move */
X2('srlines', { p: { len: 10 }, b: { len: [2, 100] }, breaks: true, sparse: true,
  plots: [['s0', 'line', 'rgba(156,163,175,.7)'], ['s2', 'line', '#38bdf8'], ['s1', 'line', '#c084fc']] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), s0 = arr(n), s2 = arr(n), s1 = arr(n);
  for (var i = 0; i < n; i++) {
    var z = ev[i]; if (z.length < 2) continue;
    var A = z[z.length - 2], B = z[z.length - 1], d = (B.v - A.v) / (B.i - A.i) * (i - A.i);
    s0[i] = B25.near(A.v + d, C.c[i]); s2[i] = B25.near(A.v + d * 2 / 3, C.c[i]); s1[i] = B25.near(A.v + d / 3, C.c[i]);
  }
  return { s0: s0, s2: s2, s1: s1 };
});

/* Fibonacci Time Zones (Achelis; Murphy): marks 1, 2, 3, 5, 8, 13, 21 … bars after the last swing point */
X2('fibtz', { p: { len: 10 }, b: { len: [2, 100] }, sparse: true, plots: [], shapes: [{ key: 'tz', below: true, color: '#facc15', text: 'F' }] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), tz = arr(n), F = {}, a = 1, b = 2;
  F[1] = 1; while (b < 1e6) { F[b] = 1; var t = a + b; a = b; b = t; }
  for (var i = 0; i < n; i++) { var z = ev[i]; if (z.length && F[i - z[z.length - 1].i]) tz[i] = 1; }
  return { tz: tz };
});

/* Bomar Bands (Bob Bomar; Colby): bands around a 21-bar average, as wide as needed to hold 85 % of the last year's closes */
X2('bomar', { p: { len: 21, lb: 250, bmpct: 85 }, b: { len: [2, 200], lb: [20, 1000], bmpct: [50, 99, 1] }, band: ['up', 'lo', 'rgba(56,189,248,.06)'],
  plots: [['up', 'line', '#38bdf8'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#38bdf8']] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), dev = arr(n), up = arr(n), lo = arr(n), i, p = q.bmpct / 100, w = [], cnt = 0;
  function pos(x) { var a = 0, b = w.length; while (a < b) { var md = (a + b) >> 1; if (w[md] < x) a = md + 1; else b = md; } return a; }
  for (i = 0; i < n; i++) if (ok(m[i]) && m[i] > 0) dev[i] = Math.abs(C.c[i] / m[i] - 1);
  for (i = 0; i < n; i++) {                                 /* sorted window of the last lb deviations */
    if (!ok(dev[i])) { w.length = 0; cnt = 0; continue; }
    w.splice(pos(dev[i]), 0, dev[i]); cnt++;
    if (cnt > q.lb) { w.splice(pos(dev[i - q.lb]), 1); cnt = q.lb; }
    if (cnt < q.lb) continue;
    var r = p * (q.lb - 1), f = Math.floor(r), x = f + 1 < q.lb ? w[f] + (r - f) * (w[f + 1] - w[f]) : w[f];
    up[i] = m[i] * (1 + x); lo[i] = m[i] * (1 - x);
  }
  return { up: up, mid: m, lo: lo };
});

/* Moving Average Projected Crossover (Kaufman, Trading Systems and Methods): the close next bar that would make the two SMAs meet */
/* Williams A/D Oscillator — the Daily Raw Figure (Larry Williams; Kaufman): ((H−O)+(C−L)) / 2(H−L), exponentially smoothed */
X2('wadosc', { pane: true, p: { alpha: 0.3 }, b: { alpha: [0.01, 1, 1] }, plots: [['v', 'line', '#38bdf8'], ['raw', 'dots', 'rgba(156,163,175,.6)']], levels: [70, 50, 30], range: [0, 100] }, function (C, q) {
  var n = C.c.length, raw = arr(n), v = arr(n), e = N;
  for (var i = 0; i < n; i++) {
    var rg = C.h[i] - C.l[i];
    raw[i] = rg > 0 ? 100 * ((C.h[i] - C.o[i]) + (C.c[i] - C.l[i])) / (2 * rg) : 50;
    e = ok(e) ? e + q.alpha * (raw[i] - e) : raw[i]; v[i] = e;
  }
  return { v: v, raw: raw };
});

/* Nofri Congestion-Phase System (Eugene Nofri; Kaufman): inside a congestion zone, fade two closes in a row */
X2('nofri', { p: {}, sparse: true, breaks: true, plots: [['ch', 'step', 'rgba(255,90,77,.6)'], ['cl', 'step', 'rgba(52,211,153,.6)']], shapes: B25.sh('B', 'S') }, function (C) {
  var n = C.c.length, c = C.c, ch = arr(n), cl = arr(n), bu = arr(n), be = arr(n), H = N, Lo = N;
  for (var i = 3; i < n; i++) {
    var dn2 = c[i] < c[i - 1] && c[i - 1] < c[i - 2], up2 = c[i] > c[i - 1] && c[i - 1] > c[i - 2];
    if ((ok(H) && c[i] > H) || (ok(Lo) && c[i] < Lo)) { H = N; Lo = N; }
    else if (ok(H) && ok(Lo) && H > Lo) { if (dn2) bu[i] = 1; if (up2) be[i] = 1; }
    if (C.h[i - 2] > C.h[i - 3] && dn2) H = C.h[i - 2];
    if (C.l[i - 2] < C.l[i - 3] && up2) Lo = C.l[i - 2];
    ch[i] = H; cl[i] = Lo;
  }
  return { ch: ch, cl: cl, bull: bu, bear: be };
});

/* January Barometer (Yale Hirsch; Colby): January's return, and how the rest of the year has gone since */
X2('janbaro', { pane: true, sparse: true, p: {}, plots: [['jan', 'step', '#facc15'], ['rest', 'line', '#38bdf8']], levels: [0] }, function (C) {
  var n = C.c.length, jan = arr(n), rest = arr(n), lc = {};
  for (var i = 0; i < n; i++) {
    var d = new Date(C.t[i] * 1000), y = d.getUTCFullYear(), m = d.getUTCMonth(), kj = y * 12, kd = y * 12 - 1;
    if (m >= 1 && kj in lc && kd in lc && lc[kd] > 0 && lc[kj] > 0) { jan[i] = 100 * (lc[kj] / lc[kd] - 1); rest[i] = 100 * (C.c[i] / lc[kj] - 1); }
    lc[y * 12 + m] = C.c[i];
  }
  return { jan: jan, rest: rest };
});

/* Pipe Bottom / Top (Bulkowski, Encyclopedia of Chart Patterns): twin adjacent spikes, confirmed by a close beyond the pattern */
X2('pipe', { p: { len: 10, mult: 1.3, cfb: 10 }, b: { len: [3, 100], mult: [0.5, 5, 1], cfb: [1, 50] }, plots: [], shapes: B25.sh('PB', 'PT') }, function (C, q, L) {
  return B25.spikes(C, q, L, 1);
});

/* Horn Bottom / Top (Bulkowski): two spikes with a shallower bar between them, confirmed by a close beyond the pattern */
X2('horn', { p: { len: 10, mult: 1.3, cfb: 10 }, b: { len: [3, 100], mult: [0.5, 5, 1], cfb: [1, 50] }, plots: [], shapes: B25.sh('HB', 'HT') }, function (C, q, L) {
  return B25.spikes(C, q, L, 2);
});

/* Last Engulfing Bottom / Top (Bulkowski): an engulfing candle against the trend */
X2('lastengulf', { p: { len: 10 }, b: { len: [2, 100] }, plots: [], shapes: [{ key: 'bot', below: true, color: '#34d399', text: 'LE' }, { key: 'top', below: false, color: '#ff5a4d', text: 'LE' }] }, function (C, q, L) {
  var n = C.c.length, ma = L.sma(C.c, q.len), bot = arr(n), top = arr(n);
  for (var i = 2; i < n; i++) {
    var p = i - 2, a = i - 1; if (!ok(ma[p]) || !B25.engulfs(C, i, a)) continue;
    if (C.c[p] < ma[p] && C.c[a] > C.o[a] && C.c[i] < C.o[i]) bot[i] = 1;
    if (C.c[p] > ma[p] && C.c[a] < C.o[a] && C.c[i] > C.o[i]) top[i] = 1;
  }
  return { bot: bot, top: top };
});

/* batch 26: built-in libraries of other platforms (Tongdaxin/Wenhua Chinese formulas, Chan theory, Japanese Ichimoku/Sakata tradition, Russian MT4 digital filters, TradeStation ShowMe); each written from its author's published method (no code copied) */
var B26 = {
  /* Kravchuk's digital filters (FATL, RFTL, SATL, RSTL): fixed FIR weights, newest bar first (the Finware set distributed with MetaTrader) */
  FATL: [0.4360409450, 0.3658689069, 0.2460452079, 0.1104506886, -0.0054034585, -0.0760367731, -0.0933058722, -0.0670110374, -0.0190795053, 0.0259609206,
    0.0502044896, 0.0477818607, 0.0249252327, -0.0047706151, -0.0272432537, -0.0338917071, -0.0244141482, -0.0055774838, 0.0128149838, 0.0226522218,
    0.0208778257, 0.0100299086, -0.0036771622, -0.0136744850, -0.0160483392, -0.0108597376, -0.0016060704, 0.0069480557, 0.0110573605, 0.0095711419,
    0.0040444064, -0.0023824623, -0.0067093714, -0.0072003400, -0.0047717710, 0.0005541115, 0.0007860160, 0.0130129076, 0.0040364019],
  RFTL: [-0.0025097319, 0.0513007762, 0.1142800493, 0.1699342860, 0.2025269304, 0.2025269304, 0.1699342860, 0.1142800493, 0.0513007762, -0.0025097319,
    -0.0353166244, -0.0433375629, -0.0311244617, -0.0088618137, 0.0120580088, 0.0233183633, 0.0221931304, 0.0115769653, -0.0022157966, -0.0126536111,
    -0.0157416029, -0.0113395830, -0.0025905610, 0.0059521459, 0.0105212252, 0.0096970755, 0.0046585685, -0.0017079230, -0.0063513565, -0.0074539350,
    -0.0050439973, -0.0007459678, 0.0032271474, 0.0051357867, 0.0044454862, 0.0018784961, -0.0011065767, -0.0031162862, -0.0033443253, -0.0022163335,
    0.0002573669, 0.0003650790, 0.0060440751, 0.0018747783],
  SATL: [0.0982862174, 0.0975682269, 0.0961401078, 0.0940230544, 0.0912437090, 0.0878391006, 0.0838544303, 0.0793406350, 0.0743569346, 0.0689666682,
    0.0632381578, 0.0572428925, 0.0510534242, 0.0447468229, 0.0383959950, 0.0320735368, 0.0258537721, 0.0198005183, 0.0139807863, 0.0084512448,
    0.0032639979, -0.0015350359, -0.0059060082, -0.0098190256, -0.0132507215, -0.0161875265, -0.0186164872, -0.0205446727, -0.0219739146, -0.0229204861,
    -0.0234080863, -0.0234566315, -0.0231017777, -0.0223796900, -0.0213300463, -0.0199924534, -0.0184126992, -0.0166377699, -0.0147139428, -0.0126796776,
    -0.0105938331, -0.0084736770, -0.0063841850, -0.0043466731, -0.0023956944, -0.0005535180, 0.0011421469, 0.0026845693, 0.0040471369, 0.0052380201,
    0.0062194591, 0.0070340085, 0.0076266453, 0.0080376628, 0.0083037666, 0.0083694798, 0.0082901022, 0.0080741359, 0.0077543820, 0.0073260526,
    0.0068163569, 0.0062325477, 0.0056078229, 0.0049516078, 0.0161380976],
  RSTL: [-0.0074151919, -0.0060698985, -0.0044979052, -0.0027054278, -0.0007031702, 0.0014951741, 0.0038713513, 0.0064043271, 0.0090702334, 0.0118431116,
    0.0146922652, 0.0175884606, 0.0204976517, 0.0233865835, 0.0262218588, 0.0289681736, 0.0315922931, 0.0340614696, 0.0363444061, 0.0384120882,
    0.0402373884, 0.0417969735, 0.0430701377, 0.0440399188, 0.0446941124, 0.0450230100, 0.0450230100, 0.0446941124, 0.0440399188, 0.0430701377,
    0.0417969735, 0.0402373884, 0.0384120882, 0.0363444061, 0.0340614696, 0.0315922931, 0.0289681736, 0.0262218588, 0.0233865835, 0.0204976517,
    0.0175884606, 0.0146922652, 0.0118431116, 0.0090702334, 0.0064043271, 0.0038713513, 0.0014951741, -0.0007031702, -0.0027054278, -0.0044979052,
    -0.0060698985, -0.0074151919, -0.0085278517, -0.0094111161, -0.0100658241, -0.0104994302, -0.0107227904, -0.0107450280, -0.0105824763, -0.0102517019,
    -0.0097708805, -0.0091581551, -0.0084345004, -0.0076214397, -0.0067401718, -0.0058083144, -0.0048528295, -0.0038816271, -0.0029244713, -0.0019911267,
    -0.0010974211, -0.0002535559, 0.0005231953, 0.0012297491, 0.0018539149, 0.0023994354, 0.0028490136, 0.0032221429, 0.0034936183, 0.0036818974,
    0.0038037944, 0.0038338964, 0.0037975350, 0.0036986051, 0.0035521320, 0.0033559226, 0.0031224409, 0.0028550092, 0.0025688349, 0.0022682355,
    0.0073925495],
  /* FIR filter: out[i] = sum w[k]·x[i−k], NaN until w.length defined values */
  fir: function (x, w) {
    var n = x.length, m = w.length, o = arr(n);
    for (var i = m - 1; i < n; i++) {
      var s = 0, good = true;
      for (var k = 0; k < m; k++) { var v = x[i - k]; if (!ok(v)) { good = false; break; } s += w[k] * v; }
      if (good) o[i] = s;
    }
    return o;
  },
  /* Chinese SMA(X, N, M) of Tongdaxin: Y = (M·X + (N − M)·Y′)/N, started at the first defined X */
  csma: function (x, n, m) {
    var o = arr(x.length), y = N;
    for (var i = 0; i < x.length; i++) { if (!ok(x[i])) continue; y = ok(y) ? (m * x[i] + (n - m) * y) / n : x[i]; o[i] = y; }
    return o;
  },
  /* pivot at bar j = i − len, known at bar i: 1 high, −1 low, 0 none (a bar that is both counts as a high) */
  piv: function (h, l, len, i) {
    var j = i - len, k, up = true, dn = true; if (j - len < 0) return 0;
    for (k = 1; k <= len; k++) {
      if (!(h[j] > h[j - k]) || !(h[j] >= h[j + k])) up = false;
      if (!(l[j] < l[j - k]) || !(l[j] <= l[j + k])) dn = false;
      if (!up && !dn) return 0;
    }
    return up ? 1 : dn ? -1 : 0;
  },
  /* alternating swing list (same type in a row keeps the more extreme), updated at each confirmation; f(i, zz) called on every bar */
  swings: function (C, len, f) {
    var zz = [];
    for (var i = 0; i < C.c.length; i++) {
      var pv = B26.piv(C.h, C.l, len, i);
      if (pv) {
        var j = i - len, v = pv > 0 ? C.h[j] : C.l[j], ls = zz[zz.length - 1];
        if (ls && ls.t === pv) { if (pv > 0 ? v > ls.v : v < ls.v) { ls.v = v; ls.i = j; } } else zz.push({ t: pv, v: v, i: j });
      }
      f(i, zz);
    }
  },
  /* Chan theory (缠论): containment-merged bars → fractals → strokes (笔); calls back on each confirmed vertex */
  chan: function (C, onVertex) {
    var n = C.c.length, M = [], P = null, i;
    for (i = 0; i < n; i++) {
      var h = C.h[i], l = C.l[i], k = M.length - 1;
      if (k >= 0) {
        var m = M[k];
        if ((h >= m.h && l <= m.l) || (h <= m.h && l >= m.l)) {          /* containment: merge in the current direction */
          var up = k === 0 || m.h > M[k - 1].h;
          if (up) { if (h > m.h) { m.h = h; m.hi = i; } if (l > m.l) { m.l = l; m.lo = i; } }
          else { if (h < m.h) { m.h = h; m.hi = i; } if (l < m.l) { m.l = l; m.lo = i; } }
          continue;
        }
      }
      M.push({ h: h, l: l, hi: i, lo: i });
      k = M.length - 1;
      if (k < 2) continue;
      var a = M[k - 2], b = M[k - 1], c = M[k], F = null;
      if (b.h > a.h && b.h > c.h) F = { t: 1, v: b.h, k: k - 1, i: b.hi };
      else if (b.l < a.l && b.l < c.l) F = { t: -1, v: b.l, k: k - 1, i: b.lo };
      if (!F) continue;
      if (!P) { P = F; continue; }
      if (F.t === P.t) { if (F.t > 0 ? F.v > P.v : F.v < P.v) P = F; continue; }
      if (F.k - P.k >= 4 && (P.t > 0 ? F.v < P.v : F.v > P.v)) { onVertex(P, i); P = F; }
    }
  },
  sstd: function (x, n) {                       /* sample standard deviation (STD of Tongdaxin) */
    var o = arr(x.length);
    for (var i = n - 1; i < x.length; i++) {
      var s = 0, s2 = 0, good = true;
      for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { good = false; break; } s += v; }
      if (!good) continue;
      var mu = s / n;
      for (k = 0; k < n; k++) { var d = x[i - k] - mu; s2 += d * d; }
      o[i] = Math.sqrt(s2 / (n - 1));
    }
    return o;
  }
};

/* ---------- Tongdaxin / Wenhua (Chinese formula libraries) ---------- */
X2('mike', { p: { len: 10 }, b: { len: [2, 120] }, plots: [['sr', 'line', 'rgba(255,90,77,.55)'], ['mr', 'line', 'rgba(255,90,77,.8)'], ['wr', 'line', '#ff5a4d'],
  ['ws', 'line', '#34d399'], ['ms', 'line', 'rgba(52,211,153,.8)'], ['ss', 'line', 'rgba(52,211,153,.55)']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), K = ['wr', 'mr', 'sr', 'ws', 'ms', 'ss'], o = {}, i, j;
  for (j = 0; j < 6; j++) o[K[j]] = arr(n);
  for (i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i])) continue;
    var t = (C.h[i] + C.l[i] + C.c[i]) / 3, H = hh[i], Lo = ll[i];
    var v = [t + (t - Lo), t + (H - Lo), 2 * H - Lo, t - (H - t), t - (H - Lo), 2 * Lo - H];
    for (j = 0; j < 6; j++) if (v[j] > 0.25 * t && v[j] < 4 * t) o[K[j]][i] = v[j];
  }
  return o;
});

X2('bbi', { p: { l1: 3, l2: 6, l3: 12, l4: 24, bbl: 11, mult: 6 }, b: { l1: [1, 500], l2: [1, 500], l3: [1, 500], l4: [1, 500], bbl: [2, 200], mult: [0.1, 20, 1] },
  plots: [['up', 'line', 'rgba(96,165,250,.8)'], ['bbi', 'line', '#f59e0b'], ['lo', 'line', 'rgba(96,165,250,.8)']], band: ['up', 'lo', 'rgba(96,165,250,.07)'] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.c, q.l1), b = L.sma(C.c, q.l2), c = L.sma(C.c, q.l3), d = L.sma(C.c, q.l4), v = arr(n), up = arr(n), lo = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(c[i]) && ok(d[i])) v[i] = (a[i] + b[i] + c[i] + d[i]) / 4;
  var sd = B26.sstd(v, q.bbl);
  for (i = 0; i < n; i++) if (ok(v[i]) && ok(sd[i])) { up[i] = v[i] + q.mult * sd[i]; var x = v[i] - q.mult * sd[i]; if (x > 0.25 * v[i]) lo[i] = x; }
  return { bbi: v, up: up, lo: lo };
});

X2('pbx', { p: { pbx1: 4, pbx2: 6, pbx3: 9, pbx4: 13, pbx5: 18, pbx6: 24 },
  b: { pbx1: [1, 125], pbx2: [1, 125], pbx3: [1, 125], pbx4: [1, 125], pbx5: [1, 125], pbx6: [1, 125] },
  plots: [['p1', 'line', '#f472b6'], ['p2', 'line', '#fb923c'], ['p3', 'line', '#facc15'], ['p4', 'line', '#34d399'], ['p5', 'line', '#38bdf8'], ['p6', 'line', '#a78bfa']] }, function (C, q, L) {
  var n = C.c.length, o = {};
  [q.pbx1, q.pbx2, q.pbx3, q.pbx4, q.pbx5, q.pbx6].forEach(function (m, j) {
    var a = L.ema(C.c, m), b = L.ema(C.c, 2 * m), c = L.ema(C.c, 4 * m), v = arr(n);
    for (var i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(c[i])) v[i] = (a[i] + b[i] + c[i]) / 3;
    o['p' + (j + 1)] = v;
  });
  return o;
});

X2('gdx', { p: { len: 30, pct: 9 }, b: { len: [2, 120], pct: [0.5, 50, 1] }, plots: [['up', 'line', '#ff5a4d'], ['jax', 'line', '#f59e0b'], ['lo', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, ma = L.sma(C.c, q.len), jax = arr(n), up = arr(n), lo = arr(n), y = N, i;
  for (i = 0; i < n; i++) {
    if (!ok(ma[i]) || ma[i] === 0) continue;
    var aa = Math.abs((2 * C.c[i] + C.h[i] + C.l[i]) / 4 - ma[i]) / ma[i];
    if (aa > 1) aa = 1;
    y = ok(y) ? aa * C.c[i] + (1 - aa) * y : C.c[i];
    jax[i] = y; up[i] = (1 + q.pct / 100) * y; lo[i] = (1 - q.pct / 100) * y;
  }
  return { jax: jax, up: up, lo: lo };
});

X2('lonql', { pane: true, p: { fast: 10, slow: 20, ma: 10 }, b: { fast: [1, 200], slow: [2, 400], ma: [1, 100] }, plots: [['lon', 'hist', ''], ['ma', 'line', '#f59e0b']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, lg = arr(n), s = 0, i;
  for (i = 1; i < n; i++) {
    var rg = Math.max(C.h[i], C.h[i - 1]) - Math.min(C.l[i], C.l[i - 1]);
    var vid = rg > 0 ? (C.v[i] + C.v[i - 1]) / (rg * 100) : 0;
    s += (C.c[i] - C.c[i - 1]) * vid; lg[i] = s;
  }
  var d1 = B26.csma(lg, q.fast, 1), d2 = B26.csma(lg, q.slow, 1), lon = arr(n);
  for (i = 0; i < n; i++) if (ok(d1[i]) && ok(d2[i])) lon[i] = d1[i] - d2[i];
  return { lon: lon, ma: L.sma(lon, q.ma) };
});

X2('ddi', { pane: true, p: { len: 13, ddisl: 26, ddiw: 1, ma: 5 }, b: { len: [2, 200], ddisl: [2, 200], ddiw: [1, 50], ma: [1, 100] },
  plots: [['ddi', 'hist', ''], ['addi', 'line', '#38bdf8'], ['ad', 'line', '#f59e0b']], levels: [0], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, z = arr(n), f = arr(n), i;
  for (i = 1; i < n; i++) {
    var tr = Math.max(Math.abs(C.h[i] - C.h[i - 1]), Math.abs(C.l[i] - C.l[i - 1])), s0 = C.h[i] + C.l[i], s1 = C.h[i - 1] + C.l[i - 1];
    z[i] = s0 > s1 ? tr : 0; f[i] = s0 < s1 ? tr : 0;
  }
  var sz = L.sum(z, q.len), sf = L.sum(f, q.len), d = arr(n), w = Math.min(q.ddiw, q.ddisl);
  for (i = 0; i < n; i++) if (ok(sz[i]) && ok(sf[i])) d[i] = sz[i] + sf[i] > 0 ? (sz[i] - sf[i]) / (sz[i] + sf[i]) : 0;
  var ad = B26.csma(d, q.ddisl, w);
  return { ddi: d, addi: ad, ad: L.sma(ad, q.ma) };
});

/* Chan theory (缠论, 缠中说禅): strokes and pivot zones */
X2('chanbi', { p: {}, breaks: true, sparse: true, plots: [['hi', 'line', '#ff5a4d'], ['lo', 'line', '#34d399']],
  shapes: [{ key: 'top', below: false, color: '#ff5a4d', text: 'BI' }, { key: 'bot', below: true, color: '#34d399', text: 'BI' }] }, function (C) {
  var n = C.c.length, hi = arr(n), lo = arr(n), top = arr(n), bot = arr(n), ev = [];
  B26.chan(C, function (V, at) { ev.push({ V: V, at: at }); });
  var e = 0, H = N, Lw = N;
  for (var i = 0; i < n; i++) {
    while (e < ev.length && ev[e].at === i) { var V = ev[e].V; if (V.t > 0) { H = V.v; top[i] = 1; } else { Lw = V.v; bot[i] = 1; } e++; }
    hi[i] = H; lo[i] = Lw;
  }
  return { hi: hi, lo: lo, top: top, bot: bot };
});

X2('chanzs', { p: {}, breaks: true, sparse: true, plots: [['zg', 'line', '#f59e0b'], ['zd', 'line', '#38bdf8']], band: ['zg', 'zd', 'rgba(245,158,11,.08)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: '3B' }, { key: 'sell', below: false, color: '#ff5a4d', text: '3S' }] }, function (C) {
  var n = C.c.length, zg = arr(n), zd = arr(n), buy = arr(n), sell = arr(n), ev = [];
  B26.chan(C, function (V, at) { ev.push({ V: V, at: at }); });
  var S = [], Z = null, prev = null, e = 0, G = N, D = N;
  for (var i = 0; i < n; i++) {
    while (e < ev.length && ev[e].at === i) {
      var V = ev[e].V; e++;
      if (prev) {
        var s = { hi: Math.max(prev.v, V.v), lo: Math.min(prev.v, V.v), up: V.t > 0 }, m = S.length; S.push(s);
        if (Z && s.lo < Z.zg && s.hi > Z.zd) Z.end = m;
        else {
          if (Z && m - 1 === Z.end) {          /* the first stroke that misses the zone: the pullback after the stroke that left it */
            if (!s.up && s.lo > Z.zg && S[m - 1].hi > Z.zg) buy[i] = 1;
            if (s.up && s.hi < Z.zd && S[m - 1].lo < Z.zd) sell[i] = 1;
          }
          if (m >= 2 && (!Z || m - 2 > Z.end)) {
            var g = Math.min(S[m].hi, S[m - 1].hi, S[m - 2].hi), d = Math.max(S[m].lo, S[m - 1].lo, S[m - 2].lo);
            if (g > d) { Z = { zg: g, zd: d, end: m }; G = g; D = d; }
          }
        }
      }
      prev = V;
    }
    zg[i] = G; zd[i] = D;
  }
  return { zg: zg, zd: zd, buy: buy, sell: sell };
});

/* ---------- Japanese tradition ---------- */
X2('sanku', { p: { len: 10 }, b: { len: [3, 60] }, sparse: true, plots: [],
  shapes: [{ key: 'sell', below: false, color: '#ff5a4d', text: '3G' }, { key: 'buy', below: true, color: '#34d399', text: '3G' }] }, function (C, q) {
  var n = C.c.length, sell = arr(n), buy = arr(n), gu = [], gd = [], i;
  for (i = 1; i < n; i++) {
    var up = C.l[i] > C.h[i - 1], dn = C.h[i] < C.l[i - 1];
    if (up) { gu = gu.filter(function (j) { return j > i - q.len; }); gu.push(i); gd = []; if (gu.length === 3) sell[i] = 1; }
    if (dn) { gd = gd.filter(function (j) { return j > i - q.len; }); gd.push(i); gu = []; if (gd.length === 3) buy[i] = 1; }
  }
  return { sell: sell, buy: buy };
});

X2('ichitgt', { p: { n: 10 }, b: { n: [2, 60] }, breaks: true, plots: [['e', 'line', '#a78bfa'], ['n', 'line', '#facc15'], ['v', 'line', '#fb923c'], ['nt', 'line', '#38bdf8']] }, function (C, q) {
  var nb = C.c.length, o = { v: arr(nb), n: arr(nb), e: arr(nb), nt: arr(nb) };
  B26.swings(C, q.n, function (i, zz) {
    if (zz.length < 3) return;
    var A = zz[zz.length - 3].v, B = zz[zz.length - 2].v, c = zz[zz.length - 1].v;
    var t = { v: B + (B - c), n: c + (B - A), e: B + (B - A), nt: c + (c - A) };
    for (var k in t) if (t[k] > 0.25 * c && t[k] < 4 * c) o[k][i] = t[k];
  });
  return o;
});

X2('ichitime', { p: { n: 5 }, b: { n: [2, 30] }, sparse: true, plots: [],
  shapes: [{ key: 'k9', below: true, color: '#facc15', text: '9' }, { key: 'k17', below: true, color: '#fb923c', text: '17' }, { key: 'k26', below: true, color: '#ff5a4d', text: '26' },
    { key: 'k33', below: true, color: '#a78bfa', text: '33' }, { key: 'k42', below: true, color: '#38bdf8', text: '42' }, { key: 'k65', below: true, color: '#34d399', text: '65' },
    { key: 'k76', below: true, color: '#f472b6', text: '76' }] }, function (C, q) {
  var nb = C.c.length, D = [9, 17, 26, 33, 42, 65, 76], o = {}, last = -1;
  D.forEach(function (d) { o['k' + d] = arr(nb); });
  for (var i = 0; i < nb; i++) {
    if (B26.piv(C.h, C.l, q.n, i)) last = i - q.n;
    if (last >= 0 && D.indexOf(i - last) >= 0) o['k' + (i - last)][i] = 1;
  }
  return o;
});

/* ---------- TradeStation ShowMe ---------- */
X2('island', { p: { islmax: 5 }, b: { islmax: [1, 30] }, sparse: true, plots: [],
  shapes: [{ key: 'top', below: false, color: '#ff5a4d', text: 'IR' }, { key: 'bot', below: true, color: '#34d399', text: 'IR' }] }, function (C, q) {
  var n = C.c.length, top = arr(n), bot = arr(n), h = C.h, l = C.l;
  for (var i = 2; i < n; i++) {
    var mnL = Infinity, mxH = -Infinity, ft = false, fb = false;
    for (var s = i - 1; s >= Math.max(1, i - q.islmax); s--) {
      if (l[s] < mnL) mnL = l[s]; if (h[s] > mxH) mxH = h[s];
      if (h[i] < mnL && h[s - 1] < mnL) ft = true;
      if (l[i] > mxH && l[s - 1] > mxH) fb = true;
    }
    if (ft) top[i] = 1; if (fb) bot[i] = 1;
  }
  return { top: top, bot: bot };
});

/* ---------- Russian MetaTrader classics ---------- */
X2('nonlag', { sparse: true, p: { len: 9 }, b: { len: [3, 100] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, Ln = q.len * 4 + q.len - 1, w = [], t = 0, k, i;
  for (k = 0; k < Ln; k++) {
    var g = t <= 0.5 ? 1 : 1 / (3 * Math.PI * t + 1);
    w.push(g * Math.cos(Math.PI * t));
    if (t < 1) t += 1 / (q.len - 2); else if (t < Ln - 1) t += (2 * 4 - 1) / (4 * q.len - 1);
  }
  var sw = 0; for (k = 0; k < Ln; k++) sw += w[k];
  var v = B26.fir(C.c, w), up = arr(n), dn = arr(n), pd = 0;
  for (i = 0; i < n; i++) {
    if (!ok(v[i]) || !(sw > 0)) continue;
    v[i] /= sw;
    var d = i > 0 && ok(v[i - 1]) && v[i] < v[i - 1] ? -1 : 1;
    if (d < 0) dn[i] = v[i]; else up[i] = v[i];
    if (pd && d !== pd) { if (pd < 0) dn[i] = v[i]; else up[i] = v[i]; }   /* the turning bar joins both colours */
    pd = d;
  }
  return { up: up, dn: dn };
});

X2('kfatl', { p: {}, plots: [['fatl', 'line', '#34d399'], ['rftl', 'line', '#ff5a4d']] }, function (C) {
  return { fatl: B26.fir(C.c, B26.FATL), rftl: B26.fir(C.c, B26.RFTL) };
});

X2('ksatl', { p: {}, plots: [['satl', 'line', '#38bdf8'], ['rstl', 'line', '#a78bfa']] }, function (C) {
  return { satl: B26.fir(C.c, B26.SATL), rstl: B26.fir(C.c, B26.RSTL) };
});

X2('kftlm', { pane: true, p: {}, plots: [['ftlm', 'hist', ''], ['stlm', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var f = B26.fir(C.c, B26.FATL), r = B26.fir(C.c, B26.RFTL), s = B26.fir(C.c, B26.SATL), rs = B26.fir(C.c, B26.RSTL);
  var d = function (a, b) { return a - b; };
  return { ftlm: L.map2(f, r, d), stlm: L.map2(s, rs, d) };
});

X2('kpcci', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  return { v: L.map2(C.c, B26.fir(C.c, B26.FATL), function (a, b) { return a - b; }) };
});

/* batch 27: TradingView built-ins and Pine ta.* functions not yet on the page, and open-source scripts of TradingView authors (glaz, blackcat1402, Mobius' thinkScript ports); each written from its author's published method (no code copied) */
var B27 = {
  /* thinkScript-style Hull average: WMA(2·WMA(x, floor(n/2)) − WMA(x, n), round(sqrt(n))) */
  hma: function (x, n) { return L.wma(L.map2(L.wma(x, Math.max(1, Math.floor(n / 2))), L.wma(x, n), function (p, q) { return 2 * p - q; }), Math.max(1, Math.round(Math.sqrt(n)))); },
  /* TDX SMA(X, N, M) as blackcat1402 writes it (xsa): a running N-sum seeds the first value once x[i−N] exists,
     then out = (x·M + out[1]·(N − M)) / N; a NaN input breaks the chain and the running sum restarts (Pine nz()) */
  xsa: function (x, len, wei) {
    var n = x.length, out = arr(n), sp = N, i;
    for (i = 0; i < n; i++) {
      var old = i - len >= 0 ? x[i - len] : N, s = (ok(sp) ? sp : 0) - (ok(old) ? old : 0) + x[i];
      if (!ok(x[i])) s = N;
      var ma = ok(old) && ok(s) ? s / len : N;
      out[i] = i > 0 && ok(out[i - 1]) ? (ok(x[i]) ? (x[i] * wei + out[i - 1] * (len - wei)) / len : N) : ma;
      sp = s;
    }
    return out;
  },
  /* Ehlers-style 4-pole Gaussian low-pass as Mobius writes it (beta uses 1.414^(2/dev)); the first 4 values are the input itself */
  gauss4: function (x, len, dev) {
    var n = x.length, o = arr(n), w = 2 * Math.PI / len, be = (1 - Math.cos(w)) / (Math.pow(1.414, 2 / dev) - 1), a = -be + Math.sqrt(be * be + 2 * be), b = 1 - a, i;
    for (i = 0; i < n; i++) {
      if (i < 4 || !ok(o[i - 1]) || !ok(o[i - 4])) { o[i] = x[i]; continue; }
      o[i] = Math.pow(a, 4) * x[i] + 4 * b * o[i - 1] - 6 * b * b * o[i - 2] + 4 * b * b * b * o[i - 3] - b * b * b * b * o[i - 4];
    }
    return o;
  },
  /* nearest-rank percentile of a sorted window (ta.percentile_nearest_rank) */
  rank: function (s, p) { var k = Math.ceil(p * s.length - 1e-9); return s[Math.min(s.length, Math.max(1, k)) - 1]; }
};

/* Leledc Exhaustion Bar [glaz]: counts closes beyond the close 4 bars back; once more than `quality` of them have piled up,
   an opposite-coloured bar at the `length`-bar extreme marks exhaustion and resets the count */
X2('leledc', { p: { lemajq: 6, lemajl: 30, leminq: 5, leminl: 5 }, b: { lemajq: [1, 50], lemajl: [2, 200], leminq: [1, 50], leminl: [2, 200] }, plots: [],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'L' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'L' }, { key: 'mbuy', below: true, color: 'rgba(52,211,153,.6)', text: 'x' }, { key: 'msell', below: false, color: 'rgba(255,90,77,.6)', text: 'x' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c;
  function lele(qual, len, up, dn) {
    var hh = L.highest(C.h, len), ll = L.lowest(C.l, len), b = 0, s = 0;
    for (var i = 4; i < n; i++) {
      if (c[i] > c[i - 4]) b++;
      if (c[i] < c[i - 4]) s++;
      if (b > qual && c[i] < C.o[i] && ok(hh[i]) && C.h[i] >= hh[i]) { b = 0; dn[i] = 1; }
      if (s > qual && c[i] > C.o[i] && ok(ll[i]) && C.l[i] <= ll[i]) { s = 0; up[i] = 1; }
    }
  }
  var buy = arr(n), sell = arr(n), mb = arr(n), ms = arr(n);
  lele(q.lemajq, q.lemajl, buy, sell); lele(q.leminq, q.leminl, mb, ms);
  return { buy: buy, sell: sell, mbuy: mb, msell: ms };
});

/* RSI in Laguerre time, self-adjusting with fractal energy [Mobius]: OHLC through a 4-pole Gaussian filter, the Laguerre gamma
   is the fractal energy log(Σ true range / range) / log(n) of the filtered bars, so the filter slows in chop and speeds up in trends */
X2('lrsife', { pane: true, p: { fen: 13, fegl: 13, febd: 8 }, b: { fen: [2, 200], fegl: [2, 200], febd: [1, 50] }, plots: [['rsi', 'line', '#22d3ee'], ['fe', 'line', '#facc15']], levels: [0.8, 0.618, 0.382, 0.2], range: [0, 1] }, function (C, q) {
  var n = C.c.length, Go = B27.gauss4(C.o, q.fegl, q.febd), Gh = B27.gauss4(C.h, q.fegl, q.febd), Gl = B27.gauss4(C.l, q.fegl, q.febd), Gc = B27.gauss4(C.c, q.fegl, q.febd);
  var rsi = arr(n), fe = arr(n), m = q.fen, tr = arr(n), i, k, L0 = N, L1 = N, L2 = N, L3 = N;
  for (i = 1; i < n; i++) tr[i] = Math.max(Gh[i], Gc[i - 1]) - Math.min(Gl[i], Gc[i - 1]);
  for (i = m; i < n; i++) {
    var s = 0, hi = -Infinity, lo = Infinity;
    for (k = 0; k < m; k++) { s += tr[i - k]; if (Gh[i - k] > hi) hi = Gh[i - k]; if (Gl[i - k] < lo) lo = Gl[i - k]; }
    var g = hi - lo > 1e-6 * Math.abs(hi) && s > 0 ? Math.log(s / (hi - lo)) / Math.log(m) : N;   /* a range under a millionth of price (a flat stretch, where only rounding noise is left) counts as none */
    if (!ok(g)) continue;
    fe[i] = g;
    var o = (Go[i] + Gc[i - 1]) / 2, h = Math.max(Gh[i], Gc[i - 1]), l = Math.min(Gl[i], Gc[i - 1]), cc = (o + h + l + Gc[i]) / 4;
    if (!ok(L0)) { L0 = L1 = L2 = L3 = cc; }
    var p0 = L0, p1 = L1, p2 = L2;
    L0 = (1 - g) * cc + g * p0; L1 = -g * L0 + p0 + g * p1; L2 = -g * L1 + p1 + g * p2; L3 = -g * L2 + p2 + g * L3;
    var cu = 0, cd = 0;
    if (L0 >= L1) cu += L0 - L1; else cd += L1 - L0;
    if (L1 >= L2) cu += L1 - L2; else cd += L2 - L1;
    if (L2 >= L3) cu += L2 - L3; else cd += L3 - L2;
    rsi[i] = cu + cd !== 0 ? cu / (cu + cd) : 0;
  }
  return { rsi: rsi, fe: fe };
});

/* SuperTrend [Mobius] (thinkScript): hl2 ± mult × Hull average of true range, with no ratchet: the line is the upper band
   while the close is below its last value and the lower band otherwise; crosses of the close are the signals */
X2('mobst', { sparse: true, p: { atr: 4, mult: 1 }, b: { atr: [2, 200], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = B27.hma(L.tr(C.h, C.l, c), q.atr), st = arr(n), dir = arr(n), buy = arr(n), sell = arr(n), prev = 0, i;
  for (i = 0; i < n; i++) {
    if (!ok(a[i])) continue;
    var m = (C.h[i] + C.l[i]) / 2;
    st[i] = c[i] < prev ? m + q.mult * a[i] : m - q.mult * a[i];
    prev = st[i]; dir[i] = c[i] < st[i] ? -1 : 1;
    if (i && ok(st[i - 1])) {
      if (c[i] > st[i] && c[i - 1] <= st[i - 1]) buy[i] = 1;
      if (c[i] < st[i] && c[i - 1] >= st[i - 1]) sell[i] = 1;
    }
  }
  var t = L.trail(dir, st);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});

/* Banker Fund Flow Trend Oscillator [blackcat1402]: a TDX-smoothed 27-bar stochastic (3·SMA − 2·SMA of SMA) against a 34-bar
   stochastic of the weighted price smoothed by EMA 13; crossing up while the bull-bear line is under 25 is the "banker entry" */
X2('bankerff', { pane: true, p: { len: 27, long: 34, ema: 13 }, b: { len: [2, 300], long: [2, 300], ema: [1, 200] }, plots: [['ft', 'line', '#34d399'], ['bbl', 'line', '#ff5a4d']], levels: [90, 80, 20, 10],
  shapes: [{ key: 'buy', below: true, color: '#facc15', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), h2 = L.highest(C.h, q.long), l2 = L.lowest(C.l, q.long);
  var raw = arr(n), r2 = arr(n), ft = arr(n), buy = arr(n), i;
  for (i = 0; i < n; i++) {
    if (ok(hh[i]) && hh[i] > ll[i]) raw[i] = (c[i] - ll[i]) / (hh[i] - ll[i]) * 100;
    if (ok(h2[i]) && h2[i] > l2[i]) r2[i] = ((2 * c[i] + C.h[i] + C.l[i] + C.o[i]) / 5 - l2[i]) / (h2[i] - l2[i]) * 100;
  }
  var x1 = B27.xsa(raw, 5, 1), x2 = B27.xsa(x1, 3, 1), bbl = L.ema(r2, q.ema);
  for (i = 0; i < n; i++) if (ok(x1[i]) && ok(x2[i])) ft[i] = (3 * x1[i] - 2 * x2[i] - 50) * 1.032 + 50;
  for (i = 1; i < n; i++) if (ok(ft[i]) && ok(bbl[i]) && ok(ft[i - 1]) && ok(bbl[i - 1]) && ft[i] > bbl[i] && ft[i - 1] <= bbl[i - 1] && bbl[i] < 25) buy[i] = 1;
  return { ft: ft, bbl: bbl, buy: buy };
});

/* Bill Williams divergent bar: a new low that closes in the upper half of its range, the whole bar under the Alligator's mouth
   (bullish), or the mirror above it (bearish); Williams' first "Wiseman" entry */
X2('bwdivbar', { p: {}, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'DB' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'DB' }] }, function (C, q, L) {
  var n = C.c.length, md = L.hl2(C.h, C.l), jaw = L.back(L.rma(md, 13), 8), teeth = L.back(L.rma(md, 8), 5), lips = L.back(L.rma(md, 5), 3), bu = arr(n), be = arr(n), i;
  for (i = 1; i < n; i++) {
    if (!ok(jaw[i]) || !ok(teeth[i]) || !ok(lips[i])) continue;
    var lo = Math.min(jaw[i], teeth[i], lips[i]), hi = Math.max(jaw[i], teeth[i], lips[i]), mid = (C.h[i] + C.l[i]) / 2;
    if (C.l[i] < C.l[i - 1] && C.c[i] > mid && C.h[i] < lo) bu[i] = 1;
    if (C.h[i] > C.h[i - 1] && C.c[i] < mid && C.l[i] > hi) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Keltner Channel Width (Pine ta.kcw): (upper − lower) / basis of an EMA ± mult × EMA(true range) channel */
X2('kcw', { pane: true, p: { len: 20, mult: 2 }, b: { len: [2, 500] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q, L) {
  var b = L.ema(C.c, q.len), r = L.ema(L.tr(C.h, C.l, C.c), q.len);
  return { v: L.map2(b, r, function (x, y) { return x !== 0 ? 2 * q.mult * y / x : N; }) };
});

/* Percentile channel from Pine's ta.percentile_nearest_rank: the high and low percentile and the median of the last len closes */
X2('pctch', { p: { len: 50, ph: 0.9 }, b: { len: [3, 500] }, plots: [['hi', 'line', 'rgba(255,90,77,.8)'], ['mid', 'line', 'rgba(156,163,175,.8)'], ['lo', 'line', 'rgba(52,211,153,.8)']] }, function (C, q) {
  var n = C.c.length, m = q.len, hi = arr(n), md = arr(n), lo = arr(n), i;
  for (i = m - 1; i < n; i++) {
    var w = C.c.slice(i - m + 1, i + 1).sort(function (a, b) { return a - b; });
    hi[i] = B27.rank(w, q.ph); md[i] = B27.rank(w, 0.5); lo[i] = B27.rank(w, 1 - q.ph);
  }
  return { hi: hi, mid: md, lo: lo };
});

/* batch 28: chart patterns and market structure (Bulkowski, DeMark, Wyckoff, Elliott, Gann); each written from its author's published method (no code copied) */
var B28 = {
  C: { r: '#ff5a4d', g: '#34d399', a: '#f59e0b', b: '#38bdf8', p: '#c084fc', y: '#facc15' },
  /* pivot high at j: higher than the a bars before it, at least as high as the a bars after it (known at bar j + a) */
  pH: function (x, j, a) { if (j < a) return false; for (var k = 1; k <= a; k++) if (!(x[j] > x[j - k]) || !(x[j] >= x[j + k])) return false; return true; },
  pL: function (x, j, a) { if (j < a) return false; for (var k = 1; k <= a; k++) if (!(x[j] < x[j - k]) || !(x[j] <= x[j + k])) return false; return true; },
  /* alternating swing list from confirmed pivots (high checked before low on the same bar); a pivot of the same kind
     as the last swing replaces it only when more extreme. cb(i, z, changed) is called on every bar */
  zz: function (C, len, cb) {
    var n = C.c.length, z = [];
    for (var i = 0; i < n; i++) {
      var j = i - len, ch = false, e = [];
      if (j >= len) {
        if (B28.pH(C.h, j, len)) e.push({ t: 1, j: j, v: C.h[j] });
        if (B28.pL(C.l, j, len)) e.push({ t: -1, j: j, v: C.l[j] });
      }
      for (var k = 0; k < e.length; k++) {
        var p = e[k], ls = z[z.length - 1];
        if (ls && ls.t === p.t) { if (p.t > 0 ? p.v > ls.v : p.v < ls.v) { z[z.length - 1] = p; ch = true; } }
        else { z.push(p); ch = true; }
      }
      cb(i, z, ch);
    }
  },
  ln: function (a, b, i) { return b.v + (b.v - a.v) / (b.j - a.j) * (i - b.j); },
  /* sloped lines are drawn only within a third and three times the close */
  g: function (x, c) { return ok(x) && x >= c / 3 && x <= 3 * c ? x : N; },
  /* flags (pen = 0) and pennants (pen = 1): a pole of polatr ATR, then a lower high and a second pullback low */
  flag: function (C, q, L, pen) {
    var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), o = { up: arr(n), dn: arr(n), buy: arr(n), sell: arr(n) }, P = null;
    B28.zz(C, q.len, function (i, z, ch) {
      if (ch) {
        P = null;
        if (z.length >= 5 && ok(at[i])) {
          var A = z[z.length - 5], B = z[z.length - 4], Cc = z[z.length - 3], D = z[z.length - 2], E = z[z.length - 1], d = E.t < 0 ? 1 : -1, pole = d * (B.v - A.v);
          var su = (D.v - B.v) / (D.j - B.j), sl = (E.v - Cc.v) / (E.j - Cc.j);
          if (pole >= q.polatr * at[i] && B.j - A.j <= q.flagbars && i - B.j <= q.flagbars && d * (D.v - B.v) < 0 &&
              d * (B.v - Cc.v) <= 0.5 * pole && d * (B.v - E.v) <= 0.5 * pole && (pen ? d * sl > 0 : d * sl <= 0)) P = { d: d, B: B, D: D, E: E, su: su, sl: sl };
        }
      }
      if (!P) return;
      if (i - P.B.j > q.flagbars) { P = null; return; }
      var u = P.D.v + P.su * (i - P.D.j), w = P.E.v + P.sl * (i - P.E.j);
      if (P.d * (u - w) <= 0) { P = null; return; }
      if (P.d * (c[i] - w) < 0) { P = null; return; }
      o.up[i] = B28.g(P.d > 0 ? u : w, c[i]); o.dn[i] = B28.g(P.d > 0 ? w : u, c[i]);
      if (P.d * (c[i] - u) > 0) { o[P.d > 0 ? 'buy' : 'sell'][i] = 1; P = null; }
    });
    return o;
  }
};

/* ---------- Bulkowski chart patterns from the confirmed swing list ---------- */
X2('bflag', { p: { len: 2, polatr: 3, flagbars: 20 }, b: { len: [1, 20], polatr: [0.5, 20, 1], flagbars: [5, 100] }, sparse: true, plots: [['up', 'line', B28.C.r], ['dn', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'F' }, { key: 'sell', below: false, color: B28.C.r, text: 'F' }] }, function (C, q, L) { return B28.flag(C, q, L, 0); });
X2('pennant', { p: { len: 2, polatr: 3, flagbars: 20 }, b: { len: [1, 20], polatr: [0.5, 20, 1], flagbars: [5, 100] }, sparse: true, plots: [['up', 'line', B28.C.r], ['dn', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'P' }, { key: 'sell', below: false, color: B28.C.r, text: 'P' }] }, function (C, q, L) { return B28.flag(C, q, L, 1); });

X2('htflag', { p: { len: 3, htrise: 90, flagbars: 20 }, b: { len: [1, 20], htrise: [20, 500, 1], flagbars: [5, 100] }, sparse: true, breaks: true, plots: [['top', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'HTF' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, lo = L.lowest(C.l, 40), top = arr(n), bu = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) { var B = z[z.length - 1]; if (B.t > 0 && ok(lo[B.j]) && lo[B.j] > 0 && B.v >= lo[B.j] * (1 + q.htrise / 100)) P = B; }
    if (!P) return;
    if (i - P.j > q.flagbars || C.l[i] < P.v * 0.8) { P = null; return; }
    top[i] = P.v;
    if (c[i] > P.v) { bu[i] = 1; P = null; }
  });
  return { top: top, buy: bu };
});

X2('cuphandle', { p: { len: 5 }, b: { len: [2, 30] }, sparse: true, breaks: true, plots: [['rim', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'C&H' }, { key: 'sell', below: false, color: B28.C.r, text: 'C&H' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), rim = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 4 && ok(at[i])) {
        var A = z[z.length - 4], B = z[z.length - 3], R = z[z.length - 2], D = z[z.length - 1], d = D.t < 0 ? 1 : -1, dep = d * (A.v - B.v), w = R.j - A.j, f = (B.j - A.j) / w;
        if (dep >= 2 * at[i] && Math.abs(R.v - A.v) <= 0.2 * dep && f >= 0.25 && f <= 0.75 && d * (R.v - D.v) <= 0.5 * dep && D.j - R.j <= 0.5 * w) P = { d: d, r: R.v, j: R.j, w: w, inv: R.v - d * 0.5 * dep };
      }
    }
    if (!P) return;
    if (i - P.j > P.w || P.d * (c[i] - P.inv) < 0) { P = null; return; }
    rim[i] = P.r;
    if (P.d * (c[i] - P.r) > 0) { (P.d > 0 ? bu : se)[i] = 1; P = null; }
  });
  return { rim: rim, buy: bu, sell: se };
});

X2('roundpat', { p: { len: 60 }, b: { len: [20, 300] }, sparse: true, breaks: true, plots: [['rim', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'RB' }, { key: 'sell', below: false, color: B28.C.r, text: 'RT' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, W = q.len, m = (W - 1) / 2, at = L.atr(C.h, C.l, c, 14), rim = arr(n), bu = arr(n), se = arr(n), S2 = 0, S4 = 0, k, P = null;
  for (k = 0; k < W; k++) { var x0 = k - m; S2 += x0 * x0; S4 += x0 * x0 * x0 * x0; }
  for (var i = W - 1; i < n; i++) {
    if (ok(at[i])) {
      var Sy = 0, Sxy = 0, Sx2y = 0;
      for (k = 0; k < W; k++) { var x = k - m, y = c[i - W + 1 + k]; Sy += y; Sxy += x * y; Sx2y += x * x * y; }
      var qa = (W * Sx2y - S2 * Sy) / (W * S4 - S2 * S2), a0 = (Sy - qa * S2) / W, b1 = Sxy / S2, mean = Sy / W, st = 0, sr = 0;
      for (k = 0; k < W; k++) { var x2 = k - m, y2 = c[i - W + 1 + k], f = a0 + b1 * x2 + qa * x2 * x2; st += (y2 - mean) * (y2 - mean); sr += (y2 - f) * (y2 - f); }
      if (qa !== 0 && st > 0) {
        var xv = -b1 / (2 * qa);
        if (1 - sr / st >= 0.7 && Math.abs(xv) <= W / 4 && Math.abs(qa) * m * m >= 2 * at[i]) {
          var d0 = qa > 0 ? 1 : -1, R0 = a0 - b1 * m + qa * m * m;
          if (d0 * (c[i] - R0) <= 0) P = { d: d0, r: R0, x: a0 - b1 * b1 / (4 * qa), s: i };
        }
      }
    }
    if (!P) continue;
    if (i - P.s > W / 2 || P.d * (c[i] - P.x) < 0) { P = null; continue; }
    rim[i] = P.r;
    if (P.d * (c[i] - P.r) > 0) { (P.d > 0 ? bu : se)[i] = 1; P = null; }
  }
  return { rim: rim, buy: bu, sell: se };
});

X2('broadfm', { p: { len: 5, eqatr: 0.5 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, plots: [['tu', 'line', B28.C.r], ['tl', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'B' }, { key: 'sell', below: false, color: B28.C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), tu = arr(n), tl = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 4 && ok(at[i])) {
        var w = z.slice(-4), H = w.filter(function (p) { return p.t > 0; }), Lw = w.filter(function (p) { return p.t < 0; }), tol = q.eqatr * at[i];
        var dh = H[1].v - H[0].v, dl = Lw[1].v - Lw[0].v, su = dh / (H[1].j - H[0].j), sl = dl / (Lw[1].j - Lw[0].j), ty = 0;
        if (dh > tol && dl < -tol) ty = 1;
        else if (dh > tol && Math.abs(dl) <= tol) ty = 2;
        else if (Math.abs(dh) <= tol && dl < -tol) ty = 3;
        else if (dh > tol && dl > tol) ty = 4;
        else if (dh < -tol && dl < -tol) ty = 5;
        if (ty && su > sl) P = { H: H[1], su: su, Lw: Lw[1], sl: sl };
      }
    }
    if (!P) return;
    var u = P.H.v + P.su * (i - P.H.j), d = P.Lw.v + P.sl * (i - P.Lw.j);
    tu[i] = B28.g(u, c[i]); tl[i] = B28.g(d, c[i]);
    if (c[i] > u) { bu[i] = 1; P = null; } else if (c[i] < d) { se[i] = 1; P = null; }
  });
  return { tu: tu, tl: tl, buy: bu, sell: se };
});

X2('diamondpat', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [['tu', 'line', B28.C.r], ['tl', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'D' }, { key: 'sell', below: false, color: B28.C.r, text: 'D' }] }, function (C, q) {
  var n = C.c.length, c = C.c, tu = arr(n), tl = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 6) {
        var w = z.slice(-6), H = w.filter(function (p) { return p.t > 0; }), Lw = w.filter(function (p) { return p.t < 0; });
        if (H[1].v > H[0].v && H[1].v > H[2].v && Lw[1].v < Lw[0].v && Lw[1].v < Lw[2].v) P = { a: H[1], b: H[2], c: Lw[1], d: Lw[2] };
      }
    }
    if (!P) return;
    var u = B28.ln(P.a, P.b, i), d = B28.ln(P.c, P.d, i);
    if (u <= d) { P = null; return; }
    tu[i] = B28.g(u, c[i]); tl[i] = B28.g(d, c[i]);
    if (c[i] > u) { bu[i] = 1; P = null; } else if (c[i] < d) { se[i] = 1; P = null; }
  });
  return { tu: tu, tl: tl, buy: bu, sell: se };
});

X2('tripletb', { p: { len: 5, eqatr: 1 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, breaks: true, plots: [['nl', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'TB' }, { key: 'sell', below: false, color: B28.C.r, text: 'TT' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), nl = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 5 && ok(at[i])) {
        var a = z[z.length - 5].v, b = z[z.length - 4].v, m = z[z.length - 3].v, e = z[z.length - 1].v, d2 = z[z.length - 2].v, tol = q.eqatr * at[i], d = z[z.length - 1].t > 0 ? -1 : 1;
        var hx = Math.max(a, m, e), hn = Math.min(a, m, e);
        if (d < 0 && hx - hn <= tol && hn - Math.max(b, d2) > tol) P = { d: -1, nl: Math.min(b, d2), inv: hx };
        if (d > 0 && hx - hn <= tol && Math.min(b, d2) - hx > tol) P = { d: 1, nl: Math.max(b, d2), inv: hn };
      }
    }
    if (!P) return;
    if (P.d < 0) { if (c[i] < P.nl) { se[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] > P.inv) P = null; else nl[i] = P.nl; }
    else { if (c[i] > P.nl) { bu[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] < P.inv) P = null; else nl[i] = P.nl; }
  });
  return { nl: nl, buy: bu, sell: se };
});

X2('barrev', { p: { len: 5, bumpx: 2 }, b: { len: [2, 50], bumpx: [1, 10, 1] }, sparse: true, plots: [['tl', 'line', B28.C.r], ['bl', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'BARR' }, { key: 'sell', below: false, color: B28.C.r, text: 'BARR' }] }, function (C, q) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, tl = arr(n), bl = arr(n), bu = arr(n), se = arr(n), T = null, Bt = null;
  function mk(a, b, i, up) {
    var P = { a: a, b: b, lead: -Infinity, bump: -Infinity }, k;
    for (k = a.j; k <= b.j; k++) { var e = up ? h[k] - B28.ln(a, b, k) : B28.ln(a, b, k) - l[k]; if (e > P.lead) P.lead = e; }
    for (k = b.j + 1; k < i; k++) { var e2 = up ? h[k] - B28.ln(a, b, k) : B28.ln(a, b, k) - l[k]; if (e2 > P.bump) P.bump = e2; }
    return P;
  }
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch && z.length >= 3) {
      var s = z[z.length - 1], p = z[z.length - 3];
      if (s.t < 0 && !(T && T.bump >= q.bumpx * T.lead)) T = s.v > p.v ? mk(p, s, i, true) : null;
      if (s.t > 0 && !(Bt && Bt.bump >= q.bumpx * Bt.lead)) Bt = s.v < p.v ? mk(p, s, i, false) : null;
    }
    if (T) {
      var v = B28.ln(T.a, T.b, i);
      if (h[i] - v > T.bump) T.bump = h[i] - v;
      tl[i] = B28.g(v, c[i]);
      if (c[i] < v) { if (T.lead > 0 && T.bump >= q.bumpx * T.lead) se[i] = 1; T = null; }
    }
    if (Bt) {
      var w = B28.ln(Bt.a, Bt.b, i);
      if (w - l[i] > Bt.bump) Bt.bump = w - l[i];
      bl[i] = B28.g(w, c[i]);
      if (c[i] > w) { if (Bt.lead > 0 && Bt.bump >= q.bumpx * Bt.lead) bu[i] = 1; Bt = null; }
    }
  });
  return { tl: tl, bl: bl, buy: bu, sell: se };
});

X2('trvalley', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, breaks: true, plots: [['lv', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: '3V' }, { key: 'sell', below: false, color: B28.C.r, text: '3P' }] }, function (C, q) {
  var n = C.c.length, c = C.c, lv = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 6) {
        var w = z.slice(-6), d = w[5].t < 0 ? 1 : -1;
        var v1 = w[1].v, p1 = w[2].v, v2 = w[3].v, p2 = w[4].v, v3 = w[5].v, x = w[0].v;
        if (d > 0 && v2 > v1 && v3 > v2 && x > Math.max(p1, p2)) P = { d: 1, lv: Math.max(p1, p2), inv: v3 };
        if (d < 0 && v2 < v1 && v3 < v2 && x < Math.min(p1, p2)) P = { d: -1, lv: Math.min(p1, p2), inv: v3 };
      }
    }
    if (!P) return;
    if (P.d * (c[i] - P.inv) < 0) { P = null; return; }
    lv[i] = P.lv;
    if (P.d * (c[i] - P.lv) > 0) { (P.d > 0 ? bu : se)[i] = 1; P = null; }
  });
  return { lv: lv, buy: bu, sell: se };
});

X2('wolfewave', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [['epa', 'line', B28.C.p]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'W5' }, { key: 'sell', below: false, color: B28.C.r, text: 'W5' }] }, function (C, q) {
  var n = C.c.length, c = C.c, epa = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch && z.length >= 5) {
      var w = z.slice(-5), d = w[4].t < 0 ? 1 : -1, p1 = w[0], p2 = w[1], p3 = w[2], p4 = w[3], p5 = w[4];
      var s13 = (p3.v - p1.v) / (p3.j - p1.j), s24 = (p4.v - p2.v) / (p4.j - p2.j);
      if (d * (p2.v - p1.v) > 0 && d * (p3.v - p1.v) < 0 && d * (p4.v - p2.v) < 0 && d * (p4.v - p1.v) > 0 &&
          d * (p5.v - B28.ln(p1, p3, p5.j)) < 0 && d * (s24 - s13) < 0) { P = { d: d, a: p1, b: p4, s: p5.v }; (d > 0 ? bu : se)[i] = 1; }
    }
    if (!P) return;
    var e = B28.ln(P.a, P.b, i);
    epa[i] = B28.g(e, c[i]);
    if (P.d > 0 ? (C.h[i] >= e || C.l[i] < P.s) : (C.l[i] <= e || C.h[i] > P.s)) P = null;
  });
  return { epa: epa, buy: bu, sell: se };
});

X2('threedrive', { p: { len: 5, htol: 0.1 }, b: { len: [2, 50], htol: [0.01, 0.3, 1] }, sparse: true, plots: [], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: '3D' }, { key: 'sell', below: false, color: B28.C.r, text: '3D' }] }, function (C, q) {
  var n = C.c.length, bu = arr(n), se = arr(n), T = q.htol;
  function In(r, a, b) { return r >= a * (1 - T) && r <= b * (1 + T); }
  B28.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 6) return;
    var w = z.slice(-6), X = w[0].v, D1 = w[1].v, C1 = w[2].v, D2 = w[3].v, C2 = w[4].v, D3 = w[5].v;
    var a = Math.abs(X - D1), b = Math.abs(C1 - D1), e = Math.abs(C1 - D2), f = Math.abs(C2 - D2), g = Math.abs(C2 - D3);
    if (!(a > 0 && b > 0 && e > 0 && f > 0)) return;
    if (In(b / a, 0.618, 0.786) && In(e / b, 1.272, 1.618) && In(f / e, 0.618, 0.786) && In(g / f, 1.272, 1.618)) (w[5].t < 0 ? bu : se)[i] = 1;
  });
  return { buy: bu, sell: se };
});

X2('abcdpat', { p: { len: 5, htol: 0.1 }, b: { len: [2, 50], htol: [0.01, 0.3, 1] }, sparse: true, plots: [], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'ABCD' }, { key: 'sell', below: false, color: B28.C.r, text: 'ABCD' }] }, function (C, q) {
  var n = C.c.length, bu = arr(n), se = arr(n), T = q.htol;
  B28.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 4) return;
    var w = z.slice(-4), ab = Math.abs(w[0].v - w[1].v), bc = Math.abs(w[1].v - w[2].v), cd = Math.abs(w[2].v - w[3].v);
    if (!(ab > 0 && bc > 0)) return;
    var r1 = bc / ab, r2 = cd / bc;
    if (r1 >= 0.382 * (1 - T) && r1 <= 0.886 * (1 + T) && r2 >= 1.13 * (1 - T) && r2 <= 2.618 * (1 + T) && Math.abs(cd - ab) <= T * ab) (w[3].t < 0 ? bu : se)[i] = 1;
  });
  return { buy: bu, sell: se };
});

/* ---------- Elliott-style swing measures ---------- */
X2('ewimpulse', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [], shapes: [{ key: 'bot', below: true, color: B28.C.g, text: '5' }, { key: 'top', below: false, color: B28.C.r, text: '5' }] }, function (C, q) {
  var n = C.c.length, top = arr(n), bot = arr(n);
  B28.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 6) return;
    var w = z.slice(-6), d = w[5].t > 0 ? 1 : -1, p = w.map(function (x) { return d * x.v; });
    var w1 = p[1] - p[0], w3 = p[3] - p[2], w5 = p[5] - p[4];
    if (p[2] > p[0] && p[3] > p[1] && p[4] > p[1] && p[5] > p[3] && !(w3 < w1 && w3 < w5)) (d > 0 ? top : bot)[i] = 1;
  });
  return { top: top, bot: bot };
});

X2('swingratio', { p: { len: 5 }, b: { len: [2, 50] }, pane: true, levels: [0.382, 0.618, 1, 1.618], plots: [['r', 'step', B28.C.a], ['live', 'line', B28.C.b]] }, function (C, q) {
  var n = C.c.length, c = C.c, r = arr(n), lv = arr(n), R = N;
  B28.zz(C, q.len, function (i, z, ch) {
    var k = z.length;
    if (ch && k >= 3) { var a = Math.abs(z[k - 2].v - z[k - 3].v); R = a > 0 ? Math.abs(z[k - 1].v - z[k - 2].v) / a : N; }
    r[i] = R;
    if (k >= 2) { var b = Math.abs(z[k - 1].v - z[k - 2].v); if (b > 0) lv[i] = Math.abs(c[i] - z[k - 1].v) / b; }
  });
  return { r: r, live: lv };
});

/* ---------- DeMark ---------- */
X2('tdcombo', { p: {}, sparse: true, plots: [], shapes: [{ key: 'c13b', below: true, color: B28.C.g, text: '13' }, { key: 'c13s', below: false, color: B28.C.r, text: '13' }] }, function (C) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, b13 = arr(n), s13 = arr(n), bs = 0, ss = 0, B = null, S = null, k;
  function stepB(k) {
    if (k < 2) return;
    if (c[k] <= l[k - 2] && l[k] < l[k - 1] && c[k] < c[k - 1] && (!B.cnt || c[k] < B.lc)) { B.cnt++; B.lc = c[k]; if (B.cnt === 13) { b13[k] = 1; B = null; } }
  }
  function stepS(k) {
    if (k < 2) return;
    if (c[k] >= h[k - 2] && h[k] > h[k - 1] && c[k] > c[k - 1] && (!S.cnt || c[k] > S.lc)) { S.cnt++; S.lc = c[k]; if (S.cnt === 13) { s13[k] = 1; S = null; } }
  }
  for (var i = 4; i < n; i++) {
    bs = c[i] < c[i - 4] ? bs + 1 : 0;
    ss = c[i] > c[i - 4] ? ss + 1 : 0;
    if (bs === 9) { S = null; B = { cnt: 0, lc: N }; for (k = i - 8; k <= i && B; k++) stepB(k); }
    else if (B) stepB(i);
    if (ss === 9) { B = null; S = { cnt: 0, lc: N }; for (k = i - 8; k <= i && S; k++) stepS(k); }
    else if (S) stepS(i);
  }
  return { c13b: b13, c13s: s13 };
});

X2('tdlines', { p: { tdlvl: 3 }, b: { tdlvl: [1, 10] }, sparse: true, plots: [['sup', 'line', B28.C.r], ['dem', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'TD' }, { key: 'sell', below: false, color: B28.C.r, text: 'TD' }] }, function (C, q) {
  var n = C.c.length, o = C.o, h = C.h, l = C.l, c = C.c, N1 = q.tdlvl, sup = arr(n), dem = arr(n), bu = arr(n), se = arr(n), PH = [], PL = [], S = null, D = null, k;
  for (var i = 0; i < n; i++) {
    var j = i - N1;
    if (j >= N1) {
      var isH = true, isL = true;
      for (k = 1; k <= N1; k++) { if (!(h[j] > h[j - k] && h[j] > h[j + k])) isH = false; if (!(l[j] < l[j - k] && l[j] < l[j + k])) isL = false; }
      if (isH) { var pH = { j: j, v: h[j] }; S = null; for (k = PH.length - 1; k >= 0; k--) if (PH[k].v > pH.v) { S = { a: PH[k], b: pH }; break; } PH.push(pH); if (PH.length > 300) PH.shift(); }
      if (isL) { var pL = { j: j, v: l[j] }; D = null; for (k = PL.length - 1; k >= 0; k--) if (PL[k].v < pL.v) { D = { a: PL[k], b: pL }; break; } PL.push(pL); if (PL.length > 300) PL.shift(); }
    }
    if (i < 2) continue;
    if (S) {
      var v = B28.ln(S.a, S.b, i);
      sup[i] = B28.g(v, c[i]);
      if (c[i] > v && (c[i - 1] < c[i - 2] || o[i] > v || 2 * c[i - 1] - Math.min(l[i - 1], c[i - 2]) > v)) { bu[i] = 1; S = null; }
    }
    if (D) {
      var w = B28.ln(D.a, D.b, i);
      dem[i] = B28.g(w, c[i]);
      if (c[i] < w && (c[i - 1] > c[i - 2] || o[i] < w || 2 * c[i - 1] - Math.max(h[i - 1], c[i - 2]) < w)) { se[i] = 1; D = null; }
    }
  }
  return { sup: sup, dem: dem, buy: bu, sell: se };
});

X2('tddiff', { p: {}, sparse: true, plots: [], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'Df' }, { key: 'sell', below: false, color: B28.C.r, text: 'Df' }] }, function (C) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, bu = arr(n), se = arr(n);
  function bp(i) { return c[i] - Math.min(l[i], c[i - 1]); }
  function sp(i) { return Math.max(h[i], c[i - 1]) - c[i]; }
  for (var i = 3; i < n; i++) {
    if (c[i] < c[i - 1] && c[i - 1] < c[i - 2] && bp(i) > bp(i - 1) && sp(i) < sp(i - 1)) bu[i] = 1;
    if (c[i] > c[i - 1] && c[i - 1] > c[i - 2] && sp(i) > sp(i - 1) && bp(i) < bp(i - 1)) se[i] = 1;
  }
  return { buy: bu, sell: se };
});

X2('tdma1', { p: {}, sparse: true, plots: [['lo', 'line', B28.C.g], ['hi', 'line', B28.C.r]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'B' }, { key: 'sell', below: false, color: B28.C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, ml = L.sma(l, 5), mh = L.sma(h, 5), lo = arr(n), hi = arr(n), bu = arr(n), se = arr(n), tu = -99, td = -99;
  for (var i = 12; i < n; i++) {
    var mx = -Infinity, mn = Infinity;
    for (var k = i - 12; k < i; k++) { if (l[k] > mx) mx = l[k]; if (h[k] < mn) mn = h[k]; }
    if (l[i] > mx) tu = i;
    if (h[i] < mn) td = i;
    if (i - tu <= 3) lo[i] = ml[i];
    if (i - td <= 3) hi[i] = mh[i];
    if (ok(hi[i]) && c[i] > hi[i] && !(ok(hi[i - 1]) && c[i - 1] > hi[i - 1])) bu[i] = 1;
    if (ok(lo[i]) && c[i] < lo[i] && !(ok(lo[i - 1]) && c[i - 1] < lo[i - 1])) se[i] = 1;
  }
  return { lo: lo, hi: hi, buy: bu, sell: se };
});

/* ---------- Wyckoff ---------- */
X2('wyckrange', { p: { len: 5, climvol: 2 }, b: { len: [2, 50], climvol: [1, 10, 1] }, sparse: true, breaks: true, plots: [['top', 'step', B28.C.r], ['bot', 'step', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'SOS' }, { key: 'sell', below: false, color: B28.C.r, text: 'SOW' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, v = C.v, at = L.atr(h, l, c, 14), vm = L.sma(v, 20), ll = L.lowest(l, 50), hh = L.highest(h, 50);
  var top = arr(n), bot = arr(n), bu = arr(n), se = arr(n), R = null, len = q.len;
  for (var i = 1; i < n; i++) {
    var j = i - len;
    if (R && !ok(R.ar) && j > R.s && j >= len) {
      if (R.d > 0 && B28.pH(h, j, len)) R.ar = h[j];
      if (R.d < 0 && B28.pL(l, j, len)) R.ar = l[j];
    }
    var big = ok(at[i - 1]) && ok(vm[i - 1]) && vm[i - 1] > 0 && v[i] >= q.climvol * vm[i - 1] && h[i] - l[i] >= 1.5 * at[i - 1];
    if (big && ok(ll[i]) && l[i] <= ll[i]) R = { d: 1, s: i, ex: l[i], ar: N };
    else if (big && ok(hh[i]) && h[i] >= hh[i]) R = { d: -1, s: i, ex: h[i], ar: N };
    if (!R || R.s === i) continue;
    if (R.d > 0) {
      if (c[i] < R.ex) { if (ok(R.ar)) { se[i] = 1; top[i] = R.ar; bot[i] = R.ex; } R = null; continue; }
      if (!ok(R.ar)) continue;
      top[i] = R.ar; bot[i] = R.ex;
      if (c[i] > R.ar) { bu[i] = 1; R = null; }
    } else {
      if (c[i] > R.ex) { if (ok(R.ar)) { bu[i] = 1; top[i] = R.ex; bot[i] = R.ar; } R = null; continue; }
      if (!ok(R.ar)) continue;
      top[i] = R.ex; bot[i] = R.ar;
      if (c[i] < R.ar) { se[i] = 1; R = null; }
    }
  }
  return { top: top, bot: bot, buy: bu, sell: se };
});

/* ---------- Gann ---------- */
X2('gannswing', { p: { gsbars: 2 }, b: { gsbars: [1, 5] }, breaks: true, plots: [['tp', 'step', B28.C.r], ['bt', 'step', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'B' }, { key: 'sell', below: false, color: B28.C.r, text: 'S' }] }, function (C, q) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, G = q.gsbars, tp = arr(n), bt = arr(n), bu = arr(n), se = arr(n), cu = 0, cd = 0, dir = 0, ext = N, TP = N, BT = N, tr = 0, k;
  function hiN(i) { var m = -Infinity; for (k = Math.max(0, i - G + 1); k <= i; k++) if (h[k] > m) m = h[k]; return m; }
  function loN(i) { var m = Infinity; for (k = Math.max(0, i - G + 1); k <= i; k++) if (l[k] < m) m = l[k]; return m; }
  for (var i = 1; i < n; i++) {
    cu = h[i] > h[i - 1] ? cu + 1 : 0;
    cd = l[i] < l[i - 1] ? cd + 1 : 0;
    if (dir === 1) { if (cd >= G) { TP = ext; dir = -1; ext = loN(i); } else if (h[i] > ext) ext = h[i]; }
    else if (dir === -1) { if (cu >= G) { BT = ext; dir = 1; ext = hiN(i); } else if (l[i] < ext) ext = l[i]; }
    else if (cu >= G) { dir = 1; ext = hiN(i); }
    else if (cd >= G) { dir = -1; ext = loN(i); }
    tp[i] = TP; bt[i] = BT;
    if (tr !== 1 && ok(TP) && c[i] > TP) { tr = 1; bu[i] = 1; }
    else if (tr !== -1 && ok(BT) && c[i] < BT) { tr = -1; se[i] = 1; }
  }
  return { tp: tp, bt: bt, buy: bu, sell: se };
});

X2('gannob', { p: { len: 5 }, b: { len: [2, 50] }, breaks: true, plots: [['ob', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'OB' }, { key: 'sell', below: false, color: B28.C.r, text: 'OB' }] }, function (C, q) {
  var n = C.c.length, c = C.c, ob = arr(n), bu = arr(n), se = arr(n), tr = 0, ts = -1, mx = 0, X = null;
  function calc(z) {
    mx = 0; X = null;
    for (var k = z.length - 1; k >= 0; k--) if (z[k].t === tr) { X = z[k]; break; }
    if (!X) return;
    for (k = 1; k < z.length; k++) {
      var a = z[k - 1], b = z[k];
      if (a.t === tr && a.j >= ts && b.j < X.j) { var s = Math.abs(a.v - b.v); if (s > mx) mx = s; }
    }
  }
  B28.zz(C, q.len, function (i, z, ch) {
    if (!tr && z.length >= 2) { tr = z[1].t; ts = z[0].j; calc(z); }
    else if (tr && ch) calc(z);
    if (!tr || !X || !(mx > 0)) return;
    var lev = X.v - tr * mx;
    if (tr * (lev - c[i]) > 0) {
      if (tr > 0) se[i] = 1; else bu[i] = 1;
      ob[i] = lev; tr = -tr; ts = X.j; calc(z);
      return;
    }
    ob[i] = lev;
  });
  return { ob: ob, buy: bu, sell: se };
});

  var CAT = {"lorentz":"sig","wae":"mom","vmcb":"mom","sqzpro":"mom","tmagic":"trend","ott":"trend","pmax":"trend","twinrf":"trend","coral":"trend","imacd":"mom","sslh":"trend","qqemod":"mom","ewo":"mom","lrsi":"mom","rsidiv":"mom","tdseq":"sig","kama":"ma","t3":"ma","vidya":"ma","mavilim":"trend","ppst":"trend","st3":"trend","tlb":"sr","techr":"sig","lrc":"vola","autofib":"sr","pivhl":"sr","vstop":"trend","cks":"trend","follow":"trend","gannhl":"trend","nrtr":"trend","vfi":"vol","wwv":"vol","kvo":"vol","mama":"ma","frama":"ma","jma":"ma","zlema":"ma","itrend":"ma","ssf":"ma","nwrq":"ma","gch":"vola","bbwp":"vola","fibb":"vola","sha":"trend","ifrsi":"mom","rsx":"mom","pmo":"mom","dmi":"mom","picycle":"btc","mayer":"btc","grm":"btc","ma2y":"btc","wma200":"btc","rmi":"mom","vmca":"sig","sling":"sig","gx":"sig","turtle":"sig","emax":"sig","rsi2":"sig","pivrev":"sig","macddiv":"mom","rsima":"mom","chopzone":"trend","trama":"ma","predr":"vola","liqsw":"sr","pdhl":"sr","pwhl":"sr","dwmo":"sr","pivfib":"sr","pivcam":"sr","pivwood":"sr","pivdm":"sr","satyatr":"sr","atrsl":"trend","safezone":"trend","vma":"ma","emarib":"ma","rainbow":"ma","kalman":"ma","rema":"ma","median":"ma","hamma":"ma","trima":"ma","ehma":"ma","evwma":"ma","sinwma":"ma","bw2":"ma","dsma":"ma","lagf":"ma","decyc":"ma","adxvma":"ma","rvwap":"ma","vwapw":"ma","vwapm":"ma","twap":"ma","midp":"ma","stsig":"sig","ccidiv":"mom","ash":"mom","pso":"mom","rmo":"mom","derosc":"mom","cbci":"mom","specialk":"mom","dymi":"mom","scci":"mom","woodie":"mom","smie":"mom","apo":"mom","cfo":"mom","imi":"mom","qstick":"mom","rwi":"trend","pgo":"mom","pfe":"trend","er":"trend","tsix":"trend","rci":"mom","rci3":"mom","macdl":"mom","zlmacd":"mom","vwmacd":"vol","elderray":"mom","gator":"mom","mfib":"vol","psy":"mom","disp":"mom","lrslope":"trend","rsq":"trend","zscore":"mom","pctrank":"mom","aroonosc":"trend","vhf":"trend","adxr":"trend","csi":"trend","ravi":"trend","tii":"trend","ttf":"trend","impulse":"trend","wolf":"mom","osc310":"mom","demark":"mom","rei":"mom","gapo":"vola","inertia":"trend","wavepm":"vola","pvo":"vol","amom":"mom","aslrsi":"mom","aeco":"mom","bbimp":"mom","cvi":"mom","dmistoch":"mom","projosc":"mom","projb":"vola","szo":"mom","stiff":"trend","vqi":"vola","volr":"vola","obvosc":"vol","cumrsi":"mom","ibs":"mom","clv":"vol","cgosc":"cycle","cyber":"cycle","roof":"cycle","ebsw":"cycle","univ":"cycle","reflex":"cycle","tflex":"cycle","decosc":"cycle","cti":"cycle","eacgo":"cycle","eot":"cycle","esam":"cycle","fdi":"cycle","dco":"cycle","hcc":"cycle","atrp":"vola","chvol":"vola","ulcer":"vola","seb":"vola","parkv":"vola","gkv":"vola","yzv":"vola","atrb":"vola","starc":"vola","fcb":"vola","accb":"vola","kco":"vola","autoenv":"vola","variance":"vola","therm":"vola","tmf":"vol","vzo":"vol","pzo":"mom","nvi":"vol","pvi":"vol","asi":"mom","netvol":"vol","vpci":"vol","rvol":"vol","tvi":"vol","wad":"vol","iii":"vol","vroc":"vol","majority":"trend","murrey":"sr","darvas":"sr","tsf":"trend","lrangle":"trend","pinbar":"pat","tls":"pat","nr7":"pat","sfp":"pat","outside":"pat","hikkake":"pat","threein":"pat","spin":"pat","dfgd":"pat","r3m":"pat","ababy":"pat","kick":"pat","usmooth":"ma","ema4":"ma","gma":"ma","kijun":"ma","macdv":"mom","stochdiv":"mom","madist":"mom","athdd":"mom","sharpe":"mom","sortino":"mom","skew":"mom","harsi":"mom","cyrsi":"mom","macdrl":"mom","lwti":"mom","ttmw":"mom","stochmacd":"mom","sroc":"mom","vwrsi":"mom","osma":"mom","lagppo":"mom","dnstoch":"mom","macdbb":"mom","bbtrend":"mom","insync":"mom","obvdiv":"vol","vspike":"vol","obvmacd":"vol","bspress":"vol","volsw":"vola","adrp":"vola","raff":"vola","hvp":"vola","tmab":"vola","pac":"vola","pchan":"vola","tscore":"trend","tcf":"trend","hurst":"trend","mmi":"trend","most":"trend","tott":"trend","sott":"trend","dtr":"trend","ttmt":"trend","modf":"ma","estoch":"cycle","ehp":"cycle","bpf":"cycle","h52":"sr","gaps":"sr","fibext":"sr","pivw":"sr","pivm":"sr","orb":"sr","hod":"sr","fractsr":"sr","dthrust":"sr","hhll":"sr","bmsb":"btc","wrb":"pat","hcross":"pat","tasuki":"pat","belt":"pat","threeout":"pat","tkx":"sig","macdx":"sig","stochx":"sig","bbrev":"sig","kcbo":"sig","knox":"sig","rbrev":"sig","ttms":"sig","stai":"trend","divmany":"sig","sess":"sr","srch":"sr","cpr":"sr","hatrend":"pat","heatvol":"vol","ursi":"mom","bofind":"sig","holyg":"sig","btcs2f":"btc","rvat":"vol","mlast":"trend","zlts":"sig","rsixs":"sig","htsine":"cycle","trendilo":"trend","rangedet":"sr","pmhl":"sr","round":"sr","sdzone":"sr","killz":"sr","kumobo":"sig","btclogreg":"btc","andean":"mom","harm":"pat","hns":"pat","dbltop":"pat","aavwap":"sr","triscr":"sig","bbsqbo":"sig","keyrev":"pat","tmomob":"mom","betvol":"vol","dbb":"vola","fibzone":"sr","wt3d":"mom","ifvg":"sr","breaker":"sr","tri":"pat","pdz":"sr","cdbl7":"sig","tsoup":"sig","wvbo":"sig","aosig":"sig","pibottom":"btc","tbsr":"vol","weinstein":"trend","maczlb":"mom","bbpt":"mom","atfind":"vola","ibal":"sr","adrlv":"sr","minerv":"sig","aberr":"sig","btcplcorr":"btc","zvwaplb":"mom","r123":"sig","threebar":"pat","dinapoli":"ma","htdcper":"cycle","ehvoss":"cycle","dssbress":"mom","vsand":"vol","hottlott":"trend","sqzidx":"vola","nymo":"sr","bwfrac":"sig","ccilam":"sig","dixw":"sig","wma200heat":"btc","seasmoy":"stat","renkotr":"trend","udvr":"vol","ichiscore":"trend","didi":"trend","stosclux":"mom","tdst":"sr","faber":"sig","seasytd":"stat","ehubands":"vola","bbsqz":"vola","rsibandslb":"vola","iftcombo":"mom","bbbo":"vola","rsiml":"mom","clenowmom":"stat","dojistar":"pat","irb":"pat","thma":"ma","ehuchan":"vola","ehusi":"mom","rocketrsi":"mom","ehacp":"cycle","eharsi":"mom","brar":"mom","dmdidx":"vol","distdays":"vol","volosc":"vola","damiani":"vola","adxbo":"trend","vervatr":"trend","guppycbl":"trend","lbrpaint":"sig","pyhl":"sr","npoc":"sr","rsifs":"sig","cpctb":"sig","rbreak":"sig","tvmom":"sig","pocketp":"sig","crsistr":"sig","eraysig":"sig","zscoreret":"stat","halvprog":"btc","halvmarks":"btc","btcs2fdev":"btc","seasdow":"stat","bflag":"pat","cuphandle":"pat","ehemd":"cycle","ehalag":"ma","ehcangle":"cycle","kasedev":"trend","wzones":"trend","fvelb":"vol","risotto":"mom","monr":"sr","gann9":"sr","ctps":"sig","r8020":"sig","bbm2":"sig","acsig":"sig","rhook":"sig","stpop":"sig","ccumrsi":"sig","uosys":"sig","kurtosis":"stat","pitchfork":"sr","crenergy":"mom","vsasv":"vol","tke":"mom","holtlin":"ma","mpinball":"mom","effres":"vol","ewmav":"vola","pnftr":"trend","haco":"trend","colvolbars":"vol","rollmaxdd":"stat","iipat":"pat","polyreg":"ma","httrend":"cycle","ehccyc":"cycle","ehacyc":"cycle","ehpma":"ma","ehastoch":"mom","rainbosc":"mom","lbtrend":"trend","stdgauss":"ma","pqhl":"sr","lwswing":"sr","c3hl":"sig","crsi4":"sig","cr3":"sig","tsoup1":"sig","dynbo":"sig","bbandit":"sig","tvconsec":"sig","tvvolty":"sig","ftd":"sig","profdays":"btc","seashod":"stat","abcdpat":"pat","corrma":"ma","dssblau":"mom","rsvol":"vola","bbstop":"trend","trendq":"trend","autocorr":"stat","tti":"vol","chanzs":"sr","bankerff":"mom","advblock":"pat","ma4918":"ma","htdcphase":"cycle","ehdft":"cycle","ehmadh":"mom","ehacci":"mom","ehrsih":"mom","ehelegant":"mom","ehspb":"cycle","ehfcyc":"mom","dtiblau":"mom","tdipee":"mom","dzrsi":"mom","hvr":"vola","apz":"vola","dmiosc":"trend","kagitr":"trend","tsmom":"trend","wilsonrpc":"vola","tironelb":"sr","cmdu":"sig","kingk":"sig","vtxsys":"sig","coppbuy":"sig","mrhalflife":"stat","varratio":"stat","halvroi":"btc","athdays":"btc","hodvola":"stat","svapo":"vol","leledc":"sig","pennant":"pat","tripletb":"pat","highwave":"pat","vamad":"ma","ehlead":"ma","ehfilt":"ma","ehrmf":"ma","ehnet":"mom","ehfsm":"cycle","ehrevema":"cycle","ehss3":"ma","adtm":"mom","sigspike":"vola","hvrank":"vola","vcstop":"trend","bullbear":"trend","belkhtime":"cycle","pivdetosc":"mom","rangeidlb":"sr","ranti":"sig","crabstr":"sig","tvmacx":"sig","pivext":"sig","shannonent":"stat","moonphase":"stat","chanbi":"sr","bbi":"ma","wolfewave":"pat","ewimpulse":"sr","clmaru":"pat","hsmash":"pat","ioi":"pat","ahrens":"ma","hwma":"ma","htphasor":"cycle","ehsnr":"cycle","ehtvigor":"trend","ehrmo":"mom","ehtbpf":"cycle","ehfdso":"mom","ehbw3":"ma","ehfcg":"mom","ehfrvi":"mom","eharvi":"mom","ehscyc":"mom","progo":"mom","vpn":"vol","fireflyosc":"mom","bpr":"sr","alexflt":"sig","calmarr":"stat","histvar":"stat","pvcorr":"stat","halloween":"stat","revrsi":"mom","arsi":"mom","clearswing":"trend","sdo":"mom","rsema":"ma","fibfan":"sr","mike":"sr","nonlag":"ma","lrsife":"mom","tdcombo":"sig","wyckrange":"sr","brownes":"ma","vpin":"vol","edb":"vola","xgap3m":"pat","hikkmod":"pat","mcnema":"ma","gdema":"ma","kcpb":"vola","pcstop":"trend","mktdirlb":"trend","sevcikfd":"stat","svestrsi":"mom","esdb":"vola","mab":"vola","congama":"ma","island":"pat","ichitgt":"sr","broadfm":"pat","stalled":"pat","rickshaw":"pat","zltema":"ma","fwma":"ma","ehcper":"cycle","ehscg":"mom","ehsrvi":"mom","rsscopsey":"mom","cutrsi":"mom","mfo":"vol","hvband":"vola","semivol":"vola","rvbv":"vola","gkyzv":"vola","cciobvlb":"vol","boomer":"sig","meanabsdev":"stat","omegaratio":"stat","kellyf":"stat","tomeffect":"stat","wkendrng":"stat","landry220":"sig","svetrends":"trend","bergvol":"trend","revmacd":"mom","camind":"trend","adxosc":"trend","wdmacd":"mom","tradjema":"ma","longline":"pat","tristar":"pat","newlines8":"pat","slomnma":"ma","dbcd":"mom","bbb":"vola","modzscore":"stat","expshort":"stat","payoffr":"stat","cusumflt":"stat","armsvama":"ma","svebbpb":"mom","svevolb":"vola","svsi":"vol","hhlls":"mom","aema":"ma","lradjema":"ma","vacc":"mom","dv2var":"mom","pipe":"pat","pbx":"ma","kfatl":"ma","bwdivbar":"sig","htflag":"pat","roundpat":"pat","diamondpat":"pat","tdlines":"sr","gannswing":"sr","svehatyp":"trend","svestochift":"mom","dormsys":"sig","apama":"ma","mabw":"vola","rsvaema":"ma","rocbands":"mom","threedrive":"pat","rundays":"pat","pwma":"ma","ehdualdiff":"cycle","ehphacc":"cycle","amihud":"vol","vrsi":"vol","kirsh":"vola","dcw":"vola","hampel":"vola","coefvar":"stat","ousscore":"stat","permentropy":"stat","sampleent":"stat","dfalpha":"stat","probsharpe":"stat","regtstat":"stat","tharpexp":"stat","tukeyfence":"stat","bogiepx":"ma","bbbal":"mom","hadiff":"mom","plchart":"trend","mhlma":"ma","garnerzs":"sig","srlines":"sr","fibtz":"sr","wadosc":"mom","lonql":"vol","kftlm":"mom","mobst":"trend","barrev":"pat","hwseas":"ma","approxent":"stat","belkuci":"cycle","kaufsdiv":"sig","tpr":"trend","mtfvote":"mom","calmr":"sig","calgcbo":"sig","bbengulf":"sig","dvivar":"mom","ksatl":"ma","kcw":"vola","shortline":"pat","harmma":"ma","pvrank":"vol","kylelam":"vol","rangeind":"vola","dickeyful":"stat","mannkendall":"stat","martinratio":"stat","tailratio":"stat","katzfd":"stat","higuchifd":"stat","ddduration":"stat","bbtarget":"vola","tfssys":"sig","ie2":"ma","dickfom":"vol","rodc":"trend","luorsi":"sig","batrsi":"sig","calatrbo":"sig","horn":"pat","bomar":"vola","gdx":"vola","ddi":"trend","triggma":"ma","mcentropy":"stat","leibtrig":"sig","konnerrsi":"sig","palmpb":"sig","ib3bar":"pat","tagwk":"trend","cal4day":"sig","rpivots":"sr","kpcci":"cycle","trimma":"ma","hasblam":"vol","corwin":"vola","runstest":"stat","ljungbox":"stat","jarquebera":"stat","upsidepot":"stat","theilsen":"stat","markovud":"stat","ics":"pat","brkrange":"sig","starmacd":"sig","katrate":"stat","vbmom":"mom","lastengulf":"pat","ichitime":"sr","trvalley":"pat","swingratio":"sr","tddiff":"sig","gannob":"sig","trsv":"vol","startmv":"trend","stardirbo":"trend","caladxbo":"sig","tlbreakaw":"pat","tlcounter":"pat","tlmathold":"pat","janbaro":"stat","sanku":"pat","pctch":"vola","tdma1":"ma","spencer":"ma","durbinwat":"stat","painindex":"stat","hilltail":"stat","rachevratio":"stat","cringdev":"mom","tlu3river":"pat","tlhoming":"pat","tlsticks":"pat","tl2crows":"pat","tlug2crows":"pat","tlladder":"pat","tlseplines":"pat","tlmatchlo":"pat","vlma":"ma","hwchan":"vola","nofri":"sig","lzcomplex":"stat","hjorth":"stat","condcandle":"pat","tlinneck":"pat","tlonneck":"pat","tlthrust":"pat","tl3stars":"pat","tlcbswal":"pat","tlgapside":"pat","relma":"ma","petrosianfd":"stat","vpwma":"ma","pdist":"vola","sqz":"mom","wt":"mom","ut":"sig","halft":"trend","ce":"trend","ssl":"trend","alpha":"trend","qqe":"mom","nwe":"vola","vixfix":"vola","rf":"trend","hull":"ma","zlsma":"ma","tdi":"mom","stc":"mom","kdj":"mom","smi":"mom","vwapb":"vola","emacloud":"ma","gmma":"ma","srlux":"sr","atrts":"trend"};
  for (var k in CAT) if (I.DEF[k]) I.COMCAT[k] = CAT[k];
  I.COMCATS = ["trend", "ma", "mom", "vol", "vola", "sr", "cycle", "sig", "pat", "stat", "btc"];
  var O = ["lorentz","sqz","wae","wt","vmcb","ut","sqzpro","halft","tmagic","ce","ott","ssl","pmax","alpha","twinrf","qqe","coral","nwe","imacd","vixfix","sslh","rf","qqemod","hull","ewo","zlsma","lrsi","tdi","rsidiv","stc","tdseq","kdj","kama","smi","t3","vwapb","vidya","emacloud","mavilim","gmma","ppst","srlux","st3","atrts","tlb","techr","lrc","autofib","pivhl","vstop","cks","follow","gannhl","nrtr","vfi","wwv","kvo","mama","frama","jma","zlema","itrend","ssf","nwrq","gch","bbwp","fibb","sha","ifrsi","rsx","pmo","dmi","picycle","mayer","grm","ma2y","wma200","rmi","vmca","sling","gx","turtle","emax","rsi2","pivrev","macddiv","rsima","chopzone","trama","predr","liqsw","pdhl","pwhl","dwmo","pivfib","pivcam","pivwood","pivdm","satyatr","atrsl","safezone","vma","emarib","rainbow","kalman","rema","median","hamma","trima","ehma","evwma","sinwma","bw2","dsma","lagf","decyc","adxvma","rvwap","vwapw","vwapm","twap","midp","stsig","ccidiv","ash","pso","rmo","derosc","cbci","specialk","dymi","scci","woodie","smie","apo","cfo","imi","qstick","rwi","pgo","pfe","er","tsix","rci","rci3","macdl","zlmacd","vwmacd","elderray","gator","mfib","psy","disp","lrslope","rsq","zscore","pctrank","aroonosc","vhf","adxr","csi","ravi","tii","ttf","impulse","wolf","osc310","demark","rei","gapo","inertia","wavepm","pvo","amom","aslrsi","aeco","bbimp","cvi","dmistoch","projosc","projb","szo","stiff","vqi","volr","obvosc","cumrsi","ibs","clv","cgosc","cyber","roof","ebsw","univ","reflex","tflex","decosc","cti","eacgo","eot","esam","fdi","dco","hcc","atrp","chvol","ulcer","seb","parkv","gkv","yzv","atrb","starc","fcb","accb","kco","autoenv","variance","therm","tmf","vzo","pzo","nvi","pvi","asi","netvol","vpci","rvol","tvi","wad","iii","vroc","majority","murrey","darvas","tsf","lrangle","pinbar","tls","nr7","sfp","outside","hikkake","threein","spin","dfgd","r3m","ababy","kick","usmooth","ema4","gma","kijun","macdv","stochdiv","madist","athdd","sharpe","sortino","skew","harsi","cyrsi","macdrl","lwti","ttmw","stochmacd","sroc","vwrsi","osma","lagppo","dnstoch","macdbb","bbtrend","insync","obvdiv","vspike","obvmacd","bspress","volsw","adrp","raff","hvp","tmab","pac","pchan","tscore","tcf","hurst","mmi","most","tott","sott","dtr","ttmt","modf","estoch","ehp","bpf","h52","gaps","fibext","pivw","pivm","orb","hod","fractsr","dthrust","hhll","bmsb","wrb","hcross","tasuki","belt","threeout","tkx","macdx","stochx","bbrev","kcbo","knox","rbrev","ttms","stai","divmany","sess","srch","cpr","hatrend","heatvol","ursi","bofind","holyg","btcs2f","rvat","mlast","zlts","rsixs","htsine","trendilo","rangedet","pmhl","round","sdzone","killz","kumobo","btclogreg","andean","harm","hns","dbltop","aavwap","triscr","bbsqbo","keyrev","tmomob","betvol","dbb","fibzone","wt3d","ifvg","breaker","tri","pdz","cdbl7","tsoup","wvbo","aosig","pibottom","tbsr","weinstein","maczlb","bbpt","atfind","ibal","adrlv","minerv","aberr","btcplcorr","zvwaplb","r123","threebar","dinapoli","htdcper","ehvoss","dssbress","vsand","hottlott","sqzidx","nymo","bwfrac","ccilam","dixw","wma200heat","seasmoy","renkotr","udvr","ichiscore","didi","stosclux","tdst","faber","seasytd","ehubands","bbsqz","rsibandslb","iftcombo","bbbo","rsiml","clenowmom","dojistar","irb","thma","ehuchan","ehusi","rocketrsi","ehacp","eharsi","brar","dmdidx","distdays","volosc","damiani","adxbo","vervatr","guppycbl","lbrpaint","pyhl","npoc","rsifs","cpctb","rbreak","tvmom","pocketp","crsistr","eraysig","zscoreret","halvprog","halvmarks","btcs2fdev","seasdow","bflag","cuphandle","ehemd","ehalag","ehcangle","kasedev","wzones","fvelb","risotto","monr","gann9","ctps","r8020","bbm2","acsig","rhook","stpop","ccumrsi","uosys","kurtosis","pitchfork","crenergy","vsasv","tke","holtlin","mpinball","effres","ewmav","pnftr","haco","colvolbars","rollmaxdd","iipat","polyreg","httrend","ehccyc","ehacyc","ehpma","ehastoch","rainbosc","lbtrend","stdgauss","pqhl","lwswing","c3hl","crsi4","cr3","tsoup1","dynbo","bbandit","tvconsec","tvvolty","ftd","profdays","seashod","abcdpat","corrma","dssblau","rsvol","bbstop","trendq","autocorr","tti","chanzs","bankerff","advblock","ma4918","htdcphase","ehdft","ehmadh","ehacci","ehrsih","ehelegant","ehspb","ehfcyc","dtiblau","tdipee","dzrsi","hvr","apz","dmiosc","kagitr","tsmom","wilsonrpc","tironelb","cmdu","kingk","vtxsys","coppbuy","mrhalflife","varratio","halvroi","athdays","hodvola","svapo","leledc","pennant","tripletb","highwave","vamad","ehlead","ehfilt","ehrmf","ehnet","ehfsm","ehrevema","ehss3","adtm","sigspike","hvrank","vcstop","bullbear","belkhtime","pivdetosc","rangeidlb","ranti","crabstr","tvmacx","pivext","shannonent","moonphase","chanbi","bbi","wolfewave","ewimpulse","clmaru","hsmash","ioi","ahrens","hwma","htphasor","ehsnr","ehtvigor","ehrmo","ehtbpf","ehfdso","ehbw3","ehfcg","ehfrvi","eharvi","ehscyc","progo","vpn","fireflyosc","bpr","alexflt","calmarr","histvar","pvcorr","halloween","revrsi","arsi","clearswing","sdo","rsema","fibfan","mike","nonlag","lrsife","tdcombo","wyckrange","brownes","vpin","edb","xgap3m","hikkmod","mcnema","gdema","kcpb","pcstop","mktdirlb","sevcikfd","svestrsi","esdb","mab","congama","island","ichitgt","broadfm","stalled","rickshaw","zltema","fwma","ehcper","ehscg","ehsrvi","rsscopsey","cutrsi","mfo","hvband","semivol","rvbv","gkyzv","cciobvlb","boomer","meanabsdev","omegaratio","kellyf","tomeffect","wkendrng","landry220","svetrends","bergvol","revmacd","camind","adxosc","wdmacd","tradjema","longline","tristar","newlines8","slomnma","dbcd","bbb","modzscore","expshort","payoffr","cusumflt","armsvama","svebbpb","svevolb","svsi","hhlls","aema","lradjema","vacc","dv2var","pipe","pbx","kfatl","bwdivbar","htflag","roundpat","diamondpat","tdlines","gannswing","svehatyp","svestochift","dormsys","apama","mabw","rsvaema","rocbands","threedrive","rundays","pwma","ehdualdiff","ehphacc","amihud","vrsi","kirsh","dcw","hampel","coefvar","ousscore","permentropy","sampleent","dfalpha","probsharpe","regtstat","tharpexp","tukeyfence","bogiepx","bbbal","hadiff","plchart","mhlma","garnerzs","srlines","fibtz","wadosc","lonql","kftlm","mobst","barrev","hwseas","approxent","belkuci","kaufsdiv","tpr","mtfvote","calmr","calgcbo","bbengulf","dvivar","ksatl","kcw","shortline","harmma","pvrank","kylelam","rangeind","dickeyful","mannkendall","martinratio","tailratio","katzfd","higuchifd","ddduration","bbtarget","tfssys","ie2","dickfom","rodc","luorsi","batrsi","calatrbo","horn","bomar","gdx","ddi","triggma","mcentropy","leibtrig","konnerrsi","palmpb","ib3bar","tagwk","cal4day","rpivots","kpcci","trimma","hasblam","corwin","runstest","ljungbox","jarquebera","upsidepot","theilsen","markovud","ics","brkrange","starmacd","katrate","vbmom","lastengulf","ichitime","trvalley","swingratio","tddiff","gannob","trsv","startmv","stardirbo","caladxbo","tlbreakaw","tlcounter","tlmathold","janbaro","sanku","pctch","tdma1","spencer","durbinwat","painindex","hilltail","rachevratio","cringdev","tlu3river","tlhoming","tlsticks","tl2crows","tlug2crows","tlladder","tlseplines","tlmatchlo","vlma","hwchan","nofri","lzcomplex","hjorth","condcandle","tlinneck","tlonneck","tlthrust","tl3stars","tlcbswal","tlgapside","relma","petrosianfd","vpwma","pdist"].filter(function (k) { return I.DEF[k]; });
  I.ORDER_COM.length = 0; O.forEach(function (k) { I.ORDER_COM.push(k); });
})(typeof window !== 'undefined' ? window : globalThis);
