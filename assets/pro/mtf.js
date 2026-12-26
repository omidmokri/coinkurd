/* entekhab.net — /market/ multi-timeframe matrix and the market regime. Author: Omid Dabbaghchi Mokri
   One table instead of six charts: for the symbol on screen, each chosen timeframe gets its trend, structure, RSI,
   MACD, volume, volatility and regime, read from that timeframe's own candles (the same feeds the charts use).
   Every cell is a stated rule — nothing here is a model's opinion and nothing is predicted:
     trend      the order of close, EMA 20, EMA 50 and EMA 200
     structure  the last two swing highs and the last two swing lows (a swing = the extreme of 5 bars each side)
     RSI        Wilder's RSI(14);  MACD  the sign and the direction of the 12/26/9 histogram
     volume     the last closed bar against the average of the 20 before it
     volatility where ATR(14)/close stands among its own last 200 values (a percentile)
     regime     see regime() below: trend by EMA 50/200 and ADX(14), squeeze/expansion by Bollinger width, a sharp
                sell-off by a 3-bar drop of three ATRs on double volume. States that cannot be told from candles
                alone (accumulation, distribution, capitulation) are NOT guessed.
     rating     TradingView's technical rating: 15 moving averages and 11 oscillators each vote buy, neutral or sell by
                the rules TradingView has published; see M.rating
   The lean of a timeframe is the sum of four votes (trend, structure, RSI, MACD). Timeframes are slices of ONE price
   series, so their agreement is not independent evidence; the page says so next to the count.
   The maths is P.mtfCalc (pure, tested by tests/test_pro_mtf.js). */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = window.document;
  var M = P.mtfCalc = {};
  M.ema = function (v, n) { var o = new Array(v.length), k = 2 / (n + 1), e = 0, s = 0; for (var i = 0; i < v.length; i++) { if (i < n) { s += v[i]; e = s / (i + 1); o[i] = i === n - 1 ? e : null; } else { e = v[i] * k + e * (1 - k); o[i] = e; } } return o; };
  M.rsi = function (c, n) { var o = new Array(c.length), g = 0, l = 0; n = n || 14; for (var i = 0; i < c.length; i++) { if (!i) { o[i] = null; continue; } var ch = c[i] - c[i - 1], u = ch > 0 ? ch : 0, d = ch < 0 ? -ch : 0; if (i <= n) { g += u / n; l += d / n; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + d) / n; } o[i] = i < n ? null : (l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l)); } return o; };
  M.atr = function (B, n) { var o = new Array(B.length), a = 0; n = n || 14; for (var i = 0; i < B.length; i++) { var tr = i ? Math.max(B[i].h - B[i].l, Math.abs(B[i].h - B[i - 1].c), Math.abs(B[i].l - B[i - 1].c)) : B[i].h - B[i].l; if (i < n) { a += tr / n; o[i] = i === n - 1 ? a : null; } else { a = (a * (n - 1) + tr) / n; o[i] = a; } } return o; };
  /* Wilder's ADX(14) */
  M.adx = function (B, n) {
    n = n || 14; var o = new Array(B.length), tr = 0, pd = 0, nd = 0, dxs = 0, adx = null, i;
    for (i = 0; i < B.length; i++) {
      o[i] = null; if (!i) continue;
      var up = B[i].h - B[i - 1].h, dn = B[i - 1].l - B[i].l, p = up > dn && up > 0 ? up : 0, q = dn > up && dn > 0 ? dn : 0, t = Math.max(B[i].h - B[i].l, Math.abs(B[i].h - B[i - 1].c), Math.abs(B[i].l - B[i - 1].c));
      if (i <= n) { tr += t; pd += p; nd += q; if (i < n) continue; } else { tr = tr - tr / n + t; pd = pd - pd / n + p; nd = nd - nd / n + q; }
      var pdi = tr ? 100 * pd / tr : 0, ndi = tr ? 100 * nd / tr : 0, dx = pdi + ndi ? 100 * Math.abs(pdi - ndi) / (pdi + ndi) : 0;
      if (i < 2 * n) { dxs += dx; if (i === 2 * n - 1) { adx = dxs / n; o[i] = adx; } } else { adx = (adx * (n - 1) + dx) / n; o[i] = adx; }
    }
    return o;
  };
  M.pct = function (arr, x) { var a = arr.filter(function (v) { return v != null && isFinite(v); }); if (!a.length || x == null) return null; var k = 0; a.forEach(function (v) { if (v <= x) k++; }); return k / a.length * 100; };
  /* swings: a bar whose high (low) is the extreme of `w` bars on each side. A tie counts for the earlier bar only:
     with a strict test on both sides two equal highs would cancel each other and a real double top would be no swing. */
  M.swings = function (B, w) {
    w = w || 5; var hi = [], lo = [];
    for (var i = w; i < B.length - w; i++) { var H = true, L = true; for (var j = i - w; j <= i + w; j++) { if (j === i) continue; if (j < i ? B[j].h >= B[i].h : B[j].h > B[i].h) H = false; if (j < i ? B[j].l <= B[i].l : B[j].l < B[i].l) L = false; } if (H) hi.push(B[i].h); if (L) lo.push(B[i].l); }
    return { hi: hi, lo: lo };
  };
  M.structure = function (B) {
    var s = M.swings(B, 5), h = s.hi, l = s.lo; if (h.length < 2 || l.length < 2) return { k: 'na' };
    var hh = h[h.length - 1] > h[h.length - 2], hl = l[l.length - 1] > l[l.length - 2];
    return { k: hh && hl ? 'up' : !hh && !hl ? 'down' : 'mixed', hh: hh, hl: hl, h: h.slice(-2), l: l.slice(-2) };
  };
  /* only the bars that have closed by `nowSec`: a bar opening at t closes at t + sec. When the timeframe is built from a
     smaller one, the first bar may be only part of its period (the window started inside it), so it is left out too.
     A month is not 30 days: `mon` (months per bar) closes it at the first of the next month, not on the 31st. */
  M.closeOf = function (t, sec, mon) { if (!mon) return t + sec; var d = new Date(t * 1000 + 43200e3); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + mon, 1) / 1000; };
  M.closedOnly = function (B, sec, nowSec, built, mon) {
    var o = (B || []).filter(function (b) { return b && isFinite(b.t) && M.closeOf(b.t, sec, mon) <= nowSec + 1e-6; });
    if (built && o.length && B[0] && o[0] === B[0]) o = o.slice(1);
    return o;
  };
  /* how firm a row's reading is, as one of five stated states (a rule, not a confidence score):
     insufficient  fewer than 200 closed bars, so EMA 200 and the 200-bar percentiles are not available
     conflicting   the EMA order and the swing structure point opposite ways, or the trend and MACD do
     confirmed     trend, structure and lean all point the same way
     developing    the lean points one way but trend or structure has not joined it yet
     neutral       none of the above (no lean) */
  M.state = function (r) {
    if (!r || r.err || r.bars < 200) return 'insufficient';
    var d = function (k) { return k === 'up' ? 1 : k === 'down' ? -1 : 0; }, t = d(r.trend), st = d(r.struct.k), l = d(r.lean), m = r.hist > 0 ? 1 : r.hist < 0 ? -1 : 0;
    if ((t && st && t !== st) || (t && m && t !== m)) return 'conflicting';
    if (l && t === l && st === l) return 'confirmed';
    if (l) return 'developing';
    return 'neutral';
  };
  M.TH = { adx: 20, volHi: 80, volLo: 20, sqz: 10, exp: 90, shockAtr: 3, shockVol: 2 };
  /* TradingView's technical rating, from closed bars. Every moving average votes buy under the price and sell above it (Ichimoku by
     its own rule); every oscillator votes by its own rule, where «up trend» means the close is above EMA 50. A half's
     rating is the mean of its votes, the whole is the mean of the two halves. What the history is too short for does not vote. */
  M.sma = function (v, n) { var o = new Array(v.length), s = 0; for (var i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; o[i] = i >= n - 1 ? s / n : null; } return o; };
  M.wma = function (v, n) { var o = new Array(v.length), w = n * (n + 1) / 2; for (var i = 0; i < v.length; i++) { if (i < n - 1 || v[i - n + 1] == null) { o[i] = null; continue; } var s = 0; for (var j = 0; j < n; j++) s += v[i - j] * (n - j); o[i] = s / w; } return o; };
  M.rating = function (B) {
    var n = B.length - 1, c = B.map(function (b) { return b.c; }), p = c[n], ma = [], os = [];
    function vote(L, k, v, buy, sell) { if (v == null || !isFinite(v)) return; L.push({ k: k, v: v, a: buy ? 1 : sell ? -1 : 0 }); }
    function mid(i, m) { if (i - m + 1 < 0) return null; var H = -Infinity, L = Infinity; for (var j = i - m + 1; j <= i; j++) { if (B[j].h > H) H = B[j].h; if (B[j].l < L) L = B[j].l; } return [H, L]; }
    function sm(v, m) { var k = 0; while (k < v.length && v[k] == null) k++; var o = M.sma(v.slice(k), m); while (k--) o.unshift(null); return o; }
    [10, 20, 30, 50, 100, 200].forEach(function (L) { [['EMA', M.ema(c, L)[n]], ['SMA', M.sma(c, L)[n]]].forEach(function (x) { vote(ma, x[0] + ' (' + L + ')', x[1], x[1] < p, x[1] > p); }); });
    if (n >= 52) {
      var I = function (i) { var a = mid(i, 9), b = mid(i, 26), d = mid(i, 52); a = (a[0] + a[1]) / 2; b = (b[0] + b[1]) / 2; return { cl: a, bl: b, l1: (a + b) / 2, l2: (d[0] + d[1]) / 2 }; }, ic = I(n), c1 = c[n - 1];
      vote(ma, 'Ichimoku (9, 26, 52)', ic.bl, ic.l1 > ic.l2 && p > ic.l1 && p < ic.bl && c1 < ic.cl && p > ic.cl, ic.l2 > ic.l1 && p < ic.l2 && p > ic.bl && c1 > ic.cl && p < ic.cl);
    }
    if (n >= 19) { var a = 0, b = 0; for (var i = n - 19; i <= n; i++) { a += B[i].c * (B[i].v || 0); b += B[i].v || 0; } var vw = b ? a / b : null; vote(ma, 'VWMA (20)', vw, vw < p, vw > p); }
    var w4 = M.wma(c, 4), w9 = M.wma(c, 9), hm = M.wma(c.map(function (_, i) { return w4[i] == null || w9[i] == null ? null : 2 * w4[i] - w9[i]; }), 3)[n]; vote(ma, 'Hull MA (9)', hm, hm < p, hm > p);
    var e50 = M.ema(c, 50)[n], up = e50 != null && p > e50, dn = e50 != null && p < e50, r = M.rsi(c, 14);
    vote(os, 'RSI (14)', r[n], r[n] < 30 && r[n] > r[n - 1], r[n] > 70 && r[n] < r[n - 1]);
    var fast = c.map(function (x, i) { var m = mid(i, 14); return m && m[0] > m[1] ? 100 * (x - m[1]) / (m[0] - m[1]) : m ? 50 : null; }), k = sm(fast, 3), d = sm(k, 3);
    if (d[n - 1] != null) vote(os, 'Stochastic %K (14, 3, 3)', k[n], k[n] < 20 && d[n] < 20 && k[n] > d[n] && k[n - 1] < d[n - 1], k[n] > 80 && d[n] > 80 && k[n] < d[n] && k[n - 1] > d[n - 1]);
    var tp = B.map(function (b) { return (b.h + b.l + b.c) / 3; }), cci = function (i) { if (i < 19) return null; var s = 0, q = 0, j; for (j = i - 19; j <= i; j++) s += tp[j]; s /= 20; for (j = i - 19; j <= i; j++) q += Math.abs(tp[j] - s); return q ? (tp[i] - s) / (0.015 * q / 20) : 0; }, cn = cci(n), cp = cci(n - 1);
    vote(os, 'CCI (20)', cn, cn < -100 && cn > cp, cn > 100 && cn < cp);
    var D = M.di(B, 14), ad = M.adx(B, 14)[n];
    if (n) vote(os, 'ADX (14)', ad, ad > 20 && D.p[n - 1] < D.m[n - 1] && D.p[n] > D.m[n], ad > 20 && D.p[n - 1] > D.m[n - 1] && D.p[n] < D.m[n]);
    var hl = B.map(function (b) { return (b.h + b.l) / 2; }), s5 = M.sma(hl, 5), s34 = M.sma(hl, 34), ao = function (i) { return i < 33 ? null : s5[i] - s34[i]; }, a0 = ao(n), a1 = ao(n - 1), a2 = ao(n - 2);
    if (a2 != null) vote(os, 'Awesome Oscillator', a0, (a0 > 0 && a1 <= 0) || (a0 > 0 && a1 > 0 && a0 > a1 && a2 > a1), (a0 < 0 && a1 >= 0) || (a0 < 0 && a1 < 0 && a0 < a1 && a2 < a1));
    if (n >= 11) { var m0 = p - c[n - 10], m1 = c[n - 1] - c[n - 11]; vote(os, 'Momentum (10)', m0, m0 > m1, m0 < m1); }
    var f12 = M.ema(c, 12), f26 = M.ema(c, 26), mc = c.map(function (_, i) { return f26[i] == null ? null : f12[i] - f26[i]; }), sg = M.ema(mc.filter(function (v) { return v != null; }), 9), sl = sg[sg.length - 1];
    if (sl != null) vote(os, 'MACD (12, 26, 9)', mc[n], mc[n] > sl, mc[n] < sl);
    var sr = r.map(function (x, i) { if (i < 27) return null; var H = -Infinity, L = Infinity; for (var j = i - 13; j <= i; j++) { if (r[j] > H) H = r[j]; if (r[j] < L) L = r[j]; } return H > L ? 100 * (x - L) / (H - L) : 50; }), rk = sm(sr, 3), rd = sm(rk, 3);
    if (rd[n - 1] != null) vote(os, 'Stochastic RSI Fast (3, 3, 14, 14)', rk[n], dn && rk[n] < 20 && rd[n] < 20 && rk[n] > rd[n] && rk[n - 1] < rd[n - 1], up && rk[n] > 80 && rd[n] > 80 && rk[n] < rd[n] && rk[n - 1] > rd[n - 1]);
    var wr = function (i) { var m = mid(i, 14); return m ? (m[0] > m[1] ? -100 * (m[0] - c[i]) / (m[0] - m[1]) : -50) : null; }, wn = wr(n), wp = wr(n - 1); vote(os, 'Williams %R (14)', wn, wn < -80 && wn > wp, wn > -20 && wn < wp);
    var e13 = M.ema(c, 13); if (n && e13[n - 1] != null) { var bu = B[n].h - e13[n], be = B[n].l - e13[n], bu1 = B[n - 1].h - e13[n - 1], be1 = B[n - 1].l - e13[n - 1]; vote(os, 'Bull Bear Power (13)', bu + be, up && be < 0 && be > be1, dn && bu > 0 && bu < bu1); }
    if (n >= 28) { var u = function (m) { var x = 0, y = 0; for (var j = n - m + 1; j <= n; j++) { var lo = Math.min(B[j].l, c[j - 1]); x += c[j] - lo; y += Math.max(B[j].h, c[j - 1]) - lo; } return y ? x / y : 0; }, uo = 100 * (4 * u(7) + 2 * u(14) + u(28)) / 7; vote(os, 'Ultimate Oscillator (7, 14, 28)', uo, uo > 70, uo < 30); }
    function avg(L) { return L.length ? L.reduce(function (s, x) { return s + x.a; }, 0) / L.length : null; }
    var m = avg(ma), o = avg(os); return { ma: ma, os: os, rtm: m, rto: o, rt: m == null ? o : o == null ? m : (m + o) / 2 };
  };
  M.rateOf = function (v) { return v == null ? null : v > 0.5 ? 'sb' : v > 0.1 ? 'b' : v >= -0.1 ? 'n' : v >= -0.5 ? 's' : 'ss'; };
  /* +DI and −DI of Wilder's directional movement, bar by bar */
  M.di = function (B, n) {
    var P1 = new Array(B.length), Q1 = new Array(B.length), tr = 0, pd = 0, nd = 0; P1[0] = Q1[0] = null;
    for (var i = 1; i < B.length; i++) {
      var up = B[i].h - B[i - 1].h, dn = B[i - 1].l - B[i].l, p = up > dn && up > 0 ? up : 0, q = dn > up && dn > 0 ? dn : 0, t = Math.max(B[i].h - B[i].l, Math.abs(B[i].h - B[i - 1].c), Math.abs(B[i].l - B[i - 1].c));
      if (i <= n) { tr += t; pd += p; nd += q; } else { tr = tr - tr / n + t; pd = pd - pd / n + p; nd = nd - nd / n + q; }
      P1[i] = i < n || !tr ? null : 100 * pd / tr; Q1[i] = i < n || !tr ? null : 100 * nd / tr;
    }
    return { p: P1, m: Q1 };
  };
  /* everything one timeframe's row needs, from its closed bars; th: the visitor's own regime thresholds */
  M.row = function (B, th) {
    if (!B || B.length < 60) return { err: 'short' };
    var c = B.map(function (b) { return b.c; }), n = c.length - 1, e20 = M.ema(c, 20), e50 = M.ema(c, 50), e200 = M.ema(c, 200), r = M.rsi(c, 14), at = M.atr(B, 14), ad = M.adx(B, 14);
    var f12 = M.ema(c, 12), f26 = M.ema(c, 26), macd = c.map(function (_, i) { return f12[i] != null && f26[i] != null ? f12[i] - f26[i] : null; }), mv = macd.filter(function (v) { return v != null; }), sig = M.ema(mv, 9), hist = mv.map(function (v, i) { return sig[i] != null ? v - sig[i] : null; });
    var hN = hist[hist.length - 1], hP = hist[hist.length - 2];
    var out = { bars: B.length, close: c[n], e20: e20[n], e50: e50[n], e200: e200[n], rsi: r[n], atr: at[n], adx: ad[n], hist: hN, histUp: hN != null && hP != null ? hN > hP : null };
    out.trend = out.e50 == null ? 'na' : (out.e200 != null ? (c[n] > e20[n] && e20[n] > e50[n] && e50[n] > e200[n] ? 'up' : c[n] < e20[n] && e20[n] < e50[n] && e50[n] < e200[n] ? 'down' : 'mixed') : (c[n] > e20[n] && e20[n] > e50[n] ? 'up' : c[n] < e20[n] && e20[n] < e50[n] ? 'down' : 'mixed'));
    out.struct = M.structure(B);
    var vs = 0, vk = 0; for (var i = n - 20; i < n; i++) if (i >= 0) { vs += B[i].v || 0; vk++; } out.volX = vk && vs > 0 ? (B[n].v || 0) / (vs / vk) : null;
    var ap = B.map(function (b, i) { return at[i] != null && b.c ? at[i] / b.c : null; }).slice(-200); out.volaPct = M.pct(ap, ap[ap.length - 1]);
    out.regime = M.regime(B, { e50: e50, e200: e200, atr: at, adx: ad }, th); out.rate = M.rating(B); out.last = B[n].t;
    var v = 0; v += out.trend === 'up' ? 1 : out.trend === 'down' ? -1 : 0; v += out.struct.k === 'up' ? 1 : out.struct.k === 'down' ? -1 : 0; v += out.rsi > 55 ? 1 : out.rsi < 45 ? -1 : 0; v += hN > 0 ? 1 : hN < 0 ? -1 : 0;
    out.votes = v; out.lean = v >= 2 ? 'up' : v <= -2 ? 'down' : 'flat'; out.state = M.state(out);
    return out;
  };
  /* the regime of a series, as labels with the numbers behind them.
     trend:  bull   close > EMA 50 > EMA 200 and ADX >= 20      bear   the mirror      range   ADX < 20      else  mixed
     vol:    high   ATR/close in the top fifth of its last 200 values      low   in the bottom fifth
     band:   squeeze  Bollinger(20,2) width in its lowest tenth of the last 200      expansion  in its top tenth and wider than 5 bars ago
     shock:  selloff  the last 3 bars fell by 3 ATRs or more with the last bar on at least twice its 20-bar volume
     `rules` lists each test with its value; `agree` counts those pointing the trend's way — a tally, not a probability. */
  M.regime = function (B, pre, th) {
    var c = B.map(function (b) { return b.c; }), n = c.length - 1; pre = pre || {}; th = Object.assign({}, M.TH, th || {});
    if (n < 59) return { err: 'short' };
    var e50 = pre.e50 || M.ema(c, 50), e200 = pre.e200 || M.ema(c, 200), at = pre.atr || M.atr(B, 14), ad = pre.adx || M.adx(B, 14);
    if (e50[n] == null || at[n] == null || ad[n] == null) return { err: 'short' };
    var has200 = e200[n] != null, adx = ad[n], up = c[n] > e50[n] && (!has200 || e50[n] > e200[n]), dn = c[n] < e50[n] && (!has200 || e50[n] < e200[n]);
    var trend = adx < th.adx ? 'range' : up ? 'bull' : dn ? 'bear' : 'mixed';
    var ap = B.map(function (b, i) { return at[i] != null && b.c ? at[i] / b.c : null; }).slice(-200), vp = M.pct(ap, ap[ap.length - 1]);
    var bw = [], i; for (i = 19; i <= n; i++) { var s = 0, q = 0; for (var j = i - 19; j <= i; j++) s += c[j]; s /= 20; for (j = i - 19; j <= i; j++) q += (c[j] - s) * (c[j] - s); bw.push(s ? 4 * Math.sqrt(q / 20) / s : null); }
    var bwl = bw.slice(-200), wp = M.pct(bwl, bwl[bwl.length - 1]), widening = bw.length > 5 && bw[bw.length - 1] > bw[bw.length - 6];
    var drop = n >= 3 ? c[n - 3] - c[n] : 0, vs = 0, vk = 0; for (i = n - 20; i < n; i++) if (i >= 0) { vs += B[i].v || 0; vk++; }
    var volX = vk && vs > 0 ? (B[n].v || 0) / (vs / vk) : 0, selloff = drop >= th.shockAtr * at[n] && volX >= th.shockVol, surge = -drop >= th.shockAtr * at[n] && volX >= th.shockVol;
    /* how long the trend label has stood: bars back while the same test still gives the same answer */
    var held = 0; for (i = n; i >= 0 && e50[i] != null && ad[i] != null; i--) { var a2 = ad[i], u2 = c[i] > e50[i] && (e200[i] == null || e50[i] > e200[i]), d2 = c[i] < e50[i] && (e200[i] == null || e50[i] < e200[i]), t2 = a2 < th.adx ? 'range' : u2 ? 'bull' : d2 ? 'bear' : 'mixed'; if (t2 !== trend) break; held++; }
    var slope = n >= 5 && e50[n - 5] != null ? e50[n] - e50[n - 5] : 0;
    var rules = [['close_vs_e50', c[n] > e50[n] ? 1 : -1], ['e50_vs_e200', has200 ? (e50[n] > e200[n] ? 1 : -1) : 0], ['e50_slope', slope > 0 ? 1 : slope < 0 ? -1 : 0], ['adx', adx >= th.adx ? 1 : 0]];
    var side = trend === 'bull' ? 1 : trend === 'bear' ? -1 : 0, agree = side ? rules.filter(function (r) { return r[0] === 'adx' ? r[1] === 1 : r[1] === side; }).length : rules.filter(function (r) { return r[0] === 'adx' && r[1] === 0; }).length;
        /* a percentile over fewer than 100 values is not a percentile worth naming: those labels are left out */
    var nVol = ap.filter(function (x) { return x != null; }).length, nBw = bwl.filter(function (x) { return x != null; }).length;
    var vol = vp == null || nVol < 100 ? 'na' : vp >= th.volHi ? 'high' : vp <= th.volLo ? 'low' : 'normal', band = wp == null || nBw < 100 ? 'na' : wp <= th.sqz ? 'squeeze' : wp >= th.exp && widening ? 'expansion' : 'normal';
    return { trend: trend, vol: vol, band: band, selloff: selloff, surge: surge, partial: !has200, slope: slope, volX: volX, th: th,
      adx: adx, volaPct: vp, widthPct: wp, held: held, agree: agree, of: side ? rules.length : 1, e50: e50[n], e200: has200 ? e200[n] : null, close: c[n], atr: at[n] };
  };

  /* the trend label bar by bar (same rule as regime().trend), for the strip of past regimes. No look-ahead: bar i is
     labelled from bars 0..i only, because EMA, ADX and the comparison at i use nothing after i. */
  M.regimeSeries = function (B, th) {
    th = Object.assign({}, M.TH, th || {}); var c = B.map(function (b) { return b.c; }), e50 = M.ema(c, 50), e200 = M.ema(c, 200), ad = M.adx(B, 14);
    return c.map(function (x, i) { if (e50[i] == null || ad[i] == null) return null; var u = x > e50[i] && (e200[i] == null || e50[i] > e200[i]), d = x < e50[i] && (e200[i] == null || e50[i] < e200[i]); return ad[i] < th.adx ? 'range' : u ? 'bull' : d ? 'bear' : 'mixed'; });
  };


  var A = P.app; if (!A) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, S = P.store;
  function f(v, dg) { return v != null && isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: dg == null ? 2 : dg }) : '—'; }
  function px(v) { var a = Math.abs(v); return v != null && isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: a >= 100 ? 2 : a >= 1 ? 4 : a >= 0.001 ? 7 : 11 }) : '—'; }
  function sg(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); }
  /* a figure inside a right-to-left sentence stays in its own left-to-right order, minus sign first */
  function iso(v) { return '\u2066' + v + '\u2069'; }
  function TX(k, o) { var q = {}; Object.keys(o || {}).forEach(function (x) { q[x] = iso(o[x]); }); return T(k, q); }
  var ALL = ['1m', '5m', '15m', '30m', '1h', '2h', '4h', '12h', '1d', '3d', '1w', '1M'], RT = { sb: 'u', b: 'u', n: 'n', s: 'd', ss: 'd' }, K3 = { up: 'u', down: 'd', mixed: 'n', na: 'n', flat: 'n' };
  var PICK = S.get('ek_pro_mtf', null); if (!Array.isArray(PICK)) PICK = ['15m', '1h', '4h', '1d', '1w']; PICK = PICK.filter(function (x, i, l) { return ALL.indexOf(x) >= 0 && l.indexOf(x) === i; }).slice(0, 8); if (!PICK.length) PICK = ['1h', '4h', '1d'];
  /* how the matrix was left: v one|list, m what the watchlist's cells show, s and d the sorted timeframe and its direction */
  var VIEW = S.get('ek_pro_mx', null); if (!VIEW || typeof VIEW !== 'object' || Array.isArray(VIEW)) VIEW = {};
  var MODES = ['rate', 'lean', 'trend', 'rsi', 'regime']; if (MODES.indexOf(VIEW.m) < 0) VIEW.m = 'rate'; if (VIEW.v !== 'list') VIEW.v = 'one';
  function keep() { S.set('ek_pro_mx', { v: VIEW.v, m: VIEW.m, s: VIEW.s || null, d: VIEW.d === 1 ? 1 : -1 }); }
  var TH = S.get('ek_pro_rgth', null); if (!TH || typeof TH !== 'object' || Array.isArray(TH)) TH = {};
  Object.keys(TH).forEach(function (k) { if (!(k in M.TH) || !isFinite(TH[k]) || TH[k] < 0 || TH[k] > 100) delete TH[k]; });
  var CLR = { bull: '#26a69a', bear: '#ef5350', range: '#8a8f98', mixed: '#c9a227' };
  function lim(k) { return TH[k] != null ? TH[k] : M.TH[k]; }

  /* ---- reading the candles. A thousand closed ones where they exist: EMA 200 carries its starting value for hundreds of
     candles, and with 420 it still differed from the chart's own line. A market that is closed at night or at the weekend
     has fewer candles in the same days, so for it the window is made wider once. */
  var CACHE = {}, NEED = 1000;
  function until(sec) { var n = Date.now() / 1000; return Math.min(n + 3600, (Math.floor(n / sec) + 1) * sec + 4) * 1000; }   /* the next candle to close, with 4 seconds for the source to have it */
  function read(sym, tf) {
    var t = P.parseTF(tf), I = P.inst ? P.inst(sym) : null, now = Date.now(); if (!t || (I && I.minSec > t.sec)) return Promise.reject(new Error('tf'));
    function get(span) { var from = Math.max(1, now - span * t.sec * 1000); return P.history(sym, tf, from, now).then(function (b) { return { all: b || [], from: from, ok: M.closedOnly(b, t.sec, now / 1000, t.ratio > 1, t.u === 'M' ? t.n : 0) }; }); }
    return get(NEED).then(function (r) {
      var n = r.ok.length, gaps = n && n < 600 && r.from > 1 && r.all[0].t * 1000 <= r.from + 0.12 * NEED * t.sec * 1000;
      return gaps ? get(Math.min(6, 1.1 * NEED / n) * NEED).then(function (w) { return w.ok.length > n ? w : r; }, function () { return r; }) : r;
    }).then(function (r) { return r.ok.slice(-NEED); });
  }
  function item(sym, tf, fresh) {
    var k = sym + '|' + tf, c = CACHE[k]; if (c && !fresh && (c.p || (Date.now() < c.until && !(c.r.err && c.r.err !== 'tf' && c.r.err !== 'short')))) return c.p || Promise.resolve(c);
    var e = { until: 0, r: null, B: null, at: 0 }; if (c) { e.r = c.r; e.B = c.B; e.at = c.at; }
    e.p = queue(function () { return read(sym, tf); }).then(function (B) { e.B = B; e.r = B.length ? M.row(B, TH) : { err: 'none' }; }, function (x) { e.B = null; e.r = { err: x && x.message === 'tf' ? 'tf' : 'data' }; }).then(function () { e.at = Date.now(); e.until = until(P.parseTF(tf).sec); e.p = null; return e; });
    CACHE[k] = e; var ks = Object.keys(CACHE); if (ks.length > 240) ks.slice(0, 80).forEach(function (x) { if (!CACHE[x].p) delete CACHE[x]; });
    return e.p;
  }
  /* four requests at a time, so that a long watchlist does not trip the source's limit */
  var WAITQ = [], BUSY = 0;
  function queue(fn) { return new Promise(function (ok, no) { WAITQ.push(function () { fn().then(ok, no).then(function () { BUSY--; pump(); }); }); pump(); }); }
  function pump() { while (BUSY < 4 && WAITQ.length) { BUSY++; WAITQ.shift()(); } }

  function tag(k, txt, ltr) { return '<span class="pm-mt pm-mt-' + k + '"' + (ltr ? ' dir="ltr"' : '') + '>' + esc(txt) + '</span>'; }
  function rateTag(v) { var r = M.rateOf(v); return r ? '<span class="pm-sxrt ' + r + '">' + esc(T('rt_' + r)) + '</span>' : '—'; }
  function regimeText(R) { if (!R || R.err) return '—'; var a = [T('rg_' + R.trend)]; if (R.band !== 'normal' && R.band !== 'na') a.push(T('rg_' + R.band)); if (R.vol !== 'normal' && R.vol !== 'na') a.push(T('rg_v' + R.vol)); if (R.selloff) a.push(T('rg_selloff')); if (R.surge) a.push(T('rg_surge')); return a.join(' · '); }
  function errText(e, tf) { return e === 'tf' ? TX('mx_noTf', { tf: A.tfLabel(tf) }) : e === 'short' ? T('mx_short') : e === 'none' ? T('mx_none') : T('mx_fail'); }
  function count(L) { var o = { b: 0, n: 0, s: 0 }; L.forEach(function (x) { o[x.a > 0 ? 'b' : x.a < 0 ? 's' : 'n']++; }); return o; }
  function votes(L) { var c = count(L); return '<span class="pm-tmxv" dir="ltr"><i class="d">' + c.s + '</i><i class="n">' + c.n + '</i><i class="u">' + c.b + '</i></span>'; }
  function d3(k) { return k === 'up' ? 1 : k === 'down' ? -1 : 0; }

  /* each cell says in words what it is, with its own numbers and thresholds */
  var TIP = {
    tf: function (r, e, tf) { var t = P.parseTF(tf); return TX('mx_tTf', { n: f(r.bars, 0), t: A.fmtT(M.closeOf(r.last, t.sec, t.u === 'M' ? t.n : 0)) }) + (r.bars < 600 ? '\n' + T('mx_tFew') : ''); },
    rate: function (r) { return TX('mx_tRate', { v: f(r.rate.rt), m: f(r.rate.rtm), o: f(r.rate.rto) }); },
    ma: function (r) { var c = count(r.rate.ma); return TX('mx_tMa', { n: r.rate.ma.length, s: c.s, z: c.n, b: c.b }); },
    os: function (r) { var c = count(r.rate.os); return TX('mx_tOs', { n: r.rate.os.length, s: c.s, z: c.n, b: c.b }); },
    trend: function (r) { return T('mx_tTrend') + '\n' + [['mx_close', r.close], ['EMA 20', r.e20], ['EMA 50', r.e50], ['EMA 200', r.e200]].map(function (x) { return iso(/^mx/.test(x[0]) ? T(x[0]) + ' ' + iso(px(x[1])) : x[0] + ' = ' + px(x[1])); }).join('\n'); },
    struct: function (r) { var s = r.struct; return T('mx_tStruct') + (s.k === 'na' ? '\n' + T('mx_tStructNa') : '\n' + TX('mx_tStruct2', { a: px(s.h[0]) + ' → ' + px(s.h[1]), b: px(s.l[0]) + ' → ' + px(s.l[1]) })); },
    rsi: function (r) { return TX('mx_tRsi', { v: f(r.rsi, 1) }); },
    macd: function (r) { return TX('mx_tMacd', { v: r.hist == null ? '—' : px(r.hist) }) + (r.histUp == null ? '' : ' ' + T(r.histUp ? 'mx_tMacdU' : 'mx_tMacdD')); },
    vol: function (r) { return r.volX == null ? T('mx_tVolNa') : TX('mx_tVol', { v: f(r.volX) + '×' }); },
    vola: function (r) { return TX('mx_tVola', { v: f(r.volaPct, 0) + '%', a: lim('volHi') + '%', b: lim('volLo') + '%' }); },
    regime: function (r) { var R = r.regime; return R.err ? T('mx_short') : TX('mx_tReg', { a: f(R.adx, 1), b: R.th.adx, w: R.widthPct == null ? '—' : f(R.widthPct, 0) + '%', h: f(R.held, 0) }); },
    lean: function (r) { return TX('mx_tLean', { a: sg(d3(r.trend)), b: sg(d3(r.struct.k)), c: sg(r.rsi > 55 ? 1 : r.rsi < 45 ? -1 : 0), d: sg(r.hist > 0 ? 1 : r.hist < 0 ? -1 : 0), v: sg(r.votes) }) + '\n' + T('ms_' + r.state) + ': ' + T('ms_tip_' + r.state); }
  };
  var CELL = {
    rate: function (r) { return rateTag(r.rate.rt); }, ma: function (r) { return votes(r.rate.ma); }, os: function (r) { return votes(r.rate.os); },
    trend: function (r) { return tag(K3[r.trend], T('mt_' + r.trend)); },
    struct: function (r) { return r.struct.k === 'na' ? '—' : tag(K3[r.struct.k], (r.struct.hh ? 'HH' : 'LH') + ' / ' + (r.struct.hl ? 'HL' : 'LL'), 1); },
    rsi: function (r) { return tag(r.rsi > 55 ? 'u' : r.rsi < 45 ? 'd' : 'n', f(r.rsi, 1), 1); },
    macd: function (r) { return r.hist == null ? '—' : tag(r.hist > 0 ? 'u' : r.hist < 0 ? 'd' : 'n', (r.hist > 0 ? '+' : r.hist < 0 ? '−' : '0') + (r.histUp == null ? '' : r.histUp ? ' ↑' : ' ↓'), 1); },
    vol: function (r) { return r.volX == null ? '—' : tag(r.volX >= 1.5 ? 'h' : 'n', f(r.volX) + '×', 1); },
    vola: function (r) { return r.volaPct == null ? '—' : tag(r.volaPct >= lim('volHi') ? 'h' : 'n', f(r.volaPct, 0) + '%', 1); },
    regime: function (r) { return '<span class="pm-tmxr">' + esc(regimeText(r.regime)) + '</span>'; },
    lean: function (r) { return tag(K3[r.lean], T('mt_' + r.lean) + ' ' + iso(sg(r.votes))) + '<small class="' + (r.state === 'conflicting' ? 'h' : '') + '">' + esc(T('ms_' + r.state)) + '</small>'; }
  };
  var COLS = [['rate', 'mx_cRate'], ['ma', 'mx_cMa'], ['os', 'mx_cOs'], ['lean', 'mx_cLean'], ['trend', 'mtfTrend'], ['struct', 'mtfStruct'], ['rsi', 'RSI'], ['macd', 'MACD'], ['vol', 'mtfVol'], ['vola', 'mtfVola'], ['regime', 'mtfRegime']];
  function head(k) { return /^[A-Z]+$/.test(k) ? k : T(k); }

  /* TradingView's dial: strong sell on the left, strong buy on the right, whatever the reading direction */
  function dial(title, v, L) {
    var c = count(L), r = M.rateOf(v), seg = '', i, C = ['#ff5a4d', '#c4655d', '#6b7280', '#3f9f7d', '#34d399'], on = v == null ? -1 : ['ss', 's', 'n', 'b', 'sb'].indexOf(r);
    function pt(q, R) { var a = Math.PI * (1 - q); return (60 + R * Math.cos(a)).toFixed(1) + ' ' + (60 - R * Math.sin(a)).toFixed(1); }
    var E = [0, 0.25, 0.45, 0.55, 0.75, 1]; for (i = 0; i < 5; i++) seg += '<path d="M' + pt(E[i] + 0.006, 48) + 'A48 48 0 0 1 ' + pt(E[i + 1] - 0.006, 48) + '" fill="none" stroke="' + C[i] + '" stroke-width="' + (i === on ? 9 : 5) + '" opacity="' + (i === on ? 1 : 0.35) + '"/>';
    var q = v == null ? null : (Math.max(-1, Math.min(1, v)) + 1) / 2;
    return '<div class="pm-tmxd"><b>' + esc(title) + '</b><svg viewBox="0 0 120 66" aria-hidden="true">' + seg + (q == null ? '' : '<path d="M60 60L' + pt(q, 37) + '" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>') + '<circle cx="60" cy="60" r="3.4" fill="currentColor"/></svg>' +
      '<div>' + rateTag(v) + '</div><small dir="ltr"><span>' + esc(T('rt_s')) + ' <b>' + c.s + '</b></span><span>' + esc(T('rt_n')) + ' <b>' + c.n + '</b></span><span>' + esc(T('rt_b')) + ' <b>' + c.b + '</b></span></small></div>';
  }
  function partsTable(title, L) {
    return '<table class="pm-tbl pm-tmxp"><thead><tr><th>' + esc(title) + '</th><th>' + esc(T('mx_val')) + '</th><th>' + esc(T('mx_act')) + '</th></tr></thead><tbody>' + L.map(function (x) {
      return '<tr><td><bdi dir="ltr">' + esc(x.k) + '</bdi></td><td class="pm-num" dir="ltr">' + esc(px(x.v)) + '</td><td class="' + (x.a > 0 ? 'up' : x.a < 0 ? 'dn' : 'pm-mu') + '">' + esc(T(x.a > 0 ? 'rt_b' : x.a < 0 ? 'rt_s' : 'rt_n')) + '</td></tr>'; }).join('') + '</tbody></table>';
  }

  /* the chart goes to this market and timeframe, following the page's own «same symbol / same interval» switches */
  function toChart(sym, tf) {
    var a = A.active(), same = A.st().sync && A.st().sync.tf; A.closeModal(); if (!a) return;
    if (a.blind) { A.toast(T('mx_blind')); return; }
    if (sym && a.cfg.sym !== sym) A.applySym(sym);
    if (tf) (same ? A.cells() : [a]).forEach(function (c) { if (!c.blind) c.setTF(tf); });
    A.paintTop(); A.toast(TX('mx_went', { s: P.pair ? P.pair(sym || a.cfg.sym) : sym, tf: A.tfLabel(tf) }));
  }

  P.mtf = function (sym0) {
    var a = A.active(), sym = sym0 || (a && a.cfg.sym) || 'BTC', sel = null, rows = 10, watch = [], my = 0, timer = 0, touch = false, put = null;
    var box = h('<div class="pm-mtf pm-tmx"><p class="pm-note pm-tmxw"></p><div class="pm-tmxh"><div class="pm-seg" role="tablist"><button type="button" role="tab" data-v="one"></button><button type="button" role="tab" data-v="list"></button></div><button type="button" class="pm-btn sm pm-tmxs"></button><select class="pm-in pm-tmxm"></select><span class="pm-tmxat" role="status"></span><button type="button" class="pm-btn sm pm-tmxre"></button></div>' +
      '<div class="pm-tmxt" role="group"></div><div class="pm-tw pm-tmxtw"></div><div class="pm-mtfs"></div><div class="pm-tmxg"></div><div class="pm-rgc"></div><p class="pm-enote pm-tmxn"></p><div class="pm-tmxtip" role="tooltip" hidden></div></div>');
    var tw = $('.pm-tmxtw', box), sum = $('.pm-mtfs', box), pg = $('.pm-tmxg', box), rg = $('.pm-rgc', box), tip = $('.pm-tmxtip', box), at = $('.pm-tmxat', box), sb = $('.pm-tmxs', box), ms = $('.pm-tmxm', box);
    $('.pm-tmxw', box).textContent = T('mx_what'); $('.pm-tmxn', box).textContent = T('mx_note'); $('.pm-tmxre', box).textContent = T('mx_refresh'); $('.pm-tmxt', box).setAttribute('aria-label', T('mx_pick'));
    $$('[data-v]', box).forEach(function (b) { var v = b.getAttribute('data-v'); b.textContent = T('mx_v_' + v); b.onclick = function () { VIEW.v = v; keep(); draw(); }; });
    MODES.forEach(function (m) { var o = d.createElement('option'); o.value = m; o.textContent = T('mx_m_' + m); ms.appendChild(o); }); ms.value = VIEW.m; ms.setAttribute('aria-label', T('mx_show')); ms.onchange = function () { VIEW.m = ms.value; keep(); draw(); };
    $('.pm-tmxre', box).onclick = function () { load(true); };
    sb.onclick = function () {
      var L = (P.watchSyms ? P.watchSyms() : []).slice(0, 14), cur = a && a.cfg.sym; if (cur) L = [cur].concat(L.filter(function (s) { return s !== cur; }));
      A.menu(sb, L.map(function (s) { return { label: P.pair(s), on: s === sym, act: function () { sym = s; title(); draw(); } }; }).concat([{ sep: 1 }, { label: T('mx_find'), icon: 'search', act: function () { A.symbolSearch('', function (s) { A.closeModal(); P.mtf(s); }); } }]));
    };
    function title() { var b = box.closest && box.closest('.pm-mbox'); b = b && $('.pm-mhead b', b); if (b) b.textContent = T('mtfTitle') + (VIEW.v === 'one' ? ' · ' + iso(P.pair(sym)) : ''); sb.innerHTML = ''; var u = P.logo ? P.logo(sym) : ''; if (u) { var im = d.createElement('img'); im.src = u; im.alt = ''; im.width = im.height = 16; sb.appendChild(im); } sb.appendChild(h('<bdi></bdi>')).textContent = P.pair(sym); sb.appendChild(h(A.ic('chev'))); sb.setAttribute('aria-label', T('symbol') + ': ' + P.pair(sym)); }
    function chips() {
      var pk = $('.pm-tmxt', box); pk.innerHTML = '';
      ALL.forEach(function (tf) {
        var on = PICK.indexOf(tf) >= 0, b = h('<button type="button" class="pm-chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" dir="ltr"></button>'); b.textContent = A.tfLabel(tf);
        b.onclick = function () {
          var k = PICK.indexOf(tf);
          if (k >= 0) { if (PICK.length < 2) { A.toast(T('mx_min')); return; } PICK.splice(k, 1); } else { if (PICK.length > 7) { A.toast(T('mx_max')); return; } PICK.push(tf); }
          PICK.sort(function (x, y) { return ALL.indexOf(x) - ALL.indexOf(y); }); S.set('ek_pro_mtf', PICK); draw(); var n = $$('.pm-tmxt .pm-chip', box)[ALL.indexOf(tf)]; if (n) n.focus();
        };
        pk.appendChild(b);
      });
    }
    /* ---- the tooltip: with a mouse beside the cell under it, on a touch screen by a tap */
    function hide() { tip.hidden = true; tip._of = null; }
    function show(td) {
      if (!td._tip) { hide(); return; } if (tip._of === td) return;
      tip._of = td; tip.textContent = td._tip + (touch || !td._go ? '' : '\n' + td._go); tip.hidden = false;
      var R = box.getBoundingClientRect(), r = td.getBoundingClientRect(), V = (box.closest('.pm-mbody') || box).getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight;
      tip.style.left = Math.max(0, Math.min(R.width - w, r.left + r.width / 2 - w / 2 - R.left)) + 'px'; tip.style.top = (r.bottom + 6 + hh <= V.bottom ? r.bottom + 6 : r.top - hh - 6) - R.top + 'px';
    }
    box.addEventListener('pointerdown', function (e) { touch = e.pointerType === 'touch'; if (!e.target.closest('td,th')) hide(); }, true);
    tw.addEventListener('pointerover', function (e) { if (e.pointerType === 'touch') return; touch = false; var t = e.target.closest('td,th'); if (t) show(t); });
    tw.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') hide(); }); tw.addEventListener('scroll', hide, { passive: true });
    tw.addEventListener('click', function (e) {
      var t = e.target.closest('td,th'), b = e.target.closest('button'); if (!t) return;
      if (b && b._act) { b._act(); return; }
      if (touch) { if (tip._of === t) hide(); else show(t); return; }
      if (t._goTo) toChart(t._goTo[0], t._goTo[1]);
    });

    function fail(td, e, s, tf) {
      td.innerHTML = '<span class="pm-enote"></span>'; td.firstChild.textContent = errText(e, tf); if (e === 'tf' || e === 'short') return;
      var b = h('<button type="button" class="pm-btn sm"></button>'); b.textContent = T('mx_again'); b._act = function () { one(s, tf, true); stamp(); }; td.appendChild(b);
    }
    function cell(td, k, e, s, tf) { var r = e.r; td.innerHTML = CELL[k](r); td._tip = head(COLS.filter(function (c) { return c[0] === k; })[0][1]) + ' · ' + iso(A.tfLabel(tf)) + '\n' + TIP[k](r, e, tf); td._goTo = [s, tf]; td._go = TX('mx_go', { tf: A.tfLabel(tf) }); }
    var got = {};
    function one(s, tf, fresh) {
      var run = my, tr = $('[data-tf="' + tf + '"]', tw); if (!tr) return;
      item(s, tf, fresh).then(function (e) { if (run !== my || !box.isConnected) return; got[tf] = e; paintRow(tr, tf, e); totals(); if (tf === sel) detail(); stamp(); });
    }
    function paintRow(tr, tf, e) {
      var r = e.r, t0 = tr.firstChild, bt = $('button', t0), sm = $('small', t0); while (t0.nextSibling) tr.removeChild(t0.nextSibling); t0._tip = null; if (sm) sm.remove(); tr.classList.toggle('sel', tf === sel);
      if (r.err) { var x = h('<td class="pm-tmxe" colspan="' + COLS.length + '"></td>'); tr.appendChild(x); fail(x, r.err, sym, tf); return; }
      t0._tip = TIP.tf(r, e, tf); t0._goTo = [sym, tf]; t0._go = TX('mx_go', { tf: A.tfLabel(tf) });
      /* the last closed candle is old (a shut market, a source that is behind): its date stands under the timeframe */
      var t = P.parseTF(tf), end = M.closeOf(r.last, t.sec, t.u === 'M' ? t.n : 0), late = Date.now() / 1000 - end > Math.max(2 * t.sec, 1800);
      if (late || r.bars < 600) { sm = h('<small></small>'); sm.textContent = late ? A.loc(A.fmtT(end, t.sec < 86400 ? 'full' : 'd')) : T('mx_bars', { n: A.loc(r.bars) }); if (late) sm.dir = 'ltr'; t0.appendChild(sm); }
      COLS.forEach(function (c) { var td = d.createElement('td'); cell(td, c[0], e, sym, tf); if (c[0] === 'rate') { td.classList.add('pm-tmxk'); } tr.appendChild(td); });
      var rb = h('<button type="button" class="pm-tmxb"></button>'), rt = tr.children[1]; rb.innerHTML = rt.innerHTML; rb.setAttribute('aria-label', T('mx_parts', { tf: A.tfLabel(tf) })); rb._act = function () { sel = tf; $$('tr[data-tf]', tw).forEach(function (q) { q.classList.toggle('sel', q.getAttribute('data-tf') === tf); }); hide(); detail(); pg.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }; rt.innerHTML = ''; rt.appendChild(rb); rt._go = T('mx_goParts'); rt._goTo = null;
      if (bt) bt._act = function () { toChart(sym, tf); };
    }
    function totals() {
      var ok = PICK.filter(function (t) { return got[t] && got[t].r && !got[t].r.err; }), n = function (f) { return A.loc(ok.filter(function (t) { return f(got[t].r); }).length); };
      if (PICK.some(function (t) { return !got[t]; })) { sum.textContent = T('mx_reading', { a: A.loc(PICK.filter(function (t) { return got[t]; }).length), n: A.loc(PICK.length) }); return; }
      sum.textContent = ok.length ? T('mx_sum', { n: A.loc(ok.length), u: n(function (r) { return r.lean === 'up'; }), d: n(function (r) { return r.lean === 'down'; }), f: n(function (r) { return r.lean === 'flat'; }), b: n(function (r) { return r.rate.rt > 0.1; }), s: n(function (r) { return r.rate.rt < -0.1; }) }) : '';
    }
    function stamp() { var L = VIEW.v === 'one' ? PICK.map(function (t) { return got[t]; }) : Object.keys(grid).map(function (k) { return grid[k]; }), m = 0; L.forEach(function (e) { if (e && e.at && e.r && !e.r.err && (!m || e.at < m)) m = e.at; }); at.textContent = m ? T('mx_at', { t: iso(A.loc(A.fmtT(m / 1000, 'hms'))), s: VIEW.v === 'one' ? iso(A.symInfo(sym).ex || '') : T('mx_srcs') }) : ''; }
    /* ---- the chosen timeframe: the dials, the 26 votes, the regime */
    function detail() {
      var e = got[sel], r = e && e.r; if (!r || r.err) { pg.innerHTML = ''; rg.innerHTML = ''; return; }
      var R = r.rate, open = $('details', pg) && $('details', pg).open;
      pg.innerHTML = '<div class="pm-tmxgh"><b>' + esc(T('mx_tech', { tf: iso(A.tfLabel(sel)) })) + '</b><small>' + esc(T('mx_techN')) + '</small></div><div class="pm-tmxds">' + dial(T('g_osc'), R.rto, R.os) + dial(T('mx_summary'), R.rt, R.os.concat(R.ma)) + dial(T('g_ma'), R.rtm, R.ma) + '</div>' +
        '<details class="pm-rgw"><summary>' + esc(T('mx_votes', { n: A.loc(R.os.length + R.ma.length) })) + '</summary><div class="pm-tmxps">' + partsTable(T('g_osc'), R.os) + partsTable(T('g_ma'), R.ma) + '</div></details>';
      if (open) $('details', pg).open = true; regimeCard(e.B);
    }
    function regimeCard(B) {
      var R = B && B.length >= 60 ? M.regime(B, null, TH) : { err: 'short' }, was = $('details', rg) && $('details', rg).open;
      if (R.err) { rg.innerHTML = '<div class="pm-enote">' + esc(T('mx_short')) + '</div>'; return; }
      var o = { p: px(R.e50), a: R.th.adx }, inv = R.trend === 'bull' ? TX('mx_iBull', o) : R.trend === 'bear' ? TX('mx_iBear', o) : R.trend === 'range' ? TX('mx_iRange', o) : T('rgInvMixed');
      var why = [['ADX (14)', f(R.adx, 1) + (R.adx >= R.th.adx ? ' ≥ ' : ' < ') + R.th.adx], [T('rgSlope'), R.slope > 0 ? T('rgPos') : R.slope < 0 ? T('rgNeg') : '0'],
        [T('rgVolaPct'), R.vol === 'na' ? T('ms_insufficient') : f(R.volaPct, 0) + '%'], [T('rgWidthPct'), R.band === 'na' ? T('ms_insufficient') : f(R.widthPct, 0) + '%'],
        [T('rgVolX'), R.volX ? f(R.volX, 2) + '×' : '—'], ['EMA 50', px(R.e50)], ['EMA 200', R.partial ? T('ms_insufficient') : px(R.e200)], [T('rgAgree'), R.agree + ' / ' + R.of], [T('rgHeld'), f(R.held, 0)]];
      /* past regimes: one thin bar per candle, coloured by that candle's own trend label (no look-ahead) */
      var ser = M.regimeSeries(B, TH).slice(-240), W = ser.length, t0 = B[B.length - W].t, t1 = B[B.length - 1].t, day = P.parseTF(sel).sec >= 86400;
      var strip = '<svg class="pm-rgstrip" viewBox="0 0 ' + W + ' 10" preserveAspectRatio="none" role="img" aria-label="' + esc(T('rgHist')) + '">' + ser.map(function (k, i) { return k ? '<rect x="' + i + '" y="0" width="1.05" height="10" fill="' + CLR[k] + '"><title>' + esc(T('rg_' + k) + ' · ' + A.fmtT(B[B.length - W + i].t, day ? 'date' : 'full')) + '</title></rect>' : ''; }).join('') + '</svg>';
      var rule = ['mx_rTrend', 'mx_rVola', 'mx_rBand', 'mx_rShock'].map(function (k) { return '<li>' + esc(TX(k, { a: R.th.adx, b: R.th.volHi + '%', c: R.th.volLo + '%', d: R.th.sqz + '%', e: R.th.exp + '%', g: R.th.shockAtr, h: R.th.shockVol })) + '</li>'; }).join('');
      rg.innerHTML = '<div class="pm-rgh"><small>' + esc(T('mx_rgT', { tf: iso(A.tfLabel(sel)) })) + '</small><b>' + esc(regimeText(R)) + '</b></div>' +
        '<div class="pm-rgsh"><small>' + esc(T('rgHist')) + '</small>' + strip + '<small class="pm-tmxax" dir="ltr"><span>' + esc(A.fmtT(t0, day ? 'date' : 'full')) + '</span><span>' + esc(A.fmtT(t1, day ? 'date' : 'full')) + '</span></small><small class="pm-tmxlg">' + ['bull', 'bear', 'range', 'mixed'].map(function (k) { return '<span><i style="background:' + CLR[k] + '"></i>' + esc(T('rg_' + k)) + '</span>'; }).join('') + '</small></div>' +
        (R.partial ? '<div class="pm-enote">' + esc(T('rgPartial')) + '</div>' : '') + '<div class="pm-cw2">' + esc(inv) + '</div>' +
        '<details class="pm-rgw"><summary>' + esc(T('rgWhy')) + '</summary><div class="pm-co">' + why.map(function (x) { return '<div class="pm-cor"><small>' + esc(x[0]) + '</small><b class="pm-num" dir="ltr">' + esc(x[1]) + '</b></div>'; }).join('') + '</div><ul class="pm-tmxul">' + rule + '</ul><div class="pm-cg pm-rgth"></div></details>';
      var thb = $('.pm-rgth', rg); if (was) $('details', rg).open = true;
      function again() { S.set('ek_pro_rgth', TH); Object.keys(CACHE).forEach(function (k) { var c = CACHE[k]; if (c.B && c.r && !c.r.err) c.r = M.row(c.B, TH); }); PICK.forEach(function (tf) { var tr = $('[data-tf="' + tf + '"]', tw); if (tr && got[tf]) paintRow(tr, tf, got[tf]); }); totals(); regimeCard(B); }
      [['adx', 'mx_thAdx'], ['volHi', 'rgThVh'], ['volLo', 'rgThVl'], ['sqz', 'rgThSq'], ['exp', 'rgThEx'], ['shockAtr', 'rgThAtr'], ['shockVol', 'rgThVol']].forEach(function (x) {
        var w = h('<label class="pm-cf"><span></span><input class="pm-in" inputmode="decimal" dir="ltr"></label>'), inp = $('input', w); $('span', w).textContent = T(x[1]); inp.value = lim(x[0]); inp.setAttribute('data-th', x[0]);
        inp.onchange = function () { var v = num(inp.value); if (v == null || v < 0 || v > 100) { inp.value = lim(x[0]); A.toast(T('mx_thBad')); return; } TH[x[0]] = v; again(); };
        thb.appendChild(w);
      });
      var rb = h('<button type="button" class="pm-btn sm"></button>'); rb.textContent = T('rgThReset'); rb.onclick = function () { TH = {}; again(); }; thb.appendChild(rb);
    }
    function num(s) { s = String(s).replace(/[۰-۹]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(c); }).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/[٫,،]/g, '.').replace(/[٪%×\s]/g, ''); return /^\d{1,3}(\.\d+)?$/.test(s) ? parseFloat(s) : null; }

    function drawOne(fresh) {
      if (PICK.indexOf(sel) < 0) sel = a && a.cfg.sym === sym && PICK.indexOf(a.cfg.tf) >= 0 ? a.cfg.tf : PICK[PICK.length >> 1];
      tw.innerHTML = '<table class="pm-tbl pm-mtft"><thead><tr><th>' + esc(T('mtfTf')) + '</th></tr></thead><tbody></tbody></table>';
      COLS.forEach(function (c) { var th = d.createElement('th'); th.textContent = head(c[1]); if (c[0] === 'ma' || c[0] === 'os') th._tip = T('mx_order'); $('thead tr', tw).appendChild(th); });
      PICK.forEach(function (tf) { var tr = h('<tr data-tf="' + tf + '"><td class="pm-tmxf"><button type="button" class="pm-tmxb" dir="ltr"></button></td><td class="pm-enote" colspan="' + COLS.length + '">…</td></tr>'); var b = $('button', tr); b.textContent = A.tfLabel(tf); b.setAttribute('aria-label', TX('mx_go', { tf: A.tfLabel(tf) })); b._act = function () { toChart(sym, tf); }; $('tbody', tw).appendChild(tr); });
      got = {}; pg.innerHTML = ''; rg.innerHTML = ''; totals(); PICK.forEach(function (tf) { one(sym, tf, fresh); });
    }
    /* ---- the watchlist: markets down, timeframes across, one reading per cell */
    var grid = {}, tds = {};
    function mval(e) { var r = e && e.r; if (!r || r.err) return null; return VIEW.m === 'rate' ? r.rate.rt : VIEW.m === 'lean' ? r.votes : VIEW.m === 'trend' ? d3(r.trend) : VIEW.m === 'rsi' ? r.rsi : { bull: 1, bear: -1 }[r.regime.trend] || 0; }
    function drawList(fresh) {
      watch = P.watchSyms ? P.watchSyms() : []; var cur = a && a.cfg.sym; if (cur && watch.indexOf(cur) < 0) watch = [cur].concat(watch); var L = watch.slice(0, rows); pg.innerHTML = ''; rg.innerHTML = '';
      tw.innerHTML = '<table class="pm-tbl pm-mtft pm-tmxl"><thead><tr><th>' + esc(T('symbol')) + '</th></tr></thead><tbody></tbody></table>';
      PICK.forEach(function (tf) { var th = h('<th><button type="button" class="pm-tmxb" dir="ltr"></button></th>'), b = $('button', th), on = VIEW.s === tf; b.textContent = A.tfLabel(tf) + (on ? (VIEW.d === 1 ? ' ↑' : ' ↓') : ''); th._tip = T('mx_sort'); b._act = function () { if (VIEW.s !== tf) { VIEW.s = tf; VIEW.d = -1; } else if (VIEW.d !== 1) VIEW.d = 1; else VIEW.s = null; keep(); drawList(); }; $('thead tr', tw).appendChild(th); });
      grid = {}; tds = {}; var run = my, left = L.length * PICK.length, tb = $('tbody', tw), trs = {};
      L.forEach(function (s) {
        var tr = h('<tr><td class="pm-tmxf"><button type="button" class="pm-tmxb"><bdi></bdi></button></td></tr>'), b = $('button', tr), u = P.logo ? P.logo(s) : ''; trs[s] = tr; $('bdi', b).textContent = P.pair(s);
        if (u) { var im = d.createElement('img'); im.src = u; im.alt = ''; im.width = im.height = 16; b.insertBefore(im, b.firstChild); }
        b._act = function () { sym = s; VIEW.v = 'one'; keep(); draw(); }; tr.firstChild._tip = T('mx_goOne');
        PICK.forEach(function (tf) {
          var td = h('<td class="pm-enote">…</td>'); tr.appendChild(td); tds[s + '|' + tf] = td;
          item(s, tf, fresh).then(function (e) { if (run !== my || !box.isConnected || !td.isConnected && !tr.isConnected) return; grid[s + '|' + tf] = e; put(td, s, tf, e); left--; sum.textContent = left ? T('mx_reading', { a: A.loc(L.length * PICK.length - left), n: A.loc(L.length * PICK.length) }) : ''; stamp(); if (!left) sort(); });
        });
        tb.appendChild(tr);
      });
      put = function (td, s, tf, e) {
        td.className = ''; if (e.r.err) { td.className = 'pm-mu'; td.textContent = e.r.err === 'data' ? '⟳' : '—'; td._tip = errText(e.r.err, tf); td._go = null; if (e.r.err === 'data') { td.innerHTML = '<button type="button" class="pm-tmxb"></button>'; var b = td.firstChild; b.textContent = '⟳'; b.setAttribute('aria-label', T('mx_again')); b._act = function () { td.textContent = '…'; item(s, tf, true).then(function (x) { grid[s + '|' + tf] = x; put(td, s, tf, x); stamp(); }); }; td._tip += '\n' + T('mx_again'); } return; }
        cell(td, VIEW.m, e, s, tf); td._go = TX('mx_goS', { s: P.pair(s), tf: A.tfLabel(tf) });
      };
      function sort() { if (!VIEW.s || PICK.indexOf(VIEW.s) < 0) return; L.slice().sort(function (x, y) { var p = mval(grid[x + '|' + VIEW.s]), q = mval(grid[y + '|' + VIEW.s]); return p == null || q == null ? (p == null ? 1 : 0) - (q == null ? 1 : 0) : (VIEW.d === 1 ? 1 : -1) * (p - q); }).forEach(function (s) { tb.appendChild(trs[s]); }); }
      sum.textContent = T('mx_reading', { a: A.loc(0), n: A.loc(left) });
      if (watch.length > rows) { var mb = h('<button type="button" class="pm-btn sm"></button>'); mb.textContent = T('mx_more', { n: A.loc(watch.length - rows) }); mb.onclick = function () { rows += 10; drawList(); }; pg.appendChild(mb); }
    }
    function load(fresh) { my++; hide(); if (VIEW.v === 'list') drawList(fresh); else drawOne(fresh); }
    function draw() {
      var li = VIEW.v === 'list'; box.classList.toggle('list', li); $$('[data-v]', box).forEach(function (b) { var on = b.getAttribute('data-v') === VIEW.v; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      sb.hidden = li; ms.hidden = !li; at.textContent = ''; title(); chips(); load(false);
    }
    var m = A.modal(T('mtfTitle'), box, { wide: true, nofocus: true, onclose: function () { clearInterval(timer); } }); $('.pm-mbox', m).classList.add('pm-tmxbox'); draw();
    /* a candle that closes while the matrix is open brings its own row up to date */
    timer = setInterval(function () {
      if (!box.isConnected) { clearInterval(timer); return; } if (d.hidden || !tip.hidden) return; var now = Date.now();
      if (VIEW.v === 'one') PICK.forEach(function (tf) { var e = got[tf]; if (e && !e.p && !(e.r && e.r.err) && now > e.until) one(sym, tf); });
      else { var old = Object.keys(grid).filter(function (k) { var e = grid[k]; return !e.p && !(e.r && e.r.err) && now > e.until; }); var run = my; old.forEach(function (k) { var q = k.split('|'); item(q[0], q[1]).then(function (e) { if (run !== my || !tds[k]) return; grid[k] = e; put(tds[k], q[0], q[1], e); stamp(); }); }); }
    }, 5000);
  };
  P._mtf = { cache: CACHE, read: read };
})();
