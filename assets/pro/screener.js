/* Author: Omid Dabbaghchi Mokri */
/* entekhab.net — /market/ screener, laid out and working like TradingView's: every market of the site, column sets (Overview,
   Performance, Oscillators, Trend-following, Custom) with a column picker, filter pills with operators, another column or a
   crossing on the right-hand side, ready-made and saved screens, the timeframe of the technicals, sorting on every column,
   selecting rows, CSV, a refresh that says when it happened.
     prices       crypto: Binance's 24-hour figures (a rolling day, one table for every row); where Binance does not answer,
                  Bybit's, then OKX's, then the site's own file, always named. The other markets: the page's own list prices.
     technicals   worked out here from each market's candles with TradingView's published rules (help center: «What do the ratings
                  in the Screener mean?», «How is Performance calculated…», «How do we calculate Relative Volume…»).
     weak network the candles are kept in this browser (IndexedDB «ek-scr») and afterwards only the new ones are asked for. The rows
                  on screen are read first; all the others only when a filter or the sort needs them, the busiest first.
   A row whose figure is not read yet is never sorted or left out in silence: the line above the table counts them. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app, H = P && P._wlh; if (!A || !H) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, ic = A.ic, S = P.store;

  /* ================================================================ indicators, on candles oldest → newest (the last may be open) */
  function arr(n) { return new Array(n).fill(null); }
  function sma(a, n) { var o = arr(a.length), s = 0; for (var i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
  function ema(a, n) { var o = arr(a.length), k = 2 / (n + 1), v = null, s = 0; for (var i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) { v = s / n; o[i] = v; } continue; } v = a[i] * k + v * (1 - k); o[i] = v; } return o; }
  function wma(a, n) { var o = arr(a.length), w = n * (n + 1) / 2; for (var i = n - 1; i < a.length; i++) { var s = 0; for (var j = 0; j < n; j++) s += a[i - j] * (n - j); o[i] = s / w; } return o; }
  function rma(a, n) { var o = arr(a.length), v = null, s = 0; for (var i = 0; i < a.length; i++) { if (i < n) { s += a[i]; if (i === n - 1) { v = s / n; o[i] = v; } continue; } v = (v * (n - 1) + a[i]) / n; o[i] = v; } return o; }
  /* fn over a series that starts with empty places: the empty places stay in front */
  function on(a, fn) { var k = 0; while (k < a.length && a[k] == null) k++; return arr(k).concat(fn(a.slice(k))); }
  function hiN(a, i, n) { if (i < n - 1) return null; var m = -Infinity; for (var j = i - n + 1; j <= i; j++) { if (a[j] == null) return null; if (a[j] > m) m = a[j]; } return m; }
  function loN(a, i, n) { if (i < n - 1) return null; var m = Infinity; for (var j = i - n + 1; j <= i; j++) { if (a[j] == null) return null; if (a[j] < m) m = a[j]; } return m; }
  function rsiS(c, n) {
    var g = [], l = []; for (var i = 1; i < c.length; i++) { var d = c[i] - c[i - 1]; g.push(d > 0 ? d : 0); l.push(d < 0 ? -d : 0); }
    var ag = rma(g, n), al = rma(l, n), o = [null];
    for (i = 0; i < ag.length; i++) o.push(ag[i] == null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + ag[i] / al[i]));
    return o;
  }
  /* where x sits between the lowest and the highest of the last n, 0…100 */
  function stochS(x, hh, ll, n) { return x.map(function (v, i) { var H0 = hiN(hh, i, n), L0 = loN(ll, i, n); return v == null || H0 == null || H0 === L0 ? null : (v - L0) / (H0 - L0) * 100; }); }
  function gaps(a) { var z = null; return a.map(function (v) { if (v == null) return z; z = v; return v; }); }     /* a flat stretch has no stochastic: the one before stands */
  function at(a, k) { var v = a[a.length - 1 - (k || 0)]; return v == null || !isFinite(v) ? null : v; }
  function sgn(b, s) { return b ? 1 : s ? -1 : 0; }
  function avg(a) { return a.length ? a.reduce(function (s, q) { return s + q; }, 0) / a.length : null; }

  /* the technical columns of one timeframe. x: values now, x.pv: the same one candle earlier (for «crosses») */
  function tech(B) {
    var n = B.length, x = { pv: {} }, pv = x.pv, i; if (n < 2) return x;
    var c = B.map(function (b) { return b.c; }), hh = B.map(function (b) { return b.h; }), ll = B.map(function (b) { return b.l; }), v = B.map(function (b) { return b.v || 0; });
    var px = c[n - 1], p1 = c[n - 2]; pv.c = p1;
    function set(k, s, pct) { var a = at(s), b = at(s, 1); x[k] = a == null ? null : pct ? a / px * 100 : a; pv[k] = b == null ? null : pct ? b / p1 * 100 : b; return s; }
    var tr = [hh[0] - ll[0]]; for (i = 1; i < n; i++) tr.push(Math.max(hh[i] - ll[i], Math.abs(hh[i] - c[i - 1]), Math.abs(ll[i] - c[i - 1])));
    set('atr', rma(tr, 14), 1);
    /* oscillators */
    var rs = set('rsi', rsiS(c, 14));
    var kk = set('stk', on(gaps(stochS(c, hh, ll, 14)), function (q) { return sma(q, 3); })), dd = set('std', on(kk, function (q) { return sma(q, 3); }));
    var sk = set('srk', on(gaps(stochS(rs, rs, rs, 14)), function (q) { return sma(q, 3); })), sd = set('srd', on(sk, function (q) { return sma(q, 3); }));
    var tp = B.map(function (b) { return (b.h + b.l + b.c) / 3; }), tps = sma(tp, 20);
    var cci = tp.map(function (q, j) { if (tps[j] == null || j < n - 3) return null; var md = 0; for (var k = j - 19; k <= j; k++) md += Math.abs(tp[k] - tps[j]); md /= 20; return md ? (q - tps[j]) / (0.015 * md) : 0; }); set('cci', cci);
    var pdm = [], ndm = []; for (i = 1; i < n; i++) { var up = hh[i] - hh[i - 1], dn = ll[i - 1] - ll[i]; pdm.push(up > dn && up > 0 ? up : 0); ndm.push(dn > up && dn > 0 ? dn : 0); }
    var t14 = rma(tr.slice(1), 14), p14 = rma(pdm, 14), n14 = rma(ndm, 14), pdi = t14.map(function (q, j) { return q ? 100 * p14[j] / q : q == null ? null : 0; }), ndi = t14.map(function (q, j) { return q ? 100 * n14[j] / q : q == null ? null : 0; });
    set('pdi', pdi); set('ndi', ndi);
    var adx = set('adx', on(pdi.map(function (q, j) { return q == null ? null : q + ndi[j] === 0 ? 0 : 100 * Math.abs(q - ndi[j]) / (q + ndi[j]); }), function (q) { return rma(q, 14); }));
    var hl2 = B.map(function (b) { return (b.h + b.l) / 2; }), s5 = sma(hl2, 5), s34 = sma(hl2, 34), ao = set('ao', hl2.map(function (q, j) { return s34[j] == null ? null : s5[j] - s34[j]; }), 1);
    x.mom = n > 10 && c[n - 11] > 0 ? (px / c[n - 11] - 1) * 100 : null; pv.mom = n > 11 && c[n - 12] > 0 ? (p1 / c[n - 12] - 1) * 100 : null;
    var e12 = ema(c, 12), e26 = ema(c, 26), mc = set('macd', c.map(function (q, j) { return e26[j] == null ? null : e12[j] - e26[j]; }), 1), sg = set('macs', on(mc, function (q) { return ema(q, 9); }), 1);
    var wr = set('wr', stochS(c, hh, ll, 14).map(function (q) { return q == null ? null : q - 100; }));
    var bp = [0], tt = [0]; for (i = 1; i < n; i++) { var lo = Math.min(ll[i], c[i - 1]), hi = Math.max(hh[i], c[i - 1]); bp.push(c[i] - lo); tt.push(hi - lo); }
    var uo = c.map(function (q, j) { if (j < 28 || j < n - 3) return null; var s = function (m) { var a = 0, b = 0; for (var k = j - m + 1; k <= j; k++) { a += bp[k]; b += tt[k]; } return b ? a / b : 0; }; return 100 * (4 * s(7) + 2 * s(14) + s(28)) / 7; }); set('uo', uo);
    var e13 = ema(c, 13), bull = hh.map(function (q, j) { return e13[j] == null ? null : q - e13[j]; }), bear = ll.map(function (q, j) { return e13[j] == null ? null : q - e13[j]; });
    set('bbp', bull.map(function (q, j) { return q == null ? null : q + bear[j]; }), 1);
    var vol = v.some(function (q) { return q > 0; });
    var mfi = tp.map(function (q, j) { if (!vol || j < 14 || j < n - 3) return null; var u = 0, w = 0; for (var k = j - 13; k <= j; k++) { if (tp[k] > tp[k - 1]) u += v[k] * tp[k]; else if (tp[k] < tp[k - 1]) w += v[k] * tp[k]; } return u + w === 0 ? null : 100 * u / (u + w); }); set('mfi', mfi);
    /* the volume of this candle against the ten before it, as TradingView's «relative volume» */
    if (vol && n > 11) { var v10 = avg(v.slice(n - 11, n - 1)), w10 = n > 12 ? avg(v.slice(n - 12, n - 2)) : 0; x.rvb = v10 > 0 ? v[n - 1] / v10 : null; pv.rvb = w10 > 0 ? v[n - 2] / w10 : null; }
    /* moving averages */
    var mav = [], e50 = null; [10, 20, 30, 50, 100, 200].forEach(function (L) { set('s' + L, sma(c, L)); var e = set('e' + L, ema(c, L)); if (L === 50) e50 = at(e); mav.push(x['s' + L], x['e' + L]); });
    var vwma = function (z) { var a = 0, b = 0; if (n - z < 20) return null; for (var k = n - z - 20; k < n - z; k++) { a += c[k] * v[k]; b += v[k]; } return b ? a / b : null; };
    x.vwma = vwma(0); pv.vwma = vwma(1);
    var w4 = wma(c, 4), w9 = wma(c, 9); set('hma', on(c.map(function (q, j) { return w9[j] == null ? null : 2 * w4[j] - w9[j]; }), function (q) { return wma(q, 3); })); mav.push(x.vwma, x.hma);
    var bb = function (z) { if (n - z < 20) return null; var a = c.slice(n - z - 20, n - z), m = avg(a), sd2 = Math.sqrt(avg(a.map(function (q) { return (q - m) * (q - m); }))); return [m + 2 * sd2, m - 2 * sd2, m]; }, b0 = bb(0), b1 = bb(1);
    if (b0) { x.bbu = b0[0]; x.bbl = b0[1]; x.bbw = b0[2] ? (b0[0] - b0[1]) / b0[2] * 100 : null; } if (b1) { pv.bbu = b1[0]; pv.bbl = b1[1]; pv.bbw = b1[2] ? (b1[0] - b1[1]) / b1[2] * 100 : null; }
    if (x.e200) { x.x50 = (x.e50 / x.e200 - 1) * 100; pv.x50 = pv.e200 ? (pv.e50 / pv.e200 - 1) * 100 : null; }
    /* ---- TradingView's technical rating. Fifteen moving averages: under the price is a buy, above it a sell; Ichimoku (9, 26, 52)
       only when price, conversion, base and the two lines of the cloud stand in order. The cloud under today's candle was
       drawn 26 candles ahead, so it is read 25 candles back. Eleven oscillators, each with its own rule. An indicator that has not
       enough candles has no vote. The rating is the average of the two groups */
    var mv = mav.filter(function (q) { return q != null; }).map(function (q) { return sgn(q < px, q > px); });
    var mid = function (j, m) { var a = hiN(hh, j, m), b = loN(ll, j, m); return a == null ? null : (a + b) / 2; }, q0 = n - 26, l2 = q0 >= 0 ? mid(q0, 52) : null;
    if (l2 != null) { var cv = mid(n - 1, 9), bs = mid(n - 1, 26), l1 = (mid(q0, 9) + mid(q0, 26)) / 2; mv.push(sgn(l1 > l2 && bs > l1 && cv > bs && px > cv, l1 < l2 && bs < l1 && cv < bs && px < cv)); }
    var ov = [], vote = function (need, b, s) { if (need.every(function (q) { return q != null; })) ov.push(sgn(b(), s())); };
    var r0 = at(rs), r1 = at(rs, 1), k0 = at(kk), d0 = at(dd), c0 = at(cci), c1 = at(cci, 1), a0 = at(adx), a1 = at(adx, 1), o0 = at(ao), o1 = at(ao, 1), o2 = at(ao, 2), w0 = at(wr), w1 = at(wr, 1), u0 = at(uo), z0 = at(sk), y0 = at(sd), f0 = at(bull), f1 = at(bull, 1), g0 = at(bear), g1 = at(bear, 1), m0 = at(mc), s0 = at(sg);
    vote([r0, r1], function () { return r0 < 30 && r0 > r1; }, function () { return r0 > 70 && r0 < r1; });
    vote([k0, d0], function () { return k0 < 20 && d0 < 20 && k0 > d0; }, function () { return k0 > 80 && d0 > 80 && k0 < d0; });
    vote([c0, c1], function () { return c0 < -100 && c0 > c1; }, function () { return c0 > 100 && c0 < c1; });
    vote([a0, a1], function () { return x.pdi > x.ndi && a0 > 20 && a0 > a1; }, function () { return x.pdi < x.ndi && a0 > 20 && a0 > a1; });
    vote([o0, o1, o2], function () { return (o1 <= 0 && o0 > 0) || (o0 > 0 && o1 > 0 && o0 > o1 && o2 > o1); }, function () { return (o1 >= 0 && o0 < 0) || (o0 < 0 && o1 < 0 && o0 < o1 && o2 < o1); });
    if (n > 11) { var M0 = px - c[n - 11], M1 = p1 - c[n - 12]; ov.push(sgn(M0 > M1, M0 < M1)); }
    vote([m0, s0], function () { return m0 > s0; }, function () { return m0 < s0; });
    vote([z0, y0, e50], function () { return px < e50 && z0 < 20 && y0 < 20 && z0 > y0; }, function () { return px > e50 && z0 > 80 && y0 > 80 && z0 < y0; });
    vote([w0, w1], function () { return w0 < -80 && w0 > w1; }, function () { return w0 > -20 && w0 < w1; });
    vote([f0, f1, g0, g1, e50], function () { return px > e50 && g0 < 0 && g0 > g1; }, function () { return px < e50 && f0 > 0 && f0 < f1; });
    vote([u0], function () { return u0 > 70; }, function () { return u0 < 30; });
    x.nm = mv.length; x.no = ov.length; x.rtm = avg(mv); x.rto = avg(ov); x.rt = x.rtm == null ? x.rto : x.rto == null ? x.rtm : (x.rtm + x.rto) / 2;
    return x;
  }

  /* what the daily candles alone give: the reference prices of the performance columns (TradingView: the open of the candle
     that was trading N×24 hours ago; since 1 January: the open of the year's first candle), average volumes, the 52 weeks */
  function daily(B, now) {
    var n = B.length, x = {}, i, j; if (!n) return x; now = now || Date.now() / 1000;
    var open = function (days) { var t = now - days * 86400; for (j = n - 1; j > 0; j--) if (B[j].t <= t) return B[j].o; return B[0].t <= t ? B[0].o : null; };
    var y0 = Date.UTC(new Date(now * 1000).getUTCFullYear(), 0, 1) / 1000, ytd = null;
    for (i = n - 1; i >= 0 && B[i].t >= y0 - 43200; i--) ytd = B[i].o;                                  /* half a day: a forex day begins the evening before */
    x.ref = { pw: open(7), pm: open(30), p3: open(90), p6: open(180), py: open(365), pytd: B[0].t < y0 ? ytd : null };
    var z = B[n - 1], done = B.slice(0, n - 1); x.t = z.t; x.o = z.o; x.v = z.v || 0;
    var a10 = done.slice(-10), a30 = done.slice(-30), V = function (b) { return b.v || 0; }, Vq = function (b) { return (b.v || 0) * (b.h + b.l + b.c) / 3; };
    x.b10 = a10.length === 10 ? avg(a10.map(V)) || null : null; x.av = a30.length === 30 ? avg(a30.map(Vq)) || null : null; x.a10 = a10.length === 10 ? avg(a10.map(Vq)) || null : null;
    var swing = function (days) { var r = B.filter(function (b) { return b.t > now - days * 86400 && b.l > 0; }).map(function (b) { return (b.h - b.l) / b.l * 100; }); return r.length ? avg(r) : null; };
    x.vw = swing(7); x.vm = B[0].t <= now - 30 * 86400 ? swing(30) : null;
    var yr = B.filter(function (b) { return b.t > now - 365 * 86400; }); x.h52 = x.l52 = null; if (yr.length) { x.h52 = Math.max.apply(null, yr.map(function (b) { return b.h; })); x.l52 = Math.min.apply(null, yr.map(function (b) { return b.l; })); }
    return x;
  }

  /* ================================================================ the columns */
  /* t: how a value shows and filters. pr price · prc price change · pc percent (coloured) · pn percent (plain) · vo volume, value · nm number ·
        rt rating · tr trend · ct category · rg range bar · ma a line on the price (green when the price is above it)
     s: where it comes from. q the 24-hour table and the live price · d daily candles · t candles of the chosen timeframe · m the site's
        market-value file · site the site's 1-hour readings */
  var F = {
    c: { t: 'pr', s: 'q' }, p24: { t: 'pc', s: 'q' }, p: { t: 'pc', s: 'q' }, ch: { t: 'prc', s: 'q' }, hi: { t: 'pr', s: 'q' }, lo: { t: 'pr', s: 'q' }, r: { t: 'rg', s: 'q' },
    h52: { t: 'pr', s: 'd' }, l52: { t: 'pr', s: 'd' }, fh: { t: 'pc', s: 'd' }, pos52: { t: 'nm', s: 'd' },
    q: { t: 'vo', s: 'q' }, a10: { t: 'vo', s: 'd' }, av: { t: 'vo', s: 'd' }, rv: { t: 'nm', s: 'd' }, rvb: { t: 'nm', s: 't' }, vr: { t: 'pn', s: 'q' }, vw: { t: 'pn', s: 'd' }, vm: { t: 'pn', s: 'd' }, atr: { t: 'pn', s: 't' },
    mc: { t: 'vo', s: 'm' }, rk: { t: 'nm', s: 'm' }, vmc: { t: 'pn', s: 'm' }, cs: { t: 'vo', s: 'm' }, fath: { t: 'pc', s: 'm' }, ct: { t: 'ct', s: 'm' },
    pw: { t: 'pc', s: 'd' }, pm: { t: 'pc', s: 'd' }, p3: { t: 'pc', s: 'd' }, p6: { t: 'pc', s: 'd' }, pytd: { t: 'pc', s: 'd' }, py: { t: 'pc', s: 'd' },
    rt: { t: 'rt', s: 't' }, rtm: { t: 'rt', s: 't' }, rto: { t: 'rt', s: 't' },
    rsi: { t: 'nm', s: 't' }, stk: { t: 'nm', s: 't' }, std: { t: 'nm', s: 't' }, srk: { t: 'nm', s: 't' }, cci: { t: 'nm', s: 't' }, adx: { t: 'nm', s: 't' }, pdi: { t: 'nm', s: 't' }, ndi: { t: 'nm', s: 't' }, ao: { t: 'pc', s: 't' }, mom: { t: 'pc', s: 't' },
    macd: { t: 'pc', s: 't' }, macs: { t: 'pc', s: 't' }, wr: { t: 'nm', s: 't' }, bbp: { t: 'pc', s: 't' }, uo: { t: 'nm', s: 't' }, mfi: { t: 'nm', s: 't' },
    e10: { t: 'ma', s: 't' }, e20: { t: 'ma', s: 't' }, e50: { t: 'ma', s: 't' }, e100: { t: 'ma', s: 't' }, e200: { t: 'ma', s: 't' }, s20: { t: 'ma', s: 't' }, s50: { t: 'ma', s: 't' }, s100: { t: 'ma', s: 't' }, s200: { t: 'ma', s: 't' },
    vwma: { t: 'ma', s: 't' }, hma: { t: 'ma', s: 't' }, bbu: { t: 'ma', s: 't' }, bbl: { t: 'ma', s: 't' }, bbw: { t: 'pn', s: 't' }, d200: { t: 'pc', s: 't' }, x50: { t: 'pc', s: 't' },
    rsih: { t: 'nm', s: 'site' }, tr: { t: 'tr', s: 'site' }
  };
  var GROUPS = [['g_px', ['c', 'p24', 'p', 'ch', 'hi', 'lo', 'r', 'h52', 'l52', 'fh', 'pos52']], ['scx_g_vol', ['q', 'a10', 'av', 'rv', 'rvb', 'vr', 'vw', 'vm', 'atr']], ['scx_g_cap', ['mc', 'rk', 'vmc', 'cs', 'fath', 'ct']], ['g_perf', ['pw', 'pm', 'p3', 'p6', 'pytd', 'py']],
    ['g_rate', ['rt', 'rtm', 'rto']], ['g_osc', ['rsi', 'stk', 'std', 'srk', 'cci', 'adx', 'pdi', 'ndi', 'ao', 'mom', 'macd', 'macs', 'wr', 'bbp', 'uo', 'mfi']], ['g_ma', ['e10', 'e20', 'e50', 'e100', 'e200', 's20', 's50', 's100', 's200', 'vwma', 'hma', 'bbu', 'bbl', 'bbw', 'd200', 'x50']], ['g_site', ['rsih', 'tr']]];
  /* names and explanations that changed since the first screener have keys of their own (w_screener.js) */
  var NEWN = { p: 1, p24: 1, rv: 1, rvb: 1, a10: 1, av: 1, vm: 1, mc: 1, rk: 1, vmc: 1, cs: 1, fath: 1, ct: 1, std: 1, srk: 1, pdi: 1, ndi: 1, bbp: 1, mfi: 1, e10: 1, e100: 1, s20: 1, s100: 1, vwma: 1, hma: 1, bbu: 1, bbl: 1, bbw: 1, ch: 1 };
  var NEWD = Object.assign({ hi: 1, lo: 1, r: 1, vr: 1, q: 1, pw: 1, pm: 1, p3: 1, p6: 1, py: 1, pytd: 1, vw: 1, atr: 1, rt: 1, rtm: 1, rto: 1, rsi: 1, stk: 1, mom: 1, fh: 1 }, NEWN);
  function maDesc(k) { var m = /^([es])(\d+)$/.exec(k); return m ? T(m[1] === 'e' ? 'scx_d_ema' : 'scx_d_sma', { n: A.loc(m[2]) }) : ''; }
  function nm(k) { return k === 's' ? T('sc_s') : T((NEWN[k] ? 'scx_n_' : 'sx_') + k); }
  function ds(k) { return maDesc(k) || T((NEWD[k] ? 'scx_d_' : 'sd_') + k); }
  var TABS = { ov: ['c', 'p24', 'p', 'q', 'rv', 'mc', 'rt', 'rsi', 'pw', 'pm'], pf: ['c', 'p24', 'pw', 'pm', 'p3', 'p6', 'pytd', 'py', 'vw', 'vm'], os: ['c', 'rto', 'rsi', 'stk', 'srk', 'cci', 'adx', 'ao', 'mom', 'macd', 'wr', 'uo'],
    tf: ['c', 'rtm', 'e20', 'e50', 'e200', 's50', 's200', 'd200', 'x50', 'h52', 'fh'], my: ['c', 'p24', 'q', 'rt', 'rsi', 'pw', 'pm', 'fh'] };
  /* the first screener's own sets: whoever never changed one gets the new set */
  var OLD = { ov: 'c,p,q,rv,vr,rt,rsi,pw,tr', pf: 'c,p,pw,pm,p3,p6,pytd,py,vw', os: 'c,rto,rsi,stk,cci,adx,ao,mom,macd,wr,uo', my: 'c,p,q,rt,rsi,pw,pm,fh' };
  var TAB_IDS = ['ov', 'pf', 'os', 'tf', 'my'], RATE = ['sb', 'b', 'n', 's', 'ss'], TREND = ['up', 'range', 'down'], CATS = ['btc', 'l1', 'l2', 'stable', 'defi', 'exch', 'meme', 'rwa', 'ai', 'privacy', 'game', 'infra', 'other'];
  function rateOf(v) { return v == null ? null : v > 0.5 ? 'sb' : v > 0.1 ? 'b' : v >= -0.1 ? 'n' : v >= -0.5 ? 's' : 'ss'; }
  function setOf(k) { var t = F[k].t; return t === 'rt' ? RATE : t === 'tr' ? TREND : t === 'ct' ? CATS : null; }
  function setName(k, v) { return T((F[k].t === 'rt' ? 'rt_' : F[k].t === 'tr' ? 'tr_' : 'scx_c_') + v); }
  /* columns of one kind can be compared with each other */
  var FAM = [['c', 'hi', 'lo', 'h52', 'l52', 'e10', 'e20', 'e50', 'e100', 'e200', 's20', 's50', 's100', 's200', 'vwma', 'hma', 'bbu', 'bbl'], ['macd', 'macs'], ['stk', 'std'], ['pdi', 'ndi'], ['p24', 'p', 'pw', 'pm', 'p3', 'p6', 'pytd', 'py'], ['q', 'a10', 'av']];
  function fam(k) { var f = FAM.filter(function (a) { return a.indexOf(k) >= 0; })[0]; return f ? f.filter(function (x) { return x !== k; }) : []; }
  function hasPrev(k) { return k === 'c' || (F[k] && F[k].s === 't' && ['rt', 'rtm', 'rto', 'd200', 'atr'].indexOf(k) < 0); }
  /* one-tap ranges, as TradingView offers beside a filter */
  var PCQ = [['gt', 0], ['lt', 0], ['gt', 5], ['lt', -5], ['gt', 20], ['lt', -20]], MAQ = [['pa'], ['pb']];
  var QUICK = { c: [['lt', 1], ['bt', 1, 100], ['gt', 100]], p24: PCQ, p: PCQ, pw: PCQ, pm: PCQ, p3: PCQ, p6: PCQ, pytd: PCQ, py: PCQ, q: [['gt', 1e6], ['gt', 1e7], ['gt', 1e8]], rv: [['gt', 1.5], ['gt', 2], ['gt', 3]], rvb: [['gt', 1.5], ['gt', 2], ['gt', 3]],
    vr: [['gt', 5], ['gt', 10]], vw: [['gt', 5], ['gt', 10]], mc: [['gt', 1e10], ['bt', 1e9, 1e10], ['lt', 1e9]], rk: [['le', 10], ['le', 50], ['le', 100]], rsi: [['lt', 30], ['bt', 30, 70], ['gt', 70], ['cu', 30], ['cd', 70]], rsih: [['lt', 30], ['gt', 70]], stk: [['lt', 20], ['gt', 80]], std: [['lt', 20], ['gt', 80]],
    srk: [['lt', 20], ['gt', 80]], mfi: [['lt', 20], ['gt', 80]], cci: [['lt', -100], ['gt', 100]], wr: [['lt', -80], ['gt', -20]], uo: [['lt', 30], ['gt', 70]], adx: [['gt', 25], ['lt', 20]], ao: [['cu', 0], ['cd', 0]], mom: [['gt', 0], ['lt', 0]], fh: [['gt', -5], ['lt', -50]], pos52: [['lt', 5], ['gt', 95]], x50: [['gt', 0], ['lt', 0], ['cu', 0], ['cd', 0]], d200: [['gt', 0], ['lt', 0]], fath: [['gt', -10], ['lt', -80]] };
  /* ready-made screens: filters and a sort. «chg» is the 24-hour change where a market has one, else the day's */
  var PRE = [
    ['all', [], 'q', -1], ['gain', [['chg', 'gt', 0]], 'chg', -1], ['lose', [['chg', 'lt', 0]], 'chg', 1], ['vol', [], 'q', -1], ['volat', [], 'vr', -1],
    ['uvol', [['rv', 'gt', 2]], 'rv', -1], ['ob', [['rsi', 'gt', 70]], 'rsi', -1], ['os', [['rsi', 'lt', 30]], 'rsi', 1], ['sb', [['rt', 'in', ['sb']]], 'rt', -1],
    ['ss', [['rt', 'in', ['ss']]], 'rt', 1], ['h52', [['pos52', 'gt', 95]], 'pos52', -1], ['l52', [['pos52', 'lt', 5]], 'pos52', 1], ['a200', [['e200', 'pa']], 'd200', -1],
    ['b200', [['e200', 'pb']], 'd200', 1], ['gcx', [['x50', 'cu', 0]], 'x50', -1], ['dcx', [['x50', 'cd', 0]], 'x50', 1], ['gold', [['x50', 'gt', 0]], 'x50', -1], ['bw', [], 'pw', -1], ['bm', [], 'pm', -1]
  ];
  function preName(id) { return T((id === 'gcx' || id === 'dcx' ? 'scx_ps_' : 'ps_') + id); }

  /* ================================================================ the markets. no: columns the market has no figure for; tf: its shortest candles */
  var DAY24 = ['p24'], VOL = ['q', 'a10', 'av', 'rv', 'rvb', 'vwma', 'mfi'], CAP = ['mc', 'rk', 'vmc', 'cs', 'fath', 'ct'], SITE = ['rsih', 'tr'], RANGE = ['hi', 'lo', 'r', 'vr'];
  var MK = {
    crypto: { l: 'usdt', tf: 60, no: [] }, perp: { l: 'perp', tf: 60, no: SITE }, xq: { l: 'xq', tf: 60, no: SITE }, loc: { l: 'loc', tf: 60, no: [] }, irt: { l: 'irt', tf: 60, no: [] },
    fx: { l: 'fx2', tf: 3600, no: DAY24.concat(VOL, CAP, SITE) }, com: { l: 'com', tf: 3600, no: DAY24.concat(VOL, CAP, SITE, RANGE) }, gm: { l: 'gm', tf: 86400, no: DAY24.concat(['q', 'a10', 'av'], CAP, SITE, RANGE) }, dom: { l: 'dom', tf: 3600, no: DAY24.concat(VOL, CAP, SITE, RANGE) },
    iran: { l: 'ir', tf: 3600, no: DAY24.concat(VOL, CAP, SITE) }, watch: { l: 'watch', tf: 60, no: [] }
  };
  var TFS = ['1m', '5m', '15m', '30m', '1h', '2h', '4h', '1d', '1w', '1M'];
  function secOf(tf) { var x = P.parseTF(tf); return x ? x.sec : 86400; }

  /* ================================================================ the saved state */
  var SC = S.get('ek_pro_scr2', null); if (!SC || typeof SC !== 'object') SC = {};
  var OPS = /^(gt|ge|lt|le|bt|nb|cu|cd|in|pa|pb)$/;
  function okF(x) { return x && F[x.k] && OPS.test(x.op) && (x.r == null || F[x.r]); }
  function clean() {
    SC.m = MK[SC.m] ? SC.m : 'crypto'; SC.tab = TAB_IDS.indexOf(SC.tab) >= 0 ? SC.tab : 'ov'; SC.tf = TFS.indexOf(SC.tf) >= 0 ? SC.tf : '1d'; SC.ar = [0, 30, 60, 300].indexOf(SC.ar) >= 0 ? SC.ar : 60;
    if (!SC.cols || typeof SC.cols !== 'object') SC.cols = {};
    TAB_IDS.forEach(function (t) {
      var a = Array.isArray(SC.cols[t]) ? SC.cols[t].filter(function (k, i, z) { return F[k] && z.indexOf(k) === i; }) : null;
      SC.cols[t] = a && a.length && !(SC.v !== 3 && a.join() === OLD[t]) ? a : TABS[t].slice();
    });
    SC.v = 3;
    SC.f = Array.isArray(SC.f) ? SC.f.filter(okF) : [];
    SC.k = SC.k === 's' || F[SC.k] ? SC.k : 'q'; SC.d = SC.d === 1 ? 1 : -1;
    SC.scr = typeof SC.scr === 'string' ? SC.scr : 'p:all';
    SC.mine = Array.isArray(SC.mine) ? SC.mine.filter(function (x) { return x && typeof x.n === 'string'; }).slice(0, 60) : [];
  }
  clean();
  function save() { S.set('ek_pro_scr2', SC); }
  function none(k) { return MK[SC.m].no.indexOf(k) >= 0; }                       /* this market has no such figure */
  function tfOf() { return secOf(SC.tf) >= MK[SC.m].tf ? SC.tf : '1d'; }           /* the chosen timeframe, or days where the market has nothing shorter */
  function srcOf(k) { return k === 'p' || k === 'ch' ? (SC.m === 'perp' ? 'd' : 'q') : F[k] ? F[k].s : 'q'; }

  /* ================================================================ the candles, kept in this browser */
  try { localStorage.removeItem('ek_pro_scrtech'); localStorage.removeItem('ek_pro_scrtech2'); } catch (e) { }     /* the old store of finished figures: it also travelled with the account */
  var DB = null, puts = 0, KEEP = 900, N = 1000;
  function db() {
    return DB || (DB = new Promise(function (ok, no) {
      var r = indexedDB.open('ek-scr', 1); r.onupgradeneeded = function () { r.result.createObjectStore('b', { keyPath: 'k' }).createIndex('at', 'at'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = r.onblocked = function () { no(r.error || new Error('blocked')); };
    }));
  }
  function store(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('b', mode), q = fn(t.objectStore('b')); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
  function kept(k) {
    return store('readonly', function (o) { return o.get(k); }).then(function (r) {
      if (!r || !r.a || r.a.length < 6) return null; var b = [], a = r.a; for (var i = 0; i < a.length; i += 6) b.push({ t: a[i], o: a[i + 1], h: a[i + 2], l: a[i + 3], c: a[i + 4], v: a[i + 5] });
      return { b: b, at: r.at, src: r.src };
    }).catch(function () { return null; });
  }
  function keep(k, R) {
    var L = R.b.slice(-N), a = new Float64Array(L.length * 6); L.forEach(function (b, i) { a.set([b.t, b.o, b.h, b.l, b.c, b.v || 0], i * 6); });
    store('readwrite', function (o) { return o.put({ k: k, at: R.at, src: R.src, a: a }); }).then(function () {
      if (++puts % 50) return;
      return store('readonly', function (o) { return o.index('at').getAllKeys(); }).then(function (l) { if (l && l.length > KEEP) return store('readwrite', function (o) { l.slice(0, l.length - KEEP).forEach(function (x) { o.delete(x); }); }); });
    }).catch(function () { });
  }
  function ttl(tf) { return Math.max(6e4, Math.min(18e5, secOf(tf) * 250)) * (P.saver ? 2 : 1); }

  /* ---------------------------------------------------------------- where the candles come from */
  function join(a, b) { if (!a || !a.length) return b; if (!b.length) return a; var t = b[0].t; return a.filter(function (x) { return x.t < t; }).concat(b); }
  function lots(r) { r = (r || []).filter(function (b) { return b && b.t > 0 && b.c > 0 && b.h > 0 && b.l > 0; }); if (!r.length) throw new Error('empty'); return r; }
  var BAD = 0;                                                                   /* Binance failing in a row: ask again whether it answers at all */
  function spot(s, tf, was) {
    var sec = secOf(tf), usdt = P.inst(s).kind === 'usdt', now = Date.now() / 1000, last = was && was.src === 'Binance' ? was.b[was.b.length - 1].t : 0, gap = last ? Math.ceil((now - last) / sec) + 1 : 1e9;
    function binance() {
      return P.ifUp('binance', function () { return gap < N - 50 ? P._klines(s, tf, gap + 1, last * 1000) : P._klines(s, tf, N); })
        .then(function (r) { BAD = 0; return { b: join(gap < N - 50 ? was.b : null, lots(r)).slice(-N), src: 'Binance' }; }, function (e) { if (!(e && e.status) && !/unreachable/.test(e && e.message) && ++BAD >= 4) { BAD = 0; P.forget('binance'); } throw e; });
    }
    function own() { if (!usdt || !P.storeRows) throw new Error('no'); return P.storeRows(s, tf, N).then(function (r) { if (!r.rows.length || r.last < now - 3 * sec) throw new Error('old'); return { b: r.rows.slice(-N), src: 'entekhab' }; }); }
    function other(id, name, okay) {
      var E = P.EX && P.EX[id]; if (!okay || !E || (E.iv && !E.iv[sec])) throw new Error('no');
      return P.ifUp(id, function () {
        return E.get(s, sec, E.max).then(lots).then(function (r) {
          if (id !== 'okx') return r;                                                 /* 300 at a time: two pages more */
          return E.get(s, sec, 300, r[0].t * 1000).then(function (a) { r = join(a, r); return a.length ? E.get(s, sec, 300, r[0].t * 1000).then(function (z) { return join(z, r); }) : r; }).catch(function () { return r; });
        });
      }).then(function (r) { return P._sameCoin(s, r[r.length - 1].c).then(function () { return { b: r, src: name }; }); });
    }
    function bank() { if (!usdt || !P.bankRows || [3600, 14400, 86400, 604800].indexOf(sec) < 0) throw new Error('no'); return P.bankRows(s, sec, N).then(function (r) { var b = lots(r.rows); return P._sameCoin(s, b[b.length - 1].c).then(function () { return { b: b.slice(-N), src: 'Hyperliquid' }; }); }); }
    return binance().catch(function (e) {
      if (e && e.status === 400) throw e;                                          /* Binance answers: it has no such pair */
      return Promise.resolve().then(own).catch(function () { return other('bybit', 'Bybit', usdt); }).catch(function () { return other('okx', 'OKX', sec < 86400); }).catch(bank);      /* OKX's days start at 16:00 UTC: hours only */
    });
  }
  function net(s, tf, was) {
    var k = P.inst(s).kind, now = Date.now(), sec = secOf(tf); if (k === 'usdt' || k === 'xq') return spot(s, tf, was);
    if (k === 'ir') return P.history(s, tf, now - 4 * N * sec * 1000, now).then(function (b) { return { b: lots(b).slice(-N), src: 'tgju' }; });
    /* a market with closed days: enough calendar days for N candles */
    return P.history(s, tf, Math.max(0, now - N * sec * 1000 * (k === 'gm' || k === 'fx2' ? 1.5 : 1)), now).then(function (b) { return { b: lots(b).slice(-N), src: P.inst(s).src }; });
  }
  /* { b, at, src }: from the browser while fresh, else asked for; nothing answers → the kept ones, marked old */
  function candles(s, tf, force) {
    var I = P.inst(s); if (!I) return Promise.reject(new Error('sym'));
    if (I.kind === 'irt' || I.kind === 'fiat') {                                    /* a coin in another currency: the coin's candles × the rate, as its chart */
      var R = P.quoteRate(I.quote), sec = secOf(tf);
      return Promise.all([candles(I.base, tf, force), R.load()]).then(function (r) { return { b: lots(r[0].b.map(function (b) { var q = R.at(b.t + sec / 2); return q ? { t: b.t, o: b.o * q, h: b.h * q, l: b.l * q, c: b.c * q, v: b.v } : null; })), at: r[0].at, src: r[0].src, old: r[0].old }; });
    }
    var k = s + '|' + tf;
    return kept(k).then(function (w) {
      if (w && !force && Date.now() - w.at < ttl(tf)) return w;
      return net(s, tf, w).then(function (R) { R.at = Date.now(); keep(k, R); return R; }, function (e) { if (w) { w.old = 1; return w; } throw e; });
    });
  }

  /* ---------------------------------------------------------------- the reader: TK[timeframe][symbol] = { at, x: technicals, d: daily figures, end, src, n } or { fail } */
  var TK = {}, BUSY = {}, Q = { run: 0, busy: 0, list: [], peak: 0, on: null };
  function rec(s, tf) { return TK[tf] && TK[tf][s]; }
  function minTf(s) { var I = P.inst(s); return I ? (I.daily || (I.grp === 'cidx') ? 86400 : I.kind === 'fx2' ? Math.max(3600, I.minSec || 0) : I.minSec || 60) : 60; }
  function due(s, tf) {
    if (secOf(tf) < minTf(s)) return false;
    var r = rec(s, tf); return !r || Date.now() - r.at > (r.fail || r.old ? 12e4 : ttl(tf));
  }
  function readerOff() { Q.run++; Q.list = []; Q.busy = 0; Q.peak = 0; Q.on = null; BUSY = {}; }
  function pump() {
    var run = Q.run, max = P.saver ? 3 : SC.m === 'iran' || SC.m === 'gm' || SC.m === 'com' ? 3 : 6;
    while (Q.busy < max && Q.list.length && !document.hidden) (function (j) {
      var s = j[0], tf = j[1], k = s + '|' + tf; if (BUSY[k]) return; BUSY[k] = 1; Q.busy++;
      candles(s, tf).then(function (R) {
        var z = R.b[R.b.length - 1], r = { at: R.old ? Date.now() : R.at, x: tech(R.b), end: z.t + secOf(tf), src: R.src, n: R.b.length, old: R.old }; if (tf === '1d') r.d = daily(R.b); (TK[tf] = TK[tf] || {})[s] = r;
      }).catch(function () { var o = rec(s, tf); (TK[tf] = TK[tf] || {})[s] = o && o.x ? Object.assign(o, { at: Date.now(), old: 1 }) : { at: Date.now(), fail: 1 }; })
        .then(function () { if (run !== Q.run) return; delete BUSY[k]; Q.busy--; if (!Q.list.length && !Q.busy) Q.peak = 0; if (Q.on) Q.on(); pump(); });
    })(Q.list.shift());
  }

  /* ================================================================ the 24-hour table: V[symbol] = { c, o, h, l, q (value), b (units), at, src }, one source for every row */
  var V = {}, VS = { at: 0, src: '', busy: null, fail: 0 }, V400 = {}, API = 'https://data-api.binance.vision/api/v3/', FAPI = 'https://fapi.binance.com/fapi/v1/', BYT = 'https://api.bybit.com/v5/market/tickers?category=';
  function near(s, c) { var k = P._keep && P._keep.known(s); if (!k || Date.now() / 1000 - k[5] > 7 * 86400) return true; var r = c / k[0]; return r > 0.4 && r < 2.5; }      /* the same letters can be another coin elsewhere */
  function putV(s, o) { if (o.c > 0 && o.o > 0 && o.h > 0 && o.l > 0) { o.at = o.at || Date.now(); V[s] = o; } }
  function v24(list) {
    var q = encodeURIComponent(JSON.stringify(list.map(P.bsym)));
    return P.getJSON(API + 'ticker/24hr?type=MINI&symbols=' + q, 15000).then(function (a) {
      var by = {}; list.forEach(function (s) { by[P.bsym(s)] = s; });
      (Array.isArray(a) ? a : []).forEach(function (x) { var s = x && by[x.symbol]; if (s) putV(s, { c: +x.lastPrice, o: +x.openPrice, h: +x.highPrice, l: +x.lowPrice, q: +x.quoteVolume, b: +x.volume, src: 'Binance' }); });
    }).catch(function (e) {                                                        /* one dead name makes Binance refuse the whole list: halved until that name is alone */
      if (!e || e.status !== 400) throw e; if (list.length < 2) { V400[list[0]] = Date.now(); return; }
      var m = list.length >> 1; return Promise.all([v24(list.slice(0, m)), v24(list.slice(m))]);
    });
  }
  function bybitV(cat, by) {
    return P.ifUp('bybit', function () { return P.getJSON(BYT + cat, 20000); }).then(function (j) {
      var L = j && j.result && j.result.list, n = 0; (Array.isArray(L) ? L : []).forEach(function (x) { var s = x && by[x.symbol]; if (s && near(s, +x.lastPrice)) { n++; putV(s, { c: +x.lastPrice, o: +x.prevPrice24h, h: +x.highPrice24h, l: +x.lowPrice24h, q: +x.turnover24h, b: +x.volume24h, src: 'Bybit' }); } });
      if (!n) throw new Error('empty'); return 'Bybit';
    });
  }
  function okxV(by) {
    return P.ifUp('okx', function () { return P.getJSON('https://www.okx.com/api/v5/market/tickers?instType=SPOT', 20000); }).then(function (j) {
      var n = 0; (j && Array.isArray(j.data) ? j.data : []).forEach(function (x) { var s = x && by[x.instId]; if (s && near(s, +x.last)) { n++; putV(s, { c: +x.last, o: +x.open24h, h: +x.high24h, l: +x.low24h, q: +x.volCcy24h, b: +x.vol24h, src: 'OKX' }); } });
      if (!n) throw new Error('empty'); return 'OKX';
    });
  }
  function siteV(list) {                                                          /* the site's own file: price, 24-hour change and volume, no high and low */
    return H.siteMarket().then(function (m) { return P.getJSON('/data/market.json?v=' + Math.floor(Date.now() / 3e5)).then(function (j) { var t = Date.parse(j.updated_at) || Date.now(), n = 0; list.forEach(function (s) { var x = m[s]; if (x && x.price > 0 && x.chg24 != null && !(V[s] && V[s].at > t)) { n++; V[s] = { c: x.price, o: x.price / (1 + x.chg24 / 100), q: x.qvol || x.vol24 || null, at: t, src: 'entekhab' }; } }); if (!n) throw new Error('empty'); return 'entekhab'; }); });
  }
  /* the whole table once; resolves with the name of the source that answered */
  function loadV(list, perp) {
    if (perp) {
      var by = {}; list.forEach(function (s) { by[P.inst(s).base + 'USDT'] = s; });
      return P.ifUp('binancef', function () { return P.getJSON(FAPI + 'ticker/24hr', 20000); }).then(function (a) {
        var n = 0; (Array.isArray(a) ? a : []).forEach(function (x) { var s = x && by[x.symbol]; if (s) { n++; putV(s, { c: +x.lastPrice, o: +x.openPrice, h: +x.highPrice, l: +x.lowPrice, q: +x.quoteVolume, b: +x.volume || (+x.quoteVolume / +x.lastPrice), src: 'Binance' }); } });
        if (!n) throw new Error('empty'); return 'Binance';
      }).catch(function () { return bybitV('linear', by); });
    }
    list = list.filter(function (s) { return !(V400[s] > Date.now() - 36e5); });
    var parts = []; for (var i = 0; i < list.length; i += 100) parts.push(list.slice(i, i + 100));
    return P.ifUp('binance', function () { return Promise.all(parts.map(v24)); }).then(function () { if (!list.some(function (s) { return V[s] && V[s].src === 'Binance'; })) throw new Error('empty'); return 'Binance'; }).catch(function () {
      var b1 = {}, b2 = {}; list.forEach(function (s) { var I = P.inst(s); if (I.kind === 'usdt') b1[P.bsym(s)] = s; b2[I.base + '-' + I.quote] = s; });
      return bybitV('spot', b1).catch(function () { return okxV(b2); }).then(function (n) { return siteV(list.filter(function (s) { return !V[s] || V[s].src !== n; })).then(function () { return n; }, function () { return n; }); }, function () { return siteV(list); });      /* a coin that exchange does not have: the site's own file */
    });
  }

  /* market value, rank, category: the site's own file (scripts: CoinGecko, every hour); a coin is matched by its Binance pair, never by its letters alone */
  var MM = { by: null, t: 0, ask: 0 };
  function loadMM() {
    if (MM.by && Date.now() - MM.ask < 6e5) return Promise.resolve(); MM.ask = Date.now();
    return P.getJSON('/data/mm.json?v=' + Math.floor(Date.now() / 3e5), 15000).then(function (j) { var o = {}; (j && j.c || []).forEach(function (x) { if (x && x.bn && x.bn === x.s + 'USDT') o[x.s] = x; }); MM.by = o; MM.t = Date.parse(j.t) || 0; }).catch(function () { MM.ask = 0; });
  }
  function coinOf(I) { return I.kind === 'perp' ? (I.trad ? null : P._perpCoin ? P._perpCoin(I.base) : I.base) : I.kind === 'usdt' || I.kind === 'xq' || I.kind === 'irt' || I.kind === 'fiat' ? I.base : null; }

  /* ================================================================ a row */
  var INST = {}; function inst(s) { return INST[s] || (INST[s] = P.inst(s)); }
  function row(s, site) {
    var I = inst(s), k = I ? I.kind : '', loc = k === 'irt' || k === 'fiat', t = P.tickers.d[s] || (P.locTicker && P.locTicker(s)) || null, v = V[loc ? I.base : s] || null, o = { s: s, I: I }, e, d, f, R;
    if (v && loc) { R = P.quoteRate(I.quote); var n = Date.now() / 1000, r1 = R.at(n), r0 = R.at(n - 86400); v = r1 && r0 ? { c: v.c * r1, o: v.o * r0, h: v.h * r1, l: v.l * r1, q: v.q * r1, b: v.b, at: v.at, src: v.src } : null; }
    if (v && Date.now() - v.at > 36e5 && t && !t.kept && t.at > v.at) v = null;                /* an hour old: not a figure of the last 24 hours any more */
    var live = v && (!t || t.kept || v.at > (t.at || 0)) ? { c: v.c, t: v.at, src: v.src } : t;
    o.tk = live; o.c = live && live.c > 0 ? live.c : null;
    var day = P.tickers.d[s] ? t : null, op = null;                                             /* the open of the day: from the page's list prices; for a perpetual from its own daily candle */
    e = rec(s, '1d'); d = e && e.d; f = rec(s, tfOf()); f = f && f.x;
    if (k === 'perp') op = d && d.t > Date.now() / 1000 - 86400 ? d.o : null;
    else if (day && day.o > 0 && !(day.src === 'bybit' && day.fall) && !(day.kept && day.t < Date.now() - Date.now() % 864e5 && (k === 'usdt' || k === 'xq'))) op = day.o; else if (loc && t && t.o > 0) op = t.o;
    o.p = o.c && op ? (o.c / op - 1) * 100 : null; o.ch = o.c && op ? o.c - op : null;
    if (v) { o.p24 = v.o > 0 && o.c ? (o.c / v.o - 1) * 100 : null; o.q = v.q > 0 ? v.q : null; o.hi = v.h > 0 ? Math.max(v.h, o.c) : null; o.lo = v.l > 0 ? Math.min(v.l, o.c) : null; }
    else if (t && t.h > t.l && k !== 'gm' && k !== 'usdt' && k !== 'xq' && k !== 'perp' && !(I && I.daily)) { o.hi = t.h; o.lo = t.l; }
    if (o.hi > o.lo && o.c) { o.r = Math.max(0, Math.min(1, (o.c - o.lo) / (o.hi - o.lo))); o.vr = (o.hi - o.lo) / o.lo * 100; }
    var co = I && coinOf(I), m = co && site && site[co], x = co && MM.by && MM.by[co];
    if (m) { o.rsih = m.rsi != null ? m.rsi : null; o.tr = m.trend || null; }
    if (x) { o.nm = x.n; o.mc = x.mc > 0 ? x.mc : null; o.rk = x.r > 0 ? x.r : null; o.vmc = x.mc > 0 && x.v > 0 ? x.v / x.mc * 100 : null; o.cs = x.cs > 0 ? x.cs : null; o.fath = x.ath > 0 && x.p > 0 ? (x.p / x.ath - 1) * 100 : null; o.ct = CATS.indexOf(x.sec) >= 0 ? x.sec : null; }
    if (d) {
      Object.keys(d.ref || {}).forEach(function (q) { o[q] = o.c && d.ref[q] > 0 ? (o.c / d.ref[q] - 1) * 100 : null; });
      o.a10 = d.a10; o.av = d.av; o.vw = d.vw; o.vm = d.vm;
      if (k === 'gm') o.rv = d.v > 0 && d.b10 > 0 ? d.v / d.b10 : null; else o.rv = v && v.b > 0 && d.b10 > 0 ? v.b / d.b10 : null;      /* units ÷ units: no price in it */
      o.h52 = d.h52 && o.c ? Math.max(d.h52, o.c) : d.h52; o.l52 = d.l52 && o.c ? Math.min(d.l52, o.c) : d.l52;
      o.fh = o.c && o.h52 ? (o.c / o.h52 - 1) * 100 : null; o.pos52 = o.c && o.h52 > o.l52 ? (o.c - o.l52) / (o.h52 - o.l52) * 100 : null;
    }
    if (f) { Object.keys(F).forEach(function (q) { if (F[q].s === 't') o[q] = f[q] != null && isFinite(f[q]) ? f[q] : null; }); o.pv = f.pv; o.d200 = o.c && f.e200 ? (o.c / f.e200 - 1) * 100 : null; }
    return o;
  }
  /* '' the value is there · w not read yet · f could not be read · x there is none */
  function why(o, k) {
    if (k === 's' || o[k] != null) return ''; var s = srcOf(k), tf = s === 'd' ? '1d' : s === 't' ? tfOf() : null;
    if (s === 'm') return MM.by ? 'x' : 'w'; if (!tf) return 'x'; if (secOf(tf) < minTf(o.s)) return 'x';
    var r = rec(o.s, tf); return !r ? 'w' : r.fail ? 'f' : 'x';
  }
  function open(w) { return w === 'w' || w === 'f'; }
  /* 1 fits · 0 does not · null not known yet */
  function pass(o, f) {
    if (none(f.k) || (f.r && none(f.r))) return 1;                                   /* a figure this market does not have filters nothing (its pill says so) */
    var v = o[f.k]; if (v == null) return open(why(o, f.k)) ? null : 0;
    if (f.op === 'pa' || f.op === 'pb') return o.c == null ? 0 : (f.op === 'pa' ? o.c > v : o.c < v) ? 1 : 0;
    if (f.op === 'in') return f.v && f.v.indexOf(F[f.k].t === 'rt' ? rateOf(v) : v) >= 0 ? 1 : 0;
    var a = f.r ? o[f.r] : f.a; if (a == null) return f.r && open(why(o, f.r)) ? null : 0;
    if (f.op === 'cu' || f.op === 'cd') { if (!o.pv) return open(why(o, f.r || 'rsi')) ? null : 0; var v1 = o.pv[f.k], a1 = f.r ? o.pv[f.r] : a; if (v1 == null || a1 == null) return 0; return (f.op === 'cu' ? v1 <= a1 && v > a : v1 >= a1 && v < a) ? 1 : 0; }
    return (f.op === 'gt' ? v > a : f.op === 'ge' ? v >= a : f.op === 'lt' ? v < a : f.op === 'le' ? v <= a : f.op === 'bt' ? v >= Math.min(a, f.b) && v <= Math.max(a, f.b) : v < Math.min(a, f.b) || v > Math.max(a, f.b)) ? 1 : 0;
  }
  function sortRows(rows, k, d) {
    var W = { up: 2, range: 1, down: 0 };
    rows.forEach(function (o, i) { o.i = i; });
    return rows.sort(function (a, b) {
      if (k === 's') return d * (a.s < b.s ? -1 : a.s > b.s ? 1 : 0); if (!k) return a.i - b.i;
      var va = k === 'tr' ? W[a.tr] : k === 'ct' ? CATS.indexOf(a.ct) : a[k], vb = k === 'tr' ? W[b.tr] : k === 'ct' ? CATS.indexOf(b.ct) : b[k], na = va == null || !isFinite(va), nb = vb == null || !isFinite(vb);
      if (na || nb) return na === nb ? a.i - b.i : na ? 1 : -1;                         /* no figure: always at the end, whichever way it is sorted */
      return d * (va - vb) || (b.q || 0) - (a.q || 0) || a.i - b.i;
    });
  }
  P._tech = tech;
  P._scr2 = { tech: tech, daily: daily, row: function (s) { return row(s, {}); }, pass: pass, rateOf: rateOf, F: F, PRE: PRE, TABS: TABS, state: function () { return SC; }, TK: TK, V: V, Q: Q, candles: candles, due: due, num: function (x) { return num(x); } };      /* for the tests */

  /* ================================================================ numbers, in and out */
  /* what people type: Persian and Arabic digits, 1.5M, 1,000, ۳٫۵ */
  function num(x) {
    var s = String(x == null ? '' : x).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/٫/g, '.').replace(/[٬،,\s%٪\u200c\u200e\u200f\u2066-\u2069]/g, '').replace(/[−–]/g, '-').toUpperCase();
    var m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?)([KMBT])?$/.exec(s); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2]] || 1) : NaN;
  }
  function short(v) { var a = Math.abs(v), u = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e5 ? [1e3, 'K'] : [1, '']; return String(+(v / u[0]).toPrecision(6)) + u[1]; }
  function n2(v, d) { if (Math.abs(v) < Math.pow(10, -d) / 2) v = 0; return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function bdi(txt, cls, title) { return '<bdi dir="ltr"' + (cls ? ' class="' + cls + '"' : '') + (title ? ' title="' + esc(title) + '"' : '') + '>' + txt + '</bdi>'; }
  function px(o, v) { var u = o.I && o.I.unit; return H.fmtP(o.s, v) + (u === '%' ? '%' : u === 'B$' ? 'B' : ''); }       /* dominance in percent, market value in billions of dollars */
  function ud(v) { return v > 0 ? 'up' : v < 0 ? 'dn' : ''; }
  function big(v) { return v >= 1e12 ? (v / 1e12).toFixed(2) + 'T' : P.fmtV(v); }
  function when(ms) { try { return new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } }
  function cell(k, o) {
    var v = o[k], t = F[k].t, w = v == null ? why(o, k) : '';
    if (w === 'w') return '<i class="pm-scx-w" title="' + esc(T('scx_wait')) + '"></i>'; if (w === 'f') return bdi('—', 'pm-mu', T('scx_failed')); if (v == null) return bdi('—', 'pm-mu', T('scx_none'));
    if (t === 'rg') return '<i class="pm-rg"><b style="left:' + (v * 100).toFixed(1) + '%"></b></i>';
    if (t === 'tr') return '<span class="pm-sxtr ' + esc(v) + '">' + esc(setName(k, v)) + '</span>';
    if (t === 'ct') return '<span class="pm-scx-ct">' + esc(setName(k, v)) + '</span>';
    var r = srcOf(k) === 'd' ? rec(o.s, '1d') : srcOf(k) === 't' ? rec(o.s, tfOf()) : null, old = r && (r.old || (Date.now() / 1000 > r.end + 2 * (r.end - 0 > 0 ? secOf(srcOf(k) === 'd' ? '1d' : tfOf()) : 0) && o.I && /^(usdt|xq|perp|irt|fiat)$/.test(o.I.kind))), ti = old ? T('scx_until', { t: when(r.end * 1000) }) : '', ex = old ? ' old' : '';
    if (t === 'rt') { var q = rateOf(v); return '<span class="pm-sxrt ' + q + ex + '" title="' + esc(ti || T('scx_votes', { v: n2(v, 2), m: r && r.x ? r.x.nm : '', o: r && r.x ? r.x.no : '' })) + '">' + esc(T('rt_' + q)) + '</span>'; }
    if (t === 'pc') return bdi((v > 0 ? '+' : '') + n2(v, 2) + '%', ud(+v.toFixed(2)) + ex, ti);
    if (t === 'pn') return bdi(n2(v, 2) + '%', ex, ti);
    if (t === 'vo') return bdi(big(v), ex, ti || n2(v, 0));
    if (t === 'pr') { var ag = k === 'c' && P.pxAge ? P.pxAge(o.tk) : ''; return bdi(px(o, v), ex, ti) + (ag ? '<small class="pm-old" dir="auto" title="' + esc(P.pxWhen(o.tk)) + '">' + esc(ag) + '</small>' : ''); }
    if (t === 'prc') return bdi((v > 0 ? '+' : '') + H.fmtP(o.s, v), ud(v));
    if (t === 'ma') return bdi(px(o, v), (o.c > v ? 'up' : o.c < v ? 'dn' : '') + ex, ti);
    var cls = '';
    if (k === 'rsi' || k === 'rsih') cls = v < 30 ? 'up' : v > 70 ? 'dn' : ''; else if (k === 'stk' || k === 'std' || k === 'srk' || k === 'mfi') cls = v < 20 ? 'up' : v > 80 ? 'dn' : ''; else if (k === 'cci') cls = v < -100 ? 'up' : v > 100 ? 'dn' : '';
    else if (k === 'wr') cls = v < -80 ? 'up' : v > -20 ? 'dn' : ''; else if (k === 'uo') cls = v > 70 ? 'up' : v < 30 ? 'dn' : ''; else if (k === 'rv' || k === 'rvb') cls = v >= 2 ? 'hot' : '';
    return bdi(k === 'rk' ? '#' + v : n2(v, 2) + (k === 'rv' || k === 'rvb' ? '×' : ''), cls + ex, ti);
  }
  function plain(k, o) {                                                          /* for the CSV */
    var v = o[k]; if (v == null) return ''; var t = F[k].t;
    if (t === 'rt') return T('rt_' + rateOf(v)); if (t === 'tr' || t === 'ct') return setName(k, v); if (t === 'rg') return (v * 100).toFixed(1);
    return isFinite(v) ? String(+v.toPrecision(8)) : '';
  }
  var ISO = function (s) { return '\u2066' + s + '\u2069'; };                       /* a number keeps its own direction inside a sentence */
  function unit(k) { return F[k].t === 'pc' || F[k].t === 'pn' ? '%' : ''; }
  function fdesc(f, shortOnly) {                                                    /* «RSI (14) below 30» */
    var m = nm(f.k), u = unit(f.k), z = function (v) { return ISO(A.loc(short(v)) + u); };
    if (f.op === 'pa' || f.op === 'pb') return shortOnly ? T(f.op === 'pa' ? 'op_pa' : 'op_pb') : T(f.op === 'pa' ? 'sxPa' : 'sxPb', { m: m });
    if (f.op === 'in') return m + ': ' + (f.v || []).map(function (x) { return setName(f.k, x); }).join(T('scx_and'));
    return T((shortOnly ? 'scx_o_' : 'scx_f_') + f.op, { m: m, a: f.r ? nm(f.r) : z(f.a), b: f.b != null ? z(f.b) : '' });
  }

  /* ================================================================ the window */
  var LAST = null;                                                                 /* where the table was when it was closed */
  P.screener = function () {
    var Qc = H.curQ(), LOC = H.isLocalQ(Qc), IRC = H.irCtx(), LISTS = null, site = {}, ALL = [], ORD = [], SEL = {}, only = false, cur = -1, open1 = true, down = false, timer = null, lastTick = 0, dayAt = 0, unknown = 0, nopx = 0, since = Date.now(), HAS = {}, LISTED = {};
    if ((SC.m === 'loc' && !LOC) || ((SC.m === 'iran' || SC.m === 'irt') && !IRC)) SC.m = 'crypto';
    var f = h('<div class="pm-sx pm-scx"><div class="pm-sxtop"><button type="button" class="pm-btn pm-sxscr" data-a="scr" aria-haspopup="menu"></button><button type="button" class="pm-btn pm-sxscr pm-scx-mk" data-a="mk" aria-haspopup="menu"></button>' +
      '<input class="pm-in pm-sxq" type="search" autocomplete="off" spellcheck="false"><span class="pm-scx-sp"></span><button type="button" class="pm-btn pm-scx-tf" data-a="tf" aria-haspopup="menu"></button><button type="button" class="pm-btn pm-scx-re" data-a="re" aria-haspopup="menu"></button>' +
      '<button type="button" class="pm-ib" data-a="csv"></button><button type="button" class="pm-ib" data-a="save"></button></div>' +
      '<div class="pm-sxtabs" role="tablist"></div><div class="pm-sxfl"></div><div class="pm-scx-st" role="status"></div>' +
      '<div class="pm-sxw" tabindex="0"><table class="pm-sxt"><colgroup></colgroup><thead></thead><tbody></tbody></table></div><div class="pm-scx-bar" hidden></div><p class="pm-note pm-scx-note"></p></div>');
    var q = $('.pm-sxq', f), W = $('.pm-sxw', f), TB = $('tbody', f), RH = 38, ROWS = {}, VIS = [];
    q.placeholder = T('scrSearch'); q.setAttribute('aria-label', T('scrSearch')); W.setAttribute('aria-label', T('sxTitle') + '. ' + T('scx_keys'));
    [['csv', 'down', 'sxCsv'], ['save', 'save', 'sxSave']].forEach(function (x) { var b = $('[data-a="' + x[0] + '"]', f); b.innerHTML = ic(x[1]); b.title = T(x[2]); b.setAttribute('aria-label', T(x[2])); });
    if (LAST && LAST.m === SC.m) q.value = LAST.q;

    /* ---- the list of the chosen market */
    function markets() { return P.markets().then(function (m) { LISTS = m || {}; }, function () { LISTS = LISTS || {}; }); }
    function syms(id) {
      var L = LISTS || {}, a = [], g = function (l, w) { return (l || []).filter(function (s) { var I = P.inst(s); return I && w.indexOf(I.grp) >= 0; }); }; id = id || SC.m;
      if (id === 'watch') a = P.watchSyms ? P.watchSyms() : H.siteList();
      else if (id === 'com') a = (P.metals ? P.metals() : []).concat(g(L.gm, ['commodity']));
      else if (id === 'gm') a = g(L.gm, ['index', 'rate', 'stock']);
      else if (id === 'crypto') a = L.usdt || H.allb() || [];
      else a = L[MK[id].l] || [];
      return a.filter(function (s) { return P.inst(s) && !H.isSec(s); });
    }
    function mkName(id) { return id === 'loc' ? T('scr_loc', { c: P.fx ? P.fx.sq(Qc) : Qc }) : id === 'crypto' ? T('scr_crypto') : id === 'iran' ? T('scr_iran') : id === 'watch' ? T('myList') : T('scx_m_' + id); }

    /* ---- prices */
    function load(byHand) {
      if (VS.busy) return; var m = SC.m, L; since = Date.now();
      VS.busy = (LISTS ? Promise.resolve() : markets()).then(function () {
        L = syms(); var jobs = [], kinds = {}; L.forEach(function (s) { var I = inst(s); (kinds[I.kind] = kinds[I.kind] || []).push(s); });
        var coins = (kinds.usdt || []).concat(kinds.xq || []); (kinds.irt || []).concat(kinds.fiat || []).forEach(function (s) { var b = inst(s).base; if (coins.indexOf(b) < 0) coins.push(b); if (P.quoteRate) jobs.push(P.quoteRate(inst(s).quote).load().catch(function () { })); });
        if (jobs.length > 1) jobs = jobs.slice(0, 1);                                    /* one rate for the whole list */
        if (coins.length) {
          jobs.push(loadV(coins, false).then(function (n) { VS.src = n; VS.at = Date.now(); VS.fail = 0; if (open1) { paint(true); note(); clock(); } }, function () { VS.fail = 1; VS.src = ''; }));
          /* the opens of the day, once a day: the page's list prices carry them */
          var d0 = Math.floor(Date.now() / 864e5); if (dayAt !== d0 || VS.fail) { dayAt = d0; for (var i = 0; i < coins.length; i += 100) jobs.push(P._tkRest(coins.slice(i, i + 100)).catch(function () { })); }
        }
        if (kinds.perp) jobs.push(loadV(kinds.perp, true).then(function (n) { VS.src = n; VS.at = Date.now(); VS.fail = 0; }, function () { VS.fail = 1; }));
        if (L.length <= 140) H.want('screener', L); else look();
        if (!coins.length && !kinds.perp) { VS.at = Date.now(); VS.src = ''; VS.fail = 0; }
        jobs.push(H.siteMarket().then(function (o) { site = o; }), loadMM());
        return Promise.all(jobs);
      }).catch(function () { }).then(function () { VS.busy = null; if (!open1) return; if (m !== SC.m) return load(); if (byHand) A.$$('.pm-scx-re', f).forEach(function (b) { b.classList.remove('spin'); }); paint(true); note(); clock(); plan(); });
    }
    var wantKey = ''; function look() { if (ALL.length <= 140 && syms().length <= 140) return; var l = VIS.slice(0, 40), k = l.join(); if (k !== wantKey) { wantKey = k; H.want('screener', l); } }

    /* ---- what has to be read. A column only shown: the rows on screen. A filter or the sort: every row the other filters let through */
    function tfsOf(keys) { var d = false, t = false, tf = tfOf(), o = []; keys.forEach(function (k) { if (!k || k === 's' || none(k)) return; var s = srcOf(k); if (s === 'd') d = true; if (s === 't') t = true; }); if (d || (t && tf === '1d')) o.push('1d'); if (t && tf !== '1d') o.push(tf); return o; }
    function allKeys() { var a = [sortKey()]; SC.f.forEach(function (x) { if (none(x.k)) return; a.push(x.k); if (x.r) a.push(x.r); if (x.op === 'cu' || x.op === 'cd') a.push('rsi'); }); return a; }
    function plan() {
      if (!open1) return; var L = [], got = {}, a = tfsOf(allKeys()), v = tfsOf(allKeys().concat(SC.cols[SC.tab]));
      function add(s, tfs) { tfs.forEach(function (tf) { var k = s + '|' + tf; if (got[k] || BUSY[k] || !due(s, tf)) return; got[k] = 1; L.push([s, tf]); }); }
      VIS.forEach(function (s) { add(s, v); });
      if (a.length) { var qq = q.value.trim().toUpperCase(), rest = ALL.filter(function (o) { return picked(o, qq) && SC.f.every(function (x) { return pass(o, x) !== 0; }); }).sort(function (x, y) { return (y.q || 0) - (x.q || 0) || x.i - y.i; }); [0, 1].forEach(function (z) { rest.forEach(function (o) { a.forEach(function (tf) { if (z === (rec(o.s, tf) ? 1 : 0)) add(o.s, [tf]); }); }); }); }      /* the ones never read before the ones that only grew old */
      Q.list = L; Q.peak = Math.max(Q.peak, L.length + Q.busy); Q.on = step; pump(); status();
    }
    var pend = 0; function step() { if (!pend) pend = setTimeout(function () { pend = 0; if (!open1) return; if (tfsOf(allKeys()).length) body(); else { fresh(); draw(); } status(); }, 600); }
    function sortKey() { return SC.k === 's' || !none(SC.k) ? SC.k : null; }

    /* ---- the state of the screen (its name, its saved copy) */
    function snap() { return { f: JSON.parse(JSON.stringify(SC.f)), k: SC.k, d: SC.d, tab: SC.tab, cols: SC.cols[SC.tab].slice(), m: SC.m, tf: SC.tf }; }
    function mine() { var i = SC.scr.indexOf('u:') === 0 ? +SC.scr.slice(2) : -1; return SC.mine[i] ? i : -1; }
    function dirty() { var i = mine(); if (i < 0) return false; var u = SC.mine[i], n = snap(); return ['f', 'k', 'd', 'tab', 'cols', 'm', 'tf'].some(function (k) { return u[k] != null && JSON.stringify(u[k]) !== JSON.stringify(n[k]); }); }
    function scrName() { var i = mine(); return i >= 0 ? SC.mine[i].n : SC.scr.indexOf('p:') === 0 ? preName(SC.scr.slice(2)) : T('sxUnsaved'); }
    function touched() { if (mine() < 0) SC.scr = ''; }
    function changed(keepTop) { save(); if (!keepTop) W.scrollTop = 0; paint(); plan(); }

    /* ---- drawing: chrome (names, pills, head), body (which rows, in which order), draw (the rows on screen) */
    function paint(light) { if (!open1) return; if (!light) chrome(); body(); }
    function set(sel, html) { $(sel, f).innerHTML = html; }
    function btn(a, label, icon) { var b = $('[data-a="' + a + '"]', f); b.innerHTML = (icon || '') + '<span></span>' + ic('chev'); $('span', b).textContent = label; return b; }
    function chrome() {
      var b = btn('scr', scrName()); if (dirty()) { var i = h('<i class="pm-scx-dot"></i>'); i.title = T('scx_dirty'); b.insertBefore(i, b.lastChild); }
      btn('mk', mkName(SC.m)); b = btn('tf', T('scx_tf', { tf: ISO(A.tfLabel(tfOf())) })); b.title = T('scx_tfT'); clock();
      set('.pm-sxtabs', TAB_IDS.map(function (t) { return '<button type="button" role="tab" data-tab="' + t + '" class="' + (SC.tab === t ? 'on' : '') + '" aria-selected="' + (SC.tab === t) + '">' + esc(T('sxt_' + t)) + '</button>'; }).join(''));
      /* the pills: the active filters, then the common fields not yet used, then «+ Filter» and «clear» */
      var used = {}; SC.f.forEach(function (x) { used[x.k] = 1; });
      var quick = (SC.m === 'crypto' || SC.m === 'perp' || SC.m === 'loc' || SC.m === 'irt' || SC.m === 'watch' ? ['p24', 'q', 'rv', 'mc', 'rt', 'rsi', 'pw'] : ['c', 'p24', 'p', 'q', 'rt', 'rsi', 'pw', 'pm']).filter(function (k) { return !used[k] && !none(k); });
      set('.pm-sxfl', SC.f.map(function (x, i) { return '<span class="pm-sxpill on' + (none(x.k) ? ' off' : '') + '"' + (none(x.k) ? ' title="' + esc(T('scx_na')) + '"' : '') + '><button type="button" data-fi="' + i + '">' + esc(fdesc(x)) + '</button><button type="button" class="pm-scx-x" data-fx="' + i + '" aria-label="' + esc(T('sxRemove') + ': ' + fdesc(x)) + '">×</button></span>'; }).join('') +
        quick.map(function (k) { return '<button type="button" class="pm-sxpill" data-fk="' + k + '"><span>' + esc(nm(k)) + '</span>' + ic('chev') + '</button>'; }).join('') +
        '<button type="button" class="pm-sxpill add" data-a="addf">+ <span>' + esc(T('sxFilter')) + '</span></button>' + (SC.f.length ? '<button type="button" class="pm-sxpill clr" data-a="clr">' + esc(T('sxClear')) + '</button>' : ''));
      head(); note();
    }
    var WD = { pr: 108, prc: 100, pc: 92, pn: 96, vo: 98, nm: 98, rt: 118, rg: 118, tr: 92, ma: 108, ct: 112 };
    var WX = {}; function cols() { return SC.cols[SC.tab].filter(function (k) { return !none(k); }); }
    function head() {
      var C = cols(), K = sortKey(), fw = innerWidth < 600 ? 146 : none('p24') ? 270 : 218, w = fw + 40;
      set('colgroup', '<col style="width:' + fw + 'px">' + C.map(function (k) { w += WD[F[k].t]; return '<col style="width:' + WD[F[k].t] + 'px">'; }).join('') + '<col style="width:40px">'); $('table', f).style.minWidth = w + 'px';
      var th = function (k) {
        var on = K === k, n = nm(k), tf = k !== 's' && srcOf(k) === 't' ? '<small>' + esc(A.tfLabel(tfOf())) + '</small>' : '';
        return '<th scope="col" class="' + (k === 's' ? 'pm-sxs' : '') + (on ? ' on' : '') + '" aria-sort="' + (on ? (SC.d > 0 ? 'ascending' : 'descending') : 'none') + '"><div class="pm-scx-th"><button type="button" data-k="' + k + '" title="' + esc(k === 's' ? n : n + ': ' + ds(k)) + '"><span dir="auto">' + esc(n.replace(/\((\S+) (\S+)\)$/, '($1\u00a0$2)')) + '</span>' + tf + (on ? '<b aria-hidden="true">' + (SC.d > 0 ? '▲' : '▼') + '</b>' : '') + '</button>' + (k === 's' ? '' : '<button type="button" class="pm-scx-hm" data-hm="' + k + '" aria-label="' + esc(T('scx_hm', { n: n })) + '" aria-haspopup="menu">' + ic('chev') + '</button>') + '</div></th>';
      };
      set('thead', '<tr>' + th('s') + C.map(th).join('') + '<th class="pm-sxadd"><button type="button" class="pm-ib" data-a="cols" title="' + esc(T('sxCols')) + '" aria-label="' + esc(T('sxCols')) + '">' + ic('plus') + '</button></th></tr>');
      TB.innerHTML = ''; ROWS = {};
      /* a name too long for two lines makes its column wider */
      var more = 0, cs = $$('col', f), tbl = $('table', f);
      $$('th [data-k]', f).slice(1).forEach(function (b, i) {
        var s = b.firstChild, k = b.getAttribute('data-k'), x = WX[k], w0 = WD[F[k].t];
        if (x == null) { x = 0; while (x < 90 && (s.offsetHeight > 37 || s.scrollWidth > s.clientWidth + 1 || s.getBoundingClientRect().left < b.parentNode.getBoundingClientRect().left + 16)) { x += 15; cs[i + 1].style.width = w0 + x + 'px'; tbl.style.minWidth = w + more + x + 'px'; } WX[k] = x; } else if (x) cs[i + 1].style.width = w0 + x + 'px';
        more += x;
      });
      tbl.style.minWidth = w + more + 'px';
    }
    function fresh() { var by = {}; VIS.forEach(function (s) { by[s] = 1; }); ORD.forEach(function (o, i) { if (by[o.s]) { var r = row(o.s, site); r.i = o.i; ORD[i] = r; } }); }
    /* the search box and «only these» */
    function picked(o, qq) { return !(only && !SEL[o.s]) && !(qq && o.s.indexOf(qq) < 0 && P.pair(o.s).toUpperCase().indexOf(qq) < 0 && !(o.nm && o.nm.toUpperCase().indexOf(qq) >= 0)); }
    function body() {
      if (down) return; LISTED = {}; ALL = syms().map(function (s, i) { var o = row(s, site); o.i = i; LISTED[s] = 1; return o; }); nopx = ALL.filter(function (o) { return !(o.c > 0); }).length; ALL = ALL.filter(function (o) { return o.c > 0; }); HAS = {}; ALL.forEach(function (o) { HAS[o.s] = 1; });
      var qq = q.value.trim().toUpperCase(); unknown = 0; Q.fail = 0;
      var rows = ALL.filter(function (o) {
        if (!picked(o, qq)) return false;
        var u = false; for (var i = 0; i < SC.f.length; i++) { var r = pass(o, SC.f[i]); if (r === 0) return false; if (r == null) u = true; }
        if (u) { if (SC.f.some(function (x) { return why(o, x.k) === 'f' || (x.r && why(o, x.r) === 'f'); })) Q.fail++; else unknown++; return false; } return true;
      });
      ORD = sortRows(rows, sortKey(), SC.d); draw(); status();
    }
    function draw() {
      var C = cols(), n = ORD.length, hd = $('thead', f).offsetHeight || 40, top = W.scrollTop, a = Math.max(0, Math.floor(top / RH) - 6), z = Math.min(n, Math.ceil((top + W.clientHeight - hd) / RH) + 8), star = H.siteList(), keepR = {}, anchor;
      if (a >= n) a = Math.max(0, n - 30);
      if (!n) {
        ROWS = {}; VIS = []; var wait = unknown > 0 || (!ALL.length && (!LISTS || (syms().length > 0 && (VS.busy || !VS.at || Date.now() - since < 9000)))), bad = !ALL.length && !wait;
        TB.innerHTML = '<tr><td colspan="' + (C.length + 2) + '" class="pm-sxnone"><p>' + esc(wait ? (ALL.length ? T('scx_soon') : T('loading')) : bad ? (SC.m === 'watch' ? T('scx_nowatch') : T('scx_noprice')) : T('noMatch')) + '</p>' + (bad && SC.m !== 'watch' ? '<button type="button" class="pm-btn" data-a="again">' + esc(T('scx_again')) + '</button>' : !wait && SC.f.length ? '<button type="button" class="pm-btn" data-a="clr">' + esc(T('sxClear')) + '</button>' : '') + '</td></tr>'; return;
      }
      if (!TB.firstChild || !TB.firstChild.classList.contains('pm-scx-pad')) { TB.innerHTML = '<tr class="pm-scx-pad"><td colspan="' + (C.length + 2) + '"></td></tr><tr class="pm-scx-pad"><td colspan="' + (C.length + 2) + '"></td></tr>'; ROWS = {}; }
      var t0 = TB.firstChild, t1 = TB.lastChild; t0.style.height = a * RH + 'px'; t1.style.height = Math.max(0, n - z) * RH + 'px'; t0.hidden = !a; t1.hidden = z >= n;
      VIS = []; for (var i = a; i < z; i++) { VIS.push(ORD[i].s); keepR[ORD[i].s] = 1; }
      Object.keys(ROWS).forEach(function (s) { if (!keepR[s]) { ROWS[s].tr.remove(); delete ROWS[s]; } });
      anchor = t0;
      for (i = a; i < z; i++) {
        var o = ORD[i], R = ROWS[o.s]; if (!R) R = ROWS[o.s] = make(o, C.length);
        if (anchor.nextSibling !== R.tr) TB.insertBefore(R.tr, anchor.nextSibling); anchor = R.tr;
        var on = star.indexOf(o.s) >= 0; if (R.on !== on) { R.on = on; R.star.classList.toggle('on', on); R.star.textContent = on ? '★' : '☆'; R.star.setAttribute('aria-pressed', on); }
        var se = !!SEL[o.s]; if (R.se !== se) { R.se = se; R.ck.checked = se; R.tr.classList.toggle('sel', se); R.tr.setAttribute('aria-selected', se); }
        R.tr.classList.toggle('cur', i === cur); if (o.nm && !R.nm) { R.nm = 1; var sm = R.name; sm.textContent = o.nm; sm.title = o.nm; }
        for (var j = 0; j < C.length; j++) { var c = cell(C[j], o); if (R.v[j] !== c) { R.v[j] = c; R.tr.children[j + 1].innerHTML = c; } }
      }
      W.classList.toggle('side', W.scrollLeft !== 0);
    }
    function make(o, n) {
      var tr = h('<table><tbody><tr data-s="' + esc(o.s) + '"><td class="pm-sxs"><div><button type="button" class="pm-ib pm-star" data-star="' + esc(o.s) + '" aria-label="' + esc(T('scx_star', { s: P.pair(o.s) })) + '">☆</button><label class="pm-scx-ck" title="' + esc(T('scx_sel')) + '"><input type="checkbox" tabindex="-1" aria-label="' + esc(T('scx_sel') + ' ' + P.pair(o.s)) + '"><img src="' + esc(P.logo(o.s)) + '" alt="" width="20" height="20"></label><span class="pm-scx-nm"><b title="' + esc(P.pair(o.s)) + '">' + H.label(o.s) + '</b><small dir="auto"></small></span></div></td>' + new Array(n + 1).join('<td></td>') + '<td></td></tr></tbody></table>').querySelector('tr');
      return { tr: tr, v: [], star: $('.pm-star', tr), ck: $('input', tr), name: $('.pm-scx-nm small', tr), on: false, se: false };
    }

    /* ---- the line above the table: how many, how the market stands, and what is not read yet */
    function status() {
      if (!open1) return; var K = none('p24') ? 'p' : 'p24', up = 0, dn = 0, zero = 0, s = sortKey(), wt = 0, fl = 0;
      ORD.forEach(function (o) { var v = o[K]; if (v > 0) up++; else if (v < 0) dn++; else if (v === 0) zero++; if (s && s !== 's' && o[s] == null) { var y = why(o, s); if (y === 'w') wt++; else if (y === 'f') fl++; } });
      fl += Q.fail || 0; var left = Q.list.length + Q.busy, html = '';
      if (ALL.length) {
        html = '<b' + (nopx && !VS.busy ? ' title="' + esc(T('scx_nopx', { n: A.loc(nopx) })) + '"' : '') + '>' + esc(T('scx_count', { n: A.loc(ORD.length), t: A.loc(ALL.length) })) + '</b>';
        if (up + dn) html += '<span class="pm-scx-ud"><span>' + esc(T(K === 'p24' ? 'scx_ud24' : 'scx_udday')) + '</span><i class="up">' + esc(T('scx_up', { n: A.loc(up) })) + '</i><i class="pm-brd"><b style="width:' + (up / (up + dn) * 100).toFixed(1) + '%"></b></i><i class="dn">' + esc(T('scx_dn', { n: A.loc(dn) })) + '</i></span>';
        if (unknown + wt) html += '<span class="pm-scx-wait"><i class="pm-scx-pg"><b style="width:' + (Q.peak ? Math.max(3, 100 - left / Q.peak * 100) : 3).toFixed(0) + '%"></b></i>' + esc(T(unknown ? 'scx_leftF' : 'scx_leftS', { n: A.loc(unknown + wt), c: nm(s || 's') })) + '</span>';
        else if (fl) html += '<span class="pm-scx-wait bad">' + esc(T('scx_bad', { n: A.loc(fl) })) + ' <button type="button" data-a="retry">' + esc(T('scx_again')) + '</button></span>';
      }
      var el = $('.pm-scx-st', f); if (el._h !== html) { el._h = html; el.innerHTML = html; }
    }
    function note() {
      var m = SC.m, coin = !none('p24'), t = T('scx_src_' + (m === 'perp' ? 'perp' : m === 'watch' ? 'watch' : coin ? 'crypto' : m)), e = VS.at && coin && VS.src && VS.src !== 'Binance' ? ' ' + T('scx_alt', { x: VS.src === 'entekhab' ? 'entekhab.net' : VS.src }) : coin && VS.fail ? ' ' + T('scx_down') : '';
      $('.pm-scx-note', f).textContent = (e ? e.slice(1) : t) + ' ' + T('scx_techs', { tf: ISO(A.tfLabel(tfOf())) }); $('.pm-scx-note', f).classList.toggle('warn', !!e);
    }
    function clock() {
      var b = $('[data-a="re"]', f), s = VS.at ? Math.max(0, Math.round((Date.now() - VS.at) / 1000)) : -1; if (!b.firstChild) { b.innerHTML = ic('rst') + '<span></span>'; b.setAttribute('aria-label', T('scx_re')); }
      $('span', b).textContent = s < 0 ? T('loading') : s < 5 ? T('scx_now') : s < 90 ? T('scx_ago_s', { n: A.loc(Math.floor(s / 5) * 5) }) : T('scx_ago_m', { n: A.loc(Math.round(s / 60)) }); b.title = T('scx_reT'); b.classList.toggle('spin', !!VS.busy); b.classList.toggle('late', !!VS.fail);
    }
    function bar() {
      var L = Object.keys(SEL), b = $('.pm-scx-bar', f); b.hidden = !L.length; if (!L.length) { b.innerHTML = ''; if (only) { only = false; body(); } return; }
      b.innerHTML = '<b>' + esc(T('scx_nsel', { n: A.loc(L.length) })) + '</b><button type="button" class="pm-btn" data-b="star">☆ ' + esc(T('scx_addw')) + '</button><button type="button" class="pm-btn' + (only ? ' on' : '') + '" data-b="only" aria-pressed="' + only + '">' + esc(T('scx_only')) + '</button><button type="button" class="pm-btn" data-b="copy">' + ic('copy') + esc(T('scx_copy')) + '</button><button type="button" class="pm-btn" data-b="csv">' + ic('down') + 'CSV</button><button type="button" class="pm-ib" data-b="x" aria-label="' + esc(T('scx_unsel')) + '" title="' + esc(T('scx_unsel')) + '">' + ic('x') + '</button>';
    }

    /* ---- popovers */
    function pop(anchor, box, cls) { return A.menu(anchor, [{ html: box }], { cls: 'pm-scx-pop' + (cls ? ' ' + cls : '') }); }
    function count(nf, idx) { var n = 0, u = 0; ALL.forEach(function (o) { var r = nf ? pass(o, nf) : 1; if (r === 0) return; for (var i = 0; i < SC.f.length; i++) if (i !== idx) { var x = pass(o, SC.f[i]); if (x === 0) return; if (x == null) r = null; } if (r == null) u++; else n++; }); return { n: n, u: u }; }
    function applyF(nf, idx) { A.closeMenu(); if (!nf) { if (idx != null) SC.f.splice(idx, 1); } else if (idx != null) SC.f[idx] = nf; else SC.f.push(nf); touched(); changed(); }
    function filterPop(anchor, k, idx) {
      var was = idx != null ? SC.f[idx] : null, vals = setOf(k), ma = F[k].t === 'ma', rel = fam(k).filter(function (x) { return !none(x); }), quick = QUICK[k] || (ma ? MAQ : []);
      var ops = (ma ? ['pa', 'pb'] : []).concat(['gt', 'ge', 'lt', 'le', 'bt', 'nb'], hasPrev(k) ? ['cu', 'cd'] : []);
      var box = h('<div class="pm-sxfp"><div class="pm-scx-fh"><b></b>' + (srcOf(k) === 't' ? '<small></small>' : '') + '</div><p class="pm-sxfd"></p>' + (vals ? '<div class="pm-sxset"></div>' : (quick.length ? '<div class="pm-scx-qk"></div>' : '') + '<div class="pm-scx-op"><select class="pm-in" data-op></select>' + (rel.length ? '<select class="pm-in" data-rel></select>' : '') + '</div><div class="pm-sxfv"><input class="pm-in" type="text" inputmode="decimal" autocomplete="off" dir="ltr"><input class="pm-in" type="text" inputmode="decimal" autocomplete="off" dir="ltr"></div>') +
        '<p class="pm-scx-n" role="status"></p><div class="pm-row"><button type="button" class="pm-btn pri" data-ok></button>' + (was ? '<button type="button" class="pm-btn" data-rm></button>' : '') + '</div></div>');
      $('.pm-scx-fh b', box).textContent = nm(k); if ($('.pm-scx-fh small', box)) $('.pm-scx-fh small', box).textContent = A.tfLabel(tfOf()); $('.pm-sxfd', box).textContent = ds(k);
      $('[data-ok]', box).textContent = T('sxApply'); var rm = $('[data-rm]', box), sel = $('[data-op]', box), rl = $('[data-rel]', box), ins = $$('.pm-sxfv input', box); if (rm) { rm.textContent = T('sxRemove'); rm.onclick = function () { applyF(null, idx); }; }
      function read() {                                                               /* the filter as it stands, null while it is not complete */
        if (vals) { var v = $$('.pm-sxset input', box).filter(function (i) { return i.checked; }).map(function (i) { return i.value; }); return v.length ? { k: k, op: 'in', v: v } : null; }
        var o = { k: k, op: sel.value }; if (o.op === 'pa' || o.op === 'pb') return o;
        if (rl && rl.value && o.op !== 'bt' && o.op !== 'nb') { o.r = rl.value; return o; }
        var a = num(ins[0].value), b = num(ins[1].value); if (!isFinite(a)) return null; o.a = a; if (o.op === 'bt' || o.op === 'nb') { if (!isFinite(b)) return null; o.b = b; } return o;
      }
      function live() {
        if (!vals) {
          var op = sel.value, two = op === 'bt' || op === 'nb', bare = op === 'pa' || op === 'pb', r = rl && rl.value && !two && !bare; if (rl) rl.hidden = two || bare; ins[0].hidden = bare || !!r; ins[1].hidden = !two; ins[0].placeholder = two ? T('sxFrom') : T('sxValue'); ins[1].placeholder = T('sxTo');
          ins.forEach(function (i) { i.classList.toggle('bad', !!i.value.trim() && !isFinite(num(i.value))); i.setAttribute('aria-label', i.placeholder); });
        }
        var nf = read(), c = nf && count(nf, idx), bad = !vals && ins.some(function (i) { return !i.hidden && i.classList.contains('bad'); });
        $('[data-ok]', box).disabled = !nf && !(vals && was); $('.pm-scx-n', box).textContent = bad ? T('scx_badnum') : !nf ? '' : c.u ? T('scx_hitU', { n: A.loc(c.n), u: A.loc(c.u) }) : T('scx_hit', { n: A.loc(c.n) });
      }
      if (vals) {
        var have = was && was.v ? was.v : []; $('.pm-sxset', box).innerHTML = vals.map(function (v) { return '<label><input type="checkbox" value="' + v + '"' + (have.indexOf(v) >= 0 ? ' checked' : '') + '><span class="' + (F[k].t === 'rt' ? 'pm-sxrt ' + v : F[k].t === 'tr' ? 'pm-sxtr ' + v : '') + '">' + esc(setName(k, v)) + '</span></label>'; }).join('');
        $$('.pm-sxset input', box).forEach(function (i) { i.onchange = live; });
      } else {
        sel.innerHTML = ops.map(function (o) { return '<option value="' + o + '">' + esc(o === 'pa' || o === 'pb' ? T('op_' + o) : T('scx_o_' + o, { a: '', b: '' }).replace(/\s+/g, ' ').trim()) + '</option>'; }).join(''); sel.setAttribute('aria-label', T('scx_op'));
        if (rl) { rl.innerHTML = '<option value="">' + esc(T('scx_anum')) + '</option>' + rel.map(function (x) { return '<option value="' + x + '">' + esc(nm(x)) + '</option>'; }).join(''); rl.setAttribute('aria-label', T('scx_with')); }
        if (was) { sel.value = was.op; if (rl && was.r) rl.value = was.r; if (was.a != null) ins[0].value = short(was.a); if (was.b != null) ins[1].value = short(was.b); }
        if (quick.length) { var qk = $('.pm-scx-qk', box); quick.forEach(function (x) { var nf = { k: k, op: x[0] }, b = h('<button type="button" class="pm-chip"></button>'); if (x[1] != null) nf.a = x[1]; if (x[2] != null) nf.b = x[2]; b.textContent = fdesc(nf, true); if (was && JSON.stringify(was) === JSON.stringify(nf)) b.classList.add('on'); b.onclick = function () { applyF(nf, idx); }; qk.appendChild(b); }); }
        sel.onchange = live; if (rl) rl.onchange = live; ins.forEach(function (i) { i.oninput = live; i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); $('[data-ok]', box).click(); } }; });
      }
      $('[data-ok]', box).onclick = function () { var nf = read(); if (!nf && !vals) return live(); applyF(nf, idx); };
      live(); pop(anchor, box); if (!(P.isMob && P.isMob())) setTimeout(function () { var i = $('.pm-sxfv input:not([hidden]),.pm-sxset input', box); if (i) try { i.focus(); } catch (e) { } }, 30);
    }
    /* the list of columns, with a search: ticks for the column picker, a plain choice for «+ Filter» */
    function picker(anchor, pick, ticks) {
      var box = h('<div class="pm-scx-cp"><input class="pm-in" type="search" autocomplete="off"><div class="pm-scx-cl"></div>' + (ticks ? '<button type="button" class="pm-btn" data-rs></button>' : '') + '</div>'), i = $('input', box), L = $('.pm-scx-cl', box);
      i.placeholder = T('scx_find'); i.setAttribute('aria-label', T('scx_find'));
      L.innerHTML = GROUPS.map(function (g) { var a = g[1].filter(function (k) { return !none(k); }); return a.length ? '<section><h4>' + esc(T(g[0])) + '</h4>' + a.map(function (k) { return '<button type="button" data-ck="' + k + '"' + (ticks ? ' role="checkbox"' : '') + '><i>' + (ticks ? '✓' : '') + '</i><span><b>' + esc(nm(k)) + '</b><small>' + esc(ds(k)) + '</small></span></button>'; }).join('') + '</section>' : ''; }).join('');
      function mark() { if (ticks) $$('[data-ck]', L).forEach(function (b) { var on = SC.cols[SC.tab].indexOf(b.getAttribute('data-ck')) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); }
      i.oninput = function () { var w = i.value.trim().toLowerCase(); $$('section', L).forEach(function (s) { var n = 0; $$('[data-ck]', s).forEach(function (b) { var ok = !w || b.textContent.toLowerCase().indexOf(w) >= 0 || b.getAttribute('data-ck') === w; b.hidden = !ok; if (ok) n++; }); s.hidden = !n; }); };
      L.onclick = function (e) { var b = e.target.closest('[data-ck]'); if (b) { pick(b.getAttribute('data-ck')); mark(); } };
      var rs = $('[data-rs]', box); if (rs) { rs.textContent = T('sxColReset'); rs.onclick = function () { SC.cols[SC.tab] = TABS[SC.tab].slice(); mark(); changed(true); }; }
      mark(); var ar = anchor.getBoundingClientRect(); L.style.maxHeight = Math.max(180, Math.min(430, Math.max(innerHeight - ar.bottom, ar.top) - (ticks ? 128 : 84))) + 'px'; pop(anchor, box, 'wide'); if (!(P.isMob && P.isMob())) setTimeout(function () { try { i.focus(); } catch (e) { } }, 30);
    }
    function colsMenu(anchor) { picker(anchor, function (k) { var a = SC.cols[SC.tab], i = a.indexOf(k); if (i < 0) a.push(k); else if (cols().length > 1) a.splice(i, 1); else { A.toast(T('scx_one')); return; } changed(true); }, true); }
    function headMenu(anchor, k) {
      var a = SC.cols[SC.tab], C = cols(), i = C.indexOf(k), info = h('<div class="pm-scx-in"><b></b><p></p></div>'); $('b', info).textContent = nm(k) + (srcOf(k) === 't' ? ' · ' + A.tfLabel(tfOf()) : ''); $('p', info).textContent = ds(k);
      var sort = function (d) { return function () { SC.k = k; SC.d = d; touched(); changed(); }; }, move = function (d) { return function () { var x = a.indexOf(k), y = a.indexOf(C[i + d]); a.splice(x, 1); a.splice(y, 0, k); changed(true); }; };
      A.menu(anchor, [{ html: info }, { sep: 1 }, { label: T('scx_desc'), on: sortKey() === k && SC.d < 0, act: sort(-1) }, { label: T('scx_asc'), on: sortKey() === k && SC.d > 0, act: sort(1) }, F[k].t === 'rg' ? null : { label: T('scx_filt'), act: function () { var j = SC.f.map(function (x) { return x.k; }).indexOf(k); setTimeout(function () { filterPop($('.pm-sxfl', f), k, j >= 0 ? j : null); }, 0); } }, { sep: 1 },
        { label: T('scx_mvb'), disabled: i <= 0, act: move(-1) }, { label: T('scx_mva'), disabled: i >= C.length - 1, act: move(1) }, { label: T('scx_rmc'), disabled: C.length < 2, act: function () { a.splice(a.indexOf(k), 1); changed(true); } }], { cls: 'pm-scx-pop' });
    }
    function mkMenu(anchor) {
      var ids = [['scx_mg1', ['crypto', 'perp', 'xq'].concat(LOC ? ['loc'] : [], IRC ? ['irt'] : [])], ['scx_mg2', ['fx', 'com', 'gm', 'dom'].concat(IRC ? ['iran'] : [])], ['scx_mg3', ['watch']]], items = [];
      ids.forEach(function (g) { items.push({ head: T(g[0]) }); g[1].forEach(function (id) { var n = LISTS ? syms(id).length : 0; items.push({ label: mkName(id), hint: n ? A.loc(n) : '', on: SC.m === id, act: function () { go(id); } }); }); });
      A.menu(anchor, items, { cls: 'pm-scx-pop pm-scx-mm' });
    }
    function chgKey(id) { return MK[id].no.indexOf('p24') < 0 ? 'p24' : 'p'; }
    function go(id) {
      if (id === SC.m) return; var a = chgKey(SC.m), b = chgKey(id);                       /* «change» goes on as the change this market has */
      if (a !== b) { SC.f.forEach(function (x) { if (x.k === a) x.k = b; }); if (SC.k === a) SC.k = b; }
      SC.m = id; SEL = {}; only = false; cur = -1; readerOff(); wantKey = ''; H.want('screener', []); ALL = []; ORD = []; VIS = []; VS.at = 0; VS.fail = 0; bar(); W.scrollLeft = 0; changed(); load();
    }
    function tfMenu(anchor) {
      A.menu(anchor, [{ head: T('scx_tfH') }].concat(TFS.map(function (tf) { var no = secOf(tf) < MK[SC.m].tf; return { label: A.tfLabel(tf), on: tfOf() === tf, disabled: no, hint: no ? T('scx_tfNo') : '', act: function () { SC.tf = tf; touched(); Q.peak = 0; changed(true); } }; })), { cls: 'pm-scx-pop pm-scx-tm' });
    }
    function reMenu(anchor) {
      A.menu(anchor, [{ label: T('scx_reNow'), icon: 'rst', act: again }, { sep: 1 }, { head: T('scx_auto') }].concat([[0, 'scx_off'], [30, 'scx_e30'], [60, 'scx_e60'], [300, 'scx_e300']].map(function (x) { return { label: T(x[1]), on: SC.ar === x[0], act: function () { SC.ar = x[0]; save(); } }; })), { cls: 'pm-scx-pop' });
    }
    function again() { P.forget('binance'); dayAt = 0; Object.keys(TK).forEach(function (tf) { Object.keys(TK[tf]).forEach(function (s) { if (TK[tf][s].fail || TK[tf][s].old) { if (TK[tf][s].x) TK[tf][s].at = 0; else delete TK[tf][s]; } }); }); load(true); clock(); plan(); }
    function usePreset(p) { var c = chgKey(SC.m), z = function (k) { return k === 'chg' ? c : k; }; SC.f = p[1].map(function (x) { var o = { k: z(x[0]), op: x[1] }; if (x[1] === 'in') o.v = x[2].slice(); else if (x[2] != null) o.a = x[2]; return o; }); SC.k = z(p[2]); SC.d = p[3]; SC.scr = 'p:' + p[0]; q.value = ''; changed(); }
    function useMine(i) {
      var u = SC.mine[i]; if (!u) return; var m = SC.m; SC.f = JSON.parse(JSON.stringify(u.f || [])); SC.k = u.k || 'q'; SC.d = u.d === 1 ? 1 : -1; if (u.tab) SC.tab = u.tab; if (u.tf) SC.tf = u.tf; if (Array.isArray(u.cols) && u.cols.length) SC.cols[SC.tab] = u.cols.slice(); clean(); SC.scr = 'u:' + i; q.value = '';
      var want = u.m && MK[u.m] && !(u.m === 'loc' && !LOC) && !((u.m === 'iran' || u.m === 'irt') && !IRC) ? u.m : m; if (want !== m) { var keepF = JSON.stringify(SC.f), k = SC.k; go(want); SC.f = JSON.parse(keepF); SC.k = k; } changed();
    }
    function nameBox(anchor, title, value, done) {
      var box = h('<form class="pm-sxfp"><div class="pm-scx-fh"><b></b></div><input class="pm-in" maxlength="60"><div class="pm-row"><button type="submit" class="pm-btn pri"></button></div></form>'), i = $('input', box); $('b', box).textContent = title; $('[type=submit]', box).textContent = T('scx_save'); i.value = value || ''; i.placeholder = T('sxName'); i.setAttribute('aria-label', T('sxName'));
      box.onsubmit = function (e) { e.preventDefault(); var v = i.value.trim(); if (!v) { i.focus(); return; } A.closeMenu(); done(v); }; pop(anchor, box); setTimeout(function () { try { i.focus(); i.select(); } catch (e) { } }, 30);
    }
    function saveAs() { nameBox($('[data-a="scr"]', f), T('scx_saveAs'), '', function (n) { var o = snap(); o.n = n; SC.mine.push(o); SC.scr = 'u:' + (SC.mine.length - 1); save(); chrome(); draw(); A.toast(T('sxSaved')); }); }
    function saveCur() { var i = mine(); if (i < 0) return saveAs(); var o = snap(); o.n = SC.mine[i].n; SC.mine[i] = o; save(); chrome(); draw(); A.toast(T('sxSaved')); }
    function scrMenu(anchor) {
      var items = [], ui = mine(), later = function (fn) { return function () { setTimeout(fn, 0); }; };
      items.push({ label: T('sxSave'), icon: 'save', act: later(saveCur) }, { label: T('sxCsv'), icon: 'down', act: function () { csv(ORD); } }); if (ui >= 0) items.push({ label: T('sxSaveAs'), act: later(saveAs) },
        { label: T('sxRename'), icon: 'edit', act: later(function () { nameBox($('[data-a="scr"]', f), T('sxRename'), SC.mine[ui].n, function (n) { SC.mine[ui].n = n; save(); chrome(); draw(); }); }) },
        { label: T('sxDel'), icon: 'trash', act: function () { var was = SC.mine[ui]; SC.mine.splice(ui, 1); SC.scr = ''; save(); chrome(); draw(); A.toast(T('scx_deleted', { n: was.n }), '', { label: T('undo'), act: function () { SC.mine.splice(ui, 0, was); if (SC.scr.indexOf('u:') === 0 && +SC.scr.slice(2) >= ui) SC.scr = 'u:' + (+SC.scr.slice(2) + 1); else if (!SC.scr) SC.scr = 'u:' + ui; save(); if (open1) { chrome(); draw(); } } }); } });
      items.push({ sep: 1 }, { head: T('sxMine') }); if (!SC.mine.length) items.push({ label: T('sxNoMine'), disabled: true });
      SC.mine.forEach(function (u, i) { items.push({ label: u.n, hint: u.m && MK[u.m] ? mkName(u.m) : '', on: i === ui, act: function () { useMine(i); } }); });
      items.push({ sep: 1 }, { head: T('sxPresets') });
      PRE.forEach(function (p) { items.push({ label: preName(p[0]), on: SC.scr === 'p:' + p[0], disabled: p[0] !== 'all' && (none(p[2]) || p[1].some(function (x) { return x[0] !== 'chg' && none(x[0]); })), act: function () { usePreset(p); } }); });
      A.menu(anchor, items, { cls: 'pm-scx-pop' });
    }
    function csv(rows) {
      var C = cols(), miss = 0, lines = [[T('sc_s')].concat(C.map(function (k) { return nm(k) + (srcOf(k) === 't' ? ' ' + tfOf() : '') + (unit(k) ? ' %' : ''); }))];
      rows.forEach(function (o) { if (C.some(function (k) { return o[k] == null && open(why(o, k)); })) miss++; lines.push([P.pair(o.s)].concat(C.map(function (k) { return plain(k, o); }))); });
      A.download('screener-' + SC.m + '-' + new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-') + '.csv', '\ufeff' + lines.map(function (r) { return r.map(function (x) { x = String(x); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(','); }).join('\n'), 'text/csv');
      if (miss) A.toast(T('scx_csvm', { n: A.loc(miss) }), 'long');
    }
    function starAll(L) { var a = H.siteList(), n = 0; L.forEach(function (s) { if (a.indexOf(s) < 0) { a.push(s); n++; } }); H.setSiteList(a); H.redraw(); draw(); A.toast(T('scx_added', { n: A.loc(n) })); }
    function openSym(s) { A.closeModal(); A.applySym(s); }
    var from = -1; function pickRow(s, shift) {
      var i = ORD.map(function (o) { return o.s; }).indexOf(s); if (shift && from >= 0 && i >= 0) for (var j = Math.min(from, i); j <= Math.max(from, i); j++) SEL[ORD[j].s] = 1; else if (SEL[s]) delete SEL[s]; else SEL[s] = 1; from = i; bar(); draw();
    }

    /* ---- hands */
    f.addEventListener('click', function (e) {
      var g = e.target, x, i;
      if ((x = g.closest('[data-star]'))) { var s = x.getAttribute('data-star'); if (P.watchToggle) P.watchToggle(s); if (SC.m === 'watch') body(); else draw(); return; }
      if (g.closest('.pm-scx-ck')) { e.preventDefault(); x = g.closest('tr'); if (x) setTimeout(function () { pickRow(x.getAttribute('data-s'), e.shiftKey); }, 0); return; }
      if ((x = g.closest('[data-hm]'))) { headMenu(x, x.getAttribute('data-hm')); return; }
      if ((x = g.closest('[data-k]'))) { var k = x.getAttribute('data-k'); SC.d = SC.k === k ? -SC.d : k === 's' || k === 'rk' ? 1 : -1; SC.k = k; touched(); changed(); x = $('[data-k="' + k + '"]', f); if (x) x.focus({ preventScroll: true }); return; }
      if ((x = g.closest('[data-a]'))) {
        ({ cols: colsMenu, scr: scrMenu, mk: mkMenu, tf: tfMenu, re: reMenu, csv: function () { csv(ORD); }, save: saveCur, again: again, retry: again, addf: function (a) { picker(a, function (k2) { setTimeout(function () { filterPop($('[data-a="addf"]', f), k2, null); }, 0); }); }, clr: function () { SC.f = []; q.value = ''; touched(); changed(); } })[x.getAttribute('data-a')](x); return;
      }
      if ((x = g.closest('[data-b]'))) {
        var L = Object.keys(SEL), w = x.getAttribute('data-b');
        if (w === 'star') starAll(L); else if (w === 'only') { only = !only; bar(); body(); plan(); } else if (w === 'csv') csv(ALL.filter(function (o) { return SEL[o.s]; })); else if (w === 'x') { SEL = {}; bar(); draw(); }
        else { var txt = L.map(function (s2) { return P.pair(s2, true); }).join(', '); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { A.toast(T('copied')); }, function () { A.toast(txt, 'long'); }); }
        return;
      }
      if ((x = g.closest('[data-fx]'))) { applyF(null, +x.getAttribute('data-fx')); return; }
      if ((x = g.closest('[data-fi]'))) { i = +x.getAttribute('data-fi'); filterPop(x, SC.f[i].k, i); return; }
      if ((x = g.closest('[data-fk]'))) { filterPop(x, x.getAttribute('data-fk'), null); return; }
      if ((x = g.closest('[data-tab]'))) { SC.tab = x.getAttribute('data-tab'); W.scrollLeft = 0; changed(true); return; }
      if ((x = g.closest('tr[data-s]'))) openSym(x.getAttribute('data-s'));
    });
    var raf = 0; W.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (!open1) return; fresh(); draw(); settle(); }); }, { passive: true });
    var settle = A.debounce(function () { if (open1) { look(); plan(); } }, 160);
    W.addEventListener('pointerdown', function () { down = true; }); var upF = function () { down = false; }; window.addEventListener('pointerup', upF, true); window.addEventListener('pointercancel', upF, true);
    W.addEventListener('keydown', function (e) {
      if (e.target !== W || e.ctrlKey || e.metaKey || e.altKey) return; var n = ORD.length, pg = Math.max(1, Math.floor(W.clientHeight / RH) - 2), k = e.key, to = { ArrowDown: cur + 1, ArrowUp: cur < 0 ? 0 : cur - 1, PageDown: cur + pg, PageUp: cur - pg, Home: 0, End: n - 1 }[k]; if (!n) return;
      if (to != null) { e.preventDefault(); cur = Math.max(0, Math.min(n - 1, to)); var y = cur * RH, hd = $('thead', f).offsetHeight; if (y < W.scrollTop) W.scrollTop = y; else if (y + RH > W.scrollTop + W.clientHeight - hd) W.scrollTop = y + RH - W.clientHeight + hd + 2; draw(); settle(); }
      else if (k === 'Enter' && cur >= 0 && ORD[cur]) { e.preventDefault(); openSym(ORD[cur].s); } else if (k === ' ' && cur >= 0 && ORD[cur]) { e.preventDefault(); pickRow(ORD[cur].s, e.shiftKey); }
    });
    /* Escape closes what is open on top of the table first, then the window */
    var esc1 = function (e) { if (e.key !== 'Escape' || !open1) return; if (document.querySelector('#pro .pm-menu')) { e.preventDefault(); e.stopImmediatePropagation(); A.closeMenu(); } else if (q.value && document.activeElement === q) { e.preventDefault(); e.stopImmediatePropagation(); q.value = ''; body(); } };
    window.addEventListener('keydown', esc1, true);
    q.oninput = A.debounce(function () { cur = -1; W.scrollTop = 0; body(); plan(); }, 140);
    q.onkeydown = function (e) { if (e.key === 'Enter' && ORD.length) openSym(ORD[0].s); else if (e.key === 'ArrowDown') { e.preventDefault(); cur = 0; W.focus(); draw(); } };
    /* a live tick changes the figures of the rows on screen; the order changes only with a refresh, so nothing jumps from under the finger */
    var tick = 0, news = false, off = P.tickers.on(function (s) { if (LISTED[s] && !HAS[s]) news = true; else if (!ROWS[s]) return; if (tick || down) return; tick = setTimeout(function () { tick = 0; if (!open1 || down) return; if (news) { news = false; body(); plan(); } else { fresh(); draw(); } }, 500); }), offL = P.onLists ? P.onLists(function () { if (open1) markets().then(function () { load(); }); }) : null;
    var RO = window.ResizeObserver ? new ResizeObserver(function () { if (open1) { draw(); settle(); } }) : null; if (RO) RO.observe(W);
    function shut() { if (!open1) return; open1 = false; LAST = { m: SC.m, q: q.value, y: W.scrollTop }; clearInterval(timer); off(); if (offL) offL(); if (RO) RO.disconnect(); readerOff(); H.want('screener', []); window.removeEventListener('keydown', esc1, true); window.removeEventListener('pointerup', upF, true); window.removeEventListener('pointercancel', upF, true); A.closeMenu(); }
    var md = A.modal(T('sxTitle'), f, { wide: true, nofocus: true, onclose: shut }); if (md) md.classList.add('pm-sxm2');
    var back = LAST && LAST.m === SC.m ? LAST.y : 0; if (VS.m !== SC.m) { VS.m = SC.m; VS.at = 0; }
    readerOff(); paint(); (LISTS ? Promise.resolve() : markets()).then(function () { if (!open1) return; paint(true); if (back) { W.scrollTop = back; draw(); } plan(); load(); });
    timer = setInterval(function () { if (!f.isConnected) return shut(); if (document.hidden) return; clock(); note(); if (SC.ar && Date.now() - VS.at > SC.ar * (P.saver ? 3 : 1) * 1000 && Date.now() - lastTick > SC.ar * 1000) { lastTick = Date.now(); load(); } else if (!Q.busy) { if (!ORD.length) body(); plan(); } }, 5000);
  };
})();
