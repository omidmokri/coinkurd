/* batch 20: Bitcoin long-cycle valuation from price alone, and calendar / seasonality measures; each written from its author's published method (no code copied) */
var B20 = {
  GEN: 1230940800,                                   /* 2009-01-03 00:00 UTC: the day of the genesis block (power-law time axis) */
  /* Bitcoin block-height anchors: genesis block, then the four halvings (heights 210 000 · k) at their UTC times;
     later halvings are projected at the 600 s target block time */
  HT: [1231006505, 1354116278, 1468082773, 1589225023, 1713571767],
  HREAL: 4,                                          /* halvings 1..4 are real; HT[5] onwards are projections */
  epoch: function (k) { var H = B20.HT; return k < H.length ? H[k] : H[H.length - 1] + (k - H.length + 1) * 210000 * 600; },
  height: function (t) {                             /* block height at time t, linear between the anchors */
    if (!(t > B20.HT[0])) return 0;
    for (var k = 0; ; k++) { var a = B20.epoch(k), b = B20.epoch(k + 1); if (t < b) return 210000 * (k + (t - a) / (b - a)); if (k > 60) return 210000 * 60; }
  },
  supply: function (t) {                             /* coins issued up to time t: 50 per block, halved every 210 000 blocks */
    var h = B20.height(t), s = 0, r = 50, e = 0;
    while (h > 210000 && e < 64) { s += 210000 * r; h -= 210000; r /= 2; e++; }
    return s + h * r;
  },
  /* PlanB (2019): ln(market value) = 3.3 ln(SF) + 14.6, SF = stock / coins issued in the last 365 days; model price = value / stock */
  s2f: function (t) {
    var s = B20.supply(t), f = s - B20.supply(t - 365 * 86400);
    if (!(s > 0) || !(f > 0)) return N;
    return Math.exp(14.6) * Math.pow(s / f, 3.3) / s;
  },
  days: function (t) { return Math.floor(t / 86400); },
  wday: function (t) { return ((Math.floor(t / 86400) + 4) % 7 + 7) % 7; },          /* 0 = Sunday … 6 = Saturday (UTC) */
  mkey: function (t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); },
  bars: function (C, days) { return Math.max(1, Math.round(days * 86400 / L.barSec(C.t))); },
  ret: function (c) { var o = arr(c.length); for (var i = 1; i < c.length; i++) if (c[i - 1] > 0 && ok(c[i])) o[i] = (c[i] / c[i - 1] - 1) * 100; return o; },
  /* mean of the last `m` values seen per group, before the current bar: returns per-bar { cur (own group), grp (all group means) } */
  groups: function (x, g, ng, m, need) {
    var n = x.length, q = [], sm = [], cur = arr(n), all = arr(n), i, k;
    for (k = 0; k < ng; k++) { q.push([]); sm.push(0); }
    for (i = 0; i < n; i++) {
      var gi = g[i];
      if (gi >= 0) {
        if (q[gi].length >= need) cur[i] = sm[gi] / q[gi].length;
        var s = 0, c = 0; for (k = 0; k < ng; k++) if (q[k].length >= need) { s += sm[k] / q[k].length; c++; }
        if (c && ok(cur[i])) all[i] = s / c;
      }
      if (gi >= 0 && ok(x[i])) { q[gi].push(x[i]); sm[gi] += x[i]; if (q[gi].length > m) sm[gi] -= q[gi].shift(); }
    }
    return { cur: cur, all: all };
  },
  /* completed calendar-month returns: R[k] for month key k = last close of k / last close of k-1 - 1 (%), and lc = last close per key */
  months: function (C) {
    var n = C.c.length, lc = {}, keys = [], i;
    for (i = 0; i < n; i++) { var k = B20.mkey(C.t[i]); if (!(k in lc)) keys.push(k); lc[k] = C.c[i]; }
    return { lc: lc, keys: keys };
  },
  /* expanding least-squares fit of log10(close) on log10(days since 2009-01-03) (power law), stable running co-moments */
  plfit: function (C, minp) {
    var n = C.c.length, a = arr(n), b = arr(n), sd = arr(n), x = arr(n), y = arr(n), m = 0, mx = 0, my = 0, cxx = 0, cxy = 0, cyy = 0;
    for (var i = 0; i < n; i++) {
      var d = (C.t[i] - B20.GEN) / 86400;
      if (d > 0 && C.c[i] > 0) {
        x[i] = Math.log(d) / Math.LN10; y[i] = Math.log(C.c[i]) / Math.LN10; m++;
        var dx = x[i] - mx; mx += dx / m; var dy = y[i] - my; my += dy / m;
        cxx += dx * (x[i] - mx); cxy += dx * (y[i] - my); cyy += dy * (y[i] - my);
      }
      if (m >= minp && cxx > 0) { b[i] = cxy / cxx; a[i] = my - b[i] * mx; sd[i] = Math.sqrt(Math.max(0, (cyy - b[i] * cxy) / m)); }
    }
    return { a: a, b: b, sd: sd, x: x, y: y };
  },
  /* incremental convex hull of points with rising x; best(s) = max (upper) or min (lower) of y - s·x over all points so far */
  hull: function (upper) {
    var X = [], Y = [];
    return {
      add: function (x, y) {
        while (X.length >= 2) {
          var k = X.length, cr = (X[k - 1] - X[k - 2]) * (y - Y[k - 2]) - (Y[k - 1] - Y[k - 2]) * (x - X[k - 2]);
          if (upper ? cr >= 0 : cr <= 0) { X.pop(); Y.pop(); } else break;
        }
        X.push(x); Y.push(y);
      },
      best: function (s) {
        var lo = 0, hi = X.length - 1;
        while (lo < hi) {                       /* first vertex whose next edge no longer improves y - s·x */
          var md = (lo + hi) >> 1, e = (Y[md + 1] - Y[md]) / (X[md + 1] - X[md]);
          if (upper ? e > s : e < s) lo = md + 1; else hi = md;
        }
        return Y[lo] - s * X[lo];
      }
    };
  },
  /* Meeus, Astronomical Algorithms ch. 49: time (unix s, UT ≈ TT - 69 s) of the new moon (f = 0) or full moon (f = 0.5) of lunation k */
  moon: function (k, f) {
    k += f; var T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T, R = Math.PI / 180;
    var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var M = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * R;
    var Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * R;
    var F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * R;
    var Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * R, s = Math.sin;
    var c = f ? [-0.40614, 0.17302, 0.01614, 0.01043, 0.00734, -0.00515, 0.00209] : [-0.40720, 0.17241, 0.01608, 0.01039, 0.00739, -0.00514, 0.00208];
    jde += c[0] * s(Mp) + c[1] * E * s(M) + c[2] * s(2 * Mp) + c[3] * s(2 * F) + c[4] * E * s(Mp - M) + c[5] * E * s(Mp + M) + c[6] * E * E * s(2 * M)
      - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M) - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F)
      + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om);
    return (jde - 2440587.5) * 86400 - 69;
  },
  /* index of the bar that holds time T (t[i] <= T < t[i] + bar), or -1 */
  barAt: function (t, T, bs) {
    var lo = 0, hi = t.length - 1, r = -1;
    while (lo <= hi) { var md = (lo + hi) >> 1; if (t[md] <= T) { r = md; lo = md + 1; } else hi = md - 1; }
    return r >= 0 && T < t[r] + bs ? r : -1;
  }
};

/* ---------- Bitcoin long cycle ---------- */
X2('pibottom', { p: { fast: 150, slow: 471, mult: 0.745 }, plots: [['a', 'line', '#38bdf8'], ['b', 'line', '#34d399']], shapes: [{ key: 'bot', below: true, color: '#34d399', text: 'Bottom' }] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.c, B20.bars(C, q.slow)), b = L.ema(C.c, B20.bars(C, q.fast)), bot = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i])) a[i] *= q.mult;
  for (i = 1; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && b[i] < a[i] && b[i - 1] >= a[i - 1]) bot[i] = 1;
  return { a: a, b: b, bot: bot };
});

X2('btclogreg', { p: { mult: 2 }, plots: [['mid', 'line', '#facc15'], ['u1', 'line', '#fb923c'], ['l1', 'line', '#34d399'], ['u2', 'line', '#ff5a4d'], ['l2', 'line', '#38bdf8']] }, function (C, q) {
  var n = C.c.length, f = B20.plfit(C, 100), o = { mid: arr(n), u1: arr(n), l1: arr(n), u2: arr(n), l2: arr(n) };
  for (var i = 0; i < n; i++) {
    if (!ok(f.b[i]) || !ok(f.x[i])) continue;
    var m = f.a[i] + f.b[i] * f.x[i], s = f.sd[i];
    o.mid[i] = Math.pow(10, m); o.u1[i] = Math.pow(10, m + s); o.l1[i] = Math.pow(10, m - s); o.u2[i] = Math.pow(10, m + q.mult * s); o.l2[i] = Math.pow(10, m - q.mult * s);
  }
  return o;
});

X2('btcplcorr', { p: {}, plots: [['top', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['floor', 'line', '#34d399']], band: ['top', 'floor', 'rgba(250,204,21,.06)'] }, function (C) {
  var n = C.c.length, f = B20.plfit(C, 100), up = B20.hull(true), dn = B20.hull(false), top = arr(n), mid = arr(n), fl = arr(n);
  for (var i = 0; i < n; i++) {
    if (ok(f.x[i])) { up.add(f.x[i], f.y[i]); dn.add(f.x[i], f.y[i]); }
    if (!ok(f.b[i]) || !ok(f.x[i])) continue;
    var b = f.b[i], bx = b * f.x[i];
    mid[i] = Math.pow(10, f.a[i] + bx); top[i] = Math.pow(10, bx + up.best(b)); fl[i] = Math.pow(10, bx + dn.best(b));
  }
  return { top: top, mid: mid, floor: fl };
});

X2('btcs2f', { free: true, p: {}, plots: [['v', 'line', '#e879f9']] }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) o[i] = B20.s2f(C.t[i]);
  return { v: o };
});

X2('btcs2fdev', { pane: true, p: {}, plots: [['v', 'line', '#e879f9']], levels: [1] }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) { var m = B20.s2f(C.t[i]); if (ok(m) && m > 0 && ok(C.c[i])) o[i] = C.c[i] / m; }
  return { v: o };
});

X2('halvprog', { pane: true, p: {}, plots: [['v', 'line', '#f59e0b']], levels: [25, 50, 75], range: [0, 100] }, function (C) {
  var n = C.c.length, o = arr(n), k = 0;
  for (var i = 0; i < n; i++) {
    var t = C.t[i]; if (!(t >= B20.HT[0])) continue;
    while (t >= B20.epoch(k + 1)) k++;
    var a = B20.epoch(k), b = B20.epoch(k + 1); o[i] = 100 * (t - a) / (b - a);
  }
  return { v: o };
});

X2('halvmarks', { sparse: true, p: {}, plots: [], shapes: [{ key: 'h', below: false, color: '#f59e0b', text: 'Halving' }] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), bs = L.barSec(C.t);
  for (var k = 1; k <= B20.HREAL; k++) { var r = B20.barAt(C.t, B20.HT[k], bs); if (r >= 0) o[r] = 1; }
  return { h: o };
});

X2('halvroi', { sparse: true, pane: true, p: {}, plots: [['v', 'line', '#f59e0b']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), bs = L.barSec(C.t), ref = N, k = 0;
  for (var i = 0; i < n; i++) {
    while (k < B20.HREAL && B20.HT[k + 1] < C.t[i] + bs) {     /* a halving that falls in this bar or before it */
      k++; var r = B20.barAt(C.t, B20.HT[k], bs); ref = r >= 0 && r <= i ? C.c[r] : N;
    }
    if (ok(ref) && ref > 0 && ok(C.c[i])) o[i] = C.c[i] / ref;
  }
  return { v: o };
});

X2('athdays', { pane: true, p: {}, plots: [['v', 'line', '#ff5a4d']], levels: [0] }, function (C) {
  var n = C.c.length, o = arr(n), mx = -Infinity, at = -1;
  for (var i = 0; i < n; i++) { if (C.h[i] > mx) { mx = C.h[i]; at = i; } if (at >= 0) o[i] = (C.t[i] - C.t[at]) / 86400; }
  return { v: o };
});

X2('wma200heat', { pane: true, p: { weeks: 200, chgweeks: 4 }, b: { weeks: [1, 400], chgweeks: [1, 52] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, ma = L.sma(C.c, B20.bars(C, q.weeks * 7)), k = B20.bars(C, q.chgweeks * 7), o = arr(n);
  for (var i = k; i < n; i++) if (ok(ma[i]) && ok(ma[i - k]) && ma[i - k] > 0) o[i] = (ma[i] / ma[i - k] - 1) * 100;
  return { v: o };
});

X2('profdays', { pane: true, p: {}, plots: [['v', 'line', '#34d399']], levels: [50], range: [0, 100] }, function (C) {
  var n = C.c.length, o = arr(n), s = [], i, rk = {}, u = 0, fw, cnt = 0;
  for (i = 0; i < n; i++) if (ok(C.c[i])) s.push(C.c[i]);
  s.sort(function (a, b) { return a - b; });
  for (i = 0; i < s.length; i++) if (i === 0 || s[i] !== s[i - 1]) rk[s[i]] = ++u;
  fw = new Array(u + 1).fill(0);
  for (i = 0; i < n; i++) {
    if (!ok(C.c[i])) continue;
    var r = rk[C.c[i]], below = 0, j;
    for (j = r - 1; j > 0; j -= j & -j) below += fw[j];                  /* closes strictly lower than this one */
    for (j = r; j <= u; j += j & -j) fw[j]++;
    cnt++; o[i] = 100 * below / cnt;
  }
  return { v: o };
});

/* ---------- calendar and seasonality ---------- */
X2('seasdow', { pane: true, p: { samples: 52 }, b: { samples: [1, 500] }, plots: [['avg', 'hist', ''], ['base', 'line', '#9ca3af']], levels: [0] }, function (C, q) {
  var n = C.c.length, g = C.t.map(B20.wday), r = B20.groups(B20.ret(C.c), g, 7, q.samples, Math.min(3, q.samples));
  return { avg: r.cur, base: r.all };
});

X2('seashod', { sparse: true, pane: true, p: { samples: 30 }, b: { samples: [1, 500] }, plots: [['avg', 'hist', ''], ['base', 'line', '#9ca3af']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, bs = L.barSec(C.t);
  if (bs >= 86400) return { avg: arr(n), base: arr(n) };
  var g = C.t.map(function (t) { return Math.floor((((t % 86400) + 86400) % 86400) / 3600); }), r = B20.groups(B20.ret(C.c), g, 24, q.samples, Math.min(3, q.samples));
  return { avg: r.cur, base: r.all };
});

X2('hodvola', { sparse: true, pane: true, p: { samples: 30 }, b: { samples: [1, 500] }, plots: [['v', 'line', '#fb923c']], levels: [1] }, function (C, q, L) {
  var n = C.c.length, bs = L.barSec(C.t), o = arr(n), rg = arr(n), i;
  if (bs >= 86400) return { v: o };
  for (i = 0; i < n; i++) if (C.o[i] > 0) rg[i] = (C.h[i] - C.l[i]) / C.o[i] * 100;
  var g = C.t.map(function (t) { return Math.floor((((t % 86400) + 86400) % 86400) / 3600); }), r = B20.groups(rg, g, 24, q.samples, Math.min(3, q.samples));
  for (i = 0; i < n; i++) if (ok(r.cur[i]) && ok(r.all[i]) && r.all[i] > 0) o[i] = r.cur[i] / r.all[i];
  return { v: o };
});

X2('wkendrng', { pane: true, p: { weeks: 12 }, b: { weeks: [1, 260] }, plots: [['v', 'line', '#a78bfa']], levels: [1] }, function (C, q) {
  var n = C.c.length, W = B20.bars(C, q.weeks * 7), o = arr(n), se = 0, ce = 0, sw = 0, cw = 0, rg = arr(n), we = [], i;
  for (i = 0; i < n; i++) { if (C.o[i] > 0) rg[i] = (C.h[i] - C.l[i]) / C.o[i] * 100; var d = B20.wday(C.t[i]); we.push(d === 0 || d === 6); }
  for (i = 0; i < n; i++) {
    if (ok(rg[i])) { if (we[i]) { se += rg[i]; ce++; } else { sw += rg[i]; cw++; } }
    var j = i - W; if (j >= 0 && ok(rg[j])) { if (we[j]) { se -= rg[j]; ce--; } else { sw -= rg[j]; cw--; } }
    if (i >= W - 1 && ce > 0 && cw > 0 && sw > 1e-12) o[i] = (se / ce) / (sw / cw);
  }
  return { v: o };
});

X2('tomeffect', { pane: true, p: { days: 730 }, b: { days: [30, 5000] }, plots: [['tom', 'line', '#34d399'], ['rest', 'line', '#9ca3af']], levels: [0] }, function (C, q) {
  var n = C.c.length, W = B20.bars(C, q.days), r = B20.ret(C.c), tm = [], tom = arr(n), rest = arr(n), st = 0, ct = 0, sr = 0, cr = 0, i;
  for (i = 0; i < n; i++) {
    var d = new Date(C.t[i] * 1000), dm = d.getUTCDate(), nx = new Date(C.t[i] * 1000 + 86400000).getUTCDate();
    tm.push(dm <= 3 || nx === 1);
  }
  for (i = 0; i < n; i++) {
    if (i >= W && ct > 0 && cr > 0) { tom[i] = st / ct; rest[i] = sr / cr; }
    if (ok(r[i])) { if (tm[i]) { st += r[i]; ct++; } else { sr += r[i]; cr++; } }      /* the next bar averages bars i-W+1 .. i */
    var k = i - W; if (k >= 0 && ok(r[k])) { if (tm[k]) { st -= r[k]; ct--; } else { sr -= r[k]; cr--; } }
  }
  return { tom: tom, rest: rest };
});

X2('halloween', { pane: true, p: {}, plots: [['win', 'line', '#38bdf8'], ['sum', 'line', '#fb923c']], levels: [0] }, function (C) {
  var n = C.c.length, M = B20.months(C), win = arr(n), sum = arr(n), sw = 0, cw = 0, ss = 0, cs = 0, done = {}, i;
  for (i = 0; i < n; i++) {
    var k = B20.mkey(C.t[i]);
    if (!done[k]) {                                   /* entering month k: every month before it is complete */
      done[k] = 1; var p = k - 1;
      if ((p in M.lc) && ((p - 1) in M.lc) && M.lc[p - 1] > 0) {
        var R = (M.lc[p] / M.lc[p - 1] - 1) * 100, mo = ((p % 12) + 12) % 12;
        if (mo >= 4 && mo <= 9) { ss += R; cs++; } else { sw += R; cw++; }
      }
    }
    if (cw) win[i] = sw / cw; if (cs) sum[i] = ss / cs;
  }
  return { win: win, sum: sum };
});

X2('seasmoy', { pane: true, p: {}, plots: [['avg', 'hist', ''], ['mtd', 'line', '#38bdf8']], levels: [0] }, function (C) {
  var n = C.c.length, lc = {}, s = [], c = [], avg = arr(n), mtd = arr(n), cur = null, i;
  for (i = 0; i < 12; i++) { s.push(0); c.push(0); }
  for (i = 0; i < n; i++) {
    var k = B20.mkey(C.t[i]);
    if (k !== cur) {                                  /* month cur is complete: add its return to its calendar month */
      if (cur !== null && ((cur - 1) in lc) && lc[cur - 1] > 0) { var mo = ((cur % 12) + 12) % 12; s[mo] += (lc[cur] / lc[cur - 1] - 1) * 100; c[mo]++; }
      cur = k;
    }
    lc[k] = C.c[i];
    var m = ((k % 12) + 12) % 12;
    if (c[m]) avg[i] = s[m] / c[m];
    if (((k - 1) in lc) && lc[k - 1] > 0) mtd[i] = (C.c[i] / lc[k - 1] - 1) * 100;
  }
  return { avg: avg, mtd: mtd };
});

X2('seasytd', { pane: true, p: {}, plots: [['ytd', 'line', '#38bdf8'], ['avg', 'line', '#facc15']], levels: [0] }, function (C) {
  var n = C.c.length, ytd = arr(n), avg = arr(n), Y = {}, done = [], cy = null, ref = N, i;
  for (i = 0; i < n; i++) {
    var y = new Date(C.t[i] * 1000).getUTCFullYear(), off = C.t[i] - Date.UTC(y, 0, 1) / 1000;
    if (y !== cy) { if (cy !== null && Y[cy]) done.push(Y[cy]); ref = cy === y - 1 && i > 0 ? C.c[i - 1] : N; cy = y; }
    if (ok(ref) && ref > 0 && ok(C.c[i])) { ytd[i] = (C.c[i] / ref - 1) * 100; (Y[y] = Y[y] || { o: [], v: [] }).o.push(off); Y[y].v.push(ytd[i]); }
    var s = 0, c = 0;
    for (var k = 0; k < done.length; k++) {           /* past years: their YTD at the last bar not later in the year than this one */
      var A = done[k], lo = 0, hi = A.o.length - 1, r = -1;
      while (lo <= hi) { var md = (lo + hi) >> 1; if (A.o[md] <= off) { r = md; lo = md + 1; } else hi = md - 1; }
      if (r >= 0) { s += A.v[r]; c++; }
    }
    if (c) avg[i] = s / c;
  }
  return { ytd: ytd, avg: avg };
});

X2('moonphase', { sparse: true, p: {}, plots: [], shapes: [{ key: 'full', below: false, color: '#facc15', text: '○' }, { key: 'new', below: true, color: '#9ca3af', text: '●' }] }, function (C, q, L) {
  var n = C.c.length, fu = arr(n), nw = arr(n); if (!n) return { full: fu, 'new': nw };
  var bs = L.barSec(C.t), k0 = Math.floor((C.t[0] / 86400 / 365.25 + 1970 - 2000) * 12.3685) - 2, k1 = Math.ceil((C.t[n - 1] / 86400 / 365.25 + 1970 - 2000) * 12.3685) + 2;
  for (var k = k0; k <= k1; k++) {
    var a = B20.barAt(C.t, B20.moon(k, 0), bs), b = B20.barAt(C.t, B20.moon(k, 0.5), bs);
    if (a >= 0) nw[a] = 1; if (b >= 0) fu[b] = 1;
  }
  return { full: fu, 'new': nw };
});
