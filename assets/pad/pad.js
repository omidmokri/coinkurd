/* Author: Omid Dabbaghchi Mokri. The note pad's handle and its key N on every page; pad-app.js, pad.css and board.js come on the
   first open. ekPad.open() opens it. On /market/ a letter searches a symbol: no handle there, the key is Alt+N. */
(function () {
  'use strict';
  var w = window, d = document, de = d.documentElement, V = '11', PATH = location.pathname, at = (w.EKLP && w.EKLP.src) || PATH;
  if (w.ekPad) return;
  try { if (w.top !== w.self) return; } catch (e) { return; }
  if (/^\/(lite|tv|embed)(\/|$)/.test(at) || /[?&]embed=1/.test(location.search)) return;
  var MARKET = /^\/market(\/|$)/.test(at), GAME = /^\/(games|station)(\/|$)/.test(at), BARE = MARKET || GAME || /^\/battle(\/|$)/.test(at);
  var TX = {
    fa: ['یادداشت (کلید N)', 'دفترچه باز نشد. اینترنت را ببین و دوباره بزن.'],
    ckb: ['تێبینی (کلیلی N)', 'دەفتەرەکە نەکرایەوە. ئینتەرنێت ببینە و دووبارە لێی بدە.'],
    en: ['Notes (key N)', 'The pad did not open. Check your connection and try again.']
  };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lang() {
    var c = w.EKCL, h = (de.lang || '').toLowerCase(); if (/^fa/.test(h)) c = 'fa'; else if (/^(ckb|ku)/.test(h)) c = 'ckb'; else if (h) c = 'en';
    return TX[c] ? c : 'fa';
  }
  function rtl() { return lang() !== 'en' || de.classList.contains('ek-ar') || de.dir === 'rtl'; }
  function head() { try { var h = JSON.parse(get('ek_pad_h')); return h && typeof h === 'object' ? h : {}; } catch (e) { return {}; } }

  var H = null, CSS = '#ekpd{all:initial;direction:ltr;position:fixed;z-index:120;top:46%;width:40px;height:72px;display:flex;align-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#ekpd.t{top:22%}#ekpd.b{top:66%}#ekpd.r{right:0;justify-content:flex-end}#ekpd.l{left:0}' +
    '#ekpd i{box-sizing:border-box;position:relative;display:grid;place-items:center;width:18px;height:62px;background:rgba(13,13,12,.94);border:1px solid rgba(247,147,26,.6);color:#f7931a;transition:width .15s}' +
    '#ekpd.r i{border-right:0;border-radius:12px 0 0 12px}#ekpd.l i{border-left:0;border-radius:0 12px 12px 0}#ekpd svg{width:14px;height:14px}' +
    '#ekpd.has i::after{content:"";position:absolute;top:7px;width:6px;height:6px;border-radius:50%;background:#f7931a}' +
    '#ekpd:hover i,#ekpd:focus-visible i{width:32px}#ekpd:focus-visible i{outline:2px solid #f7931a;outline-offset:2px}@media(hover:hover){#ekpd{width:24px}}@media(max-width:700px){#ekpd i{width:15px}}' +
    'html.ek-mopen #ekpd,html.ek-mko #ekpd,html.ekpn-on #ekpd{display:none}@media print{#ekpd,#ekpt{display:none!important}}' +
    '#ekpt{position:fixed;z-index:2147483000;inset-inline:14px;bottom:96px;margin:auto;width:fit-content;padding:12px 16px;border-radius:14px;background:#1a1613;border:1px solid #f7931a;color:#f4f4f2;font:600 15px/1.7 Vazirmatn,system-ui,sans-serif}';
  function css() { if (d.getElementById('ekpc')) return; var s = d.createElement('style'); s.id = 'ekpc'; s.textContent = CSS; d.head.appendChild(s); }
  function here() { for (var i = 0, k = '"p":' + JSON.stringify(ME.path); i < 16; i++) if ((get('ek_pad_' + i) || '').indexOf(k) >= 0) return true; return false; }
  function paint() {
    var o = head(), t = TX[lang()][0];
    if (BARE || o.off) { if (H) { H.remove(); H = null; } return; }
    if (!H) {
      css(); H = d.createElement('button'); H.id = 'ekpd'; H.type = 'button'; H.setAttribute('aria-haspopup', 'dialog');
      H.innerHTML = '<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 20 1-4L16.500 4.500l3 3L8 19z"/></svg></i>';
      H.onclick = function () { open(); }; d.body.appendChild(H);
    }
    H.className = (rtl() ? 'r' : 'l') + (o.y === 't' || o.y === 'b' ? ' ' + o.y : '') + (here() ? ' has' : ''); H.title = t; H.setAttribute('aria-label', t);
  }

  var wait = 0, next = null;
  function say(m) { css(); var t = d.getElementById('ekpt'); if (t) t.remove(); t = d.createElement('div'); t.id = 'ekpt'; t.setAttribute('role', 'alert'); t.dir = rtl() ? 'rtl' : 'ltr'; t.textContent = m; d.body.appendChild(t); setTimeout(function () { t.remove(); }, 6000); }
  function open(o) {
    if (w.ekPadApp) { w.ekPadApp.open(o); return; }
    next = o; if (wait) return; wait = 2;
    var l = d.createElement('link'), s = d.createElement('script');
    function done() { if (--wait === 0 && w.ekPadApp) w.ekPadApp.open(next); }
    l.rel = 'stylesheet'; l.href = '/assets/pad/pad.css?v=' + V; l.onload = done; l.onerror = done; s.src = '/assets/pad/pad-app.js?v=' + V; s.onload = done;
    s.onerror = function () { wait = 0; s.remove(); l.remove(); l.onload = l.onerror = null; say(TX[lang()][1]); };
    d.head.appendChild(l); d.body.appendChild(s);
  }
  var ME = w.ekPad = { v: V, open: open, paint: paint, lang: lang, rtl: rtl, market: MARKET, path: at.replace(/index\.html$/, '') };

  /* the key: not while typing; its place counts on a Persian keyboard */
  w.addEventListener('keydown', function (e) {
    var k = e.key || '', t = (e.composedPath && e.composedPath()[0]) || e.target, K = w.PRO && w.PRO.keys;
    if (GAME || e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey !== MARKET) return;
    if (!(/^[a-z]$/i.test(k) ? k.toLowerCase() === 'n' : e.code === 'KeyN')) return;
    if (t && (t.isContentEditable || (t.closest && t.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role=textbox]')))) return;
    if (MARKET && K && (K.rec || K.match(e))) return;
    e.preventDefault(); open({ key: 1 });
  });
  w.addEventListener('ek-clang', paint); w.addEventListener('ek-lang', function () { setTimeout(paint, 0); });
  w.addEventListener('storage', function (e) { if (/^ek_pad_/.test(e.key || '')) paint(); });
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', paint); else paint();
})();
