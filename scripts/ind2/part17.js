/* batch 17: levels and market structure; each written from its author's published method (no code copied) */
var B17 = {
  /* UTC period keys: D day, W week (Monday start), M month, Q quarter, Y year */
  key: function (t, per) {
    if (per === 'D') return Math.floor(t / 86400);
    if (per === 'W') return Math.floor((Math.floor(t / 86400) + 3) / 7);
    var d = new Date(t * 1000), y = d.getUTCFullYear(), m = d.getUTCMonth();
    return per === 'M' ? y * 12 + m : per === 'Q' ? y * 4 + Math.floor(m / 3) : y;
  },
  /* the automatic pivot period of TradingView: <=15m day, other intraday week, daily month, longer year */
  auto: function (t) { var s = L.barSec(t); return s < 86400 ? (s <= 900 ? 'D' : 'W') : s < 7 * 86400 ? 'M' : 'Y'; },
  /* open, high, low and close of the previous completed period, on every bar of the running one */
  prev: function (C, per) {
    var n = C.c.length, o = { o: arr(n), h: arr(n), l: arr(n), c: arr(n) }, cur = null, O = N, H = N, Lo = N, Cl = N, po = N, ph = N, pl = N, pc = N;
    for (var i = 0; i < n; i++) {
      var k = B17.key(C.t[i], per);
      if (k !== cur) { if (cur !== null) { po = O; ph = H; pl = Lo; pc = Cl; } cur = k; O = C.o[i]; H = C.h[i]; Lo = C.l[i]; }
      else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
      Cl = C.c[i]; o.o[i] = po; o.h[i] = ph; o.l[i] = pl; o.c[i] = pc;
    }
    return o;
  },
  phl: function (C, per) {
    var p = B17.prev(C, per), n = C.c.length, m = arr(n);
    for (var i = 0; i < n; i++) if (ok(p.h[i])) m[i] = (p.h[i] + p.l[i]) / 2;
    return { h: p.h, l: p.l, m: m };
  },
  /* TradingView-style pivots: strictly beyond the left bars, at least as extreme as the right bars */
  pvH: function (x, j, a, b) { if (j < a || j + b >= x.length) return false; for (var k = 1; k <= a; k++) if (!(x[j] > x[j - k])) return false; for (k = 1; k <= b; k++) if (!(x[j] >= x[j + k])) return false; return true; },
  pvL: function (x, j, a, b) { if (j < a || j + b >= x.length) return false; for (var k = 1; k <= a; k++) if (!(x[j] < x[j - k])) return false; for (k = 1; k <= b; k++) if (!(x[j] <= x[j + k])) return false; return true; },
  /* pivots confirmed at each bar (len bars after the pivot): high first, then low */
  pivs: function (C, len) {
    var n = C.c.length, ev = new Array(n);
    for (var i = 0; i < n; i++) {
      var j = i - len, e = null;
      if (j >= len) {
        if (B17.pvH(C.h, j, len, len)) (e = e || []).push({ t: 1, j: j, v: C.h[j] });
        if (B17.pvL(C.l, j, len, len)) (e = e || []).push({ t: -1, j: j, v: C.l[j] });
      }
      ev[i] = e;
    }
    return ev;
  },
  /* alternating swing list: a pivot of the same kind as the last one replaces it only when more extreme */
  zz: function (C, len, cb) {
    var ev = B17.pivs(C, len), z = [], n = C.c.length;
    for (var i = 0; i < n; i++) {
      var ch = false;
      if (ev[i]) for (var k = 0; k < ev[i].length; k++) {
        var p = ev[i][k], ls = z[z.length - 1];
        if (ls && ls.t === p.t) { if (p.t > 0 ? p.v > ls.v : p.v < ls.v) { z[z.length - 1] = p; ch = true; } }
        else { z.push(p); ch = true; }
      }
      cb(i, z, ch);
    }
  },
  /* sloped lines are drawn only while they stay within a third and three times the close */
  g: function (x, c) { return ok(x) && x >= c / 3 && x <= 3 * c ? x : N; },
  /* New York offset from UTC in seconds (US daylight time: second Sunday of March 07:00 UTC to first Sunday of November 06:00 UTC) */
  dst: {},
  ny: function (t) {
    var y = new Date(t * 1000).getUTCFullYear(), r = B17.dst[y];
    if (!r) {
      var m = new Date(Date.UTC(y, 2, 1)).getUTCDay(), v = new Date(Date.UTC(y, 10, 1)).getUTCDay();
      r = B17.dst[y] = [Date.UTC(y, 2, 1 + (7 - m) % 7 + 7, 7) / 1000, Date.UTC(y, 10, 1 + (7 - v) % 7, 6) / 1000];
    }
    return t >= r[0] && t < r[1] ? -14400 : -18000;
  },
  /* high and low of time windows of the (local) day: running inside the window, then held until the next one starts */
  sess: function (C, shift, Z) {
    var n = C.c.length, o = [], i, z;
    for (z = 0; z < Z.length; z++) o.push({ h: arr(n), l: arr(n), d: null, H: N, Lo: N });
    if (L.barSec(C.t) > 3600) return o;
    for (i = 0; i < n; i++) {
      var s = C.t[i] + (shift ? shift(C.t[i]) : 0), day = Math.floor(s / 86400), tod = s - day * 86400;
      for (z = 0; z < Z.length; z++) {
        var S = o[z];
        if (tod >= Z[z][0] * 3600 && tod < Z[z][1] * 3600) {
          if (S.d !== day) { S.d = day; S.H = C.h[i]; S.Lo = C.l[i]; }
          else { if (C.h[i] > S.H) S.H = C.h[i]; if (C.l[i] < S.Lo) S.Lo = C.l[i]; }
        }
        S.h[i] = S.H; S.l[i] = S.Lo;
      }
    }
    return o;
  },
  /* the latest zone of each side that is still in the list: [d > 0 top, bottom, d < 0 top, bottom] */
  last: function (Z, o, i, k1, k2, k3, k4) {
    var b = null, s = null;
    for (var k = Z.length - 1; k >= 0 && (!b || !s); k--) { if (Z[k].d > 0) { if (!b) b = Z[k]; } else if (!s) s = Z[k]; }
    if (b) { o[k1][i] = b.top; o[k2][i] = b.bot; }
    if (s) { o[k3][i] = s.top; o[k4][i] = s.bot; }
  },
  zo: function (n) { return { bt: arr(n), bb: arr(n), st: arr(n), sb: arr(n), bu: arr(n), be: arr(n) }; },
  /* volume at price of a set of bars: each bar's volume spread evenly over its range; POC = middle of the fullest row */
  poc: function (C, idx, rows) {
    var lo = Infinity, hi = -Infinity, T = 0, k, b;
    for (k = 0; k < idx.length; k++) { var i = idx[k]; if (C.l[i] < lo) lo = C.l[i]; if (C.h[i] > hi) hi = C.h[i]; T += C.v[i]; }
    if (!(T > 0)) return N;
    if (hi === lo) return lo;
    var bs = (hi - lo) / rows, vol = new Array(rows);
    for (b = 0; b < rows; b++) vol[b] = 0;
    for (k = 0; k < idx.length; k++) {
      var j = idx[k], h = C.h[j], l = C.l[j], v = C.v[j];
      if (h === l) { vol[Math.min(rows - 1, Math.floor((l - lo) / bs))] += v; continue; }
      var b0 = Math.min(rows - 1, Math.floor((l - lo) / bs)), b1 = Math.min(rows - 1, Math.floor((h - lo) / bs));
      for (b = b0; b <= b1; b++) { var ov = Math.min(h, lo + (b + 1) * bs) - Math.max(l, lo + b * bs); if (ov > 0) vol[b] += v * ov / (h - l); }
    }
    var best = 0; for (b = 1; b < rows; b++) if (vol[b] > vol[best]) best = b;
    return lo + (best + 0.5) * bs;
  }
};

var B17C = { r: '#ff5a4d', g: '#34d399', a: '#f59e0b', b: '#38bdf8', p: '#c084fc', y: '#facc15', o: '#fb923c' };

/* ---------- period levels ---------- */
X2('pmhl', { p: {}, breaks: true, plots: [['h', 'step', B17C.r], ['m', 'step', 'rgba(245,158,11,.7)'], ['l', 'step', B17C.g]] }, function (C) { return B17.phl(C, 'M'); });
X2('pqhl', { p: {}, breaks: true, plots: [['h', 'step', B17C.o], ['m', 'step', 'rgba(250,204,21,.7)'], ['l', 'step', B17C.b]] }, function (C) { return B17.phl(C, 'Q'); });
X2('pyhl', { p: {}, breaks: true, plots: [['h', 'step', B17C.p], ['m', 'step', 'rgba(192,132,252,.6)'], ['l', 'step', '#2dd4bf']] }, function (C) { return B17.phl(C, 'Y'); });

X2('monr', { p: {}, breaks: true, plots: [['h', 'step', B17C.r], ['m', 'step', 'rgba(245,158,11,.7)'], ['l', 'step', B17C.g]] }, function (C) {
  var n = C.c.length, h = arr(n), l = arr(n), m = arr(n), cw = null, MH = N, ML = N;
  for (var i = 0; i < n; i++) {
    var d = Math.floor(C.t[i] / 86400), wk = Math.floor((d + 3) / 7);
    if (wk !== cw) { cw = wk; MH = N; ML = N; }
    if ((d + 3) % 7 === 0) { MH = ok(MH) ? Math.max(MH, C.h[i]) : C.h[i]; ML = ok(ML) ? Math.min(ML, C.l[i]) : C.l[i]; }
    else if (ok(MH)) { h[i] = MH; l[i] = ML; m[i] = (MH + ML) / 2; }
  }
  return { h: h, l: l, m: m };
});

X2('cpr', { p: {}, breaks: true, plots: [['tc', 'step', B17C.b], ['p', 'step', B17C.a], ['bc', 'step', B17C.b]] }, function (C) {
  var P = B17.prev(C, B17.auto(C.t)), n = C.c.length, tc = arr(n), p = arr(n), bc = arr(n);
  for (var i = 0; i < n; i++) {
    if (!ok(P.h[i])) continue;
    var pv = (P.h[i] + P.l[i] + P.c[i]) / 3, b = (P.h[i] + P.l[i]) / 2, t = 2 * pv - b;
    p[i] = pv; tc[i] = Math.max(t, b); bc[i] = Math.min(t, b);
  }
  return { tc: tc, p: p, bc: bc };
});

X2('gann9', { p: { gdeg: 90 }, b: { gdeg: [15, 360] }, breaks: true, plots: [['u3', 'step', 'rgba(255,90,77,.45)'], ['u2', 'step', 'rgba(255,90,77,.7)'], ['u1', 'step', B17C.r], ['a', 'step', B17C.a], ['d1', 'step', B17C.g], ['d2', 'step', 'rgba(52,211,153,.7)'], ['d3', 'step', 'rgba(52,211,153,.45)']] }, function (C, q) {
  var P = B17.prev(C, B17.auto(C.t)), n = C.c.length, o = { a: arr(n), u1: arr(n), u2: arr(n), u3: arr(n), d1: arr(n), d2: arr(n), d3: arr(n) }, st = q.gdeg / 180;
  for (var i = 0; i < n; i++) {
    var A = P.c[i]; if (!(A > 0)) continue;
    var sc = 1; while (A * sc < 100) sc *= 10;              /* small prices: shift the decimal point, as Gann traders do */
    var s = Math.sqrt(A * sc); o.a[i] = A;
    for (var k = 1; k <= 3; k++) { var u = s + k * st, d = s - k * st; o['u' + k][i] = u * u / sc; if (d > 0) o['d' + k][i] = d * d / sc; }
  }
  return o;
});

X2('adrlv', { p: { len: 14 }, b: { len: [1, 100] }, breaks: true, plots: [['up', 'step', B17C.r], ['oh', 'step', 'rgba(255,90,77,.5)'], ['ol', 'step', 'rgba(52,211,153,.5)'], ['dn', 'step', B17C.g]] }, function (C, q) {
  var n = C.c.length, o = { up: arr(n), dn: arr(n), oh: arr(n), ol: arr(n) }, rg = [], cd = null, O = N, H = N, Lo = N, adr = N;
  for (var i = 0; i < n; i++) {
    var d = Math.floor(C.t[i] / 86400);
    if (d !== cd) {
      if (cd !== null) { rg.push(H - Lo); if (rg.length >= q.len) { var s = 0; for (var k = rg.length - q.len; k < rg.length; k++) s += rg[k]; adr = s / q.len; } }
      cd = d; O = C.o[i]; H = C.h[i]; Lo = C.l[i];
    } else { if (C.h[i] > H) H = C.h[i]; if (C.l[i] < Lo) Lo = C.l[i]; }
    if (ok(adr)) { o.up[i] = Lo + adr; o.dn[i] = H - adr; o.oh[i] = O + adr / 2; o.ol[i] = O - adr / 2; }
  }
  return o;
});

X2('round', { p: { rdiv: 4 }, b: { rdiv: [1, 20] }, breaks: true, plots: [['u2', 'step', 'rgba(255,90,77,.5)'], ['u1', 'step', B17C.r], ['d1', 'step', B17C.g], ['d2', 'step', 'rgba(52,211,153,.5)']] }, function (C, q) {
  var n = C.c.length, o = { u1: arr(n), u2: arr(n), d1: arr(n), d2: arr(n) };
  for (var i = 0; i < n; i++) {
    var c = C.c[i]; if (!(c > 0)) continue;
    var st = Math.pow(10, Math.floor(Math.log10(c))) / q.rdiv, b = Math.floor(c / st) * st;
    o.d1[i] = b; o.u1[i] = b + st; o.u2[i] = b + 2 * st; if (b - st > 0) o.d2[i] = b - st;
  }
  return o;
});

/* ---------- sessions (intraday charts, 1 hour or shorter) ---------- */
X2('sess', { p: {}, sparse: true, breaks: true, plots: [['ah', 'step', B17C.p], ['al', 'step', 'rgba(192,132,252,.6)'], ['lh', 'step', B17C.b], ['ll', 'step', 'rgba(56,189,248,.6)'], ['nh', 'step', B17C.o], ['nl', 'step', 'rgba(251,146,60,.6)']] }, function (C) {
  var s = B17.sess(C, null, [[0, 9], [7, 16], [13, 22]]);
  return { ah: s[0].h, al: s[0].l, lh: s[1].h, ll: s[1].l, nh: s[2].h, nl: s[2].l };
});
X2('killz', { p: {}, sparse: true, breaks: true, plots: [['ah', 'step', B17C.p], ['al', 'step', 'rgba(192,132,252,.6)'], ['lh', 'step', B17C.b], ['ll', 'step', 'rgba(56,189,248,.6)'], ['nh', 'step', B17C.o], ['nl', 'step', 'rgba(251,146,60,.6)']] }, function (C) {
  var s = B17.sess(C, B17.ny, [[20, 24], [2, 5], [7, 10]]);
  return { ah: s[0].h, al: s[0].l, lh: s[1].h, ll: s[1].l, nh: s[2].h, nl: s[2].l };
});
X2('nymo', { p: {}, sparse: true, breaks: true, plots: [['mo', 'step', B17C.y], ['o830', 'step', B17C.b]] }, function (C) {
  var n = C.c.length, mo = arr(n), o8 = arr(n), cd = null, M = N, E = N;
  if (L.barSec(C.t) > 3600) return { mo: mo, o830: o8 };
  for (var i = 0; i < n; i++) {
    var s = C.t[i] + B17.ny(C.t[i]), day = Math.floor(s / 86400), tod = s - day * 86400;
    if (day !== cd) { M = cd === null ? N : C.o[i]; E = N; cd = day; }
    if (ok(M) && !ok(E) && tod >= 30600) E = C.o[i];
    mo[i] = M; o8[i] = E;
  }
  return { mo: mo, o830: o8 };
});
X2('ibal', { p: { len: 60 }, b: { len: [5, 720] }, sparse: true, breaks: true, plots: [['u2', 'step', 'rgba(52,211,153,.45)'], ['u1', 'step', 'rgba(52,211,153,.7)'], ['ibh', 'step', B17C.g], ['ibm', 'step', B17C.a], ['ibl', 'step', B17C.r], ['d1', 'step', 'rgba(255,90,77,.7)'], ['d2', 'step', 'rgba(255,90,77,.45)']] }, function (C, q) {
  var n = C.c.length, o = { ibh: arr(n), ibl: arr(n), ibm: arr(n), u1: arr(n), u2: arr(n), d1: arr(n), d2: arr(n) }, cd = null, H = N, Lo = N;
  for (var i = 0; i < n; i++) {
    var day = Math.floor(C.t[i] / 86400), off = C.t[i] - day * 86400;
    if (day !== cd) { cd = day; H = N; Lo = N; }
    if (off < q.len * 60) { H = ok(H) ? Math.max(H, C.h[i]) : C.h[i]; Lo = ok(Lo) ? Math.min(Lo, C.l[i]) : C.l[i]; }
    else if (ok(H)) {
      var R = H - Lo; o.ibh[i] = H; o.ibl[i] = Lo; o.ibm[i] = (H + Lo) / 2;
      o.u1[i] = H + 0.5 * R; o.u2[i] = H + R; o.d1[i] = Lo - 0.5 * R; o.d2[i] = Lo - R;
    }
  }
  return o;
});

/* ---------- swing structure ---------- */
X2('lwswing', { p: {}, breaks: true, plots: [['lth', 'step', B17C.r], ['ith', 'step', 'rgba(255,90,77,.6)'], ['itl', 'step', 'rgba(52,211,153,.6)'], ['ltl', 'step', B17C.g]] }, function (C) {
  var n = C.c.length, o = { ith: arr(n), itl: arr(n), lth: arr(n), ltl: arr(n) }, sh = [], sl = [], ih = [], il = [], IH = N, IL = N, LH = N, LL = N;
  function mid(a, hi) { var x = a[a.length - 3], y = a[a.length - 2], z = a[a.length - 1]; return hi ? y > x && y > z : y < x && y < z; }
  for (var i = 2; i < n; i++) {
    var j = i - 1;
    if (C.h[j] > C.h[j - 1] && C.h[j] > C.h[i]) { sh.push(C.h[j]); if (sh.length >= 3 && mid(sh, true)) { IH = sh[sh.length - 2]; ih.push(IH); if (ih.length >= 3 && mid(ih, true)) LH = ih[ih.length - 2]; } }
    if (C.l[j] < C.l[j - 1] && C.l[j] < C.l[i]) { sl.push(C.l[j]); if (sl.length >= 3 && mid(sl, false)) { IL = sl[sl.length - 2]; il.push(IL); if (il.length >= 3 && mid(il, false)) LL = il[il.length - 2]; } }
    o.ith[i] = IH; o.itl[i] = IL; o.lth[i] = LH; o.ltl[i] = LL;
  }
  return o;
});

X2('pdz', { p: { len: 10 }, b: { len: [2, 50] }, breaks: true, plots: [['top', 'step', B17C.r], ['eq', 'step', B17C.a], ['bot', 'step', B17C.g]] }, function (C, q) {
  var n = C.c.length, ev = B17.pivs(C, q.len), o = { top: arr(n), eq: arr(n), bot: arr(n) }, T = N, B = N;
  for (var i = 0; i < n; i++) {
    if (ev[i]) ev[i].forEach(function (p) { if (p.t > 0) T = p.v; else B = p.v; });
    if (ok(T) && C.h[i] > T) T = C.h[i];
    if (ok(B) && C.l[i] < B) B = C.l[i];
    if (ok(T) && ok(B)) { o.top[i] = T; o.bot[i] = B; o.eq[i] = (T + B) / 2; }
  }
  return o;
});

X2('aavwap', { p: { len: 20 }, b: { len: [2, 100] }, breaks: true, plots: [['hi', 'line', B17C.r], ['lo', 'line', B17C.g]] }, function (C, q) {
  var n = C.c.length, ev = B17.pivs(C, q.len), hi = arr(n), lo = arr(n), PV = new Array(n), V = new Array(n), sp = 0, sv = 0, aH = -1, aL = -1, i;
  for (i = 0; i < n; i++) { sp += (C.h[i] + C.l[i] + C.c[i]) / 3 * C.v[i]; sv += C.v[i]; PV[i] = sp; V[i] = sv; }
  function vw(a, i) { var v = V[i] - (a ? V[a - 1] : 0); return v > 0 ? (PV[i] - (a ? PV[a - 1] : 0)) / v : N; }
  for (i = 0; i < n; i++) {
    if (ev[i]) ev[i].forEach(function (p) { if (p.t > 0) aH = p.j; else aL = p.j; });
    if (aH >= 0) hi[i] = vw(aH, i);
    if (aL >= 0) lo[i] = vw(aL, i);
  }
  return { hi: hi, lo: lo };
});

X2('tdst', { p: {}, breaks: true, plots: [['res', 'step', B17C.r], ['sup', 'step', B17C.g]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'B' }, { key: 'sell', below: false, color: B17C.r, text: 'S' }] }, function (C) {
  var n = C.c.length, c = C.c, res = arr(n), sup = arr(n), bu = arr(n), se = arr(n), bc = 0, sc = 0, R = N, S = N, k;
  for (var i = 5; i < n; i++) {
    if (ok(R) && c[i] > R && c[i - 1] <= R) bu[i] = 1;
    if (ok(S) && c[i] < S && c[i - 1] >= S) se[i] = 1;
    if (bc === 0) { if (c[i] < c[i - 4] && c[i - 1] > c[i - 5]) bc = 1; } else if (c[i] < c[i - 4]) bc++; else bc = 0;
    if (sc === 0) { if (c[i] > c[i - 4] && c[i - 1] < c[i - 5]) sc = 1; } else if (c[i] > c[i - 4]) sc++; else sc = 0;
    if (bc === 9) { R = -Infinity; for (k = i - 8; k <= i; k++) R = Math.max(R, C.h[k], c[k - 1]); bc = 0; }
    if (sc === 9) { S = Infinity; for (k = i - 8; k <= i; k++) S = Math.min(S, C.l[k], c[k - 1]); sc = 0; }
    res[i] = R; sup[i] = S;
  }
  return { res: res, sup: sup, buy: bu, sell: se };
});

X2('srch', { p: { n: 10, chw: 5, loopb: 290 }, b: { n: [2, 50], chw: [1, 8], loopb: [50, 1000] }, sparse: true, breaks: true,
  plots: [['z1t', 'step', 'rgba(250,204,21,.9)'], ['z1b', 'step', 'rgba(250,204,21,.9)'], ['z2t', 'step', 'rgba(56,189,248,.8)'], ['z2b', 'step', 'rgba(56,189,248,.8)'], ['z3t', 'step', 'rgba(192,132,252,.7)'], ['z3b', 'step', 'rgba(192,132,252,.7)'], ['z4t', 'step', 'rgba(156,163,175,.7)'], ['z4b', 'step', 'rgba(156,163,175,.7)']],
  shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'B' }, { key: 'sell', below: false, color: B17C.r, text: 'S' }] }, function (C, q) {
  var n = C.c.length, ev = B17.pivs(C, q.n), o = { buy: arr(n), sell: arr(n) }, pv = [], Z = [], i, x, y, k;
  for (k = 1; k <= 4; k++) { o['z' + k + 't'] = arr(n); o['z' + k + 'b'] = arr(n); }
  for (i = 0; i < n; i++) {
    if (i > 0) for (k = 0; k < Z.length; k++) { if (C.c[i - 1] <= Z[k].t && C.c[i] > Z[k].t) o.buy[i] = 1; if (C.c[i - 1] >= Z[k].b && C.c[i] < Z[k].b) o.sell[i] = 1; }
    if (ev[i]) {
      ev[i].forEach(function (p) { pv.push(p); });
      pv = pv.filter(function (p) { return i - p.j <= q.loopb; });
      var hh = -Infinity, ll = Infinity;
      for (k = Math.max(0, i - 299); k <= i; k++) { if (C.h[k] > hh) hh = C.h[k]; if (C.l[k] < ll) ll = C.l[k]; }
      var cw = (hh - ll) * q.chw / 100, P = pv.slice().reverse(), S = [];
      for (x = 0; x < P.length; x++) {
        var hi = P[x].v, lo = P[x].v, s = 0;
        for (y = 0; y < P.length; y++) {
          var cp = P[y].v, wd = cp <= hi ? hi - cp : cp - lo;
          if (wd <= cw) { if (cp <= hi) lo = Math.min(lo, cp); else hi = Math.max(hi, cp); s += 20; }
        }
        for (y = 0; y <= q.loopb && i - y >= 0; y++) { k = i - y; if ((C.h[k] <= hi && C.h[k] >= lo) || (C.l[k] <= hi && C.l[k] >= lo)) s++; }
        S.push({ t: hi, b: lo, s: s });
      }
      var st = S.map(function (z) { return z.s; });
      Z = [];
      for (var r = 0; r < 4; r++) {
        var best = -1, bi = -1;
        for (y = 0; y < S.length; y++) if (st[y] > best && st[y] >= 20) { best = st[y]; bi = y; }
        if (bi < 0) break;
        var Zs = S[bi]; Z.push({ t: Zs.t, b: Zs.b });
        for (y = 0; y < S.length; y++) if ((S[y].t <= Zs.t && S[y].t >= Zs.b) || (S[y].b <= Zs.t && S[y].b >= Zs.b)) st[y] = -1;
      }
    }
    for (k = 0; k < Z.length; k++) { o['z' + (k + 1) + 't'][i] = Z[k].t; o['z' + (k + 1) + 'b'][i] = Z[k].b; }
  }
  return o;
});

/* ---------- ICT / smart-money zones (approximations of discretionary concepts, from confirmed data only) ---------- */
X2('ifvg', { p: { len: 100 }, b: { len: [5, 1000] }, sparse: true, breaks: true, plots: [['bt', 'step', 'rgba(52,211,153,.9)'], ['bb', 'step', 'rgba(52,211,153,.6)'], ['st', 'step', 'rgba(255,90,77,.9)'], ['sb', 'step', 'rgba(255,90,77,.6)']],
  shapes: [{ key: 'bu', below: true, color: B17C.g, text: 'IF' }, { key: 'be', below: false, color: B17C.r, text: 'IF' }] }, function (C, q) {
  var n = C.c.length, c = C.c, o = B17.zo(n), cand = [], act = [], k;
  for (var i = 0; i < n; i++) {
    act = act.filter(function (z) { return !(z.d > 0 ? c[i] < z.bot : c[i] > z.top); });
    var keep = [];
    for (k = 0; k < cand.length; k++) {
      var z = cand[k]; if (i - z.i0 > q.len) continue;
      if (z.d > 0 && c[i] < z.bot) { act.push({ d: -1, top: z.top, bot: z.bot }); o.be[i] = 1; }
      else if (z.d < 0 && c[i] > z.top) { act.push({ d: 1, top: z.top, bot: z.bot }); o.bu[i] = 1; }
      else keep.push(z);
    }
    cand = keep;
    if (i >= 2) {
      if (C.l[i] > C.h[i - 2]) cand.push({ d: 1, top: C.l[i], bot: C.h[i - 2], i0: i });
      else if (C.h[i] < C.l[i - 2]) cand.push({ d: -1, top: C.l[i - 2], bot: C.h[i], i0: i });
    }
    if (act.length > 100) act = act.slice(-100);
    B17.last(act, o, i, 'bt', 'bb', 'st', 'sb');
  }
  return o;
});

X2('bpr', { p: { len: 20 }, b: { len: [2, 200] }, sparse: true, breaks: true, plots: [['bt', 'step', 'rgba(52,211,153,.9)'], ['bb', 'step', 'rgba(52,211,153,.6)'], ['st', 'step', 'rgba(255,90,77,.9)'], ['sb', 'step', 'rgba(255,90,77,.6)']],
  shapes: [{ key: 'bu', below: true, color: B17C.g, text: 'BPR' }, { key: 'be', below: false, color: B17C.r, text: 'BPR' }] }, function (C, q) {
  var n = C.c.length, c = C.c, o = B17.zo(n), fv = [], act = [];
  for (var i = 0; i < n; i++) {
    act = act.filter(function (z) { return !(z.d > 0 ? c[i] < z.bot : c[i] > z.top); });
    fv = fv.filter(function (f) { return i - f.i0 <= q.len; });
    var F = null;
    if (i >= 2) {
      if (C.l[i] > C.h[i - 2]) F = { d: 1, top: C.l[i], bot: C.h[i - 2], i0: i, u: false };
      else if (C.h[i] < C.l[i - 2]) F = { d: -1, top: C.l[i - 2], bot: C.h[i], i0: i, u: false };
    }
    if (F) {
      for (var k = fv.length - 1; k >= 0; k--) {
        var G = fv[k]; if (G.d !== -F.d || G.u) continue;
        var t = Math.min(F.top, G.top), b = Math.max(F.bot, G.bot);
        if (t > b) { act.push({ d: F.d, top: t, bot: b }); G.u = true; F.u = true; if (F.d > 0) o.bu[i] = 1; else o.be[i] = 1; }
        break;
      }
      fv.push(F);
    }
    if (act.length > 100) act = act.slice(-100);
    B17.last(act, o, i, 'bt', 'bb', 'st', 'sb');
  }
  return o;
});

X2('breaker', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, breaks: true, plots: [['bt', 'step', 'rgba(52,211,153,.9)'], ['bb', 'step', 'rgba(52,211,153,.6)'], ['st', 'step', 'rgba(255,90,77,.9)'], ['sb', 'step', 'rgba(255,90,77,.6)']],
  shapes: [{ key: 'bu', below: true, color: B17C.g, text: 'BB' }, { key: 'be', below: false, color: B17C.r, text: 'BB' }] }, function (C, q) {
  var n = C.c.length, c = C.c, ev = B17.pivs(C, q.len), o = B17.zo(n), SH = null, SL = null, obs = [], brk = [], z, k;
  for (var i = 0; i < n; i++) {
    if (ev[i]) ev[i].forEach(function (p) { if (p.t > 0) SH = { j: p.j, v: p.v, u: false }; else SL = { j: p.j, v: p.v, u: false }; });
    brk = brk.filter(function (b) { return !(b.d > 0 ? c[i] < b.bot : c[i] > b.top); });
    var keep = [];
    for (k = 0; k < obs.length; k++) {
      var b = obs[k];
      if (b.d > 0 && c[i] < b.bot) { brk.push({ d: -1, top: b.top, bot: b.bot }); o.be[i] = 1; }
      else if (b.d < 0 && c[i] > b.top) { brk.push({ d: 1, top: b.top, bot: b.bot }); o.bu[i] = 1; }
      else keep.push(b);
    }
    obs = keep;
    if (SH && !SH.u && c[i] > SH.v) {
      SH.u = true;
      for (z = i - 1; z >= Math.max(0, SH.j - q.len); z--) if (c[z] < C.o[z]) { obs.push({ d: 1, top: C.h[z], bot: C.l[z] }); break; }
    } else if (SL && !SL.u && c[i] < SL.v) {
      SL.u = true;
      for (z = i - 1; z >= Math.max(0, SL.j - q.len); z--) if (c[z] > C.o[z]) { obs.push({ d: -1, top: C.h[z], bot: C.l[z] }); break; }
    }
    if (obs.length > 100) obs = obs.slice(-100);
    if (brk.length > 100) brk = brk.slice(-100);
    B17.last(brk, o, i, 'bt', 'bb', 'st', 'sb');
  }
  return o;
});

X2('sdzone', { p: { mult: 1.5, basen: 3 }, b: { mult: [0.5, 5, 1], basen: [1, 6] }, sparse: true, breaks: true, plots: [['sd', 'step', 'rgba(255,90,77,.6)'], ['sp', 'step', 'rgba(255,90,77,.9)'], ['dp', 'step', 'rgba(52,211,153,.9)'], ['dd', 'step', 'rgba(52,211,153,.6)']],
  shapes: [{ key: 'dz', below: true, color: B17C.g, text: 'D' }, { key: 'sz', below: false, color: B17C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), o = { dp: arr(n), dd: arr(n), sp: arr(n), sd: arr(n), dz: arr(n), sz: arr(n) }, Z = [], k;
  for (var i = 0; i < n; i++) {
    Z = Z.filter(function (z) { return !(z.d > 0 ? c[i] < z.ds : c[i] > z.ds); });
    if (i >= 1 && ok(at[i - 1])) {
      var rg = C.h[i] - C.l[i];
      if (rg >= q.mult * at[i - 1] && Math.abs(c[i] - C.o[i]) >= 0.5 * rg && rg > 0) {
        var m = 0; while (m < q.basen && i - 1 - m >= 0) { var b = i - 1 - m; if (Math.abs(c[b] - C.o[b]) <= 0.5 * (C.h[b] - C.l[b])) m++; else break; }
        if (m >= 1) {
          var up = c[i] > C.o[i], P = up ? -Infinity : Infinity, D = up ? Infinity : -Infinity;
          for (k = i - m; k <= i - 1; k++) {
            if (up) { P = Math.max(P, C.o[k], c[k]); D = Math.min(D, C.l[k]); } else { P = Math.min(P, C.o[k], c[k]); D = Math.max(D, C.h[k]); }
          }
          if (up && c[i] > P) { Z.push({ d: 1, p: P, ds: D }); o.dz[i] = 1; }
          if (!up && c[i] < P) { Z.push({ d: -1, p: P, ds: D }); o.sz[i] = 1; }
        }
      }
    }
    if (Z.length > 100) Z = Z.slice(-100);
    for (k = Z.length - 1; k >= 0; k--) if (Z[k].d > 0) { o.dp[i] = Z[k].p; o.dd[i] = Z[k].ds; break; }
    for (k = Z.length - 1; k >= 0; k--) if (Z[k].d < 0) { o.sp[i] = Z[k].p; o.sd[i] = Z[k].ds; break; }
  }
  return o;
});

X2('npoc', { p: { rows: 24 }, sparse: true, breaks: true, plots: [['up', 'step', 'rgba(250,204,21,.9)'], ['dn', 'step', 'rgba(250,204,21,.6)']] }, function (C, q) {
  var n = C.c.length, per = L.barSec(C.t) < 86400 ? 'D' : 'M', up = arr(n), dn = arr(n), cur = null, idx = [], nk = [], k;
  for (var i = 0; i < n; i++) {
    var kk = B17.key(C.t[i], per);
    if (kk !== cur) { if (cur !== null) { var p = B17.poc(C, idx, q.rows); if (ok(p)) { nk.push(p); if (nk.length > 200) nk.shift(); } } cur = kk; idx = []; }
    idx.push(i);
    nk = nk.filter(function (x) { return !(C.l[i] <= x && x <= C.h[i]); });
    var a = Infinity, b = -Infinity;
    for (k = 0; k < nk.length; k++) { if (nk[k] > C.c[i] && nk[k] < a) a = nk[k]; if (nk[k] < C.c[i] && nk[k] > b) b = nk[k]; }
    if (a < Infinity) up[i] = a; if (b > -Infinity) dn[i] = b;
  }
  return { up: up, dn: dn };
});

/* ---------- chart patterns from the confirmed swing list ---------- */
X2('dbltop', { p: { len: 5, eqatr: 0.5 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, breaks: true, plots: [['nl', 'step', B17C.a]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'DB' }, { key: 'sell', below: false, color: B17C.r, text: 'DT' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), nl = arr(n), bu = arr(n), se = arr(n), P = null;
  B17.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 3 && ok(at[i])) {
        var a = z[z.length - 3], m = z[z.length - 2], b = z[z.length - 1];
        if (Math.abs(b.v - a.v) <= q.eqatr * at[i]) P = b.t > 0 ? { d: -1, nl: m.v, inv: Math.max(a.v, b.v) } : { d: 1, nl: m.v, inv: Math.min(a.v, b.v) };
      }
    }
    if (!P) return;
    if (P.d < 0) { if (c[i] < P.nl) { se[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] > P.inv) P = null; else nl[i] = P.nl; }
    else { if (c[i] > P.nl) { bu[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] < P.inv) P = null; else nl[i] = P.nl; }
  });
  return { nl: nl, buy: bu, sell: se };
});

X2('hns', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [['nl', 'line', B17C.a]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'iHS' }, { key: 'sell', below: false, color: B17C.r, text: 'HS' }] }, function (C, q) {
  var n = C.c.length, c = C.c, nl = arr(n), bu = arr(n), se = arr(n), P = null;
  B17.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 5) {
        var a = z[z.length - 5], b = z[z.length - 4], h = z[z.length - 3], d = z[z.length - 2], e = z[z.length - 1];
        if (e.t > 0 && h.v > a.v && h.v > e.v && Math.min(a.v, e.v) > Math.max(b.v, d.v) && Math.abs(a.v - e.v) <= 0.5 * (h.v - Math.max(b.v, d.v))) P = { d: -1, j2: b.j, v2: b.v, j4: d.j, v4: d.v, inv: h.v };
        if (e.t < 0 && h.v < a.v && h.v < e.v && Math.max(a.v, e.v) < Math.min(b.v, d.v) && Math.abs(a.v - e.v) <= 0.5 * (Math.min(b.v, d.v) - h.v)) P = { d: 1, j2: b.j, v2: b.v, j4: d.j, v4: d.v, inv: h.v };
      }
    }
    if (!P) return;
    var v = P.v4 + (P.v4 - P.v2) / (P.j4 - P.j2) * (i - P.j4);
    if (P.d < 0) { if (c[i] < v) { se[i] = 1; nl[i] = B17.g(v, c[i]); P = null; } else if (c[i] > P.inv) P = null; else nl[i] = B17.g(v, c[i]); }
    else { if (c[i] > v) { bu[i] = 1; nl[i] = B17.g(v, c[i]); P = null; } else if (c[i] < P.inv) P = null; else nl[i] = B17.g(v, c[i]); }
  });
  return { nl: nl, buy: bu, sell: se };
});

X2('tri', { p: { len: 5, eqatr: 0.5 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, plots: [['tu', 'line', B17C.r], ['tl', 'line', B17C.g]], shapes: [{ key: 'buy', below: true, color: B17C.g, text: 'B' }, { key: 'sell', below: false, color: B17C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), tu = arr(n), tl = arr(n), bu = arr(n), se = arr(n), P = null;
  B17.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 4 && ok(at[i])) {
        var w = z.slice(-4), H = w.filter(function (p) { return p.t > 0; }), Lw = w.filter(function (p) { return p.t < 0; }), tol = q.eqatr * at[i];
        var dh = H[1].v - H[0].v, dl = Lw[1].v - Lw[0].v, su = dh / (H[1].j - H[0].j), sl = dl / (Lw[1].j - Lw[0].j);
        var fH = Math.abs(dh) <= tol, fL = Math.abs(dl) <= tol, ty = 0;
        if (fH && dl > tol) ty = 1; else if (dh < -tol && fL) ty = 2; else if (dh < -tol && dl > tol) ty = 3;
        else if (dh > tol && dl > tol && sl > su) ty = 4; else if (dh < -tol && dl < -tol && sl > su) ty = 5; else if (fH && fL) ty = 6;
        if (ty) P = { hj: H[1].j, hv: H[1].v, su: su, lj: Lw[1].j, lv: Lw[1].v, sl: sl };
      }
    }
    if (!P) return;
    var u = P.hv + P.su * (i - P.hj), d = P.lv + P.sl * (i - P.lj);
    if (u <= d) { P = null; return; }
    if (c[i] > u) { bu[i] = 1; P = null; } else if (c[i] < d) { se[i] = 1; P = null; }
    tu[i] = B17.g(u, c[i]); tl[i] = B17.g(d, c[i]);
  });
  return { tu: tu, tl: tl, buy: bu, sell: se };
});

X2('harm', { p: { len: 5, htol: 0.1 }, b: { len: [2, 50], htol: [0.01, 0.3, 1] }, rp: 5, sparse: true, plots: [],
  shapes: [{ key: 'gb', below: true, color: B17C.g, text: 'Gartley' }, { key: 'gs', below: false, color: B17C.r, text: 'Gartley' }, { key: 'tb', below: true, color: B17C.g, text: 'Bat' }, { key: 'ts', below: false, color: B17C.r, text: 'Bat' }, { key: 'fb', below: true, color: B17C.g, text: 'Butterfly' }, { key: 'fs', below: false, color: B17C.r, text: 'Butterfly' }, { key: 'cb', below: true, color: B17C.g, text: 'Crab' }, { key: 'cs', below: false, color: B17C.r, text: 'Crab' }] }, function (C, q) {
  var n = C.c.length, o = { gb: arr(n), gs: arr(n), tb: arr(n), ts: arr(n), fb: arr(n), fs: arr(n), cb: arr(n), cs: arr(n) }, T = q.htol;
  function In(r, a, b) { return r >= a * (1 - T) && r <= b * (1 + T); }
  var PAT = [['g', 0.618, 0.618, 1.272, 1.618, 0.786, 0.786], ['t', 0.382, 0.5, 1.618, 2.618, 0.886, 0.886], ['f', 0.786, 0.786, 1.618, 2.24, 1.27, 1.618], ['c', 0.382, 0.618, 2.24, 3.618, 1.618, 1.618]];
  B17.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 5) return;
    var X = z[z.length - 5].v, A = z[z.length - 4].v, B = z[z.length - 3].v, Cc = z[z.length - 2].v, D = z[z.length - 1];
    var xa = Math.abs(A - X), ab = Math.abs(A - B), bc = Math.abs(Cc - B), cd = Math.abs(Cc - D.v), ad = Math.abs(A - D.v);
    if (!(xa > 0 && ab > 0 && bc > 0)) return;
    var rAB = ab / xa, rBC = bc / ab, rCD = cd / bc, rAD = ad / xa;
    for (var k = 0; k < PAT.length; k++) {
      var p = PAT[k];
      if (In(rAB, p[1], p[2]) && In(rBC, 0.382, 0.886) && In(rCD, p[3], p[4]) && In(rAD, p[5], p[6])) { o[p[0] + (D.t < 0 ? 'b' : 's')][D.j] = 1; break; }
    }
  });
  return o;
});
