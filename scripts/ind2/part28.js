/* batch 28: chart patterns and market structure (Bulkowski, DeMark, Wyckoff, Elliott, Gann); each written from its author's published method (no code copied) */
var B28 = {
  C: { r: '#ff5a4d', g: '#34d399', a: '#f59e0b', b: '#38bdf8', p: '#c084fc', y: '#facc15' },
  /* pivot high at j: higher than the a bars before it, at least as high as the a bars after it (known at bar j + a) */
  pH: function (x, j, a) { if (j < a) return false; for (var k = 1; k <= a; k++) if (!(x[j] > x[j - k]) || !(x[j] >= x[j + k])) return false; return true; },
  pL: function (x, j, a) { if (j < a) return false; for (var k = 1; k <= a; k++) if (!(x[j] < x[j - k]) || !(x[j] <= x[j + k])) return false; return true; },
  /* alternating swing list from confirmed pivots (high checked before low on the same bar); a pivot of the same kind
     as the last swing replaces it only when more extreme. cb(i, z, changed) is called on every bar */
  zz: function (C, len, cb) {
    var n = C.c.length, z = [];
    for (var i = 0; i < n; i++) {
      var j = i - len, ch = false, e = [];
      if (j >= len) {
        if (B28.pH(C.h, j, len)) e.push({ t: 1, j: j, v: C.h[j] });
        if (B28.pL(C.l, j, len)) e.push({ t: -1, j: j, v: C.l[j] });
      }
      for (var k = 0; k < e.length; k++) {
        var p = e[k], ls = z[z.length - 1];
        if (ls && ls.t === p.t) { if (p.t > 0 ? p.v > ls.v : p.v < ls.v) { z[z.length - 1] = p; ch = true; } }
        else { z.push(p); ch = true; }
      }
      cb(i, z, ch);
    }
  },
  ln: function (a, b, i) { return b.v + (b.v - a.v) / (b.j - a.j) * (i - b.j); },
  /* sloped lines are drawn only within a third and three times the close */
  g: function (x, c) { return ok(x) && x >= c / 3 && x <= 3 * c ? x : N; },
  /* flags (pen = 0) and pennants (pen = 1): a pole of polatr ATR, then a lower high and a second pullback low */
  flag: function (C, q, L, pen) {
    var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), o = { up: arr(n), dn: arr(n), buy: arr(n), sell: arr(n) }, P = null;
    B28.zz(C, q.len, function (i, z, ch) {
      if (ch) {
        P = null;
        if (z.length >= 5 && ok(at[i])) {
          var A = z[z.length - 5], B = z[z.length - 4], Cc = z[z.length - 3], D = z[z.length - 2], E = z[z.length - 1], d = E.t < 0 ? 1 : -1, pole = d * (B.v - A.v);
          var su = (D.v - B.v) / (D.j - B.j), sl = (E.v - Cc.v) / (E.j - Cc.j);
          if (pole >= q.polatr * at[i] && B.j - A.j <= q.flagbars && i - B.j <= q.flagbars && d * (D.v - B.v) < 0 &&
              d * (B.v - Cc.v) <= 0.5 * pole && d * (B.v - E.v) <= 0.5 * pole && (pen ? d * sl > 0 : d * sl <= 0)) P = { d: d, B: B, D: D, E: E, su: su, sl: sl };
        }
      }
      if (!P) return;
      if (i - P.B.j > q.flagbars) { P = null; return; }
      var u = P.D.v + P.su * (i - P.D.j), w = P.E.v + P.sl * (i - P.E.j);
      if (P.d * (u - w) <= 0) { P = null; return; }
      if (P.d * (c[i] - w) < 0) { P = null; return; }
      o.up[i] = B28.g(P.d > 0 ? u : w, c[i]); o.dn[i] = B28.g(P.d > 0 ? w : u, c[i]);
      if (P.d * (c[i] - u) > 0) { o[P.d > 0 ? 'buy' : 'sell'][i] = 1; P = null; }
    });
    return o;
  }
};

/* ---------- Bulkowski chart patterns from the confirmed swing list ---------- */
X2('bflag', { p: { len: 2, polatr: 3, flagbars: 20 }, b: { len: [1, 20], polatr: [0.5, 20, 1], flagbars: [5, 100] }, sparse: true, plots: [['up', 'line', B28.C.r], ['dn', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'F' }, { key: 'sell', below: false, color: B28.C.r, text: 'F' }] }, function (C, q, L) { return B28.flag(C, q, L, 0); });
X2('pennant', { p: { len: 2, polatr: 3, flagbars: 20 }, b: { len: [1, 20], polatr: [0.5, 20, 1], flagbars: [5, 100] }, sparse: true, plots: [['up', 'line', B28.C.r], ['dn', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'P' }, { key: 'sell', below: false, color: B28.C.r, text: 'P' }] }, function (C, q, L) { return B28.flag(C, q, L, 1); });

X2('htflag', { p: { len: 3, htrise: 90, flagbars: 20 }, b: { len: [1, 20], htrise: [20, 500, 1], flagbars: [5, 100] }, sparse: true, breaks: true, plots: [['top', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'HTF' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, lo = L.lowest(C.l, 40), top = arr(n), bu = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) { var B = z[z.length - 1]; if (B.t > 0 && ok(lo[B.j]) && lo[B.j] > 0 && B.v >= lo[B.j] * (1 + q.htrise / 100)) P = B; }
    if (!P) return;
    if (i - P.j > q.flagbars || C.l[i] < P.v * 0.8) { P = null; return; }
    top[i] = P.v;
    if (c[i] > P.v) { bu[i] = 1; P = null; }
  });
  return { top: top, buy: bu };
});

X2('cuphandle', { p: { len: 5 }, b: { len: [2, 30] }, sparse: true, breaks: true, plots: [['rim', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'C&H' }, { key: 'sell', below: false, color: B28.C.r, text: 'C&H' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), rim = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 4 && ok(at[i])) {
        var A = z[z.length - 4], B = z[z.length - 3], R = z[z.length - 2], D = z[z.length - 1], d = D.t < 0 ? 1 : -1, dep = d * (A.v - B.v), w = R.j - A.j, f = (B.j - A.j) / w;
        if (dep >= 2 * at[i] && Math.abs(R.v - A.v) <= 0.2 * dep && f >= 0.25 && f <= 0.75 && d * (R.v - D.v) <= 0.5 * dep && D.j - R.j <= 0.5 * w) P = { d: d, r: R.v, j: R.j, w: w, inv: R.v - d * 0.5 * dep };
      }
    }
    if (!P) return;
    if (i - P.j > P.w || P.d * (c[i] - P.inv) < 0) { P = null; return; }
    rim[i] = P.r;
    if (P.d * (c[i] - P.r) > 0) { (P.d > 0 ? bu : se)[i] = 1; P = null; }
  });
  return { rim: rim, buy: bu, sell: se };
});

X2('roundpat', { p: { len: 60 }, b: { len: [20, 300] }, sparse: true, breaks: true, plots: [['rim', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'RB' }, { key: 'sell', below: false, color: B28.C.r, text: 'RT' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, W = q.len, m = (W - 1) / 2, at = L.atr(C.h, C.l, c, 14), rim = arr(n), bu = arr(n), se = arr(n), S2 = 0, S4 = 0, k, P = null;
  for (k = 0; k < W; k++) { var x0 = k - m; S2 += x0 * x0; S4 += x0 * x0 * x0 * x0; }
  for (var i = W - 1; i < n; i++) {
    if (ok(at[i])) {
      var Sy = 0, Sxy = 0, Sx2y = 0;
      for (k = 0; k < W; k++) { var x = k - m, y = c[i - W + 1 + k]; Sy += y; Sxy += x * y; Sx2y += x * x * y; }
      var qa = (W * Sx2y - S2 * Sy) / (W * S4 - S2 * S2), a0 = (Sy - qa * S2) / W, b1 = Sxy / S2, mean = Sy / W, st = 0, sr = 0;
      for (k = 0; k < W; k++) { var x2 = k - m, y2 = c[i - W + 1 + k], f = a0 + b1 * x2 + qa * x2 * x2; st += (y2 - mean) * (y2 - mean); sr += (y2 - f) * (y2 - f); }
      if (qa !== 0 && st > 0) {
        var xv = -b1 / (2 * qa);
        if (1 - sr / st >= 0.7 && Math.abs(xv) <= W / 4 && Math.abs(qa) * m * m >= 2 * at[i]) {
          var d0 = qa > 0 ? 1 : -1, R0 = a0 - b1 * m + qa * m * m;
          if (d0 * (c[i] - R0) <= 0) P = { d: d0, r: R0, x: a0 - b1 * b1 / (4 * qa), s: i };
        }
      }
    }
    if (!P) continue;
    if (i - P.s > W / 2 || P.d * (c[i] - P.x) < 0) { P = null; continue; }
    rim[i] = P.r;
    if (P.d * (c[i] - P.r) > 0) { (P.d > 0 ? bu : se)[i] = 1; P = null; }
  }
  return { rim: rim, buy: bu, sell: se };
});

X2('broadfm', { p: { len: 5, eqatr: 0.5 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, plots: [['tu', 'line', B28.C.r], ['tl', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'B' }, { key: 'sell', below: false, color: B28.C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), tu = arr(n), tl = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 4 && ok(at[i])) {
        var w = z.slice(-4), H = w.filter(function (p) { return p.t > 0; }), Lw = w.filter(function (p) { return p.t < 0; }), tol = q.eqatr * at[i];
        var dh = H[1].v - H[0].v, dl = Lw[1].v - Lw[0].v, su = dh / (H[1].j - H[0].j), sl = dl / (Lw[1].j - Lw[0].j), ty = 0;
        if (dh > tol && dl < -tol) ty = 1;
        else if (dh > tol && Math.abs(dl) <= tol) ty = 2;
        else if (Math.abs(dh) <= tol && dl < -tol) ty = 3;
        else if (dh > tol && dl > tol) ty = 4;
        else if (dh < -tol && dl < -tol) ty = 5;
        if (ty && su > sl) P = { H: H[1], su: su, Lw: Lw[1], sl: sl };
      }
    }
    if (!P) return;
    var u = P.H.v + P.su * (i - P.H.j), d = P.Lw.v + P.sl * (i - P.Lw.j);
    tu[i] = B28.g(u, c[i]); tl[i] = B28.g(d, c[i]);
    if (c[i] > u) { bu[i] = 1; P = null; } else if (c[i] < d) { se[i] = 1; P = null; }
  });
  return { tu: tu, tl: tl, buy: bu, sell: se };
});

X2('diamondpat', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [['tu', 'line', B28.C.r], ['tl', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'D' }, { key: 'sell', below: false, color: B28.C.r, text: 'D' }] }, function (C, q) {
  var n = C.c.length, c = C.c, tu = arr(n), tl = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 6) {
        var w = z.slice(-6), H = w.filter(function (p) { return p.t > 0; }), Lw = w.filter(function (p) { return p.t < 0; });
        if (H[1].v > H[0].v && H[1].v > H[2].v && Lw[1].v < Lw[0].v && Lw[1].v < Lw[2].v) P = { a: H[1], b: H[2], c: Lw[1], d: Lw[2] };
      }
    }
    if (!P) return;
    var u = B28.ln(P.a, P.b, i), d = B28.ln(P.c, P.d, i);
    if (u <= d) { P = null; return; }
    tu[i] = B28.g(u, c[i]); tl[i] = B28.g(d, c[i]);
    if (c[i] > u) { bu[i] = 1; P = null; } else if (c[i] < d) { se[i] = 1; P = null; }
  });
  return { tu: tu, tl: tl, buy: bu, sell: se };
});

X2('tripletb', { p: { len: 5, eqatr: 1 }, b: { len: [2, 50], eqatr: [0.05, 5, 1] }, sparse: true, breaks: true, plots: [['nl', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'TB' }, { key: 'sell', below: false, color: B28.C.r, text: 'TT' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, at = L.atr(C.h, C.l, c, 14), nl = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 5 && ok(at[i])) {
        var a = z[z.length - 5].v, b = z[z.length - 4].v, m = z[z.length - 3].v, e = z[z.length - 1].v, d2 = z[z.length - 2].v, tol = q.eqatr * at[i], d = z[z.length - 1].t > 0 ? -1 : 1;
        var hx = Math.max(a, m, e), hn = Math.min(a, m, e);
        if (d < 0 && hx - hn <= tol && hn - Math.max(b, d2) > tol) P = { d: -1, nl: Math.min(b, d2), inv: hx };
        if (d > 0 && hx - hn <= tol && Math.min(b, d2) - hx > tol) P = { d: 1, nl: Math.max(b, d2), inv: hn };
      }
    }
    if (!P) return;
    if (P.d < 0) { if (c[i] < P.nl) { se[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] > P.inv) P = null; else nl[i] = P.nl; }
    else { if (c[i] > P.nl) { bu[i] = 1; nl[i] = P.nl; P = null; } else if (c[i] < P.inv) P = null; else nl[i] = P.nl; }
  });
  return { nl: nl, buy: bu, sell: se };
});

X2('barrev', { p: { len: 5, bumpx: 2 }, b: { len: [2, 50], bumpx: [1, 10, 1] }, sparse: true, plots: [['tl', 'line', B28.C.r], ['bl', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'BARR' }, { key: 'sell', below: false, color: B28.C.r, text: 'BARR' }] }, function (C, q) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, tl = arr(n), bl = arr(n), bu = arr(n), se = arr(n), T = null, Bt = null;
  function mk(a, b, i, up) {
    var P = { a: a, b: b, lead: -Infinity, bump: -Infinity }, k;
    for (k = a.j; k <= b.j; k++) { var e = up ? h[k] - B28.ln(a, b, k) : B28.ln(a, b, k) - l[k]; if (e > P.lead) P.lead = e; }
    for (k = b.j + 1; k < i; k++) { var e2 = up ? h[k] - B28.ln(a, b, k) : B28.ln(a, b, k) - l[k]; if (e2 > P.bump) P.bump = e2; }
    return P;
  }
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch && z.length >= 3) {
      var s = z[z.length - 1], p = z[z.length - 3];
      if (s.t < 0 && !(T && T.bump >= q.bumpx * T.lead)) T = s.v > p.v ? mk(p, s, i, true) : null;
      if (s.t > 0 && !(Bt && Bt.bump >= q.bumpx * Bt.lead)) Bt = s.v < p.v ? mk(p, s, i, false) : null;
    }
    if (T) {
      var v = B28.ln(T.a, T.b, i);
      if (h[i] - v > T.bump) T.bump = h[i] - v;
      tl[i] = B28.g(v, c[i]);
      if (c[i] < v) { if (T.lead > 0 && T.bump >= q.bumpx * T.lead) se[i] = 1; T = null; }
    }
    if (Bt) {
      var w = B28.ln(Bt.a, Bt.b, i);
      if (w - l[i] > Bt.bump) Bt.bump = w - l[i];
      bl[i] = B28.g(w, c[i]);
      if (c[i] > w) { if (Bt.lead > 0 && Bt.bump >= q.bumpx * Bt.lead) bu[i] = 1; Bt = null; }
    }
  });
  return { tl: tl, bl: bl, buy: bu, sell: se };
});

X2('trvalley', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, breaks: true, plots: [['lv', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: '3V' }, { key: 'sell', below: false, color: B28.C.r, text: '3P' }] }, function (C, q) {
  var n = C.c.length, c = C.c, lv = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch) {
      P = null;
      if (z.length >= 6) {
        var w = z.slice(-6), d = w[5].t < 0 ? 1 : -1;
        var v1 = w[1].v, p1 = w[2].v, v2 = w[3].v, p2 = w[4].v, v3 = w[5].v, x = w[0].v;
        if (d > 0 && v2 > v1 && v3 > v2 && x > Math.max(p1, p2)) P = { d: 1, lv: Math.max(p1, p2), inv: v3 };
        if (d < 0 && v2 < v1 && v3 < v2 && x < Math.min(p1, p2)) P = { d: -1, lv: Math.min(p1, p2), inv: v3 };
      }
    }
    if (!P) return;
    if (P.d * (c[i] - P.inv) < 0) { P = null; return; }
    lv[i] = P.lv;
    if (P.d * (c[i] - P.lv) > 0) { (P.d > 0 ? bu : se)[i] = 1; P = null; }
  });
  return { lv: lv, buy: bu, sell: se };
});

X2('wolfewave', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [['epa', 'line', B28.C.p]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'W5' }, { key: 'sell', below: false, color: B28.C.r, text: 'W5' }] }, function (C, q) {
  var n = C.c.length, c = C.c, epa = arr(n), bu = arr(n), se = arr(n), P = null;
  B28.zz(C, q.len, function (i, z, ch) {
    if (ch && z.length >= 5) {
      var w = z.slice(-5), d = w[4].t < 0 ? 1 : -1, p1 = w[0], p2 = w[1], p3 = w[2], p4 = w[3], p5 = w[4];
      var s13 = (p3.v - p1.v) / (p3.j - p1.j), s24 = (p4.v - p2.v) / (p4.j - p2.j);
      if (d * (p2.v - p1.v) > 0 && d * (p3.v - p1.v) < 0 && d * (p4.v - p2.v) < 0 && d * (p4.v - p1.v) > 0 &&
          d * (p5.v - B28.ln(p1, p3, p5.j)) < 0 && d * (s24 - s13) < 0) { P = { d: d, a: p1, b: p4, s: p5.v }; (d > 0 ? bu : se)[i] = 1; }
    }
    if (!P) return;
    var e = B28.ln(P.a, P.b, i);
    epa[i] = B28.g(e, c[i]);
    if (P.d > 0 ? (C.h[i] >= e || C.l[i] < P.s) : (C.l[i] <= e || C.h[i] > P.s)) P = null;
  });
  return { epa: epa, buy: bu, sell: se };
});

X2('threedrive', { p: { len: 5, htol: 0.1 }, b: { len: [2, 50], htol: [0.01, 0.3, 1] }, sparse: true, plots: [], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: '3D' }, { key: 'sell', below: false, color: B28.C.r, text: '3D' }] }, function (C, q) {
  var n = C.c.length, bu = arr(n), se = arr(n), T = q.htol;
  function In(r, a, b) { return r >= a * (1 - T) && r <= b * (1 + T); }
  B28.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 6) return;
    var w = z.slice(-6), X = w[0].v, D1 = w[1].v, C1 = w[2].v, D2 = w[3].v, C2 = w[4].v, D3 = w[5].v;
    var a = Math.abs(X - D1), b = Math.abs(C1 - D1), e = Math.abs(C1 - D2), f = Math.abs(C2 - D2), g = Math.abs(C2 - D3);
    if (!(a > 0 && b > 0 && e > 0 && f > 0)) return;
    if (In(b / a, 0.618, 0.786) && In(e / b, 1.272, 1.618) && In(f / e, 0.618, 0.786) && In(g / f, 1.272, 1.618)) (w[5].t < 0 ? bu : se)[i] = 1;
  });
  return { buy: bu, sell: se };
});

X2('abcdpat', { p: { len: 5, htol: 0.1 }, b: { len: [2, 50], htol: [0.01, 0.3, 1] }, sparse: true, plots: [], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'ABCD' }, { key: 'sell', below: false, color: B28.C.r, text: 'ABCD' }] }, function (C, q) {
  var n = C.c.length, bu = arr(n), se = arr(n), T = q.htol;
  B28.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 4) return;
    var w = z.slice(-4), ab = Math.abs(w[0].v - w[1].v), bc = Math.abs(w[1].v - w[2].v), cd = Math.abs(w[2].v - w[3].v);
    if (!(ab > 0 && bc > 0)) return;
    var r1 = bc / ab, r2 = cd / bc;
    if (r1 >= 0.382 * (1 - T) && r1 <= 0.886 * (1 + T) && r2 >= 1.13 * (1 - T) && r2 <= 2.618 * (1 + T) && Math.abs(cd - ab) <= T * ab) (w[3].t < 0 ? bu : se)[i] = 1;
  });
  return { buy: bu, sell: se };
});

/* ---------- Elliott-style swing measures ---------- */
X2('ewimpulse', { p: { len: 5 }, b: { len: [2, 50] }, sparse: true, plots: [], shapes: [{ key: 'bot', below: true, color: B28.C.g, text: '5' }, { key: 'top', below: false, color: B28.C.r, text: '5' }] }, function (C, q) {
  var n = C.c.length, top = arr(n), bot = arr(n);
  B28.zz(C, q.len, function (i, z, ch) {
    if (!ch || z.length < 6) return;
    var w = z.slice(-6), d = w[5].t > 0 ? 1 : -1, p = w.map(function (x) { return d * x.v; });
    var w1 = p[1] - p[0], w3 = p[3] - p[2], w5 = p[5] - p[4];
    if (p[2] > p[0] && p[3] > p[1] && p[4] > p[1] && p[5] > p[3] && !(w3 < w1 && w3 < w5)) (d > 0 ? top : bot)[i] = 1;
  });
  return { top: top, bot: bot };
});

X2('swingratio', { p: { len: 5 }, b: { len: [2, 50] }, pane: true, levels: [0.382, 0.618, 1, 1.618], plots: [['r', 'step', B28.C.a], ['live', 'line', B28.C.b]] }, function (C, q) {
  var n = C.c.length, c = C.c, r = arr(n), lv = arr(n), R = N;
  B28.zz(C, q.len, function (i, z, ch) {
    var k = z.length;
    if (ch && k >= 3) { var a = Math.abs(z[k - 2].v - z[k - 3].v); R = a > 0 ? Math.abs(z[k - 1].v - z[k - 2].v) / a : N; }
    r[i] = R;
    if (k >= 2) { var b = Math.abs(z[k - 1].v - z[k - 2].v); if (b > 0) lv[i] = Math.abs(c[i] - z[k - 1].v) / b; }
  });
  return { r: r, live: lv };
});

/* ---------- DeMark ---------- */
X2('tdcombo', { p: {}, sparse: true, plots: [], shapes: [{ key: 'c13b', below: true, color: B28.C.g, text: '13' }, { key: 'c13s', below: false, color: B28.C.r, text: '13' }] }, function (C) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, b13 = arr(n), s13 = arr(n), bs = 0, ss = 0, B = null, S = null, k;
  function stepB(k) {
    if (k < 2) return;
    if (c[k] <= l[k - 2] && l[k] < l[k - 1] && c[k] < c[k - 1] && (!B.cnt || c[k] < B.lc)) { B.cnt++; B.lc = c[k]; if (B.cnt === 13) { b13[k] = 1; B = null; } }
  }
  function stepS(k) {
    if (k < 2) return;
    if (c[k] >= h[k - 2] && h[k] > h[k - 1] && c[k] > c[k - 1] && (!S.cnt || c[k] > S.lc)) { S.cnt++; S.lc = c[k]; if (S.cnt === 13) { s13[k] = 1; S = null; } }
  }
  for (var i = 4; i < n; i++) {
    bs = c[i] < c[i - 4] ? bs + 1 : 0;
    ss = c[i] > c[i - 4] ? ss + 1 : 0;
    if (bs === 9) { S = null; B = { cnt: 0, lc: N }; for (k = i - 8; k <= i && B; k++) stepB(k); }
    else if (B) stepB(i);
    if (ss === 9) { B = null; S = { cnt: 0, lc: N }; for (k = i - 8; k <= i && S; k++) stepS(k); }
    else if (S) stepS(i);
  }
  return { c13b: b13, c13s: s13 };
});

X2('tdlines', { p: { tdlvl: 3 }, b: { tdlvl: [1, 10] }, sparse: true, plots: [['sup', 'line', B28.C.r], ['dem', 'line', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'TD' }, { key: 'sell', below: false, color: B28.C.r, text: 'TD' }] }, function (C, q) {
  var n = C.c.length, o = C.o, h = C.h, l = C.l, c = C.c, N1 = q.tdlvl, sup = arr(n), dem = arr(n), bu = arr(n), se = arr(n), PH = [], PL = [], S = null, D = null, k;
  for (var i = 0; i < n; i++) {
    var j = i - N1;
    if (j >= N1) {
      var isH = true, isL = true;
      for (k = 1; k <= N1; k++) { if (!(h[j] > h[j - k] && h[j] > h[j + k])) isH = false; if (!(l[j] < l[j - k] && l[j] < l[j + k])) isL = false; }
      if (isH) { var pH = { j: j, v: h[j] }; S = null; for (k = PH.length - 1; k >= 0; k--) if (PH[k].v > pH.v) { S = { a: PH[k], b: pH }; break; } PH.push(pH); if (PH.length > 300) PH.shift(); }
      if (isL) { var pL = { j: j, v: l[j] }; D = null; for (k = PL.length - 1; k >= 0; k--) if (PL[k].v < pL.v) { D = { a: PL[k], b: pL }; break; } PL.push(pL); if (PL.length > 300) PL.shift(); }
    }
    if (i < 2) continue;
    if (S) {
      var v = B28.ln(S.a, S.b, i);
      sup[i] = B28.g(v, c[i]);
      if (c[i] > v && (c[i - 1] < c[i - 2] || o[i] > v || 2 * c[i - 1] - Math.min(l[i - 1], c[i - 2]) > v)) { bu[i] = 1; S = null; }
    }
    if (D) {
      var w = B28.ln(D.a, D.b, i);
      dem[i] = B28.g(w, c[i]);
      if (c[i] < w && (c[i - 1] > c[i - 2] || o[i] < w || 2 * c[i - 1] - Math.max(h[i - 1], c[i - 2]) < w)) { se[i] = 1; D = null; }
    }
  }
  return { sup: sup, dem: dem, buy: bu, sell: se };
});

X2('tddiff', { p: {}, sparse: true, plots: [], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'Df' }, { key: 'sell', below: false, color: B28.C.r, text: 'Df' }] }, function (C) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, bu = arr(n), se = arr(n);
  function bp(i) { return c[i] - Math.min(l[i], c[i - 1]); }
  function sp(i) { return Math.max(h[i], c[i - 1]) - c[i]; }
  for (var i = 3; i < n; i++) {
    if (c[i] < c[i - 1] && c[i - 1] < c[i - 2] && bp(i) > bp(i - 1) && sp(i) < sp(i - 1)) bu[i] = 1;
    if (c[i] > c[i - 1] && c[i - 1] > c[i - 2] && sp(i) > sp(i - 1) && bp(i) < bp(i - 1)) se[i] = 1;
  }
  return { buy: bu, sell: se };
});

X2('tdma1', { p: {}, sparse: true, plots: [['lo', 'line', B28.C.g], ['hi', 'line', B28.C.r]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'B' }, { key: 'sell', below: false, color: B28.C.r, text: 'S' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, ml = L.sma(l, 5), mh = L.sma(h, 5), lo = arr(n), hi = arr(n), bu = arr(n), se = arr(n), tu = -99, td = -99;
  for (var i = 12; i < n; i++) {
    var mx = -Infinity, mn = Infinity;
    for (var k = i - 12; k < i; k++) { if (l[k] > mx) mx = l[k]; if (h[k] < mn) mn = h[k]; }
    if (l[i] > mx) tu = i;
    if (h[i] < mn) td = i;
    if (i - tu <= 3) lo[i] = ml[i];
    if (i - td <= 3) hi[i] = mh[i];
    if (ok(hi[i]) && c[i] > hi[i] && !(ok(hi[i - 1]) && c[i - 1] > hi[i - 1])) bu[i] = 1;
    if (ok(lo[i]) && c[i] < lo[i] && !(ok(lo[i - 1]) && c[i - 1] < lo[i - 1])) se[i] = 1;
  }
  return { lo: lo, hi: hi, buy: bu, sell: se };
});

/* ---------- Wyckoff ---------- */
X2('wyckrange', { p: { len: 5, climvol: 2 }, b: { len: [2, 50], climvol: [1, 10, 1] }, sparse: true, breaks: true, plots: [['top', 'step', B28.C.r], ['bot', 'step', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'SOS' }, { key: 'sell', below: false, color: B28.C.r, text: 'SOW' }] }, function (C, q, L) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, v = C.v, at = L.atr(h, l, c, 14), vm = L.sma(v, 20), ll = L.lowest(l, 50), hh = L.highest(h, 50);
  var top = arr(n), bot = arr(n), bu = arr(n), se = arr(n), R = null, len = q.len;
  for (var i = 1; i < n; i++) {
    var j = i - len;
    if (R && !ok(R.ar) && j > R.s && j >= len) {
      if (R.d > 0 && B28.pH(h, j, len)) R.ar = h[j];
      if (R.d < 0 && B28.pL(l, j, len)) R.ar = l[j];
    }
    var big = ok(at[i - 1]) && ok(vm[i - 1]) && vm[i - 1] > 0 && v[i] >= q.climvol * vm[i - 1] && h[i] - l[i] >= 1.5 * at[i - 1];
    if (big && ok(ll[i]) && l[i] <= ll[i]) R = { d: 1, s: i, ex: l[i], ar: N };
    else if (big && ok(hh[i]) && h[i] >= hh[i]) R = { d: -1, s: i, ex: h[i], ar: N };
    if (!R || R.s === i) continue;
    if (R.d > 0) {
      if (c[i] < R.ex) { if (ok(R.ar)) { se[i] = 1; top[i] = R.ar; bot[i] = R.ex; } R = null; continue; }
      if (!ok(R.ar)) continue;
      top[i] = R.ar; bot[i] = R.ex;
      if (c[i] > R.ar) { bu[i] = 1; R = null; }
    } else {
      if (c[i] > R.ex) { if (ok(R.ar)) { bu[i] = 1; top[i] = R.ex; bot[i] = R.ar; } R = null; continue; }
      if (!ok(R.ar)) continue;
      top[i] = R.ex; bot[i] = R.ar;
      if (c[i] < R.ar) { se[i] = 1; R = null; }
    }
  }
  return { top: top, bot: bot, buy: bu, sell: se };
});

/* ---------- Gann ---------- */
X2('gannswing', { p: { gsbars: 2 }, b: { gsbars: [1, 5] }, breaks: true, plots: [['tp', 'step', B28.C.r], ['bt', 'step', B28.C.g]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'B' }, { key: 'sell', below: false, color: B28.C.r, text: 'S' }] }, function (C, q) {
  var n = C.c.length, c = C.c, h = C.h, l = C.l, G = q.gsbars, tp = arr(n), bt = arr(n), bu = arr(n), se = arr(n), cu = 0, cd = 0, dir = 0, ext = N, TP = N, BT = N, tr = 0, k;
  function hiN(i) { var m = -Infinity; for (k = Math.max(0, i - G + 1); k <= i; k++) if (h[k] > m) m = h[k]; return m; }
  function loN(i) { var m = Infinity; for (k = Math.max(0, i - G + 1); k <= i; k++) if (l[k] < m) m = l[k]; return m; }
  for (var i = 1; i < n; i++) {
    cu = h[i] > h[i - 1] ? cu + 1 : 0;
    cd = l[i] < l[i - 1] ? cd + 1 : 0;
    if (dir === 1) { if (cd >= G) { TP = ext; dir = -1; ext = loN(i); } else if (h[i] > ext) ext = h[i]; }
    else if (dir === -1) { if (cu >= G) { BT = ext; dir = 1; ext = hiN(i); } else if (l[i] < ext) ext = l[i]; }
    else if (cu >= G) { dir = 1; ext = hiN(i); }
    else if (cd >= G) { dir = -1; ext = loN(i); }
    tp[i] = TP; bt[i] = BT;
    if (tr !== 1 && ok(TP) && c[i] > TP) { tr = 1; bu[i] = 1; }
    else if (tr !== -1 && ok(BT) && c[i] < BT) { tr = -1; se[i] = 1; }
  }
  return { tp: tp, bt: bt, buy: bu, sell: se };
});

X2('gannob', { p: { len: 5 }, b: { len: [2, 50] }, breaks: true, plots: [['ob', 'step', B28.C.a]], shapes: [{ key: 'buy', below: true, color: B28.C.g, text: 'OB' }, { key: 'sell', below: false, color: B28.C.r, text: 'OB' }] }, function (C, q) {
  var n = C.c.length, c = C.c, ob = arr(n), bu = arr(n), se = arr(n), tr = 0, ts = -1, mx = 0, X = null;
  function calc(z) {
    mx = 0; X = null;
    for (var k = z.length - 1; k >= 0; k--) if (z[k].t === tr) { X = z[k]; break; }
    if (!X) return;
    for (k = 1; k < z.length; k++) {
      var a = z[k - 1], b = z[k];
      if (a.t === tr && a.j >= ts && b.j < X.j) { var s = Math.abs(a.v - b.v); if (s > mx) mx = s; }
    }
  }
  B28.zz(C, q.len, function (i, z, ch) {
    if (!tr && z.length >= 2) { tr = z[1].t; ts = z[0].j; calc(z); }
    else if (tr && ch) calc(z);
    if (!tr || !X || !(mx > 0)) return;
    var lev = X.v - tr * mx;
    if (tr * (lev - c[i]) > 0) {
      if (tr > 0) se[i] = 1; else bu[i] = 1;
      ob[i] = lev; tr = -tr; ts = X.j; calc(z);
      return;
    }
    ob[i] = lev;
  });
  return { ob: ob, buy: bu, sell: se };
});
