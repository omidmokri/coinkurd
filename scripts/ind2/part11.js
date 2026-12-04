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
