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
