/* batch 21: Technical Analysis of Stocks & Commodities (1990-2004): price-target, reverse-engineered and candle-balance studies; each written from its author's published method (no code copied) */
var B21 = {
  /* Gimelfarb's bull / bear power of one bar from its open, high, low, close and the previous close (TASC Oct 2003) */
  power: function (o, h, l, c, p) {
    var M = Math.max;
    if (c < o) return p < o ? [M(h - p, c - l), h - l] : [M(h - o, c - l), M(p - o, h - l)];
    if (c > o) return p > o ? [h - l, M(p - l, h - c)] : [M(o - p, h - l), M(o - l, h - c)];
    if (h - c > c - l) return p < o ? [M(h - p, c - l), h - l] : [h - o, M(p - o, h - l)];
    if (h - c < c - l) return p > o ? [h - l, M(p - l, h - c)] : [M(o - p, h - l), o - l];
    if (p > o) return [M(h - o, c - l), M(p - o, h - l)];
    if (p < o) return [M(o - p, h - l), M(o - l, h - c)];
    return [h - l, h - l];
  },
  up: function (x, i) { return ok(x[i]) && ok(x[i - 1]) && x[i] > x[i - 1]; },
  dn: function (x, i) { return ok(x[i]) && ok(x[i - 1]) && x[i] < x[i - 1]; }
};

X2('bogiepx', { pane: true, p: { fast: 10, slow: 20 }, b: { fast: [2, 200], slow: [3, 400] }, plots: [['pct', 'line', '#38bdf8']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, x = q.fast, y = q.slow, o = arr(n), i;
  if (x === y) return { pct: o };
  var sx = L.sum(C.c, x - 1), sy = L.sum(C.c, y - 1);
  for (i = 0; i < n; i++) {
    var a = x > 1 ? sx[i] : 0, b = y > 1 ? sy[i] : 0;
    if (!ok(a) || !ok(b) || !(C.c[i] > 0) || i < Math.max(x, y) - 2) continue;
    o[i] = 100 * ((y * a - x * b) / (x - y) - C.c[i]) / C.c[i];
  }
  return { pct: o };
});

X2('bbtarget', { p: { len: 20, mult: 2 }, b: { len: [10, 300], mult: [0.5, 3, 1] }, plots: [['up', 'line', '#ff5a4d'], ['dn', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, m = q.len - 1, k = q.mult, up = arr(n), dn = arr(n), den = m - k * k;
  if (!(den > 0)) return { up: up, dn: dn };
  var mu = L.sma(C.c, m), sd = L.stdev(C.c, m), f = Math.sqrt(q.len / den);
  for (var i = 0; i < n; i++) if (ok(mu[i]) && ok(sd[i])) { up[i] = mu[i] + k * sd[i] * f; dn[i] = mu[i] - k * sd[i] * f; }
  return { up: up, dn: dn };
});

X2('revrsi', { p: { rsi: 14, hi: 70, lo: 30 }, b: { rsi: [2, 100], hi: [51, 95], lo: [5, 49] }, plots: [['up', 'line', '#ff5a4d'], ['mid', 'line', '#94a3b8'], ['dn', 'line', '#34d399']] }, function (C, q, L) {
  var n = C.c.length, ch = L.change(C.c), u = arr(n), d = arr(n), i;
  for (i = 1; i < n; i++) { u[i] = Math.max(ch[i], 0); d[i] = Math.max(-ch[i], 0); }
  var au = L.rma(u, q.rsi), ad = L.rma(d, q.rsi), out = {}, lv = { up: q.hi, mid: 50, dn: q.lo };
  for (var key in lv) {
    var V = lv[key], o = arr(n);
    for (i = 0; i < n; i++) {
      if (!ok(au[i]) || !ok(ad[i])) continue;
      var x = (q.rsi - 1) * (ad[i] * V / (100 - V) - au[i]), p = x >= 0 ? C.c[i] + x : C.c[i] + x * (100 - V) / V;
      if (p > 0 && Math.abs(p - C.c[i]) <= C.c[i] / 2) o[i] = p;
    }
    out[key] = o;
  }
  return out;
});

X2('ics', { pane: true, p: { len: 55, ma: 24 }, b: { len: [10, 300], ma: [2, 100] }, plots: [['ics', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, B = arr(n), Ls = arr(n), Us = arr(n), w = arr(n), i;
  for (i = 0; i < n; i++) {
    var o = C.o[i], h = C.h[i], l = C.l[i], c = C.c[i];
    B[i] = Math.abs(o - c); Ls[i] = c >= o ? o - l : c - l; Us[i] = c >= o ? h - c : h - o;
  }
  var mB = L.sma(B, q.len), sB = L.stdev(B, q.len), mL = L.sma(Ls, q.len), sL = L.stdev(Ls, q.len), mU = L.sma(Us, q.len), sU = L.stdev(Us, q.len);
  for (i = 0; i < n; i++) {
    if (!ok(mB[i]) || !ok(sB[i]) || !ok(mL[i]) || !ok(sL[i]) || !ok(mU[i]) || !ok(sU[i])) continue;
    var bt = mB[i] - sB[i] / 2, bT = mB[i] + sB[i] / 2, lt = mL[i] - sL[i] / 2, lT = mL[i] + sL[i] / 2, ut = mU[i] - sU[i] / 2, uT = mU[i] + sU[i] / 2;
    var O = C.o[i], Cc = C.c[i], b = B[i], ls = Ls[i], us = Us[i], s = 0;
    if (Cc === O) s += us >= ls ? 64 : -64;
    else s += (Cc > O ? 1 : -1) * (b <= bt ? 80 : (b <= bT ? 96 : 112));
    s += (Cc >= O ? -4 : 4) * (ls === 0 ? 3 : (ls > 0 && ls < lt ? 2 : (ls > lt && ls <= lT ? 1 : 0)));
    s += (Cc >= O ? 1 : -1) * (us > 0 && us <= ut ? 4 : (us > ut && us <= uT ? 8 : (us > uT ? 12 : 0)));
    w[i] = s;
  }
  return { ics: L.sma(L.sma(w, q.ma), q.ma) };
});

X2('bbbal', { pane: true, p: { ema: 20, ma: 30 }, b: { ema: [2, 200], ma: [1, 200] }, plots: [['bbb', 'line', '#38bdf8']], levels: [0],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'Buy' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'Sell' }] }, function (C, q, L) {
  var n = C.c.length, bu = arr(n), be = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 1; i < n; i++) { var pw = B21.power(C.o[i], C.h[i], C.l[i], C.c[i], C.c[i - 1]); bu[i] = pw[0]; be[i] = pw[1]; }
  var bbb = L.sma(L.map2(L.ema(bu, q.ema), L.ema(be, q.ema), function (a, b) { return a - b; }), q.ma);
  for (i = 2; i < n; i++) {
    if (B21.up(bbb, i) && !B21.up(bbb, i - 1) && ok(bbb[i - 2]) && bbb[i] < 0) buy[i] = 1;
    if (B21.dn(bbb, i) && !B21.dn(bbb, i - 1) && ok(bbb[i - 2]) && bbb[i] > 0) sell[i] = 1;
  }
  return { bbb: bbb, buy: buy, sell: sell };
});

X2('trsv', { pane: true, p: { mult: 1.5 }, b: { mult: [1, 10, 1] }, plots: [['v', 'hist', '#a78bfa']], shapes: [{ key: 'spike', below: true, color: '#facc15', text: 'V' }] }, function (C, q, L) {
  var n = C.c.length, tr = L.tr(C.h, C.l, C.c), v = arr(n), sp = arr(n), i;
  for (i = 0; i < n; i++) if (tr[i] > 0 && ok(C.v[i])) v[i] = C.v[i] / tr[i];
  for (i = 1; i < n; i++) if (ok(v[i]) && v[i - 1] > 0 && v[i] > q.mult * v[i - 1]) sp[i] = 1;
  return { v: v, spike: sp };
});

X2('landry220', { p: { ema: 20 }, b: { ema: [2, 200] }, plots: [['e', 'line', '#facc15']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'Buy' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'Sell' }, { key: 'ex', below: false, color: '#94a3b8', text: 'X' }] }, function (C, q, L) {
  var n = C.c.length, e = L.ema(C.c, q.ema), buy = arr(n), sell = arr(n), ex = arr(n), pos = 0, H = C.h, Lo = C.l;
  for (var i = 2; i < n; i++) {
    if (!ok(e[i]) || !ok(e[i - 1]) || !ok(e[i - 2])) continue;
    if (pos === 1) { if (Lo[i] <= e[i]) { ex[i] = 1; pos = 0; } continue; }
    if (pos === -1) { if (H[i] >= e[i]) { ex[i] = 1; pos = 0; } continue; }
    if (Lo[i - 1] > e[i - 1] && Lo[i - 2] > e[i - 2] && H[i] > Math.max(H[i - 1], H[i - 2])) { buy[i] = 1; pos = 1; }
    else if (H[i - 1] < e[i - 1] && H[i - 2] < e[i - 2] && Lo[i] < Math.min(Lo[i - 1], Lo[i - 2])) { sell[i] = 1; pos = -1; }
  }
  return { e: e, buy: buy, sell: sell, ex: ex };
});

X2('brkrange', { pane: true, p: { brklb: 4 }, b: { brklb: [2, 100] }, plots: [['v', 'hist', '#38bdf8']], shapes: [{ key: 'brk', below: true, color: '#34d399', text: 'B' }] }, function (C, q, L) {
  var n = C.c.length, k = q.brklb, hh = L.back(L.highest(C.h, k), 1), v = arr(n), brk = arr(n), last = -1;
  for (var i = 0; i < n; i++) {
    if (!ok(hh[i])) continue;
    var ev = C.h[i] > hh[i], bs = last >= 0 ? i - 1 - last : -1;
    v[i] = ev && bs >= k ? bs : 0;
    if (v[i] > 0) brk[i] = 1;
    if (ev) last = i;
  }
  return { v: v, brk: brk };
});

X2('tfssys', { p: { len: 50, tfsvol: 7, fast: 25, slow: 200 }, b: { len: [2, 300], tfsvol: [1, 100], fast: [2, 200], slow: [3, 400] }, plots: [['tether', 'line', '#facc15']],
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'Buy' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'Exit' }] }, function (C, q, L) {
  var n = C.c.length, hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), t = arr(n), sv = arr(n), buy = arr(n), sell = arr(n), i;
  for (i = 0; i < n; i++) { if (ok(hh[i]) && ok(ll[i])) t[i] = (hh[i] + ll[i]) / 2; sv[i] = C.c[i] > C.o[i] ? C.v[i] : C.c[i] < C.o[i] ? -C.v[i] : 0; }
  var vo = L.sma(sv, q.tfsvol), mbo = L.map2(L.sma(C.c, q.fast), L.sma(C.c, q.slow), function (a, b) { return a - b; });
  for (i = 1; i < n; i++) {
    if (!ok(t[i]) || !ok(t[i - 1])) continue;
    var cu = C.c[i] > t[i] && C.c[i - 1] <= t[i - 1], cd = C.c[i] < t[i] && C.c[i - 1] >= t[i - 1];
    if (cu && vo[i] > 0 && ok(mbo[i]) && ok(mbo[i - 1]) && mbo[i] > mbo[i - 1]) buy[i] = 1;
    if (cd) sell[i] = 1;
  }
  return { tether: t, buy: buy, sell: sell };
});

X2('cringdev', { pane: true, p: { len: 40 }, b: { len: [2, 250] }, plots: [['osc', 'line', '#38bdf8']], levels: [-100, 0, 100], range: [-105, 105] }, function (C, q, L) {
  var n = C.c.length, pd = L.map2(C.c, L.ema(C.c, q.len), function (a, b) { return a - b; }), hi = L.highest(pd, 2 * q.len), lo = L.lowest(pd, 2 * q.len), o = arr(n);
  for (var i = 0; i < n; i++) if (i >= 2 * q.len - 1 && ok(pd[i - 2 * q.len + 1]) && ok(pd[i]) && hi[i] > lo[i]) o[i] = (pd[i] - lo[i]) * 200 / (hi[i] - lo[i]) - 100;
  return { osc: o };
});

X2('hadiff', { pane: true, p: { ma: 3 }, b: { ma: [1, 50] }, plots: [['d', 'hist', '#38bdf8'], ['s', 'line', '#facc15']], levels: [0] }, function (C, q, L) {
  var n = C.c.length, d = arr(n), ho = N, hc = N;
  for (var i = 0; i < n; i++) {
    var c4 = (C.o[i] + C.h[i] + C.l[i] + C.c[i]) / 4;
    ho = i === 0 ? (C.o[0] + C.c[0]) / 2 : (ho + hc) / 2; hc = c4;
    d[i] = hc - ho;
  }
  return { d: d, s: L.sma(d, q.ma) };
});

X2('ie2', { p: { len: 15 }, b: { len: [3, 300] }, plots: [['ie', 'line', '#a78bfa']] }, function (C, q, L) {
  var lr = L.linreg(C.c, q.len, 0), lr1 = L.linreg(C.c, q.len, 1), ma = L.sma(C.c, q.len), n = C.c.length, o = arr(n);
  for (var i = 0; i < n; i++) if (ok(lr[i]) && ok(lr1[i]) && ok(ma[i])) o[i] = (ma[i] + (lr[i] - lr1[i]) + lr[i]) / 2;
  return { ie: o };
});

X2('armsvama', { p: { len: 20, inc: 0.67, vamavol: 50 }, b: { len: [2, 200], inc: [0.05, 5, 1], vamavol: [5, 500] }, plots: [['vama', 'line', '#fb923c']] }, function (C, q, L) {
  var n = C.c.length, av = L.sma(C.v, q.vamavol), o = arr(n), N0 = q.len;
  for (var i = 0; i < n; i++) {
    if (!ok(av[i])) continue;
    var inc = q.inc * av[i], cum = 0, s = 0, done = false;
    for (var j = i; j >= 0 && j > i - 500; j--) {
      var w = inc > 0 ? C.v[j] / inc : 1;
      if (!(w >= 0)) break;
      if (cum + w >= N0) { s += C.c[j] * (N0 - cum); done = true; break; }
      cum += w; s += C.c[j] * w;
    }
    if (done) o[i] = s / N0;
  }
  return { vama: o };
});
