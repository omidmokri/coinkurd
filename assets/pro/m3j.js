/* Trend Life (جان روند / گیانی ڕەوت) in the 3D view of /market/ — loaded by m3d.js when the reader picks it.
   Author: Omid Dabbaghchi Mokri
   The numbers and the colours are life.js and lifeview.js, the very ones the flat chart uses, read on the chart's own candles; nothing is
   worked out here. This file only gives them depth:
     body         its colour is the odds, as on the flat chart; the thin leaf at its close is how clear they are: up comes towards the reader, down goes away
     wick         the next bigger timeframe's colour; the bright edge is the close, the small cap a new high or low of the trend
     half line    a step at the price where the odds are even, and the river between it and the price
     floor        the timeframes as rows, this one beside the candles and the bigger ones in front of it; the clearer the odds, the higher
     two prices   the upper (100) and the lower (0) one as a roof and a floor, with the ruler between them: for the newest candle, the one under the
                  pointer, the one at the cut, or the one the playback has come to
   The reader's settings of Trend Life (reach, river, rows, ruler, wick, caps, finished swings) count here too. */
(function () {
  'use strict';
  var P = window.PRO, TL = window.TrendLife; if (!P || P.m3j) return;
  var K = null, W = null, S = null, at0 = null, hov = null, cutT = null, tm = 0;
  function T(k, a) { return K.T(k, a); }
  function opts() { var A = K.A(); return P.lifeSane(A && A.st ? A.st().life : null); }

  /* the flat chart's own reader of Trend Life, without its drawing: same candles, same bigger timeframes, same rule */
  function reader(cell) {
    if (W && W.cell === cell) return W; drop(); var v = W = Object.create(P.LifeView.prototype);
    v.cell = cell; v.key = ''; v.fkey = ''; v.sig = ''; v.len = {}; v.turn = 0; v.subs = []; v.model = null; v.hover = null; v.weave = null; v.dead = false; v._d = null;
    v.paint = function () { clearTimeout(tm); tm = setTimeout(function () { var V = K.V(); if (v.dead || !V || V.mode !== 'one' || K.C().style !== 'life') return; if (V.drag || V.play.on) return v.paint(); K.rebuild(); }, 350); };
    return v;
  }
  function drop() { clearTimeout(tm); if (W) { W.dead = true; W.drop(); } W = null; S = null; at0 = hov = cutT = null; }
  function init(kit) { K = kit; TL = window.TrendLife; return Promise.resolve(ready()); }
  /* it needs the chart's own candles in the very timeframe the 3D view shows */
  function ready() { var V = K && K.V(), c = V && V.cell; return !!(TL && P.LifeView && P.lifeSane && c && V.M && c.tfSec && c.tfSec() === V.M.tfSec && !c.blind && c.bars && (V.M.rp ? P.m3r.bars() : c.bars).length > 24); }

  function ppu() { var V = K.V(); return V.cv.clientHeight / (2 * V.cam.position.distanceTo(V.tgt) * Math.tan(V.cam.fov * Math.PI / 360)) || 5; }
  function numbers() { var V = K.V(); return V.M.tfSec / (V.M.t1 - V.M.t0) * K.WX * ppu() >= (K.M ? 25 : 27); }
  function stale() { return !!S && numbers() !== S.num; }
  function find(t) { var b = S.M.bars, lo = 0, hi = b.length - 1; if (hi < 0 || t < b[0].t) return -1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (b[m].t <= t) lo = m; else hi = m - 1; } return lo; }
  function ix(p) { return Math.round(K.clamp(p, 0, 1) * 100); }
  function hex(c) { return '#' + c.getHexString(); }

  function build() {
    var V = K.V(), G = V.M, THREE = K.THREE(), X = V.X, Y = V.Y, E = V.ext, o = opts(), v = reader(V.cell), bars = G.rp ? P.m3r.bars() : V.cell.bars, M = v.sync(bars), L = K.A().look(), n = M.length, sec = G.tfSec, cw = sec / (G.t1 - G.t0) * K.WX, root = V.root, i, a = 0;
    while (a < n && bars[a].t < G.t0) a++; v.older(bars[Math.min(a, n - 1)].t);
    var pal = TL.palette(L.up, L.dn, L.text, L.bg), R = M.main, B = o.big && M.rows[0] || null, one = 1 / ppu(), dz = K.DZ * 0.46;
    var key = L.up + L.dn + L.text + L.bg, cc = S && S.key === key ? S.cc : { f: pal.full.map(K.col), e: pal.edge.map(K.col), U: K.col('rgb(' + pal.U.map(Math.round) + ')'), D: K.col('rgb(' + pal.D.map(Math.round) + ')'), hu: K.col(pal.hu), hd: K.col(pal.hd) };
    S = { M: M, key: key, cc: cc, pal: pal, o: o, a: a, z: n - 1, cw: cw, num: numbers(), n: Math.max(0, n - a), step: [], dz: dz }; if (S.n < 1) return;
    function cx(i) { return X(bars[i].t) + cw / 2; }
    S.cx = cx;
    var N = S.n, body = K.boxes(N, K.lam()), edge = K.boxes(N, K.basic()), wick = K.boxes(N, K.basic()), cap = K.boxes(N, K.basic()), leaf = K.boxes(N, K.basic({ transparent: true, opacity: V.pal.light ? 0.4 : 0.46, depthWrite: false })), halo = K.boxes(N, K.basic({ transparent: true, opacity: 0.24, depthWrite: false })), hit = K.boxes(N, K.basic({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    var bw = cw * 0.72, ww = Math.max(cw * 0.15, 0.04), thin = Math.min(cw * 0.66, 1.6), ed = K.clamp(1.6 * one, 0.08, 0.3);
    function deep(p) { return (p - 0.5) * 2 * dz; }
    for (i = a; i < n; i++) {
      var b = bars[i], p = R.p[i], c = cc.f[ix(p)], x = cx(i), t = b.t, y0 = Y(Math.min(b.o, b.c)), y1 = Y(Math.max(b.o, b.c)), h = Math.max(y1 - y0, 0.12), ym = (y0 + y1) / 2, z = R.ok[i] ? deep(p) : 0, zd = thin, zm = 0, inf = { k: 'x', j: i, html: tip };
      K.put(body, x, ym, zm, bw, h, zd, c, t, inf);
      if (h > ed * 2) K.put(edge, x, b.c >= b.o ? ym + h / 2 - ed / 2 : ym - h / 2 + ed / 2, zm, bw * 1.02, ed, zd * 1.004 + 0.02, cc.e[ix(p)], t, inf);
      K.put(wick, x, (Y(b.h) + Y(b.l)) / 2, 0, ww, Math.max(Y(b.h) - Y(b.l), 0.05), ww, B && B.ok[i] ? cc.f[ix(B.p[i])] : c, t, inf);
      if (Math.abs(z) > thin / 2) K.put(leaf, x, Y(b.c), z / 2, cw * 0.9, Math.max(0.07, one), Math.abs(z), c, t, inf);
      if (o.sparks && R.n[i] && R.ok[i]) {
        var d = R.d[i], gr = B && B.ok[i] && B.n[i] && B.d[i] === d, sw = bw * (gr ? 1.15 : 0.8), ys = d > 0 ? Y(b.h) + 0.12 : Y(b.l) - 0.12, st = Math.max(0.2, 1.6 * one);
        K.put(cap, x, ys, 0, sw, st, thin * 1.6, d > 0 ? cc.hu : cc.hd, t, inf); if (gr) K.put(halo, x, ys, 0, sw + 0.4, st + 0.4, thin * 1.6 + 0.4, d > 0 ? cc.U : cc.D, t, inf);
      }
      K.put(hit, x, (Y(b.h) + Y(b.l)) / 2, zm, cw * 0.96, Math.max(Y(b.h) - Y(b.l), 6 * one), zd, c, t, inf);
    }
    K.onTop([wick, body, edge]);      /* the price stands over every layer */
    [body, edge, wick, cap, leaf, halo, hit].forEach(function (m) { root.add(K.done(m)); V.timed.push(m); }); hit.visible = false;   /* only for the pointer: not drawn */ V.pick.push(hit);
    if (o.river) river(R, bars, a, n, cx);
    if (o.strip) floor(M, a, n, cx);
    if (o.waves) swings(M, a, cx);
    if (S.num) for (i = a; i < n; i++) if (R.ok[i]) { var up = bars[i].c >= bars[i].o, q = K.label(cx(i), Y(bars[i].h), 0, '<b style="color:' + hex(K.mix(cc.f[ix(R.p[i])], K.col(V.pal.text), 0.35)) + '">' + ix(R.p[i]) + '</b>', 'm3d-jn', 1.2 + Math.abs(R.p[i] - 0.5) + (i === n - 1 ? 2 : 0), bars[i].t); q.up = up; }
    /* the ruler and the two prices: one mesh and a few labels, moved from candle to candle */
    S.rl = null; if (o.ruler) { S.rl = K.boxes(48, K.basic({ transparent: true, opacity: 0.96 })); S.sh = K.boxes(4, K.basic({ transparent: true, opacity: V.pal.light ? 0.16 : 0.13, depthWrite: false })); root.add(S.rl); root.add(S.sh); S.lb = ['m3d-jp1 m3d-jp', 'm3d-jp0 m3d-jp', 'm3d-jc', 'm3d-jp'].map(function (k, j) { return K.label(0, 0, 0, '', k, j === 2 ? 14 : j === 3 ? 11 : 12); }); }
    if (hov != null && hov >= n) hov = null; at0 = null; place();
  }

  /* the half line as a step, solid while the trend is well and broken when the price is past it, and the river between it and the price */
  function river(R, b, a, n, cx) {
    var V = K.V(), THREE = K.THREE(), Y = V.Y, cw = S.cw, cc = S.cc, pos = [], col = [], idx = [], ends = [], li = [], light = V.pal.light, A = light ? 0.3 : 0.36, i, w = Math.max(0.09, 1.4 / ppu()), wd = 1.5;
    function mid(i) { return Y(Math.exp(R.ex[i] - R.d[i] * R.T[i] / 2)); }
    function v(x, y, c, al) { pos.push(x, y, -0.06); col.push(c.r, c.g, c.b, al); }
    function piece(x0, x1, m, y0, y1, d) {                    /* one side of the half line: full at the line's own end, gone at the price */
      var s = (y0 + y1) / 2 >= m ? 1 : -1, c = s > 0 ? cc.U : cc.D, al = A * (s === d ? 1 : 0.55); v(x0, m, c, al); v(x1, m, c, al); v(x1, y1, c, al * 0.12); v(x0, m, c, al); v(x1, y1, c, al * 0.12); v(x0, y0, c, al * 0.12);
    }
    for (i = a; i < n; i++) {
      if (R.d[i] && R.ok[i]) {
        var d = R.d[i], x0 = cx(i) - cw / 2, x1 = x0 + cw, m = mid(i), y = Y(b[i].c), l = i > a ? (Y(b[i - 1].c) + y) / 2 : y, r = i < n - 1 ? (Y(b[i + 1].c) + y) / 2 : y, U = d > 0 ? cc.U : cc.D, well = (d > 0 ? R.p[i] : 1 - R.p[i]) >= 0.5;
        [[x0, x0 + cw / 2, l, y], [x0 + cw / 2, x1, y, r]].forEach(function (q) {
          if ((q[2] - m) * (q[3] - m) < 0) { var f = (m - q[2]) / (q[3] - q[2]), xm = q[0] + (q[1] - q[0]) * f; piece(q[0], xm, m, q[2], m, d); piece(xm, q[1], m, m, q[3], d); } else piece(q[0], q[1], m, q[2], q[3], d);
        });
        li.push([x0 + (well ? cw / 2 : cw * 0.3), m, well ? cw * 1.01 : cw * 0.6, w, well ? 0.95 : 0.5, U, b[i].t]);
        if (i > a && R.ok[i - 1] && R.d[i - 1] === d) { var m0 = mid(i - 1); if (Math.abs(m0 - m) > 0.02) li.push([x0, (m0 + m) / 2, w, Math.abs(m0 - m) + w, well ? 0.95 : 0.5, U, b[i].t]); }
      }
      ends.push(pos.length / 3);
    }
    if (!pos.length) return;
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    var me = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); me.frustumCulled = false; me.renderOrder = -2; V.root.add(me); S.riv = me; S.ends = ends;
    var bg = K.col(V.pal.bg), m1 = K.boxes(li.length, K.basic()), m2 = K.boxes(li.length, K.basic({ transparent: true, opacity: light ? 0.16 : 0.2, depthWrite: false }));
    li.forEach(function (q) { K.put(m1, q[0], q[1], 0, q[2], q[3], w, q[4] < 0.9 ? K.mix(q[5], bg, 0.45) : q[5], q[6]); K.put(m2, q[0], q[1], 0, q[2], q[3] * 0.6, wd, q[5], q[6]); });
    [m1, m2].forEach(function (m) { V.root.add(K.done(m)); V.timed.push(m); });
  }
  /* the rows of the timeframes, on the floor */
  function floor(M, a, n, cx) {
    var V = K.V(), E = V.ext, L = [M.main].concat(M.rows), cc = S.cc, lw = 2.1, gp = 0.75, off = K.mix(K.col(V.pal.bg), K.col(V.pal.text), 0.14), m = K.boxes(L.length * S.n, K.basic()), i;
    S.lane = L.map(function (R, k) { return 1.6 + k * (lw + gp) + lw / 2; });
    for (i = a; i < n; i++) L.forEach(function (R, k) { var h = R.ok[i] ? 0.16 + Math.abs(R.p[i] - 0.5) * 2 * 0.62 : 0.16; K.put(m, cx(i), E.floor + h / 2 - 0.1, S.lane[k], S.cw * (S.cw > 0.6 ? 0.9 : 1), h, lw, R.ok[i] ? cc.f[ix(R.p[i])] : off, M.bars[i].t, { k: 'x', j: i, html: tip }); });
    V.root.add(K.done(m)); V.timed.push(m); V.pick.push(m);
    S.ll = L.map(function (R, k) { K.label(-K.WX / 2 - 0.9, E.floor, S.lane[k], K.ltr(K.esc(k ? R.id : K.colName(V.M.tfSec))), 'm3d-jt', 8 - k * 0.1); return K.label(K.WX / 2 + 0.7, E.floor, S.lane[k], '', 'm3d-jv', 8 - k * 0.1); });
  }
  /* finished swings, when the reader has them on */
  function swings(M, a, cx) {
    var V = K.V(), pos = [], col = [], t0 = V.M.t0; M.legs().forEach(function (g) {
      var b = M.bars, A = b[g.i0], Z = b[g.i1]; if (g.open || Z.t < t0) return; var c = g.d > 0 ? S.cc.U : S.cc.D, f = A.t < t0 ? (t0 - A.t) / (Z.t - A.t) : 0, w = (g.p1 / g.p0 - 1) * 100;
      pos.push(f ? -K.WX / 2 : cx(g.i0), V.Y(g.p0 + (g.p1 - g.p0) * f), 0.4, cx(g.i1), V.Y(g.p1), 0.4); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      K.label(cx(g.i1), V.Y(g.p1) + (g.d > 0 ? 1.4 : -1.4), 0, K.ltr((w > 0 ? '+' : '\u2212') + Math.abs(w).toFixed(Math.abs(w) < 10 ? 1 : 0) + '%'), 'm3d-jw ' + (g.d > 0 ? 'up' : 'dn2'), 3 + Math.min(1, Math.abs(w) / 20), b[g.conf].t);
    });
    if (pos.length) K.full(K.lines(pos, col, { opacity: 0.6 }));
  }

  /* which candle the ruler stands at: under the pointer, at the cut, where the playback is, or the newest */
  function place() {
    if (!S || !S.M || S.n < 1) return; var V = K.V(), n = S.z, R = S.M.main, e = S.end != null ? S.end : n, i = hov != null && hov <= e ? hov : cutT != null ? Math.min(e, Math.max(S.a, find(cutT))) : e, k = i + '|' + e; if (i < S.a) i = S.a;
    if (S.riv) S.riv.geometry.setDrawRange(0, S.ends[K.clamp(e - S.a, 0, S.ends.length - 1)] || 0);
    if (k === at0) return; at0 = k;
    if (S.ll) [S.M.main].concat(S.M.rows).forEach(function (r, j) { var l = S.ll[j]; l.hide = !r.ok[i]; l.p.x = S.cx(e) + S.cw / 2 + 0.7; if (r.ok[i]) { l.el.innerHTML = '<b style="color:' + hex(K.mix(S.cc.f[ix(r.p[i])], K.col(V.pal.text), 0.3)) + '">' + ix(r.p[i]) + '</b>'; l.dirtyW = true; } });
    if (!S.rl) { V.dirty = true; return; }
    var rl = S.rl, sh = S.sh, q = S.M.at(i), c = S.cc, one = 1 / ppu(); rl.count = sh.count = 0; S.lb.forEach(function (l) { l.hide = true; });
    if (q && q.ok) {
      var last = i === e, yt = V.Y(q.top), yb = V.Y(q.low), H = yb < yt ? yt - yb : 0, xr = S.cx(i) + S.cw / 2, w = K.clamp(5 * one, 0.55, 1.1), x = xr + (last ? 0.9 : 0.35) + w / 2, xe = x, k2, end = q.d > 0 ? q.low : q.top, p = q.p, zz = S.dz;
      /* the two prices run from the candle that set them; for an older candle on to the one that met one of them first */
      var j = i; while (j > S.a && R.d[j - 1] === R.d[i] && !R.n[j]) j--; var x0 = S.cx(Math.max(j, S.a)), f = !last && e === n ? S.M.after(i) : null, met = f && f.k ? i + f.k : null, up = met == null || f.y == null ? 0 : (q.d > 0) === (f.y === 1) ? 1 : -1;
      if (met != null) xe = Math.max(x, S.cx(met)); else if (!last) xe = Math.max(x, S.cx(e) + S.cw / 2);
      var lt = Math.max(0.1, 1.3 * one);
      [[yt, c.U, 1], [yb, c.D, -1]].forEach(function (g) { K.put(rl, (x0 + xe) / 2, g[0], 0, Math.max(xe - x0, 0.1), up && up !== g[2] ? lt * 0.6 : lt, lt, g[1]); K.put(sh, (x0 + x) / 2, g[0], 0, Math.max(x - x0, 0.1), 0.05, zz * 1.1, g[1]); });
      for (k2 = 0; k2 < 24; k2++) K.put(rl, x, yb + H * (k2 + 0.5) / 24, 0, w, H / 24 * 1.02, w, c.f[ix((k2 + 0.5) / 24)]);
      var yp = yb + H * p; K.put(rl, x, yp, 0, w * 1.9, Math.max(0.22, 2 * one), w * 1.9, K.col(V.pal.text));
      if (up) K.put(rl, S.cx(met), up > 0 ? yt : yb, 0, 6 * one, 6 * one, 6 * one, up > 0 ? c.U : c.D);
      K.done(rl); K.done(sh);
      var bgc = S.pal.c[ix(p)], ink = (bgc[0] * 299 + bgc[1] * 587 + bgc[2] * 114) / 1000 > 143 ? '#0b0d12' : '#fff', L = S.lb, wt = function (up) { return '<small>' + K.esc(T((q.d > 0) === up ? (up ? 'm3j_top' : 'm3j_bot') : 'm3j_end')) + '</small>'; };
      put(L[0], x + w, yt, '<b>100</b> ' + K.ltr(K.esc(K.fp(q.top))) + ' ' + wt(true)); put(L[1], x + w, yb, '<b>0</b> ' + K.ltr(K.esc(K.fp(q.low))) + ' ' + wt(false));
      put(L[2], x + w, yp, '<b style="background:' + S.pal.full[ix(p)] + ';color:' + ink + '">' + Math.round(p * 100) + '%</b> <small>' + K.esc(T('m3j_what')) + '</small>');
      if (H / one > 90 && Math.abs(p - 0.5) * H / one > 22) put(L[3], x + w, yb + H / 2, '<b>50</b> ' + K.ltr(K.esc(K.fp(q.mid))));
    }
    /* the number, the price tag right after it, and the two prices keep off each other */
    var ph = q && q.ok ? (V.Y(q.top) - V.Y(q.low)) / one : 200, nearT = q && (1 - q.p) * ph < 26, nearB = q && q.p * ph < 26;
    K.anc['m3d-jp1'] = [0, nearT ? -1.75 : -0.5]; K.anc['m3d-jp0'] = [0, nearB ? 0.75 : -0.5]; K.anc['m3d-jc'] = [0, -0.5]; K.anc['m3d-jp'] = [0, -0.5]; K.anc['m3d-jn'] = [-0.5, -1.25]; K.anc['m3d-jt'] = [-1, -0.5]; K.anc['m3d-jv'] = [0, -0.5];
    K.anc['m3d-tagj'] = [0, -0.5, S.rl && i === e && q && q.ok ? 58 : 4];
    V.dirty = true;
  }
  function put(l, x, y, h) { l.p.set(x, y, 0); l.el.innerHTML = h; l.dirtyW = true; l.hide = false; }

  /* one candle in words: the same line as the flat chart's */
  function words(i) {
    var V = K.V(), M = S && S.M, q = M && M.at(i), r = K.row, s = ''; if (!q) return '';
    if (!q.ok) return '<div class="m3d-tn">' + K.esc(T('lf_wait')) + '</div>';
    var bg = S.pal.c[ix(q.p)], ink = (bg[0] * 299 + bg[1] * 587 + bg[2] * 114) / 1000 > 143 ? '#0b0d12' : '#fff', pr = function (x) { return '<bdi>' + K.esc(K.fp(x)) + '</bdi>'; };
    s = '<div class="m3d-jh"><b style="background:' + S.pal.full[ix(q.p)] + ';color:' + ink + '">' + Math.round(q.p * 100) + '%</b><span>' + K.esc(T(q.d > 0 ? (q.p >= 0.5 ? 'lf_up' : 'lf_upw') : q.p >= 0.5 ? 'lf_dnw' : 'lf_dn')) + '</span></div>';
    s += '<div class="m3d-tn">' + K.esc(T('lf_odds')).replace('{a}', pr(q.top)).replace('{b}', pr(q.low)) + '</div>';
    q.big.forEach(function (g) { if (g.ok) s += r(g.id, '<i class="m3d-js" style="background:' + S.pal.full[ix(g.p)] + '"></i>' + Math.round(g.p * 100)); });
    if (i < S.z && (S.end == null || S.end >= S.z)) { var f = M.after(i); if (f && f.y != null) s += '<div class="m3d-tn">' + K.esc(T((q.d > 0) === (f.y === 1) ? 'lf_aup' : 'lf_adn', { n: f.k })) + '</div>'; }
    return s;
  }
  function tip() {
    var b = S && S.M.bars[this.j], e = K.esc, l = K.ltr; if (!b) return '';
    return '<div class="m3d-th">' + e(K.ffull(b.t)) + ' · ' + e(K.colName(K.V().M.tfSec)) + '</div>' + words(this.j) + '<div class="m3d-ohlc" dir="ltr">' + [['O', b.o], ['H', b.h], ['L', b.l], ['C', b.c]].map(function (a) { return '<span>' + a[0] + '</span><b>' + e(K.fp(a[1])) + '</b>'; }).join('') + '</div>' + (b.v > 0 ? K.row(T('m3_vol'), l(e(K.fv(b.v)))) : '');
  }
  function legend(it, sw) {
    if (!S) return; function tx(k) { it.push('<span class="m3d-li m3d-lt">' + K.esc(T(k)) + '</span>'); }
    it.push(sw(S.pal.full[92], T('lh_su')), sw(S.pal.full[50], T('lh_sm')), sw(S.pal.full[8], T('lh_sd'))); tx('m3j_lDepth'); if (S.o.strip) tx('m3j_lRows');
  }
  P.m3j = {
    init: init, ready: ready, build: build, stale: stale, legend: legend, close: drop, words: function (t) { var i = S ? find(t) : -1; return i < 0 ? '' : words(i); },
    /* the pointer rests on a candle (or on nothing) */
    hover: function (i) { if (!S || hov === i) return; hov = i; place(); },
    cut: function (t) { if (cutT === t) return; cutT = t; place(); },
    /* the playback came to this time; null: the newest candle */
    follow: function (t) { if (!S || !S.M) return; S.end = t == null ? null : Math.max(S.a, find(t)); place(); },
    rows: function () { return !!S && !!S.o.strip; },
    model: function () { return S && S.M; }, state: function () { if (!S) return null; var q = S.n > 0 ? S.M.at(S.z) : null; return { n: S.n, a: S.a, num: S.num, rows: S.M.rows.map(function (r) { return r.id; }), at: at0, last: q && { p: q.p, top: q.top, low: q.low, ok: q.ok } }; }
  };
})();
