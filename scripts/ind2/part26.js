/* batch 26: built-in libraries of other platforms (Tongdaxin/Wenhua Chinese formulas, Chan theory, Japanese Ichimoku/Sakata tradition, Russian MT4 digital filters, TradeStation ShowMe); each written from its author's published method (no code copied) */
var B26 = {
  /* Kravchuk's digital filters (FATL, RFTL, SATL, RSTL): fixed FIR weights, newest bar first (the Finware set distributed with MetaTrader) */
  FATL: [0.4360409450, 0.3658689069, 0.2460452079, 0.1104506886, -0.0054034585, -0.0760367731, -0.0933058722, -0.0670110374, -0.0190795053, 0.0259609206,
    0.0502044896, 0.0477818607, 0.0249252327, -0.0047706151, -0.0272432537, -0.0338917071, -0.0244141482, -0.0055774838, 0.0128149838, 0.0226522218,
    0.0208778257, 0.0100299086, -0.0036771622, -0.0136744850, -0.0160483392, -0.0108597376, -0.0016060704, 0.0069480557, 0.0110573605, 0.0095711419,
    0.0040444064, -0.0023824623, -0.0067093714, -0.0072003400, -0.0047717710, 0.0005541115, 0.0007860160, 0.0130129076, 0.0040364019],
  RFTL: [-0.0025097319, 0.0513007762, 0.1142800493, 0.1699342860, 0.2025269304, 0.2025269304, 0.1699342860, 0.1142800493, 0.0513007762, -0.0025097319,
    -0.0353166244, -0.0433375629, -0.0311244617, -0.0088618137, 0.0120580088, 0.0233183633, 0.0221931304, 0.0115769653, -0.0022157966, -0.0126536111,
    -0.0157416029, -0.0113395830, -0.0025905610, 0.0059521459, 0.0105212252, 0.0096970755, 0.0046585685, -0.0017079230, -0.0063513565, -0.0074539350,
    -0.0050439973, -0.0007459678, 0.0032271474, 0.0051357867, 0.0044454862, 0.0018784961, -0.0011065767, -0.0031162862, -0.0033443253, -0.0022163335,
    0.0002573669, 0.0003650790, 0.0060440751, 0.0018747783],
  SATL: [0.0982862174, 0.0975682269, 0.0961401078, 0.0940230544, 0.0912437090, 0.0878391006, 0.0838544303, 0.0793406350, 0.0743569346, 0.0689666682,
    0.0632381578, 0.0572428925, 0.0510534242, 0.0447468229, 0.0383959950, 0.0320735368, 0.0258537721, 0.0198005183, 0.0139807863, 0.0084512448,
    0.0032639979, -0.0015350359, -0.0059060082, -0.0098190256, -0.0132507215, -0.0161875265, -0.0186164872, -0.0205446727, -0.0219739146, -0.0229204861,
    -0.0234080863, -0.0234566315, -0.0231017777, -0.0223796900, -0.0213300463, -0.0199924534, -0.0184126992, -0.0166377699, -0.0147139428, -0.0126796776,
    -0.0105938331, -0.0084736770, -0.0063841850, -0.0043466731, -0.0023956944, -0.0005535180, 0.0011421469, 0.0026845693, 0.0040471369, 0.0052380201,
    0.0062194591, 0.0070340085, 0.0076266453, 0.0080376628, 0.0083037666, 0.0083694798, 0.0082901022, 0.0080741359, 0.0077543820, 0.0073260526,
    0.0068163569, 0.0062325477, 0.0056078229, 0.0049516078, 0.0161380976],
  RSTL: [-0.0074151919, -0.0060698985, -0.0044979052, -0.0027054278, -0.0007031702, 0.0014951741, 0.0038713513, 0.0064043271, 0.0090702334, 0.0118431116,
    0.0146922652, 0.0175884606, 0.0204976517, 0.0233865835, 0.0262218588, 0.0289681736, 0.0315922931, 0.0340614696, 0.0363444061, 0.0384120882,
    0.0402373884, 0.0417969735, 0.0430701377, 0.0440399188, 0.0446941124, 0.0450230100, 0.0450230100, 0.0446941124, 0.0440399188, 0.0430701377,
    0.0417969735, 0.0402373884, 0.0384120882, 0.0363444061, 0.0340614696, 0.0315922931, 0.0289681736, 0.0262218588, 0.0233865835, 0.0204976517,
    0.0175884606, 0.0146922652, 0.0118431116, 0.0090702334, 0.0064043271, 0.0038713513, 0.0014951741, -0.0007031702, -0.0027054278, -0.0044979052,
    -0.0060698985, -0.0074151919, -0.0085278517, -0.0094111161, -0.0100658241, -0.0104994302, -0.0107227904, -0.0107450280, -0.0105824763, -0.0102517019,
    -0.0097708805, -0.0091581551, -0.0084345004, -0.0076214397, -0.0067401718, -0.0058083144, -0.0048528295, -0.0038816271, -0.0029244713, -0.0019911267,
    -0.0010974211, -0.0002535559, 0.0005231953, 0.0012297491, 0.0018539149, 0.0023994354, 0.0028490136, 0.0032221429, 0.0034936183, 0.0036818974,
    0.0038037944, 0.0038338964, 0.0037975350, 0.0036986051, 0.0035521320, 0.0033559226, 0.0031224409, 0.0028550092, 0.0025688349, 0.0022682355,
    0.0073925495],
  /* FIR filter: out[i] = sum w[k]·x[i−k], NaN until w.length defined values */
  fir: function (x, w) {
    var n = x.length, m = w.length, o = arr(n);
    for (var i = m - 1; i < n; i++) {
      var s = 0, good = true;
      for (var k = 0; k < m; k++) { var v = x[i - k]; if (!ok(v)) { good = false; break; } s += w[k] * v; }
      if (good) o[i] = s;
    }
    return o;
  },
  /* Chinese SMA(X, N, M) of Tongdaxin: Y = (M·X + (N − M)·Y′)/N, started at the first defined X */
  csma: function (x, n, m) {
    var o = arr(x.length), y = N;
    for (var i = 0; i < x.length; i++) { if (!ok(x[i])) continue; y = ok(y) ? (m * x[i] + (n - m) * y) / n : x[i]; o[i] = y; }
    return o;
  },
  /* pivot at bar j = i − len, known at bar i: 1 high, −1 low, 0 none (a bar that is both counts as a high) */
  piv: function (h, l, len, i) {
    var j = i - len, k, up = true, dn = true; if (j - len < 0) return 0;
    for (k = 1; k <= len; k++) {
      if (!(h[j] > h[j - k]) || !(h[j] >= h[j + k])) up = false;
      if (!(l[j] < l[j - k]) || !(l[j] <= l[j + k])) dn = false;
      if (!up && !dn) return 0;
    }
    return up ? 1 : dn ? -1 : 0;
  },
  /* alternating swing list (same type in a row keeps the more extreme), updated at each confirmation; f(i, zz) called on every bar */
  swings: function (C, len, f) {
    var zz = [];
    for (var i = 0; i < C.c.length; i++) {
      var pv = B26.piv(C.h, C.l, len, i);
      if (pv) {
        var j = i - len, v = pv > 0 ? C.h[j] : C.l[j], ls = zz[zz.length - 1];
        if (ls && ls.t === pv) { if (pv > 0 ? v > ls.v : v < ls.v) { ls.v = v; ls.i = j; } } else zz.push({ t: pv, v: v, i: j });
      }
      f(i, zz);
    }
  },
  /* Chan theory (缠论): containment-merged bars → fractals → strokes (笔); calls back on each confirmed vertex */
  chan: function (C, onVertex) {
    var n = C.c.length, M = [], P = null, i;
    for (i = 0; i < n; i++) {
      var h = C.h[i], l = C.l[i], k = M.length - 1;
      if (k >= 0) {
        var m = M[k];
        if ((h >= m.h && l <= m.l) || (h <= m.h && l >= m.l)) {          /* containment: merge in the current direction */
          var up = k === 0 || m.h > M[k - 1].h;
          if (up) { if (h > m.h) { m.h = h; m.hi = i; } if (l > m.l) { m.l = l; m.lo = i; } }
          else { if (h < m.h) { m.h = h; m.hi = i; } if (l < m.l) { m.l = l; m.lo = i; } }
          continue;
        }
      }
      M.push({ h: h, l: l, hi: i, lo: i });
      k = M.length - 1;
      if (k < 2) continue;
      var a = M[k - 2], b = M[k - 1], c = M[k], F = null;
      if (b.h > a.h && b.h > c.h) F = { t: 1, v: b.h, k: k - 1, i: b.hi };
      else if (b.l < a.l && b.l < c.l) F = { t: -1, v: b.l, k: k - 1, i: b.lo };
      if (!F) continue;
      if (!P) { P = F; continue; }
      if (F.t === P.t) { if (F.t > 0 ? F.v > P.v : F.v < P.v) P = F; continue; }
      if (F.k - P.k >= 4 && (P.t > 0 ? F.v < P.v : F.v > P.v)) { onVertex(P, i); P = F; }
    }
  },
  sstd: function (x, n) {                       /* sample standard deviation (STD of Tongdaxin) */
    var o = arr(x.length);
    for (var i = n - 1; i < x.length; i++) {
      var s = 0, s2 = 0, good = true;
      for (var k = 0; k < n; k++) { var v = x[i - k]; if (!ok(v)) { good = false; break; } s += v; }
      if (!good) continue;
      var mu = s / n;
      for (k = 0; k < n; k++) { var d = x[i - k] - mu; s2 += d * d; }
      o[i] = Math.sqrt(s2 / (n - 1));
    }
    return o;
  }
};

/* ---------- Tongdaxin / Wenhua (Chinese formula libraries) ---------- */
X2('mike', { p: { len: 10 }, b: { len: [2, 120] }, plots: [['sr', 'line', 'rgba(255,90,77,.55)'], ['mr', 'line', 'rgba(255,90,77,.8)'], ['wr', 'line', '#ff5a4d'],
  ['ws', 'line', '#34d399'], ['ms', 'line', 'rgba(52,211,153,.8)'], ['ss', 'line', 'rgba(52,211,153,.55)']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), K = ['wr', 'mr', 'sr', 'ws', 'ms', 'ss'], o = {}, i, j;
  for (j = 0; j < 6; j++) o[K[j]] = arr(n);
  for (i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i])) continue;
    var t = (C.h[i] + C.l[i] + C.c[i]) / 3, H = hh[i], Lo = ll[i];
    var v = [t + (t - Lo), t + (H - Lo), 2 * H - Lo, t - (H - t), t - (H - Lo), 2 * Lo - H];
    for (j = 0; j < 6; j++) if (v[j] > 0.25 * t && v[j] < 4 * t) o[K[j]][i] = v[j];
  }
  return o;
});

X2('bbi', { p: { l1: 3, l2: 6, l3: 12, l4: 24, bbl: 11, mult: 6 }, b: { l1: [1, 500], l2: [1, 500], l3: [1, 500], l4: [1, 500], bbl: [2, 200], mult: [0.1, 20, 1] },
  plots: [['up', 'line', 'rgba(96,165,250,.8)'], ['bbi', 'line', '#f59e0b'], ['lo', 'line', 'rgba(96,165,250,.8)']], band: ['up', 'lo', 'rgba(96,165,250,.07)'] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.c, q.l1), b = L.sma(C.c, q.l2), c = L.sma(C.c, q.l3), d = L.sma(C.c, q.l4), v = arr(n), up = arr(n), lo = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(c[i]) && ok(d[i])) v[i] = (a[i] + b[i] + c[i] + d[i]) / 4;
  var sd = B26.sstd(v, q.bbl);
  for (i = 0; i < n; i++) if (ok(v[i]) && ok(sd[i])) { up[i] = v[i] + q.mult * sd[i]; var x = v[i] - q.mult * sd[i]; if (x > 0.25 * v[i]) lo[i] = x; }
  return { bbi: v, up: up, lo: lo };
});

X2('pbx', { p: { pbx1: 4, pbx2: 6, pbx3: 9, pbx4: 13, pbx5: 18, pbx6: 24 },
  b: { pbx1: [1, 125], pbx2: [1, 125], pbx3: [1, 125], pbx4: [1, 125], pbx5: [1, 125], pbx6: [1, 125] },
  plots: [['p1', 'line', '#f472b6'], ['p2', 'line', '#fb923c'], ['p3', 'line', '#facc15'], ['p4', 'line', '#34d399'], ['p5', 'line', '#38bdf8'], ['p6', 'line', '#a78bfa']] }, function (C, q, L) {
  var n = C.c.length, o = {};
  [q.pbx1, q.pbx2, q.pbx3, q.pbx4, q.pbx5, q.pbx6].forEach(function (m, j) {
    var a = L.ema(C.c, m), b = L.ema(C.c, 2 * m), c = L.ema(C.c, 4 * m), v = arr(n);
    for (var i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(c[i])) v[i] = (a[i] + b[i] + c[i]) / 3;
    o['p' + (j + 1)] = v;
  });
  return o;
});

X2('gdx', { p: { len: 30, pct: 9 }, b: { len: [2, 120], pct: [0.5, 50, 1] }, plots: [['up', 'line', '#ff5a4d'], ['jax', 'line', '#f59e0b'], ['lo', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, ma = L.sma(C.c, q.len), jax = arr(n), up = arr(n), lo = arr(n), y = N, i;
  for (i = 0; i < n; i++) {
    if (!ok(ma[i]) || ma[i] === 0) continue;
    var aa = Math.abs((2 * C.c[i] + C.h[i] + C.l[i]) / 4 - ma[i]) / ma[i];
    if (aa > 1) aa = 1;
    y = ok(y) ? aa * C.c[i] + (1 - aa) * y : C.c[i];
    jax[i] = y; up[i] = (1 + q.pct / 100) * y; lo[i] = (1 - q.pct / 100) * y;
  }
  return { jax: jax, up: up, lo: lo };
});

X2('lonql', { pane: true, p: { fast: 10, slow: 20, ma: 10 }, b: { fast: [1, 200], slow: [2, 400], ma: [1, 100] }, plots: [['lon', 'hist', ''], ['ma', 'line', '#f59e0b']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, lg = arr(n), s = 0, i;
  for (i = 1; i < n; i++) {
    var rg = Math.max(C.h[i], C.h[i - 1]) - Math.min(C.l[i], C.l[i - 1]);
    var vid = rg > 0 ? (C.v[i] + C.v[i - 1]) / (rg * 100) : 0;
    s += (C.c[i] - C.c[i - 1]) * vid; lg[i] = s;
  }
  var d1 = B26.csma(lg, q.fast, 1), d2 = B26.csma(lg, q.slow, 1), lon = arr(n);
  for (i = 0; i < n; i++) if (ok(d1[i]) && ok(d2[i])) lon[i] = d1[i] - d2[i];
  return { lon: lon, ma: L.sma(lon, q.ma) };
});

X2('ddi', { pane: true, p: { len: 13, ddisl: 26, ddiw: 1, ma: 5 }, b: { len: [2, 200], ddisl: [2, 200], ddiw: [1, 50], ma: [1, 100] },
  plots: [['ddi', 'hist', ''], ['addi', 'line', '#38bdf8'], ['ad', 'line', '#f59e0b']], levels: [0], range: [-1, 1] }, function (C, q, L) {
  var n = C.c.length, z = arr(n), f = arr(n), i;
  for (i = 1; i < n; i++) {
    var tr = Math.max(Math.abs(C.h[i] - C.h[i - 1]), Math.abs(C.l[i] - C.l[i - 1])), s0 = C.h[i] + C.l[i], s1 = C.h[i - 1] + C.l[i - 1];
    z[i] = s0 > s1 ? tr : 0; f[i] = s0 < s1 ? tr : 0;
  }
  var sz = L.sum(z, q.len), sf = L.sum(f, q.len), d = arr(n), w = Math.min(q.ddiw, q.ddisl);
  for (i = 0; i < n; i++) if (ok(sz[i]) && ok(sf[i])) d[i] = sz[i] + sf[i] > 0 ? (sz[i] - sf[i]) / (sz[i] + sf[i]) : 0;
  var ad = B26.csma(d, q.ddisl, w);
  return { ddi: d, addi: ad, ad: L.sma(ad, q.ma) };
});

/* Chan theory (缠论, 缠中说禅): strokes and pivot zones */
X2('chanbi', { p: {}, breaks: true, sparse: true, plots: [['hi', 'line', '#ff5a4d'], ['lo', 'line', '#34d399']],
  shapes: [{ key: 'top', below: false, color: '#ff5a4d', text: 'BI' }, { key: 'bot', below: true, color: '#34d399', text: 'BI' }] }, function (C) {
  var n = C.c.length, hi = arr(n), lo = arr(n), top = arr(n), bot = arr(n), ev = [];
  B26.chan(C, function (V, at) { ev.push({ V: V, at: at }); });
  var e = 0, H = N, Lw = N;
  for (var i = 0; i < n; i++) {
    while (e < ev.length && ev[e].at === i) { var V = ev[e].V; if (V.t > 0) { H = V.v; top[i] = 1; } else { Lw = V.v; bot[i] = 1; } e++; }
    hi[i] = H; lo[i] = Lw;
  }
  return { hi: hi, lo: lo, top: top, bot: bot };
});

X2('chanzs', { p: {}, breaks: true, sparse: true, plots: [['zg', 'line', '#f59e0b'], ['zd', 'line', '#38bdf8']], band: ['zg', 'zd', 'rgba(245,158,11,.08)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: '3B' }, { key: 'sell', below: false, color: '#ff5a4d', text: '3S' }] }, function (C) {
  var n = C.c.length, zg = arr(n), zd = arr(n), buy = arr(n), sell = arr(n), ev = [];
  B26.chan(C, function (V, at) { ev.push({ V: V, at: at }); });
  var S = [], Z = null, prev = null, e = 0, G = N, D = N;
  for (var i = 0; i < n; i++) {
    while (e < ev.length && ev[e].at === i) {
      var V = ev[e].V; e++;
      if (prev) {
        var s = { hi: Math.max(prev.v, V.v), lo: Math.min(prev.v, V.v), up: V.t > 0 }, m = S.length; S.push(s);
        if (Z && s.lo < Z.zg && s.hi > Z.zd) Z.end = m;
        else {
          if (Z && m - 1 === Z.end) {          /* the first stroke that misses the zone: the pullback after the stroke that left it */
            if (!s.up && s.lo > Z.zg && S[m - 1].hi > Z.zg) buy[i] = 1;
            if (s.up && s.hi < Z.zd && S[m - 1].lo < Z.zd) sell[i] = 1;
          }
          if (m >= 2 && (!Z || m - 2 > Z.end)) {
            var g = Math.min(S[m].hi, S[m - 1].hi, S[m - 2].hi), d = Math.max(S[m].lo, S[m - 1].lo, S[m - 2].lo);
            if (g > d) { Z = { zg: g, zd: d, end: m }; G = g; D = d; }
          }
        }
      }
      prev = V;
    }
    zg[i] = G; zd[i] = D;
  }
  return { zg: zg, zd: zd, buy: buy, sell: sell };
});

/* ---------- Japanese tradition ---------- */
X2('sanku', { p: { len: 10 }, b: { len: [3, 60] }, sparse: true, plots: [],
  shapes: [{ key: 'sell', below: false, color: '#ff5a4d', text: '3G' }, { key: 'buy', below: true, color: '#34d399', text: '3G' }] }, function (C, q) {
  var n = C.c.length, sell = arr(n), buy = arr(n), gu = [], gd = [], i;
  for (i = 1; i < n; i++) {
    var up = C.l[i] > C.h[i - 1], dn = C.h[i] < C.l[i - 1];
    if (up) { gu = gu.filter(function (j) { return j > i - q.len; }); gu.push(i); gd = []; if (gu.length === 3) sell[i] = 1; }
    if (dn) { gd = gd.filter(function (j) { return j > i - q.len; }); gd.push(i); gu = []; if (gd.length === 3) buy[i] = 1; }
  }
  return { sell: sell, buy: buy };
});

X2('ichitgt', { p: { n: 10 }, b: { n: [2, 60] }, breaks: true, plots: [['e', 'line', '#a78bfa'], ['n', 'line', '#facc15'], ['v', 'line', '#fb923c'], ['nt', 'line', '#38bdf8']] }, function (C, q) {
  var nb = C.c.length, o = { v: arr(nb), n: arr(nb), e: arr(nb), nt: arr(nb) };
  B26.swings(C, q.n, function (i, zz) {
    if (zz.length < 3) return;
    var A = zz[zz.length - 3].v, B = zz[zz.length - 2].v, c = zz[zz.length - 1].v;
    var t = { v: B + (B - c), n: c + (B - A), e: B + (B - A), nt: c + (c - A) };
    for (var k in t) if (t[k] > 0.25 * c && t[k] < 4 * c) o[k][i] = t[k];
  });
  return o;
});

X2('ichitime', { p: { n: 5 }, b: { n: [2, 30] }, sparse: true, plots: [],
  shapes: [{ key: 'k9', below: true, color: '#facc15', text: '9' }, { key: 'k17', below: true, color: '#fb923c', text: '17' }, { key: 'k26', below: true, color: '#ff5a4d', text: '26' },
    { key: 'k33', below: true, color: '#a78bfa', text: '33' }, { key: 'k42', below: true, color: '#38bdf8', text: '42' }, { key: 'k65', below: true, color: '#34d399', text: '65' },
    { key: 'k76', below: true, color: '#f472b6', text: '76' }] }, function (C, q) {
  var nb = C.c.length, D = [9, 17, 26, 33, 42, 65, 76], o = {}, last = -1;
  D.forEach(function (d) { o['k' + d] = arr(nb); });
  for (var i = 0; i < nb; i++) {
    if (B26.piv(C.h, C.l, q.n, i)) last = i - q.n;
    if (last >= 0 && D.indexOf(i - last) >= 0) o['k' + (i - last)][i] = 1;
  }
  return o;
});

/* ---------- TradeStation ShowMe ---------- */
X2('island', { p: { islmax: 5 }, b: { islmax: [1, 30] }, sparse: true, plots: [],
  shapes: [{ key: 'top', below: false, color: '#ff5a4d', text: 'IR' }, { key: 'bot', below: true, color: '#34d399', text: 'IR' }] }, function (C, q) {
  var n = C.c.length, top = arr(n), bot = arr(n), h = C.h, l = C.l;
  for (var i = 2; i < n; i++) {
    var mnL = Infinity, mxH = -Infinity, ft = false, fb = false;
    for (var s = i - 1; s >= Math.max(1, i - q.islmax); s--) {
      if (l[s] < mnL) mnL = l[s]; if (h[s] > mxH) mxH = h[s];
      if (h[i] < mnL && h[s - 1] < mnL) ft = true;
      if (l[i] > mxH && l[s - 1] > mxH) fb = true;
    }
    if (ft) top[i] = 1; if (fb) bot[i] = 1;
  }
  return { top: top, bot: bot };
});

/* ---------- Russian MetaTrader classics ---------- */
X2('nonlag', { sparse: true, p: { len: 9 }, b: { len: [3, 100] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q) {
  var n = C.c.length, Ln = q.len * 4 + q.len - 1, w = [], t = 0, k, i;
  for (k = 0; k < Ln; k++) {
    var g = t <= 0.5 ? 1 : 1 / (3 * Math.PI * t + 1);
    w.push(g * Math.cos(Math.PI * t));
    if (t < 1) t += 1 / (q.len - 2); else if (t < Ln - 1) t += (2 * 4 - 1) / (4 * q.len - 1);
  }
  var sw = 0; for (k = 0; k < Ln; k++) sw += w[k];
  var v = B26.fir(C.c, w), up = arr(n), dn = arr(n), pd = 0;
  for (i = 0; i < n; i++) {
    if (!ok(v[i]) || !(sw > 0)) continue;
    v[i] /= sw;
    var d = i > 0 && ok(v[i - 1]) && v[i] < v[i - 1] ? -1 : 1;
    if (d < 0) dn[i] = v[i]; else up[i] = v[i];
    if (pd && d !== pd) { if (pd < 0) dn[i] = v[i]; else up[i] = v[i]; }   /* the turning bar joins both colours */
    pd = d;
  }
  return { up: up, dn: dn };
});

X2('kfatl', { p: {}, plots: [['fatl', 'line', '#34d399'], ['rftl', 'line', '#ff5a4d']] }, function (C) {
  return { fatl: B26.fir(C.c, B26.FATL), rftl: B26.fir(C.c, B26.RFTL) };
});

X2('ksatl', { p: {}, plots: [['satl', 'line', '#38bdf8'], ['rstl', 'line', '#a78bfa']] }, function (C) {
  return { satl: B26.fir(C.c, B26.SATL), rstl: B26.fir(C.c, B26.RSTL) };
});

X2('kftlm', { pane: true, p: {}, plots: [['ftlm', 'hist', ''], ['stlm', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var f = B26.fir(C.c, B26.FATL), r = B26.fir(C.c, B26.RFTL), s = B26.fir(C.c, B26.SATL), rs = B26.fir(C.c, B26.RSTL);
  var d = function (a, b) { return a - b; };
  return { ftlm: L.map2(f, r, d), stlm: L.map2(s, rs, d) };
});

X2('kpcci', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  return { v: L.map2(C.c, B26.fir(C.c, B26.FATL), function (a, b) { return a - b; }) };
});
