/* Warp and Weft (تار و پود / تان و پۆ) in the 3D view of /market/ — loaded by m3d.js when the reader picks it.
   Author: Omid Dabbaghchi Mokri
   The form itself (order of the extremes, thread, weave, rows, knot, tear) comes from tarpod.js; this file only gives it depth:
     thread   the price's road through each candle, at its true times; its thickness is the volume against the usual volume
     weave    open to close; open (frame only) when the stronger taker side was against the direction
     rows     volume at each price, from the finer candles: bought to the right and towards the reader, sold to the left and away; the depth is comparable between candles
     knot     heavy volume that hardly moved the price; tear: the price jumped between two candles */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3w) return;
  var K = null, TP = null, wait = null, NOTE = {};
  function T(k, a) { return K.T(k, a); }

  function script(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = function () { rej(new Error(src)); }; document.head.appendChild(s); }); }
  function init(kit) {
    K = kit; if (window.TarPod) { TP = window.TarPod; return Promise.resolve(true); }
    return wait || (wait = script('/assets/pro/tarpod.js?v=' + (P.TARPOD_V || 1)).then(function () { TP = window.TarPod; return !!TP; }, function () { wait = null; return false; }));
  }
  function ready() { return !!TP; }

  /* pixels per scene unit at the point the camera looks at */
  function ppu() { var V = K.V(); return V.cv.clientHeight / (2 * V.cam.position.distanceTo(V.tgt) * Math.tan(V.cam.fov * Math.PI / 360)) || 5; }
  /* the shortest candle this form is drawn with: the chart's own, and never one without at least five finer candles inside */
  function minSec(M, ladder) { var need = Math.max(M.tfSec, M.baseSec * 5); return ladder.filter(function (s) { return s >= need && s % M.baseSec === 0; })[0] || need; }
  function level(px) { var L = TP.LOD; return px < L.far ? 0 : px < L.rows ? 1 : px < L.path ? 2 : 3; }
  function pxNow() { var V = K.V(); return V.colSec / (V.M.t1 - V.M.t0) * K.WX * ppu(); }
  function stale() { var V = K.V(); return TP && V.wlv != null && (level(pxNow()) !== V.wlv || (V.wlv > 1 && (pxNow() > V.wpx * 1.6 || pxNow() < V.wpx / 1.6))); }

  function periods() {
    var V = K.V(), M = V.M, B = M.base, k = V.colSec + '|' + B.length + '|' + B[B.length - 1].v + '|' + B[B.length - 1].c, i;
    if (V.wc && V.wc.k === k) return V.wc.p;
    var rows = new Array(B.length); for (i = 0; i < B.length; i++) rows[i] = [B[i].t, B[i].o, B[i].h, B[i].l, B[i].c, B[i].v, isFinite(B[i].tb) ? B[i].tb : null];
    V.wc = { k: k, p: TP.build(rows, V.colSec) }; return V.wc.p;
  }
  /* the whole road, through every finer candle; broken where the price jumped */
  function road(p) {
    var pts = [[0, p.o]], segs = [pts], rg = p.h - p.l, g = p.step / p.sec, e = null, i, r, f;
    for (i = p.i0; i <= p.i1; i++) {
      r = p.a[i]; f = (r[0] - p.t) / p.sec;
      if (e != null && Math.abs(r[1] - e) > rg * 0.1) { pts = [[f, r[1]]]; segs.push(pts); }
      if (r[3] === p.l || r[2] === p.h) { var a = [f + g / 2, p.l], b = [f + g / 2, p.h], up = r[4] >= r[1]; (up ? [a, b] : [b, a]).forEach(function (q) { if (q[1] === p.l ? r[3] === p.l : r[2] === p.h) pts.push(q); }); }
      pts.push([Math.min(1, f + g), r[4]]); e = r[4];
    }
    return segs;
  }

  function build() {
    var V = K.V(), M = V.M, THREE = K.THREE(), X = V.X, Y = V.Y, pal = V.pal, cs = V.colSec, cw = cs / (M.t1 - M.t0) * K.WX, u = ppu(), px = cw * u, lv = V.wlv = level(px), one = 1 / u, dz = K.clamp(cw * 2.6, 0.7, K.DZ * 0.45); V.wpx = px;
    var ps = periods(), n = ps.length, bg = K.col(pal.bg), cUp = K.col(pal.up), cDn = K.col(pal.dn), hyp = K.HY / (V.ext.hi - V.ext.lo), root = V.root, cap = K.M ? 16 : 40, i;
    if (n * cap * 2 > (K.M ? 9000 : 26000)) cap = Math.max(4, Math.floor((K.M ? 4500 : 13000) / n));
    /* what is drawn, counted first: one list per mesh */
    var info = ps.map(function (p) { return { k: 'x', p: p, html: tipHtml }; });
    var solid = [], pale = [], rim = [], th = [], inn = [], out = [], kn = [], hit = [], dens = [], RW = [];
    var useRoad = lv === 3 && !(K.M && M.base.length > 6000);
    ps.forEach(function (p, j) {
      if (lv < 2) return; var hp = (p.h - p.l) * hyp * u; if (hp < 8) return;
      var R = TP.rows(p, K.clamp(Math.round(hp / (lv === 3 ? 7 : 4)), 3, cap)); if (!R) return; RW[j] = R;
      for (var k = 0; k < R.n; k++) { var b = R.buy ? R.buy[k] : R.tot[k] / 2; dens.push(Math.max(b, R.tot[k] - b) / R.step); }
    });
    var dmax = V.wdmax = K.pctile(dens, 0.98);
    ps.forEach(function (p, j) {
      var xl = X(p.t), cx = xl + cw / 2, c = p.up ? cUp : cDn, y0 = Y(Math.min(p.o, p.c)), y1 = Y(Math.max(p.o, p.c)), bh = Math.max(y1 - y0, 1.5 * one), ym = (y0 + y1) / 2, it = info[j], t = p.t, G = TP.geometry(p);
      hit.push([cx, (Y(p.h) + Y(p.l)) / 2, 0, cw * 0.9, Math.max(Y(p.h) - Y(p.l), 6 * one), 0.3, c, t, it]);
      if (lv === 0) { th.push([cx, Y(p.h), cx, Y(p.l), Math.max(one, cw * 0.12), c, t]); solid.push([cx, ym, 0, cw * 0.7, bh, 0.3, c, t]); return; }
      var R = RW[j], w = cw * (R ? 0.86 : 0.74), uw = K.clamp(px * 0.13, 1.1, 2.6), tw = K.clamp(uw * Math.pow(p.vr == null ? 1 : Math.max(p.vr, 0.05), 0.75), Math.max(0.8, uw * 0.55), uw * 2.6) * one;
      (R || G.full !== true ? pale : solid).push([cx, ym, 0, w, bh, 0.1, c, t]);
      if (G.full !== true) { var hw = w / 2; rim.push([cx, ym + bh / 2, 0, w, one, 0.12, c, t], [cx, ym - bh / 2, 0, w, one, 0.12, c, t], [cx - hw, ym, 0, one, bh, 0.12, c, t], [cx + hw, ym, 0, one, bh, 0.12, c, t]); }
      if (R) {
        var half = w * K.clamp(Math.pow(p.vr || 1, 0.5) * 0.7, 0.4, 1) / 2 / (R.side || 1), rh = R.step * hyp, soft = K.mix(c, bg, 0.4);
        for (var k = 0; k < R.n; k++) {
          if (!(R.tot[k] > 0)) continue;
          var b = R.buy ? R.buy[k] : R.tot[k] / 2, a = R.tot[k] - b, pr = p.l + (k + 0.5) * R.step, y = Y(pr), L = (pr >= Math.min(p.o, p.c) && pr <= Math.max(p.o, p.c)) ? inn : out, f = { k: 'x', p: p, R: R, r: k, html: rowHtml }, hh = rh * 0.84;
          var db = K.clamp(b / R.step / dmax, 0.01, 1.15) * dz, da = K.clamp(a / R.step / dmax, 0.01, 1.15) * dz;
          if (a > 0) L.push([cx - a * half / 2, y, -da / 2 - 0.08, a * half, hh, da, a > b * 1.15 ? c : soft, t, f]);
          if (b > 0) L.push([cx + b * half / 2, y, db / 2 + 0.08, b * half, hh, db, b > a * 1.15 ? c : soft, t, f]);
        }
      }
      if (useRoad && p.known) road(p).forEach(function (s) { for (var q = 1; q < s.length; q++) th.push([xl + s[q - 1][0] * cw, Y(s[q - 1][1]), xl + s[q][0] * cw, Y(s[q][1]), K.clamp(tw * 0.6, 1.5 * one, 3 * one), c, t]); });
      else if (p.order) for (var q = 1; q < G.thread.length; q++) th.push([xl + G.thread[q - 1][0] * cw, Y(G.thread[q - 1][1]), xl + G.thread[q][0] * cw, Y(G.thread[q][1]), tw, c, t]);
      else { var xx = xl + (p.known ? p.fh : 0.5) * cw; th.push([xx, Y(p.h), xx, Y(p.l), tw, c, t]); if (p.known) th.push([xl, Y(p.o), xx, Y(p.o), one, c, t], [xx, Y(p.c), xl + cw, Y(p.c), one, c, t]); }
      if (G.knot != null) kn.push([cx, Y(G.knot), 0, K.clamp(px * 0.3, 4, 8) * one * 1.5, t, it]);
      if (p.tear != null) { var yt = Y(p.tear), yo = Y(p.o), d = K.clamp(px * 0.3, 2, 7) * one, ink = K.col(pal.text); th.push([xl - d, yt, xl + d, yt, 1.2 * one, ink, t], [xl - d, yo, xl + d, yo, 1.2 * one, ink, t]);
        var parts = K.clamp(Math.floor(Math.abs(yt - yo) / (5 * one)), 1, 12); for (var s2 = 0; s2 < parts; s2++) { var ya = yt + (yo - yt) * (s2 + 0.25) / parts, yb = yt + (yo - yt) * (s2 + 0.7) / parts; th.push([xl, ya, xl, yb, one, ink, t]); } }
    });
    function mesh(L, mat, pick) { if (!L.length) return null; var m = K.boxes(L.length, mat); L.forEach(function (q) { K.put(m, q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]); }); root.add(K.done(m)); V.timed.push(m); if (pick) V.pick.push(m); return m; }
    var tr = function (o) { return K.basic({ transparent: true, opacity: o, depthWrite: false }); };
    /* the thread: boxes laid along each piece of the road */
    if (th.length) {
      var m = K.boxes(th.length, K.basic()), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), ax = new THREE.Vector3(0, 0, 1);
      for (i = 0; i < th.length; i++) { var s = th[i], dx = s[2] - s[0], dy = s[3] - s[1], len = Math.sqrt(dx * dx + dy * dy); Q.setFromAxisAngle(ax, Math.atan2(dy, dx)); pos.set((s[0] + s[2]) / 2, (s[1] + s[3]) / 2, 0); sc.set(len + s[4] * 0.6, s[4], s[4]); M4.compose(pos, Q, sc); m.setMatrixAt(i, M4); m.setColorAt(i, s[5]); m.userData.t[i] = s[6]; m.count = i + 1; }
      root.add(K.done(m)); V.timed.push(m);
    }
    var top = [m || null, mesh(rim, K.basic()), mesh(solid, tr(0.42)), mesh(pale, tr(0.13))];
    top.push(mesh(inn, tr(0.5), true), mesh(out, tr(0.24), true)); K.onTop(top.filter(Boolean));      /* the price form stands over every layer */
    if (kn.length) {
      var km = K.boxes(kn.length, K.basic()), kc = K.col(pal.acc); km.geometry = new THREE.OctahedronGeometry(0.5, 0);
      kn.forEach(function (q) { K.put(km, q[0], q[1], q[2], q[3], q[3], q[3], kc, q[4], q[5]); }); root.add(K.done(km)); V.timed.push(km); V.pick.push(km);
    }
    var hm = mesh(hit, K.basic({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), true); if (hm) hm.renderOrder = -1;
    NOTE = { knot: kn.length, rows: !!(inn.length || out.length), open: ps.some(function (p) { return p.against; }), tear: ps.some(function (p) { return p.tear != null; }), n: n, segs: th.length, bars: inn.length + out.length, lv: lv, road: useRoad };
  }

  function tipHtml() {
    var p = this.p, V = K.V(), M = V.M, ltr = K.ltr, esc = K.esc, R = TP.rows(p, 24), s = '<div class="m3d-th">' + esc(K.ffull(p.t)) + ' · ' + esc(K.colName(p.sec)) + '</div>';
    s += K.row('O', ltr(esc(K.fp(p.o)))) + K.row('H', ltr(esc(K.fp(p.h)))) + K.row('L', ltr(esc(K.fp(p.l)))) + K.row('C', ltr(esc(K.fp(p.c)))) + K.row(T('m3_vol'), ltr(esc(K.fv(p.v) + ' ' + M.coin)));
    if (p.b != null) s += K.row(T('m3l_bought'), ltr(esc(K.fv(p.b))), 'b') + K.row(T('m3l_sold'), ltr(esc(K.fv(p.v - p.b))), 's');
    if (R) s += K.row(T('m3w_busy'), ltr(esc(K.fp(R.price))));
    s += '<div class="m3d-tn">' + esc(T(p.order === 1 ? 'm3w_low1' : p.order === -1 ? 'm3w_high1' : 'm3w_noord')) + '</div>';
    if (p.against) s += '<div class="m3d-tn">' + esc(T('m3w_agst')) + '</div>';
    if (p.knot) s += '<div class="m3d-tn w">' + esc(T('m3w_knot')) + '</div>';
    if (p.tear != null) s += '<div class="m3d-tn">' + esc(T('m3w_tear')) + ' ' + ltr(esc(K.fp(p.tear) + ' → ' + K.fp(p.o))) + '</div>';
    return s;
  }
  function rowHtml() {
    var p = this.p, R = this.R, k = this.r, M = K.V().M, ltr = K.ltr, esc = K.esc, p0 = p.l + k * R.step, b = R.buy ? R.buy[k] : null, v = R.tot[k], mid = p0 + R.step / 2;
    return '<div class="m3d-th">' + esc(K.ffull(p.t)) + ' · ' + esc(K.colName(p.sec)) + '</div><div class="m3d-th2">' + esc(T('m3_at')) + ' ' + ltr(esc(K.fp(p0) + ' – ' + K.fp(p0 + R.step))) + '</div>' +
      (b == null ? K.row(T('m3_vol'), ltr(esc(K.fv(v) + ' ' + M.coin))) : K.row(T('m3l_bought'), ltr(esc(K.fv(b) + ' ' + M.coin)) + ' <small>' + ltr(esc(K.usd(b * mid))) + '</small>', 'b') + K.row(T('m3l_sold'), ltr(esc(K.fv(v - b) + ' ' + M.coin)) + ' <small>' + ltr(esc(K.usd((v - b) * mid))) + '</small>', 's'));
  }
  function legend(it, sw) {
    var V = K.V(); if (!TP) return;
    function tx(k) { it.push('<span class="m3d-li m3d-lt">' + K.esc(T(k)) + '</span>'); }
    tx('m3w_lThread'); tx(NOTE.rows ? 'm3w_lRows' : 'm3w_lZoom');
    if (NOTE.open) tx('m3w_lOpen');
    if (NOTE.knot) it.push(sw(V.pal.acc, T('m3w_knot')));
  }
  P.m3w = { init: init, ready: ready, build: build, minSec: minSec, stale: stale, legend: legend, state: function () { return NOTE; } };
})();
