/* entekhab.net /market/ — ODM assistant: «همه را اعمال کن» applies everything in one press.
   Applying one fix can bring the next ones: the ticks that now fit, and a moment later the history test's better
   setting. Before, each of those needed its own press. Now one press on apply-all keeps applying every fix the
   assistant shows (warnings, ticks, the history test's pick), each one once, until no new fix comes for a few
   seconds. The button counts all of them, and it shows whenever two or more fixes are waiting.
   Only the assistant's own buttons are pressed, so every fix runs exactly as it does by hand. */
(function () {
  'use strict';
  var P = window.PRO = window.PRO || {};
  var QUIET = 3500, MAXMS = 15000, MAXN = 24, MAXH = 2, STEP = 350;
  var draining = false, raf = 0;

  function T(k, a) { try { return P.app.T(k, a); } catch (e) { return ''; } }
  function L(n) { try { return P.app.loc(n); } catch (e) { return String(n); } }
  function sec() { return document.querySelector('.pm-odai'); }
  function title(it) { var b = it.querySelector('.pm-odaib > b'); return (it.className + '|' + (b ? b.textContent : '')).trim(); }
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

  /* the header button: counts every waiting fix, and is there whenever two or more wait */
  function sync() {
    raf = 0;
    var s = sec(); if (!s) return;
    var h = s.querySelector('.pm-odaih'); if (!h) return;
    var n = fixes(s).length, b = h.querySelector('.pm-odaiall');
    if (draining) { if (b && !b.disabled) b.disabled = true; return; }
    if (n < 2) { if (b && b.classList.contains('pm-odall2')) b.remove(); return; }
    var lbl = T('od2ApplyAll', { n: L(n) });
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'pm-btn sm pri pm-odaiall pm-odall2';
      h.appendChild(b);
    }
    if (lbl && b.textContent !== lbl) b.textContent = lbl;
  }
  function later() { if (!raf) raf = requestAnimationFrame(sync); }

  function drain() {
    if (draining) return;
    draining = true; later();
    var done = {}, hist = 0, n = 0, t0 = Date.now(), last = Date.now();
    (function tick() {
      var s = sec(), now = Date.now();
      if (!s || now - t0 > MAXMS || n >= MAXN) return stop();
      var f = fixes(s), pick = null;
      for (var i = 0; i < f.length; i++) {
        if (done[f[i].t]) continue;
        if (f[i].k === 'h' && hist >= MAXH) continue;
        pick = f[i]; break;
      }
      if (pick) {
        done[pick.t] = 1; n++; last = now; if (pick.k === 'h') hist++;
        try { pick.b.click(); } catch (e) { }
      } else if (now - last > QUIET) return stop();
      setTimeout(tick, STEP);
    })();
    function stop() {
      draining = false;
      var s = sec(), b = s && s.querySelector('.pm-odaiall'); if (b) b.disabled = false;
      later();
    }
  }

  /* the page's own apply-all runs first (it shows its own "done" note); the rest follows from here */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.pm-odai .pm-odaiall');
    if (!b) return;
    if (draining) { e.preventDefault(); e.stopPropagation(); return; }
    if (b.classList.contains('pm-odall2')) { e.preventDefault(); e.stopPropagation(); }
    setTimeout(drain, 0);
  }, true);

  function watch() {
    if (!document.body) return;
    new MutationObserver(function (m) {
      for (var i = 0; i < m.length; i++) {
        var t = m[i].target;
        if (t.nodeType === 1 && (t.closest ? t.closest('.pm-odai') : null)) { later(); return; }
        var a = m[i].addedNodes;
        for (var j = 0; j < a.length; j++) if (a[j].nodeType === 1 && (a[j].matches('.pm-odai') || a[j].querySelector('.pm-odai'))) { later(); return; }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
