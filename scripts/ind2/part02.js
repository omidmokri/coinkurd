/* batch 02 — Bitcoin cycle multiples, signals, pivots, levels and moving averages (each from its published method) */
function h2_up(a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; }
function h2_dn(a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; }
function h2_bars(C, days) { return Math.max(1, Math.round(days * 86400 / L.barSec(C.t))); }
function h2_hlc3(C) { var o = arr(C.c.length); for (var i = 0; i < o.length; i++) o[i] = (C.h[i] + C.l[i] + C.c[i]) / 3; return o; }
function h2_perkey(C) {                       /* auto period of the pivot sets: <=15m day, intraday week, daily month, longer year */
  var sec = L.barSec(C.t), per = sec < 86400 ? (sec <= 900 ? 'D' : 'W') : sec < 7 * 86400 ? 'M' : 'Y';
  return function (t) { var d = new Date(t * 1000); return per === 'D' ? Math.floor(t / 86400) : per === 'W' ? Math.floor((Math.floor(t / 86400) + 3) / 7) : per === 'M' ? d.getUTCFullYear() * 12 + d.getUTCMonth() : d.getUTCFullYear(); };
}
function h2_pivset(C, keys, fn) {              /* levels of the finished period, shown over the next one */
  var n = C.c.length, o = {}, k, i, key = h2_perkey(C), cur = null, H = 0, Lo = 0, Cl = N, O0 = N, Op = N, lv = null;
  for (k = 0; k < keys.length; k++) o[keys[k]] = arr(n);
  for (i = 0; i < n; i++) {
    var kk = key(C.t[i]);
    if (kk !== cur) {
      if (cur !== null && ok(Cl)) lv = fn(H, Lo, Cl, O0, C.o[i]);
      cur = kk; H = C.h[i]; Lo = C.l[i]; O0 = C.o[i];
    } else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    Cl = C.c[i];
    if (lv) for (k = 0; k < keys.length; k++) o[keys[k]][i] = lv[keys[k]];
  }
  return o;
}
function h2_pvh(h, p, left, right) { for (var j = 1; j <= left; j++) if (!(h[p] > h[p - j])) return false; for (j = 1; j <= right; j++) if (!(h[p] >= h[p + j])) return false; return true; }
function h2_pvl(l, p, left, right) { for (var j = 1; j <= left; j++) if (!(l[p] < l[p - j])) return false; for (j = 1; j <= right; j++) if (!(l[p] <= l[p + j])) return false; return true; }
function h2_sinw(x, n) {
  var o = arr(x.length), w = [], s = 0, i, j;
  for (i = 0; i < n; i++) { w.push(Math.sin((i + 1) * Math.PI / (n + 1))); s += w[i]; }
  for (j = n - 1; j < x.length; j++) { var a = 0, g = true; for (i = 0; i < n; i++) { var v = x[j - (n - 1 - i)]; if (!ok(v)) { g = false; break; } a += v * w[i]; } if (g && s) o[j] = a / s; }
  return o;
}

X2('mayer', { pane: true, p: { len: 200 }, plots: [['v', 'line', '#f59e0b']], levels: [2.4, 1, 0.8] }, function (C, q) {
  var m = L.sma(C.c, q.len); return { v: L.map2(C.c, m, function (a, b) { return b > 0 ? a / b : N; }) };
});

X2('grm', { p: { days: 350 }, plots: [['ma', 'line', '#f59e0b'], ['x16', 'line', '#facc15'], ['x2', 'line', '#fb923c'], ['x3', 'line', '#ff5a4d']] }, function (C, q) {
  var m = L.sma(C.c, h2_bars(C, q.days));
  function mul(k) { return m.map(function (v) { return ok(v) ? v * k : N; }); }
  return { ma: m, x16: mul(1.6), x2: mul(2), x3: mul(3) };
});

X2('ma2y', { p: { days: 730 }, plots: [['ma', 'line', '#38bdf8'], ['x5', 'line', '#ff5a4d']] }, function (C, q) {
  var m = L.sma(C.c, h2_bars(C, q.days));
  return { ma: m, x5: m.map(function (v) { return ok(v) ? v * 5 : N; }) };
});

X2('wma200', { p: { weeks: 200 }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  return { v: L.sma(C.c, h2_bars(C, q.weeks * 7)) };
});

X2('rmi', { pane: true, p: { len: 14, mlen: 5 }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q) {
  var n = C.c.length, u = arr(n), d = arr(n), i;
  for (i = q.mlen; i < n; i++) { var df = C.c[i] - C.c[i - q.mlen]; u[i] = df > 0 ? df : 0; d[i] = df < 0 ? -df : 0; }
  var ru = L.rma(u, q.len), rd = L.rma(d, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(ru[i]) && ok(rd[i]) && ru[i] + rd[i] > 0) o[i] = 100 * ru[i] / (ru[i] + rd[i]);
  return { v: o };
});

X2('vmca', { pane: true, p: { n1: 9, n2: 12, sig: 3 }, plots: [['h', 'hist', ''], ['wt1', 'line', '#34d399'], ['wt2', 'line', '#ff5a4d'], ['mf', 'line', '#facc15']], levels: [60, 53, 0, -53, -60],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, ap = h2_hlc3(C), i, esa = L.ema(ap, q.n1), dd = L.ema(L.map2(ap, esa, function (a, e) { return Math.abs(a - e); }), q.n1), ci = arr(n);
  for (i = 0; i < n; i++) if (ok(esa[i]) && ok(dd[i]) && dd[i] > 0) ci[i] = (ap[i] - esa[i]) / (0.015 * dd[i]);
  var w1 = L.ema(ci, q.n2), w2 = L.sma(w1, q.sig), hs = arr(n), buy = arr(n), sell = arr(n), raw = arr(n);
  for (i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; raw[i] = r > 0 ? (C.c[i] - C.o[i]) / r * 150 : 0; }
  var mf = L.sma(raw, 60).map(function (v) { return ok(v) ? v - 2.5 : N; });
  for (i = 0; i < n; i++) {
    if (ok(w1[i]) && ok(w2[i])) hs[i] = w1[i] - w2[i];
    if (h2_up(w1, w2, i) && w2[i] < 0) buy[i] = 1;
    if (h2_dn(w1, w2, i) && w2[i] > 0) sell[i] = 1;
  }
  return { h: hs, wt1: w1, wt2: w2, mf: mf, buy: buy, sell: sell };
});

X2('sling', { p: { fast: 38, slow: 62 }, plots: [['f', 'line', '#facc15'], ['s', 'line', '#38bdf8']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, f = L.ema(C.c, q.fast), s = L.ema(C.c, q.slow), buy = arr(n), sell = arr(n), i;
  function pbu(k) { return ok(f[k]) && ok(s[k]) && C.c[k] > s[k] && C.c[k] < f[k]; }
  function pbd(k) { return ok(f[k]) && ok(s[k]) && C.c[k] < s[k] && C.c[k] > f[k]; }
  for (i = 1; i < n; i++) {
    if (!ok(f[i]) || !ok(s[i])) continue;
    if (f[i] > s[i] && pbu(i - 1) && C.c[i] > f[i]) buy[i] = 1;
    if (f[i] < s[i] && pbd(i - 1) && C.c[i] < f[i]) sell[i] = 1;
  }
  return { f: f, s: s, buy: buy, sell: sell };
});

X2('gx', { p: { fast: 50, slow: 200 }, plots: [['f', 'line', '#facc15'], ['s', 'line', '#a78bfa']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'GC' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'DC' }] }, function (C, q) {
  var n = C.c.length, f = L.sma(C.c, q.fast), s = L.sma(C.c, q.slow), buy = arr(n), sell = arr(n);
  for (var i = 1; i < n; i++) { if (h2_up(f, s, i)) buy[i] = 1; if (h2_dn(f, s, i)) sell[i] = 1; }
  return { f: f, s: s, buy: buy, sell: sell };
});

X2('turtle', { p: { len: 20, exit: 10 }, plots: [['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d'], ['xl', 'line', '#fb923c'], ['xs', 'line', '#60a5fa']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, up = L.back(L.highest(C.h, q.len), 1), lo = L.back(L.lowest(C.l, q.len), 1), xl = L.back(L.lowest(C.l, q.exit), 1), xs = L.back(L.highest(C.h, q.exit), 1), buy = arr(n), sell = arr(n);
  for (var i = 1; i < n; i++) {
    if (ok(up[i]) && C.c[i] > up[i] && !(ok(up[i - 1]) && C.c[i - 1] > up[i - 1])) buy[i] = 1;
    if (ok(lo[i]) && C.c[i] < lo[i] && !(ok(lo[i - 1]) && C.c[i - 1] < lo[i - 1])) sell[i] = 1;
  }
  return { up: up, lo: lo, xl: xl, xs: xs, buy: buy, sell: sell };
});

X2('emax', { p: { fast: 9, slow: 21 }, plots: [['f', 'line', '#34d399'], ['s', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, f = L.ema(C.c, q.fast), s = L.ema(C.c, q.slow), buy = arr(n), sell = arr(n);
  for (var i = 1; i < n; i++) { if (h2_up(f, s, i)) buy[i] = 1; if (h2_dn(f, s, i)) sell[i] = 1; }
  return { f: f, s: s, buy: buy, sell: sell };
});

X2('rsi2', { p: { rsi: 2, len: 200, exit: 5, lo: 10, hi: 90 }, plots: [['trend', 'line', '#facc15'], ['x', 'line', '#38bdf8']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), t = L.sma(C.c, q.len), x = L.sma(C.c, q.exit), buy = arr(n), sell = arr(n), pb = false, ps = false;
  for (var i = 0; i < n; i++) {
    var cb = ok(r[i]) && ok(t[i]) && C.c[i] > t[i] && r[i] < q.lo, cs = ok(r[i]) && ok(t[i]) && C.c[i] < t[i] && r[i] > q.hi;
    if (cb && !pb) buy[i] = 1; if (cs && !ps) sell[i] = 1; pb = cb; ps = cs;
  }
  return { trend: t, x: x, buy: buy, sell: sell };
});

X2('pivrev', { p: { left: 4, right: 2 }, breaks: true, plots: [['ph', 'line', 'rgba(255,90,77,.6)'], ['pl', 'line', 'rgba(52,211,153,.6)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, ph = arr(n), pl = arr(n), buy = arr(n), sell = arr(n), lh = N, ll = N, ah = false, al = false;
  for (var i = 0; i < n; i++) {
    if (ah && C.h[i] > lh) { buy[i] = 1; ah = false; }
    if (al && C.l[i] < ll) { sell[i] = 1; al = false; }
    var p = i - q.right;
    if (p >= q.left) {
      if (h2_pvh(C.h, p, q.left, q.right)) { lh = C.h[p]; ah = true; }
      if (h2_pvl(C.l, p, q.left, q.right)) { ll = C.l[p]; al = true; }
    }
    ph[i] = lh; pl[i] = ll;
  }
  return { ph: ph, pl: pl, buy: buy, sell: sell };
});

X2('macddiv', { pane: true, p: { fast: 12, slow: 26, sig: 9, left: 5, right: 5 }, plots: [['h', 'hist', ''], ['m', 'line', '#38bdf8'], ['s', 'line', '#fb923c']], levels: [0], fmt: 'price',
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q) {
  var n = C.c.length, M = L.macd(C.c, q.fast, q.slow, q.sig), bull = arr(n), bear = arr(n), pH = -1, pL = -1;
  for (var i = 0; i < n; i++) {
    var p = i - q.right; if (p < q.left) continue;
    if (h2_pvl(C.l, p, q.left, q.right) && ok(M.macd[p])) {
      if (pL >= 0 && p - pL <= 60 && C.l[p] < C.l[pL] && M.macd[p] > M.macd[pL]) bull[i] = 1;
      pL = p;
    }
    if (h2_pvh(C.h, p, q.left, q.right) && ok(M.macd[p])) {
      if (pH >= 0 && p - pH <= 60 && C.h[p] > C.h[pH] && M.macd[p] < M.macd[pH]) bear[i] = 1;
      pH = p;
    }
  }
  return { h: M.hist, m: M.macd, s: M.signal, bull: bull, bear: bear };
});

X2('rsima', { pane: true, p: { len: 14, ma: 14, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['rsi', 'line', '#a78bfa'], ['ma', 'line', '#facc15'], ['up', 'line', '#34d399'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(52,211,153,.08)'], levels: [70, 50, 30] }, function (C, q) {
  var r = L.rsi(C.c, q.len), m = L.sma(r, q.ma), sd = L.stdev(r, q.ma), n = r.length, up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(sd[i])) { up[i] = m[i] + q.mult * sd[i]; lo[i] = m[i] - q.mult * sd[i]; }
  return { rsi: r, ma: m, up: up, lo: lo };
});

X2('chopzone', { pane: true, p: { len: 34 }, plots: [['v', 'hist', '']], levels: [5, 0, -5] }, function (C, q) {
  var n = C.c.length, e = L.ema(C.c, q.len), hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), av = h2_hlc3(C), o = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(e[i]) || !ok(e[i - 1]) || !ok(hh[i]) || !(hh[i] > ll[i]) || !(av[i] > 0)) continue;
    var span = 25 / (hh[i] - ll[i]) * ll[i], y = (e[i - 1] - e[i]) / av[i] * span;
    o[i] = -Math.round(Math.atan(y) * 180 / Math.PI) + 0;
  }
  return { v: o };
});

X2('trama', { p: { len: 99 }, sparse: true, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, hi = L.highest(C.c, q.len), lo = L.lowest(C.c, q.len), fl = arr(n), i;
  for (i = 1; i < n; i++) if (ok(hi[i]) && ok(hi[i - 1])) fl[i] = (hi[i] > hi[i - 1] || lo[i] < lo[i - 1]) ? 1 : 0;
  var tc = L.sma(fl, q.len), am = arr(n), dir = arr(n), a = N;
  for (i = 0; i < n; i++) {
    if (!ok(tc[i])) continue;
    a = ok(a) ? a + tc[i] * tc[i] * (C.c[i] - a) : C.c[i];
    am[i] = a; dir[i] = ok(am[i - 1]) ? (a >= am[i - 1] ? 1 : -1) : 1;
  }
  return L.trail(dir, am);
});

X2('predr', { p: { len: 200, mult: 6 }, b: { mult: [0.1, 20, 1] }, breaks: true, plots: [['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['avg', 'line', '#facc15'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)']] }, function (C, q) {
  var n = C.c.length, a = L.atr(C.h, C.l, C.c, q.len), av = arr(n), r1 = arr(n), r2 = arr(n), s1 = arr(n), s2 = arr(n), m = N, hold = N;
  for (var i = 0; i < n; i++) {
    if (!ok(a[i])) continue;
    var A = a[i] * q.mult;
    if (!ok(m)) { m = C.c[i]; hold = A / 2; }
    else {
      var pm = m;
      if (C.c[i] - m > A) m = m + A; else if (m - C.c[i] > A) m = m - A;
      if (m !== pm) hold = A / 2;
    }
    av[i] = m; r1[i] = m + hold; r2[i] = m + 2 * hold; s1[i] = m - hold; s2[i] = m - 2 * hold;
  }
  return { avg: av, r1: r1, r2: r2, s1: s1, s2: s2 };
});

X2('liqsw', { p: { len: 14 }, sparse: true, breaks: true, plots: [['res', 'line', '#ff5a4d'], ['sup', 'line', '#34d399']] }, function (C, q) {
  var n = C.c.length, res = arr(n), sup = arr(n), rv = N, sv = N;
  for (var i = 0; i < n; i++) {
    var p = i - q.len;
    if (p >= q.len) {
      if (h2_pvh(C.h, p, q.len, q.len)) rv = C.h[p];
      if (h2_pvl(C.l, p, q.len, q.len)) sv = C.l[p];
    }
    if (ok(rv) && C.c[i] > rv) rv = N;
    if (ok(sv) && C.c[i] < sv) sv = N;
    res[i] = rv; sup[i] = sv;
  }
  return { res: res, sup: sup };
});

function h2_prev(C, keyf) {                    /* high and low of the previous period (UTC), open of the running one */
  var n = C.c.length, ph = arr(n), pl = arr(n), cur = null, H = N, Lo = N, lh = N, ll = N;
  for (var i = 0; i < n; i++) {
    var k = keyf(C.t[i]);
    if (k !== cur) { if (cur !== null) { lh = H; ll = Lo; } cur = k; H = C.h[i]; Lo = C.l[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    ph[i] = lh; pl[i] = ll;
  }
  return { h: ph, l: pl };
}
function h2_dayk(t) { return Math.floor(t / 86400); }
function h2_weekk(t) { return Math.floor((t / 86400 + 3) / 7); }
function h2_monk(t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }

X2('pdhl', { p: {}, breaks: true, plots: [['h', 'line', '#ff5a4d'], ['l', 'line', '#34d399']] }, function (C) { return h2_prev(C, h2_dayk); });
X2('pwhl', { p: {}, breaks: true, plots: [['h', 'line', '#fb923c'], ['l', 'line', '#38bdf8']] }, function (C) { return h2_prev(C, h2_weekk); });

X2('dwmo', { p: {}, breaks: true, plots: [['d', 'line', '#facc15'], ['w', 'line', '#38bdf8'], ['m', 'line', '#e879f9']] }, function (C) {
  var n = C.c.length, d = arr(n), w = arr(n), m = arr(n), kd = null, kw = null, km = null, od = N, ow = N, om = N;
  for (var i = 0; i < n; i++) {
    var a = h2_dayk(C.t[i]), b = h2_weekk(C.t[i]), c = h2_monk(C.t[i]);
    if (a !== kd) { kd = a; od = C.o[i]; } if (b !== kw) { kw = b; ow = C.o[i]; } if (c !== km) { km = c; om = C.o[i]; }
    d[i] = od; w[i] = ow; m[i] = om;
  }
  return { d: d, w: w, m: m };
});

X2('pivfib', { p: {}, breaks: true, plots: [['r3', 'line', 'rgba(255,90,77,.5)'], ['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)'], ['s3', 'line', 'rgba(52,211,153,.5)']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 'r2', 'r3', 's1', 's2', 's3'], function (H, Lo, Cl) {
    var P = (H + Lo + Cl) / 3, R = H - Lo;
    return { p: P, r1: P + 0.382 * R, r2: P + 0.618 * R, r3: P + R, s1: P - 0.382 * R, s2: P - 0.618 * R, s3: P - R };
  });
});

X2('pivcam', { p: {}, breaks: true, plots: [['r4', 'line', 'rgba(255,90,77,.45)'], ['r3', 'line', 'rgba(255,90,77,.7)'], ['r2', 'line', 'rgba(255,90,77,.5)'], ['r1', 'line', 'rgba(255,90,77,.35)'], ['p', 'line', '#f59e0b'], ['s1', 'line', 'rgba(52,211,153,.35)'], ['s2', 'line', 'rgba(52,211,153,.5)'], ['s3', 'line', 'rgba(52,211,153,.7)'], ['s4', 'line', 'rgba(52,211,153,.45)']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 'r2', 'r3', 'r4', 's1', 's2', 's3', 's4'], function (H, Lo, Cl) {
    var R = H - Lo, k = 1.1;
    return { p: (H + Lo + Cl) / 3, r1: Cl + k * R / 12, r2: Cl + k * R / 6, r3: Cl + k * R / 4, r4: Cl + k * R / 2, s1: Cl - k * R / 12, s2: Cl - k * R / 6, s3: Cl - k * R / 4, s4: Cl - k * R / 2 };
  });
});

X2('pivwood', { p: {}, breaks: true, plots: [['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 'r2', 's1', 's2'], function (H, Lo, Cl, Op, Oc) {
    var P = (H + Lo + 2 * Oc) / 4, R = H - Lo;
    return { p: P, r1: 2 * P - Lo, s1: 2 * P - H, r2: P + R, s2: P - R };
  });
});

X2('pivdm', { p: {}, breaks: true, plots: [['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399']] }, function (C) {
  return h2_pivset(C, ['p', 'r1', 's1'], function (H, Lo, Cl, Op) {
    var X = Cl < Op ? H + 2 * Lo + Cl : Cl > Op ? 2 * H + Lo + Cl : H + Lo + 2 * Cl;
    return { p: X / 4, r1: X / 2 - Lo, s1: X / 2 - H };
  });
});

X2('satyatr', { p: { len: 14 }, breaks: true, plots: [['u1', 'line', '#34d399'], ['u618', 'line', 'rgba(52,211,153,.7)'], ['u382', 'line', 'rgba(52,211,153,.5)'], ['u236', 'line', 'rgba(52,211,153,.35)'], ['pc', 'line', 'rgba(156,163,175,.8)'], ['d236', 'line', 'rgba(255,90,77,.35)'], ['d382', 'line', 'rgba(255,90,77,.5)'], ['d618', 'line', 'rgba(255,90,77,.7)'], ['d1', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, ids = [], H = [], Lw = [], Cc = [], di = [], i, k;
  for (i = 0; i < n; i++) {
    var d = h2_dayk(C.t[i]), m = ids.length - 1;
    if (m < 0 || ids[m] !== d) { ids.push(d); H.push(C.h[i]); Lw.push(C.l[i]); Cc.push(C.c[i]); m++; }
    else { if (C.h[i] > H[m]) H[m] = C.h[i]; if (C.l[i] < Lw[m]) Lw[m] = C.l[i]; Cc[m] = C.c[i]; }
    di.push(m);
  }
  var tr = [];
  for (k = 0; k < ids.length; k++) tr.push(k === 0 ? H[0] - Lw[0] : Math.max(H[k] - Lw[k], Math.abs(H[k] - Cc[k - 1]), Math.abs(Lw[k] - Cc[k - 1])));
  var at = L.rma(tr, q.len), o = {}, keys = ['u1', 'u618', 'u382', 'u236', 'pc', 'd236', 'd382', 'd618', 'd1'], R = [1, 0.618, 0.382, 0.236, 0, -0.236, -0.382, -0.618, -1];
  keys.forEach(function (kk) { o[kk] = arr(n); });
  for (i = 0; i < n; i++) {
    var j = di[i] - 1; if (j < 0 || !ok(at[j])) continue;
    for (k = 0; k < keys.length; k++) o[keys[k]][i] = Cc[j] + R[k] * at[j];
  }
  return o;
});

X2('atrsl', { p: { len: 14, mult: 1.5 }, plots: [['ls', 'line', '#34d399'], ['ss', 'line', '#ff5a4d']] }, function (C, q) {
  var a = L.atr(C.h, C.l, C.c, q.len), n = a.length, ls = arr(n), ss = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i])) { ls[i] = C.h[i] - a[i] * q.mult; ss[i] = C.l[i] + a[i] * q.mult; }
  return { ls: ls, ss: ss };
});

X2('safezone', { p: { len: 10, mult: 2.5 }, plots: [['ls', 'dots', '#34d399'], ['ss', 'dots', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, ls = arr(n), ss = arr(n), pd = arr(n), pu = arr(n), i, j;
  for (i = 1; i < n; i++) { pd[i] = C.l[i - 1] > C.l[i] ? C.l[i - 1] - C.l[i] : 0; pu[i] = C.h[i] > C.h[i - 1] ? C.h[i] - C.h[i - 1] : 0; }
  for (i = q.len; i < n; i++) {
    var sd = 0, cd = 0, su = 0, cu = 0;
    for (j = i - q.len + 1; j <= i; j++) { if (pd[j] > 0) { sd += pd[j]; cd++; } if (pu[j] > 0) { su += pu[j]; cu++; } }
    ls[i] = C.l[i] - q.mult * (cd ? sd / cd : 0); ss[i] = C.h[i] + q.mult * (cu ? su / cu : 0);
  }
  return { ls: ls, ss: ss };
});

X2('vma', { p: { len: 6 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q) {
  var n = C.c.length, k = 1 / q.len, pS = 0, mS = 0, pI = 0, mI = 0, iS = 0, ind = arr(n), o = arr(n), v = N, i;
  for (i = 1; i < n; i++) {
    var d = C.c[i] - C.c[i - 1], pm = d > 0 ? d : 0, mm = d < 0 ? -d : 0;
    pS = (1 - k) * pS + k * pm; mS = (1 - k) * mS + k * mm;
    var s = pS + mS, pd = s > 0 ? pS / s : 0, md = s > 0 ? mS / s : 0;
    pI = (1 - k) * pI + k * pd; mI = (1 - k) * mI + k * md;
    var s1 = pI + mI, dd = s1 > 0 ? Math.abs(pI - mI) / s1 : 0;
    iS = (1 - k) * iS + k * dd; ind[i] = iS;
  }
  var hh = L.highest(ind, q.len), ll = L.lowest(ind, q.len);
  for (i = 1; i < n; i++) {
    if (!ok(hh[i]) || i < q.len) continue;
    var rg = hh[i] - ll[i], vi = rg > 0 ? (ind[i] - ll[i]) / rg : 0;
    v = ok(v) ? (1 - k * vi) * v + k * vi * C.c[i] : C.c[i]; o[i] = v;
  }
  return { v: o };
});

X2('emarib', { p: { first: 20, step: 5 }, b: { first: [2, 200], step: [1, 50] }, plots: [['e1', 'line', '#34d399'], ['e2', 'line', '#4ade80'], ['e3', 'line', '#a3e635'], ['e4', 'line', '#facc15'], ['e5', 'line', '#fbbf24'], ['e6', 'line', '#fb923c'], ['e7', 'line', '#f87171'], ['e8', 'line', '#ff5a4d']] }, function (C, q) {
  var o = {}; for (var k = 0; k < 8; k++) o['e' + (k + 1)] = L.ema(C.c, q.first + k * q.step); return o;
});

X2('rainbow', { p: { len: 2 }, plots: [['r1', 'line', '#ff5a4d'], ['r2', 'line', '#fb7185'], ['r3', 'line', '#fb923c'], ['r4', 'line', '#f59e0b'], ['r5', 'line', '#facc15'], ['r6', 'line', '#a3e635'], ['r7', 'line', '#34d399'], ['r8', 'line', '#2dd4bf'], ['r9', 'line', '#38bdf8'], ['r10', 'line', '#a78bfa']] }, function (C, q) {
  var o = {}, x = C.c; for (var k = 1; k <= 10; k++) { x = L.sma(x, q.len); o['r' + k] = x; } return o;
});

X2('kalman', { p: { len: 20, qn: 0.1 }, sparse: true, b: { qn: [0.001, 5, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, ch = L.change(C.c), sd = L.stdev(ch, q.len), x = N, v = 0, p00 = 0, p01 = 0, p11 = 0, o = arr(n), dir = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(sd[i]) || !(sd[i] > 0)) continue;
    var R = sd[i] * sd[i], Q = q.qn * q.qn * R;
    if (!ok(x)) { x = C.c[i]; v = 0; p00 = R; p01 = 0; p11 = R; o[i] = x; dir[i] = 1; continue; }
    var xp = x + v, a00 = p00 + 2 * p01 + p11 + Q, a01 = p01 + p11, a11 = p11 + Q * 0.1;
    var S = a00 + R, k0 = a00 / S, k1 = a01 / S, e = C.c[i] - xp;
    x = xp + k0 * e; v = v + k1 * e;
    p00 = (1 - k0) * a00; p01 = (1 - k0) * a01; p11 = a11 - k1 * a01;
    o[i] = x; dir[i] = ok(o[i - 1]) ? (x >= o[i - 1] ? 1 : -1) : 1;
  }
  return L.trail(dir, o);
});

X2('rema', { p: { len: 12, lam: 0.5 }, b: { lam: [0, 5, 1] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var n = C.c.length, o = arr(n), al = 2 / (q.len + 1), r1 = N, r2 = N;
  for (var i = 0; i < n; i++) {
    var r;
    if (!ok(r1)) { r = C.c[i]; r2 = r; }
    else { r = (r1 + al * (C.c[i] - r1) + q.lam * (2 * r1 - r2)) / (1 + q.lam); r2 = r1; }
    r1 = r; o[i] = r;
  }
  return { v: o };
});

X2('median', { p: { len: 3, ma: 14, atr: 14, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', 'rgba(156,163,175,.6)'], ['v', 'line', '#34d399'], ['ma', 'line', '#ff5a4d'], ['lo', 'line', 'rgba(156,163,175,.6)']], band: ['up', 'lo', 'rgba(156,163,175,.06)'] }, function (C, q) {
  var n = C.c.length, s = L.hl2(C.h, C.l), md = arr(n), i, j;
  for (i = q.len - 1; i < n; i++) {
    var w = []; for (j = 0; j < q.len; j++) w.push(s[i - j]);
    w.sort(function (a, b) { return a - b; }); var m = w.length >> 1;
    md[i] = w.length % 2 ? w[m] : (w[m - 1] + w[m]) / 2;
  }
  var e = L.ema(md, q.ma), a = L.atr(C.h, C.l, C.c, q.atr), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(e[i]) && ok(a[i])) { up[i] = e[i] + q.mult * a[i]; lo[i] = e[i] - q.mult * a[i]; }
  return { v: md, ma: e, up: up, lo: lo };
});

X2('hamma', { p: { len: 20 }, plots: [['v', 'line', '#e879f9']] }, function (C, q) {
  var n = q.len, w = [], s = 0, i, j, x = C.c, o = arr(x.length);
  for (i = 0; i < n; i++) { w.push(n > 1 ? 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1)) : 1); s += w[i]; }
  for (j = n - 1; j < x.length; j++) { var a = 0; for (i = 0; i < n; i++) a += x[j - (n - 1 - i)] * w[i]; if (s) o[j] = a / s; }
  return { v: o };
});

X2('trima', { p: { len: 20 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var a = q.len % 2 ? (q.len + 1) / 2 : q.len / 2, b = q.len % 2 ? a : a + 1;
  return { v: L.sma(L.sma(C.c, a), b) };
});

X2('ehma', { p: { len: 20 }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var a = L.ema(C.c, Math.max(1, Math.floor(q.len / 2))), b = L.ema(C.c, q.len);
  return { v: L.ema(L.map2(a, b, function (x, y) { return 2 * x - y; }), Math.max(1, Math.round(Math.sqrt(q.len)))) };
});

X2('evwma', { p: { len: 20 }, plots: [['v', 'line', '#fb923c']] }, function (C, q) {
  var n = C.c.length, nb = L.sum(C.v, q.len), o = arr(n), e = N;
  for (var i = 0; i < n; i++) {
    if (!ok(nb[i])) continue;
    if (!ok(e)) e = C.c[i];
    else if (nb[i] > 0) e = (nb[i] - C.v[i]) * e / nb[i] + C.v[i] * C.c[i] / nb[i];
    o[i] = e;
  }
  return { v: o };
});

X2('sinwma', { p: { len: 14 }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) { return { v: h2_sinw(C.c, q.len) }; });

X2('bw2', { p: { len: 20 }, plots: [['v', 'line', '#60a5fa']] }, function (C, q) {
  var n = C.c.length, o = arr(n), x = C.c, w = Math.SQRT2 * Math.PI / q.len, a1 = Math.exp(-w), c2 = 2 * a1 * Math.cos(w), c3 = -a1 * a1, c1 = (1 - c2 - c3) / 4;
  for (var i = 0; i < n; i++) o[i] = i < 2 ? x[i] : c1 * (x[i] + 2 * x[i - 1] + x[i - 2]) + c2 * o[i - 1] + c3 * o[i - 2];
  return { v: o };
});

X2('dsma', { p: { len: 40 }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var n = C.c.length, o = arr(n), f = arr(n), x = C.c, w = Math.SQRT2 * Math.PI / (0.5 * q.len), a1 = Math.exp(-w), c2 = 2 * a1 * Math.cos(w), c3 = -a1 * a1, c1 = 1 - c2 - c3, i, z = arr(n), sq = arr(n);
  for (i = 0; i < n; i++) { z[i] = i >= 2 ? x[i] - x[i - 2] : 0; f[i] = i < 2 ? 0 : c1 * (z[i] + z[i - 1]) / 2 + c2 * f[i - 1] + c3 * f[i - 2]; sq[i] = f[i] * f[i]; }
  var ss = L.sum(sq, q.len), d = N;
  for (i = 0; i < n; i++) {
    if (!ok(ss[i])) continue;
    var rms = Math.sqrt(ss[i] / q.len), al = rms > 0 ? Math.min(1, Math.abs(f[i] / rms) * 5 / q.len) : 0;
    d = ok(d) ? al * x[i] + (1 - al) * d : x[i]; o[i] = d;
  }
  return { v: o };
});

X2('lagf', { p: { gamma: 0.7 }, b: { gamma: [0.01, 0.99, 1] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var n = C.c.length, o = arr(n), g = q.gamma, l0 = 0, l1 = 0, l2 = 0, l3 = 0;
  for (var i = 0; i < n; i++) {
    if (i === 0) { l0 = l1 = l2 = l3 = C.c[0]; }
    else {
      var p0 = l0, p1 = l1, p2 = l2, p3 = l3;
      l0 = (1 - g) * C.c[i] + g * p0; l1 = -g * l0 + p0 + g * p1; l2 = -g * l1 + p1 + g * p2; l3 = -g * l2 + p2 + g * p3;
    }
    o[i] = (l0 + 2 * l1 + 2 * l2 + l3) / 6;
  }
  return { v: o };
});

X2('decyc', { p: { per: 125 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var n = C.c.length, o = arr(n), x = C.c, w = 0.707 * 2 * Math.PI / q.per, cs = Math.cos(w), al = cs !== 0 ? (cs + Math.sin(w) - 1) / cs : 0, hp = arr(n), g = (1 - al / 2) * (1 - al / 2);
  for (var i = 0; i < n; i++) {
    hp[i] = i < 2 ? 0 : g * (x[i] - 2 * x[i - 1] + x[i - 2]) + 2 * (1 - al) * hp[i - 1] - (1 - al) * (1 - al) * hp[i - 2];
    o[i] = x[i] - hp[i];
  }
  return { v: o };
});

X2('adxvma', { p: { len: 14 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q) {
  var n = C.c.length, ad = L.adx(C.h, C.l, C.c, q.len, q.len).adx, hh = L.highest(ad, q.len), o = arr(n), v = N, base = 2 / (q.len + 1);
  for (var i = 0; i < n; i++) {
    if (!ok(ad[i]) || !ok(hh[i])) continue;
    var k = hh[i] > 0 ? base * ad[i] / hh[i] : 0;
    v = ok(v) ? v + k * (C.c[i] - v) : C.c[i]; o[i] = v;
  }
  return { v: o };
});

X2('rvwap', { p: { days: 10 }, plots: [['v', 'line', '#e879f9']] }, function (C, q) {
  var n = h2_bars(C, q.days), pv = L.sum(L.map2(h2_hlc3(C), C.v, function (a, b) { return a * b; }), n), vv = L.sum(C.v, n), o = arr(C.c.length);
  for (var i = 0; i < o.length; i++) if (ok(pv[i]) && ok(vv[i]) && vv[i] > 0) o[i] = pv[i] / vv[i];
  return { v: o };
});

function h2_anch(C, keyf) {
  var n = C.c.length, o = arr(n), cur = null, pv = 0, vv = 0;
  for (var i = 0; i < n; i++) {
    var k = keyf(C.t[i]); if (k !== cur) { cur = k; pv = 0; vv = 0; }
    pv += (C.h[i] + C.l[i] + C.c[i]) / 3 * C.v[i]; vv += C.v[i];
    if (vv > 0) o[i] = pv / vv;
  }
  return { v: o };
}
X2('vwapw', { p: {}, breaks: true, plots: [['v', 'line', '#38bdf8']] }, function (C) { return h2_anch(C, h2_weekk); });
X2('vwapm', { p: {}, breaks: true, plots: [['v', 'line', '#fb923c']] }, function (C) { return h2_anch(C, h2_monk); });

X2('twap', { p: {}, breaks: true, plots: [['v', 'line', '#60a5fa']] }, function (C) {
  var n = C.c.length, o = arr(n), keyf = L.barSec(C.t) < 86400 ? h2_dayk : h2_monk, cur = null, s = 0, k = 0;
  for (var i = 0; i < n; i++) {
    var kk = keyf(C.t[i]); if (kk !== cur) { cur = kk; s = 0; k = 0; }
    s += (C.h[i] + C.l[i] + C.c[i]) / 3; k++; o[i] = s / k;
  }
  return { v: o };
});

X2('midp', { p: { len: 14 }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var h = L.highest(C.h, q.len), l = L.lowest(C.l, q.len), o = arr(h.length);
  for (var i = 0; i < o.length; i++) if (ok(h[i]) && ok(l[i])) o[i] = (h[i] + l[i]) / 2;
  return { v: o };
});

X2('stsig', { p: { len: 10, mult: 3 }, sparse: true, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var s = L.supertrend(C.h, C.l, C.c, q.len, q.mult), n = C.c.length, d = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) if (ok(s.dir[i])) d[i] = -s.dir[i];
  for (i = 1; i < n; i++) if (ok(s.dir[i]) && ok(s.dir[i - 1])) { if (s.dir[i] < 0 && s.dir[i - 1] > 0) buy[i] = 1; if (s.dir[i] > 0 && s.dir[i - 1] < 0) sell[i] = 1; }
  var t = L.trail(d, s.line);
  return { up: t.up, dn: t.dn, buy: buy, sell: sell };
});
