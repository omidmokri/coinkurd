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
