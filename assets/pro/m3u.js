/* The face of the 3D view of /market/: its menu, its sheets on a phone, and the room the picture gets. Loaded with m3d.js.
   Author: Omid Dabbaghchi Mokri
   Four questions, four places: from where do I look (view), what is a candle made of (style), what lies on it (layers), what do I do with it (tools).
   What is on now can be read without opening anything. On a laptop one bar on top with panels that open under it; on a phone a bar in reach of the
   thumb with sheets that rise from it, and at the side when the phone lies down.
   Every button here presses the button m3d.js and m3x.js already have (kept in the page, out of sight): there is one state, and the keys stay as they were. */
(function () {
  'use strict';
  var P = window.PRO; if (!P || P.m3u) return;
  var d = document, K = null, U = null;
  function T(k, a) { return K.T(k, a); }
  function phone() { return window.matchMedia && (matchMedia('(max-width:760px)').matches || matchMedia('(max-height:520px) and (pointer:coarse)').matches || matchMedia('(max-height:460px)').matches); }
  function lying() { return phone() && innerWidth > innerHeight; }

  /* ---------------------------------------------------------------- the pictures of the menu: 44 × 28, bought blue, sold coral, the reader's own up and down */
  var B = 'fill="var(--mu-buy)"', S = 'fill="var(--mu-sell)"', UP = 'fill="var(--mu-up)"', DN = 'fill="var(--mu-dn)"', L = 'stroke="currentColor" stroke-opacity=".45" stroke-width="1" fill="none"', G = 'fill="currentColor" fill-opacity=".16"';
  function r(x, y, w, h, f, o) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx=".8" ' + f + (o ? ' opacity="' + o + '"' : '') + '/>'; }
  function p(q, a) { return '<path d="' + q + '" ' + a + '/>'; }
  var PIC = {
    front: r(5, 3, 34, 22, L) + r(10, 12, 4, 8, DN) + r(17, 8, 4, 9, UP) + r(24, 6, 4, 7, UP) + r(31, 9, 4, 6, DN),
    turned: p('M6 7 38 3v19L6 25z', L) + p('M6 25l8 2 24-4', L) + p('M12 13l4-.6v7l-4 .7z', DN) + p('M19 9l4-.6v8l-4 .7z', UP) + p('M26 7l4-.6v6l-4 .7z', UP) + p('M32 9.5l3-.5v6l-3 .5z', DN),
    tape: p('M19 6h6L41 26H3z', L) + p('M22 6v20M14 26l6-20M30 26 24 6', L) + r(18, 16, 8, 9, UP) + r(20, 10, 4, 5, DN),
    profile: p('M8 3v22M8 14h30', L) + r(9, 5, 9, 3, S) + r(9, 9, 18, 3, B) + r(9, 13, 27, 3, B) + r(9, 17, 15, 3, S) + r(9, 21, 7, 3, S),
    above: p('M8 5h28l6 19H2z', L) + p('M5 14h34M22 5v19', L) + r(9, 10, 5, 8, B) + r(17, 7, 5, 11, S) + r(25, 11, 5, 7, B) + r(32, 9, 4, 9, S),
    ride: p('M3 22c8 0 9-12 17-12s8 7 14 7', L + ' stroke-dasharray="2 2"') + r(8, 14, 4, 7, DN) + r(17, 6, 4, 8, UP) + p('M33 12l8 5-8 5z', 'fill="var(--mu-acc)"'),
    whole: p('M3 24c5-9 8-3 12-6s7 2 11-3 9 1 15-4v13z', G) + p('M3 24c5-9 8-3 12-6s7 2 11-3 9 1 15-4', L) + p('M6 15c5-6 7-2 11-4s6 1 9-2 8 0 13-3', L) + p('M9 8c5-4 6-1 9-3s6 1 8-1 7 0 10-2', 'stroke="var(--mu-acc)" stroke-width="1.4" fill="none"'),
    floors: p('M8 23 30 26l8-5-22-3z', L) + p('M8 15l22 3 8-5-22-3z', L) + p('M8 7l22 3 8-5-22-3z', L) + p('M22 4v21', 'stroke="var(--mu-acc)" stroke-width="1.6"'),
    walls: r(6, 5, 32, 4, S, 0.9) + r(6, 12, 22, 4, 'fill="none" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="2 2"') + r(6, 19, 27, 4, B, 0.9) + p('M33 11l5 5m0-5-5 5', 'stroke="var(--mu-acc)" stroke-width="1.5"'),
    days: p('M3 18c5-8 8 2 12-4s5 2 7-2', 'stroke="var(--mu-acc)" stroke-width="1.6" fill="none"') + p('M3 22c5-9 8 0 12-5s5 2 7-1 8-9 19-8', L) + p('M3 14c5-6 8 4 12-3s5 3 7-2 8 6 19 9', L) + p('M22 3v22', L + ' stroke-dasharray="2 2"'),
    fan: p('M4 15c6-1 8-8 14-9s12-1 22-3M4 15c7 0 9-5 16-5s12 1 20-1', 'stroke="var(--mu-up)" stroke-width="1.4" fill="none"') + p('M4 15c5 1 8 5 13 6M4 15c6 0 10 8 17 9', 'stroke="var(--mu-dn)" stroke-width="1.4" fill="none"') + r(2.5, 13.5, 3, 3, 'fill="var(--mu-acc)"'),
    plan: r(20, 4, 18, 11, UP, 0.35) + r(20, 15, 18, 7, DN, 0.4) + p('M20 15h18', 'stroke="var(--mu-acc)" stroke-width="1.8"') + r(18, 8, 22, 2, DN) + r(6, 12, 3, 6, DN) + r(11, 10, 3, 7, UP),
    level: p('M3 17 9 12l5 4 6-9 6 8 5-6 9 5', L) + p('M3 14h38', 'stroke="var(--mu-acc)" stroke-width="1.8"') + r(7, 14, 4, 6, B) + r(7, 20, 4, 3, S) + r(20, 14, 4, 4, B) + r(20, 18, 4, 6, S) + r(33, 14, 4, 7, B) + r(33, 21, 4, 2, S),
    hours: r(4, 16, 4, 8, UP, 0.6) + r(10, 19, 4, 5, DN, 0.6) + r(16, 14, 4, 10, UP, 0.6) + r(22, 6, 4, 18, DN) + r(28, 9, 4, 15, UP) + r(34, 15, 4, 9, DN, 0.6) + p('M3 17h6v3h6v-5h6V8h6v3h6v5h6', 'stroke="var(--mu-acc)" stroke-width="1.6" fill="none"'),
    candles: p('M9 5v18M18 4v15M27 8v17M36 3v14', L) + r(7, 9, 4, 9, DN) + r(16, 7, 4, 8, UP) + r(25, 12, 4, 9, DN) + r(34, 6, 4, 8, UP),
    life: p('M4 21h10v-5h12v-4h14', 'stroke="var(--mu-up)" stroke-width="1.6" fill="none"') + r(7, 12, 4, 7, UP, 0.55) + r(15, 8, 4, 7, UP) + r(23, 5, 4, 6, UP) + r(38, 4, 3, 8, UP) + r(38, 12, 3, 4, 'fill="currentColor"', 0.4) + r(38, 16, 3, 8, DN),
    weave: p('M7 22V8h7v12h7V6h7v14h7V9', 'stroke="currentColor" stroke-opacity=".7" stroke-width="1.6" fill="none"') + r(6, 11, 9, 2, UP) + r(13, 15, 9, 2, DN) + r(20, 9, 9, 2, UP) + r(27, 16, 9, 2, DN),
    blocks: r(6, 5, 7, 4, S) + r(6, 10, 7, 4, B) + r(6, 15, 7, 4, B, 0.55) + r(16, 9, 7, 4, S, 0.55) + r(16, 14, 7, 4, S) + r(16, 19, 7, 4, B) + r(26, 4, 7, 4, B, 0.55) + r(26, 9, 7, 4, B) + r(26, 14, 7, 4, S) + r(35, 11, 5, 4, S) + r(35, 16, 5, 4, B),
    two: p('M22 3v22', L) + r(23, 5, 9, 3, B) + r(23, 10, 15, 3, B) + r(23, 15, 11, 3, B) + r(23, 20, 5, 3, B) + r(14, 5, 7, 3, S) + r(9, 10, 12, 3, S) + r(5, 15, 16, 3, S) + r(13, 20, 8, 3, S),
    net: p('M22 3v22', L) + r(23, 5, 8, 3, B) + r(11, 10, 10, 3, S) + r(23, 15, 14, 3, B) + r(16, 20, 5, 3, S),
    imb: r(8, 6, 6, 3, 'fill="currentColor"', 0.2) + r(8, 11, 6, 3, B) + r(8, 16, 6, 3, 'fill="currentColor"', 0.2) + r(19, 8, 6, 3, S) + r(19, 13, 6, 3, S) + r(19, 18, 6, 3, 'fill="currentColor"', 0.2) + r(30, 5, 6, 3, 'fill="currentColor"', 0.2) + r(30, 10, 6, 3, B) + r(30, 15, 6, 3, B) + r(30, 20, 6, 3, B)
  };
  function pic(k) { return '<svg class="mu-pic" viewBox="0 0 44 28" aria-hidden="true">' + (PIC[k] || '') + '</svg>'; }
  var IC = {
    view: '<path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3"/><path d="M12 8l4 2.2v4L12 16.5l-4-2.3v-4z"/>', style: '<path d="M6 4v16M12 3v18M18 6v14"/><rect x="4" y="8" width="4" height="7" rx="1"/><rect x="10" y="6" width="4" height="8" rx="1"/><rect x="16" y="11" width="4" height="5" rx="1"/>',
    layers: '<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>', tools: '<path d="M4 20 14 10"/><path d="m12.5 6.5 5 5L21 8l-2.6-.4L18 5z"/><path d="M5 5l5 5M3.5 7.5l4-4"/>', more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    chev: '<path d="m7 10 5 5 5-5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    ours: '<path d="M3 17 9 9l4 4 8-9"/><path d="M15 4h6v6"/>', cut: '<path d="M12 3v18"/><path d="M5 7l7-3 7 3v10l-7 4-7-4z" stroke-dasharray="3 2.4"/>', rule: '<path d="M3 15 15 3l6 6L9 21z"/><path d="m7 11 2 2M10 8l3 3M13 5l2 2"/>',
    reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>', save: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14"/><path d="M12 17.5h.01"/>',
    corr: '<path d="M4 18l5-3 6 2 5-3V6l-5 3-6-2-5 3z"/>', otab: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M10 10v9"/>', prof: '<path d="M5 4v16M5 7h6M5 11h12M5 15h8"/>', relief: '<path d="M3 18l5-8 4 5 3-4 6 7z"/>', call: '<path d="M5 5h14v9h-8l-4 4v-4H5z"/>', netf: '<path d="M7 5v14M4 8l3-3 3 3M17 19V5M14 16l3 3 3-3"/>',
    flow: '<path d="M3 19c4 0 5-9 9-9s4 4 9-6"/><path d="M3 21h18" stroke-dasharray="2 2.4"/>',
    liq: '<circle cx="7" cy="6" r="2.6"/><circle cx="15.5" cy="18.5" r="3.2"/><path d="M4 13h4l3-3 3 4 6-2"/>', strip: '<path d="M3 12h18"/><path d="M6 12V8M10 12V5M14 12V9M18 12V6M6 12v4M10 12v3M14 12v6M18 12v3"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    draws: '<path d="M4 20l3-1 9-9-2-2-9 9z"/><path d="M14 6l2-2 2 2-2 2"/>', ahead: '<path d="M3 12h9"/><path d="M12 12c4 0 5-5 9-6M12 12c4 0 5 5 9 6"/>'
  };
  function ic(k) { return '<svg class="mu-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }

  /* ---------------------------------------------------------------- the buttons that do the work */
  var ANG = ['front', 'turned', 'tape', 'profile', 'above', 'ride'], OTH = ['one', 'whole', 'floors', 'walls', 'days', 'fan', 'plan', 'level', 'hours'], STY = ['candles', 'life', 'weave', 'blocks', 'two', 'net', 'imb'], VOL = ['liq', 'prof', 'relief', 'netf', 'flow', 'call', 'strip'];
  function src(k) {
    var u = K.V().ui; if (ANG.indexOf(k) >= 0 || OTH.indexOf(k) >= 0) return u.cams.querySelector('[data-k="' + k + '"]'); if (STY.indexOf(k) >= 0 || VOL.indexOf(k) >= 0) return u.sub.querySelector('[data-k="' + k + '"]');
    if (['ours', 'corr', 'otab', 'cut', 'rule'].indexOf(k) >= 0) return K.V().el.querySelector('.m3d-xrow [data-x="' + k + '"]'); return u.tr.querySelector('[data-a="' + k + '"]');
  }
  function st(k) { var b = src(k); return { on: !!b && b.classList.contains('on'), off: !b || b.disabled || b.hidden, gone: !b || b.hidden, ti: b && b.disabled ? b.title : '', tx: b ? b.textContent.trim() : '' }; }
  /* «one»: back from the whole market, the floors, the walls or the similar days to this market's own candles (the button that opened them closes them) */
  function press(k) { if (k === 'one') { var V = K.V(); if (V.mode === 'one') return; k = V.mode === 'many' ? 'whole' : V.mode; } var b = src(k); if (b && !b.disabled) b.click(); }
  function one() { return K.V().mode === 'one'; }
  function cur() { var V = K.V(); return V.mode === 'many' ? 'whole' : V.mode !== 'one' ? V.mode : V.cam_; }
  function name(k) { return k === 'one' ? T('mu_one', { s: K.V().M ? K.V().M.coin : '' }) : ANG.indexOf(k) >= 0 || OTH.indexOf(k) >= 0 ? T('m3c_' + k) : T('m3s_' + k); }

  function mount(V) {
    if (!K) return; U = { V: V, el: V.el, open: null, ph: null }; V.el.classList.add('nu'); var lk = (K.A().look && K.A().look()) || {}; V.el.style.setProperty('--mu-up', lk.up || '#34d399'); V.el.style.setProperty('--mu-dn', lk.dn || '#ff5a4d');
    var bar = U.bar = K.h('<div class="mu-bar" role="toolbar"></div>'), end = U.end = K.h('<div class="mu-end" role="toolbar"></div>'), pop = U.pop = K.h('<div class="mu-pop" role="dialog" hidden><div class="mu-grip"></div><div class="mu-body"></div></div>'), dim = U.dim = K.h('<div class="mu-dim" hidden></div>');
    bar.setAttribute('aria-label', T('mu_menu')); [dim, bar, end, pop].forEach(function (e) { V.el.appendChild(e); });
    [bar, end].forEach(function (e) { e.addEventListener('click', function (ev) { var b = ev.target.closest('[data-p],[data-k]'); if (!b) return; ev.stopPropagation(); var q = b.getAttribute('data-p'), k = b.getAttribute('data-k'); if (q) toggle(U.open === q ? null : q, b); else { press(k); later(); } }); });
    pop.addEventListener('click', function (ev) {
      var g = ev.target.closest('[data-g],[data-lr],[data-lv]'); if (g) { ev.stopPropagation(); if (g.hasAttribute('data-g')) { var gk = g.getAttribute('data-g'); U.cfg = U.cfg === gk ? null : gk; } else if (g.hasAttribute('data-lr')) K.resetLy(g.getAttribute('data-lr') || null); else { var lv = g.getAttribute('data-lv').split('|'); K.setLy(lv[0], lv[1], /^[0-9.]+$/.test(lv[2]) ? +lv[2] : lv[2]); } U.hold = false; body(); room(); return; }
      var b = ev.target.closest('[data-k]'); if (!b) return; var k = b.getAttribute('data-k'); if (b.getAttribute('aria-disabled') === 'true') return;
      /* the switch answers the finger at once; the picture, which can take a moment on a weak machine, follows it */
      if (b.classList.contains('mu-sw')) { var o1 = !b.classList.contains('on'); b.classList.toggle('on', o1); b.setAttribute('aria-checked', String(o1)); U._p = null; U.pr = (U.pr || 0) + 1; var u0 = U; requestAnimationFrame(function () { setTimeout(function () { if (U !== u0) return; U.pr--; press(k); later(); }, 0); }); return; }
      press(k);
      /* a place to look from is one choice: the panel has done its work. Layers are several: it stays */
      if (U && (U.open === 'view' || U.open === 'more' || U.open === 'tools' && (k === 'cut' || k === 'rule') || U.open === 'style' && U.ph)) toggle(null); later();
    });
    /* a slider or a colour is followed while it moves; the panel itself is not written anew under the finger */
    var lt = 0, lq = 0; function put(e) { var q = e.getAttribute('data-l').split('|'), v = e.type === 'range' ? +e.value / 100 : e.value; K.setLy(q[0], q[1], v); }
    pop.addEventListener('input', function (ev) { var e = ev.target; if (!e.hasAttribute || !e.hasAttribute('data-l')) return; U.hold = true; if (e.type === 'range') { var o = e.parentNode.querySelector('output'); if (o) o.textContent = e.value + '%'; } else e.parentNode.style.setProperty('--c', e.value); clearTimeout(lq); var n = performance.now(), w = Math.max(70, (K.V().buildMs || 0) * 1.6); if (n - lt > w) { lt = n; put(e); } else lq = setTimeout(function () { lt = performance.now(); if (U) put(e); }, w); });
    pop.addEventListener('change', function (ev) { var e = ev.target; if (!e.hasAttribute || !e.hasAttribute('data-l')) return; clearTimeout(lq); put(e); U.hold = false; later(); });
    dim.addEventListener('click', function () { toggle(null); });
    /* a sheet is put away by pulling it down */
    /* the panel is not written anew between a press and its release: the thing pressed would be gone and the click lost */
    pop.addEventListener('pointerdown', function () { U.dn = true; }); U.free = function () { if (U && U.dn) { U.dn = false; later(); } }; ['pointerup', 'pointercancel'].forEach(function (n) { window.addEventListener(n, U.free); });
    var y0 = null; pop.addEventListener('pointerdown', function (e) { if (!U.ph || !(e.target.closest('.mu-grip') || e.target.closest('.mu-hd'))) return; y0 = e.clientY; pop.style.transition = 'none'; try { pop.setPointerCapture(e.pointerId); } catch (x) { } });
    pop.addEventListener('pointermove', function (e) { if (y0 != null) pop.style.transform = 'translateY(' + Math.max(0, e.clientY - y0) + 'px)'; });
    ['pointerup', 'pointercancel'].forEach(function (n) { pop.addEventListener(n, function (e) { if (y0 == null) return; var dy = e.clientY - y0; y0 = null; pop.style.transition = pop.style.transform = ''; if (dy > 60) toggle(null); }); });
    U.off = function (e) { if (U && U.open && !U.ph && !e.target.closest('.mu-pop,.mu-bar,.mu-end')) toggle(null); }; d.addEventListener('pointerdown', U.off, true);
    U.ob = new MutationObserver(later); [V.ui.cams, V.ui.sub, V.ui.tr, V.el.querySelector('.m3d-xrow'), V.ui.leg].forEach(function (e) { if (e) U.ob.observe(e, { attributes: true, childList: true, subtree: true, attributeFilter: ['class', 'disabled', 'hidden'] }); });
    V.ui.leg.addEventListener('click', function () { V.ui.leg.classList.toggle('open'); room(); });
    size(); paint();
  }
  var q = 0; function later() { if (!q) q = requestAnimationFrame(function () { q = 0; paint(); }); }
  function close() { if (!U) return; if (U.ob) U.ob.disconnect(); d.removeEventListener('pointerdown', U.off, true); ['pointerup', 'pointercancel'].forEach(function (n) { window.removeEventListener(n, U.free); }); var pr = d.getElementById('pro'); if (pr) pr.classList.remove('m3d-ph'); U = null; }

  function size() {
    if (!U) return; var ph = phone(), ly = lying(), was = U.ph + '|' + U.ly; U.ph = ph; U.ly = ly; U.el.classList.toggle('mu-ph', ph); U.el.classList.toggle('mu-ly', ly); var pr = d.getElementById('pro'); if (pr) pr.classList.toggle('m3d-ph', ph);
    if (was !== ph + '|' + ly) { U._b = U._e = U._p = null; if (was !== 'null|undefined') toggle(null); }
  }
  /* the free room between the bars, for the camera and the labels: pixels at the top, the right, the bottom and the left */
  function room() {
    if (!U) return null; var V = U.V, o = V.el.getBoundingClientRect(), h = function (e, m) { return e && !e.hidden && e.offsetHeight ? e.getBoundingClientRect()[m] - o[m === 'bottom' ? 'top' : m] : 0; }, t = 8, b = 8, r = 0, l = 0;
    if (U.ph) { if (U.ly) { var w = U.bar.offsetWidth + 6; if (V.el.dir === 'rtl') l = w; else r = w; } else { b = U.bar.offsetHeight + 6; } t = Math.max(34, U.ly ? 0 : V.ui.leg.offsetHeight + 12); V.el.style.setProperty('--mu-lg', t + 'px'); if (!one() && V.ui.sub.offsetHeight) t += V.ui.sub.offsetHeight + 12; }
    else { t = U.bar.offsetHeight + 16; if (!one() && V.ui.sub.offsetHeight) t += V.ui.sub.offsetHeight + 6; b = (V.ui.leg.offsetHeight || 0) + 14; }
    var mz = V.el.querySelector('.mz'), mh = mz && mz.offsetHeight ? mz.offsetHeight : 0; if (mh && !U.ph) b = Math.max(b, mh + 16);
    var rb = V.el.querySelector('.pm-repbar'); if (!V.ui.play.hidden || rb) b += Math.max(U.ph ? 54 : 46, rb ? rb.offsetHeight + 8 : 0); var mc = [].slice.call(V.el.querySelectorAll('.m3d-mcard')).filter(function (e) { return !e.hidden && e.offsetHeight; })[0]; if (mc) { if (!U.ph || U.ly) { if (V.el.dir === 'rtl') l += mc.offsetWidth + 12; else r += mc.offsetWidth + 12; } else b += mc.offsetHeight + 8; } if (mh && U.ph) { V.el.style.setProperty('--mz-b', (b + 4) + 'px'); b += mh + 8; } else if (mh) V.el.style.setProperty('--mz-b', '6px'); V.room = { t: t, r: r, b: b, l: l }; return V.room;
  }

  /* ---------------------------------------------------------------- drawing it */
  function tab(k, ico, big, small, on, badge) {
    return '<button type="button" class="mu-b' + (U.open === k ? ' op' : '') + (on ? ' on' : '') + '" data-p="' + k + '" aria-haspopup="dialog" aria-expanded="' + (U.open === k) + '">' + ico + '<span class="mu-tx"><small>' + K.esc(small) + '</small>' + (big ? '<b>' + K.esc(big) + '</b>' : '') + '</span>' + (badge ? '<em>' + K.ltr(badge) + '</em>' : '') + (U.ph ? '' : ic('chev')) + '</button>';
  }
  function act(k, tx) { var s = st(k); return '<button type="button" class="mu-t' + (s.on ? ' on' : '') + '" data-k="' + k + '" aria-pressed="' + s.on + '"' + (s.off ? ' disabled' : '') + ' title="' + K.esc(s.ti || tx) + '">' + ic(k) + '<span>' + K.esc(tx) + '</span></button>'; }
  function layersOn() { var L = one() ? VOL.filter(function (k) { return st(k).on && !st(k).off; }) : []; ['corr', 'otab', 'draws', 'ahead'].forEach(function (k) { var s = st(k); if (s.on && !s.gone) L.push(k); }); return L.length; }
  function paint() {
    if (!U || !K.V() || K.V() !== U.V) return; var c = cur(), sty = K.C().style, n = layersOn(), O = one(), s, e;
    if (U.ph) {
      var tool = st('cut').on || st('rule').on || st('ours').on && !st('ours').off;
      s = tab('view', pic(c), name(c), T('mu_view')) + (O ? tab('style', pic(sty), name(sty), T('mu_style')) : '') + tab('layers', ic('layers'), '', T('mu_layers'), n > 0, n || '') + (O ? tab('tools', ic('tools'), '', T('mu_tools'), tool) : '') + tab('more', ic('more'), '', T('mu_more'));
      e = '<button type="button" class="mu-x" data-k="close" aria-label="' + K.esc(T('m3Close')) + '">' + ic('x') + '</button>';
    } else {
      s = tab('view', pic(c), name(c), T('mu_view')) + (O ? tab('style', pic(sty), name(sty), T('mu_style')) : '') + tab('layers', ic('layers'), '', T('mu_layers'), false, n || '');
      if (O) s += '<i class="mu-sep"></i>' + act('ours', src('ours') ? st('ours').tx : '') + act('cut', T('m3x_cut')) + act('rule', T('m3x_rule'));
      e = '<button type="button" class="mu-i" data-k="reset" title="' + K.esc(T('m3_reset')) + '" aria-label="' + K.esc(T('m3_reset')) + '">' + ic('reset') + '</button><button type="button" class="mu-i' + (U.open === 'more' ? ' op' : '') + '" data-p="more" title="' + K.esc(T('mu_more')) + '" aria-label="' + K.esc(T('mu_more')) + '">' + ic('more') + '</button><button type="button" class="mu-i" data-k="close" title="' + K.esc(T('m3Close')) + '" aria-label="' + K.esc(T('m3Close')) + '">' + ic('x') + '</button>';
    }
    if (U._b !== s) { U._b = s; fill(U.bar, s); } if (U._e !== e) { U._e = e; fill(U.end, e); }
    if (U.open) body(); var a = JSON.stringify(V0()), z = JSON.stringify(room()); if (a !== z && U.V.ext && !U.V.own && U.V.cam_ !== 'ride') { K.view(); if (!U.V.tw) K.goCam(U.V.cam_ || 'turned', true); } else if (a !== z) K.view();
  }
  /* new contents in place of old: the button that had the keyboard keeps it, so Esc, Tab and the view's own keys go on working */
  function fill(box, s) { var a = d.activeElement, q = box.contains(a) && a.getAttribute ? (a.getAttribute('data-p') ? '[data-p="' + a.getAttribute('data-p') + '"]' : a.getAttribute('data-k') ? '[data-k="' + a.getAttribute('data-k') + '"]' : '') : '', was = box.contains(a); box.innerHTML = s; if (was) { var n = q && box.querySelector(q) || U.V.cv; try { n.focus({ preventScroll: true }); } catch (x) { } } }
  function V0() { return U.V.room || null; }
  function tile(k, say) { var V = K.V(), s = k === 'one' ? {} : st(k), on = k === 'one' ? V.mode === 'one' : OTH.indexOf(k) >= 0 ? cur() === k : ANG.indexOf(k) >= 0 ? V.cam_ === k : s.on; return '<button type="button" class="mu-tile' + (on ? ' on' : '') + (say ? ' wide' : '') + '" data-k="' + k + '" aria-pressed="' + on + '"' + (s.off ? ' aria-disabled="true"' : '') + '>' + pic(k === 'one' ? 'blocks' : k) + '<span><b>' + K.esc(name(k)) + '</b>' + (s.ti ? '<small>' + K.esc(s.ti) + '</small>' : say ? '<small>' + K.esc(T('mu_d_' + k)) + '</small>' : '') + '</span></button>'; }
  function sw(k, tx, say) {
    var s = st(k); if (s.gone) return ''; var on = s.on && !s.off, nt = K.note(k), b = '<button type="button" class="mu-sw' + (on ? ' on' : '') + '" data-k="' + k + '" role="switch" aria-checked="' + on + '"' + (s.off ? ' aria-disabled="true"' : '') + '>' + ic(k) + '<span><b>' + K.esc(tx) + '</b><small' + (s.ti || nt ? ' class="wy"' : '') + '>' + K.esc(s.ti || nt || say) + '</small></span><i class="mu-tg"></i></button>';
    if (!one()) return b; if (!K.LDEF[k] || s.off) return '<div class="mu-rw">' + b + '<span class="mu-gap"></span></div>'; return '<div class="mu-rw' + (U.cfg === k ? ' op' : '') + '">' + b + gear(k, tx) + '</div>' + (U.cfg === k ? conf(k) : '');
  }
  function gear(k, tx) { return '<button type="button" class="mu-gear" data-g="' + k + '" aria-expanded="' + (U.cfg === k) + '" title="' + K.esc(T('m3y_set', { l: tx })) + '" aria-label="' + K.esc(T('m3y_set', { l: tx })) + '">' + ic('gear') + '</button>'; }
  /* the settings of one layer: only what that layer has */
  function conf(k) {
    var D = K.LDEF[k], O = K.LOPT[k] || {}, L = K.ly(k), P0 = K.V().pal, s = '', lab = function (f) { return K.esc(T('m3y_' + f + '_' + k) === 'm3y_' + f + '_' + k ? T('m3y_' + f) : T('m3y_' + f + '_' + k)); }, num = function (v) { return v ? '≥ ' + (k === 'liq' ? K.usd(v) : Math.round(v * 100) + '%') : T('m3y_all'); };
    ['sz', 'op'].forEach(function (f) { if (D[f] == null) return; var p = Math.round(L[f] * 100); s += '<label class="mu-l"><span>' + lab(f) + '</span><input type="range" min="' + (f === 'op' ? 15 : 50) + '" max="' + (f === 'op' ? 100 : 200) + '" step="5" value="' + p + '" data-l="' + k + '|' + f + '" dir="ltr"><output dir="ltr">' + p + '%</output></label>'; });
    /* a least amount that would leave the same things to see is not offered */
    var N = {}; function opts(f) { if (f !== 'min' || K.cnt(k, 0) == null) return O[f]; var was = -1; return O[f].filter(function (v) { var n = N[v] = K.cnt(k, v); if ((n === was || !n) && v !== L[f] && v) return false; was = n; return true; }); }
    function seg(f, name) { return '<div class="mu-l"><span>' + lab(f) + '</span><div class="mu-seg" role="group">' + opts(f).map(function (v) { return '<button type="button" data-lv="' + k + '|' + f + '|' + v + '" aria-pressed="' + (L[f] === v) + '"' + (L[f] === v ? ' class="on"' : '') + '>' + (f === 'pos' ? K.esc(T('m3y_p_' + k + '_' + v)) : K.ltr(K.esc(name(v))) + (f === 'min' && N[v] != null ? '<small>' + N[v] + '</small>' : '')) + '</button>'; }).join('') + '</div></div>'; }
    if (D.min != null && opts('min').length > 1) s += seg('min', num); if (D.n != null) s += seg('n', function (v) { return v === 9 ? T('m3y_all') : String(v); }); if (D.pos != null) s += seg('pos');
    if (D.a != null) { var dc = { liq: [P0.liq, P0.liq], candles: [P0.up, P0.dn], relief: [P0.acc], ahead: [P0.cone] }[k] || [P0.buy, P0.sell]; s += '<div class="mu-l"><span>' + K.esc(T('m3y_col')) + '</span><div class="mu-cl">' + ['a', 'b'].filter(function (f) { return D[f] != null; }).map(function (f, i) { var c = L[f] || hex(dc[i]); return '<label class="mu-c" style="--c:' + c + '"><input type="color" value="' + c + '" data-l="' + k + '|' + f + '"><i></i><small>' + lab(f) + '</small></label>'; }).join('') + '</div></div>'; }
    if (Object.keys(K.C().ly[k] || {}).length) s += '<button type="button" class="mu-lr" data-lr="' + k + '">' + ic('reset') + K.esc(T('m3y_reset')) + '</button>';
    return '<div class="mu-cf">' + s + '</div>';
  }
  function hex(c) { return '#' + K.col(c).getHexString(); }
  function hd(t) { return '<h4>' + K.esc(t) + '</h4>'; }
  function body() {
    if (U.hold || U.dn || U.pr) return;
    var w = U.open, s = '', O = one();
    if (w === 'view') s = hd(T('mu_angle')) + '<div class="mu-grid c3">' + ANG.map(function (k) { return tile(k); }).join('') + '</div>' + hd(T('mu_other')) + '<div class="mu-grid c2">' + OTH.map(function (k) { return tile(k, 1); }).join('') + '</div>';
    if (w === 'style') { var fk = K.C().style; s = '<div class="mu-grid c2">' + STY.map(function (k) { return tile(k, 1); }).join('') + '</div>'; fk = fk === 'candles' ? 'candles' : fk === 'life' || fk === 'weave' ? null : 'form'; if (fk) s += '<button type="button" class="mu-sw mu-go mu-fs" data-g="' + fk + '" aria-expanded="' + (U.cfg === fk) + '">' + ic('gear') + '<span><b>' + K.esc(T('m3y_setS', { l: name(K.C().style) })) + '</b></span>' + ic('chev') + '</button>' + (U.cfg === fk ? conf(fk) : ''); }
    if (w === 'layers') {
      if (O) s += hd(T('mu_gVol')) + VOL.map(function (k) { return sw(k, st(k).tx, T('mu_l_' + k)); }).join('');
      var a = ['corr', 'otab'].map(function (k) { return sw(k, st(k).tx, T('mu_l_' + k)); }).join(''); if (O && a) s += hd(st('ours').tx) + a;
      var b = ['draws', 'ahead'].map(function (k) { return sw(k, st(k).tx, T('mu_l_' + k)); }).join(''); if (b) s += hd(T('mu_gMine')) + b; if (!s) s = '<p class="mu-none">' + K.esc(T('mu_none')) + '</p>'; else if (O && Object.keys(K.C().ly || {}).length) s += '<button type="button" class="mu-lr all" data-lr="">' + ic('reset') + K.esc(T('m3y_resetAll')) + '</button>';
    }
    if (w === 'tools') s = ['ours', 'cut', 'rule'].map(function (k) { return sw(k, k === 'ours' ? st('ours').tx : T(k === 'cut' ? 'm3x_cut' : 'm3x_rule'), T('mu_l_' + k)); }).join('');
    if (w === 'more') s = ['reset', 'save', 'full', 'help'].map(function (k) { return '<button type="button" class="mu-sw mu-go" data-k="' + k + '">' + ic(k) + '<span><b>' + K.esc(T('m3_' + k)) + '</b></span></button>'; }).join('');
    if (U.ph) s = '<div class="mu-hd">' + K.esc(T('mu_' + w)) + '</div>' + s;
    if (U._p !== s) { U._p = s; var bd = U.pop.lastChild, y = bd.scrollTop; fill(bd, s); bd.scrollTop = y; }
  }
  function toggle(w, btn) {
    if (!U) return; U.hold = U.dn = false; if (U.open !== w) U.cfg = null; U.open = w; U._p = null; U.dim.hidden = !w || !U.ph; if (w) K.hideTip();
    if (!w) { if (U.pop.contains(d.activeElement)) try { U.V.cv.focus({ preventScroll: true }); } catch (x) { } U.pop.hidden = true; paint(); return; }
    body(); U.pop.hidden = false; U.pop.className = 'mu-pop w-' + w; U.pop.style.cssText = '';
    if (!U.ph && btn) { var o = U.el.getBoundingClientRect(), r = btn.getBoundingClientRect(), pw = U.pop.offsetWidth, x = U.el.dir === 'rtl' ? r.right - o.left - pw : r.left - o.left; U.pop.style.left = Math.max(8, Math.min(o.width - pw - 8, x)) + 'px'; U.pop.style.top = (r.bottom - o.top + 9) + 'px'; U.pop.style.maxHeight = (o.height - (r.bottom - o.top) - 24) + 'px'; }
    paint();
  }
  P.m3u = {
    init: function (k) { K = k; }, mount: mount, close: close, paint: later, room: room, phone: function () { return !!U && U.ph; },
    resize: function () { if (!U) return; size(); later(); }, key: function (e) { if (e.key === 'Escape' && U && U.open) { toggle(null); return true; } return false; },
    open: function (w) { toggle(w, U && U.el.querySelector('[data-p="' + w + '"]')); }
  };
})();
