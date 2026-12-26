/* entekhab.net — /market/: more tools (the "Tools" button of the top bar).
     Market cap            every coin of the site's market map (data/mm.json) as a tile: size by market value or
                           volume, colour by the change over the chosen period. The coin under the pointer is framed and
                           named in a box beside it. A tile opens that coin's chart (on a touch screen the second tap).
   Nothing is predicted and nothing is filled in: a figure that cannot be read says so. The maths is in P.xcalc (pure;
   tests/test_pro_xtools.js). The derivatives desk is in deriv.js, the ratio chart in ratio.js, the seasonality in season.js.
   Author: Omid Dabbaghchi Mokri */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, d = document;
  var X = P.xcalc = P.xcalc || {};

  /* ================================================================ maths (pure) */
  /* squarified treemap: items [{v}] (v > 0, largest first) into the rectangle; returns [{x, y, w, h, i}] */
  X.treemap = function (items, W, H) {
    var out = [], total = 0, i;
    for (i = 0; i < items.length; i++) total += items[i].v;
    if (!(total > 0) || !(W > 0) || !(H > 0)) return out;
    var k = W * H / total, x = 0, y = 0, w = W, h = H, row = [], rs = 0;
    function worst(r, s, side) { var mx = 0, mn = Infinity; r.forEach(function (a) { if (a > mx) mx = a; if (a < mn) mn = a; }); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); }
    function flush() {
      var side = Math.min(w, h), th = rs / side, off = 0;
      row.forEach(function (q) {
        var len = q.a / th;
        if (w >= h) out.push({ x: x, y: y + off, w: th, h: len, i: q.i }); else out.push({ x: x + off, y: y, w: len, h: th, i: q.i });
        off += len;
      });
      if (w >= h) { x += th; w -= th; } else { y += th; h -= th; }
      row = []; rs = 0;
    }
    for (i = 0; i < items.length; i++) {
      var a = items[i].v * k, side = Math.min(w, h), areas = row.map(function (q) { return q.a; });
      if (row.length && worst(areas.concat(a), rs + a, side) > worst(areas, rs, side)) flush();
      row.push({ a: a, i: i }); rs += a;
    }
    if (row.length) flush();
    return out;
  };

  if (!P.inst || !P.feed) return;                                        /* the tests load the maths alone */
  /* this file loads before app.js, so that a saved ratio chart is a known symbol when the workspace starts; the
     dialogs take the app's helpers the first time one of them opens */
  var A, T, h, $, $$;
  function boot() { if (A) return true; A = P.app; if (!A) return false; T = A.T; h = A.h; $ = A.$; $$ = A.$$; return true; }
  function lang() { return A.LANG ? A.LANG() : 'fa'; }
  function sgn(v, dp) { return (v >= 0 ? '+' : '') + v.toFixed(dp == null ? 2 : dp) + '%'; }
  function iso(t, time) { try { var x = new Date(t * 1000).toISOString(); return time ? x.slice(5, 16).replace('T', ' ') : x.slice(0, 10); } catch (e) { return ''; } }
  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  /* ================================================================ 2. market cap (the coins as tiles) */
  var SEC = ['btc', 'l1', 'l2', 'defi', 'ai', 'meme', 'rwa', 'exch', 'infra', 'game', 'privacy', 'stable', 'other'], HS = { tf: 5, size: 'mc', sec: 'all', stable: 0 };
  function heatColor(v, span) {
    var a = Math.max(-1, Math.min(1, v / span)), k = Math.abs(a);
    var c = a >= 0 ? [22, 163, 74] : [220, 38, 38], b = [38, 38, 42];
    return 'rgb(' + c.map(function (x, i) { return Math.round(b[i] + (x - b[i]) * (0.25 + 0.75 * k)); }).join(',') + ')';
  }
  function heat() {
    var box = h('<div class="pm-xh"><div class="pm-xhb"><div class="pm-idt" data-g="tf"></div><div class="pm-idt" data-g="size"></div><select class="pm-in" data-g="sec"></select><label class="pm-sc"><input type="checkbox" data-g="st"> <span></span></label></div><div class="pm-xhm" role="list"></div><div class="pm-xht" hidden></div><p class="pm-note"></p></div>');
    var map = $('.pm-xhm', box), tip = $('.pm-xht', box), note = $('.pm-note', box), J = null, ro = null, R = [], cur = -1, ptr = '', mx = 0, my = 0, raf = 0;
    var frame = el('i', 'pm-xhf'), pop = el('div', 'pm-xhp'); pop.style.visibility = 'hidden'; pop.setAttribute('aria-hidden', 'true'); pop.dir = A.RTL() ? 'rtl' : 'ltr';
    $('label span', box).textContent = T('xt_hStable'); $('[data-g=st]', box).checked = !!HS.stable;
    var m = A.modal(T('xt_heat'), box, { wide: 1, nofocus: true, onclose: function () { if (ro) ro.disconnect(); if (raf) cancelAnimationFrame(raf); } });
    $('.pm-mbox', m).classList.add('pm-xwide'); m.classList.add('pm-xhw'); m.appendChild(pop);
    var sel = $('[data-g=sec]', box); [['all', T('cat_all')]].concat(SEC.map(function (s) { return [s, T('xt_sec_' + s)]; })).forEach(function (o) { var op = new Option(o[1], o[0]); if (o[0] === HS.sec) op.selected = true; sel.appendChild(op); });
    sel.onchange = function () { HS.sec = sel.value; draw(); };
    $('[data-g=st]', box).onchange = function () { HS.stable = this.checked ? 1 : 0; draw(); };
    [['mc', 'xt_hCap'], ['v', 'xt_hVol']].forEach(function (o) { var b = el('button', 'pm-chip' + (HS.size === o[0] ? ' on' : ''), T(o[1])); b.type = 'button'; b.onclick = function () { HS.size = o[0]; $$('.pm-chip', $('[data-g=size]', box)).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; $('[data-g=size]', box).appendChild(b); });
    function chips() {
      var g = $('[data-g=tf]', box); g.textContent = '';
      (J.tf || []).forEach(function (tf, i) { var b = el('button', 'pm-chip' + (HS.tf === i ? ' on' : ''), String(tf)); b.type = 'button'; b.dir = 'ltr'; b.onclick = function () { HS.tf = i; chips(); draw(); }; g.appendChild(b); });
    }
    function draw() {
      if (!J) return;
      var W = map.clientWidth, H = map.clientHeight; map.textContent = ''; tip.hidden = true; R = []; off();
      var rows = (J.c || []).filter(function (c) { return c && typeof c.s === 'string' && /^[A-Za-z0-9.$_-]{1,14}$/.test(c.s) && typeof c[HS.size] === 'number' && c[HS.size] > 0 && Array.isArray(c.ch) && typeof c.ch[HS.tf] === 'number' && isFinite(c.ch[HS.tf]) && (HS.sec === 'all' ? (HS.stable || c.sec !== 'stable') : c.sec === HS.sec); });
      rows.sort(function (a, b) { return b[HS.size] - a[HS.size]; });
      if (!rows.length) { map.appendChild(el('div', 'pm-enote', T('noMatch'))); return; }
      var abs = rows.map(function (c) { return Math.abs(c.ch[HS.tf]); }).sort(function (a, b) { return a - b; }), span = Math.max(1, abs[Math.floor(abs.length * 0.9)] || 1);
      X.treemap(rows.map(function (c) { return { v: c[HS.size] }; }), W, H).forEach(function (r, k) {
        var c = rows[r.i], v = c.ch[HS.tf], t = el('button', 'pm-xt'); t.type = 'button'; t.setAttribute('role', 'listitem');
        t.style.cssText = 'left:' + r.x.toFixed(1) + 'px;top:' + r.y.toFixed(1) + 'px;width:' + Math.max(0, r.w - 1).toFixed(1) + 'px;height:' + Math.max(0, r.h - 1).toFixed(1) + 'px;background:' + heatColor(v, span);
        var big = Math.min(r.w, r.h * 1.6);
        if (r.w > 34 && r.h > 18) { var s = el('b', null, c.s.toUpperCase()); s.style.fontSize = Math.max(9, Math.min(26, big / 4.2)).toFixed(1) + 'px'; t.appendChild(s); }
        if (r.w > 44 && r.h > 34) { var p = el('span', null, sgn(v)); p.style.fontSize = Math.max(9, Math.min(15, big / 7)).toFixed(1) + 'px'; t.appendChild(p); }
        t.setAttribute('aria-label', c.s.toUpperCase() + ' ' + sgn(v));
        var S = c.s.toUpperCase();
        t._k = k; R.push({ c: c, v: v, r: r, t: t, W: W, H: H, open: !!(c.bn && /^[A-Z0-9]{1,12}$/.test(S) && (!P.hasLogo || P.hasLogo(S))) });
        map.appendChild(t);
      });
      map.appendChild(frame);
      note.textContent = T('xt_hNote', { n: rows.length, t: J.t && isFinite(Date.parse(J.t)) ? '\u2066' + iso(Date.parse(J.t) / 1000, 1) + ' UTC\u2069' : '—' });
    }
    /* the coin under the pointer: a frame on its tile, a box beside the pointer, and the line under the map. A number and
       its unit are one left-to-right piece (bdi), so they stay whole inside a right-to-left sentence */
    function num(txt, cls) { var b = el('bdi', cls, txt); b.dir = 'ltr'; return b; }
    function money(v) { return v > 0 ? '$' + P.fmtV(+v) : '—'; }
    function price(c) { return c.p > 0 ? '$' + P.fmt(+c.p, P.prec(+c.p)) : '—'; }
    /* the line and the box are made once and only their words change afterwards: a slow laptop has little to do at each move */
    function say(n, txt) { if (n.textContent !== txt) { if (n.firstChild) n.firstChild.data = txt; else n.textContent = txt; } }
    function tone(n, v) { var k = v >= 0 ? 'up' : 'dn'; if (n.className !== k) n.className = k; }
    var LN = {}, BX = {};
    (function () {
      var q, hd = el('div', 'pm-xhp1'), ch = el('div', 'pm-xhp2'), dl = el('dl');
      tip.appendChild(el('b')).appendChild(LN.n = num('')); tip.appendChild(LN.ch = num('')); tip.appendChild(LN.p = num(''));
      [['mc', 'xt_hCap'], ['v', 'xt_hVol']].forEach(function (o) { q = el('span', null, T(o[1]) + ' '); q.appendChild(LN[o[0]] = num('')); tip.appendChild(q); });
      tip.appendChild(LN.sec = el('span'));
      hd.appendChild(BX.s = num('', 'pm-xhps')); hd.appendChild(BX.n = num('', 'pm-xhpn')); ch.appendChild(BX.ch = num('')); ch.appendChild(BX.tf = num('', 'pm-xhpt'));
      [['p', 'value'], ['mc', 'xt_hCap'], ['v', 'xt_hVol']].forEach(function (o) { dl.appendChild(el('dt', null, T(o[1]))); dl.appendChild(el('dd')).appendChild(BX[o[0]] = num('')); });
      BX.go = el('small', null, T('xt_rGo') + ' ›'); [hd, ch, dl, BX.go].forEach(function (n) { pop.appendChild(n); });
    })();
    function off() { cur = -1; pop.style.visibility = 'hidden'; frame.style.visibility = 'hidden'; }
    function pick(k) {
      if (k === cur) return; var q = R[k]; if (!q) { off(); return; } cur = k;
      var c = q.c, S = c.s.toUpperCase(), name = c.n ? String(c.n).slice(0, 60) : '', p = price(c), mc = money(c.mc), vol = money(c.v), ch = sgn(q.v);
      if (tip.hidden) tip.hidden = false;
      say(LN.n, (name ? name + ' · ' : '') + S); say(LN.ch, ch); tone(LN.ch, q.v); say(LN.p, p); say(LN.mc, mc); say(LN.v, vol); say(LN.sec, SEC.indexOf(c.sec) >= 0 ? T('xt_sec_' + c.sec) : '');
      say(BX.s, S); say(BX.n, name.toUpperCase() !== S ? name : ''); say(BX.ch, ch); tone(BX.ch, q.v); say(BX.tf, String((J.tf || [])[HS.tf] || '')); say(BX.p, p); say(BX.mc, mc); say(BX.v, vol);
      var g = ptr === 'touch' && q.open ? '' : 'none'; if (BX.go.style.display !== g) BX.go.style.display = g;
      /* the frame stays whole on the smallest tile and at the edge of the map */
      var x = Math.max(0, q.r.x - 3), y = Math.max(0, q.r.y - 3), z = frame.style;
      z.visibility = 'visible'; z.left = x + 'px'; z.top = y + 'px'; z.width = Math.min(q.W, q.r.x + q.r.w + 2) - x + 'px'; z.height = Math.min(q.H, q.r.y + q.r.h + 2) - y + 'px';
      pop.style.visibility = 'visible'; pop._w = pop.offsetWidth; pop._h = pop.offsetHeight;
    }
    function place() {                                                   /* beside the pointer, always inside the window */
      raf = 0; if (cur < 0) return;
      var o = m.getBoundingClientRect(), w = $('.pm-mbox', m).getBoundingClientRect(), g = ptr === 'touch' ? 22 : 16, x = mx + g, y = my + g;
      if (x + pop._w > w.right - 8) x = mx - g - pop._w;
      if (ptr === 'touch') { x = mx - pop._w / 2; y = my - g - pop._h; if (y < w.top + 8) y = my + g; } else if (y + pop._h > w.bottom - 8) y = my - g - pop._h;
      x = Math.max(w.left + 8, Math.min(w.right - 8 - pop._w, x)); y = Math.max(w.top + 8, Math.min(w.bottom - 8 - pop._h, y));
      pop.style.transform = 'translate3d(' + Math.round(x - o.left) + 'px,' + Math.round(y - o.top) + 'px,0)';
    }
    function tile(e) { var t = e.target.closest ? e.target.closest('.pm-xt') : null; return t && map.contains(t) ? t : null; }
    function bare(e) { return e.target === map || e.target === box || e.target === box.parentNode; }
    function nearest(e) {                                                 /* a finger between two tiles, or just beside the map */
      var o = map.getBoundingClientRect(), x = e.clientX - o.left, y = e.clientY - o.top, best = null, far = 12;
      R.forEach(function (q) { var a = Math.hypot(Math.max(q.r.x - x, 0, x - q.r.x - q.r.w), Math.max(q.r.y - y, 0, y - q.r.y - q.r.h)); if (a < far) { far = a; best = q.t; } });
      return best;
    }
    function go(k) { var q = R[k]; if (q && q.open) { A.closeModal(); A.applySym(q.c.s.toUpperCase()); } }
    function over(e) { if (e.pointerType === 'touch') return; ptr = 'mouse'; mx = e.clientX; my = e.clientY; var t = tile(e); if (t) pick(t._k); if (!raf) raf = requestAnimationFrame(place); }
    map.addEventListener('pointermove', over); map.addEventListener('pointerover', over);
    map.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') off(); });
    m.addEventListener('pointerdown', function (e) { ptr = e.pointerType === 'touch' ? 'touch' : 'mouse'; if (ptr === 'touch' && !bare(e) && !map.contains(e.target)) off(); }, true);
    m.addEventListener('keydown', function () { ptr = 'key'; }, true);
    m.addEventListener('scroll', function () { if (ptr === 'touch') off(); }, true);
    map.addEventListener('focusin', function (e) {
      var t = tile(e); if (!t || ptr === 'mouse' || ptr === 'touch') return;
      var b = t.getBoundingClientRect(); mx = b.left + b.width / 2; my = b.top + b.height / 2; pick(t._k); place();
    });
    map.addEventListener('focusout', function () { if (ptr === 'key') off(); });
    m.addEventListener('click', function (e) {
      var t = tile(e) || (ptr === 'touch' && bare(e) ? nearest(e) : null); if (!t) { if (ptr === 'touch') off(); return; }
      if (ptr === 'touch' && cur !== t._k) { mx = e.clientX; my = e.clientY; pick(t._k); place(); return; }      /* the first tap names the coin, the second opens its chart */
      go(t._k);
    });
    map.appendChild(el('div', 'pm-enote', T('loading')));
    P.getJSON('/data/mm.json?v=' + Math.floor(Date.now() / 3e5), 20000).then(function (j) {
      if (!j || !Array.isArray(j.c)) throw new Error('bad'); J = j; if (!(HS.tf < (j.tf || []).length)) HS.tf = Math.max(0, (j.tf || []).indexOf('1d'));
      chips(); draw();
      if (window.ResizeObserver) { ro = new ResizeObserver(function () { clearTimeout(ro.t); ro.t = setTimeout(draw, 120); }); ro.observe(map); }
    }, function () { map.textContent = ''; map.appendChild(el('div', 'pm-enote', T('xt_hDown'))); });
  }

  /* ================================================================ the door */
  function door(f) { return function () { if (boot()) f(); }; }
  P.xtools = P.xtools || {}; P.xtools.heat = door(heat);
  function tool(k) { return function () { if (P.xtools[k]) P.xtools[k](); }; }              /* each lives in a file of its own: deriv.js, ratio.js, season.js */
  /* how many notes the visitor has on the symbol in front, beside the name of the notes tool (assets/pad/pad-app.js keeps them; never during a blind test) */
  function padCount() {
    var c = A.active(), n = 0, i, y, I; if (!c || c.blind || !c.cfg) return ''; y = String(c.cfg.sym || ''); I = P.inst ? P.inst(y) : null; if (I && I.kind === 'usdt' && I.coin) y = I.coin;
    for (i = 0; i < 16; i++) try { (JSON.parse(localStorage.getItem('ek_pad_' + i)) || []).forEach(function (r) { if (r && r.k === 'n' && r.y === y && !r.z) n++; }); } catch (e) { }
    return n ? ' (' + A.loc(n) + ')' : '';
  }
  P.xtMenu = function (anchor) {
    if (!boot()) return;
    /* owner 2026-12-14: backtest, portfolio and screener moved here from the top bar; the script editor and alerts too */
    var press = function (id) { return function () { var b = d.getElementById(id); if (b) setTimeout(function () { b.click(); }, 0); }; };
    A.menu(anchor, [{ label: T('testerShort'), icon: 'bt', act: press('pm-bt') }, { label: T('pfShort'), icon: 'wallet', act: press('pm-pf') }, { label: T('screenerBtn'), icon: 'scan', act: press('pm-scr') },
      { label: T('scriptShort'), icon: 'code', act: press('pm-code') }, { label: T('alert'), icon: 'bell', act: press('pm-alert') }, { sep: 1 },
      { label: T('xt_deriv'), icon: 'deriv', act: tool('deriv') }, { label: T('xt_heat'), icon: 'grid', act: heat }, { label: T('xt_ratio'), icon: 'ratio', act: tool('ratio') }, { label: T('xt_season'), icon: 'cal', act: tool('season') },
      /* owner 2026-12-13: the timeframe matrix and the risk centre live in Tools */
      { sep: 1 }, { label: T('mtfTitle'), icon: 'matrix', act: function () { if (P.mtf) P.mtf(); } }, { label: T('rcTitle'), icon: 'shield', act: function () { if (P.riskCentre) P.riskCentre(); } },
      /* owner 2026-12-14: the keyboard shortcuts, each one changeable (keys.js) */
      { sep: 1 }, { label: T('kbMenu'), icon: 'keyb', act: function () { if (P.keysDialog) P.keysDialog(); } }].concat(
        [{ label: (({ fa: 'دفترچه و تخته', ckb: 'دەفتەر و تەختە', ar: 'المفكرة واللوح' })[A.LANG()] || 'Notes and whiteboard') + padCount(), icon: 'pen', act: function () { if (window.ekPad) window.ekPad.open({ key: 1 }); } }], P.lvMenu ? P.lvMenu() : []));
  };
})();
