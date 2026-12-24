/* Author: Omid Dabbaghchi Mokri. entekhab.net: the note pad's door to the drawing board, and the small pictures of boards in the pad.
   EKBOARD.open({id, name, n, u, shapes, lang, rtl, host, fs, save(shapes, u) → {a: 'ok' | why not, n note id}, done()}) opens the full board (assets/board/),
   the same one as /board/, fetched on the first opening. EKBOARD.thumb(canvas, shapes) · EKBOARD.drop(id), .back(id): to the bin and out of it.
   The full board lives in IndexedDB (assets/board/store.js) under the id of its record here; the record keeps a light copy of it as shapes (EKPADC.shape),
   for the small picture, and so another device of the same account has something to open. Bump BV together with VER in scripts/build_board.py. */
(function () {
  'use strict';
  var w = window, d = document, C = w.EKPADC, BV = '3', LOAD = null; if (!C || w.EKBOARD) return;
  var INK = ['#f4f4f2', '#f7931a', '#22c55e', '#ef4444', '#38bdf8', '#facc15'], BG = '#0d0d0c', FONT = 'Vazirmatn, system-ui, sans-serif', NUM = '"Space Grotesk", Vazirmatn, system-ui, sans-serif', WD = [0, 2, 4, 7], SZ = [0, 18, 26, 38];
  function rtlText(s) { var m = /[A-Za-z\u0590-\u08ff\ufb1d-\ufefc]/.exec(s); return !!m && m[0] > 'z'; }

  /* ================================================================ drawing: g already carries the view, A = the visible box in board points */
  function pts(s) { var r = [], x = 0, y = 0, i; for (i = 0; i < s.d.length; i += 2) { x += s.d[i]; y += s.d[i + 1]; r.push([x / 2, y / 2]); } return r; }
  function put(g, s, tx, x, y, size, al, base) { g.font = '700 ' + size + 'px ' + FONT; g.direction = rtlText(tx) ? 'rtl' : 'ltr'; g.textAlign = al || 'left'; g.textBaseline = base || 'top'; g.fillText(tx, x, y); }
  function one(g, s, A) {
    var c = INK[s.c], q, i, b = s.a; g.strokeStyle = g.fillStyle = c; g.lineWidth = WD[s.w]; g.lineCap = g.lineJoin = 'round';
    if (s.k === 'p') {
      q = pts(s); g.beginPath(); if (q.length === 1) { g.arc(q[0][0], q[0][1], WD[s.w] * 0.8, 0, 7); g.fill(); return; }
      g.moveTo(q[0][0], q[0][1]); for (i = 1; i < q.length - 1; i++) g.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); g.lineTo(q[i][0], q[i][1]); g.stroke();
    } else if (s.k === 'l' || s.k === 'a') {
      g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[2], b[3]); g.stroke();
      if (s.k === 'a') { var an = Math.atan2(b[3] - b[1], b[2] - b[0]), h = 9 + WD[s.w] * 3; g.beginPath(); g.moveTo(b[2] - h * Math.cos(an - 0.5), b[3] - h * Math.sin(an - 0.5)); g.lineTo(b[2], b[3]); g.lineTo(b[2] - h * Math.cos(an + 0.5), b[3] - h * Math.sin(an + 0.5)); g.stroke(); }
    } else if (s.k === 'z') {
      var x = Math.min(b[0], b[2]), y = Math.min(b[1], b[3]); g.globalAlpha = 0.16; g.fillRect(x, y, Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1])); g.globalAlpha = 1; g.lineWidth = WD[s.w] * 0.7; g.strokeRect(x, y, Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1])); if (s.t) put(g, s, s.t, x + 8, y + 6, 15);
    } else if (s.k === 'h') {
      g.beginPath(); g.moveTo(A[0], s.y); g.lineTo(A[2], s.y); g.stroke();
      if (s.t) { var z = A[4] || 1, f = 14 * z; g.font = '700 ' + f + 'px ' + NUM; var tw = g.measureText(s.t).width + 16 * z, hh = 24 * z; g.beginPath(); if (g.roundRect) g.roundRect(A[2] - tw - 8 * z, s.y - hh / 2, tw, hh, 7 * z); else g.rect(A[2] - tw - 8 * z, s.y - hh / 2, tw, hh); g.fill(); g.fillStyle = s.c === 3 ? '#fff' : '#111'; g.direction = rtlText(s.t) ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.t, A[2] - tw / 2 - 8 * z, s.y + z); }
    } else if (s.k === 't') put(g, s, s.t, s.x, s.y, SZ[s.w]);
  }
  var ruler = null;
  function textBox(s) { if (!ruler) ruler = d.createElement('canvas').getContext('2d'); var n = s.t.length * SZ[s.w] * 0.5; if (ruler) { ruler.font = '700 ' + SZ[s.w] + 'px ' + FONT; n = ruler.measureText(s.t).width || n; } return [s.x, s.y, s.x + n, s.y + SZ[s.w] * 1.35]; }
  function box(s) {
    if (s.k === 'p') { var b = [1e9, 1e9, -1e9, -1e9]; pts(s).forEach(function (q) { b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; }); return b; }
    if (s.k === 'h') return null; if (s.k === 't') return textBox(s); return [Math.min(s.a[0], s.a[2]), Math.min(s.a[1], s.a[3]), Math.max(s.a[0], s.a[2]), Math.max(s.a[1], s.a[3])];
  }
  function bounds(S) {
    var b = [1e9, 1e9, -1e9, -1e9]; S.forEach(function (s) { var q = box(s); if (q) b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; else b = [b[0], Math.min(b[1], s.y), b[2], Math.max(b[3], s.y)]; });
    if (b[3] < b[1]) return [0, 0, 640, 360]; if (b[2] < b[0]) { b[0] = 0; b[2] = 640; } return b;
  }
  /* the box to show, grown to the shape of the frame it goes in */
  function frame(S, W0, H0, pad) { var b = bounds(S), bw = b[2] - b[0] + 2 * pad, bh = b[3] - b[1] + 2 * pad, z = Math.min(W0 / bw, H0 / bh); return { z: z, x: (b[0] + b[2]) / 2 - W0 / z / 2, y: (b[1] + b[3]) / 2 - H0 / z / 2 }; }
  function scene(g, S, v, W0, H0, k) { g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = BG; g.fillRect(0, 0, W0, H0); g.setTransform(k * v.z, 0, 0, k * v.z, -v.x * v.z * k, -v.y * v.z * k); var A = [v.x, v.y, v.x + W0 / v.z, v.y + H0 / v.z, 1 / v.z]; S.forEach(function (s) { one(g, s, A); }); }
  function thumb(cv, S) { var g = cv.getContext('2d'), v; if (!g) return; v = frame(S, cv.width, cv.height, 30); v.z = Math.min(v.z, 1); var u = bounds(S); v.x = (u[0] + u[2]) / 2 - cv.width / v.z / 2; v.y = (u[1] + u[3]) / 2 - cv.height / v.z / 2; scene(g, S, v, cv.width, cv.height, 1); }

  /* ================================================================ the full board */
  function script(f) { return new Promise(function (ok, no) { var s = d.createElement('script'); s.src = '/assets/board/' + f + '.js?v=' + BV; s.onload = ok; s.onerror = function () { s.remove(); no(new Error(f)); }; d.head.appendChild(s); }); }
  function css() { if (d.querySelector('link[href*="/assets/board/board.css"]')) return Promise.resolve(); return new Promise(function (ok, no) { var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/board/board.css?v=' + BV; l.onload = ok; l.onerror = function () { l.remove(); no(new Error('css')); }; d.head.appendChild(l); }); }
  function store() { return (w.EKBC ? Promise.resolve() : script('core')).then(function () { return w.EKBS ? 0 : script('store'); }).then(function () { return w.EKBS; }); }
  function engine() { if (w.EKB) return Promise.resolve(w.EKB); if (!LOAD) { LOAD = Promise.all([css(), store()]).then(function () { return script('words'); }).then(function () { return script('draw'); }).then(function () { return script('app'); }).then(function () { return w.EKB; }); LOAD.catch(function () { LOAD = null; }); } return LOAD; }
  function open(o) { return engine().then(function (E) { if (E.now) return E.now; return E.open({ id: o.id, name: o.name, lang: o.lang, rtl: o.rtl, host: o.host, fs: o.fs, note: { n: o.n, shapes: o.shapes, u: o.u || 0, save: o.save }, done: o.done }); }); }
  function quiet(f) { return function (id) { return store().then(function (S) { return S[f](id); }).catch(function () { }); }; }
  w.EKBOARD = { open: open, thumb: thumb, bounds: bounds, drop: quiet('trash'), back: quiet('back') };
})();
