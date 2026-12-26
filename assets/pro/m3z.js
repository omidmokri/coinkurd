/* Coming closer and stepping back in the 3D view of /market/. Loaded with m3d.js. Author: Omid Dabbaghchi Mokri
     wheel, pinch, + and −   towards the point under the pointer (or between the fingers): what is pointed at stays where it is on the screen
     two fingers sideways    along the time (a touchpad's own gesture, and Shift with a mouse wheel)
     the two axes            the prices at the side and the dates below can be taken and pulled, as on a flat chart: the scene is stretched, not the camera;
                             a double click gives the axis back its own measure
     a frame                 drawn round a piece of the picture, that piece fills the view
     fit, a step back        everything at once again, and the place one came from; the last place is kept while the page stays open
   How close: until a few candles fill the view; how far: a little more than everything, so the market is never lost out of sight. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3z) return;
  var d = document, K = null, U = null, KEEP = null, ray = null, pt = null, REDUCE = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  function T(k) { return K.T(k); }
  function dist(V) { return V.cam.position.distanceTo(V.tgt); }
  function free() { return !!(U && K.V() && K.V().ext && K.V().cam); }

  /* the point in the scene that is meant: on the price's own plane where that faces the reader, otherwise as far away as what is looked at */
  function under(mx, my) {
    var V = K.V(), H = K.THREE(); if (!ray) { ray = new H.Raycaster(); pt = new H.Vector2(); }
    pt.set(mx / V.cv.clientWidth * 2 - 1, -my / V.cv.clientHeight * 2 + 1); V.cam.updateMatrixWorld(); ray.setFromCamera(pt, V.cam); var o = ray.ray.origin, r = ray.ray.direction, D = dist(V), s;
    if (V.mode === 'one' && Math.abs(r.z) > 0.2) { s = -o.z / r.z; if (s > 0 && s < D * 2.2) return o.clone().addScaledVector(r, s); }
    var f = V.cam.getWorldDirection(new H.Vector3()), c = r.dot(f); return o.clone().addScaledVector(r, D / Math.max(0.2, c));
  }
  function lim(V) { return [V.mode === 'one' ? 5 : 8, Math.max(60, (V.fitD || 170) * 1.9)]; }
  /* the looked-at point stays inside the scene, a little room around it */
  function inside(V) { var E = V.ext, t = V.tgt, mx = (E.x1 - E.x0) * 0.12, my = (E.y1 - E.y0) * 0.25, n = [K.clamp(t.x, E.x0 - mx, E.x1 + mx), K.clamp(t.y, Math.min(E.floor || E.y0, E.y0) - my, E.y1 + my), K.clamp(t.z, E.z0 - 8, E.z1 + 12)], x = n[0] - t.x, y = n[1] - t.y, z = n[2] - t.z; if (x || y || z) { t.x += x; t.y += y; t.z += z; V.cam.position.x += x; V.cam.position.y += y; V.cam.position.z += z; } }
  function zoom(mx, my, f, soft) {
    if (!free()) return; var V = K.V(), D = V.tw ? V.tw.p1.distanceTo(V.tw.t1) : dist(V), L = lim(V), nD = K.clamp(D * f, L[0], L[1]); f = nD / D; if (Math.abs(f - 1) < 1e-4) return; mark(); V.own = true;
    /* going out, the view turns back towards the whole */
    var a = under(mx, my), p = V.tw && soft ? V.tw.p1.clone() : V.cam.position.clone(), t = V.tw && soft ? V.tw.t1.clone() : V.tgt.clone(); p.sub(a).multiplyScalar(f).add(a); t.sub(a).multiplyScalar(f).add(a);
    if (soft && !(REDUCE && REDUCE.matches)) { K.tween(p, t, 220); return; }
    V.tw = null; V.cam.position.copy(p); V.tgt.copy(t); inside(V); V.cam.lookAt(V.tgt); V.dirty = true; V.settle = performance.now();
  }
  function mid() { var V = K.V(), m = V.room || { t: 0, r: 0, b: 0, l: 0 }; return U.at && performance.now() - U.at[2] < 4000 ? U.at : [(V.cv.clientWidth + m.l - m.r) / 2, (V.cv.clientHeight + m.t - m.b) / 2]; }
  function centre() { var V = K.V(), m = V.room || { t: 0, r: 0, b: 0, l: 0 }; return [(V.cv.clientWidth + m.l - m.r) / 2, (V.cv.clientHeight + m.t - m.b) / 2]; }

  /* ---------------------------------------------------------------- where one has been */
  function pose() { var V = K.V(); return { p: V.cam.position.clone(), t: V.tgt.clone(), sx: V.sx || 1, sy: V.sy || 1, c: V.cam_, m: V.mode }; }
  function same(a, b) { return a && b && a.m === b.m && a.sx === b.sx && a.sy === b.sy && a.p.distanceTo(b.p) < 0.5 && a.t.distanceTo(b.t) < 0.5; }
  function mark() { if (!free()) return; var n = performance.now(), was = U.mk || 0; U.mk = n; if (n - was < 700) return; var q = pose(), l = U.past[U.past.length - 1]; if (!same(q, l)) { U.past.push(q); if (U.past.length > 30) U.past.shift(); } paint(); }
  function back() {
    if (!free()) return; var V = K.V(), q; do { q = U.past.pop(); } while (q && (q.m !== V.mode || same(q, pose()))); paint(); if (!q) return; U.mk = performance.now(); V.own = true;
    if (q.sx !== (V.sx || 1) || q.sy !== (V.sy || 1)) { V.sx = q.sx; V.sy = q.sy; K.rebuild(); }
    K.tween(q.p, q.t, REDUCE && REDUCE.matches ? 1 : 380);
  }
  function fit() { if (!free()) return; mark(); flat(); var V = K.V(); V.own = false; K.goCam(V.cam_ === 'ride' ? 'turned' : V.cam_ || 'turned'); }
  /* both axes at their own measure again */
  function flat() { var V = K.V(); if (!V || ((V.sx || 1) === 1 && (V.sy || 1) === 1)) return; V.sx = V.sy = 1; if (V.mode === 'one' && V.cols) K.rebuild(); }

  /* ---------------------------------------------------------------- the axes */
  function stretch(ax, f, end) {
    var V = K.V(); if (V.mode !== 'one' || !V.cols) return; var k = ax === 'p' ? 'sy' : 'sx', was = V[k] || 1, now = K.clamp(was * f, ax === 'p' ? 0.4 : 0.6, ax === 'p' ? 8 : 12); if (Math.abs(now - 1) < 0.02) now = 1; if (now === was) return;
    V.own = true; V.tw = null; var W0 = K.WX, r = now / was; V[k] = now; K.rebuild();
    /* the newest candle keeps its place while the time is pulled; the price in the middle of the view keeps its own while the prices are */
    if (ax === 't') { var dx = (K.WX - W0) / 2; V.tgt.x += dx; V.cam.position.x += dx; } else { var dy = V.tgt.y * (r - 1); V.tgt.y += dy; V.cam.position.y += dy; }
    inside(V); V.cam.lookAt(V.tgt); V.dirty = true; V.settle = performance.now();
  }
  /* is the pointer on the row of prices or of dates: near one of their words, or on the line from one to the next */
  function axis(mx, my) {
    var V = K.V(); if (!V || V.mode !== 'one' || !V.labels || (V.M && V.M.rp && P.m3r && P.m3r.playing())) return null; var hit = null;
    [['p', 'm3d-px'], ['t', 'm3d-day']].forEach(function (q) {
      if (hit) return; var A = V.labels.filter(function (l) { return l.on && l.el.classList.contains(q[1]); }).map(function (l) { var x = q[0] === 'p' ? l.sx - l.w / 2 : l.sx, y = q[0] === 'p' ? l.sy : l.sy + l.hgt / 2; return [x, y, l.w / 2 + 6, l.hgt / 2 + 6]; }); if (A.length < 2) return;
      A.sort(function (a, b) { return q[0] === 'p' ? a[1] - b[1] : a[0] - b[0]; });
      for (var i = 0; i < A.length; i++) { var a = A[i], b = A[i + 1]; if (Math.abs(mx - a[0]) < a[2] && Math.abs(my - a[1]) < a[3]) { hit = q[0]; return; } if (b) { var dx = b[0] - a[0], dy = b[1] - a[1], s = K.clamp(((mx - a[0]) * dx + (my - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(mx - a[0] - dx * s, my - a[1] - dy * s) < (q[0] === 'p' ? 18 : 10)) { hit = q[0]; return; } } }
    });
    return hit;
  }

  /* ---------------------------------------------------------------- the pointer, asked by m3d.js before it turns the scene; true: taken */
  function down(e, mx, my) {
    if (!free()) return false; if (U.box) return true; var a = e.button ? null : axis(mx, my); if (!a) { mark(); return false; }
    mark(); U.ax = { a: a, x: mx, y: my, at: 0 }; return true;
  }
  function move(e, mx, my) {
    if (!free()) return false; U.at = [mx, my, performance.now()]; if (!U.ax) return false; var q = U.ax, n = performance.now(), V = K.V(); if (n - q.at < Math.max(30, (V.buildMs || 0) * 1.6)) return true; q.at = n;
    /* prices: down squeezes, up pulls apart. Dates: to the left pulls apart, to the right squeezes */
    var f = q.a === 'p' ? Math.exp((q.y - my) * 0.006) : Math.exp((q.x - mx) * 0.004); q.x = mx; q.y = my; stretch(q.a, f); return true;
  }
  function up() { if (!U || !U.ax) return false; U.ax = null; return true; }
  function hover(mx, my) { if (!free()) return; U.at = [mx, my, performance.now()]; var a = axis(mx, my), cv = K.V().cv; if (U.hv !== a) { U.hv = a; cv.classList.toggle('mz-p', a === 'p'); cv.classList.toggle('mz-t', a === 't'); cv.title = a ? T(a === 'p' ? 'm3z_axP' : 'm3z_axT') : ''; } }
  function dbl(mx, my) { if (!free()) return false; var a = axis(mx, my), V = K.V(); if (!a) return false; if (V[a === 'p' ? 'sy' : 'sx'] !== 1) { mark(); stretch(a, 1 / (V[a === 'p' ? 'sy' : 'sx'] || 1)); } return true; }
  function wheel(e, mx, my) {
    if (!free()) return; var u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 320 : 1, x = e.deltaX * u, y = e.deltaY * u, V = K.V(), a = !e.ctrlKey && axis(mx, my); U.at = [mx, my, performance.now()];
    if (a && y) { mark(); if (performance.now() - (U.wa || 0) < Math.max(30, (V.buildMs || 0) * 1.5)) { U.wy = (U.wy || 0) + y; return; } U.wa = performance.now(); y += U.wy || 0; U.wy = 0; stretch(a, Math.exp(-y * 0.0015)); return; }
    if (e.shiftKey && !x) { x = y; y = 0; }
    if (Math.abs(x) > Math.abs(y) * 1.2) { mark(); V.own = true; V.tw = null; K.pan(-x, 0); inside(V); V.settle = performance.now(); return; }
    /* a pinch on a touchpad arrives as a wheel with Ctrl, in small steps */
    zoom(mx, my, Math.exp(K.clamp(y, -240, 240) * (e.ctrlKey ? 0.01 : 0.0014)));
  }
  function key(e) {
    if (!free() || e.altKey) return false; var k = e.key, m;
    if (k === 'Escape' && U.box) { frame(false); return true; }
    if (e.ctrlKey || e.metaKey) return false;
    if (k === '+' || k === '=' || k === '-' || k === '_') { m = mid(); zoom(m[0], m[1], k === '+' || k === '=' ? 0.74 : 1.35, true); return true; }
    if (k === '0' && e.location === 3 || k === 'Home' || k === 'f' || k === 'F') { fit(); return true; }
    if (k === 'z' || k === 'Z') { frame(!U.box); return true; }
    if (k === 'Backspace') { back(); return true; } return false;
  }

  /* ---------------------------------------------------------------- the frame */
  function frame(on) {
    if (!U) return; on = !!on && free(); if (on === !!U.box) return; paint(); if (!on) { if (U.sheet) U.sheet.remove(); U.sheet = null; U.box = false; paint(); return; }
    U.box = true; K.hideTip(); var s = U.sheet = K.h('<div class="mz-sheet"><i></i><span></span></div>'), i = s.firstChild, a = null; s.lastChild.textContent = T('m3z_boxH'); U.V.el.insertBefore(s, U.V.el.querySelector('.mu-bar') || U.el);
    function at(e) { var r = s.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    s.addEventListener('pointerdown', function (e) { a = at(e); try { s.setPointerCapture(e.pointerId); } catch (x) { } s.classList.add('go'); });
    s.addEventListener('pointermove', function (e) { if (!a) return; var b = at(e); i.style.cssText = 'left:' + Math.min(a[0], b[0]) + 'px;top:' + Math.min(a[1], b[1]) + 'px;width:' + Math.abs(a[0] - b[0]) + 'px;height:' + Math.abs(a[1] - b[1]) + 'px'; });
    s.addEventListener('pointercancel', function () { frame(false); });
    s.addEventListener('pointerup', function (e) { if (!a) return; var b = at(e), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]); frame(false); if (w < 12 || h < 12) return; into((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, w, h); });
    paint();
  }
  function into(cx, cy, w, h) {
    var V = K.V(), m = V.room || { t: 0, r: 0, b: 0, l: 0 }, L = lim(V), D = dist(V), f = Math.max(w / (V.cv.clientWidth - m.l - m.r), h / (V.cv.clientHeight - m.t - m.b)) * 1.04, c = under(cx, cy), nD = K.clamp(D * f, L[0], L[1]); mark(); V.own = true;
    K.tween(c.clone().add(V.cam.position.clone().sub(V.tgt).setLength(nD)), c, REDUCE && REDUCE.matches ? 1 : 420);
  }

  /* ---------------------------------------------------------------- the buttons */
  var IC = { in: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M10.5 7.8v5.4M7.8 10.5h5.4"/>', out: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7.8 10.5h5.4"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8.5" y="9" width="7" height="6" rx="1"/>', box: '<rect x="4" y="5" width="13" height="11" rx="1" stroke-dasharray="3 2.4"/><path d="M19 15v6M16 18h6"/>', back: '<path d="M9 7 4.5 11.5 9 16"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-2"/>' };
  function mount(V) {
    U = { V: V, past: [], el: K.h('<div class="mz" role="toolbar" dir="ltr"></div>') }; U.el.setAttribute('aria-label', T('m3z_bar'));
    U.el.innerHTML = ['in', 'out', 'fit', 'box', 'back'].map(function (k) { return '<button type="button" data-z="' + k + '" title="' + K.esc(T('m3z_' + k)) + '" aria-label="' + K.esc(T('m3z_' + k)) + '">' + K.svg(IC[k]) + '</button>'; }).join('');
    if (window.__ekTV) { U.el.hidden = true; V.el.classList.add('m3-tv'); }      /* on Entekhab TV nobody presses a button */
    V.el.appendChild(U.el); U.el.addEventListener('click', function (e) { var b = e.target.closest('[data-z]'), c; if (!b || b.disabled) return; e.stopPropagation(); var k = b.getAttribute('data-z'); if (k !== 'box' && U.box) frame(false); c = centre(); if (k === 'in') zoom(c[0], c[1], 0.7, true); if (k === 'out') zoom(c[0], c[1], 1.43, true); if (k === 'fit') fit(); if (k === 'box') frame(!U.box); if (k === 'back') back(); });
    /* held down, + and − go on */
    var tm = 0; U.el.addEventListener('pointerdown', function (e) { var b = e.target.closest('[data-z=in],[data-z=out]'); if (!b) return; clearInterval(tm); var k = b.getAttribute('data-z') === 'in' ? 0.95 : 1.053, n = 0; tm = setInterval(function () { if (++n > 9 && U) { var c = centre(); zoom(c[0], c[1], k); } }, 40); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { U.el.addEventListener(n, function () { clearInterval(tm); }); });
    paint();
  }
  function paint() { if (!U || !U.el) return; var b = U.el.querySelector('[data-z=back]'), x = U.el.querySelector('[data-z=box]'); b.disabled = !U.past.length; x.classList.toggle('on', !!U.box); x.setAttribute('aria-pressed', String(!!U.box)); }

  /* the last place, while the page is open: the same way of looking, on the same shape of screen, and only where candles are to be seen */
  function close(v) { if (U && v && v.mode === 'one' && v.own && v.cam && v.ext && v.cam_ !== 'ride') KEEP = { q: { p: v.cam.position.clone(), t: v.tgt.clone(), sx: v.sx || 1, sy: v.sy || 1 }, c: v.cam_, a: v.cam.aspect, s: v.cell && v.cell.cfg.sym }; else if (v && v.mode === 'one') KEEP = null; U = null; }
  function restore() {
    var V = K.V(), k = KEEP; if (!k || !free() || V.mode !== 'one' || V.cam_ !== k.c || Math.abs(V.cam.aspect / k.a - 1) > 0.1 || V.M.rp) return false; KEEP = null;
    V.sx = k.q.sx; V.sy = k.q.sy; if (V.sx !== 1 || V.sy !== 1) K.rebuild(); V.tw = null; V.cam.position.copy(k.q.p); V.tgt.copy(k.q.t); V.cam.lookAt(V.tgt); V.cam.updateMatrixWorld(true); V.cam.matrixWorldInverse.copy(V.cam.matrixWorld).invert(); V.own = true;
    var v = V.tgt.clone(), n = 0; V.cols.forEach(function (c) { v.set(V.X(c.t), V.Y(c.c), 0).project(V.cam); if (v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9) n++; }); if (n < 8) { V.own = false; V.sx = V.sy = 1; K.rebuild(); K.goCam(V.cam_, true); return false; }
    V.dirty = true; V.settle = performance.now(); return true;
  }
  P.m3z = { init: function (k) { K = k; }, mount: mount, close: close, down: down, move: move, up: up, hover: hover, dbl: dbl, wheel: wheel, key: key, zoom: zoom, fit: fit, flat: flat, back: back, mark: mark, restore: restore, el: function () { return U && U.el; }, inside: function () { inside(K.V()); }, state: function () { var V = K.V(); return U && V && V.tgt ? { d: dist(V), fit: V.fitD, sx: V.sx || 1, sy: V.sy || 1, past: U.past.length, box: !!U.box } : null; }, axis: axis, under: under };
})();
