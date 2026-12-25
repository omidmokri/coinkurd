/* Bar replay inside the 3D view of /market/ — loaded with m3d.js.
   Author: Omid Dabbaghchi Mokri
   It has no replay of its own: the clock, the speed, the practice trades and the bar with the buttons are the flat chart's (replay.js), read
   on every frame. This file only makes the 3D scene stand where that clock stands:
     the candles    the span the 3D view always shows, ending at the replay's candle; what comes after it is read ahead of time but never drawn,
                    counted or used for the scale
     the volume     Binance's public finer candles of that past stretch, as in the live view; the chart's own candles where they are missing
     the start      with the flat chart's «Replay» pressed, a candle is picked in the 3D scene itself
   What only knows today is not shown while a replay runs: the strategy's picture, liquidations, the order book, the floors, the walls, the similar
   days and the whole market. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3r) return;
  var K = null, S = null, plane = null;
  function T(k, a) { return K.T(k, a); }
  function cell() { var V = K && K.V(); return V && V.cell; }
  function rep(c) { return c && c.replay && !c.blind && c.bars && c.bars[c.replay.i] ? c.replay : null; }
  function clock(c) { var R = c.replay; return R.sub && R.k >= 0 ? R.sub[R.k].t + R.ivSec : c.bars[R.i].t + c.tfSec(); }
  function key(c) { var R = c.replay, a = R.acct, q = a && a.pos; return clock(c) + '|' + R.i + '|' + (R.sub ? R.k : -1) + '|' + (q ? [q.entry, q.side, q.sl, q.tp, q.lev].join() : '') + '|' + (a ? a.orders.map(function (o) { return o.id + '@' + o.price; }).join() : ''); }
  /* the first index whose time is not before t */
  function low(a, t) { var lo = 0, hi = a.length; while (lo < hi) { var m = (lo + hi) >> 1; if (a[m].t < t) lo = m + 1; else hi = m; } return lo; }
  /* the chart's candles up to the replay's clock; the one being built stands as far as it is */
  function bars() { var c = cell(), R = rep(c); if (!R) return c.bars; var B = c.bars.slice(0, R.i + 1); if (R.sub && R.k >= 0 && R.part) B[R.i] = R.part; return B; }

  /* ---------------------------------------------------------------- the stretch of history the scene is cut from */
  function own(M) { M.all = M.cell.bars.map(function (b) { return { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || 0, tb: NaN, n: 0 }; }); M.baseSec = M.tfSec; M.fp = false; M.src = 'chart'; M.len = M.cell.bars.length; return M; }
  function begin(c, head) {
    var M = head.M; M.rp = true; M.cell = c; M.nb = head.nb; M.cols = {}; M.trades = {}; M.live = null; return M;
  }
  /* at once, from the chart's own candles: no moment in which the scene still shows what came later */
  function quick(c, head) { if (!rep(c)) return null; var M = own(begin(c, head)); M.soon = !!M.pair; place(M, c); M.step = K.niceStep((M.hi - M.lo) / (K.M ? 70 : 110)); return M; }
  function load(c, head, prog) {
    var M = begin(c, head), now = clock(c), nb = head.nb;
    M.head = now - (nb + 20) * M.tfSec; M.till = Math.min(Math.floor(Date.now() / 1000), now + Math.max(60, Math.round(nb * 0.3)) * M.tfSec);
    function fin(M) { place(M, c); M.step = K.niceStep((M.hi - M.lo) / (K.M ? 70 : 110)); return M; }
    if (!M.pair) return Promise.resolve(fin(own(M)));
    return K.pickSrc().then(function (src) {
      if (!src) return own(M);
      var iv = head.iv(nb * M.tfSec); M.src = src; M.iv = iv; M.baseSec = K.IV[iv];
      return K.klines(M.pair, iv, M.head, M.till, prog, src, true).then(function (r) { var k = low(r, now); if (r.length < 3 || k < 3 || now - r[k - 1].t > Math.max(M.tfSec, M.baseSec) * 3) return own(M); M.all = r; M.fp = true; return M; }, function () { return own(M); });
    }).then(function (M) { if (!rep(c)) throw new Error('replay'); return fin(M); });
  }
  /* the part of it that is over at the replay's clock: nothing later goes into the candles, the volume or the scale */
  function place(M, c) {
    var R = c.replay, now = clock(c), tf = M.tfSec, B = bars1(c), a, z, i;
    if (M.src === 'chart' && c.bars.length !== M.len) { own(M); M.cols = {}; }
    M.now = now; M.key = key(c); M.t1 = c.bars[R.i].t + tf; M.t0 = M.t1 - M.nb * tf;
    if (M.src === 'chart') { M.base = M.all.slice(Math.max(0, R.i - M.nb + 1), R.i + 1); if (B[B.length - 1] !== c.bars[R.i]) M.base[M.base.length - 1] = Object.assign({ tb: NaN, n: 0 }, B[B.length - 1]); }
    else { a = low(M.all, M.t0); z = low(M.all, now - M.baseSec + 1); M.base = M.all.slice(a, z); if (!M.base.length) M.base = M.all.slice(Math.max(0, z - 1), Math.max(1, z)); }
    M.t0 = Math.max(M.t0, K.floorT(M.base[0].t, tf));
    var lo = Infinity, hi = -Infinity; for (i = 0; i < M.base.length; i++) { if (M.base[i].l < lo) lo = M.base[i].l; if (M.base[i].h > hi) hi = M.base[i].h; }
    var L = B[B.length - 1]; if (M.fp && L.l > 0 && Math.abs(L.c / M.base[M.base.length - 1].c - 1) < 0.05) { lo = Math.min(lo, L.l); hi = Math.max(hi, L.h); }
    M.lo = lo; M.hi = hi;
  }
  function bars1(c) { var R = c.replay, b = c.bars[R.i]; return [R.sub && R.k >= 0 && R.part ? R.part : b]; }
  /* the columns up to the clock. Those that are over are worked out once for the whole stretch; the running one from what is over inside it */
  function cols(M, cs) {
    var A = M.cols[cs]; if (!A) A = M.cols[cs] = K.columns({ base: M.all, step: M.step, t0: M.all[0].t }, cs);
    var a = low(A, K.floorT(M.t0, cs)), z = low(A, M.now), out = A.slice(a, z), last = out[out.length - 1];
    if (last && last.t + cs > M.now) {
      out.pop(); var i0 = low(M.all, last.t), i1 = low(M.all, M.now - M.baseSec + 1), part = i1 > i0 ? K.columns({ base: M.all.slice(i0, i1), step: M.step, t0: last.t }, cs)[0] : null;
      var L = cs === M.tfSec ? bars1(M.cell)[0] : null; if (L && L.t !== last.t) L = null;
      if (!part && L) part = { t: last.t, o: L.o, h: L.h, l: L.l, c: L.c, v: 0, buy: 0, sell: 0, n: 0, ks: new Int32Array(0), bs: new Float32Array(0), ss: new Float32Array(0), poc: Math.floor(L.c / M.step) };
      /* the running candle is the flat chart's own, so both always say the same */
      if (part) { if (L) { part.o = L.o; part.h = L.h; part.l = L.l; part.c = L.c; if (M.src === 'chart') part.v = L.v; } out.push(part); }
    }
    return out;
  }
  /* more of the future is read before the clock gets there, more of the past when a step back needs it */
  function ahead(M) {
    if (M.src === 'chart' || M.busy) return; var tf = M.tfSec, real = Math.floor(Date.now() / 1000), end = M.all[M.all.length - 1].t + M.baseSec, my = M;
    function add(from, to, front) {
      M.busy = true; K.klines(M.pair, M.iv, from, to, null, M.src, true).then(function (r) {
        my.busy = false; if (!r.length) { if (front) my.head = -Infinity; else my.end = real; return; }
        if (front) my.all = r.filter(function (b) { return b.t < my.all[0].t; }).concat(my.all); else { var t = my.all[my.all.length - 1].t; my.all = my.all.concat(r.filter(function (b) { return b.t > t; })); }
        my.cols = {}; var V = K.V(); if (V && V.M === my && front) draw(true);
      }, function () { my.busy = false; my.wait = Date.now() + 15000; });
    }
    if (M.wait && Date.now() < M.wait) return;
    if (M.now + 40 * tf > end && end + M.baseSec < real && !(M.end && real - M.end < 60)) add(end, Math.min(real, end + Math.max(80, M.nb * 0.5) * tf), false);
    else if (M.head > 0 && M.now - M.nb * tf < M.head) { var h = M.now - (M.nb + 60) * tf; add(h, M.all[0].t, true); M.head = h; }
  }

  /* ---------------------------------------------------------------- frame by frame */
  function draw(force) {
    var V = K.V(), M = V && V.M; if (!M || !M.rp || V.mode !== 'one') return;
    place(M, M.cell); var st = K.niceStep((M.hi - M.lo) / (K.M ? 70 : 110)); if (st / M.step >= 2 || M.step / st >= 2.4) { M.step = st; M.cols = {}; V.bookStep = st; }
    if (K.C().ahead) K.coneOf(); K.build(); K.setPlay(V.cols.length, true); if (V.cam_ === 'ride' && !V.drag) K.follow(); ahead(M);
  }
  var lastAt = 0;
  function tick(now) {
    var V = K && K.V(); if (!V || !V.M) return; var c = V.cell, R = rep(c), M = V.M;
    if (c.blind) { K.close(); var A = K.A(); if (A && A.toast) A.toast(T('m3r_blind')); return; }
    if (!!c.picking !== !!(S && S.pick)) { S = S || {}; S.pick = !!c.picking; if (!S.pick) unplane(); V.cv.classList.toggle('m3d-tool', S.pick); if (S.pick && V.mode !== 'one') K.leaveMode(); }
    if (!!R !== !!M.rp) { if (!S || S.gen !== V.gen || S.on !== !!R) { S = S || {}; S.on = !!R; K.restart(); S.gen = K.V() ? K.V().gen : 0; } return; }
    if (!R || V.mode !== 'one') return;
    var k = key(c); if (k === M.key && !(M.src === 'chart' && M.len !== c.bars.length)) return;
    if (now - lastAt < Math.max(30, (V.buildMs || 0) * 2.2)) return; lastAt = now;
    var t = clock(c); if (M.src !== 'chart' && (t > M.all[M.all.length - 1].t + M.baseSec + M.tfSec * 2 && t < Date.now() / 1000 - M.tfSec * 3 || t < M.all[0].t + M.tfSec * 3)) { if (M.busy) return; K.restart(); S = S || {}; S.gen = K.V().gen; return; }
    draw();
  }

  /* the open practice trade and the waiting orders, at the prices the flat chart draws them: what can be won and lost as two bodies from the entry on */
  function deco() {
    var V = K.V(), c = cell(), R = rep(c), a = R && R.acct, E = V.ext, q, H; if (!a || !V.M.rp) return; q = a.pos; H = K.THREE();
    function inn(p) { return p > E.lo && p < E.hi; }
    function line(p, x0, col, txt, cls) { if (!(p > 0) || !inn(p)) return; var y = V.Y(p); K.full(K.lines([x0, y, 0, E.x1, y, 0], null, { color: K.col(col), opacity: 0.95 })); K.label(x0, y, 0, '<b>' + K.esc(txt) + '</b> ' + K.ltr(K.esc(K.fp(p))), 'm3d-tr0 ' + cls, 7); }
    function body(p0, p1, x0, col) { var y0 = V.Y(K.clamp(p0, E.lo, E.hi)), y1 = V.Y(K.clamp(p1, E.lo, E.hi)), h = Math.abs(y1 - y0); if (h < 0.05) return; var m = new H.Mesh(new H.BoxGeometry(E.x1 - x0, h, K.DZ * 0.5), new H.MeshBasicMaterial({ color: K.col(col), transparent: true, opacity: V.pal.light ? 0.16 : 0.18, depthWrite: false })); m.position.set((E.x1 + x0) / 2, (y0 + y1) / 2, 0); m.renderOrder = -1; K.full(m); }
    if (q) {
      var x = Math.max(E.x0, Math.min(V.X(q.t), E.x1 - 6)); if (q.tp > 0) body(q.entry, q.tp, x, '#34d399'); if (q.sl > 0) body(q.entry, q.sl, x, '#ff5a4d');
      line(q.entry, x, '#f7931a', T(q.side > 0 ? 'long' : 'short'), 'e'); line(q.sl, x, '#ff5a4d', q.trailed ? T('why_trail') : 'SL', 'r'); line(q.tp, x, '#34d399', 'TP', 'g'); if (q.lev > 1) line(a.liqPrice(), x, '#a855f7', T('liq'), 'l');
    }
    a.orders.forEach(function (o) { line(o.price, E.x1 - 14, o.side > 0 ? '#34d399' : '#ff5a4d', T(o.side > 0 ? 'buy' : 'sell') + ' ' + T('ot_' + o.type), o.side > 0 ? 'g' : 'r'); });
  }

  /* ---------------------------------------------------------------- picking the start in the scene */
  function unplane() { if (plane && plane.parent) plane.parent.remove(plane); if (plane) { plane.geometry.dispose(); plane.material.dispose(); } plane = null; var V = K.V(); if (V) V.dirty = true; }
  function at(mx, my) { var c = cell(), u = P.m3x && P.m3x.under(mx, my); if (!u || !u.c) return null; var i = low(c.bars, u.c.t + 1) - 1; return i < 0 ? null : { i: Math.max(1, Math.min(c.bars.length - 2, i)) }; }
  function point(mx, my) {
    var V = K.V(), c = cell(); if (!V || V.mode !== 'one' || !c || !c.picking) return null; var q = at(mx, my), E = V.ext, H = K.THREE(); if (!q) return true;
    if (!plane || plane.parent !== V.root) { unplane(); plane = new H.Mesh(new H.PlaneGeometry(1, 1), new H.MeshBasicMaterial({ color: K.col(V.pal.acc), transparent: true, opacity: 0.22, side: H.DoubleSide, depthWrite: false })); plane.rotation.y = Math.PI / 2; V.root.add(plane); }
    var b = c.bars[q.i], y1 = E.y1; plane.scale.set(E.z1 - E.z0, y1 - E.floor, 1); plane.position.set(V.X(b.t + V.M.tfSec), (y1 + E.floor) / 2, (E.z0 + E.z1) / 2); V.dirty = true;
    return '<div class="m3d-th">' + K.esc(K.ffull(b.t)) + '</div><div class="m3d-tn">' + K.esc(T('m3r_here')) + '</div>';
  }
  function click(mx, my) { var c = cell(); if (!c || !c.picking) return false; var q = at(mx, my); if (q) P._replay.begin(c, c.bars.slice(), q.i); return true; }

  P.m3r = {
    init: function (k) { K = k; k.anc['m3d-tr0'] = [-1, -0.5, -4]; }, deco: deco, load: load, quick: quick, cols: cols, bars: bars, tick: tick, point: point, click: click,
    on: function () { return !!rep(cell()); }, playing: function () { var c = cell(); return !!(c && c.replay && c.replay.play); },
    key: function (e) { var c = cell(); return !!(c && c.replay && P.replayKey && P.replayKey(c, e)); },
    /* the bar with the replay's buttons lives in the 3D view while that is open (also in full screen), and goes back to the chart after it */
    host: function (V) { var c = V.cell, b = c.el.querySelector('.pm-repbar'); c.repHost = V.el; if (b) V.el.appendChild(b); },
    close: function (v) { S = null; plane = null; if (!v || v.cell.repHost !== v.el) return; var b = v.el.querySelector('.pm-repbar'); v.cell.repHost = null; if (b) v.cell.el.appendChild(b); },
    state: function () { var V = K && K.V(), M = V && V.M; return M && M.rp ? { now: M.now, t0: M.t0, t1: M.t1, base: M.base.length, last: M.base[M.base.length - 1].t + M.baseSec, all: M.all[M.all.length - 1].t, src: M.src } : null; }
  };
})();
