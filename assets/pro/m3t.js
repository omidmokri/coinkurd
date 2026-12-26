/* Two more pictures of the 3D view of /market/, loaded by m3d.js when the reader opens one of them.
   Author: Omid Dabbaghchi Mokri
     fan     every finished trade of Kurdistani Mokri Strategy on this chart, laid over the others from one entry point: candles since the entry to the right, per cent in
             the trade's own direction upwards, the newest in front. In front of them the middle half of the winners and of the losers, and how far the winners first went
             the wrong way. It reads the entries and exits the flat chart already draws (P.m3x.trades) and the chart's own candles, nothing else. Counted, never forecast.
     plan    the reader's own ODM plan before the entry, as a body in front of the price: entry, stop and targets, as deep as the share of the position that is still open
             there, and the walls and shared levels it would run into. The plan's numbers come from ODM itself (P.odm.plan), the walls from the open order book. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3t) return;
  var K = null, S = null, L = null, gen = 0, timer = 0;
  var SID = 'our_kurdistanimokristrategy';
  function T(k, a) { return K.T(k, a); }
  function ltr(s) { return K.ltr(K.esc(s)); }
  function pc(v, d) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 1 : d) + '%'; }
  function qt(a, q) { if (!a.length) return NaN; a = a.slice().sort(function (x, y) { return x - y; }); var i = (a.length - 1) * q, f = Math.floor(i); return a[f] + (a[Math.min(a.length - 1, f + 1)] - a[f]) * (i - f); }
  function put(m, x, y, z, sx, sy, sz, c, inf) { K.put(m, x, y, z, sx, sy, sz, c, 0, inf); }
  function near(b, t) { var a = 0, z = b.length - 1; if (z < 0 || t < b[0].t) return -1; while (a < z) { var m = (a + z + 1) >> 1; if (b[m].t <= t) a = m; else z = m - 1; } return a; }

  /* ================================================================ the trades from one entry point */
  /* the road of each trade in per cent of its entry, in its own direction. The candle of the entry and the one of the exit also hold prices from before and after the trade, and
     nobody can tell them apart: there only the close (the exit's own price) counts, so "went against" is at least this much */
  function shape(trades, bars, cs) {
    var out = [], left = 0, open = 0, off = 0, at = P.m3x.at;
    trades.forEach(function (t) {
      if (t.open || t.net == null || !isFinite(t.net)) { open++; return; } var i0 = near(bars, t.et), i1 = near(bars, t.xt); if (i0 < 0 || i1 < i0 || bars[i0].t + cs <= t.et) { left++; return; }
      if (t.ep > bars[i0].h * 1.002 || t.ep < bars[i0].l * 0.998) off++;
      var v = [0], bad = 0, best = 0, i, b, x; for (i = i0; i < i1; i++) { b = bars[i]; x = at(t, b.t + cs - 1, b.c); v.push(x); bad = Math.min(bad, x); best = Math.max(best, x);
        if (i > i0 || t.et <= b.t) { bad = Math.min(bad, at(t, b.t - 1, t.side > 0 ? b.l : b.h)); best = Math.max(best, at(t, b.t - 1, t.side > 0 ? b.h : b.l)); } }
      v.push(t.net); bad = Math.min(bad, t.net); best = Math.max(best, t.net); out.push({ t: t, v: v, n: v.length - 1, xp: t.legs.reduce(function (s, l) { return s + l.q * l.xp; }, 0) / t.q, bad: bad, best: best, win: t.net > 0 });
    });
    var W = out.filter(function (x) { return x.win; }), Z = out.filter(function (x) { return !x.win; }), f = function (A, k) { return A.map(function (x) { return x[k]; }); };
    return { all: out, W: W, L: Z, left: left, open: open, w50: qt(f(W, 'bad'), 0.5), w90: qt(f(W, 'bad'), 0.1), l50: qt(f(Z, 'bad'), 0.5), lb50: qt(f(Z, 'best'), 0.5), n: Math.max(8, Math.round(qt(f(out, 'n'), 0.85) || 8)), off: off };
  }
  /* the chart holds the newest candles only: read as many older ones as the last 120 finished trades need, eight pages at the most (five on a phone) */
  function older(V, c, tr) {
    var cs = c.tfSec(), b = c.bars, dn = tr.filter(function (t) { return !t.open; }), a = dn[Math.max(0, dn.length - 120)], M = V.M; if (!a || !M || !M.pair) return Promise.resolve(b);
    var from = Math.max(Math.floor(a.et / cs) * cs - cs, b[0].t - (K.M ? 5 : 8) * 1000 * cs); if (from >= b[0].t) return Promise.resolve(b);
    return Promise.resolve(M.src || K.pickSrc()).then(function (src) { return K.klines(M.pair, c.cfg.tf, from, b[0].t, function (i, n) { K.loading(true, T('m3t_load'), i / n); }, src || 's', true); }).then(function (o) { return o.filter(function (x) { return x.t < b[0].t; }).concat(b); }).catch(function () { return b; });
  }
  function enterFan() {
    var V = K.V(), my = ++gen, O = P.ind && P.ind.OURS, c = V.cell, t0 = Date.now(); clean();
    if (['15m', '1h', '4h', '1d'].indexOf(c.cfg.tf) < 0 || !O) { K.msg(T('m3t_tf')); return; }
    K.loading(true, T('m3t_load'), null);
    (function look() {
      if (my !== gen || K.V() !== V || V.mode !== 'fan') return; var r = null; try { r = O.avail(SID, c.cfg.sym, c.cfg.tf) && O.sceneOf(SID, c.cfg.sym, c.cfg.tf, null); } catch (e) { }
      if (r && r.sc && r.sc.TR && r.sc.TR.length && c.bars && c.bars.length) {
        var tr = P.m3x.trades(r.sc.TR); older(V, c, tr).then(function (bars) { if (my !== gen || K.V() !== V || V.mode !== 'fan') return; K.loading(false); S = shape(tr, bars, c.tfSec()); if (S.all.length < 5) { S = null; K.msg(T('m3t_few')); return; } show(buildFan); }); return; }
      if (Date.now() - t0 > 45000 || (r && r.st === 'no')) { K.loading(false); K.msg(T('m3t_none'), function () { K.msg(''); enterFan(); }); return; } timer = setTimeout(look, 600);
    })();
  }
  function buildFan() {
    var V = K.V(), THREE = K.THREE(), pal = V.pal, root = V.root, WX = K.WX, HY = K.HY * (K.M ? 0.9 : 1.32), A = S.all.slice().sort(function (a, b) { return b.t.et - a.t.et; }), n = A.length, N = S.n, gap = K.clamp((K.M ? 44 : 60) / n, 0.16, 3), zb = -(n + 1) * gap - 2;
    var ends = A.map(function (x) { return x.v[Math.min(N, x.n)]; }).concat(A.map(function (x) { return x.bad; })), lo = Math.min(-0.5, qt(ends, 0.02)), hi = Math.max(0.5, qt(ends.concat(A.map(function (x) { return x.best; })), 0.97)), pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    F = { A: A, one: null, pin: null };
    var X = function (h) { return Math.min(h, N) / N * WX - WX / 2; }, Y = function (v) { return ((K.clamp(v, lo, hi) - lo) / (hi - lo) - 0.5) * HY; }, fl = -HY / 2 - 1, cU = K.col(pal.up), cD = K.col(pal.dn), bg = K.col(pal.bg);
    V.X = X; V.Y = Y; V.ext = { x0: -WX / 2, x1: WX / 2 + (K.M ? WX * 0.08 : 4), y0: -HY / 2, y1: HY / 2, z0: zb, z1: 4, floor: fl, ah: 0, lo: lo, hi: hi };
    var pos = []; K.niceTicks(lo, hi, K.M ? 5 : 8).forEach(function (v) { pos.push(-WX / 2, Y(v), zb, WX / 2, Y(v), zb, -WX / 2, Y(v), zb, -WX / 2, Y(v), 3); K.label(-WX / 2 - 0.8, Y(v), 3, v ? ltr(pc(v, Math.abs(v) < 1 ? 1 : 0)) : '<b>' + K.esc(T('m3t_zero')) + '</b>', 'm3d-px', v ? 12 : 13); });
    K.niceTicks(0, N, K.M ? 4 : 7).forEach(function (h) { if (h > N) return; pos.push(X(h), fl, 3, X(h), fl, zb); K.label(X(h), fl, 3.8, h ? ltr(String(h)) + ' ' + K.esc(T('m3t_c')) : K.esc(T('m3t_entry')), 'm3d-day', h ? 3 : 11); });
    root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.5 })); root.add(K.lines([-WX / 2, Y(0), zb, WX / 2, Y(0), zb, -WX / 2, Y(0), 3, WX / 2, Y(0), 3, -WX / 2, Y(0), 3, -WX / 2, Y(0), zb], null, { color: pal.text, opacity: 0.5 }));
    /* every trade: its road, and a dot where it was closed */
    var seg = [], sc = [], dot = K.boxes(n, K.basic()), hit = K.boxes(n, K.basic({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    A.forEach(function (x, k) {
      var z = -(k + 1) * gap - 1, far = k / n, c = K.mix(x.win ? cU : cD, bg, 0.04 + Math.pow(far, 0.8) * 0.56), m = Math.min(N, x.n), inf = { k: 'x', x: x, html: tradeHtml };
      for (var i = 1; i <= m; i++) { if ((x.v[i - 1] >= hi && x.v[i] >= hi) || (x.v[i - 1] <= lo && x.v[i] <= lo)) continue; seg.push(X(i - 1), Y(x.v[i - 1]), z, X(i), Y(x.v[i]), z); sc.push(c.r, c.g, c.b, c.r, c.g, c.b); }
      if (x.n > N) return;      /* it ran on past the right edge: no closing dot there */
      put(dot, X(m), Y(x.v[m]), z, 0.75, 0.75, 0.3, c, inf); put(hit, X(m), Y(x.v[m]), z, 2.4, 2.4, 0.4, cU, inf);
    });
    F.fade = []; var all = K.lines(seg, sc, { opacity: pal.light ? 0.85 : 0.72 }); dim(all); dim(K.done(dot)); root.add(K.done(hit)); F.z = function (k) { return -(k + 1) * gap - 1; };
    ages(A, gap, fl);
    /* the middle half of each side, as long as at least a third of it (and five) are still open */
    var side = []; [[S.W, cU], [S.L, cD]].forEach(function (g, j) {
      var G = g[0], min = Math.max(5, G.length / 3), a = [], line = [], z = 2 + j * 0.4, p = null; if (G.length < 5) return;
      for (var h = 0; h <= N; h++) { var v = G.filter(function (x) { return x.n >= h; }).map(function (x) { return x.v[h]; }); if (v.length < min) break; var q = [X(h), Y(qt(v, 0.25)), Y(qt(v, 0.75)), Y(qt(v, 0.5))]; if (p) { a.push(p[0], p[1], z, q[0], q[1], z, q[0], q[2], z, p[0], p[1], z, q[0], q[2], z, p[0], p[2], z); line.push([p[0], p[3], q[0], q[3]]); } p = q; }
      if (!a.length) return; var gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); dim(new THREE.Mesh(gg, K.basic({ color: g[1], transparent: true, opacity: pal.light ? 0.2 : 0.24, depthWrite: false, side: THREE.DoubleSide }))); thick(line, z + 0.1, 0.55, g[1]); side.push({ y: line[line.length - 1][3], x: line[line.length - 1][2], z: z + 0.2, c: g[1], cls: j ? 'dn' : 'up', b: T(j ? 'm3t_nL' : 'm3t_nW'), s: K.M ? '' : T('m3t_nBand'), pri: 14 - j });
    });
    /* how far the winners first went the wrong way */
    [[S.w50, 'm3t_n50', cU, 12], [S.w90, 'm3t_n90', cU, 11]].forEach(function (q) { if (!isFinite(q[0]) || q[0] > -0.005 || S.W.length < 5) return; var y = Y(q[0]), D = []; for (var i = 0; i < 60; i++) D.push(-WX / 2 + i * WX / 60, y, 3, -WX / 2 + (i + 0.55) * WX / 60, y, 3); dim(K.lines(D, null, { color: q[2], opacity: 0.95 })); side.push({ y: y, x: WX / 2, z: 3, c: cU, cls: 'up', b: pc(q[0]), s: K.M && q[3] < 12 ? '' : T(q[1]), pri: q[3], ltr: 1, off: K.M && q[3] < 12 }); });
    names(side, HY);
    /* one thin line and its dot, named where there is room: the highest close that is still inside the picture */
    var tp = null; A.forEach(function (x, k) { if (x.n > N || x.n < N * 0.25 || x.v[x.n] > hi) return; if (!tp || x.v[x.n] > tp.x.v[tp.x.n]) tp = { x: x, k: k }; }); if (tp && !K.M) K.label(X(tp.x.n), Y(tp.x.v[tp.x.n]), F.z(tp.k), K.esc(T('m3t_nDot')), 'm3d-call m3d-nm', 9, null, { side: 't' });
    F.X = X; F.Y = Y; F.N = N; F.lo = lo; F.hi = hi; F.cU = cU; F.cD = cD;
    floorOf(fl, zb);
  }
  function thick(L0, z, w, c) {
    var THREE = K.THREE(), m = K.boxes(L0.length, K.basic()), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(0, 0, 1), p = new THREE.Vector3(), s = new THREE.Vector3();
    L0.forEach(function (l, i) { var dx = l[2] - l[0], dy = l[3] - l[1], len = Math.sqrt(dx * dx + dy * dy); Q.setFromAxisAngle(A, Math.atan2(dy, dx)); p.set((l[0] + l[2]) / 2, (l[1] + l[3]) / 2, z); s.set(len + w * 0.4, w, 0.2); M4.compose(p, Q, s); m.setMatrixAt(i, M4); m.setColorAt(i, c); m.userData.t[i] = 0; m.count = i + 1; }); dim(K.done(m)); return m;
  }
  /* what steps back when one trade is looked at */
  var F = null;
  function dim(o) { o.material.transparent = true; o.userData.op = o.material.opacity; if (F && F.fade) F.fade.push(o); K.V().root.add(o); return o; }
  /* the names stand in the free room at the right, one under the other, each with a line back to what it names */
  function names(L0, HY) {
    var V = K.V(), WX = K.WX, step = HY * (K.M ? 0.1 : 0.105), A = L0.filter(function (q) { return !q.off; }).sort(function (a, b) { return b.y - a.y; }), x1 = WX / 2 + (K.M ? 0.8 : 2.4), pos = [], cs = []; A.forEach(function (q) { q.at = q.y; });
    for (var r = 0; r < 40; r++) for (var i = 1; i < A.length; i++) { var o = step - (A[i - 1].at - A[i].at); if (o > 0) { A[i - 1].at += o / 2; A[i].at -= o / 2; } }
    /* the lowest part of the right side belongs to the dates along the depth */
    var lift = Math.max(0, -HY * 0.06 - (A.length ? A[A.length - 1].at : 0)); A.forEach(function (q) { q.at += lift; });
    A.forEach(function (q) { pos.push(q.x, q.y, q.z, WX / 2 + (K.M ? 0.2 : 0.8), q.at, 3, WX / 2 + (K.M ? 0.2 : 0.8), q.at, 3, x1 - 0.3, q.at, 3); for (var k = 0; k < 4; k++) cs.push(q.c.r, q.c.g, q.c.b); K.label(x1, q.at, 3, '<b class="' + q.cls + '">' + (q.ltr ? ltr(q.b) : K.esc(q.b)) + '</b> <small>' + K.esc(q.s) + '</small>', 'm3d-dy m3d-nmr', q.pri); });
    if (pos.length) dim(K.lines(pos, cs, { opacity: 0.55 }));
  }
  /* the dates along the depth: the newest trade in front, the oldest at the back */
  function day(t) { var l = (document.documentElement.getAttribute('lang') || 'en').split('-')[0], j = P.app && P.app.st().cal === 'jalali', z = P.app && P.app.st().tz;
    /* browsers know no Kurdish month names */
    if (l === 'ckb' && !j) try { var q = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: z && z !== 'local' ? z : undefined }).formatToParts(new Date(t * 1000)), g = function (k) { return q.filter(function (x) { return x.type === k; })[0].value; }; return g('day') + 'ی ' + ['کانوونی دووەم', 'شوبات', 'ئازار', 'نیسان', 'ئایار', 'حوزەیران', 'تەممووز', 'ئاب', 'ئەیلوول', 'تشرینی یەکەم', 'تشرینی دووەم', 'کانوونی یەکەم'][+g('month') - 1] + 'ی ' + g('year'); } catch (e) { }
    try { return new Intl.DateTimeFormat((l === 'fa' ? 'fa-IR' : l === 'ckb' ? 'ckb-IQ' : l) + '-u-ca-' + (j ? 'persian' : 'gregory') + '-nu-latn', { day: 'numeric', month: 'short', year: 'numeric', timeZone: z && z !== 'local' ? z : undefined }).format(new Date(t * 1000)); } catch (e) { return new Date(t * 1000).toISOString().slice(0, 10); } }
  function ages(A, gap, fl) {
    var n = A.length, WX = K.WX, m = K.M ? 3 : n * gap > 40 ? 5 : 4, pos = [], seen = ''; for (var i = 0; i < m; i++) { var k = Math.round(i * (n - 1) / (m - 1)), z = -(k + 1) * gap - 1, s = day(A[k].t.et); if (s === seen) continue; seen = s; pos.push(WX / 2, fl, z, WX / 2 + 1.4, fl, z);
      K.label(WX / 2 + 1.8, fl, z, (i === 0 ? '<small>' + K.esc(T('m3t_new')) + '</small> ' : i === m - 1 ? '<small>' + K.esc(T('m3t_old')) + '</small> ' : '') + K.esc(s), 'm3d-dy m3d-age', i === 0 || i === m - 1 ? 8 : 4); }
    pos.push(WX / 2, fl, 3, WX / 2, fl, -(n + 1) * gap - 2); K.V().root.add(K.lines(pos, null, { color: K.V().pal.text, opacity: 0.35 }));
  }

  /* ================================================================ one trade, under the pointer or held by a click */
  function near2(mx, my) {
    var V = K.V(), f = F; if (!f || !f.X || V.mode !== 'fan') return null; var W = V.cv.clientWidth, H = V.cv.clientHeight, key = [W, H].concat(Array.prototype.slice.call(V.cam.matrixWorld.elements).map(function (q) { return q.toFixed(3); })).join();
    if (f.key !== key) { f.key = key; var p = new (K.THREE().Vector3)(); V.cam.updateMatrixWorld(); f.scr = f.A.map(function (x, k) { var m = Math.min(f.N, x.n), a = new Float32Array((m + 1) * 2), z = f.z(k); for (var i = 0; i <= m; i++) { p.set(f.X(i), f.Y(x.v[i]), z).project(V.cam); a[i * 2] = (p.x + 1) / 2 * W; a[i * 2 + 1] = (1 - p.y) / 2 * H; } return a; }); }
    var best = null, bd = K.M ? 18 : 8; f.scr.forEach(function (a, k) { for (var i = 2; i < a.length; i += 2) { var x0 = a[i - 2], y0 = a[i - 1], dx = a[i] - x0, dy = a[i + 1] - y0; if (Math.min(x0, a[i]) - bd > mx || Math.max(x0, a[i]) + bd < mx) continue; var s = K.clamp(((mx - x0) * dx + (my - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1), q = Math.hypot(mx - x0 - dx * s, my - y0 - dy * s); if (q < bd - 0.01) { bd = q; best = k; } } });
    return best;
  }
  function look1(k) {
    var V = K.V(), f = F; if (!f || f.one === k) return; f.one = k; if (f.hl) { f.hl.forEach(function (o) { V.root.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.dispose) o.dispose(); }); f.hl = null; } if (f.tag) { f.tag.el.remove(); V.labels.splice(V.labels.indexOf(f.tag), 1); f.tag = null; }
    f.fade.forEach(function (o) { o.material.opacity = o.userData.op * (k == null ? 1 : 0.16); }); V.lab.classList.toggle('m3d-hush', k != null); V.dirty = true; if (k == null) return;
    var x = f.A[k], m = Math.min(f.N, x.n), z = f.z(k), c = x.win ? f.cU : f.cD, L = [], i, was = f.fade; for (i = 1; i <= m; i++) { if ((x.v[i - 1] >= f.hi && x.v[i] >= f.hi) || (x.v[i - 1] <= f.lo && x.v[i] <= f.lo)) continue; L.push([f.X(i - 1), f.Y(x.v[i - 1]), f.X(i), f.Y(x.v[i])]); }
    f.fade = null; var r = thick(L, z, 0.5, c); f.fade = was; f.hl = [r]; if (x.n <= f.N) { var b = K.boxes(1, K.basic()); put(b, f.X(m), f.Y(x.v[m]), z, 1.4, 1.4, 0.4, c); V.root.add(K.done(b)); f.hl.push(b); } K.onTop(f.hl);
    f.tag = K.label(f.X(m), f.Y(K.clamp(x.v[m], f.lo, f.hi)), z, '<b class="' + (x.win ? 'up' : 'dn') + '">' + ltr(pc(x.t.net, 2)) + '</b>', 'm3d-call m3d-nm on', 40, null, { side: x.win ? 't' : 'b' });
  }
  function pin(k) { if (!F) return; F.pin = k; look1(k); K.hideTip(); card(); K.V().uiAt = (K.V().uiAt || 0) + 1; K.V().dirty = true; }
  /* to the candle of the entry on the flat chart */
  function toChart(t) { var c = K.V().cell; K.close(); if (P.app && P.app.goDate) setTimeout(function () { try { P.app.goDate(c, Math.round((t.et + (t.xt || t.et)) / 2)); } catch (e) { } }, 60); }
  function floorOf(fl, zb) { var V = K.V(), THREE = K.THREE(), f = new THREE.Mesh(new THREE.PlaneGeometry(K.WX + 4, 4 - zb), K.basic({ color: V.pal.grid, transparent: true, opacity: V.pal.gridA * 0.35, depthWrite: false, side: THREE.DoubleSide })); f.rotation.x = -Math.PI / 2; f.position.set(0, fl - 0.13, (4 + zb) / 2); V.root.add(f); K.legend(); V.dirty = true; }
  function tradeHtml() {
    var x = this.x, t = x.t; return '<div class="m3d-th">' + K.esc(T(t.side > 0 ? 'm3x_long' : 'm3x_short')) + ' · ' + K.esc(K.ffull(t.et)) + '</div>' + K.row(T('m3x_in'), ltr(K.fp(t.ep))) + K.row(T(t.legs.length > 1 ? 'm3t_xavg' : 'm3x_out'), ltr(K.fp(x.xp))) + K.row(T('m3x_res'), ltr(pc(t.net, 2)), t.net > 0 ? 'g' : 'r') + (F && F.pin == null ? '<div class="m3d-tn">' + K.esc(T('m3t_tap')) + '</div>' : '');
  }
  function oneHtml(x) {
    var t = x.t, r = function (k, v, c) { return K.row(T(k), v, c); }; return '<div class="m3d-th">' + K.esc(T(t.side > 0 ? 'm3x_long' : 'm3x_short')) + ' · ' + K.esc(T(x.win ? 'm3t_win' : 'm3t_loss')) + '<button type="button" class="m3t-x" data-t="x" aria-label="' + K.esc(T('m3t_x')) + '">×</button></div>' +
      r('m3x_in', K.esc(K.ffull(t.et))) + r('m3t_pin', ltr(K.fp(t.ep))) + r('m3x_out', K.esc(K.ffull(t.xt))) + r(t.legs.length > 1 ? 'm3t_xavg' : 'm3t_pout', ltr(K.fp(x.xp))) + r('m3x_res', ltr(pc(t.net, 2)), t.net > 0 ? 'up' : 'dn') + '<div class="m3t-2">' + r('m3x_worst', ltr(pc(x.bad, 2))) + r('m3t_len', ltr(String(x.n))) + '</div>' + '<button type="button" class="m3t-go" data-t="go">' + K.esc(T('m3t_go')) + '</button>';
  }

  /* ================================================================ the reader's own plan */
  function readPlan(c) {
    var raw = null, a, p; try { raw = JSON.parse(localStorage.getItem('ek_pro_odm')); } catch (e) { } if (!raw || !P.odm || !P.odmInputs) return null; if (raw.sym && raw.sym !== c.cfg.sym) return { other: raw.sym };
    try { a = P.odm.atr(c.bars, +(raw.stop && raw.stop.len) || 14); p = P.odm.plan(P.odmInputs(raw, a)); } catch (e) { return null; }
    return p && !p.err && p.avg > 0 && p.stop > 0 && p.exits && p.exits.length ? p : null;
  }
  function enterPlan() {
    var V = K.V(), my = ++gen, c = V.cell, sym = c.cfg.sym, ok = function () { return my === gen && K.V() === V && V.mode === 'plan'; }; clean();
    K.loading(true, T('m3t_loadP'), null); if (P.odmxLoad && !P.odm) try { P.odmxLoad(); } catch (e) { }
    var p = readPlan(c); if (!p || p.other) { K.loading(false); K.msg(p && p.other ? T('m3t_other', { s: p.other }) : T('m3t_noplan')); return; }
    var pair = V.M && V.M.pair, walls = pair && /^(BTC|ETH|SOL)USDT$/.test(pair) ? fetch('https://walls.77-216-236-152.sslip.io/walls?s=' + pair).then(function (r) { return r.json(); }).then(function (j) { return (j.stand || []).filter(function (w) { return w && w.p > 0 && w.u > 0; }); }).catch(function () { return null; }) : Promise.resolve(null);
    var lev = K.load('m3m').then(function (y) { return y ? P.m3m.shared(sym) : null; }).catch(function () { return null; });
    Promise.all([walls, lev]).then(function (r) { if (!ok()) return; K.loading(false); L = { p: p, walls: r[0], lev: r[1], sym: sym }; meetAll(); show(buildPlan); });
  }
  /* what stands between the entry and each target, nearest first; a wall counts where it stands against the trade */
  function meetAll() {
    var p = L.p, up = p.long ? 1 : -1, a = p.avg, far = p.exits.reduce(function (m, x) { return up * (x.p - m) > 0 ? x.p : m; }, a), it = [];
    (L.walls || []).forEach(function (w) { if (w.s === (p.long ? 'a' : 'b') && up * (w.p - a) > 0 && up * (far - w.p) >= 0) it.push({ k: 'w', p: w.p, u: w.u, t: w.t }); });
    (L.lev || []).forEach(function (m) { if (up * (m.p - a) > 0 && up * (far - m.p) >= 0) it.push({ k: 'l', p: m.p, n: m.n, m: m }); });
    it.sort(function (x, y) { return up * (x.p - y.p); }); L.it = it; L.up = up; L.far = far;
    var from = a; L.tp = p.exits.slice().sort(function (x, y) { return up * (x.p - y.p); }).map(function (x) { var i = it.filter(function (q) { return up * (q.p - from) > 0 && up * (x.p - q.p) >= 0; }); from = x.p; return { x: x, it: i }; });
  }
  function buildPlan() {
    var V = K.V(), THREE = K.THREE(), pal = V.pal, root = V.root, WX = K.WX, HY = K.HY * (K.M ? 0.95 : 1.3), p = L.p, c = V.cell, nb = K.M ? 40 : 80, bars = c.bars.slice(-nb), cs = c.tfSec(), xn = -WX / 2 + WX * 0.52, xe = WX / 2, Dm = 24, zb = -5;
    var lo = Math.min(p.stop, L.far, p.deep || p.avg), hi = Math.max(p.stop, L.far, p.deep || p.avg); bars.slice(-Math.round(nb * 0.6)).forEach(function (b) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); }); var pad = (hi - lo) * 0.07; lo -= pad; hi += pad;
    for (var j0 = bars.length - 1; j0 > 0 && bars[j0 - 1].l >= lo && bars[j0 - 1].h <= hi; j0--); bars = bars.slice(Math.min(j0, bars.length - 12)); nb = bars.length;      /* the way here, as far back as it fits the plan's own prices */
    var Y = function (v) { return ((K.clamp(v, lo, hi) - lo) / (hi - lo) - 0.5) * HY; }, X = function (i) { return -WX / 2 + (i + 0.5) / nb * (xn + WX / 2); }, fl = -HY / 2 - 1, cU = K.col(pal.up), cD = K.col(pal.dn), acc = K.col(pal.acc);
    V.X = function () { return 0; }; V.Y = Y; V.ext = { x0: -WX / 2, x1: xe + (K.M ? WX * 0.32 : 6), y0: -HY / 2, y1: HY / 2, z0: zb, z1: Dm * 0.6, floor: fl, ah: 0, lo: lo, hi: hi };
    var pos = []; K.niceTicks(lo, hi, K.M ? 5 : 8).forEach(function (v) { pos.push(-WX / 2, Y(v), zb, xe, Y(v), zb); K.label(-WX / 2 - 0.8, Y(v), zb, ltr(K.fp(v).replace(/\.0+$/, '')), 'm3d-px', 12); });
    pos.push(xn, fl, Dm * 0.6, xn, fl, zb, xn, fl, zb, xn, HY / 2, zb); root.add(K.lines(pos, null, { color: pal.grid, opacity: pal.gridA * 1.5 }));
    var body = K.boxes(nb, K.lam()), wick = K.boxes(nb, K.basic()), cw = (xn + WX / 2) / nb; bars.forEach(function (b, i) { if (b.h < lo || b.l > hi) return; var u = b.c >= b.o, k = u ? cU : cD; put(body, X(i), (Y(b.o) + Y(b.c)) / 2, 0, cw * 0.68, Math.max(0.1, Math.abs(Y(b.o) - Y(b.c))), 1.2, k); put(wick, X(i), (Y(b.h) + Y(b.l)) / 2, 0, 0.16, Math.max(0.05, Y(b.h) - Y(b.l)), 0.16, k); }); K.onTop([wick, body]); root.add(K.done(body)); root.add(K.done(wick));
    /* the body of the plan: as deep as the share of the position that is still open there */
    function vol(a, b, share, color, op) { var y = (Y(a) + Y(b)) / 2, h = Math.max(0.15, Math.abs(Y(a) - Y(b))), dz = Math.max(1, Dm * share), g = new THREE.BoxGeometry(xe - xn, h, dz), m = new THREE.Mesh(g, K.basic({ color: color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide })); m.position.set((xn + xe) / 2, y, 0); root.add(m); var e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.75 })); e.position.copy(m.position); root.add(e); return dz; }
    vol(p.avg, p.stop, 1, pal.dn, 0.2); var from = p.avg, left = 1; L.tp.forEach(function (q) { q.dz = vol(from, q.x.p, Math.max(0.04, left), pal.up, 0.1 + 0.12 * left); q.share = left; from = q.x.p; left -= (q.x.q || 0) / 100; });
    var zf = Dm / 2 + 0.3, tag = function (v, h, cls, pr, z) { K.label(xe + 0.8, Y(v), z == null ? zf : z, h, 'm3d-dy ' + (cls || ''), pr); };
    L.tp.forEach(function (q, i) { tag(q.x.p, '<b class="up">' + K.esc(T('m3t_tp', { n: i + 1 })) + ' ' + ltr(K.fp(q.x.p)) + '</b> <small>' + ltr(pc((q.x.p / p.avg - 1) * 100 * L.up)) + ' · ' + K.esc(T('m3t_cl')) + ' ' + ltr(Math.round(q.x.q) + '%') + '</small>', '', 20 - i); });
    tag(p.stop, '<b class="dn">' + K.esc(T('m3t_sl')) + ' ' + ltr(K.fp(p.stop)) + '</b> <small>' + ltr(pc((p.stop / p.avg - 1) * 100 * L.up)) + '</small>', '', 21); tag(p.avg, '<b class="ac">' + K.esc(T('m3t_avg')) + ' ' + ltr(K.fp(p.avg)) + '</b>', '', 19);
    var pl = K.boxes(p.fills.length + 2 + L.tp.length, K.basic()); p.fills.forEach(function (f) { put(pl, xn, Y(f.p), 0, 1.1, 0.32, Dm * K.clamp(f.q / 100, 0.05, 1), acc, { k: 'x', f: f, html: function () { return '<div class="m3d-th">' + K.esc(T('m3x_in')) + ' ' + this.f.n + '</div>' + K.row(K.fp(this.f.p), ltr(Math.round(this.f.q) + '%')); } }); }); put(pl, (xn + xe) / 2, Y(p.avg), Dm / 2, xe - xn, 0.26, 0.26, acc); [[p.stop, cD]].concat(L.tp.map(function (q) { return [q.x.p, cU]; })).forEach(function (q) { put(pl, (xn + xe) / 2, Y(q[0]), Dm / 2, xe - xn, 0.2, 0.2, q[1]); }); root.add(K.done(pl)); V.pick.push(pl);
    /* what it would run into: walls as solid slabs, shared levels as beams */
    var um = Math.max.apply(null, L.it.filter(function (q) { return q.k === 'w'; }).map(function (q) { return q.u; }).concat([1])), ob = K.boxes(L.it.length, K.lam({ transparent: true, opacity: 0.82 })); L.it.forEach(function (q) { var inf = { k: 'x', q: q, html: itHtml }, y = Y(q.p); if (q.k === 'w') put(ob, (xn + xe) / 2, y, 0, (xe - xn) * 0.94, 0.55, Math.max(4, (Dm - 1) * Math.sqrt(q.u / um)), K.mix(K.col(L.up > 0 ? pal.dn : pal.up), K.col(pal.bg), 0.18), inf); else put(ob, (xn + xe) / 2, y, Dm / 2 + 1.2, xe - xn, 0.26 + 0.12 * q.n, 0.4, K.mix(acc, K.col(pal.bg), 0.15), inf); });
    root.add(K.done(ob)); V.pick.push(ob); L.it.filter(function (q) { return q.k === 'w'; }).sort(function (a, b) { return b.u - a.u; }).slice(0, K.M ? 2 : 4).forEach(function (q, i) { K.label(xn - 0.8, Y(q.p), Dm / 2, K.esc(T('m3t_wall')) + ' <b>' + K.ltr(K.usd(q.u)) + '</b>', 'm3d-lad', 9 - i); });
    var last = bars[bars.length - 1].c, D = []; for (var i = 0; i < 40; i++) D.push(-WX / 2 + i * WX / 40, Y(last), 0.8, -WX / 2 + (i + 0.5) * WX / 40, Y(last), 0.8); root.add(K.lines(D, null, { color: pal.text, opacity: 0.5 })); K.label(xn, Y(last), 1, ltr(K.fp(last)), 'm3d-tag', 30);
    floorOf(fl, zb);
  }
  function itHtml() { var q = this.q; return q.k === 'w' ? '<div class="m3d-th">' + K.esc(T('m3t_wall')) + '</div>' + K.row(K.fp(q.p), K.ltr(K.usd(q.u))) + '<div class="m3d-tn">' + K.esc(T('m3t_wNote')) + '</div>' : '<div class="m3d-th">' + K.esc(T('m3t_lev', { n: q.n })) + '</div>' + K.row(T('m3f_dist'), ltr(pc((q.p / L.p.avg - 1) * 100 * L.up, 2))) + K.row(T('m3x_in'), ltr(K.fp(q.p))); }

  /* ================================================================ what m3d.js asks of a view */
  function clean() { var V = K.V(); clearTimeout(timer); S = L = F = null; V.lab.classList.remove('m3d-hush'); K.clearRoot(); V.ext = null; V.dirty = true; if (V.padR) V.padR = 0; V.cam.clearViewOffset(); V.cam.updateProjectionMatrix(); card(); }
  function show(f) { var V = K.V(); f(); card(); K.goCam(V.cam_ || 'turned'); K.paintUi(); }
  function card() {
    var V = K.V(), q = V.ui.tcard, s = '', r; if (!S && !L) { if (q) q.hidden = true; return; } if (!q) { q = V.ui.tcard = K.h('<div class="m3d-card m3d-mcard m3t-card"></div>'); V.el.appendChild(q); q.addEventListener('click', function (e) { var b = e.target.closest('[data-t]'), w = b && b.getAttribute('data-t'); if (!w) return; e.stopPropagation(); if (w === 'x') pin(null); if (w === 'go' && F && F.pin != null) toChart(F.A[F.pin].t); if (w === 'more') { K.V().tMore = !K.V().tMore; card(); K.V().uiAt = (K.V().uiAt || 0) + 1; K.V().dirty = true; } }); } q.hidden = false;
    if (S) {
      var c = V.cell, n = S.all.length, more = !!V.tMore; if (F && F.pin != null) s = '<div class="m3t-one">' + oneHtml(F.A[F.pin]) + '</div>'; else {
        r = S.W.length; s = '<div class="m3d-th">' + K.esc(T('m3t_t1')) + ' <br><b class="ac">' + K.esc(T('m3t_name')) + '</b></div><div class="m3t-sub"><b>' + ltr((V.M && V.M.coin || c.cfg.sym) + ' · ' + c.cfg.tf) + '</b> · ' + K.esc(T(S.left ? 'm3t_lastN' : 'm3t_nAll', { n: n })) + '</div><div class="m3t-sub">' + K.esc(T('m3t_span', { a: day(S.all[0].t.et), b: day(S.all[n - 1].t.xt) })) + '</div>' +
          '<div class="m3d-ud"><b class="up">' + r + '<small>' + K.esc(T('m3t_win')) + '</small></b><i><s style="width:' + r / n * 100 + '%"></s></i><b class="dn">' + S.L.length + '<small>' + K.esc(T('m3t_loss')) + '</small></b></div>';
        if (n < 30) s += '<div class="m3d-tn ac">' + K.esc(T('m3t_fewN', { n: n })) + '</div>'; if (S.left) s += '<div class="m3d-tn">' + K.esc(T('m3t_left', { n: S.left })) + '</div>';
        if (more) { if (r >= 5) s += K.row(T('m3t_r50'), ltr(pc(S.w50))) + K.row(T('m3t_r90'), ltr(pc(S.w90))); if (S.L.length >= 5) s += K.row(T('m3t_rl'), ltr(pc(S.l50))); s += '<div class="m3d-tn">' + (K.M ? K.esc(T('m3t_lBand')) + ' ' : '') + K.esc(T('m3t_note')) + '</div>'; }
        else s += '<div class="m3d-tn">' + K.esc(T('m3t_past')) + '</div>'; s += '<button type="button" class="m3t-more" data-t="more" aria-expanded="' + more + '">' + K.esc(T(more ? 'm3t_less' : 'm3t_more')) + '</button>';
      }
    } else {
      s = '<div class="m3d-th">' + K.esc(T(L.p.long ? 'm3t_pL' : 'm3t_pS', { s: V.M && V.M.coin || V.cell.cfg.sym })) + '</div><div class="m3t-sub">' + K.esc(T('m3t_pSub')) + '</div>'; L.tp.forEach(function (q, i) { var w = q.it.filter(function (x) { return x.k === 'w'; }), l = q.it.length - w.length, su = w.reduce(function (a, x) { return a + x.u; }, 0); s += K.row(T('m3t_to', { n: i + 1 }), q.it.length ? (w.length ? '<span class="m3d-nw">' + K.esc(T('m3t_nw', { n: w.length })) + ' · ' + K.ltr(K.usd(su)) + '</span>' : '') + (w.length && l ? '<br>' : '') + (l ? K.esc(T('m3t_nl', { n: l })) : '') : K.esc(T('m3t_free'))); });
      s += K.row(T('m3t_best'), ltr((L.p.best > 0 ? '+' : '') + (L.p.best / L.p.risk).toFixed(2)) + ' <small>' + K.esc(T('m3t_xR')) + '</small>') + '<div class="m3d-tn">' + K.esc(T(L.walls ? 'm3t_pnote' : 'm3t_pnoteN')) + '</div>';
    }
    q.innerHTML = s;
  }
  function preset(name) {
    var V = K.V(), E = V.ext, THREE = K.THREE(), v = function (x, y, z) { return new THREE.Vector3(x, y, z); }, cx = (E.x0 + E.x1) / 2, zc = (E.z0 + E.z1) / 2, W = E.x1 - E.x0;
    switch (name) {
      case 'front': return [v(cx, 0, E.z1 + W * 1.05), v(cx, 0, zc)];
      case 'tape': return [v(E.x1 + W * 0.42, 14, E.z1 + 20), v(E.x0 + W * 0.35, -4, zc)];
      case 'profile': return [v(E.x1 + W * 1.05, 6, zc + 0.01), v(cx, 0, zc)];
      case 'above': return V.mode === 'plan' ? [v(cx, W * 0.72, zc + W * 0.75), v(cx, 0, zc)] : [v(cx, W, zc + W * 0.12), v(cx, 0, zc)];      /* straight from above a plan would lose its prices */
      default: return V.mode === 'plan' ? [v(cx - W * 0.42, W * 0.26, E.z1 + W * 0.8), v(cx, 0, zc)] : [v(cx + W * 0.42, W * 0.34, E.z1 + W * 0.8), v(cx, -2, zc)];
    }
  }
  P.m3t = {
    init: function (k) { K = k; }, enter: function (n) { if (n === 'fan') enterFan(); else enterPlan(); }, leave: function () { gen++; clearTimeout(timer); S = L = F = null; var V = K.V(); if (V && V.lab) V.lab.classList.remove('m3d-hush'); if (V && V.ui.tcard) V.ui.tcard.hidden = true; },
    sub: function () { return '<span class="m3d-wt n">' + K.esc(T(K.V().mode === 'fan' ? 'm3t_howF' : 'm3t_howP')) + '</span>'; }, click: function () { }, preset: preset,
    /* asked by m3d.js: what is under the pointer, and a click or a tap */
    point: function (mx, my) { if (!F || !F.X) return null; if (F.pin != null) return true; var k = near2(mx, my); look1(k); return k == null ? null : tradeHtml.call({ x: F.A[k] }); }, out: function () { if (F && F.pin == null) look1(null); },
    pick: function (mx, my) { if (!F || !F.X) return false; var k = near2(mx, my); if (k == null && F.pin == null) return false; pin(k === F.pin ? null : k); return true; }, key: function (e) { if (e.key === 'Escape' && F && F.pin != null) { pin(null); return true; } return false; }, card: card,
    legend: function (it, sw) { var p = K.V().pal, tx = function (k) { it.push('<span class="m3d-li m3d-lt">' + K.esc(T(k)) + '</span>'); }; if (S) { it.push(sw(p.up, T('m3t_lW')), sw(p.dn, T('m3t_lL'))); tx('m3t_lBand'); } if (L) { it.push(sw(p.up, T('m3t_lR')), sw(p.dn, T('m3t_lS')), sw(p.acc, T('m3t_lLev'))); tx('m3t_lD'); } },
    rects: function () { var V = K.V(), q = V.ui.tcard; if (!q || q.hidden) return []; var o = V.el.getBoundingClientRect(), b = q.getBoundingClientRect(); return [[b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]]; },
    /* for the tests */
    calc: { shape: shape }, state: function () { return { fan: S && { n: S.all.length, w: S.W.length, l: S.L.length, w50: S.w50, w90: S.w90, l50: S.l50, left: S.left, pin: F && F.pin, one: F && F.one, off: S.off, open: S.open, N: S.n }, plan: L && { avg: L.p.avg, stop: L.p.stop, tp: L.tp.map(function (q) { return [q.x.p, q.it.map(function (x) { return [x.k, x.p]; })]; }), walls: L.walls && L.walls.length, lev: L.lev && L.lev.length } }; }
  };
})();
