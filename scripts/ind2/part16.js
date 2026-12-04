/* batch 16: other famous TradingView authors' open-source scripts (alexgrover, LuxAlgo, jdehorty, LonesomeTheBlue, AlgoAlpha, Julien_Eche, loxx); each written from its author's published method (no code copied) */
var B16 = {
  xo: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; },
  xu: function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; },
  /* pivot at j = i - n (n bars each side): strictly beyond the left bars, at least equal to the right ones */
  pivH: function (x, i, n) {
    var j = i - n; if (j - n < 0 || !ok(x[j])) return false;
    for (var k = 1; k <= n; k++) { if (!ok(x[j - k]) || !ok(x[j + k]) || !(x[j] > x[j - k]) || !(x[j] >= x[j + k])) return false; }
    return true;
  },
  pivL: function (x, i, n) {
    var j = i - n; if (j - n < 0 || !ok(x[j])) return false;
    for (var k = 1; k <= n; k++) { if (!ok(x[j - k]) || !ok(x[j + k]) || !(x[j] < x[j - k]) || !(x[j] <= x[j + k])) return false; }
    return true;
  },
  /* Pearson correlation of x with the bar index over the last n bars (NaN when x is flat or not all defined) */
  corrT: function (x, n) {
    var o = arr(x.length), mt = (n - 1) / 2;
    for (var i = n - 1; i < x.length; i++) {
      var s = 0, good = true, k;
      for (k = 0; k < n; k++) { var v = x[i - n + 1 + k]; if (!ok(v)) { good = false; break; } s += v; }
      if (!good) continue;
      var m = s / n, sxy = 0, syy = 0, sxx = 0;
      for (k = 0; k < n; k++) { var dy = x[i - n + 1 + k] - m, dx = k - mt; sxy += dx * dy; syy += dy * dy; sxx += dx * dx; }
      if (syy > 1e-24 * Math.max(1, m * m) * n && sxx > 0) o[i] = sxy / Math.sqrt(sxx * syy);
    }
    return o;
  },
  /* TradingView's supertrend logic (src hl2) on a given ATR series a; dir -1 = up-trend */
  stx: function (h, l, c, a, f) {
    var len = c.length, st = arr(len), dir = arr(len), pu = N, pl = N, pst = N;
    for (var i = 0; i < len; i++) {
      if (!ok(a[i])) { pu = N; pl = N; pst = N; continue; }
      var src = (h[i] + l[i]) / 2, ub = src + f * a[i], lb = src - f * a[i], d;
      if (ok(pl)) lb = (lb > pl || c[i - 1] < pl) ? lb : pl;
      if (ok(pu)) ub = (ub < pu || c[i - 1] > pu) ? ub : pu;
      if (i === 0 || !ok(a[i - 1])) d = 1; else if (pst === pu) d = c[i] > ub ? -1 : 1; else d = c[i] < lb ? 1 : -1;
      st[i] = d === -1 ? lb : ub; dir[i] = d; pu = ub; pl = lb; pst = st[i];
    }
    return { line: st, dir: dir };
  },
  /* CCI and MFI of a chosen source (Pine's ta.cci(src, n) / ta.mfi(src, n)) */
  cci: function (x, n) {
    var o = arr(x.length);
    for (var i = n - 1; i < x.length; i++) {
      var m = 0, k; for (k = 0; k < n; k++) m += x[i - k]; m /= n;
      var md = 0; for (k = 0; k < n; k++) md += Math.abs(x[i - k] - m); md /= n;
      if (md > 1e-12 * Math.max(1, Math.abs(m))) o[i] = (x[i] - m) / (0.015 * md);
    }
    return o;
  },
  mfi: function (x, v, n) {
    var o = arr(x.length);
    for (var i = n; i < x.length; i++) {
      var pos = 0, neg = 0;
      for (var k = 0; k < n; k++) { var j = i - k; if (x[j] > x[j - 1]) pos += x[j] * v[j]; else if (x[j] < x[j - 1]) neg += x[j] * v[j]; }
      if (neg !== 0) o[i] = 100 - 100 / (1 + pos / neg); else if (pos !== 0) o[i] = 100;
    }
    return o;
  },
  /* jdehorty's two-pole smoothing filter of WaveTrend 3D (missing history counts as 0) */
  dpf: function (x, lb) {
    var n = x.length, o = arr(n), om = -99 * Math.PI / (70 * lb), al = Math.exp(om), be = -al * al, ga = Math.cos(om) * 2 * al, de = 1 - ga - be;
    for (var i = 0; i < n; i++) {
      if (!ok(x[i])) continue;
      var x1 = i > 0 && ok(x[i - 1]) ? x[i - 1] : 0, f1 = i > 0 && ok(o[i - 1]) ? o[i - 1] : 0, f2 = i > 1 && ok(o[i - 2]) ? o[i - 2] : 0;
      o[i] = 0.5 * de * (x[i] + x1) + ga * f1 + be * f2;
    }
    return o;
  },
  /* percentile with linear interpolation between the sorted values (numpy's default) */
  pct: function (s, p) { var r = p / 100 * (s.length - 1), lo = Math.floor(r), hi = Math.ceil(r); return s[lo] + (s[hi] - s[lo]) * (r - lo); }
};

X2('andean', { pane: true, p: { len: 50, sig: 9 }, b: { len: [2, 500], sig: [1, 200] }, plots: [['bull', 'line', '#34d399'], ['bear', 'line', '#ff5a4d'], ['sig', 'line', '#fb923c']], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, a = 2 / (q.len + 1), bu = arr(n), be = arr(n), mx = arr(n), u1 = N, u2 = N, d1 = N, d2 = N;
  for (var i = 0; i < n; i++) {
    var c = C.c[i], o = C.o[i], c2 = c * c, o2 = o * o;
    if (i === 0) { u1 = c; u2 = c2; d1 = c; d2 = c2; }
    else { u1 = Math.max(c, o, u1 - (u1 - c) * a); u2 = Math.max(c2, o2, u2 - (u2 - c2) * a); d1 = Math.min(c, o, d1 + (c - d1) * a); d2 = Math.min(c2, o2, d2 + (c2 - d2) * a); }
    bu[i] = Math.sqrt(Math.max(0, d2 - d1 * d1)); be[i] = Math.sqrt(Math.max(0, u2 - u1 * u1)); mx[i] = Math.max(bu[i], be[i]);
  }
  return { bull: bu, bear: be, sig: L.ema(mx, q.sig) };
});

X2('ursi', { pane: true, p: { len: 14, sig: 14 }, b: { len: [2, 500], sig: [1, 200] }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, up = L.highest(c, q.len), lo = L.lowest(c, q.len), d = arr(n), ad = arr(n), v = arr(n), i;
  for (i = 1; i < n; i++) {
    var r = up[i] - lo[i];
    d[i] = ok(up[i]) && ok(up[i - 1]) && up[i] > up[i - 1] ? r : ok(lo[i]) && ok(lo[i - 1]) && lo[i] < lo[i - 1] ? -r : c[i] - c[i - 1];
    ad[i] = Math.abs(d[i]);
  }
  var nu = L.rma(d, q.len), de = L.rma(ad, q.len);
  for (i = 0; i < n; i++) if (ok(nu[i]) && ok(de[i]) && de[i] > 0) v[i] = nu[i] / de[i] * 50 + 50;
  return { v: v, sig: L.ema(v, q.sig) };
});

X2('sqzidx', { pane: true, p: { sqconv: 50, len: 20 }, b: { sqconv: [1.5, 1000, 1], len: [3, 500] }, plots: [['v', 'line', '#facc15']], levels: [80, 50, 20], range: [0, 100] }, function (C, q) {
  var n = C.c.length, d = arr(n), mx = N, mn = N, i;
  for (i = 0; i < n; i++) {
    var s = C.c[i];
    if (i === 0) { mx = s; mn = s; } else { mx = Math.max(s, mx - (mx - s) / q.sqconv); mn = Math.min(s, mn + (s - mn) / q.sqconv); }
    if (mx - mn > 0) d[i] = Math.log(mx - mn);
  }
  var r = B16.corrT(d, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(r[i])) o[i] = -50 * r[i] + 50;
  return { v: o };
});

X2('stosclux', { pane: true, p: { len: 10, mult: 2, sm: 72 }, b: { len: [1, 500], mult: [0.1, 20, 1], sm: [1, 500] }, plots: [['hist', 'hist', ''], ['osc', 'line', '#38bdf8'], ['ama', 'line', '#fb923c']], levels: [50, 0, -50], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, q.len), osc = arr(n), am = arr(n), df = arr(n), up = N, lo = N, t = 0, ama = N;
  for (var i = 0; i < n; i++) {
    if (!ok(at[i])) continue;
    var hl = (C.h[i] + C.l[i]) / 2, u = hl + at[i] * q.mult, d = hl - at[i] * q.mult;
    if (!ok(up)) { up = u; lo = d; }
    else { t = c[i] > up ? 1 : c[i] < lo ? 0 : t; up = c[i - 1] < up ? Math.min(u, up) : u; lo = c[i - 1] > lo ? Math.max(d, lo) : d; }
    var spt = t ? lo : up, w = up - lo, o = w !== 0 ? Math.max(-1, Math.min(1, (c[i] - spt) / w)) : 0;
    ama = ok(ama) ? ama + o * o / q.len * (o - ama) : o;
    osc[i] = 100 * o; am[i] = 100 * ama; df[i] = osc[i] - am[i];
  }
  return { osc: osc, ama: am, hist: L.ema(df, q.sm) };
});

X2('rangedet', { sparse: true, breaks: true, p: { len: 20, mult: 1, atr: 500 }, b: { len: [2, 500], mult: [0.1, 20, 1], atr: [1, 2000] }, plots: [['top', 'line', '#38bdf8'], ['mid', 'line', 'rgba(156,163,175,.7)'], ['bot', 'line', '#38bdf8']],
  band: ['top', 'bot', 'rgba(56,189,248,.07)'], shapes: [{ key: 'up', below: true, color: '#34d399', text: 'R+' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'R-' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, q.atr), ma = L.sma(c, q.len), top = arr(n), bot = arr(n), mid = arr(n), up = arr(n), dn = arr(n);
  var tp = N, bt = N, t = 0, os = 0, pc = -1, i, k;
  for (i = 0; i < n; i++) {
    var cnt = -1;
    if (ok(at[i]) && ok(ma[i]) && i >= q.len - 1) {
      var w = at[i] * q.mult; cnt = 0;
      for (k = 0; k < q.len; k++) if (Math.abs(c[i - k] - ma[i]) > w) cnt++;
      if (cnt === 0 && pc !== 0) {
        if (ok(tp) && i - q.len <= t) { tp = Math.max(ma[i] + w, tp); bt = Math.min(ma[i] - w, bt); }
        else { tp = ma[i] + w; bt = ma[i] - w; os = 0; }
        t = i;
      } else if (cnt === 0) t = i;
    }
    pc = cnt;
    if (!ok(tp)) continue;
    if (c[i] > tp && os !== 1) { os = 1; up[i] = 1; } else if (c[i] < bt && os !== -1) { os = -1; dn[i] = 1; }
    top[i] = tp; bot[i] = bt; mid[i] = (tp + bt) / 2;
  }
  return { top: top, mid: mid, bot: bot, up: up, dn: dn };
});

X2('stai', { sparse: true, p: { len: 10, stmin: 1, stmax: 5, ststep: 0.5, perfa: 10, stclus: 2 }, b: { len: [1, 500], stmin: [0.1, 20, 1], stmax: [0.1, 20, 1], ststep: [0.1, 5, 1], perfa: [2, 500], stclus: [0, 2] },
  plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ama', 'line', 'rgba(250,204,21,.7)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, at = L.atr(h, l, c, q.len), i, k, it;
  var lo = Math.min(q.stmin, q.stmax), hi = Math.max(q.stmin, q.stmax), K = Math.min(50, Math.floor((hi - lo) / q.ststep + 1e-9) + 1);
  var F = [], U = [], D = [], T = [], O = [], P = [];
  for (k = 0; k < K; k++) { F.push(lo + k * q.ststep); U.push(N); D.push(N); T.push(0); O.push(N); P.push(0); }
  var ab = 2 / (q.perfa + 1), ach = arr(n), ts = arr(n), dir = arr(n), am = arr(n), buy = arr(n), sell = arr(n), fu = N, fd = N, fos = 0, ama = N;
  for (i = 1; i < n; i++) ach[i] = Math.abs(c[i] - c[i - 1]);
  var den = L.ema(ach, q.perfa);
  for (i = 0; i < n; i++) {
    if (!ok(at[i])) continue;
    var hl = (h[i] + l[i]) / 2;
    for (k = 0; k < K; k++) {
      var up = hl + at[i] * F[k], dn = hl - at[i] * F[k];
      if (!ok(U[k])) { U[k] = up; D[k] = dn; O[k] = up; continue; }
      T[k] = c[i] > U[k] ? 1 : c[i] < D[k] ? 0 : T[k];
      U[k] = c[i - 1] < U[k] ? Math.min(up, U[k]) : up;
      D[k] = c[i - 1] > D[k] ? Math.max(dn, D[k]) : dn;
      var sg = c[i - 1] > O[k] ? 1 : c[i - 1] < O[k] ? -1 : 0;
      P[k] += ab * ((c[i] - c[i - 1]) * sg - P[k]);
      O[k] = T[k] === 1 ? D[k] : U[k];
    }
    /* k-means of the factors' performances into 3 clusters, started at the 25th/50th/75th percentiles */
    var srt = P.slice().sort(function (x, y) { return x - y; }), cen = [B16.pct(srt, 25), B16.pct(srt, 50), B16.pct(srt, 75)], mem;
    for (it = 0; it < 1000; it++) {
      mem = [[], [], []];
      for (k = 0; k < K; k++) { var bj = 0, bd = Math.abs(P[k] - cen[0]); for (var j = 1; j < 3; j++) { var dd = Math.abs(P[k] - cen[j]); if (dd < bd) { bd = dd; bj = j; } } mem[bj].push(k); }
      var nc = cen.slice(), same = true;
      for (j = 0; j < 3; j++) if (mem[j].length) { var s = 0; for (k = 0; k < mem[j].length; k++) s += P[mem[j][k]]; nc[j] = s / mem[j].length; if (nc[j] !== cen[j]) same = false; }
      cen = nc; if (same) break;
    }
    var cl = q.stclus; while (cl > 0 && !mem[cl].length) cl--; if (!mem[cl].length) cl = mem[1].length ? 1 : 2;
    var sf = 0, sp = 0; for (k = 0; k < mem[cl].length; k++) { sf += F[mem[cl][k]]; sp += P[mem[cl][k]]; }
    var tf = sf / mem[cl].length, pidx = ok(den[i]) && den[i] > 0 ? Math.min(1, Math.max(sp / mem[cl].length, 0) / den[i]) : 0;
    var u2 = hl + at[i] * tf, d2 = hl - at[i] * tf;
    if (!ok(fu)) { fu = u2; fd = d2; } else { fu = c[i - 1] < fu ? Math.min(u2, fu) : u2; fd = c[i - 1] > fd ? Math.max(d2, fd) : d2; }
    var pos = fos;
    fos = c[i] > fu ? 1 : c[i] < fd ? 0 : fos;
    ts[i] = fos ? fd : fu; dir[i] = fos ? 1 : -1;
    ama = ok(ama) ? ama + pidx * (ts[i] - ama) : ts[i]; am[i] = ama;
    if (fos === 1 && pos === 0 && ok(ts[i - 1])) buy[i] = 1; else if (fos === 0 && pos === 1) sell[i] = 1;
  }
  var tr = L.trail(dir, ts);
  return { up: tr.up, dn: tr.dn, ama: am, buy: buy, sell: sell };
});

X2('rsiml', { pane: true, p: { tmin: 10, tmax: 20, lo: 30, hi: 70 }, b: { tmin: [1, 200], tmax: [1, 200], lo: [1, 99], hi: [1, 99] }, plots: [['v', 'line', '#38bdf8'], ['ub', 'line', '#ff5a4d'], ['lb', 'line', '#34d399']], levels: [70, 50, 30], range: [0, 100] }, function (C, q) {
  var n = C.c.length, a0 = Math.min(q.tmin, q.tmax), a1 = Math.max(q.tmin, q.tmax), M = a1 - a0 + 1, nu = [], de = [], v = arr(n), ub = arr(n), lb = arr(n), bm = N, sm = N, i, k;
  for (k = 0; k < M; k++) { nu.push(0); de.push(0); }
  for (i = 0; i < n; i++) {
    var d = i > 0 ? C.c[i] - C.c[i - 1] : 0, s = 0, ob = 0, os = 0, good = true;
    for (k = 0; k < M; k++) {
      var al = 1 / (a0 + k); nu[k] = al * d + (1 - al) * nu[k]; de[k] = al * Math.abs(d) + (1 - al) * de[k];
      if (!(de[k] > 0)) { good = false; continue; }
      var r = 50 * nu[k] / de[k] + 50; s += r; if (r > q.hi) ob++; if (r < q.lo) os++;
    }
    if (!good) { bm = N; sm = N; continue; }
    var av = s / M;
    bm = ok(bm) ? bm + ob / M * (av - bm) : av; sm = ok(sm) ? sm + os / M * (av - sm) : av;
    v[i] = av; ub[i] = bm; lb[i] = sm;
  }
  return { v: v, ub: ub, lb: lb };
});

X2('bbbo', { pane: true, p: { len: 14, mult: 1 }, b: { len: [2, 500], mult: [0.1, 20, 1] }, plots: [['bull', 'line', '#34d399'], ['bear', 'line', '#ff5a4d']], levels: [50], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, c = C.c, sd = L.stdev(c, q.len), e = L.ema(c, q.len), bu = arr(n), be = arr(n), i, k;
  for (i = 0; i < n; i++) {
    var b1 = 0, b2 = 0, r1 = 0, r2 = 0, good = i >= q.len - 1;
    for (k = 0; good && k < q.len; k++) {
      var j = i - k; if (!ok(sd[j]) || !ok(e[j])) { good = false; break; }
      var u = e[j] + sd[j] * q.mult, w = e[j] - sd[j] * q.mult;
      b1 += Math.max(c[j] - u, 0); b2 += Math.abs(c[j] - u); r1 += Math.max(w - c[j], 0); r2 += Math.abs(w - c[j]);
    }
    if (!good) continue;
    if (b2 > 0) bu[i] = 100 * b1 / b2; if (r2 > 0) be[i] = 100 * r1 / r2;
  }
  return { bull: bu, bear: be };
});

X2('wt3d', { pane: true, p: { len: 20, wtqm: 50, wtff: 0.75, wtfn: 1, wtfs: 1.75 }, b: { len: [2, 500], wtqm: [2, 1000], wtff: [0.05, 10, 1], wtfn: [0.05, 10, 1], wtfs: [0.05, 10, 1] },
  plots: [['fast', 'line', '#22d3ee'], ['norm', 'line', '#facc15'], ['slow', 'line', '#c084fc']], levels: [0.5, 0, -0.5], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, c = C.c, d = arr(n), d2 = arr(n), th = arr(n), i;
  for (i = 2; i < n; i++) { d[i] = c[i] - c[i - 2]; d2[i] = d[i] * d[i]; }
  var sq = L.sum(d2, q.wtqm);
  for (i = 0; i < n; i++) if (ok(sq[i]) && sq[i] > 0) { var x = d[i] / Math.sqrt(sq[i] / q.wtqm); th[i] = -1 + 2 / (1 + Math.exp(-2 * x)); }
  return { fast: B16.dpf(th, q.len * q.wtff), norm: B16.dpf(th, q.len * q.wtfn), slow: B16.dpf(th, q.len * q.wtfs) };
});

X2('bofind', { p: { n: 5, kback: 200, pct: 3, botests: 2 }, b: { n: [1, 50], kback: [10, 1000], pct: [0.1, 100, 1], botests: [1, 20] }, plots: [],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'BO' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'BD' }] }, function (C, q) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, o = C.o, P = q.n, buy = arr(n), sell = arr(n), hv = [], hp = [], lv = [], lp = [], i, x;
  for (i = 0; i < n; i++) {
    var ll = Math.max(Math.min(i, 300), 1), H = -Infinity, Lw = Infinity;
    for (x = i - ll + 1; x <= i; x++) { if (h[x] > H) H = h[x]; if (l[x] < Lw) Lw = l[x]; }
    var cw = (H - Lw) * q.pct / 100;
    if (B16.pivH(h, i, P)) { hv.unshift(h[i - P]); hp.unshift(i - P); }
    if (B16.pivL(l, i, P)) { lv.unshift(l[i - P]); lp.unshift(i - P); }
    while (hp.length && i - hp[hp.length - 1] > q.kback) { hp.pop(); hv.pop(); }
    while (lp.length && i - lp[lp.length - 1] > q.kback) { lp.pop(); lv.pop(); }
    if (i < P) continue;
    var hg = -Infinity, lw = Infinity; for (x = i - P; x < i; x++) { if (h[x] > hg) hg = h[x]; if (l[x] < lw) lw = l[x]; }
    if (hv.length >= q.botests && c[i] > o[i] && c[i] > hg) {
      var bm = hv[0], xx = 0, num = 0;
      for (x = 0; x < hv.length; x++) { if (hv[x] >= c[i]) break; xx = x; bm = Math.max(bm, hv[x]); }
      if (xx >= q.botests && o[i] <= bm) {
        for (x = 0; x <= xx; x++) if (hv[x] <= bm && hv[x] >= bm - cw) num++;
        if (num >= q.botests && hg < bm) buy[i] = 1;
      }
    }
    if (lv.length >= q.botests && c[i] < o[i] && c[i] < lw) {
      var bn = lv[0], yy = 0, nm = 0;
      for (x = 0; x < lv.length; x++) { if (lv[x] <= c[i]) break; yy = x; bn = Math.min(bn, lv[x]); }
      if (yy >= q.botests && o[i] >= bn) {
        for (x = 0; x <= yy; x++) if (lv[x] >= bn && lv[x] <= bn + cw) nm++;
        if (nm >= q.botests && lw > bn) sell[i] = 1;
      }
    }
  }
  return { buy: buy, sell: sell };
});

X2('divmany', { p: { n: 5, kback: 100, maxpiv: 10 }, b: { n: [1, 50], kback: [10, 500], maxpiv: [1, 50] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, v = C.v, P = q.n, i, x, y, k, md = L.macd(c, 12, 26, 9), st = L.stoch(C.h, C.l, c, 14, 3, 1).k, mo = arr(n);
  for (i = 10; i < n; i++) mo[i] = c[i] - c[i - 10];
  var vw = L.map2(L.vwma(c, v, 12), L.vwma(c, v, 26), function (a, b) { return a - b; });
  var S = [md.macd, md.hist, L.rsi(c, 14), st, B16.cci(c, 10), mo, L.obv(c, v), vw, L.cmf(C.h, C.l, c, v, 21), B16.mfi(c, v, 14)];
  var lpos = [], lval = [], hpos = [], hval = [], bull = arr(n), bear = arr(n), pb = 0, pr = 0;
  function div(s, i, pos, val, pos2) {
    var cf = pos2 ? (s[i] > s[i - 1] || c[i] > c[i - 1]) : (s[i] < s[i - 1] || c[i] < c[i - 1]);
    if (!ok(s[i]) || !ok(s[i - 1]) || !cf) return false;
    for (var x = 0; x < pos.length; x++) {
      var len = i - pos[x]; if (len > q.kback) break;
      if (len <= 5 || !ok(s[pos[x]])) continue;
      var cond = pos2 ? (s[i - 1] > s[pos[x]] && c[i - 1] < val[x]) : (s[i - 1] < s[pos[x]] && c[i - 1] > val[x]);
      if (!cond) continue;
      var s1 = (s[i - 1] - s[pos[x]]) / (len - 1), v1 = s[i - 1] - s1, s2 = (c[i - 1] - c[pos[x]]) / (len - 1), v2 = c[i - 1] - s2, okk = true;
      for (var y = 2; y <= len - 1; y++) {
        var a = s[i - y], b = c[i - y];
        if (!ok(a) || (pos2 ? (a < v1 || b < v2) : (a > v1 || b > v2))) { okk = false; break; }
        v1 -= s1; v2 -= s2;
      }
      if (okk) return true;
    }
    return false;
  }
  for (i = 0; i < n; i++) {
    if (B16.pivL(c, i, P)) { lpos.unshift(i - P); lval.unshift(c[i - P]); if (lpos.length > q.maxpiv) { lpos.pop(); lval.pop(); } }
    if (B16.pivH(c, i, P)) { hpos.unshift(i - P); hval.unshift(c[i - P]); if (hpos.length > q.maxpiv) { hpos.pop(); hval.pop(); } }
    var nb = 0, nr = 0;
    if (i > 0) for (k = 0; k < S.length; k++) { if (div(S[k], i, lpos, lval, true)) nb++; if (div(S[k], i, hpos, hval, false)) nr++; }
    if (nb > 0 && pb === 0) bull[i] = 1; if (nr > 0 && pr === 0) bear[i] = 1;
    pb = nb; pr = nr;
  }
  return { bull: bull, bear: bear };
});

X2('mlast', { sparse: true, p: { len: 10, mult: 3, mltrain: 100 }, b: { len: [1, 500], mult: [0.1, 20, 1], mltrain: [10, 1000] },
  plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, T = q.mltrain, at = L.atr(C.h, C.l, C.c, q.len), ac = arr(n), i, k, j, it;
  for (i = T - 1; i < n; i++) {
    var hi = -Infinity, lo = Infinity, good = true;
    for (k = 0; k < T; k++) { var v = at[i - k]; if (!ok(v)) { good = false; break; } if (v > hi) hi = v; if (v < lo) lo = v; }
    if (!good) continue;
    var cen = [lo + (hi - lo) * 0.75, lo + (hi - lo) * 0.5, lo + (hi - lo) * 0.25];
    for (it = 0; it < 100; it++) {
      var s = [0, 0, 0], m = [0, 0, 0];
      for (k = 0; k < T; k++) {
        var x = at[i - k], e0 = Math.abs(x - cen[0]), e1 = Math.abs(x - cen[1]), e2 = Math.abs(x - cen[2]);
        if (e0 < e1 && e0 < e2) { s[0] += x; m[0]++; } else if (e1 < e0 && e1 < e2) { s[1] += x; m[1]++; } else if (e2 < e0 && e2 < e1) { s[2] += x; m[2]++; }
      }
      var nc = cen.slice(), same = true;
      for (j = 0; j < 3; j++) { if (m[j]) nc[j] = s[j] / m[j]; if (nc[j] !== cen[j]) same = false; }
      cen = nc; if (same) break;
    }
    var bj = 0, bd = Math.abs(at[i] - cen[0]);
    for (j = 1; j < 3; j++) { var dd = Math.abs(at[i] - cen[j]); if (dd < bd) { bd = dd; bj = j; } }
    ac[i] = cen[bj];
  }
  var r = B16.stx(C.h, C.l, C.c, ac, q.mult), dir = arr(n), buy = arr(n), sell = arr(n);
  for (i = 0; i < n; i++) if (ok(r.dir[i])) {
    dir[i] = -r.dir[i];
    if (i > 0 && ok(r.dir[i - 1])) { if (r.dir[i] === -1 && r.dir[i - 1] === 1) buy[i] = 1; else if (r.dir[i] === 1 && r.dir[i - 1] === -1) sell[i] = 1; }
  }
  var tr = L.trail(dir, r.line);
  return { up: tr.up, dn: tr.dn, buy: buy, sell: sell };
});

X2('zlts', { sparse: true, p: { len: 70, mult: 1.2 }, b: { len: [2, 500], mult: [0.1, 20, 1] },
  plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ub', 'line', 'rgba(255,90,77,.45)'], ['lb', 'line', 'rgba(52,211,153,.45)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }, { key: 'ebuy', below: true, color: 'rgba(52,211,153,.6)', text: '+' }, { key: 'esell', below: false, color: 'rgba(255,90,77,.6)', text: '-' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, lag = Math.floor((q.len - 1) / 2), x = arr(n), i;
  for (i = lag; i < n; i++) x[i] = 2 * c[i] - c[i - lag];
  var zl = L.ema(x, q.len), vh = L.highest(L.atr(C.h, C.l, c, q.len), q.len * 3), U = arr(n), D = arr(n), tr = arr(n), ub = arr(n), lb = arr(n), dir = arr(n);
  var buy = arr(n), sell = arr(n), eb = arr(n), es = arr(n), t = 0, pt = 0;
  for (i = 0; i < n; i++) if (ok(zl[i]) && ok(vh[i])) { U[i] = zl[i] + vh[i] * q.mult; D[i] = zl[i] - vh[i] * q.mult; }
  for (i = 0; i < n; i++) {
    pt = t;
    if (B16.xo(c, U, i)) t = 1;
    if (B16.xu(c, D, i)) t = -1;
    tr[i] = t;
    if (!ok(zl[i])) continue;
    dir[i] = t > 0 ? 1 : -1;
    if (t === -1 && ok(U[i])) ub[i] = U[i]; if (t === 1 && ok(D[i])) lb[i] = D[i];
    if (t > 0 && pt <= 0) buy[i] = 1; else if (t < 0 && pt >= 0) sell[i] = 1;
    if (B16.xo(c, zl, i) && t === 1 && pt === 1) eb[i] = 1; if (B16.xu(c, zl, i) && t === -1 && pt === -1) es[i] = 1;
  }
  var w = L.trail(dir, zl);
  return { up: w.up, dn: w.dn, ub: ub, lb: lb, buy: buy, sell: sell, ebuy: eb, esell: es };
});

X2('atfind', { p: { mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q) {
  var n = C.c.length, y = arr(n), up = arr(n), mid = arr(n), lo = arr(n), i, k, p;
  for (i = 0; i < n; i++) if (C.c[i] > 0) y[i] = Math.log(C.c[i]);
  for (i = 19; i < n; i++) {
    var best = -1, bf = N, bs = N;
    for (p = 20; p <= 200 && p <= i + 1; p += 10) {
      var sy = 0, good = true;
      for (k = 0; k < p; k++) { var v = y[i - p + 1 + k]; if (!ok(v)) { good = false; break; } sy += v; }
      if (!good) continue;
      var my = sy / p, mx = (p - 1) / 2, sxx = 0, sxy = 0, syy = 0;
      for (k = 0; k < p; k++) { var dx = k - mx, dy = y[i - p + 1 + k] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
      var r = syy > 0 ? Math.abs(sxy) / Math.sqrt(sxx * syy) : 0;
      if (r > best) { best = r; var b = sxy / sxx; bf = my + b * mx; bs = Math.sqrt(Math.max(0, syy - b * sxy) / (p - 1)); }
    }
    if (best < 0) continue;
    mid[i] = Math.exp(bf); up[i] = Math.exp(bf + q.mult * bs); lo[i] = Math.exp(bf - q.mult * bs);
  }
  return { up: up, mid: mid, lo: lo };
});

X2('stdgauss', { sparse: true, p: { len: 25, poles: 4, sdl: 10, mult: 1 }, b: { len: [2, 500], poles: [1, 9], sdl: [2, 500], mult: [0, 20, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, N2 = q.poles, w = 2 * Math.PI / q.len, b = (1 - Math.cos(w)) / (Math.pow(1.414, 2 / N2) - 1), a = -b + Math.sqrt(b * b + 2 * b);
  var g = arr(n), cf = [], i, r, f = 1, an = Math.pow(a, N2);
  for (r = 1; r <= N2; r++) { f = f * (N2 - r + 1) / r; cf.push(f * Math.pow(1 - a, r)); }
  for (i = 0; i < n; i++) {
    var s = an * C.c[i], sg = 1;
    for (r = 1; r <= N2; r++) { s += sg * cf[r - 1] * (i - r >= 0 ? g[i - r] : 0); sg = -sg; }
    g[i] = s;
  }
  var sd = L.stdev(g, q.sdl), o = arr(n), dir = arr(n), pv = N;
  for (i = 0; i < n; i++) {
    var th = ok(sd[i]) ? q.mult * sd[i] : N, pp = ok(pv) ? pv : 0;
    pv = ok(th) && Math.abs(g[i] - pp) < th ? pp : g[i]; o[i] = pv;
    dir[i] = i > 0 && o[i] < o[i - 1] ? -1 : i > 0 && o[i] > o[i - 1] ? 1 : (i > 0 && ok(dir[i - 1]) ? dir[i - 1] : 1);
  }
  for (i = 0; i < Math.min(n, 2 * q.len); i++) o[i] = N;
  var t = L.trail(dir, o);
  return { up: t.up, dn: t.dn };
});
