/* batch 08: moving averages and smoothing filters; each written from its author's published method (no code copied) */
var B08 = {
  /* weighted window: w[0] is the oldest bar of the window, w[m-1] the newest; divided by the sum of the weights */
  fir: function (x, w) {
    var m = w.length, n = x.length, o = arr(n), s = 0, k, i;
    for (k = 0; k < m; k++) s += w[k];
    if (!s) return o;
    for (i = m - 1; i < n; i++) {
      var a = 0, g = true;
      for (k = 0; k < m; k++) { var v = x[i - m + 1 + k]; if (!ok(v)) { g = false; break; } a += v * w[k]; }
      if (g) o[i] = a / s;
    }
    return o;
  },
  /* exponential smoothing seeded with the first value (Brown's convention), alpha given directly */
  es: function (x, a) {
    var n = x.length, o = arr(n), p = N;
    for (var i = 0; i < n; i++) { if (!ok(x[i])) continue; p = ok(p) ? p + a * (x[i] - p) : x[i]; o[i] = p; }
    return o;
  },
  /* end point of a least-squares polynomial of degree d fitted to the last m bars, as fixed window weights */
  polyw: function (m, d) {
    var X = [], A = [], k, j, r, c;
    for (k = 0; k < m; k++) { var x = (k - (m - 1)) / m, row = []; for (j = 0; j <= d; j++) row.push(Math.pow(x, j)); X.push(row); }
    for (r = 0; r <= d; r++) { A.push([]); for (c = 0; c <= d; c++) { var s = 0; for (k = 0; k < m; k++) s += X[k][r] * X[k][c]; A[r].push(s); } A[r].push(r === 0 ? 1 : 0); }
    for (c = 0; c <= d; c++) {                                  /* Gauss-Jordan with partial pivoting: solves (X'X) z = e0 */
      var p = c; for (r = c + 1; r <= d; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      var t = A[c]; A[c] = A[p]; A[p] = t;
      if (!A[c][c]) return null;
      for (r = 0; r <= d; r++) if (r !== c) { var f = A[r][c] / A[c][c]; for (j = c; j <= d + 1; j++) A[r][j] -= f * A[c][j]; }
    }
    var z = [], w = [];
    for (r = 0; r <= d; r++) z.push(A[r][d + 1] / A[r][r]);
    for (k = 0; k < m; k++) { var a = 0; for (j = 0; j <= d; j++) a += z[j] * X[k][j]; w.push(a); }
    return w;
  },
  /* the line split in two keys by its direction against the value k bars back (rising or flat = up) */
  slope: function (v, k) {
    var n = v.length, d = arr(n);
    for (var i = 0; i < n; i++) if (ok(v[i])) d[i] = i >= k && ok(v[i - k]) ? (v[i] >= v[i - k] ? 1 : -1) : 1;
    return L.trail(d, v);
  }
};

/* Triple Hull Moving Average (THMA), the third mode of InSilico's Hull Suite */
X2('thma', { sparse: true, p: { len: 27 }, b: { len: [3, 500] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = q.len, a = L.wma(C.c, Math.max(1, Math.floor(n / 3))), b = L.wma(C.c, Math.max(1, Math.floor(n / 2))), c = L.wma(C.c, n), r = arr(C.c.length);
  for (var i = 0; i < r.length; i++) if (ok(a[i]) && ok(b[i]) && ok(c[i])) r[i] = 3 * a[i] - b[i] - c[i];
  return B08.slope(L.wma(r, n), 2);
});

/* Holt's linear trend exponential smoothing (with Gardner's damping factor) */
X2('holtlin', { p: { holta: 0.2, holtb: 0.1, holtphi: 1 }, b: { holta: [0.01, 1, 1], holtb: [0.01, 1, 1], holtphi: [0.8, 1, 1] }, plots: [['v', 'line', '#38bdf8'], ['f', 'line', 'rgba(250,204,21,.8)']] }, function (C, q) {
  var n = C.c.length, v = arr(n), f = arr(n), lv = N, tr = 0, a = q.holta, b = q.holtb, ph = q.holtphi;
  for (var i = 0; i < n; i++) {
    var x = C.c[i]; if (!ok(x)) continue;
    if (!ok(lv)) { lv = x; tr = 0; }
    else { var l0 = lv; lv = a * x + (1 - a) * (l0 + ph * tr); tr = b * (lv - l0) + (1 - b) * ph * tr; }
    v[i] = lv; f[i] = lv + ph * tr;
  }
  return { v: v, f: f };
});

/* Holt-Winter Moving Average (pandas-ta hwma): level, velocity and acceleration */
X2('hwma', { p: { hwna: 0.2, hwnb: 0.1, hwnc: 0.1 }, b: { hwna: [0.01, 1, 1], hwnb: [0.01, 1, 1], hwnc: [0.01, 1, 1] }, plots: [['v', 'line', '#f472b6']] }, function (C, q) {
  var n = C.c.length, o = arr(n), F = N, V = 0, A = 0;
  for (var i = 0; i < n; i++) {
    var x = C.c[i]; if (!ok(x)) continue;
    if (!ok(F)) F = x;
    var f = (1 - q.hwna) * (F + V + 0.5 * A) + q.hwna * x, v = (1 - q.hwnb) * (V + A) + q.hwnb * (f - F), a = (1 - q.hwnc) * A + q.hwnc * (v - V);
    F = f; V = v; A = a; o[i] = F + V + 0.5 * A;
  }
  return { v: o };
});

/* Brown's double (linear) or triple (quadratic) exponential smoothing: the one-bar-ahead forecast */
X2('brownes', { p: { len: 20, brord: 2 }, b: { len: [2, 500], brord: [2, 3] }, plots: [['v', 'line', '#a78bfa']] }, function (C, q) {
  var n = C.c.length, a = 2 / (q.len + 1), s1 = B08.es(C.c, a), s2 = B08.es(s1, a), o = arr(n), i;
  if (q.brord === 2) {
    for (i = 0; i < n; i++) if (ok(s2[i])) o[i] = 2 * s1[i] - s2[i] + a / (1 - a) * (s1[i] - s2[i]);
  } else {
    var s3 = B08.es(s2, a), k = 1 - a;
    for (i = 0; i < n; i++) if (ok(s3[i])) {
      var A = 3 * s1[i] - 3 * s2[i] + s3[i], B = a / (2 * k * k) * ((6 - 5 * a) * s1[i] - (10 - 8 * a) * s2[i] + (4 - 3 * a) * s3[i]), G = a * a / (k * k) * (s1[i] - 2 * s2[i] + s3[i]);
      o[i] = A + B + 0.5 * G;
    }
  }
  for (i = 0; i < Math.min(n, q.len); i++) o[i] = N;
  return { v: o };
});

/* Holt-Winters additive seasonal smoothing */
X2('hwseas', { p: { hwm: 7, holta: 0.2, holtb: 0.05, hwg: 0.1 }, b: { hwm: [2, 100], holta: [0.01, 1, 1], holtb: [0.01, 1, 1], hwg: [0.01, 1, 1] }, plots: [['v', 'line', '#2dd4bf'], ['f', 'line', 'rgba(250,204,21,.8)']] }, function (C, q) {
  var n = C.c.length, m = q.hwm, x = C.c, v = arr(n), f = arr(n), S = new Array(n), lv = 0, tr = 0, i;
  if (n < m) return { v: v, f: f };
  for (i = 0; i < m; i++) lv += x[i];
  lv /= m;
  for (i = 0; i < m; i++) S[i] = x[i] - lv;
  v[m - 1] = lv; f[m - 1] = lv + S[0];
  for (i = m; i < n; i++) {
    var l0 = lv;
    lv = q.holta * (x[i] - S[i - m]) + (1 - q.holta) * (l0 + tr);
    tr = q.holtb * (lv - l0) + (1 - q.holtb) * tr;
    S[i] = q.hwg * (x[i] - lv) + (1 - q.hwg) * S[i - m];
    v[i] = lv; f[i] = lv + tr + S[i - m + 1];
  }
  return { v: v, f: f };
});

/* Harmonic moving average */
X2('harmma', { p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (C.c[i] > 0) r[i] = 1 / C.c[i];
  var s = L.sum(r, q.len);
  for (i = 0; i < n; i++) if (ok(s[i]) && s[i] > 0) o[i] = q.len / s[i];
  return { v: o };
});

/* Polynomial (quadratic / cubic) regression moving average: the end point of the least-squares curve */
X2('polyreg', { p: { len: 20, pdeg: 2 }, b: { len: [5, 300], pdeg: [2, 3] }, plots: [['v', 'line', '#facc15']] }, function (C, q) {
  var w = B08.polyw(q.len, q.pdeg);
  return { v: w ? B08.fir(C.c, w) : arr(C.c.length) };
});

/* McNicholl's zero-lag EMA */
X2('mcnema', { p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#60a5fa']] }, function (C, q, L) {
  var a = 2 / (q.len + 1), e1 = L.ema(C.c, q.len), e2 = L.ema(e1, q.len);
  return { v: L.map2(e1, e2, function (p, r) { return ((2 - a) * p - r) / (1 - a); }) };
});

/* Ahrens moving average */
X2('ahrens', { p: { len: 9 }, b: { len: [2, 500] }, plots: [['v', 'line', '#e879f9']] }, function (C, q) {
  var n = C.c.length, m = q.len, ma = new Array(n), o = arr(n);
  for (var i = 0; i < n; i++) {
    if (i < m) { ma[i] = C.c[i]; continue; }
    ma[i] = ma[i - 1] + (C.c[i] - (ma[i - 1] + ma[i - m]) / 2) / m;
    o[i] = ma[i];
  }
  return { v: o };
});

/* Corrected Average (A. Uhl) */
X2('corrma', { p: { len: 35 }, b: { len: [2, 500] }, plots: [['v', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, s = L.sma(C.c, q.len), sd = L.stdev(C.c, q.len), o = arr(n), ca = N;
  for (var i = 0; i < n; i++) {
    if (!ok(s[i]) || !ok(sd[i])) continue;
    if (!ok(ca)) ca = s[i];
    else {
      var v1 = sd[i] * sd[i], v2 = (ca - s[i]) * (ca - s[i]), k = v2 < v1 || v2 === 0 ? 0 : 1 - v1 / v2;
      ca = ca + k * (s[i] - ca);
    }
    o[i] = ca;
  }
  return { v: o };
});

/* Tillson's Generalized DEMA (GD) */
X2('gdema', { p: { len: 20, t3vf: 0.7 }, b: { len: [2, 500], t3vf: [0, 1, 1] }, plots: [['v', 'line', '#f59e0b']] }, function (C, q, L) {
  var e1 = L.ema(C.c, q.len), e2 = L.ema(e1, q.len);
  return { v: L.map2(e1, e2, function (p, r) { return (1 + q.t3vf) * p - q.t3vf * r; }) };
});

/* Fibonacci's weighted moving average (pandas-ta fwma) */
X2('fwma', { p: { len: 10 }, b: { len: [2, 60] }, plots: [['v', 'line', '#fbbf24']] }, function (C, q) {
  var w = [1, 1]; while (w.length < q.len) w.push(w[w.length - 1] + w[w.length - 2]);
  return { v: B08.fir(C.c, w.slice(0, q.len)) };
});

/* Pascal's weighted moving average (pandas-ta pwma) */
X2('pwma', { p: { len: 10 }, b: { len: [2, 60] }, plots: [['v', 'line', '#22d3ee']] }, function (C, q) {
  var w = [1]; for (var k = 1; k < q.len; k++) w.push(w[k - 1] * (q.len - k) / k);
  return { v: B08.fir(C.c, w) };
});

/* DiNapoli displaced moving averages: 3x3, 7x5 and 25x5 */
X2('dinapoli', { p: { l1: 3, l2: 7, l3: 25 }, b: { l1: [1, 200], l2: [1, 200], l3: [1, 300] }, plots: [['d1', 'line', '#facc15'], ['d2', 'line', '#38bdf8'], ['d3', 'line', '#f472b6']] }, function (C, q, L) {
  return { d1: L.back(L.sma(C.c, q.l1), 3), d2: L.back(L.sma(C.c, q.l2), 5), d3: L.back(L.sma(C.c, q.l3), 5) };
});

/* R. C. Allen's 4-9-18 moving averages */
X2('ma4918', { p: { l1: 4, l2: 9, l3: 18 }, b: { l1: [1, 200], l2: [2, 300], l3: [3, 500] }, plots: [['m1', 'line', '#facc15'], ['m2', 'line', '#38bdf8'], ['m3', 'line', '#f472b6']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.c, q.l1), b = L.sma(C.c, q.l2), c = L.sma(C.c, q.l3), buy = arr(n), sell = arr(n), st = N;
  for (var i = 0; i < n; i++) {
    if (!ok(a[i]) || !ok(b[i]) || !ok(c[i])) { st = N; continue; }
    var s = a[i] > b[i] && b[i] > c[i] ? 1 : a[i] < b[i] && b[i] < c[i] ? -1 : 0;
    if (ok(st) && s === 1 && st !== 1) buy[i] = 1;
    if (ok(st) && s === -1 && st !== -1) sell[i] = 1;
    st = s;
  }
  return { m1: a, m2: b, m3: c, buy: buy, sell: sell };
});

/* Vervoort's zero-lagging TEMA */
X2('zltema', { p: { len: 20 }, b: { len: [2, 300] }, plots: [['v', 'line', '#c084fc']] }, function (C, q, L) {
  var t1 = L.tema(C.c, q.len), t2 = L.tema(t1, q.len);
  return { v: L.map2(t1, t2, function (p, r) { return 2 * p - r; }) };
});

/* Volatility Adjusted Moving Average (VAMA) [Duyck] */
X2('vamad', { p: { len: 55, pd: 200 }, b: { len: [2, 500], pd: [2, 1000] }, plots: [['v', 'line', '#38bdf8']] }, function (C, q, L) {
  var n = C.c.length, mid = L.ema(C.c, q.len), dev = arr(n), o = arr(n), i;
  for (i = 0; i < n; i++) if (ok(mid[i])) dev[i] = C.c[i] - mid[i];
  var hi = L.highest(dev, q.pd), lo = L.lowest(dev, q.pd);
  for (i = q.pd - 1; i < n; i++) if (ok(dev[i - q.pd + 1]) && ok(mid[i]) && ok(hi[i]) && ok(lo[i])) o[i] = mid[i] + (hi[i] + lo[i]) / 2;   /* a full window of deviations */
  return { v: o };
});

/* Trigg and Leach adaptive-response-rate exponential smoothing */
X2('triggma', { p: { trigb: 0.2 }, b: { trigb: [0.01, 1, 1] }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q) {
  var n = C.c.length, o = arr(n), F = N, E = 0, M = 0, b = q.trigb;
  for (var i = 0; i < n; i++) {
    var x = C.c[i]; if (!ok(x)) continue;
    if (!ok(F)) { F = x; o[i] = F; continue; }
    var e = x - F; E = b * e + (1 - b) * E; M = b * Math.abs(e) + (1 - b) * M;
    var a = M > 0 ? Math.abs(E / M) : b;
    F = F + a * e; o[i] = F;
  }
  return { v: o };
});

/* Natural Moving Average (Jim Sloman) */
X2('slomnma', { p: { len: 40 }, b: { len: [2, 300] }, plots: [['v', 'line', '#fb7185']] }, function (C, q) {
  var n = C.c.length, m = q.len, d = arr(n), o = arr(n), w = [], i, k, v = N;
  for (k = 0; k < m; k++) w.push(Math.sqrt(k + 1) - Math.sqrt(k));
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) d[i] = Math.abs(Math.log(C.c[i]) - Math.log(C.c[i - 1]));
  for (i = m; i < n; i++) {
    var num = 0, den = 0, g = true;
    for (k = 0; k < m; k++) { var z = d[i - k]; if (!ok(z)) { g = false; break; } num += z * w[k]; den += z; }
    if (!g) { v = N; continue; }
    var r = den > 0 ? num / den : 0;
    v = ok(v) ? v + r * (C.c[i] - v) : C.c[i]; o[i] = v;
  }
  return { v: o };
});

/* Spencer's 15-point moving average */
X2('spencer', { p: {}, plots: [['v', 'line', '#a3e635']] }, function (C) {
  return { v: B08.fir(C.c, [-3, -6, -5, 3, 21, 46, 67, 74, 67, 46, 21, 3, -5, -6, -3]) };
});

/* Trimmed-mean moving average */
X2('trimma', { p: { len: 20, trimp: 20 }, b: { len: [3, 300], trimp: [0, 45] }, plots: [['v', 'line', '#94a3b8']] }, function (C, q) {
  var n = C.c.length, m = q.len, t = Math.floor(m * q.trimp / 100), o = arr(n), i, k;
  if (m - 2 * t < 1) t = Math.floor((m - 1) / 2);
  for (i = m - 1; i < n; i++) {
    var w = [], g = true;
    for (k = 0; k < m; k++) { var v = C.c[i - k]; if (!ok(v)) { g = false; break; } w.push(v); }
    if (!g) continue;
    w.sort(function (a, b) { return a - b; });
    var s = 0; for (k = t; k < m - t; k++) s += w[k];
    o[i] = s / (m - 2 * t);
  }
  return { v: o };
});
