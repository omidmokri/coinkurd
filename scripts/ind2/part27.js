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
