/* batch 03: momentum / trend / volume oscillators written from their authors' published formulas */
function b3dv(a, b) { return ok(a) && ok(b) && b !== 0 ? a / b : N; }
function b3all(x, i, n) { if (i < n - 1) return false; for (var k = 0; k < n; k++) if (!ok(x[i - k])) return false; return true; }
function b3stoch(x, n) {                      /* stochastic of a series over n values: 0..100, NaN on a flat window */
  var o = arr(x.length);
  for (var i = n - 1; i < x.length; i++) {
    if (!b3all(x, i, n)) continue; var hi = -Infinity, lo = Infinity;
    for (var k = 0; k < n; k++) { var v = x[i - k]; if (v > hi) hi = v; if (v < lo) lo = v; }
    if (hi > lo) o[i] = 100 * (x[i] - lo) / (hi - lo);
  }
  return o;
}
function b3reg(c, n) {                        /* slope per bar and R-squared of price against time over n bars */
  var sl = arr(c.length), r2 = arr(c.length), sx = n * (n - 1) / 2, sxx = (n - 1) * n * (2 * n - 1) / 6, den = n * sxx - sx * sx;
  for (var j = n - 1; j < c.length; j++) {
    if (!b3all(c, j, n)) continue; var sy = 0, sxy = 0, syy = 0;
    for (var i = 0; i < n; i++) { var v = c[j - (n - 1) + i]; sy += v; sxy += i * v; syy += v * v; }
    var dy = n * syy - sy * sy; if (den <= 0) continue;
    sl[j] = (n * sxy - sx * sy) / den;
    var nu = n * sxy - sx * sy; r2[j] = dy > 1e-12 * Math.max(1, syy * n) ? Math.min(1, (nu * nu) / (den * dy)) : 0;
  }
  return { slope: sl, r2: r2 };
}
function b3rci(c, n) {                        /* Spearman rank correlation of price with time, in percent */
  var o = arr(c.length), den = n * (n * n - 1);
  for (var i = n - 1; i < c.length; i++) {
    if (!b3all(c, i, n)) continue; var d2 = 0;
    for (var k = 0; k < n; k++) {
      var g = 0, e = 0, v = c[i - k];
      for (var m = 0; m < n; m++) { if (m === k) continue; var w = c[i - m]; if (w > v) g++; else if (w === v) e++; }
      var d = (k + 1) - (1 + g + e / 2); d2 += d * d;
    }
    o[i] = 100 * (1 - 6 * d2 / den);
  }
  return o;
}
function b3sub(a, b) { return L.map2(a, b, function (x, y) { return x - y; }); }

X2('ccidiv', { pane: true, p: { len: 20, left: 5, right: 5 }, plots: [['v', 'line', '#22d3ee']], levels: [100, 0, -100], rp: 5,
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q, L) {
  var n = C.c.length, v = L.cci(C.h, C.l, C.c, q.len), bull = arr(n), bear = arr(n), lp = -1, hp = -1, R = q.right, Lf = q.left;
  for (var i = Lf + R; i < n; i++) {
    var p = i - R; if (!b3all(v, i, Lf + R + 1)) continue;
    var isLo = true, isHi = true;
    for (var k = p - Lf; k <= p + R; k++) {
      if (k === p) continue;
      if (k < p) { if (v[k] <= v[p]) isLo = false; if (v[k] >= v[p]) isHi = false; }
      else { if (v[k] < v[p]) isLo = false; if (v[k] > v[p]) isHi = false; }
    }
    if (isLo) { if (lp >= 0 && p - lp <= 60 && C.l[p] < C.l[lp] && v[p] > v[lp]) bull[p] = 1; lp = p; }
    if (isHi) { if (hp >= 0 && p - hp <= 60 && C.h[p] > C.h[hp] && v[p] < v[hp]) bear[p] = 1; hp = p; }
  }
  return { v: v, bull: bull, bear: bear };
});

X2('ash', { pane: true, p: { len: 9, sm: 1 }, plots: [['v', 'hist', ''], ['bull', 'line', '#34d399'], ['bear', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n);
  for (var i = 1; i < n; i++) { var d = C.c[i] - C.c[i - 1]; bu[i] = 0.5 * (Math.abs(d) + d); be[i] = 0.5 * (Math.abs(d) - d); }
  var sb = L.ema(L.rma(bu, q.len), q.sm), se = L.ema(L.rma(be, q.len), q.sm);
  return { v: b3sub(sb, se), bull: sb, bear: se };
});

X2('pso', { pane: true, p: { len: 8 }, plots: [['v', 'line', '#38bdf8']], levels: [0.9, 0, -0.9], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, raw = L.stoch(C.h, C.l, C.c, q.len, 1, 1).k, x = arr(n), s = Math.max(1, Math.round(Math.sqrt(q.len)));
  for (var i = 0; i < n; i++) if (ok(raw[i])) x[i] = 0.1 * (raw[i] - 50);
  var ss = L.ema(L.ema(x, s), s), o = arr(n);
  for (i = 0; i < n; i++) if (ok(ss[i])) { var e = Math.exp(Math.max(-30, Math.min(30, ss[i]))); o[i] = (e - 1) / (e + 1); }
  return { v: o };
});

X2('rmo', { pane: true, p: { len: 10, ema: 30 }, plots: [['v', 'hist', ''], ['ma', 'line', '#fb923c'], ['sig', 'line', '#60a5fa']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, m = C.c, avg = arr(n), s = arr(n), i;
  var all = []; for (var k = 0; k < 10; k++) { m = L.sma(m, 2); all.push(m); }
  var hh = L.highest(C.c, q.len), ll = L.lowest(C.c, q.len);
  for (i = 0; i < n; i++) {
    var t = 0, good = true; for (k = 0; k < 10; k++) { if (!ok(all[k][i])) { good = false; break; } t += all[k][i]; }
    if (good && ok(hh[i]) && hh[i] > ll[i]) s[i] = 100 * (C.c[i] - t / 10) / (hh[i] - ll[i]);
  }
  var s2 = L.ema(s, q.ema); return { v: s, ma: s2, sig: L.ema(s2, q.ema) };
});

X2('derosc', { pane: true, p: { rsi: 14, e1: 5, e2: 3, sig: 9 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var e = L.ema(L.ema(L.rsi(C.c, q.rsi), q.e1), q.e2), sg = L.sma(e, q.sig);
  return { v: b3sub(e, sg) };
});

X2('cbci', { pane: true, p: { rsi: 14, mom: 9, sm: 3, fast: 13, slow: 33 }, plots: [['v', 'line', '#c084fc'], ['fast', 'line', '#34d399'], ['slow', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, r = L.rsi(C.c, q.rsi), s = L.sma(r, q.sm), v = arr(n);
  for (var i = q.mom; i < n; i++) if (ok(r[i]) && ok(r[i - q.mom]) && ok(s[i])) v[i] = r[i] - r[i - q.mom] + s[i];
  return { v: v, fast: L.sma(v, q.fast), slow: L.sma(v, q.slow) };
});

X2('specialk', { pane: true, p: { sig: 100 }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, S = [[10, 10, 1], [15, 10, 2], [20, 10, 3], [30, 15, 4], [40, 50, 1], [65, 65, 2], [75, 75, 3], [100, 100, 4], [195, 130, 1], [265, 130, 2], [390, 130, 3], [530, 195, 4]];
  var parts = S.map(function (s) { return L.sma(L.roc(C.c, s[0]), s[1]); }), v = arr(n);
  for (var i = 0; i < n; i++) {
    var t = 0, good = true;
    for (var k = 0; k < S.length; k++) { if (!ok(parts[k][i])) { good = false; break; } t += parts[k][i] * S[k][2]; }
    if (good) v[i] = t;
  }
  return { v: v, sig: L.sma(v, q.sig) };
});

X2('dymi', { pane: true, p: { len: 14, tmin: 5, tmax: 30 }, b: { tmin: [2, 100], tmax: [2, 500] }, plots: [['v', 'line', '#c084fc']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, sd = L.stdev(C.c, 5), av = L.sma(sd, 10), o = arr(n), lo = Math.min(q.tmin, q.tmax), hi = Math.max(q.tmin, q.tmax);
  for (var i = 1; i < n; i++) {
    var vi = b3dv(sd[i], av[i]); if (!ok(vi) || vi <= 0) continue;
    var td = Math.max(lo, Math.min(hi, Math.floor(q.len / vi))); if (i - td < 0) continue;
    var u = 0, d = 0;
    for (var k = 0; k < td; k++) { var ch = C.c[i - k] - C.c[i - k - 1]; if (!ok(ch)) { u = N; break; } if (ch > 0) u += ch; else d -= ch; }
    if (ok(u) && u + d > 0) o[i] = 100 * u / (u + d);
  }
  return { v: o };
});

X2('scci', { pane: true, p: { len: 20, sl: 14, k: 3, d: 3 }, plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var k = L.sma(b3stoch(L.cci(C.h, C.l, C.c, q.len), q.sl), q.k); return { k: k, d: L.sma(k, q.d) };
});

X2('woodie', { pane: true, p: { len: 14, fast: 6 }, plots: [['cci', 'hist', ''], ['turbo', 'line', '#fb923c']], levels: [200, 100, 0, -100, -200] }, function (C, q, L) {
  return { cci: L.cci(C.h, C.l, C.c, q.len), turbo: L.cci(C.h, C.l, C.c, q.fast) };
});

X2('smie', { pane: true, p: { long: 20, short: 5, sig: 5 }, plots: [['osc', 'hist', ''], ['erg', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var t = L.tsi(C.c, q.long, q.short).map(function (x) { return ok(x) ? x / 100 : N; }), sg = L.ema(t, q.sig);
  return { osc: b3sub(t, sg), erg: t, sig: sg };
});

X2('apo', { pane: true, p: { fast: 12, slow: 26 }, plots: [['v', 'line', '#38bdf8']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: b3sub(L.ema(C.c, q.fast), L.ema(C.c, q.slow)) };
});

X2('cfo', { pane: true, p: { len: 14, sig: 3 }, plots: [['v', 'line', '#2dd4bf'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var lr = L.linreg(C.c, q.len, 0), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(lr[i]) && C.c[i] !== 0) o[i] = 100 * (C.c[i] - lr[i]) / C.c[i];
  return { v: o, sig: L.sma(o, q.sig) };
});

X2('imi', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#a3e635']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 0; i < n; i++) { u[i] = Math.max(C.c[i] - C.o[i], 0); d[i] = Math.max(C.o[i] - C.c[i], 0); }
  var su = L.sum(u, q.len), sd = L.sum(d, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(su[i]) && ok(sd[i]) && su[i] + sd[i] > 0) o[i] = 100 * su[i] / (su[i] + sd[i]);
  return { v: o };
});

X2('qstick', { pane: true, p: { len: 8 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: L.sma(b3sub(C.c, C.o), q.len) };
});

X2('rwi', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, tr = L.trueRange(C.h, C.l, C.c), cs = [0], hi = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) cs.push(cs[i] + tr[i]);
  for (i = q.len; i < n; i++) {
    var bh = 0, bl = 0;
    for (var k = 2; k <= q.len; k++) {
      var a = (cs[i + 1] - cs[i + 1 - k]) / k, den = a * Math.sqrt(k); if (!(den > 0)) continue;
      var x = (C.h[i] - C.l[i - k]) / den, y = (C.h[i - k] - C.l[i]) / den; if (x > bh) bh = x; if (y > bl) bl = y;
    }
    hi[i] = bh; lo[i] = bl;
  }
  return { hi: hi, lo: lo };
});

X2('pgo', { pane: true, p: { len: 89 }, plots: [['v', 'line', '#fb923c']], levels: [3, 0, -3] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), a = L.ema(L.trueRange(C.h, C.l, C.c), q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) o[i] = b3dv(C.c[i] - m[i], a[i]);
  return { v: o };
});

X2('pfe', { pane: true, p: { len: 10, sm: 5 }, plots: [['v', 'line', '#2dd4bf']], levels: [50, 0, -50] }, function (C, q, L) {
  var n = C.c.length, raw = arr(n), c = C.c;
  for (var i = q.len + 1; i < n; i++) {
    var d = c[i] - c[i - q.len], s = 0;
    for (var k = 0; k < q.len; k++) { var e = c[i - k] - c[i - k - 1]; s += Math.sqrt(e * e + 1); }
    raw[i] = (d > 0 ? 1 : d < 0 ? -1 : 0) * 100 * Math.sqrt(d * d + q.len * q.len) / s;
  }
  return { v: L.ema(raw, q.sm) };
});

X2('er', { pane: true, p: { len: 10 }, plots: [['v', 'line', '#facc15']], levels: [0.6, 0.3], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, a = arr(n), o = arr(n);
  for (var i = 1; i < n; i++) a[i] = Math.abs(C.c[i] - C.c[i - 1]);
  var s = L.sum(a, q.len);
  for (i = q.len; i < n; i++) if (ok(s[i]) && s[i] > 0) o[i] = Math.min(1, Math.abs(C.c[i] - C.c[i - q.len]) / s[i]);
  return { v: o };
});

X2('tsix', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['v', 'line', '#38bdf8']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6;
  for (var j = m - 1; j < n; j++) {
    if (!b3all(C.c, j, m)) continue; var sy = 0, sxy = 0, syy = 0;
    for (var i = 0; i < m; i++) { var v = C.c[j - (m - 1) + i]; sy += v; sxy += i * v; syy += v * v; }
    var dx = m * sxx - sx * sx, dy = m * syy - sy * sy;
    if (dx > 0 && dy > 1e-12 * Math.max(1, syy * m)) o[j] = Math.max(-1, Math.min(1, (m * sxy - sx * sy) / Math.sqrt(dx * dy)));
    else o[j] = 0;
  }
  return { v: o };
});

X2('rci', { pane: true, p: { len: 9 }, b: { len: [2, 500] }, plots: [['v', 'line', '#e879f9']], levels: [80, 0, -80], range: [-100, 100] }, function (C, q) {
  return { v: b3rci(C.c, q.len) };
});

X2('rci3', { pane: true, p: { r1: 9, r2: 26, r3: 52 }, b: { r1: [2, 500], r2: [2, 500], r3: [2, 500] }, plots: [['a', 'line', '#34d399'], ['b', 'line', '#facc15'], ['c', 'line', '#ff5a4d']], levels: [80, 0, -80], range: [-100, 100] }, function (C, q) {
  return { a: b3rci(C.c, q.r1), b: b3rci(C.c, q.r2), c: b3rci(C.c, q.r3) };
});

X2('macdl', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['leader', 'line', '#facc15'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var ef = L.ema(C.c, q.fast), es = L.ema(C.c, q.slow), n = C.c.length, m = b3sub(ef, es);
  var d1 = L.ema(b3sub(C.c, ef), q.fast), d2 = L.ema(b3sub(C.c, es), q.slow), ld = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(d1[i]) && ok(d2[i])) ld[i] = m[i] + d1[i] - d2[i];
  var sg = L.ema(m, q.sig); return { hist: b3sub(m, sg), macd: m, leader: ld, signal: sg };
});

X2('zlmacd', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  function zl(x, k) { var a = L.ema(x, k), b = L.ema(a, k); return L.map2(a, b, function (p, r) { return 2 * p - r; }); }
  var m = b3sub(zl(C.c, q.fast), zl(C.c, q.slow)), sg = L.ema(m, q.sig); return { hist: b3sub(m, sg), macd: m, signal: sg };
});

X2('vwmacd', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = b3sub(L.vwma(C.c, C.v, q.fast), L.vwma(C.c, C.v, q.slow)), sg = L.ema(m, q.sig); return { hist: b3sub(m, sg), macd: m, signal: sg };
});

X2('elderray', { pane: true, p: { ema: 13 }, plots: [['bull', 'hist', ''], ['bear', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var e = L.ema(C.c, q.ema); return { bull: b3sub(C.h, e), bear: b3sub(C.l, e) };
});

X2('gator', { pane: true, p: { jaw: 13, teeth: 8, lips: 5, jawOff: 8, teethOff: 5, lipsOff: 3 }, plots: [['up', 'hist', ''], ['lo', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.hl2(C.h, C.l), n = C.c.length, jw = L.back(L.rma(m, q.jaw), q.jawOff), te = L.back(L.rma(m, q.teeth), q.teethOff), li = L.back(L.rma(m, q.lips), q.lipsOff), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) { if (ok(jw[i]) && ok(te[i])) up[i] = Math.abs(jw[i] - te[i]); if (ok(te[i]) && ok(li[i])) lo[i] = -Math.abs(te[i] - li[i]); }
  return { up: up, lo: lo };
});

X2('mfib', { pane: true, sparse: true, p: {}, plots: [['v', 'line', 'rgba(156,163,175,.6)'], ['g', 'dots', '#34d399'], ['f', 'dots', '#a16207'], ['k', 'dots', '#38bdf8'], ['s', 'dots', '#f472b6']] }, function (C) {
  var n = C.c.length, v = arr(n), g = arr(n), f = arr(n), k = arr(n), s = arr(n);
  for (var i = 0; i < n; i++) if (C.v[i] > 0) v[i] = (C.h[i] - C.l[i]) / C.v[i];
  for (i = 1; i < n; i++) {
    if (!ok(v[i]) || !ok(v[i - 1])) continue; var mu = v[i] > v[i - 1], vu = C.v[i] > C.v[i - 1];
    if (mu && vu) g[i] = v[i]; else if (!mu && !vu) f[i] = v[i]; else if (mu && !vu) k[i] = v[i]; else s[i] = v[i];
  }
  return { v: v, g: g, f: f, k: k, s: s };
});

X2('psy', { pane: true, p: { len: 12 }, plots: [['v', 'line', '#fbbf24']], levels: [75, 50, 25], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), o = arr(n); for (var i = 1; i < n; i++) u[i] = C.c[i] > C.c[i - 1] ? 1 : 0;
  var s = L.sum(u, q.len); for (i = 0; i < n; i++) if (ok(s[i])) o[i] = 100 * s[i] / q.len; return { v: o };
});

X2('disp', { pane: true, p: { len: 14 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var e = L.ema(C.c, q.len), n = C.c.length, o = arr(n); for (var i = 0; i < n; i++) if (ok(e[i]) && e[i] !== 0) o[i] = 100 * (C.c[i] - e[i]) / e[i]; return { v: o };
});

X2('lrslope', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q) { return { v: b3reg(C.c, q.len).slope }; });

X2('rsq', { pane: true, p: { len: 14 }, b: { len: [2, 500] }, plots: [['v', 'line', '#60a5fa']], levels: [0.7, 0.3], range: [0, 1] }, function (C, q) { return { v: b3reg(C.c, q.len).r2 }; });

X2('zscore', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#a78bfa']], levels: [2, 0, -2] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), s = L.stdev(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(s[i]) && s[i] > 0) o[i] = (C.c[i] - m[i]) / s[i];
  return { v: o };
});

X2('pctrank', { pane: true, p: { len: 100 }, plots: [['v', 'line', '#2dd4bf']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) { return { v: L.prank(C.c, q.len) }; });

X2('aroonosc', { pane: true, p: { len: 25 }, plots: [['v', 'hist', '']], levels: [50, 0, -50], range: [-100, 100] }, function (C, q, L) {
  var a = L.aroon(C.h, C.l, q.len); return { v: b3sub(a.up, a.dn) };
});

X2('vhf', { pane: true, p: { len: 28 }, plots: [['v', 'line', '#fb923c']], levels: [0.35] }, function (C, q, L) {
  var n = C.c.length, a = arr(n), o = arr(n); for (var i = 1; i < n; i++) a[i] = Math.abs(C.c[i] - C.c[i - 1]);
  var s = L.sum(a, q.len), hh = L.highest(C.c, q.len), ll = L.lowest(C.c, q.len);
  for (i = 0; i < n; i++) if (ok(s[i]) && s[i] > 0 && ok(hh[i])) o[i] = (hh[i] - ll[i]) / s[i];
  return { v: o };
});

X2('adxr', { pane: true, p: { len: 14, smooth: 14 }, plots: [['adx', 'line', '#f43f5e'], ['adxr', 'line', '#38bdf8']], levels: [25] }, function (C, q, L) {
  var a = L.adx(C.h, C.l, C.c, q.len, q.smooth).adx, n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) if (ok(a[i]) && ok(a[i - q.len])) o[i] = (a[i] + a[i - q.len]) / 2;
  return { adx: a, adxr: o };
});

X2('csi', { pane: true, p: { len: 14, cm: 0 }, b: { cm: [0, 10000] }, plots: [['v', 'line', '#facc15']] }, function (C, q, L) {
  var a = L.adx(C.h, C.l, C.c, q.len, q.len).adx, at = L.atr(C.h, C.l, C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) if (ok(a[i]) && ok(a[i - q.len]) && ok(at[i])) o[i] = (a[i] + a[i - q.len]) / 2 * at[i] * 100 / (150 + q.cm);
  return { v: o };
});

X2('ravi', { pane: true, p: { fast: 7, slow: 65 }, plots: [['v', 'line', '#e879f9']], levels: [3] }, function (C, q, L) {
  var f = L.sma(C.c, q.fast), s = L.sma(C.c, q.slow), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(f[i]) && ok(s[i]) && s[i] !== 0) o[i] = 100 * Math.abs(f[i] - s[i]) / Math.abs(s[i]);
  return { v: o };
});

X2('tii', { pane: true, p: { len: 60, minor: 30 }, plots: [['v', 'line', '#34d399']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), n = C.c.length, p = arr(n), d = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i])) { var x = C.c[i] - m[i]; p[i] = x > 0 ? x : 0; d[i] = x < 0 ? -x : 0; }
  var sp = L.sum(p, q.minor), sd = L.sum(d, q.minor);
  for (i = 0; i < n; i++) if (ok(sp[i]) && ok(sd[i]) && sp[i] + sd[i] > 0) o[i] = 100 * sp[i] / (sp[i] + sd[i]);
  return { v: o };
});

X2('ttf', { pane: true, p: { len: 15 }, plots: [['v', 'line', '#38bdf8']], levels: [100, 0, -100] }, function (C, q, L) {
  var hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i]) || !ok(hh[i - q.len]) || !ok(ll[i - q.len])) continue;
    var bp = hh[i] - ll[i - q.len], sp = hh[i - q.len] - ll[i];
    if (bp + sp !== 0) o[i] = 200 * (bp - sp) / (bp + sp);
  }
  return { v: o };
});

X2('impulse', { pane: true, sparse: true, p: { ema: 13, fast: 12, slow: 26, sig: 9 }, plots: [['v', 'hist', ''], ['n', 'dots', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var e = L.ema(C.c, q.ema), h = L.macd(C.c, q.fast, q.slow, q.sig).hist, n = C.c.length, v = arr(n), z = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(e[i]) || !ok(e[i - 1]) || !ok(h[i]) || !ok(h[i - 1])) continue;
    var up = e[i] > e[i - 1] && h[i] > h[i - 1], dn = e[i] < e[i - 1] && h[i] < h[i - 1];
    if (up) v[i] = 1; else if (dn) v[i] = -1; else z[i] = 0;
  }
  return { v: v, n: z };
});

X2('wolf', { pane: true, p: { fast: 3, slow: 8 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: b3sub(L.sma(C.c, q.fast), L.sma(C.c, q.slow)) };
});

X2('osc310', { pane: true, p: { fast: 3, slow: 10, sig: 16 }, plots: [['osc', 'line', '#38bdf8'], ['sig', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.hl2(C.h, C.l), o = b3sub(L.sma(m, q.fast), L.sma(m, q.slow)); return { osc: o, sig: L.sma(o, q.sig) };
});

X2('demark', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#22d3ee']], levels: [0.7, 0.5, 0.3], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, a = arr(n), b = arr(n), o = arr(n);
  for (var i = 1; i < n; i++) { a[i] = Math.max(C.h[i] - C.h[i - 1], 0); b[i] = Math.max(C.l[i - 1] - C.l[i], 0); }
  var sa = L.sma(a, q.len), sb = L.sma(b, q.len);
  for (i = 0; i < n; i++) if (ok(sa[i]) && ok(sb[i]) && sa[i] + sb[i] > 0) o[i] = sa[i] / (sa[i] + sb[i]);
  return { v: o };
});

X2('rei', { pane: true, p: { len: 8 }, plots: [['v', 'line', '#fb923c']], levels: [60, 0, -60], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, nu = arr(n), de = arr(n), o = arr(n), h = C.h, l = C.l, c = C.c;
  for (var i = 8; i < n; i++) {
    var ok1 = (h[i] >= l[i - 5] || h[i] >= l[i - 6]) && (l[i] <= h[i - 5] || l[i] <= h[i - 6]) && (h[i - 2] >= c[i - 7] || h[i - 2] >= c[i - 8]) && (l[i - 2] <= c[i - 7] || l[i - 2] <= c[i - 8]);
    var a = h[i] - h[i - 2], b = l[i] - l[i - 2];
    nu[i] = ok1 ? a + b : 0; de[i] = ok1 ? Math.abs(a) + Math.abs(b) : 0;
  }
  var sn = L.sum(nu, q.len), sd = L.sum(de, q.len);
  for (i = 0; i < n; i++) if (ok(sn[i]) && ok(sd[i])) o[i] = sd[i] > 0 ? 100 * sn[i] / sd[i] : 0;
  return { v: o };
});

X2('gapo', { pane: true, p: { len: 5 }, b: { len: [2, 500] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q, L) {
  var hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), n = C.c.length, o = arr(n), lg = Math.log(q.len);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i]) && hh[i] > ll[i]) o[i] = Math.log(hh[i] - ll[i]) / lg;
  return { v: o };
});

X2('inertia', { pane: true, p: { len: 20, sdl: 10, rv: 14 }, plots: [['v', 'line', '#34d399']], levels: [50] }, function (C, q, L) {
  var n = C.c.length, sd = L.stdev(C.c, q.sdl), u = arr(n), d = arr(n), r = arr(n);
  for (var i = 1; i < n; i++) if (ok(sd[i])) { u[i] = C.c[i] > C.c[i - 1] ? sd[i] : 0; d[i] = C.c[i] < C.c[i - 1] ? sd[i] : 0; }
  var eu = L.ema(u, q.rv), ed = L.ema(d, q.rv);
  for (i = 0; i < n; i++) if (ok(eu[i]) && ok(ed[i]) && eu[i] + ed[i] > 0) r[i] = 100 * eu[i] / (eu[i] + ed[i]);
  return { v: L.linreg(r, q.len, 0) };
});

X2('wavepm', { pane: true, p: { len: 20, lb: 100 }, b: { lb: [5, 500] }, plots: [['v', 'line', '#f472b6']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var sd = L.stdev(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) {
    if (!b3all(sd, i, q.lb)) continue; var hi = -Infinity, lo = Infinity;
    for (var k = 0; k < q.lb; k++) { var v = sd[i - k]; if (v > hi) hi = v; if (v < lo) lo = v; }
    o[i] = hi > lo ? 100 * (sd[i] - lo) / (hi - lo) : 50;
  }
  return { v: o };
});

X2('pvo', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['pvo', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var f = L.ema(C.v, q.fast), s = L.ema(C.v, q.slow), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(f[i]) && ok(s[i]) && s[i] !== 0) o[i] = 100 * (f[i] - s[i]) / s[i];
  var sg = L.ema(o, q.sig); return { hist: b3sub(o, sg), pvo: o, signal: sg };
});
