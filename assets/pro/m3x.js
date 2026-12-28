/* entekhab.net — /market/ 3D view, second part. Author: Omid Dabbaghchi Mokri
   What this file adds to m3d.js (it is fetched with it, on the first click on 3D):
     the strategy   «Kurdistani Mokri Strategy» standing in the 3D chart. Its picture is the very one the flat chart receives
                    (ours.js, sceneOf) and its labels, lines, boxes, glow and tables are drawn by the flat chart's own code
                    (pine.js, kit): nothing added, nothing changed, and no code of the strategy ever reaches the browser.
     the corridors  a layer of this chart, not of the strategy: every trade is a floor at its entry price, from entry to
                    exit; its depth is the trade's result at each candle, towards the reader in profit, away in loss.
     the cut        a plane through one candle and one price: every point gives its exact time, price and traded volume; the
                    section can be opened, so the bought and sold volume at each price of that candle stands on its face.
     the ruler      from one point to another: price, per cent, candles, time and volume between them.
   Everything is measured from data already on the chart; nothing is a forecast. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3x) return;
  var d = document, K = null, V = null, C = null, T = null;
  var SID = 'our_kurdistanimokristrategy', GREEN = '#22e3a5', RED = '#ff4f72';
  var REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  /* X: everything of this file that lives with the open view */
  var X = null;
  function fresh() { return { st: 'off', sc: null, g: null, tr: [], tool: null, cut: null, rule: null, hits: [], open: false }; }
  function sync() { V = K ? K.V() : null; C = K ? K.C() : null; return !!V; }
  function kit() { return P.Pine && P.Pine.kit; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function dark() { return !(V && V.pal && V.pal.light); }

  /* ================================================================ the strategy: which picture, and is it there */
  function ours() { return P.ind && P.ind.OURS; }
  /* a replay stands in the past, the strategy's picture is today's: its lines, marks and results know what came after. So it steps aside until the replay ends */
  function past() { return !!(V && V.M && V.M.rp || V && V.cell && V.cell.replay); }
  function can() { if (past()) return false; var O = ours(); return !!(O && kit() && V && V.cell && O.avail(SID, V.cell.cfg.sym, V.cell.cfg.tf)); }
  function tfOk() { return ['15m', '1h', '4h', '1d'].indexOf(V.cell.cfg.tf) >= 0; }
  /* the reader's own Style choices for the strategy on the flat chart count here too */
  /* the strategy's Language choice on the flat chart is the 3D view's too (mokri.js) */
  function langOf() { var x = (V.cell.cfg.inds || []).filter(function (q) { return q.id === SID; })[0], v = x && x.pn && x.pn.ov && x.pn.ov.in_0; return v ? { in_0: v } : null; }
  function styleOf() { var x = (V.cell.cfg.inds || []).filter(function (q) { return q.id === SID; })[0]; return x && x.pn && x.pn.ps || {}; }
  function read() {
    if (!sync() || !X || V.mode !== 'one') return;
    var on = C.ours, st0 = X.st, sc0 = X.sc;
    if (!on) { X.st = 'off'; X.sc = null; X.g = null; }
    else if (!can()) { var O = ours(); X.st = past() ? 'no' : O && O.state() === 'wait' && tfOk() ? 'wait' : 'no'; X.sc = null; X.g = null; }
    else {
      var r = ours().sceneOf(SID, V.cell.cfg.sym, V.cell.cfg.tf, langOf());
      X.st = r.st === 'ok' && r.sc ? 'ok' : r.sc ? 'ok' : r.st;
      X.sc = X.st === 'ok' ? r.sc : null;
    }
    if (X.sc !== sc0 || X.st !== st0) {
      if (!past()) K.focus(X.st !== 'off' && X.st !== 'no');
      if (V.M && V.cols) K.rebuild(); else K.paintUi();
      if ((!!X.sc) !== (!!sc0) && V.cam_ !== 'ride' && !X.cut) K.goCam(V.cam_ || 'turned');
    }
  }
  function make() {
    X.g = null; X.tr = [];
    if (!X.sc || !V.cell.bars || !V.cell.bars.length) return;
    X.g = kit().lite(V.cell, SID, X.sc, styleOf(), V.cell.bars);
    X.tr = trades(X.sc.TR || []);
  }
  /* one trade = one entry; what it closed in parts are its exits */
  function trades(L) {
    var by = {}, out = [];
    L.forEach(function (t) {
      if (!num(t.et) || !num(t.ep) || !t.q) return;
      var k = t.et + '|' + t.ei + '|' + t.ep, q = by[k];
      if (!q) { q = by[k] = { et: t.et, ep: t.ep, side: t.q > 0 ? 1 : -1, nm: String(t.ec || t.ei || ''), q: 0, legs: [] }; out.push(q); }
      q.q += Math.abs(t.q); q.legs.push({ xt: num(t.xt) ? t.xt : null, xp: t.xp, q: Math.abs(t.q), nm: String(t.xc || t.xi || ''), pl: num(t.pl) ? t.pl : null });
    });
    out.forEach(function (t) {
      t.open = t.legs.some(function (l) { return l.xt == null; }); t.xt = t.open ? null : Math.max.apply(null, t.legs.map(function (l) { return l.xt; }));
      /* the strategy's own result (its fee included), as a share of what was put in */
      if (!t.open && t.legs.every(function (l) { return l.pl != null; })) t.net = t.legs.reduce(function (s, l) { return s + l.pl; }, 0) / (t.q * t.ep) * 100;
      else if (!t.open) t.net = at(t, Infinity, 0);
    });
    return out.sort(function (a, b) { return a.et - b.et; });
  }
  /* a trade's result so far, in per cent of its entry: what was closed at its price, the rest at this price */
  function at(t, time, p) {
    var s = 0, left = t.q; t.legs.forEach(function (l) { if (l.xt != null && l.xt <= time) { s += l.q * (l.xp / t.ep - 1); left -= l.q; } });
    if (left > t.q * 1e-9) s += left * (p / t.ep - 1);
    return s / t.q * t.side * 100;
  }

  /* ================================================================ places: a time and a price in the scene, and on the screen */
  function XT(t) { return V.X(t + V.M.tfSec / 2); }
  function xEnd() { return V.cutX != null ? V.cutX : V.ext.x1; }
  var _a = null, _b = null, _mv = null;
  function prep() { var H = K.THREE(); if (!_a) { _a = new H.Vector3(); _b = new H.Vector3(); } V.cam.updateMatrixWorld(); V.cam.matrixWorldInverse.copy(V.cam.matrixWorld).invert(); _mv = V.cam.matrixWorldInverse; X.W = V.cv.clientWidth; X.H = V.cv.clientHeight; }
  function scr(v) { v.applyMatrix4(V.cam.projectionMatrix); return [(v.x + 1) / 2 * X.W, (1 - v.y) / 2 * X.H]; }
  function pr(x, y, z) { _a.set(x, y, z || 0).applyMatrix4(_mv); return _a.z > -0.6 ? null : scr(_a); }
  /* a piece in space as a piece on the screen, cut where it passes the eye */
  function seg(x1, y1, z1, x2, y2, z2) {
    _a.set(x1, y1, z1).applyMatrix4(_mv); _b.set(x2, y2, z2).applyMatrix4(_mv); var n = -0.6;
    if (_a.z > n && _b.z > n) return null;
    if (_a.z > n) _a.lerp(_b, (_a.z - n) / (_a.z - _b.z)); else if (_b.z > n) _b.lerp(_a, (_b.z - n) / (_b.z - _a.z));
    return [scr(_a), scr(_b)];
  }

  /* ================================================================ what stands in the scene: the glow, the areas, the corridors */
  function quads(Q, order) {
    if (!Q.p.length) return; var H = K.THREE(), g = new H.BufferGeometry();
    g.setAttribute('position', new H.Float32BufferAttribute(Q.p, 3)); g.setAttribute('color', new H.Float32BufferAttribute(Q.c, 4));
    var m = new H.Mesh(g, new H.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: H.DoubleSide, fog: false }));
    m.frustumCulled = false; m.renderOrder = order; V.root.add(m); X.meshes.push(m); return m;
  }
  function rgb(c) { var m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(kit().rgba(c) || ''); return m ? [m[1] / 255, m[2] / 255, m[3] / 255, +m[4]] : null; }
  function quad(Q, a, b, c, e, ca, cb, cc, ce) { [[a, ca], [b, cb], [c, cc], [a, ca], [c, cc], [e, ce]].forEach(function (v) { Q.p.push(v[0][0], v[0][1], v[0][2] || 0); Q.c.push(v[1][0], v[1][1], v[1][2], v[1][3]); }); }
  function yr() { var a = V.Y(V.ext.lo), b = V.Y(V.ext.hi); return [Math.min(a, b), Math.max(a, b)]; }
  function build() {
    if (!sync() || !X) return; X.meshes = []; X.corN = 0; if (past() && X.sc) { X.sc = null; X.g = null; X.tr = []; X.cor = []; X.st = 'no'; }
    if (V.cutX != null || X.cut) cutAgain();
    if (!X.sc) return; make(); if (!X.g) return;
    var g = X.g, sc = g.sc, k = kit(), ds = k.hid(g), E = V.ext, R = yr(), Q = { p: [], c: [] };
    function yc(y) { return y < R[0] ? R[0] : y > R[1] ? R[1] : y; }
    /* the soft glow along the price, from the same numbers as on the flat chart */
    if ((P.ind.DEF[SID] || {}).halo) {
      var H = k.halo(g), b = V.cell.bars, n = Math.min(H.n, b.length), prev = null;
      for (var i = 0; i < n; i++) {
        var x = XT(b[i].t), dd = H.d[i]; if (x < E.x0 || x > E.x1 || !dd) { prev = null; continue; }
        var y = yc(V.Y(H.m[i])), e = yc(V.Y(H.m[i] - dd * H.w[i])), c = dd > 0 ? [34 / 255, 227 / 255, 165 / 255] : [1, 79 / 255, 114 / 255], c1 = c.concat(0.22), c0 = c.concat(0);
        if (prev && prev.d === dd) quad(Q, [prev.x, prev.y], [x, y], [x, e], [prev.x, prev.e], c1, c1, c0, c0);
        prev = { x: x, y: y, e: e, d: dd };
      }
    }
    /* background colours, the areas between two lines, the boxes: in the order the flat chart paints them */
    g.out.forEach(function (o) {
      if (o.e.h || o.k !== 'bg' || !(k.onPane(o.p.d) || o.e.f)) return; var w = V.M.tfSec / (V.M.t1 - V.M.t0) * K.WX / 2;
      g.ts.forEach(function (t, i) { var c = k.colAt(g, o, o.p.cc, i, null), q = c && rgb(c), xx = XT(t); if (!q || xx < E.x0 || xx > E.x1) return; quad(Q, [xx - w, R[0]], [xx + w, R[0]], [xx + w, R[1]], [xx - w, R[1]], q, q, q, q); });
    });
    if (sc.LF && !ds.lf) sc.LF.forEach(function (f) {
      var c = rgb(f.c || '#2962ff33'); if (!c) return;
      function yAt(l, t) { return l.y1 + (l.y2 - l.y1) * (t - l.x1) / ((l.x2 - l.x1) || 1); }
      var ta = Math.max(Math.min(f.a.x1, f.a.x2), V.M.t0), tb = /r|b/.test(f.a.ex || '') ? V.M.t1 : Math.min(Math.max(f.a.x1, f.a.x2), V.M.t1); if (!(tb > ta)) return;
      for (var s = 0; s < 24; s++) { var t0 = ta + (tb - ta) * s / 24, t1 = ta + (tb - ta) * (s + 1) / 24; quad(Q, [XT(t0), yc(V.Y(yAt(f.a, t0)))], [XT(t1), yc(V.Y(yAt(f.a, t1)))], [XT(t1), yc(V.Y(yAt(f.b, t1)))], [XT(t0), yc(V.Y(yAt(f.b, t0)))], c, c, c, c); }
    });
    if (sc.B && !ds.b) sc.B.forEach(function (bx) {
      var q = rgb(bx.bg || '#2962ff33'), r = boxAt(bx); if (!q || !r || !q[3]) return;
      quad(Q, [r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]], q, q, q, q);
    });
    quads(Q, -2);
    if (C.corr) corridors();
  }
  /* a box in the scene, cut at the edges of the view: [x0, y0, x1, y1, cut at the left, bottom, right, top] */
  function boxAt(b) {
    var E = V.ext, R = yr(), x0 = /l|b/.test(b.ex || '') ? E.x0 : XT(b.l), x1 = /r|b/.test(b.ex || '') ? E.x1 : XT(b.r), y0 = V.Y(Math.min(b.t, b.b)), y1 = V.Y(Math.max(b.t, b.b)), xe = xEnd();
    if (x1 < x0) { var z = x0; x0 = x1; x1 = z; }
    if (!isFinite(x0 + x1 + y0 + y1) || x1 < E.x0 || x0 > xe || y1 < R[0] || y0 > R[1]) return null;
    return [Math.max(x0, E.x0), Math.max(y0, R[0]), Math.min(x1, xe), Math.min(y1, R[1]), x0 < E.x0, y0 < R[0], x1 > xe, y1 > R[1]];
  }
  /* the corridors of the trades */
  function corridors() {
    var M = V.M, cols = V.cols, cs = V.colSec, E = V.ext, R = yr(), L = [], vals = [], now = Date.now() / 1000, cw = cs / (M.t1 - M.t0) * K.WX;
    X.tr.forEach(function (t) {
      var end = t.xt == null ? now : t.xt; if (end < M.t0 || t.et >= M.t1) return; var y = V.Y(t.ep), run = [], best = -Infinity, worst = Infinity;
      cols.forEach(function (c) {
        if (c.t + cs <= t.et || c.t > end) return;
        var v = t.xt != null && c.t + cs > t.xt ? (t.net != null ? t.net : at(t, Infinity, 0)) : at(t, c.t + cs - 1, c.c);
        var a = at(t, c.t - 1, t.side > 0 ? c.h : c.l), z = at(t, c.t - 1, t.side > 0 ? c.l : c.h); if (c.t >= t.et) { if (a > best) best = a; if (z < worst) worst = z; }
        run.push({ c: c, v: v }); vals.push(Math.abs(v));
      });
      if (!run.length || y < R[0] || y > R[1]) return;
      L.push({ t: t, y: y, run: run, best: best, worst: worst });
    });
    X.cor = L; X.corM = []; X.corN = L.length; if (!L.length) return;
    var ref = K.niceStep(Math.max(0.2, K.pctile(vals, 0.92))), n = 0; X.corRef = ref; L.forEach(function (q) { n += q.run.length * 2 + 2; });
    function dep(v) { return K.clamp(v / ref, -1.12, 1.12) * K.DZ * 0.92; }
    var flo = [], rail = [], cg = K.col(GREEN), cr = K.col(RED);
    L.forEach(function (q) {
      var info = { k: 'x', html: function () { return tradeHtml(q); } };
      q.run.forEach(function (r, i) {
        var x = V.X(r.c.t + cs / 2), z = dep(r.v), c = r.v >= 0 ? cg : cr;
        flo.push([x, q.y, z / 2, cw, 0.07, Math.max(0.05, Math.abs(z)), c, r.c.t, info]);
        rail.push([x, q.y, z, cw, 0.2, 0.16, c, r.c.t, info]);
        if (i === q.run.length - 1) { q.end = [x, z, r.v]; if (q.t.xt != null) { var l = q.t.legs[q.t.legs.length - 1], ye = K.clamp(V.Y(l.xp), R[0], R[1]); rail.push([x + cw / 2, (q.y + ye) / 2, z / 2, 0.1, Math.max(0.1, Math.abs(ye - q.y)), Math.max(0.16, Math.abs(z)), c, r.c.t, info, 1]); } }
      });
    });
    function pour(A, o) { A.sort(function (a, b) { return a[7] - b[7]; }); var m = K.boxes(A.length, K.basic(o)); A.forEach(function (a) { K.put(m, a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]); }); V.root.add(K.done(m)); V.timed.push(m); V.pick.push(m); X.corM.push(m); m.visible = !X.near; return m; }
    pour(flo.concat(rail.filter(function (r) { return r[9]; })), { transparent: true, opacity: dark() ? 0.3 : 0.38, depthWrite: false, side: 2 });
    pour(rail.filter(function (r) { return !r[9]; }), { transparent: true, opacity: 0.95 });
    /* how deep is how much: a scale on the floor at the right edge */
    var g = [], zs = [ref, ref / 2, -ref / 2, -ref];
    zs.forEach(function (v) { var z = dep(v); g.push(E.x1 - 1.4, E.floor, z, E.x1, E.floor, z); var q = K.label(E.x1 + 0.5, E.floor, z, K.ltr((v > 0 ? '+' : '−') + (+Math.abs(v).toPrecision(3)) + '%'), 'm3d-dep ' + (v > 0 ? 'g' : 'r'), 1.5); q.side = 1; });
    g.push(E.x1, E.floor, dep(ref), E.x1, E.floor, dep(-ref)); K.full(K.lines(g, null, { color: V.pal.grid, opacity: 0.45 }));
    /* each trade's result at its end */
    L.forEach(function (q) { if (!q.end) return; var v = q.t.net != null && q.t.xt != null ? q.t.net : q.end[2]; var l = K.label(q.end[0] + cw / 2, q.y, q.end[1], K.ltr(K.esc((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + '%')), 'm3d-res ' + (v >= 0 ? 'g' : 'r'), 5 + Math.min(1, Math.abs(v) / ref), q.run[q.run.length - 1].c.t); l.side = 1; });
  }
  function pc(v) { return K.ltr((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%'); }
  function tradeHtml(q) {
    var t = q.t, r = K.row, s = '<div class="m3d-th">' + K.esc(T(t.side > 0 ? 'm3x_long' : 'm3x_short')) + ' <span dir="auto">' + K.esc(t.nm) + '</span></div>';
    s += r(T('m3x_in'), K.ltr(K.esc(K.fp(t.ep)))) + '<div class="m3d-th2">' + K.esc(K.ffull(t.et)) + '</div>';
    t.legs.slice().sort(function (a, b) { return (a.xt || 9e9) - (b.xt || 9e9); }).forEach(function (l) {
      if (l.xt == null) return; s += r(T('m3x_out') + ' ' + K.ltr(Math.round(l.q / t.q * 100) + '%'), K.ltr(K.esc(K.fp(l.xp))) + ' <small dir="auto">' + K.esc(l.nm) + '</small>');
    });
    if (t.xt != null) s += '<div class="m3d-th2">' + K.esc(K.ffull(t.xt)) + '</div>';
    var v = t.xt != null && t.net != null ? t.net : q.end[2];
    s += r(T(t.xt == null ? 'm3x_now' : 'm3x_res'), pc(v), v >= 0 ? 'g' : 'r');
    if (isFinite(q.best)) s += r(T('m3x_best'), pc(q.best)) + r(T('m3x_worst'), pc(q.worst));
    return s;
  }

  /* ================================================================ what is drawn over the scene: the strategy's lines, labels, marks */
  function paint() {
    if (!sync() || !X) return; var ov = X.ov || (X.ov = K.$('.m3d-ov', V.el)); if (!ov) return;
    var w = V.cv.clientWidth, h = V.cv.clientHeight, dpr = V.renderer.getPixelRatio(), ctx = ov.getContext('2d');
    if (ov.width !== Math.round(w * dpr) || ov.height !== Math.round(h * dpr)) { ov.width = Math.round(w * dpr); ov.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); X.hits = []; X.tags = [];
    if (V.mode !== 'one' || !V.cols || !V.ext || !V.X) return;
    prep(); _b.set(0, 0, 0); V.cam.getWorldDirection(_b); X.face = Math.abs(_b.z);
    var near = X.face > 0.985; if (near !== X.near) { X.near = near; V.labels.forEach(function (l) { if (l.side) l.hide = near || l.t > playT(); }); }
    /* straight from the front the corridors step aside: there the strategy stands alone, as on the flat chart */
    (X.corM || []).forEach(function (m) { if (m.visible === near) { m.visible = !near; V.dirty = true; } });
    if (X.g) { ctx.save(); ctx.globalAlpha = K.clamp((X.face - 0.12) / 0.2, 0, 1); if (ctx.globalAlpha > 0.02) { if (ctx.lang != null) ctx.lang = 'en'; scene(ctx, w, h); } ctx.restore(); }
    tools(ctx);
  }
  function playT() { var j = Math.floor(V.play.j) - 1; return j >= V.cols.length - 1 ? Infinity : (V.cols[j] || {}).t + V.colSec; }
  function strokeSeg(ctx, x1, y1, x2, y2, z) {
    var R = yr(), c = K.clipSeg(x1, y1, x2, y2, V.ext.x0, R[0], xEnd(), R[1]); if (!c) return null; var s = seg(c[0], c[1], z || 0, c[2], c[3], z || 0); if (!s) return null;
    ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); return s;
  }
  function scene(ctx, w, h) {
    var g = X.g, sc = g.sc, k = kit(), ds = k.hid(g), tp = playT(), R = yr(), E = V.ext, xe = xEnd();
    var ps = V.cv.clientHeight / (2 * V.cam.position.distanceTo(V.tgt) * Math.tan(V.cam.fov * Math.PI / 360)), bs = V.M.tfSec / (V.M.t1 - V.M.t0) * K.WX * ps;
    var one = { x: 0, y: 0 }, cur = 0, base = { g: g, k: 0, ctx: ctx, W: w, H: h, bs: bs, lo: -1e9, hi: 1e9 };
    var Cp = Object.assign({}, base, { X: function () { return one.x; }, Y: function () { return one.y; } });       /* one point at a time: a label, a mark */
    function xL(l) { var n = g.n, b = g.bars, i = Math.max(0, Math.min(n - 1, Math.floor(l))); return XT(b[i].t + (l - i) * g.sec); }
    var Cm = Object.assign({}, base, { X: function (l) { cur = l; var b = g.bars[Math.max(0, Math.min(g.n - 1, Math.round(l)))], x = xL(l); if (x < E.x0 || x > xe) return null; var q = pr(x, V.Y(b.c)); return q ? q[0] : null; }, Y: function (v) { var q = pr(xL(cur), V.Y(v)); return q ? q[1] : null; } });
    g.hits = [];
    /* the plotted lines, in their own style, width and colour at every candle */
    g.out.forEach(function (o) {
      if (o.e.h || !(k.onPane(o.p.d) || o.e.f)) return; var p = o.p;
      if (o.k === 'h') { ctx.strokeStyle = k.rgba(o.e.mc(p.c || '#787b86ff')); ctx.lineWidth = o.e.w; ctx.setLineDash(k.dash(o.e.ls || p.ls || 'dash', o.e.w)); strokeSeg(ctx, E.x0, V.Y(p.y), xe, V.Y(p.y)); ctx.setLineDash([]); return; }
      if (o.k === 's' || o.k === 'c') { k.shapes(Cm, o); return; }
      if (o.k !== 'p' || /columns|histogram|cross|circles|area/.test(o.e.s)) return;
      var brk = /br$/.test(o.e.s), step = /^step/.test(o.e.s), prev = null, off = (p.off | 0) * g.sec; ctx.lineWidth = Math.max(1, Math.min(4, Math.round(o.e.w)));
      for (var i = 0; i < g.ts.length; i++) {
        var v = p.v[i], t = g.ts[i] + off; if (!num(v)) { if (brk) prev = null; continue; }
        if (t > tp) break; var x = XT(t), y = V.Y(v);
        if (prev && x >= E.x0) { var c = k.colAt(g, o, p.cc, i, p.c || k.BLUE), q = c && k.rgba(c); if (q) { ctx.strokeStyle = q; if (step) { strokeSeg(ctx, prev[0], prev[1], x, prev[1]); if (prev[1] !== y) strokeSeg(ctx, x, prev[1], x, y); } else strokeSeg(ctx, prev[0], prev[1], x, y); } }
        prev = [x, y];
      }
    });
    if (sc.PL && !ds.pl) sc.PL.forEach(function (pl) {
      if (!pl.p.length || pl.p[0][0] > tp) return; ctx.strokeStyle = k.rgba(pl.c || k.BLUE) || 'rgba(0,0,0,0)'; ctx.lineWidth = pl.w || 1; ctx.setLineDash(k.dash(pl.st, pl.w || 1));
      for (var i = 1; i < pl.p.length + (pl.cl ? 1 : 0); i++) { var a = pl.p[i - 1], b = pl.p[i % pl.p.length]; strokeSeg(ctx, XT(a[0]), V.Y(a[1]), XT(b[0]), V.Y(b[1])); } ctx.setLineDash([]);
    });
    if (sc.B && !ds.b) sc.B.forEach(function (b) {
      if (b.l > tp) return; var r = boxAt(b); if (!r) return; var bw = num(b.bw) ? b.bw : 1, q;
      if (bw > 0) {
        ctx.strokeStyle = k.rgba(b.bc || k.bdr(g)) || 'rgba(0,0,0,0)'; ctx.lineWidth = bw; ctx.setLineDash(k.dash(b.bs, bw));
        [[r[0], r[1], r[2], r[1], r[5]], [r[0], r[3], r[2], r[3], r[7]], [r[0], r[1], r[0], r[3], r[4]], [r[2], r[1], r[2], r[3], r[6]]].forEach(function (e) { if (e[4]) return; q = seg(e[0], e[1], 0, e[2], e[3], 0); if (!q) return; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.stroke(); });
        ctx.setLineDash([]);
      }
      if (b.tx) { var a1 = pr(r[0], r[1]), a2 = pr(r[2], r[1]), a3 = pr(r[0], r[3]), a4 = pr(r[2], r[3]); if (a1 && a2 && a3 && a4) { var xs = [(a1[0] + a3[0]) / 2, (a2[0] + a4[0]) / 2], ys = [(a3[1] + a4[1]) / 2, (a1[1] + a2[1]) / 2], ix = 0, iy = 0; k.box(Object.assign({}, base, { X: function () { return xs[ix++ % 2]; }, Y: function () { return ys[iy++ % 2]; } }), Object.assign({}, b, { bw: 0, ex: 'none' }), 2); } }
    });
    /* the drawn lines; the fine ones as on the flat chart */
    if (sc.G && !ds.g) sc.G.forEach(function (l) {
      if (Math.min(l.x1, l.x2) > tp) return; var w0 = l.w || 1, x1 = XT(l.x1), y1 = V.Y(l.y1), x2 = XT(l.x2), y2 = V.Y(l.y2); if (!isFinite(x1 + x2 + y1 + y2)) return;
      if (w0 === 2 && (P.ind.DEF[SID] || {}).halo && !/^#ffffff/i.test(l.c || '')) w0 = 1;
      var ex = l.ex || ''; if (/r|b/.test(ex)) { var kx = (E.x1 - x1) / ((x2 - x1) || 1e-9); if (kx > 1) { y2 = y1 + (y2 - y1) * kx; x2 = E.x1; } } if (/l|b/.test(ex) && ex !== 'n') { var kl = (E.x0 - x2) / ((x1 - x2) || 1e-9); if (kl > 1) { y1 = y2 + (y1 - y2) * kl; x1 = E.x0; } }
      ctx.strokeStyle = k.rgba(l.c || k.BLUE); ctx.lineWidth = w0; ctx.setLineDash(k.dash(l.st, w0)); strokeSeg(ctx, x1, y1, x2, y2); ctx.setLineDash([]);
    });
    if (sc.TR && !ds.tr) k.trades(Cm);
    if (sc.L && !ds.l) sc.L.forEach(function (z) {
      if (z.x > tp || !num(z.x)) return; var x = XT(z.x); if (x < E.x0 || x > xe) return;
      var b = g.bars[Math.max(0, Math.min(g.n - 1, Math.round(k.lOf(g, z.x))))], v = z.yl === 'ab' ? b.h : z.yl === 'bl' ? b.l : z.y, y = V.Y(v); if (!(y >= R[0] - 1 && y <= R[1] + 1)) return;
      var q = pr(x, y); if (!q) return; one.x = q[0]; one.y = q[1]; k.label(Cp, z);
    });
    X.hits = g.hits;
  }
  /* the strategy's tables, the flat chart's own, in the free part of the view */
  function tables() {
    /* while the cut is on, its card takes the tables' place: one thing to read at a time, and the scene stays where it is */
    var w = X.tbl, cutOn = X.tool === 'cut' && !!X.cut && V.mode === 'one', on = !!(X.g && !cutOn && C.otab && V.mode === 'one' && X.sc.T && X.sc.T.length && !kit().hid(X.g).t && !(P.MDash && P.MDash.state() && P.MDash.state().on));
    if (!on) { if (w) w.hidden = true; pad(cutOn && V.cv.clientWidth > 760 ? V.padR || 278 : 0); return; }
    if (!w) { w = X.tbl = d.createElement('div'); w.className = 'pm-ptbl m3d-ptbl'; V.el.insertBefore(w, K.$('.m3d-top', V.el)); }
    w.hidden = false;
    if (w._sc !== X.sc) { w._sc = X.sc; w.textContent = ''; X.sc.T.forEach(function (t) { var e = kit().tableEl(t, V.cell.cfg.sym, X.sc.lang); e._pos = String(t.pos || 'top_right'); w.appendChild(e); }); }
    var o = V.el.getBoundingClientRect(), top = 8, bot = 8;
    K.$$('.m3d-top, .m3d-tr', V.el).forEach(function (e) { if (e.offsetWidth) top = Math.max(top, e.getBoundingClientRect().bottom - o.top + 4); }); var lg = K.$('.m3d-leg', V.el); if (lg && lg.offsetHeight) bot = o.bottom - lg.getBoundingClientRect().top + 4;
    w.style.top = top + 'px'; w.style.bottom = bot + 'px'; w.style.left = '0'; w.style.right = '0';
    var H = o.height - top - bot, wide = 0, list = Array.prototype.slice.call(w.children), col = {};
    list.forEach(function (e) { var s = /right/.test(e._pos) ? 'r' : /left/.test(e._pos) ? 'l' : 'c'; (col[s] = col[s] || []).push(e); });
    Object.keys(col).forEach(function (s) { var need = col[s].reduce(function (a, e) { return a + e.offsetHeight; }, 0) + 24, f = Math.min(1, H / Math.max(1, need), o.width * 0.42 / Math.max.apply(null, col[s].map(function (e) { return e.offsetWidth || 1; }))); if (f < 0.999) f = Math.max(0.45, f);
      col[s].forEach(function (e) { e.style.transformOrigin = (s === 'r' ? 'right ' : s === 'l' ? 'left ' : 'center ') + (/bottom/.test(e._pos) ? 'bottom' : 'top'); e.style.transform = (s === 'c' ? 'translateX(-50%) ' : '') + (f < 1 ? 'scale(' + f.toFixed(3) + ')' : ''); if (s === 'r' && e.offsetWidth * f > wide) wide = e.offsetWidth * f; }); });
    pad(wide && wide < o.width * 0.45 ? wide + 14 : 0);
  }
  /* the tables get their own room: the scene moves aside by half their width */
  function pad(px) { px = Math.round(px); if ((V.padR || 0) === px) return; V.padR = px; view(); if (V.cam_ !== 'ride' && !X.open) K.goCam(V.cam_ || 'turned', true); }
  function view() { var w = V.cv.clientWidth, h = V.cv.clientHeight; if (!w || !h) return; var m = K.nu() && P.m3u && (V.room || P.m3u.room()); if (m) V.cam.setViewOffset(w, h, (m.r + (V.padR || 0) - m.l) / 2, (m.b - m.t) / 2, w, h); else if (V.padR) V.cam.setViewOffset(w, h, V.padR / 2, 0, w, h); else V.cam.clearViewOffset(); V.cam.updateProjectionMatrix(); V.dirty = true; }

  /* ================================================================ the cut and the ruler */
  var _ray = null, _pt = null;
  /* the point under the pointer: on the price plane when it faces the reader, else on the floor (time) or on the cut (price) */
  function under(mx, my) {
    var H = K.THREE(); if (!_ray) { _ray = new H.Raycaster(); _pt = new H.Vector2(); }
    _pt.set(mx / V.cv.clientWidth * 2 - 1, -my / V.cv.clientHeight * 2 + 1); _ray.setFromCamera(_pt, V.cam);
    var o = _ray.ray.origin, r = _ray.ray.direction, E = V.ext, s, x = null, y = null;
    if (Math.abs(r.z) > 0.16) { s = -o.z / r.z; if (s > 0) { x = o.x + r.x * s; y = o.y + r.y * s; } }
    else if (Math.abs(r.y) > Math.abs(r.x)) { s = (E.floor - o.y) / r.y; if (s > 0) x = o.x + r.x * s; }
    else if (X.cut) { x = V.X(X.cut.c.t + V.colSec / 2); s = (x - o.x) / r.x; if (s > 0) y = o.y + r.y * s; }
    if (x == null || x < E.x0 - 1 || x > E.x1 + 1) return null;
    var t = V.M.t0 + (x + K.WX / 2) / K.WX * (V.M.t1 - V.M.t0), i = colAtT(t); if (i < 0) return null;
    var R = yr(); if (y != null && (y < R[0] || y > R[1])) y = K.clamp(y, R[0], R[1]);
    var c = V.cols[i], p = y == null ? (X.cut ? X.cut.p : c.c) : V.P(y), on = null;
    /* near an exact price of the candle, that price */
    if (y != null) { prep(); var best = 7, xc = V.X(c.t + V.colSec / 2); [['h', c.h], ['l', c.l], ['o', c.o], ['c', c.c]].forEach(function (q) { var a = pr(xc, V.Y(q[1])), b = pr(xc, V.Y(p)); if (a && b && Math.abs(a[1] - b[1]) < best) { best = Math.abs(a[1] - b[1]); on = q[0]; } }); if (on) p = c[on]; }
    return { c: c, i: i, p: p, on: on };
  }
  function colAtT(t) { var a = V.cols, lo = 0, hi = a.length - 1; if (hi < 0) return -1; if (t < a[0].t) return 0; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (a[m].t <= t) lo = m; else hi = m - 1; } return lo; }
  function cutAgain() { if (!X.cut) return; var i = colAtT(X.cut.c.t); X.cut.c = V.cols[i]; X.cut.i = i; if (X.cut.on) X.cut.p = X.cut.c[X.cut.on]; if (X.open) V.cutX = V.X(X.cut.c.t + V.colSec); ladder(); }
  function setTool(k) {
    var was = X.tool; X.tool = was === k ? null : k; X.rule = null;
    if (was === 'cut' || X.tool !== 'cut') { X.pin = false; X.cut = null; section(false); }
    if (X.tool === 'cut') { var i = V.cols.length - 1; X.cut = { c: V.cols[i], i: i, p: V.cols[i].c, on: 'c' }; }
    K.hideTip(); card(); ui(); V.dirty = true;
  }
  function moveCut(q) { if (!q) return; X.cut = q; if (X.open) { V.cutX = V.X(q.c.t + V.colSec); clip(); ladder(); } card(); V.dirty = true; }
  function clip() { var H = K.THREE(); V.renderer.clippingPlanes = V.cutX != null ? [new H.Plane(new H.Vector3(-1, 0, 0), V.cutX)] : []; V.dirty = true; }
  /* the open section: everything after the cut is taken away, and the candle's bought and sold volume at each price stands on the face */
  function section(on) {
    on = !!(on && X.cut); if (on === X.open) return; X.open = on; V.cutX = on ? V.X(X.cut.c.t + V.colSec) : null; clip(); ladder();
    if (on) { X.pin = true; var H = K.THREE(), x = V.cutX, y = V.Y(X.cut.c.c), S = K.WX * 0.42; K.tween(new H.Vector3(x + S * 0.86, y + S * 0.22, S * 0.72), new H.Vector3(x - 3, y, 0), REDUCE && REDUCE.matches ? 1 : 700); }
    else if (V.cam_) K.goCam(V.cam_ === 'ride' ? 'turned' : V.cam_);
    card();
  }
  function ladder() {
    if (X.lad) { V.root.remove(X.lad.m); X.lad.m.material.dispose(); X.lad = null; } (X.ladL || []).forEach(function (l) { if (l.el.parentNode) l.el.parentNode.removeChild(l.el); var i = V.labels.indexOf(l); if (i >= 0) V.labels.splice(i, 1); }); X.ladL = [];
    V.dirty = true; if (!X.open || !X.cut || !V.M.fp) return;
    var c = X.cut.c, M = V.M, n = c.ks.length, mx = 0, j; for (j = 0; j < n; j++) mx = Math.max(mx, c.bs[j], c.ss[j]); if (!mx) return;
    var m = K.boxes(n * 2, K.basic({ transparent: true, opacity: 0.96 })), rh = M.step / (V.ext.hi - V.ext.lo) * K.HY, L = K.DZ * 0.92, x = V.cutX - 0.12, cb = K.col(V.pal.buy), cs = K.col(V.pal.sell);
    for (j = 0; j < n; j++) { var y = V.Y((c.ks[j] + 0.5) * M.step), a = c.bs[j] / mx * L, b = c.ss[j] / mx * L; if (a > 0.01) K.put(m, x, y, a / 2 + 0.04, 0.16, rh * 0.84, a, cb, 0, null); if (b > 0.01) K.put(m, x, y, -b / 2 - 0.04, 0.16, rh * 0.84, b, cs, 0, null); }
    V.root.add(K.done(m)); X.lad = { m: m };
    /* the four fullest prices, in figures */
    var o = []; for (j = 0; j < n; j++) o.push(j); o.sort(function (p, q) { return c.bs[q] + c.ss[q] - c.bs[p] - c.ss[p]; }).slice(0, 4).forEach(function (q, r) {
      var y = V.Y((c.ks[q] + 0.5) * M.step); X.ladL.push(K.label(x, y, c.bs[q] / mx * L + 0.6, K.ltr(K.esc(K.fv(c.bs[q]))), 'm3d-lad b', 8 - r * 0.1), K.label(x, y, -c.ss[q] / mx * L - 0.6, K.ltr(K.esc(K.fv(c.ss[q]))), 'm3d-lad s', 8 - r * 0.1));
    });
  }
  function rowAt(c, p) { if (!V.M.fp) return null; var k = Math.floor(p / V.M.step + 1e-9), lo = 0, hi = c.ks.length - 1; while (lo <= hi) { var m = (lo + hi) >> 1; if (c.ks[m] === k) return [k * V.M.step, (k + 1) * V.M.step, c.bs[m], c.ss[m]]; if (c.ks[m] < k) lo = m + 1; else hi = m - 1; } return [k * V.M.step, (k + 1) * V.M.step, 0, 0]; }
  function stratAt(c) { if (!X.g) return []; var g = X.g, out = [], i = -1, lo = 0, hi = g.ts.length - 1; if (hi < 0 || c.t < g.ts[0]) return out; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (g.ts[m] <= c.t) lo = m; else hi = m - 1; } i = lo;
    g.out.forEach(function (o) { if (o.k === 'p' && !o.e.h && (kit().onPane(o.p.d) || o.e.f) && num(o.p.v[i])) out.push([o.p.t || '', o.p.v[i], kit().rgba(kit().colAt(g, o, o.p.cc, i, o.p.c || kit().BLUE) || '#787b86ff')]); }); return out; }
  /* the card beside the cut: everything exact, in one place */
  function card() {
    var J = P.m3j && K.C().style === 'life' && P.m3j.ready() ? P.m3j : null; if (J) J.cut(X.tool === 'cut' && X.cut && V.mode === 'one' ? X.cut.c.t : null);
    var q = X.card; if (X.tool !== 'cut' || !X.cut || V.mode !== 'one') { if (q) q.hidden = true; return; }
    if (!q) {
      q = X.card = K.h('<div class="m3d-card"><div class="m3d-cb"></div><div class="m3d-cf"><button type="button" class="m3d-ib" data-c="-1"></button><button type="button" class="m3d-ib" data-c="1"></button><button type="button" class="m3d-chip" data-c="open"></button></div></div>');
      V.el.appendChild(q); var bs = K.$$('button', q); bs[0].innerHTML = K.svg('<path d="m15 5-7 7 7 7"/>'); bs[1].innerHTML = K.svg('<path d="m9 5 7 7-7 7"/>'); bs[0].title = T('m3x_prev'); bs[1].title = T('m3x_next'); bs[0].setAttribute('aria-label', T('m3x_prev')); bs[1].setAttribute('aria-label', T('m3x_next'));
      q.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; var v = b.getAttribute('data-c'); if (v === 'open') section(!X.open); else step(+v, 0); });
    }
    q.hidden = false; var u = X.cut, c = u.c, M = V.M, r = K.row, o = V.el.getBoundingClientRect(), tb = 0; K.$$('.m3d-top, .m3d-tr', V.el).forEach(function (e) { if (e.offsetWidth) tb = Math.max(tb, e.getBoundingClientRect().bottom - o.top); }); q.style.top = (tb + 6) + 'px';
    var s = '<div class="m3d-th">' + K.esc(K.ffull(c.t)) + ' · ' + K.esc(K.colName(V.colSec)) + '</div><div class="m3d-big">' + K.ltr(K.esc(K.fp(u.p))) + (u.on ? '<small>' + K.esc(T('m3x_p_' + u.on)) + '</small>' : '') + '</div>';
    s += '<div class="m3d-ohlc" dir="ltr">' + [['O', c.o], ['H', c.h], ['L', c.l], ['C', c.c]].map(function (a) { return '<span>' + a[0] + '</span><b>' + K.esc(K.fp(a[1])) + '</b>'; }).join('') + '</div>';
    if (J) s += '<div class="m3d-th2">' + K.esc(T('m3s_life')) + '</div>' + J.words(c.t);
    var w = rowAt(c, u.p); if (w) { s += '<div class="m3d-th2">' + K.esc(T('m3x_row')) + ' ' + K.ltr(K.esc(K.fp(w[0]) + ' – ' + K.fp(w[1]))) + '</div>' + r(T('m3l_bought'), K.ltr(K.esc(K.fv(w[2]) + ' ' + M.coin)), 'b') + r(T('m3l_sold'), K.ltr(K.esc(K.fv(w[3]) + ' ' + M.coin)), 's'); }
    s += r(T('m3x_colvol'), K.ltr(K.esc(K.fv(c.v) + ' ' + (M.fp ? M.coin : ''))));
    var L = stratAt(c); if (L.length) s += '<div class="m3d-th2">' + K.esc(name()) + '</div>' + L.map(function (a) { return '<div class="m3d-trw"><span dir="auto">' + K.esc(a[0]) + '</span><b style="color:' + a[2] + '">' + K.ltr(K.esc(K.fp(a[1]))) + '</b></div>'; }).join('');
    K.$('.m3d-cb', q).innerHTML = s; var b = K.$('[data-c=open]', q); b.textContent = T(X.open ? 'm3x_shut' : 'm3x_open'); b.classList.toggle('on', X.open); b.setAttribute('aria-pressed', String(X.open));
  }
  function step(dx, dy) { if (!X.cut) return; var i = K.clamp(X.cut.i + dx, 0, V.cols.length - 1), c = V.cols[i], p = X.cut.p, on = X.cut.on; if (dx && on) p = c[on]; if (dy) { p = (Math.floor(p / V.M.step + 1e-9) + dy + 0.5) * V.M.step; on = null; p = K.clamp(p, V.ext.lo, V.ext.hi); } X.pin = true; moveCut({ c: c, i: i, p: p, on: on }); }
  function between(a, b) {
    var t0 = Math.min(a.c.t, b.c.t), t1 = Math.max(a.c.t, b.c.t), v = 0, bu = 0; V.M.base.forEach(function (k) { if (k.t >= t0 && k.t < t1 + V.colSec) { v += k.v || 0; bu += k.tb || 0; } });
    var dt = b.c.t - a.c.t, n = Math.round(Math.abs(dt) / V.M.tfSec), s = Math.abs(dt), dd = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.round(s % 3600 / 60);
    return { dp: b.p - a.p, pc: (b.p / a.p - 1) * 100, n: n, tm: (dd ? dd + 'd ' : '') + (hh ? hh + 'h ' : '') + (mm || (!dd && !hh) ? mm + 'm' : ''), v: v, bu: bu };
  }
  function tools(ctx) {
    var E = V.ext, R = yr(), acc = V.pal.acc;
    if (X.cut) {
      var x = V.X(X.cut.c.t + V.colSec / 2), y = V.Y(X.cut.p), z0 = E.z0, z1 = E.z1, f = [pr(x, E.floor, z1), pr(x, R[1], z1), pr(x, R[1], z0), pr(x, E.floor, z0)];
      ctx.lineWidth = 1; ctx.strokeStyle = acc;
      if (f.every(Boolean)) { ctx.beginPath(); f.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.globalAlpha = X.open ? 0.04 : 0.08; ctx.fillStyle = acc; ctx.fill(); ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1; }
      var line = function (a) { var s = seg.apply(null, a); if (s) { ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); } };
      ctx.setLineDash([4, 3]); line([x, E.floor, 0, x, R[1], 0]); line([E.x0, y, 0, xEnd(), y, 0]); line([E.x0, y, 0, E.x0, y, z0]); line([E.x0, y, z0, xEnd(), y, z0]); line([x, E.floor, 0, x, E.floor, z1]); ctx.setLineDash([]);
      var c = pr(x, y); if (c) { ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(c[0], c[1], 3.5, 0, 6.2832); ctx.fill(); }
      tag(ctx, pr(E.x0, y, z0), K.fp(X.cut.p), 'l'); tag(ctx, pr(x, E.floor, z1), K.ffull(X.cut.c.t), 'b');
    }
    var u = X.rule; if (u && u.a && u.b) {
      var xa = V.X(u.a.c.t + V.colSec / 2), xb = V.X(u.b.c.t + V.colSec / 2), ya = V.Y(u.a.p), yb = V.Y(u.b.p), up = u.b.p >= u.a.p, col = up ? '#2962ff' : '#f23645', q = [pr(xa, ya), pr(xb, ya), pr(xb, yb), pr(xa, yb)];
      if (q.every(Boolean)) {
        ctx.beginPath(); q.forEach(function (a, i) { if (i) ctx.lineTo(a[0], a[1]); else ctx.moveTo(a[0], a[1]); }); ctx.closePath(); ctx.fillStyle = col; ctx.globalAlpha = 0.2; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 1;
        var ym = (ya + yb) / 2, xm = (xa + xb) / 2; [[xm, ya, xm, yb], [xa, ym, xb, ym]].forEach(function (a) { var s = seg(a[0], a[1], 0, a[2], a[3], 0); if (!s) return; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); var an = Math.atan2(s[1][1] - s[0][1], s[1][0] - s[0][0]); if (Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) > 8) { ctx.beginPath(); ctx.moveTo(s[1][0] - 7 * Math.cos(an - 0.5), s[1][1] - 7 * Math.sin(an - 0.5)); ctx.lineTo(s[1][0], s[1][1]); ctx.lineTo(s[1][0] - 7 * Math.cos(an + 0.5), s[1][1] - 7 * Math.sin(an + 0.5)); ctx.stroke(); } });
        var m = between(u.a, u.b), sg = m.dp < 0 ? '−' : '', tx = [K.ltr(sg + K.fp(Math.abs(m.dp)) + ' (' + sg + Math.abs(m.pc).toFixed(2) + '%)'), T('m3x_bars', { n: K.ltr((u.b.c.t < u.a.c.t ? '−' : '') + m.n) }) + ' · ' + K.ltr(m.tm.trim()), T('m3_vol') + ' ' + K.ltr(K.fv(m.v))];
        if (V.M.fp && m.v) tx.push(T('m3l_bought') + ' ' + K.ltr((m.bu / m.v * 100).toFixed(1) + '%'));
        var e = pr(xm, yb); if (e) bubble(ctx, e, tx, col, up);
      }
    }
  }
  function font(px, w) { return (w || 500) + ' ' + px + 'px ' + (X.ff || (X.ff = getComputedStyle(V.el).fontFamily || 'sans-serif')); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function tag(ctx, p, s, side) {
    if (!p) return; ctx.font = font(11.5, 600); var w = ctx.measureText(s).width + 12, h = 20, x = side === 'l' ? p[0] - w - 4 : p[0] - w / 2, y = side === 'l' ? p[1] - h / 2 : p[1] + 3;
    x = K.clamp(x, 4, X.W - w - 4); y = K.clamp(y, 4, X.H - h - 4); X.tags.push([x - 2, y - 2, x + w + 2, y + h + 2]); ctx.fillStyle = V.pal.acc; rr(ctx, x, y, w, h, 5); ctx.fill(); ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = side === 'l' ? 'ltr' : V.el.dir || 'ltr'; ctx.fillText(s, x + w / 2, y + h / 2 + 0.5);
  }
  function bubble(ctx, p, L, col, up) {
    ctx.font = font(12, 500); var w = Math.max.apply(null, L.map(function (s) { return ctx.measureText(s).width; })) + 20, h = L.length * 17 + 10, x = K.clamp(p[0] - w / 2, 6, X.W - w - 6), y = K.clamp(up ? p[1] - h - 10 : p[1] + 10, 6, X.H - h - 6);
    X.tags.push([x, y, x + w, y + h]); ctx.fillStyle = col; rr(ctx, x, y, w, h, 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = V.el.dir || 'ltr'; L.forEach(function (s, i) { ctx.font = font(12, i ? 500 : 700); ctx.fillText(s, x + w / 2, y + 5 + 17 * (i + 0.5)); });
  }
  /* what the pointer does while a tool is on; true = handled, a string = a tooltip, null = nothing here */
  function point(mx, my, ev) {
    if (!sync() || !X || V.mode !== 'one' || !V.cols) return null;
    if (X.tool === 'cut') { if (!X.pin) moveCut(under(mx, my)); return true; }
    if (X.tool === 'rule') { if (X.rule && X.rule.a && !X.rule.done) { var q = under(mx, my); if (q) { X.rule.b = q; V.dirty = true; } } return true; }
    for (var i = X.hits.length - 1; i >= 0; i--) { var h = X.hits[i].r; if (X.face > 0.25 && mx >= h[0] && mx <= h[2] && my >= h[1] && my <= h[3]) return '<div class="m3d-ptt" dir="auto">' + K.esc(X.hits[i].tt) + '</div>'; }
    return null;
  }
  function click(e) {
    if (!sync() || !X || !X.tool || V.mode !== 'one' || !V.cols) return false; var r = V.cv.getBoundingClientRect(), q = under(e.clientX - r.left, e.clientY - r.top); if (!q) return true;
    if (X.tool === 'cut') { if (X.pin && !X.open && e.pointerType === 'mouse') { X.pin = false; moveCut(q); } else { X.pin = true; moveCut(q); } return true; }
    if (!X.rule || X.rule.done) X.rule = { a: q, b: q }; else { X.rule.b = q; X.rule.done = true; } V.dirty = true; return true;
  }
  function key(e) {
    if (!sync() || !X || V.mode !== 'one') return false; var k = e.key;
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (k === 'c' || k === 'C') { setTool('cut'); return true; } if (k === 'm' || k === 'M') { setTool('rule'); return true; }
    if (k === 'Escape' && X.tool) { if (X.tool === 'rule' && X.rule) { X.rule = null; V.dirty = true; } else setTool(X.tool); return true; }
    if (X.tool === 'cut' && /^Arrow/.test(k)) { step(k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0); return true; }
    if (X.tool === 'cut' && k === 'Enter') { section(!X.open); return true; }
    return false;
  }

  /* ================================================================ the row of buttons, the legend, the state */
  function name() { var A = K.A(); return A && A.LANG && A.LANG() === 'fa' ? 'کردستانی مکری استراتژی' : 'Kurdistani Mokri Strategy'; }
  var IC = { strat: '<path d="M3 17 9 9l4 4 8-9"/><path d="M15 4h6v6"/>', cut: '<path d="M12 3v18"/><path d="M5 7l7-3 7 3v10l-7 4-7-4z" stroke-dasharray="3 2.4"/>', rule: '<path d="M3 15 15 3l6 6L9 21z"/><path d="m7 11 2 2M10 8l3 3M13 5l2 2"/>' };
  function ui() {
    if (!sync() || !X) return; var u = X.row || (X.row = K.$('.m3d-xrow', V.el)); if (!u) return;
    if (!u._b) { u._b = 1; u.setAttribute('aria-label', T('m3x_tools')); u.addEventListener('click', function (e) { var b = e.target.closest('[data-x]'); if (b && !b.disabled) act(b.getAttribute('data-x')); }); }
    u.hidden = V.mode !== 'one' || !V.M; if (u.hidden) { tables(); card(); return; }
    var no = X.st === 'no', st = X.st === 'wait' || X.st === 'calc' || X.st === 'none' || X.st === 'err';
    function b(k, tx, on, ic, dis, ti) { return '<button type="button" class="m3d-chip' + (on ? ' on' : '') + '" data-x="' + k + '" aria-pressed="' + !!on + '"' + (dis ? ' disabled' : '') + (ti ? ' title="' + K.esc(ti) + '"' : '') + '>' + (ic ? K.svg(IC[ic]) : '') + K.esc(tx) + '</button>'; }
    var nt = T(past() ? 'm3r_strat' : !tfOk() ? 'm3x_tf' : 'm3x_noMk');
    var s = '<span class="m3d-grp">' + b('ours', name(), C.ours && !no, 'strat', no, no ? nt : T('m3x_nameH'));
    if (C.ours && !no) s += X.sc ? b('corr', T('m3x_corr'), C.corr, null, false, T('m3x_corrH')) + b('otab', T('m3x_tab'), C.otab) : '<span class="m3d-wt"><i></i>' + K.esc(T(X.st === 'err' ? 'm3x_err' : 'm3x_calc')) + '</span>';
    s += '</span><span class="m3d-sep"></span><span class="m3d-grp">' + b('cut', T('m3x_cut'), X.tool === 'cut', 'cut', false, T('m3x_cutH')) + b('rule', T('m3x_rule'), X.tool === 'rule', 'rule', false, T('m3x_ruleH')) + '</span>';
    if (u._s !== s) { u._s = s; u.innerHTML = s; } V.cv.classList.toggle('m3d-tool', !!X.tool); V.el.classList.toggle('strat', !!X.sc);
    tables(); card();
  }
  function act(a) {
    if (a === 'cut' || a === 'rule') return setTool(a);
    if (a === 'ours') { C.ours = !C.ours; K.save(); read(); ui(); return; }
    if (a === 'corr') { C.corr = !C.corr; K.save(); K.rebuild(); if (C.corr && X.near) { V.cam_ = 'turned'; K.goCam('turned'); K.paintUi(); } return; }
    if (a === 'otab') { C.otab = !C.otab; K.save(); ui(); }
  }
  function legend(it, sw) {
    if (sync() && X && past() && C.ours) it.push('<span class="m3d-li m3d-lt">' + K.esc(T('m3r_strat')) + '</span>');
    if (!sync() || !X || !X.sc) return;
    if (C.corr && X.corN) { it.push(sw(GREEN, T('m3x_lgP')), sw(RED, T('m3x_lgL'))); it.push('<span class="m3d-li m3d-lt">' + K.esc(T('m3x_lgD', { p: K.ltr((+X.corRef.toPrecision(3)) + '%') })) + '</span>'); }
    var sp = ours().spot && ours().spot(V.cell.cfg.sym); if (sp) it.push('<span class="m3d-li m3d-lt">' + K.esc(T('oursSpotH', { s: sp })) + '</span>');
  }

  P.m3x = {
    init: function (k) { K = k; T = k.T; Object.assign(k.anc, { 'm3d-res': [0, -1], 'm3d-dep': [0, -0.5], 'm3d-lad': [-0.5, -0.5] }); },
    enter: function () { if (!sync()) return; if (!X) { X = fresh(); X.timer = setInterval(function () { if (!d.hidden) read(); }, 2500); } if (X.st === 'off') read(); },
    build: function () { if (sync() && X) build(); },
    rects: function () { return X && X.tags || []; },
    lock: function () { return !!(sync() && X && X.sc); },
    margin: function () { return sync() && X && X.sc ? K.WX * 0.05 : 0; },
    legend: legend, paint: paint, view: function () { if (sync()) view(); }, ui: ui, point: point, click: click, key: key,
    resize: function () { if (sync() && X) { view(); setTimeout(function () { if (sync() && X && V.mode === 'one') { tables(); card(); } }, 0); } },
    snap: function (g, w, h, k) {
      if (!sync() || !X) return; if (X.ov) g.drawImage(X.ov, 0, 0, w, h); var t = X.tbl; if (!t || t.hidden) return; var o = V.cv.getBoundingClientRect();
      K.$$('table', t).forEach(function (e) { var f = e.getBoundingClientRect().width / (e.offsetWidth || 1); K.$$('td', e).forEach(function (c) { var r = c.getBoundingClientRect(), s = getComputedStyle(c); if (!r.width) return; var x = (r.left - o.left) * k, y = (r.top - o.top) * k; g.fillStyle = s.backgroundColor; g.fillRect(x, y, r.width * k, r.height * k); if (!c.textContent.trim()) return; g.save(); g.beginPath(); g.rect(x, y, r.width * k, r.height * k); g.clip(); g.fillStyle = s.color; g.font = s.fontWeight + ' ' + parseFloat(s.fontSize) * f * k + 'px ' + s.fontFamily; g.direction = s.direction; g.textBaseline = 'middle'; g.textAlign = 'center'; var L = c.textContent.split('\n'); L.forEach(function (q, i) { g.fillText(q, x + r.width * k / 2, y + r.height * k * (i + 0.5) / L.length); }); g.restore(); }); });
    },
    close: function () { if (X) { clearInterval(X.timer); X = null; } },
    /* for the tests */
    state: function () {
      if (!sync() || !X) return null; return { st: X.st, same: !!(X.sc && X.sc === ours().sceneOf(SID, V.cell.cfg.sym, V.cell.cfg.tf, langOf()).sc), trades: X.tr.map(function (t) { return { et: t.et, ep: t.ep, xt: t.xt, net: t.net, side: t.side, legs: t.legs.length }; }), cor: X.corN || 0, tool: X.tool,
        cut: X.cut && { t: X.cut.c.t, p: X.cut.p, on: X.cut.on }, open: X.open, rule: X.rule && X.rule.b ? between(X.rule.a, X.rule.b) : null, tbl: X.tbl && !X.tbl.hidden ? X.tbl.children.length : 0, hits: X.hits.length, foc: C.foc, face: X.face, clip: V.renderer ? V.renderer.clippingPlanes.length : 0, lad: X.lad ? X.lad.m.count : 0 };
    },
    at: at, trades: trades, under: function (x, y) { return sync() ? under(x, y) : null; }, screen: function (t, p) { if (!sync()) return null; prep(); return pr(XT(t), V.Y(p)); }
  };
})();
