/* entekhab.net — /market/: «تار و پود», the chance of up or down for the running 4-hour period. Author: Omid Dabbaghchi Mokri
   The numbers are made on a schedule by scripts/weave_dir.py; this file only reads them (data/weave_dir.json) and draws
   them on the Warp and Weft chart. Off until someone turns it on. It is a probability beside its own past record, never an
   arrow and never a signal: most of the time it has no view, and then it says so. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {}, SRC = '/data/weave_dir.json', API = 'https://api.github.com/repos/omidmokri/coinkurd/contents/data/weave_dir.json?ref=main';
  var D = null, on = false, busy = false, asked = 0, tm = 0, IX = {};
  try { on = localStorage.getItem('ek_wdir') === '1'; } catch (e) { }
  function now() { return Date.now() / 1000; }
  function cur() { return Math.floor(now() / 14400) * 14400; }
  function good(d) { return d && d.v === 1 && d.sec === 14400 && Array.isArray(d.syms) && Array.isArray(d.log) && d.log.length && d.test && d.test.coins; }
  function take(d) { if (!good(d) || D && D.T >= d.T) return; D = d; IX = {}; d.log.forEach(function (x) { IX[x[0]] = x[1]; }); redraw(); }
  function redraw() { if (!P.app) return; P.app.cells().forEach(function (c) { if (c._wv) { c._wv.paint(); c.legendLast(); } }); }
  function get(u, h) { return fetch(u, { cache: 'no-store', headers: h || {} }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  /* the site's copy first; when it is older than the running period, the newest one from the repository */
  function load() {
    if (busy || !on || D && D.T >= cur() || now() - asked < 100) return; busy = true; asked = now();
    get(SRC).then(take, function () { }).then(function () { if (!D || D.T < cur()) return get(API, { Accept: 'application/vnd.github.raw+json' }).then(take, function () { }); }).then(function () { busy = false; redraw(); });
  }
  function watch() { clearInterval(tm); tm = 0; if (on) { load(); tm = setInterval(function () { if (!document.hidden) load(); }, 120000); } }

  function coin(c) { return D ? D.syms.indexOf(c.cfg.sym) : -1; }
  function able(c) { return on && c._wv && !c.blind && !c.replay && c.tfSec() <= 14400 && 14400 % c.tfSec() === 0; }
  /* [chance of up, 0 no view / 1 view / 2 strongest] said at t for the 4 hours that start there */
  function said(c, t) { var i = coin(c), r = IX[t]; return i < 0 || !r ? null : r[i]; }
  function pc(v) { return (v * 100).toFixed(1); }

  function tri(c, x, y, r, up, full, col) { var k = up ? -1 : 1; c.beginPath(); c.moveTo(x, y + k * r); c.lineTo(x - r, y - k * r * .8); c.lineTo(x + r, y - k * r * .8); c.closePath(); c.lineWidth = 1.3; c.strokeStyle = c.fillStyle = col; if (full) c.fill(); else c.stroke(); }
  /* o: { cell, x(i), y(price), s, from, to, w, h, up, dn, ink, bg } */
  function draw(c, o) {
    var B = o.cell.disp, n = B.length, sec = o.cell.tfSec(), T = P.app.T; if (!able(o.cell) || !D || coin(o.cell) < 0 || n < 60) return;
    c.save(); c.textBaseline = 'middle'; c.font = '12px Vazirmatn,"Space Grotesk",sans-serif';
    /* what was said before each finished period: only where one bar is one period */
    if (sec === 14400 && o.s >= 4.5) for (var i = Math.max(0, o.from); i <= Math.min(n - 2, o.to); i++) { var f = said(o.cell, B[i].t); if (!f || !f[1] || B[i].c === B[i].o) continue; var u = f[0] >= .5; tri(c, o.x(i), Math.min(o.h - 8, o.y(B[i].l) + 12), Math.max(2.6, Math.min(5, o.s * .3)), u, u === B[i].c > B[i].o, o.ink); }
    var t = cur(), g = said(o.cell, t), x0 = o.x(n - 1) + o.s / 2 + 8, x1 = Math.min(o.w - 6, x0 + 118); if (g && o.to >= n - 1) room(o.cell, o.s, o.w, x1 - x0); if (!g || x1 - x0 < 58 || o.to < n - 1) { c.restore(); return; }
    /* two fields from the period's opening price; their height is twice the usual 4-hour move, not a target */
    var k = 14400 / sec, j = n - 1; while (j > 0 && B[j].t > t) j--; var p0 = B[j].t === t ? B[j].o : B[j].c, m = []; for (i = Math.max(k, n - 1 - 90 * k); i < n; i += k) m.push(Math.abs(B[i].c / B[i - k].c - 1)); m.sort(function (a, b) { return a - b; });
    var mv = 2 * (m[m.length >> 1] || .01), y0 = o.y(p0), H1 = Math.max(16, Math.min(70, y0 - o.y(p0 * (1 + mv)), y0 - 54, o.h - y0 - 40)), mx = (x0 + x1) / 2, v = g[1] > 0;
    [[1, g[0], o.up], [-1, 1 - g[0], o.dn]].forEach(function (q) {
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0 - q[0] * H1); c.lineTo(x1, y0); c.closePath(); c.fillStyle = v ? q[2] : o.ink; c.globalAlpha = v ? Math.max(.14, Math.min(.75, (q[1] - .35) * 2.2)) : .1; c.fill(); c.globalAlpha = 1;
    });
    c.textAlign = 'center'; c.direction = P.app.RTL() ? 'rtl' : 'ltr';
    [[Math.max(42, y0 - H1 - 11), T('wd_up', { p: pc(g[0]) }), g[0] >= .5], [y0 + H1 + 11, T('wd_dn', { p: pc(1 - g[0]) }), g[0] < .5], [y0 + H1 + 28, v ? T('wd_till', { t: P.app.fmtT ? hm(t + 14400) : '' }) : T('wd_none'), false]].forEach(function (q) {
      c.font = (q[2] && v ? '700 ' : '') + '12px Vazirmatn,"Space Grotesk",sans-serif'; c.lineWidth = 3; c.strokeStyle = o.bg; c.lineJoin = 'round'; c.strokeText(q[1], mx, q[0]); c.fillStyle = o.ink; c.fillText(q[1], mx, q[0]);
    });
    c.restore();
  }
  /* the fields need some room right of the last bar: made once for a coin and timeframe, then the chart is left alone */
  function room(c, s, w, has) {
    var k = c.cfg.sym + c.cfg.tf, need = Math.min(134, w * .34); if (c._wdk === k) return; c._wdk = k; if (has >= Math.min(118, need - 16)) return;
    setTimeout(function () { try { var ts = c.chart.timeScale(); if (on && ts.scrollPosition() > -1) ts.scrollToPosition(Math.ceil(need / s), false); } catch (e) { } }, 0);
  }
  function hm(t) { var z = P.app.st().tz, o = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }; if (z && z !== 'local') o.timeZone = z; try { return new Intl.DateTimeFormat('en-GB', o).format(new Date(t * 1000)); } catch (e) { return ''; } }
  function day(t) { try { return new Intl.DateTimeFormat((P.app.LANG() === 'ckb' ? 'ckb-IQ' : P.app.LANG() === 'fa' ? 'fa-IR' : P.app.LANG()) + '-u-ca-gregory-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(t * 1000)); } catch (e) { return ''; } }
  /* one line for the legend: the running period on the newest bar, what was said on an earlier 4-hour bar */
  function fact(c, bar) {
    if (!able(c)) return null; var T = P.app.T, last = c.disp[c.disp.length - 1]; if (!D) return busy ? T('loading') : null; if (coin(c) < 0) return T('wd_only');
    if (bar.t === last.t) { var g = said(c, cur()); return !g ? T('wd_late') : !g[1] ? T('wd_none') : T('wd_up', { p: pc(g[0]) }) + ' / ' + T('wd_dn', { p: pc(1 - g[0]) }); }
    if (c.tfSec() !== 14400) return null; var f = said(c, bar.t); if (!f || bar.c === bar.o) return null; if (!f[1]) return T('wd_none');
    var u = f[0] >= .5; return (u ? T('wd_up', { p: pc(f[0]) }) : T('wd_dn', { p: pc(1 - f[0]) })) + ': ' + T(u === bar.c > bar.o ? 'wd_right' : 'wd_wrong');
  }
  function info() {
    var A = P.app, T = A.T, c = A.active(), b = A.h('<div class="pm-wdi"></div>'), R = [], q;
    if (!D) R.push(T('noData')); else {
      q = D.test; R.push(T('wd_i1', { h: pc(q.hit), n: q.n.toLocaleString('en-US'), b: pc(q.base) }), T('wd_i2', { a: pc(q.y['2025']), b: pc(q.y['2026']) }));
      var k = q.coins[c.cfg.sym]; if (k) R.push(T(k[1] < .515 ? 'wd_i3w' : 'wd_i3', { s: c.cfg.sym, h: pc(k[1]), n: k[0].toLocaleString('en-US') })); else R.push(T('wd_only'));
      R.push(T('wd_i4', { p: Math.round(100 - q.share * 100) }), T('wd_i5'));
      if (D.since) R.push(D.live[0] ? T('wd_i6', { d: day(D.since), n: D.live[0], h: D.live[1] }) : T('wd_i6z', { d: day(D.since) }));
      R.push(T('wd_i7'));
    }
    R.forEach(function (s) { var p = A.h('<p class="pm-p"></p>'); p.textContent = s; b.appendChild(p); }); A.modal(T('wd_menu'), b, { nofocus: true });
  }
  P.wdir = {
    on: function () { return on; }, draw: draw, fact: fact, info: info, data: function () { return D; }, take: take,
    set: function (v) { on = !!v; if (on && P.app) P.app.cells().forEach(function (c) { c._wdk = ''; }); try { localStorage.setItem('ek_wdir', on ? '1' : '0'); } catch (e) { } asked = 0; watch(); redraw(); },
    /* the two rows under the chart types, while Warp and Weft is the chart's type */
    menu: function () { var A = P.app, T = A.T; return [{ label: T('wd_menu'), icon: 'ty_weave', on: on, hint: T(on ? 'wd_on' : 'wd_off'), act: function () { P.wdir.set(!on); if (on) wait(0); } }].concat(on ? [{ label: T('wd_info'), icon: 'ty_weave', act: info }] : []); }
  };
  function wait(n) { if (D || n > 40) info(); else setTimeout(function () { wait(n + 1); }, 200); }          /* the record is shown the moment it is turned on */
  if (on) { if (document.readyState === 'complete') watch(); else addEventListener('load', watch); }
})();
