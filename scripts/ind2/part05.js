/* batch 05: volume, patterns, averages and momentum */

/* Positive Volume Index (Fosback) */
X2('pvi', { pane: true, p: { len: 255 }, plots: [['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), p = 1000;
  if (n) o[0] = p;
  for (var i = 1; i < n; i++) {
    if (C.v[i] > C.v[i - 1] && C.c[i - 1] > 0) p = p * (C.c[i] / C.c[i - 1]);
    o[i] = p;
  }
  return { v: o, sig: L.ema(o, q.len) };
});

/* Accumulative Swing Index (Wilder) */
X2('asi', { pane: true, p: { lim: 0.5 }, b: { lim: [0.01, 1000000, 1] }, plots: [['v', 'line', '#a78bfa']], levels: [0] }, function (C, q) {
  var n = C.c.length, o = arr(n), acc = 0;
  for (var i = 1; i < n; i++) {
    var c1 = C.c[i - 1], o1 = C.o[i - 1], a = Math.abs(C.h[i] - c1), b = Math.abs(C.l[i] - c1), r = Math.abs(C.h[i] - C.l[i]), R;
    var k = Math.max(a, b);
    if (a >= b && a >= r) R = a - 0.5 * b + 0.25 * Math.abs(c1 - o1);
    else if (b >= a && b >= r) R = b - 0.5 * a + 0.25 * Math.abs(c1 - o1);
    else R = r + 0.25 * Math.abs(c1 - o1);
    var si = R > 0 ? 50 * (C.c[i] - c1 + 0.5 * (C.c[i] - C.o[i]) + 0.25 * (c1 - o1)) / R * (k / q.lim) : 0;
    acc += si; o[i] = acc;
  }
  return { v: o };
});

/* Net Volume */
X2('netvol', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0], fmt: 'vol' }, function (C) {
  var n = C.c.length, o = arr(n);
  for (var i = 1; i < n; i++) { var d = C.c[i] - C.c[i - 1]; o[i] = d > 0 ? C.v[i] : d < 0 ? -C.v[i] : 0; }
  return { v: o };
});

/* Volume Price Confirmation Indicator (Dormeier) */
X2('vpci', { pane: true, p: { short: 5, long: 25, sig: 8 }, plots: [['v', 'line', '#2dd4bf'], ['sig', 'line', '#fb923c']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, o = arr(n);
  var vl = L.vwma(C.c, C.v, q.long), sl = L.sma(C.c, q.long), vs = L.vwma(C.c, C.v, q.short), ss = L.sma(C.c, q.short);
  var mv = L.sma(C.v, q.short), lv = L.sma(C.v, q.long);
  for (var i = 0; i < n; i++) {
    var vpr = L.dv(vs[i], ss[i]), vm = L.dv(mv[i], lv[i]);
    if (ok(vl[i]) && ok(sl[i]) && ok(vpr) && ok(vm)) o[i] = (vl[i] - sl[i]) * vpr * vm;
  }
  return { v: o, sig: L.sma(o, q.sig) };
});

/* Relative Volume */
X2('rvol', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#fb923c']], levels: [1] }, function (C, q, L) {
  var m = L.sma(C.v, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) o[i] = L.dv(C.v[i], m[i]);
  return { v: o };
});

/* Trade Volume Index */
X2('tvi', { pane: true, p: { tick: 0.5 }, b: { tick: [0, 100000, 1] }, plots: [['v', 'line', '#60a5fa']], fmt: 'vol' }, function (C, q) {
  var n = C.c.length, o = arr(n), dir = 0, s = 0;
  for (var i = 1; i < n; i++) {
    var d = C.c[i] - C.c[i - 1];
    if (d > q.tick) dir = 1; else if (d < -q.tick) dir = -1;
    s += dir * C.v[i]; o[i] = s;
  }
  return { v: o };
});

/* Williams Accumulation/Distribution */
X2('wad', { pane: true, p: {}, plots: [['v', 'line', '#34d399']], fmt: 'price' }, function (C) {
  var n = C.c.length, o = arr(n), s = 0;
  for (var i = 1; i < n; i++) {
    var c1 = C.c[i - 1], trh = Math.max(C.h[i], c1), trl = Math.min(C.l[i], c1), ad = 0;
    if (C.c[i] > c1) ad = C.c[i] - trl; else if (C.c[i] < c1) ad = C.c[i] - trh;
    s += ad; o[i] = s;
  }
  return { v: o };
});

/* Intraday Intensity % (Bostian) */
X2('iii', { pane: true, p: { len: 21 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, ii = arr(n);
  for (var i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; ii[i] = r > 0 ? (2 * C.c[i] - C.h[i] - C.l[i]) / r * C.v[i] : 0; }
  var a = L.sum(ii, q.len), b = L.sum(C.v, q.len), o = arr(n);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

/* Volume Rate of Change */
X2('vroc', { pane: true, p: { len: 25 }, plots: [['v', 'line', '#e879f9']], levels: [0] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) if (C.v[i - q.len] > 0) o[i] = (C.v[i] - C.v[i - q.len]) / C.v[i - q.len] * 100;
  return { v: o };
});

/* Majority Rule: share of up candles minus down candles over the window, in percent */
X2('majority', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0], range: [-100, 100] }, function (C, q, L) {
  var n = C.c.length, s = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) s[i] = C.c[i] > C.o[i] ? 1 : C.c[i] < C.o[i] ? -1 : 0;
  var a = L.sum(s, q.len);
  for (i = 0; i < n; i++) if (ok(a[i])) o[i] = 100 * a[i] / q.len;
  return { v: o };
});

/* Murrey Math Lines */
X2('murrey', {
  p: { len: 64 }, breaks: true, sparse: true,
  plots: [['m0', 'line', 'rgba(156,163,175,.7)'], ['m1', 'line', '#facc15'], ['m2', 'line', '#ff5a4d'], ['m3', 'line', '#38bdf8'], ['m4', 'line', '#34d399'],
    ['m5', 'line', '#38bdf8'], ['m6', 'line', '#ff5a4d'], ['m7', 'line', '#facc15'], ['m8', 'line', 'rgba(156,163,175,.7)']]
}, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), o = [], k;
  for (k = 0; k < 9; k++) o.push(arr(n));
  for (var i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i])) continue;
    var R = hh[i] - ll[i]; if (!(R > 0)) continue;
    var S = Math.pow(2, Math.ceil(Math.log(R) / Math.LN2)), bot = Math.floor(ll[i] / (S / 4)) * (S / 4), g = 0;
    while (hh[i] > bot + S * 1.000001 && g++ < 60) { S *= 2; bot = Math.floor(ll[i] / (S / 4)) * (S / 4); }
    var fl = Math.max(ll[i] - 0.25 * R, 0.5 * ll[i]), ce = hh[i] + 0.25 * R;
    for (k = 0; k < 9; k++) { var lv = bot + S * k / 8; if (lv >= fl && lv <= ce) o[k][i] = lv; }
  }
  var r = {}; for (k = 0; k < 9; k++) r['m' + k] = o[k];
  return r;
});

/* Darvas Box */
X2('darvas', {
  p: { n: 3 }, breaks: true, sparse: true, plots: [['top', 'line', '#34d399'], ['bot', 'line', '#ff5a4d']], band: ['top', 'bot', 'rgba(250,204,21,.07)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }]
}, function (C, q) {
  var n = C.c.length, top = arr(n), bot = arr(n), buy = arr(n), sell = arr(n);
  if (!n) return { top: top, bot: bot, buy: buy, sell: sell };
  var cand = C.h[0], ci = 0, cnt = 0, act = false, bt = N, bb = N;
  for (var i = 1; i < n; i++) {
    if (act) {
      if (C.c[i] > bt) { buy[i] = 1; act = false; cand = C.h[i]; ci = i; cnt = 0; }
      else if (C.c[i] < bb) { sell[i] = 1; act = false; cand = C.h[i]; ci = i; cnt = 0; }
      else { top[i] = bt; bot[i] = bb; }
    } else if (C.h[i] > cand) { cand = C.h[i]; ci = i; cnt = 0; }
    else {
      cnt++;
      if (cnt >= q.n) {
        act = true; bt = cand; bb = C.l[ci];
        for (var j = ci; j <= i; j++) if (C.l[j] < bb) bb = C.l[j];
        top[i] = bt; bot[i] = bb;
      }
    }
  }
  return { top: top, bot: bot, buy: buy, sell: sell };
});

/* Time Series Forecast */
X2('tsf', { p: { len: 14 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q, L) {
  return { v: L.linreg(C.c, q.len, -1) };
});

/* Linear Regression Angle */
X2('lrangle', { pane: true, p: { len: 14 }, plots: [['v', 'hist', '']], levels: [0], range: [-90, 90] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), at = L.atr(C.h, C.l, C.c, q.len), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6, den = m * sxx - sx * sx;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, sxy = 0;
    for (var k = 0; k < m; k++) { var v = C.c[i - m + 1 + k]; sy += v; sxy += k * v; }
    var sl = den ? (m * sxy - sx * sy) / den : 0;
    if (ok(at[i]) && at[i] > 0) o[i] = Math.atan(sl / at[i]) * 180 / Math.PI;
  }
  return { v: o };
});

/* Pin Bar */
X2('pinbar', {
  p: { pct: 66 }, b: { pct: [34, 95] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'PB' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'PB' }]
}, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n), f = q.pct / 100;
  for (var i = 1; i < n; i++) {
    var r = C.h[i] - C.l[i]; if (!(r > 0)) continue;
    var lo = Math.min(C.o[i], C.c[i]) - C.l[i], up = C.h[i] - Math.max(C.o[i], C.c[i]);
    if (lo >= f * r && C.l[i] < C.l[i - 1]) bu[i] = 1;
    if (up >= f * r && C.h[i] > C.h[i - 1]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Three Line Strike */
X2('tls', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: '3LS' }, { key: 'bear', below: false, color: '#ff5a4d', text: '3LS' }]
}, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c;
  for (var i = 3; i < n; i++) {
    if (c[i - 3] < o[i - 3] && c[i - 2] < o[i - 2] && c[i - 1] < o[i - 1] && c[i - 2] < c[i - 3] && c[i - 1] < c[i - 2] && c[i] > o[i] && o[i] <= c[i - 1] && c[i] > o[i - 3]) bu[i] = 1;
    if (c[i - 3] > o[i - 3] && c[i - 2] > o[i - 2] && c[i - 1] > o[i - 1] && c[i - 2] > c[i - 3] && c[i - 1] > c[i - 2] && c[i] < o[i] && o[i] >= c[i - 1] && c[i] < o[i - 3]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* NR7 */
X2('nr7', { p: { len: 7 }, plots: [], shapes: [{ key: 'v', below: true, color: '#facc15', text: 'NR' }] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len - 1; i < n; i++) {
    var r = C.h[i] - C.l[i], is = true;
    for (var k = 1; k < q.len; k++) if (!(r < C.h[i - k] - C.l[i - k])) { is = false; break; }
    if (is) o[i] = 1;
  }
  return { v: o };
});

/* Swing Failure Pattern */
X2('sfp', {
  p: { len: 20 }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'SFP' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'SFP' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len);
  for (var i = q.len; i < n; i++) {
    var ph = hh[i - 1], pl = ll[i - 1];
    if (ok(ph) && C.h[i] > ph && C.c[i] < ph) be[i] = 1;
    if (ok(pl) && C.l[i] < pl && C.c[i] > pl) bu[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Outside Bar */
X2('outside', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'OB' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'OB' }]
}, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n);
  for (var i = 1; i < n; i++) if (C.h[i] > C.h[i - 1] && C.l[i] < C.l[i - 1]) { if (C.c[i] > C.o[i]) bu[i] = 1; else if (C.c[i] < C.o[i]) be[i] = 1; }
  return { bull: bu, bear: be };
});

/* Hikkake */
X2('hikkake', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'HK' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'HK' }]
}, function (C) {
  var n = C.c.length, bu = arr(n), be = arr(n), dir = 0, lvl = 0, exp = -1;
  for (var i = 2; i < n; i++) {
    if (dir && i <= exp) {
      if (dir > 0 && C.c[i] > lvl) { bu[i] = 1; dir = 0; }
      else if (dir < 0 && C.c[i] < lvl) { be[i] = 1; dir = 0; }
    } else dir = 0;
    if (C.h[i - 1] < C.h[i - 2] && C.l[i - 1] > C.l[i - 2]) {
      if (C.h[i] < C.h[i - 1] && C.l[i] < C.l[i - 1]) { dir = 1; lvl = C.h[i - 1]; exp = i + 3; }
      else if (C.h[i] > C.h[i - 1] && C.l[i] > C.l[i - 1]) { dir = -1; lvl = C.l[i - 1]; exp = i + 3; }
    }
  }
  return { bull: bu, bear: be };
});

/* Three Inside Up / Down */
X2('threein', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: '3IU' }, { key: 'bear', below: false, color: '#ff5a4d', text: '3ID' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, body = arr(n);
  for (var i = 0; i < n; i++) body[i] = Math.abs(c[i] - o[i]);
  var ab = L.sma(body, 10);
  for (i = 2; i < n; i++) {
    if (!ok(ab[i - 2]) || !(body[i - 2] > ab[i - 2])) continue;
    if (c[i - 2] < o[i - 2] && c[i - 1] > o[i - 1] && o[i - 1] >= c[i - 2] && c[i - 1] <= o[i - 2] && body[i - 1] < body[i - 2] && c[i] > o[i] && c[i] > c[i - 1] && c[i] > o[i - 2]) bu[i] = 1;
    if (c[i - 2] > o[i - 2] && c[i - 1] < o[i - 1] && o[i - 1] <= c[i - 2] && c[i - 1] >= o[i - 2] && body[i - 1] < body[i - 2] && c[i] < o[i] && c[i] < c[i - 1] && c[i] < o[i - 2]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Spinning Top */
X2('spin', { p: { pct: 30 }, b: { pct: [5, 60] }, plots: [], shapes: [{ key: 'v', below: false, color: '#facc15', text: 'ST' }] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) {
    var r = C.h[i] - C.l[i]; if (!(r > 0)) continue;
    var body = Math.abs(C.c[i] - C.o[i]), up = C.h[i] - Math.max(C.o[i], C.c[i]), lo = Math.min(C.o[i], C.c[i]) - C.l[i];
    if (body <= q.pct / 100 * r && up > body && lo > body) o[i] = 1;
  }
  return { v: o };
});

/* Dragonfly and Gravestone Doji */
X2('dfgd', {
  p: { pct: 10 }, b: { pct: [1, 30] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'DF' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'GS' }]
}, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n), f = q.pct / 100;
  for (var i = 0; i < n; i++) {
    var r = C.h[i] - C.l[i]; if (!(r > 0)) continue;
    var body = Math.abs(C.c[i] - C.o[i]), up = C.h[i] - Math.max(C.o[i], C.c[i]), lo = Math.min(C.o[i], C.c[i]) - C.l[i];
    if (body <= f * r) { if (up <= f * r) bu[i] = 1; else if (lo <= f * r) be[i] = 1; }
  }
  return { bull: bu, bear: be };
});

/* Rising / Falling Three Methods */
X2('r3m', {
  p: {}, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'R3' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'F3' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, h = C.h, l = C.l, body = arr(n), i, j;
  for (i = 0; i < n; i++) body[i] = Math.abs(c[i] - o[i]);
  var ab = L.sma(body, 10);
  for (i = 4; i < n; i++) {
    var b = i - 4; if (!ok(ab[b]) || !(body[b] > ab[b])) continue;
    var ub = c[b] > o[b] && c[i] > o[i] && c[i] > c[b], db = c[b] < o[b] && c[i] < o[i] && c[i] < c[b];
    for (j = b + 1; j < i; j++) {
      if (!(h[j] <= h[b] && l[j] >= l[b] && body[j] < body[b])) { ub = false; db = false; }
      if (!(c[j] < o[j] && c[j] < c[j - 1])) ub = false;
      if (!(c[j] > o[j] && c[j] > c[j - 1])) db = false;
    }
    if (ub) bu[i] = 1; else if (db) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Abandoned Baby */
X2('ababy', {
  p: { pct: 10 }, b: { pct: [1, 30] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'AB' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'AB' }]
}, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, h = C.h, l = C.l, body = arr(n);
  for (var i = 0; i < n; i++) body[i] = Math.abs(c[i] - o[i]);
  var ab = L.sma(body, 10), f = q.pct / 100;
  for (i = 2; i < n; i++) {
    if (!ok(ab[i - 2]) || !(body[i - 2] > ab[i - 2])) continue;
    var r2 = h[i - 1] - l[i - 1]; if (!(r2 > 0) || body[i - 1] > f * r2) continue;
    var mid = (o[i - 2] + c[i - 2]) / 2;
    /* 24/7 crypto bars do not gap, so this is the morning/evening doji star form: the doji's body does not enter the first body */
    var bt = Math.max(o[i - 1], c[i - 1]), bb = Math.min(o[i - 1], c[i - 1]);
    if (c[i - 2] < o[i - 2] && bt <= c[i - 2] && c[i] > o[i] && c[i] > mid) bu[i] = 1;
    if (c[i - 2] > o[i - 2] && bb >= c[i - 2] && c[i] < o[i] && c[i] < mid) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Kicker */
X2('kick', {
  p: { pct: 80 }, b: { pct: [50, 99] }, plots: [],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'KK' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'KK' }]
}, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n), o = C.o, c = C.c, f = q.pct / 100;
  function mar(j) { var r = C.h[j] - C.l[j]; return r > 0 && Math.abs(c[j] - o[j]) >= f * r; }
  for (var i = 1; i < n; i++) {
    if (!mar(i) || !mar(i - 1)) continue;
    /* no gaps on 24/7 data: the opposite marubozu has to close beyond the open of the previous one */
    if (c[i - 1] < o[i - 1] && c[i] > o[i] && c[i] > o[i - 1]) bu[i] = 1;
    if (c[i - 1] > o[i - 1] && c[i] < o[i] && c[i] < o[i - 1]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});

/* Ehlers Ultimate Smoother */
X2('usmooth', { p: { len: 20 }, b: { len: [2, 500] }, plots: [['v', 'line', '#c084fc']] }, function (C, q) {
  var n = C.c.length, o = arr(n), x = C.c, r2 = 1.414, a1 = Math.exp(-r2 * Math.PI / q.len), c2 = 2 * a1 * Math.cos(r2 * Math.PI / q.len), c3 = -a1 * a1, c1 = (1 + c2 - c3) / 4;
  for (var i = 0; i < n; i++) {
    if (i < 2) { o[i] = x[i]; continue; }
    o[i] = (1 - c1) * x[i] + (2 * c1 - c2) * x[i - 1] - (c1 + c3) * x[i - 2] + c2 * o[i - 1] + c3 * o[i - 2];
  }
  for (i = 0; i < Math.min(n, q.len); i++) o[i] = N;
  return { v: o };
});

/* EMA 20/50/100/200 */
X2('ema4', { p: { l1: 20, l2: 50, l3: 100, l4: 200 }, plots: [['m1', 'line', '#facc15'], ['m2', 'line', '#fb923c'], ['m3', 'line', '#f472b6'], ['m4', 'line', '#a78bfa']] }, function (C, q, L) {
  return { m1: L.ema(C.c, q.l1), m2: L.ema(C.c, q.l2), m3: L.ema(C.c, q.l3), m4: L.ema(C.c, q.l4) };
});

/* Geometric Moving Average */
X2('gma', { p: { len: 20 }, plots: [['v', 'line', '#2dd4bf']] }, function (C, q, L) {
  var n = C.c.length, lg = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) if (C.c[i] > 0) lg[i] = Math.log(C.c[i]);
  var m = L.sma(lg, q.len);
  for (i = 0; i < n; i++) if (ok(m[i])) o[i] = Math.exp(m[i]);
  return { v: o };
});

/* Kijun-sen baseline */
X2('kijun', { p: { len: 26 }, sparse: true, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), up = arr(n), dn = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(hh[i]) || !ok(ll[i])) continue;
    var v = (hh[i] + ll[i]) / 2;
    if (C.c[i] >= v) up[i] = v; else dn[i] = v;
  }
  return { up: up, dn: dn };
});

/* MACD-V */
X2('macdv', {
  pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['v', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [150, 50, 0, -50, -150]
}, function (C, q, L) {
  var n = C.c.length, a = L.ema(C.c, q.fast), b = L.ema(C.c, q.slow), at = L.atr(C.h, C.l, C.c, q.slow), v = arr(n), h = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && ok(at[i]) && at[i] > 0) v[i] = (a[i] - b[i]) / at[i] * 100;
  var sg = L.ema(v, q.sig);
  for (i = 0; i < n; i++) if (ok(v[i]) && ok(sg[i])) h[i] = v[i] - sg[i];
  return { hist: h, v: v, sig: sg };
});

/* Stochastic Divergence */
X2('stochdiv', {
  pane: true, p: { len: 14, k: 3, d: 3, left: 5, right: 5 }, rp: 5, levels: [80, 50, 20], range: [0, 100],
  plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']],
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }]
}, function (C, q, L) {
  var n = C.c.length, st = L.stoch(C.h, C.l, C.c, q.len, q.k, q.d), K = st.k, bu = arr(n), be = arr(n), lo = null, hi = null, lim = 100;
  for (var p = q.left; p < n - q.right; p++) {
    var good = ok(K[p]), isL = true, isH = true, j;
    for (j = p - q.left; good && j <= p + q.right; j++) {
      if (j === p) continue;
      if (!ok(K[j])) { good = false; break; }
      if (j < p) { if (!(K[j] > K[p])) isL = false; if (!(K[j] < K[p])) isH = false; }
      else { if (!(K[j] >= K[p])) isL = false; if (!(K[j] <= K[p])) isH = false; }
    }
    if (!good) continue;
    if (isL) {
      if (lo && p - lo.p <= lim && C.l[p] < lo.pr && K[p] > lo.k) bu[p] = 1;
      lo = { p: p, k: K[p], pr: C.l[p] };
    }
    if (isH) {
      if (hi && p - hi.p <= lim && C.h[p] > hi.pr && K[p] < hi.k) be[p] = 1;
      hi = { p: p, k: K[p], pr: C.h[p] };
    }
  }
  return { k: K, d: st.d, bull: bu, bear: be };
});

/* Distance from moving average % */
X2('madist', { pane: true, p: { len: 50 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var m = L.sma(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(m[i]) && m[i] > 0) o[i] = (C.c[i] / m[i] - 1) * 100;
  return { v: o };
});

/* Drawdown from all-time high */
X2('athdd', { pane: true, p: {}, plots: [['v', 'line', '#ff5a4d']], levels: [0, -20, -50] }, function (C) {
  var n = C.c.length, o = arr(n), mx = 0;
  for (var i = 0; i < n; i++) {
    if (C.h[i] > mx) mx = C.h[i];
    if (mx > 0) o[i] = (C.c[i] / mx - 1) * 100;
  }
  return { v: o };
});

/* Rolling Sharpe and Sortino share the return series */
X2('sharpe', { pane: true, p: { len: 60, ann: 1 }, b: { ann: [0, 1] }, plots: [['v', 'line', '#38bdf8']], levels: [2, 1, 0, -1] }, function (C, q, L) {
  var n = C.c.length, r = arr(C.c.length), m, sd = L.stdev(r, q.len), o = arr(n);
  var f = q.ann ? Math.sqrt(365 * 86400 / L.barSec(C.t)) : 1;
  for (var i = 1; i < n; i++) if (C.c[i - 1] > 0) r[i] = C.c[i] / C.c[i - 1] - 1;
  m = L.sma(r, q.len); sd = L.stdev(r, q.len);
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(sd[i]) && sd[i] > 0) o[i] = m[i] / sd[i] * f;
  return { v: o };
});

X2('sortino', { pane: true, p: { len: 60, ann: 1 }, b: { ann: [0, 1] }, plots: [['v', 'line', '#2dd4bf']], levels: [3, 1, 0, -1] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), neg = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) if (C.c[i - 1] > 0) r[i] = C.c[i] / C.c[i - 1] - 1;
  for (i = 1; i < n; i++) if (ok(r[i])) neg[i] = Math.min(r[i], 0) * Math.min(r[i], 0);
  var m = L.sma(r, q.len), dd = L.sma(neg, q.len), f = q.ann ? Math.sqrt(365 * 86400 / L.barSec(C.t)) : 1;
  for (i = 0; i < n; i++) if (ok(m[i]) && ok(dd[i]) && dd[i] > 0) o[i] = m[i] / Math.sqrt(dd[i]) * f;
  return { v: o };
});

/* Rolling skewness of log returns */
X2('skew', { pane: true, p: { len: 30 }, b: { len: [5, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), o = arr(n), i;
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  var m = L.sma(r, q.len), sd = L.stdev(r, q.len);
  for (i = q.len; i < n; i++) {
    if (!ok(m[i]) || !ok(sd[i]) || !(sd[i] > 0)) continue;
    var s = 0;
    for (var k = 0; k < q.len; k++) { var d = r[i - k] - m[i]; s += d * d * d; }
    o[i] = s / q.len / (sd[i] * sd[i] * sd[i]);
  }
  return { v: o };
});

/* Heikin Ashi RSI oscillator */
X2('harsi', { pane: true, p: { rsi: 7, smooth: 7 }, plots: [['hc', 'line', '#34d399'], ['ho', 'line', '#ff5a4d']], band: ['hc', 'ho', 'rgba(156,163,175,.1)'], levels: [20, 0, -20] }, function (C, q, L) {
  var n = C.c.length, ro = L.rsi(C.o, q.rsi), rh = L.rsi(C.h, q.rsi), rl = L.rsi(C.l, q.rsi), rc = L.rsi(C.c, q.rsi), hc = arr(n), ho = arr(n), po = N, pc = N;
  for (var i = 0; i < n; i++) {
    if (!ok(ro[i]) || !ok(rh[i]) || !ok(rl[i]) || !ok(rc[i])) continue;
    var c = (ro[i] + rh[i] + rl[i] + rc[i]) / 4 - 50;
    var op = ok(po) ? (po * q.smooth + pc) / (q.smooth + 1) : (ro[i] + rc[i]) / 2 - 50;
    hc[i] = c; ho[i] = op; po = op; pc = c;
  }
  return { hc: hc, ho: ho };
});

/* Cyclic Smoothed RSI */
X2('cyrsi', { pane: true, p: { cyc: 20, vib: 10, lev: 10 }, b: { cyc: [4, 100], vib: [2, 100], lev: [1, 49] }, plots: [['v', 'line', '#38bdf8'], ['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(56,189,248,.06)'] }, function (C, q, L) {
  var n = C.c.length, rs = L.rsi(C.c, Math.max(2, Math.round(q.cyc / 2))), cr = arr(n), up = arr(n), lo = arr(n);
  var tq = 2 / (q.vib + 1), lag = Math.floor((q.vib - 1) / 2), mem = q.cyc * 2, prev = N, i;
  for (i = 0; i < n; i++) {
    if (!ok(rs[i])) continue;
    var rl = i - lag >= 0 && ok(rs[i - lag]) ? rs[i - lag] : rs[i];
    cr[i] = ok(prev) ? tq * (2 * rs[i] - rl) + (1 - tq) * prev : rs[i];
    prev = cr[i];
  }
  for (i = mem - 1; i < n; i++) {
    var w = [], good = true;
    for (var k = 0; k < mem; k++) { if (!ok(cr[i - k])) { good = false; break; } w.push(cr[i - k]); }
    if (!good) continue;
    w.sort(function (a, b) { return a - b; });
    lo[i] = w[Math.floor(q.lev / 100 * (mem - 1))]; up[i] = w[Math.ceil((1 - q.lev / 100) * (mem - 1))];
  }
  return { v: cr, up: up, lo: lo };
});

/* MACD ReLoaded */
X2('macdrl', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.macd(C.c, q.fast, q.slow, q.sig);
  return { hist: m.hist, macd: m.macd, signal: m.signal };
});

/* Larry Williams Large Trade Index (volume weighted body-to-range) */
X2('lwti', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, w = arr(n), o = arr(n);
  for (var i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; w[i] = r > 0 ? (C.c[i] - C.o[i]) / r * C.v[i] : 0; }
  var a = L.sum(w, q.len), b = L.sum(C.v, q.len);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i]) && b[i] > 0) o[i] = 100 * a[i] / b[i];
  return { v: o };
});

/* TTM Wave */
X2('ttmw', { pane: true, p: { l1: 8, l2: 34, l3: 89, sig: 5 }, plots: [['a', 'hist', ''], ['b', 'line', '#38bdf8'], ['c', 'line', '#fb923c']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { a: L.macd(C.c, q.l1, q.l2, q.sig).hist, b: L.macd(C.c, q.l2, q.l3, q.sig).hist, c: L.macd(C.c, q.l1, q.l3, q.sig).hist };
});

/* Stochastic MACD */
X2('stochmacd', { pane: true, p: { fast: 12, slow: 26, len: 45, sig: 9 }, plots: [['k', 'line', '#38bdf8'], ['sig', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, a = L.ema(C.c, q.fast), b = L.ema(C.c, q.slow), m = arr(n), k = arr(n), i;
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) m[i] = a[i] - b[i];
  var hh = L.highest(m, q.len), ll = L.lowest(m, q.len);
  for (i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i]) && hh[i] > ll[i]) k[i] = (m[i] - ll[i]) / (hh[i] - ll[i]) * 100;
  return { k: k, sig: L.ema(k, q.sig) };
});

/* Smoothed Rate of Change */
X2('sroc', { pane: true, p: { ema: 13, len: 21 }, plots: [['v', 'line', '#fbbf24']], levels: [0] }, function (C, q, L) {
  var e = L.ema(C.c, q.ema), b = L.back(e, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(e[i]) && ok(b[i]) && b[i] !== 0) o[i] = (e[i] / b[i] - 1) * 100;
  return { v: o };
});

/* Volume Weighted RSI */
X2('vwrsi', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#a78bfa']], levels: [70, 50, 30], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, u = arr(n), d = arr(n), o = arr(n);
  for (var i = 1; i < n; i++) { var ch = C.c[i] - C.c[i - 1]; u[i] = Math.max(ch, 0) * C.v[i]; d[i] = Math.max(-ch, 0) * C.v[i]; }
  var a = L.rma(u, q.len), b = L.rma(d, q.len);
  for (i = 0; i < n; i++) if (ok(a[i]) && ok(b[i])) o[i] = a[i] + b[i] > 0 ? 100 * a[i] / (a[i] + b[i]) : 50;
  return { v: o };
});

/* OsMA */
X2('osma', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['v', 'hist', '']], levels: [0], fmt: 'price' }, function (C, q, L) {
  return { v: L.macd(C.c, q.fast, q.slow, q.sig).hist };
});

/* CM Laguerre PPO */
X2('lagppo', { pane: true, p: { fast: 4, slow: 8 }, plots: [['v', 'hist', ''], ['sig', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length;
  function lag(len) {
    var g = 1 - 2 / (len + 1), o = arr(n), l0 = N, l1 = N, l2 = N, l3 = N;
    for (var i = 0; i < n; i++) {
      var x = C.c[i];
      if (!ok(l0)) { l0 = l1 = l2 = l3 = x; }
      else {
        var p0 = l0, p1 = l1, p2 = l2, p3 = l3;
        l0 = (1 - g) * x + g * p0; l1 = -g * l0 + p0 + g * p1; l2 = -g * l1 + p1 + g * p2; l3 = -g * l2 + p2 + g * p3;
      }
      o[i] = (l0 + 2 * l1 + 2 * l2 + l3) / 6;
    }
    return o;
  }
  var f = lag(q.fast), s = lag(q.slow), o = arr(n);
  for (var i = 0; i < n; i++) if (s[i] !== 0) o[i] = (f[i] - s[i]) / s[i] * 100;
  for (i = 0; i < Math.min(n, q.slow); i++) o[i] = N;
  return { v: o, sig: L.ema(o, 9) };
});

/* DiNapoli Preferred Stochastic */
X2('dnstoch', { pane: true, p: { len: 8, k: 3, d: 3 }, plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']], levels: [75, 50, 25], range: [0, 100] }, function (C, q, L) {
  var s = L.stoch(C.h, C.l, C.c, q.len, q.k, q.d);
  return { k: s.k, d: s.d };
});

/* MACD Bollinger Bands */
X2('macdbb', { pane: true, p: { fast: 12, slow: 26, len: 20, mult: 2 }, b: { mult: [0.1, 10, 1] }, plots: [['up', 'line', 'rgba(156,163,175,.7)'], ['mid', 'line', 'rgba(156,163,175,.45)'], ['lo', 'line', 'rgba(156,163,175,.7)'], ['v', 'line', '#38bdf8']], band: ['up', 'lo', 'rgba(156,163,175,.07)'], levels: [0], fmt: 'price' }, function (C, q, L) {
  var m = L.macd(C.c, q.fast, q.slow, 9).macd, n = C.c.length, mid = L.sma(m, q.len), sd = L.stdev(m, q.len), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(mid[i]) && ok(sd[i])) { up[i] = mid[i] + q.mult * sd[i]; lo[i] = mid[i] - q.mult * sd[i]; }
  return { up: up, mid: mid, lo: lo, v: m };
});

/* BBTrend */
X2('bbtrend', { pane: true, p: { short: 20, long: 50, mult: 2 }, b: { mult: [0.1, 10, 1] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var s = L.bb(C.c, q.short, q.mult), g = L.bb(C.c, q.long, q.mult), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(s.mid[i]) || !ok(g.up[i]) || !ok(s.up[i]) || s.mid[i] === 0) continue;
    o[i] = (Math.abs(s.lo[i] - g.lo[i]) - Math.abs(s.up[i] - g.up[i])) / s.mid[i] * 100;
  }
  return { v: o };
});
