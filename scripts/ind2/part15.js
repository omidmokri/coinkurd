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
