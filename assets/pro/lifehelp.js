/* entekhab.net — /market/: the small guide of «جان روند» (Trend Life) in the corner of the chart. Author: Omid Dabbaghchi Mokri
   A button at the foot of the chart opens a small card with three pages: what the number and the marks say, how the number of the
   very candle under the pointer comes about, and how right it was and where it is weak. It is there only while this type is on the
   chart, reads nothing from any server, and remembers whether the reader left it open. The rule is life.js, the page's side lifeview.js. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, TL = window.TrendLife, V = P.LifeView; if (!TL || !V) return;
  var KEY = 'ek_lifeg', PAGES = ['lh_t1', 'lh_t2', 'lh_t3'], page = 0;
  /* said and was, in percent, full, medium and pale, at the normal reach: the owner's test of Dec 25, 2026 on 37.4 million candles of 94 markets (tests/trend_life.py on branch check-life) */
  var REC = [['lfg_r1', 90.4, 89.1, 92], ['lfg_r2', 72.4, 72.3, 72], ['lfg_r3', 57.5, 57.6, 57]];
  function kept(v) { try { if (v == null) return localStorage.getItem(KEY); localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } return null; }
  /* a small number in the digits of the language's own sentences */
  function dg(n) { var L = P.app.LANG(), z = L === 'fa' ? 0x6F0 : L === 'ckb' ? 0x660 : 0; return !z ? String(n) : String(n).replace(/\d/g, function (d) { return String.fromCharCode(z + +d); }).replace('.', '\u066b'); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function Help(view) { this.view = view; this.cell = view.cell; this.open = false; this.i = null; this.root = null; this.lang = ''; }
  Help.prototype.build = function () {
    var A = P.app, T = A.T, self = this, r = el('div', 'pm-lh'), b, s, h, x, t;
    if (this.root) this.root.remove(); this.lang = A.LANG(); this.root = r; r.dir = A.RTL() ? 'rtl' : 'ltr';
    b = this.btn = el('button', 'pm-lhb'); b.type = 'button'; b.appendChild(el('i', '', '?')); b.appendChild(el('span', '', T('lh_btn'))); b.title = T('lh_btn'); b.setAttribute('aria-label', T('lh_btn')); b.onclick = function () { self.toggle(!self.open, true); };
    s = this.box = el('section', 'pm-lhp'); s.setAttribute('aria-label', T('lh_btn')); s.hidden = true;
    h = el('div', 'pm-lhh'); this.tabs = PAGES.map(function (k, n) { t = el('button', '', T(k)); t.type = 'button'; t.onclick = function () { page = n; self.fill(); }; h.appendChild(t); return t; });
    x = el('button', 'pm-lhx'); x.type = 'button'; x.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>'; x.setAttribute('aria-label', T('close')); x.onclick = function () { self.toggle(false, true); self.btn.focus(); }; h.appendChild(x); s.appendChild(h);
    this.body = el('div', 'pm-lhc'); this.body.tabIndex = 0; this.body.onscroll = function () { self.more(); }; s.appendChild(this.body);
    s.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); x.click(); } });
    ['wheel', 'contextmenu', 'dblclick'].forEach(function (k) { r.addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });
    r.appendChild(s); r.appendChild(b); this.cell.el.appendChild(r); this.mark();
  };
  Help.prototype.mark = function () { this.box.hidden = !this.open; this.btn.hidden = this.open; this.btn.setAttribute('aria-expanded', String(this.open)); };
  Help.prototype.toggle = function (on, keep) { this.open = !!on; if (keep) kept(this.open); this.mark(); if (this.open) this.fill(); this.place(); };
  Help.prototype.more = function () { var b = this.body; if (b) this.box.classList.toggle('more', b.scrollHeight - b.clientHeight - b.scrollTop > 6); };   /* there is more below: the foot fades */
  Help.prototype.drop = function () { clearTimeout(this.wait); if (this.root) this.root.remove(); this.root = null; this.dead = true; };
  /* the foot of the price pane, above the timeframe rows and the event flags, right of a left price scale */
  Help.prototype.place = function () {
    var c = this.cell, r = this.root, A = P.app; if (this.dead || !A) return;
    if (!r || this.lang !== A.LANG()) { this.build(); r = this.root; if (this.open) this.fill(); }
    r.hidden = !!c.blind; if (c.blind) return;
    var W = c.el.clientWidth, H = c.el.clientHeight, pn = null, lw = 0, cr = c.el.getBoundingClientRect(), pr; if (!W) return;
    try { pn = c.main.getPane().getHTMLElement(); } catch (e) { } try { lw = c.chart.priceScale('left').width(); } catch (e) { }
    pr = pn ? pn.getBoundingClientRect() : { bottom: cr.bottom - 28, height: H - 28 };
    var foot = this.view.foot(), h = pr.height, room = h - foot - 34, b = Math.round(cr.bottom - pr.bottom + foot + 30), right = 64; try { right = c.chart.priceScale('right').width() + 8; } catch (e) { }
    var x = lw + 8, end = W - right, wide = 150, y1 = cr.bottom - b, y0 = y1 - 32;
    if (!this.open) this.tables().forEach(function (t) { if (t.bottom > y0 && t.top < y1 && t.left < cr.left + x + wide && t.right > cr.left + x && t.right - cr.left + 8 + wide < end) x = t.right - cr.left + 8; });   /* never over a table of an indicator: beside it */
    r.style.left = Math.round(x) + 'px'; r.style.bottom = b + 'px'; r.style.maxWidth = Math.max(120, Math.round(W - x - right)) + 'px';
    this.box.style.maxHeight = Math.round(Math.max(Math.min(200, room - 8), Math.min(430, room - 64))) + 'px';
    this.more(); r.classList.toggle('mini', W < 520); r.style.display = h < 150 || W < 240 ? 'none' : '';
    if (this.first == null) {                                    /* the first time ever, on a wide chart, it opens by itself; from then on it stays as the reader left it */
      this.first = 1; var k = kept(), mine = A.active() === c; if (mine && (k === '1' || k == null && W >= 900 && h >= 420 && !this.tables().some(function (t) { return t.bottom > y1 - 430 && t.top < y1 && t.left < cr.left + lw + 372; }))) this.toggle(true, k == null);
    }
  };
  /* where the indicators' own tables stand, from left to right */
  Help.prototype.tables = function () { return Array.prototype.filter.call(this.cell.el.querySelectorAll('table'), function (t) { return !t.querySelector('canvas') && !t.closest('.pm-lh'); }).map(function (t) { return t.getBoundingClientRect(); }).filter(function (q) { return q.width > 4 && q.height > 4; }).sort(function (p, q) { return p.left - q.left; }); };
  Help.prototype.later = function () { var s = this; if (this.wait || this.dead) return; this.wait = setTimeout(function () { s.wait = 0; s.place(); }, this.root ? 160 : 0); };

  Help.prototype.fill = function () {
    var A = P.app, T = A.T, B = this.body, L = A.look(), pal = TL.palette(L.up, L.dn, L.text, L.bg), self = this, d, i; if (!B) return;
    this.tabs.forEach(function (t, n) { t.classList.toggle('on', n === page); t.setAttribute('aria-pressed', String(n === page)); }); B.textContent = ''; this.nums = null;
    if (page === 0) {
      B.appendChild(el('p', '', T('lh_a0')));
      d = el('div', 'pm-lhs'); d.dir = 'ltr'; var g = el('div', 'bar'); var st = []; for (i = 0; i <= 20; i++) st.push(pal.full[i * 5] + ' ' + i * 5 + '%'); g.style.background = 'linear-gradient(90deg,' + st.join() + ')'; d.appendChild(g);
      [['0', 'lh_sd'], ['50', 'lh_sm'], ['100', 'lh_su']].forEach(function (q) { var u = el('span'); u.appendChild(el('b', '', q[0])); var w = el('em', '', T(q[1])); w.dir = A.RTL() ? 'rtl' : 'ltr'; u.appendChild(w); d.appendChild(u); }); B.appendChild(d);
      d = el('dl'); [['lfg_body', 'lh_p1'], ['lfg_wick', 'lh_p2'], ['lfg_spark', 'lh_p3'], ['lfg_river', 'lh_p4'], ['lfg_ruler', 'lh_p5'], ['lfg_strip', 'lh_p6']].forEach(function (q) { var u = el('div'); u.appendChild(el('dt', '', T(q[0]))); u.appendChild(el('dd', '', T(q[1]))); d.appendChild(u); }); B.appendChild(d);
      i = el('button', 'pm-lhm', T('lh_more')); i.type = 'button'; i.onclick = function () { P.lifeGuide(self.cell); }; B.appendChild(i);
    } else if (page === 1) {
      this.head = el('p', 'pm-lhk'); B.appendChild(this.head); this.list = el('ol'); B.appendChild(this.list); B.appendChild(el('p', '', T('lh_c5'))); this.sums();
    } else {
      d = document.createElement('table'); var tr = d.createTHead().insertRow(); ['lfg_rc', 'lfg_rs', 'lfg_rw'].forEach(function (k) { tr.appendChild(el('th', '', T(k))); }); var tb = d.createTBody();
      REC.forEach(function (q) { var r = tb.insertRow(), a = r.insertCell(), x = el('i'), y = el('i'); x.style.background = pal.full[q[3]]; y.style.background = pal.full[100 - q[3]]; a.appendChild(x); a.appendChild(y); a.appendChild(el('span', '', T(q[0]))); [q[1], q[2]].forEach(function (n) { r.insertCell().appendChild(el('bdi', '', n.toFixed(1) + '%')); }); });
      B.appendChild(d); B.appendChild(el('p', 'pm-lhk', T('lh_d0'))); d = el('ul'); ['lh_d1', 'lh_d2', 'lh_d3', 'lh_d4'].forEach(function (k, n) { d.appendChild(el('li', n ? '' : 'on', T(k))); }); B.appendChild(d);
    }
    B.scrollTop = 0; this.more();
  };
  /* the sum of one candle, step by step, with its own numbers: the one under the pointer, or the newest */
  Help.prototype.sums = function () {
    if (!this.open || page !== 1 || !this.list) return; var c = this.cell, M = this.view.model, A = P.app, T = A.T, i, q, self = this; if (!M || !M.length) return;
    i = this.i != null && this.i < M.length ? this.i : M.length - 1; q = M.at(i); var S = M.main.T[i], sig = !q || !q.ok ? 'x' : [q.bar.t, q.p, q.top, q.low].join(); if (sig === this.nums) return; this.nums = sig;
    this.head.textContent = !q || !q.ok ? T('lf_wait') : T(this.i != null && i < M.length - 1 ? 'lh_ch' : 'lh_cl'); this.list.textContent = ''; if (!q || !q.ok) return;
    var up = q.d > 0, pc = function (x) { return (x * 100).toFixed(2) + '%'; };
    [[T('lh_c1'), pc(S / M.size)], [T('lh_c2', { k: dg(M.size) }), pc(S)], [T(up ? 'lh_c3u' : 'lh_c3d'), c.fmt(q.ex)], [T('lh_c3e'), c.fmt(q.end)], [T('lh_c4', { c: c.fmt(q.bar.c) }), String(Math.round(q.p * 100))]].forEach(function (x, n) {
      var l = el('li'), b = el('bdi', '', x[1]); l.appendChild(el('span', '', x[0])); l.appendChild(b); if (n === 4) l.className = 'on'; self.list.appendChild(l);
    });
  };

  var line = V.prototype.line, draw = V.prototype.draw, off = V.prototype.off;
  V.prototype.draw = function (t, pc) { draw.call(this, t, pc); if (!this.dead) { if (!this.help) this.help = new Help(this); this.help.later(); } };
  V.prototype.line = function (bar) { var o = line.call(this, bar), H = this.help, D = this.cell.disp; if (H && H.open && page === 1) { H.i = bar && D.length && bar.t !== D[D.length - 1].t ? this.find(D, bar.t) : null; if (H.i < 0) H.i = null; H.sums(); } return o; };
  V.prototype.off = function () { if (this.help) this.help.drop(); this.help = null; off.call(this); };
})();
