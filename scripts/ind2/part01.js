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
