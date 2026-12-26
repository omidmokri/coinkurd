/* entekhab.net — /market/ on phones and in the Entekhab apps (Android, Windows: the apps show this same page).
   The chart takes the whole screen, as in a trading app: the site's header, tab bar, footer and help button step away
   (mshell.css). Nothing of the workspace is lost:
     · the small logo at the start of the toolbar, or a swipe down on the toolbar, brings back the site's header;
       a swipe up on the bottom bar brings back the tab bar. They step away again on their own, or at a tap on the chart;
     · the toolbar keeps coin · timeframe · chart type · indicators · ODM · alert · undo, and ⋯ opens every other tool
       of the desktop toolbar as a grid (each one is the very same button, so nothing is built twice);
     · every dialog (ODM, alerts, indicators …) and every menu is a sheet from the bottom: the chart above it shrinks to
       the space left and stays live (pan, zoom, crosshair), and the sheet's grip drags it taller, shorter or away.
   It is on for screens up to 899 px wide and for phones turned sideways, never on a desktop.
   ?mshell=0 turns it off in this browser (kept), ?mshell=1 on again. */
(function () {
  'use strict';
  var PREVIEW = false;
  var d = document, de = d.documentElement, P = window.PRO = window.PRO || {};
  var on = !PREVIEW;
  try {
    var q = /[?&]mshell=([01])(?:&|$)/.exec(location.search);
    if (q) localStorage.setItem('ek_mshell', q[1]);
    var k = localStorage.getItem('ek_mshell'); on = PREVIEW ? k === '1' : k !== '0';
  } catch (e) { }
  if (!on || !window.matchMedia) return;

  var MQ = matchMedia('(max-width:899px), (max-height:520px) and (pointer:coarse)'), LAND = matchMedia('(orientation:landscape) and (max-height:520px)');
  var A = function () { return P.app || null; };
  var T = function (k, o) { var a = A(); return a ? a.T(k, o) : k; };
  var root = null, hideT = 0, active = false;

  /* ---------------------------------------------------------------- on / off with the screen size */
  function apply() {
    var want = MQ.matches;
    if (want === active) { de.classList.toggle('pm-land', active && LAND.matches); return; }
    active = want;
    de.classList.toggle('pm-mob', want); de.classList.toggle('pm-land', want && LAND.matches);
    if (!want) { show(null); unsheet(); }
    dress();
    setTimeout(function () { try { dispatchEvent(new Event('resize')); } catch (e) { } }, 30);
  }
  if (MQ.addEventListener) { MQ.addEventListener('change', apply); LAND.addEventListener('change', apply); } else { MQ.addListener(apply); LAND.addListener(apply); }

  /* ---------------------------------------------------------------- the site's header and tab bar, on call */
  function busy() { var m = d.getElementById('ekm'), s = d.getElementById('eks'); return !!(m && m.classList.contains('open')) || !!(s && s.offsetParent); }
  function show(which) {
    clearTimeout(hideT);
    de.classList.toggle('pm-mshow-h', which === 'h' || which === 'both');
    de.classList.toggle('pm-mshow-b', which === 'b' || which === 'both');
    if (which) arm();
  }
  function arm() { clearTimeout(hideT); hideT = setTimeout(function () { if (busy()) { arm(); return; } show(null); }, 6000); }
  function shown() { return de.classList.contains('pm-mshow-h') || de.classList.contains('pm-mshow-b'); }
  ['ekh', 'ekb'].forEach(function (id) {
    var el = d.getElementById(id); if (!el) return;
    el.addEventListener('pointerdown', function () { if (shown()) arm(); }, true);
    swipe(el, function (dy) { if (id === 'ekh' && dy < -30) show(null); if (id === 'ekb' && dy > 30) show(null); });
  });
  d.addEventListener('pointerdown', function (e) {
    if (!active || !shown()) return;
    if (e.target.closest && e.target.closest('#ekh,#ekb,#ekm,#eks,#ekq,.pm-mlogo')) return;
    show(null);
  }, true);

  /* a vertical swipe on an element (it scrolls sideways itself, so only clear vertical moves count) */
  function swipe(el, cb) {
    var y0 = null, x0 = 0;
    el.addEventListener('touchstart', function (e) { if (e.touches.length !== 1) { y0 = null; return; } y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (y0 == null || !active) return; var t = e.changedTouches[0], dy = t.clientY - y0, dx = t.clientX - x0; y0 = null;
      if (Math.abs(dy) > 34 && Math.abs(dy) > 1.6 * Math.abs(dx)) cb(dy);
    }, { passive: true });
  }

  /* ---------------------------------------------------------------- the toolbar: logo first, ⋯ last */
  function svg(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var IC = {
    tool: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    tabs: '<rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 17.5h.01M12 17.5h.01M17 17.5h.01M12 3v8M8.5 7.5 12 11l3.5-3.5"/>'
  };
  function dress() {
    root = d.getElementById('pro'); if (!root) return;
    var top = root.querySelector('.pm-top'), bot = root.querySelector('.pm-bot'); if (!top) return;
    if (!active) return;
    if (!top.querySelector('.pm-mlogo')) {
      var lg = d.createElement('button'); lg.type = 'button'; lg.className = 'pm-mlogo';
      lg.setAttribute('aria-label', T('mshSite')); lg.title = T('mshSite');
      lg.innerHTML = '<img src="/assets/logo-h.webp" alt="" width="64" height="40">';
      lg.onclick = function () { if (shown()) show(null); else show('both'); };
      top.insertBefore(lg, top.firstChild);
      var mo = d.createElement('button'); mo.type = 'button'; mo.className = 'pm-ib pm-mmore';
      mo.setAttribute('aria-label', T('mshMore')); mo.title = T('mshMore'); mo.innerHTML = svg(IC.more);
      mo.onclick = tools; top.appendChild(mo);
      swipe(top, function (dy) { if (dy > 0) show('h'); });
      if (bot) swipe(bot, function (dy) { if (dy < 0) show('b'); });
    }
  }

  /* ⋯: every tool the phone toolbar leaves out, as the same buttons (a tap on a tile presses the real button) */
  var GROUPS = [
    ['mshTrade', ['pm-rep', 'pm-bt', 'pm-pf']],
    ['mshAnalyse', ['pm-scr', 'pm-xt', 'pm-code', 'pm-tpl', 'pm-data']],
    ['mshChart', ['pm-lay', 'pm-ex', 'pm-redo', 'pm-shot', 'pm-fs', 'pm-set', 'pm-go', 'pm-pen']],
    ['mshMine', ['pm-sidebtn', 'pm-ws', 'pm-lang', 'pm-cur']]
  ];
  function tile(label, icon, act) {
    var b = d.createElement('button'); b.type = 'button'; b.className = 'pm-mgi';
    b.innerHTML = '<i class="pm-mgic"></i><span></span>';
    var ic = b.querySelector('.pm-mgic'); if (typeof icon === 'string') ic.innerHTML = icon; else if (icon) ic.appendChild(icon);
    b.querySelector('span').textContent = label; b.onclick = act; return b;
  }
  function tools() {
    var a = A(); if (!a) return;
    var box = d.createElement('div'); box.className = 'pm-mgrid';
    GROUPS.forEach(function (g) {
      var head = d.createElement('div'); head.className = 'pm-mgh'; head.textContent = T(g[0]); var n = 0;
      box.appendChild(head);
      g[1].forEach(function (id) {
        var el = d.getElementById(id); if (!el || el.hidden) return;
        var label = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim();
        if (id === 'pm-ws') label = T('mshWs') + ' · ' + (el.textContent || '').trim();
        if (id === 'pm-sidebtn') label = T('mshWatch');
        if (!label) return;
        var im = el.querySelector('img'), sv = el.querySelector('svg'), icon = im ? im.cloneNode(true) : sv ? sv.cloneNode(true) : svg(IC.tool);
        box.appendChild(tile(label, icon, function () { a.closeModal(); setTimeout(function () { el.click(); }, 0); })); n++;
      });
      if (!n) head.remove();
    });
    var hs = d.createElement('div'); hs.className = 'pm-mgh'; hs.textContent = T('mshSiteHead'); box.appendChild(hs);
    box.appendChild(tile(T('mshSite'), svg(IC.menu), function () { a.closeModal(); show('h'); }));
    box.appendChild(tile(T('mshTabs'), svg(IC.tabs), function () { a.closeModal(); show('b'); }));
    box.appendChild(tile(T('mshHome'), svg(IC.home), function () { location.href = '/'; }));
    var tip = d.createElement('p'); tip.className = 'pm-mtip'; tip.textContent = T('mshTip');
    var wrap = d.createElement('div'); wrap.appendChild(box); wrap.appendChild(tip);
    var m = a.modal(T('mshMore'), wrap, { nofocus: true }); if (m) m.setAttribute('data-msh', 'tools');
  }

  /* ---------------------------------------------------------------- sheets */
  var SNAP = [0.36, 0.58, 0.92], KEY = 'ek_pro_msh';
  function kept() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function keep(kind, f) { var o = kept(); o[kind] = Math.round(f * 100) / 100; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } }
  function kindOf(m) {
    if (m.getAttribute('data-msh')) return m.getAttribute('data-msh');
    var b = m.querySelector('.pm-mbody'), c = b && b.firstElementChild, k = c && c.className && String(c.className).split(/\s+/)[0];
    return /^[a-z0-9-]{2,30}$/.test(k || '') ? k : 'x';
  }
  function first(kind) {
    var k = kept()[kind]; if (k >= 0.2 && k <= 0.95) return k;
    if (/odm|pm-od/.test(kind)) return 0.5;                     /* ODM: the plan below, the chart and its lines above */
    if (/sym|search|pm-ss|pm-cud|pm-ind|pm-id|pm-sx$/.test(kind)) return 0.88;
    if (kind === 'tools') return 0.62;
    return 0.58;
  }
  function vh() { return (window.visualViewport && visualViewport.height) || innerHeight; }
  function setH(m, f, save) {
    var box = m.querySelector('.pm-mbox'); if (!box) return;
    f = Math.max(0.2, Math.min(0.95, f)); m._f = f;
    box.style.setProperty('--pm-sh', Math.round(f * vh()) + 'px');
    if (save) keep(m._kind, f);
    room();
  }
  /* the chart gets the space above the sheet */
  function room() {
    if (!root) return; var m = root.querySelector('.pm-modal.pm-sheet');
    if (!m || !active) { unsheet(); return; }
    var box = m.querySelector('.pm-mbox'), hpx = box ? Math.round(m._f * vh()) : 0;
    root.classList.add('pm-sheeton'); root.style.setProperty('--pm-shpx', Math.max(0, hpx) + 'px');
  }
  function unsheet() { if (root) { root.classList.remove('pm-sheeton'); root.style.removeProperty('--pm-shpx'); } }
  function sheet(m) {
    if (m._msh || !active) return; m._msh = 1; m.classList.add('pm-sheet');
    var box = m.querySelector('.pm-mbox'); if (!box) return;
    m._kind = kindOf(m);
    var grip = d.createElement('div'); grip.className = 'pm-mgrip'; grip.setAttribute('aria-hidden', 'true'); grip.innerHTML = '<i></i>';
    box.insertBefore(grip, box.firstChild);
    setH(m, first(m._kind));
    var head = box.querySelector('.pm-mhead');
    [grip, head].forEach(function (el) { if (el) drag(el, m, box); });
    /* typing: the keyboard takes the lower half, so the sheet goes up */
    box.addEventListener('focusin', function (e) { var t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'checkbox' && t.type !== 'radio' && m._f < 0.85) setH(m, 0.92); });
  }
  function drag(el, m, box) {
    var y0 = null, f0 = 0, moved = false, id = null;
    el.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || (e.target.closest && e.target.closest('button,a,input,select,label'))) return;
      y0 = e.clientY; f0 = m._f; moved = false; id = e.pointerId; try { el.setPointerCapture(id); } catch (er) { } box.classList.add('pm-drag');
    });
    el.addEventListener('pointermove', function (e) {
      if (y0 == null || e.pointerId !== id) return; var dy = e.clientY - y0; if (Math.abs(dy) > 4) moved = true;
      if (moved) { var f = f0 - dy / vh(); m._f = Math.max(0.12, Math.min(0.95, f)); box.style.setProperty('--pm-sh', Math.round(m._f * vh()) + 'px'); }
    });
    function end(e) {
      if (y0 == null || (e && e.pointerId !== id)) return; y0 = null; box.classList.remove('pm-drag'); if (!moved) return;
      if (m._f < 0.22) { var x = m.querySelector('.pm-mx'); if (x) x.click(); return; }
      var best = SNAP[0]; SNAP.forEach(function (s) { if (Math.abs(s - m._f) < Math.abs(best - m._f)) best = s; });
      setH(m, best, true);
    }
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  /* ---------------------------------------------------------------- watch the workspace: it is rebuilt on a language change */
  function watch() {
    root = d.getElementById('pro'); if (!root) return;
    new MutationObserver(function (list) {
      var again = false, gone = false;
      list.forEach(function (r) {
        r.addedNodes.forEach(function (n) { if (n.nodeType !== 1) return; if (n.classList.contains('pm-modal')) sheet(n); if (n.classList.contains('pm-top') || n.querySelector && n.querySelector('.pm-top')) again = true; });
        r.removedNodes.forEach(function (n) { if (n.nodeType === 1 && n.classList.contains('pm-modal')) gone = true; });
      });
      if (again) dress();
      if (gone) room();
    }).observe(root, { childList: true });
    var vv = window.visualViewport; if (vv) vv.addEventListener('resize', function () { var m = root.querySelector('.pm-modal.pm-sheet'); if (m && m._f) setH(m, m._f); });
  }
  function start() { watch(); apply(); var m = root && root.querySelector('.pm-modal'); if (m) sheet(m); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
  P.mshell = { on: function () { return active; }, show: show, sheetH: function () { var m = root && root.querySelector('.pm-modal.pm-sheet'); return m ? m._f : null; } };
})();

/* entekhab.net — /market/ on a computer: the same full-screen workspace (html.pm-dfit, mshell.css).
   The chart and every tool fill the window exactly at any size, the page never scrolls, and the site's header steps
   away. The انتخاب logo at the start of the toolbar brings the header back: on hover it slides down and steps away
   again when the pointer leaves it; a click keeps it open until a click on the chart, Esc or a second click.
   ?fit=1 turns it on in this browser (kept), ?fit=0 off. */
(function () {
  'use strict';
  var PREVIEW = false;  /* Omid approved it Dec 14: on for every computer, ?fit=0 turns it off in a browser */
  var d = document, de = d.documentElement, P = window.PRO = window.PRO || {};
  var on = !PREVIEW;
  try {
    var q = /[?&]fit=([01])(?:&|$)/.exec(location.search);
    if (q) localStorage.setItem('ek_dfit', q[1]);
    var k = localStorage.getItem('ek_dfit'); on = PREVIEW ? k === '1' : k !== '0';
  } catch (e) { }
  if (!on || !window.matchMedia) return;
  var MOB = matchMedia('(max-width:899px), (max-height:520px) and (pointer:coarse)');
  var T = function (k) { var a = P.app; return a && a.T ? a.T(k) : k; };
  var pin = false, hideT = 0, logo = null;

  function apply() {
    var want = !MOB.matches;
    de.classList.toggle('pm-dfit', want);
    if (!want) show(false);
    dress();
    setTimeout(function () { try { dispatchEvent(new Event('resize')); } catch (e) { } }, 30);
  }
  function busy() { var m = d.getElementById('ekm'), s = d.getElementById('ekq'); return !!(m && m.classList.contains('open')) || !!(s && s.offsetParent); }
  function show(v) {
    clearTimeout(hideT);
    if (!v) pin = false;
    de.classList.toggle('pm-dshow', !!v);
    if (logo) logo.setAttribute('aria-expanded', v ? 'true' : 'false');
  }
  function later() { clearTimeout(hideT); if (pin) return; hideT = setTimeout(function () { if (busy()) { later(); return; } show(false); }, 450); }
  function dress() {
    var root = d.getElementById('pro'), top = root && root.querySelector('.pm-top');
    if (!top || top.querySelector('.pm-dlogo')) return;
    logo = d.createElement('button'); logo.type = 'button'; logo.className = 'pm-dlogo';
    logo.setAttribute('aria-label', T('mshSite')); logo.title = T('mshSite'); logo.setAttribute('aria-expanded', 'false');
    logo.innerHTML = '<img src="/assets/logo-h.webp" alt="" width="64" height="40">';
    logo.addEventListener('mouseenter', function () { if (de.classList.contains('pm-dfit')) show(true); });
    logo.addEventListener('mouseleave', function () { if (de.classList.contains('pm-dfit')) later(); });
    logo.onclick = function () { if (pin) { show(false); return; } pin = true; show(true); };
    top.insertBefore(logo, top.firstChild);
  }
  function start() {
    var h = d.getElementById('ekh');
    if (h) {
      h.addEventListener('mouseenter', function () { clearTimeout(hideT); });
      h.addEventListener('mouseleave', function () { if (de.classList.contains('pm-dshow')) later(); });
    }
    var b = d.getElementById('ekb');
    if (b) {
      b.addEventListener('mouseenter', function () { clearTimeout(hideT); });
      b.addEventListener('mouseleave', function () { if (de.classList.contains('pm-dshow')) later(); });
    }
    d.addEventListener('pointerdown', function (e) {
      if (!de.classList.contains('pm-dshow')) return;
      if (e.target.closest && e.target.closest('#ekh,#ekb,#ekm,#ekq,.pm-dlogo')) return;
      show(false);
    }, true);
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && de.classList.contains('pm-dshow')) show(false); });
    var root = d.getElementById('pro');
    if (root && window.MutationObserver) new MutationObserver(function () { if (!root.querySelector('.pm-dlogo')) dress(); }).observe(root, { childList: true, subtree: true });
    if (MOB.addEventListener) MOB.addEventListener('change', apply); else MOB.addListener(apply);
    apply();
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
  P.dfit = { on: function () { return de.classList.contains('pm-dfit'); }, show: show };
})();
