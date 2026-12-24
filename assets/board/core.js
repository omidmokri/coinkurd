/* Author: Omid Dabbaghchi Mokri. entekhab.net: the drawing board, its arithmetic (no page needed; tests/test_board.mjs).
   A board: {id, name, bg, pat, els: [element …], view, u changed, c made, n note id}. An element never changes in place: every
   edit puts a new object in its place, so going back is putting the old list back and a drawing cache can hang on the object.
   Kinds (t):
     pen   {p: [x, y, pressure 0-1 …], w, c, hl 1 highlighter, ar 1 arrow at the end, b kind of pen (C.PENS; none: the first pen), fl 1 nib cut for the left}
     line  {a: [x1, y1, x2, y2], m: [x, y] a point the line bends through, k 0 straight 1 bent 2 elbow, h0, h1 heads, b0, b1 {i, u, v} what it is tied to, tx}
     shape {s name, x, y, w, h, r turn, f fill, fo its strength, tx, fs}
     text  {x, y, w, h, r, tx, fs, ff, al, bo, wr 1 = own width}      note {x, y, w, h, r, f, tx}      img {x, y, w, h, r, i file}
     table {x, y, w, h, rows, cw, rh, hd, fs}      frame {x, y, w, h, tx, f, pt ruling} a page      poly {p: [x, y …], cl, f, lb [labels], h1 head}
     cnd   {x, y, w, h, d: [[o, h, l, c] …] 0 top to 1 bottom, cu, cd}   candles drawn by hand
     chart {x, y, w, h, sy, nm, tf, d: [[t, o, h, l, c] …], i0, n, sh, lo, hi, lg}   real candles
     lvl {a, inf, tx} · zone {a, tx} · chan {a: 6} · fib {a} · fibx {a: 6} · pos {a: [x1, entry, x2, stop, target]} · rng {a} · pfork {a: 6}
   ch on a drawing: the chart it was drawn on, so its prices are real and it moves with the chart. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.EKBC = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var C = {}, PI = Math.PI, MAXN = 4e6, MAXE = 20000;
  C.INK = ['ink', '#f7931a', '#22c55e', '#ef4444', '#38bdf8', '#facc15', '#a78bfa', '#f472b6', '#94a3b8'];
  C.NOTES = ['#ffe08a', '#ffc48a', '#ffb3c1', '#b9e6a3', '#a9dcf5', '#d3c1f7', '#f4f4f2'];
  C.BGS = { dark: '#0d0d0c', night: '#111827', green: '#12352b', paper: '#fbfaf6', white: '#ffffff' };
  /* a background: one of the five names above or any colour; light when dark ink reads better on it than white ink */
  C.bgOk = function (v) { return C.BGS.hasOwnProperty(v) || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)); };
  C.bg = function (v) { return C.BGS.hasOwnProperty(v) ? C.BGS[v] : C.bgOk(v) ? v.toLowerCase() : C.BGS.dark; };
  function lum(c) { var a = [1, 3, 5].map(function (i) { var v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  C.contrast = function (a, b) { a = lum(a); b = lum(b); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  C.light = function (v) { return lum(C.bg(v)) > 0.2; };
  C.PENS = ['roll', 'ball', 'felt', 'brush', 'fount', 'calli', 'pencil', 'chalk', 'water'];
  C.RULES = ['lines', 'grid', 'dots', 'music', 'four'];
  C.SHAPES = ['rect', 'round', 'ellipse', 'tri', 'rtri', 'diamond', 'para', 'trap', 'pent', 'hex', 'star', 'arrow', 'arrow2', 'callout', 'cyl', 'cloud', 'check', 'cross', 'quest', 'excl', 'bull', 'bear', 'heart', 'brace', 'oct', 'plus', 'semi', 'cube', 'cone', 'pyr', 'sphere'];
  C.FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.272, 1.618]; C.FIBC = ['#94a3b8', '#ef4444', '#f7931a', '#22c55e', '#facc15', '#38bdf8', '#94a3b8', '#a78bfa', '#f472b6'];
  C.FIBX = [0, 0.618, 1, 1.272, 1.618, 2, 2.618];
  C.PATS = { abcd: ['A', 'B', 'C', 'D'], xabcd: ['X', 'A', 'B', 'C', 'D'], ew5: ['0', '1', '2', '3', '4', '5'], abc: ['0', 'A', 'B', 'C'], hs: ['', '1', '', '2', '', '3', ''], dow: ['', 'HH', 'HL', 'HH', 'HL', 'HH'] };
  var BOX = { shape: 1, text: 1, note: 1, img: 1, table: 1, frame: 1, cnd: 1, chart: 1, re: 1, cm: 1, vid: 1 }, AR = { line: 4, lvl: 4, zone: 4, chan: 6, fib: 4, fibx: 6, pos: 5, rng: 4, pfork: 6 };
  C.isBox = function (e) { return BOX[e.t] === 1; }; C.turns = function (e) { return e.t === 'shape' || e.t === 'text' || e.t === 'note' || e.t === 'img' || e.t === 're'; };
  /* reactions: small pictures the class votes with; a video of YouTube by its address, with the second it starts at */
  C.REACTS = ['👍', '❤️', '😊', '👏', '✅', '❌', '⭐', '❓'];
  C.yt = function (u) { var m = /^https?:\/\/(?:(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])([^\s]*)$/.exec(String(u || '').trim()), s; if (!m) return null; s = /[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?/.exec(m[0]); s = s ? (+s[1] || 0) * 3600 + (+s[2] || 0) * 60 + (+s[3] || 0) : 0; return { v: m[1], st: Math.min(s, 86400) }; };
  C.id = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };

  /* ================================================================ reading an element back, field by field: a file from someone else, an old record */
  function num(v, d) { v = typeof v === 'number' ? v : NaN; return isFinite(v) && Math.abs(v) <= MAXN ? Math.round(v * 100) / 100 : d; }
  function str(v, n) { if (typeof v !== 'string') return ''; v = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ''); if (v.length > n) { v = v.slice(0, n); if (/[\ud800-\udbff]$/.test(v)) v = v.slice(0, -1); } return v; }
  function col(v, d) { return v === 'ink' || (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) ? v.toLowerCase() : d; }
  function idOk(v) { return typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v); }
  function nums(a, n, max) { if (!Array.isArray(a) || a.length < n || a.length > (max || n)) return null; var r = a.map(function (v) { return num(v, null); }); return r.indexOf(null) >= 0 ? null : r; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  C.str = str; C.col = col; C.idOk = idOk; C.clamp = clamp;
  C.el = function (s) {
    if (!s || typeof s !== 'object') return null; var t = s.t, o = { id: idOk(s.id) ? s.id : C.id(), t: t }, v, i;
    if (s.c != null) o.c = col(s.c, 'ink'); else o.c = 'ink'; o.w_ = undefined; delete o.w_;
    if (!BOX[t]) o.w = clamp(num(s.w, 3), 0.5, 200);
    if (s.ds === 1 || s.ds === 2) o.ds = s.ds; v = num(s.o, 1); if (v < 1) o.o = clamp(v, 0.05, 1);
    if (s.lk === 1) o.lk = 1; if (idOk(s.g)) o.g = s.g; if (idOk(s.ch)) o.ch = s.ch;
    if (typeof s.ln === 'string' && /^https?:\/\/[^\s<>"'\\]{3,600}$/i.test(s.ln)) o.ln = s.ln;
    if (BOX[t]) {
      o.x = num(s.x, null); o.y = num(s.y, null); o.w = num(s.w, null); o.h = num(s.h, null); if (o.x == null || o.y == null || o.w == null || o.h == null) return null; o.w = Math.max(1, Math.abs(o.w)); o.h = Math.max(1, Math.abs(o.h));
      if (C.turns(o)) { v = typeof s.r === 'number' && isFinite(s.r) ? s.r % (2 * PI) : 0; if (v) o.r = Math.round(v * 1e4) / 1e4; }
    } else if (AR[t]) { if (!(o.a = nums(s.a, AR[t]))) return null; }
    if (t === 'pen') {
      if (!(o.p = nums(s.p, 3, 60000)) || o.p.length % 3) return null; for (i = 2; i < o.p.length; i += 3) o.p[i] = clamp(o.p[i], 0, 1); if (s.hl === 1) o.hl = 1; if (s.ar === 1) o.ar = 1; if (s.fx === 1) o.fx = 1; if (!o.hl && C.PENS.indexOf(s.b) >= 0) { o.b = s.b; if (s.fl === 1) o.fl = 1; }
    } else if (t === 'line') {
      o.k = s.k === 1 || s.k === 2 ? s.k : 0; if (o.k === 1) { if (!(o.m = nums(s.m, 2))) o.k = 0; } o.h0 = s.h0 >= 0 && s.h0 <= 4 ? s.h0 | 0 : 0; o.h1 = s.h1 >= 0 && s.h1 <= 4 ? s.h1 | 0 : 0; if (s.ex === 1 || s.ex === 2) o.ex = s.ex;
      ['b0', 'b1'].forEach(function (k) { var b = s[k]; if (b && typeof b === 'object' && idOk(b.i)) o[k] = { i: b.i, u: clamp(+b.u || 0, 0, 1), v: clamp(+b.v || 0, 0, 1) }; }); if (s.tx) o.tx = str(s.tx, 200);
    } else if (t === 'shape') {
      if (C.SHAPES.indexOf(s.s) < 0) return null; o.s = s.s; o.sw = clamp(num(s.sw, 3), 0, 60); if (s.f) { v = col(s.f, 0); if (v) { o.f = v; o.fo = clamp(num(s.fo, 0.2), 0.05, 1); } } if (s.tx) o.tx = str(s.tx, 2000); o.fs = clamp(num(s.fs, 24), 6, 600); if ((s.cv === 1 || s.cv === 2) && o.s === 'round') { o.cv = s.cv; delete o.tx; }
    } else if (t === 'text' || t === 'note') {
      o.tx = str(s.tx, t === 'note' ? 2000 : 12000); if (t === 'text' && !o.tx.trim()) return null; o.fs = clamp(num(s.fs, 28), 4, 800); o.ff = s.ff >= 0 && s.ff <= 4 ? s.ff | 0 : 0; if (s.bo === 1) o.bo = 1; if (s.al === 'c' || s.al === 'e') o.al = s.al; if (s.wr === 1) o.wr = 1; if (s.hb) { v = col(s.hb, 0); if (v) o.hb = v; }
      if (t === 'note') { o.f = col(s.f, C.NOTES[0]); if (o.f === 'ink') o.f = C.NOTES[0]; }
    } else if (t === 'img') { if (!idOk(s.i)) return null; o.i = s.i; if (s.al_) o.al_ = str(s.al_, 300); }
    else if (t === 're') { o.k = s.k >= 0 && s.k < C.REACTS.length ? s.k | 0 : 0; }
    else if (t === 'cm') { o.tx = str(s.tx, 2000); if (!o.tx.trim()) return null; v = num(s.at, 0); if (s.at > 1e12 && s.at < 1e13) o.at = Math.round(s.at); delete o.r; }
    else if (t === 'vid') { if (typeof s.v !== 'string' || !/^[\w-]{11}$/.test(s.v)) return null; o.v = s.v; v = Math.round(clamp(num(s.st, 0), 0, 86400)); if (v) o.st = v; }
    else if (t === 'table') {
      if (!Array.isArray(s.rows) || !s.rows.length || s.rows.length > 60) return null; var nc = Math.min(20, Math.max(1, (s.rows[0] || []).length)); o.rows = s.rows.map(function (r) { var q = []; for (var j = 0; j < nc; j++) q.push(str((Array.isArray(r) ? r : [])[j], 1000)); return q; });
      o.cw = parts(s.cw, nc); o.rh = parts(s.rh, o.rows.length); if (s.hd === 1) o.hd = 1; o.fs = clamp(num(s.fs, 20), 6, 200);
    } else if (t === 'frame') { o.tx = str(s.tx, 120); if (s.f) { v = col(s.f, 0); if (v && v !== 'ink') o.f = v; } if (C.RULES.indexOf(s.pt) >= 0) o.pt = s.pt; }
    else if (t === 'poly') { if (!(o.p = nums(s.p, 4, 4000)) || o.p.length % 2) return null; if (s.cl === 1) o.cl = 1; else if (s.h1 >= 1 && s.h1 <= 4) o.h1 = s.h1 | 0; if (s.sm === 1) o.sm = 1; if (s.f) { v = col(s.f, 0); if (v) { o.f = v; o.fo = clamp(num(s.fo, 0.2), 0.05, 1); } } if (Array.isArray(s.lb)) o.lb = s.lb.slice(0, o.p.length / 2).map(function (x) { return str(x, 24); }); }
    else if (t === 'cnd') {
      if (!Array.isArray(s.d) || !s.d.length || s.d.length > 2000) return null; o.d = []; for (i = 0; i < s.d.length; i++) { v = s.d[i]; if (!Array.isArray(v) || v.length !== 4) return null; v = v.map(function (q) { return typeof q === 'number' && isFinite(q) ? Math.round(clamp(q, 0, 1) * 1e4) / 1e4 : 0.5; }); o.d.push([v[0], Math.min(v[0], v[1], v[2], v[3]), Math.max(v[0], v[1], v[2], v[3]), v[3]]); }
      o.cu = col(s.cu, '#22c55e'); o.cd = col(s.cd, '#ef4444');
    } else if (t === 'chart') {
      if (!Array.isArray(s.d) || s.d.length < 2 || s.d.length > 6000) return null; o.d = []; for (i = 0; i < s.d.length; i++) { v = s.d[i]; if (!Array.isArray(v) || v.length < 5) return null; v = v.slice(0, 5).map(Number); if (v.some(function (q) { return !isFinite(q); }) || !(v[1] > 0 && v[2] > 0 && v[3] > 0 && v[4] > 0)) return null; o.d.push(v); }
      o.sy = str(s.sy, 24).replace(/[^A-Z0-9_]/g, ''); o.nm = str(s.nm, 60); o.tf = /^(15m|1h|4h|1d|1w)$/.test(s.tf) ? s.tf : '1d'; o.n = clamp(Math.round(num(s.n, 120)), 5, 3000); o.i0 = clamp(Math.round(num(s.i0, Math.max(0, o.d.length - o.n))), -3000, o.d.length); o.sh = s.sh > 0 && s.sh < o.d.length ? Math.round(s.sh) : 0; if (s.lg === 1) o.lg = 1; if (s.ln2 === 1) o.ln2 = 1;
      if (typeof s.lo === 'number' && typeof s.hi === 'number' && isFinite(s.lo) && isFinite(s.hi) && s.hi > s.lo && s.lo > 0) { o.lo = s.lo; o.hi = s.hi; } else { v = C.range(o); o.lo = v[0]; o.hi = v[1]; }
    } else if (t === 'lvl') { o.a[3] = o.a[1]; if (s.inf === 1) o.inf = 1; if (s.tx) o.tx = str(s.tx, 60); }
    else if (t === 'zone') { if (s.tx) o.tx = str(s.tx, 120); o.fo = clamp(num(s.fo, 0.16), 0.03, 1); }
    else if (t === 'fib') { if (s.ex === 1) o.ex = 1; } else if (!AR[t]) return null;
    return o;
  };
  function parts(a, n) { var i, s = 0, r = []; if (!Array.isArray(a) || a.length !== n || a.some(function (v) { return typeof v !== 'number' || !(v > 0) || !isFinite(v); })) { for (i = 0; i < n; i++) r.push(1 / n); return r; } a.forEach(function (v) { s += v; }); return a.map(function (v) { return Math.round(v / s * 1e4) / 1e4; }); }
  C.parts = parts;
  C.els = function (L) { var ids = {}, r = []; (Array.isArray(L) ? L.slice(0, MAXE) : []).forEach(function (s) { var e = null; try { e = C.el(s); } catch (x) { } if (!e) return; if (ids['$' + e.id]) e.id = C.id(); ids['$' + e.id] = 1; r.push(e); }); return r; };
  C.with = function (e, o) { var r = {}, k; for (k in e) r[k] = e[k]; for (k in o) if (o[k] === undefined) delete r[k]; else r[k] = o[k]; return r; };

  /* ================================================================ places */
  function rot(x, y, cx, cy, a) { var c = Math.cos(a), s = Math.sin(a); x -= cx; y -= cy; return [cx + x * c - y * s, cy + x * s + y * c]; }
  C.rot = rot;
  function seg(px, py, a, b, c, e) { var x = c - a, y = e - b, l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((px - a) * x + (py - b) * y) / l)) : 0; return Math.hypot(px - a - t * x, py - b - t * y); }
  C.seg = seg;
  var BC = typeof WeakMap === 'function' ? new WeakMap() : null;
  /* [x1, y1, x2, y2] of what an element covers */
  C.box = function (e) {
    var b = BC && BC.get(e); if (b) return b; var i, s;
    if (BOX[e.t]) {
      if (e.r) { b = [1e9, 1e9, -1e9, -1e9]; [[e.x, e.y], [e.x + e.w, e.y], [e.x, e.y + e.h], [e.x + e.w, e.y + e.h]].forEach(function (q) { q = rot(q[0], q[1], e.x + e.w / 2, e.y + e.h / 2, e.r); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; }); }
      else b = [e.x, e.y, e.x + e.w, e.y + e.h];
    } else {
      b = [1e9, 1e9, -1e9, -1e9]; var P = e.t === 'pen' ? e.p : e.t === 'poly' ? e.p : null, st = e.t === 'pen' ? 3 : 2;
      if (P) for (i = 0; i < P.length; i += st) { if (P[i] < b[0]) b[0] = P[i]; if (P[i] > b[2]) b[2] = P[i]; if (P[i + 1] < b[1]) b[1] = P[i + 1]; if (P[i + 1] > b[3]) b[3] = P[i + 1]; }
      else C.points(e).forEach(function (q) { b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; });
      s = (e.w || 0) / 2; b = [b[0] - s, b[1] - s, b[2] + s, b[3] + s];
    }
    if (BC) BC.set(e, b); return b;
  };
  /* the points a drawing hangs on; setPoints is its way back */
  C.points = function (e) {
    var a = e.a, i, r; if (e.t === 'pos') return [[a[0], a[1]], [a[2], a[1]], [a[2], a[3]], [a[2], a[4]]];
    if (e.t === 'pen' || e.t === 'poly') { r = []; for (i = 0; i < e.p.length; i += e.t === 'pen' ? 3 : 2) r.push([e.p[i], e.p[i + 1]]); return r; }
    if (a) { r = []; for (i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); if (e.t === 'chan') r.push([a[2] + a[4] - a[0], a[3] + a[5] - a[1]]); if (e.t === 'line' && e.k === 1) r.push(C.ctrl(e)); return r; }
    return [[e.x, e.y], [e.x + e.w, e.y + e.h]];
  };
  function r2(v) { return Math.round(v * 100) / 100; }
  /* every point of e through f: moving, stretching, a new price scale */
  C.map = function (e, f) {
    var o = {}, i, q, a, st;
    if (e.t === 'pen' || e.t === 'poly') { st = e.t === 'pen' ? 3 : 2; a = e.p.slice(); for (i = 0; i < a.length; i += st) { q = f(a[i], a[i + 1]); a[i] = r2(q[0]); a[i + 1] = r2(q[1]); } o.p = a; }
    else if (e.t === 'pos') { a = e.a; q = f(a[0], a[1]); var z = f(a[2], a[3]), y = f(a[2], a[4]); o.a = [r2(q[0]), r2(q[1]), r2(z[0]), r2(z[1]), r2(y[1])]; }
    else if (e.a) { a = e.a.slice(); for (i = 0; i < a.length; i += 2) { q = f(a[i], a[i + 1]); a[i] = r2(q[0]); a[i + 1] = r2(q[1]); } if (e.t === 'lvl') a[3] = a[1]; o.a = a; if (e.m) { q = f(e.m[0], e.m[1]); o.m = [r2(q[0]), r2(q[1])]; } }
    else { q = f(e.x, e.y); a = f(e.x + e.w, e.y + e.h); o.x = r2(Math.min(q[0], a[0])); o.y = r2(Math.min(q[1], a[1])); o.w = r2(Math.max(1, Math.abs(a[0] - q[0]))); o.h = r2(Math.max(1, Math.abs(a[1] - q[1]))); }
    return C.with(e, o);
  };
  C.move = function (e, dx, dy) { if (BOX[e.t]) return C.with(e, { x: r2(e.x + dx), y: r2(e.y + dy) }); return C.map(e, function (x, y) { return [x + dx, y + dy]; }); };
  /* stretch about (ox, oy): boxes that are turned keep their turn and grow evenly */
  C.scale = function (e, ox, oy, sx, sy) {
    var k = Math.sqrt(Math.abs(sx * sy)) || 0.01, o;
    if (BOX[e.t]) {
      var cx = e.x + e.w / 2, cy = e.y + e.h / 2, w = e.r ? e.w * k : e.w * Math.abs(sx), h = e.r ? e.h * k : e.h * Math.abs(sy);
      if (e.t === 'text' && !e.wr) { w = e.w * k; h = e.h * k; }
      cx = ox + (cx - ox) * sx; cy = oy + (cy - oy) * sy; o = { x: r2(cx - w / 2), y: r2(cy - h / 2), w: r2(Math.max(4, w)), h: r2(Math.max(4, h)) }; if (e.fs && e.t !== 'note') o.fs = r2(clamp(e.fs * k, 4, 800)); if (e.t === 'shape') o.sw = r2(e.sw * k); return C.with(e, o);
    }
    o = C.map(e, function (x, y) { return [ox + (x - ox) * sx, oy + (y - oy) * sy]; }); if (e.t === 'pen') o = C.with(o, { w: r2(clamp(e.w * k, 0.5, 200)) }); return o;
  };
  C.turn = function (e, cx, cy, a) {
    if (BOX[e.t]) { var q = rot(e.x + e.w / 2, e.y + e.h / 2, cx, cy, a), o = { x: r2(q[0] - e.w / 2), y: r2(q[1] - e.h / 2) }; if (C.turns(e)) o.r = Math.round((((e.r || 0) + a) % (2 * PI)) * 1e4) / 1e4 || undefined; return C.with(e, o); }
    if (e.t === 'pen' || e.t === 'poly' || e.t === 'line' || e.t === 'chan' || e.t === 'pfork') return C.map(e, function (x, y) { return rot(x, y, cx, cy, a); });
    var b = C.box(e), m = rot((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, cx, cy, a); return C.move(e, m[0] - (b[0] + b[2]) / 2, m[1] - (b[1] + b[3]) / 2);
  };
  /* one box pulled by a handle (hx, hy: -1, 0, 1) to the point (px, py); the opposite side stays where it is, also when turned */
  C.pull = function (e, hx, hy, px, py, even, mid) {
    var r = e.r || 0, cx = e.x + e.w / 2, cy = e.y + e.h / 2, q = rot(px, py, cx, cy, -r), min = e.t === 'chart' ? 160 : 8, x1 = e.x, y1 = e.y, x2 = e.x + e.w, y2 = e.y + e.h, w, h;
    if (hx < 0) x1 = Math.min(q[0], x2 - min); if (hx > 0) x2 = Math.max(q[0], x1 + min); if (hy < 0) y1 = Math.min(q[1], y2 - min); if (hy > 0) y2 = Math.max(q[1], y1 + min);
    if (mid) { if (hx) { w = Math.max(min, 2 * Math.abs(q[0] - cx)); x1 = cx - w / 2; x2 = cx + w / 2; } if (hy) { h = Math.max(min, 2 * Math.abs(q[1] - cy)); y1 = cy - h / 2; y2 = cy + h / 2; } }
    w = x2 - x1; h = y2 - y1;
    if (even && hx && hy) { var k = Math.max(w / e.w, h / e.h); w = e.w * k; h = e.h * k; if (mid) { x1 = cx - w / 2; y1 = cy - h / 2; } else { if (hx < 0) x1 = x2 - w; if (hy < 0) y1 = y2 - h; } }
    var n = rot(x1 + w / 2, y1 + h / 2, cx, cy, r), o = { x: r2(n[0] - w / 2), y: r2(n[1] - h / 2), w: r2(w), h: r2(h) }; if (e.t === 'text') { if (hx && hy) o.fs = r2(clamp(e.fs * w / e.w, 4, 800)); else if (hx) o.wr = 1; } return C.with(e, o);
  };

  /* ================================================================ shapes as points (0-1 of their box) */
  var PTS = { rect: [0, 0, 1, 0, 1, 1, 0, 1], tri: [0.5, 0, 1, 1, 0, 1], rtri: [0, 0, 1, 1, 0, 1], diamond: [0.5, 0, 1, 0.5, 0.5, 1, 0, 0.5], para: [0.22, 0, 1, 0, 0.78, 1, 0, 1], trap: [0.2, 0, 0.8, 0, 1, 1, 0, 1], pent: [0.5, 0, 1, 0.38, 0.81, 1, 0.19, 1, 0, 0.38], hex: [0.25, 0, 0.75, 0, 1, 0.5, 0.75, 1, 0.25, 1, 0, 0.5],
    star: [0.5, 0, 0.62, 0.36, 1, 0.38, 0.7, 0.61, 0.81, 1, 0.5, 0.77, 0.19, 1, 0.3, 0.61, 0, 0.38, 0.38, 0.36], arrow: [0, 0.28, 0.62, 0.28, 0.62, 0, 1, 0.5, 0.62, 1, 0.62, 0.72, 0, 0.72], arrow2: [0, 0.5, 0.25, 0, 0.25, 0.28, 0.75, 0.28, 0.75, 0, 1, 0.5, 0.75, 1, 0.75, 0.72, 0.25, 0.72, 0.25, 1],
    check: [0, 0.55, 0.16, 0.38, 0.38, 0.62, 0.84, 0.08, 1, 0.24, 0.4, 0.94], cross: [0, 0.16, 0.16, 0, 0.5, 0.34, 0.84, 0, 1, 0.16, 0.66, 0.5, 1, 0.84, 0.84, 1, 0.5, 0.66, 0.16, 1, 0, 0.84, 0.34, 0.5], bull: [0.5, 0, 1, 0.5, 0.7, 0.5, 0.7, 1, 0.3, 1, 0.3, 0.5, 0, 0.5], oct: [0.29, 0, 0.71, 0, 1, 0.29, 1, 0.71, 0.71, 1, 0.29, 1, 0, 0.71, 0, 0.29], plus: [0.34, 0, 0.66, 0, 0.66, 0.34, 1, 0.34, 1, 0.66, 0.66, 0.66, 0.66, 1, 0.34, 1, 0.34, 0.66, 0, 0.66, 0, 0.34, 0.34, 0.34], cube: [0.28, 0, 1, 0, 1, 0.72, 0.72, 1, 0, 1, 0, 0.28], cone: [0.5, 0, 1, 0.86, 0.86, 0.95, 0.5, 1, 0.14, 0.95, 0, 0.86], pyr: [0.46, 0, 1, 0.72, 0.62, 1, 0, 0.78], semi: [], bear: [0.5, 1, 0, 0.5, 0.3, 0.5, 0.3, 0, 0.7, 0, 0.7, 0.5, 1, 0.5] };
  (function () { for (var i = 0; i <= 20; i++) PTS.semi.push(0.5 - 0.5 * Math.cos(i * PI / 20), 1 - Math.sin(i * PI / 20)); })(); C.PTS = PTS;
  /* shapes that are drawn full without asking */
  C.SOLID = { check: 1, cross: 1, bull: 1, bear: 1, quest: 1, excl: 1, heart: 1 };
  var RING = []; (function () { for (var i = 0; i < 40; i++) RING.push(0.5 + 0.5 * Math.cos(i * PI / 20), 0.5 + 0.5 * Math.sin(i * PI / 20)); })();
  C.outline = function (e) { var P = PTS[e.s] || (e.s === 'ellipse' || e.s === 'cloud' || e.s === 'heart' || e.s === 'sphere' ? RING : PTS.rect), r = [], i; for (i = 0; i < P.length; i += 2) r.push([e.x + P[i] * e.w, e.y + P[i + 1] * e.h]); return r; };
  function inside(P, x, y) { var c = false, i, j; for (i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
  C.inside = inside;
  function near(P, x, y, tol, open) { for (var i = open ? 1 : 0, j = open ? 0 : P.length - 1; i < P.length; j = i++) if (seg(x, y, P[j][0], P[j][1], P[i][0], P[i][1]) <= tol) return true; return false; }

  /* a bent line runs through m; this is the control point that makes it do so */
  C.ctrl = function (e) { return [2 * e.m[0] - (e.a[0] + e.a[2]) / 2, 2 * e.m[1] - (e.a[1] + e.a[3]) / 2]; };
  C.linePts = function (e) {
    var a = e.a, r, i, c, t; if (e.k === 1) { c = C.ctrl(e); r = []; for (i = 0; i <= 24; i++) { t = i / 24; r.push([(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * c[0] + t * t * a[2], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * c[1] + t * t * a[3]]); } return r; }
    if (e.k === 2) { var h; if (e.b0 && e.b1) h = Math.abs(e.b0.u - 0.5) > Math.abs(e.b0.v - 0.5) || (e.b0.u === 0.5 && e.b0.v === 0.5 && Math.abs(a[2] - a[0]) >= Math.abs(a[3] - a[1])); else h = Math.abs(a[2] - a[0]) >= Math.abs(a[3] - a[1]); if (h) { t = (a[0] + a[2]) / 2; return [[a[0], a[1]], [t, a[1]], [t, a[3]], [a[2], a[3]]]; } t = (a[1] + a[3]) / 2; return [[a[0], a[1]], [a[0], t], [a[2], t], [a[2], a[3]]]; }
    if (e.ex) return C.ray(a[0], a[1], a[2], a[3], e.ex === 2, 6000); return [[a[0], a[1]], [a[2], a[3]]];
  };
  C.ray = function (x1, y1, x2, y2, both, L) { var l = Math.hypot(x2 - x1, y2 - y1) || 1, u = (x2 - x1) / l, v = (y2 - y1) / l; return [both ? [x1 - u * L, y1 - v * L] : [x1, y1], [x2 + u * L, y2 + v * L]]; };

  /* 2 = on it, 1 = in the empty inside of an unfilled shape or a frame, 0 = no */
  C.hit = function (e, x, y, tol) {
    var b = C.box(e), i, q, P, w = (e.w || 0) / 2 + tol;
    if (e.t === 'lvl' && e.inf) return Math.abs(y - e.a[1]) <= w ? 2 : 0;
    if (!(e.t === 'line' && e.ex) && e.t !== 'pfork' && e.t !== 'fibx' && (x < b[0] - tol || x > b[2] + tol || y < b[1] - tol || y > b[3] + tol)) return 0;
    if (e.r) { q = rot(x, y, e.x + e.w / 2, e.y + e.h / 2, -e.r); x = q[0]; y = q[1]; }
    switch (e.t) {
      case 'pen': P = e.p; if (P.length === 3) return Math.hypot(x - P[0], y - P[1]) <= w + 2 ? 2 : 0; for (i = 3; i < P.length; i += 3) if (seg(x, y, P[i - 3], P[i - 2], P[i], P[i + 1]) <= w) return 2; return 0;
      case 'line': return near(C.linePts(e), x, y, w, true) ? 2 : 0;
      case 'shape': P = C.outline(e); if (e.cv === 2) return near(P, x, y, 6 + tol) ? 2 : 0; if (e.f || C.SOLID[e.s]) return inside(P, x, y) || near(P, x, y, e.sw / 2 + tol) ? 2 : 0; if (near(P, x, y, e.sw / 2 + tol)) return 2; return inside(P, x, y) ? (e.tx && Math.abs(y - e.y - e.h / 2) < e.fs * (0.7 * e.tx.split('\n').length) ? 2 : 1) : 0;
      case 'poly': P = C.points(e); if (near(P, x, y, w, !e.cl)) return 2; return e.cl && inside(P, x, y) ? (e.f ? 2 : 1) : 0;
      case 'frame': if (near([[e.x, e.y], [e.x + e.w, e.y], [e.x + e.w, e.y + e.h], [e.x, e.y + e.h]], x, y, tol + 2)) return 2; return 1;
      case 'zone': P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; return near(P, x, y, w) ? 2 : 1;
      case 'lvl': return Math.abs(y - e.a[1]) <= w ? 2 : 0;
      case 'chan': P = C.points(e); q = [P[0], P[1], P[3], P[2]]; return near([P[0], P[1]], x, y, w, true) || near([P[2], P[3]], x, y, w, true) ? 2 : inside(q, x, y) ? 1 : 0;
      case 'fib': case 'rng': return near([[e.a[0], e.a[1]], [e.a[2], e.a[3]]], x, y, w, true) ? 2 : 1;
      case 'fibx': P = C.points(e); if (near(P, x, y, w, true)) return 2; q = Math.max(P[1][0], P[2][0]); return C.FIBX.some(function (l) { var Y = P[2][1] + (P[1][1] - P[0][1]) * l; return Math.abs(y - Y) <= w && x >= Math.min(P[1][0], P[2][0]) - tol && x <= q + 160; }) ? 2 : 0;
      case 'pfork': return C.fork(e).some(function (s) { return seg(x, y, s[0], s[1], s[2], s[3]) <= w; }) ? 2 : 0;
      case 'pos': return 2;
      case 'cnd': return 2;
    }
    return 2;                                                                                                       /* text, note, picture, table, chart */
  };
  C.fork = function (e) { var a = e.a, mx = (a[2] + a[4]) / 2, my = (a[3] + a[5]) / 2, L = 2600, l = Math.hypot(mx - a[0], my - a[1]) || 1, u = (mx - a[0]) / l * L, v = (my - a[1]) / l * L; return [[a[0], a[1], a[0] + u, a[1] + v], [a[2], a[3], a[2] + u, a[3] + v], [a[4], a[5], a[4] + u, a[5] + v], [a[2], a[3], a[4], a[5]]]; };
  /* the element under a point: the topmost it is really on, else the smallest empty shape around it */
  C.top = function (L, x, y, tol, skip) { var i, h, b, best = null, a = 1e18; for (i = L.length - 1; i >= 0; i--) { if (skip && skip(L[i])) continue; h = C.hit(L[i], x, y, tol); if (h === 2 && L[i].t !== 'frame' && L[i].t !== 'chart') return L[i]; if (h) { b = C.box(L[i]); h = (b[2] - b[0]) * (b[3] - b[1]); if (h < a) { a = h; best = L[i]; } } } return best; };
  C.bounds = function (L) { var b = null; L.forEach(function (e) { var q = C.box(e); b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q.slice(); }); return b; };

  /* ================================================================ lines tied to things */
  function centre(e) { return [e.x + e.w / 2, e.y + e.h / 2]; }
  C.ties = function (e) { return BOX[e.t] && e.t !== 'frame'; };
  /* where a line that comes from (fx, fy) meets e: its chosen side, or its edge on the way to the middle */
  C.anchor = function (e, b, fx, fy) {
    var c = centre(e), q, P, i, j, best = null, t, x, y; if (Math.abs(b.u - 0.5) > 0.01 || Math.abs(b.v - 0.5) > 0.01) { q = [e.x + b.u * e.w, e.y + b.v * e.h]; return e.r ? rot(q[0], q[1], c[0], c[1], e.r) : q; }
    q = e.r ? rot(fx, fy, c[0], c[1], -e.r) : [fx, fy]; P = e.t === 'shape' ? C.outline(e) : [[e.x, e.y], [e.x + e.w, e.y], [e.x + e.w, e.y + e.h], [e.x, e.y + e.h]];
    for (i = 0, j = P.length - 1; i < P.length; j = i++) { var dx = q[0] - c[0], dy = q[1] - c[1], ex = P[i][0] - P[j][0], ey = P[i][1] - P[j][1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; t = ((P[j][0] - c[0]) * ey - (P[j][1] - c[1]) * ex) / den; var s = ((P[j][0] - c[0]) * dy - (P[j][1] - c[1]) * dx) / den; if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && (best == null || t > best)) best = t; }
    if (best == null || best > 1) best = Math.min(1, best || 0); x = c[0] + (q[0] - c[0]) * best; y = c[1] + (q[1] - c[1]) * best; return e.r ? rot(x, y, c[0], c[1], e.r) : [x, y];
  };
  C.retie = function (e, by) {
    if (e.t !== 'line' || (!e.b0 && !e.b1)) return e; var A = e.b0 && by(e.b0.i), B = e.b1 && by(e.b1.i), a = e.a.slice(), p, q, o = {}, i;
    if (e.b0 && !A) o.b0 = undefined; if (e.b1 && !B) o.b1 = undefined; var ca = A ? centre(A) : [a[0], a[1]], cb = B ? centre(B) : [a[2], a[3]], m = e.k === 1 ? C.ctrl(e) : null;
    if (A) { p = C.anchor(A, e.b0, m ? m[0] : cb[0], m ? m[1] : cb[1]); a[0] = r2(p[0]); a[1] = r2(p[1]); } if (B) { q = C.anchor(B, e.b1, m ? m[0] : ca[0], m ? m[1] : ca[1]); a[2] = r2(q[0]); a[3] = r2(q[1]); }
    if (e.m) o.m = [r2(e.m[0] + (a[0] + a[2] - e.a[0] - e.a[2]) / 2), r2(e.m[1] + (a[1] + a[3] - e.a[1] - e.a[3]) / 2)];
    for (i = 0; i < 4 && a[i] === e.a[i]; i++); if (i === 4 && !('b0' in o) && !('b1' in o)) return e; o.a = a; return C.with(e, o);
  };
  C.retieAll = function (L) { var m = null; return L.map(function (e) { if (e.t !== 'line' || (!e.b0 && !e.b1)) return e; if (!m) { m = {}; L.forEach(function (x) { m['$' + x.id] = x; }); } return C.retie(e, function (i) { return m['$' + i]; }); }); };

  /* ================================================================ the pen */
  /* fewer points for the same line (Ramer, Douglas, Peucker); pressure counts a little */
  C.thin = function (P, eps) {
    var n = P.length / 3; if (n < 3) return P.slice(); var keep = new Uint8Array(n), st = [[0, n - 1]]; keep[0] = keep[n - 1] = 1;
    while (st.length) { var r = st.pop(), m = 0, at = -1, i, a = r[0] * 3, b = r[1] * 3; for (i = r[0] + 1; i < r[1]; i++) { var j = i * 3, v = seg(P[j], P[j + 1], P[a], P[a + 1], P[b], P[b + 1]) + Math.abs(P[j + 2] - P[a + 2] - (P[b + 2] - P[a + 2]) * (i - r[0]) / (r[1] - r[0])) * eps * 2; if (v > m) { m = v; at = i; } } if (m > eps) { keep[at] = 1; st.push([r[0], at], [at, r[1]]); } }
    var o = []; for (i = 0; i < n; i++) if (keep[i]) o.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); return o;
  };
  /* the two sides of a stroke whose width follows the hand: a closed ring of points. half(point, i, dx, dy, S, A) gives another kind of pen its
     half width: S all points, A the way to each of them */
  C.ribbon = function (P, w, half) {
    var n = P.length / 3, L = [], R = [], i, S = []; if (n < 2) return null;
    /* points in between, on the curve through the kept ones, so the edge is round and the width changes slowly */
    for (i = 0; i < n - 1; i++) { var a = Math.max(0, i - 1) * 3, b = i * 3, c = b + 3, e = Math.min(n - 1, i + 2) * 3, len = Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1]), k = Math.max(1, Math.min(12, Math.round(len / Math.max(3, w)))), j; for (j = 0; j < k; j++) { var t = j / k, t2 = t * t, t3 = t2 * t, z = [0, 0, 0], q; for (q = 0; q < 2; q++) z[q] = 0.5 * (2 * P[b + q] + (P[c + q] - P[a + q]) * t + (2 * P[a + q] - 5 * P[b + q] + 4 * P[c + q] - P[e + q]) * t2 + (3 * P[b + q] - P[a + q] - 3 * P[c + q] + P[e + q]) * t3); z[2] = P[b + 2] + (P[c + 2] - P[b + 2]) * t; S.push(z); } }
    S.push([P[n * 3 - 3], P[n * 3 - 2], P[n * 3 - 1]]);
    var A = [0], H = []; if (half) { for (i = 1; i < S.length; i++) A.push(A[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1])); for (i = 0; i < S.length; i++) { var u = S[Math.max(0, i - 1)], v = S[Math.min(S.length - 1, i + 1)], m = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; H.push(half(S[i], i, (v[0] - u[0]) / m, (v[1] - u[1]) / m, S, A)); } for (q = 0; q < 2; q++) H = H.map(function (x, i) { return (H[Math.max(0, i - 1)] + 2 * x + H[Math.min(H.length - 1, i + 1)]) / 4; }); }
    for (i = 0; i < S.length; i++) { var p = S[Math.max(0, i - 1)], s = S[Math.min(S.length - 1, i + 1)], dx = s[0] - p[0], dy = s[1] - p[1], l = Math.hypot(dx, dy) || 1, h = half ? H[i] : w * (0.35 + 1.3 * S[i][2]) / 2; dx /= l; dy /= l; L.push([S[i][0] - dy * h, S[i][1] + dx * h]); R.push([S[i][0] + dy * h, S[i][1] - dx * h]); }
    return { l: L, r: R, s: S, a: A, h: H };
  };
  /* parts of a stroke left after a round rubber went over it: null = not touched */
  C.rub = function (e, x, y, r) {
    var P = e.p, n = P.length / 3, out = [], cur = [], hit = false, i, rr = r + e.w / 2, b = C.box(e); if (x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r) return null;
    function push(a, bb, c) { cur.push(r2(a), r2(bb), c); } function end() { if (cur.length >= 6) out.push(cur); cur = []; }
    if (n === 1) return Math.hypot(P[0] - x, P[1] - y) <= rr ? [] : null;
    for (i = 0; i < n - 1; i++) {
      var ax = P[i * 3], ay = P[i * 3 + 1], ap = P[i * 3 + 2], bx = P[i * 3 + 3], by = P[i * 3 + 4], bp = P[i * 3 + 5], dx = bx - ax, dy = by - ay, A = dx * dx + dy * dy, B = 2 * (dx * (ax - x) + dy * (ay - y)), K = (ax - x) * (ax - x) + (ay - y) * (ay - y) - rr * rr, D = B * B - 4 * A * K, t0 = 2, t1 = -1;
      if (A > 0 && D >= 0) { D = Math.sqrt(D); t0 = (-B - D) / (2 * A); t1 = (-B + D) / (2 * A); }
      if (A > 0 && t1 >= 0 && t0 <= 1 && t0 < t1) { hit = true; if (t0 > 0) { if (!cur.length) push(ax, ay, ap); push(ax + dx * t0, ay + dy * t0, ap + (bp - ap) * t0); } end(); if (t1 < 1) { push(ax + dx * t1, ay + dy * t1, ap + (bp - ap) * t1); push(bx, by, bp); } }
      else { if (!cur.length) push(ax, ay, ap); push(bx, by, bp); }
    }
    end(); if (!hit) return null; return out.map(function (p) { return C.with(e, { id: C.id(), p: p, ar: undefined }); });
  };
  /* a shape drawn by hand, made neat: a line, an arrow, a circle, a triangle, a box, a diamond; or null */
  C.neat = function (P) {
    var n = P.length / 3, i, q = [], len = 0; if (n < 2) return null; for (i = 0; i < n; i++) { q.push([P[i * 3], P[i * 3 + 1]]); if (i) len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); }
    var a = q[0], z = q[n - 1], b = [1e9, 1e9, -1e9, -1e9], d = Math.hypot(z[0] - a[0], z[1] - a[1]); q.forEach(function (p) { b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; }); var w = b[2] - b[0], h = b[3] - b[1], big = Math.hypot(w, h); if (big < 24) return null;
    if (d > 0.88 * len) { var dev = 0; q.forEach(function (p) { dev = Math.max(dev, seg(p[0], p[1], a[0], a[1], z[0], z[1])); }); if (dev < 0.06 * d + 3) { a = a.slice(); z = z.slice(); var g = Math.abs(Math.atan2(z[1] - a[1], z[0] - a[0])) * 180 / PI; if (g < 4 || g > 176) z[1] = a[1] = (a[1] + z[1]) / 2; else if (Math.abs(g - 90) < 4) z[0] = a[0] = (a[0] + z[0]) / 2; return { t: 'line', a: [a[0], a[1], z[0], z[1]] }; } return null; }
    /* an arrow in one stroke: a long straight part, then a short turn back or two at its end */
    var far = 0, at = 0; q.forEach(function (p, j) { var v = Math.hypot(p[0] - a[0], p[1] - a[1]); if (v > far) { far = v; at = j; } }); var sh = 0; for (i = 1; i <= at; i++) sh += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    if (at < n - 1 && far > 40 && sh < 1.08 * far && len - sh > 0.08 * far && len - sh < 1.3 * far && d > 0.5 * far) return { t: 'line', a: [a[0], a[1], q[at][0], q[at][1]], h1: 1 };
    if (d > 0.22 * len) return null;
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, m = 0, v = 0, R = q.map(function (p) { return Math.hypot((p[0] - cx) / (w / 2 || 1), (p[1] - cy) / (h / 2 || 1)); }); R.forEach(function (x) { m += x; }); m /= n; R.forEach(function (x) { v += (x - m) * (x - m); }); v = Math.sqrt(v / n);
    var F = C.thin([].concat.apply([], q.concat([q[0]]).map(function (p) { return [p[0], p[1], 0.5]; })), big * 0.075), K = []; for (i = 0; i < F.length - 3; i += 3) K.push([F[i], F[i + 1]]);
    /* the start may lie on a side: drop corners that are nearly straight */
    for (i = K.length - 1; i >= 0 && K.length > 3; i--) { var p0 = K[(i + K.length - 1) % K.length], p1 = K[i], p2 = K[(i + 1) % K.length], an = Math.abs(Math.atan2((p1[0] - p0[0]) * (p2[1] - p1[1]) - (p1[1] - p0[1]) * (p2[0] - p1[0]), (p1[0] - p0[0]) * (p2[0] - p1[0]) + (p1[1] - p0[1]) * (p2[1] - p1[1]))); if (an < 0.5) K.splice(i, 1); }
    var area = 0; for (i = 0; i < n; i++) { var u = q[i], y = q[(i + 1) % n]; area += u[0] * y[1] - y[0] * u[1]; } area = Math.abs(area) / 2 / (w * h || 1);
    if (v < 0.085 && area > 0.7 && area < 0.87) { if (Math.abs(w - h) < 0.14 * Math.max(w, h)) w = h = (w + h) / 2; return { t: 'shape', s: 'ellipse', x: cx - w / 2, y: cy - h / 2, w: w, h: h }; }
    if (K.length === 4) { if (area > 0.8) { if (Math.abs(w - h) < 0.1 * Math.max(w, h)) w = h = (w + h) / 2; return { t: 'shape', s: 'rect', x: cx - w / 2, y: cy - h / 2, w: w, h: h }; } if (area < 0.62 && area > 0.38) return { t: 'shape', s: 'diamond', x: b[0], y: b[1], w: w, h: h }; return { t: 'poly', cl: 1, p: [].concat.apply([], K) }; }
    if (K.length === 3) return { t: 'poly', cl: 1, p: [].concat.apply([], K) };
    return null;
  };

  /* ================================================================ candles */
  /* a path drawn by hand becomes candles along it: every candle opens where the last one closed */
  C.candles = function (P, cw) {
    var q = [], i, dir = P[P.length - 3] >= P[0] ? 1 : -1, x = null; for (i = 0; i < P.length; i += 3) if (x == null || (P[i] - x) * dir > 0) { q.push([P[i], P[i + 1]]); x = P[i]; } if (dir < 0) q.reverse(); if (q.length < 2) return null;
    var x0 = q[0][0], W = q[q.length - 1][0] - x0, n = Math.max(1, Math.min(2000, Math.round(W / cw))), j = 0, Y = [], D = [], all = 0;
    function at(v) { while (j < q.length - 2 && q[j + 1][0] < v) j++; while (j > 0 && q[j][0] > v) j--; var a = q[j], b = q[j + 1], t = b[0] === a[0] ? 0 : (v - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * clamp(t, 0, 1); }
    /* a straight stretch would give only one colour: each close leans a little to one side, always the same way for the same path */
    for (i = 0; i <= n; i++) Y.push(at(x0 + i * cw)); for (i = 1; i <= n; i++) all += Math.abs(Y[i] - Y[i - 1]); all = Math.max(2, all / n);
    function r(k) { var s = Math.sin(k * 127.1 + n * 311.7 + Math.round(q[0][1]) * 0.37) * 43758.5453; return s - Math.floor(s); }
    for (i = 1; i < n; i++) Y[i] += (r(i) - 0.5) * all * 1.5;
    for (i = 0; i < n; i++) { var o = Y[i], c = Y[i + 1], hi = Math.min(o, c) - all * (0.12 + 0.75 * r(i + 0.3)), lo = Math.max(o, c) + all * (0.12 + 0.75 * r(i + 0.7)); D.push([o, hi, lo, c]); }
    return C.cndFrom(D, x0, cw);
  };
  /* candles given in board points → an element (its box fits them) */
  C.cndFrom = function (D, x, cw) { var a = 1e9, b = -1e9; D.forEach(function (v) { a = Math.min(a, v[0], v[1], v[2], v[3]); b = Math.max(b, v[0], v[1], v[2], v[3]); }); if (b - a < 4) { a -= 2; b += 2; } return { t: 'cnd', x: r2(x), y: r2(a), w: r2(D.length * cw), h: r2(b - a), d: D.map(function (v) { return v.map(function (q) { return Math.round((q - a) / (b - a) * 1e4) / 1e4; }); }) }; };
  C.cndAbs = function (e) { return e.d.map(function (v) { return v.map(function (q) { return e.y + q * e.h; }); }); };
  C.recnd = function (e, D) { var cw = e.w / e.d.length, n = C.cndFrom(D, e.x, cw); return C.with(e, { y: n.y, h: n.h, w: n.w, d: n.d }); };

  /* ================================================================ a chart of real candles */
  C.AX = 62; C.AY = 24;
  C.count = function (e) { return e.sh || e.d.length; };
  C.range = function (e) {
    var m = C.count(e), a = Math.max(0, e.i0), b = Math.min(m, e.i0 + e.n), lo = 1e18, hi = 0, i; for (i = a; i < b; i++) { if (e.d[i][3] < lo) lo = e.d[i][3]; if (e.d[i][2] > hi) hi = e.d[i][2]; } if (!(hi > 0)) { lo = e.d[Math.max(0, m - 1)][3]; hi = e.d[Math.max(0, m - 1)][2]; } if (hi <= lo) { hi = lo * 1.01; }
    if (e.lg) { var k = Math.pow(hi / lo, 0.08); return [lo / k, hi * k]; } var p = (hi - lo) * 0.08; return [Math.max(lo * 0.2, lo - p), hi + p];
  };
  C.scaleOf = function (e) {
    var pw = e.w - C.AX, ph = e.h - C.AY, L = e.lg ? Math.log : function (v) { return v; }, X = e.lg ? Math.exp : function (v) { return v; }, a = L(e.lo), b = L(e.hi), cw = pw / e.n;
    return { pw: pw, ph: ph, cw: cw, x: function (i) { return e.x + (i - e.i0 + 0.5) * cw; }, i: function (x) { return (x - e.x) / cw + e.i0 - 0.5; }, y: function (p) { return e.y + (b - L(p)) / (b - a) * ph; }, p: function (y) { return X(b - (y - e.y) / ph * (b - a)); } };
  };
  /* a changed chart and the drawings on it: prices and candles keep their place under the lines */
  C.rechart = function (L, was, now) {
    var A = C.scaleOf(was), B = C.scaleOf(now); function f(x, y) { return [B.x(A.i(x)), clamp(B.y(Math.max(1e-12, A.p(y))), -MAXN, MAXN)]; }
    return L.map(function (e) { return e.id === was.id ? now : e.ch === was.id ? (e.t === 'text' || e.t === 'note' || e.t === 'shape' || e.t === 'img' || e.t === 're' || e.t === 'cm' ? hung(e, f) : C.map(e, f)) : e; });
  };
  function hung(e, f) { var q = f(e.x + e.w / 2, e.y + e.h / 2); return C.with(e, { x: r2(q[0] - e.w / 2), y: r2(q[1] - e.h / 2) }); }
  /* newer candles join a chart: the running one is replaced, new ones are added; the window goes along when its end was in sight */
  C.grow = function (e, T) {
    var D1 = e.d.slice(), l = D1[D1.length - 1], n0 = D1.length, ch = 0, o; T.forEach(function (q) { if (!q || !(q[4] > 0) || !(q[2] >= q[3])) return; if (q[0] === l[0]) { if (q[1] !== l[1] || q[2] !== l[2] || q[3] !== l[3] || q[4] !== l[4]) { l = D1[D1.length - 1] = q; ch = 1; } } else if (q[0] > l[0] && D1.length < 6000) { D1.push(l = q); ch = 1; } }); if (!ch) return e;
    o = { d: D1 }; if (!e.sh && e.i0 + e.n >= n0) o.i0 = e.i0 + D1.length - n0; o = C.with(e, o); return e.sh ? o : C.fit(o);
  };
  C.fit = function (e) { var r = C.range(e); return C.with(e, { lo: r[0], hi: r[1] }); };
  /* one candle on or back (or to a place); the window follows so the last one stays in sight, with some room after it */
  C.step = function (e, d, abs) { var m = clamp(abs != null ? abs : C.count(e) + d, 2, e.d.length), o = { sh: m >= e.d.length ? 0 : m }, room = Math.max(2, Math.round(e.n * 0.12)); if (m + room > e.i0 + e.n) o.i0 = m + room - e.n; else if (m <= e.i0 + 2) o.i0 = m - Math.round(e.n * 0.5); return C.fit(C.with(e, o)); };
  C.spread = function (e, k) { var m = C.count(e), n = clamp(Math.round(e.n * k), 10, Math.min(3000, e.d.length * 1.5 + 20)), end = Math.min(e.i0 + e.n, m + Math.round(n * 0.12)); return C.fit(C.with(e, { n: n, i0: Math.round(end - n) })); };
  C.slide = function (e, d) { var m = C.count(e); return C.fit(C.with(e, { i0: Math.round(clamp(e.i0 + d, 3 - e.n, m - 3)) })); };
  /* the chart under a point, if any */
  C.chartAt = function (L, x, y) { for (var i = L.length - 1; i >= 0; i--) { var e = L[i]; if (e.t === 'chart' && x >= e.x && x <= e.x + e.w - C.AX && y >= e.y && y <= e.y + e.h - C.AY) return e; } return null; };
  C.fmt = function (p) { if (!isFinite(p)) return ''; var a = Math.abs(p), d = a >= 10000 ? 0 : a >= 1000 ? 1 : a >= 10 ? 2 : a >= 1 ? 4 : a >= 0.01 ? 5 : 8, s = p.toFixed(d).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return s.join('.'); };
  C.steps = function (lo, hi, n) { var r = [], s = (hi - lo) / n, k = Math.pow(10, Math.floor(Math.log(s) / Math.LN10)), m = s / k; s = (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * k; for (var v = Math.ceil(lo / s) * s; v <= hi; v += s) r.push(v); return r; };
  /* reward to risk of a position; prices when it stands on a chart */
  C.risk = function (e, chart) {
    var a = e.a, long = a[4] < a[1], rk = Math.abs(a[3] - a[1]), rw = Math.abs(a[4] - a[1]), o = { long: long, rr: rk ? rw / rk : 0 }; if (chart) { var S = C.scaleOf(chart); o.e = S.p(a[1]); o.s = S.p(a[3]); o.t = S.p(a[4]); o.ps = (o.s / o.e - 1) * 100; o.pt = (o.t / o.e - 1) * 100; rk = Math.abs(o.e - o.s); o.rr = rk ? Math.abs(o.t - o.e) / rk : 0; } return o;
  };

  /* ================================================================ lining up while moving */
  C.snap = function (b, L, tol) {
    var X = [b[0], (b[0] + b[2]) / 2, b[2]], Y = [b[1], (b[1] + b[3]) / 2, b[3]], bx = tol, by = tol, r = { dx: 0, dy: 0, gx: null, gy: null };
    L.forEach(function (q) { [q[0], (q[0] + q[2]) / 2, q[2]].forEach(function (v) { X.forEach(function (x) { var k = Math.abs(v - x); if (k < bx) { bx = k; r.dx = v - x; r.gx = [v, Math.min(b[1], q[1]), Math.max(b[3], q[3])]; } }); }); [q[1], (q[1] + q[3]) / 2, q[3]].forEach(function (v) { Y.forEach(function (y) { var k = Math.abs(v - y); if (k < by) { by = k; r.dy = v - y; r.gy = [v, Math.min(b[0], q[0]), Math.max(b[2], q[2])]; } }); }); });
    return r;
  };
  C.align = function (L, how) {
    var b = C.bounds(L); if (!b) return L; if (how === 'dh' || how === 'dv') {
      var k = how === 'dh' ? 0 : 1, S = L.slice().sort(function (p, q) { return C.box(p)[k] - C.box(q)[k]; }), sum = 0; S.forEach(function (e) { var q = C.box(e); sum += q[k + 2] - q[k]; }); var gap = (b[k + 2] - b[k] - sum) / Math.max(1, S.length - 1), at = b[k], m = {}; S.forEach(function (e) { var q = C.box(e), d = at - q[k]; m[e.id] = k ? C.move(e, 0, d) : C.move(e, d, 0); at += q[k + 2] - q[k] + gap; }); return L.map(function (e) { return m[e.id]; });
    }
    return L.map(function (e) { var q = C.box(e), dx = how === 'l' ? b[0] - q[0] : how === 'r' ? b[2] - q[2] : how === 'c' ? (b[0] + b[2] - q[0] - q[2]) / 2 : 0, dy = how === 't' ? b[1] - q[1] : how === 'b' ? b[3] - q[3] : how === 'm' ? (b[1] + b[3] - q[1] - q[3]) / 2 : 0; return C.move(e, dx, dy); });
  };
  /* sticky notes in a tidy grid */
  C.grid = function (L, gap) { var b = C.bounds(L), n = Math.ceil(Math.sqrt(L.length)), S = L.slice().sort(function (p, q) { var a = C.box(p), c = C.box(q); return a[1] - c[1] || a[0] - c[0]; }), W = 0, H = 0, m = {}; S.forEach(function (e) { var q = C.box(e); W = Math.max(W, q[2] - q[0]); H = Math.max(H, q[3] - q[1]); }); S.forEach(function (e, i) { var q = C.box(e); m[e.id] = C.move(e, b[0] + (i % n) * (W + gap) - q[0], b[1] + Math.floor(i / n) * (H + gap) - q[1]); }); return L.map(function (e) { return m[e.id]; }); };

  /* pages of a board, in the order they are kept (the pages panel changes it) */
  C.pages = function (L) { return L.filter(function (e) { return e.t === 'frame'; }); };
  C.within = function (e, f) { var b = C.box(e), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; return x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h; };

  /* new ids for a copy; ties, groups and charts inside the copy keep pointing at each other */
  C.copy = function (L, dx, dy) { var m = {}, g = {}; L.forEach(function (e) { m[e.id] = C.id(); }); return L.map(function (e) { var o = { id: m[e.id] }; if (e.g) o.g = g[e.g] = g[e.g] || C.id(); if (e.ch) o.ch = m[e.ch] || e.ch; ['b0', 'b1'].forEach(function (k) { if (e[k]) o[k] = m[e[k].i] ? { i: m[e[k].i], u: e[k].u, v: e[k].v } : undefined; }); return C.move(C.with(e, o), dx || 0, dy || 0); }); };

  /* ================================================================ the old notebook board (shapes of assets/pad/) and the light copy it keeps */
  var OW = [0, 2, 4, 7], OS = [0, 18, 26, 38];
  C.fromShapes = function (S) {
    return C.els((S || []).map(function (s) {
      var c = C.INK[s.c] || 'ink', w = OW[s.w] || 2, i, x = 0, y = 0, p = [];
      if (s.k === 'p') { for (i = 0; i < s.d.length; i += 2) { x += s.d[i]; y += s.d[i + 1]; p.push(x / 2, y / 2, 0.5); } return { t: 'pen', p: p, w: w, c: c, fx: 1 }; }
      if (s.k === 'l' || s.k === 'a') return { t: 'line', a: s.a, w: w, c: c, h1: s.k === 'a' ? 1 : 0 }; if (s.k === 'z') return { t: 'zone', a: s.a, w: w * 0.7, c: c, tx: s.t || '' };
      if (s.k === 'h') return { t: 'lvl', a: [0, s.y, 640, s.y], inf: 1, w: w, c: c, tx: s.t || '' }; if (s.k === 't') { var f = OS[s.w] || 18; return { t: 'text', x: s.x, y: s.y, w: Math.max(20, s.t.length * f * 0.5), h: f * 1.5, tx: s.t, fs: f, bo: 1, c: c }; } return null;
    }));
  };
  function hexd(a, b) { var i, s = 0; for (i = 1; i < 7; i += 2) { var d = parseInt(a.substr(i, 2), 16) - parseInt(b.substr(i, 2), 16); s += d * d; } return s; }
  function oldCol(c) { if (!c || c === 'ink') return 0; var i, b = 0, m = 1e9; for (i = 1; i < 6; i++) { var d = hexd(c, C.INK[i]); if (d < m) { m = d; b = i; } } return hexd(c, '#f4f4f2') < m ? 0 : b; }
  /* the same drawing in the notebook's small language, never longer than max characters: for its little picture, and to have
     something on another device where the full board is not */
  C.toShapes = function (L, max) {
    var R = Math.round; function w3(w) { return w >= 6 ? 3 : w >= 3.2 ? 2 : 1; } function one(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
    function make(eps, dense) {
      var o = []; L.forEach(function (e) {
        var c = oldCol(e.c), b = C.box(e), z = function (t, cc) { o.push({ k: 'z', c: cc == null ? c : cc, w: 1, a: [R(b[0]), R(b[1]), R(b[2]), R(b[3])], t: one(t).slice(0, 120) }); };
        if (e.t === 'pen') { var P = C.thin(e.p, eps), d = [], x = 0, y = 0, i; if (dense && P.length < 9 && b[2] - b[0] < 6 && b[3] - b[1] < 6) return; for (i = 0; i < P.length; i += 3) { var u = R(P[i] * 2), v = R(P[i + 1] * 2); d.push(u - x, v - y); x = u; y = v; } if (d.length > 8000) d = d.slice(0, 8000); o.push({ k: 'p', c: c, w: w3(e.w), d: d }); }
        else if (e.t === 'line') o.push({ k: e.h1 ? 'a' : 'l', c: c, w: w3(e.w), a: e.a.map(R) });
        else if (e.t === 'lvl') { if (e.inf) o.push({ k: 'h', c: c, w: w3(e.w), y: R(e.a[1]), t: one(e.tx).slice(0, 40) }); else o.push({ k: 'l', c: c, w: w3(e.w), a: e.a.map(R) }); }
        else if (e.t === 'text') one(e.tx) && e.tx.split('\n').slice(0, 12).forEach(function (l, i) { l = one(l); if (l) o.push({ k: 't', c: c, w: e.fs > 32 ? 3 : e.fs > 22 ? 2 : 1, x: R(e.x), y: R(e.y + i * e.fs * 1.5), t: l.slice(0, 120) }); });
        else if (e.t === 'frame') z(e.tx, 0); else if (e.t === 'poly' || e.t === 'chan' || e.t === 'pfork' || e.t === 'fibx') { var q = C.points(e); if (e.t === 'chan') { o.push({ k: 'l', c: c, w: w3(e.w), a: [q[0][0], q[0][1], q[1][0], q[1][1]].map(R) }, { k: 'l', c: c, w: w3(e.w), a: [q[2][0], q[2][1], q[3][0], q[3][1]].map(R) }); return; } var dd = [], X = 0, Y = 0; if (e.cl) q = q.concat([q[0]]); q.forEach(function (p) { var u = R(p[0] * 2), v = R(p[1] * 2); dd.push(u - X, v - Y); X = u; Y = v; }); o.push({ k: 'p', c: c, w: w3(e.w), d: dd }); }
        else if (e.t === 'cnd') { var cw = e.w / e.d.length, st = Math.ceil(e.d.length / 120); C.cndAbs(e).forEach(function (v, i) { if (i % st) return; var m = R(e.x + (i + 0.5) * cw); o.push({ k: 'l', c: v[3] <= v[0] ? 2 : 3, w: 1, a: [m, R(v[1]), m, R(v[2])] }, { k: 'l', c: v[3] <= v[0] ? 2 : 3, w: 3, a: [m, R(v[0]), m, R(v[3])] }); }); }
        else if (e.t === 'chart') { z(e.nm + ' ' + e.tf, 0); var S = C.scaleOf(e), k = Math.ceil(e.n / 60), D = [], ax = 0, ay = 0; for (var j = Math.max(0, e.i0); j < Math.min(C.count(e), e.i0 + e.n); j += k) { var uu = R(S.x(j) * 2), vv = R(S.y(e.d[j][4]) * 2); D.push(uu - ax, vv - ay); ax = uu; ay = vv; } if (D.length > 3) o.push({ k: 'p', c: 1, w: 1, d: D }); }
        else z(e.t === 'table' ? e.rows[0].join(' · ') : e.tx, e.t === 'note' ? 5 : c);
      }); return o.slice(0, 1990);
    }
    var S = make(0.7), eps = 1.4; while (JSON.stringify(S).length > max && eps < 24) { S = make(eps, 1); eps *= 2; }
    while (S.length && JSON.stringify(S).length > max) S = S.slice(Math.max(1, Math.floor(S.length * 0.15))); return S;
  };

  /* ================================================================ a board as a file */
  C.board = function (r) {
    if (!r || typeof r !== 'object' || !idOk(r.id)) return null; var now = Date.now(), v = r.view, o = { id: r.id, name: str(r.name, 120).replace(/\s+/g, ' ').trim(), bg: C.bgOk(r.bg) ? r.bg : 'dark', pat: /^(dots|grid|lines|none)$/.test(r.pat) ? r.pat : 'none', els: C.els(r.els), c: +r.c > 0 && +r.c < now + 864e5 ? +r.c : now, u: +r.u > 0 && +r.u < now + 864e5 ? +r.u : now };
    if (v && isFinite(+v.x) && isFinite(+v.y) && +v.z > 0) o.view = { x: +v.x, y: +v.y, z: clamp(+v.z, 0.02, 40) }; if (r.vs) o.vs = 1; if (idOk(r.n)) o.n = r.n; if (+r.lu > 0) o.lu = +r.lu; if (+r.del > 0) o.del = +r.del; if (typeof r.th === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(r.th) && r.th.length < 2e5) o.th = r.th; return o;
  };
  C.files = function (els) { var m = {}; els.forEach(function (e) { if (e.t === 'img') m[e.i] = 1; }); return Object.keys(m); };
  return C;
});
