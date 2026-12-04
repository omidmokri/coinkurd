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
