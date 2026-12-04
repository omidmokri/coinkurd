/* batch 13: trend-following lines, trailing stops and trend-strength/regime measures; each written from its author's published method (no code copied) */
var B13 = {};
B13.flips = function (dir) {                  /* buy where dir turns +1 from -1, sell where it turns -1 from +1 */
  var n = dir.length, bu = arr(n), se = arr(n), p = 0;
  for (var i = 0; i < n; i++) {
    var d = dir[i]; if (!(d === 1 || d === -1)) continue;
    if (p === -1 && d === 1) bu[i] = 1; else if (p === 1 && d === -1) se[i] = 1;
    p = d;
  }
  return { buy: bu, sell: se };
};
B13.inr = function (v, c) { return ok(v) && v > 0 && v >= c / 3 && v <= c * 3 ? v : N; };   /* projected lines: keep them near price */
B13.igorad = function (c, smax0, smin0, adj) { /* igorad's channel-stop core: trend from a close beyond the previous bar's (ratcheted) channel */
  var n = c.length, dir = arr(n), line = arr(n), pmax = N, pmin = N, pbmax = N, pbmin = N, tr = 0;
  for (var i = 0; i < n; i++) {
    if (!ok(smax0[i]) || !ok(smin0[i])) continue;
    var smax = smax0[i], smin = smin0[i];
    if (ok(pmax)) { if (c[i] > pmax) tr = 1; else if (c[i] < pmin) tr = -1; else if (!tr) tr = c[i] >= (pmax + pmin) / 2 ? 1 : -1; }
    if (tr > 0 && ok(pmin) && smin < pmin) smin = pmin;
    if (tr < 0 && ok(pmax) && smax > pmax) smax = pmax;
    var b = adj(smax, smin), bmax = b[0], bmin = b[1];
    if (tr > 0 && ok(pbmin) && bmin < pbmin) bmin = pbmin;
    if (tr < 0 && ok(pbmax) && bmax > pbmax) bmax = pbmax;
    pmax = smax; pmin = smin; pbmax = bmax; pbmin = bmin;
    if (tr) { dir[i] = tr; line[i] = tr > 0 ? bmin : bmax; }
  }
  return { dir: dir, line: line };
};
B13.out = function (L, dir, line, extra) {    /* up/dn trail plus flip signals */
  var t = L.trail(dir, line), f = B13.flips(dir), o = { up: t.up, dn: t.dn, buy: f.buy, sell: f.sell };
  for (var k in extra || {}) o[k] = extra[k];
  return o;
};
B13.TR = [['up', 'line', '#34d399'], ['dn', 'line', '#ff5a4d']];
B13.BS = [{ key: 'buy', below: true, color: '#34d399', text: 'B' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'S' }];

/* ---------- trailing stops ---------- */
X2('kasedev', { p: { len: 30, fast: 10, slow: 21 }, b: { len: [5, 200] },
  plots: [['w', 'line', 'rgba(156,163,175,.8)'], ['d1', 'line', '#facc15'], ['d2', 'line', '#fb923c'], ['d3', 'line', '#ff5a4d']] }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, r2 = arr(n), i, k;
  for (i = 2; i < n; i++) r2[i] = Math.max(h[i], h[i - 1], c[i - 2]) - Math.min(l[i], l[i - 1], c[i - 2]);
  var av = L.sma(r2, q.len), sd = L.stdev(r2, q.len), fm = L.sma(c, q.fast), sm = L.sma(c, q.slow), K = [0, 1, 2.2, 3.6], o = [arr(n), arr(n), arr(n), arr(n)], pd = 0;
  for (i = 1; i < n; i++) {
    if (!ok(av[i]) || !ok(sd[i]) || !ok(fm[i]) || !ok(sm[i])) continue;
    var d = fm[i] > sm[i] ? 1 : -1;
    for (k = 0; k < 4; k++) {
      var w = av[i] + K[k] * sd[i], v = d > 0 ? Math.max(h[i], h[i - 1]) - w : Math.min(l[i], l[i - 1]) + w, pv = o[k][i - 1];
      if (d === pd && ok(pv)) v = d > 0 ? Math.max(v, pv) : Math.min(v, pv);
      o[k][i] = v;
    }
    pd = d;
  }
  return { w: o[0], d1: o[1], d2: o[2], d3: o[3] };
});

X2('vervatr', { sparse: true, p: { len: 5, mult: 3.5 }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, rg = arr(n), i;
  for (i = 0; i < n; i++) rg[i] = h[i] - l[i];
  var ar = L.sma(rg, q.len), df = arr(n);
  for (i = 1; i < n; i++) {
    if (!ok(ar[i])) continue;
    var hilo = Math.min(rg[i], 1.5 * ar[i]);
    var href = l[i] <= h[i - 1] ? h[i] - c[i - 1] : (h[i] - c[i - 1]) - 0.5 * (l[i] - h[i - 1]);
    var lref = h[i] >= l[i - 1] ? c[i - 1] - l[i] : (c[i - 1] - l[i]) - 0.5 * (l[i - 1] - h[i]);
    df[i] = Math.max(hilo, href, lref);
  }
  var am = L.rma(df, q.len), ts = arr(n), dir = arr(n), pv = N;
  for (i = 1; i < n; i++) {
    if (!ok(am[i])) continue;
    var loss = q.mult * am[i], v;
    if (!ok(pv)) v = c[i] - loss;
    else if (c[i] > pv && c[i - 1] > pv) v = Math.max(pv, c[i] - loss);
    else if (c[i] < pv && c[i - 1] < pv) v = Math.min(pv, c[i] + loss);
    else v = c[i] > pv ? c[i] - loss : c[i] + loss;
    ts[i] = v; dir[i] = c[i] > v ? 1 : -1; pv = v;
  }
  return B13.out(L, dir, ts);
});

X2('guppycbl', { sparse: true, p: { len: 10 }, b: { len: [3, 200] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, h = C.h, l = C.l, c = C.c, dir = arr(n), line = arr(n), d = 0, i, j;
  for (i = q.len - 1; i < n; i++) {
    var mh = i, ml = i;
    for (j = i - q.len + 1; j <= i; j++) { if (h[j] >= h[mh]) mh = j; if (l[j] <= l[ml]) ml = j; }
    var rl = l[mh], cl = 1, rh = h[ml], ch = 1, lo = Math.max(0, mh - 100), lo2 = Math.max(0, ml - 100);
    for (j = mh - 1; j >= lo && cl < 3; j--) if (l[j] < rl) { rl = l[j]; cl++; }
    for (j = ml - 1; j >= lo2 && ch < 3; j--) if (h[j] > rh) { rh = h[j]; ch++; }
    var cbL = cl === 3 ? rl : N, cbS = ch === 3 ? rh : N;
    if (ok(cbS) && c[i] > cbS) d = 1; else if (ok(cbL) && c[i] < cbL) d = -1;
    if (d) { dir[i] = d; line[i] = d > 0 ? cbL : cbS; }
  }
  return B13.out(L, dir, line);
});

X2('bbstop', { sparse: true, p: { len: 20, mult: 2, mrisk: 1 }, b: { mrisk: [0.5, 5, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var b = L.bb(C.c, q.len, q.mult), m = q.mrisk;
  var r = B13.igorad(C.c, b.up, b.lo, function (mx, mn) { var w = 0.5 * (m - 1) * (mx - mn); return [mx + w, mn - w]; });
  return B13.out(L, r.dir, r.line);
});

X2('pcstop', { sparse: true, p: { len: 9, pcrisk: 0.3 }, b: { pcrisk: [0, 0.49, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var hh = L.highest(C.h, q.len), ll = L.lowest(C.l, q.len), n = C.c.length, a = arr(n), b = arr(n), i;
  for (i = 0; i < n; i++) if (ok(hh[i]) && ok(ll[i])) { var d = (hh[i] - ll[i]) * q.pcrisk; a[i] = hh[i] - d; b[i] = ll[i] + d; }
  var r = B13.igorad(C.c, a, b, function (mx, mn) { return [mx, mn]; });
  return B13.out(L, r.dir, r.line);
});

X2('vcstop', { sparse: true, p: { len: 1, atr: 10, mult: 4 }, b: { len: [1, 200] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var ma = L.sma(C.c, q.len), at = L.atr(C.h, C.l, C.c, q.atr), n = C.c.length, a = arr(n), b = arr(n), i;
  for (i = 0; i < n; i++) if (ok(ma[i]) && ok(at[i])) { a[i] = ma[i] + q.mult * at[i]; b[i] = ma[i] - q.mult * at[i]; }
  var r = B13.igorad(C.c, a, b, function (mx, mn) { return [mx, mn]; });
  return B13.out(L, r.dir, r.line);
});

X2('bullbear', { sparse: true, p: { bbrise: 20, bbdrop: 20 }, b: { bbrise: [1, 90, 1], bbdrop: [1, 90, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, ru = q.bbrise / 100, dr = q.bbdrop / 100, dir = arr(n), line = arr(n), st = 0, hi = c[0], lo = c[0], pk = N, tg = N;
  for (var i = 0; i < n; i++) {
    var x = c[i];
    if (st === 0) {
      if (x > hi) hi = x; if (x < lo) lo = x;
      if (x >= lo * (1 + ru)) { st = 1; pk = x; } else if (x <= hi * (1 - dr)) { st = -1; tg = x; }
    } else if (st === 1) {
      if (x > pk) pk = x;
      if (x <= pk * (1 - dr)) { st = -1; tg = x; }
    } else {
      if (x < tg) tg = x;
      if (x >= tg * (1 + ru)) { st = 1; pk = x; }
    }
    if (st) { dir[i] = st; line[i] = st > 0 ? pk * (1 - dr) : tg * (1 + ru); }
  }
  return B13.out(L, dir, line);
});

/* ---------- price-only chart methods drawn on the time chart ---------- */
X2('renkotr', { sparse: true, p: { pct: 2 }, b: { pct: [0.1, 50, 1] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, bx = Math.log(1 + q.pct / 100), x0 = Math.log(C.c[0]), d = 0, top = N, bot = N, dir = arr(n), line = arr(n), E = 1e-9, k;
  for (var i = 0; i < n; i++) {
    var x = Math.log(C.c[i]);
    if (d === 0) {
      if (x >= x0 + bx) { k = Math.floor((x - x0) / bx + E); top = x0 + k * bx; bot = top - bx; d = 1; }
      else if (x <= x0 - bx) { k = Math.floor((x0 - x) / bx + E); bot = x0 - k * bx; top = bot + bx; d = -1; }
    } else if (d === 1) {
      if (x >= top + bx) { k = Math.floor((x - top) / bx + E); top += k * bx; bot = top - bx; }
      else if (x <= bot - bx) { k = Math.floor((bot - x) / bx + E); bot -= k * bx; top = bot + bx; d = -1; }
    } else {
      if (x <= bot - bx) { k = Math.floor((bot - x) / bx + E); bot -= k * bx; top = bot + bx; }
      else if (x >= top + bx) { k = Math.floor((x - top) / bx + E); top += k * bx; bot = top - bx; d = 1; }
    }
    if (d) { dir[i] = d; line[i] = Math.exp(d > 0 ? top : bot); }
  }
  return B13.out(L, dir, line);
});

X2('lbtrend', { sparse: true, p: { lbn: 3 }, b: { lbn: [1, 10] }, plots: B13.TR, shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, ln = [], dir = arr(n), line = arr(n), ref = c[0];
  for (var i = 1; i < n; i++) {
    var x = c[i];
    if (!ln.length) { if (x !== ref) ln.push({ o: ref, c: x }); }
    else {
      var a = ln[ln.length - 1], up = a.c > a.o, k0 = Math.max(0, ln.length - q.lbn), hi = -Infinity, lo = Infinity;
      for (var j = k0; j < ln.length; j++) { hi = Math.max(hi, ln[j].o, ln[j].c); lo = Math.min(lo, ln[j].o, ln[j].c); }
      if (up ? x > a.c : x < a.c) ln.push({ o: a.c, c: x });
      else if (up ? x < lo : x > hi) ln.push({ o: a.o, c: x });
      if (ln.length > 50) ln.shift();
    }
    if (!ln.length) continue;
    var b = ln[ln.length - 1], u = b.c > b.o, s = Math.max(0, ln.length - q.lbn), H = -Infinity, Lo = Infinity;
    for (j = s; j < ln.length; j++) { H = Math.max(H, ln[j].o, ln[j].c); Lo = Math.min(Lo, ln[j].o, ln[j].c); }
    dir[i] = u ? 1 : -1; line[i] = u ? Lo : H;
  }
  return B13.out(L, dir, line);
});

X2('kagitr', { sparse: true, p: { pct: 4 }, b: { pct: [0.2, 50, 1] }, plots: B13.TR.concat([['lv', 'dots', 'rgba(250,204,21,.8)']]), shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, r = q.pct / 100, st = c[0], up = 0, ext = N, yang = false, sh = N, wa = N, dir = arr(n), line = arr(n), lv = arr(n);
  for (var i = 0; i < n; i++) {
    var x = c[i];
    if (!up) { if (Math.abs(x - st) >= st * r && x !== st) { up = x > st ? 1 : -1; ext = x; yang = up > 0; } }
    else if (up > 0) {
      if (x > ext) { ext = x; if (!yang && ok(sh) && ext > sh) yang = true; }
      else if (x <= ext * (1 - r)) { sh = ext; up = -1; ext = x; if (yang && ok(wa) && x < wa) yang = false; }
    } else {
      if (x < ext) { ext = x; if (yang && ok(wa) && ext < wa) yang = false; }
      else if (x >= ext * (1 + r)) { wa = ext; up = 1; ext = x; if (!yang && ok(sh) && x > sh) yang = true; }
    }
    if (!up) continue;
    dir[i] = yang ? 1 : -1; line[i] = ext; lv[i] = yang ? wa : sh;
  }
  return B13.out(L, dir, line, { lv: lv });
});

X2('pnftr', { sparse: true, p: { pct: 1, pnfrev: 3 }, b: { pct: [0.1, 50, 1], pnfrev: [1, 10] }, plots: B13.TR,
  shapes: [{ key: 'buy', below: true, color: '#34d399', text: 'DT' }, { key: 'sell', below: false, color: '#ff5a4d', text: 'DB' }] }, function (C, q, L) {
  var n = C.c.length, bx = Math.log(1 + q.pct / 100), R = q.pnfrev, E = 1e-9, k0 = Math.round(Math.log(C.c[0]) / bx), col = 0, hi = 0, lo = 0, pxh = N, pol = N, fired = false;
  var dir = arr(n), line = arr(n), bu = arr(n), se = arr(n);
  for (var i = 0; i < n; i++) {
    var x = Math.log(C.c[i]) / bx, u = Math.floor(x + E), dn = Math.ceil(x - E);
    if (!col) {
      if (u >= k0 + 1) { col = 1; lo = k0; hi = u; } else if (dn <= k0 - 1) { col = -1; hi = k0; lo = dn; }
    } else if (col > 0) {
      if (u > hi) hi = u;
      else if (dn <= hi - R) { pxh = hi; col = -1; hi = hi - 1; lo = dn; fired = false; }
    } else {
      if (dn < lo) lo = dn;
      else if (u >= lo + R) { pol = lo; col = 1; lo = lo + 1; hi = u; fired = false; }
    }
    if (!col) continue;
    if (!fired && col > 0 && ok(pxh) && hi > pxh) { bu[i] = 1; fired = true; }
    if (!fired && col < 0 && ok(pol) && lo < pol) { se[i] = 1; fired = true; }
    dir[i] = col; line[i] = Math.exp((col > 0 ? hi - R : lo + R) * bx);
  }
  var t = L.trail(dir, line);
  return { up: t.up, dn: t.dn, buy: bu, sell: se };
});

/* ---------- trend strength and regime ---------- */
X2('trendq', { pane: true, p: { fast: 7, slow: 15, tqtrend: 4, tqnoise: 250, coeff: 2 }, b: { tqnoise: [10, 1000] }, plots: [['v', 'hist', '']], levels: [5, 2, 1, 0, -1, -2, -5] }, function (C, q, L) {
  var n = C.c.length, c = C.c, f = L.ema(c, q.fast), s = L.ema(c, q.slow), cpc = arr(n), pm = N, acc = 0, i;
  for (i = 0; i < n; i++) {
    if (!ok(f[i]) || !ok(s[i])) continue;
    var m = f[i] - s[i];
    if (!ok(pm)) acc = 0; else if ((m >= 0) !== (pm >= 0)) acc = 0; else acc += c[i] - c[i - 1];
    cpc[i] = acc; pm = m;
  }
  var tr = L.ema(cpc, q.tqtrend), d2 = arr(n), o = arr(n);
  for (i = 0; i < n; i++) if (ok(tr[i])) { var dt = cpc[i] - tr[i]; d2[i] = dt * dt; }
  var ns = L.sma(d2, q.tqnoise);
  for (i = 0; i < n; i++) if (ok(ns[i]) && ns[i] > 0) o[i] = tr[i] / (q.coeff * Math.sqrt(ns[i]));
  return { v: o };
});

X2('trendilo', { pane: true, p: { chgbars: 1, len: 50, offset: 0.85, sigma: 6, mult: 1 }, b: { len: [2, 500], chgbars: [1, 50] }, plots: [['v', 'line', '#38bdf8'], ['up', 'line', 'rgba(156,163,175,.7)'], ['lo', 'line', 'rgba(156,163,175,.7)']],
  levels: [0], shapes: [{ key: 'buy', below: true, color: '#34d399', text: '▲' }, { key: 'sell', below: false, color: '#ff5a4d', text: '▼' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, pc = arr(n), i;
  for (i = q.chgbars; i < n; i++) if (c[i] !== 0) pc[i] = (c[i] - c[i - q.chgbars]) / c[i] * 100;
  var av = L.alma(pc, q.len, q.offset, q.sigma), sq = arr(n), up = arr(n), lo = arr(n), dir = arr(n), bu = arr(n), se = arr(n), pd = null;
  for (i = 0; i < n; i++) if (ok(av[i])) sq[i] = av[i] * av[i];
  var ss = L.sum(sq, q.len);
  for (i = 0; i < n; i++) {
    if (!ok(ss[i])) continue;
    var r = q.mult * Math.sqrt(ss[i] / q.len), d = av[i] > r ? 1 : av[i] < -r ? -1 : 0;
    up[i] = r; lo[i] = -r;
    if (pd !== null && d !== pd) { if (d === 1) bu[i] = 1; else if (d === -1) se[i] = 1; }
    pd = d;
  }
  return { v: av, up: up, lo: lo, buy: bu, sell: se };
});

X2('wzones', { pane: true, p: {}, plots: [['v', 'hist', '']], levels: [0], range: [-1.2, 1.2] }, function (C, q, L) {
  var n = C.c.length, m = L.hl2(C.h, C.l), ao = L.map2(L.sma(m, 5), L.sma(m, 34), function (a, b) { return a - b; }), as = L.sma(ao, 5), o = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(as[i]) || !ok(as[i - 1])) continue;
    var ac = ao[i] - as[i], pa = ao[i - 1] - as[i - 1];
    o[i] = ao[i] > ao[i - 1] && ac > pa ? 1 : ao[i] < ao[i - 1] && ac < pa ? -1 : 0;
  }
  return { v: o };
});

X2('dmiosc', { pane: true, p: { len: 14 }, plots: [['v', 'hist', '']], levels: [0] }, function (C, q, L) {
  var d = L.adx(C.h, C.l, C.c, q.len, q.len);
  return { v: L.map2(d.pdi, d.mdi, function (a, b) { return a - b; }) };
});

X2('adxbo', { sparse: true, p: { len: 14, smooth: 14, pd: 20, rbadx: 18 }, b: { pd: [2, 300], rbadx: [5, 60] }, plots: [['top', 'line', '#38bdf8'], ['bot', 'line', '#38bdf8']], shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, c = C.c, a = L.adx(C.h, C.l, c, q.len, q.chgbarsooth).adx, hb = L.back(L.highest(C.h, q.pd), 1), lb = L.back(L.lowest(C.l, q.pd), 1);
  var top = arr(n), bot = arr(n), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) {
    if (!ok(a[i]) || !ok(hb[i])) continue;
    if (a[i] < q.rbadx) { top[i] = hb[i]; bot[i] = lb[i]; }
    if (!ok(a[i - 1]) || !(a[i - 1] < q.rbadx) || !ok(hb[i - 1])) continue;
    if (c[i] > hb[i] && c[i - 1] <= hb[i - 1]) bu[i] = 1;
    if (c[i] < lb[i] && c[i - 1] >= lb[i - 1]) se[i] = 1;
  }
  return { top: top, bot: bot, buy: bu, sell: se };
});

X2('ichiscore', { pane: true, p: { conv: 9, base: 26, span: 52, disp: 26 }, b: { disp: [1, 200] }, plots: [['v', 'hist', '']], levels: [3, 0, -3], range: [-5, 5] }, function (C, q, L) {
  var n = C.c.length, c = C.c, I = L.ichimoku(C.h, C.l, c, q.conv, q.base, q.span), D = q.disp - 1, o = arr(n);
  function sg(x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }
  for (var i = D; i < n; i++) {
    var A = I.spanA[i - D], B = I.spanB[i - D];
    if (!ok(A) || !ok(B) || !ok(I.conv[i]) || !ok(I.base[i]) || !ok(I.spanA[i]) || !ok(I.spanB[i])) continue;
    var s1 = c[i] > Math.max(A, B) ? 1 : c[i] < Math.min(A, B) ? -1 : 0;
    o[i] = s1 + sg(I.conv[i] - I.base[i]) + sg(c[i] - I.base[i]) + sg(c[i] - c[i - D]) + sg(I.spanA[i] - I.spanB[i]);
  }
  return { v: o };
});

X2('weinstein', { pane: true, p: { len: 150, slp: 10, wth: 1 }, b: { len: [10, 500], slp: [1, 100], wth: [0.05, 20, 1] }, plots: [['v', 'step', '#c084fc']], levels: [1, 2, 3, 4], range: [0.5, 4.5] }, function (C, q, L) {
  var n = C.c.length, c = C.c, ma = L.sma(c, q.len), o = arr(n), st = 0;
  for (var i = q.slp; i < n; i++) {
    if (!ok(ma[i]) || !ok(ma[i - q.slp]) || ma[i - q.slp] === 0) continue;
    var s = 100 * (ma[i] / ma[i - q.slp] - 1), up = s > q.wth, dn = s < -q.wth;
    if (up && c[i] > ma[i]) st = 2; else if (dn && c[i] < ma[i]) st = 4; else if (st === 2 || st === 3) st = 3; else st = 1;
    o[i] = st;
  }
  return { v: o };
});

X2('haco', { pane: true, p: { len: 34 }, b: { len: [2, 200] }, plots: [['v', 'step', '#38bdf8']], levels: [0], range: [-1.2, 1.2], shapes: B13.BS }, function (C, q, L) {
  var n = C.c.length, o = C.o, h = C.h, l = C.l, c = C.c, hO = arr(n), hC = arr(n), m4 = arr(n), i;
  for (i = 0; i < n; i++) m4[i] = (o[i] + h[i] + l[i] + c[i]) / 4;
  for (i = 0; i < n; i++) {
    hO[i] = i ? (m4[i - 1] + hO[i - 1]) / 2 : (o[0] + c[0]) / 2;
    hC[i] = (m4[i] + hO[i] + Math.max(h[i], hO[i]) + Math.min(l[i], hO[i])) / 4;
  }
  function zl(x) { var t1 = L.tema(x, q.len), t2 = L.tema(t1, q.len); return L.map2(t1, t2, function (a, b) { return 2 * a - b; }); }
  var zd = L.map2(zl(L.hl2(h, l)), zl(hC), function (a, b) { return a - b; });
  var ku = arr(n), kd = arr(n), au = arr(n), ad = arr(n), ut = arr(n), dt = arr(n), v = arr(n), st = 0;
  for (i = 1; i < n; i++) {
    if (!ok(zd[i])) continue;
    var k1u = hC[i] >= hO[i] || hC[i - 1] >= hO[i - 1], k1d = hC[i] < hO[i] || hC[i - 1] < hO[i - 1];
    ku[i] = k1u || zd[i] >= 0 ? 1 : 0; kd[i] = k1d || zd[i] < 0 ? 1 : 0;
    if (!ok(ku[i - 1])) continue;
    au[i] = ku[i] || (ku[i - 1] && c[i] >= o[i]) || c[i] >= c[i - 1] ? 1 : 0;
    ad[i] = kd[i] || (kd[i - 1] && c[i] < o[i]) || c[i] < c[i - 1] ? 1 : 0;
    if (!ok(au[i - 1])) continue;
    var k3u = Math.abs(c[i] - o[i]) < (h[i] - l[i]) * 0.35 && h[i] >= l[i - 1], k3d = Math.abs(c[i] - o[i]) < (h[i] - l[i]) * 0.35 && l[i] <= h[i - 1];
    ut[i] = au[i] || (au[i - 1] && k3u) ? 1 : 0; dt[i] = ad[i] || (ad[i - 1] && k3d) ? 1 : 0;
    if (!ok(ut[i - 1])) continue;
    if (!dt[i] && dt[i - 1] && ut[i]) st = 1; else if (!ut[i] && ut[i - 1] && dt[i]) st = -1;
    if (st) v[i] = st;
  }
  var f = B13.flips(v);
  return { v: v, buy: f.buy, sell: f.sell };
});

X2('tsmom', { pane: true, p: { len: 365, volcom: 60 }, b: { len: [5, 1000], volcom: [2, 500] }, plots: [['v', 'hist', '']], levels: [2, 1, 0, -1, -2], shapes: B13.BS }, function (C, q) {
  var n = C.c.length, c = C.c, a = 1 / (1 + q.volcom), s2 = N, o = arr(n), bu = arr(n), se = arr(n);
  for (var i = 1; i < n; i++) {
    if (!(c[i] > 0) || !(c[i - 1] > 0)) continue;
    var r = Math.log(c[i] / c[i - 1]);
    s2 = ok(s2) ? a * r * r + (1 - a) * s2 : r * r;
    if (i >= q.len && c[i - q.len] > 0 && s2 > 0) o[i] = Math.log(c[i] / c[i - q.len]) / (Math.sqrt(s2) * Math.sqrt(q.len));
    if (ok(o[i]) && ok(o[i - 1])) { if (o[i] > 0 && o[i - 1] <= 0) bu[i] = 1; else if (o[i] < 0 && o[i - 1] >= 0) se[i] = 1; }
  }
  return { v: o, buy: bu, sell: se };
});
