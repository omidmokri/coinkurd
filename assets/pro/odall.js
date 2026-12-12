/* entekhab.net /market/ — ODM assistant: «همه را اعمال کن» applies everything in one press, once.
   Applying one fix can bring the next ones: the ticks that now fit, and a moment later the history test's better
   setting. One press on apply-all keeps applying every fix the assistant shows (warnings, ticks, the history
   test's picks), each one once, until no new fix comes for a few seconds.
   Some fixes undo each other (moving the stop past old wicks makes the entries and stop no longer fit, and fitting
   them brings the stop back inside the wicks). Each fix is pressed only once, so that loop ends, and the plan
   keeps the last fix applied.
   After that the plan is settled: no fix with an apply button shows again, and neither does the apply-all button,
   until the person changes the plan (any field, a line dragged on the chart, «از نو») or the symbol or timeframe changes;
   a live price tick does not count.
   A single «اعمال کن» works the same way: the fix is applied once, and a fix that only appears because of it
   (or the same fix coming back) is not shown; the other fixes that were already there stay.
   Only the assistant's own buttons are pressed, so every fix runs exactly as it does by hand. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};
  var QUIET = 6000, MAXMS = 45000, MAXN = 40, STEP = 400;
  var draining = false, raf = 0, settled = null; /* settled = { k: symbol|timeframe, f: the plan's fields, keep: fixes still shown } */
  var de = document.documentElement;

  function T(k, a) { try { return P.app.T(k, a); } catch (e) { return ''; } }
  function L(n) { try { return P.app.loc(n); } catch (e) { return String(n); } }
  function sec() { return document.querySelector('.pm-odai'); }
  function title(it) { var b = it.querySelector('.pm-odaib > b'); return (it.className.replace(/\s*pm-odx\b/, '') + '|' + (b ? b.textContent : '')).trim(); }
  function btnOf(it) {
    for (var i = 0; i < it.children.length; i++) { var c = it.children[i]; if (c.tagName === 'BUTTON' && !c.disabled) return c; }
    return null;
  }
  function fixes(s) {
    var out = [], l = s && s.querySelectorAll('.pm-odail > .pm-odaii');
    if (!l) return out;
    for (var i = 0; i < l.length; i++) {
      var it = l[i], k = /(^|\s)(w|t|h)(\s|$)/.exec(it.className);
      var b = k && btnOf(it);
      if (b) out.push({ it: it, b: b, k: k[2], t: title(it) });
    }
    return out;
  }
  /* which chart the plan is on, and what the plan holds now (every field outside the assistant's list) */
  function key() {
    try { var c = P.app.active(), f = c && c.cfg; return f ? f.sym + '|' + f.tf : ''; } catch (e) { return ''; }
  }
  function fields() {
    var m = document.querySelector('.pm-odm'); if (!m) return '';
    var l = m.querySelectorAll('input, select, textarea'), o = [];
    for (var i = 0; i < l.length; i++) {
      var x = l[i]; if (x.closest('.pm-odai')) continue;
      o.push(x.type === 'checkbox' || x.type === 'radio' ? (x.checked ? 1 : 0) : x.value);
    }
    return o.join('\u0001');
  }
  /* only the person changes the plan: a live price tick that the planner shows in its fields must not bring the
     fixes back, so the fields are compared around the person's own presses, drags and typing, not all the time */
  /* the settled plan is kept in this browser too, so a reload with the same plan does not bring the fixes back */
  var SK = 'pm_odall_set';
  function store(k, f) {
    try {
      var o = JSON.parse(localStorage.getItem(SK) || '{}') || {};
      if (f === null) delete o[k]; else o[k] = { f: f.f, keep: f.keep || [] };
      var ks = Object.keys(o); while (ks.length > 30) delete o[ks.shift()];
      localStorage.setItem(SK, JSON.stringify(o));
    } catch (e) { }
  }
  function stored(k) {
    try {
      var o = JSON.parse(localStorage.getItem(SK) || '{}'), v = o && o[k];
      if (typeof v === 'string') return { f: v, keep: [] };
      return v && typeof v.f === 'string' ? { f: v.f, keep: v.keep || [] } : null;
    } catch (e) { return null; }
  }
  function keeps(t) { return !!(settled && settled.keep && settled.keep.indexOf(t) >= 0); }
  function isSettled() {
    if (!settled) {
      if (draining) return false;
      var k = key(), v = k && stored(k);
      if (v && fields() === v.f) settled = { k: k, f: v.f, keep: v.keep };
      return !!settled;
    }
    if (settled.k !== key()) { settled = null; de.classList.remove('pm-odset'); return isSettled(); }
    return true;
  }
  var before = null;
  function snap(e) { if (settled && e.isTrusted && !(e.target.closest && e.target.closest('.pm-odai'))) before = fields(); }
  function check(e) {
    if (!settled || !e.isTrusted || before === null) return;
    var f0 = before; before = null;
    setTimeout(function () { if (settled && fields() !== f0) { unsettle(); later(); } }, 350);
  }
  function unsettle() { var k = settled ? settled.k : key(); if (k) store(k, null); settled = null; de.classList.remove('pm-odset'); }

  /* hide every fix that has an apply button, while the plan stays as apply-all left it */
  function mark(s, on) {
    var l = s.querySelectorAll('.pm-odail > .pm-odaii');
    for (var i = 0; i < l.length; i++) {
      var it = l[i], k = /(^|\s)(w|t|h)(\s|$)/.test(it.className), hide = on && k && !!btnOf(it) && !keeps(title(it));
      if (hide !== it.classList.contains('pm-odx')) it.classList.toggle('pm-odx', hide);
    }
  }

  /* the header button: counts every waiting fix, and is there whenever two or more wait */
  function sync() {
    raf = 0;
    var s = sec(); if (!s) return;
    var on = !draining && isSettled();
    de.classList.toggle('pm-odset', on);
    mark(s, on);
    var h = s.querySelector('.pm-odaih'); if (!h) return;
    var all = fixes(s), n = 0, b = h.querySelector(on ? '.pm-odall3' : '.pm-odaiall:not(.pm-odall3)');
    for (var i = 0; i < all.length; i++) if (!on || keeps(all[i].t)) n++;
    var o = h.querySelector(on ? '.pm-odaiall:not(.pm-odall3)' : '.pm-odall3');
    if (o && o.classList.contains('pm-odall2')) o.remove();
    if (draining) { if (b && !b.disabled) b.disabled = true; return; }
    if (n < 2) { if (b && b.classList.contains('pm-odall2')) b.remove(); return; }
    var lbl = T('od2ApplyAll', { n: L(n) });
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'pm-btn sm pri pm-odaiall pm-odall2' + (on ? ' pm-odall3' : '');
      h.appendChild(b);
    }
    if (lbl && b.textContent !== lbl) b.textContent = lbl;
  }
  function later() { if (!raf) raf = requestAnimationFrame(sync); }

  function drain() {
    if (draining) return;
    /* fixes that one press already applied, or that only came from it, stay out of apply-all too */
    var done = {}, s0 = sec(), f0 = isSettled() && s0 ? fixes(s0) : [];
    for (var j = 0; j < f0.length; j++) if (!keeps(f0[j].t)) done[f0[j].t] = 1;
    unsettle();
    draining = true; later();
    var n = 0, t0 = Date.now(), last = Date.now(), k0 = key();
    (function tick() {
      var s = sec(), now = Date.now();
      if (!s || key() !== k0) return stop(false);
      if (now - t0 > MAXMS || n >= MAXN) return stop(true);
      var f = fixes(s), pick = null;
      for (var i = 0; i < f.length; i++) { if (!done[f[i].t]) { pick = f[i]; break; } }
      if (pick) {
        done[pick.t] = 1; n++; last = now;
        try { pick.b.click(); } catch (e) { }
      } else if (now - last > QUIET) return stop(true);
      setTimeout(tick, STEP);
    })();
    function stop(ok) {
      draining = false;
      if (ok) { settled = { k: k0, f: fields(), keep: [] }; store(k0, settled); }
      var s = sec(), b = s && s.querySelector('.pm-odaiall'); if (b) b.disabled = false;
      sync();
    }
  }

  /* the page's own apply-all runs first (it shows its own "done" note); the rest follows from here */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('.pm-odm .pm-odrst')) unsettle();
    var b = t && t.closest && t.closest('.pm-odai .pm-odaiall');
    if (!b) { one(e); return; }
    if (draining) { e.preventDefault(); e.stopPropagation(); return; }
    if (b.classList.contains('pm-odall2')) { e.preventDefault(); e.stopPropagation(); }
    setTimeout(drain, 0);
  }, true);

  /* one fix applied by hand: the fixes already waiting stay, anything that only comes because of it is not shown */
  function one(e) {
    var t = e.target, b = e.isTrusted && !draining && t && t.closest && t.closest('.pm-odai .pm-odail > .pm-odaii > button');
    if (!b) return;
    var s = sec(), it = b.parentNode, k = key(); if (!s || !k || !/(^|\s)(w|t|h)(\s|$)/.test(it.className)) return;
    var me = title(it), f = fixes(s), keep = [], was = isSettled();
    for (var i = 0; i < f.length; i++) if (f[i].t !== me && (!was || keeps(f[i].t))) keep.push(f[i].t);
    settled = { k: k, f: fields(), keep: keep }; later();
    setTimeout(function () { if (settled && settled.k === k && settled.keep === keep) { settled.f = fields(); store(k, settled); } }, 700);
  }

  function watch() {
    if (!document.body) return;
    var st = document.createElement('style');
    st.textContent = 'html.pm-odset .pm-odai .pm-odaii.pm-odx,html.pm-odset .pm-odai .pm-odaimore,html.pm-odset .pm-odai .pm-odaiall:not(.pm-odall3){display:none!important}';
    document.head.appendChild(st);
    new MutationObserver(function (m) {
      for (var i = 0; i < m.length; i++) {
        var t = m[i].target;
        if (t.nodeType === 1 && (t.closest ? t.closest('.pm-odai') : null)) { sync(); return; }
        var a = m[i].addedNodes;
        for (var j = 0; j < a.length; j++) if (a[j].nodeType === 1 && (a[j].matches('.pm-odai') || a[j].querySelector('.pm-odai'))) { sync(); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
    /* a field changed by hand, or the chart moved to another symbol or timeframe: the plan is no longer settled */
    function edit(e) {
      var t = e.target;
      if (settled && e.isTrusted && t.closest && t.closest('.pm-odm') && !t.closest('.pm-odai')) { unsettle(); later(); }
    }
    document.addEventListener('input', edit, true);
    document.addEventListener('change', edit, true);
    document.addEventListener('pointerdown', snap, true);
    document.addEventListener('keydown', snap, true);
    document.addEventListener('pointerup', check, true);
    document.addEventListener('keyup', check, true);
    setInterval(function () { if (settled || sec()) sync(); }, 1500);
    P.odallV = 6;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
