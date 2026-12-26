/* entekhab.net — /market/: what the derivatives desk, the ratio chart and the seasonality view share. Author: Omid Dabbaghchi Mokri.
     P.xkit.chart    lines, steps and bars over time on one canvas, with TradingView's crosshair: the legend above the chart
                     tells the values under the pointer, the time stands on the axis; charts of one group move together
     P.xkit.picker   the symbol button of a dialog and its search, over every market of the page
     P.xkit.say      a translated sentence with its numbers kept left to right inside right-to-left text
   Nothing here asks an exchange for anything. The app's helpers are taken the first time a tool opens. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document, K = P.xkit = {};
  if (!P.inst) return;

  /* ---------------------------------------------------------------- small things */
  var A = null;
  K.app = function () { return A || (A = P.app || null); };
  function T(k, a) { return A.T(k, a); }
  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function ltr(txt, cls) { var b = el('bdi', cls || 'pm-num', txt); b.dir = 'ltr'; return b; }
  function btn(cls, txt, act) { var b = el('button', cls, txt); b.type = 'button'; if (act) b.onclick = act; return b; }
  K.el = el; K.ltr = ltr; K.btn = btn;
  /* a sentence of the word list into a node, each {placeholder} as its own left-to-right run (or a node that is given) */
  K.say = function (node, key, args) {
    node.textContent = '';
    T(key).split(/(\{\w+\})/).forEach(function (p) {
      var m = /^\{(\w+)\}$/.exec(p); if (!m) { if (p) node.appendChild(d.createTextNode(p)); return; }
      var v = args && args[m[1]]; node.appendChild(v && v.nodeType ? v : ltr(v == null ? '—' : String(v), 'pm-xkn'));
    });
    return node;
  };
  K.pct = function (v, dp) { if (v == null || !isFinite(v)) return '—'; dp = dp == null ? 2 : dp; var s = v.toFixed(dp); if (+s === 0) s = (0).toFixed(dp); return (+s > 0 ? '+' : '') + s + '%'; };
  K.light = function () { var r = d.getElementById('pro'); return !!(r && r.classList.contains('pm-light')); };
  /* the language tag of the page as Intl wants it, always with the Gregorian calendar and Latin digits */
  K.tag = function () { var l = A.LANG ? A.LANG() : 'en', r = (P.LANGS || []).filter(function (x) { return x[0] === l; })[0]; return (r ? r[3] : l) + '-u-ca-gregory-nu-latn'; };
  /* Persian and Arabic digits, separators and minus signs of what is typed, as a program reads them */
  K.latin = function (s) {
    return String(s == null ? '' : s).replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x06F0; }).replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x0660; }).replace(/\u066B/g, '.').replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '');
  };
  K.quant = function (a, q) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), i = (s.length - 1) * q, k = Math.floor(i); return s[k] + (s[Math.min(k + 1, s.length - 1)] - s[k]) * (i - k); };
  K.csv = function (name, rows) { A.download(name, '\ufeff' + rows.map(function (r) { return r.map(function (x) { x = x == null ? '' : String(x); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(','); }).join('\n'), 'text/csv'); };

  /* ---------------------------------------------------------------- the chart
     o: { h, group, yfmt, xfmt(t), ticks(t0, t1, width) → [{ t, s }], base, legend, aria }
     set(series, [t0, t1]): series { id, n, c, k: 'line' | 'step' | 'bars', w, dash, off, pts: [[t, v]] } sorted by t */
  function nice(lo, hi, n) {
    var raw = (hi - lo) / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / p, st = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p, out = [];
    for (var v = Math.ceil(lo / st) * st; v <= hi + st * 1e-6; v += st) out.push(Math.abs(v) < st * 1e-6 ? 0 : v);
    return out;
  }
  /* the point of a series at a time: the last one at or before it for steps, the nearest otherwise; none across a gap */
  function find(s, t) {
    var a = s.pts, lo = 0, hi = a.length - 1; if (hi < 0) return null;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (a[m][0] <= t) lo = m; else hi = m - 1; }
    if (a[lo][0] > t) return s.k === 'line' && a[lo][0] - t <= s.gap ? a[lo] : null;
    if (s.k !== 'step' && lo + 1 < a.length && a[lo + 1][0] - t < t - a[lo][0]) lo++;
    return s.k === 'step' || Math.abs(t - a[lo][0]) <= s.gap ? a[lo] : null;
  }
  K.at = find;
  K.chart = function (host, o) {
    var C = { o: o, S: [], dom: null }, G = o.group, box = el('div', 'pm-xkc'), leg = el('div', 'pm-xkl'), cv = el('canvas'), hot = null, my = null, off = {}, ro = null, raf = 0;
    if (G) G.push(C); leg.hidden = o.legend === false; box.appendChild(leg); box.appendChild(cv); host.appendChild(box);
    cv.style.height = (o.h || 150) + 'px'; cv.tabIndex = 0; cv.setAttribute('role', 'img'); if (o.aria) cv.setAttribute('aria-label', o.aria);
    function vis() { return C.S.filter(function (s) { return !off[s.id] && s.pts.length; }); }
    function legend() {
      leg.textContent = '';
      C.S.forEach(function (s) {
        var one = C.S.length < 2, b = one ? el('span', 'pm-xki') : btn('pm-xki' + (off[s.id] ? ' off' : ''), null, function () { off[s.id] = !off[s.id]; if (!vis().length) off[s.id] = false; legend(); draw(); if (o.onoff) o.onoff(off); });
        if (!one) b.setAttribute('aria-pressed', off[s.id] ? 'false' : 'true');
        var i = el('i'); i.style.background = s.c; if (s.dash) i.className = 'd'; b.appendChild(i); b.appendChild(el('span', null, s.n)); s.v = ltr('', 'pm-num'); b.appendChild(s.v); leg.appendChild(b);
      });
      values();
    }
    /* what stands under the pointer, or the newest value of each line when the pointer is elsewhere */
    function values() { C.S.forEach(function (s) { if (!s.v) return; var p = hot == null ? s.pts[s.pts.length - 1] : find(s, hot); s.v.textContent = p ? (s.fmt || o.yfmt)(p[1]) : '—'; }); }
    function geo() { var W = cv.clientWidth || 300, H = cv.clientHeight || o.h || 150, pr = o.axis || 56; return { W: W, H: H, x0: 4, w: Math.max(10, W - pr - 4), y0: 8, h: Math.max(10, H - 26) }; }
    function draw() {
      cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { if (cv.isConnected) paint(); });
    }
    function paint() {
      var q = geo(), dpr = window.devicePixelRatio || 1, V = vis(), lt = K.light(), ink = lt ? '0,0,0' : '255,255,255', mute = lt ? '#5d5d58' : '#9a9a94';
      cv.width = Math.round(q.W * dpr); cv.height = Math.round(q.H * dpr);
      var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, q.W, q.H); g.font = '10.5px "Space Grotesk",Vazirmatn,sans-serif'; g.textBaseline = 'middle'; g.direction = 'ltr';
      if (!V.length || !C.dom) return;
      var t0 = C.dom[0], t1 = C.dom[1], mn = Infinity, mx = -Infinity;
      V.forEach(function (s) { s.pts.forEach(function (p) { if (p[0] < t0 - s.gap || p[0] > t1) return; if (p[1] < mn) mn = p[1]; if (p[1] > mx) mx = p[1]; }); });
      if (!isFinite(mn)) return;
      if (o.base != null) { mn = Math.min(mn, o.base); mx = Math.max(mx, o.base); }
      if (mx === mn) { mx += Math.abs(mx) * 0.01 || 1; mn -= Math.abs(mn) * 0.01 || 1; }
      var pad = (mx - mn) * 0.07; mx += pad; mn -= pad;
      function X(t) { return q.x0 + (t - t0) / (t1 - t0) * q.w; } function Y(v) { return q.y0 + (mx - v) / (mx - mn) * q.h; }
      C.X = X; C.Y = Y; C.inv = function (px) { return t0 + (px - q.x0) / q.w * (t1 - t0); }; C.invY = function (py) { return mx - (py - q.y0) / q.h * (mx - mn); };
      g.lineWidth = 1; g.fillStyle = mute; g.textAlign = 'left';
      nice(mn, mx, Math.max(2, Math.round(q.h / 34))).forEach(function (v) { var y = Math.round(Y(v)) + 0.5; g.strokeStyle = 'rgba(' + ink + ',.07)'; g.beginPath(); g.moveTo(q.x0, y); g.lineTo(q.x0 + q.w, y); g.stroke(); g.fillText(o.yfmt(v, 1), q.x0 + q.w + 6, y); });
      var lastX = -1e9; g.textAlign = 'center';
      (o.ticks ? o.ticks(t0, t1, q.w) : []).forEach(function (k) { var x = X(k.t), w = g.measureText(k.s).width; if (x - w / 2 < Math.max(0, lastX + 8) || x + w / 2 > q.x0 + q.w + 4) return; lastX = x + w / 2; var gx = Math.round(k.g == null ? x : X(k.g)) + 0.5; g.strokeStyle = 'rgba(' + ink + ',.045)'; g.beginPath(); g.moveTo(gx, q.y0); g.lineTo(gx, q.y0 + q.h); g.stroke(); g.fillStyle = mute; g.fillText(k.s, x, q.H - 7); });
      if (o.base != null) { g.strokeStyle = 'rgba(' + ink + ',.34)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(q.x0, Math.round(Y(o.base)) + 0.5); g.lineTo(q.x0 + q.w, Math.round(Y(o.base)) + 0.5); g.stroke(); g.setLineDash([]); }
      g.save(); g.beginPath(); g.rect(q.x0, 0, q.w, q.H); g.clip(); g.lineJoin = 'round';
      V.forEach(function (s) {
        if (s.k === 'bars') {
          var bw = Math.max(1, s.step / (t1 - t0) * q.w * 0.72), yb = Y(o.base == null ? 0 : o.base); g.fillStyle = s.c;
          s.pts.forEach(function (p) { var y = Y(p[1]); if (p[1] === o.base) return; g.fillRect(X(p[0]) - bw / 2, Math.min(y, yb), bw, Math.max(1, Math.abs(y - yb))); }); return;
        }
        g.strokeStyle = s.c; g.lineWidth = s.w || 1.6; g.setLineDash(s.dash || []); g.beginPath(); var was = null;
        s.pts.forEach(function (p) {
          var x = X(p[0]), y = Y(p[1]);
          if (!was || (s.k !== 'step' && p[0] - was[0] > s.gap * 2.2)) g.moveTo(x, y); else { if (s.k === 'step') g.lineTo(x, Y(was[1])); g.lineTo(x, y); } was = p;
        });
        if (s.k === 'step' && was) g.lineTo(X(Math.min(t1, s.until || t1)), Y(was[1]));
        g.stroke(); g.setLineDash([]);
        if (s.pts.length === 1 && s.k !== 'step') { g.fillStyle = s.c; g.beginPath(); g.arc(X(was[0]), Y(was[1]), 2.5, 0, 7); g.fill(); }
      });
      if (hot != null) {
        var hx = Math.max(q.x0, Math.min(q.x0 + q.w, X(hot))); g.strokeStyle = 'rgba(' + ink + ',.45)'; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(Math.round(hx) + 0.5, q.y0); g.lineTo(Math.round(hx) + 0.5, q.y0 + q.h); if (my != null) { g.moveTo(q.x0, Math.round(my) + 0.5); g.lineTo(q.x0 + q.w, Math.round(my) + 0.5); } g.stroke(); g.setLineDash([]);
        V.forEach(function (s) { var p = find(s, hot); if (!p || s.k === 'bars') return; g.fillStyle = s.c; g.strokeStyle = lt ? '#fff' : '#0d0d0f'; g.lineWidth = 1.5; g.beginPath(); g.arc(s.k === 'step' ? hx : X(p[0]), Y(p[1]), 3.4, 0, 7); g.fill(); g.stroke(); });
      }
      g.restore();
      function tab(txt, x, y, center) { var w = g.measureText(txt).width + 10; if (center) x = Math.max(0, Math.min(q.W - w, x - w / 2)); g.fillStyle = lt ? '#3a3a36' : '#3d3d44'; g.fillRect(x, y - 8, w, 16); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(txt, x + 5, y + 0.5); }
      if (hot != null) { tab(o.xfmt(hot), X(hot), q.H - 8, true); if (my != null) tab(o.yfmt(C.invY(my), 1), q.x0 + q.w + 1, Math.max(8, Math.min(q.y0 + q.h, my)), false); }
    }
    C.hover = function (t, y) { hot = t; my = y == null ? null : y; values(); draw(); };
    function all(t, y) { (G || [C]).forEach(function (c) { c.hover(t, c === C ? y : null); }); if (o.onhover) o.onhover(t); }
    /* the pointer is taken to the nearest real point, so the values told are never between two readings */
    function snap(t) { var b = null, bd = Infinity; vis().forEach(function (s) { if (s.k === 'step') return; var p = find(s, t), dd = p ? Math.abs(p[0] - t) : Infinity; if (dd < bd) { bd = dd; b = p[0]; } }); return b == null ? Math.max(C.dom[0], Math.min(C.dom[1], t)) : b; }
    function move(e) { if (!C.X || !C.dom) return; var r = cv.getBoundingClientRect(), q = geo(), x = e.clientX - r.left, y = e.clientY - r.top; if (x < 0 || x > q.x0 + q.w + 2) return leave(); all(snap(C.inv(x)), y >= q.y0 && y <= q.y0 + q.h ? y : null); }
    function leave() { all(null, null); }
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move); cv.addEventListener('pointerleave', leave); cv.addEventListener('blur', leave);
    cv.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || !C.dom) return; e.preventDefault(); e.stopPropagation();
      var ts = [], t = hot == null ? C.dom[1] + 1 : hot, r = e.key === 'ArrowRight'; vis().forEach(function (s) { s.pts.forEach(function (p) { if (p[0] >= C.dom[0] && p[0] <= C.dom[1]) ts.push(p[0]); }); }); ts.sort(function (a, b) { return a - b; });
      var n = r ? ts.filter(function (x) { return x > t; })[0] : ts.filter(function (x) { return x < t; }).pop(); if (n != null) all(n, null);
    });
    if (window.ResizeObserver) { ro = new ResizeObserver(draw); ro.observe(cv); }
    C.set = function (series, dom) {
      C.S = series.filter(function (s) { return s && s.pts && s.pts.length; });
      C.S.forEach(function (s) { var g = []; for (var i = Math.max(1, s.pts.length - 60); i < s.pts.length; i++) g.push(s.pts[i][0] - s.pts[i - 1][0]); g.sort(function (a, b) { return a - b; }); s.step = s.step || g[g.length >> 1] || 1; s.gap = s.gap || s.step * 1.5; });
      C.dom = dom || (C.S.length ? [Math.min.apply(null, C.S.map(function (s) { return s.pts[0][0]; })), Math.max.apply(null, C.S.map(function (s) { return s.pts[s.pts.length - 1][0]; }))] : null);
      if (C.dom && C.dom[1] <= C.dom[0]) C.dom = [C.dom[0] - 1, C.dom[1] + 1];
      legend(); draw(); return C;
    };
    C.draw = draw; C.cv = cv; C.box = box; C.offs = off;
    C.destroy = function () { if (ro) ro.disconnect(); cancelAnimationFrame(raf); if (G) { var i = G.indexOf(C); if (i >= 0) G.splice(i, 1); } box.remove(); };
    return C;
  };
  /* ticks of a time axis in the chart's own time zone: hours for a day or three, days otherwise */
  K.timeTicks = function (t0, t1, w) {
    var span = t1 - t0, n = Math.max(2, Math.floor(w / 70)), st = [900, 1800, 3600, 7200, 10800, 14400, 21600, 43200, 86400, 172800, 259200, 432000, 604800, 1209600, 2592000, 7776000, 15552000, 31536000].filter(function (x) { return span / x <= n; })[0] || 31536000, z = A.tzOffset(t1), out = [];
    for (var t = Math.ceil((t0 + z) / st) * st - z; t <= t1; t += st) out.push({ t: t, s: st >= 86400 || (t + z) % 86400 === 0 ? dm(t, st >= 7776000 || span > 4e7) : A.fmtT(t, 'hm') });
    return out;
  };
  var DF = {};
  function dm(t, y) { var k = K.tag() + (y ? 1 : 0), z = A.tzOffset(t); try { DF[k] = DF[k] || new Intl.DateTimeFormat(K.tag(), Object.assign({ timeZone: 'UTC', month: 'short' }, y ? { year: '2-digit' } : { day: 'numeric' })); return DF[k].format(new Date((t + z) * 1000)); } catch (e) { return new Date((t + z) * 1000).toISOString().slice(5, 10); } }
  K.stamp = function (t) { var z = A.tzOffset(t); return new Date((t + z) * 1000).toISOString().slice(0, 16).replace('T', ' '); };
  K.day = function (t) { try { return new Date(t * 1000).toISOString().slice(0, 10); } catch (e) { return ''; } };

  /* ---------------------------------------------------------------- a symbol button with its own search
     o: { list() → Promise of symbols, cur, label(sym), sub(sym), onpick(sym), title }; the list opens over the dialog and
     closes with Escape without closing the dialog */
  var IX = {};
  function index(x) { if (IX[x]) return IX[x]; var I = P.inst(x) || {}, f = A.symInfo ? A.symInfo(x) : { d: '' }, n = I.name && typeof I.name === 'object' ? [I.name.fa, I.name.ckb, I.name.ar, I.name.en].join(' ') : ''; return (IX[x] = P.fsearch ? P.fsearch.index([x, I.base || x, P.pair(x), n, I.quote], [f.d, f.ty, f.ex]) : (x + ' ' + P.pair(x) + ' ' + n).toLowerCase()); }
  function score(q, x) { var i = index(x); return P.fsearch ? P.fsearch.score(q, i) : i.indexOf(q.toLowerCase()) >= 0 ? 1 : 0; }
  K.find = function (q, list, max) {
    q = K.latin(q).trim(); if (!q) return list.slice(0, max || 40);
    var up = q.toUpperCase().replace(/[^A-Z0-9]/g, ''), r = [], seen = {};
    list.forEach(function (x, i) { if (seen[x]) return; seen[x] = 1; var s = score(q, x), b = x.replace(/_.*$/, '').replace(/^1000(000)?(?=[A-Z])/, ''); if (x === up || b === up || b + 'USDT' === up) s += 1000; if (s) r.push([s, i, x]); });
    r.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }); if (r.length && r[0][0] >= 300) r = r.filter(function (a) { return a[0] >= 40; });
    return r.slice(0, max || 40).map(function (a) { return a[2]; });
  };
  function row(x, o) {
    var b = btn('pm-ssi pm-xkr'), im = el('img'), m = el('span', 'pm-ssm'), n = el('b', null, o.label ? o.label(x) : P.pair(x)), f = o.sub ? o.sub(x) : (A.symInfo(x) || {}); n.dir = 'ltr';
    b.setAttribute('role', 'option'); im.src = P.logo(x); im.alt = ''; im.width = im.height = 24; im.loading = 'lazy'; b.appendChild(im); m.appendChild(n); m.appendChild(el('small', null, typeof f === 'string' ? f : f.d)); b.appendChild(m); if (f.ex) { var e = el('small', 'pm-xkx', f.ex); e.dir = 'ltr'; b.appendChild(e); } return b;
  }
  K.row = row;
  /* a text box and a list under it, moved with the arrows; used by the button below and by the formula box of the ratio chart */
  K.suggest = function (inp, list, get, o) {
    var sel = 0, cur = [];
    function paint(r) { cur = r; sel = 0; list.textContent = ''; r.forEach(function (x, i) { var b = row(x, o); b.classList.toggle('on', !i); b.onmousedown = function (e) { e.preventDefault(); }; b.onclick = function () { o.onpick(x); }; list.appendChild(b); }); if (!r.length && o.none) list.appendChild(el('p', 'pm-empty', o.none())); }
    function key(e) {
      if (e.key === 'Escape' && o.onclose && !list.hidden) { e.preventDefault(); e.stopPropagation(); o.onclose(); return true; }
      if (list.hidden || !cur.length) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var L = list.children; L[sel].classList.remove('on'); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; L[sel].classList.add('on'); L[sel].scrollIntoView({ block: 'nearest' }); return true; }
      if (e.key === 'Enter') { e.preventDefault(); o.onpick(cur[sel]); return true; }
      return false;
    }
    return { draw: function (q) { get(q, paint); }, key: key, shown: function () { return cur; } };
  };
  K.picker = function (o) {
    var w = el('div', 'pm-xkp'), b = btn('pm-xkb'), im = el('img'), n = el('b'), pan = el('div', 'pm-xkpan'), inp = el('input', 'pm-in'), list = el('div', 'pm-xkpl'), L = null, S;
    im.alt = ''; im.width = im.height = 22; n.dir = 'ltr'; b.appendChild(im); b.appendChild(n); b.insertAdjacentHTML('beforeend', A.ic('chev')); b.setAttribute('aria-haspopup', 'listbox'); b.title = o.title || T('symbol'); b.setAttribute('aria-label', b.title);
    pan.dir = A.RTL && A.RTL() ? 'rtl' : 'ltr'; pan.hidden = true; inp.type = 'search'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.dir = 'auto'; inp.placeholder = T('xk_find'); list.setAttribute('role', 'listbox'); pan.appendChild(inp); pan.appendChild(list); w.appendChild(b); w.appendChild(pan);
    S = K.suggest(inp, list, function (q, paint) { if (!L) { list.textContent = ''; list.appendChild(el('p', 'pm-empty', T('loading'))); return; } paint(K.find(q, L, 40)); }, { label: o.label, sub: o.sub, none: function () { return T('noMatch'); }, onpick: function (x) { close(); set(x); o.onpick(x); }, onclose: function () { close(); b.focus(); } });
    function set(x) { w.cur = x; im.src = P.logo(x); n.textContent = o.label ? o.label(x) : P.pair(x); }
    function away(e) { if (!w.contains(e.target)) close(); }
    function open() { pan.hidden = false; b.setAttribute('aria-expanded', 'true'); inp.value = ''; S.draw(''); d.addEventListener('pointerdown', away, true); o.list().then(function (l) { L = l; if (!pan.hidden) S.draw(inp.value); }, function () { L = []; S.draw(''); }); setTimeout(function () { inp.focus(); }, 20); }
    function close() { pan.hidden = true; b.setAttribute('aria-expanded', 'false'); d.removeEventListener('pointerdown', away, true); }
    b.onclick = function () { if (pan.hidden) open(); else close(); };
    inp.oninput = function () { S.draw(inp.value); }; inp.onkeydown = function (e) { S.key(e); }; list.addEventListener('keydown', S.key);
    set(o.cur); w.set = set; w.close = close; return w;
  };
  /* every market of the page, the kept lists of markets.js and perp.js */
  K.markets = function () { return P.markets().then(function (m) { return [].concat((m.usdt || []).slice(0, 30), P.metals ? P.metals() : [], m.usdt || [], m.xq || [], m.perp || [], m.fx2 || [], m.gm || [], m.dom || [], m.ir || [], m.irt || [], m.fut || [], m.bs || []).filter(function (x, i, a) { return a.indexOf(x) === i; }); }); };
  /* one row of chips of which one is on */
  K.chips = function (list, cur, act, label) {
    var g = el('div', 'pm-idt'); g.setAttribute('role', 'group'); if (label) g.setAttribute('aria-label', label);
    list.forEach(function (o) { var b = btn('pm-chip' + (o[0] === cur ? ' on' : ''), o[1], function () { if (b.classList.contains('on')) return; [].forEach.call(g.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); act(o[0]); }); b.setAttribute('aria-pressed', o[0] === cur ? 'true' : 'false'); b.setAttribute('data-v', o[0]); if (/^[\d\w.%±+\-]+$/.test(o[1])) b.dir = 'ltr'; g.appendChild(b); });
    return g;
  };
})();
