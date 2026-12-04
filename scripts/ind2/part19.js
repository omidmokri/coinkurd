/* batch 19: statistics and quant measures; each written from its author's published method (no code copied) */
var B19 = {
  /* log and simple returns of the close (NaN at bar 0 and where a price is not positive) */
  lr: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) if (c[i] > 0 && c[i - 1] > 0) o[i] = Math.log(c[i] / c[i - 1]); return o; },
  sr: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) if (c[i - 1] > 0) o[i] = c[i] / c[i - 1] - 1; return o; },
  /* o[i] = f(window of the last n values, i) where all n are defined; only finite results are kept */
  roll: function (x, n, f) {
    var o = arr(x.length), run = 0;
    for (var i = 0; i < x.length; i++) {
      if (ok(x[i])) run++; else run = 0;
      if (run < n) continue;
      var v = f(x.slice(i - n + 1, i + 1), i);
      if (ok(v)) o[i] = v;
    }
    return o;
  },
  mean: function (w) { var s = 0; for (var k = 0; k < w.length; k++) s += w[k]; return s / w.length; },
  /* population central moments */
  cm: function (w) {
    var n = w.length, m = B19.mean(w), m2 = 0, m3 = 0, m4 = 0;
    for (var k = 0; k < n; k++) { var d = w[k] - m, d2 = d * d; m2 += d2; m3 += d2 * d; m4 += d2 * d2; }
    return { m: m, m2: m2 / n, m3: m3 / n, m4: m4 / n };
  },
  srt: function (w) { return w.slice().sort(function (a, b) { return a - b; }); },
  /* quantile of a sorted array, linear interpolation between order statistics (position p·(n−1)) */
  q: function (s, p) { var pos = p * (s.length - 1), lo = Math.floor(pos), f = pos - lo; return lo + 1 < s.length ? s[lo] + (s[lo + 1] - s[lo]) * f : s[lo]; },
  med: function (w) { return B19.q(B19.srt(w), 0.5); },
  /* least squares of y on x = 0..n−1: slope b, intercept a, residuals e and the centred sums */
  ols: function (y) {
    var n = y.length, mx = (n - 1) / 2, my = B19.mean(y), sxx = 0, sxy = 0, syy = 0, k;
    for (k = 0; k < n; k++) { var dx = k - mx, dy = y[k] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    var b = sxy / sxx, a = my - b * mx, e = new Array(n);
    for (k = 0; k < n; k++) e[k] = y[k] - a - b * k;
    return { b: b, a: a, sxx: sxx, sxy: sxy, syy: syy, e: e };
  },
  /* AR(1) regression y[t] = a + b·y[t−1] over the n−1 pairs of a window: b, a, residual sum of squares, centred sum of the lagged values */
  ar: function (y) {
    var m = y.length - 1, mx = 0, mz = 0, sxx = 0, sxz = 0, sse = 0, k;
    for (k = 0; k < m; k++) { mx += y[k]; mz += y[k + 1]; }
    mx /= m; mz /= m;
    for (k = 0; k < m; k++) { var dx = y[k] - mx; sxx += dx * dx; sxz += dx * (y[k + 1] - mz); }
    if (!(sxx > 0)) return null;
    var b = sxz / sxx, a = mz - b * mx;
    for (k = 0; k < m; k++) { var e = y[k + 1] - a - b * y[k]; sse += e * e; }
    return { b: b, a: a, sse: sse, sxx: sxx, m: m };
  },
  /* drawdowns (fractions ≥ 0) of a window of closes from the running peak since the window's first bar */
  dd: function (w) { var o = new Array(w.length), pk = w[0]; for (var k = 0; k < w.length; k++) { if (w[k] > pk) pk = w[k]; o[k] = pk > 0 ? 1 - w[k] / pk : 0; } return o; },
  /* bars per year from the bar spacing (365-day year: crypto trades every day) */
  ppy: function (t) { return 365 * 86400 / L.barSec(t); },
  /* return over a window, annualised (compound) when ann = 1 */
  ret: function (w, ann, ppy) { var r = w[w.length - 1] / w[0]; return ann ? Math.pow(r, ppy / (w.length - 1)) - 1 : r - 1; },
  /* standard normal cumulative distribution (Hart's double-precision rational approximation, as given by G. West) */
  ncdf: function (x) {
    var a = Math.abs(x), c;
    if (a > 37) c = 0;
    else {
      var e = Math.exp(-a * a / 2);
      if (a < 7.07106781186547) {
        var b = 3.52624965998911e-2 * a + 0.700383064443688;
        b = b * a + 6.37396220353165; b = b * a + 33.912866078383; b = b * a + 112.079291497871; b = b * a + 221.213596169931; b = b * a + 220.206867912376;
        c = e * b;
        b = 8.83883476483184e-2 * a + 1.75566716318264;
        b = b * a + 16.064177579207; b = b * a + 86.7807322029461; b = b * a + 296.564248779674; b = b * a + 637.333633378831; b = b * a + 793.826512519948; b = b * a + 440.413735824752;
        c = c / b;
      } else {
        var d = a + 0.65; d = a + 4 / d; d = a + 3 / d; d = a + 2 / d; d = a + 1 / d;
        c = e / d / 2.506628274631;
      }
    }
    return x > 0 ? 1 - c : c;
  },
  /* average of the returns in the lower (side −1) or upper (side +1) tail cut at quantile p of the sorted window */
  tail: function (s, p, side) {
    var th = B19.q(s, p), t = 0, cnt = 0;
    for (var k = 0; k < s.length; k++) if (side < 0 ? s[k] <= th : s[k] >= th) { t += s[k]; cnt++; }
    return cnt ? t / cnt : N;
  },
  up: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) o[i] = c[i] > c[i - 1] ? 1 : 0; return o; },
  ci: function (v, x) { var n = v.length, a = arr(n), b = arr(n); for (var i = 0; i < n; i++) if (ok(v[i])) { a[i] = x; b[i] = -x; } return { a: a, b: b }; }
};

/* ---------- distribution of returns ---------- */
X2('zscoreret', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [2, 0, -2] }, function (C, q, L) {
  var r = B19.lr(C.c), m = L.sma(r, q.len), s = L.stdev(r, q.len), n = r.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(r[i]) && ok(m[i]) && ok(s[i]) && s[i] > 0) o[i] = (r[i] - m[i]) / s[i];
  return { v: o };
});

X2('kurtosis', { pane: true, p: { len: 30 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#f472b6']], levels: [0] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) { var m = B19.cm(w); return m.m2 > 0 ? m.m4 / (m.m2 * m.m2) - 3 : N; }) };
});

X2('jarquebera', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#fb923c']], levels: [5.99] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var m = B19.cm(w); if (!(m.m2 > 0)) return N;
    var s = m.m3 / Math.pow(m.m2, 1.5), k = m.m4 / (m.m2 * m.m2);
    return w.length / 6 * (s * s + (k - 3) * (k - 3) / 4);
  }) };
});

X2('tukeyfence', { pane: true, sparse: true, p: { len: 100, mult: 1.5 }, b: { len: [10, 1000], mult: [0.5, 5, 1] }, plots: [['v', 'hist', ''], ['up', 'line', 'rgba(156,163,175,.7)'], ['lo', 'line', 'rgba(156,163,175,.7)'], ['ext', 'dots', '#facc15']], levels: [0] }, function (C, q) {
  var r = B19.lr(C.c), n = r.length, v = arr(n), up = arr(n), lo = arr(n), ext = arr(n), run = 0;
  for (var i = 0; i < n; i++) {
    if (ok(r[i])) run++; else run = 0;
    if (run < q.len) continue;
    var s = B19.srt(r.slice(i - q.len + 1, i + 1)), q1 = B19.q(s, 0.25), q3 = B19.q(s, 0.75), iq = q3 - q1;
    v[i] = 100 * r[i]; up[i] = 100 * (q3 + q.mult * iq); lo[i] = 100 * (q1 - q.mult * iq);
    if (r[i] > q3 + q.mult * iq || r[i] < q1 - q.mult * iq) ext[i] = v[i];
  }
  return { v: v, up: up, lo: lo, ext: ext };
});

X2('hilltail', { pane: true, p: { len: 100, hillk: 10 }, b: { len: [20, 1000], hillk: [2, 200] }, plots: [['v', 'line', '#a78bfa']], levels: [3, 2] }, function (C, q) {
  var k = Math.min(q.hillk, q.len - 1);
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var s = w.map(Math.abs).sort(function (a, b) { return b - a; }), xk = s[k], t = 0;
    if (!(xk > 0)) return N;
    for (var j = 0; j < k; j++) t += Math.log(s[j] / xk);
    t /= k; return t > 0 ? 1 / t : N;
  }) };
});

/* ---------- dependence and randomness tests ---------- */
X2('autocorr', { pane: true, p: { len: 50, acflag: 1 }, b: { len: [10, 1000], acflag: [1, 50] }, plots: [['v', 'hist', ''], ['up', 'line', 'rgba(156,163,175,.7)'], ['dn', 'line', 'rgba(156,163,175,.7)']], levels: [0], range: [-1, 1] }, function (C, q) {
  var lag = Math.min(q.acflag, q.len - 2);
  var v = B19.roll(B19.lr(C.c), q.len, function (w) {
    var n = w.length, m = B19.mean(w), d = 0, s = 0, j;
    for (j = 0; j < n; j++) d += (w[j] - m) * (w[j] - m);
    for (j = lag; j < n; j++) s += (w[j] - m) * (w[j - lag] - m);
    return d > 0 ? s / d : N;
  }), b = B19.ci(v, 1.96 / Math.sqrt(q.len));
  return { v: v, up: b.a, dn: b.b };
});

X2('ljungbox', { pane: true, p: { len: 100, lblags: 10 }, b: { len: [20, 1000], lblags: [1, 50] }, plots: [['v', 'line', '#38bdf8'], ['crit', 'line', '#ff5a4d']] }, function (C, q) {
  var h = Math.min(q.lblags, q.len - 2), z = 1.6448536269514722, cr = h * Math.pow(1 - 2 / (9 * h) + z * Math.sqrt(2 / (9 * h)), 3);
  var v = B19.roll(B19.lr(C.c), q.len, function (w) {
    var n = w.length, m = B19.mean(w), d = 0, qs = 0, j, k;
    for (j = 0; j < n; j++) d += (w[j] - m) * (w[j] - m);
    if (!(d > 0)) return N;
    for (k = 1; k <= h; k++) { var s = 0; for (j = k; j < n; j++) s += (w[j] - m) * (w[j - k] - m); var rho = s / d; qs += rho * rho / (n - k); }
    return n * (n + 2) * qs;
  });
  return { v: v, crit: B19.ci(v, cr).a };
});

X2('varratio', { pane: true, p: { len: 100, vrq: 4 }, b: { len: [20, 1000], vrq: [2, 50] }, plots: [['v', 'line', '#2dd4bf']], levels: [1] }, function (C, q) {
  var k = Math.min(q.vrq, Math.floor(q.len / 2));
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var n = w.length, m = B19.mean(w), s1 = 0, sq = 0, cnt = 0, s = 0, j;
    for (j = 0; j < n; j++) s1 += (w[j] - m) * (w[j] - m);
    s1 /= n; if (!(s1 > 0)) return N;
    for (j = 0; j < n; j++) { s += w[j]; if (j >= k) s -= w[j - k]; if (j >= k - 1) { sq += (s - k * m) * (s - k * m); cnt++; } }
    return sq / cnt / (k * s1);
  }) };
});

X2('runstest', { pane: true, p: { len: 50 }, b: { len: [10, 1000] }, plots: [['v', 'hist', '']], levels: [1.96, 0, -1.96] }, function (C, q, L) {
  return { v: B19.roll(L.change(C.c), q.len, function (w) {
    var n1 = 0, n2 = 0, runs = 0, prev = 0;
    for (var k = 0; k < w.length; k++) {
      var s = w[k] > 0 ? 1 : w[k] < 0 ? -1 : 0; if (!s) continue;
      if (s > 0) n1++; else n2++;
      if (s !== prev) runs++; prev = s;
    }
    var n = n1 + n2; if (!n1 || !n2 || n < 2) return N;
    var mu = 2 * n1 * n2 / n + 1, va = 2 * n1 * n2 * (2 * n1 * n2 - n) / (n * n * (n - 1));
    return va > 0 ? (runs - mu) / Math.sqrt(va) : N;
  }) };
});

X2('markovud', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['uu', 'line', '#34d399'], ['du', 'line', '#ff5a4d']], levels: [50], range: [0, 100] }, function (C, q) {
  var u = B19.up(C.c), n = u.length, uu = arr(n), du = arr(n);
  for (var i = q.len + 1; i < n; i++) {
    var a = 0, a1 = 0, b = 0, b1 = 0;
    for (var t = i - q.len + 1; t <= i; t++) { if (u[t - 1]) { a++; if (u[t]) a1++; } else { b++; if (u[t]) b1++; } }
    if (a) uu[i] = 100 * a1 / a;
    if (b) du[i] = 100 * b1 / b;
  }
  return { uu: uu, du: du };
});

X2('lzcomplex', { pane: true, p: { len: 64 }, b: { len: [16, 500] }, plots: [['v', 'line', '#e879f9']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.up(C.c), q.len, function (s) {
    /* Lempel-Ziv (1976) complexity counted with the Kaspar-Schuster scan, normalised by n / log2(n) */
    var n = s.length, i = 0, k = 1, l = 1, c = 1, km = 1;
    for (;;) {
      if (s[i + k - 1] === s[l + k - 1]) { k++; if (l + k > n) { c++; break; } }
      else {
        if (k > km) km = k;
        i++;
        if (i === l) { c++; l += km; if (l + 1 > n) break; i = 0; k = 1; km = 1; } else k = 1;
      }
    }
    return c * Math.log(n) / Math.LN2 / n;
  }) };
});

/* ---------- complexity: entropy and fractal dimension ---------- */
X2('shannonent', { pane: true, p: { len: 50, entbins: 10 }, b: { len: [10, 1000], entbins: [2, 100] }, plots: [['v', 'line', '#facc15']], levels: [0.8], range: [0, 1] }, function (C, q) {
  var nb = q.entbins;
  return { v: B19.roll(B19.lr(C.c), q.len, function (w) {
    var mn = Infinity, mx = -Infinity, k, cnt = new Array(nb).fill(0), h = 0;
    for (k = 0; k < w.length; k++) { if (w[k] < mn) mn = w[k]; if (w[k] > mx) mx = w[k]; }
    if (!(mx > mn)) return 0;
    for (k = 0; k < w.length; k++) cnt[Math.min(nb - 1, Math.floor((w[k] - mn) / (mx - mn) * nb))]++;
    for (k = 0; k < nb; k++) if (cnt[k]) { var p = cnt[k] / w.length; h -= p * Math.log(p); }
    return h / Math.log(nb);
  }) };
});

X2('sampleent', { pane: true, p: { len: 60, entr: 0.2 }, b: { len: [10, 300], entr: [0.05, 2, 1] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (x) {
    var n = x.length, r = q.entr * Math.sqrt(B19.cm(x).m2), mt = n - 2, A = 0, B = 0;
    for (var i = 0; i < mt; i++) for (var j = i + 1; j < mt; j++) {
      if (Math.abs(x[i] - x[j]) <= r && Math.abs(x[i + 1] - x[j + 1]) <= r) { B++; if (Math.abs(x[i + 2] - x[j + 2]) <= r) A++; }
    }
    return A > 0 && B > 0 ? -Math.log(A / B) : N;
  }) };
});

X2('approxent', { pane: true, p: { len: 60, entr: 0.2 }, b: { len: [10, 300], entr: [0.05, 2, 1] }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (x) {
    /* Pincus: phi(m) = mean of ln(share of templates within r of template i, itself included), ApEn = phi(2) − phi(3) */
    var n = x.length, r = q.entr * Math.sqrt(B19.cm(x).m2), n2 = n - 1, n3 = n - 2, c2 = new Array(n2).fill(1), c3 = new Array(n3).fill(1), i, j, p2 = 0, p3 = 0;
    for (i = 0; i < n2; i++) for (j = i + 1; j < n2; j++) {
      if (Math.abs(x[i] - x[j]) > r || Math.abs(x[i + 1] - x[j + 1]) > r) continue;
      c2[i]++; c2[j]++;
      if (j < n3 && Math.abs(x[i + 2] - x[j + 2]) <= r) { c3[i]++; c3[j]++; }
    }
    for (i = 0; i < n2; i++) p2 += Math.log(c2[i] / n2);
    for (i = 0; i < n3; i++) p3 += Math.log(c3[i] / n3);
    return p2 / n2 - p3 / n3;
  }) };
});

X2('permentropy', { pane: true, p: { len: 50, pemord: 3 }, b: { len: [10, 1000], pemord: [3, 6] }, plots: [['v', 'line', '#fb923c']], levels: [0.9], range: [0, 1] }, function (C, q) {
  var d = q.pemord, nf = 1; for (var f = 2; f <= d; f++) nf *= f;
  var len = Math.max(q.len, d + 1);
  return { v: B19.roll(C.c, len, function (w) {
    var cnt = {}, np = w.length - d + 1, h = 0, key;
    for (var t = 0; t < np; t++) {
      key = 0;
      for (var a = 0; a < d; a++) { var rk = 0; for (var b = 0; b < d; b++) if (w[t + b] < w[t + a] || (w[t + b] === w[t + a] && b < a)) rk++; key = key * d + rk; }
      cnt[key] = (cnt[key] || 0) + 1;
    }
    for (key in cnt) { var p = cnt[key] / np; h -= p * Math.log(p); }
    return h / Math.log(nf);
  }) };
});

X2('sevcikfd', { pane: true, p: { len: 30 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [1.5], range: [1, 2] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var n = w.length, mn = Math.min.apply(null, w), mx = Math.max.apply(null, w), dx = 1 / (n - 1), s = 0;
    if (!(mx > mn)) return N;
    for (var k = 1; k < n; k++) { var dy = (w[k] - w[k - 1]) / (mx - mn); s += Math.sqrt(dy * dy + dx * dx); }
    return 1 + (Math.log(s) + Math.LN2) / Math.log(2 * (n - 1));
  }) };
});

X2('katzfd', { pane: true, p: { len: 30 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#a78bfa']], levels: [1.5] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var n = w.length - 1, s = 0, d = 0;
    for (var k = 1; k <= n; k++) { s += Math.abs(w[k] - w[k - 1]); var e = Math.abs(w[k] - w[0]); if (e > d) d = e; }
    if (!(s > 0) || !(d > 0)) return N;
    var ln = Math.log10(n), den = ln + Math.log10(d / s);
    return den > 1e-9 ? ln / den : N;
  }) };
});

X2('higuchifd', { pane: true, p: { len: 100, higk: 10 }, b: { len: [20, 1000], higk: [2, 50] }, plots: [['v', 'line', '#f472b6']], levels: [1.5], range: [1, 2] }, function (C, q) {
  var km = Math.max(2, Math.min(q.higk, Math.floor(q.len / 2)));
  return { v: B19.roll(C.c, q.len, function (x) {
    var N1 = x.length - 1, px = [], py = [];
    for (var k = 1; k <= km; k++) {
      var lk = 0, cm = 0;
      for (var m = 0; m < k; m++) {
        var cnt = Math.floor((N1 - m) / k); if (cnt < 1) continue;
        var s = 0; for (var j = 1; j <= cnt; j++) s += Math.abs(x[m + j * k] - x[m + (j - 1) * k]);
        lk += s * N1 / (cnt * k) / k; cm++;
      }
      if (cm && lk > 0) { px.push(Math.log(1 / k)); py.push(Math.log(lk / cm)); }
    }
    if (px.length < 2) return N;
    var mx = B19.mean(px), my = B19.mean(py), sxy = 0, sxx = 0;
    for (k = 0; k < px.length; k++) { sxy += (px[k] - mx) * (py[k] - my); sxx += (px[k] - mx) * (px[k] - mx); }
    return sxy / sxx;
  }) };
});

X2('petrosianfd', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#60a5fa']] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var n = w.length, nd = 0;
    for (var k = 2; k < n; k++) if ((w[k] - w[k - 1]) * (w[k - 1] - w[k - 2]) < 0) nd++;
    var ln = Math.log10(n); return ln / (ln + Math.log10(n / (n + 0.4 * nd)));
  }) };
});

X2('dfalpha', { pane: true, p: { len: 100 }, b: { len: [32, 1000] }, plots: [['v', 'line', '#facc15']], levels: [0.5] }, function (C, q) {
  return { v: B19.roll(B19.lr(C.c), q.len, function (r) {
    var n = r.length, m = B19.mean(r), y = new Array(n), cs = 0, px = [], py = [], s, k;
    for (k = 0; k < n; k++) { cs += r[k] - m; y[k] = cs; }
    for (s = 4; s <= Math.floor(n / 4); s *= 2) {
      var nb = Math.floor(n / s), f2 = 0;
      for (var b = 0; b < nb; b++) { var e = B19.ols(y.slice(b * s, b * s + s)).e, t = 0; for (k = 0; k < s; k++) t += e[k] * e[k]; f2 += t / s; }
      var F = Math.sqrt(f2 / nb);
      if (F > 0) { px.push(Math.log(s)); py.push(Math.log(F)); }
    }
    if (px.length < 2) return N;
    var mx = B19.mean(px), my = B19.mean(py), sxy = 0, sxx = 0;
    for (k = 0; k < px.length; k++) { sxy += (px[k] - mx) * (py[k] - my); sxx += (px[k] - mx) * (px[k] - mx); }
    return sxy / sxx;
  }) };
});

X2('hjorth', { pane: true, p: { len: 50 }, b: { len: [10, 1000] }, plots: [['mob', 'line', '#38bdf8'], ['comp', 'line', '#fb923c']] }, function (C, q) {
  var r = B19.lr(C.c), n = r.length, mob = arr(n), comp = arr(n), run = 0;
  function va(w) { return B19.cm(w).m2; }
  for (var i = 0; i < n; i++) {
    if (ok(r[i])) run++; else run = 0;
    if (run < q.len) continue;
    var x = r.slice(i - q.len + 1, i + 1), d1 = [], d2 = [], k;
    for (k = 1; k < x.length; k++) d1.push(x[k] - x[k - 1]);
    for (k = 1; k < d1.length; k++) d2.push(d1[k] - d1[k - 1]);
    var v0 = va(x), v1 = va(d1), v2 = va(d2);
    if (!(v0 > 0) || !(v1 > 0)) continue;
    var m1 = Math.sqrt(v1 / v0); mob[i] = m1; comp[i] = Math.sqrt(v2 / v1) / m1;
  }
  return { mob: mob, comp: comp };
});

/* ---------- trend statistics ---------- */
X2('regtstat', { pane: true, p: { len: 20 }, b: { len: [5, 500] }, plots: [['v', 'hist', '']], levels: [2, 0, -2] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var r = B19.ols(w), sse = 0; for (var k = 0; k < w.length; k++) sse += r.e[k] * r.e[k];
    if (!(sse > 1e-12 * r.syy)) return N;
    return r.b / Math.sqrt(sse / (w.length - 2) / r.sxx);
  }) };
});

X2('mannkendall', { pane: true, p: { len: 30 }, b: { len: [5, 300] }, plots: [['v', 'hist', '']], levels: [1.96, 0, -1.96] }, function (C, q) {
  var n = q.len, sd = Math.sqrt(n * (n - 1) * (2 * n + 5) / 18);
  return { v: B19.roll(C.c, n, function (w) {
    var s = 0; for (var a = 0; a < n - 1; a++) for (var b = a + 1; b < n; b++) s += w[b] > w[a] ? 1 : w[b] < w[a] ? -1 : 0;
    return s > 0 ? (s - 1) / sd : s < 0 ? (s + 1) / sd : 0;
  }) };
});

X2('theilsen', { pane: true, p: { len: 20 }, b: { len: [3, 200] }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var sl = []; for (var a = 0; a < w.length - 1; a++) for (var b = a + 1; b < w.length; b++) sl.push((w[b] - w[a]) / (b - a));
    return B19.med(sl);
  }) };
});

X2('durbinwat', { pane: true, p: { len: 20 }, b: { len: [5, 500] }, plots: [['v', 'line', '#a78bfa']], levels: [2], range: [0, 4] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var e = B19.ols(w).e, a = 0, b = 0; for (var k = 0; k < e.length; k++) { b += e[k] * e[k]; if (k) a += (e[k] - e[k - 1]) * (e[k] - e[k - 1]); }
    return b > 0 ? a / b : N;
  }) };
});

X2('clenowmom', { pane: true, p: { len: 90, ann: 1 }, b: { len: [10, 500], ann: [0, 1] }, plots: [['v', 'line', '#34d399'], ['raw', 'line', 'rgba(156,163,175,.7)']], levels: [0] }, function (C, q) {
  var ppy = B19.ppy(C.t), y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; }), n = y.length, v = arr(n), raw = arr(n), run = 0;
  for (var i = 0; i < n; i++) {
    if (ok(y[i])) run++; else run = 0;
    if (run < q.len) continue;
    var r = B19.ols(y.slice(i - q.len + 1, i + 1)), g = 100 * Math.expm1(q.ann ? r.b * ppy : r.b);
    if (!ok(g)) continue;
    raw[i] = g; v[i] = r.syy > 0 ? g * r.sxy * r.sxy / (r.sxx * r.syy) : 0;
  }
  return { v: v, raw: raw };
});

/* ---------- mean reversion ---------- */
X2('mrhalflife', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q) {
  var y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; });
  return { v: B19.roll(y, q.len, function (w) { var r = B19.ar(w); if (!r || !(r.b < 1)) return N; return Math.min(1000, -Math.LN2 / (r.b - 1)); }) };
});

X2('dickeyful', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#fb923c']], levels: [-2.57, -2.86, -3.43] }, function (C, q) {
  var y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; });
  return { v: B19.roll(y, q.len, function (w) { var r = B19.ar(w); if (!r || !(r.sse > 0) || r.m < 3) return N; return (r.b - 1) / Math.sqrt(r.sse / (r.m - 2) / r.sxx); }) };
});

X2('ousscore', { pane: true, p: { len: 60 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [1.25, 0, -1.25] }, function (C, q) {
  var y = C.c.map(function (x) { return x > 0 ? Math.log(x) : N; });
  return { v: B19.roll(y, q.len, function (w) {
    var r = B19.ar(w); if (!r || !(r.b > 0 && r.b < 1) || !(r.sse > 0)) return N;
    var m = r.a / (1 - r.b), se = Math.sqrt(r.sse / r.m / (1 - r.b * r.b));
    return (w[w.length - 1] - m) / se;
  }) };
});

X2('modzscore', { pane: true, p: { len: 20 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [3.5, 0, -3.5] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) {
    var m = B19.med(w), md = B19.med(w.map(function (x) { return Math.abs(x - m); }));
    return md > 0 ? 0.6745 * (w[w.length - 1] - m) / md : N;
  }) };
});

/* ---------- dispersion ---------- */
X2('coefvar', { pane: true, p: { len: 20 }, b: { len: [2, 1000] }, plots: [['v', 'line', '#60a5fa']] }, function (C, q, L) {
  var s = L.stdev(C.c, q.len), m = L.sma(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(s[i]) && ok(m[i]) && m[i] > 0) o[i] = 100 * s[i] / m[i];
  return { v: o };
});

X2('meanabsdev', { pane: true, p: { len: 20 }, b: { len: [2, 1000] }, plots: [['v', 'line', '#facc15']], fmt: 'price' }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w) { var m = B19.mean(w), s = 0; for (var k = 0; k < w.length; k++) s += Math.abs(w[k] - m); return s / w.length; }) };
});

X2('pvcorr', { pane: true, p: { len: 20 }, b: { len: [3, 1000] }, plots: [['v', 'line', '#e879f9']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q) {
  return { v: B19.roll(C.c, q.len, function (w, i) {
    var vv = C.v.slice(i - q.len + 1, i + 1), mx = B19.mean(w), my = B19.mean(vv), sxx = 0, syy = 0, sxy = 0;
    for (var k = 0; k < w.length; k++) { var a = w[k] - mx, b = vv[k] - my; sxx += a * a; syy += b * b; sxy += a * b; }
    return sxx > 0 && syy > 0 ? Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))) : N;
  }) };
});

/* ---------- risk and performance ratios of the returns ---------- */
X2('rollmaxdd', { pane: true, p: { len: 100 }, b: { len: [5, 2000] }, plots: [['mdd', 'line', '#ff5a4d'], ['dd', 'line', '#fb923c']], levels: [0] }, function (C, q) {
  var n = C.c.length, mdd = arr(n), dd = arr(n), run = 0;
  for (var i = 0; i < n; i++) {
    if (C.c[i] > 0) run++; else run = 0;
    if (run < q.len) continue;
    var w = C.c.slice(i - q.len + 1, i + 1), d = B19.dd(w), mx = 0, hi = 0;
    for (var k = 0; k < w.length; k++) { if (d[k] > mx) mx = d[k]; if (w[k] > hi) hi = w[k]; }
    mdd[i] = -100 * mx; dd[i] = 100 * (C.c[i] / hi - 1);
  }
  return { mdd: mdd, dd: dd };
});

X2('ddduration', { pane: true, p: {}, plots: [['v', 'line', '#ff5a4d']] }, function (C) {
  var n = C.c.length, o = arr(n), pk = -Infinity, at = 0;
  for (var i = 0; i < n; i++) { if (C.c[i] >= pk) { pk = C.c[i]; at = i; } o[i] = i - at; }
  return { v: o };
});

X2('painindex', { pane: true, p: { len: 100 }, b: { len: [5, 2000] }, plots: [['v', 'line', '#ff5a4d']] }, function (C, q) {
  var pos = C.c.map(function (x) { return x > 0 ? x : N; });
  return { v: B19.roll(pos, q.len, function (w) { return 100 * B19.mean(B19.dd(w)); }) };
});

X2('calmarr', { pane: true, p: { len: 365, ann: 1 }, b: { len: [20, 2000], ann: [0, 1] }, plots: [['v', 'line', '#38bdf8']], levels: [1, 0] }, function (C, q) {
  var ppy = B19.ppy(C.t), pos = C.c.map(function (x) { return x > 0 ? x : N; });
  return { v: B19.roll(pos, q.len + 1, function (w) { var d = B19.dd(w), mx = Math.max.apply(null, d); return mx > 0 ? B19.ret(w, q.ann, ppy) / mx : N; }) };
});

X2('martinratio', { pane: true, p: { len: 365, ann: 1 }, b: { len: [20, 2000], ann: [0, 1] }, plots: [['v', 'line', '#2dd4bf']], levels: [1, 0] }, function (C, q) {
  var ppy = B19.ppy(C.t), pos = C.c.map(function (x) { return x > 0 ? x : N; });
  return { v: B19.roll(pos, q.len + 1, function (w) {
    var d = B19.dd(w), s = 0; for (var k = 0; k < d.length; k++) s += 10000 * d[k] * d[k];
    var ui = Math.sqrt(s / d.length); return ui > 0 ? 100 * B19.ret(w, q.ann, ppy) / ui : N;
  }) };
});

X2('kellyf', { pane: true, p: { len: 60 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var m = B19.cm(w); return m.m2 > 0 ? m.m / m.m2 : N; }) };
});

X2('omegaratio', { pane: true, p: { len: 60, omthr: 0 }, b: { len: [5, 1000], omthr: [-5, 5, 1] }, plots: [['v', 'line', '#34d399']], levels: [1] }, function (C, q) {
  var th = q.omthr / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var a = 0, b = 0; for (var k = 0; k < w.length; k++) { if (w[k] > th) a += w[k] - th; else b += th - w[k]; } return b > 0 ? a / b : N; }) };
});

X2('upsidepot', { pane: true, p: { len: 60 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var a = 0, b = 0; for (var k = 0; k < w.length; k++) { if (w[k] > 0) a += w[k]; else b += w[k] * w[k]; } return b > 0 ? (a / w.length) / Math.sqrt(b / w.length) : N; }) };
});

X2('payoffr', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'line', '#facc15']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) {
    var g = 0, ng = 0, l = 0, nl = 0; for (var k = 0; k < w.length; k++) { if (w[k] > 0) { g += w[k]; ng++; } else if (w[k] < 0) { l -= w[k]; nl++; } }
    return ng && nl ? (g / ng) / (l / nl) : N;
  }) };
});

X2('tharpexp', { pane: true, p: { len: 50 }, b: { len: [5, 1000] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) {
    var l = 0, nl = 0; for (var k = 0; k < w.length; k++) if (w[k] < 0) { l -= w[k]; nl++; }
    return nl && l > 0 ? B19.mean(w) / (l / nl) : N;
  }) };
});

X2('probsharpe', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#38bdf8']], levels: [95, 50, 5], range: [0, 100] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) {
    var m = B19.cm(w); if (!(m.m2 > 0)) return N;
    var sd = Math.sqrt(m.m2), sr = m.m / sd, g3 = m.m3 / (sd * sd * sd), g4 = m.m4 / (m.m2 * m.m2), den = 1 - g3 * sr + (g4 - 1) / 4 * sr * sr;
    return den > 0 ? 100 * B19.ncdf(sr * Math.sqrt(w.length - 1) / Math.sqrt(den)) : N;
  }) };
});

X2('histvar', { pane: true, p: { len: 100, varconf: 95 }, b: { len: [10, 1000], varconf: [80, 99.9, 1] }, plots: [['v', 'line', '#ff5a4d']], levels: [0] }, function (C, q) {
  var p = (100 - q.varconf) / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { return 100 * B19.q(B19.srt(w), p); }) };
});

X2('expshort', { pane: true, p: { len: 100, varconf: 95 }, b: { len: [10, 1000], varconf: [80, 99.9, 1] }, plots: [['v', 'line', '#ff5a4d']], levels: [0] }, function (C, q) {
  var p = (100 - q.varconf) / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { return 100 * B19.tail(B19.srt(w), p, -1); }) };
});

X2('tailratio', { pane: true, p: { len: 100 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#a78bfa']], levels: [1] }, function (C, q) {
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var s = B19.srt(w), lo = Math.abs(B19.q(s, 0.05)); return lo > 0 ? Math.abs(B19.q(s, 0.95)) / lo : N; }) };
});

X2('rachevratio', { pane: true, p: { len: 100, racht: 5 }, b: { len: [10, 1000], racht: [1, 25, 1] }, plots: [['v', 'line', '#f472b6']], levels: [1] }, function (C, q) {
  var p = q.racht / 100;
  return { v: B19.roll(B19.sr(C.c), q.len, function (w) { var s = B19.srt(w), lo = B19.tail(s, p, -1), hi = B19.tail(s, 1 - p, 1); return lo < 0 ? hi / -lo : N; }) };
});

/* ---------- events ---------- */
X2('cusumflt', { p: { len: 50, mult: 2 }, b: { len: [5, 1000], mult: [0.5, 10, 1] }, plots: [],
  shapes: [{ key: 'up', below: true, color: '#34d399', text: 'U' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'D' }] }, function (C, q, L) {
  var r = B19.lr(C.c), sd = L.stdev(r, q.len), n = r.length, up = arr(n), dn = arr(n), sp = 0, sm = 0;
  for (var i = 0; i < n; i++) {
    if (!ok(r[i]) || !ok(sd[i])) continue;
    var h = q.mult * sd[i];
    sp = Math.max(0, sp + r[i]); sm = Math.min(0, sm + r[i]);
    if (sp > h) { sp = 0; up[i] = 1; }
    if (sm < -h) { sm = 0; dn[i] = 1; }
  }
  return { up: up, dn: dn };
});
