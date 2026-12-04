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
