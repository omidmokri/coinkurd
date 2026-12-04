/* batch 25: the reference books (Colby, Achelis, Kaufman, Murphy, Bulkowski) — single-symbol entries not yet on the page; each written from its author's published method (no code copied) */
var B25 = {
  /* confirmed swing points: a pivot high at j has h[j] > the `len` highs before it and >= the `len` highs after it (low mirrored);
     it becomes known at bar j + len. Alternating zigzag: a new pivot of the same type replaces the last one if it is more extreme. */
  zz: function (C, len) {
    var n = C.c.length, ev = new Array(n), i, j, k;
    function isH(j) { for (k = 1; k <= len; k++) { if (!(C.h[j] > C.h[j - k]) || !(C.h[j] >= C.h[j + k])) return false; } return true; }
    function isL(j) { for (k = 1; k <= len; k++) { if (!(C.l[j] < C.l[j - k]) || !(C.l[j] <= C.l[j + k])) return false; } return true; }
    var zz = [];
    for (i = 0; i < n; i++) {
      j = i - len;
      if (j >= len) {
        var t = isH(j) ? 1 : isL(j) ? -1 : 0;
        if (t) {
          var v = t > 0 ? C.h[j] : C.l[j], ls = zz[zz.length - 1];
          if (ls && ls.t === t) { if (t > 0 ? v > ls.v : v < ls.v) zz[zz.length - 1] = { t: t, v: v, i: j }; }
          else zz.push({ t: t, v: v, i: j });
        }
      }
      ev[i] = zz.slice(-3);                                   /* the last three swing points known at bar i */
    }
    return ev;
  },
  near: function (x, c) { return ok(x) && x >= 0.5 * c && x <= 2 * c ? x : N; },     /* projected lines are drawn only near price */
  body: function (C, i) { return Math.abs(C.c[i] - C.o[i]); },
  /* the body of bar b covers the body of bar a and is larger */
  engulfs: function (C, b, a) {
    return Math.max(C.o[b], C.c[b]) >= Math.max(C.o[a], C.c[a]) && Math.min(C.o[b], C.c[b]) <= Math.min(C.o[a], C.c[a]) && B25.body(C, b) > B25.body(C, a);
  },
  /* twin spikes (pipe: bars i-1, i) or spikes around a shallower middle bar (horn: bars i-2, i); confirmed by a close beyond the pattern */
  spikes: function (C, q, L, gap) {
    var n = C.c.length, rg = arr(n), i, bu = arr(n), be = arr(n);
    for (i = 0; i < n; i++) rg[i] = C.h[i] - C.l[i];
    var av = L.sma(rg, q.len), ll = L.lowest(C.l, q.len), hh = L.highest(C.h, q.len), cb = null, cs = null;
    for (i = 0; i < n; i++) {
      if (cb) { if (C.c[i] > cb.top) { bu[i] = 1; cb = null; } else if (C.c[i] < cb.bot || i - cb.at > q.cfb) cb = null; }
      if (cs) { if (C.c[i] < cs.bot) { be[i] = 1; cs = null; } else if (C.c[i] > cs.top || i - cs.at > q.cfb) cs = null; }
      var a = i - gap, p = a - 1; if (p < 0 || !ok(av[p]) || !(av[p] > 0)) continue;
      var A = av[p], big = rg[a] >= q.mult * A && rg[i] >= q.mult * A, top = -Infinity, bot = Infinity;
      if (!big) continue;
      for (var k = a; k <= i; k++) { if (C.h[k] > top) top = C.h[k]; if (C.l[k] < bot) bot = C.l[k]; }
      var midL = gap === 2 ? C.l[i - 1] > Math.max(C.l[a], C.l[i]) : true, midH = gap === 2 ? C.h[i - 1] < Math.min(C.h[a], C.h[i]) : true;
      if (Math.max(C.l[a], C.l[i]) < ll[p] && Math.abs(C.l[a] - C.l[i]) <= 0.3 * A && midL) cb = { top: top, bot: bot, at: i };
      if (Math.min(C.h[a], C.h[i]) > hh[p] && Math.abs(C.h[a] - C.h[i]) <= 0.3 * A && midH) cs = { top: top, bot: bot, at: i };
    }
    return { bull: bu, bear: be };
  },
  sh: function (b, s) { return [{ key: 'bull', below: true, color: '#34d399', text: b }, { key: 'bear', below: false, color: '#ff5a4d', text: s }]; }
};

/* Andrews' Pitchfork (Alan Andrews' median-line "action and reaction"; Schiff and modified Schiff variants) */
X2('pitchfork', { p: { len: 10, pfmode: 0 }, b: { len: [2, 100], pfmode: [0, 2] }, breaks: true, sparse: true,
  plots: [['hi', 'line', 'rgba(255,90,77,.75)'], ['mid', 'line', '#facc15'], ['lo', 'line', 'rgba(52,211,153,.75)']] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), hi = arr(n), mid = arr(n), lo = arr(n), md = Math.round(q.pfmode);
  for (var i = 0; i < n; i++) {
    var z = ev[i]; if (z.length < 3) continue;
    var A = z[0], B = z[1], P = z[2], x0 = A.i, y0 = A.v;
    if (md >= 1) y0 = (A.v + B.v) / 2;
    if (md === 2) x0 = (A.i + B.i) / 2;
    var mx = (B.i + P.i) / 2, my = (B.v + P.v) / 2, s = (my - y0) / (mx - x0);
    var H = B.v > P.v ? B : P, Lw = B.v > P.v ? P : B;
    mid[i] = B25.near(y0 + s * (i - x0), C.c[i]);
    hi[i] = B25.near(H.v + s * (i - H.i), C.c[i]);
    lo[i] = B25.near(Lw.v + s * (i - Lw.i), C.c[i]);
  }
  return { hi: hi, mid: mid, lo: lo };
});

/* Fibonacci Fan (Achelis; Murphy): from the start of the last swing through its 38.2 / 50 / 61.8 % retracements at the swing's end */
X2('fibfan', { p: { len: 10 }, b: { len: [2, 100] }, breaks: true, sparse: true,
  plots: [['f0', 'line', 'rgba(156,163,175,.7)'], ['f382', 'line', '#fb923c'], ['f5', 'line', '#facc15'], ['f618', 'line', '#34d399']] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), R = [1, 0.618, 0.5, 0.382], K = ['f0', 'f382', 'f5', 'f618'], o = {}, k;
  K.forEach(function (x) { o[x] = arr(n); });
  for (var i = 0; i < n; i++) {
    var z = ev[i]; if (z.length < 2) continue;
    var A = z[z.length - 2], B = z[z.length - 1], d = (B.v - A.v) / (B.i - A.i);
    for (k = 0; k < 4; k++) o[K[k]][i] = B25.near(A.v + R[k] * d * (i - A.i), C.c[i]);
  }
  return o;
});

/* Speed Resistance Lines (Edson Gould; Achelis, Murphy): lines from the start of the last swing through 1/3 and 2/3 of its move */
X2('srlines', { p: { len: 10 }, b: { len: [2, 100] }, breaks: true, sparse: true,
  plots: [['s0', 'line', 'rgba(156,163,175,.7)'], ['s2', 'line', '#38bdf8'], ['s1', 'line', '#c084fc']] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), s0 = arr(n), s2 = arr(n), s1 = arr(n);
  for (var i = 0; i < n; i++) {
    var z = ev[i]; if (z.length < 2) continue;
    var A = z[z.length - 2], B = z[z.length - 1], d = (B.v - A.v) / (B.i - A.i) * (i - A.i);
    s0[i] = B25.near(A.v + d, C.c[i]); s2[i] = B25.near(A.v + d * 2 / 3, C.c[i]); s1[i] = B25.near(A.v + d / 3, C.c[i]);
  }
  return { s0: s0, s2: s2, s1: s1 };
});

/* Fibonacci Time Zones (Achelis; Murphy): marks 1, 2, 3, 5, 8, 13, 21 … bars after the last swing point */
X2('fibtz', { p: { len: 10 }, b: { len: [2, 100] }, sparse: true, plots: [], shapes: [{ key: 'tz', below: true, color: '#facc15', text: 'F' }] }, function (C, q) {
  var n = C.c.length, ev = B25.zz(C, q.len), tz = arr(n), F = {}, a = 1, b = 2;
  F[1] = 1; while (b < 1e6) { F[b] = 1; var t = a + b; a = b; b = t; }
  for (var i = 0; i < n; i++) { var z = ev[i]; if (z.length && F[i - z[z.length - 1].i]) tz[i] = 1; }
  return { tz: tz };
});

/* Bomar Bands (Bob Bomar; Colby): bands around a 21-bar average, as wide as needed to hold 85 % of the last year's closes */
X2('bomar', { p: { len: 21, lb: 250, bmpct: 85 }, b: { len: [2, 200], lb: [20, 1000], bmpct: [50, 99, 1] }, band: ['up', 'lo', 'rgba(56,189,248,.06)'],
  plots: [['up', 'line', '#38bdf8'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#38bdf8']] }, function (C, q, L) {
  var n = C.c.length, m = L.sma(C.c, q.len), dev = arr(n), up = arr(n), lo = arr(n), i, p = q.bmpct / 100, w = [], cnt = 0;
  function pos(x) { var a = 0, b = w.length; while (a < b) { var md = (a + b) >> 1; if (w[md] < x) a = md + 1; else b = md; } return a; }
  for (i = 0; i < n; i++) if (ok(m[i]) && m[i] > 0) dev[i] = Math.abs(C.c[i] / m[i] - 1);
  for (i = 0; i < n; i++) {                                 /* sorted window of the last lb deviations */
    if (!ok(dev[i])) { w.length = 0; cnt = 0; continue; }
    w.splice(pos(dev[i]), 0, dev[i]); cnt++;
    if (cnt > q.lb) { w.splice(pos(dev[i - q.lb]), 1); cnt = q.lb; }
    if (cnt < q.lb) continue;
    var r = p * (q.lb - 1), f = Math.floor(r), x = f + 1 < q.lb ? w[f] + (r - f) * (w[f + 1] - w[f]) : w[f];
    up[i] = m[i] * (1 + x); lo[i] = m[i] * (1 - x);
  }
  return { up: up, mid: m, lo: lo };
});

/* Moving Average Projected Crossover (Kaufman, Trading Systems and Methods): the close next bar that would make the two SMAs meet */
/* Williams A/D Oscillator — the Daily Raw Figure (Larry Williams; Kaufman): ((H−O)+(C−L)) / 2(H−L), exponentially smoothed */
X2('wadosc', { pane: true, p: { alpha: 0.3 }, b: { alpha: [0.01, 1, 1] }, plots: [['v', 'line', '#38bdf8'], ['raw', 'dots', 'rgba(156,163,175,.6)']], levels: [70, 50, 30], range: [0, 100] }, function (C, q) {
  var n = C.c.length, raw = arr(n), v = arr(n), e = N;
  for (var i = 0; i < n; i++) {
    var rg = C.h[i] - C.l[i];
    raw[i] = rg > 0 ? 100 * ((C.h[i] - C.o[i]) + (C.c[i] - C.l[i])) / (2 * rg) : 50;
    e = ok(e) ? e + q.alpha * (raw[i] - e) : raw[i]; v[i] = e;
  }
  return { v: v, raw: raw };
});

/* Nofri Congestion-Phase System (Eugene Nofri; Kaufman): inside a congestion zone, fade two closes in a row */
X2('nofri', { p: {}, sparse: true, breaks: true, plots: [['ch', 'step', 'rgba(255,90,77,.6)'], ['cl', 'step', 'rgba(52,211,153,.6)']], shapes: B25.sh('B', 'S') }, function (C) {
  var n = C.c.length, c = C.c, ch = arr(n), cl = arr(n), bu = arr(n), be = arr(n), H = N, Lo = N;
  for (var i = 3; i < n; i++) {
    var dn2 = c[i] < c[i - 1] && c[i - 1] < c[i - 2], up2 = c[i] > c[i - 1] && c[i - 1] > c[i - 2];
    if ((ok(H) && c[i] > H) || (ok(Lo) && c[i] < Lo)) { H = N; Lo = N; }
    else if (ok(H) && ok(Lo) && H > Lo) { if (dn2) bu[i] = 1; if (up2) be[i] = 1; }
    if (C.h[i - 2] > C.h[i - 3] && dn2) H = C.h[i - 2];
    if (C.l[i - 2] < C.l[i - 3] && up2) Lo = C.l[i - 2];
    ch[i] = H; cl[i] = Lo;
  }
  return { ch: ch, cl: cl, bull: bu, bear: be };
});

/* January Barometer (Yale Hirsch; Colby): January's return, and how the rest of the year has gone since */
X2('janbaro', { pane: true, sparse: true, p: {}, plots: [['jan', 'step', '#facc15'], ['rest', 'line', '#38bdf8']], levels: [0] }, function (C) {
  var n = C.c.length, jan = arr(n), rest = arr(n), lc = {};
  for (var i = 0; i < n; i++) {
    var d = new Date(C.t[i] * 1000), y = d.getUTCFullYear(), m = d.getUTCMonth(), kj = y * 12, kd = y * 12 - 1;
    if (m >= 1 && kj in lc && kd in lc && lc[kd] > 0 && lc[kj] > 0) { jan[i] = 100 * (lc[kj] / lc[kd] - 1); rest[i] = 100 * (C.c[i] / lc[kj] - 1); }
    lc[y * 12 + m] = C.c[i];
  }
  return { jan: jan, rest: rest };
});

/* Pipe Bottom / Top (Bulkowski, Encyclopedia of Chart Patterns): twin adjacent spikes, confirmed by a close beyond the pattern */
X2('pipe', { p: { len: 10, mult: 1.3, cfb: 10 }, b: { len: [3, 100], mult: [0.5, 5, 1], cfb: [1, 50] }, plots: [], shapes: B25.sh('PB', 'PT') }, function (C, q, L) {
  return B25.spikes(C, q, L, 1);
});

/* Horn Bottom / Top (Bulkowski): two spikes with a shallower bar between them, confirmed by a close beyond the pattern */
X2('horn', { p: { len: 10, mult: 1.3, cfb: 10 }, b: { len: [3, 100], mult: [0.5, 5, 1], cfb: [1, 50] }, plots: [], shapes: B25.sh('HB', 'HT') }, function (C, q, L) {
  return B25.spikes(C, q, L, 2);
});

/* Last Engulfing Bottom / Top (Bulkowski): an engulfing candle against the trend */
X2('lastengulf', { p: { len: 10 }, b: { len: [2, 100] }, plots: [], shapes: [{ key: 'bot', below: true, color: '#34d399', text: 'LE' }, { key: 'top', below: false, color: '#ff5a4d', text: 'LE' }] }, function (C, q, L) {
  var n = C.c.length, ma = L.sma(C.c, q.len), bot = arr(n), top = arr(n);
  for (var i = 2; i < n; i++) {
    var p = i - 2, a = i - 1; if (!ok(ma[p]) || !B25.engulfs(C, i, a)) continue;
    if (C.c[p] < ma[p] && C.c[a] > C.o[a] && C.c[i] < C.o[i]) bot[i] = 1;
    if (C.c[p] > ma[p] && C.c[a] < C.o[a] && C.c[i] > C.o[i]) top[i] = 1;
  }
  return { bot: bot, top: top };
});
