/* batch 09: John Ehlers' DSP library (filters, cycle measurement, cycle oscillators); each written from its author's published method (no code copied) */
var B09 = {
  hl2: function (C) { var n = C.c.length, o = new Array(n); for (var i = 0; i < n; i++) o[i] = (C.h[i] + C.l[i]) / 2; return o; },
  cl: function (x, a, b) { return x < a ? a : x > b ? b : x; },
  med: function (a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; },
  deg: Math.PI / 180,
  /* SuperSmoother c1*(x+x1)/2 + c2*f1 + c3*f2; the first two bars are 0 (or the input when copy is true) */
  ssk: function (per) { var a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a; return [1 - c2 - c3, c2, c3]; },
  ss: function (x, per, copy) {
    var n = x.length, o = new Array(n), k = B09.ssk(per);
    for (var i = 0; i < n; i++) o[i] = i < 2 ? (copy ? x[i] : 0) : k[0] * (x[i] + x[i - 1]) / 2 + k[1] * o[i - 1] + k[2] * o[i - 2];
    return o;
  },
  /* Ultimate Smoother (TASC Apr 2024); the first two bars copy the input */
  us: function (x, per) {
    var n = x.length, o = new Array(n), a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a, c1 = (1 + c2 - c3) / 4;
    for (var i = 0; i < n; i++) o[i] = i < 2 ? x[i] : (1 - c1) * x[i] + (2 * c1 - c2) * x[i - 1] - (c1 + c3) * x[i - 2] + c2 * o[i - 1] + c3 * o[i - 2];
    return o;
  },
  /* two-pole high-pass (0.707 form) and one-pole high-pass, zero start */
  hp2: function (x, per) {
    var n = x.length, o = new Array(n), w = 0.707 * 2 * Math.PI / per, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w), b = (1 - a / 2) * (1 - a / 2), c = 1 - a;
    for (var i = 0; i < n; i++) o[i] = i < 2 ? 0 : b * (x[i] - 2 * x[i - 1] + x[i - 2]) + 2 * c * o[i - 1] - c * c * o[i - 2];
    return o;
  },
  hp1: function (x, per) {
    var n = x.length, o = new Array(n), w = 2 * Math.PI / per, a = (1 - Math.sin(w)) / Math.cos(w);
    for (var i = 0; i < n; i++) o[i] = i < 1 ? 0 : 0.5 * (1 + a) * (x[i] - x[i - 1]) + a * o[i - 1];
    return o;
  },
  /* two-pole bandpass on x[i]-x[i-2], zero start */
  bp: function (x, per, bw) {
    var n = x.length, o = new Array(n), l1 = Math.cos(2 * Math.PI / per), g1 = Math.cos(bw * 2 * Math.PI / per), s1 = 1 / g1 - Math.sqrt(Math.max(0, 1 / (g1 * g1) - 1));
    for (var i = 0; i < n; i++) o[i] = i < 2 ? 0 : 0.5 * (1 - s1) * (x[i] - x[i - 2]) + l1 * (1 + s1) * o[i - 1] - s1 * o[i - 2];
    return o;
  },
  /* Cyber Cycle (Cybernetic Analysis): zero for i<2, (p-2p1+p2)/4 for i<7, then the two-pole high-pass of the 4-bar smooth */
  cyber: function (p, a) {
    var n = p.length, s = new Array(n), cy = new Array(n), k1 = (1 - 0.5 * a) * (1 - 0.5 * a), k2 = 1 - a;
    for (var i = 0; i < n; i++) {
      s[i] = i >= 3 ? (p[i] + 2 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 6 : p[i];
      cy[i] = i < 2 ? 0 : i < 7 ? (p[i] - 2 * p[i - 1] + p[i - 2]) / 4 : k1 * (s[i] - 2 * s[i - 1] + s[i - 2]) + 2 * k2 * cy[i - 1] - k2 * k2 * cy[i - 2];
    }
    return { s: s, cy: cy };
  },
  /* Cycle Period of the cyber cycle (Cybernetic Analysis ch. 9) */
  cper: function (cy) {
    var n = cy.length, per = new Array(n), dp = new Array(n), ip = 0, pr = 0, q1p = 0, i1p = 0, d = 0;
    function g(j) { return j >= 0 ? cy[j] : 0; }
    for (var i = 0; i < n; i++) {
      var q1 = (0.0962 * g(i) + 0.5769 * g(i - 2) - 0.5769 * g(i - 4) - 0.0962 * g(i - 6)) * (0.5 + 0.08 * ip), i1 = g(i - 3);
      if (q1 !== 0 && q1p !== 0) { var den = 1 + (i1 * i1p) / (q1 * q1p); if (den !== 0) d = (i1 / q1 - i1p / q1p) / den; }
      if (d < 0.1) d = 0.1; if (d > 1.1) d = 1.1;
      dp[i] = d;
      var md = i < 4 ? d : B09.med(dp.slice(i - 4, i + 1)), dc = md === 0 ? 15 : 6.28318 / md + 0.5;
      ip = 0.33 * dc + 0.67 * ip; pr = 0.15 * ip + 0.85 * pr; per[i] = pr; q1p = q1; i1p = i1;
    }
    return per;
  },
  /* Hilbert transform pipeline (Rocket Science for Traders): mode 0 homodyne, 1 dual differentiator, 2 phase accumulation */
  ht: function (x, mode) {
    var n = x.length, sp = new Array(n), det = new Array(n), q1 = new Array(n), i1 = new Array(n), i2 = new Array(n), q2 = new Array(n), re = new Array(n), im = new Array(n);
    var per = new Array(n), sper = new Array(n), si1 = new Array(n), sq1 = new Array(n), ph = new Array(n), dph = new Array(n), ip = new Array(n), i;
    function hb(a, j) { return 0.0962 * a[j] + 0.5769 * a[j - 2] - 0.5769 * a[j - 4] - 0.0962 * a[j - 6]; }
    for (i = 0; i < n; i++) {
      sp[i] = i >= 3 ? (4 * x[i] + 3 * x[i - 1] + 2 * x[i - 2] + x[i - 3]) / 10 : 0;
      if (i < 6) { det[i] = q1[i] = i1[i] = i2[i] = q2[i] = re[i] = im[i] = per[i] = sper[i] = si1[i] = sq1[i] = ph[i] = dph[i] = ip[i] = 0; continue; }
      var pp = per[i - 1], adj = 0.075 * pp + 0.54, p;
      det[i] = hb(sp, i) * adj; q1[i] = hb(det, i) * adj; i1[i] = det[i - 3];
      i2[i] = q2[i] = re[i] = im[i] = si1[i] = sq1[i] = ph[i] = dph[i] = ip[i] = 0;
      if (mode < 2) {
        var ji = hb(i1, i) * adj, jq = hb(q1, i) * adj;
        i2[i] = 0.2 * (i1[i] - jq) + 0.8 * i2[i - 1]; q2[i] = 0.2 * (q1[i] + ji) + 0.8 * q2[i - 1];
        p = pp;
        if (mode === 0) {
          re[i] = 0.2 * (i2[i] * i2[i - 1] + q2[i] * q2[i - 1]) + 0.8 * re[i - 1];
          im[i] = 0.2 * (i2[i] * q2[i - 1] - q2[i] * i2[i - 1]) + 0.8 * im[i - 1];
          if (im[i] !== 0 && re[i] !== 0) p = 2 * Math.PI / Math.atan(im[i] / re[i]);
        } else {
          var v1 = q2[i] * (i2[i] - i2[i - 1]) - i2[i] * (q2[i] - q2[i - 1]);
          if (v1 > 0.01) p = 2 * Math.PI * (i2[i] * i2[i] + q2[i] * q2[i]) / v1;
        }
        if (p > 1.5 * pp) p = 1.5 * pp; if (p < 0.67 * pp) p = 0.67 * pp; if (p < 6) p = 6; if (p > 50) p = 50;
        per[i] = 0.2 * p + 0.8 * pp; sper[i] = 0.33 * per[i] + 0.67 * sper[i - 1];
      } else {
        si1[i] = 0.15 * i1[i] + 0.85 * si1[i - 1]; sq1[i] = 0.15 * q1[i] + 0.85 * sq1[i - 1];
        var f = ph[i - 1];
        if (Math.abs(si1[i]) > 0) {
          f = Math.atan(Math.abs(sq1[i] / si1[i])) / B09.deg;
          if (si1[i] < 0 && sq1[i] > 0) f = 180 - f; else if (si1[i] < 0 && sq1[i] < 0) f = 180 + f; else if (si1[i] > 0 && sq1[i] < 0) f = 360 - f;
        }
        ph[i] = f;
        var d = ph[i - 1] - f; if (ph[i - 1] < 90 && f > 270) d = 360 + ph[i - 1] - f;
        dph[i] = B09.cl(d, 7, 60);
        var ins = 0, sum = 0;
        for (var k = 0; k <= 40 && i - k >= 0; k++) { sum += dph[i - k]; if (sum > 360) { ins = k; break; } }
        ip[i] = ins === 0 ? ip[i - 1] : ins;
        per[i] = 0.25 * ip[i] + 0.75 * pp; sper[i] = per[i];
      }
    }
    return { sp: sp, i1: i1, q1: q1, per: per, sper: sper };
  },
  /* dominant cycle phase (TA-Lib HT_DCPHASE form) from the homodyne smooth period; computed from bar 50 */
  phase: function (h) {
    var n = h.sp.length, o = new Array(n), ph = 0;
    for (var i = 0; i < n; i++) {
      o[i] = N; var sp = h.sper[i]; if (i < 50 || !(sp > 0)) continue;
      var m = Math.floor(sp + 0.5), re = 0, im = 0;
      for (var k = 0; k < m; k++) { var w = 2 * Math.PI * k / m; re += Math.sin(w) * h.sp[i - k]; im += Math.cos(w) * h.sp[i - k]; }
      if (Math.abs(im) > 0) ph = Math.atan(re / im) / B09.deg; else if (re < 0) ph -= 90; else if (re > 0) ph += 90;
      ph += 90; ph += 360 / sp; if (im < 0) ph += 180; if (ph > 315) ph -= 360;
      o[i] = ph;
    }
    return o;
  },
  /* Pearson correlation of a[0..m-1] and b[0..m-1]; NaN when either side is flat */
  pear: function (xs, ys, m) {
    var sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (var k = 0; k < m; k++) { var x = xs[k], y = ys[k]; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; }
    var d = (m * sxx - sx * sx) * (m * syy - sy * sy);
    return d > 0 ? (m * sxy - sx * sy) / Math.sqrt(d) : N;
  },
  /* autocorrelation periodogram (Cycle Analytics ch. 8): roofing-filtered close and its dominant cycle */
  acp: function (c, lo, hi) {
    var n = c.length, f = B09.ss(B09.hp2(c, hi), lo), dc = new Array(n), corr = [], R = [], cs = [], sn = [], mx = 0, d = 0, p, N3, lag;
    for (lag = 0; lag <= hi; lag++) corr.push(0);
    for (p = lo; p <= hi; p++) { R[p] = 0; cs[p] = []; sn[p] = []; for (N3 = 3; N3 <= hi; N3++) { cs[p][N3] = Math.cos(2 * Math.PI * N3 / p); sn[p][N3] = Math.sin(2 * Math.PI * N3 / p); } }
    for (var i = 0; i < n; i++) {
      for (lag = 0; lag <= hi; lag++) {
        if (i - lag - 2 < 0) continue;
        var r = B09.pear([f[i], f[i - 1], f[i - 2]], [f[i - lag], f[i - lag - 1], f[i - lag - 2]], 3);
        if (r === r) corr[lag] = r;
      }
      mx *= 0.995;
      for (p = lo; p <= hi; p++) {
        var a = 0, b = 0;
        for (N3 = 3; N3 <= hi; N3++) { a += corr[N3] * cs[p][N3]; b += corr[N3] * sn[p][N3]; }
        var sq = a * a + b * b; R[p] = 0.2 * sq * sq + 0.8 * R[p]; if (R[p] > mx) mx = R[p];
      }
      var sx = 0, s = 0;
      if (mx > 0) for (p = lo; p <= hi; p++) { var w = R[p] / mx; if (w >= 0.5) { sx += p * w; s += w; } }
      if (s !== 0) d = sx / s; if (d < lo) d = lo;
      dc[i] = d;
    }
    return { f: f, dc: dc };
  },
  /* adaptive indicators of Cycle Analytics ch. 11: SuperSmoother (period lo) of a ratio held when undefined */
  adapt: function (c, lo, hi, kind) {
    var A = B09.acp(c, lo, hi), f = A.f, n = c.length, r = new Array(n), last = 0, o = arr(n);
    for (var i = 0; i < n; i++) {
      var dc = A.dc[i] + 1e-9, m, k;   /* a cycle that is one whole period must not drop a bar to rounding */
      if (kind === 'rsi') {
        m = Math.max(1, Math.floor(dc / 2));
        if (i - m >= 0) { var up = 0, dn = 0; for (k = 0; k < m; k++) { var df = f[i - k] - f[i - k - 1]; if (df > 0) up += df; else dn -= df; } if (up + dn !== 0) last = up / (up + dn); }
      } else {
        m = Math.max(2, Math.floor(dc));
        if (i - m + 1 >= 0) {
          var hh = -Infinity, ll = Infinity, sm = 0, md = 0;
          for (k = 0; k < m; k++) { var v = f[i - k]; if (v > hh) hh = v; if (v < ll) ll = v; sm += v; }
          if (kind === 'stoch') { if (hh > ll) last = (f[i] - ll) / (hh - ll); }
          else { sm /= m; for (k = 0; k < m; k++) md += Math.abs(f[i - k] - sm); md /= m; if (md > 0) last = (f[i] - sm) / (0.015 * md); }
        }
      }
      r[i] = last;
    }
    var s = B09.ss(r, lo);
    for (i = hi + 10; i < n; i++) o[i] = s[i];
    return o;
  },
  /* Cybernetic Analysis 'stochasticize' (v in -1..1, trigger .96*(v[1]+.02)) and 'Fisherize' (Fisher of the 4-3-2-1 smoothed stochastic) */
  stoch: function (x, len, fisher, from) {
    var n = x.length, v1 = arr(n), o = arr(n), t = arr(n), last = 0, i;
    for (i = from + len - 1; i < n; i++) {
      var hh = -Infinity, ll = Infinity;
      for (var k = 0; k < len; k++) { var v = x[i - k]; if (v > hh) hh = v; if (v < ll) ll = v; }
      if (hh > ll) last = (x[i] - ll) / (hh - ll);
      v1[i] = last;
    }
    for (i = from + len + 2; i < n; i++) {
      var v2 = (4 * v1[i] + 3 * v1[i - 1] + 2 * v1[i - 2] + v1[i - 3]) / 10;
      o[i] = fisher ? 0.5 * Math.log((1 + 1.98 * (v2 - 0.5)) / (1 - 1.98 * (v2 - 0.5))) : 2 * (v2 - 0.5);
      if (ok(o[i - 1])) t[i] = fisher ? o[i - 1] : 0.96 * (o[i - 1] + 0.02);
    }
    return { v: o, trig: t };
  },
  cg: function (p, len) {
    var n = p.length, o = arr(n);
    for (var i = len - 1; i < n; i++) { var nu = 0, de = 0; for (var k = 0; k < len; k++) { nu += (k + 1) * p[i - k]; de += p[i - k]; } if (de !== 0) o[i] = (len + 1) / 2 - nu / de; }
    return o;
  },
  /* Ehlers RVI parts: v1 = 1-2-2-1 weighted (c-o)/6, v2 = the same of (h-l), from bar 3 */
  rviv: function (C) {
    var n = C.c.length, a = new Array(n), b = new Array(n);
    for (var i = 0; i < n; i++) {
      if (i < 3) { a[i] = b[i] = 0; continue; }
      a[i] = ((C.c[i] - C.o[i]) + 2 * (C.c[i - 1] - C.o[i - 1]) + 2 * (C.c[i - 2] - C.o[i - 2]) + (C.c[i - 3] - C.o[i - 3])) / 6;
      b[i] = ((C.h[i] - C.l[i]) + 2 * (C.h[i - 1] - C.l[i - 1]) + 2 * (C.h[i - 2] - C.l[i - 2]) + (C.h[i - 3] - C.l[i - 3])) / 6;
    }
    return { a: a, b: b };
  },
  rvi: function (C, len) {
    var V = B09.rviv(C), n = C.c.length, o = arr(n), last = N;
    for (var i = len + 2; i < n; i++) { var nu = 0, de = 0; for (var k = 0; k < len; k++) { nu += V.a[i - k]; de += V.b[i - k]; } if (de !== 0) last = nu / de; o[i] = last; }
    return o;
  },
  /* Hann-weighted average over len bars (weights 1-cos(2πk/(len+1)), k=1 is the current bar) */
  hann: function (x, len) {
    var n = x.length, o = arr(n), w = [], sw = 0, k;
    for (k = 1; k <= len; k++) { w.push(1 - Math.cos(2 * Math.PI * k / (len + 1))); sw += w[k - 1]; }
    for (var i = len - 1; i < n; i++) { var s = 0; for (k = 0; k < len; k++) s += w[k] * x[i - k]; o[i] = s / sw; }
    return o;
  },
  /* Correlation Cycle (TASC Jun 2020): Pearson of the last len closes with a cosine (re) and a negative sine (im) of that period; held when flat */
  ccyc: function (c, len) {
    var n = c.length, re = arr(n), im = arr(n), lr = 0, li = 0, cs = [], sn = [], xs = [];
    for (var k = 0; k < len; k++) { cs.push(Math.cos(2 * Math.PI * k / len)); sn.push(-Math.sin(2 * Math.PI * k / len)); }
    for (var i = len - 1; i < n; i++) {
      for (k = 0; k < len; k++) xs[k] = c[i - k];
      var a = B09.pear(xs, cs, len), b = B09.pear(xs, sn, len);
      if (a === a) lr = a; if (b === b) li = b; re[i] = lr; im[i] = li;
    }
    return { re: re, im: im };
  },
  cross: function (a, b, i) { return ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  from: function (x, s) { var o = arr(x.length); for (var i = Math.max(0, s); i < x.length; i++) o[i] = x[i]; return o; }
};

/* ---------- filters on price ---------- */
X2('ehbw3', { p: { len: 20 }, b: { len: [3, 300] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) {
  var n = C.c.length, x = C.c, o = new Array(n), a = Math.exp(-Math.PI / q.len), b = 2 * a * Math.cos(1.738 * Math.PI / q.len), c = a * a;
  var k2 = b + c, k3 = -(c + b * c), k4 = c * c, k1 = (1 - b + c) * (1 - c) / 8;
  for (var i = 0; i < n; i++) o[i] = i < 3 ? x[i] : k1 * (x[i] + 3 * x[i - 1] + 3 * x[i - 2] + x[i - 3]) + k2 * o[i - 1] + k3 * o[i - 2] + k4 * o[i - 3];
  return { v: B09.from(o, 3) };
});

X2('ehss3', { p: { len: 20 }, b: { len: [3, 300] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var n = C.c.length, x = C.c, o = new Array(n), a = Math.exp(-Math.PI / q.len), b = 2 * a * Math.cos(1.738 * Math.PI / q.len), c = a * a;
  var k2 = b + c, k3 = -(c + b * c), k4 = c * c, k1 = 1 - k2 - k3 - k4;
  for (var i = 0; i < n; i++) o[i] = i < 3 ? x[i] : k1 * x[i] + k2 * o[i - 1] + k3 * o[i - 2] + k4 * o[i - 3];
  return { v: B09.from(o, 3) };
});

X2('ehalag', { p: { len: 20 }, b: { len: [3, 200] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, o = arr(n), df = arr(n), r = arr(n), al = N, l0 = 0, l1 = 0, l2 = 0, l3 = 0, f = N, i, k;
  for (i = 0; i < n; i++) {
    if (i >= 1) df[i] = Math.abs(p[i] - f);
    var flat = true;
    if (i >= q.len) {
      var hh = -Infinity, ll = Infinity;
      for (k = 0; k < q.len; k++) { if (df[i - k] > hh) hh = df[i - k]; if (df[i - k] < ll) ll = df[i - k]; }
      if (hh > ll) { r[i] = (df[i] - ll) / (hh - ll); flat = false; }
    }
    if (!flat && i >= 4 && ok(r[i - 1]) && ok(r[i - 2]) && ok(r[i - 3]) && ok(r[i - 4])) al = B09.med([r[i], r[i - 1], r[i - 2], r[i - 3], r[i - 4]]);
    if (!ok(al)) { l0 = l1 = l2 = l3 = f = p[i]; continue; }
    var n0 = al * p[i] + (1 - al) * l0, n1 = -(1 - al) * n0 + l0 + (1 - al) * l1, n2 = -(1 - al) * n1 + l1 + (1 - al) * l2, n3 = -(1 - al) * n2 + l2 + (1 - al) * l3;
    l0 = n0; l1 = n1; l2 = n2; l3 = n3; f = (l0 + 2 * l1 + 2 * l2 + l3) / 6; o[i] = f;
  }
  return { v: o };
});

X2('ehlead', { p: { ldal1: 0.25, ldal2: 0.33 }, b: { ldal1: [0.01, 1, 1], ldal2: [0.01, 1, 1] }, plots: [['lead', 'line', '#facc15'], ['ema', 'line', '#38bdf8']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, ld = new Array(n), nl = new Array(n), em = new Array(n);
  for (var i = 0; i < n; i++) {
    if (i === 0) { ld[i] = nl[i] = em[i] = p[i]; continue; }
    ld[i] = 2 * p[i] + (q.ldal1 - 2) * p[i - 1] + (1 - q.ldal1) * ld[i - 1];
    nl[i] = q.ldal2 * ld[i] + (1 - q.ldal2) * nl[i - 1];
    em[i] = 0.5 * p[i] + 0.5 * em[i - 1];
  }
  return { lead: B09.from(nl, 5), ema: B09.from(em, 5) };
});

X2('ehpma', { p: {}, plots: [['pred', 'line', '#34d399'], ['trig', 'line', '#ff5a4d']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'P+' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'P-' }] }, function (C) {
  var p = B09.hl2(C), n = p.length, w1 = arr(n), w2 = arr(n), pr = arr(n), tg = arr(n), buy = arr(n), sell = arr(n), i, k;
  function w7(x, j) { var s = 0; for (k = 0; k < 7; k++) s += (7 - k) * x[j - k]; return s / 28; }
  for (i = 6; i < n; i++) w1[i] = w7(p, i);
  for (i = 12; i < n; i++) { w2[i] = w7(w1, i); pr[i] = 2 * w1[i] - w2[i]; }
  for (i = 15; i < n; i++) tg[i] = (4 * pr[i] + 3 * pr[i - 1] + 2 * pr[i - 2] + pr[i - 3]) / 10;
  for (i = 16; i < n; i++) { if (B09.cross(pr, tg, i)) buy[i] = 1; else if (B09.cross(tg, pr, i)) sell[i] = 1; }
  return { pred: pr, trig: tg, buy: buy, sell: sell };
});

X2('ehfilt', { p: { len: 15 }, b: { len: [2, 50] }, plots: [['v', 'line', '#fb923c']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, L = q.len, sm = arr(n), d2 = arr(n), o = arr(n), i, k;
  for (i = 3; i < n; i++) sm[i] = (p[i] + 2 * p[i - 1] + 2 * p[i - 2] + p[i - 3]) / 6;
  for (i = L + 2; i < n; i++) { var s = 0; for (k = 1; k < L; k++) { var d = sm[i] - sm[i - k]; s += d * d; } d2[i] = s; }
  for (i = 2 * L + 1; i < n; i++) {
    var nu = 0, de = 0;
    for (k = 0; k < L; k++) { nu += d2[i - k] * sm[i - k]; de += d2[i - k]; }
    o[i] = de !== 0 ? nu / de : sm[i];
  }
  return { v: o };
});

X2('ehrmf', { p: { lpf: 12 }, b: { lpf: [3, 300] }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var c = C.c, n = c.length, o = arr(n), w = 2 * Math.PI / q.lpf, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w);
  for (var i = 4; i < n; i++) { var m = B09.med(c.slice(i - 4, i + 1)); o[i] = i === 4 ? m : a * m + (1 - a) * o[i - 1]; }
  return { v: o };
});

/* ---------- channels ---------- */
X2('ehuchan', { p: { len: 20, strlen: 20, mult: 1 }, b: { len: [2, 300], strlen: [2, 300], mult: [0.1, 10, 1] }, plots: [['up', 'line', '#34d399'], ['mid', 'line', '#facc15'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q) {
  var n = C.c.length, tr = new Array(n), up = arr(n), lo = arr(n), md = arr(n), i;
  for (i = 0; i < n; i++) tr[i] = i === 0 ? C.h[i] - C.l[i] : Math.max(C.h[i], C.c[i - 1]) - Math.min(C.l[i], C.c[i - 1]);
  var st = B09.us(tr, q.strlen), m = B09.us(C.c, q.len);
  for (i = Math.max(q.len, q.strlen); i < n; i++) { md[i] = m[i]; up[i] = m[i] + q.mult * st[i]; lo[i] = m[i] - q.mult * st[i]; }
  return { up: up, mid: md, lo: lo };
});

X2('ehubands', { p: { len: 20, mult: 1 }, b: { len: [2, 300], mult: [0.1, 10, 1] }, plots: [['up', 'line', '#34d399'], ['mid', 'line', '#c084fc'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(192,132,252,.05)'] }, function (C, q) {
  var c = C.c, n = c.length, m = B09.us(c, q.len), up = arr(n), lo = arr(n), md = arr(n);
  for (var i = q.len; i < n; i++) {
    var s = 0; for (var k = 0; k < q.len; k++) { var d = c[i - k] - m[i - k]; s += d * d; }
    var sd = Math.sqrt(s / q.len); md[i] = m[i]; up[i] = m[i] + q.mult * sd; lo[i] = m[i] - q.mult * sd;
  }
  return { up: up, mid: md, lo: lo };
});

/* ---------- Cybernetic Analysis oscillators ---------- */
X2('ehacyc', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 0.5, 1] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q) {
  var p = B09.hl2(C), n = p.length, X = B09.cyber(p, q.alpha), per = B09.cper(X.cy), s = X.s, ac = new Array(n), o = arr(n), t = arr(n);
  for (var i = 0; i < n; i++) {
    if (i < 2) { ac[i] = 0; continue; }
    if (i < 7) { ac[i] = (p[i] - 2 * p[i - 1] + p[i - 2]) / 4; continue; }
    var a = 2 / (per[i] + 1), k1 = (1 - 0.5 * a) * (1 - 0.5 * a), k2 = 1 - a;
    ac[i] = k1 * (s[i] - 2 * s[i - 1] + s[i - 2]) + 2 * k2 * ac[i - 1] - k2 * k2 * ac[i - 2];
  }
  for (i = 40; i < n; i++) { o[i] = ac[i]; t[i] = ac[i - 1]; }
  return { v: o, trig: t };
});

X2('ehcper', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 0.5, 1] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  return { v: B09.from(B09.cper(B09.cyber(B09.hl2(C), q.alpha).cy), 40) };
});

X2('ehscyc', { pane: true, p: { alpha: 0.07, stoch: 8 }, b: { alpha: [0.01, 1, 1], stoch: [2, 100] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [0.8, 0, -0.8], range: [-1, 1] }, function (C, q) {
  return B09.stoch(B09.cyber(B09.hl2(C), q.alpha).cy, q.stoch, false, 7);
});

X2('ehfcyc', { pane: true, p: { alpha: 0.07, stoch: 8 }, b: { alpha: [0.01, 1, 1], stoch: [2, 100] }, plots: [['v', 'line', '#38bdf8'], ['trig', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  return B09.stoch(B09.cyber(B09.hl2(C), q.alpha).cy, q.stoch, true, 7);
});

X2('ehscg', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [2, 100], stoch: [2, 100] }, plots: [['v', 'line', '#a78bfa'], ['trig', 'line', '#fb923c']], levels: [0.8, 0, -0.8], range: [-1, 1] }, function (C, q) {
  return B09.stoch(B09.cg(B09.hl2(C), q.len), q.stoch, false, q.len - 1);
});

X2('ehfcg', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [2, 100], stoch: [2, 100] }, plots: [['v', 'line', '#a78bfa'], ['trig', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  return B09.stoch(B09.cg(B09.hl2(C), q.len), q.stoch, true, q.len - 1);
});

X2('ehsrvi', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [1, 100], stoch: [2, 100] }, plots: [['v', 'line', '#2dd4bf'], ['trig', 'line', '#fb923c']], levels: [0.8, 0, -0.8], range: [-1, 1] }, function (C, q) {
  var r = B09.rvi(C, q.len), s = 0; while (s < r.length && !ok(r[s])) s++;
  return B09.stoch(r, q.stoch, false, s);
});

X2('ehfrvi', { pane: true, p: { len: 10, stoch: 8 }, b: { len: [1, 100], stoch: [2, 100] }, plots: [['v', 'line', '#2dd4bf'], ['trig', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  var r = B09.rvi(C, q.len), s = 0; while (s < r.length && !ok(r[s])) s++;
  return B09.stoch(r, q.stoch, true, s);
});

X2('eharvi', { pane: true, p: { alpha: 0.07 }, b: { alpha: [0.01, 0.5, 1] }, plots: [['v', 'line', '#2dd4bf'], ['trig', 'line', '#fb923c']], levels: [0] }, function (C, q) {
  var per = B09.cper(B09.cyber(B09.hl2(C), q.alpha).cy), V = B09.rviv(C), n = C.c.length, o = arr(n), t = arr(n), last = N;
  for (var i = 6; i < n; i++) {
    var m = Math.max(1, Math.floor((4 * per[i] + 3 * per[i - 1] + 2 * per[i - 2] + per[i - 3]) / 20));
    if (i - m + 1 < 3) continue;
    var nu = 0, de = 0; for (var k = 0; k < m; k++) { nu += V.a[i - k]; de += V.b[i - k]; }
    if (de !== 0) last = nu / de;
    if (i >= 40) { o[i] = last; t[i] = o[i - 1]; }
  }
  return { v: o, trig: t };
});

/* ---------- Hilbert transform family (Rocket Science for Traders; TA-Lib HT_*) on the close ---------- */
X2('htdcper', { pane: true, p: {}, plots: [['v', 'line', '#facc15']] }, function (C) {
  return { v: B09.from(B09.ht(C.c, 0).sper, 40) };
});

X2('htdcphase', { pane: true, p: {}, plots: [['v', 'line', '#38bdf8']], levels: [0], range: [-45, 315] }, function (C) {
  return { v: B09.phase(B09.ht(C.c, 0)) };
});

X2('htsine', { pane: true, p: {}, plots: [['sine', 'line', '#38bdf8'], ['lead', 'line', '#fb923c']], levels: [0], range: [-1, 1] }, function (C) {
  var ph = B09.phase(B09.ht(C.c, 0)), n = ph.length, s = arr(n), l = arr(n);
  for (var i = 50; i < n; i++) if (ok(ph[i])) { s[i] = Math.sin(ph[i] * B09.deg); l[i] = Math.sin((ph[i] + 45) * B09.deg); }
  return { sine: s, lead: l };
});

X2('httrend', { pane: true, p: {}, plots: [['v', 'step', '#34d399']], range: [0, 1] }, function (C) {
  var x = C.c, h = B09.ht(x, 0), ph = B09.phase(h), n = x.length, o = arr(n), it1 = 0, it2 = 0, it3 = 0, days = 0, ps = N, pl = N, pp = N;
  for (var i = 50; i < n; i++) {
    var sp = h.sper[i]; if (!ok(ph[i]) || !(sp > 0)) continue;
    var m = Math.floor(sp + 0.5), a = 0; for (var k = 0; k < m; k++) a += x[i - k]; if (m > 0) a /= m;
    var tl = (4 * a + 3 * it1 + 2 * it2 + it3) / 10; it3 = it2; it2 = it1; it1 = a;
    var s = Math.sin(ph[i] * B09.deg), l = Math.sin((ph[i] + 45) * B09.deg), tr = 1;
    if (ok(ps) && ((s > l && ps <= pl) || (s < l && ps >= pl))) { days = 0; tr = 0; }
    days++;
    if (days < 0.5 * sp) tr = 0;
    var d = ph[i] - pp; if (ok(d) && d > 0.67 * 360 / sp && d < 1.5 * 360 / sp) tr = 0;
    if (tl !== 0 && Math.abs((h.sp[i] - tl) / tl) >= 0.015) tr = 1;
    ps = s; pl = l; pp = ph[i];
    if (i >= 53) o[i] = tr;
  }
  return { v: o };
});

X2('htphasor', { pane: true, p: {}, plots: [['inph', 'line', '#38bdf8'], ['quad', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C) {
  var h = B09.ht(C.c, 0);
  return { inph: B09.from(h.i1, 40), quad: B09.from(h.q1, 40) };
});

X2('ehdualdiff', { pane: true, p: {}, plots: [['v', 'line', '#facc15']] }, function (C) {
  return { v: B09.from(B09.ht(B09.hl2(C), 1).sper, 40) };
});

X2('ehphacc', { pane: true, p: {}, plots: [['v', 'line', '#facc15']] }, function (C) {
  return { v: B09.from(B09.ht(B09.hl2(C), 2).sper, 60) };
});

X2('ehsnr', { pane: true, p: {}, plots: [['v', 'line', '#2dd4bf']], levels: [6] }, function (C) {
  var h = B09.ht(B09.hl2(C), 0), n = C.c.length, o = arr(n), rg = 0, s = 0;
  for (var i = 0; i < n; i++) {
    rg = i === 0 ? C.h[0] - C.l[0] : 0.1 * (C.h[i] - C.l[i]) + 0.9 * rg;
    var pw = h.i1[i] * h.i1[i] + h.q1[i] * h.q1[i];
    if (rg > 0 && pw > 0) s = 0.25 * (10 * Math.log(pw / (rg * rg)) / Math.LN10 + 6) + 0.75 * s;
    if (i >= 40) o[i] = s;
  }
  return { v: o };
});

/* ---------- spectral dominant cycle ---------- */
X2('ehacp', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var lo = Math.min(q.tmin, q.tmax - 2), A = B09.acp(C.c, lo, q.tmax);
  return { v: B09.from(A.dc, q.tmax + 10) };
});

X2('ehdft', { pane: true, p: { tmin: 8, tmax: 50, win: 50, hp: 40 }, b: { tmin: [4, 30], tmax: [20, 100], win: [20, 150], hp: [10, 200] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var p = B09.hl2(C), n = p.length, lo = Math.min(q.tmin, q.tmax - 2), hi = q.tmax, W = q.win, hp = B09.hp1(p, q.hp), cd = new Array(n), o = arr(n), cs = [], sn = [], pw = [], d = N, P, k;
  for (var i = 0; i < n; i++) cd[i] = i < 5 ? 0 : (hp[i] + 2 * hp[i - 1] + 3 * hp[i - 2] + 3 * hp[i - 3] + 2 * hp[i - 4] + hp[i - 5]) / 12;
  for (P = lo; P <= hi; P++) { cs[P] = []; sn[P] = []; for (k = 0; k < W; k++) { cs[P][k] = Math.cos(2 * Math.PI * k / P); sn[P][k] = Math.sin(2 * Math.PI * k / P); } }
  for (i = W + 4; i < n; i++) {
    var mx = 0;
    for (P = lo; P <= hi; P++) { var a = 0, b = 0; for (k = 0; k < W; k++) { a += cd[i - k] * cs[P][k]; b += cd[i - k] * sn[P][k]; } pw[P] = a * a + b * b; if (pw[P] > mx) mx = pw[P]; }
    var nu = 0, de = 0;
    if (mx > 0) for (P = lo; P <= hi; P++) { var db = -10 * Math.log(0.01 / (1 - 0.99 * pw[P] / mx)) / Math.LN10; if (db > 20) db = 20; if (db < 3) { nu += P * (3 - db); de += 3 - db; } }
    if (de !== 0) d = nu / de;
    if (i >= W + 10) o[i] = d;
  }
  return { v: o };
});

/* ---------- cycle and band-pass tools ---------- */
X2('ehvoss', { pane: true, p: { cyc: 20, vpred: 3, bw: 0.25 }, b: { cyc: [4, 200], vpred: [1, 10], bw: [0.05, 0.9, 1] }, plots: [['filt', 'line', '#38bdf8'], ['voss', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, f = new Array(n), v = new Array(n), ord = 3 * q.vpred, f1 = Math.cos(2 * Math.PI / q.cyc), g1 = Math.cos(q.bw * 2 * Math.PI / q.cyc), s1 = 1 / g1 - Math.sqrt(Math.max(0, 1 / (g1 * g1) - 1));
  for (var i = 0; i < n; i++) {
    if (i <= 5) { f[i] = v[i] = 0; continue; }
    f[i] = 0.5 * (1 - s1) * (c[i] - c[i - 2]) + f1 * (1 + s1) * f[i - 1] - s1 * f[i - 2];
    var sc = 0; for (var k = 0; k < ord; k++) { var j = i - (ord - k); sc += ((k + 1) / ord) * (j >= 0 ? v[j] : 0); }
    v[i] = ((3 + ord) / 2) * f[i] - sc;
  }
  return { filt: B09.from(f, 10), voss: B09.from(v, 10) };
});

X2('ehemd', { pane: true, p: { cyc: 20, bw: 0.5, emdfr: 0.1 }, b: { cyc: [4, 200], bw: [0.05, 1, 1], emdfr: [0.01, 1, 1] }, plots: [['mean', 'line', '#facc15'], ['pk', 'line', '#34d399'], ['vl', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q) {
  var p = B09.hl2(C), n = p.length, be = Math.cos(2 * Math.PI / q.cyc), ga = 1 / Math.cos(4 * Math.PI * q.bw / q.cyc), al = ga - Math.sqrt(Math.max(0, ga * ga - 1));
  var bp = new Array(n), pk = new Array(n), vl = new Array(n), mean = arr(n), ap = arr(n), av = arr(n), P = 0, V = 0, m = 2 * q.cyc, i, k;
  for (i = 0; i < n; i++) {
    bp[i] = i < 2 ? 0 : 0.5 * (1 - al) * (p[i] - p[i - 2]) + be * (1 + al) * bp[i - 1] - al * bp[i - 2];
    if (i >= 2) { if (bp[i - 1] > bp[i] && bp[i - 1] > bp[i - 2]) P = bp[i - 1]; if (bp[i - 1] < bp[i] && bp[i - 1] < bp[i - 2]) V = bp[i - 1]; }
    pk[i] = P; vl[i] = V;
  }
  for (i = Math.max(m, 50) - 1; i < n; i++) {
    var s = 0; for (k = 0; k < m; k++) s += bp[i - k]; mean[i] = s / m;
    var a = 0, b = 0; for (k = 0; k < 50; k++) { a += pk[i - k]; b += vl[i - k]; } ap[i] = q.emdfr * a / 50; av[i] = q.emdfr * b / 50;
  }
  return { mean: mean, pk: ap, vl: av };
});

X2('ehtvigor', { pane: true, p: { cyc: 20 }, b: { cyc: [6, 200] }, plots: [['v', 'line', '#34d399']], levels: [1, 0, -1], range: [-2, 2] }, function (C, q) {
  var c = C.c, n = c.length, P = q.cyc, bp = B09.bp(c, P, 0.1), qd = Math.floor(P / 4), o = arr(n);
  for (var i = P + qd - 1; i < n; i++) {
    var pw = 0; for (var k = 0; k < P; k++) pw += bp[i - k] * bp[i - k] + bp[i - k - qd] * bp[i - k - qd];
    var pp = 2 * 1.414 * Math.sqrt(pw / P);
    if (i >= 2 * P && pp > 0) o[i] = B09.cl((c[i] - c[i - P]) / pp, -2, 2);
  }
  return { v: o };
});

X2('ehccyc', { pane: true, p: { cyc: 20 }, b: { cyc: [4, 200] }, plots: [['re', 'line', '#38bdf8'], ['im', 'line', '#fb923c']], levels: [0], range: [-1, 1] }, function (C, q) {
  return B09.ccyc(C.c, q.cyc);
});

X2('ehcangle', { pane: true, p: { cyc: 20 }, b: { cyc: [4, 200] }, plots: [['ang', 'line', '#a78bfa']], levels: [0], range: [-180, 180],
  shapes: [{ key: 'tup', below: true, color: '#34d399', text: 'T+' }, { key: 'tdn', below: false, color: '#ff5a4d', text: 'T-' }] }, function (C, q) {
  var X = B09.ccyc(C.c, q.cyc), n = C.c.length, o = arr(n), up = arr(n), dn = arr(n), a = 0, ps = 0;
  for (var i = q.cyc - 1; i < n; i++) {
    var pa = a, r = X.re[i], m = X.im[i];
    if (m !== 0) { a = 90 + Math.atan(r / m) / B09.deg; if (m > 0) a -= 180; }
    if (pa - a < 270 && a < pa) a = pa;
    var st = Math.abs(a - pa) < 9 ? (a < 0 ? -1 : 1) : 0;
    if (i >= q.cyc) { o[i] = a; if (st === 1 && ps !== 1) up[i] = 1; if (st === -1 && ps !== -1) dn[i] = 1; }
    ps = st;
  }
  return { ang: o, tup: up, tdn: dn };
});

X2('ehtbpf', { pane: true, p: { cyc: 20, bw: 0.1, trlen: 10 }, b: { cyc: [4, 200], bw: [0.05, 0.9, 1], trlen: [3, 100] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, L = q.trlen, l1 = Math.cos(2 * Math.PI / q.cyc), g1 = Math.cos(q.bw * 2 * Math.PI / q.cyc), s1 = 1 / g1 - Math.sqrt(Math.max(0, 1 / (g1 * g1) - 1)), o = arr(n), t = new Array(L + 3);
  for (var i = L + 1; i < n; i++) {
    t[L + 2] = 0; t[L + 1] = 0;
    for (var k = L; k >= 1; k--) t[k] = 0.5 * (1 - s1) * (c[i - k + 1] - c[i - k - 1]) + l1 * (1 + s1) * t[k + 1] - s1 * t[k + 2];
    o[i] = t[1];
  }
  return { v: o };
});

X2('ehfsm', { pane: true, p: { cyc: 20, bw: 0.1 }, b: { cyc: [6, 200], bw: [0.05, 0.5, 1] }, plots: [['wave', 'line', '#38bdf8'], ['roc', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, F = q.cyc, b1 = B09.bp(c, F, q.bw), b2 = B09.bp(c, F / 2, q.bw), b3 = B09.bp(c, F / 3, q.bw), g = F / 6.28, wv = new Array(n), w = arr(n), r = arr(n), last = 0, i, k;
  function qd(b, j) { return j >= 1 ? g * (b[j] - b[j - 1]) : 0; }
  for (i = 0; i < n; i++) {
    if (i >= F - 1) {
      var p1 = 0, p2 = 0, p3 = 0;
      for (k = 0; k < F; k++) { var j = i - k, x1 = qd(b1, j), x2 = qd(b2, j), x3 = qd(b3, j); p1 += b1[j] * b1[j] + x1 * x1; p2 += b2[j] * b2[j] + x2 * x2; p3 += b3[j] * b3[j] + x3 * x3; }
      if (p1 !== 0) last = b1[i] + Math.sqrt(p2 / p1) * b2[i] + Math.sqrt(p3 / p1) * b3[i];
    }
    wv[i] = last;
  }
  for (i = 2 * F; i < n; i++) { w[i] = wv[i]; r[i] = (F / 12.57) * (wv[i] - wv[i - 2]); }
  return { wave: w, roc: r };
});

X2('ehspb', { pane: true, p: { fast: 40, slow: 60, win: 50 }, b: { fast: [5, 300], slow: [5, 300], win: [5, 300] }, plots: [['pb', 'line', '#38bdf8'], ['rp', 'line', 'rgba(156,163,175,.8)'], ['rn', 'line', 'rgba(156,163,175,.8)']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, a1 = 5 / q.fast, a2 = 5 / q.slow, pb = new Array(n), o = arr(n), rp = arr(n), rn = arr(n), i;
  for (i = 0; i < n; i++) pb[i] = i < 2 ? 0 : (a1 - a2) * c[i] + (a2 * (1 - a1) - a1 * (1 - a2)) * c[i - 1] + ((1 - a1) + (1 - a2)) * pb[i - 1] - (1 - a1) * (1 - a2) * pb[i - 2];
  for (i = Math.max(q.win - 1, 20); i < n; i++) {
    var s = 0; for (var k = 0; k < q.win; k++) s += pb[i - k] * pb[i - k];
    var r = Math.sqrt(s / q.win); o[i] = pb[i]; rp[i] = r; rn[i] = -r;
  }
  return { pb: o, rp: rp, rn: rn };
});

X2('ehrevema', { pane: true, p: { alpha: 0.1 }, b: { alpha: [0.01, 0.9, 1] }, plots: [['v', 'line', '#f472b6']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, a = q.alpha, cc = 1 - a, e = 0, pin = [], g = [], o = arr(n), k;
  for (k = 0; k < 8; k++) g.push(Math.pow(cc, Math.pow(2, k)));
  for (var i = 0; i < n; i++) {
    e = i === 0 ? c[0] : a * c[i] + cc * e;
    var x = e;
    for (k = 0; k < 8; k++) { var y = g[k] * x + (i === 0 ? x : pin[k]); pin[k] = x; x = y; }
    if (i >= 20) o[i] = e - a * x;
  }
  return { v: o };
});

/* ---------- oscillators ---------- */
X2('ehmadh', { pane: true, p: { short: 8, cyc: 27 }, b: { short: [2, 100], cyc: [4, 200] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  var lg = Math.floor(q.short + q.cyc / 2), f1 = B09.hann(C.c, q.short), f2 = B09.hann(C.c, lg), n = C.c.length, o = arr(n);
  for (var i = lg - 1; i < n; i++) if (f2[i] !== 0) o[i] = 100 * (f1[i] - f2[i]) / f2[i];
  return { v: o };
});

X2('ehusi', { pane: true, p: { len: 28 }, b: { len: [4, 300] }, plots: [['v', 'line', '#facc15']], levels: [0], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, su = new Array(n), sd = new Array(n), au = new Array(n), ad = new Array(n), o = arr(n), last = N, i;
  for (i = 0; i < n; i++) { var d = i ? c[i] - c[i - 1] : 0; su[i] = d > 0 ? d : 0; sd[i] = d < 0 ? -d : 0; }
  for (i = 0; i < n; i++) { var a = 0, b = 0; for (var k = 0; k < 4; k++) if (i - k >= 0) { a += su[i - k]; b += sd[i - k]; } au[i] = a / 4; ad[i] = b / 4; }
  var U = B09.us(au, q.len), D = B09.us(ad, q.len);
  for (i = 0; i < n; i++) { if (U[i] > 0 && D[i] > 0) last = (U[i] - D[i]) / (U[i] + D[i]); if (i >= q.len) o[i] = last; }
  return { v: o };
});

X2('eharsi', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#38bdf8']], levels: [0.7, 0.5, 0.3], range: [0, 1] }, function (C, q) {
  return { v: B09.adapt(C.c, Math.min(q.tmin, q.tmax - 2), q.tmax, 'rsi') };
});

X2('ehastoch', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#a78bfa']], levels: [0.8, 0.5, 0.2], range: [0, 1] }, function (C, q) {
  return { v: B09.adapt(C.c, Math.min(q.tmin, q.tmax - 2), q.tmax, 'stoch') };
});

X2('ehacci', { pane: true, p: { tmin: 10, tmax: 48 }, b: { tmin: [6, 30], tmax: [20, 100] }, plots: [['v', 'line', '#2dd4bf']], levels: [100, 0, -100] }, function (C, q) {
  return { v: B09.adapt(C.c, Math.min(q.tmin, q.tmax - 2), q.tmax, 'cci') };
});

X2('ehrmo', { pane: true, p: { lpf: 12, hp: 30 }, b: { lpf: [3, 300], hp: [4, 500] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var c = C.c, n = c.length, rm = arr(n), o = arr(n), w = 2 * Math.PI / q.lpf, a = (Math.cos(w) + Math.sin(w) - 1) / Math.cos(w);
  var w2 = 0.707 * 2 * Math.PI / q.hp, a2 = (Math.cos(w2) + Math.sin(w2) - 1) / Math.cos(w2), k1 = (1 - a2 / 2) * (1 - a2 / 2), k2 = 1 - a2, r = new Array(n), i;
  for (i = 4; i < n; i++) { var m = B09.med(c.slice(i - 4, i + 1)); rm[i] = i === 4 ? m : a * m + (1 - a) * rm[i - 1]; }
  for (i = 0; i < n; i++) r[i] = i < 6 ? 0 : k1 * (rm[i] - 2 * rm[i - 1] + rm[i - 2]) + 2 * k2 * r[i - 1] - k2 * k2 * r[i - 2];
  return { v: B09.from(r, 10) };
});

X2('ehnet', { pane: true, p: { rsi: 14, netlen: 14 }, b: { rsi: [2, 100], netlen: [2, 60] }, plots: [['rsi', 'line', 'rgba(156,163,175,.8)'], ['net', 'line', '#facc15']], levels: [0], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, R = arr(n), net = arr(n), last = 0, N2 = q.netlen, de = 0.5 * N2 * (N2 - 1), i, k;
  for (i = q.rsi; i < n; i++) {
    var cu = 0, cd = 0; for (k = 0; k < q.rsi; k++) { var d = c[i - k] - c[i - k - 1]; if (d > 0) cu += d; else if (d < 0) cd -= d; }
    if (cu + cd !== 0) last = (cu - cd) / (cu + cd); R[i] = last;
  }
  for (i = q.rsi + N2 - 1; i < n; i++) {
    var nu = 0;
    for (var a = 2; a <= N2; a++) for (var b = 1; b < a; b++) { var d2 = R[i - a + 1] - R[i - b + 1]; nu -= d2 > 0 ? 1 : d2 < 0 ? -1 : 0; }
    net[i] = nu / de;
  }
  return { rsi: R, net: net };
});

X2('rocketrsi', { pane: true, p: { rsi: 10, ss: 10 }, b: { rsi: [2, 100], ss: [2, 100] }, plots: [['v', 'line', '#fb923c']], levels: [2, 0, -2] }, function (C, q) {
  var c = C.c, n = c.length, L = q.rsi, mo = new Array(n), o = arr(n), last = 0, i;
  for (i = 0; i < n; i++) mo[i] = i >= L - 1 ? c[i] - c[i - L + 1] : 0;
  var f = B09.ss(mo, q.ss);
  for (i = L; i < n; i++) {
    var cu = 0, cd = 0; for (var k = 0; k < L; k++) { var d = f[i - k] - f[i - k - 1]; if (d > 0) cu += d; else if (d < 0) cd -= d; }
    if (cu + cd !== 0) last = B09.cl((cu - cd) / (cu + cd), -0.999, 0.999);
    if (i >= 2 * L + q.ss) o[i] = 0.5 * Math.log((1 + last) / (1 - last));
  }
  return { v: o };
});

X2('ehrsih', { pane: true, p: { len: 14 }, b: { len: [2, 100] }, plots: [['v', 'line', '#38bdf8']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, L = q.len, o = arr(n), w = [], last = 0;
  for (var k = 1; k <= L; k++) w.push(1 - Math.cos(2 * Math.PI * k / (L + 1)));
  for (var i = L; i < n; i++) {
    var cu = 0, cd = 0; for (k = 1; k <= L; k++) { var d = c[i - k + 1] - c[i - k]; if (d > 0) cu += w[k - 1] * d; else if (d < 0) cd -= w[k - 1] * d; }
    if (cu + cd !== 0) last = (cu - cd) / (cu + cd); o[i] = last;
  }
  return { v: o };
});

X2('ehelegant', { pane: true, p: { ss: 20 }, b: { ss: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  var c = C.c, n = c.length, dv = new Array(n), fi = new Array(n), i;
  for (i = 0; i < n; i++) { dv[i] = i >= 2 ? c[i] - c[i - 2] : 0; fi[i] = 0; }
  for (i = 51; i < n; i++) { var s = 0; for (var k = 0; k < 50; k++) s += dv[i - k] * dv[i - k]; var r = Math.sqrt(s / 50); if (r > 0) fi[i] = Math.tanh(dv[i] / r); }
  return { v: B09.from(B09.ss(fi, q.ss), 55) };
});

X2('ehfdso', { pane: true, p: { len: 40 }, b: { len: [4, 300] }, plots: [['v', 'line', '#2dd4bf']], levels: [2, 0, -2] }, function (C, q) {
  var c = C.c, n = c.length, z = new Array(n), o = arr(n), last = N, i;
  for (i = 0; i < n; i++) z[i] = i >= 2 ? c[i] - c[i - 2] : 0;
  var f = B09.ss(z, 0.5 * q.len);
  for (i = q.len - 1; i < n; i++) {
    var s = 0; for (var k = 0; k < q.len; k++) s += f[i - k] * f[i - k];
    var r = Math.sqrt(s / q.len);
    if (r > 0) { var x = f[i] / r; if (Math.abs(x) < 2) last = 0.5 * Math.log((1 + x / 2) / (1 - x / 2)); }
    if (i >= q.len + 2) o[i] = last;
  }
  return { v: o };
});
