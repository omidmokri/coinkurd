/* Author: Omid Dabbaghchi Mokri. entekhab.net: the whiteboard of the note pad, full screen (opened by assets/pad/pad-app.js).
   EKBOARD.open({shapes, lang, rtl, host, fs, save(shapes) → 'ok' | why not, done()}) · EKBOARD.thumb(canvas, shapes) · EKBOARD.picture(shapes) → canvas
   Shapes are kept as numbers and words, never as a picture (EKPADC.shape in pad-app.js reads them back one field at a time).
   Drawing takes a mouse, a finger or a pen. Once a pen has touched the board only the pen draws: a resting palm does nothing, one
   finger moves the board, two fingers zoom it. */
(function () {
  'use strict';
  var w = window, d = document, C = w.EKPADC; if (!C || w.EKBOARD) return;
  var INK = ['#f4f4f2', '#f7931a', '#22c55e', '#ef4444', '#38bdf8', '#facc15'], BG = '#0d0d0c', FONT = 'Vazirmatn, system-ui, sans-serif', NUM = '"Space Grotesk", Vazirmatn, system-ui, sans-serif', WD = [0, 2, 4, 7], SZ = [0, 18, 26, 38];
  var W = {
    name: ['تختهٔ طراحی', 'تەختەی وێنەکێشان', 'Whiteboard'], back: ['بستن و ذخیره', 'داخستن و پاشەکەوت', 'Save and close'], undo: ['برگشت', 'گەڕانەوە', 'Undo'], redo: ['دوباره', 'دووبارە', 'Redo'], clear: ['پاک کردن همه', 'سڕینەوەی هەموو', 'Clear all'], fit: ['نمایش همه', 'پیشاندانی هەموو', 'Fit to view'],
    copy: ['کپی به شکل عکس', 'کۆپی وەک وێنە', 'Copy as picture'], png: ['دانلود PNG', 'داگرتنی PNG', 'Download PNG'], keys: ['کلیدهای میانبر', 'کلیلە کورتەکان', 'Shortcuts'],
    v: ['جابه‌جایی', 'جوڵاندن', 'Move'], p: ['قلم', 'پێنووس', 'Pen'], l: ['خط راست', 'هێڵی ڕاست', 'Straight line'], h: ['سطح افقی', 'ئاستی ئاسۆیی', 'Horizontal level'], z: ['محدوده', 'ناوچە', 'Zone'], a: ['فلش', 'تیر', 'Arrow'], t: ['متن', 'دەق', 'Text'], e: ['پاک‌کن', 'سڕەوە', 'Eraser'],
    col: ['رنگ', 'ڕەنگ', 'Colour'], wid: ['ضخامت', 'ئەستووری', 'Thickness'], q_h: ['قیمت یا نام سطح', 'نرخ یان ناوی ئاست', 'Price or name of the level'], q_t: ['متن را بنویس', 'دەقەکە بنووسە', 'Write the text'], q_z: ['نام محدوده', 'ناوی ناوچە', 'Name of the zone'], ok: ['ثبت', 'تۆمارکردن', 'Done'],
    saved: ['ذخیره شد', 'پاشەکەوت کرا', 'Saved'], nosave: ['جا نیست و تخته ذخیره نشد. عکسش را دانلود کن یا یادداشت کهنه‌ای را حذف کن.', 'شوێن نییە و تەختەکە پاشەکەوت نەکرا. وێنەکەی دابگرە یان تێبینییەکی کۆن بسڕەوە.', 'There is no room, so the board was not saved. Download its picture or delete an old note.'],
    off: ['این مرورگر اجازهٔ ذخیره نمی‌دهد. عکس تخته را دانلود کن.', 'ئەم وێبگەڕە ڕێگەی پاشەکەوتکردن نادات. وێنەی تەختەکە دابگرە.', 'This browser does not allow saving. Download the board as a picture.'],
    big: ['این تخته پر شد. یک تختهٔ تازه باز کن.', 'ئەم تەختەیە پڕ بوو. تەختەیەکی نوێ بکەرەوە.', 'This board is full. Open a new one.'], copied: ['عکس تخته کپی شد', 'وێنەی تەختەکە کۆپی کرا', 'Picture copied'], nocopy: ['این مرورگر عکس را کپی نمی‌کند؛ دانلود شد.', 'ئەم وێبگەڕە وێنە کۆپی ناکات؛ داگیرا.', 'This browser cannot copy pictures, so it was downloaded.'],
    none: ['تخته خالی است', 'تەختەکە بەتاڵە', 'The board is empty'], cv: ['سطح طراحی. ابزار را از پایین انتخاب کن و بکش.', 'ڕووی وێنەکێشان. ئامرازێک لە خوارەوە هەڵبژێرە و بکێشە.', 'Drawing area. Pick a tool below and draw.'],
    k_n: ['رنگ ۱ تا ۶', 'ڕەنگی ١ تا ٦', 'Colour 1 to 6'], k_w: ['نازک‌تر، کلفت‌تر', 'باریکتر، ئەستوورتر', 'Thinner, thicker'], k_z: ['بزرگ‌نمایی', 'گەورەکردن', 'Zoom'], k_s: ['نگه دار و بکش: جابه‌جایی', 'ڕایبگرە و بیکێشە: جوڵاندن', 'Hold and drag: move the board'], k_d: ['دوبار زدن روی متن، سطح یا محدوده: ویرایش نوشته', 'دوو جار لێدان لە دەق، ئاست یان ناوچە: دەستکاریی نووسین', 'Double press a text, level or zone: change its words'], k_q: ['همین فهرست', 'هەر ئەم لیستە', 'This list']
  };
  var IC = { back: 'M6 6l12 12M18 6 6 18', undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', clear: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', png: 'M12 4v11M7 11l5 5 5-5M5 20h14', keys: 'M3 7h18v10H3zM7 10.500h.01M11 10.500h.01M15 10.500h.01M8 14h8',
    v: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', p: 'm4 20 1-4L16.500 4.500l3 3L8 19z', l: 'M5 19 19 5', h: 'M3 12h13M17 9h4v6h-4z', z: 'M4 7h16v10H4zM4 12h16', a: 'M5 19 19 5M11 5h8v8', t: 'M5 6V4h14v2M12 4v16M9 20h6', e: 'M8 20h12M4.500 14.500l9-9 6 6L13 18l-2 2H8z' };
  var TOOLS = ['v', 'p', 'l', 'h', 'z', 'a', 't', 'e'], KEY = { v: 'V', p: 'P', l: 'L', h: 'H', z: 'Z', a: 'A', t: 'T', e: 'E' };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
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
  /* the picture that leaves the board: everything on it with a margin, the site's name small in the corner */
  function picture(S) {
    var b = bounds(S), pad = 48, W0 = Math.max(640, b[2] - b[0] + 2 * pad), H0 = Math.max(360, b[3] - b[1] + 2 * pad), k = Math.min(2, 4096 / W0, 4096 / H0), cv = d.createElement('canvas'), g;
    cv.width = Math.round(W0 * k); cv.height = Math.round(H0 * k); g = cv.getContext('2d'); if (!g) return null; scene(g, S, { z: 1, x: (b[0] + b[2]) / 2 - W0 / 2, y: (b[1] + b[3]) / 2 - H0 / 2 }, W0, H0, k);
    var f = Math.max(14, Math.min(W0, H0) * 0.026); g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 0.7; g.fillStyle = '#f7931a'; g.font = '700 ' + f + 'px ' + NUM; g.direction = 'ltr'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('entekhab.net', 16, H0 - 14); g.globalAlpha = 1; return cv;
  }

  /* ================================================================ geometry */
  function seg(px, py, a, b, c, e) { var x = c - a, y = e - b, l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((px - a) * x + (py - b) * y) / l)) : 0; return Math.hypot(px - a - t * x, py - b - t * y); }
  function hits(s, x, y, tol) {
    var i, q, b; tol += WD[s.w] / 2; if (s.k === 'h') return Math.abs(y - s.y) <= tol; if (s.k === 'l' || s.k === 'a') return seg(x, y, s.a[0], s.a[1], s.a[2], s.a[3]) <= tol;
    if (s.k === 'p') { q = pts(s); if (q.length === 1) return Math.hypot(x - q[0][0], y - q[0][1]) <= tol + 2; for (i = 1; i < q.length; i++) if (seg(x, y, q[i - 1][0], q[i - 1][1], q[i][0], q[i][1]) <= tol) return true; return false; }
    b = box(s); return x >= b[0] - tol && x <= b[2] + tol && y >= b[1] - tol && y <= b[3] + tol;
  }
  function top(S, x, y, tol) { for (var i = S.length - 1; i >= 0; i--) if (S[i].k !== 'z' && hits(S[i], x, y, tol)) return i; for (i = S.length - 1; i >= 0; i--) if (S[i].k === 'z' && hits(S[i], x, y, tol)) return i; return -1; }
  function moved(s, dx, dy) { var o = JSON.parse(JSON.stringify(s)); if (o.k === 'p') { o.d[0] += Math.round(dx * 2); o.d[1] += Math.round(dy * 2); } else if (o.a) o.a = [o.a[0] + dx, o.a[1] + dy, o.a[2] + dx, o.a[3] + dy]; else { o.y += dy; if (o.k === 't') o.x += dx; } return o; }
  /* fewer points for the same line (Ramer, Douglas, Peucker) */
  function thin(q, eps) { if (q.length < 3) return q; var keep = [0, q.length - 1], st = [[0, q.length - 1]]; while (st.length) { var r = st.pop(), m = 0, at = -1, i; for (i = r[0] + 1; i < r[1]; i++) { var v = seg(q[i][0], q[i][1], q[r[0]][0], q[r[0]][1], q[r[1]][0], q[r[1]][1]); if (v > m) { m = v; at = i; } } if (m > eps) { keep.push(at); st.push([r[0], at], [at, r[1]]); } } return keep.sort(function (a, b) { return a - b; }).map(function (i) { return q[i]; }); }
  function pack(q) { var r = [], x = 0, y = 0; q.forEach(function (p) { var a = Math.round(p[0] * 2), b = Math.round(p[1] * 2); r.push(a - x, b - y); x = a; y = b; }); return r; }

  /* ================================================================ the board */
  var ON = null;
  function open(o) {
    if (ON) return; var S = o.shapes.map(C.shape).filter(Boolean), past = [], next = [], T = 'p', col = 1, wid = 1, V = { x: 0, y: 0, z: 1 }, P = {}, act = null, live = null, pen = 0, penAt = 0, space = 0, asking = null, dirty = 0, timer = 0, raf = 0, back = d.activeElement, tapAt = 0, tapI = -1, W0 = 0, H0 = 0;
    var LG = { fa: 0, ckb: 1, en: 2 }[o.lang]; function t(k) { return W[k][LG]; }
    function b(a, k, l, x) { return '<button type="button" class="ib" data-b="' + a + '" aria-label="' + esc(l) + '" title="' + esc(l) + '"' + (x || '') + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[k] + '"/></svg></button>'; }
    var R = d.createElement('div'); R.className = 'ekbd' + (o.fs ? ' fs' : ''); R.setAttribute('role', 'dialog'); R.setAttribute('aria-modal', 'true'); R.setAttribute('aria-label', t('name')); R.dir = o.rtl ? 'rtl' : 'ltr'; R.lang = o.lang;
    R.innerHTML = '<canvas class="cv" tabindex="0" role="img" aria-label="' + esc(t('cv')) + '"></canvas><div class="b1">' + b('back', 'back', t('back')) + '<span class="st" role="status"></span>' + b('undo', 'undo', t('undo')) + b('redo', 'redo', t('redo')) + b('clear', 'clear', t('clear')) + b('fit', 'fit', t('fit')) + b('copy', 'copy', t('copy')) + b('png', 'png', t('png')) + b('keys', 'keys', t('keys'), ' aria-expanded="false"') + '</div>' +
      '<div class="b2"><div class="r" role="group" aria-label="' + esc(t('name')) + '">' + TOOLS.map(function (k) { return b('tool', k, t(k) + ' (' + KEY[k] + ')', ' data-v="' + k + '"'); }).join('') + '</div><div class="r"><div class="r" role="group" aria-label="' + esc(t('col')) + '">' + INK.map(function (c, i) { return '<button type="button" class="co" data-b="col" data-v="' + i + '" style="--c:' + c + '" aria-label="' + esc(t('col')) + ' ' + (i + 1) + '"></button>'; }).join('') + '</div><div class="r" role="group" aria-label="' + esc(t('wid')) + '">' + [1, 2, 3].map(function (i) { return '<button type="button" class="wi" data-b="wid" data-v="' + i + '" aria-label="' + esc(t('wid')) + ' ' + i + '"><i style="height:' + (WD[i] + 1) + 'px"></i></button>'; }).join('') + '</div></div></div>' +
      '<form class="ask" hidden><input type="text" maxlength="120" dir="auto" autocomplete="off"><button type="submit" class="tb">' + esc(t('ok')) + '</button></form><div class="hp" hidden><h3>' + esc(t('keys')) + '</h3><dl></dl></div><p class="ms" role="alert" hidden></p>';
    function $(q) { return R.querySelector(q); }
    var cv = $('.cv'), g = cv.getContext('2d'), ask = $('.ask'), inp = $('.ask input'), st = $('.st'), hp = $('.hp'), ms = $('.ms'), mt = 0;
    $('.hp dl').innerHTML = TOOLS.map(function (k) { return [KEY[k], t(k)]; }).concat([['1 … 6', t('k_n')], ['[ ]', t('k_w')], ['+ − 0', t('k_z')], ['Space', t('k_s')], ['Ctrl Z', t('undo')], ['Ctrl Shift Z', t('redo')], ['Ctrl C', t('copy')], ['Ctrl S', t('png')], ['?', t('k_q')], ['Esc', t('back')]]).map(function (x) { return '<div><dt dir="ltr">' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '<div class="w"><dd>' + esc(t('k_d')) + '</dd></div>';
    o.host.appendChild(R); d.documentElement.classList.add('ekbd-on');

    function say(k) { clearTimeout(mt); ms.hidden = !k; ms.textContent = k ? t(k) : ''; if (k) mt = setTimeout(function () { ms.hidden = true; }, 5000); }
    function draw() { raf = 0; if (!g || !ON) return; var k = Math.min(3, w.devicePixelRatio || 1); scene(g, act && act.k === 'move' && live ? S.map(function (s, i) { return i === act.i ? live : s; }) : live ? S.concat([live]) : S, V, W0, H0, k); }
    function redraw() { if (!raf) raf = w.requestAnimationFrame(draw); }
    function size() { var r = R.getBoundingClientRect(), k = Math.min(3, w.devicePixelRatio || 1); W0 = r.width || 800; H0 = r.height || 600; cv.width = Math.round(W0 * k); cv.height = Math.round(H0 * k); redraw(); }
    function fit() { if (!S.length) V = { x: 0, y: 0, z: 1 }; else { var pt = 60, pb = 110, v = frame(S, W0, Math.max(80, H0 - pt - pb), 24); v.z = Math.min(1.5, v.z); var u = bounds(S); V = { z: v.z, x: (u[0] + u[2]) / 2 - W0 / v.z / 2, y: (u[1] + u[3]) / 2 - (pt + (H0 - pt - pb) / 2) / v.z }; } redraw(); }
    function bar() {
      [].forEach.call(R.querySelectorAll('[data-b="tool"]'), function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-v') === T); }); [].forEach.call(R.querySelectorAll('[data-b="col"]'), function (x) { x.setAttribute('aria-pressed', +x.getAttribute('data-v') === col); }); [].forEach.call(R.querySelectorAll('[data-b="wid"]'), function (x) { x.setAttribute('aria-pressed', +x.getAttribute('data-v') === wid); });
      $('[data-b="undo"]').disabled = !past.length; $('[data-b="redo"]').disabled = !next.length; $('[data-b="clear"]').disabled = !S.length; cv.setAttribute('data-tool', T);
    }
    function save() { clearTimeout(timer); timer = 0; if (!dirty) return true; var r = o.save(S); if (r === 'ok') { dirty = 0; st.textContent = t('saved'); return true; } st.textContent = ''; say(r === 'off' ? 'off' : 'nosave'); return false; }
    /* one step: S is replaced, never changed in place, so going back is putting the old list back */
    function commit(L) {
      if (L.length > S.length && JSON.stringify(L).length > C.BMAX) { say('big'); redraw(); return false; }
      past.push(S); if (past.length > 100) past.shift(); next = []; S = L; after(); return true;
    }
    function after() { dirty = 1; st.textContent = ''; bar(); redraw(); clearTimeout(timer); timer = setTimeout(save, 500); }
    function undo() { if (act) return; if (past.length) { next.push(S); S = past.pop(); after(); } } function redo() { if (act) return; if (next.length) { past.push(S); S = next.pop(); after(); } }
    function zoom(f, x, y) { var z = Math.max(0.1, Math.min(6, V.z * f)); if (x == null) { x = W0 / 2; y = H0 / 2; } V = { z: z, x: V.x + x / V.z - x / z, y: V.y + y / V.z - y / z }; redraw(); }

    /* ---- words for a text, a level or a zone */
    function words(i, fresh) { var s = S[i]; if (!s) return; asking = { i: i, fresh: fresh }; ask.hidden = false; inp.value = s.t || ''; inp.maxLength = s.k === 'h' ? 40 : 120; inp.placeholder = t('q_' + s.k); inp.setAttribute('aria-label', t('q_' + s.k)); inp.focus(); inp.select(); }
    function textAt(x, y) { asking = { at: [x, y] }; ask.hidden = false; inp.value = ''; inp.maxLength = 120; inp.placeholder = t('q_t'); inp.setAttribute('aria-label', t('q_t')); inp.focus(); }
    function answer(ok) {
      if (!asking) return; var a = asking, v = inp.value.trim(), s; asking = null; ask.hidden = true; live = null;
      if (ok && a.at) { if (v) { s = C.shape({ k: 't', c: col, w: wid, x: a.at[0], y: a.at[1] - SZ[wid] * 0.6, t: v }); if (s) commit(S.concat([s])); } }
      else if (ok && S[a.i] && (S[a.i].t || '') !== v) { s = JSON.parse(JSON.stringify(S[a.i])); s.t = v; s = C.shape(s); var L = S.slice(); if (s) L[a.i] = s; else L.splice(a.i, 1); if (a.fresh) { S = L; after(); } else commit(L); }
      redraw(); cv.focus({ preventScroll: true });
    }
    ask.onsubmit = function (e) { e.preventDefault(); answer(true); };

    /* ---- pointer */
    function at(e) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { sx: x, sy: y, x: V.x + x / V.z, y: V.y + y / V.z }; }
    function drop() { live = null; act = null; redraw(); }
    function fingers() { return Object.keys(P).filter(function (k) { return P[k].t === 'touch'; }); }
    function pinch() { var f = fingers(), a = P[f[0]], c = P[f[1]]; return { d: Math.max(10, Math.hypot(a.sx - c.sx, a.sy - c.sy)), x: (a.sx + c.sx) / 2, y: (a.sy + c.sy) / 2 }; }
    function tol(e) { return (e.pointerType === 'mouse' ? 6 : 14) / V.z; }
    function rub(p, e) { var n = act.L.length; act.L = act.L.filter(function (s) { return !(s.k === 'z' ? edge(s, p, tol(e)) : hits(s, p.x, p.y, tol(e))); }); if (act.L.length !== n) { act.S0 = act.S0 || S; S = act.L; redraw(); } }
    function edge(s, p, q) { var b = box(s); return hits(s, p.x, p.y, q) && !(p.x > b[0] + q && p.x < b[2] - q && p.y > b[1] + q && p.y < b[3] - q); }
    function start(e) {
      if (asking) answer(true); if (!hp.hidden) help(); if (e.button > 1) return; var p = at(e), touch = e.pointerType === 'touch', i;
      if (e.pointerType === 'pen') { pen = 1; penAt = Date.now(); if (act && act.t === 'touch') drop(); Object.keys(P).forEach(function (k) { if (P[k].t === 'touch') delete P[k]; }); }
      if (touch && (Math.max(e.width || 0, e.height || 0) > 70 || (act && act.t === 'pen') || (pen && Date.now() - penAt < 600))) return;      /* a palm */
      e.preventDefault(); P[e.pointerId] = { t: e.pointerType, sx: p.sx, sy: p.sy }; try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      if (touch && fingers().length === 2) { if (act && act.k === 'rub' && act.S0) S = act.S0; live = null; var q = pinch(); act = { k: 'pinch', d: q.d, x: q.x, y: q.y, V: V, t: 'touch' }; redraw(); return; }
      if (act) return; if (d.activeElement !== cv) cv.focus({ preventScroll: true }); act = { id: e.pointerId, t: e.pointerType, x: p.x, y: p.y, sx: p.sx, sy: p.sy, V: V };
      if (space || e.button === 1 || (touch && pen)) { act.k = 'pan'; return; }
      if (T === 'v') {
        i = top(S, p.x, p.y, tol(e)); var now = Date.now(); if (i >= 0 && i === tapI && now - tapAt < 400 && /^[htz]$/.test(S[i].k)) { act = null; tapI = -1; delete P[e.pointerId]; words(i); return; } tapAt = now; tapI = i;
        act.k = i < 0 ? 'pan' : 'move'; act.i = i; return;
      }
      if (T === 'e') { act.k = 'rub'; act.L = S; rub(p, e); return; } if (T === 't') { act.k = 'text'; return; }
      act.k = 'draw'; if (T === 'p') { act.q = [[p.x, p.y]]; live = { k: 'p', c: col, w: wid, d: pack(act.q) }; } else if (T === 'h') live = { k: 'h', c: col, w: wid, y: p.y, t: '' }; else live = { k: T, c: col, w: wid, a: [p.x, p.y, p.x, p.y] }; redraw();
    }
    function move(e) {
      var f = P[e.pointerId], p; if (!f) return; e.preventDefault(); p = at(e); f.sx = p.sx; f.sy = p.sy; if (e.pointerType === 'pen') penAt = Date.now(); if (!act) return;
      if (act.k === 'pinch') { if (fingers().length < 2) return; var q = pinch(), z = Math.max(0.1, Math.min(6, act.V.z * q.d / act.d)); V = { z: z, x: act.V.x + act.x / act.V.z - q.x / z, y: act.V.y + act.y / act.V.z - q.y / z }; redraw(); return; }
      if (act.id !== e.pointerId) return;
      if (act.k === 'pan') { V = { z: V.z, x: act.V.x - (p.sx - act.sx) / V.z, y: act.V.y - (p.sy - act.sy) / V.z }; redraw(); }
      else if (act.k === 'move') { if (live || Math.hypot(p.sx - act.sx, p.sy - act.sy) > 4) { live = moved(S[act.i], p.x - act.x, p.y - act.y); redraw(); } }
      else if (act.k === 'rub') rub(p, e);
      else if (act.k === 'draw' && T === 'p') { var L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (L.length ? L : [e]).forEach(function (v) { var u = at(v), l = act.q[act.q.length - 1]; if (Math.hypot(u.x - l[0], u.y - l[1]) > 1 / V.z && act.q.length < 4000) act.q.push([u.x, u.y]); }); live.d = pack(act.q); redraw(); }
      else if (act.k === 'draw' && live.k === 'h') { live.y = p.y; redraw(); }
      else if (act.k === 'draw') { var x = p.x, y = p.y; if (e.shiftKey && live.k !== 'z') { var an = Math.round(Math.atan2(y - act.y, x - act.x) / (Math.PI / 4)) * Math.PI / 4, r = Math.hypot(x - act.x, y - act.y); x = act.x + r * Math.cos(an); y = act.y + r * Math.sin(an); } live.a = [act.x, act.y, x, y]; redraw(); }
    }
    function end(e, gone) {
      if (!P[e.pointerId]) return; delete P[e.pointerId]; if (e.pointerType === 'pen') penAt = Date.now(); if (!act) return;
      if (act.k === 'pinch') { if (!fingers().length) act = null; return; } if (act.id !== e.pointerId) return; var a = act, s = live, p = at(e); act = null; live = null;
      if (gone) { if (a.k === 'rub' && a.S0) S = a.S0; redraw(); return; }
      if (a.k === 'move' && s) { s = C.shape(s); if (s) { var L = S.slice(); L[a.i] = s; commit(L); } }
      else if (a.k === 'rub' && a.S0) { var after0 = S; S = a.S0; commit(after0); }
      else if (a.k === 'text') textAt(p.x, p.y);
      else if (a.k === 'draw') {
        if (s.k === 'p') s.d = pack(thin(a.q, 0.7 / V.z)); else if (s.a && Math.hypot(p.sx - a.sx, p.sy - a.sy) < 6) { redraw(); return; }
        s = C.shape(s); if (s && commit(S.concat([s])) && s.k === 'h') words(S.length - 1, 1);
      }
      redraw();
    }
    cv.addEventListener('pointerdown', start); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', function (e) { end(e); }); cv.addEventListener('pointercancel', function (e) { end(e, 1); }); cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); var k = e.deltaMode === 1 ? 20 : 1, p = at(e); if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * k * 0.004), p.sx, p.sy); else { V = { z: V.z, x: V.x + (e.shiftKey ? e.deltaY : e.deltaX) * k / V.z, y: V.y + (e.shiftKey ? 0 : e.deltaY) * k / V.z }; redraw(); } }, { passive: false });

    /* ---- pictures */
    function blob() { return new Promise(function (ok, no) { var c = picture(S); if (!c || !c.toBlob) { no(); return; } c.toBlob(function (x) { if (x) ok(x); else no(); }, 'image/png'); }); }
    function png() { if (!S.length) { say('none'); return Promise.resolve(); } return blob().then(function (x) { var a = d.createElement('a'), u = URL.createObjectURL(x); a.href = u; a.download = 'entekhab-board-' + new Date().toISOString().slice(0, 10) + '.png'; R.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }, function () { }); }
    function copy() { if (!S.length) { say('none'); return; } function no() { png(); say('nocopy'); } if (!(w.ClipboardItem && navigator.clipboard && navigator.clipboard.write)) { no(); return; } try { navigator.clipboard.write([new w.ClipboardItem({ 'image/png': blob() })]).then(function () { st.textContent = t('copied'); }, no); } catch (x) { no(); } }

    /* ---- buttons and keys */
    function help() { hp.hidden = !hp.hidden; $('[data-b="keys"]').setAttribute('aria-expanded', !hp.hidden); }
    function pick(k) { if (act) return; T = k; bar(); }
    function clear() { if (S.length && !act) commit([]); }
    function close() { if (asking) answer(true); if (!save() && !close.told) { close.told = 1; return; } clearTimeout(timer); ON = null; w.removeEventListener('resize', size); w.removeEventListener('keyup', up); w.removeEventListener('pagehide', save); w.removeEventListener('blur', noSpace); d.documentElement.classList.remove('ekbd-on'); R.remove(); if (back && back.isConnected && back.focus) back.focus(); o.done(); }
    R.addEventListener('click', function (e) {
      var x = e.target.closest && e.target.closest('[data-b]'); if (!x || x.disabled) return; var a = x.getAttribute('data-b'), v = x.getAttribute('data-v'); if (asking && a !== 'back') answer(true);
      if (a === 'back') close(); else if (a === 'undo') undo(); else if (a === 'redo') redo(); else if (a === 'clear') clear(); else if (a === 'fit') fit(); else if (a === 'copy') copy(); else if (a === 'png') png(); else if (a === 'keys') help(); else if (a === 'tool') pick(v); else if (a === 'col') { col = +v; bar(); } else if (a === 'wid') { wid = +v; bar(); }
    });
    R.addEventListener('keydown', function (e) {
      e.stopPropagation(); var k = e.key || '', m = e.ctrlKey || e.metaKey, L = /^[a-z]$/i.test(k) ? k.toLowerCase() : (/^Key([A-Z])$/.exec(e.code || '') || ['', ''])[1].toLowerCase(), n = (/^(?:Digit|Numpad)(\d)$/.exec(e.code || '') || [0, /^\d$/.test(k) ? k : ''])[1];
      if (k === 'Tab') { var f = [].filter.call(R.querySelectorAll('button,input,canvas'), function (x) { return !x.disabled && !x.closest('[hidden]'); }); if (e.shiftKey && d.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && d.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } return; }
      if (k === 'Escape' && !e.isComposing) { e.preventDefault(); if (asking) answer(false); else if (act) { if (act.S0) S = act.S0; drop(); } else if (!hp.hidden) help(); else close(); return; }
      if (e.target === inp) return;
      if (m && L === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } else if (m && L === 'y') { e.preventDefault(); redo(); } else if (m && L === 'c') { e.preventDefault(); copy(); } else if (m && L === 's') { e.preventDefault(); png(); }
      if (m || e.altKey) return;
      if (e.code === 'Space' && e.target === cv) { e.preventDefault(); space = 1; cv.setAttribute('data-tool', 'v'); } else if (k === '?' || k === '؟') help(); else if (k === '+' || k === '=') zoom(1.25); else if (k === '-') zoom(0.8); else if (n === '0') fit(); else if (n >= '1' && n <= '6') { col = n - 1; bar(); }
      else if (k === '[' || e.code === 'BracketLeft') { wid = Math.max(1, wid - 1); bar(); } else if (k === ']' || e.code === 'BracketRight') { wid = Math.min(3, wid + 1); bar(); } else if (!e.shiftKey && L && TOOLS.indexOf(L) >= 0) pick(L);
    });
    function noSpace() { if (space) { space = 0; bar(); } } function up(e) { if (e.code === 'Space') noSpace(); }
    w.addEventListener('keyup', up); w.addEventListener('blur', noSpace); w.addEventListener('resize', size); w.addEventListener('pagehide', save);
    ON = { state: function () { return { S: S, V: V, T: T, pen: pen, past: past.length, asking: !!asking }; } }; EK.now = ON.state; size(); fit(); bar(); cv.focus({ preventScroll: true }); if (d.fonts && d.fonts.ready) d.fonts.ready.then(redraw);
  }
  var EK = w.EKBOARD = { open: open, thumb: thumb, picture: picture, bounds: bounds, hits: hits, thin: thin, pack: pack };
})();
