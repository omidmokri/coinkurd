/* Author: Omid Dabbaghchi Mokri. entekhab.net: how every element of the drawing board looks (canvas 2D), the background and the pictures that
   leave the board. EKBD.draw(g, e, R): g already carries the view; R = {z zoom, A visible box, light, img(id) → picture, t(key) → word, by(id) → element}.
   Paths and text layouts hang on the element object itself (core.js never changes one in place), so thousands of strokes cost their path once. */
(function () {
  'use strict';
  var w = window, d = document, C = w.EKBC, D = {}; if (!C) return;
  var FF = ['Vazirmatn, system-ui, sans-serif', '"Space Grotesk", Vazirmatn, system-ui, sans-serif', '"Archivo Black", "Vazirmatn", system-ui, sans-serif', '"Noto Nastaliq Urdu", Vazirmatn, serif', 'ui-monospace, Consolas, "Courier New", Vazirmatn, monospace'], LH = [1.5, 1.4, 1.35, 2.3, 1.45];
  var NUM = '"Space Grotesk", Vazirmatn, system-ui, sans-serif', HUNG = { text: 1, note: 1, shape: 1, img: 1, re: 1, cm: 1 }, DASH = { 1: [4, 3], 2: [0.01, 2.2] };
  D.FF = FF; D.LH = LH;
  function rtl(s) { var m = /[A-Za-z\u0590-\u08ff\ufb1d-\ufefc]/.exec(s); return !!m && m[0] > 'z'; }
  D.rtl = rtl;
  D.ink = function (c, light) { return c === 'ink' || !c ? (light ? '#171714' : '#f4f4f2') : c; };
  function dark(c) { return (parseInt(c.substr(1, 2), 16) * 299 + parseInt(c.substr(3, 2), 16) * 587 + parseInt(c.substr(5, 2), 16) * 114) / 1000 < 140; }
  D.on = function (c) { return dark(c) ? '#ffffff' : '#16150f'; };
  /* on a background of one's own choice, and on every board since version 5 (vs), a colour that would drown in it goes a little darker or lighter, as far as it must */
  var VIS = {}; D.vis = function (c, R, min) { if (!R.own || c.length !== 7 || C.contrast(c, R.bg) >= min) return c; var k = c + R.bg + min, q = VIS[k], i, t = R.light ? 0 : 255; if (!q) { q = c; for (i = 1; i <= 9 && C.contrast(q, R.bg) < min; i++) q = '#' + [1, 3, 5].map(function (j) { var v = parseInt(c.substr(j, 2), 16); return ('0' + Math.round(v + (t - v) * i * 0.1).toString(16)).slice(-2); }).join(''); VIS[k] = q; } return q; };
  var PC = new WeakMap(), TC = new WeakMap(), mg = null;
  function M() { if (!mg) mg = d.createElement('canvas').getContext('2d'); return mg; }
  D.forget = function () { TC = new WeakMap(); };                                   /* a font arrived: measure again */

  /* ================================================================ words into lines */
  function font(e, fs) { return (e.bo ? '700 ' : '400 ') + fs + 'px ' + FF[e.ff || 0]; }
  function wrap(tx, f, max) {
    var g = M(), out = [], wd = 0; g.font = f; g.direction = 'ltr';
    tx.split('\n').forEach(function (par) {
      var r = rtl(par); if (max == null || g.measureText(par).width <= max) { out.push({ s: par, r: r }); wd = Math.max(wd, g.measureText(par).width); return; }
      var cur = ''; par.split(/(\s+)/).forEach(function (k) {
        if (!k) return; if (g.measureText(cur + k).width <= max || (!cur && /^\s+$/.test(k))) { cur += k; return; } if (cur.trim()) { out.push({ s: cur.replace(/\s+$/, ''), r: r }); cur = ''; } if (/^\s+$/.test(k)) return;
        while (g.measureText(k).width > max && k.length > 1) { var n = k.length; while (n > 1 && g.measureText(k.slice(0, n)).width > max) n--; out.push({ s: k.slice(0, n), r: r }); k = k.slice(n); } cur = k;
      }); out.push({ s: cur.replace(/\s+$/, ''), r: r });
    }); out.forEach(function (l) { wd = Math.max(wd, g.measureText(l.s).width); }); return { L: out, w: wd };
  }
  /* the size a text needs */
  D.size = function (e) { var q = wrap(e.tx, font(e, e.fs), e.wr ? e.w : null); return { w: Math.ceil(e.wr ? e.w : q.w + 2), h: Math.ceil(q.L.length * e.fs * LH[e.ff || 0]), L: q.L }; };
  D.fitText = function (e) { var s = D.size(e); return C.with(e, { w: Math.max(8, s.w), h: s.h }); };
  function lay(e, k, f) { var m = TC.get(e); if (!m) TC.set(e, m = {}); return m[k] || (m[k] = f()); }
  /* a text stands on one side: the side of its first word, also where a later line is in the other script */
  var NEG = /^\s*[-−+][\d۰-۹٠-٩][\d۰-۹٠-٩.,٫٬/]*\s*$/;                             /* the sign of a number stands on its left, also with Persian and Kurdish digits */
  function lines(g, L, x, y, wd, lh, al) { var R0 = false; L.some(function (l) { if (/[A-Za-z\u0590-\u08ff\ufb1d-\ufefc]/.test(l.s)) { R0 = l.r; return true; } return false; }); g.textBaseline = 'middle'; L.forEach(function (l, i) { if (!l.s) return; g.direction = l.r ? 'rtl' : 'ltr'; var a = al === 'c' ? 'center' : (al === 'e') !== R0 ? 'right' : 'left'; g.textAlign = a; g.fillText(NEG.test(l.s) ? '\u202d' + l.s + '\u202c' : l.s, a === 'center' ? x + wd / 2 : a === 'right' ? x + wd : x, y + (i + 0.52) * lh); }); }
  function block(g, e, k, tx, x, y, wd, ht, fs, al, min) {
    var q = lay(e, k, function () { var s = fs, r; for (; ;) { r = wrap(tx, font(e, s), wd); if (!min || (r.L.length * s * 1.45 <= ht && r.w <= wd + 1) || s <= min) break; s = Math.max(min, s * 0.92); } return { L: r.L, s: s }; });
    g.font = font(e, q.s); var h = q.L.length * q.s * 1.45; lines(g, q.L, x, y + (ht - h) / 2, wd, q.s * 1.45, al);
  }
  function tag(g, s, x, y, bg, fg, z, al) {                                          /* a small label that keeps its size on screen */
    var f = 13 * z, tw, h = 22 * z; if (rtl(s)) s = s.replace(/\([^()]*\)|[+−-]?\d[\d.,]*%/g, function (m) { return '\u2066' + m + '\u2069'; }); g.font = '700 ' + f + 'px ' + NUM; tw = g.measureText(s).width + 14 * z; x = al === 'r' ? x - tw : al === 'c' ? x - tw / 2 : x; g.fillStyle = bg; g.beginPath(); if (g.roundRect) g.roundRect(x, y - h / 2, tw, h, 6 * z); else g.rect(x, y - h / 2, tw, h); g.fill(); g.fillStyle = fg || D.on(bg); g.direction = rtl(s) ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x + tw / 2, y + z); return tw;
  }

  /* ================================================================ paths */
  function poly(p, P, close) { P.forEach(function (q, i) { if (i) p.lineTo(q[0], q[1]); else p.moveTo(q[0], q[1]); }); if (close) p.closePath(); }
  function smooth(p, P, n) { p.moveTo(P[0], P[1]); if (n === 2) { p.lineTo(P[3], P[4]); return; } for (var i = 1; i < n - 2; i++) p.quadraticCurveTo(P[i * 3], P[i * 3 + 1], (P[i * 3] + P[i * 3 + 3]) / 2, (P[i * 3 + 1] + P[i * 3 + 4]) / 2); p.quadraticCurveTo(P[i * 3], P[i * 3 + 1], P[i * 3 + 3], P[i * 3 + 4]); }
  /* ---------------------------------------------------------------- kinds of pen. Every one is a path (f: filled, or drawn along its middle) with
     what makes it itself: q dots of ink, g a grain, a strength, edge a darker rim. The same points always give the same marks, so nothing flickers. */
  function rnd(i, j) { var v = Math.sin(i * 127.1 + j * 311.7 + 7.7) * 43758.5453; return v - Math.floor(v); }
  function ring(p, r) {
    var L = r.l, R = r.r, S = r.s, m = S.length - 1, i, a; p.moveTo(L[0][0], L[0][1]); for (i = 1; i < m; i++) p.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2); p.lineTo(L[m][0], L[m][1]);
    a = Math.atan2(L[m][1] - S[m][1], L[m][0] - S[m][0]); p.arc(S[m][0], S[m][1], Math.hypot(L[m][0] - S[m][0], L[m][1] - S[m][1]), a, a - Math.PI, true);
    for (i = m - 1; i > 0; i--) p.quadraticCurveTo(R[i][0], R[i][1], (R[i][0] + R[i - 1][0]) / 2, (R[i][1] + R[i - 1][1]) / 2); p.lineTo(R[0][0], R[0][1]); a = Math.atan2(R[0][1] - S[0][1], R[0][0] - S[0][0]); p.arc(S[0][0], S[0][1], Math.hypot(R[0][0] - S[0][0], R[0][1] - S[0][1]), a, a - Math.PI, true); p.closePath();
  }
  var NIB = 0.87;
  function kindPath(e) {
    var p = new Path2D(), P = e.p, n = P.length / 3, w0 = e.w, k = e.b, o = { p: p, f: 1 }, r, i, q, c = Math.cos(e.fl ? -NIB : NIB), s = Math.sin(e.fl ? -NIB : NIB); if (k === 'pencil' || k === 'chalk' || k === 'ball') o.g = k; if (k === 'felt') o.a = 0.9; if (k === 'water') { o.a = 0.34; o.edge = 1; }
    if (n === 1) { if (k === 'calli' || k === 'fount') { q = w0 * (k === 'calli' ? 0.5 : 0.36); i = w0 * 0.12; p.moveTo(P[0] - c * q, P[1] - s * q); p.lineTo(P[0] + c * q, P[1] + s * q); p.lineTo(P[0] + c * q + s * i, P[1] + s * q - c * i); p.lineTo(P[0] - c * q + s * i, P[1] - s * q - c * i); p.closePath(); } else p.arc(P[0], P[1], Math.max(0.6, w0 * (k === 'brush' ? 0.42 : 0.52)), 0, 7); return o; }
    if (k === 'roll' || k === 'felt') { o.f = 0; smooth(p, P, n); o.cap = k === 'felt' ? 'square' : 'round'; if (k === 'roll') { o.q = new Path2D(); [0, n - 1].forEach(function (j) { var h = w0 / 2 + Math.min(1.1, w0 * 0.12); o.q.moveTo(P[j * 3] + h, P[j * 3 + 1]); o.q.arc(P[j * 3], P[j * 3 + 1], h, 0, 7); }); } return o; }
    if (k === 'calli') {                                                              /* the flat nib itself, dragged along: every step covers a four-sided piece */
      r = C.ribbon(P, w0, function () { return 1; }); var S = r.s, u = c * w0 * 0.5, v = s * w0 * 0.5, a, b; for (i = 1; i < S.length; i++) { a = S[i - 1]; b = S[i]; q = [[a[0] - u, a[1] - v], [b[0] - u, b[1] - v], [b[0] + u, b[1] + v], [a[0] + u, a[1] + v]]; if ((b[0] - a[0]) * v - (b[1] - a[1]) * u < 0) q.reverse(); poly(p, q, 1); } o.rim = Math.max(0.6, w0 * 0.09); return o;
    }
    r = C.ribbon(P, w0, k === 'brush' ? function (z, i, dx, dy, S, A) { var T = A[A.length - 1], a = A[i]; return Math.max(0.35, w0 / 2 * (0.1 + 1.25 * z[2]) * Math.pow(Math.min(1, (a + w0 * 0.12) / Math.min(w0 * 1.1, T * 0.4 + 0.1)), 0.6) * Math.pow(Math.min(1, (T - a) / Math.min(w0 * 2.6, T * 0.6 + 0.1)), 0.75)); }
      : k === 'fount' ? function (z, i, dx, dy) { return Math.max(0.35, w0 / 2 * (0.24 + 0.98 * Math.abs(dx * s - dy * c)) * (0.72 + 0.56 * z[2])); }
      : k === 'chalk' ? function (z, i, dx, dy, S, A) { return w0 / 2 * (0.8 + 0.32 * z[2] + 0.16 * (rnd(Math.floor(A[i] / Math.max(2, w0 * 0.3)), 1) - 0.5)); }
      : k === 'water' ? function (z, i, dx, dy, S, A) { return w0 / 2 * (0.72 + 0.5 * z[2] + 0.12 * Math.sin(A[i] / (w0 * 1.7))); }
      : function (z) { return Math.max(0.3, w0 / 2 * (k === 'pencil' ? 0.6 + 0.8 * z[2] : 0.74 + 0.5 * z[2])); });
    ring(p, r); if (k === 'brush' && w0 > 5) bristles(p, r, w0); return o;
  }
  /* where the brush runs fast or runs dry the hairs part: thin gaps along the way, wound the other way round so they stay open */
  function bristles(p, r, w0) {
    var S = r.s, A = r.a, H = r.h, m = S.length - 1, T = A[m], st = w0 * 0.8, K = Math.min(900, Math.floor(T / st)), at = 0, b, j; function N(i) { var a = S[Math.max(0, i - 1)], c = S[Math.min(m, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; }
    for (b = 1; b < K; b++) { while (at < m && A[at] < b * st) at++; var dry = Math.max(0, 0.62 - S[at][2]) * 1.5 + Math.max(0, 1 - (T - A[at]) / (w0 * 5)) * 0.7; for (j = 0; j < 4; j++) { if (rnd(b, j) > dry) continue; var len = w0 * (0.8 + 2.4 * rnd(b, j + 9)), z = at, u = (rnd(b, j + 17) * 1.7 - 0.85), t = 0.035 + 0.06 * rnd(b, j + 23), F = [], B = []; while (z < m && A[z] < A[at] + len) { var f = (A[z] - A[at]) / len, g = Math.sin(Math.PI * Math.min(1, f + 0.02)) * t, q = N(z), h = H[z]; F.push([S[z][0] + q[0] * h * (u - g), S[z][1] + q[1] * h * (u - g)]); B.push([S[z][0] + q[0] * h * (u + g), S[z][1] + q[1] * h * (u + g)]); z++; } if (F.length > 2) poly(p, F.concat(B.reverse()), 1); } }
  }
  /* the grain of paper under a pencil, a chalk, a ballpoint: one small tile a colour */
  var TILE = {}, TN = 0;
  function grain(g, k, c) {
    var key = k + c, q = TILE[key]; if (!q) { if (TN > 60) { TILE = {}; TN = 0; } TN++; var n = 128, cv = d.createElement('canvas'), x, im, i, j, a, R_ = parseInt(c.substr(1, 2), 16), G_ = parseInt(c.substr(3, 2), 16), B_ = parseInt(c.substr(5, 2), 16); cv.width = cv.height = n; x = cv.getContext('2d'); im = x.createImageData(n, n);
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) { var v = rnd(i, j), u = rnd(i >> 1, (j >> 1) + 500), t = rnd(i >> 2, (j >> 2) + 900); a = k === 'ball' ? (v < 0.07 ? 120 : 238) : k === 'pencil' ? (u * 0.6 + v * 0.4 < 0.28 ? 36 : 110 + 120 * v) : (t * 0.35 + u * 0.4 + v * 0.25 < 0.34 ? 0 : 150 + 105 * u); var z = (i * n + j) * 4; im.data[z] = R_; im.data[z + 1] = G_; im.data[z + 2] = B_; im.data[z + 3] = a; }
      x.putImageData(im, 0, 0); q = TILE[key] = cv; }
    return g.createPattern(q, 'repeat');
  }
  function kind(g, e, c, al) {
    var q = cached(e, kindPath), a = al * (q.a || 1); g.globalAlpha = a; if (c.length !== 7) c = '#f4f4f2'; g.fillStyle = q.g ? grain(g, q.g, c) || c : c; if (q.f) g.fill(q.p); else { g.lineCap = q.cap; g.lineJoin = 'round'; g.stroke(q.p); g.lineCap = 'round'; } if (q.q) g.fill(q.q); if (q.rim) { g.lineWidth = q.rim; g.stroke(q.p); g.lineWidth = e.w; } if (q.edge) { g.globalAlpha = al * 0.3; g.lineWidth = Math.max(0.8, e.w * 0.07); g.stroke(q.p); g.lineWidth = e.w; } g.globalAlpha = al; g.fillStyle = c;
  }
  function penPath(e) {
    var p = new Path2D(), P = e.p, n = P.length / 3, r, i; if (n === 1) { r = Math.max(e.w * (e.fx || e.hl ? 0.5 : 0.35 + 0.65 * P[2]), 0.6); p.arc(P[0], P[1], r, 0, 7); return { p: p, f: 1 }; }
    if (e.fx || e.hl || e.ds) { smooth(p, P, n); return { p: p, f: 0 }; }
    r = C.ribbon(P, e.w); var L = r.l, R = r.r, S = r.s, m = S.length - 1;
    p.moveTo(L[0][0], L[0][1]); for (i = 1; i < L.length - 1; i++) p.quadraticCurveTo(L[i][0], L[i][1], (L[i][0] + L[i + 1][0]) / 2, (L[i][1] + L[i + 1][1]) / 2); p.lineTo(L[m][0], L[m][1]);
    var a = Math.atan2(L[m][1] - S[m][1], L[m][0] - S[m][0]); p.arc(S[m][0], S[m][1], Math.hypot(L[m][0] - S[m][0], L[m][1] - S[m][1]), a, a - Math.PI, true);
    for (i = m - 1; i > 0; i--) p.quadraticCurveTo(R[i][0], R[i][1], (R[i][0] + R[i - 1][0]) / 2, (R[i][1] + R[i - 1][1]) / 2); p.lineTo(R[0][0], R[0][1]); a = Math.atan2(R[0][1] - S[0][1], R[0][0] - S[0][0]); p.arc(S[0][0], S[0][1], Math.hypot(R[0][0] - S[0][0], R[0][1] - S[0][1]), a, a - Math.PI, true); p.closePath();
    return { p: p, f: 1 };
  }
  function shapePath(e) {
    var p = new Path2D(), x = e.x, y = e.y, W = e.w, H = e.h, r, q;
    if (e.s === 'ellipse') p.ellipse(x + W / 2, y + H / 2, W / 2, H / 2, 0, 0, 7); else if (e.s === 'round') { r = Math.min(W, H) * 0.2; if (p.roundRect) p.roundRect(x, y, W, H, r); else p.rect(x, y, W, H); }
    else if (e.s === 'cyl') { r = Math.min(H * 0.16, W * 0.3); p.moveTo(x, y + H - r); p.lineTo(x, y + r); p.ellipse(x + W / 2, y + r, W / 2, r, 0, Math.PI, 2 * Math.PI); p.lineTo(x + W, y + H - r); p.ellipse(x + W / 2, y + H - r, W / 2, r, 0, 0, Math.PI); q = p.in_ = new Path2D(); q.ellipse(x + W / 2, y + r, W / 2, r, 0, 0, Math.PI); }
    else if (e.s === 'cube') { poly(p, C.outline(e), 1); q = p.in_ = new Path2D(); q.moveTo(x, y + H * 0.28); q.lineTo(x + W * 0.72, y + H * 0.28); q.lineTo(x + W, y); q.moveTo(x + W * 0.72, y + H * 0.28); q.lineTo(x + W * 0.72, y + H); }
    else if (e.s === 'cone') { p.moveTo(x, y + H * 0.86); p.lineTo(x + W / 2, y); p.lineTo(x + W, y + H * 0.86); p.ellipse(x + W / 2, y + H * 0.86, W / 2, H * 0.14, 0, 0, Math.PI); p.closePath(); q = p.in_ = new Path2D(); q.ellipse(x + W / 2, y + H * 0.86, W / 2, H * 0.14, 0, Math.PI, 0); }
    else if (e.s === 'pyr') { poly(p, C.outline(e), 1); q = p.in_ = new Path2D(); q.moveTo(x + W * 0.46, y); q.lineTo(x + W * 0.62, y + H); }
    else if (e.s === 'sphere') { p.ellipse(x + W / 2, y + H / 2, W / 2, H / 2, 0, 0, 7); q = p.in_ = new Path2D(); q.ellipse(x + W / 2, y + H / 2, W / 2, H * 0.16, 0, Math.PI, 0, true); }
    else if (e.s === 'callout') { r = Math.min(W, H) * 0.14; var h = H * 0.78; p.moveTo(x + r, y); p.lineTo(x + W - r, y); p.quadraticCurveTo(x + W, y, x + W, y + r); p.lineTo(x + W, y + h - r); p.quadraticCurveTo(x + W, y + h, x + W - r, y + h); p.lineTo(x + W * 0.42, y + h); p.lineTo(x + W * 0.22, y + H); p.lineTo(x + W * 0.24, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); p.closePath(); }
    else if (e.s === 'cloud') { var K = [[0.2, 0.78, 0.0, 0.8, 0.02, 0.52], [0.03, 0.34, 0.14, 0.3, 0.2, 0.32], [0.22, 0.06, 0.5, 0.0, 0.58, 0.18], [0.72, 0.04, 0.9, 0.16, 0.86, 0.36], [1.02, 0.4, 1.02, 0.72, 0.84, 0.76], [0.8, 0.96, 0.6, 0.98, 0.54, 0.86], [0.46, 1.0, 0.24, 0.98, 0.2, 0.78]]; p.moveTo(x + 0.2 * W, y + 0.78 * H); K.forEach(function (c) { p.bezierCurveTo(x + c[0] * W, y + c[1] * H, x + c[2] * W, y + c[3] * H, x + c[4] * W, y + c[5] * H); }); p.closePath(); }
    else if (e.s === 'heart') { p.moveTo(x + W / 2, y + H); p.bezierCurveTo(x - W * 0.35, y + H * 0.45, x + W * 0.1, y - H * 0.25, x + W / 2, y + H * 0.25); p.bezierCurveTo(x + W * 0.9, y - H * 0.25, x + W * 1.35, y + H * 0.45, x + W / 2, y + H); p.closePath(); }
    else if (e.s === 'brace') { p.moveTo(x + W, y); p.quadraticCurveTo(x + W / 2, y, x + W / 2, y + H * 0.12); p.lineTo(x + W / 2, y + H * 0.4); p.quadraticCurveTo(x + W / 2, y + H / 2, x, y + H / 2); p.quadraticCurveTo(x + W / 2, y + H / 2, x + W / 2, y + H * 0.6); p.lineTo(x + W / 2, y + H * 0.88); p.quadraticCurveTo(x + W / 2, y + H, x + W, y + H); }
    else if (e.s === 'quest' || e.s === 'excl') p.ellipse(x + W / 2, y + H / 2, W / 2, H / 2, 0, 0, 7); else poly(p, C.outline(e), 1);
    return p;
  }
  function cached(e, f) { var p = PC.get(e); if (!p) PC.set(e, p = f(e)); return p; }
  function head(g, k, x, y, a, s) {
    var c = Math.cos, n = Math.sin; g.setLineDash([]); g.beginPath();
    if (k === 1) { g.moveTo(x - s * c(a - 0.5), y - s * n(a - 0.5)); g.lineTo(x, y); g.lineTo(x - s * c(a + 0.5), y - s * n(a + 0.5)); g.stroke(); }
    else if (k === 2) { g.moveTo(x, y); g.lineTo(x - s * c(a - 0.42), y - s * n(a - 0.42)); g.lineTo(x - s * c(a + 0.42), y - s * n(a + 0.42)); g.closePath(); g.fill(); g.stroke(); }
    else if (k === 3) { g.arc(x, y, s * 0.36, 0, 7); g.fill(); } else if (k === 4) { g.moveTo(x - s * 0.55 * n(a), y + s * 0.55 * c(a)); g.lineTo(x + s * 0.55 * n(a), y - s * 0.55 * c(a)); g.stroke(); }
  }
  function dash(g, e, wd) { if (e.ds) g.setLineDash(DASH[e.ds].map(function (v) { return Math.max(0.01, v * Math.max(2, wd)); })); }

  /* ================================================================ one element */
  D.draw = function (g, e, R) {
    var c = D.vis(D.ink(e.c, R.light), R, e.t === 'text' ? 2.7 : 1.5), a = e.a, z = 1 / Math.max(R.z, 0.4), b, i, p, q, s, ch = e.ch && R.by ? R.by(e.ch) : null; if (ch && ch.t !== 'chart') ch = null;
    if (ch && HUNG[e.t]) { i = e.x + e.w / 2; s = e.y + e.h / 2; if (i < ch.x || i > ch.x + ch.w || s < ch.y || s > ch.y + ch.h) return; } g.save(); if (e.o) g.globalAlpha = e.o; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = c; g.lineWidth = e.w;
    if (e.r) { g.translate(e.x + e.w / 2, e.y + e.h / 2); g.rotate(e.r); g.translate(-e.x - e.w / 2, -e.y - e.h / 2); }
    if (ch && !HUNG[e.t]) { g.beginPath(); g.rect(ch.x, ch.y, ch.w, ch.h - C.AY); g.clip(); }
    switch (e.t) {
      case 'pen': if (e.b) kind(g, e, c, e.o || 1); else { p = cached(e, penPath); if (e.hl) { g.globalAlpha = (e.o || 1) * 0.36; g.lineCap = 'butt'; g.lineJoin = 'round'; } if (p.f) g.fill(p.p); else { dash(g, e, e.w); g.stroke(p.p); } }
        if (e.ar && e.p.length > 3) { q = e.p; i = q.length - 3; for (s = i - 3; s > 0 && Math.hypot(q[i] - q[s], q[i + 1] - q[s + 1]) < 10 + e.w * 2; s -= 3); s = Math.max(0, s); head(g, 1, q[i], q[i + 1], Math.atan2(q[i + 1] - q[s + 1], q[i] - q[s]), 10 + e.w * 3); } break;
      case 'line':
        q = C.linePts(e); dash(g, e, e.w); g.beginPath(); if (e.k === 1) { p = C.ctrl(e); g.moveTo(a[0], a[1]); g.quadraticCurveTo(p[0], p[1], a[2], a[3]); } else if (e.k === 2) { var rr = Math.min(14, Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]) / 2); g.moveTo(q[0][0], q[0][1]); g.arcTo(q[1][0], q[1][1], q[2][0], q[2][1], rr); g.arcTo(q[2][0], q[2][1], q[3][0], q[3][1], rr); g.lineTo(q[3][0], q[3][1]); } else poly(g, q); g.stroke();
        s = 9 + e.w * 3; i = q.length - 1; var u = e.k === 1 ? Math.max(0, i - 3) : i - 1, v = e.k === 1 ? 3 : 1; if (e.h1) head(g, e.h1, a[2], a[3], Math.atan2(a[3] - q[u][1], a[2] - q[u][0]), s); if (e.h0) head(g, e.h0, a[0], a[1], Math.atan2(a[1] - q[v][1], a[0] - q[v][0]), s);
        if (e.tx) { p = e.k === 1 ? e.m : e.k === 2 ? [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2] : [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2]; g.setLineDash([]); var f = Math.max(16, 10 + e.w * 2); g.font = '700 ' + f + 'px ' + FF[0]; i = g.measureText(e.tx).width; g.fillStyle = R.bg || (R.light ? '#fbfaf6' : '#0d0d0c'); g.globalAlpha = 0.88; g.fillRect(p[0] - i / 2 - 6, p[1] - f * 0.75, i + 12, f * 1.5); g.globalAlpha = e.o || 1; g.fillStyle = c; g.direction = rtl(e.tx) ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.tx, p[0], p[1] + 1); } break;
      case 'shape':
        p = cached(e, shapePath); if (e.cv) {                                          /* a curtain: closed it hides what is under it, open only its edge shows */
          g.lineWidth = 2; if (e.cv === 2) { g.globalAlpha = 0.55; g.strokeStyle = c; g.setLineDash([10, 8]); g.stroke(p); break; }
          g.fillStyle = R.light ? '#e9e4d8' : '#26221c'; g.fill(p); g.save(); g.clip(p); g.strokeStyle = c; g.globalAlpha = 0.16; g.lineWidth = 10; g.beginPath(); for (i = -e.h; i < e.w; i += 34) { g.moveTo(e.x + i, e.y + e.h); g.lineTo(e.x + i + e.h, e.y); } g.stroke(); g.restore(); g.strokeStyle = c; g.stroke(p);
          g.fillStyle = c; g.font = '700 ' + Math.min(e.h * 0.55, e.w * 0.4, 110) + 'px ' + NUM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText('?', e.x + e.w / 2, e.y + e.h * 0.53); break;
        } g.lineWidth = e.sw; if (C.SOLID[e.s] || e.f) { g.globalAlpha = (e.o || 1) * (C.SOLID[e.s] ? 1 : e.fo); g.fillStyle = C.SOLID[e.s] ? c : D.ink(e.f, R.light); g.fill(p); g.globalAlpha = e.o || 1; } if (e.sw && !C.SOLID[e.s]) { dash(g, e, e.sw); g.stroke(p); if (p.in_) g.stroke(p.in_); }
        if (e.s === 'quest' || e.s === 'excl') { g.fillStyle = D.on(c.length === 7 ? c : '#f4f4f2'); g.font = '700 ' + e.h * 0.72 + 'px ' + NUM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(e.s === 'quest' ? '?' : '!', e.x + e.w / 2, e.y + e.h * 0.54); }
        else if (e.tx) { g.setLineDash([]); s = Math.min(16, e.w * 0.06) + e.sw; q = e.s === 'ellipse' || e.s === 'diamond' || e.s === 'tri' ? e.w * 0.14 : 0; g.fillStyle = e.f && e.fo > 0.7 ? D.on(D.ink(e.f, R.light)) : D.vis(c, R, 4.2); block(g, e, 'tx', e.tx, e.x + s + q, e.y + (e.s === 'tri' ? e.h * 0.3 : 0), e.w - 2 * (s + q), e.h * (e.s === 'callout' ? 0.78 : e.s === 'tri' ? 0.68 : 1), e.fs, 'c'); } break;
      case 'text':
        q = lay(e, 'tx', function () { return D.size(e); }); if (e.hb) { g.fillStyle = D.ink(e.hb, R.light); s = e.fs * 0.3; g.beginPath(); if (g.roundRect) g.roundRect(e.x - s, e.y - s * 0.4, e.w + 2 * s, e.h + s * 0.8, s); else g.rect(e.x - s, e.y - s * 0.4, e.w + 2 * s, e.h + s * 0.8); g.fill(); g.fillStyle = e.c === 'ink' ? D.on(D.ink(e.hb, R.light)) : c; } g.font = font(e, e.fs); lines(g, q.L, e.x, e.y, e.w, e.fs * LH[e.ff || 0], e.al); break;
      case 'note':
        g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14 * R.z; g.shadowOffsetY = 5 * R.z; g.fillStyle = e.f; g.fillRect(e.x, e.y, e.w, e.h); g.shadowColor = 'transparent'; g.fillStyle = '#1c1a14'; if (e.tx) { s = Math.min(e.w, e.h) * 0.08; block(g, e, 'tx', e.tx, e.x + s, e.y + s, e.w - 2 * s, e.h - 2 * s, Math.min(e.fs, e.h * 0.4), e.al || 'c', 6); } break;
      case 'img':
        p = R.img && R.img(e.i); if (p) { g.imageSmoothingQuality = 'high'; try { g.drawImage(p, e.x, e.y, e.w, e.h); } catch (x) { } } else { g.lineWidth = 1.5 * z; g.setLineDash([6 * z, 5 * z]); g.strokeStyle = '#8a8a82'; g.strokeRect(e.x, e.y, e.w, e.h); } break;
      case 're': g.font = Math.min(e.w, e.h) * 0.82 + 'px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillStyle = c; g.fillText(C.REACTS[e.k], e.x + e.w / 2, e.y + e.h * 0.54); break;
      case 'cm':                                                                                                    /* a comment: a small bubble; its words open at a press */
        g.fillStyle = c = e.c === 'ink' ? '#f7931a' : c; s = e.w; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 8 * R.z; g.beginPath(); g.arc(e.x + s / 2, e.y + s / 2, s / 2, Math.PI * 0.5, Math.PI * 2.0 + Math.PI * 0); g.arc(e.x + s / 2, e.y + s / 2, s / 2, 0, Math.PI * 0.5); g.lineTo(e.x, e.y + s); g.lineTo(e.x, e.y + s / 2); g.fill(); g.shadowColor = 'transparent';
        g.strokeStyle = D.on(c); g.lineWidth = s * 0.075; g.beginPath(); [0.36, 0.52, 0.68].forEach(function (y, j) { g.moveTo(e.x + s * 0.27, e.y + s * y); g.lineTo(e.x + s * (j === 2 ? 0.55 : 0.73), e.y + s * y); }); g.stroke(); break;
      case 'vid':
        s = Math.min(e.w, e.h); g.fillStyle = '#101014'; g.beginPath(); if (g.roundRect) g.roundRect(e.x, e.y, e.w, e.h, s * 0.05); else g.rect(e.x, e.y, e.w, e.h); g.fill(); g.strokeStyle = 'rgba(160,160,170,.55)'; g.lineWidth = Math.max(1, s * 0.006); g.stroke();
        g.fillStyle = '#ff0033'; g.beginPath(); p = s * 0.17; if (g.roundRect) g.roundRect(e.x + e.w / 2 - p * 1.4, e.y + e.h / 2 - p, p * 2.8, p * 2, p * 0.5); else g.rect(e.x + e.w / 2 - p * 1.4, e.y + e.h / 2 - p, p * 2.8, p * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(e.x + e.w / 2 - p * 0.36, e.y + e.h / 2 - p * 0.5); g.lineTo(e.x + e.w / 2 + p * 0.52, e.y + e.h / 2); g.lineTo(e.x + e.w / 2 - p * 0.36, e.y + e.h / 2 + p * 0.5); g.fill();
        g.font = '500 ' + s * 0.06 + 'px ' + NUM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillStyle = 'rgba(255,255,255,.72)'; g.fillText('youtu.be/' + e.v, e.x + e.w / 2, e.y + e.h - s * 0.1); break;
      case 'table': table(g, e, R, c); break; case 'frame': break; case 'cnd': candles(g, e); break; case 'chart': chart(g, e, R); break;
      case 'poly':
        p = cached(e, function () { var h = new Path2D(), P = C.points(e); if (e.sm) smooth(h, [].concat.apply([], P.map(function (k) { return [k[0], k[1], 0]; })), P.length); else poly(h, P, e.cl); return h; }); if (e.f) { g.globalAlpha = (e.o || 1) * e.fo; g.fillStyle = D.ink(e.f, R.light); g.fill(p); g.globalAlpha = e.o || 1; g.fillStyle = c; } dash(g, e, e.w); g.stroke(p); if (e.h1) { i = e.p.length; head(g, e.h1, e.p[i - 2], e.p[i - 1], Math.atan2(e.p[i - 1] - e.p[i - 3], e.p[i - 2] - e.p[i - 4]), 9 + e.w * 3); }
        if (e.lb) { q = C.points(e); g.setLineDash([]); q.forEach(function (k, j) { if (!e.lb[j]) return; var pr = q[j - 1] || q[j + 1], up = !pr || k[1] <= pr[1]; tag(g, e.lb[j], k[0], k[1] + (up ? -1 : 1) * (18 * z + e.w), c, null, z, 'c'); }); } break;
      case 'lvl':
        b = e.inf ? [R.A[0], R.A[2]] : [Math.min(a[0], a[2]), Math.max(a[0], a[2])]; if (ch) b = [ch.x, ch.x + ch.w - C.AX]; dash(g, e, e.w); g.beginPath(); g.moveTo(b[0], a[1]); g.lineTo(b[1], a[1]); g.stroke(); g.setLineDash([]);
        s = ch ? C.fmt(C.scaleOf(ch).p(a[1])) : ''; if (ch) { g.fillStyle = c; tag(g, s, ch.x + ch.w - C.AX + 2 * z, a[1], c, null, Math.min(z, 1)); if (e.tx) tag(g, e.tx, ch.x + ch.w - C.AX - 6 * z, a[1] - 14 * z, c, null, z, 'r'); } else if (e.tx) tag(g, e.tx, b[1] - 8 * z, a[1], c, null, z, 'r'); break;
      case 'zone':
        b = [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.abs(a[2] - a[0]), Math.abs(a[3] - a[1])]; g.globalAlpha = (e.o || 1) * e.fo; g.fillRect(b[0], b[1], b[2], b[3]); g.globalAlpha = e.o || 1; dash(g, e, e.w); g.strokeRect(b[0], b[1], b[2], b[3]); g.setLineDash([]);
        if (e.tx) { s = Math.max(9, Math.min(30, b[3] * 0.4, 16 * Math.max(1, z))); g.font = '700 ' + s + 'px ' + FF[0]; q = rtl(e.tx); g.direction = q ? 'rtl' : 'ltr'; g.textAlign = q ? 'right' : 'left'; g.textBaseline = 'middle'; g.fillText(e.tx, q ? b[0] + b[2] - 10 : b[0] + 10, b[1] + Math.min(b[3] / 2, s * 0.95)); }
        if (ch) { q = C.scaleOf(ch); tag(g, C.fmt(q.p(b[1])), ch.x + ch.w - C.AX + 2 * z, b[1], c, null, Math.min(z, 1)); tag(g, C.fmt(q.p(b[1] + b[3])), ch.x + ch.w - C.AX + 2 * z, b[1] + b[3], c, null, Math.min(z, 1)); } break;
      case 'chan':
        q = C.points(e); g.globalAlpha = (e.o || 1) * 0.1; g.beginPath(); poly(g, [q[0], q[1], q[3], q[2]], 1); g.fill(); g.globalAlpha = e.o || 1; dash(g, e, e.w); g.beginPath(); g.moveTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.moveTo(q[2][0], q[2][1]); g.lineTo(q[3][0], q[3][1]); g.stroke(); g.lineWidth = Math.max(1, e.w * 0.5); g.setLineDash([8, 7]); g.beginPath(); g.moveTo((q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2); g.lineTo((q[1][0] + q[3][0]) / 2, (q[1][1] + q[3][1]) / 2); g.stroke(); break;
      case 'fib': fib(g, e, R, ch, z, C.FIB, a[1], a[3], Math.min(a[0], a[2]), Math.max(a[0], a[2])); g.lineWidth = Math.max(1, e.w * 0.6); g.setLineDash([6, 6]); g.strokeStyle = c; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.stroke(); break;
      case 'fibx': q = Math.max(a[2], a[4]); g.setLineDash([6, 6]); g.lineWidth = Math.max(1, e.w * 0.6); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.lineTo(a[4], a[5]); g.stroke(); g.setLineDash([]); fib(g, e, R, ch, z, C.FIBX, a[5] + a[3] - a[1], a[5], Math.min(a[2], a[4]), Math.max(q, Math.min(a[2], a[4]) + 160)); break;
      case 'pfork': q = C.fork(e); dash(g, e, e.w); g.beginPath(); q.forEach(function (k) { g.moveTo(k[0], k[1]); g.lineTo(k[2], k[3]); }); g.stroke(); break;
      case 'pos': pos(g, e, R, ch, z); break;
      case 'rng':
        b = [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.abs(a[2] - a[0]), Math.abs(a[3] - a[1])]; s = a[3] <= a[1]; c = s ? '#22c55e' : '#ef4444'; g.fillStyle = g.strokeStyle = c; g.globalAlpha = 0.14; g.fillRect(b[0], b[1], b[2], b[3]); g.globalAlpha = 1; i = b[0] + b[2] / 2; g.lineWidth = Math.max(1.5, e.w * 0.7); g.beginPath(); g.moveTo(i, a[1]); g.lineTo(i, a[3]); g.moveTo(b[0], a[1]); g.lineTo(b[0] + b[2], a[1]); g.moveTo(b[0], a[3]); g.lineTo(b[0] + b[2], a[3]); g.stroke(); head(g, 1, i, a[3], s ? -Math.PI / 2 : Math.PI / 2, 12);
        if (ch) { q = C.scaleOf(ch); p = q.p(a[1]); u = q.p(a[3]); v = Math.round(Math.abs(q.i(a[2]) - q.i(a[0]))); tag(g, (u >= p ? '+' : '−') + C.fmt(Math.abs(u - p)) + '  (' + (u >= p ? '+' : '−') + Math.abs((u / p - 1) * 100).toFixed(2) + '%)  ' + v + ' ' + R.t('bars'), i, a[3] + (s ? -18 : 18) * z, c, '#fff', z, 'c'); } break;
    }
    g.restore();
    if (e.ln) { b = C.box(e); g.save(); g.fillStyle = '#38bdf8'; g.beginPath(); g.arc(b[2], b[1], 9 * z, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.8 * z; g.beginPath(); g.moveTo(b[2] - 3.5 * z, b[1] + 3.5 * z); g.lineTo(b[2] + 3.5 * z, b[1] - 3.5 * z); g.lineTo(b[2] - 0.5 * z, b[1] - 3.5 * z); g.moveTo(b[2] + 3.5 * z, b[1] - 3.5 * z); g.lineTo(b[2] + 3.5 * z, b[1] + 0.5 * z); g.stroke(); g.restore(); }
  };
  function fib(g, e, R, ch, z, LV, y0, y1, x1, x2) {
    var S = ch ? C.scaleOf(ch) : null, prev = null; if (ch && e.ex) x2 = ch.x + ch.w - C.AX;
    LV.forEach(function (l, i) { var y = y1 + (y0 - y1) * l, c = LV === C.FIB ? C.FIBC[i] : C.FIBC[(i + 1) % 9]; if (prev != null) { g.globalAlpha = 0.09; g.fillStyle = c; g.fillRect(x1, Math.min(prev, y), x2 - x1, Math.abs(y - prev)); } g.globalAlpha = e.o || 1; g.strokeStyle = c; g.lineWidth = Math.max(1, e.w * 0.6); g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke(); prev = y; var f = 13 * Math.min(2.2, Math.max(0.6, z)); g.font = '700 ' + f + 'px ' + NUM; g.fillStyle = D.vis(c, R, 2.4); g.direction = 'ltr'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(l + (S ? '  ' + C.fmt(S.p(y)) : ''), x1 + 5, y - 2); });
  }
  function pos(g, e, R, ch, z) {
    var a = e.a, x = Math.min(a[0], a[2]), W = Math.abs(a[2] - a[0]), K = C.risk(e, ch), G = '#22c55e', B = '#ef4444', m = x + W / 2, up; function band(y, c) { g.globalAlpha = 0.2; g.fillStyle = c; g.fillRect(x, Math.min(a[1], y), W, Math.abs(y - a[1])); g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + W, y); g.stroke(); } band(a[4], G); band(a[3], B);
    g.strokeStyle = D.ink('ink', R.light); g.lineWidth = 2; g.beginPath(); g.moveTo(x, a[1]); g.lineTo(x + W, a[1]); g.stroke(); up = a[4] < a[1] ? -1 : 1;
    tag(g, R.t('target') + (ch ? ' ' + C.fmt(K.t) + '  (' + Math.abs(K.pt).toFixed(2) + '%)' : ''), m, a[4] + up * 14 * z, G, '#06250f', z, 'c'); tag(g, R.t('stop') + (ch ? ' ' + C.fmt(K.s) + '  (' + Math.abs(K.ps).toFixed(2) + '%)' : ''), m, a[3] - up * 14 * z, B, '#fff', z, 'c');
    tag(g, R.t(K.long ? 'long' : 'short') + (ch ? ' ' + C.fmt(K.e) : '') + '   R:R ' + K.rr.toFixed(2), m, a[1], R.light ? '#171714' : '#f4f4f2', null, z, 'c');
  }
  function table(g, e, R, c) {
    var x, y = e.y, i, j, n = e.cw.length; g.lineWidth = 1.5; if (e.hd) { g.globalAlpha = 0.16; g.fillStyle = c; g.fillRect(e.x, e.y, e.w, e.rh[0] * e.h); g.globalAlpha = 1; } g.strokeStyle = c; g.globalAlpha = 0.55; g.beginPath(); g.rect(e.x, e.y, e.w, e.h); for (i = 0, y = e.y; i < e.rh.length - 1; i++) { y += e.rh[i] * e.h; g.moveTo(e.x, y); g.lineTo(e.x + e.w, y); } for (j = 0, x = right(e) ? e.x + e.w : e.x, i = right(e) ? -1 : 1; j < n - 1; j++) { x += i * e.cw[j] * e.w; g.moveTo(x, e.y); g.lineTo(x, e.y + e.h); } g.stroke(); g.globalAlpha = 1; g.fillStyle = c;
    D.cells(e).forEach(function (q) { var t = e.rows[q.i][q.j]; if (t) { g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, q.h); g.clip(); block(g, { bo: e.hd && !q.i ? 1 : 0, ff: 0, id: 0 }, 'x', t, q.x + 8, q.y + 4, q.w - 16, q.h - 8, e.fs, 'c', 7); g.restore(); } });
  }
  /* a table reads the way its words run: Persian and Kurdish from the right */
  function right(e) { return rtl(e.rows.map(function (q) { return q.join(' '); }).join(' ')); }
  D.cells = function (e) { var r = [], y = e.y, i, j, x, R = right(e); for (i = 0; i < e.rh.length; i++) { x = R ? e.x + e.w : e.x; for (j = 0; j < e.cw.length; j++) { var cw = e.cw[j] * e.w; if (R) x -= cw; r.push({ i: i, j: j, x: x, y: y, w: cw, h: e.rh[i] * e.h }); if (!R) x += cw; } y += e.rh[i] * e.h; } return r; };
  function candles(g, e) {
    var cw = e.w / e.d.length, bw = Math.max(1, cw * 0.66), P = cached(e, function () { var u = [new Path2D(), new Path2D()], v = [new Path2D(), new Path2D()]; C.cndAbs(e).forEach(function (q, i) { var x = e.x + (i + 0.5) * cw, k = q[3] <= q[0] ? 0 : 1; v[k].moveTo(x, q[1]); v[k].lineTo(x, q[2]); u[k].rect(x - bw / 2, Math.min(q[0], q[3]), bw, Math.max(1.5, Math.abs(q[3] - q[0]))); }); return { u: u, v: v }; });
    g.lineWidth = Math.max(1.2, cw * 0.1); g.lineCap = 'butt'; [e.cu, e.cd].forEach(function (c, k) { g.strokeStyle = g.fillStyle = c; g.stroke(P.v[k]); g.fill(P.u[k]); });
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function chart(g, e, R) {
    var S = C.scaleOf(e), L = R.light, m = C.count(e), a = Math.max(0, e.i0), b = Math.min(m, e.i0 + e.n), i, x, cw = S.cw, bw = Math.max(0.6, cw * 0.7), ink = L ? '#3b3b34' : '#a9a9a1', G = L ? '#0f9d58' : '#22c55e', B = L ? '#d93025' : '#ef4444', k = L ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.07)';
    g.beginPath(); g.rect(e.x, e.y, e.w, e.h); g.fillStyle = L ? '#ffffff' : '#11110f'; g.fill(); g.strokeStyle = L ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.stroke(); g.save(); g.beginPath(); g.rect(e.x, e.y, e.w, e.h); g.clip();
    g.font = '500 11px ' + NUM; g.direction = 'ltr'; g.textBaseline = 'middle'; g.textAlign = 'left'; C.steps(e.lo, e.hi, Math.max(3, S.ph / 52)).forEach(function (p) { var y = S.y(p); if (y < e.y + 6 || y > e.y + S.ph - 4) return; g.strokeStyle = k; g.beginPath(); g.moveTo(e.x, y); g.lineTo(e.x + S.pw, y); g.stroke(); g.fillStyle = ink; g.fillText(C.fmt(p), e.x + S.pw + 6, y); });
    g.textAlign = 'center'; var last = -1e9, pr = null; for (i = a; i < b; i++) { x = S.x(i); var dt = new Date(e.d[i][0] * 1000), day = e.tf === '1d' || e.tf === '1w', key = day ? dt.getUTCMonth() + '-' + dt.getUTCFullYear() : dt.getUTCDate() + '-' + dt.getUTCMonth(); if (pr !== null && key !== pr && x - last > 74 && x > e.x + 24 && x < e.x + S.pw - 24) { g.strokeStyle = k; g.beginPath(); g.moveTo(x, e.y); g.lineTo(x, e.y + S.ph); g.stroke(); g.fillStyle = ink; g.fillText(day ? MON[dt.getUTCMonth()] + ' ' + String(dt.getUTCFullYear()).slice(2) : dt.getUTCDate() + ' ' + MON[dt.getUTCMonth()], x, e.y + S.ph + C.AY / 2); last = x; } pr = key; }
    g.save(); g.beginPath(); g.rect(e.x, e.y, S.pw, S.ph); g.clip(); g.lineCap = 'butt';
    if (e.ln2) { g.strokeStyle = '#f7931a'; g.lineWidth = 2; g.beginPath(); for (i = a; i < b; i++) g[i === a ? 'moveTo' : 'lineTo'](S.x(i), S.y(e.d[i][4])); g.stroke(); }
    else [0, 1].forEach(function (dn) { g.strokeStyle = g.fillStyle = dn ? B : G; g.lineWidth = Math.max(0.6, Math.min(2.4, cw * 0.12)); g.beginPath(); for (i = a; i < b; i++) { var q = e.d[i]; if ((q[4] < q[1] ? 1 : 0) !== dn) continue; x = S.x(i); g.moveTo(x, S.y(q[2])); g.lineTo(x, S.y(q[3])); } g.stroke(); g.beginPath(); for (i = a; i < b; i++) { q = e.d[i]; if ((q[4] < q[1] ? 1 : 0) !== dn) continue; x = S.x(i); var y1 = S.y(Math.max(q[1], q[4])), y2 = S.y(Math.min(q[1], q[4])); g.rect(x - bw / 2, y1, bw, Math.max(1, y2 - y1)); } g.fill(); });
    var q = e.d[m - 1], y = S.y(q[4]), c = q[4] < q[1] ? B : G; g.strokeStyle = c; g.lineWidth = 1; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(e.x, y); g.lineTo(e.x + S.pw, y); g.stroke(); g.restore(); if (y > e.y && y < e.y + S.ph) tag(g, C.fmt(q[4]), e.x + S.pw + 2, y, c, '#fff', 0.88);
    g.direction = 'ltr'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = L ? '#171714' : '#f4f4f2'; g.font = '700 16px ' + NUM; g.fillText(e.nm, e.x + 12, e.y + 18); x = g.measureText(e.nm).width; g.fillStyle = '#f7931a'; g.fillText(e.tf, e.x + 20 + x, e.y + 18); var dd = new Date(q[0] * 1000).toISOString(); g.fillStyle = ink; g.font = '500 11px ' + NUM; g.fillText(dd.slice(0, 10) + (e.tf === '1d' || e.tf === '1w' ? '' : ' ' + dd.slice(11, 16)) + ' UTC', e.x + 12, e.y + 38); g.restore();
  }

  /* ================================================================ the ground, the pages, the whole scene */
  D.ground = function (g, bg, pat, V, W, H, k) {
    var c = C.bg(bg), L = C.light(bg), s = 40, z = V.z; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = c; g.fillRect(0, 0, W, H); if (!pat || pat === 'none') return; while (s * z < 22) s *= 2; while (s * z > 90) s /= 2;
    var st = s * z, x0 = -((V.x * z) % st + st) % st, y0 = -((V.y * z) % st + st) % st, x, y; g.fillStyle = g.strokeStyle = L ? 'rgba(20,20,10,.16)' : 'rgba(255,255,255,.13)'; g.lineWidth = 1;
    if (pat === 'dots') { for (x = x0; x < W; x += st) for (y = y0; y < H; y += st) g.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); return; } g.beginPath(); for (y = y0; y < H; y += st) { g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); } if (pat === 'grid') for (x = x0; x < W; x += st) { g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, H); } g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1;
  };
  /* the ruling of a page: lines, squares, dots, staves for music, four lines for handwriting */
  function rule(g, e, L) {
    var x1 = e.x + 60, x2 = e.x + e.w - 60, y1 = e.y + (e.tx ? 130 : 60), y2 = e.y + e.h - 40, x, y, i, k = L ? 'rgba(30,60,120,' : 'rgba(190,215,255,'; g.save(); g.lineWidth = 1.5; g.strokeStyle = g.fillStyle = k + (L ? '.3)' : '.26)'); g.beginPath();
    if (e.pt === 'grid') { for (x = e.x + 40; x < e.x + e.w - 1; x += 40) { g.moveTo(x, e.y); g.lineTo(x, e.y + e.h); } for (y = e.y + 40; y < e.y + e.h - 1; y += 40) { g.moveTo(e.x, y); g.lineTo(e.x + e.w, y); } g.lineWidth = 1; g.stroke(); }
    else if (e.pt === 'dots') { for (x = e.x + 40; x < e.x + e.w - 1; x += 40) for (y = e.y + 40; y < e.y + e.h - 1; y += 40) g.rect(x - 1.5, y - 1.5, 3, 3); g.fill(); }
    else if (e.pt === 'lines') { for (y = y1 + 56; y <= y2; y += 56) { g.moveTo(x1, y); g.lineTo(x2, y); } g.stroke(); }
    else if (e.pt === 'music') { for (y = y1 + 20; y + 88 <= y2; y += 150) { for (i = 0; i < 5; i++) { g.moveTo(x1, y + i * 20); g.lineTo(x2, y + i * 20); } g.moveTo(x1, y); g.lineTo(x1, y + 80); g.moveTo(x2, y); g.lineTo(x2, y + 80); } g.stroke(); }
    else { for (y = y1 + 20; y + 96 <= y2; y += 136) { g.moveTo(x1, y); g.lineTo(x2, y); g.moveTo(x1, y + 96); g.lineTo(x2, y + 96); } g.stroke(); g.beginPath(); g.setLineDash([10, 8]); for (y = y1 + 20; y + 96 <= y2; y += 136) { g.moveTo(x1, y + 32); g.lineTo(x2, y + 32); } g.stroke(); g.setLineDash([]); g.beginPath(); g.strokeStyle = L ? 'rgba(200,50,50,.5)' : 'rgba(255,130,130,.5)'; for (y = y1 + 20; y + 96 <= y2; y += 136) { g.moveTo(x1, y + 64); g.lineTo(x2, y + 64); } g.stroke(); } g.restore();
  }
  D.frames = function (g, F, R, bare) {
    var z = 1 / R.z; F.forEach(function (e, i) { g.save(); g.fillStyle = e.f || (R.light ? (R.fr ? 'rgba(255,255,255,.3)' : '#ffffff') : 'rgba(255,255,255,.035)'); g.fillRect(e.x, e.y, e.w, e.h); if (e.pt) rule(g, e, e.f ? !dark(e.f) : R.light); if (!bare) { g.strokeStyle = R.light ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.26)'; g.lineWidth = 1.2 * z; g.strokeRect(e.x, e.y, e.w, e.h); var s = e.tx || R.t('page') + ' ' + (R.no ? R.no(e) : i + 1), r = rtl(s); g.font = '700 ' + 13 * z + 'px ' + FF[0]; g.fillStyle = R.light ? '#55554c' : '#a9a9a1'; g.direction = r ? 'rtl' : 'ltr'; g.textAlign = r ? 'right' : 'left'; g.textBaseline = 'bottom'; if (e.w > 60 * z) { if (g.measureText(s).width > e.w) { var n = s.length; while (n > 1 && g.measureText(s.slice(0, n) + '…').width > e.w) n--; s = s.slice(0, n).trim() + '…'; } g.fillText(s, r ? e.x + e.w : e.x, e.y - 6 * z); } } g.restore(); });
  };
  function seen(b, A) { return b[2] >= A[0] && b[0] <= A[2] && b[3] >= A[1] && b[1] <= A[3]; }
  /* o: {els, bg, pat, V, W, H, k, img, t, skip(e), bare, no} */
  D.scene = function (g, o) {
    var V = o.V, k = o.k, A = [V.x, V.y, V.x + o.W / V.z, V.y + o.H / V.z], m = null, R = { z: V.z, A: A, light: C.light(o.bg), bg: C.bg(o.bg), own: o.vs || !C.BGS[o.bg], fr: !C.BGS[o.bg], img: o.img, t: o.t, no: o.no, by: function (i) { if (!m) { m = {}; o.els.forEach(function (x) { if (x.t === 'chart') m[x.id] = x; }); } return m[i]; } };
    if (!o.clear) D.ground(g, o.bg, o.pat, V, o.W, o.H, k); g.setTransform(k * V.z, 0, 0, k * V.z, -V.x * V.z * k, -V.y * V.z * k); D.frames(g, o.els.filter(function (e) { return e.t === 'frame' && !(o.skip && o.skip(e)); }), R, o.bare);
    for (var i = 0; i < o.els.length; i++) { var e = o.els[i]; if (e.t === 'frame' || (e.t === 'cm' && (!o.cm || o.bare)) || (o.skip && o.skip(e))) continue; if (!(e.t === 'lvl' && e.inf) && e.t !== 'pfork' && e.t !== 'fibx' && !(e.t === 'line' && e.ex) && !(e.t === 'pos' || e.t === 'rng') && !seen(C.box(e), A)) continue; D.draw(g, e, R); }
    return R;
  };
  /* a picture of a part of the board: b = box, px = its longer side at most */
  D.picture = function (o, b, px, mark) {
    var W = Math.max(1, b[2] - b[0]), H = Math.max(1, b[3] - b[1]), k = Math.min(o.scale || 2, px / W, px / H), cv = d.createElement('canvas'), g; cv.width = Math.max(1, Math.round(W * k)); cv.height = Math.max(1, Math.round(H * k)); g = cv.getContext('2d'); if (!g) return null;
    D.scene(g, { els: o.els, bg: o.bg, vs: o.vs, pat: o.pat, V: { x: b[0], y: b[1], z: k }, W: cv.width, H: cv.height, k: 1, img: o.img, t: o.t, bare: o.bare, no: o.no, skip: o.skip });
    if (mark) { g.setTransform(1, 0, 0, 1, 0, 0); var f = Math.max(12, Math.min(cv.width, cv.height) * 0.024); g.globalAlpha = 0.75; g.fillStyle = '#f7931a'; g.font = '700 ' + f + 'px ' + NUM; g.direction = 'ltr'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('entekhab.net', f, cv.height - f * 0.8); g.globalAlpha = 1; }
    return cv;
  };
  D.thumb = function (o) { var F = o.els.filter(function (e) { return e.t === 'frame'; }), b = F.length ? C.box(F[0]) : C.bounds(o.els), W = 480, H = 300, w0, h0, cx, cy, z, cv; if (!b) return ''; w0 = Math.max(200, b[2] - b[0]) * 1.06; h0 = Math.max(120, b[3] - b[1]) * 1.06; cx = (b[0] + b[2]) / 2; cy = (b[1] + b[3]) / 2; z = Math.min(W / w0, H / h0); cv = D.picture({ els: o.els, bg: o.bg, vs: o.vs, pat: 'none', img: o.img, t: o.t, scale: 9, bare: 1 }, [cx - W / z / 2, cy - H / z / 2, cx + W / z / 2, cy + H / z / 2], W, 0); try { var u = cv.toDataURL('image/webp', 0.7); if (u.indexOf('data:image/webp') !== 0) u = cv.toDataURL('image/jpeg', 0.7); return u; } catch (x) { return ''; } };
  w.EKBD = D;
})();
