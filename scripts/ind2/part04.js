/* batch 04: momentum, volatility, Ehlers cycle and volume-zone indicators, each written from its author's published method */
var P4 = {
  hi: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = -Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v > m) m = v; } if (g) o[i] = m; } return o; },
  lo: function (x, n) { var o = arr(x.length); for (var i = n - 1; i < x.length; i++) { var m = Infinity, g = true; for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { g = false; break; } if (v < m) m = v; } if (g) o[i] = m; } return o; },
  ann: function (t) { var s = L.barSec(t); return s > 0 ? 365 * 86400 / s : 365; },
  /* Ehlers two-pole high-pass (0.707 form), zero start */
  hp2: function (x, per) {
    var n = x.length, o = new Array(n), w = 0.707 * 2 * Math.PI / per, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w), b = (1 - a / 2) * (1 - a / 2), c = 1 - a;
    for (var i = 0; i < n; i++) {
      if (i < 2) { o[i] = 0; continue; }
      o[i] = b * (x[i] - 2 * x[i - 1] + x[i - 2]) + 2 * c * o[i - 1] - c * c * o[i - 2];
    }
    return o;
  },
  /* Ehlers one-pole high-pass */
  hp1: function (x, per) {
    var n = x.length, o = new Array(n), w = 2 * Math.PI / per, a = (1 - Math.sin(w)) / Math.cos(w);
    for (var i = 0; i < n; i++) o[i] = i < 1 ? 0 : 0.5 * (1 + a) * (x[i] - x[i - 1]) + a * o[i - 1];
    return o;
  },
  /* Ehlers SuperSmoother; start = 'x' copies the input on the first two bars, otherwise zero */
  ss: function (x, per, start) {
    var n = x.length, o = new Array(n), a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a, c1 = 1 - c2 - c3;
    for (var i = 0; i < n; i++) {
      if (i < 2) { o[i] = start === 'x' ? x[i] : 0; continue; }
      o[i] = c1 * (x[i] + x[i - 1]) / 2 + c2 * o[i - 1] + c3 * o[i - 2];
    }
    return o;
  },
  /* Hilbert-transform homodyne discriminator: dominant cycle period (whole bars), NaN while it settles */
  dcp: function (p) {
    var n = p.length, z = function () { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = 0; return a; };
    var sm = z(), de = z(), q1 = z(), i1 = z(), i2 = z(), q2 = z(), re = z(), im = z(), per = z(), sp = z(), o = arr(n);
    var g = function (x, i, k) { return i - k >= 0 ? x[i - k] : 0; };
    for (var i = 0; i < n; i++) {
      sm[i] = i >= 3 ? (4 * p[i] + 3 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 10 : 0;
      var adj = 0.075 * g(per, i, 1) + 0.54;
      de[i] = (0.0962 * sm[i] + 0.5769 * g(sm, i, 2) - 0.5769 * g(sm, i, 4) - 0.0962 * g(sm, i, 6)) * adj;
      q1[i] = (0.0962 * de[i] + 0.5769 * g(de, i, 2) - 0.5769 * g(de, i, 4) - 0.0962 * g(de, i, 6)) * adj;
      i1[i] = g(de, i, 3);
      var ji = (0.0962 * i1[i] + 0.5769 * g(i1, i, 2) - 0.5769 * g(i1, i, 4) - 0.0962 * g(i1, i, 6)) * adj;
      var jq = (0.0962 * q1[i] + 0.5769 * g(q1, i, 2) - 0.5769 * g(q1, i, 4) - 0.0962 * g(q1, i, 6)) * adj;
      i2[i] = 0.2 * (i1[i] - jq) + 0.8 * g(i2, i, 1);
      q2[i] = 0.2 * (q1[i] + ji) + 0.8 * g(q2, i, 1);
      var r0 = i2[i] * g(i2, i, 1) + q2[i] * g(q2, i, 1), m0 = i2[i] * g(q2, i, 1) - q2[i] * g(i2, i, 1);
      re[i] = 0.2 * r0 + 0.8 * g(re, i, 1); im[i] = 0.2 * m0 + 0.8 * g(im, i, 1);
      var pr = 0, prev = g(per, i, 1);
      if (im[i] !== 0 && re[i] !== 0) pr = 2 * Math.PI / Math.atan(im[i] / re[i]);
      if (prev > 0) { if (pr > 1.5 * prev) pr = 1.5 * prev; if (pr < 0.67 * prev) pr = 0.67 * prev; }
      if (!(pr >= 6)) pr = 6; if (pr > 50) pr = 50;
      per[i] = 0.2 * pr + 0.8 * prev;
      sp[i] = 0.33 * per[i] + 0.67 * g(sp, i, 1);
      if (i >= 32) o[i] = Math.floor(sp[i] + 0.5);
    }
    return o;
  },
  /* Widner projection bands: the regression slope of the highs (lows) projects every high (low) of the window to now */
  proj: function (h, l, len) {
    var n = h.length, up = arr(n), lo = arr(n), sk = len * (len - 1) / 2, skk = (len - 1) * len * (2 * len - 1) / 6, den = len * skk - sk * sk;
    for (var i = len - 1; i < n; i++) {
      var sh = 0, skh = 0, sl = 0, skl = 0;
      for (var k = 0; k < len; k++) { var a = h[i - len + 1 + k], b = l[i - len + 1 + k]; sh += a; skh += k * a; sl += b; skl += k * b; }
      var bh = den ? (len * skh - sk * sh) / den : 0, bl = den ? (len * skl - sk * sl) / den : 0, mx = -Infinity, mn = Infinity;
      for (var j = 0; j < len; j++) {
        var u = h[i - len + 1 + j] + bh * (len - 1 - j), d = l[i - len + 1 + j] + bl * (len - 1 - j);
        if (u > mx) mx = u; if (d < mn) mn = d;
      }
      up[i] = mx; lo[i] = mn;
    }
    return { up: up, lo: lo };
  }
};

X2('amom', { pane: true, p: { len: 8, sm: 6 }, b: { len: [1, 200], sm: [1, 200] }, plots: [['v', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.sm), m = L.sma(C.c, 2 * q.len + 1), o = arr(n);
  for (var i = 0; i < n; i++) if (ok(e[i]) && ok(m[i]) && m[i] !== 0) o[i] = 100 * (e[i] / m[i] - 1);
  return { v: o };
});

X2('aslrsi', { pane: true, p: { len: 14, sm: 5 }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  return { v: L.rsi(L.ema(C.c, q.sm), q.len) };
});

X2('aeco', { pane: true, p: { len: 14, fast: 5, slow: 32, sig: 9 }, b: { fast: [1, 200], slow: [2, 300] }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), a1 = N, a2 = N, b1 = N, b2 = N, f = Math.min(q.fast, q.slow), s = Math.max(q.fast, q.slow);
  for (var i = q.len; i < n; i++) {
    var ch = Math.abs(C.c[i] - C.c[i - q.len]), vol = 0;
    for (var k = 0; k < q.len; k++) vol += Math.abs(C.c[i - k] - C.c[i - k - 1]);
    var er = vol ? ch / vol : 0, al = 2 / (f + (s - f) * (1 - er) + 1), x = C.c[i] - C.o[i], y = C.h[i] - C.l[i];
    if (!ok(a1)) { a1 = x; a2 = x; b1 = y; b2 = y; }
    else { a1 += al * (x - a1); a2 += al * (a1 - a2); b1 += al * (y - b1); b2 += al * (b1 - b2); }
    if (b2 > 0) o[i] = 100 * a2 / b2;
  }
  return { v: o, sig: L.ema(o, q.sig) };
});

X2('bbimp', { pane: true, p: { len: 20, mult: 2, sm: 3 }, b: { mult: [0.1, 20, 1] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), raw = arr(n);
  for (var i = 1; i < n; i++) if (ok(b.up[i]) && b.up[i] > b.lo[i]) raw[i] = 100 * (C.c[i] - C.c[i - 1]) / (b.up[i] - b.lo[i]);
  return { v: L.ema(raw, q.sm) };
});

X2('cvi', { pane: true, p: { len: 8 }, plots: [['v', 'line', '#2dd4bf']], levels: [1, 0, -1] }, function (C, q, L) {
  var n = C.c.length, a = L.atr(C.h, C.l, C.c, q.len), m = L.sma(C.c, q.len), o = arr(n), r = Math.sqrt(q.len);
  for (var i = 0; i < n; i++) if (ok(a[i]) && ok(m[i]) && a[i] > 0) o[i] = (C.c[i] - m[i]) / (a[i] * r);
  return { v: o };
});

X2('dmistoch', { pane: true, p: { len: 10, stoch: 10, sm: 3 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, a = L.adx(C.h, C.l, C.c, q.len, q.len), d = arr(n), raw = arr(n);
  for (var i = 0; i < n; i++) if (ok(a.pdi[i]) && ok(a.mdi[i])) d[i] = a.pdi[i] - a.mdi[i];
  var hh = P4.hi(d, q.stoch), ll = P4.lo(d, q.stoch);
  for (i = 0; i < n; i++) if (ok(hh[i])) raw[i] = hh[i] > ll[i] ? (d[i] - ll[i]) / (hh[i] - ll[i]) * 100 : 50;
  return { v: L.sma(raw, q.sm) };
});

X2('projosc', { pane: true, p: { len: 14, sm: 3 }, plots: [['v', 'line', '#34d399'], ['sig', 'line', '#fb923c']], levels: [80, 50, 20] }, function (C, q, L) {
  var n = C.c.length, pb = P4.proj(C.h, C.l, q.len), o = arr(n);
  for (var i = 0; i < n; i++) if (ok(pb.up[i]) && pb.up[i] > pb.lo[i]) o[i] = 100 * (C.c[i] - pb.lo[i]) / (pb.up[i] - pb.lo[i]);
  return { v: o, sig: L.ema(o, q.sm) };
});

X2('projb', { p: { len: 14 }, plots: [['up', 'line', '#ff5a4d'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.06)'] }, function (C, q) {
  var pb = P4.proj(C.h, C.l, q.len); return { up: pb.up, lo: pb.lo };
});

X2('szo', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#c084fc']], levels: [70, 40, 0, -40, -70] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) r[i] = C.c[i] > C.c[i - 1] ? 1 : -1;
  return { v: L.ema(r, q.len).map(function (x) { return ok(x) ? 100 * x : N; }) };
});

X2('stiff', { pane: true, p: { len: 100, win: 60, sm: 3 }, b: { len: [5, 500], win: [2, 500] }, plots: [['v', 'line', '#facc15']], levels: [90, 50], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), s = L.stdev(C.c, q.len), ab = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(s[i])) ab[i] = C.c[i] > m[i] - 0.2 * s[i] ? 1 : 0;
  return { v: L.ema(L.sum(ab, q.win).map(function (x) { return ok(x) ? x * 100 / q.win : N; }), q.sm) };
});

X2('vqi', { pane: true, p: { fast: 9, slow: 200 }, b: { fast: [1, 200], slow: [2, 500] }, plots: [['cum', 'line', 'rgba(156,163,175,.6)'], ['fast', 'line', '#34d399'], ['slow', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, cum = arr(n), tr = L.tr(C.h, C.l, C.c), vq = 0, s = 0;
  for (var i = 1; i < n; i++) {
    var rg = C.h[i] - C.l[i];
    if (tr[i] > 0 && rg > 0) vq = ((C.c[i] - C.c[i - 1]) / tr[i] + (C.c[i] - C.o[i]) / rg) * 0.5;
    s += Math.abs(vq) * ((C.c[i] - C.c[i - 1]) + (C.c[i] - C.o[i])) * 0.5; cum[i] = s;
  }
  return { cum: cum, fast: L.sma(cum, q.fast), slow: L.sma(cum, q.slow) };
});

X2('volr', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#f59e0b']], levels: [2, 1] }, function (C, q, L) {
  var n = C.c.length, t = L.tr(C.h, C.l, C.c), e = L.ema(t, q.len), o = arr(n);
  for (var i = 1; i < n; i++) if (ok(e[i]) && e[i] > 0) o[i] = t[i] / e[i];
  return { v: o };
});

X2('obvosc', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'vol' }, function (C, q, L) {
  var ob = L.obv(C.c, C.v), e = L.ema(ob, q.len), o = arr(ob.length);
  for (var i = 0; i < o.length; i++) if (ok(ob[i]) && ok(e[i])) o[i] = ob[i] - e[i];
  return { v: o };
});

X2('cumrsi', { pane: true, p: { rsi: 2, len: 2 }, plots: [['v', 'line', '#2962ff']], levels: [65, 35] }, function (C, q, L) {
  return { v: L.sum(L.rsi(C.c, q.rsi), q.len) };
});

X2('ibs', { pane: true, p: { sm: 3 }, plots: [['v', 'line', 'rgba(156,163,175,.6)'], ['s', 'line', '#38bdf8']], levels: [0.8, 0.5, 0.2], range: [0, 1] }, function (C, q, L) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > C.l[i]) o[i] = (C.c[i] - C.l[i]) / (C.h[i] - C.l[i]);
  return { v: o, s: L.sma(o, q.sm) };
});

X2('clv', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0], range: [-1, 1] }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > C.l[i]) o[i] = ((C.c[i] - C.l[i]) - (C.h[i] - C.c[i])) / (C.h[i] - C.l[i]);
  return { v: o };
});

X2('cgosc', { pane: true, p: { len: 10 }, b: { len: [2, 200] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, s = L.hl2(C.h, C.l), o = arr(n), t = arr(n);
  for (var i = q.len - 1; i < n; i++) {
    var nu = 0, de = 0;
    for (var k = 0; k < q.len; k++) { nu += (k + 1) * s[i - k]; de += s[i - k]; }
    if (de !== 0) o[i] = (q.len + 1) / 2 - nu / de;
  }
  for (i = 1; i < n; i++) t[i] = o[i - 1];
  return { v: o, trig: t };
});

X2('cyber', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 1, 1] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, p = L.hl2(C.h, C.l), s = arr(n), cy = arr(n), o = arr(n), t = arr(n), a = q.alpha, k1 = (1 - 0.5 * a) * (1 - 0.5 * a), k2 = 1 - a;
  for (var i = 0; i < n; i++) {
    if (i >= 3) s[i] = (p[i] + 2 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 6;
    if (i < 2) cy[i] = 0;
    else if (i < 7) cy[i] = (p[i] - 2 * p[i - 1] + p[i - 2]) / 4;
    else cy[i] = k1 * (s[i] - 2 * s[i - 1] + s[i - 2]) + 2 * k2 * cy[i - 1] - k2 * k2 * cy[i - 2];
    if (i >= 3) o[i] = cy[i];
    if (i >= 4) t[i] = cy[i - 1];
  }
  return { v: o, trig: t };
});

X2('roof', { pane: true, p: { hp: 48, ss: 10 }, b: { hp: [4, 500], ss: [2, 200] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var f = P4.ss(P4.hp2(C.c, q.hp), q.ss, 0), o = arr(f.length);
  for (var i = 3; i < f.length; i++) o[i] = f[i];
  return { v: o };
});

X2('ebsw', { pane: true, p: { hp: 40, ss: 10 }, b: { hp: [4, 500], ss: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [1, 0, -1], range: [-1, 1] }, function (C, q) {
  var f = P4.ss(P4.hp1(C.c, q.hp), q.ss, 0), n = f.length, o = arr(n);
  for (var i = 3; i < n; i++) {
    var w = (f[i] + f[i - 1] + f[i - 2]) / 3, pw = (f[i] * f[i] + f[i - 1] * f[i - 1] + f[i - 2] * f[i - 2]) / 3;
    if (pw > 0) o[i] = w / Math.sqrt(pw);
  }
  return { v: o };
});

X2('univ', { pane: true, p: { ss: 20 }, b: { ss: [2, 300] }, plots: [['v', 'line', '#f472b6']], levels: [0] }, function (C, q) {
  var n = C.c.length, wn = new Array(n), o = arr(n), pk = 0;
  for (var i = 0; i < n; i++) wn[i] = i >= 2 ? (C.c[i] - C.c[i - 2]) / 2 : 0;
  var f = P4.ss(wn, q.ss, 0);
  for (i = 0; i < n; i++) {
    pk *= 0.991; if (Math.abs(f[i]) > pk) pk = Math.abs(f[i]);
    if (i >= 3 && pk > 0) o[i] = f[i] / pk;
  }
  return { v: o };
});

X2('reflex', { pane: true, p: { len: 20 }, b: { len: [4, 300] }, plots: [['v', 'line', '#38bdf8']], levels: [0] }, function (C, q) {
  var n = C.c.length, f = P4.ss(C.c, Math.max(2, q.len / 2), 'x'), o = arr(n), ms = 0;
  for (var i = q.len; i < n; i++) {
    var sl = (f[i - q.len] - f[i]) / q.len, sm = 0;
    for (var k = 1; k <= q.len; k++) sm += f[i] + k * sl - f[i - k];
    sm /= q.len; ms = 0.04 * sm * sm + 0.96 * ms;
    if (ms > 0) o[i] = sm / Math.sqrt(ms);
  }
  return { v: o };
});

X2('tflex', { pane: true, p: { len: 20 }, b: { len: [4, 300] }, plots: [['v', 'line', '#34d399']], levels: [0] }, function (C, q) {
  var n = C.c.length, f = P4.ss(C.c, Math.max(2, q.len / 2), 'x'), o = arr(n), ms = 0;
  for (var i = q.len; i < n; i++) {
    var sm = 0;
    for (var k = 1; k <= q.len; k++) sm += f[i] - f[i - k];
    sm /= q.len; ms = 0.04 * sm * sm + 0.96 * ms;
    if (ms > 0) o[i] = sm / Math.sqrt(ms);
  }
  return { v: o };
});

X2('decosc', { pane: true, p: { hp: 125, hp2: 100 }, b: { hp: [4, 500], hp2: [4, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  var a = P4.hp2(C.c, q.hp2), b = P4.hp2(C.c, q.hp), n = C.c.length, o = arr(n);
  for (var i = 3; i < n; i++) if (C.c[i] !== 0) o[i] = 100 * (a[i] - b[i]) / C.c[i];
  return { v: o };
});

X2('cti', { pane: true, p: { len: 20 }, b: { len: [3, 300] }, plots: [['v', 'line', '#facc15']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  var n = C.c.length, o = arr(n), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, syy = 0, sxy = 0;
    for (var k = 0; k < m; k++) { var y = C.c[i - m + 1 + k]; sy += y; syy += y * y; sxy += k * y; }
    var d = (m * sxx - sx * sx) * (m * syy - sy * sy);
    if (d > 0) o[i] = Math.max(-1, Math.min(1, (m * sxy - sx * sy) / Math.sqrt(d)));
  }
  return { v: o };
});

X2('eacgo', { pane: true, p: {}, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, s = L.hl2(C.h, C.l), dc = P4.dcp(s), o = arr(n), t = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(dc[i])) continue;
    var m = Math.max(2, Math.min(25, Math.round(dc[i] / 2)));
    if (i < m - 1) continue;
    var nu = 0, de = 0;
    for (var k = 0; k < m; k++) { nu += (k + 1) * s[i - k]; de += s[i - k]; }
    if (de !== 0) o[i] = (m + 1) / 2 - nu / de;
  }
  for (i = 1; i < n; i++) t[i] = o[i - 1];
  return { v: o, trig: t };
});

X2('eot', { pane: true, p: { hp: 100, ss: 10, k1: 0.8, k2: 0.4 }, b: { hp: [4, 500], ss: [2, 200], k1: [0.1, 0.99, 1], k2: [0.01, 0.99, 1] }, plots: [['q1', 'line', '#34d399'], ['q2', 'line', '#ff5a4d']], levels: [0], range: [-1, 1] }, function (C, q) {
  var n = C.c.length, f = P4.ss(P4.hp2(C.c, q.hp), q.ss, 0), q1 = arr(n), q2 = arr(n), pk = 0;
  for (var i = 0; i < n; i++) {
    pk *= 0.991; if (Math.abs(f[i]) > pk) pk = Math.abs(f[i]);
    if (i < 3 || !(pk > 0)) continue;
    var x = f[i] / pk, d1 = q.k1 * x + 1, d2 = q.k2 * x + 1;
    if (Math.abs(d1) > 1e-9) q1[i] = (x + q.k1) / d1;
    if (Math.abs(d2) > 1e-9) q2[i] = (x + q.k2) / d2;
  }
  return { q1: q1, q2: q2 };
});

X2('esam', { pane: true, p: { ss: 10 }, b: { ss: [2, 200] }, plots: [['v', 'line', '#e879f9']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, dc = P4.dcp(L.hl2(C.h, C.l)), mo = new Array(n), o = arr(n), first = -1;
  for (var i = 0; i < n; i++) {
    mo[i] = 0;
    if (ok(dc[i]) && i - dc[i] >= 0) { mo[i] = C.c[i] - C.c[i - dc[i]]; if (first < 0) first = i; }
  }
  if (first < 0) return { v: o };
  var f = P4.ss(mo, q.ss, 0);
  for (i = first + 3; i < n; i++) o[i] = f[i];
  return { v: o };
});

X2('fdi', { pane: true, p: { len: 16 }, b: { len: [4, 200] }, plots: [['v', 'line', '#2dd4bf']], levels: [1.6, 1.5, 1.4], range: [1, 2] }, function (C, q) {
  var n = C.c.length, o = arr(n), hf = Math.floor(q.len / 2), w = 2 * hf, l2 = Math.log(2);
  for (var i = w - 1; i < n; i++) {
    var h1 = -Infinity, l1 = Infinity, h2 = -Infinity, l2b = Infinity;
    for (var k = 0; k < hf; k++) { if (C.h[i - k] > h1) h1 = C.h[i - k]; if (C.l[i - k] < l1) l1 = C.l[i - k]; }
    for (k = hf; k < w; k++) { if (C.h[i - k] > h2) h2 = C.h[i - k]; if (C.l[i - k] < l2b) l2b = C.l[i - k]; }
    var n1 = (h1 - l1) / hf, n2 = (h2 - l2b) / hf, n3 = (Math.max(h1, h2) - Math.min(l1, l2b)) / w;
    if (n1 + n2 > 0 && n3 > 0) o[i] = Math.max(1, Math.min(2, (Math.log(n1 + n2) - Math.log(n3)) / l2));
  }
  return { v: o };
});

X2('dco', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), sh = Math.floor(q.len / 2) + 1, o = arr(n);
  for (var i = sh; i < n; i++) if (ok(m[i]) && m[i] !== 0) o[i] = 100 * (C.c[i - sh] - m[i]) / m[i];
  return { v: o };
});

X2('hcc', { p: { scl: 10, scm: 1, mcl: 30, mcm: 3 }, b: { scl: [2, 200], mcl: [2, 300], scm: [0.1, 20, 1], mcm: [0.1, 20, 1] }, plots: [['mu', 'line', '#fb923c'], ['ml', 'line', '#fb923c'], ['su', 'line', '#38bdf8'], ['sl', 'line', '#38bdf8']], band: ['mu', 'ml', 'rgba(251,146,60,.06)'] }, function (C, q, L) {
  var n = C.c.length;
  function chan(len, mult) {
    var hf = Math.max(1, Math.floor(len / 2)), m = L.sma(C.c, hf), a = L.atr(C.h, C.l, C.c, hf), u = arr(n), d = arr(n);
    for (var i = hf; i < n; i++) if (ok(m[i - hf]) && ok(a[i - hf])) { u[i] = m[i - hf] + mult * a[i - hf]; d[i] = m[i - hf] - mult * a[i - hf]; }
    return { u: u, d: d };
  }
  var s = chan(q.scl, q.scm), m2 = chan(q.mcl, q.mcm);
  return { mu: m2.u, ml: m2.d, su: s.u, sl: s.d };
});

X2('atrp', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#f87171']] }, function (C, q, L) {
  var a = L.atr(C.h, C.l, C.c, q.len), o = arr(a.length);
  for (var i = 0; i < o.length; i++) if (ok(a[i]) && C.c[i] > 0) o[i] = 100 * a[i] / C.c[i];
  return { v: o };
});

X2('chvol', { pane: true, p: { len: 10, roc: 10 }, plots: [['v', 'line', '#60a5fa']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(L.map2(C.h, C.l, function (a, b) { return a - b; }), q.len), o = arr(n);
  for (var i = q.roc; i < n; i++) if (ok(e[i]) && ok(e[i - q.roc]) && e[i - q.roc] > 0) o[i] = 100 * (e[i] - e[i - q.roc]) / e[i - q.roc];
  return { v: o };
});

X2('ulcer', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.c, q.len), r2 = arr(n);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && hh[i] > 0) { var r = 100 * (C.c[i] - hh[i]) / hh[i]; r2[i] = r * r; }
  return { v: L.sma(r2, q.len).map(function (x) { return ok(x) ? Math.sqrt(x) : N; }) };
});

X2('seb', { p: { len: 21, mult: 2, sm: 3 }, b: { len: [3, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, m = q.len, fit = arr(n), se = arr(n), sk = m * (m - 1) / 2, skk = (m - 1) * m * (2 * m - 1) / 6, den = m * skk - sk * sk;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, sky = 0;
    for (var k = 0; k < m; k++) { var y = C.c[i - m + 1 + k]; sy += y; sky += k * y; }
    var b = den ? (m * sky - sk * sy) / den : 0, a = (sy - b * sk) / m, sse = 0;
    for (k = 0; k < m; k++) { var r = C.c[i - m + 1 + k] - a - b * k; sse += r * r; }
    fit[i] = a + b * (m - 1); se[i] = Math.sqrt(sse / (m - 2));
  }
  var mid = L.sma(fit, q.sm), sd = L.sma(se, q.sm), up = arr(n), lo = arr(n);
  for (i = 0; i < n; i++) if (ok(mid[i]) && ok(sd[i])) { up[i] = mid[i] + q.mult * sd[i]; lo[i] = mid[i] - q.mult * sd[i]; }
  return { up: up, mid: mid, lo: lo };
});

P4.ve = function (term, C, q, L) {
  var m = L.sma(term, q.len), f = Math.sqrt(P4.ann(C.t)), o = arr(m.length);
  for (var i = 0; i < o.length; i++) if (ok(m[i])) o[i] = 100 * Math.sqrt(Math.max(0, m[i])) * f;
  return { v: o };
};

X2('parkv', { pane: true, p: { len: 30 }, plots: [['v', 'line', '#38bdf8']] }, function (C, q, L) {
  var n = C.c.length, t = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0) { var x = Math.log(C.h[i] / C.l[i]); t[i] = x * x / (4 * Math.LN2); }
  return P4.ve(t, C, q, L);
});

X2('gkv', { pane: true, p: { len: 30 }, plots: [['v', 'line', '#a78bfa']] }, function (C, q, L) {
  var n = C.c.length, t = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0 && C.o[i] > 0 && C.c[i] > 0) {
    var x = Math.log(C.h[i] / C.l[i]), y = Math.log(C.c[i] / C.o[i]);
    t[i] = 0.5 * x * x - (2 * Math.LN2 - 1) * y * y;
  }
  return P4.ve(t, C, q, L);
});

X2('yzv', { pane: true, p: { len: 30 }, b: { len: [2, 500] }, plots: [['v', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, m = q.len, oo = arr(n), cc = arr(n), rs = arr(n), o = arr(n), f = Math.sqrt(P4.ann(C.t)), k = 0.34 / (1.34 + (m + 1) / (m - 1));
  for (var i = 1; i < n; i++) if (C.h[i] > 0 && C.l[i] > 0 && C.o[i] > 0 && C.c[i] > 0 && C.c[i - 1] > 0) {
    oo[i] = Math.log(C.o[i] / C.c[i - 1]); cc[i] = Math.log(C.c[i] / C.o[i]);
    rs[i] = Math.log(C.h[i] / C.c[i]) * Math.log(C.h[i] / C.o[i]) + Math.log(C.l[i] / C.c[i]) * Math.log(C.l[i] / C.o[i]);
  }
  for (i = m; i < n; i++) {
    var mo = 0, mc = 0, mr = 0, g = true;
    for (var j = 0; j < m; j++) { var a = i - j; if (!ok(oo[a]) || !ok(cc[a]) || !ok(rs[a])) { g = false; break; } mo += oo[a]; mc += cc[a]; mr += rs[a]; }
    if (!g) continue;
    mo /= m; mc /= m; mr /= m;
    var vo = 0, vc = 0;
    for (j = 0; j < m; j++) { vo += (oo[i - j] - mo) * (oo[i - j] - mo); vc += (cc[i - j] - mc) * (cc[i - j] - mc); }
    vo /= (m - 1); vc /= (m - 1);
    o[i] = 100 * Math.sqrt(Math.max(0, vo + k * vc + (1 - k) * mr)) * f;
  }
  return { v: o };
});

X2('atrb', { p: { len: 20, atr: 14, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), a = L.atr(C.h, C.l, C.c, q.atr), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(a[i])) { up[i] = m[i] + q.mult * a[i]; lo[i] = m[i] - q.mult * a[i]; }
  return { up: up, mid: m, lo: lo };
});

X2('starc', { p: { len: 6, atr: 15, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), a = L.atr(C.h, C.l, C.c, q.atr), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && ok(a[i])) { up[i] = m[i] + q.mult * a[i]; lo[i] = m[i] - q.mult * a[i]; }
  return { up: up, mid: m, lo: lo };
});

X2('fcb', { p: { n: 2 }, b: { n: [1, 20] }, plots: [['up', 'step', '#ff5a4d'], ['lo', 'step', '#34d399']] }, function (C, q) {
  var n = C.c.length, up = arr(n), lo = arr(n), u = N, d = N, r = q.n;
  for (var i = 0; i < n; i++) {
    var j = i - r;
    if (j >= r) {
      var fh = true, fl = true;
      for (var k = 1; k <= r; k++) {
        if (!(C.h[j] > C.h[j - k] && C.h[j] > C.h[j + k])) fh = false;
        if (!(C.l[j] < C.l[j - k] && C.l[j] < C.l[j + k])) fl = false;
      }
      if (fh) u = C.h[j]; if (fl) d = C.l[j];
    }
    up[i] = u; lo[i] = d;
  }
  return { up: up, lo: lo };
});

X2('accb', { p: { len: 20, mult: 4 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 0; i < n; i++) if (C.h[i] + C.l[i] > 0) {
    var w = q.mult * (C.h[i] - C.l[i]) / (C.h[i] + C.l[i]);
    u[i] = C.h[i] * (1 + w); d[i] = C.l[i] * (1 - w);
  }
  return { up: L.sma(u, q.len), mid: L.sma(C.c, q.len), lo: L.sma(d, q.len) };
});

X2('kco', { p: { len: 10, mult: 1 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, tp = arr(n), rg = arr(n), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) { tp[i] = (C.h[i] + C.l[i] + C.c[i]) / 3; rg[i] = C.h[i] - C.l[i]; }
  var m = L.sma(tp, q.len), w = L.sma(rg, q.len);
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(w[i])) { up[i] = m[i] + q.mult * w[i]; lo[i] = m[i] - q.mult * w[i]; }
  return { up: up, mid: m, lo: lo };
});

X2('autoenv', { p: { len: 26, win: 100, mult: 2.7 }, b: { win: [5, 500], mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(156,163,175,.05)'] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.len), dv = arr(n), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(e[i])) dv[i] = C.c[i] - e[i];
  var sd = L.stdev(dv, q.win);
  for (i = 0; i < n; i++) if (ok(e[i]) && ok(sd[i])) { up[i] = e[i] + q.mult * sd[i]; lo[i] = e[i] - q.mult * sd[i]; }
  return { up: up, mid: e, lo: lo };
});

X2('variance', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#60a5fa']] }, function (C, q, L) {
  return { v: L.stdev(C.c, q.len).map(function (x) { return ok(x) ? x * x : N; }) };
});

X2('therm', { pane: true, sparse: true, p: { len: 22, mult: 3 }, b: { mult: [0.1, 20, 1] }, plots: [['v', 'line', 'rgba(156,163,175,.6)'], ['ma', 'line', '#38bdf8'], ['hot', 'dots', '#ff5a4d']], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, t = arr(n), hot = arr(n);
  for (var i = 1; i < n; i++) t[i] = (C.h[i] < C.h[i - 1] && C.l[i] > C.l[i - 1]) ? 0 : Math.max(Math.abs(C.h[i] - C.h[i - 1]), Math.abs(C.l[i] - C.l[i - 1]));
  var e = L.ema(t, q.len);
  for (i = 0; i < n; i++) if (ok(e[i]) && t[i] > q.mult * e[i]) hot[i] = t[i];
  return { v: t, ma: e, hot: hot };
});

X2('tmf', { pane: true, p: { len: 21 }, plots: [['v', 'hist', '']], levels: [0.25, 0, -0.25] }, function (C, q, L) {
  var n = C.c.length, adv = arr(n), vv = arr(n);
  for (var i = 1; i < n; i++) {
    var th = Math.max(C.h[i], C.c[i - 1]), tl = Math.min(C.l[i], C.c[i - 1]);
    vv[i] = C.v[i]; adv[i] = th > tl ? C.v[i] * ((C.c[i] - tl) - (th - C.c[i])) / (th - tl) : 0;
  }
  var a = L.rma(adv, q.len), b = L.rma(vv, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = a[i] / b[i];
  return { v: o };
});

X2('vzo', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#2dd4bf']], levels: [60, 40, 5, -5, -40, -60] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) r[i] = C.c[i] > C.c[i - 1] ? C.v[i] : -C.v[i];
  var a = L.ema(r, q.len), b = L.ema(C.v, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

X2('pzo', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#facc15']], levels: [60, 40, 15, -15, -40, -60] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) r[i] = C.c[i] > C.c[i - 1] ? C.c[i] : -C.c[i];
  var a = L.ema(r, q.len), b = L.ema(C.c, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

X2('nvi', { pane: true, p: { len: 255 }, plots: [['v', 'line', '#60a5fa'], ['ma', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), x = 1000;
  if (n) o[0] = x;
  for (var i = 1; i < n; i++) {
    if (C.v[i] < C.v[i - 1] && C.c[i - 1] > 0) x = x * C.c[i] / C.c[i - 1];
    o[i] = x;
  }
  return { v: o, ma: L.ema(o, q.len) };
});
