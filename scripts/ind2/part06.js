/* batch 06: volume, volatility, trend, Ehlers, levels, candle patterns and signal indicators */
var h06 = {};
h06.xo = function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] > b[i] && a[i - 1] <= b[i - 1]; };
h06.xu = function (a, b, i) { return i > 0 && ok(a[i]) && ok(b[i]) && ok(a[i - 1]) && ok(b[i - 1]) && a[i] < b[i] && a[i - 1] >= b[i - 1]; };
h06.roll = function (x, win, mx) {            /* expanding then rolling max/min of finite values */
  var n = x.length, o = arr(n), q = [], s = 0;
  for (var i = 0; i < n; i++) {
    while (q.length > s && (mx ? x[q[q.length - 1]] <= x[i] : x[q[q.length - 1]] >= x[i])) q.pop();
    q.push(i); while (q[s] <= i - win) s++;
    o[i] = x[q[s]];
  }
  return o;
};
h06.vidya = function (x, len) {               /* Chande's VIDYA as used in the OTT family ("VAR") */
  var n = x.length, o = arr(n), a = 2 / (len + 1), prev = N, i, k;
  for (i = 0; i < n; i++) {
    if (!ok(x[i])) continue;
    if (!ok(prev)) { prev = x[i]; o[i] = prev; continue; }
    var su = 0, sd = 0;
    for (k = 0; k < 9 && i - k >= 1; k++) { var d = x[i - k] - x[i - k - 1]; if (!ok(d)) continue; if (d > 0) su += d; else sd -= d; }
    var cmo = su + sd > 0 ? (su - sd) / (su + sd) : 0, w = a * Math.abs(cmo);
    prev = w * x[i] + (1 - w) * prev; o[i] = prev;
  }
  return o;
};
h06.ott = function (ma, pc) {                 /* trailing-percent stop of a series: { mt: stop line, ott: stop shifted by pc/2 % } */
  var n = ma.length, mt = arr(n), ott = arr(n), lg = N, sh = N, dir = 1;
  for (var i = 0; i < n; i++) {
    if (!ok(ma[i])) continue;
    var f = ma[i] * pc * 0.01, ls = ma[i] - f, ss = ma[i] + f, pl = ok(lg) ? lg : ls, ps = ok(sh) ? sh : ss;
    if (ma[i] > pl) ls = Math.max(ls, pl);
    if (ma[i] < ps) ss = Math.min(ss, ps);
    if (dir === -1 && ma[i] > ps) dir = 1; else if (dir === 1 && ma[i] < pl) dir = -1;
    lg = ls; sh = ss;
    var m = dir === 1 ? ls : ss; mt[i] = m;
    ott[i] = ma[i] > m ? m * (200 + pc) / 200 : m * (200 - pc) / 200;
  }
  return { mt: mt, ott: ott };
};
h06.hp2 = function (x, per) {                 /* Ehlers 2-pole high-pass filter */
  var n = x.length, o = arr(n), a = Math.cos(0.707 * 2 * Math.PI / per), s = Math.sin(0.707 * 2 * Math.PI / per), al = (a + s - 1) / a;
  var c1 = (1 - al / 2) * (1 - al / 2), c2 = 2 * (1 - al), c3 = -(1 - al) * (1 - al), h1 = 0, h2 = 0, x1 = N, x2 = N;
  for (var i = 0; i < n; i++) {
    if (!ok(x[i])) continue;
    if (!ok(x1)) { x1 = x[i]; x2 = x[i]; }
    var hp = c1 * (x[i] - 2 * x1 + x2) + c2 * h1 + c3 * h2; o[i] = hp; h2 = h1; h1 = hp; x2 = x1; x1 = x[i];
  }
  return o;
};
h06.ss = function (x, per) {                  /* Ehlers SuperSmoother */
  var n = x.length, o = arr(n), a = Math.exp(-1.414 * Math.PI / per), c2 = 2 * a * Math.cos(1.414 * Math.PI / per), c3 = -a * a, c1 = 1 - c2 - c3, f1 = N, f2 = N, px = N;
  for (var i = 0; i < n; i++) {
    if (!ok(x[i])) continue;
    if (!ok(f1)) { f1 = x[i]; f2 = x[i]; px = x[i]; }
    var f = c1 * (x[i] + px) / 2 + c2 * f1 + c3 * f2; o[i] = f; f2 = f1; f1 = f; px = x[i];
  }
  return o;
};
h06.pivot = function (h, l, len, i) {         /* pivot at bar j = i - len, known at bar i: 1 high, -1 low, 0 none (high wins) */
  var j = i - len, k; if (j < len) return 0;
  var ph = true, pl = true;
  for (k = 1; k <= len; k++) {
    if (!(h[j] > h[j - k]) || !(h[j] >= h[j + k])) ph = false;
    if (!(l[j] < l[j - k]) || !(l[j] <= l[j + k])) pl = false;
    if (!ph && !pl) return 0;
  }
  return ph ? 1 : pl ? -1 : 0;
};
h06.rawk = function (c, h, l, len) {
  var n = c.length, o = arr(n), hh = L.highest(h, len), ll = L.lowest(l, len);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) o[i] = hh[i] > ll[i] ? 100 * (c[i] - ll[i]) / (hh[i] - ll[i]) : 50;
  return o;
};
h06.pivlv = function (C, keyf) {              /* classic pivot levels from the previous completed period (week or month) */
  var n = C.c.length, r3 = arr(n), r2 = arr(n), r1 = arr(n), p = arr(n), s1 = arr(n), s2 = arr(n), s3 = arr(n);
  var ck = null, H = 0, Lo = 0, Cl = 0, pr = null;
  for (var i = 0; i < n; i++) {
    var k = keyf(C.t[i]);
    if (k !== ck) { if (ck !== null) pr = { h: H, l: Lo, c: Cl }; ck = k; H = C.h[i]; Lo = C.l[i]; Cl = C.c[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; Cl = C.c[i]; }
    if (pr) {
      var P = (pr.h + pr.l + pr.c) / 3, R = pr.h - pr.l;
      p[i] = P; r1[i] = 2 * P - pr.l; s1[i] = 2 * P - pr.h; r2[i] = P + R; s2[i] = P - R; r3[i] = pr.h + 2 * (P - pr.l); s3[i] = pr.l - 2 * (pr.h - P);
    }
  }
  [r3, r2, r1, s1, s2, s3].forEach(function (a) { for (var i = 0; i < n; i++) if (ok(a[i]) && a[i] <= 0.3 * p[i]) a[i] = N; });
  return { r3: r3, r2: r2, r1: r1, p: p, s1: s1, s2: s2, s3: s3 };
};
var h06PIV = [['r3', 'line', 'rgba(255,90,77,.5)'], ['r2', 'line', 'rgba(255,90,77,.7)'], ['r1', 'line', '#ff5a4d'], ['p', 'line', '#f59e0b'], ['s1', 'line', '#34d399'], ['s2', 'line', 'rgba(52,211,153,.7)'], ['s3', 'line', 'rgba(52,211,153,.5)']];

/* ---------- momentum ---------- */
X2('insync', { pane: true, p: { len: 14 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), r = L.rsi(C.c, q.len), m = L.mfi(C.h, C.l, C.c, C.v, q.len), s = L.stoch(C.h, C.l, C.c, q.len, 1, 1).k, w = L.willr(C.h, C.l, C.c, q.len), cc = L.cci(C.h, C.l, C.c, q.len);
  for (var i = 0; i < n; i++) if (ok(r[i]) && ok(m[i]) && ok(s[i]) && ok(w[i]) && ok(cc[i])) o[i] = (r[i] + m[i] + s[i] + (w[i] + 100) + Math.max(0, Math.min(100, 50 + cc[i] / 4))) / 5;
  return { v: o };
});

/* ---------- volume ---------- */
X2('obvdiv', { pane: true, p: { len: 20, sig: 20 }, plots: [['obv', 'line', '#60a5fa'], ['sig', 'line', '#fb923c']], fmt: 'vol',
  shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'D+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'D-' }] }, function (C, q, L) {
  var n = C.c.length, ob = L.obv(C.c, C.v), sg = L.ema(ob, q.sig), bu = arr(n), be = arr(n);
  for (var i = q.len; i < n; i++) {
    var pl = Infinity, ph = -Infinity, ol = Infinity, oh = -Infinity;
    for (var k = 1; k <= q.len; k++) { var j = i - k; if (C.l[j] < pl) pl = C.l[j]; if (C.h[j] > ph) ph = C.h[j]; if (ob[j] < ol) ol = ob[j]; if (ob[j] > oh) oh = ob[j]; }
    if (C.l[i] < pl && ob[i] > ol) bu[i] = 1;
    if (C.h[i] > ph && ob[i] < oh) be[i] = 1;
  }
  return { obv: ob, sig: sg, bull: bu, bear: be };
});
X2('vspike', { sparse: true, pane: true, p: { len: 20, mult: 2 }, b: { mult: [0.5, 10, 1] }, plots: [['v', 'hist', ''], ['sp', 'dots', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(C.v, q.len), o = arr(n), sp = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i]) && a[i] > 0) { var r = C.v[i] / a[i]; o[i] = r - 1; if (r >= q.mult) sp[i] = r - 1; }
  return { v: o, sp: sp };
});
X2('obvmacd', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'vol' }, function (C, q, L) {
  var m = L.macd(L.obv(C.c, C.v), q.fast, q.slow, q.sig);
  return { hist: m.hist, macd: m.macd, signal: m.signal };
});
X2('bspress', { pane: true, p: { len: 14 }, plots: [['buy', 'line', '#34d399'], ['sell', 'line', '#ff5a4d']], fmt: 'vol' }, function (C, q, L) {
  var n = C.c.length, b = arr(n), s = arr(n);
  for (var i = 0; i < n; i++) { var r = C.h[i] - C.l[i]; if (r > 0) { b[i] = C.v[i] * (C.c[i] - C.l[i]) / r; s[i] = C.v[i] * (C.h[i] - C.c[i]) / r; } else { b[i] = C.v[i] / 2; s[i] = C.v[i] / 2; } }
  return { buy: L.sma(b, q.len), sell: L.sma(s, q.len) };
});

/* ---------- volatility ---------- */
X2('volsw', { pane: true, p: { len: 20, rank: 100 }, plots: [['v', 'line', '#a78bfa']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, r = arr(n);
  for (var i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  return { v: L.prank(L.stdev(r, q.len), q.rank) };
});
X2('adrp', { pane: true, p: { len: 20 }, plots: [['v', 'line', '#f59e0b']] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), bs = L.barSec(C.t), comp = [], ck = null, H = 0, Lo = 0;
  for (var i = 0; i < n; i++) {
    var k = bs < 86400 ? Math.floor(C.t[i] / 86400) : i;
    if (k !== ck) { if (ck !== null) comp.push(Lo > 0 ? (H / Lo - 1) * 100 : 0); ck = k; H = C.h[i]; Lo = C.l[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    if (comp.length >= q.len) { var s = 0; for (var j = comp.length - q.len; j < comp.length; j++) s += comp[j]; o[i] = s / q.len; }
  }
  return { v: o };
});
X2('raff', { p: { len: 100 }, b: { len: [5, 500] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q) {
  var n = C.c.length, up = arr(n), mid = arr(n), lo = arr(n), m = q.len, sx = m * (m - 1) / 2, sxx = (m - 1) * m * (2 * m - 1) / 6, den = m * sxx - sx * sx;
  for (var i = m - 1; i < n; i++) {
    var sy = 0, sxy = 0, x, st = i - m + 1;
    for (x = 0; x < m; x++) { sy += C.c[st + x]; sxy += x * C.c[st + x]; }
    var b = den ? (m * sxy - sx * sy) / den : 0, a = (sy - b * sx) / m, d = 0;
    for (x = 0; x < m; x++) { var f = a + b * x; d = Math.max(d, C.h[st + x] - f, f - C.l[st + x]); }
    var e = a + b * (m - 1); mid[i] = e; up[i] = e + d; lo[i] = e - d;
  }
  return { up: up, mid: mid, lo: lo };
});
X2('hvp', { pane: true, p: { len: 20, lb: 252 }, plots: [['v', 'line', '#38bdf8']], levels: [80, 50, 20], range: [0, 100] }, function (C, q, L) {
  var n = C.c.length, r = arr(n), hv, i;
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  hv = L.stdev(r, q.len); for (i = 0; i < n; i++) if (ok(hv[i])) hv[i] *= Math.sqrt(365) * 100;
  return { v: L.prank(hv, q.lb) };
});
X2('tmab', { p: { len: 20, mult: 2 }, b: { mult: [0.1, 20, 1] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#facc15'], ['lo', 'line', '#34d399']], band: ['up', 'lo', 'rgba(250,204,21,.05)'] }, function (C, q, L) {
  var n = C.c.length, tm = L.sma(L.sma(C.c, Math.ceil((q.len + 1) / 2)), Math.floor(q.len / 2) + 1), at = L.atr(C.h, C.l, C.c, q.len), up = arr(n), lo = arr(n);
  for (var i = 0; i < n; i++) if (ok(tm[i]) && ok(at[i])) { up[i] = tm[i] + q.mult * at[i]; lo[i] = tm[i] - q.mult * at[i]; }
  return { up: up, mid: tm, lo: lo };
});
X2('pac', { p: { len: 34 }, plots: [['up', 'line', '#34d399'], ['mid', 'line', 'rgba(156,163,175,.6)'], ['lo', 'line', '#ff5a4d']], band: ['up', 'lo', 'rgba(156,163,175,.06)'] }, function (C, q, L) {
  return { up: L.ema(C.h, q.len), mid: L.ema(C.c, q.len), lo: L.ema(C.l, q.len) };
});
X2('pchan', { p: { len: 20 }, plots: [['up', 'line', '#2962ff'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#2962ff']], band: ['up', 'lo', 'rgba(41,98,255,.06)'] }, function (C, q, L) {
  var d = L.donchian(C.h, C.l, q.len); return { up: d.up, mid: d.mid, lo: d.lo };
});

/* ---------- trend ---------- */
X2('tscore', { pane: true, p: { len: 20 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len; i < n; i++) { var s = 0; for (var k = 1; k <= q.len; k++) s += C.c[i] > C.c[i - k] ? 1 : C.c[i] < C.c[i - k] ? -1 : 0; o[i] = s; }
  return { v: o };
});
X2('tcf', { pane: true, p: { len: 35 }, plots: [['plus', 'line', '#34d399'], ['minus', 'line', '#ff5a4d']], levels: [0], fmt: 'price' }, function (C, q, L) {
  var n = C.c.length, pc = arr(n), mc = arr(n), pf = arr(n), mf = arr(n), i;
  for (i = 1; i < n; i++) {
    var d = C.c[i] - C.c[i - 1]; pc[i] = Math.max(d, 0); mc[i] = Math.max(-d, 0);
    pf[i] = pc[i] > 0 ? (ok(pf[i - 1]) ? pf[i - 1] : 0) + pc[i] : 0; mf[i] = mc[i] > 0 ? (ok(mf[i - 1]) ? mf[i - 1] : 0) + mc[i] : 0;
  }
  var sp = L.sum(pc, q.len), sm = L.sum(mc, q.len), spf = L.sum(pf, q.len), smf = L.sum(mf, q.len), a = arr(n), b = arr(n);
  for (i = 0; i < n; i++) if (ok(sp[i]) && ok(smf[i])) { a[i] = sp[i] - smf[i]; b[i] = sm[i] - spf[i]; }
  return { plus: a, minus: b };
});
X2('hurst', { pane: true, p: { len: 100 }, b: { len: [16, 1000] }, plots: [['v', 'line', '#2dd4bf']], levels: [0.5] }, function (C, q) {
  var n = C.c.length, o = arr(n), r = arr(n), i, sizes = [], s = q.len;
  for (i = 1; i < n; i++) if (C.c[i] > 0 && C.c[i - 1] > 0) r[i] = Math.log(C.c[i] / C.c[i - 1]);
  while (s >= 8) { sizes.push(s); s = Math.floor(s / 2); }
  for (i = q.len; i < n; i++) {
    var pts = [], si, j, k;
    for (si = 0; si < sizes.length; si++) {
      var sz = sizes[si], m = Math.floor(q.len / sz), rs = 0, cnt = 0;
      for (j = 0; j < m; j++) {
        var st = i - q.len + 1 + j * sz, mean = 0;
        for (k = 0; k < sz; k++) mean += r[st + k]; mean /= sz;
        var cu = 0, mx = 0, mn = 0, vv = 0;
        for (k = 0; k < sz; k++) { var dd = r[st + k] - mean; cu += dd; if (cu > mx) mx = cu; if (cu < mn) mn = cu; vv += dd * dd; }
        var sd = Math.sqrt(vv / sz);
        if (sd > 1e-12 && mx - mn > 0) { rs += (mx - mn) / sd; cnt++; }
      }
      if (cnt) pts.push([Math.log(sz), Math.log(rs / cnt)]);
    }
    if (pts.length >= 2) {
      var mx2 = 0, my = 0, sxy = 0, sxx = 0; pts.forEach(function (p) { mx2 += p[0]; my += p[1]; }); mx2 /= pts.length; my /= pts.length;
      pts.forEach(function (p) { sxy += (p[0] - mx2) * (p[1] - my); sxx += (p[0] - mx2) * (p[0] - mx2); });
      if (sxx > 0) o[i] = sxy / sxx;
    }
  }
  return { v: o };
});
X2('mmi', { pane: true, p: { len: 300 }, b: { len: [10, 1000] }, plots: [['v', 'line', '#f472b6']], levels: [75] }, function (C, q) {
  var n = C.c.length, o = arr(n);
  for (var i = q.len - 1; i < n; i++) {
    var w = C.c.slice(i - q.len + 1, i + 1), srt = Float64Array.from(w).sort(), m = q.len % 2 ? srt[(q.len - 1) / 2] : (srt[q.len / 2 - 1] + srt[q.len / 2]) / 2, cnt = 0;
    for (var j = 0; j < q.len - 1; j++) if ((w[j] > m && w[j + 1] < w[j]) || (w[j] < m && w[j + 1] > w[j])) cnt++;
    o[i] = 100 * cnt / (q.len - 1);
  }
  return { v: o };
});
X2('most', { sparse: true, p: { len: 3, pct: 2 }, b: { pct: [0.1, 50, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ma', 'line', 'rgba(156,163,175,.6)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, ma = L.ema(C.c, q.len), r = h06.ott(ma, q.pct), dir = arr(n), bu = arr(n), se = arr(n), i;
  for (i = 0; i < n; i++) if (ok(r.mt[i])) { dir[i] = ma[i] > r.mt[i] ? 1 : -1; if (h06.xo(ma, r.mt, i)) bu[i] = 1; if (h06.xu(ma, r.mt, i)) se[i] = 1; }
  var t = L.trail(dir, r.mt);
  return { up: t.up, dn: t.dn, ma: ma, buy: bu, sell: se };
});
X2('tott', { p: { len: 40, pct: 0.5, coeff: 0.001 }, b: { pct: [0.05, 20, 1], coeff: [0.0001, 1, 1] }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d'], ['ma', 'line', 'rgba(156,163,175,.6)']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, ma = h06.vidya(C.c, q.len), r = h06.ott(ma, q.pct), ot = L.back(r.ott, 2), up = arr(n), dn = arr(n), bu = arr(n), se = arr(n), i;
  for (i = 0; i < n; i++) if (ok(ot[i])) { up[i] = ot[i] * (1 + q.coeff); dn[i] = ot[i] * (1 - q.coeff); }
  for (i = 1; i < n; i++) { if (h06.xo(ma, up, i)) bu[i] = 1; if (h06.xu(ma, dn, i)) se[i] = 1; }
  return { up: up, dn: dn, ma: ma, buy: bu, sell: se };
});
X2('sott', { pane: true, p: { len: 500, pct: 0.5 }, b: { len: [5, 1000], pct: [0.05, 20, 1] }, plots: [['k', 'line', '#38bdf8'], ['ott', 'line', '#fb923c']], levels: [80, 50, 20],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, i, raw = h06.rawk(C.c, C.h, C.l, q.len), k = h06.vidya(raw.map(function (x) { return ok(x) ? x + 1000 : N; }), 2), r = h06.ott(k, q.pct), ot = L.back(r.ott, 2);
  var kk = arr(n), oo = arr(n), bu = arr(n), se = arr(n);
  for (i = 0; i < n; i++) { if (ok(k[i])) kk[i] = k[i] - 1000; if (ok(ot[i])) oo[i] = ot[i] - 1000; }
  for (i = 1; i < n; i++) { if (h06.xo(kk, oo, i)) bu[i] = 1; if (h06.xu(kk, oo, i)) se[i] = 1; }
  return { k: kk, ott: oo, buy: bu, sell: se };
});
X2('dtr', { pane: true, p: { len: 20 }, b: { len: [11, 500] }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, o = arr(n), tr = [], hh = [], ll = [], k, i;
  for (k = 0; k < 10; k++) { tr.push(0); hh.push(L.highest(C.h, q.len - k)); ll.push(L.lowest(C.l, q.len - k)); }
  for (i = 1; i < n; i++) {
    var s = 0, good = false;
    for (k = 0; k < 10; k++) {
      if (ok(hh[k][i - 1]) && ok(ll[k][i - 1])) { good = true; if (C.c[i] > hh[k][i - 1]) tr[k] = 1; else if (C.c[i] < ll[k][i - 1]) tr[k] = -1; }
      s += tr[k];
    }
    if (good) o[i] = s;
  }
  return { v: o };
});
X2('ttmt', { sparse: true, p: { len: 6 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, a = L.sma(L.hl2(C.h, C.l), q.len), d = arr(n);
  for (var i = 0; i < n; i++) if (ok(a[i])) d[i] = C.c[i] > a[i] ? 1 : -1;
  var t = L.trail(d, a); return { up: t.up, dn: t.dn };
});

/* ---------- moving average ---------- */
X2('modf', { sparse: true, p: { len: 20 }, plots: [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, a = 2 / (q.len + 1), U = C.c[0], Lw = C.c[0], os = 0, dir = arr(n), f = arr(n);
  for (var i = 1; i < n; i++) {
    var x = C.c[i], pu = U, pl = Lw;
    U = x > pu ? x : pu + a * (x - pu); Lw = x < pl ? x : pl + a * (x - pl);
    if (x >= pu) os = 1; else if (x <= pl) os = -1;
    if (os !== 0) { dir[i] = os; f[i] = os === 1 ? Lw : U; }
  }
  var t = L.trail(dir, f); return { up: t.up, dn: t.dn };
});

/* ---------- Ehlers ---------- */
X2('estoch', { pane: true, p: { len: 20, hpf: 48, lpf: 10 }, b: { hpf: [4, 500], lpf: [3, 200] }, plots: [['v', 'line', '#e879f9']], levels: [80, 50, 20] }, function (C, q, L) {
  var n = C.c.length, f = h06.ss(h06.hp2(C.c, q.hpf), q.lpf), hh = L.highest(f, q.len), ll = L.lowest(f, q.len), s = arr(n);
  for (var i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) s[i] = hh[i] > ll[i] ? 100 * (f[i] - ll[i]) / (hh[i] - ll[i]) : 50;
  var o = h06.ss(s, q.lpf); for (i = 0; i < n; i++) if (!ok(s[i])) o[i] = N;
  return { v: o };
});
X2('ehp', { pane: true, p: { len: 48 }, b: { len: [4, 500] }, plots: [['v', 'line', '#38bdf8']], levels: [0], fmt: 'price' }, function (C, q) {
  return { v: h06.hp2(C.c, q.len) };
});
X2('bpf', { pane: true, p: { len: 20, bw: 0.3 }, b: { len: [4, 500], bw: [0.05, 0.9, 1] }, plots: [['v', 'line', '#2dd4bf']], levels: [0], fmt: 'price' }, function (C, q) {
  var n = C.c.length, o = arr(n), be = Math.cos(2 * Math.PI / q.len), ga = 1 / Math.cos(4 * Math.PI * q.bw / q.len);
  var al = ga - Math.sqrt(Math.max(0, ga * ga - 1)), b1 = 0, b2 = 0;
  for (var i = 2; i < n; i++) { var v = 0.5 * (1 - al) * (C.c[i] - C.c[i - 2]) + be * (1 + al) * b1 - al * b2; o[i] = v; b2 = b1; b1 = v; }
  return { v: o };
});

/* ---------- levels and structure ---------- */
X2('h52', { p: { len: 52 }, b: { len: [1, 260] }, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, w = Math.min(n, Math.max(1, Math.round(q.len * 7 * 86400 / L.barSec(C.t))));
  return { hi: h06.roll(C.h, w, true), lo: h06.roll(C.l, w, false) };
});
X2('gaps', { p: { pct: 0.1 }, b: { pct: [0, 20, 1] }, plots: [], shapes: [{ key: 'up', below: true, color: '#34d399', text: 'G+' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'G-' }] }, function (C, q) {
  var n = C.c.length, u = arr(n), d = arr(n), t = q.pct / 100;
  for (var i = 1; i < n; i++) {
    if (C.l[i] > C.h[i - 1] * (1 + t)) u[i] = 1;
    if (C.h[i] < C.l[i - 1] * (1 - t)) d[i] = 1;
  }
  return { up: u, dn: d };
});
X2('fibext', { p: { len: 10 }, breaks: true, plots: [['f1', 'line', '#fb923c'], ['f2', 'line', '#facc15'], ['f3', 'line', '#34d399'], ['f4', 'line', '#38bdf8']] }, function (C, q) {
  var n = C.c.length, zz = [], o = [arr(n), arr(n), arr(n), arr(n)], R = [0.618, 1, 1.618, 2.618];
  for (var i = 0; i < n; i++) {
    var pv = h06.pivot(C.h, C.l, q.len, i);
    if (pv) {
      var j = i - q.len, v = pv > 0 ? C.h[j] : C.l[j], ls = zz[zz.length - 1];
      if (ls && ls.t === pv) { if (pv > 0 ? v > ls.v : v < ls.v) { ls.v = v; ls.i = j; } } else zz.push({ t: pv, v: v, i: j });
    }
    if (zz.length >= 3) {
      var A = zz[zz.length - 3], B = zz[zz.length - 2], Cc = zz[zz.length - 1], dd = B.v - A.v;
      for (var k = 0; k < 4; k++) { var x = Cc.v + dd * R[k]; if (x > Cc.v * 0.25 && x < Cc.v * 4) o[k][i] = x; }
    }
  }
  return { f1: o[0], f2: o[1], f3: o[2], f4: o[3] };
});
X2('pivw', { p: {}, breaks: true, plots: h06PIV }, function (C) {
  return h06.pivlv(C, function (t) { return Math.floor((t / 86400 + 3) / 7); });
});
X2('pivm', { p: {}, breaks: true, plots: h06PIV }, function (C) {
  return h06.pivlv(C, function (t) { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); });
});
X2('orb', { p: { len: 30 }, b: { len: [1, 720] }, sparse: true, breaks: true, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q) {
  var n = C.c.length, hi = arr(n), lo = arr(n), bu = arr(n), se = arr(n), cd = null, oh = -Infinity, ol = Infinity;
  for (var i = 0; i < n; i++) {
    var day = Math.floor(C.t[i] / 86400), off = C.t[i] - day * 86400;
    if (day !== cd) { cd = day; oh = -Infinity; ol = Infinity; }
    if (off < q.len * 60) { if (C.h[i] > oh) oh = C.h[i]; if (C.l[i] < ol) ol = C.l[i]; }
    else if (oh > -Infinity) {
      hi[i] = oh; lo[i] = ol;
      if (C.c[i] > oh && i > 0 && C.c[i - 1] <= oh) bu[i] = 1;
      if (C.c[i] < ol && i > 0 && C.c[i - 1] >= ol) se[i] = 1;
    }
  }
  return { hi: hi, lo: lo, buy: bu, sell: se };
});
X2('hod', { p: {}, breaks: true, plots: [['hi', 'line', '#34d399'], ['lo', 'line', '#ff5a4d'], ['phi', 'line', 'rgba(52,211,153,.45)'], ['plo', 'line', 'rgba(255,90,77,.45)']] }, function (C) {
  var n = C.c.length, hi = arr(n), lo = arr(n), ph = arr(n), pl = arr(n), cd = null, H = 0, Lw = 0, PH = N, PL = N;
  for (var i = 0; i < n; i++) {
    var day = Math.floor(C.t[i] / 86400);
    if (day !== cd) { if (cd !== null) { PH = H; PL = Lw; } cd = day; H = C.h[i]; Lw = C.l[i]; }
    else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lw) Lw = C.l[i]; }
    hi[i] = H; lo[i] = Lw; ph[i] = PH; pl[i] = PL;
  }
  return { hi: hi, lo: lo, phi: ph, plo: pl };
});
X2('fractsr', { p: { n: 2 }, breaks: true, plots: [['res', 'line', '#ff5a4d'], ['sup', 'line', '#34d399']] }, function (C, q) {
  var n = C.c.length, res = arr(n), sup = arr(n), r = N, s = N;
  for (var i = 0; i < n; i++) {
    var j = i - q.n;
    if (j >= q.n) {
      var fh = true, fl = true;
      for (var k = 1; k <= q.n; k++) {
        if (!(C.h[j] > C.h[j - k]) || !(C.h[j] > C.h[j + k])) fh = false;
        if (!(C.l[j] < C.l[j - k]) || !(C.l[j] < C.l[j + k])) fl = false;
      }
      if (fh) r = C.h[j]; if (fl) s = C.l[j];
    }
    res[i] = r; sup[i] = s;
  }
  return { res: res, sup: sup };
});
X2('dthrust', { p: { len: 4, mult: 0.7 }, b: { mult: [0.1, 5, 1] }, plots: [['up', 'line', '#34d399'], ['lo', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), hc = L.highest(C.c, q.len), lc = L.lowest(C.c, q.len), up = arr(n), lo = arr(n), bu = arr(n), se = arr(n), i;
  for (i = 1; i < n; i++) if (ok(hh[i - 1])) { var r = Math.max(hh[i - 1] - lc[i - 1], hc[i - 1] - ll[i - 1]); up[i] = C.o[i] + q.mult * r; lo[i] = C.o[i] - q.mult * r; }
  for (i = 1; i < n; i++) {
    if (ok(up[i]) && C.c[i] > up[i] && !(ok(up[i - 1]) && C.c[i - 1] > up[i - 1])) bu[i] = 1;
    if (ok(lo[i]) && C.c[i] < lo[i] && !(ok(lo[i - 1]) && C.c[i - 1] < lo[i - 1])) se[i] = 1;
  }
  return { up: up, lo: lo, buy: bu, sell: se };
});
X2('hhll', { p: { len: 5 }, rp: 5, plots: [], shapes: [{ key: 'hh', below: false, color: '#34d399', text: 'HH' }, { key: 'lh', below: false, color: '#fb923c', text: 'LH' }, { key: 'hl', below: true, color: '#38bdf8', text: 'HL' }, { key: 'll', below: true, color: '#ff5a4d', text: 'LL' }] }, function (C, q) {
  var n = C.c.length, hh = arr(n), lh = arr(n), hl = arr(n), ll = arr(n), pH = N, pL = N;
  for (var i = 0; i < n; i++) {
    var pv = h06.pivot(C.h, C.l, q.len, i), j = i - q.len;
    if (pv > 0) { if (ok(pH)) { if (C.h[j] > pH) hh[j] = 1; else if (C.h[j] < pH) lh[j] = 1; } pH = C.h[j]; }
    else if (pv < 0) { if (ok(pL)) { if (C.l[j] > pL) hl[j] = 1; else if (C.l[j] < pL) ll[j] = 1; } pL = C.l[j]; }
  }
  return { hh: hh, lh: lh, hl: hl, ll: ll };
});

/* ---------- Bitcoin ---------- */
X2('bmsb', { p: { wsma: 20, wema: 21 }, b: { wsma: [1, 100], wema: [1, 100] }, plots: [['sma', 'line', '#34d399'], ['ema', 'line', '#ff5a4d']], band: ['sma', 'ema', 'rgba(52,211,153,.10)'] }, function (C, q, L) {
  var n = C.c.length, bs = L.barSec(C.t), a = Math.max(1, Math.round(q.wsma * 7 * 86400 / bs)), b = Math.max(1, Math.round(q.wema * 7 * 86400 / bs));
  return { sma: L.sma(C.c, a), ema: L.ema(C.c, b) };
});

/* ---------- candle patterns ---------- */
X2('wrb', { p: { len: 7 }, b: { len: [2, 100] }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'W' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'W' }] }, function (C, q) {
  var n = C.c.length, bu = arr(n), be = arr(n);
  for (var i = q.len; i < n; i++) {
    var r = C.h[i] - C.l[i], m = 0; for (var k = 1; k <= q.len; k++) m = Math.max(m, C.h[i - k] - C.l[i - k]);
    if (r > m && r > 0) { if (C.c[i] > C.o[i]) bu[i] = 1; else if (C.c[i] < C.o[i]) be[i] = 1; }
  }
  return { bull: bu, bear: be };
});
X2('hcross', { p: { len: 10 }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'HC' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'HC' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), body = arr(n), i;
  for (i = 0; i < n; i++) body[i] = Math.abs(C.c[i] - C.o[i]);
  var av = L.sma(body, q.len);
  for (i = 1; i < n; i++) {
    var rg = C.h[i] - C.l[i], doji = rg > 0 && body[i] <= 0.1 * rg, pb = body[i - 1], top = Math.max(C.o[i - 1], C.c[i - 1]), bot = Math.min(C.o[i - 1], C.c[i - 1]);
    if (!doji || !ok(av[i - 1]) || !(pb > av[i - 1])) continue;
    if (Math.max(C.o[i], C.c[i]) <= top && Math.min(C.o[i], C.c[i]) >= bot) { if (C.c[i - 1] < C.o[i - 1]) bu[i] = 1; else if (C.c[i - 1] > C.o[i - 1]) be[i] = 1; }
  }
  return { bull: bu, bear: be };
});
X2('tasuki', { p: {}, plots: [], shapes: [{ key: 'up', below: true, color: '#34d399', text: 'T+' }, { key: 'dn', below: false, color: '#ff5a4d', text: 'T-' }] }, function (C) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 2; i < n; i++) {
    var o1 = C.o[i - 2], c1 = C.c[i - 2], o2 = C.o[i - 1], c2 = C.c[i - 1], o3 = C.o[i], c3 = C.c[i];
    if (c1 > o1 && c2 > o2 && Math.min(o2, c2) > Math.max(o1, c1) && c3 < o3 && o3 < c2 && o3 > o2 && c3 < o2 && c3 > c1) u[i] = 1;
    if (c1 < o1 && c2 < o2 && Math.max(o2, c2) < Math.min(o1, c1) && c3 > o3 && o3 > c2 && o3 < o2 && c3 > o2 && c3 < c1) d[i] = 1;
  }
  return { up: u, dn: d };
});
X2('belt', { p: { len: 10 }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'BH' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'BH' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), body = arr(n), i;
  for (i = 0; i < n; i++) body[i] = Math.abs(C.c[i] - C.o[i]);
  var av = L.sma(body, q.len);
  for (i = 5; i < n; i++) {
    var rg = C.h[i] - C.l[i]; if (!(rg > 0) || !ok(av[i - 1]) || !(body[i] > av[i - 1]) || body[i] < 0.6 * rg) continue;
    if (C.c[i] > C.o[i] && C.o[i] - C.l[i] <= 0.05 * rg && C.c[i - 1] < C.c[i - 4]) bu[i] = 1;
    if (C.c[i] < C.o[i] && C.h[i] - C.o[i] <= 0.05 * rg && C.c[i - 1] > C.c[i - 4]) be[i] = 1;
  }
  return { bull: bu, bear: be };
});
X2('threeout', { p: {}, plots: [], shapes: [{ key: 'up', below: true, color: '#34d399', text: '3U' }, { key: 'dn', below: false, color: '#ff5a4d', text: '3D' }] }, function (C) {
  var n = C.c.length, u = arr(n), d = arr(n);
  for (var i = 2; i < n; i++) {
    var o1 = C.o[i - 2], c1 = C.c[i - 2], o2 = C.o[i - 1], c2 = C.c[i - 1], c3 = C.c[i], o3 = C.o[i];
    if (c1 < o1 && c2 > o2 && o2 <= c1 && c2 >= o1 && (c2 > o1 || o2 < c1) && c3 > o3 && c3 > c2) u[i] = 1;
    if (c1 > o1 && c2 < o2 && o2 >= c1 && c2 <= o1 && (c2 < o1 || o2 > c1) && c3 < o3 && c3 < c2) d[i] = 1;
  }
  return { up: u, dn: d };
});

/* ---------- signals ---------- */
X2('tkx', { p: { conv: 9, base: 26, span: 52 }, plots: [['conv', 'line', '#2962ff'], ['base', 'line', '#ff5a4d']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, ic = L.ichimoku(C.h, C.l, C.c, q.conv, q.base, q.span), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) { if (h06.xo(ic.conv, ic.base, i)) bu[i] = 1; if (h06.xu(ic.conv, ic.base, i)) se[i] = 1; }
  return { conv: ic.conv, base: ic.base, buy: bu, sell: se };
});
X2('macdx', { pane: true, p: { fast: 12, slow: 26, sig: 9 }, plots: [['hist', 'hist', ''], ['macd', 'line', '#38bdf8'], ['signal', 'line', '#fb923c']], levels: [0], fmt: 'price',
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, m = L.macd(C.c, q.fast, q.slow, q.sig), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) { if (h06.xo(m.macd, m.signal, i)) bu[i] = 1; if (h06.xu(m.macd, m.signal, i)) se[i] = 1; }
  return { hist: m.hist, macd: m.macd, signal: m.signal, buy: bu, sell: se };
});
X2('stochx', { pane: true, p: { len: 14, k: 3, d: 3, lo: 20, hi: 80 }, plots: [['k', 'line', '#38bdf8'], ['d', 'line', '#fb923c']], levels: [80, 50, 20], range: [0, 100],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, s = L.stoch(C.h, C.l, C.c, q.len, q.k, q.d), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) {
    if (h06.xo(s.k, s.d, i) && s.k[i - 1] < q.lo) bu[i] = 1;
    if (h06.xu(s.k, s.d, i) && s.k[i - 1] > q.hi) se[i] = 1;
  }
  return { k: s.k, d: s.d, buy: bu, sell: se };
});
X2('bbrev', { p: { len: 20, mult: 2 }, b: { mult: [0.1, 10, 1] }, plots: [['up', 'line', '#60a5fa'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#60a5fa']], band: ['up', 'lo', 'rgba(96,165,250,.06)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) if (ok(b.lo[i - 1])) {
    if (C.c[i - 1] < b.lo[i - 1] && C.c[i] > b.lo[i]) bu[i] = 1;
    if (C.c[i - 1] > b.up[i - 1] && C.c[i] < b.up[i]) se[i] = 1;
  }
  return { up: b.up, mid: b.mid, lo: b.lo, buy: bu, sell: se };
});
X2('kcbo', { p: { len: 20, mult: 2, atr: 10 }, b: { mult: [0.1, 10, 1] }, plots: [['up', 'line', '#2962ff'], ['mid', 'line', '#f59e0b'], ['lo', 'line', '#2962ff']], band: ['up', 'lo', 'rgba(41,98,255,.06)'],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, k = L.keltner(C.h, C.l, C.c, q.len, q.mult, q.atr), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) { if (h06.xo(C.c, k.up, i)) bu[i] = 1; if (h06.xu(C.c, k.lo, i)) se[i] = 1; }
  return { up: k.up, mid: k.mid, lo: k.lo, buy: bu, sell: se };
});
X2('knox', { p: { len: 150, mom: 20, rsi: 21, lo: 30, hi: 70 }, plots: [], shapes: [{ key: 'bull', below: true, color: '#34d399', text: 'KD+' }, { key: 'bear', below: false, color: '#ff5a4d', text: 'KD-' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), rs = L.rsi(C.c, q.rsi), mo = arr(n), i, k;
  for (i = q.mom; i < n; i++) mo[i] = C.c[i] - C.c[i - q.mom];
  for (i = q.len + q.mom; i < n; i++) {
    var pl = Infinity, ph = -Infinity, ml = Infinity, mh = -Infinity;
    for (k = 1; k <= q.len; k++) { var v = C.c[i - k], m = mo[i - k]; if (v < pl) pl = v; if (v > ph) ph = v; if (m < ml) ml = m; if (m > mh) mh = m; }
    if (!ok(rs[i])) continue;
    if (C.c[i] < pl && mo[i] > ml && rs[i] < q.lo) bu[i] = 1;
    if (C.c[i] > ph && mo[i] < mh && rs[i] > q.hi) be[i] = 1;
  }
  return { bull: bu, bear: be };
});
X2('rbrev', { p: { len: 20, mult: 2, lo: 20, hi: 80 }, b: { mult: [0.1, 10, 1] }, plots: [], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'R+' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'R-' }] }, function (C, q, L) {
  var n = C.c.length, b = L.bb(C.c, q.len, q.mult), s = L.stoch(C.h, C.l, C.c, 14, 3, 3), bu = arr(n), se = arr(n);
  for (var i = 3; i < n; i++) if (ok(b.lo[i]) && ok(s.d[i - 1])) {
    if (h06.xo(s.k, s.d, i) && s.k[i - 1] < q.lo && Math.min(C.l[i], C.l[i - 1], C.l[i - 2]) <= b.lo[i - 2] ) bu[i] = 1;
    if (h06.xu(s.k, s.d, i) && s.k[i - 1] > q.hi && Math.max(C.h[i], C.h[i - 1], C.h[i - 2]) >= b.up[i - 2]) se[i] = 1;
  }
  return { buy: bu, sell: se };
});
X2('ttms', { p: {}, breaks: true, plots: [['res', 'line', 'rgba(255,90,77,.6)'], ['sup', 'line', 'rgba(52,211,153,.6)']], shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }] }, function (C) {
  var n = C.c.length, res = arr(n), sup = arr(n), bu = arr(n), se = arr(n), r = N, s = N, st = 0;
  for (var i = 2; i < n; i++) {
    var j = i - 1;
    if (C.h[j] > C.h[j - 1] && C.h[j] > C.h[i]) r = C.h[j];
    if (C.l[j] < C.l[j - 1] && C.l[j] < C.l[i]) s = C.l[j];
    if (ok(r) && C.c[i] > r && st !== 1) { st = 1; bu[i] = 1; }
    else if (ok(s) && C.c[i] < s && st !== -1) { st = -1; se[i] = 1; }
    res[i] = r; sup[i] = s;
  }
  return { res: res, sup: sup, buy: bu, sell: se };
});
