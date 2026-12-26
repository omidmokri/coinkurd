/* entekhab.net — /market/ : the live-market workspace (multi-chart, chart types, any timeframe down to 1 s,
   indicators, drawing tools, replay, watchlist, alerts, economic calendar on the chart, templates, data export,
   automatic saving). Everything personal stays in this browser (localStorage); nothing is sent anywhere.
   Modules: ind.js (maths) · data.js (Binance/OKX/site data) · draw.js (drawings) · i18n.js (four languages)
            app.js (this: workspace, charts, toolbar, dialogs) · panels.js (watchlist, alerts, calendar, objects) · replay.js
   Author: Omid Dabbaghchi Mokri */
(function () {
  'use strict';
  var P = window.PRO, LW = window.LightweightCharts, I = P.ind, S = P.store, d = document, de = d.documentElement;
  if (!LW || !P || !I) return;
  window.I18N = 1;

  /* ---------------------------------------------------------------- language
     The site's own four (ckb, fa, ar, en) live here at /market/ and follow the site's switch (ck_lang; Arabic: ek_ar,
     translated around the page by ar.js). The other 43 (langs.js) each have a page of their own, /market/<code>/,
     which names its language on <html data-pro-lang>; their strings come from assets/pro/l10n/<code>.js, machine-
     translated by CI (scripts/pro_l10n.py), and a string not translated yet shows in English. */
  var LROW = {}; (P.LANGS || []).forEach(function (r) { LROW[r[0]] = r; });
  var SITE = P.SITE_LANGS || ['ckb', 'fa', 'ar', 'en'];
  var PAGE_LANG = de.getAttribute('data-pro-lang'); if (PAGE_LANG && (!LROW[PAGE_LANG] || SITE.indexOf(PAGE_LANG) >= 0)) PAGE_LANG = null;
  function detectLang() {
    if (PAGE_LANG) return PAGE_LANG;
    var q = /[?&]lang=(fa|ckb|krd|en|ar)\b/.exec(location.search), ls = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    if (q && q[1] === 'krd') q[1] = 'ckb';   /* Kurdish is krd in addresses (owner 2026-12-13: .krd), ckb inside */
    if (q) { try { localStorage.removeItem('ek_pro_lang'); if (q[1] === 'ar') { localStorage.setItem('ek_ar', '1'); localStorage.setItem('ck_lang', 'en'); } else { localStorage.removeItem('ek_ar'); localStorage.setItem('ck_lang', q[1]); } } catch (e) { } return q[1]; }
    if (ls('ek_ar') === '1') return 'ar';
    var l = ls('ck_lang'); return ['fa', 'ckb', 'en'].indexOf(l) >= 0 ? l : 'en';
  }
  var LANG = detectLang();
  var T = function (k, a) { return P.tr(LANG, k, a); };
  var RTL = function () { var r = LROW[LANG]; return r ? r[5] === 'rtl' : LANG !== 'en'; };
  /* the language tag pages and screen readers expect: the site's own four as they are, the others by their hreflang
     (the page path /iw/ is Hebrew, he; /jp/ is ja; /cn/ zh-Hans …) */
  var TAG = function (l) { l = l || LANG; return SITE.indexOf(l) >= 0 || !LROW[l] ? l : LROW[l][4]; };
  if (P.fx) P.fx.init(LANG);
  /* a language from the menu: the site's own four at /market/ (the site's switch remembers them), any other at its
     own address (remembered here, so /market/ opens it next time) */
  function goLang(l) {
    if (!LROW[l]) return;
    try {
      if (SITE.indexOf(l) >= 0) {
        localStorage.removeItem('ek_pro_lang');
        if (l === 'ar') { localStorage.setItem('ek_ar', '1'); localStorage.setItem('ck_lang', 'en'); } else { localStorage.removeItem('ek_ar'); localStorage.setItem('ck_lang', l); }
      } else localStorage.setItem('ek_pro_lang', l);
    } catch (e) { }
    if (l === LANG && (PAGE_LANG ? true : SITE.indexOf(l) >= 0)) { closeModal(); return; }
    /* Kurdish addresses use krd, both dialects: /market/?lang=krd (Sorani), /market/krd/kmr/ (Kurmanji) */
    location.href = SITE.indexOf(l) >= 0 ? '/market/?lang=' + (l === 'ckb' ? 'krd' : l) : '/market/' + (l === 'kmr' ? 'krd/kmr' : l) + '/';
  }
  var DIG = { fa: '۰۱۲۳۴۵۶۷۸۹', ckb: '٠١٢٣٤٥٦٧٨٩', ar: '٠١٢٣٤٥٦٧٨٩' };
  function loc(n) { var m = DIG[LANG]; return m ? String(n).replace(/\d/g, function (c) { return m[c]; }) : String(n); }

  /* ---------------------------------------------------------------- tiny DOM helpers */
  function $(s, r) { return (r || d).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || d).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function h(html) { var t = d.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function debounce(f, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { f.apply(s, a); }, ms); }; }
  var SYM_RE = P.SYM_RE || /^[A-Z0-9]{1,12}$/;

  /* ---------------------------------------------------------------- icons (24×24 line glyphs) */
  var IC = {
    /* the Tools menu: each tool its own picture (Omid Dabbaghchi Mokri) */
    ratio: '<circle cx="12" cy="5.5" r="1.6"/><path d="M4 12h16"/><circle cx="12" cy="18.5" r="1.6"/>', matrix: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.3h18M3 14.7h18M9 4v16M15 4v16"/>', shield: '<path d="M12 3l7.5 2.8v5.4c0 4.6-3.1 8-7.5 9.8-4.4-1.8-7.5-5.2-7.5-9.8V5.8z"/><path d="M8.8 12.2l2.2 2.2 4.2-4.4"/>',
    keyb: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>', record: '<path d="M4 20h16"/><path d="M6.5 16v-4M11 16V6M15.5 16V9M20 16v-6"/>', deriv: '<path d="M3 17l5-6 4 3 8-9"/><path d="M3 21h18"/><path d="M16 5h4v4"/>',
    scale: '<path d="M4 20V4"/><path d="M4 8h5M4 12h8M4 16h5"/><path d="M20 4v16"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    wallet: '<path d="M3 7h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/><path d="M3 7V6a2 2 0 0 1 2-2h11"/><path d="M16 13.5h2"/>',
    more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    code: '<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m13.5 5-3 14"/>', scan: '<path d="M3 5h18"/><path d="M6 10h12"/><path d="M9 15h6"/><path d="M11 20h2"/>', edit: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
    dot: '<circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
    extr: '<path d="M3 12h14"/><path d="m13 8 4 4-4 4"/><path d="M21 5v14"/>',
    arrowc: '<path d="M6 3v15l4-4 3 6 2-1-3-6h6z"/>',
    demo: '<circle cx="12" cy="12" r="7" fill="currentColor" fill-opacity=".25"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>',
    eraser: '<path d="M15 4l5 5-9 9H6l-3-3z"/><path d="M10 9l5 5"/><path d="M11 20h9"/>',
    info: '<path d="M4 19 20 5"/><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="5" r="1.6"/><rect x="12" y="14" width="9" height="6" rx="1"/>',
    angle: '<path d="M4 19 19 6"/><path d="M4 19h16"/><path d="M11 19a7 7 0 0 0-2-5"/>',
    cross: '<path d="M2 12h20M12 2v20"/><circle cx="12" cy="12" r="1.6"/>',
    regress: '<path d="M5.4 13.9 18.6 8.1"/><path d="M3 9 21 1" stroke-dasharray="2 2"/><path d="M3 21 21 13" stroke-dasharray="2 2"/><circle cx="4" cy="14.5" r="1.5"/><circle cx="20" cy="7.5" r="1.5"/>',
    flat: '<path d="M5.5 6h15"/><path d="M5.3 18.4 18.7 10.6"/><circle cx="4" cy="6" r="1.5"/><circle cx="4" cy="19.2" r="1.5"/><circle cx="20" cy="9.8" r="1.5"/>',
    disjoint: '<path d="M5.5 5.4 18.5 8.6M5.4 18.5 20 13"/><circle cx="4" cy="5" r="1.5"/><circle cx="20" cy="9" r="1.5"/><circle cx="4" cy="19" r="1.5"/>',
    schiff: '<path d="M3 15h18"/><path d="M8 8h13M8 20h13"/><path d="M8 8v12"/><path d="M3 20l5-5" stroke-dasharray="2 2"/>',
    mschiff: '<path d="M5 14h16"/><path d="M9 8h12M9 20h12"/><path d="M9 8v12"/><circle cx="5" cy="14" r="1.6"/>',
    inside: '<path d="M3 12h18"/><path d="M9 9h12M9 15h12"/><path d="M3 12 9 5v14z"/>',
    fibch: '<path d="M3 17 21 9M3 21 21 13"/><path d="M5.4 11.9 18.6 6.1"/><circle cx="4" cy="12.5" r="1.5"/><circle cx="20" cy="5.5" r="1.5"/>',
    fibtz: '<path d="M4 3v18M7 3v18M10 3v18M14 3v18M20 3v18"/>',
    fibfan: '<path d="M4 20 20 4M4 20 20 9M4 20l16-3M4 20 9 4"/>',
    fibtime: '<path d="M5 3v18M10 3v18M14 3v18M20 3v18"/><path d="M3 16l4-6 4 4" />',
    fibcirc: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="9.5"/>',
    fibspiral: '<path d="M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-3 3 5 5 0 0 1-5-5 7 7 0 0 1 7-7 9 9 0 0 1 9 9"/>',
    fibarc: '<path d="M3 20a5 5 0 0 1 10 0M3 20a9 9 0 0 1 18 0"/><path d="M8 20h0"/>',
    fibwedge: '<path d="M4 20 20 6M4 20h17"/><path d="M12 20a8 8 0 0 0-2-5M17 20a13 13 0 0 0-3-9"/>',
    pitchfan: '<path d="M4 18 20 4M4 18l16-6M4 18h16"/><path d="M20 4v14"/>',
    gannbox: '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    gannsqf: '<rect x="3" y="3" width="18" height="18"/><path d="M3 21 21 3M3 21l9-18M3 21l18-9"/><path d="M3 13a8 8 0 0 1 8 8"/>',
    gannsq: '<rect x="3" y="3" width="18" height="18"/><path d="M3 21 21 3M3 3l18 18"/><path d="M3 21a18 18 0 0 1 18-18"/>',
    xabcd: '<path d="M3.5 16.6 7.5 7.4M8.5 7.4l3 5.2M12.6 12.8l2.8-3.6M16.6 9.4l3.9 8.2"/><path d="M4.4 18.6 11 14" stroke-dasharray="2 2"/><circle cx="3" cy="18" r="1.5"/><circle cx="8" cy="6" r="1.5"/><circle cx="12" cy="14" r="1.5"/><circle cx="16" cy="8" r="1.5"/><circle cx="21" cy="19" r="1.5"/>',
    cypher: '<path d="M3.5 16.6 6.5 7.4M7.6 7.4l2.9 4.2M11.7 11.5l3.6-6M16.6 5.4l3.9 12.2"/><circle cx="3" cy="18" r="1.5"/><circle cx="7" cy="6" r="1.5"/><circle cx="11" cy="13" r="1.5"/><circle cx="16" cy="4" r="1.5"/><circle cx="21" cy="19" r="1.5"/>',
    hs: '<path d="M2.5 18 5.3 12.3M6.9 12.2 9 15M9 15 11.6 6.4M12.4 6.4 15 15M15 15 17.1 12.2M18.7 12.3 21.5 18"/><path d="M2 15h20" stroke-dasharray="2 2"/><circle cx="6" cy="11" r="1.5"/><circle cx="12" cy="5" r="1.5"/><circle cx="18" cy="11" r="1.5"/>',
    abcd: '<path d="M3.7 16.7 8.3 7.3M10 7.2l3.1 4.6M15.1 12.2l4.8-6.4"/><circle cx="3" cy="18" r="1.5"/><circle cx="9" cy="6" r="1.5"/><circle cx="14" cy="13" r="1.5"/><circle cx="21" cy="4.5" r="1.5"/>',
    tri: '<path d="M3.5 5.4 7.5 16.6M8.6 16.6 11.4 9.4M12.7 9.3 15.3 13.7M17.2 14.1 19.8 11.9"/><path d="M4.4 4.6 21 11M8 18l13-7" stroke-dasharray="2 2"/><circle cx="3" cy="4" r="1.5"/><circle cx="8" cy="18" r="1.5"/><circle cx="12" cy="8" r="1.5"/><circle cx="16" cy="15" r="1.5"/><circle cx="21" cy="11" r="1.5"/>',
    drives: '<path d="M4.3 18.2 6.2 14.8M8.1 14.6 8.9 15.4M10.7 15.2 13.3 10.8M15.1 10.6 15.4 10.9M17.2 10.7 19.8 5.8"/><circle cx="3.5" cy="19.5" r="1.5"/><circle cx="7" cy="13.5" r="1.5"/><circle cx="10" cy="16.5" r="1.5"/><circle cx="14" cy="9.5" r="1.5"/><circle cx="16.5" cy="12" r="1.5"/><circle cx="20.5" cy="4.5" r="1.5"/>',
    ewimp: '<path d="M3.2 18.2 5.8 13.3M7.6 13.1 8.4 13.9M10.1 13.6 13.4 6.4M14.9 6.2 16.1 7.8M17.9 7.8 20.6 4.7"/><circle cx="2.5" cy="19.5" r="1.5"/><circle cx="6.5" cy="12" r="1.5"/><circle cx="9.5" cy="15" r="1.5"/><circle cx="14" cy="5" r="1.5"/><circle cx="17" cy="9" r="1.5"/><circle cx="21.5" cy="3.5" r="1.5"/>',
    ewcor: '<path d="M3.8 6.3 8.2 13.7M9.9 13.8 12.1 11.2M14 11.1 20 18.4"/><circle cx="3" cy="5" r="1.5"/><circle cx="9" cy="15" r="1.5"/><circle cx="13" cy="10" r="1.5"/><circle cx="21" cy="19.5" r="1.5"/>',
    ewtri: '<path d="M2.9 7.4 5.6 16.6M6.6 16.6 9.4 10.4M10.7 10.3 13.3 14.7M14.9 14.8 17.1 12.2M19.1 12 20.4 13"/><circle cx="2.5" cy="6" r="1.5"/><circle cx="6" cy="18" r="1.5"/><circle cx="10" cy="9" r="1.5"/><circle cx="14" cy="16" r="1.5"/><circle cx="18" cy="11" r="1.5"/><circle cx="21.5" cy="14" r="1.5"/>',
    ewdbl: '<path d="M3.8 6.3 7.2 11.7M9.2 12.1 11.8 9.9M13.9 10.2 20.1 18.3"/><circle cx="3" cy="5" r="1.5"/><circle cx="8" cy="13" r="1.5"/><circle cx="13" cy="9" r="1.5"/><circle cx="21" cy="19.5" r="1.5"/>',
    ewtrp: '<path d="M3.3 5.3 5.2 8.7M7.2 9.1 8.3 8.4M10.2 8.8 12.3 12.7M14.2 13.1 15.3 12.4M17.3 12.8 20.7 18.2"/><circle cx="2.5" cy="4" r="1.5"/><circle cx="6" cy="10" r="1.5"/><circle cx="9.5" cy="7.5" r="1.5"/><circle cx="13" cy="14" r="1.5"/><circle cx="16.5" cy="11.5" r="1.5"/><circle cx="21.5" cy="19.5" r="1.5"/>',
    cyclic: '<path d="M4 3v18M10 3v18M16 3v18M22 3v18"/>',
    tcycle: '<path d="M2 18a5 5 0 0 1 10 0 5 5 0 0 1 10 0"/>',
    sine: '<path d="M2 12c2-8 5-8 7 0s5 8 7 0 5-8 6-3"/>',
    forecast: '<circle cx="4.5" cy="18.5" r="1.8"/><path d="M6.3 18.5C14 18.5 18 14 18.5 5"/><path d="M16 7.5l2.5-3 2.5 3"/>',
    proj: '<path d="M5 19 19 19A14 14 0 0 0 12.5 7.2z"/><circle cx="5" cy="19" r="1.6"/>',
    avwap: '<path d="M3 18c4 0 5-6 9-6s5 3 9-6"/><circle cx="3" cy="18" r="1.8"/>',
    vrp: '<path d="M4 4v16"/><path d="M4 6h6M4 9h10M4 12h15M4 15h9M4 18h5"/>',
    avp: '<circle cx="4" cy="12" r="1.8"/><path d="M4 12h0M7 6h6M7 9h10M7 12h13M7 15h8M7 18h4"/>',
    barpat: '<path d="M4 10v7M7 7v7M10 9v8"/><path d="M14 6v7M17 3v7M20 5v8" stroke-width="2.2"/>',
    ghost: '<path d="M5 9v8M12 6v8M19 4v7"/><rect x="3.5" y="11" width="3" height="4"/><rect x="10.5" y="8" width="3" height="4" stroke-dasharray="2 1"/><rect x="17.5" y="5" width="3" height="4" stroke-dasharray="2 1"/>',
    prange: '<path d="M12 4v16"/><path d="M8 8l4-4 4 4M8 16l4 4 4-4"/><path d="M5 4h14M5 20h14"/>',
    drange: '<path d="M4 12h16"/><path d="M8 8l-4 4 4 4M16 8l4 4-4 4"/><path d="M4 5v14M20 5v14"/>',
    hl: '<path d="M5 19l5-1 9-9-4-4-9 9z" fill="rgba(250,204,21,.35)"/><path d="M3 21h18"/>',
    arrowmk: '<path d="M3 15h11v4l7-7-7-7v4H3z"/>',
    arrowup: '<path d="M12 3 5 11h4v9h6v-9h4z"/>',
    arrowdn: '<path d="M12 21 5 13h4V4h6v9h4z"/>',
    arrowlt: '<path d="M3 12 11 5v4h9v6h-9v4z"/>',
    arrowrt: '<path d="M21 12 13 5v4H4v6h9v4z"/>',
    rrect: '<path d="M6 3 21 9l-4 11L2 14z"/>',
    path: '<path d="M3 18l6-9 5 5 6-9"/><path d="M16 5h4v4"/>',
    circ: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    poly: '<path d="M4 7l7-4 9 6-3 11H7z"/>',
    tri3: '<path d="M12 3 21 20H3z"/>',
    arc: '<path d="M3 18C5 6 19 6 21 18"/>',
    curve: '<path d="M3 19C6 4 18 4 21 19"/><circle cx="12" cy="5" r="1.2" fill="currentColor"/>',
    dcurve: '<path d="M3 18c4-14 9-14 9-6s5 8 9-6"/>',
    note: '<path d="M5 3h14v14l-4 4H5z"/><path d="M15 21v-4h4"/><path d="M8 8h8M8 12h6"/>',
    signpost: '<path d="M12 22V10"/><path d="M5 3h12l3 3-3 3H5z"/>',
    callout: '<rect x="3" y="3" width="18" height="11" rx="2"/><path d="M8 14l-3 7"/>',
    comment: '<path d="M4 4h16v11H10l-5 5v-5H4z"/>',
    plabel: '<path d="M3 12l5-6h13v12H8z"/>',
    pnote: '<circle cx="5" cy="18" r="2"/><path d="M6.5 16.5 12 11"/><rect x="11" y="4" width="10" height="7" rx="1.5"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h12l-3 4 3 4H5"/>',
    atext: '<path d="M7 7V5h10v2"/><path d="M12 5v11"/><path d="M3 20h4M17 20h4M3 3v3M21 3v3"/>',
    pin: '<circle cx="12" cy="8" r="5"/><circle cx="12" cy="8" r="1.5" fill="currentColor"/><path d="M9.5 12.5 12 21l2.5-8.5"/>',
    table: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M3 14.5h18M9 5v14M15 5v14"/>',
    emoji: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h0M15 9h0"/>',
    zoom: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2M8 11h6M11 8v6"/>',
    zoomin: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2M8 11h6M11 8v6"/>',
    zoomout: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2M8 11h6"/>',
    magnet2: '<path d="M6 3v8a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/><path d="M12 1v3" stroke-width="2.4"/>',
    cursor: '<path d="M5 3l14 7-6 2-2 6z"/>', trend: '<path d="M4 19 20 5"/><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="5" r="1.6"/>',
    ray: '<path d="M4 19 21 4"/><circle cx="4" cy="19" r="1.6"/><circle cx="12" cy="12" r="1.6"/>', ext: '<path d="M2 21 22 3"/><circle cx="8" cy="15.6" r="1.6"/><circle cx="16" cy="8.4" r="1.6"/>',
    arrow: '<path d="M4 20 19 5"/><path d="M11 5h8v8"/>', hline: '<path d="M2 12h20"/><circle cx="12" cy="12" r="1.6"/>', hray: '<path d="M8 12h14"/><circle cx="8" cy="12" r="1.6"/>',
    vline: '<path d="M12 2v20"/><circle cx="12" cy="12" r="1.6"/>', channel: '<path d="M5.1 13.9 13.9 5.1"/><path d="M10.1 18.9 18.9 10.1"/><path d="M7.5 16.5 16.5 7.5" stroke-dasharray="2 2"/><circle cx="4" cy="15" r="1.5"/><circle cx="15" cy="4" r="1.5"/><circle cx="20" cy="9" r="1.5"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>', circle: '<ellipse cx="12" cy="12" rx="9" ry="7"/>', brush: '<path d="M20.5 3.5 11.8 12.2"/><path d="M11.8 12.2c-1.6-1.4-4.1-.9-4.9 1.1-.7 1.8-1.2 3.6-3.4 4.6 3.1 1.3 6.9.6 8.6-1.3 1.2-1.4 1.1-3.2-.3-4.4z"/>',
    fib: '<path d="M3 5h14.5M3 9.5h18M3 14h18M6.5 19H21"/><path d="M6.1 17.9 17.9 6.1" stroke-dasharray="2 2"/><circle cx="5" cy="19" r="1.5"/><circle cx="19" cy="5" r="1.5"/>', fibext: '<path d="M3 6h18M3 11h18M3 16h18"/><path d="M4.8 18.7 8.2 13.3M10.1 13.1 11.9 14.9"/><circle cx="4" cy="20" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="13" cy="16" r="1.5"/>',
    gann: '<path d="M4 20 20 4"/><path d="M4 20 20 12"/><path d="M4 20 12 4"/><path d="M4 20h16"/>', pitch: '<path d="M5.5 12H10"/><path d="M10 6h11M10 12h11M10 18h11"/><path d="M10 7.5v9"/><circle cx="4" cy="12" r="1.5"/><circle cx="10" cy="6" r="1.5"/><circle cx="10" cy="18" r="1.5"/>',
    text: '<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>', measure: '<path d="M2.8 16.2 16.2 2.8l5 5L7.8 21.2z"/><path d="M6.5 12.5l2 2M9 10l1.4 1.4M11.5 7.5l2 2M14 5l1.4 1.4"/>',
    long: '<rect x="4" y="3.5" width="16" height="17" rx="1.5"/><path d="M4 14h16"/><path d="M12 11.5V6.5M9.5 9l2.5-2.5L14.5 9"/>',
    short: '<rect x="4" y="3.5" width="16" height="17" rx="1.5"/><path d="M4 10h16"/><path d="M12 12.5v5M9.5 15l2.5 2.5 2.5-2.5"/>',
    magnet: '<path d="M6 3v8a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/>', keep: '<path d="M4 20l3-1 9-9-2-2-9 9z"/><path d="M14 6l2-2 2 2-2 2"/><rect x="14" y="15" width="7" height="6" rx="1"/><path d="M15.5 15v-1.5a2 2 0 0 1 4 0V15"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 22 12s-1 2-3 4M6.6 6.6C3.9 8.3 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.2-1"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>',
    gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', fold: '<path d="m9 6 6 6-6 6"/><path d="M4 4v16"/>', plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2"/>',
    fx: '<path d="M8 20c2 0 2-2 2.5-6S12 4 15 4"/><path d="M7 11h7"/><path d="m14 14 6 6M20 14l-6 6"/>', replay: '<path d="M11 7 5 12l6 5z"/><path d="M19 7l-6 5 6 5z"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>', grid: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
    rst: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>', undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>', cube: '<path d="m12 2.8 8 4.6v9.2L12 21.2l-8-4.6V7.4z"/><path d="M12 12 20 7.4M12 12v9.2M12 12 4 7.4"/>', down: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>',
    chev: '<path d="m6 9 6 6 6-6"/>', candle: '<path d="M7 3v18M17 3v18"/><rect x="4.5" y="7" width="5" height="9" rx="1"/><rect x="14.5" y="6" width="5" height="7" rx="1"/>',
    tpl: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M9 9v11"/>', play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M7 4h4v16H7zM14 4h4v16h-4z"/>',
    step: '<path d="M5 4v16l10-8z"/><path d="M18 4v16"/>', back: '<path d="M19 4v16L9 12z"/><path d="M6 4v16"/>', save: '<path d="M5 3h11l4 4v14H5z"/><path d="M8 3v6h8"/><rect x="8" y="13" width="8" height="6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6"/><path d="M12 17h0"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', bt: '<path d="M3 20h18"/><path d="M5 16l4-5 3 3 6-8"/><path d="M15 6h3v3"/>', side: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>', pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>'
  };
  /* the 3D view: its script and styles are fetched only when it is first opened (Omid Dabbaghchi Mokri) */
  P.M3D_V = 27;
  var m3dP = null;
  function open3d(cell) {
    if (P.m3d) { P.m3d.toggle(cell); return; }
    if (!m3dP) m3dP = new Promise(function (ok, no) { var sc = d.createElement('script'); sc.src = '/assets/pro/m3d.js?v=' + P.M3D_V; sc.onload = ok; sc.onerror = function () { m3dP = null; no(); }; d.head.appendChild(sc); });
    m3dP.then(function () { if (P.m3d) P.m3d.open(active() || cell); }, function () { toast(T('m3_fail', { e: '3D' }), 'err'); });
  }
  function ic(n, cls) { return '<svg class="pm-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>'; }

  /* Entekhab's own layers (outputs of the site's data; no indicator code ever reaches this page) */
  var LAYERS = { posts: { src: '/data/impact.json' }, sigs: { src: '/data/signals.json' }, live: { src: '/data/live.json' }, news: { src: '/data/news.json' }, walls: { src: '' }, gex: { src: '' } };   /* walls: large orders, read and drawn by lworders.js; gex: options gamma levels, lwgex.js */
  var NEWSALIAS = { XAUT: 'GOLD', PAXG: 'GOLD' }, NEWSC = { regulation: '#a78bfa', security: '#ff5a4d', etf_institutional: '#38bdf8', onchain: '#2dd4bf', technical: '#9ca3af', news: '#f7931a' };
  function newsBase(sym) { var b = String(sym).replace(/_[A-Z]{3}$/, ''); return NEWSALIAS[b] || b; }
  function newsTitle(it) { var L = LANG; return (L === 'fa' && it.tfa) || (L === 'ckb' && it.tckb) || it.title; }

  /* ---------------------------------------------------------------- state (saved automatically) */
  var ROT = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'XAUT', 'ADA', 'LINK', 'AVAX', 'TRX', 'LTC', 'DOT', 'NEAR', 'SUI', 'UNI'];
  var LAYOUTS = { '1': 1, '2v': 2, '2h': 2, '3': 3, '3v': 3, '4': 4, '6': 6, '8': 8, '9': 9, '12': 12, '16': 16 };
  var LAYORD = ['1', '2v', '2h', '3', '3v', '4', '6', '8', '9', '12', '16'];
  /* the columns and rows of each layout, as shares: where its borders stand before anyone drags one (Omid Dabbaghchi Mokri) */
  var LAYSZ = { '2v': [[1, 1], [1]], '2h': [[1], [1, 1]], '3': [[2, 1], [1, 1]], '3v': [[1, 1, 1], [1]], '4': [[1, 1], [1, 1]], '6': [[1, 1, 1], [1, 1]], '8': [[1, 1, 1, 1], [1, 1]],
    '9': [[1, 1, 1], [1, 1, 1]], '12': [[1, 1, 1, 1], [1, 1, 1]], '16': [[1, 1, 1, 1], [1, 1, 1, 1]] };
  var TYPES = ['candle', 'life', 'hollow', 'volcandle', 'weave', 'heikin', 'bars', 'highlow', 'line', 'linemk', 'step', 'area', 'hlcarea', 'baseline', 'columns', 'renko', 'lbreak', 'kagi', 'pnf', 'range'];
  /* owner 2026-12-21 (Omid Dabbaghchi Mokri): each chart type has its own icon, shown in the type list and on the
     toolbar buttons of the starred types, as TradingView shows them */
  var TYIC = {
    candle: IC.candle,
    hollow: '<path d="M7 3v4M7 16v5M17 3v3M17 13v8"/><rect x="4.5" y="7" width="5" height="9" rx="1"/><rect x="14.5" y="6" width="5" height="7" rx="1" fill="currentColor" fill-opacity=".85"/>',
    volcandle: '<path d="M6 4v16M17 3v18"/><rect x="4.5" y="8" width="3" height="8" rx=".8"/><rect x="13" y="6" width="8" height="9" rx="1"/>',
    /* «جان روند» (life.js, lifeview.js): the half line in steps, the candles over it (Omid Dabbaghchi Mokri, 2026-12-25) */
    life: '<path d="M2.5 20.5h6v-5h6v-5h7" stroke-opacity=".6"/><path d="M5.5 9.5v8M11.5 5v8M17.5 1.5V8"/><rect x="4" y="11" width="3" height="5" rx=".8" fill="currentColor"/><rect x="10" y="6.5" width="3" height="5" rx=".8" fill="currentColor"/><rect x="16" y="3" width="3" height="4" rx=".8" fill="currentColor"/>',
    /* «تار و پود» (tarpod.js, weave.js): the thread over the woven rows (Omid Dabbaghchi Mokri, 2026-12-24) */
    weave: '<path d="M10 8h4M8 11h8M6.5 14h11M9 17h6" stroke-opacity=".55"/><path d="m2.5 15 4-9 5 13 5-12 5 5"/>',
    heikin: '<path d="M7 4v16M17 3v16"/><rect x="4.5" y="9" width="5" height="8" rx="1"/><rect x="14.5" y="5" width="5" height="9" rx="1"/><path d="M9.5 9 14.5 5" stroke-dasharray="1.5 2"/>',
    bars: '<path d="M8 3v18M5 7h3M8 16h3M16 5v14M13 9h3M16 13h3"/>',
    highlow: '<rect x="4.5" y="5" width="5" height="12" rx="1"/><rect x="14.5" y="8" width="5" height="11" rx="1"/>',
    line: '<path d="m3 17 5-6 4 3 5-7 4 3"/>',
    linemk: '<path d="m3 17 5-6 4 3 5-7 4 3"/><circle cx="8" cy="11" r="1.6" fill="currentColor"/><circle cx="12" cy="14" r="1.6" fill="currentColor"/><circle cx="17" cy="7" r="1.6" fill="currentColor"/>',
    step: '<path d="M3 18h4v-6h5v3h4V7h5"/>',
    area: '<path d="m3 16 5-6 4 3 5-7 4 3"/><path d="m3 16 5-6 4 3 5-7 4 3v12H3z" fill="currentColor" fill-opacity=".25" stroke="none"/>',
    hlcarea: '<path d="m3 11 5-5 4 2 5-4 4 2M3 18l5-4 4 2 5-5 4 2"/><path d="m3 11 5-5 4 2 5-4 4 2v7l-4-2-5 5-4-2-5 4z" fill="currentColor" fill-opacity=".22" stroke="none"/>',
    baseline: '<path d="M3 12h18" stroke-dasharray="2 2"/><path d="m3 15 4-5 4 6 4-9 6 4"/>',
    columns: '<path d="M4 20h16"/><rect x="5" y="12" width="3" height="8"/><rect x="10.5" y="7" width="3" height="13"/><rect x="16" y="10" width="3" height="10"/>',
    renko: '<rect x="3" y="14" width="5" height="5"/><rect x="9.5" y="9" width="5" height="5"/><rect x="16" y="4" width="5" height="5" fill="currentColor" fill-opacity=".85"/>',
    lbreak: '<rect x="3" y="12" width="5" height="8"/><rect x="9.5" y="6" width="5" height="8"/><rect x="16" y="9" width="5" height="10" fill="currentColor" fill-opacity=".85"/>',
    kagi: '<path d="M4 19v-8h5v5h5V5h6v9" /><path d="M14 5v8" stroke-width="3"/>',
    pnf: '<path d="m4 5 4 4M8 5 4 9M4 11l4 4M8 11l-4 4"/><circle cx="16" cy="8" r="2.4"/><circle cx="16" cy="15" r="2.4"/>',
    range: '<rect x="3" y="13" width="4.5" height="6" rx=".8"/><rect x="9.75" y="9" width="4.5" height="6" rx=".8"/><rect x="16.5" y="5" width="4.5" height="6" rx=".8" fill="currentColor" fill-opacity=".85"/>'
  };
  Object.keys(TYIC).forEach(function (k) { IC['ty_' + k] = TYIC[k]; });
  var XFORM = { renko: 1, lbreak: 1, kagi: 1, pnf: 1, range: 1 };          /* rebuilt from price alone (time only orders them) */
  var TFS = { T: ['1T', '10T', '100T', '1000T'], s: ['1s', '5s', '10s', '15s', '20s', '30s', '45s'], m: ['1m', '2m', '3m', '5m', '10m', '15m', '30m', '45m'], h: ['1h', '2h', '3h', '4h', '6h', '8h', '12h'], d: ['1d', '3d', '1w', '1M', '3M', '6M', '12M'] };   /* TradingView's list, plus the site's own extra ones */
  function hasLogo(s) { return !P._logoFresh || (P.hasLogo ? P.hasLogo(s) : P._logoSet.has(s)); }      /* site rule: no coin without its own logo */
  function newChart(sym) { return { sym: sym || 'BTC', tf: '1d', type: 'candle', inds: [{ id: 'kvol', p: I.params('kvol', {}), u: P.uid() }], scale: { mode: 0, auto: 1 } }; }
  function homeSym() { var q = P.fx ? P.fx.cur() : 'IRT'; return q === 'IRT' || q === 'USD' ? 'BTC' : 'BTC_' + P.fx.sq(q); }
  function defaults() {
    return { v: 1, layout: '1', active: 0, sync: { sym: false, tf: false, cross: true, time: false, range: false, ind: false }, charts: [newChart(homeSym())],
      tz: 'local', cal: 'greg', side: null, fav: ['1d'], fv: 2, tyf: [],      /* owner 2026-12-13: like TradingView, the toolbar starts with the daily only; the trader stars the rest */
      /* owner 2026-12-05: the site opens on the Retro Trading look, and the events under the chart are the dollar's
         own red ones. Both stay the visitor's to change (settings → appearance, and the chips in the calendar panel);
         this is only where a chart starts for someone who has not set anything yet. */
      ev: { on: 1, imp: ['H'], cur: ['USD'] }, keep: 0, magnet: 0, mg0: 1, sound: 1, saver: null, name: '', look: look0() };
  }
  function tpSane(t) {                              /* box size (0 = automatic ATR 14), reversal boxes, lines */
    var o = {}, b = +t.box, r = t.rev | 0, l = t.lines | 0;
    if (b > 0 && b < 1e12) o.box = b; if (r >= 1 && r <= 10) o.rev = r; if (l >= 1 && l <= 10) o.lines = l;
    return o;
  }
  /* the strategy on a chart (the docked Strategy Tester): its id, its inputs and its properties, numbers only */
  function stratSane(x) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !/^[a-z][a-z0-9_]{0,23}$/.test(x.id)) return null;
    var num = function (o) { var r = {}; if (o && typeof o === 'object') Object.keys(o).slice(0, 40).forEach(function (k) { if (/^[a-z][a-z0-9_]{0,15}$/i.test(k) && isFinite(+o[k])) r[k] = +o[k]; }); return r; };
    var o = { id: x.id, q: num(x.q), pr: num(x.pr) };
    if (x.pr && (x.pr.dir === 'long' || x.pr.dir === 'short' || x.pr.dir === 'both')) o.pr.dir = x.pr.dir;
    return o;
  }
  function sane(s) {                                /* storage and shared links are untrusted: keep only what we know */
    var D = defaults(); if (!s || typeof s !== 'object') return D;
    var o = D;
    if (LAYOUTS[s.layout]) o.layout = s.layout;
    if (s.sync && typeof s.sync === 'object') ['sym', 'tf', 'cross', 'time', 'range', 'ind'].forEach(function (k) { o.sync[k] = !!s.sync[k]; });
    if (s.sz && typeof s.sz === 'object') Object.keys(LAYSZ).forEach(function (l) {      /* borders the visitor dragged: shares of the width and of the height */
      var z = s.sz[l], ok = function (a, b) { return Array.isArray(a) && a.length === b.length && a.every(function (v) { return typeof v === 'number' && v > 0.02 && v < 50; }); };
      if (z && ok(z[0], LAYSZ[l][0]) && ok(z[1], LAYSZ[l][1])) (o.sz = o.sz || {})[l] = [z[0].slice(), z[1].slice()];
    });
    if (Array.isArray(s.charts) && s.charts.length) o.charts = s.charts.slice(0, 16).map(function (c) {
      var n = newChart(c && SYM_RE.test(c.sym) && hasLogo(c.sym) ? c.sym : 'BTC');
      if (c && P.parseTF(c.tf)) n.tf = c.tf;
      if (c && TYPES.indexOf(c.type) >= 0) n.type = c.type;
      if (c && c.tp && typeof c.tp === 'object') n.tp = tpSane(c.tp);
      if (c && Array.isArray(c.inds)) n.inds = c.inds.filter(function (x) { return x && (I.DEF[x.id] || LAYERS[x.id]); }).map(function (x) { var o = { id: x.id, p: I.DEF[x.id] ? I.params(x.id, x.p) : {}, u: typeof x.u === 'string' ? x.u.slice(0, 16) : P.uid(), off: !!x.off, st: saneSt(x.id, x.st) }, pn = P.Pine && x.pn ? P.Pine.sane(x.pn) : undefined; if (pn) o.pn = pn; if (x.pin === 'l' || x.pin === 'r' || x.pin === 'n') o.pin = x.pin; if (typeof x.pj === 'string' && x.pj) o.pj = x.pj.slice(0, 16); if (x.pm === 'main' || x.pm === 'pane') o.pm = x.pm; return o; });
      if (typeof c.ex === 'string' && ['coinbase', 'bybit', 'okx', 'kraken', 'hyper'].indexOf(c.ex) >= 0) n.ex = c.ex;
      var sg = stratSane(c && c.strat); if (sg) n.strat = sg;
      if (c && c.scale) n.scale = { mode: [0, 1, 2, 3].indexOf(c.scale.mode) >= 0 ? c.scale.mode : 0, auto: 1, inv: c.scale.inv ? 1 : 0 };  /* a manual price range is never stored, so a restored auto:0 would pin the series to the pane edge and the chart would look empty */
      return n;
    });
    o.active = Math.max(0, Math.min(o.charts.length - 1, s.active | 0));
    if (typeof s.tz === 'string' && s.tz.length < 40) o.tz = s.tz;
    if (s.cal === 'jalali') o.cal = 'jalali';
    /* the side panel always starts folded, so the chart opens at full width */
    /* the old built-in set (saved before fv 2) goes back to the daily only; a set the trader changed is kept */
    if (Array.isArray(s.fav) && (s.fv === 2 || s.fav.join() !== '1s,5s,15s,1m,5m,15m,1h,4h,1d,1w')) { var f = s.fav.filter(function (x) { return typeof x === 'string' && P.parseTF(x); }).slice(0, 40); o.fav = f; }
    if (Array.isArray(s.tyf)) o.tyf = s.tyf.filter(function (t, i, L) { return TYPES.indexOf(t) >= 0 && L.indexOf(t) === i; }).slice(0, TYPES.length);   /* starred chart types (Omid Dabbaghchi Mokri) */
    if (s.ev && typeof s.ev === 'object') { o.ev.on = s.ev.on ? 1 : 0; if (Array.isArray(s.ev.imp)) o.ev.imp = s.ev.imp.filter(function (x) { return /^[HMLX]$/.test(x); }); if (Array.isArray(s.ev.cur)) o.ev.cur = s.ev.cur.filter(function (x) { return /^[A-Z]{3}$/.test(x); }); }
    ['keep', 'sound'].forEach(function (k) { if (k in s) o[k] = s[k] ? 1 : 0; });
    /* owner 2026-12-18: the magnet starts off, as in TradingView. A magnet saved before this (mg0) is switched off once; one turned on after it stays on */
    if ('magnet' in s && s.mg0 === 1) o.magnet = s.magnet === 2 ? 2 : s.magnet ? 1 : 0;
    if (['cursor', 'dot', 'arrowc', 'demo'].indexOf(s.cm) >= 0) o.cm = s.cm;
    if (s.tg && typeof s.tg === 'object') { o.tg = {}; ['cur', 'lines', 'fib', 'pat', 'fc', 'shape', 'ann'].forEach(function (g) { if (typeof s.tg[g] === 'string' && /^[a-z0-9]{2,10}$/.test(s.tg[g])) o.tg[g] = s.tg[g]; }); }
    if (P.emoOk && P.emoOk(s.emoji)) o.emoji = s.emoji;
    if (s.life && typeof s.life === 'object' && P.lifeSane) o.life = P.lifeSane(s.life);   /* «جان روند»: its reach and what it shows (Omid Dabbaghchi Mokri) */
    /* the markets opened last, newest first, as TradingView lists them when its search is empty */
    if (Array.isArray(s.rsym)) o.rsym = s.rsym.filter(function (x, i, a) { return typeof x === 'string' && /^[A-Za-z0-9_.:-]{1,40}$/.test(x) && a.indexOf(x) === i; }).slice(0, 12);
    if (Array.isArray(s.emoR)) o.emoR = s.emoR.filter(function (x) { return P.emoOk && P.emoOk(x); }).slice(0, 24);
    /* favourite tools: only names of real tools, and where the visitor left the floating bar */
    if (Array.isArray(s.ftools)) o.ftools = s.ftools.filter(function (x, i, a) { return typeof x === 'string' && (P.TOOLS[x] || /^(cursor|dot|arrowc|demo|eraser)$/.test(x)) && a.indexOf(x) === i; }).slice(0, 24);
    if (s.fbar && isFinite(s.fbar.x) && isFinite(s.fbar.y)) o.fbar = { x: Math.max(0, Math.min(1, +s.fbar.x)), y: Math.max(0, Math.min(1, +s.fbar.y)) };
    if (s.hnd && typeof s.hnd === 'object') o.hnd = { mode: ['minimal', 'transparent', 'normal', 'contrast'].indexOf(s.hnd.mode) >= 0 ? s.hnd.mode : 'transparent', tr: isFinite(s.hnd.tr) ? Math.max(0, Math.min(1, +s.hnd.tr)) : 0.9 };
    if (s.saver === true || s.saver === false) o.saver = s.saver;
    if (typeof s.name === 'string') o.name = s.name.slice(0, 40);
    if (typeof s.darkTh === 'string' && /^[a-z]{2,10}$/.test(s.darkTh)) o.darkTh = s.darkTh;
    o.look = saneLook(s.look);
    return o;
  }
  /* ---------------------------------------------------------------- the chart's look: colours, grid, crosshair, font, scales.
     One set for every chart of the workspace, kept with the workspace (so a shared link carries it too). */
  var FONTS = [['sans', 'Vazirmatn, "Space Grotesk", Tahoma, sans-serif'], ['serif', 'Vazirmatn, Georgia, "Times New Roman", serif'], ['mono', 'ui-monospace, SFMono-Regular, Consolas, monospace'], ['tv', '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, Vazirmatn, sans-serif']];
  /* owner 2026-12-15: in English the chart's default face is TradingView's own (the 'tv' stack); other languages keep theirs */
  function chartFont(L) { return L.font === 0 && LANG === 'en' ? FONTS[3][1] : FONTS[L.font][1]; }
  var LOOK0 = {
    theme: 'dark', bg: '#0b0b0c', bg2: '', text: '#b8b8b2', font: 0, fsize: 11,
    up: '#34d399', dn: '#ff5a4d', body: 1, border: 1, wick: 1, hollow: 0, bcol: '', wcol: '', line: '#f7931a', lw: 2,
    grid: '#ffffff', ga: 3.5, gv: 1, gh: 1, gs: 0,
    cross: 0, ccol: '#f7931a', cw: 1, cdash: 1, clab: 1,
    wm: 0, wmt: '', wmsize: 44, wmcol: '#ffffff', wma: 6,
    last: 1, lastLab: 1, hilo: 0, lpct: 1, pscale: 'right', border2: 1, cmode: 'std',
    mtop: 8, mbot: 8, space: 7, roff: 8, sec: 0, tsBorder: 1,
    scroll: 1, zoom: 1, kinetic: 1, pinch: 1,
    /* TradingView's own Settings dialog (2026-12-12). Every new option starts where the chart already was, so nothing
       changes on a chart until its owner changes it. '' colours follow the colour next to them (body, grid, text). */
    pc: 0, bu: '', bd: '', wu: '', wd: '', prec: -1,
    sLogo: 1, sTitle: 1, sTm: 'name', sMkt: 1, sVals: 1, sChg: 1, sVol: 1, sDay: 0, sBuy: 0,
    iTitle: 1, iInp: 0, iVals: 0, iBg: 0, iBga: 50, lkv: 2,
    sCur: 'always', sAL: 'hidden', lock: 0, lockR: 0, noOv: 1, plus: 0, cd: 1, sName: 0, plc: '', pls: 2, plw: 1, symV: 'scale', indL: 'v', hlc: '', bam: 'h', bidc: '#2962ff', askc: '#f23645',
    dow: 0, dfmt: 'auto', h12: 0,
    gvc: '', ghc: '', sepc: '', slc: '', navb: 'hidden', paneb: 'hidden',
    tPos: 1, t1c: 0, tSnd: 1, tVol: 50, tSound: 'thin', tRej: 0, tRev: 1, tCtl: 'hover', tProj: 1, tPnl: 1, tPnlP: 'pct', tPnlB: 'pct', tExe: 1, tExeL: 0, tExt: 0, tAlign: 'center', tSnap: 1,
    aLines: 1, aCol: '#f7931a', aAct: 1, aVol: 100, aHide: 1,
    evFut: 0, evBrk: 0, evBc: '#787b86', newsN: 1, ideasOf: 'posts', sBrk: 0, sBc: '#4a6fd8'
  };
  var BOOL2 = ['lpct', 'pc', 'sLogo', 'sTitle', 'sMkt', 'sVals', 'sChg', 'sVol', 'sDay', 'sBuy', 'iTitle', 'iInp', 'iVals', 'iBg', 'lock', 'noOv', 'plus', 'cd', 'sName', 'dow', 'h12',
    'tPos', 't1c', 'tSnd', 'tRej', 'tRev', 'tProj', 'tPnl', 'tExe', 'tExeL', 'tExt', 'tSnap', 'aLines', 'aAct', 'aHide', 'evFut', 'evBrk', 'newsN', 'sBrk'];
  var VIS3 = ['always', 'hover', 'hidden'], DFMTS = ['auto', 'dMy', 'Mdy', 'dmy', 'mdy', 'ymd'], PNLM = ['money', 'pct', 'ticks'], SOUNDS = ['thin', 'bell', 'pop', 'chime', 'ding'];
  var THEMES = {
    /* TradingView's own dark chart: black pane, its two candle colours, dotted grid, dashed grey crosshair, its font */
    tv: { bg: '#000000', bg2: '', text: '#d1d4dc', up: '#089981', dn: '#f23645', grid: '#f2f2f2', ga: 6, gs: 1, ccol: '#9598a1', cdash: 3, wmcol: '#d1d4dc', line: '#2962ff', font: 3, fsize: 12 },
    dark: {}, midnight: { bg: '#0b1120', bg2: '#0d1830', text: '#c9d1d9', grid: '#8ea3b8', ga: 6 },
    navy: { bg: '#0c0e1b', bg2: '', text: '#b2b5be', up: '#2962ff', dn: '#f7256f', grid: '#4a5578', ga: 10, ccol: '#9598a1', wmcol: '#d1d4dc', line: '#2962ff' },
    paper: { bg: '#fbfaf7', bg2: '', text: '#3a3a36', grid: '#111111', ga: 7, up: '#089981', dn: '#f23645', ccol: '#6b7280', wmcol: '#111111' },
    light: { bg: '#ffffff', bg2: '', text: '#2a2a28', grid: '#000000', ga: 8, up: '#089981', dn: '#f23645', ccol: '#9598a1', wmcol: '#000000' },
    /* ten more, each a whole look: background (and its lower shade), text, the two candle colours, grid, crosshair,
       line. Chosen for long sessions: no pure white on pure black, and the two candle colours stay apart for the
       common forms of colour blindness wherever the theme allows it. */
    obsidian: { bg: '#07080a', bg2: '#0e1014', text: '#a9adb6', up: '#26a69a', dn: '#ef5350', grid: '#9aa4b2', ga: 4, ccol: '#7d8590', line: '#26a69a' },
    aurora: { bg: '#061018', bg2: '#0a1f2b', text: '#b7d1d8', up: '#3df5c5', dn: '#ff5fa2', grid: '#3df5c5', ga: 5, ccol: '#7bdff2', line: '#3df5c5' },
    cyber: { bg: '#0a0614', bg2: '#170a2b', text: '#c8b6ff', up: '#00f0ff', dn: '#ff2bd6', grid: '#7a5cff', ga: 9, ccol: '#f5ee30', line: '#00f0ff' },
    ocean: { bg: '#041423', bg2: '#062238', text: '#a9c4d9', up: '#38bdf8', dn: '#fb923c', grid: '#38bdf8', ga: 6, ccol: '#7dd3fc', line: '#38bdf8' },
    emerald: { bg: '#03110b', bg2: '#062016', text: '#9fd8b7', up: '#22e58b', dn: '#e5484d', grid: '#22e58b', ga: 5, ccol: '#22e58b', line: '#22e58b' },
    gold: { bg: '#100c05', bg2: '#1b1407', text: '#d8c9a3', up: '#f7c948', dn: '#b45309', grid: '#f7c948', ga: 5, ccol: '#f7c948', line: '#f7c948' },
    arctic: { bg: '#f4f7fa', bg2: '#e9eef4', text: '#33414f', up: '#0e9f9a', dn: '#d9485f', grid: '#33414f', ga: 7, ccol: '#64748b', wmcol: '#33414f', line: '#2563eb' },
    crimson: { bg: '#0f0709', bg2: '#1a0a0e', text: '#d6b8bd', up: '#e2e8f0', dn: '#e11d48', grid: '#e11d48', ga: 5, ccol: '#fb7185', line: '#e11d48' },
    galaxy: { bg: '#0b0720', bg2: '#150d38', text: '#c4b5fd', up: '#a78bfa', dn: '#f472b6', grid: '#a78bfa', ga: 7, ccol: '#c4b5fd', line: '#a78bfa' },
    retro: { bg: '#000000', bg2: '', text: '#33ff66', up: '#33ff66', dn: '#ff3b30', grid: '#33ff66', ga: 9, ccol: '#ffcc00', line: '#33ff66' },
    glass: { bg: '#10141c', bg2: '#1b2230', text: '#c3cad6', up: '#7ee0c3', dn: '#f08aa0', grid: '#c3cad6', ga: 5, ccol: '#9fb0c8', line: '#8ab4ff' },
    /* owner 2026-12-15: «Coin_Kurd», colours read from the owner's own chart: navy fading to black, blue and magenta candles, green scale,
       dotted last-price line, navy High and Low labels. One of the list, never the default */
    coinkurd: { bg: '#031825', bg2: '#000000', text: '#00d58b', up: '#4261be', dn: '#d00375', grid: '#4261be', ga: 0, gs: 0, ccol: '#8f9cb3', cdash: 3, wmcol: '#4261be', line: '#4261be', font: 3, fsize: 12, pls: 1, hlc: '#142e61' }
  };
  var THEME_LIST = [['tv', 'thTv'], ['coinkurd', 'thCk'], ['dark', 'thDark'], ['navy', 'thNavy'], ['midnight', 'thMid'], ['obsidian', 'thObs'], ['aurora', 'thAur'], ['cyber', 'thCyb'], ['ocean', 'thOce'], ['emerald', 'thEme'],
    ['gold', 'thGold'], ['crimson', 'thCri'], ['galaxy', 'thGal'], ['retro', 'thRet'], ['glass', 'thGla'], ['arctic', 'thArc'], ['paper', 'thPaper'], ['light', 'thLight']];
  /* how a candle gets its colour: by its own direction, or by a rule read from the bars (see cmBuild) */
  var CMODES2 = ['std', 'vol', 'rsi', 'trend', 'mom'];
  function hex(v, d) { return /^#[0-9a-fA-F]{6}$/.test(v) ? v : d; }
  function rng(v, lo, hi, d) { v = +v; return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }
  /* the look a chart starts with. LOOK0 itself stays the dark theme (THEMES.dark is empty and reads from it), so the
     starting point is built on top of it rather than written into it. */
  function look0() { return Object.assign({}, LOOK0, THEMES.tv, { theme: 'tv' }); }
  /* the look the page started with before 2026-12-12 (Retro): a workspace still holding it untouched moves to TradingView's, once */
  function lookRetro0() { return Object.assign({}, LOOK0, THEMES.retro, { theme: 'retro' }); }
  function saneLook(o) {
    if (!o || typeof o !== 'object') return look0();
    var L = Object.assign({}, LOOK0);
    if (THEMES[o.theme]) L.theme = o.theme;
    ['bg', 'text', 'up', 'dn', 'line', 'grid', 'ccol', 'wmcol'].forEach(function (k) { L[k] = hex(o[k], L[k]); });
    ['bg2', 'bcol', 'wcol'].forEach(function (k) { L[k] = o[k] === '' || o[k] == null ? '' : hex(o[k], ''); });
    ['body', 'border', 'wick', 'hollow', 'gv', 'gh', 'clab', 'last', 'lastLab', 'border2', 'sec', 'tsBorder', 'scroll', 'zoom', 'kinetic', 'pinch'].forEach(function (k) { if (k in o) L[k] = o[k] ? 1 : 0; });
    L.font = [0, 1, 2, 3].indexOf(o.font | 0) >= 0 ? o.font | 0 : 0;
    L.gs = [0, 1, 2].indexOf(o.gs | 0) >= 0 ? o.gs | 0 : 0;
    L.cross = [0, 1, 2].indexOf(o.cross | 0) >= 0 ? o.cross | 0 : 0;
    L.cdash = [0, 1, 2, 3, 4].indexOf(o.cdash | 0) >= 0 ? o.cdash | 0 : 1;
    L.pscale = ['auto', 'right', 'left', 'both', 'none'].indexOf(o.pscale) >= 0 ? o.pscale : 'right';
    L.cmode = 'std';                     /* every candle takes its own colour from its own open and close, as in TradingView; the old colour modes (trend, volume, RSI, momentum) are gone, also from saved workspaces */
    L.fsize = rng(o.fsize, 9, 20, 11) | 0; L.ga = rng(o.ga, 0, 40, 3.5); L.cw = rng(o.cw, 1, 4, 1) | 0;
    L.wmsize = rng(o.wmsize, 16, 140, 44) | 0; L.wma = rng(o.wma, 0, 60, 6);
    L.lw = rng(o.lw, 1, 6, 2) | 0; L.mtop = rng(o.mtop, 0, 40, 8); L.mbot = rng(o.mbot, 0, 40, 8);
    L.space = rng(o.space, 1, 60, 7); L.roff = rng(o.roff, 0, 300, 8);
    L.wmt = typeof o.wmt === 'string' ? o.wmt.replace(/[<>]/g, '').slice(0, 40) : '';
    /* the TradingView Settings dialog */
    ['bu', 'bd', 'wu', 'wd', 'gvc', 'ghc', 'sepc', 'slc', 'plc', 'hlc'].forEach(function (k) { L[k] = o[k] === '' || o[k] == null ? '' : hex(o[k], ''); });
    ['bidc', 'askc', 'aCol', 'evBc', 'sBc'].forEach(function (k) { L[k] = hex(o[k], L[k]); });
    if (L.bcol && !L.bu && !L.bd) L.bu = L.bd = L.bcol; if (L.wcol && !L.wu && !L.wd) L.wu = L.wd = L.wcol; L.bcol = L.wcol = '';   /* one border or wick colour (before 2026-12-12) becomes the up and down pair */
    BOOL2.forEach(function (k) { if (k in o) L[k] = o[k] ? 1 : 0; });
    /* 2026-12-12: indicator Inputs and Values in the status line start off (owner's choice); looks saved before keep nothing of them */
    if (!(o.lkv >= 2)) { L.iInp = 0; L.iVals = 0; }
    function en(k, a) { if (a.indexOf(o[k]) >= 0) L[k] = o[k]; }
    en('sTm', ['name', 'desc', 'ticker']); ['sCur', 'sAL', 'navb', 'paneb', 'tCtl'].forEach(function (k) { en(k, VIS3); });
    en('symV', ['scale', 'pct']); en('indL', ['v', 'nv', 'h']); en('bam', ['h', 'v', 'vl']); en('dfmt', DFMTS); en('tPnlP', PNLM); en('tPnlB', PNLM);
    en('tAlign', ['left', 'center', 'right']); en('tSound', SOUNDS); en('ideasOf', ['posts', 'sigs']);
    L.prec = o.prec == null ? -1 : rng(o.prec, -1, 12, -1) | 0; L.iBga = rng(o.iBga, 0, 100, 50); L.lockR = rng(o.lockR, 0, 1e15, 0); L.pls = rng(o.pls, 0, 4, 2) | 0; L.plw = rng(o.plw, 1, 4, 1) | 0;
    L.tVol = rng(o.tVol, 0, 100, 50); L.aVol = rng(o.aVol, 0, 100, 100); L.hilo = rng(o.hilo, 0, 2, 0) | 0; L.wm = rng(o.wm, 0, 2, 0) | 0;
    /* owner 2026-12-15, as on TradingView: every chart shows the High and Low of the screen on the price scale, and under the last price its change in percent and the countdown; looks saved before get them once */
    if (!(o.lkv >= 3)) { L.hilo = L.hilo || 1; L.cd = 1; L.lpct = 1; }
    /* owner 2026-12-15: the currency and unit under the price scale shows for everyone, as on TradingView; looks saved before get it once */
    if (!(o.lkv >= 4)) L.sCur = 'always';
    /* owner 2026-12-19: the H and L labels of the screen's high and low are off by default (they stay in Settings); looks saved before turn them off once */
    if (!(o.lkv >= 5)) L.hilo = 0; L.lkv = 5;
    return L;
  }
  function rgba(hx, a) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hx || ''); return m ? 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')' : hx; }
  function LK() { return st.look; }
  function upC() { return st.look.up; }
  function dnC() { return st.look.dn; }
  /* used by sane() below, so they are set before the saved state is read */
  var HEX = /^#[0-9a-f]{6}$/i, SRCS = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'], WIDTHS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8], SRCOK = Object.create(null);
  /* the TV channel (/tv/) shows one chart in a frame: it hands the chart over itself (?tv=1) and nothing of it is saved,
     so a visitor's own /market/ is never touched */
  var TVM = null; if (/[?&]tv=1(?:&|$)/.test(location.search) && window.parent !== window) { try { TVM = window.parent.__ekTVState || null; } catch (e) { TVM = null; } }
  var st = sane(TVM || S.get('ek_pro', null));
  /* 2026-12-05: the default indicator is Kurdistani Volume. A chart still holding only the old default (Style Cycle,
     untouched) gets the new one, once; Style Cycle stays in the list under Coin_Kurd */
  try {
    if (!TVM && !S.get('ek_kvol_def', 0)) {
      var mig = 0;
      st.charts.forEach(function (c) { var x = c.inds; if (x.length === 1 && x[0].id === 'ksc' && !x[0].off && JSON.stringify(I.params('ksc', x[0].p)) === JSON.stringify(I.params('ksc', {}))) { c.inds = [{ id: 'kvol', p: I.params('kvol', {}), u: P.uid() }]; mig = 1; } });
      if (mig) S.set('ek_pro', st);
      S.set('ek_kvol_def', 1);
    }
  } catch (e) { }
  /* 2026-12-12: TradingView's look is the page's look. A workspace still on the old untouched start (Retro) moves to it, once */
  try {
    if (!TVM && !S.get('ek_tvlook', 0)) {
      if (JSON.stringify(st.look) === JSON.stringify(saneLook(lookRetro0()))) { st.look = look0(); S.set('ek_pro', st); }
      S.set('ek_tvlook', 1);
    }
  } catch (e) { }
  /* the site menu's USD | USDT moved the page's currency since the last visit: saved dollar or tether charts follow it, as a pick here would */
  try { var mv = P.fx && P.fx.moved && P.fx.moved(); if (mv) st.charts.forEach(function (c) { var n = swapSym(c.sym, mv); if (n !== c.sym && SYM_RE.test(n)) c.sym = n; }); } catch (e) { }
  P.handle = st.hnd || { mode: 'transparent', tr: 0.9 };
  /* drawings (owner 2026-12-13: «نباید که حذف بشه»): one list per symbol, kept in 16 keys ek_pd_0 … ek_pd_f, each
     {SYM: {L: [drawing…], X: {id: deleted at}}}. Every drawing carries u, when it last changed, so two copies of a key
     (another tab, another device through the account) are joined by assets/account/merge.js and nothing is lost. The
     drawing's own geometry cache (_g and friends) is never stored. The old single key ek_pro_draw is read, never changed. */
  var MG = self.EKMerge, DKEYS = '0123456789abcdef'.split('').map(function (c) { return 'ek_pd_' + c; });
  function bucketOf(sym) { var hh = 0; for (var i = 0; i < sym.length; i++) hh = (hh * 31 + sym.charCodeAt(i)) >>> 0; return 'ek_pd_' + (hh & 15).toString(16); }
  function stripJ(x) { return JSON.parse(JSON.stringify(x, function (k, v) { return k.charAt(0) === '_' ? undefined : v; })); }
  function sameDraw(a, b) { var x = stripJ(a), y = stripJ(b); delete x.u; delete y.u; return MG.stable(x) === MG.stable(y); }
  function lsRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var DRAW = {}, DBASE = {}, DLAST = {}, legacySeen = S.get('ek_pd_seen_cache', '');
  function readBucket(k, raw) {
    DLAST[k] = raw; var o = {}; try { o = raw ? JSON.parse(raw) : {}; } catch (e) { o = {}; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) o = {};
    Object.keys(DBASE).forEach(function (s) { if (bucketOf(s) === k && !o[s]) { delete DBASE[s]; delete DRAW[s]; } });
    Object.keys(o).forEach(function (s) {
      var r = o[s]; if (!SYM_RE.test(s) || !r || !Array.isArray(r.L)) return;
      DBASE[s] = { L: r.L, X: r.X && typeof r.X === 'object' ? r.X : {} };
      var L = r.L.map(cleanDraw).filter(Boolean); if (L.length) DRAW[s] = L; else delete DRAW[s];
    });
  }
  /* what an older copy of the page left in ek_pro_draw joins the lists once (a drawing deleted here since stays deleted) */
  function takeLegacy() {
    var raw = lsRaw('ek_pro_draw'); if (!raw || !MG) return false;
    var f = MG.fp(raw); if (f === legacySeen) return false;
    var o = null; try { o = JSON.parse(raw); } catch (e) { }
    legacySeen = f; S.set('ek_pd_seen_cache', f);
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    var got = false;
    Object.keys(o).forEach(function (s) {
      if (!SYM_RE.test(s) || !Array.isArray(o[s])) return;
      var L = DRAW[s] || [], have = {}, X = (DBASE[s] && DBASE[s].X) || {};
      L.forEach(function (x) { have[x.id] = 1; });
      o[s].map(cleanDraw).filter(Boolean).forEach(function (x) { if (!have[x.id] && X[x.id] == null) { L.push(x); have[x.id] = 1; got = true; } });
      if (L.length) DRAW[s] = L;
    });
    return got;
  }
  if (MG) { DKEYS.forEach(function (k) { readBucket(k, lsRaw(k)); }); }
  else { DRAW = S.get('ek_pro_draw', {}); if (!DRAW || typeof DRAW !== 'object' || Array.isArray(DRAW)) DRAW = {}; }
  var legacyNew = MG ? takeLegacy() : false;
  var saveT = null, saved = true, stLast = lsRaw('ek_pro');
  /* owner 2026-12-13: a chart's work must never be lost. Every save also goes to IndexedDB (far more room than
     localStorage), stamped with its time; on the next visit the newer copy wins, so a full localStorage or a half write
     loses nothing. A save waiting for its timer is written at once when the page is hidden or closed. */
  var IDB = null;
  function idb() {
    if (IDB) return IDB;
    IDB = new Promise(function (ok, no) {
      try { var r = indexedDB.open('ek_pro_keep', 1); r.onupgradeneeded = function () { r.result.createObjectStore('kv'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }
      catch (e) { no(e); }
    });
    IDB.catch(function () { });
    return IDB;
  }
  function idbPut(v) { idb().then(function (db) { try { db.transaction('kv', 'readwrite').objectStore('kv').put(v, 'ws'); } catch (e) { } }, function () { }); }
  function idbGet() { return idb().then(function (db) { return new Promise(function (ok) { try { var q = db.transaction('kv').objectStore('kv').get('ws'); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; } catch (e) { ok(null); } }); }, function () { return null; }); }
  /* write the drawings: each symbol's list gets its change times and deletion marks, then is joined with what is on disk now
     (another tab or the account may have written since) */
  function writeDraws(at) {
    if (!MG) return S.set('ek_pro_draw', DRAW);
    var by = {}, ok = true, moved = [];
    Object.keys(DRAW).concat(Object.keys(DBASE)).forEach(function (s) {
      if (!SYM_RE.test(s)) return;
      var k = bucketOf(s); by[k] = by[k] || {}; if (by[k][s]) return;
      var base = DBASE[s] || { L: [], X: {} }, bid = {}, X = {}, cur = DRAW[s] || [], here = {};
      base.L.forEach(function (x) { if (x && x.id != null) bid[x.id] = x; });
      Object.keys(base.X).forEach(function (i) { X[i] = base.X[i]; });
      var L = cur.map(function (x) { var y = stripJ(x), b = bid[x.id]; y.u = b && sameDraw(b, y) && +b.u ? +b.u : at; x.u = y.u; here[x.id] = 1; return y; });
      base.L.forEach(function (x) { if (x && x.id != null && !here[x.id]) X[x.id] = at; });
      by[k][s] = { L: L, X: X };
    });
    Object.keys(by).forEach(function (k) {
      var disk = lsRaw(k), mine = MG.stable(by[k]), m = MG.mergeDraw(disk, mine);
      if (m !== disk) { try { localStorage.setItem(k, m); } catch (e) { ok = false; return; } }
      var before = MG.stable(Object.keys(by[k]).reduce(function (o, s) { o[s] = (DRAW[s] || []).map(stripJ); return o; }, {}));
      readBucket(k, m);
      var after = MG.stable(Object.keys(by[k]).reduce(function (o, s) { o[s] = (DRAW[s] || []).map(stripJ); return o; }, {}));
      if (before !== after) moved.push(k);
    });
    if (moved.length) redrawAll();
    return ok;
  }
  function redrawAll() { cells.forEach(function (c) { if (c.drawer) c.drawer.update(); c.ovl.update(); }); emit('draws', null); }
  function writeNow() {
    clearTimeout(saveT); saveT = null;
    if (TVM) return;
    var at = Date.now(), ok1 = S.set('ek_pro', st), ok2 = writeDraws(at);
    if (ok1) stLast = lsRaw('ek_pro');
    if (ok1 && ok2) S.set('ek_pro_at_cache', at);
    idbPut({ at: at, st: st, draw: DRAW });
    saved = true; paintSaved(ok1 && ok2 ? 'ok' : 'err');
  }
  /* another tab or the account changed the saved copy while this page was open: take it in (nothing unsaved is waiting
     here, so nothing of this page's is lost; with a change waiting, the write joins the two) */
  function absorb(why) {
    if (!MG) return;
    if (saveT) { writeNow(); }
    else {
      var moved = false;
      DKEYS.forEach(function (k) { var raw = lsRaw(k); if (raw !== DLAST[k]) { readBucket(k, raw); moved = true; } });
      if (takeLegacy()) { moved = true; save(); }
      if (moved) redrawAll();
    }
    var raw = lsRaw('ek_pro');
    if (raw && raw !== stLast && !saveT) {
      stLast = raw; var ns = null; try { ns = sane(JSON.parse(raw)); } catch (e) { }
      if (ns && JSON.stringify(ns) !== JSON.stringify(st) && grid) { st = ns; buildGrid(); cfgReset(); }
    }
  }
  function save() {
    trackCfg();
    saved = false; paintSaved();
    clearTimeout(saveT); saveT = setTimeout(writeNow, 350);
  }
  function flushSave() { if (saveT) writeNow(); }
  addEventListener('pagehide', flushSave);
  d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'hidden') flushSave(); else absorb('back'); });
  addEventListener('pageshow', function (e) { if (e.persisted) absorb('back'); });
  addEventListener('ek:sync', function (e) { var c = (e.detail && e.detail.changed) || []; if (c.some(function (k) { return /^ek_pd_|^ek_pro(_draw)?$/.test(k); })) absorb('account'); });
  function paintSaved(x) { var e = $('#pm-saved'); if (!e) return; e.className = 'pm-saved ' + (x || (saved ? 'ok' : 'wait')); e.textContent = x === 'err' ? T('saveErr') : saved || x === 'ok' ? T('saved') : T('saving'); }

  /* ---------------------------------------------------------------- shared event bus */
  var bus = {};
  function on(n, f) { (bus[n] = bus[n] || []).push(f); }
  function emit(n) { var a = [].slice.call(arguments, 1); (bus[n] || []).slice().forEach(function (f) { try { f.apply(null, a); } catch (e) { if (window.console) console.error(e); } }); }

  /* ---------------------------------------------------------------- time formatting in the chosen zone */
  var FMT = {};
  function tzName() { return st.tz === 'local' ? undefined : st.tz; }
  function dtf(kind) {
    var key = st.tz + '|' + st.cal + '|' + kind + '|' + (st.look && st.look.h12 ? 1 : 0); if (FMT[key]) return FMT[key];
    var base = st.cal === 'jalali' ? (LANG === 'fa' ? 'fa-IR-u-ca-persian-nu-latn' : 'en-u-ca-persian') : SITE.indexOf(LANG) < 0 && LROW[LANG] ? LROW[LANG][3] + '-u-ca-gregory-nu-latn' : 'en-GB';
    var o = { timeZone: tzName(), hourCycle: st.look && st.look.h12 ? 'h12' : 'h23' };
    if (kind === 'full') { o.year = '2-digit'; o.month = 'short'; o.day = 'numeric'; o.hour = '2-digit'; o.minute = '2-digit'; }
    if (kind === 'fulls') { o.year = '2-digit'; o.month = 'short'; o.day = 'numeric'; o.hour = '2-digit'; o.minute = '2-digit'; o.second = '2-digit'; }
    if (kind === 'date') { o.year = 'numeric'; o.month = 'short'; o.day = 'numeric'; }
    if (kind === 'y') o.year = 'numeric';
    if (kind === 'm') o.month = 'short';
    if (kind === 'd') { o.day = 'numeric'; o.month = 'short'; }
    if (kind === 'dn') o.day = 'numeric';
    if (kind === 'hm') { o.hour = '2-digit'; o.minute = '2-digit'; }
    if (kind === 'hms') { o.hour = '2-digit'; o.minute = '2-digit'; o.second = '2-digit'; }
    if (kind === 'wd') o.weekday = 'short';
    if (kind === 'pS') { o.year = 'numeric'; o.month = 'short'; o.day = 'numeric'; o.weekday = 'short'; }
    if (kind === 'pN') { o.year = 'numeric'; o.month = '2-digit'; o.day = '2-digit'; }
    try { FMT[key] = new Intl.DateTimeFormat(base, o); } catch (e) { o.timeZone = undefined; FMT[key] = new Intl.DateTimeFormat(base, o); }
    return FMT[key];
  }
  function fmtT(t, kind) { try { return dtf(kind || 'full').format(new Date(t * 1000)).replace('Sept', 'Sep'); } catch (e) { return ''; } }
  var LOCS = { fa: 'fa-IR', ckb: 'ckb-IQ', ar: 'ar', en: 'en-GB' }, FMTD = {};
  Object.keys(LROW).forEach(function (k) { if (!LOCS[k]) LOCS[k] = LROW[k][3]; });
  /* dates written in the reader's language (lists, tooltips, logs) */
  function fmtD(t, kind) {
    var key = LANG + '|' + st.tz + '|' + st.cal + '|' + kind, f = FMTD[key];
    if (!f) {
      var o = { timeZone: tzName() }, cal = st.cal === 'jalali' ? 'persian' : 'gregory';
      if (kind === 'day') { o.weekday = 'long'; o.day = 'numeric'; o.month = 'long'; }
      else if (kind === 'date') { o.day = 'numeric'; o.month = 'short'; o.year = 'numeric'; }
      else { o.day = 'numeric'; o.month = 'short'; o.hour = '2-digit'; o.minute = '2-digit'; o.hourCycle = 'h23'; }
      try { f = new Intl.DateTimeFormat(LOCS[LANG] + '-u-ca-' + cal + '-nu-latn', o); } catch (e) { try { o.timeZone = undefined; f = new Intl.DateTimeFormat(LOCS[LANG] + '-u-ca-' + cal, o); } catch (e2) { f = dtf('full'); } }
      FMTD[key] = f;
    }
    try { return f.format(new Date(t * 1000)); } catch (e) { return ''; }
  }
  /* seconds east of UTC in the chosen zone at time t (for day/week boundaries) */
  var OFFF = {};
  function tzOffset(t) {
    t = Math.floor(t || Date.now() / 1000);
    if (st.tz === 'UTC') return 0;
    if (st.tz === 'local') return -new Date(t * 1000).getTimezoneOffset() * 60;
    try {
      var f = OFFF[st.tz] || (OFFF[st.tz] = new Intl.DateTimeFormat('en-US', { timeZone: st.tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
      var p = {}; f.formatToParts(new Date(t * 1000)).forEach(function (x) { p[x.type] = x.value; });
      return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) / 1000 - t) / 60) * 60;
    } catch (e) { return -new Date(t * 1000).getTimezoneOffset() * 60; }
  }
  function tzLabel() {
    if (st.tz === 'UTC') return 'UTC';
    var off = -new Date().getTimezoneOffset();
    if (st.tz !== 'local') { try { var p = new Intl.DateTimeFormat('en-US', { timeZone: st.tz, timeZoneName: 'shortOffset' }).formatToParts(new Date()).filter(function (x) { return x.type === 'timeZoneName'; })[0]; return p ? p.value.replace('GMT', 'UTC') : st.tz; } catch (e) { return st.tz; } }
    var sg = off >= 0 ? '+' : '-', a = Math.abs(off); return 'UTC' + sg + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : '');
  }
  /* a chart let go by a tool that held it (ODM, a drawing): it pans and zooms again exactly as the page's settings say */
  P.chartFree = function (chart) { try { var o = lookOpts(); chart.applyOptions({ handleScroll: o.handleScroll, handleScale: o.handleScale }); } catch (e) { } };
  /* every chart option that the look decides */
  function lookOpts() {
    var L = st.look, dark = !isLight(), gvc = rgba(L.gvc || L.grid, L.ga / 100), ghc = rgba(L.ghc || L.grid, L.ga / 100), bd = L.slc || rgba(L.text, 0.22), rv = L.pscale === 'right' || L.pscale === 'both' || L.pscale === 'auto';
    return {
      layout: { background: L.bg2 ? { type: 'gradient', topColor: L.bg, bottomColor: L.bg2 } : { type: 'solid', color: L.bg },
        textColor: L.text, fontFamily: chartFont(L), fontSize: L.fsize, attributionLogo: false,
        panes: { separatorColor: L.sepc || rgba(L.text, 0.14), separatorHoverColor: rgba(L.ccol, 0.3), enableResize: true } },
      grid: { vertLines: { color: gvc, visible: !!L.gv, style: L.gs | 0 }, horzLines: { color: ghc, visible: !!L.gh, style: L.gs | 0 } },
      rightPriceScale: { visible: rv, alignLabels: !!L.noOv, borderVisible: !!L.border2, borderColor: bd, scaleMargins: { top: L.mtop / 100, bottom: L.mbot / 100 } },
      leftPriceScale: { visible: L.pscale === 'left' || L.pscale === 'both', alignLabels: !!L.noOv, borderVisible: !!L.border2, borderColor: bd, scaleMargins: { top: L.mtop / 100, bottom: L.mbot / 100 } },
      timeScale: { borderColor: bd, borderVisible: !!L.tsBorder, timeVisible: true, secondsVisible: !!L.sec, rightOffset: L.roff, barSpacing: L.space, shiftVisibleRangeOnNewBar: true },
      handleScroll: { mouseWheel: !!L.zoom, pressedMouseMove: !!L.scroll, horzTouchDrag: !!L.scroll, vertTouchDrag: !!L.scroll },
      handleScale: { mouseWheel: !!L.zoom, pinch: !!L.pinch, axisPressedMouseMove: !!L.scroll, axisDoubleClickReset: true },
      kineticScroll: { touch: !!L.kinetic, mouse: false },
      crosshair: { mode: L.cross === 1 ? 2 : L.cross === 2 ? 1 : 0,
        vertLine: { color: rgba(L.ccol, 0.45), width: L.cw, style: L.cdash, visible: L.cross !== 2, labelVisible: !!L.clab, labelBackgroundColor: dark ? rgba(L.ccol, 0.35) : L.ccol },
        horzLine: { color: rgba(L.ccol, 0.45), width: L.cw, style: L.cdash, visible: L.cross !== 2, labelVisible: !!L.clab, labelBackgroundColor: dark ? rgba(L.ccol, 0.35) : L.ccol } }
    };
  }
  function isLight() { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(st.look.bg || ''); if (!m) return false; return (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 140; }
  /* the watermark: the symbol's name behind the candles, or the visitor's own words */
  function setWatermark(cell) {
    var L = st.look, txt = L.wm === 1 || (L.wm === 2 && cell.replay) ? (cell.blind ? '?  ·  ' + tfLabel(cell.blind.base) : L.wmt || P.pair(cell.cfg.sym) + '  ·  ' + tfLabel(cell.cfg.tf)) : '';
    if (cell._wm) { try { cell._wm.detach(); } catch (e) { } cell._wm = null; }
    if (!txt || !LW.createTextWatermark) return;
    try { cell._wm = LW.createTextWatermark(cell.chart.panes()[0], { horzAlign: 'center', vertAlign: 'center', lines: [{ text: txt, color: rgba(L.wmcol, L.wma / 100), fontSize: L.wmsize, fontFamily: chartFont(L) }] }); } catch (e) { }
  }
  function seriesLook(cell) {
    var L = st.look, t = cell.cfg.type, UP = L.up, DN = L.dn, s = cell.main; if (!s) return;
    try {
      if (t === 'bars') s.applyOptions({ upColor: UP, downColor: DN });
      else if (t === 'line' || t === 'linemk' || t === 'step') s.applyOptions({ color: L.line, lineWidth: L.lw });
      else if (t === 'area') s.applyOptions({ lineColor: L.line, topColor: rgba(L.line, 0.32), bottomColor: rgba(L.line, 0.02), lineWidth: L.lw });
      else if (t === 'baseline') s.applyOptions({ topLineColor: UP, bottomLineColor: DN, topFillColor1: rgba(UP, 0.28), topFillColor2: rgba(UP, 0.04), bottomFillColor1: rgba(DN, 0.04), bottomFillColor2: rgba(DN, 0.28) });
      else if (t === 'columns') s.applyOptions({ color: UP });
      else if (t === 'hollow' || t === 'hlc' || t === 'pnf' || t === 'kagi') s.applyOptions({});
      else if (t === 'renko' || t === 'lbreak') s.applyOptions({ upColor: UP, downColor: DN, borderUpColor: L.bu || UP, borderDownColor: L.bd || DN });
      else s.applyOptions({ upColor: L.body ? UP : 'rgba(0,0,0,0)', downColor: L.body ? DN : 'rgba(0,0,0,0)', borderVisible: !!L.border, borderUpColor: L.bu || UP, borderDownColor: L.bd || DN, wickVisible: !!L.wick, wickUpColor: L.wu || UP, wickDownColor: L.wd || DN });
    } catch (e) { }
  }
  /* one tap between light and dark: light is the «light» theme; dark goes back to the dark theme last in use */
  function themeBtn() {
    var b = $('#pm-theme'); if (!b) return; var lt = isLight(), t = T(lt ? 'thToDark' : 'thToLight');
    b.innerHTML = ic(lt ? 'moon' : 'sun'); b.title = t; b.setAttribute('aria-label', t);
  }
  function toggleTheme() {
    var lt = isLight(), to = lt ? (THEMES[st.darkTh] && st.darkTh !== 'light' ? st.darkTh : 'tv') : 'light';
    if (!lt) st.darkTh = st.look.theme;
    st.look = saneLook(Object.assign({}, st.look, THEMES.dark, LOOK0_COL(), THEMES[to], { theme: to }));
    applyLook(true); save(); var tl = THEME_LIST.filter(function (x) { return x[0] === to; })[0]; if (tl) toast(T(tl[1]));
  }
  function applyLook(full) {
    P.handle = st.hnd || { mode: 'transparent', tr: 0.9 };
    de.style.setProperty('--pm-bg', st.look.bg);
    root && root.classList.toggle('pm-light', isLight()); themeBtn();
    cells.forEach(function (c) {
      c.chart.applyOptions(allOpts(c));
      seriesLook(c);
      if (full) c.render(c.replay ? c.replay.i : null);        /* the colour of each candle is decided per bar (hollow, columns, Heikin-Ashi) */
      c.applyPrec(); setWatermark(c); c.legend(); c.chromeUpd();
    });
    save();
  }
  function allOpts(c) { var a = lookOpts(), b = locOpts(c); a.localization = b.localization; a.timeScale = Object.assign({}, a.timeScale, b.timeScale);
    if (c && c.cfg && st.look.pscale !== 'none') (c.cfg.inds || []).forEach(function (x) { if (x.off || !x.pin || x.pin === 'n') return; var k = x.pin === 'l' ? 'leftPriceScale' : 'rightPriceScale'; a[k] = Object.assign({}, a[k], { visible: true }); });   /* a pinned side shows (Omid Dabbaghchi Mokri) */
    if (c && c._vlock != null && a.crosshair) a.crosshair = Object.assign({}, a.crosshair, { vertLine: Object.assign({}, a.crosshair.vertLine, { visible: false, labelVisible: false }) });   /* «Lock vertical cursor line by time» */
    return a; }
  /* the crosshair's time label, written the way TradingView writes it: Thu 18 Dec '26  01:50 */
  function tvStamp(t, sec) {
    var q = {}; try { dtf('pS').formatToParts(new Date(t * 1000)).forEach(function (p) { q[p.type] = p.value; }); } catch (e) { return fmtT(t, 'full'); }
    var d = (q.weekday ? q.weekday + ' ' : '') + (q.day || '') + ' ' + (q.month || '').replace('Sept', 'Sep') + " '" + String(q.year || '').slice(-2);
    return sec >= 86400 ? d : d + '  ' + fmtT(t, st.look.sec || sec < 60 ? 'hms' : 'hm');
  }
  function locOpts(c) {
    return { localization: { timeFormatter: function (t) { var L = st.look, sec = c && c.tfSec ? c.tfSec() : 60; return L.dfmt === 'auto' ? tvStamp(t, sec) : dateStr(t) + (sec >= 86400 ? '' : ' ' + fmtT(t, L.sec || sec < 60 ? 'hms' : 'hm')); }, priceFormatter: null },
      timeScale: { tickMarkFormatter: function (t, type) { return type === 2 && st.look.dow ? fmtT(t, 'wd') + ' ' + fmtT(t, 'dn') : fmtT(t, type === 0 ? 'y' : type === 1 ? 'm' : type === 2 ? 'dn' : type === 4 ? 'hms' : 'hm'); } } };
  }

  /* ---------------------------------------------------------------- overlays: toast, modal, popover menu */
  /* a short note at the bottom; with { label, act } it also carries one button, such as Undo */
  function toast(msg, kind, btn) {
    $$('.pm-toast').forEach(function (x) { if (!x.querySelector('.pm-tx')) x.remove(); });
    var t = h('<div class="pm-toast ' + (kind || '') + '" role="status"><span></span></div>'); $('span', t).textContent = msg; t.dir = RTL() ? 'rtl' : 'ltr';
    if (btn && btn.label) {
      var bt = h('<button type="button" class="pm-tbtn"></button>'); bt.textContent = btn.label; t.classList.add('act');
      bt.onclick = function (e) { e.stopPropagation(); t.remove(); try { btn.act(); } catch (er) { } }; t.appendChild(bt);
    }
    ($('#pro') || d.body).appendChild(t); setTimeout(function () { t.classList.add('on'); }, 10);
    if (kind === 'long' && !st.look.aHide) {                     /* «Automatically hide toasts» off: an alert stays until it is closed */
      var tx = h('<button type="button" class="pm-tbtn pm-tx">✕</button>'); tx.setAttribute('aria-label', T('close')); tx.onclick = function (e) { e.stopPropagation(); t.remove(); }; t.appendChild(tx); t.classList.add('act'); return;
    }
    setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.remove(); }, 400); }, btn ? 8000 : kind === 'long' ? 9000 : 4200);
  }
  var openModal = null;
  function modal(title, body, opts) {
    closeModal(); opts = opts || {};
    var m = h('<div class="pm-modal" role="dialog" aria-modal="true"><div class="pm-mbox' + (opts.wide ? ' wide' : '') + '" dir="' + (RTL() ? 'rtl' : 'ltr') + '" lang="' + TAG() + '">' +
      '<div class="pm-mhead"><b>' + esc(title) + '</b><button type="button" class="pm-ib pm-mx" aria-label="' + esc(T('close')) + '">' + ic('x') + '</button></div><div class="pm-mbody"></div></div></div>');
    var b = $('.pm-mbody', m); if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
    m.addEventListener('mousedown', function (e) { if (e.target === m) closeModal(); });
    $('.pm-mx', m).onclick = closeModal;
    ($('#pro') || d.body).appendChild(m); openModal = m; m._onclose = opts.onclose;
    var f = $('input,select,button:not(.pm-mx)', b); if (f && !opts.nofocus) setTimeout(function () { try { f.focus(); } catch (e) { } }, 30);
    return m;
  }
  function closeModal() { if (openModal) { var m = openModal; openModal = null; m.remove(); if (m._onclose) m._onclose(); } }
  var EMO = ['⭐', '🔥', '💎', '🚀', '📈', '📉', '💰', '🪙', '🥇', '🏦', '🛢️', '⚡', '🎯', '🧠', '👀', '⚠️', '✅', '❤️', '🌍', '🐋', '🤖', '🕒', '📌', '🎁'];
  var EMO_RE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F|\u200D)+\s*/u;
  /* emo: a row of emoji above the name; a tap puts that emoji in front of the name (a list or a category can carry one) */
  function ask(title, value, cb, ph, emo) {
    var f = h('<form class="pm-ask">' + (emo ? '<div class="pm-emo" role="group">' + EMO.map(function (e) { return '<button type="button" class="pm-emb">' + e + '</button>'; }).join('') + '</div>' : '') + '<input class="pm-in" maxlength="60"><div class="pm-row"><button class="pm-btn pri" type="submit">' + esc(T('ok')) + '</button><button class="pm-btn" type="button" data-x>' + esc(T('cancel')) + '</button></div></form>');
    var inp = $('input', f); inp.value = value || ''; if (ph) inp.placeholder = ph;
    Array.prototype.forEach.call(f.querySelectorAll('.pm-emb'), function (b) { b.onclick = function () { inp.value = b.textContent + ' ' + inp.value.replace(EMO_RE, ''); inp.focus(); }; });
    f.onsubmit = function (e) { e.preventDefault(); var v = inp.value.trim(); closeModal(); cb(v); };
    $('[data-x]', f).onclick = closeModal; modal(title, f);
  }
  function confirmBox(title, text, cb, yes) {
    var f = h('<div><p class="pm-p"></p><div class="pm-row"><button class="pm-btn pri" type="button" data-y></button><button class="pm-btn" type="button" data-x></button></div></div>');
    $('p', f).textContent = text; $('[data-y]', f).textContent = yes || T('ok'); $('[data-x]', f).textContent = T('cancel');
    $('[data-y]', f).onclick = function () { closeModal(); cb(); }; $('[data-x]', f).onclick = closeModal; modal(title, f);
  }
  var openMenu = null;
  function menu(anchor, items, opts) {
    closeMenu(); opts = opts || {}; var born = Date.now();
    var m = h('<div class="pm-menu' + (opts.cls ? ' ' + opts.cls : '') + '" role="menu" dir="' + (RTL() ? 'rtl' : 'ltr') + '" lang="' + TAG() + '"></div>');
    function fill(box, list, sub) {
      list.forEach(function (it) {
        if (!it) return;
        if (it.sep) { box.appendChild(h('<div class="pm-msep"></div>')); return; }
        if (it.head) { var hd = h('<div class="pm-mh"></div>'); hd.textContent = it.head; box.appendChild(hd); return; }
        if (it.html) { box.appendChild(it.html); return; }
        var b = h('<button type="button" role="menuitem" class="pm-mi' + (it.on ? ' on' : '') + (it.sub ? ' pm-misub' : '') + '">' + (it.icon ? ic(it.icon) : '') + '<span></span>' + (it.hint ? '<small></small>' : '') + (it.sub ? '<b class="pm-mar" aria-hidden="true"></b>' : '') + '</button>');
        $('span', b).textContent = it.label; if (it.hint) $('small', b).textContent = it.hint;
        if (it.pre) b.insertBefore(it.pre, b.firstChild);
        if (it.disabled) b.disabled = true;
        if (it.sub) {
          /* TradingView's side menu: it opens beside its row, on hover or on a tap */
          var open = function () {
            $$('.pm-msub', m).forEach(function (x) { if (x._of !== b) x.parentNode.removeChild(x); });
            $$('.pm-misub', m).forEach(function (x) { x.classList.toggle('open', x === b); });
            if ($$('.pm-msub', m).some(function (x) { return x._of === b; })) return;
            var sm = h('<div class="pm-menu pm-msub' + (opts.cls ? ' ' + opts.cls : '') + '" role="menu"></div>'); sm._of = b; fill(sm, it.sub, true); m.appendChild(sm);
            var mr = m.getBoundingClientRect(), br = b.getBoundingClientRect(), R2 = ($('#pro') || d.body).getBoundingClientRect(), sw2 = sm.offsetWidth;
            var right = RTL() ? (mr.left - sw2 - 2 < R2.left + 4) : (mr.right + sw2 + 2 <= R2.right - 4);
            sm.style.top = (br.top - mr.top - 4) + 'px';
            if (right) sm.style.left = (mr.width + 2) + 'px'; else sm.style.left = (-sw2 - 2) + 'px';
          };
          b.onmouseenter = open; b.onclick = function (e) { e.stopPropagation(); open(); };
        } else {
          if (!sub) b.onmouseenter = function () { $$('.pm-msub', m).forEach(function (x) { x.parentNode.removeChild(x); }); $$('.pm-misub', m).forEach(function (x) { x.classList.remove('open'); }); };
          /* a menu opened by a long press: the finger lifting off is not a choice */
          b.onclick = function (e) { e.stopPropagation(); if (opts.touch && Date.now() - born < 450) return; if (!it.stay) closeMenu(); it.act && it.act(b); };
        }
        box.appendChild(b);
      });
    }
    fill(m, items);
    if (items.some(function (it) { return it && it.sub; })) m.style.overflow = 'visible';
    ($('#pro') || d.body).appendChild(m); openMenu = m;
    var r = anchor.getBoundingClientRect(), R = ($('#pro') || d.body).getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    var x, y;
    if (opts.at) {                                        /* a right-click: the menu opens at the cursor */
      x = opts.at.x - R.left; y = opts.at.y - R.top;
      if (RTL()) x -= mw; if (x + mw > R.width - 4) x = R.width - mw - 4;
      if (y + mh > R.height - 4) y = Math.max(4, opts.at.y - R.top - mh);
    } else {
      x = r.left - R.left; y = r.bottom - R.top + 4;
      if (x + mw > R.width - 4) x = Math.max(4, r.right - R.left - mw);
      if (y + mh > R.height - 4 && r.top - R.top - mh - 4 > 0) y = r.top - R.top - mh - 4;
    }
    m.style.left = Math.max(4, x) + 'px'; m.style.top = Math.max(4, y) + 'px';
    m._from = anchor;
    d.removeEventListener('keydown', menuKeys, true); d.addEventListener('keydown', menuKeys, true);
    setTimeout(function () { d.addEventListener('mousedown', outside, true); d.addEventListener('touchstart', outside, true); }, 0);
    return m;
  }
  /* the arrows walk the open menu, Home and End jump, Enter presses the row, the side arrow opens and leaves a side menu */
  function menuKeys(e) {
    var m = openMenu, t = e.target, k = e.key; if (!m || e.ctrlKey || e.altKey || e.metaKey) return;
    if (!/^(ArrowDown|ArrowUp|ArrowLeft|ArrowRight|Home|End)$/.test(k) || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var cur = t && t.closest && m.contains(t) ? t.closest('.pm-mi') : null; if (t && t !== m && m.contains(t) && !cur) return;     /* a colour board, a slider: they have their own arrows */
    var box = cur ? cur.parentNode : m, rows = [].filter.call(box.children, function (x) { return x.classList.contains('pm-mi') && !x.disabled; }), i = rows.indexOf(cur), go = null;
    if (!rows.length) return;
    if (k === 'ArrowDown') go = rows[(i + 1) % rows.length]; else if (k === 'ArrowUp') go = rows[i < 1 ? rows.length - 1 : i - 1];
    else if (k === 'Home') go = rows[0]; else if (k === 'End') go = rows[rows.length - 1];
    else if (k === (RTL() ? 'ArrowLeft' : 'ArrowRight')) { if (cur && cur.classList.contains('pm-misub')) { cur.click(); go = $('.pm-msub .pm-mi', m); } }
    else if (box !== m) { go = box._of; box.parentNode.removeChild(box); go.classList.remove('open'); }
    e.preventDefault(); e.stopPropagation(); if (go) go.focus();
  }
  function outside(e) { if (openMenu && !openMenu.contains(e.target)) closeMenu(); }
  function closeMenu() { if (openMenu) { var m = openMenu, back = m.contains(d.activeElement) && m._from; openMenu = null; m.remove(); if (back && back.focus && back.isConnected) back.focus(); d.removeEventListener('keydown', menuKeys, true); } d.removeEventListener('mousedown', outside, true); d.removeEventListener('touchstart', outside, true); }
  function download(name, data, type) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' }), a = d.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; d.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  /* ---------------------------------------------------------------- Entekhab's own layers: loaded on demand (LAYERS is defined near the top) */
  var LCACHE = {};
  function layerData(id) {
    if (LCACHE[id]) return LCACHE[id];
    if (!LAYERS[id].src) return Promise.resolve(null);   /* a layer that reads its own data (lworders.js) */
    return (LCACHE[id] = P.getJSON(LAYERS[id].src + '?v=' + Math.floor(Date.now() / 6e5)).catch(function () { delete LCACHE[id]; return null; }));
  }

  /* ================================================================ a chart cell */
  var cells = [];
  if (TVM) window.__ekTV = { cells: function () { return cells; } };
  function Cell(i) {
    this.i = i; this.cfg = st.charts[i]; this.bars = []; this.disp = []; this.series = {}; this.state = 'load'; this.sub = null; this.replay = null;
    var self = this;
    this.el = h('<div class="pm-cell" data-i="' + i + '"><div class="pm-leg"></div><div class="pm-chart"></div><div class="pm-msg" hidden></div><div class="pm-tip" hidden></div></div>');
    this.box = $('.pm-chart', this.el);
    var self0 = this;
    this.el.addEventListener('contextmenu', function (e) {       /* right click anywhere on the chart */
      if (e.target.closest && e.target.closest('.pm-selbar, .pm-leg, .pm-macro, .pm-menu, .pm-odhud button')) return;   /* the ODM panel's own buttons keep theirs; elsewhere on it, the line under it */
      e.preventDefault(); if (st.active !== self0.i) setActive(self0.i); cellMenu(self0, e);
    });
    this.el.addEventListener('pointerdown', function (e) { setActive(self.i); self._altAt = e.altKey && !e.ctrlKey && !e.shiftKey && !e.button && !curTool ? Date.now() : 0; }, true);
    var o0 = allOpts(this); o0.timeScale.minBarSpacing = minGap();
    this.chart = LW.createChart(this.box, Object.assign({ autoSize: true }, o0));
    this.ovl = new Overlay(this); this.chart.panes()[0].attachPrimitive(this.ovl.prim);
    /* the wheel over a price scale stretches or squeezes that pane's prices, as in TradingView; over the chart it still zooms time */
    this.box.addEventListener('wheel', function (e) {
      var ch = self.chart, d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); if (!ch || !d || !st.look.zoom) return;
      var br = self.box.getBoundingClientRect(), side = '', k = -1, ps = ch.panes(), rw = 0, lw = 0, i;
      try { rw = ch.priceScale('right').width(); } catch (er) { } try { lw = ch.priceScale('left').width(); } catch (er) { }
      if (rw && e.clientX >= br.right - rw) side = 'right'; else if (lw && e.clientX <= br.left + lw) side = 'left'; if (!side) return;
      for (i = 0; i < ps.length; i++) { var he = ps[i].getHTMLElement && ps[i].getHTMLElement(), r = he && he.getBoundingClientRect(); if (r && e.clientY >= r.top && e.clientY <= r.bottom) { k = i; break; } }
      if (k < 0) return;
      var sc, vr; try { sc = ch.priceScale(side, k); vr = sc.getVisibleRange(); } catch (er) { return; }
      if (!vr || !(vr.to > vr.from)) return;
      e.preventDefault(); e.stopPropagation();
      var f = Math.exp(Math.max(-240, Math.min(240, d)) * 0.0016), lo = vr.from, hi = vr.to, m;
      if (sc.options().mode === 1 && lo > 0) { m = Math.sqrt(lo * hi); lo = m * Math.pow(lo / m, f); hi = m * Math.pow(hi / m, f); }
      else { m = (lo + hi) / 2; lo = m - (m - lo) * f; hi = m + (hi - m) * f; }
      if (hi > lo && isFinite(lo) && isFinite(hi)) try { sc.setVisibleRange({ from: lo, to: hi }); } catch (er) { }
    }, { capture: true, passive: false });
    /* owner 2026-12-15, as on TradingView: the chart moves up and down with the mouse or a finger from the very first open. The library
       only drags the price scale once auto-scale is off, so it goes off when the press starts and comes back if the drag is sideways or only a click */
    (function () {
      var dn = null;
      function sc(on) { var o = { autoScale: on }, L = st.look; try { self.chart.priceScale('right').applyOptions(o); if (L.pscale === 'left' || L.pscale === 'both') self.chart.priceScale('left').applyOptions(o); } catch (er) { } }
      function end() { if (!dn) return; var d = dn; dn = null; window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', end, true); window.removeEventListener('pointercancel', end, true); if (!d.v) sc(true); }
      function mv(e) {
        if (!dn || e.pointerId !== dn.id) return; var dx = Math.abs(e.clientX - dn.x), dy = Math.abs(e.clientY - dn.y), hs = self.chart.options().handleScroll;
        if (dn.d) return;
        if (curTool || !hs || hs === false || !hs.pressedMouseMove) { dn.d = 1; sc(true); return; }
        if (dy >= 6 && dy >= dx * 0.6) { dn.d = 1; dn.v = 1; self.cfg.scale.auto = 0; paintTop(); save(); }
        else if (dx >= 12) { dn.d = 1; sc(true); }
      }
      self.box.addEventListener('pointerdown', function (e) {
        end(); var ch = self.chart; if (!ch || curTool || e.__ekd || e.defaultPrevented || (e.button != null && e.button !== 0) || !self.cfg.scale || !self.cfg.scale.auto) return;
        var hs = ch.options().handleScroll; if (!hs || hs === false || !hs.pressedMouseMove) return;
        try { if (!ch.priceScale('right').options().autoScale) return; } catch (er) { return; }
        var br = self.box.getBoundingClientRect(), rw = 0, lw = 0; try { rw = ch.priceScale('right').width(); } catch (er) { } try { lw = ch.priceScale('left').width(); } catch (er) { }
        if ((rw && e.clientX >= br.right - rw) || (lw && e.clientX <= br.left + lw)) return;
        var he = ch.panes()[0] && ch.panes()[0].getHTMLElement && ch.panes()[0].getHTMLElement(), r = he && he.getBoundingClientRect();
        if (!r || e.clientY < r.top || e.clientY > r.bottom) return;               /* the main pane only; the time scale and the oscillators keep theirs */
        dn = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0, v: 0 }; sc(false);
        window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
      }, true);
    })();
    /* owner 2026-12-15, as on TradingView: a double-click on a candle opens the chart's settings; a double-click on an indicator's
       pane fills the chart with it and a second one gives the other panes back (a drawing keeps its own double-click, draw.js) */
    this.box.addEventListener('dblclick', function (e) {
      var ch = self.chart; if (!ch || curTool) return;
      var br = self.box.getBoundingClientRect(), ps = ch.panes(), rw = 0, lw = 0, k = -1, r0 = null, i;
      try { rw = ch.priceScale('right').width(); } catch (er) { } try { lw = ch.priceScale('left').width(); } catch (er) { }
      if ((rw && e.clientX >= br.right - rw) || (lw && e.clientX <= br.left + lw)) return;      /* the scales keep their own double-click */
      for (i = 0; i < ps.length; i++) { var he = ps[i].getHTMLElement && ps[i].getHTMLElement(), r = he && he.getBoundingClientRect(); if (r && e.clientY >= r.top && e.clientY <= r.bottom) { k = i; r0 = r; break; } }
      if (k < 0) return;
      if (k === 0 && self.main) {
        var D = self.disp, lg = Math.round(ch.timeScale().coordinateToLogical(e.clientX - br.left - lw)), b = D && D[lg], y = e.clientY - r0.top;
        if (b) { var yh = self.main.priceToCoordinate(b.h), yl = self.main.priceToCoordinate(b.l);
          if (yh != null && yl != null && y >= Math.min(yh, yl) - 5 && y <= Math.max(yh, yl) + 5) { e.preventDefault(); if (st.active !== self.i) setActive(self.i); chartSettings('sym'); return; } }
      }
      if (ps.length < 2) return;
      e.preventDefault(); self._pmax = self._pmax === k ? null : k; self.paneStretch(); self.paneUpd();
    });
    this.makeMain();
    this.chart.subscribeCrosshairMove(function (p) { self.onCross(p); });
    this.chart.timeScale().subscribeVisibleLogicalRangeChange(function (r) { self.onRange(r); });
    /* when the person last moved the chart themselves (drag, wheel, touch): see onRange (Omid Dabbaghchi Mokri, 2026-12-23) */
    ['pointerdown', 'wheel', 'touchstart'].forEach(function (ev) { self.box.addEventListener(ev, function () { self._userAt = Date.now(); }, { passive: true }); });
    this.chart.subscribeClick(function (p) { self.onClick(p); });
    this.load();
    if (window.ResizeObserver) { this.ro = new ResizeObserver(function () { self.sizeClass(); }); this.ro.observe(this.el); }
  }
  /* ---- chart types drawn by hand (custom series): volume candles, HLC area, kagi, point & figure */
  function ProView(kind) { var self = this; this.kind = kind; this._d = null; this._r = { draw: function (tg, pc) { self.draw(tg, pc); } }; }
  ProView.prototype.renderer = function () { return this._r; };
  ProView.prototype.update = function (d) { this._d = d; };
  ProView.prototype.priceValueBuilder = function (r) { return [r.low, r.high, r.close]; };
  ProView.prototype.isWhitespace = function (r) { return r.close == null; };
  ProView.prototype.defaultOptions = function () { return Object.assign({}, LW.customSeriesDefaultOptions || {}, { color: '#f7931a' }); };
  ProView.prototype.draw = function (target, pc) {
    var d = this._d, kind = this.kind; if (!d || !d.bars || !d.bars.length || !d.visibleRange) return;
    var UP = st.look.up, DN = st.look.dn;
    target.useBitmapCoordinateSpace(function (sc) {
      var x = sc.context, hr = sc.horizontalPixelRatio, vr = sc.verticalPixelRatio, B = d.bars, sp = d.barSpacing;
      var a = Math.max(0, d.visibleRange.from - 1), z = Math.min(B.length, d.visibleRange.to + 2), i, b, o;
      function Y(p) { var y = pc(p); return y == null ? null : y * vr; }
      if (kind === 'volcandle') {
        var vmax = 0; for (i = a; i < z; i++) vmax = Math.max(vmax, +B[i].originalData.v || 0);
        for (i = a; i < z; i++) {
          b = B[i]; o = b.originalData; var col = o.close >= o.open ? UP : DN, w = Math.max(1, sp * (vmax ? 0.12 + 0.78 * (o.v || 0) / vmax : 0.6)) * hr, cx = Math.round(b.x * hr);
          var yh = Y(o.high), yl = Y(o.low), yo = Y(o.open), yc = Y(o.close); if (yh == null || yl == null) continue;
          x.fillStyle = col; var lw = Math.max(1, Math.floor(hr)); x.fillRect(cx - Math.floor(lw / 2), Math.round(yh), lw, Math.max(1, Math.round(yl - yh)));
          var top = Math.min(yo, yc), hgt = Math.max(Math.round(Math.abs(yo - yc)), Math.max(1, Math.floor(vr)));
          x.fillRect(Math.round(cx - w / 2), Math.round(top), Math.max(1, Math.round(w)), hgt);
        }
      } else if (kind === 'hlcarea') {
        var pts = []; for (i = a; i < z; i++) { o = B[i].originalData; pts.push([B[i].x * hr, Y(o.high), Y(o.close), Y(o.low)]); }
        if (!pts.length) return;
        function band(k1, k2, fill) { x.beginPath(); pts.forEach(function (p, j) { if (j) x.lineTo(p[0], p[k1]); else x.moveTo(p[0], p[k1]); }); for (var j = pts.length - 1; j >= 0; j--) x.lineTo(pts[j][0], pts[j][k2]); x.closePath(); x.fillStyle = fill; x.fill(); }
        function line(k, col, w) { x.beginPath(); pts.forEach(function (p, j) { if (j) x.lineTo(p[0], p[k]); else x.moveTo(p[0], p[k]); }); x.strokeStyle = col; x.lineWidth = w * hr; x.stroke(); }
        band(1, 2, 'rgba(52,211,153,.22)'); band(2, 3, 'rgba(255,90,77,.22)');
        line(1, 'rgba(52,211,153,.9)', 1); line(3, 'rgba(255,90,77,.9)', 1); line(2, '#cbd5e1', 1.6);
      } else if (kind === 'kagi') {
        x.lineCap = 'square';
        function seg(x1, y1, x2, y2, yang) { x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.strokeStyle = yang ? UP : DN; x.lineWidth = (yang ? 3 : 1.2) * hr; x.stroke(); }
        for (i = a; i < z; i++) {
          b = B[i]; o = b.originalData; var X = Math.round(b.x * hr), y0 = Y(o.open), y1 = Y(o.close); if (y0 == null || y1 == null) continue;
          if (i > 0) seg(Math.round(B[i - 1].x * hr), y0, X, y0, o.y0);
          if (o.sw != null) { var ys = Y(o.sw); seg(X, y0, X, ys, o.y0); seg(X, ys, X, y1, o.y1); } else seg(X, y0, X, y1, o.y0);
        }
      } else if (kind === 'pnf') {
        for (i = a; i < z; i++) {
          b = B[i]; o = b.originalData; var bs = o.bs; if (!(bs > 0)) continue;
          var cxp = b.x * hr, bh = Math.abs((Y(o.low) || 0) - (Y(o.low + bs) || 0)), sz = Math.max(2 * hr, Math.min(sp * hr * 0.8, bh * 0.9)), r2 = sz / 2;
          x.strokeStyle = o.x ? UP : DN; x.lineWidth = Math.max(1, 1.2 * hr);
          var steps = Math.round((o.high - o.low) / bs);
          if (steps > 400) steps = 400;
          for (var k = 0; k <= steps; k++) {
            var cy = Y(o.low + k * bs); if (cy == null) continue;
            x.beginPath();
            if (o.x) { x.moveTo(cxp - r2, cy - r2); x.lineTo(cxp + r2, cy + r2); x.moveTo(cxp + r2, cy - r2); x.lineTo(cxp - r2, cy + r2); }
            else x.arc(cxp, cy, Math.max(1, r2 * 0.92), 0, Math.PI * 2);
            x.stroke();
          }
        }
      }
    });
  };
  Cell.prototype.prec = function () { if (st.look.prec >= 0) return st.look.prec; var b = this.bars[this.bars.length - 1]; return P.precFor ? P.precFor(this.cfg.sym, b ? b.c : 1) : P.prec(b ? b.c : 1); };
  Cell.prototype.fmt = function (p) { return P.fmt(p, this.prec()); };
  /* a series that carries only closing prices (the rebuilt dominance history, an index kept as daily closes) has no
     body and no wick to draw: it is shown as a line whatever candle type is chosen, and the choice itself is kept */
  var SOLID = { candle: 1, bars: 1, heikin: 1, volcandle: 1, life: 1, weave: 1, highlow: 1, renko: 1, kagi: 1, pnf: 1, lbreak: 1, hlcarea: 1, range: 1 };
  Cell.prototype.closeOnly = function () {
    var b = this.bars, n = b.length; if (n < 6) return false;
    for (var i = Math.max(0, n - 60); i < n; i++) { var x = b[i]; if (x.o !== x.c || x.h !== x.c || x.l !== x.c) return false; }
    return true;
  };
  /* the type the chart actually draws: the chosen one, or a line where the data carries closing prices alone */
  Cell.prototype.dType = function () { return this._flat && SOLID[this.cfg.type] ? 'line' : this.cfg.type === 'weave' && !P.WeaveView || this.cfg.type === 'life' && !P.LifeView ? 'candle' : this.cfg.type; };
  Cell.prototype.makeMain = function () {
    var c = this.cfg, ch = this.chart, t = c.type, L = st.look, UP = L.up, DN = L.dn, BU = L.bcol || UP, BD = L.bcol || DN, WU = L.wcol || UP, WD = L.wcol || DN, s;
    if (this.drawer) { this.drawer.destroy(); this.drawer = null; }
    if (this.mk) { try { this.mk.detach(); } catch (e) { } this.mk = null; }
    /* the old candles leave only after the new ones are in: a pane that is empty for a moment is dropped by the chart library, and with it
       went the panes' heights, the event flags and the alert lines at every change of the chart type (Omid Dabbaghchi Mokri) */
    var old = this.main;
    if (this._wv) { this._wv.off(); this._wv = null; }
    this._flat = this.closeOnly(); t = this.dType();
    if (t === 'bars') s = ch.addSeries(LW.BarSeries, { upColor: UP, downColor: DN, thinBars: false });
    else if (t === 'line' || t === 'linemk' || t === 'step') s = ch.addSeries(LW.LineSeries, { color: L.line, lineWidth: L.lw, pointMarkersVisible: t === 'linemk', pointMarkersRadius: 2.5, lineType: t === 'step' ? 1 : 0 });
    else if (t === 'area') s = ch.addSeries(LW.AreaSeries, { lineColor: L.line, topColor: rgba(L.line, 0.32), bottomColor: rgba(L.line, 0.02), lineWidth: L.lw });
    else if (t === 'baseline') s = ch.addSeries(LW.BaselineSeries, { topLineColor: UP, topFillColor1: rgba(UP, .28), topFillColor2: rgba(UP, .04), bottomLineColor: DN, bottomFillColor1: rgba(DN, .04), bottomFillColor2: rgba(DN, .28), lineWidth: 2 });
    else if (t === 'columns') s = ch.addSeries(LW.HistogramSeries, { color: UP });
    else if (t === 'volcandle' || t === 'hlcarea' || t === 'kagi' || t === 'pnf') s = ch.addCustomSeries(new ProView(t), {});
    else if (t === 'weave') s = ch.addCustomSeries(this._wv = new P.WeaveView(this), {});
    else if (t === 'life') s = ch.addCustomSeries(this._wv = new P.LifeView(this), {});
    else if (t === 'highlow') s = ch.addSeries(LW.CandlestickSeries, { upColor: 'rgba(91,141,239,.75)', downColor: 'rgba(91,141,239,.75)', borderVisible: false, wickVisible: false });
    else if (t === 'renko' || t === 'lbreak') s = ch.addSeries(LW.CandlestickSeries, { upColor: UP, downColor: DN, borderUpColor: BU, borderDownColor: BD, wickVisible: false });
    else s = ch.addSeries(LW.CandlestickSeries, { upColor: L.body ? UP : 'rgba(0,0,0,0)', downColor: L.body ? DN : 'rgba(0,0,0,0)', borderVisible: !!L.border, borderUpColor: BU, borderDownColor: BD, wickVisible: !!L.wick, wickUpColor: WU, wickDownColor: WD });
    if (old) { try { ch.removeSeries(old); } catch (e) { } }
    this.main = s; this.applyPrec(); setWatermark(this);
    try { s.attachPrimitive(this.cdPrim()); } catch (e) { this._cd = null; }
    var self = this;
    this.drawer = new P.Drawer({ chart: ch, series: s, el: this.box, bars: function () { return self.disp; }, sec: function () { return self.tfSec(); }, sym: function () { return self.cfg.sym; }, flat: function () { return !!self._flat || ['line', 'area', 'baseline', 'linemk', 'step', 'columns'].indexOf(self.dType()) >= 0; },
      lastBand: function () {      /* where the live price label and the rows under it sit on the price scale (owner 2026-12-19) */
        var L0 = st.look, D0 = self.disp, b0 = D0 && D0[D0.length - 1]; if (!L0.lastLab || !b0 || !self.main || self.blind) return null;
        var y0 = self.main.priceToCoordinate(b0.c); if (y0 == null) return null;
        var fs0 = (self.chart.options().layout || {}).fontSize || 12, hh = fs0 * 1.45, rows = (L0.lpct && D0.length > 1 ? 1 : 0) + (self._cd && self._cd.txt ? 1 : 0);
        return { y0: y0 - hh, y1: y0 + fs0 * 1.6 * rows + hh };
      },
      list: function (sym) { return DRAW[sym]; }, changed: drawChanged, fmt: function (p) { return self.fmt(p); }, T: T, touch: function () { return matchMedia('(pointer: coarse)').matches; },
      selected: function (dd) { emit('drawsel', self, dd); }, editText: editText, styleFor: function (k) { var o = k && PRE[k], src = o && (o.def || o.last); return src ? Object.assign({}, src) : null; }, blocked: function () { return !!self.picking; },
      settings: function (dd) { drawSettings(self, dd); }, erase: function (id) { removeDrawing(self, id); }, zoom: function (dd) { zoomTo(self, dd); },
      toolDone: function () { if (curTool) setTool(null); }, macro: function () { return I.EXT.macro && self.cfg.inds.some(function (x) { return x.id === 'kmacro' && !x.off; }) ? I.EXT.macro : null; }, smc: function () {
        var want = self.cfg.inds.filter(function (x) { return I.DEF[x.id] && I.DEF[x.id].smc && !x.off; }); if (!want.length) return null;
        var key = want.map(function (x) { return x.id + (x.p.len || ''); }).join() + '|' + self.disp.length + '|' + (self.disp.length ? self.disp[self.disp.length - 1].c : 0);
        if (self._smcK !== key) { self._smcK = key; self._smc = []; want.forEach(function (x) { self._smc = self._smc.concat(I.structure(self.disp, x.p.len || 5, I.DEF[x.id].smc)); }); }
        return self._smc;
      }, foot: function () { return self.cfg.inds.some(function (x) { return x.id === 'fpbar' && !x.off; }); }, profiles: function () { return self.cfg.inds.filter(function (x) { return I.DEF[x.id] && I.DEF[x.id].prof && !x.off; }).map(function (x) { return { mode: I.DEF[x.id].prof, rows: x.p.rows }; }); }, emoji: function () { return st.emoji || EMOJI[0]; } });
    this.drawer.keep = !!st.keep; this.drawer.magnet = st.magnet | 0; this.drawer.eraser = eraserOn; if (this._panes) this.drawer.setPanes(this._panes);
    if (curTool && st.active === this.i) this.drawer.setTool(curTool);
    this.mk = LW.createSeriesMarkers(s, []);
  };
  /* owner 2026-12-15, as on TradingView: the live price line takes the colour of the bar being formed, the up colour while
     it is rising and the down colour while it is falling (a colour picked in the settings still wins) */
  Cell.prototype.plCol = function (b) {
    var L = st.look; if (L.plc) return L.plc;
    var D = this.disp || []; b = b || D[D.length - 1];
    if (!b || b.o == null || /^(line|linemk|step|area|baseline|columns)$/.test(this.dType())) return '';
    return b.c >= b.o ? L.up : L.dn;
  };
  Cell.prototype.syncPL = function () {
    if (!this.main) return; var c = this.plCol();
    if (c !== this._plc) { this._plc = c; try { this.main.applyOptions({ priceLineColor: c }); } catch (e) { } }
    if (this._cd && this._cd.req) this._cd.req();
  };
  /* the time left on the bar being formed, drawn on the price scale right under the last-price label (TradingView's countdown) */
  function inkOn(bg) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(bg || ''); if (!m) return '#ffffff'; var y = (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000; return y > 150 ? '#000000' : '#ffffff'; }
  Cell.prototype.cdPrim = function () {
    var self = this, cd = this._cd = { txt: '', req: null };
    /* owner 2026-12-15: the change of the bar being formed against the close before it, in percent, right under the last price */
    function pct() {
      var D = self.disp, n = D ? D.length : 0; if (!st.look.lpct || n < 2 || self.replay || !self.main) return '';
      var a = D[n - 2].c, b = D[n - 1].c; if (!(a > 0) || !isFinite(b)) return '';
      var v = (b - a) / a * 100; return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(2) + '%';
    }
    function at(row) {
      var D = self.disp, b = D && D[D.length - 1]; if (!b || !self.main) return -100;
      var y = self.main.priceToCoordinate(b.c); if (y == null) return -100;
      var fs = (self.chart.options().layout || {}).fontSize || 12; return y + Math.round(fs * 1.6 * row);
    }
    function mk(txt, row) {
      return { coordinate: function () { return at(row()); }, text: txt,
        backColor: function () { return self.plCol() || st.look.line || '#787b86'; },
        textColor: function () { return inkOn(self.plCol() || st.look.line); },
        visible: function () { return !!txt() && !!st.look.lastLab; },
        tickVisible: function () { return false; } };
    }
    var pv = mk(pct, function () { return 1; }), cv = mk(function () { return cd.txt; }, function () { return pct() ? 2 : 1; });
    return { attached: function (p) { cd.req = p.requestUpdate; }, detached: function () { cd.req = null; }, updateAllViews: function () { },
      priceAxisViews: function () { var o = []; if (pct()) o.push(pv); if (cd.txt) o.push(cv); return o; } };
  };
  Cell.prototype.applyPrec = function () {
    var pr = this.prec(), tmn = P.isLocal && P.isLocal(this.cfg.sym) && pr === 0 && st.look.prec < 0;
    /* toman (and yen, won, dong …) prices run to hundreds of millions: grouped digits on the axis (only for this series, not the oscillators) */
    var L = st.look;
    if (this.main) this.main.applyOptions({ lastValueVisible: !!L.lastLab, priceLineVisible: !!L.last, priceLineColor: (this._plc = this.plCol()), priceLineStyle: L.pls, priceLineWidth: L.plw, title: (this._stt = this.scaleTitle()),
      priceFormat: tmn ? { type: 'custom', minMove: 1, formatter: function (p) { return Math.round(p).toLocaleString('en-US'); } } : { type: 'price', precision: pr, minMove: Math.pow(10, -pr) } });
    var sc = this.cfg.scale, o = { mode: sc.mode, autoScale: !!sc.auto && !(L.lock && sc.mode === 0), invertScale: !!sc.inv };
    this.chart.priceScale('right').applyOptions(o); if (L.pscale === 'left' || L.pscale === 'both') { try { this.chart.priceScale('left').applyOptions(o); } catch (e) { } }
    this.extras();
  };
  Cell.prototype.tfSec = function () { var tf = P.parseTF(this.cfg.tf); return tf ? tf.sec : 3600; };
  Cell.prototype.load = function () {
    var self = this, c = this.cfg;
    if (P.redir && P.redir(c.sym) !== c.sym) c.sym = P.redir(c.sym);          /* tgju's ounce → the real spot ounce (owner 2026-12-23) */
    if (this.sub) { this.sub.off(); this.sub = null; }
    this.bars = []; this.disp = []; this.state = 'load'; this.feed = null; this.lastSel = null; this.btMarks = null; this._btHist = null;
    this.main.setData([]); this.clearInds();
    this.chart.applyOptions({ timeScale: { secondsVisible: this.tfSec() < 60 } });
    this.msg(T('loading'));
    var I = P.inst ? P.inst(c.sym) : null, tfo = P.parseTF(c.tf);
    if (tfo && tfo.tick && !(P.isBitstamp && P.isBitstamp(c.sym))) { c.tf = '1m'; tfo = P.parseTF(c.tf); toast(T('tickNo', { s: P.pair(c.sym) })); paintTop(); save(); }   /* owner 2026-12-21 (Omid Dabbaghchi Mokri) */
    if (I && tfo && tfo.sec < I.minSec) { c.tf = I.minSec >= 86400 ? '1d' : I.minSec >= 3600 ? '1h' : I.minSec >= 900 ? '15m' : '5m'; toast(T('tfMin', { s: P.pair(c.sym), tf: tfLabel(c.tf) })); paintTop(); save(); }
    this.sub = P.feed(c.sym, c.tf, function (what, F, x) { self.onFeed(what, F, x); }, P.inst(c.sym) && P.inst(c.sym).kind === 'usdt' ? c.ex : null);
    if (!this.sub) { this.msg(T('badTf')); return; }
    this.feed = this.sub.feed;
    this.legend(); this.layers();
  };
  Cell.prototype.onFeed = function (what, F, x) {
    if (this.replay) { if (what === 'state') this.legend(); return; }
    if (what === 'reset' || what === 'more') {
      var ts = this.chart.timeScale(), r = ts.getVisibleLogicalRange(), had = this.bars.length, n0 = this.disp.length;
      this.bars = F.bars.slice(); if (what === 'reset') this.boxAuto = null;
      if (this._flat !== this.closeOnly()) this.makeMain();
      this.applyPrec(); this.render();
      /* older history arrived: keep the same items in view (bricks/columns are counted, not bars) */
      if (this._sr && !this.pendingRange) this.pendingRange = this._sr;      /* a range asked for a moment ago is not drawn yet: ask again rather than keep the view before it */
      if (what === 'more' && r && x > 0) { var dx = this.xform() ? this.disp.length - n0 : x; if (dx > 0) ts.setVisibleLogicalRange({ from: r.from + dx, to: r.to + dx }); }
      else if (!had) { this.fit(); }
      /* the same market reloaded (spot gold's live candles, a reconnect): the view stays where it was, moved along by the
         new candles when it showed the newest one; the chart library would otherwise jump to the end of the indicators'
         drawings ahead of the last candle (Eagle's cloud), leaving a phone's narrow chart empty (Omid Dabbaghchi Mokri, 2026-12-23) */
      else if (what === 'reset' && this.disp.length && !this.pendingRange) {
        var nR = this.disp.length, keep = null;
        if (!r || r.to >= n0 - 2 || r.from >= nR) { var wR = r ? r.to - r.from : 120, offR = r ? Math.max(2, r.to - (n0 - 1)) : 6; keep = { from: nR - 1 + offR - wR, to: nR - 1 + offR }; }
        else keep = { from: r.from, to: r.to };
        try { ts.setVisibleLogicalRange(keep); } catch (e) { }
        requestAnimationFrame(function () { try { ts.setVisibleLogicalRange(keep); } catch (e) { } });   /* after the indicators' own redraw */
      }
      if (this.pendingRange) { var pr = this.pendingRange; this.pendingRange = null; this.showRange(pr); }
      if (this.pendingGo) { var pg = this.pendingGo; this.pendingGo = null; goDate(this, pg); }
      syncJoin(this);
      this.msg(null); this.legend();
      emit('data', this);
    } else if (what === 'tick') {
      var b = x.bar, n = this.bars.length;
      if (n && this.bars[n - 1].t === b.t) this.bars[n - 1] = b; else if (!n || b.t > this.bars[n - 1].t) this.bars.push(b); else return;
      this.tick(x.isNew); emit('tick', this, b, x.closed);
    } else if (what === 'state') { this.legend();
      /* a market with daily (or hourly) candles only, opened on a shorter timeframe: the chart moves to its shortest one, as
         TradingView does for such a symbol, instead of an empty chart (Omid Dabbaghchi Mokri) */
      if (F.state === 'error' && F.err === 'tf') { var In = P.inst(this.cfg.sym) || {}, cur = P.parseTF(this.cfg.tf), to = In.minSec >= 86400 ? '1d' : In.minSec >= 3600 ? '1h' : In.minSec >= 900 ? '15m' : null;
        if (to && In.kind !== 'fut' && !(P.isPerp && P.isPerp(this.cfg.sym)) && cur && cur.sec < In.minSec && this._tfAuto !== this.cfg.sym) { var me = this; this._tfAuto = this.cfg.sym; setTimeout(function () { me.setTF(to); }, 0); return; } }
      if (F.state === 'error') this.msg(F.err === 'rate' ? T('noRate', { c: P.quoteOf ? P.quoteOf(this.cfg.sym) : '' }) : F.err === 'tf' ? (P.isPerp && P.isPerp(this.cfg.sym) ? T('perpTf') : (P.inst(this.cfg.sym) || {}).dom ? T('domTf') : T('gmDaily')) : F.err === 'exdown' && P.isPerp && P.isPerp(this.cfg.sym) ? T('perpDown') : F.err === 'exdown' && F.ex && P.EX[F.ex].snap && (F.exErr || {}).message !== 'hyper unreachable' ? T((P.parseTF(this.cfg.tf) || {}).sec < 3600 ? 'bankTf' : 'bankNo', { s: this.cfg.sym }) : F.err === 'exdown' ? T('exNoData', { s: P.pair ? P.pair(this.cfg.sym) : this.cfg.sym, x: P.isBitstamp && P.isBitstamp(this.cfg.sym) ? 'Bitstamp' : P.exName ? P.exName(F.ex) : F.ex }) : T('noData', { s: this.cfg.sym })); }
  };
  Cell.prototype.fit = function () {
    var n = this.disp.length; if (!n) return;
    var w = this.box.clientWidth || 600, show = Math.max(40, Math.min(n, Math.round(w / 7)));
    this.chart.timeScale().setVisibleLogicalRange({ from: n - show, to: n + 6 });
    var self = this, k = this._fpN = (this._fpN || 0) + 1; this._fp = 1; requestAnimationFrame(function () { requestAnimationFrame(function () { if (self._fpN === k) self._fp = 0; }); });
    this.guardScale();
  };
  /* last resort: if the price scale puts the newest candle on the very edge of the pane, nothing is visible -- go back to auto */
  Cell.prototype.guardScale = function () {
    var self = this;
    requestAnimationFrame(function () {
      try {
        var d = self.disp, b = d && d[d.length - 1];
        if (!b || !self.main || !self.cfg.scale || self.cfg.scale.auto) return;
        var h = self.box.clientHeight || 0, v = b.c != null ? b.c : b.v, y = self.main.priceToCoordinate(v);
        if (h && (y === null || y === undefined || y <= 1 || y >= h - 1)) { self.cfg.scale.auto = 1; self.applyPrec(); paintTop(); save(); }
      } catch (e) { }
    });
  };
  Cell.prototype.xform = function () { return !!XFORM[this.dType()]; };
  Cell.prototype.boxSize = function (bars) {
    var tp = this.cfg.tp || {};
    if (tp.box > 0) return tp.box;
    if (!this.boxAuto) this.boxAuto = I.autoBox(bars);
    return this.boxAuto;
  };
  Cell.prototype.toDisp = function (bars) {
    var t = this.dType(), tp = this.cfg.tp || {};
    if (t === 'heikin') return I.heikin(bars);
    if (t === 'renko') return I.renko(bars, this.boxSize(bars));
    if (t === 'kagi') return I.kagi(bars, this.boxSize(bars));
    if (t === 'pnf') return I.pnf(bars, this.boxSize(bars), tp.rev || 3);
    if (t === 'lbreak') return I.lbreak(bars, tp.lines || 3);
    if (t === 'range') return I.rangeBars(bars, this.boxSize(bars));   /* TradingView's «Range» bars (Omid Dabbaghchi Mokri) */
    return bars;
  };
  /* ---- the candle colour engine. Besides "green up, red down" a candle can be coloured by a rule read from the bars
     themselves, so nothing is fetched and nothing is guessed:
       vol    its own direction, the stronger the more it traded against the average of the 20 bars before it
       rsi    Wilder's RSI(14): the down colour at 30 and under, the up colour at 70 and over, blended in between
       trend  the side of the 50-bar EMA the close is on, whatever the candle itself did
       mom    the 10-bar rate of change against its own typical size over the last 100 bars
     cmBuild() gives one number per bar from -1 to 1 (0..1 for vol); mix() turns it into a colour between the theme's
     two candle colours. Applies to candles, Heikin Ashi and bars. */
  function mix(a, b, f) {
    var x = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(a), y = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(b); if (!x || !y) return a;
    f = Math.max(0, Math.min(1, f)); var o = '#';
    for (var i = 1; i <= 3; i++) { var v = Math.round(parseInt(x[i], 16) * (1 - f) + parseInt(y[i], 16) * f).toString(16); o += v.length < 2 ? '0' + v : v; }
    return o;
  }
  function cmBuild(D, mode) {
    var n = D.length, out = new Array(n), i;
    if (mode === 'vol') { var sum = 0; for (i = 0; i < n; i++) { var av = i ? sum / Math.min(i, 20) : 0; out[i] = av > 0 ? Math.max(0, Math.min(1, (D[i].v || 0) / av / 2)) : 0.5; sum += D[i].v || 0; if (i >= 20) sum -= D[i - 20].v || 0; } }
    else if (mode === 'rsi') { var g = 0, l = 0; for (i = 0; i < n; i++) { if (!i) { out[i] = 0; continue; } var ch = D[i].c - D[i - 1].c, up = ch > 0 ? ch : 0, dn = ch < 0 ? -ch : 0; if (i <= 14) { g += up / 14; l += dn / 14; } else { g = (g * 13 + up) / 14; l = (l * 13 + dn) / 14; } var r = l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l); out[i] = i < 14 ? 0 : Math.max(-1, Math.min(1, (r - 50) / 20)); } }
    else if (mode === 'trend') { var e = n ? D[0].c : 0, k = 2 / 51; for (i = 0; i < n; i++) { e = i ? D[i].c * k + e * (1 - k) : e; out[i] = D[i].c >= e ? 1 : -1; } }
    else if (mode === 'mom') { var abs = [], s2 = 0; for (i = 0; i < n; i++) { var rc = i >= 10 && D[i - 10].c ? (D[i].c - D[i - 10].c) / D[i - 10].c : 0, a = Math.abs(rc); abs.push(a); s2 += a; if (abs.length > 100) s2 -= abs[abs.length - 101]; var ty = s2 / Math.min(abs.length, 100); out[i] = ty > 0 ? Math.max(-1, Math.min(1, rc / (ty * 2))) : 0; } }
    return out;
  }
  Cell.prototype.cmCol = function (i, b) {
    var L = st.look, m = L.cmode, v = this._cm && this._cm[i]; if (v == null) return null;
    if (m === 'vol') { var base = b.c >= b.o ? L.up : L.dn; return mix(L.bg, base, 0.3 + 0.7 * v); }
    if (m === 'trend') return v > 0 ? L.up : L.dn;
    var mid = mix(L.bg, L.text, 0.55); return v >= 0 ? mix(mid, L.up, v) : mix(mid, L.dn, -v);
  };
  Cell.prototype.point = function (b, prev, i) {
    var t = this.dType(), L = st.look, UP = L.up, DN = L.dn;
    /* barcolor() as TradingView draws it: on candles it paints the body only, the border and the wick keep the chart's own colours */
    var kc = i != null && this._kvc && this._kvc[i] || null;
    if (kc && (t === 'bars' || t === 'hollow')) return { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c, color: kc, borderColor: kc, wickColor: kc };
    if (i != null && L.cmode !== 'std' && (t === 'candle' || t === 'heikin' || t === 'bars')) {
      var cc = this.cmCol(i, b);
      if (cc) { var q = { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c, color: cc }; if (t !== 'bars') { q.color = L.hollow && b.c >= b.o ? 'rgba(0,0,0,0)' : cc; q.borderColor = cc; q.wickColor = cc; if (kc && !(L.hollow && b.c >= b.o)) q.color = kc; } return q; }
    }
    if (t === 'line' || t === 'linemk' || t === 'step' || t === 'area' || t === 'baseline') return { time: b.t, value: b.c };
    if (t === 'columns') return { time: b.t, value: b.c, color: b.c >= (prev ? prev.c : b.o) ? rgba(UP, 0.75) : rgba(DN, 0.75) };
    if (t === 'highlow') return { time: b.t, open: b.h, high: b.h, low: b.l, close: b.l };
    var p = { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c };
    if (t === 'volcandle' || t === 'hlcarea') p.v = b.v || 0;
    if (t === 'weave') { if (kc) p.kc = kc; return p; }
    if (t === 'life') return p;
    if (t === 'kagi') { p.y0 = b.y0; p.y1 = b.y1; p.sw = b.sw; }
    if (t === 'pnf') { p.x = b.x; p.bs = b.bs; }
    if (t === 'hollow') {                    /* TradingView's hollow candles: hollow when close > open, colour from the previous close */
      var col = b.c >= (prev ? prev.c : b.o) ? UP : DN;
      p.color = b.c > b.o ? 'rgba(0,0,0,0)' : col; p.borderColor = col; p.wickColor = col;
    } else if (L.hollow && (t === 'candle' || t === 'heikin')) { var cu = b.c >= b.o; p.color = cu ? 'rgba(0,0,0,0)' : (L.body ? (cu ? UP : DN) : 'rgba(0,0,0,0)'); p.borderColor = cu ? L.bu || UP : L.bd || DN; p.wickColor = cu ? L.wu || UP : L.wd || DN; }
    /* TradingView's «Color bars based on previous close»: up or down against the close before, not the open */
    if (L.pc && prev && (t === 'candle' || t === 'heikin' || t === 'bars')) {
      var pu = b.c >= prev.c;
      if (t === 'bars') p.color = pu ? UP : DN;
      else { if (!(L.hollow && b.c >= b.o)) p.color = L.body ? (pu ? UP : DN) : 'rgba(0,0,0,0)'; p.borderColor = pu ? L.bu || UP : L.bd || DN; p.wickColor = pu ? L.wu || UP : L.wd || DN; }
    }
    if (kc && L.body && (t === 'candle' || t === 'heikin') && !(L.hollow && b.c >= b.o)) p.color = kc;
    return p;
  };
  Cell.prototype.render = function (upto) {
    var bars = upto != null ? this.bars.slice(0, upto + 1) : this.bars, self = this;
    this.disp = this.toDisp(bars);
    var D = this.disp, pts = new Array(D.length);
    this._cm = st.look.cmode !== 'std' ? cmBuild(D, st.look.cmode) : null;
    /* the data goes in first and is then checked: a single bar that cannot be shaped, or a series whose kind no longer
       matches the data, must never leave the chart drawing the symbol before it while the legend reads the new one */
    for (var i = 0; i < D.length; i++) {
      try { pts[i] = this.point(D[i], i ? D[i - 1] : null, i); }
      catch (e) { pts[i] = { time: D[i].t, open: D[i].o, high: D[i].h, low: D[i].l, close: D[i].c, value: D[i].c }; }
    }
    try { this.main.setData(pts); } catch (e) { this.makeMain(); this.main.setData(pts); }
    if (D.length) {
      var got = this.main.data(), L = got[got.length - 1], P = pts[pts.length - 1];
      var lost = !L || L.time !== P.time || (P.close !== undefined && L.close === undefined) || (P.value !== undefined && L.value === undefined);
      if (lost) { this.makeMain(); this.main.setData(pts); }      /* rebuilt in the kind the data actually has */
    }
    if (this.cfg.type === 'baseline' && D.length) this.main.applyOptions({ baseValue: { type: 'price', price: D[Math.max(0, D.length - 150)].c } });
    this.renderInds(true);
    this.marks();
    this.drawer && this.drawer.update(); this.ovl.update();
  };
  Cell.prototype.tick = function (isNew) {
    if (this.xform()) {                     /* bricks/lines/columns: rebuild (cheap), redraw when one is added */
      var n0 = this.disp.length; this.disp = this.toDisp(this.bars);
      var n1 = this.disp.length; if (!n1) return;
      if (n1 !== n0) { this.render(); this.legendLast(); return; }
      try { this.main.update(this.point(this.disp[n1 - 1], n1 > 1 ? this.disp[n1 - 2] : null)); } catch (e) { this.render(); }
      this.renderInds(false, false); this.legendLast();
      return;
    }
    if (this.cfg.type === 'heikin') {
      var bars = this.bars, n = bars.length, D = this.disp;
      if (isNew || D.length !== n) this.disp = I.heikin(bars);
      else { var po = n > 1 ? D[n - 2] : null, b = bars[n - 1], c = (b.o + b.h + b.l + b.c) / 4, o = po ? (po.o + po.c) / 2 : (b.o + b.c) / 2; D[n - 1] = { t: b.t, o: o, h: Math.max(b.h, o, c), l: Math.min(b.l, o, c), c: c, v: b.v }; }
    } else this.disp = this.bars;
    var L = this.disp.length; if (!L) return;
    if (st.look.cmode !== 'std') this._cm = cmBuild(this.disp, st.look.cmode);
    this.main.update(this.point(this.disp[L - 1], L > 1 ? this.disp[L - 2] : null, L - 1));
    this.renderInds(false, isNew);
    if (isNew) { this.applyPrec(); this.drawer && this.drawer.update(); }
    this.legendLast();
  };

  /* ---- indicators */
  /* ---------------------------------------------------------------- indicator style (owner 2026-12-05)
     "Every indicator's settings must be as open as TradingView's, and more: colours, bounds, line types of the
     overbought and oversold lines, the midline…" An indicator used to carry its numbers only (x.p). It now also carries a
     style (x.st), and nothing in it is fixed: every plot has its colour, opacity, width, dash, shape, visibility and
     axis label; the levels are a list the trader owns — change one, hide one, add a sixth, delete them all; the strip
     between the outer levels can be filled; a band's fill can be recoloured or hidden; the pane's decimals and range can
     be set; and an indicator that reads only the close can be pointed at another source. A style is stored only where it
     differs from the default, and every value is checked on the way in (saneSt), since it is restored from storage. */
  function stNum(v, lo, hi, df) { v = parseFloat(v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : df; }
  /* a declared colour is #rrggbb or rgba(r,g,b,a): split it into the colour and the opacity the dialog edits */
  function colSplit(c) {
    if (HEX.test(c)) return [c, 100];
    var m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(c || ''); if (!m) return ['#94a3b8', 100];
    return ['#' + [m[1], m[2], m[3]].map(function (v) { return ('0' + Math.min(255, +v).toString(16)).slice(-2); }).join(''), m[4] == null ? 100 : Math.round(Math.min(1, +m[4]) * 100)];
  }
  function plotDef(D, j) { var pl = D.plots[j], k = pl[1], cs = colSplit(pl[2]), H = D.h4 || (D.h2 ? [D.h2[0], '', '', D.h2[1]] : D.hsg ? [D.hsg[0], '', '', D.hsg[1]] : []); return { c: cs[0], a: cs[1], w: pl[3] > 0 ? +pl[3] : k === 'dots' ? 1 : D.kv && pl[0] === 'ma' ? 2 : D.tvb ? 1 : 1.5, d: 0, t: k, h: pl[4] ? 1 : 0, cu: H[0] || '#34d399', ca: H[1] || '#b2dfdb', cb: H[2] || '#ffcdd2', cd: H[3] || '#ff5a4d' }; }
  function plotSt(x, D, j) { var b = plotDef(D, j); if (D.lwKey && x.p && +x.p[D.lwKey] > 0) b.w = +x.p[D.lwKey]; return Object.assign(b, (x.st && x.st.pl && x.st.pl[D.plots[j][0]]) || {}); }
  function levelsOf(x, D) { return x.st && x.st.lv ? x.st.lv : D.lvls ? D.lvls.map(function (l) { return { v: l[0], c: l[1], a: l[2], w: 1, d: l[3] != null ? l[3] : 2, h: 0, ax: 0 }; }) : (D.levels || []).map(function (v) { return { v: v, c: '#ffffff', a: 22, w: 1, d: 2, h: 0, ax: 0 }; }); }
  function bgOf(x, D) { return (x.st && x.st.bg) || D.bg0 || null; }
  function saneSt(id, s) {
    var D = I.DEF[id]; if (!D || !s || typeof s !== 'object') return undefined; var o = {};
    if (s.pl && typeof s.pl === 'object') {
      var pl = {}; D.plots.forEach(function (p) {
        var q = s.pl[p[0]], r = {}; if (!q || typeof q !== 'object') return;
        if (HEX.test(q.c)) r.c = q.c; if (q.a != null) r.a = Math.round(stNum(q.a, 0, 100, 100)); if (q.w != null) r.w = stNum(q.w, 0.5, 8, 1.5); if (q.d != null) r.d = stNum(q.d, 0, 4, 0) | 0;
        if (p[1] !== 'hist' && /^(line|step|dots|mark)$/.test(q.t)) r.t = q.t; if (q.h != null) r.h = q.h ? 1 : 0; if (q.lv != null) r.lv = q.lv ? 1 : 0;
        if (HEX.test(q.cu)) r.cu = q.cu; if (HEX.test(q.cd)) r.cd = q.cd; if (HEX.test(q.ca)) r.ca = q.ca; if (HEX.test(q.cb)) r.cb = q.cb;
        if (Object.keys(r).length) pl[p[0]] = r;
      }); if (Object.keys(pl).length) o.pl = pl;
    }
    if (Array.isArray(s.lv)) o.lv = s.lv.slice(0, 40).map(function (l) { return l && isFinite(parseFloat(l.v)) ? { v: parseFloat(l.v), c: HEX.test(l.c) ? l.c : '#ffffff', a: Math.round(stNum(l.a, 0, 100, 22)), w: stNum(l.w, 0.5, 8, 1), d: stNum(l.d, 0, 4, 2) | 0, h: l.h ? 1 : 0, ax: l.ax ? 1 : 0 } : null; }).filter(Boolean);
    if (s.bg && typeof s.bg === 'object' && (s.bg.on || D.bg0)) o.bg = { on: s.bg.on ? 1 : 0, c: HEX.test(s.bg.c) ? s.bg.c : '#7e57c2', a: Math.round(stNum(s.bg.a, 0, 100, 10)) };
    if (s.vis && typeof s.vis === 'object') { var vs = {}; VIS.forEach(function (v) { var r = s.vis[v[0]]; if (Array.isArray(r)) { var a = Math.max(1, Math.min(v[1], r[1] | 0 || 1)), b = Math.max(a, Math.min(v[1], r[2] | 0 || v[1])); vs[v[0]] = [r[0] ? 1 : 0, a, b]; } }); if (Object.keys(vs).length) o.vis = vs; }
    if (s.si === 0 || s.si === 1) o.si = s.si; if (s.sv === 0 || s.sv === 1) o.sv = s.sv;
    if (s.fill && typeof s.fill === 'object' && (s.fill.h || HEX.test(s.fill.c))) o.fill = { h: s.fill.h ? 1 : 0, c: HEX.test(s.fill.c) ? s.fill.c : null, a: Math.round(stNum(s.fill.a, 0, 100, 8)) };
    if (Array.isArray(s.fills)) o.fills = s.fills.slice(0, 6).map(function (f) { return f && typeof f === 'object' ? { h: f.h ? 1 : 0, c: HEX.test(f.c) ? f.c : null, a: Math.round(stNum(f.a, 0, 100, 8)) } : {}; });
    if (s.prec != null && s.prec !== '') o.prec = stNum(s.prec, 0, 8, 2) | 0;
    if (s.min != null && s.min !== '' && isFinite(parseFloat(s.min))) o.min = parseFloat(s.min);
    if (s.max != null && s.max !== '' && isFinite(parseFloat(s.max))) o.max = parseFloat(s.max);
    if (SRCS.indexOf(s.src) > 0) o.src = s.src;
    return Object.keys(o).length ? o : undefined;
  }
  /* an indicator may take another source only if it reads nothing but the close: found by trying it, on two made-up
     series that share every close and differ in every open, high and low */
  function srcOk(id) {
    if (id in SRCOK) return SRCOK[id]; var r = false;
    try {
      var D = I.DEF[id];
      if (D && !D.ext && !D.ui && !D.smc && !D.prof && !D.marks && !D.shapes && !D.kv && !D.spiral) {
        var A = [], B = [], p = 100; for (var i = 0; i < 260; i++) { p *= 1 + Math.sin(i * 1.7) * 0.01 + Math.cos(i * 0.37) * 0.006; A.push({ t: 1700000000 + i * 3600, o: p * 0.999, h: p * 1.004, l: p * 0.995, c: p, v: 100 + (i % 7) * 13 }); B.push({ t: 1700000000 + i * 3600, o: p * 1.002, h: p * 1.011, l: p * 0.989, c: p, v: 100 + (i % 7) * 13 }); }
        var pp = I.params(id, {}), a = JSON.stringify(I.compute(id, A, pp)); r = a.length > 40 && a === JSON.stringify(I.compute(id, B, pp));
      }
    } catch (e) { r = false; }
    return (SRCOK[id] = r);
  }
  function srcBars(bars, k) {
    return bars.map(function (b) { var v = k === 'open' ? b.o : k === 'high' ? b.h : k === 'low' ? b.l : k === 'hl2' ? (b.h + b.l) / 2 : k === 'hlc3' ? (b.h + b.l + b.c) / 3 : k === 'ohlc4' ? (b.o + b.h + b.l + b.c) / 4 : (b.h + b.l + 2 * b.c) / 4; return { t: b.t, o: b.o, h: b.h, l: b.l, c: v, v: b.v }; });
  }
  /* the strip between the outermost shown levels, painted under the plots */
  function LevelBg(rec) {
    var self = this; this.rec = rec;
    this.prim = { attached: function () { }, detached: function () { }, updateAllViews: function () { },
      paneViews: function () { return [{ zOrder: function () { return 'bottom'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) {
        var x = self.rec.x, bg = bgOf(x, self.rec.def), L = levelsOf(x, self.rec.def).filter(function (l) { return !l.h; }); if (!bg || !bg.on || L.length < 2) return;
        var hi = -Infinity, lo = Infinity; L.forEach(function (l) { if (l.v > hi) hi = l.v; if (l.v < lo) lo = l.v; });
        var s = self.rec.list[0], y0 = s.priceToCoordinate(hi), y1 = s.priceToCoordinate(lo); if (y0 == null || y1 == null) return;
        sp.context.fillStyle = rgba(bg.c, bg.a / 100); sp.context.fillRect(0, Math.min(y0, y1), sp.mediaSize.width, Math.abs(y1 - y0));
      }); } }; } }]; } };
  }
  /* TradingView's plotshape / plot.style_cross: tup a triangle above the bar, tdn a triangle below it, cross a + at the value */
  var SHP = { tup: 1, tdn: 1, cross: 1 };
  function Shapes(cell, rec) {
    var self = this; this.cell = cell; this.rec = rec;
    this.prim = { attached: function () { }, detached: function () { }, updateAllViews: function () { },
      paneViews: function () { return [{ zOrder: function () { return 'top'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) { try { self.paint(sp.context); } catch (e) { } }); } }; } }]; } };
  }
  Shapes.prototype.paint = function (ctx) {
    var rec = this.rec, D = rec.def, x = rec.x, v = rec.vals, cell = this.cell; if (!v) return;
    var ts = cell.chart.timeScale(), s = rec.list[0], bars = cell.bars, n = cell.replay ? cell.replay.i + 1 : bars.length, r = ts.getVisibleLogicalRange(); if (!r || !n) return;
    var i0 = Math.max(0, Math.floor(r.from) - 2), i1 = Math.min(n - 1, Math.ceil(r.to) + 2), bw = Math.max(1, ts.options().barSpacing || 6);
    D.plots.forEach(function (pl, j) {
      var k = pl[1]; if (!SHP[k]) return; var Q = plotSt(x, D, j), a = v[pl[0]]; if (Q.h || !a) return;
      ctx.fillStyle = ctx.strokeStyle = rgba(Q.c, Q.a / 100); ctx.lineWidth = Math.max(1, Q.w);
      var sz = Math.max(3, Math.min(6, bw * 0.45)), arm = Math.max(2.5, Math.min(5, bw * 0.4)) + (Q.w - 1);
      for (var i = i0; i <= i1; i++) {
        if (!I.ok(a[i])) continue; var xx = ts.logicalToCoordinate(i); if (xx == null) continue;
        if (k === 'cross') { var yc = s.priceToCoordinate(a[i]); if (yc == null) continue; ctx.beginPath(); ctx.moveTo(xx - arm, yc); ctx.lineTo(xx + arm, yc); ctx.moveTo(xx, yc - arm); ctx.lineTo(xx, yc + arm); ctx.stroke(); continue; }
        var b = bars[i]; if (!b) continue;
        if (k === 'tup') { var yh = s.priceToCoordinate(b.h); if (yh == null) continue; var y1 = yh - 6; ctx.beginPath(); ctx.moveTo(xx, y1 - 2 * sz); ctx.lineTo(xx + sz, y1); ctx.lineTo(xx - sz, y1); ctx.closePath(); ctx.fill(); }
        else { var yl = s.priceToCoordinate(b.l); if (yl == null) continue; var y2 = yl + 6; ctx.beginPath(); ctx.moveTo(xx, y2 + 2 * sz); ctx.lineTo(xx + sz, y2); ctx.lineTo(xx - sz, y2); ctx.closePath(); ctx.fill(); }
      }
    });
  };
  /* labels an indicator puts on the chart (TradingView's label.new): Zig Zag's reversal price, change and volume;
     Pivot Points' «R1 (price)» at the start (Left) or end (Right) of each period */
  function Labs(cell, rec) {
    var self = this; this.cell = cell; this.rec = rec;
    this.prim = { attached: function () { }, detached: function () { }, updateAllViews: function () { },
      paneViews: function () { return [{ zOrder: function () { return 'top'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) { try { self.paint(sp.context); } catch (e) { } }); } }; } }]; } };
  }
  Labs.prototype.paint = function (ctx) {
    var rec = this.rec, D = rec.def, x = rec.x, v = rec.vals, cell = this.cell; if (!v || !v._labs || x.off) return;
    var ts = cell.chart.timeScale(), s = rec.list[0], bars = cell.bars, n = cell.replay ? cell.replay.i + 1 : bars.length, r = ts.getVisibleLogicalRange(); if (!r || !n) return;
    var dp = cell.prec(), fp = function (z) { return (+z).toFixed(dp); }, fv = function (z) { return P.fmtVol ? P.fmtVol(z) : String(Math.round(z)); };
    ctx.font = '12px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif';
    v._labs.forEach(function (L) {
      if (L.i >= n || L.i < Math.floor(r.from) - 60 || L.i > Math.ceil(r.to) + 60) return;
      var xx = P.lx(ts, L.i); if (xx == null) return;
      var lines, col;
      if (L.zz) {
        var z = L.zz, t1 = ''; if (z[0]) t1 += fp(L.p) + ' '; if (z[1]) t1 += '(' + (z[4] > 0 ? '+' : '') + (z[2] ? (+z[5]).toFixed(2) + '%' : fp(z[4])) + ') ';
        lines = [t1.trim()]; if (z[3]) lines.push(fv(z[6])); lines = lines.filter(function (q) { return q; }); if (!lines.length) return; col = L.c;
      } else {
        var j = rec.keys.indexOf(L.k); if (j < 0) return; var Q = plotSt(x, D, j); if (Q.h || (D.plotIf && D.plotIf[L.k] && !D.plotIf[L.k](x.p))) return;
        lines = [(L.tx ? L.tx + ' ' : '') + (L.pr ? '(' + fp(L.p) + ')' : '')]; col = rgba(Q.c, Q.a / 100);
      }
      var b = bars[L.i], lh = 14, y;
      ctx.fillStyle = col; ctx.textBaseline = 'middle';
      if (L.s === 'a' || L.s === 'b') {
        var yb = s.priceToCoordinate(L.s === 'a' ? (b ? b.h : L.p) : (b ? b.l : L.p)); if (yb == null) return; ctx.textAlign = 'center';
        lines.forEach(function (t, q) { y = L.s === 'a' ? yb - 8 - (lines.length - 1 - q) * lh : yb + 8 + q * lh; ctx.fillText(t, xx, y); });
      } else {
        var yl = s.priceToCoordinate(L.p); if (yl == null) return; ctx.textAlign = L.s === 'l' ? 'right' : 'left'; ctx.fillText(lines[0], L.s === 'l' ? xx - 4 : xx + 4, yl);
      }
    });
  };
  /* TradingView's RSI gradient fills: between the line and 70 (30), from clear at 70 (30) to full colour at 100 (0);
     and the «Bull» / «Bear» labels of its divergences */
  function RsiFx(cell, rec) {
    var self = this; this.cell = cell; this.rec = rec;
    this.prim = { attached: function () { }, detached: function () { }, updateAllViews: function () { },
      paneViews: function () { return [{ zOrder: function () { return 'bottom'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) { try { self.paint(sp.context, sp.mediaSize.width, false); } catch (e) { } }); } }; } },
        { zOrder: function () { return 'top'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) { try { self.paint(sp.context, sp.mediaSize.width, true); } catch (e) { } }); } }; } }]; } };
  }
  RsiFx.prototype.paint = function (ctx, W, top) {
    var rec = this.rec, D = rec.def, x = rec.x, v = rec.vals, cell = this.cell; if (!v || !v.v) return;
    var ts = cell.chart.timeScale(), s = rec.list[0], n = cell.replay ? cell.replay.i + 1 : cell.bars.length, r = ts.getVisibleLogicalRange(); if (!r || !n) return;
    var i0 = Math.max(0, Math.floor(r.from) - 2), i1 = Math.min(n - 1, Math.ceil(r.to) + 2), S = x.st || {};
    if (!top) {
      Object.keys(D.grad).forEach(function (k) {
        var g = D.grad[k], G = S[k] || {}; if (G.h) return;
        var yf = s.priceToCoordinate(g[0]), yb = s.priceToCoordinate(g[1]); if (yf == null || yb == null) return;
        var path = new Path2D(), started = false, lastX = null;
        for (var i = i0; i <= i1; i++) { var val = v.v[i]; if (!I.ok(val)) continue; var xx = ts.logicalToCoordinate(i), yy = s.priceToCoordinate(val); if (xx == null || yy == null) continue;
          if (!started) { path.moveTo(xx, yb); started = true; } path.lineTo(xx, yy); lastX = xx; }
        if (!started) return; path.lineTo(lastX, yb); path.closePath();
        var c = G.c || g[2], gr = ctx.createLinearGradient(0, yf, 0, yb); gr.addColorStop(0, rgba(c, 1)); gr.addColorStop(1, rgba(c, 0));
        ctx.save(); ctx.beginPath(); if (yf < yb) ctx.rect(0, -1e4, W, yb + 1e4); else ctx.rect(0, yb, W, 1e5); ctx.clip(); ctx.fillStyle = gr; ctx.fill(path); ctx.restore();
      });
      return;
    }
    if (!x.p.div || !v._div) return;
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [['bu', 'dbu', 'Bull', 1], ['be', 'dbe', 'Bear', -1]].forEach(function (o) {
      var j = rec.keys.indexOf(o[1]), PQ = plotSt(x, D, j); if (PQ.h) return;
      v._div[o[0]].forEach(function (i) {
        if (i < i0 || i > i1) return; var xx = ts.logicalToCoordinate(i), yy = s.priceToCoordinate(v.v[i]); if (xx == null || yy == null) return;
        var tw = ctx.measureText(o[2]).width + 10, bh = 16, by = o[3] > 0 ? yy + 5 : yy - 5 - bh;
        ctx.fillStyle = rgba(PQ.c, PQ.a / 100); ctx.beginPath();
        if (o[3] > 0) { ctx.moveTo(xx, yy); ctx.lineTo(xx + 5, by); ctx.lineTo(xx - 5, by); } else { ctx.moveTo(xx, yy); ctx.lineTo(xx + 5, by + bh); ctx.lineTo(xx - 5, by + bh); }
        ctx.closePath(); ctx.fill(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(xx - tw / 2, by, tw, bh, 3); else ctx.rect(xx - tw / 2, by, tw, bh); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillText(o[2], xx, by + bh / 2 + 0.5);
      });
    });
  };
  Cell.prototype.clearInds = function () {
    var ch = this.chart;
    Object.keys(this.series).forEach(function (u) { if (this.series[u].destroy) this.series[u].destroy(); (this.series[u].list || []).forEach(function (s) { try { ch.removeSeries(s); } catch (e) { } }); if (this.series[u].band) { try { this.series[u].band.detach(); } catch (e) { } } if (this.series[u].segs) this.series[u].segs.detach(); }, this);
    this.series = {}; this.indSig = '';                       /* rebuilt on the next render (a new market or timeframe clears them) */
    var ps = ch.panes(); for (var k = ps.length - 1; k >= 1; k--) { try { ch.removePane(k); } catch (e) { } }
  };
  Cell.prototype.buildInds = function () {
    /* owner 2026-12-15: turning an indicator on or off rebuilds them all; the candles stay put (the same bars in view, the panes at the heights they had) */
    /* also when one of them changed its shape by itself (a picture or a script that came in later): without the old lines that
       reach ahead of the last candle the library moves the whole chart back by as many candles (Omid Dabbaghchi Mokri) */
    var keep = null;
    if ((this.indSig || Object.keys(this.series).length) && this.bars.length) try {
      var ts0 = this.chart.timeScale(), ps0 = this.chart.panes(), m0 = this.paneMap(), D0 = this.disp;
      keep = { lr: ts0.getVisibleLogicalRange(), t0: D0.length ? D0[0].t : null, i0: null, sf: { main: ps0[0].getStretchFactor() } };
      try { if (keep.t0 != null) keep.i0 = ts0.timeToIndex(keep.t0, true); } catch (e) { }
      m0.forEach(function (xs, k) { if (xs && xs[0] && ps0[k]) keep.sf[xs[0].u] = ps0[k].getStretchFactor(); });
    } catch (e) { keep = null; }
    this.clearInds();
    var ch = this.chart, self = this, pane = 0, panes = [], paneOf = {};
    function newPane(x) { var k = x.pj && paneOf[x.pj] ? paneOf[x.pj] : ++pane; paneOf[x.u] = k; return k; }   /* «Move to → existing pane» (Omid Dabbaghchi Mokri) */
    /* a script drawn by pine.js: in a pane of its own when its code says so, unless moved into the chart's pane, and the other
       way round for one drawn on the price, as «Move to» does on TradingView (Omid Dabbaghchi Mokri) */
    function pinePane(x, D, sc) { var osc = sc.d.ov === 0 || !!D.osc; return (osc ? x.pm !== 'main' : x.pm === 'pane') ? newPane(x) : 0; }
    this.cfg.inds.forEach(function (x) {
      var D = I.DEF[x.id]; if (!D || x.off) return;
      if (!visOn(x, self.cfg.tf)) { self.series[x.u] = { list: [], keys: [], def: D, x: x, pane: 0, hid: 1 }; return; }   /* Visibility: not drawn on this timeframe */
      if (D.pub && P.Pine && I.PUB) {          /* scripts that run in the visitor's browser (pubpine.js), drawn by pine.js as «our» ones are (Omid Dabbaghchi Mokri) */
        var bp = self.xform() ? self.disp : self.bars || [], scp = I.PUB.scene(x.id, self, bp, x.pn && x.pn.ov);
        if (scp) { var prp = P.Pine.build(self, x, pinePane(x, D, scp), scp); prp.pub = 1; if (prp.paneInfo) panes.push(prp.paneInfo); self.series[x.u] = prp; return; }
      }
      if (D.ours && P.Pine && I.OURS && I.OURS.sceneOf) {          /* «our» indicators: everything the script's code drew, as TradingView draws it (pine.js) */
        var r = I.OURS.sceneOf(x.id, self.cfg.sym, self.cfg.tf, x.pn && x.pn.ov);
        if (r && r.sc) {
          var pr = P.Pine.build(self, x, pinePane(x, D, r.sc), r.sc); pr.st = r.st; pr.spot = I.OURS.spot ? I.OURS.spot(self.cfg.sym) : '';
          if (pr.paneInfo) panes.push(pr.paneInfo);
          self.series[x.u] = pr; return;
        }
        self.series[x.u] = { list: [], keys: [], def: D, x: x, pane: 0, pend: r ? r.st : 'none' }; return;
      }
      var pi = D.pane === true && x.pm !== 'main' || D.pane !== true && D.pane !== 'vol' && x.pm === 'pane' ? newPane(x) : 0, list = [], keys = [], ST = x.st || {};   /* «Move to»: an oscillator into the chart's pane, a price indicator into a pane of its own (Omid Dabbaghchi Mokri) */
      D.plots.forEach(function (pl, j) {
        var key = pl[0], Q = plotSt(x, D, j), kind = pl[1] === 'hist' ? 'hist' : Q.t === 'mark' ? 'line' : Q.t, col = rgba(Q.c, Q.a / 100), s;
        var base = { priceLineVisible: false, lastValueVisible: st.look.indL === 'h' ? false : Q.lv != null ? !!Q.lv : pi > 0 && kind !== 'dots' && (!D.lastv || D.lastv.indexOf(key) >= 0), crosshairMarkerVisible: false, title: st.look.indL === 'nv' && !j ? indShort(x) : '', visible: !Q.h };
        if (D.pane === 'vol') { base.priceScaleId = 'v_' + x.u; base.lastValueVisible = false; }
        else if (pi === 0 && (x.pin || x.pm === 'main')) base.priceScaleId = !x.pin || x.pin === 'n' ? 'pin_' + x.u : x.pin === 'l' ? 'left' : 'right';   /* «Pin to scale», as on TradingView */
        else if (pi > 0 && x.pin && !(x.pj && paneOf[x.pj] === pi)) base.priceScaleId = x.pin === 'l' ? 'left' : x.pin === 'n' ? 'pin_' + x.u : 'right';   /* «Pin to scale» in a pane of its own (Omid Dabbaghchi Mokri) */
        else if (pi > 0 && x.pj && paneOf[x.pj] === pi && x.pin !== 'r') base.priceScaleId = x.pin === 'l' ? 'left' : 'pj_' + x.u;   /* joined another pane: its own scale, so neither squashes the other */
        if (kind === 'hist') s = ch.addSeries(LW.HistogramSeries, Object.assign(base, { color: 'rgba(148,163,184,.5)', priceFormat: x.id === 'vol' ? { type: 'volume' } : { type: 'price', precision: 2, minMove: 0.01 } }), pi);
        else s = ch.addSeries(LW.LineSeries, Object.assign(base, { color: col, lineWidth: Q.w, lineStyle: Q.d, lineVisible: kind !== 'dots' && !SHP[kind], lineType: kind === 'step' ? 1 : 0, pointMarkersVisible: (kind === 'dots' || Q.t === 'mark') && !SHP[kind], pointMarkersRadius: kind === 'dots' && x.id === 'fract' ? 2.6 : Math.max(1.6, Q.w + 0.4) }), pi);
        if (D.pane === 'vol') s.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
        list.push(s); keys.push(key);
      });
      if (pi && list[0]) levelsOf(x, D).forEach(function (lv) { if (!lv.h) list[0].createPriceLine({ price: lv.v, color: rgba(lv.c, lv.a / 100), lineWidth: lv.w, lineStyle: lv.d, axisLabelVisible: !!lv.ax, title: '' }); });
      if (pi && list[0]) {                                /* the pane's range: the trader's two bounds, else the indicator's own, else automatic */
        var rmin = ST.min != null ? ST.min : D.range ? D.range[0] : null, rmax = ST.max != null ? ST.max : D.range ? D.range[1] : null;
        if (rmin != null && rmax != null && rmax > rmin) list[0].applyOptions({ autoscaleInfoProvider: function () { return { priceRange: { minValue: rmin, maxValue: rmax } }; } });
      }
      /* pane values: volume-like ones abbreviated (1.2K), price-unit ones with the symbol's decimals, the rest with 2 */
      if (pi && D.fmt === 'vol') list.forEach(function (s) { s.applyOptions({ priceFormat: { type: 'volume' } }); });
      else if (pi && D.fmt === 'price') list.forEach(function (s) { s.applyOptions({ priceFormat: { type: 'price', precision: self.prec(), minMove: Math.pow(10, -self.prec()) } }); });
      else if (pi) list.forEach(function (s) { s.applyOptions({ priceFormat: { type: 'price', precision: 2, minMove: 0.01 } }); });
      if (pi && ST.prec != null) list.forEach(function (s) { s.applyOptions({ priceFormat: { type: 'price', precision: ST.prec, minMove: Math.pow(10, -ST.prec) } }); });
      if (x.id !== 'vol' && pi === 0 && D.pane !== 'vol') list.forEach(function (s) { s.applyOptions({ priceFormat: { type: 'price', precision: self.prec(), minMove: Math.pow(10, -self.prec()) } }); });
      if (D.spiral && list[0]) {                          /* the Bitcoin Spiral paints its own pane */
        try {
          list[0].attachPrimitive({ updateAllViews: function () { }, paneViews: function () { return [{ zOrder: function () { return 'top'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) { try { P.paintSpiral(sp.context, sp.mediaSize.width, sp.mediaSize.height, spiralNow(self), T); } catch (e) { } }); } }; } }]; } });
          list[0].applyOptions({ lastValueVisible: false }); var pn = ch.panes()[pi]; if (pn && pn.setHeight) pn.setHeight(Math.max(300, Math.round(self.box.clientHeight * 0.55)));
        } catch (e) { }
      }
      var rec = { list: list, keys: keys, def: D, x: x, pane: pi };
      if (D.band || D.cloud) { rec.band = new Band(self, rec); list[0].attachPrimitive(rec.band.prim); }
      if (D.segs && list[0]) { rec.segs = new Segs(self, rec); list[0].attachPrimitive(rec.segs.prim); }
      if (list[0] && (x.id === 'zz' || x.id === 'piv') && D.tvb) { try { list[0].attachPrimitive(new Labs(self, rec).prim); } catch (e) { } }
      if (list[0] && D.plots.some(function (pl) { return SHP[pl[1]]; })) { try { list[0].attachPrimitive(new Shapes(self, rec).prim); } catch (e) { } }
      if (pi && list[0]) {
        var BG = bgOf(x, D); if (BG && BG.on) { try { list[0].attachPrimitive(new LevelBg(rec).prim); } catch (e) { } }
        if (D.grad) { try { list[0].attachPrimitive(new RsiFx(self, rec).prim); } catch (e) { } }
        var dp = ST.prec != null ? ST.prec : D.fmt === 'price' ? self.prec() : 2;
        panes.push({ pn: x.id, series: list[0], list: list.slice(), pi: (function (k) { return function () { return k; }; })(pi), fmt: D.fmt === 'vol' ? function (v) { return P.fmtVol ? P.fmtVol(v) : String(Math.round(v)); } : (function (n) { return function (v) { return (+v).toFixed(n); }; })(dp) });
      }
      if (D.kv && list[1]) { rec.kv = new KVol(self, rec); list[1].attachPrimitive(rec.kv.prim); }
      self.series[x.u] = rec;
    });
    var ps = ch.panes();
    try { ps[0].setStretchFactor(ps.length > 2 ? 2.4 : 3); for (var k = 1; k < ps.length; k++) ps[k].setStretchFactor(1); } catch (e) { }
    this._panes = panes; if (this.drawer) this.drawer.setPanes(panes);      /* each indicator pane can be drawn on (draw.js) */
    this.paneStretch(); var me = this; setTimeout(function () { me.paneUpd(); }, 80);
    if (keep && this._pmax == null) { try { var ps1 = ch.panes(), m1 = this.paneMap(), col1 = this._pcol || {}; if (keep.sf.main) ps1[0].setStretchFactor(keep.sf.main);
      m1.forEach(function (xs, k) { var f = xs && xs[0] && !col1[xs[0].u] && keep.sf[xs[0].u]; if (f && ps1[k]) ps1[k].setStretchFactor(f); }); } catch (e) { } }
    this._keepV = keep;
    this.indSig = this.cfg.inds.map(function (x) { return x.id + JSON.stringify(x.p) + (x.off ? 0 : 1) + (x.st ? JSON.stringify(x.st) : '') + (x.pn ? JSON.stringify(x.pn) : '') + (x.pin || '') + (x.pj ? '>' + x.pj : '') + (x.pm ? '@' + x.pm : ''); }).join('|') + this.cfg.type;
  };
  Cell.prototype.indValues = function (x, bars) {
    if (!bars.length) return {};
    var src = this.cfg.type === 'heikin' && x.id !== 'vol' ? this.disp : bars;
    if (x.id === 'kvol') return I.compute('kvol', bars, x.p, kvOpt(this, x, bars));
    if (x.st && x.st.src && srcOk(x.id)) src = srcBars(src, x.st.src);
    I.cur = this; try { return I.compute(x.id, src, x.p); } finally { I.cur = null; }        /* «our» indicators (ours.js) read the chart's market and timeframe */
  };
  /* server-made series some indicators stand on (Style Cycle, Spiral: data/kind.json · Macro Regime: data/macro_regime.json) */
  var EXTSRC = { kind: '/data/kind.json', macro: '/data/macro_regime.json' }, extBusy = {};
  function prepMacro(j) {
    var mp = {}; (Array.isArray(j.rows) ? j.rows : []).forEach(function (r) { var d = Math.floor(Date.parse(r[0] + 'T00:00:00Z') / 86400000); if (isFinite(d) && r[1] >= 0 && r[1] <= 4) mp[d] = [r[1] | 0, r[2] | 0, r[3] ? 1 : 0]; });
    j.map = mp; return j;
  }
  function ensureExt(cell) {
    cell.cfg.inds.forEach(function (x) {
      var D = I.DEF[x.id], k = D && D.ext; if (!k || I.EXT[k] || extBusy[k]) return; extBusy[k] = 1;
      P.getJSON(EXTSRC[k] + '?v=' + Math.floor(Date.now() / 36e5)).then(function (j) {
        if (!j || typeof j !== 'object') throw 0; I.EXT[k] = k === 'macro' ? prepMacro(j) : j;
        cells.forEach(function (c) { c.renderInds(true); c.marks(); c.legend(); macroBox(c); if (c.drawer) c.drawer.update(); });
      }).catch(function () { delete extBusy[k]; toast(T('extFail')); });
    });
  }
  /* our indicators (ours.js) fetch their results on their own: when new ones arrive, the charts that show them draw again */
  P.redrawInds = function (rebuild) {
    cells.forEach(function (c) {
      if (!c.cfg.inds.some(function (x) { return I.DEF[x.id] && I.DEF[x.id].ours && !x.off; })) return;
      if (rebuild) c.indSig = ''; c.renderInds(true); c.marks(); c.legend(); if (c.drawer) c.drawer.update();
    });
  };
  I.OURS_MISS = function (s, tf, items) { toast(T('oursNone', { s: s, tf: tf, n: items.map(function (x) { return T('in_' + x[0]) + ' (' + x[1] + ')'; }).join(RTL() ? '، ' : ', ') })); };
  I.OURS_NOTE = function (k, s, n) { toast(T(k, { s: P.pair(s), n: n })); };
  function spiralNow(cell) {
    var b = cell.cfg.sym === 'BTC' && cell.bars.length ? cell.bars[cell.bars.length - 1] : null, sc = I.EXT.kind && I.EXT.kind.style_cycle, t, p;
    if (b) { t = b.t * 1000; p = b.c; } else if (sc && sc.price > 0) { t = Date.parse(sc.date + 'T00:00:00Z'); p = +sc.price; } else return null;
    var d = new Date(t); if (!isFinite(t) || !(p > 0)) return null;
    return { year: d.getUTCFullYear() + d.getUTCMonth() / 12 + (d.getUTCDate() - 1) / 365, price: p };
  }
  /* the Macro Regime dashboard: the script's table, as a small box on the chart */
  function macroBox(cell) {
    $$('.pm-macro', cell.el).forEach(function (x) { x.remove(); });
    var on = cell.cfg.inds.some(function (x) { return x.id === 'kmacro' && !x.off; }), M = I.EXT.macro, n = M && M.now; if (!on || !n) return;
    var RC = ['#ff1744', '#ff6d00', '#00c853', '#69f0ae', '#f4b400'], rc = RC[(M.regimes || []).indexOf(n.regime)] || '#f4b400', sc = n.scores || {};
    function row(a, b, c) { return '<tr><td>' + esc(a) + '</td><td' + (c ? ' style="color:' + c + '"' : '') + '>' + esc(String(b)) + '</td></tr>'; }
    function clr(v) { return v >= 65 ? '#00c853' : v >= 40 ? '#f4b400' : '#ff5a5f'; }
    var box = h('<div class="pm-macro" dir="ltr"><button type="button" class="pm-macx" aria-label="' + esc(T('close')) + '">\u2212</button><b>\u26A1 KURDISTANI MACRO REGIME</b><div class="pm-macr" style="color:' + rc + '"></div><table>' +
      row('CPI (YoY)', (+n.cpi).toFixed(2) + '%') + row('Real rate', (+n.real_rate).toFixed(2) + '%', n.real_rate < -0.5 ? '#00c853' : n.real_rate > 2 ? '#ff5a5f' : '#f4b400') + row('Fed / ECB rate', (+n.fed_rate).toFixed(2) + '% / ' + (+n.ecb_rate).toFixed(2) + '%') +
      row('VIX', (+n.vix).toFixed(1), n.vix > 25 ? '#ff5a5f' : '#00c853') + row('Unemployment', (+n.unemp).toFixed(2) + '%') + row('PMI proxy', (+n.pmi).toFixed(1), n.pmi < 50 ? '#ff5a5f' : '#00c853') + row('US GDP YoY', (+n.gdp).toFixed(2) + '%') +
      row('2Y-10Y / 2Y-30Y', (+n.yc).toFixed(2) + '% / ' + (+n.yc30).toFixed(2) + '%', n.yc < 0 ? '#ff5a5f' : '#00c853') + row('Recession risk', (n.rec_risk | 0) + '%', n.rec_risk > 60 ? '#ff5a5f' : n.rec_risk > 35 ? '#f4b400' : '#00c853') +
      row('Macro health', (n.health | 0) + '/100', clr(n.health)) + row('Fed pivot score', (n.pivot | 0) + '%') + row('$ Milkshake', (n.milkshake | 0) + '/99') + row('Credit spread (HY-IG)', (+n.credit).toFixed(2) + '%') +
      ['XAU', 'BTC', 'DXY', 'SPX', 'TLT'].map(function (a) { return row(a + ' outlook', (sc[a] | 0) + ' / 100', clr(sc[a] | 0)); }).join('') + '</table><small></small></div>');
    $('.pm-macr', box).textContent = String(n.regime) + '  \u00B7  ' + String(n.risk);
    $('small', box).textContent = String(n.date) + ' \u00B7 FRED \u00B7 ' + T('macroNote');
    $('.pm-macx', box).onclick = function () { box.classList.toggle('min'); };
    cell.el.appendChild(box);
  }
  Cell.prototype.renderInds = function (full, isNew) {
    ensureExt(this);
    var sig = this.cfg.inds.map(function (x) { return x.id + JSON.stringify(x.p) + (x.off ? 0 : 1) + (x.st ? JSON.stringify(x.st) : '') + (x.pn ? JSON.stringify(x.pn) : '') + (x.pin || '') + (x.pj ? '>' + x.pj : '') + (x.pm ? '@' + x.pm : ''); }).join('|') + this.cfg.type;
    if (sig !== this.indSig) { this.buildInds(); full = true; }
    var self = this, bars = this.xform() ? this.disp : this.replay ? this.bars.slice(0, this.replay.i + 1) : this.bars, D = this.disp, n = bars.length, sec = this.tfSec();
    if (!n) return;
    this.lastVals = {};
    Object.keys(this.series).forEach(function (u) {
      var rec = self.series[u], x = rec.x;
      if (rec.pine || rec.pend) {                               /* «our» indicators: the picture is redrawn by pine.js; a newer one is asked for when due */
        if (rec.pub && I.PUB) I.PUB.sync(rec, self, bars);
        else if (I.OURS && I.OURS.sceneOf) I.OURS.sceneOf(x.id, self.cfg.sym, self.cfg.tf, x.pn && x.pn.ov);
        self.lastVals[u] = rec.pine ? P.Pine.render(rec, bars) : {};
        if (rec.pine) P.Pine.update(rec);
        return;
      }
      var v = self.indValues(x, bars), id = x.id;
      self.lastVals[u] = v;
      rec.keys.forEach(function (key, j) {
        var s = rec.list[j], arr = v[key]; if (!arr) return;
        var shift = 0;
        if (id === 'ichi') { var dsp = (x.p.disp || 26) - 1; if (key === 'spanA' || key === 'spanB') shift = dsp; if (key === 'lag') shift = -dsp; }
        if (rec.def.shift && rec.def.shift[key]) { var SK = rec.def.shift[key]; shift = typeof SK === 'function' ? SK(x.p) : +x.p[SK] || 0; }      /* e.g. the Alligator's lines are drawn ahead */
        var color = null;
        if (v.col && v.col[key] && rec.def.sparse && rec.def.sparse[key]) { var cz = v.col[key], PZ = plotSt(x, rec.def, j), cOn = rgba(PZ.c, PZ.a / 100); color = function (i) { return cz[i] === 1 ? cOn : 'rgba(0,0,0,0)'; }; }
        else if (v.col && v.col[key]) { var ca = v.col[key]; color = function (i) { return ca[i] || null; }; }
        else if (rec.def.plots[j][1] === 'hist') color = function (i) {
          var HQ = plotSt(x, rec.def, j);
          if (id === 'ksc') return ['rgba(21,101,192,.85)', 'rgba(0,188,212,.75)', 'rgba(0,200,83,.85)', 'rgba(255,140,0,.85)', 'rgba(255,0,0,.85)'][v.ph[i]] || 'rgba(128,128,128,.4)';
          if (id === 'vol') { var b = D[i] || bars[i], pb = x.p.prev ? D[i - 1] || bars[i - 1] : null, VA = rec.def.tvb ? 0.5 : 0.42; return b && (pb ? b.c >= pb.c : b.c >= b.o) ? rgba(HQ.cu, VA) : rgba(HQ.cd, VA); }
          var val = arr[i], pv = arr[i - 1];
          if (rec.def.hsg) return rgba(val >= 0 ? HQ.cu : HQ.cd, HQ.a / 100);   /* TradingView: green at or above zero, red below */
          if (rec.def.h2) return rgba(pv != null && val - pv <= 0 ? HQ.cd : HQ.cu, HQ.a / 100);   /* TradingView: falling bars red, rising green */
          if (rec.def.h4) return rgba(val >= 0 ? (pv != null && pv < val ? HQ.cu : HQ.ca) : (pv != null && pv < val ? HQ.cb : HQ.cd), HQ.a / 100);   /* TradingView's four histogram colours */
          return val >= 0 ? rgba(HQ.cu, pv != null && val < pv ? 0.45 : 0.85) : rgba(HQ.cd, pv != null && val > pv ? 0.45 : 0.85);
        };
        if (rec.def.breaks) color = function (i) { var a = arr[i], b = arr[i + 1]; return I.ok(a) && I.ok(b) && a !== b ? 'rgba(0,0,0,0)' : null; };   /* LW colours a segment by its first point */
        function tAt(i) { var k = i + shift; if (k < n) return k >= 0 ? bars[k].t : null; return bars[n - 1].t + (k - n + 1) * sec; }
        var SP = rec.def.sparse && rec.def.sparse[key];
        function pt(i) { var tt = tAt(i), val = arr[i]; if (tt == null) return null; if (!I.ok(val)) return SP ? null : { time: tt }; var o = { time: tt, value: val }; if (color) { var cl = color(i); if (cl) o.color = cl; } return o; }
        if (full || shift || isNew) {
          var out = [], seen = {};
          for (var i = 0; i < n; i++) { var q = pt(i); if (q && !seen[q.time]) { seen[q.time] = 1; out.push(q); } }
          s.setData(out);
        } else { var q2 = pt(n - 1); if (q2 && q2.value != null) { try { s.update(q2); } catch (e) { } } }
      });
      if (rec.band) rec.band.vals = v;
      rec.vals = v;
      if (rec.segs) rec.segs.vals = v;
      if (rec.kv) { rec.kv.vals = v; rec.kv.req(); }
    });
    if (this._keepV) {
      var kp = this._keepV, ts1 = this.chart.timeScale(), sh = 0; this._keepV = null;
      try { if (kp.i0 != null) { var i1 = ts1.timeToIndex(kp.t0, true); if (i1 != null && isFinite(i1)) sh = i1 - kp.i0; } } catch (e) { sh = 0; }
      try { if (kp.lr) ts1.setVisibleLogicalRange({ from: kp.lr.from + sh, to: kp.lr.to + sh }); } catch (e) { }
      if (this._sr) this.showRange(this._sr); else if (this._fp) this.fit();      /* a range or a first view asked for a moment ago was not drawn yet when the view was noted down */
      /* never past the last candle: a picture that reaches beyond it (a fund whose prices end earlier) moved the chart into empty space (Omid Dabbaghchi Mokri) */
      try { var vr = ts1.getVisibleLogicalRange(), nD = this.disp.length; if (nD > 10 && vr && vr.from > nD - 10) this.fit(); } catch (e) { }
    }
    kvBars(this, full || isNew);
    if (this.legInds) this.legendInds();
  };

  /* ---- Entekhab layers: channel posts and indicator signals as markers; the live analysis box in the legend */
  Cell.prototype.layers = function () {
    var self = this, want = this.cfg.inds.filter(function (x) { return LAYERS[x.id] && !x.off; }).map(function (x) { return x.id; });
    this.layerSet = {};
    want.forEach(function (id) { layerData(id).then(function (j) { self.layerSet[id] = j; self.marks(); self.legend(); }); });
    if (!want.length) this.marks();
  };
  Cell.prototype.marks = function () {
    if (!this.mk) return;
    var self = this, L = this.layerSet || {}, out = [], bars = this.disp, n = bars.length, sym = this.cfg.sym, on = {};
    this.cfg.inds.forEach(function (x) { if (LAYERS[x.id] && !x.off) on[x.id] = 1; });
    if (!n) { this.mk.setMarkers([]); return; }
    function barT(t) { if (t < bars[0].t || t > bars[n - 1].t + self.tfSec()) return null; var lg = Math.floor(P.t2l(bars, t, self.tfSec())); return bars[Math.max(0, Math.min(n - 1, lg))].t; }
    this.markInfo = {};
    if (on.posts && L.posts) Object.keys(L.posts).forEach(function (id) {
      var r = L.posts[id]; if (!r || r.coin !== sym || !r.t0) return;
      var bt = barT(Math.floor(r.t0 / 1000)); if (bt == null) return;
      out.push({ time: bt, position: 'aboveBar', color: '#f7931a', shape: 'circle', size: 0.8, id: 'p' + id });
      self.markInfo['p' + id] = { kind: 'post', id: id, r: r };
    });
    if (on.sigs && L.sigs && L.sigs.signals) L.sigs.signals.forEach(function (sg) {
      if (sg.sym !== sym + 'USDT') return;
      var bt = barT(Math.floor(Date.parse(sg.t) / 1000)); if (bt == null) return;
      var up = sg.side === 'long', dn = sg.side === 'short';
      out.push({ time: bt, position: dn ? 'aboveBar' : 'belowBar', color: up ? '#34d399' : dn ? '#ff5a4d' : '#a78bfa', shape: up ? 'arrowUp' : dn ? 'arrowDown' : 'square', size: 1, id: 's' + sg.id });
      self.markInfo['s' + sg.id] = { kind: 'sig', s: sg };
    });
    if (on.news && L.news && Array.isArray(L.news.items)) {                       /* headlines about this coin at the moment they were published */
      var nb = newsBase(sym), byBar = {};
      L.news.items.forEach(function (it) {
        if (!it || !Array.isArray(it.coins) || it.coins.indexOf(nb) < 0) return;
        var bt = barT(Math.floor(Date.parse(it.date) / 1000)); if (bt == null) return;
        (byBar[bt] = byBar[bt] || []).push(it);
      });
      Object.keys(byBar).forEach(function (k) {
        var its = byBar[k], cat = ['security', 'regulation', 'etf_institutional', 'onchain', 'technical'].filter(function (c) { return its.some(function (x) { return x.category === c; }); })[0] || 'news';
        out.push({ time: +k, position: 'aboveBar', color: NEWSC[cat], shape: 'square', size: 0.7, text: its.length > 1 ? String(its.length) : '', id: 'n' + k });
        self.markInfo['n' + k] = { kind: 'news', items: its };
      });
    }
    if (I.EXT.macro && this.cfg.inds.some(function (x) { return x.id === 'kmacro' && !x.off; })) (I.EXT.macro.signals || []).slice(-300).forEach(function (sg, k) {   /* the Macro Regime script's signals */
      var bt = barT(Math.floor(Date.parse(sg[0] + 'T12:00:00Z') / 1000)), c = String(sg[1] || '').slice(0, 16); if (bt == null) return;
      var up = c === 'XAU+' || c === 'BTC+' || c === 'PIVOT?' || c === 'OIL-', sh = c.slice(0, 2) === 'R:';
      out.push({ time: bt, position: up ? 'belowBar' : 'aboveBar', color: c === 'XAU+' ? '#ffd700' : c === 'BTC+' ? '#f7931a' : c === 'PIVOT?' ? '#69f0ae' : sh ? '#e5e7eb' : '#ff5a5f', shape: sh ? 'square' : up ? 'arrowUp' : 'arrowDown', size: 0.8, text: sh ? '\u21BA ' + c.slice(2) : c, id: 'm' + k });
    });
    this.cfg.inds.forEach(function (x) {                                           /* plotshape() of the visitor's scripts */
      var D = I.DEF[x.id], v = self.lastVals && self.lastVals[x.u]; if (x.off || !D || !D.shapes || !v) return;
      D.shapes.forEach(function (sh) { var arr = v[sh.key]; if (!arr) return; var cnt = 0; for (var i = Math.min(arr.length, n) - 1; i >= 0 && cnt < 300; i--) if (arr[i] > 0 && bars[i]) { cnt++; out.push({ time: bars[i].t, position: sh.below ? 'belowBar' : 'aboveBar', color: sh.color, shape: sh.below ? 'arrowUp' : 'arrowDown', size: 0.8, text: sh.text, id: 'u' + x.u + sh.key + i }); } });
    });
    this.cfg.inds.forEach(function (x) {                                           /* candlestick patterns found on the bars */
      if (x.off || !I.DEF[x.id] || !I.DEF[x.id].marks) return;
      I.candles(bars, x.id).slice(-400).forEach(function (m) { out.push({ time: bars[m.i].t, position: m.d > 0 ? 'belowBar' : 'aboveBar', color: m.d > 0 ? '#34d399' : m.d < 0 ? '#ff5a4d' : '#9ca3af', shape: m.d > 0 ? 'arrowUp' : m.d < 0 ? 'arrowDown' : 'circle', size: 0.7, text: m.c, id: 'c' + x.id + m.i }); });
    });
    if (st.look.tExe && !this.blind) (execList()[sym] || []).forEach(function (m, k) {    /* «Execution marks»: where Buy or Sell put a position */
      var bt = barT(m.t); if (bt == null) return; var by = m.s === 'buy';
      out.push({ time: bt, position: by ? 'belowBar' : 'aboveBar', color: by ? '#2962ff' : '#f23645', shape: by ? 'arrowUp' : 'arrowDown', size: 1, text: st.look.tExeL ? T(by ? 'tdBuy' : 'tdSell') + ' ' + self.fmt(m.p) : '', id: 'x' + k });
    });
    if (this.btMarks) this.btMarks.forEach(function (m) { var bt = barT(m.time); if (bt != null) out.push(Object.assign({}, m, { time: bt })); });
    out.sort(function (a, b) { return a.time - b.time; });
    try { this.mk.setMarkers(out); } catch (e) { }
  };

  /* ---- legend (top-left): symbol, timeframe, source, OHLC of the bar under the cursor, indicator values */
  /* a coin's chart that stands on a stored copy (the open bank, the site's own file, this browser's last candles) because no
     exchange answers, or because the bank itself was picked: the moment its candles reach to, else 0. Its age is written
     beside the source, and no countdown runs, so an old price is never read as the live one (Omid Dabbaghchi Mokri) */
  Cell.prototype.lateAt = function () {
    var F = this.feed, s = this.cfg.sym, I, D = this.bars, z = D && D[D.length - 1]; if (!F || !z || this.replay || this.blind || F.state !== 'snap') return 0;
    I = P.inst(s) || {}; if (!(F._old || I.kind === 'usdt' || (P.isPerp && P.isPerp(s)))) return 0;
    var at = F.at || (z.t + this.tfSec()) * 1000; return at > Date.now() ? z.t * 1000 : at;   /* a day or week still being formed */
  };
  Cell.prototype.lateUpd = function () {
    var e = $('.pm-late', this.el); if (!e) return; var t = this.lateAt(), a = t && P.pxAge ? P.pxAge({ t: t }) : '';
    if (e.textContent !== a) { e.textContent = a; e.title = a ? fmtT(Math.floor(t / 1000)) : ''; }
    $('.pm-l1', this.el).classList.toggle('late', !!t);
  };
  Cell.prototype.legend = function () {
    var c = this.cfg, F = this.feed, self = this;
    var stc = this.replay ? 'rep' : !F ? 'load' : F.state === 'live' ? 'live' : F.state === 'poll' ? 'poll' : F.state === 'snap' ? 'snap' : F.state === 'error' ? 'err' : 'load';
    var rs = F && F.R && F.R.source ? F.R.source() : '', rsn = rs === 'own' ? T('yourRate') : rs, ref = F && F.R ? ({ ecb: 'ECB', xapi: 'exchange-api' })[F.R.src] || '' : '';
    var src = P.isBitstamp && P.isBitstamp(c.sym) ? 'Bitstamp' : F && F.src === 'fx2' ? (P.fx2Source ? P.fx2Source(c.sym) : 'fx') : F && F.src === 'coinbase' ? 'Coinbase' : F && F.src === 'kraken' ? 'Kraken' : F && F.src === 'okx' ? 'OKX' : F && F.src === 'site' ? 'entekhab' + (F.meta && F.meta.src && F.meta.src.label ? ' · ' + esc(F.meta.src.label) : '') : F && F.src === 'tgju' ? 'tgju' : F && (F.src === 'irt' || F.src === 'fiat') ? 'Binance × ' + (rsn || '…') : F && F.src === 'fxr' ? ref : F && F.src === 'bybit' ? 'Bybit' : F && F.src === 'hyper' ? 'Hyperliquid' : F && F.src === 'srv' ? 'Binance Futures · entekhab' : F && F.src === 'binancef' ? 'Binance Futures' : F && F.src === 'ratio' ? esc(T('xt_rSrc')) : 'Binance';
    var I0 = P.inst(c.sym) || {}, isFut = I0.kind === 'fut', adj = isFut && P.futAdj && P.futAdj(c.sym);
    var stTitle = (F && F.src === 'fxr' && F.state === 'snap' ? T('refDaily') : T('st_' + stc)) + (F && F.state === 'snap' && F.at && F.src !== 'fxr' ? ' · ' + fmtT(Math.floor(F.at / 1000)) : '');
    var leg = $('.pm-leg', this.el), bl = this.blind, LS = st.look;
    if (bl) { isFut = false; src = esc(T('blIdx')); }                /* the blind challenge: no name, no source, prices as an index */
    leg.innerHTML = '<div class="pm-l1"><button type="button" class="pm-lsym" data-a="sym"' + (bl ? ' disabled' : '') + '>' + (bl ? '<b>🙈 ' + esc(T('blCoin')) + '</b>' : (LS.sLogo ? '<img src="' + esc(P.logo(c.sym)) + '" alt="" width="18" height="18" onerror="this.style.visibility=\'hidden\'">' : '') + (LS.sTitle ? '<b>' + esc(symTitle(c.sym)) + '</b>' : '')) + '</button>' +
      '<button type="button" class="pm-ltf" data-a="tf"' + (bl ? ' disabled' : '') + '>' + esc(tfLabel(bl ? bl.base : c.tf)) + '</button>' + (isFut ? '<button type="button" class="pm-badj' + (adj ? ' on' : '') + '" data-a="badj" aria-pressed="' + !!adj + '" title="' + esc(T('badjT')) + '">B-ADJ</button>' : '') + (LS.sMkt || this.lateAt() ? '<span class="pm-src">' + src + '</span><i class="pm-dot ' + stc + '" title="' + esc(stTitle) + '"></i><span class="pm-late" dir="auto"></span>' : '') +
      (this.replay ? '<span class="pm-repb">' + esc(T('replay')) + '</span>' : '') + '<span class="pm-ohlc"></span><span class="pm-cd"></span></div>' + (LS.sBuy && !bl ? bsbHtml() : '') + '<div class="pm-linds"></div><div class="pm-live"></div>';
    leg.querySelector('[data-a="sym"]').onclick = function (e) { setActive(self.i); symbolSearch(''); };
    leg.querySelector('[data-a="tf"]').onclick = function (e) { setActive(self.i); tfMenu(e.currentTarget); };
    var bj = leg.querySelector('[data-a="badj"]');
    if (bj) bj.onclick = function () { var on = P.futAdj(c.sym, !P.futAdj(c.sym)); cells.forEach(function (x) { if (x.cfg.sym === c.sym && !x.replay) x.load(); }); toast(T(on ? 'badjOn' : 'badjOff')); };
    /* the indicator rows outlive a redraw of the legend (same nodes), so a button under the pointer never vanishes */
    var fresh = $('.pm-linds', leg);
    if (this.legInds && this.legInds !== fresh && fresh && fresh.parentNode) { fresh.parentNode.replaceChild(this.legInds, fresh); } else this.legInds = fresh;
    this.lateUpd(); this.legendInds(); this.legendLast(); this.liveBox(); this.legendHooks();
  };
  Cell.prototype.legendLast = function (b, prev) {
    var leg = $('.pm-ohlc', this.el); if (!leg) return;
    var D = this.disp, n = D.length, live = !b; if (!b) { b = D[n - 1]; prev = D[n - 2]; }
    if (live) { this.tickHooks(); this.syncPL(); }
    if (!b) { leg.textContent = leg._h = ''; return; }
    var ch = prev ? (b.c / prev.c - 1) * 100 : 0, cls = b.c >= b.o ? 'up' : 'dn', f = this.fmt.bind(this);
    var LS = st.look, out = '', dc = prev ? b.c - prev.c : 0, tk = LS.sDay && P.tickers && P.tickers.d[this.cfg.sym];
    if (LS.sVals) out += '<span>O <b class="' + cls + '">' + f(b.o) + '</b></span><span>H <b class="' + cls + '">' + f(b.h) + '</b></span><span>L <b class="' + cls + '">' + f(b.l) + '</b></span><span>C <b class="' + cls + '">' + f(b.c) + '</b></span>';
    if (LS.sChg) out += '<span class="' + (ch >= 0 ? 'up' : 'dn') + '">' + (dc >= 0 ? '+' : '−') + f(Math.abs(dc)) + ' (' + (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%)</span>';
    if (LS.sVol && b.v) out += '<span>V <b>' + P.fmtV(b.v) + '</b></span>';
    if (tk && tk.chg != null && !this.blind) out += '<span class="pm-lday ' + (tk.chg >= 0 ? 'up' : 'dn') + '" title="' + esc(T('sDayH')) + '">' + esc(T('sDayL')) + ' ' + (tk.chg >= 0 ? '+' : '') + tk.chg.toFixed(2) + '%</span>';
    var wv = this._wv && this._wv.facts && !this.blind ? this._wv.facts(b) : null;
    if (wv) out += '<span class="pm-wv" dir="' + (RTL() ? 'rtl' : 'ltr') + '">' + wv.map(esc).join(' · ') + '</span>';
    if (leg._h !== out) { leg._h = out; leg.innerHTML = out; }      /* the same words are not written again: every write makes the browser work out the page's styles once more */
    /* «جان روند»: a row of its own under the open, high, low and close (Omid Dabbaghchi Mokri) */
    var lw = $('.pm-lfw', this.el), ln = this._wv && this._wv.line ? this._wv.line(b) : '';
    if (ln && !lw) { lw = h('<div class="pm-lfw"></div>'); leg.parentNode.insertAdjacentElement('afterend', lw); }
    if (lw && lw._h !== ln) { lw._h = ln; lw.innerHTML = ln; }
  };
  var PENDK = { err: 'oursFail', none: 'oursNoScene', calc: 'oursCalc', own: 'oursOwn' };   /* «our» indicator without a picture yet: what the legend says */
  /* the indicator rows on the price chart fold away behind one small arrow (TradingView's «hide indicator legend»),
     on computers as on phones; the choice is kept for next time */
  var LEGF = (function () { try { return localStorage.getItem('ek_legfold') === '1'; } catch (e) { return false; } })();
  Cell.prototype.legendInds = function (idx) {
    var box = this.legInds; if (!box) return;
    var self = this, html = '', VALS = [], SIG = [], VU = {}, PG = {}, nM = 0, DW = this.dwVals = {};
    this.cfg.inds.forEach(function (x, j) {
      var D = I.DEF[x.id], rec = self.series[x.u], v = self.lastVals && self.lastVals[x.u];
      var slOn = function (k, g) { var v = x.st && x.st[k]; return v === 1 || (v !== 0 && !!g); }, name = statusName(x, slOn('si', st.look.iInp)), vals = '';
      if (rec && rec.pine && !x.off) { var bare = !slOn('si', st.look.iInp); name = P.Pine.title(rec, bare) || name; if (bare) name = String(name).replace(/\s*\([^()]*\)\s*$/, ''); var n0 = (self.replay ? self.replay.i + 1 : self.bars.length); vals = P.Pine.legend(rec, idx == null ? null : Math.min(idx, n0 - 1)); var sEr = rec.pine.sc && rec.pine.sc.d && rec.pine.sc.d.er; if (sEr) vals = '<span class="pm-scbad" title="' + esc(sEr) + '">' + esc(sEr) + '</span>'; }
      else if (rec && rec.pend && !x.off) vals = '<span class="pm-mute">' + esc(T(PENDK[rec.pend] || 'loading')) + '</span>';
      else if (D && rec && v && !x.off) {
        var n = (self.replay ? self.replay.i + 1 : self.bars.length), i = idx == null ? n - 1 : idx;
        if (D.leg) vals = D.leg.map(function (k) { var a = v[k], val = a ? a[i] : null; if (!I.ok(val)) return ''; var col = k === 'v' ? I.kvolRgba(v.base[i], 1) : (v.col[k] && v.col[k][i]) || '#9ca3af'; return '<b style="color:' + col + '">' + P.fmtV(val) + '</b>'; }).join(' ');
        else vals = rec.keys.map(function (k, q) { var a = v[k], val = a ? a[i] : null; if (!I.ok(val) || (D.sparse && D.sparse[k])) return ''; var PQ = D.tvb ? plotSt(x, D, q) : null; if (PQ && PQ.h) return ''; var col = PQ && D.plots[q][1] !== 'hist' ? PQ.c : D.plots[q][2] || '#9ca3af'; return '<b style="color:' + col + '">' + (x.id === 'vol' && k === 'vol' ? P.fmtV(val) : Math.abs(val) >= 1000 || D.pane !== true ? self.fmt(val) : val.toFixed(2)) + '</b>'; }).join(' ');
      }
      DW[x.u] = vals;   /* the Data window shows every value, as TradingView's, even when the legend hides them */
      if (!slOn('sv', st.look.iVals) && !(rec && rec.pend && !rec.pine && !x.off) && !/^<span class="pm-scbad"/.test(vals)) vals = ''; if (!st.look.iTitle) name = ''; if (rec && rec.pine && rec.spot && !x.off) vals += ' <span class="pm-mute" title="' + esc(T('oursSpotH', { s: rec.spot })) + '">' + esc(T('oursSpot')) + '</span>';   /* the «spot» tag stays even with values off */   /* «not ready yet» shows even with values off */
      /* an indicator drawn in its own pane (RSI, MACD, «our» oscillators): its row sits at the top of that pane, as in TradingView */
      var pk = rec && !x.off && rec.pane > 0 ? rec.pane : 0;
      VALS.push(vals); VU[x.u] = vals; SIG.push(x.u + '|' + (x.off ? 1 : 0) + '|' + name + '|' + pk);
      /* as TradingView's status line: the title, then its inputs in grey without brackets («SMA 9 close») */
      var nmA = String(name || ''), nmB = '', nmM = /^(.*\S)\s*\(([^()]*)\)\s*$/.exec(nmA); if (nmM) { nmA = nmM[1]; nmB = nmM[2].split(/\s*,\s*/).join(' '); }
      var row = '<div class="pm-li' + (x.off ? ' off' : '') + '" data-u="' + esc(x.u) + '"><span class="pm-ln">' + esc(nmA) + '</span>' + (nmB ? ' <span class="pm-la">' + esc(nmB) + '</span>' : '') + ' <span class="pm-lvv">' + vals + '</span>' +
        '<span class="pm-lact"><button type="button" class="pm-ib" data-a="eye" title="' + esc(T(x.off ? 'show' : 'hide')) + '" aria-label="' + esc(T(x.off ? 'show' : 'hide') + ' · ' + name) + '">' + ic(x.off ? 'eyeoff' : 'eye') + '</button>' +
        (D ? '<button type="button" class="pm-ib" data-a="set" title="' + esc(T('settings')) + '" aria-label="' + esc(T('settings') + ' · ' + name) + '">' + ic('gear') + '</button>' : '') +
        '<button type="button" class="pm-ib" data-a="del" title="' + esc(T('remove')) + '" aria-label="' + esc(T('remove') + ' · ' + name) + '">' + ic('x') + '</button>' +
        (D ? '<button type="button" class="pm-ib" data-a="more" title="' + esc(T('more')) + '" aria-label="' + esc(T('more') + ' · ' + name) + '" aria-haspopup="menu">' + ic('more') + '</button>' : '') + '</span></div>';
      if (pk) (PG[pk] = PG[pk] || []).push(row); else { html += row; nM++; }
    });
    /* on a phone there is no hover to reveal these buttons, so they always show (mshell.css); the rows can fold away
       behind one small button so they never sit on the candles, as in TradingView's app */
    var nI = nM;
    if (nI) {
      var fbtn = '<button type="button" class="pm-ib pm-lcol' + (LEGF ? ' fold' : '') + '" data-a="fold" aria-expanded="' + !LEGF + '" title="' + esc(T(LEGF ? 'show' : 'hide')) + '" aria-label="' + esc(T(LEGF ? 'show' : 'hide') + ' · ' + T('indicators')) + '">' + ic('chev') + (LEGF ? '<span>' + nI + '</span>' : '') + '</button>';
      html = LEGF ? fbtn : de.classList.contains('pm-mob') ? fbtn + html : html + fbtn;
    }
    /* the rows are rebuilt only when the list itself changes. A price tick or a move of the crosshair changes the
       numbers alone, so the eye, gear and × stay under the pointer and a click on them always lands */
    var sig = LANG + '#' + (de.classList.contains('pm-mob') ? 'm' : 'd') + (LEGF ? 'f' : '') + '#' + SIG.join('~');
    if (box._sig === sig) {   /* folded too: the one arrow stays put, so it can be hovered and clicked while prices tick */
      var rows = (LEGF ? [] : $$('.pm-li', box)).concat(this._plg ? $$('.pm-li', this._plg) : []);
      if (LEGF || rows.length === VALS.length) { rows.forEach(function (r) { var e = r.querySelector('.pm-lvv'), q = VU[r.getAttribute('data-u')]; if (e && q != null && e._v !== q) { e._v = q; e.innerHTML = q; } }); this.plgSoon(); return; }
    }
    box._sig = sig;
    box.innerHTML = html;
    var plg = this._plg; if (!plg) { plg = this._plg = h('<div class="pm-plg"></div>'); this.el.appendChild(plg); }
    plg.innerHTML = Object.keys(PG).map(function (k) { return '<div class="pm-linds pm-plk" data-k="' + k + '">' + PG[k].join('') + '</div>'; }).join('');
    this.plgPos();
    var fb = $('.pm-lcol', box); if (fb) fb.onclick = function (e) { e.stopPropagation(); LEGF = !LEGF; try { localStorage.setItem('ek_legfold', LEGF ? '1' : '0'); } catch (er) { } cells.forEach(function (c) { c.legendInds(); }); };
    $$('.pm-li', box).concat($$('.pm-li', plg)).forEach(function (row) {
      var u = row.getAttribute('data-u'), x = self.cfg.inds.filter(function (z) { return z.u === u; })[0]; if (!x) return;
      $$('button', row).forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation(); var a = b.getAttribute('data-a');
          if (a === 'eye') { x.off = !x.off; self.indsChanged(); }
          if (a === 'del') { self.cfg.inds = self.cfg.inds.filter(function (z) { return z.u !== u; }); self.indsChanged(); }
          if (a === 'set') { if (I.DEF[x.id] && (I.DEF[x.id].ours || I.DEF[x.id].pub) && self.series[x.u] && self.series[x.u].pine && P.Pine.settings) P.Pine.settings(self, x, self.series[x.u]); else indSettings(self, x); }
          if (a === 'more') indMore(self, x, b);
        };
      });
      /* as on TradingView: a double-click on the row opens its settings, a right-click opens the «More» menu */
      row.ondblclick = function (e) { if (e.target.closest && e.target.closest('button')) return; e.stopPropagation(); e.preventDefault(); try { getSelection().removeAllRanges(); } catch (er) { } if (I.DEF[x.id] && (I.DEF[x.id].ours || I.DEF[x.id].pub) && self.series[x.u] && self.series[x.u].pine && P.Pine.settings) P.Pine.settings(self, x, self.series[x.u]); else if (I.DEF[x.id]) indSettings(self, x); };
      row.oncontextmenu = function (e) { if (!I.DEF[x.id]) return; e.preventDefault(); e.stopPropagation(); indMore(self, x, row, { x: e.clientX, y: e.clientY }); };
    });
  };
  /* TradingView's «More» (…) menu on an indicator's legend row: alert, visual order, visibility on intervals, move to
     another pane, copy, hide, settings, remove (Omid Dabbaghchi Mokri) */
  var ALIND = { rsi: 'rsi', sma: 'ma', ema: 'ma', bb: 'bb', st: 'st', stoch: 'stoch', macd: 'macd', vol: 'vol' };
  function indMore(cell, x, anchor, at) {
    var rec = cell.series[x.u], pk = rec && !x.off ? rec.pane || 0 : 0, nm = indShort(x), D = I.DEF[x.id] || {};
    function same() { return cell.cfg.inds.filter(function (z) { var r = cell.series[z.u]; return !z.off && r && (r.pane || 0) === pk; }); }
    var grp = same(), gi = grp.indexOf(x);
    function order(dir) {
      var L = cell.cfg.inds, i = L.indexOf(x); if (i < 0) return;
      if (dir === 'top' || dir === 'bottom') { L.splice(i, 1); if (dir === 'top') L.push(x); else L.unshift(x); }
      else { var nb = grp[gi + (dir === 'up' ? 1 : -1)], j = L.indexOf(nb); if (!nb || j < 0) return; L[i] = nb; L[j] = x; }
      cell.indsChanged();
    }
    function vis(mode) {
      var u = tfUnit(cell.cfg.tf); if (!u) return; var ci = VIS.findIndex(function (v) { return v[0] === u[0]; }); if (ci < 0) return;
      var S2 = Object.assign({}, x.st || {}), V = {};
      if (mode !== 'all') VIS.forEach(function (v, k) {
        var r = k === ci ? (mode === 'above' ? [1, u[1], v[1]] : mode === 'below' ? [1, 1, u[1]] : [1, u[1], u[1]])
          : (mode === 'above' ? k < ci : mode === 'below' ? k > ci : true) ? [0, 1, v[1]] : null;
        if (r && !(r[0] && r[1] === 1 && r[2] === v[1])) V[v[0]] = r;
      });
      if (Object.keys(V).length) S2.vis = V; else delete S2.vis;
      x.st = saneSt(x.id, S2); if (!x.st) delete x.st; cell.indsChanged();
    }
    function regroup(G) {                               /* panes from top to bottom; the first indicator of each owns it, the rest join it */
      G = G.filter(function (g) { return g.length; });
      var inP = {}; G.forEach(function (g) { g.forEach(function (z, i) { inP[z.u] = 1; if (i) z.pj = g[0].u; else delete z.pj; }); });
      cell.cfg.inds = cell.cfg.inds.filter(function (z) { return !inP[z.u]; }).concat([].concat.apply([], G)); cell._pmax = null; cell.indsChanged();
    }
    function panes() { var m2 = cell.paneMap(), G = []; for (var q = 1; q < m2.length; q++) G.push((m2[q] || []).slice()); return G; }
    function mvPane(dir) {                              /* «New pane above / below»: alone in a pane of its own */
      var G = panes(), a = pk - 1; if (a < 0 || !G[a]) return;
      if (G[a].length === 1) { var b2 = a + dir; if (b2 < 0 || b2 >= G.length) return; var t = G[a]; G[a] = G[b2]; G[b2] = t; return regroup(G); }
      G[a] = G[a].filter(function (z) { return z !== x; }); G.splice(dir < 0 ? a : a + 1, 0, [x]); regroup(G);
    }
    function joinPane(dir) {                            /* «Existing pane above / below»: into that pane, beside what is there */
      var G = panes(), a = pk - 1, b2 = a + dir; if (a < 0 || b2 < -1 || b2 >= G.length) return;
      G[a] = G[a].filter(function (z) { return z !== x; });
      if (b2 < 0) { delete x.pj; if (D.pane === true || D.ours || D.pub) x.pm = 'main'; else delete x.pm; cell.cfg.inds = cell.cfg.inds.filter(function (z) { return z !== x; }).concat([x]); return regroup(G); }   /* up into the chart's own pane, on a scale of its own */
      G[b2].push(x); regroup(G);
    }
    function fromMain(join) {                           /* from the chart's pane: «Existing pane below» or «New pane below» (Omid Dabbaghchi Mokri) */
      var G = panes(); if (D.pane === true && !D.ours && !D.pub) delete x.pm; else x.pm = 'pane'; delete x.pin;
      if (join && G[0]) G[0].push(x); else G.unshift([x]);
      regroup(G);
    }
    function alert() {
      var id = ALIND[x.id], pr = { kind: 'ind' }, p = x.p || {};
      if (id) { pr.ind = { id: id }; var ln = x.id === 'vol' ? p.ma : p.len; if (ln) pr.ind.len = ln; if (id === 'ma') pr.ind.ma = x.id; }
      else if (!D.ours && (D.pub || D.plots && D.plots.length)) pr.gen = x.u;      /* any other built-in indicator: its own plots (Omid Dabbaghchi Mokri) */
      if (P.alertDialog) P.alertDialog(cell, pr);
    }
    var np = cell.paneMap().length - 1, hasU = !!tfUnit(cell.cfg.tf), items = [
      { label: T('indAlertOn', { n: nm }), icon: 'bell', act: alert },
      { sep: 1 },
      { label: T('vOrder'), icon: '-', sub: [
        { label: T('toFront'), disabled: gi < 0 || gi === grp.length - 1, act: function () { order('top'); } },
        { label: T('toBack'), disabled: gi <= 0, act: function () { order('bottom'); } },
        { label: T('fwdOne'), disabled: gi < 0 || gi === grp.length - 1, act: function () { order('up'); } },
        { label: T('bwdOne'), disabled: gi <= 0, act: function () { order('down'); } }] },
      hasU ? { label: T('visIntervals'), icon: '-', sub: [
        { label: T('viAbove'), act: function () { vis('above'); } }, { label: T('viBelow'), act: function () { vis('below'); } },
        { label: T('viOnly'), act: function () { vis('only'); } }, { label: T('viAll'), act: function () { vis('all'); } }] } : null,
      pk === 0 && !D.ours && !D.pub && D.pane !== 'vol' ? { label: T('pinTo'), icon: '-', sub: ['r', 'l', 'n'].map(function (k) {   /* «Pin to scale» (Omid Dabbaghchi Mokri) */
        var main = st.look.pscale === 'left' ? 'l' : 'r', cur = x.pin || (x.pm === 'main' ? 'n' : main);
        return { label: T({ r: 'pinR', l: 'pinL', n: 'pinN' }[k]), on: cur === k, act: function () { x.pin = k === main && x.pm !== 'main' ? undefined : k; if (!x.pin) delete x.pin; cell.indsChanged(); cell.chart.applyOptions(allOpts(cell)); setTimeout(function () { cell.plgPos(); }, 120); } };
      }) } : null,
      pk === 0 && D.pane !== 'vol' ? { label: T('mvTo'), icon: '-', sub: [
        { label: T('mvExUp'), disabled: true },
        { label: T('mvExDn'), disabled: np < 1, act: function () { fromMain(true); } },
        { label: T('mvUp'), disabled: true },
        { label: T('mvDn'), act: function () { fromMain(false); } }] } : null,
      pk > 0 && !D.ours && !D.pub && D.pane !== 'vol' ? { label: T('pinTo'), icon: '-', sub: ['r', 'l', 'n'].map(function (k) {   /* «Pin to scale» for an indicator in its pane, as on TradingView (Omid Dabbaghchi Mokri) */
        var main = x.pj ? 'n' : st.look.pscale === 'left' ? 'l' : 'r', cur = x.pin || main;
        return { label: T({ r: 'pinR', l: 'pinL', n: 'pinN' }[k]), on: cur === k, act: function () { x.pin = k === main ? undefined : k; if (!x.pin) delete x.pin; cell.indsChanged(); cell.chart.applyOptions(allOpts(cell)); setTimeout(function () { cell.plgPos(); }, 120); } };
      }) } : null,
      pk > 0 ? { label: T('mvTo'), icon: '-', sub: [
        { label: T('mvExUp'), disabled: pk <= 1 && D.pane === 'vol', act: function () { joinPane(-1); } },
        { label: T('mvExDn'), disabled: pk >= np, act: function () { joinPane(1); } },
        { label: T('mvUp'), disabled: pk <= 1 && grp.length < 2, act: function () { mvPane(-1); } },
        { label: T('mvDn'), disabled: pk >= np && grp.length < 2, act: function () { mvPane(1); } }] } : null,
      { sep: 1 },
      { label: T('copy'), icon: 'copy', hint: 'Ctrl + C', act: function () { dClip = { ind: cloneInds([x])[0] }; toast(T('copied')); } },
      { label: T(x.off ? 'show' : 'hide'), icon: x.off ? 'eye' : 'eyeoff', act: function () { x.off = !x.off; cell.indsChanged(); } },
      { sep: 1 },
      D.p || D.ours ? { label: T('settings') + '…', icon: 'gear', act: function () { if ((D.ours || D.pub) && rec && rec.pine && P.Pine.settings) P.Pine.settings(cell, x, rec); else indSettings(cell, x); } } : null,
      { label: T('remove'), icon: 'trash', act: function () { cell.cfg.inds = cell.cfg.inds.filter(function (z) { return z.u !== x.u; }); cell.indsChanged(); } }
    ];
    menu(anchor, items, at ? { cls: 'pm-tvm', at: at } : { cls: 'pm-tvm' });
  }
  /* place each pane's indicator rows at the top-left of that pane; called after a rebuild and whenever the panes move */
  Cell.prototype.plgPos = function () { var w = this.plgRead(); if (w) w(); };
  /* the numbers alone changed and the rows stand where they stood: looked at once a picture for all charts together. Asking
     the browser for a place right after writing makes it lay out the whole page, which sixteen charts did at every move of
     the mouse (Omid Dabbaghchi Mokri, 2026-12-26) */
  var plgQ = [], plgRaf = 0;
  Cell.prototype.plgSoon = function () {
    if (plgQ.indexOf(this) < 0) plgQ.push(this);
    if (!plgRaf) plgRaf = requestAnimationFrame(function () { plgRaf = 0; var Q = plgQ; plgQ = []; Q.map(function (c) { return cells.indexOf(c) >= 0 ? c.plgRead() : null; }).forEach(function (w) { if (w) w(); }); });
  };
  /* first only reads; what it answers writes */
  Cell.prototype.plgRead = function () {
    var plg = this._plg; if (!plg || !this.chart) return null;
    var lw0 = 0, leg = $('.pm-leg', this.el); try { lw0 = this.chart.priceScale('left').width(); } catch (e) { }
    var lx = lw0 > 0 ? lw0 + 6 : 6, ps = this.chart.panes(), rows = $$('.pm-plk', plg), cr = rows.length ? this.el.getBoundingClientRect() : null;
    var at = rows.map(function (d) { var pn = ps[+d.getAttribute('data-k')], he = pn && pn.getHTMLElement && pn.getHTMLElement(); return he ? he.getBoundingClientRect() : null; });
    function put(d, k, v) { if (d.style[k] !== v) d.style[k] = v; }
    return function () {
      if (leg) {
        put(leg, 'left', lx + 'px');                       /* as on TradingView, the legend starts right of a left price scale (Omid Dabbaghchi Mokri) */
        var bg = leg.classList.contains('pm-lbg'), ga = leg.style.getPropertyValue('--pm-lbga') || '.5';
        if (plg.classList.contains('pm-lbg') !== bg) plg.classList.toggle('pm-lbg', bg);
        if (plg.style.getPropertyValue('--pm-lbga') !== ga) plg.style.setProperty('--pm-lbga', ga);
      }
      rows.forEach(function (d, i) {
        var r = at[i]; if (!r || r.height < 18) { put(d, 'display', 'none'); return; }
        put(d, 'display', ''); put(d, 'top', Math.round(r.top - cr.top + 3) + 'px'); put(d, 'left', (leg ? lx : 6) + 'px'); put(d, 'maxHeight', Math.max(18, Math.round(r.height - 6)) + 'px');
      });
    };
  };
  Cell.prototype.liveBox = function () {
    var box = $('.pm-live', this.el); if (!box) return;
    var on = this.cfg.inds.some(function (x) { return x.id === 'live' && !x.off; }), L = this.layerSet && this.layerSet.live, sym = this.cfg.sym + 'USDT', tf = this.cfg.tf, out = [];
    if (on && L && L.items) Object.keys(L.items).forEach(function (k) { (L.items[k].states || []).forEach(function (s) { if (s.sym === sym) out.push(s); }); });
    if (!on) { box.innerHTML = ''; return; }
    if (!L) { box.innerHTML = '<div class="pm-lv">' + esc(T('loading')) + '</div>'; return; }
    if (!out.length) { box.innerHTML = '<div class="pm-lv">' + esc(T('liveNone')) + '</div>'; return; }
    out.sort(function (a, b) { return (a.tf === tf ? -1 : 0) - (b.tf === tf ? -1 : 0); });
    box.innerHTML = out.slice(0, 3).map(function (s) {
      var f = s.f || {}, dir = f.dir === 'long' ? 'up' : f.dir === 'short' ? 'dn' : '';
      return '<div class="pm-lv"><b>' + esc(indTitle(s.ind)) + '</b> · ' + esc(s.tf) + ' · <span class="' + dir + '">' + esc(f.decision || f.dir || s.state || '') + '</span>' +
        (f.score != null ? ' · ' + esc(T('score')) + ' ' + esc(f.score) : '') + (f.regime ? ' · ' + esc(f.regime) : '') + ' <small>' + esc(fmtD(Math.floor(Date.parse(s.t) / 1000))) + '</small></div>';
    }).join('');
  };
  function indTitle(slug) { return String(slug || '').replace(/^kurdistani-/, 'Kurdistani ').replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  Cell.prototype.indsChanged = function () { this.renderInds(true); this.layers(); this.legend(); macroBox(this); if (this.drawer) this.drawer.update(); if (st.sync.ind) syncInds(this); save(); emit('inds', this); };
  /* «sync indicators»: every chart gets the same indicators, with the same settings, as the one just changed */
  var syncingInds = false;
  function cloneInds(a) { return a.map(function (x) { return { id: x.id, p: JSON.parse(JSON.stringify(x.p || {})), off: x.off ? 1 : undefined, u: P.uid(), st: x.st ? saneSt(x.id, JSON.parse(JSON.stringify(x.st))) : undefined, pn: x.pn && P.Pine ? P.Pine.sane(x.pn) : undefined, pin: x.pin, pm: x.pm }; }).map(function (x) { if (!x.off) delete x.off; if (!x.st) delete x.st; if (!x.pin) delete x.pin; if (!x.pm) delete x.pm; return x; }); }
  function syncInds(src) {
    if (syncingInds || !src || cells.length < 2) return;
    syncingInds = true;
    try { cells.forEach(function (c) { if (c === src) return; c.cfg.inds = cloneInds(src.cfg.inds); c.renderInds(true); c.layers(); c.legend(); }); } finally { syncingInds = false; }
  }
  Cell.prototype.onCross = function (p) {
    this.plusMove(p);
    var prog = cells.length > 1 && (p && p.time != null && p.point ? crossSrc !== this : crossBy !== this);      /* the line was put here by another chart */
    if (!p || p.time == null || !p.point) { this.legendLast(); if (this.legInds) this.legendInds(); emit('xbar', { cell: this, i: -1 }); this.tip(null); if (!prog) syncCross(this, null); return; }
    if (prog) {                                        /* reported again after a new price: this chart only shows another one's line, and its row stays on that candle */
      var xa = this._xAt; if (xa != null && this.disp[xa]) { this.legendLast(this.disp[xa], this.disp[xa - 1]); this.legendInds(xa); }
      return;
    }
    this._xAt = null;
    var D = this.disp, t = p.time, i = -1, lo = 0, hi = D.length - 1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (D[m].t === t) { i = m; break; } if (D[m].t < t) lo = m + 1; else hi = m - 1; }
    if (i >= 0) { this.legendLast(D[i], D[i - 1]); this.legendInds(i); emit('xbar', { cell: this, i: i }); }
    syncCross(this, t, p);
    var hit = this.ovl.hitEvent(p.point.x, p.point.y), mk = p.hoveredObjectId && this.markInfo && this.markInfo[p.hoveredObjectId];
    if (hit) this.tip(evTip(hit), p.point); else if (mk) this.tip(markTip(mk, this), p.point); else this.tip(null);
  };
  /* a long list of events gets a wider tip; only when it still does not fit, the least important ones give way to «+n» (all of them are in the calendar, a press away) */
  function tipFit(t, room) {
    var li = $$('.pm-evl', t); t.style.left = t.style.top = '0'; if (t.offsetHeight <= room) return; t.classList.add('wide'); if (t.offsetHeight <= room) return;
    var mo = h('<div class="pm-evh"></div>'), hd = $$('.pm-evh', t), lo = 1, hi = li.length - 1; t.appendChild(mo);
    var by = li.map(function (q, i) { return [q, 'HMLX'.indexOf(q.getAttribute('data-i')), i]; }).sort(function (a, b) { return b[1] - a[1] || b[2] - a[2]; });
    function cut(n) {
      by.forEach(function (q, i) { q[0].hidden = i < n; }); mo.textContent = '+' + loc(n) + ' · ' + T('ecoCal');
      hd.forEach(function (x) { var q = x.nextElementSibling, any = false; while (q && q.className === 'pm-evl') { if (!q.hidden) any = true; q = q.nextElementSibling; } x.hidden = !any; });
      return t.offsetHeight <= room;
    }
    while (lo < hi) { var m = (lo + hi) >> 1; if (cut(m)) hi = m; else lo = m + 1; }
    cut(lo);
  }
  Cell.prototype.tip = function (html, pt) {
    var t = $('.pm-tip', this.el); if (!html) { t.hidden = true; return; }
    var room = this.el.clientHeight - 40, key = room + '|' + this.el.clientWidth + '|' + html;
    if (t.hidden || t._key !== key) {                               /* each live price asks for the tip again: the same tip is only moved */
      t._key = key; t.innerHTML = html; t.hidden = false; t.dir = RTL() ? 'rtl' : 'ltr'; t.classList.toggle('pm-evs', html.indexOf('pm-evl') > 0); t.classList.remove('wide');
      if (t.classList.contains('pm-evs')) tipFit(t, room);
    }
    var W = this.el.clientWidth, x = Math.min(W - t.offsetWidth - 6, Math.max(6, pt.x + 14)), y = Math.max(28, pt.y - t.offsetHeight - 12);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  };
  Cell.prototype.onRange = function (r) {
    if (r) { this.hlUpd(); this.lockUpd(); }
    this.rtUpd();
    if (!r || this.replay) return;
    /* the chart moved by itself past its last candle, so that none shows: an indicator drawn ahead of the last candle
       (Eagle's cloud) arrived while the view sat at the newest candle, and the chart library kept the view at the end
       of that drawing, which on a phone's narrow chart leaves no candle at all. It goes back to the newest candle, at
       the same zoom; a person who scrolled there themselves keeps their view (Omid Dabbaghchi Mokri, 2026-12-23) */
    var nA = this.disp.length, selfA = this;
    if (nA && r.from > nA - 1 && Date.now() - (this._userAt || 0) > 1500 && !this._reanc) {
      this._reanc = 1;
      requestAnimationFrame(function () {
        selfA._reanc = 0; var n2 = selfA.disp.length, ts2 = selfA.chart.timeScale(), r2 = ts2.getVisibleLogicalRange();
        if (!n2 || !r2 || r2.from <= n2 - 1) return;
        var w2 = Math.max(20, r2.to - r2.from); try { ts2.setVisibleLogicalRange({ from: n2 + 5 - w2, to: n2 + 5 }); } catch (e) { }
      });
    }
    if (r.from < 40 && this.feed && !this.feed.full && !this.feed.busy) this.feed.more();
    if ((st.sync.time || st.sync.range) && !syncing && syncLead() === this) syncTime(this);
    this.ovl.update();
  };
  /* owner 2026-12-15, as on TradingView: once the chart is scrolled back into history a round arrow at its bottom right
     brings it back to the live candle; it hides again once the latest candles are in view */
  Cell.prototype.rtUpd = function () {
    var ts, sp, ro, self = this; try { ts = this.chart.timeScale(); sp = ts.scrollPosition(); ro = ts.options().rightOffset || 0; } catch (e) { return; }
    var show = !this.replay && this.bars.length > 1 && isFinite(sp) && sp < ro - 2, el = this._rtb;
    if (!el) {
      if (!show) return;
      var lb = T('kb_live'); if (!lb || lb === 'kb_live') lb = 'Back to the live candle';
      el = this._rtb = h('<button type="button" class="pm-rtb" title="' + esc(lb) + '" aria-label="' + esc(lb) + '"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 4.5 8 8l-3.5 3.5M8.5 4.5 12 8l-3.5 3.5"/></svg></button>');
      el.onpointerdown = function (e) { e.stopPropagation(); };
      el.onclick = function (e) { e.stopPropagation(); try { self.chart.timeScale().scrollToRealTime(); } catch (er) { } };
      this.el.appendChild(el);
    }
    if (show) { var th = 0, pw = 0; try { th = ts.height(); } catch (e) { } try { pw = this.chart.priceScale('right').width(); } catch (e) { } el.style.bottom = (th + 30) + 'px'; el.style.right = (pw + 12) + 'px'; }
    el.classList.toggle('on', show);
  };
  Cell.prototype.onClick = function (p) {
    if (!p || !p.point) return;
    var hit = this.ovl.hitEvent(p.point.x, p.point.y);
    if (hit) { emit('openEvent', hit); return; }
    var mk = p.hoveredObjectId && this.markInfo && this.markInfo[p.hoveredObjectId];
    if (mk && mk.kind === 'post') window.open('/p/' + encodeURIComponent(mk.id) + '/', '_blank', 'noopener');
    if (mk && mk.kind === 'news') newsBox(mk.items);
    if (!mk) { if (this._altAt && Date.now() - this._altAt < 600) { this._altAt = 0; if (toggleMax(this)) return; } syncClick(this, p.point.x); }
    emit('click', this, p);
  };
  Cell.prototype.sizeClass = function () { var w = this.el.clientWidth, hh = this.el.clientHeight; this.el.classList.toggle('pm-small', w < 430 || hh < 300); this.el.classList.toggle('pm-tiny', w < 300 || hh < 200); var me = this; clearTimeout(this._crT); this._crT = setTimeout(function () { me.chromeUpd(); }, 120); };
  Cell.prototype.msg = function (m) { var e = $('.pm-msg', this.el); if (!m) { e.hidden = true; return; } e.hidden = false; e.textContent = m; e.dir = RTL() ? 'rtl' : 'ltr'; };
  Cell.prototype.showRange = function (sec) {
    var D = this.disp; if (!D.length) return;
    var to = D[D.length - 1].t, from = sec === 'all' ? D[0].t : sec === 'ytd' ? Date.UTC(new Date().getUTCFullYear(), 0, 1) / 1000 : to - sec;
    if (from < D[0].t && sec !== 'all' && this.feed && !this.feed.full) { this.pendingRange = sec; this.feed.more(); }
    this.chart.timeScale().setVisibleRange({ from: Math.max(D[0].t, from), to: to });
    var self = this, k = this._srN = (this._srN || 0) + 1; this._sr = sec; requestAnimationFrame(function () { requestAnimationFrame(function () { if (self._srN === k) self._sr = null; }); });
  };
  Cell.prototype.destroy = function () {
    if (this.sub) this.sub.off(); if (this._wv) { this._wv.off(); this._wv = null; } if (this.replay && P.replayStop) P.replayStop(this, true);
    if (this.ro) this.ro.disconnect(); if (this.drawer) this.drawer.destroy(); try { this.chart.remove(); } catch (e) { } this.el.remove();
  };
  Cell.prototype.setSym = function (sym) { if (P.redir) sym = P.redir(sym); if (!SYM_RE.test(sym) || !hasLogo(sym) || sym === this.cfg.sym) return; this.cfg.sym = sym; if (this.replay && P.replayStop) P.replayStop(this, true); this.load(); this.drawer.select(null); try { this.scw(); } catch (e) { } save(); emit('sym', this); };
  Cell.prototype.setEx = function (ex) {
    var self = this;
    ex = P.EX && P.EX[ex] && ex !== 'binance' ? ex : null;
    if ((this.cfg.ex || null) === ex) return;
    function go() { var t0 = self.cfg.tf; self.cfg.ex = ex || undefined; if (ex && P.EX[ex].snap && (P.parseTF(t0) || {}).sec < 3600) self.cfg.tf = '1h'; if (self.replay && P.replayStop) P.replayStop(self, true); self.load(); paintTop(); save(); if (self.cfg.tf !== t0) emit('tf', self); }
    /* Coinbase and Kraken answer nothing at all on some networks. The host is probed when picked (data.js), so this says so straight away instead of leaving the chart waiting out a timeout. */
    if (!ex || !P.reach) return go();
    if (P.forget) P.forget(ex);       /* a pick asks the exchange itself, never an old "did not answer" */
    P.reach(ex).then(function (up) { if (up) go(); else toast(T('exDown', { x: P.exName(ex) })); }, go);
  };
  Cell.prototype.setTF = function (tf) { if (!P.parseTF(tf) || tf === this.cfg.tf) return; this.cfg.tf = tf; if (this.replay && P.replayStop) P.replayStop(this, true); this.load(); save(); emit('tf', this); };
  Cell.prototype.setType = function (t) {
    if (TYPES.indexOf(t) < 0 || t === this.cfg.type) return;
    var wasX = this.xform(); this.cfg.type = t; this.boxAuto = null; this.makeMain(); this.render(this.replay ? this.replay.i : null);
    if (wasX || this.xform()) this.refit();             /* the number of items changed: show the latest ones again */
    this.legend(); save();
  };
  Cell.prototype.refit = function () {
    var self = this; this.fit();
    requestAnimationFrame(function () { if (self.replay) { var n = self.disp.length, r = self.chart.timeScale().getVisibleLogicalRange(), w = r ? r.to - r.from : 120; self.chart.timeScale().setVisibleLogicalRange({ from: n - 1 - w * 0.75, to: n - 1 + w * 0.25 }); } else self.fit(); });
  };
  Cell.prototype.setTP = function (tp) { this.cfg.tp = tpSane(tp || {}); this.boxAuto = null; this.render(this.replay ? this.replay.i : null); this.refit(); this.legend(); save(); };

  /* ---- band fills (Bollinger, Donchian, Keltner) and the Ichimoku cloud, painted under the lines */
  function Band(cell, rec) {
    var self = this; this.cell = cell; this.rec = rec; this.vals = null;
    this.prim = { attached: function (p) { self.req = p.requestUpdate; }, detached: function () { }, updateAllViews: function () { },
      paneViews: function () { return [{ zOrder: function () { return 'bottom'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (s) { self.paint(s.context); }); } }; } }]; } };
    this.detach = function () { try { rec.list[0].detachPrimitive(self.prim); } catch (e) { } };
  }
  Band.prototype.paint = function (ctx) {
    var v = this.vals, rec = this.rec, D = rec.def, cell = this.cell; if (!v) return;
    var ts = cell.chart.timeScale(), s = rec.list[0], n = cell.replay ? cell.replay.i + 1 : cell.bars.length;
    var r = ts.getVisibleLogicalRange(); if (!r || !n) return;
    var SH = function (k) { var q = D.shift && D.shift[k]; return !q ? 0 : typeof q === 'function' ? q(rec.x.p) : +rec.x.p[q] || 0; };      /* a band moves with its lines' offset */
    if (!D.cloud && D.bands) { var F0 = rec.x.st && rec.x.st.fill, FS = (rec.x.st && rec.x.st.fills) || [], all = [[D.band[0], D.band[1], F0 && F0.c ? rgba(F0.c, F0.a / 100) : D.band[2], F0 && F0.h]].concat(D.bands.map(function (b, bi) { var Fi = FS[bi] || {}; return [b[0], b[1], Fi.c ? rgba(Fi.c, Fi.a / 100) : b[2], Fi.h || (b[3] && !rec.x.p[b[3]])]; }));
      var self2 = this; all.forEach(function (b) { if (!b[3] && !(D.plotIf && D.plotIf[b[0]] && !D.plotIf[b[0]](rec.x.p))) self2.paintOne(ctx, v[b[0]], v[b[1]], SH(b[0]), b[2], null); }); return; }
    if (!D.cloud && D.plotIf && D.plotIf[D.band[0]] && !D.plotIf[D.band[0]](rec.x.p)) return;
    var F = rec.x.st && rec.x.st.fill; if (F && F.h) return;
    if (D.cloud) this.paintOne(ctx, v.spanA, v.spanB, (rec.x.p.disp || 26) - 1, F && F.c ? rgba(F.c, F.a / 100) : D.cloudc ? D.cloudc[0] : 'rgba(52,211,153,.14)', D.cloudc ? D.cloudc[1] : 'rgba(255,90,77,.14)');
    else this.paintOne(ctx, v[D.band[0]], v[D.band[1]], SH(D.band[0]), F && F.c ? rgba(F.c, F.a / 100) : D.band[2], null);
  };
  Band.prototype.paintOne = function (ctx, A, B, shift, cu, cd) {
    var rec = this.rec, cell = this.cell, ts = cell.chart.timeScale(), s = rec.list[0], n = cell.replay ? cell.replay.i + 1 : cell.bars.length;
    var r = ts.getVisibleLogicalRange(); if (!r || !n || !A || !B) return;
    var i0 = Math.max(1, Math.floor(r.from) - shift - 2), i1 = Math.min(n - 1, Math.ceil(r.to) - shift + 2), prev = null;
    var paths = { u: new Path2D(), d: new Path2D() }, used = { u: false, d: false };
    for (var i = i0 - 1; i <= i1; i++) {
      var pt = null;
      if (I.ok(A[i]) && I.ok(B[i])) {
        var x = ts.logicalToCoordinate(i + shift), ya = s.priceToCoordinate(A[i]), yb = s.priceToCoordinate(B[i]);
        if (x != null && ya != null && yb != null) pt = { x: x, a: ya, b: yb, up: A[i] >= B[i] };
      }
      if (pt && prev) {
        var k = !cd || pt.up ? 'u' : 'd', P2 = paths[k];
        P2.moveTo(prev.x, prev.a); P2.lineTo(pt.x, pt.a); P2.lineTo(pt.x, pt.b); P2.lineTo(prev.x, prev.b); P2.closePath(); used[k] = true;
      }
      prev = pt;
    }
    if (used.u) { ctx.fillStyle = cu; ctx.fill(paths.u); }
    if (used.d && cd) { ctx.fillStyle = cd; ctx.fill(paths.d); }
  };

  /* ---- trend lines that an indicator drew (our indicators, ours.js): each from point a to point b, by time and price,
     carried on to the chart's edge where it says so (x: r right, l left, b both) */
  function Segs(cell, rec) {
    var self = this; this.cell = cell; this.rec = rec; this.vals = null;
    this.prim = { attached: function () { }, detached: function () { }, updateAllViews: function () { },
      paneViews: function () { return [{ zOrder: function () { return 'top'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) { try { self.paint(sp.context, sp.mediaSize.width); } catch (e) { } }); } }; } }]; } };
    this.detach = function () { try { rec.list[0].detachPrimitive(self.prim); } catch (e) { } };
  }
  Segs.prototype.paint = function (ctx, W) {
    var G = this.vals && this.vals._segs, cell = this.cell; if (!G || !G.length || this.rec.x.off) return;
    var bars = cell.xform() ? cell.disp : cell.bars, n = cell.replay ? cell.replay.i + 1 : bars.length; if (!n) return;
    var ts = cell.chart.timeScale(), s = this.rec.list[0], sec = cell.tfSec() || 60, t0 = bars[0].t, tl = bars[n - 1].t;
    function li(t) {
      if (t >= tl) return n - 1 + (t - tl) / sec; if (t <= t0) return (t - t0) / sec;
      var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (bars[m].t <= t) lo = m; else hi = m; }
      return lo + (t - bars[lo].t) / Math.max(1, bars[hi].t - bars[lo].t);
    }
    ctx.save(); ctx.lineCap = 'round';
    G.forEach(function (g) {
      if (g.a[0] > tl || g.b[0] > tl + sec) return;                      /* in replay: nothing from after the cut */
      var x1 = P.lx(ts, li(g.a[0])), x2 = P.lx(ts, li(g.b[0])), y1 = s.priceToCoordinate(g.a[1]), y2 = s.priceToCoordinate(g.b[1]);
      if (x1 == null || x2 == null || y1 == null || y2 == null) return;
      if (x2 !== x1 && g.x !== 'n') {
        var k = (y2 - y1) / (x2 - x1);
        if (g.x === 'r' || g.x === 'b') { var xr = x2 > x1 ? W : 0; y2 += k * (xr - x2); x2 = xr; }
        if (g.x === 'l' || g.x === 'b') { var xl = x2 > x1 ? 0 : W; y1 += k * (xl - x1); x1 = xl; }
      }
      ctx.beginPath(); ctx.strokeStyle = g.c; ctx.lineWidth = g.w; ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    });
    ctx.restore();
  };

  /* ---- Kurdistani Volume: what Lightweight Charts has no series for — its marks, its background
     by the volume trend and its info panel — painted on the indicator's own pane */
  var KV_LTF = ['', '1m', '3m', '5m', '15m', '30m', '1h', '4h'], kvFont = '', kvL = '';
  function KVol(cell, rec) {
    var self = this; this.cell = cell; this.rec = rec; this.vals = null; this.req = function () { };
    function view(z, fn) { return { zOrder: function () { return z; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (sp) { try { fn.call(self, sp.context, sp.mediaSize.width, sp.mediaSize.height); } catch (e) { } }); } }; } }; }
    var views = [view('bottom', this.paintBg), view('top', this.paintTop)];
    this.prim = { attached: function (p) { self.req = p.requestUpdate; }, detached: function () { }, updateAllViews: function () { }, paneViews: function () { return views; } };
  }
  KVol.prototype.range = function () {
    var cell = this.cell, ts = cell.chart.timeScale(), r = ts.getVisibleLogicalRange(), n = this.vals ? this.vals.v.length : 0;
    if (!r || !n) return null;
    return { ts: ts, i0: Math.max(0, Math.floor(r.from) - 1), i1: Math.min(n - 1, Math.ceil(r.to) + 1), w: Math.max(1, ts.options().barSpacing) };
  };
  KVol.prototype.paintBg = function (ctx, W, H) {
    var v = this.vals, q = this.rec.x.p; if (!v || !q.trend) return;
    var R = this.range(); if (!R) return;
    var up = I.kvolRgba(hexA(q.cNorm), 0.1), dn = I.kvolRgba(hexA(q.cUltra), 0.1);
    for (var i = R.i0; i <= R.i1; i++) {
      var sl = v.slope[i]; if (!I.ok(sl)) continue;
      var x = R.ts.logicalToCoordinate(i); if (x == null) continue;
      ctx.fillStyle = sl > 0 ? up : dn; ctx.fillRect(Math.floor(x - R.w / 2), 0, Math.ceil(R.w) + 1, H);
    }
  };
  function hexA(hx) { var m = /^#?([0-9a-f]{6})$/i.exec(hx || ''), x = m ? parseInt(m[1], 16) : 0; return [x >> 16 & 255, x >> 8 & 255, x & 255]; }
  KVol.prototype.paintTop = function (ctx, W, H) {
    var v = this.vals, q = this.rec.x.p, s = this.rec.list[1], cell = this.cell; if (!v || !s) return;
    var R = this.range();
    if (!kvFont || kvL !== LANG) { kvL = LANG; try { kvFont = getComputedStyle(cell.el).fontFamily || 'Vazirmatn,system-ui,sans-serif'; } catch (e) { kvFont = 'system-ui,sans-serif'; } }
    if (R) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var fs = Math.max(8, Math.min(12, R.w * 1.1));
      for (var i = R.i0; i <= R.i1; i++) {
        var x = R.ts.logicalToCoordinate(i); if (x == null) continue;
        if (v.cap[i]) { ctx.font = '600 ' + fs + 'px ' + kvFont; ctx.fillStyle = 'rgba(120,123,134,.7)'; ctx.fillText('+', x, 7); }
        if (!q.vsa) continue;
        var g = v.eff[i] ? ['◆', '#ffffff'] : v.bc[i] ? ['▲', q.cNorm] : v.sc[i] ? ['▼', q.cUltra] : v.dry[i] ? ['•', q.cLow] : null;
        if (!g || !I.ok(v.sv[i])) continue;
        var y = s.priceToCoordinate(v.sv[i]); if (y == null) continue;
        ctx.font = (g[0] === '•' ? fs + 4 : fs) + 'px ' + kvFont; ctx.fillStyle = g[1]; ctx.fillText(g[0], x, Math.max(fs / 2 + 1, y - fs / 2 - 1));
      }
    }
    if (q.tbl && v.now) this.panel(ctx, W, H, v.now);
  };
  KVol.prototype.panel = function (ctx, W, H, z) {
    var q = this.rec.x.p;
    var st0 = z.tier === 3 ? 'kvS_ultra' : z.tier === 2 ? 'kvS_high' : z.tier === 0 ? 'kvS_low' : 'kvS_norm';
    var cellsT = [T(st0), I.ok(z.rv) ? 'RVOL  ' + z.rv.toFixed(2) + 'x' : 'RVOL  —', T('kvBuy') + '  ' + (I.ok(z.bp) ? Math.round(z.bp) + '%' : '—'),
      T('kvProj') + '  ' + (I.ok(z.proj) ? P.fmtV(z.proj) + '  (' + (z.ma > 0 ? (z.proj / z.ma).toFixed(2) : '—') + 'x)' : '—')];
    var fs = W < 360 ? 10 : 11, ph = fs + 9, pad = 7;
    ctx.font = '600 ' + fs + 'px ' + kvFont; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    try { ctx.direction = de.dir === 'rtl' ? 'rtl' : 'ltr'; } catch (e) { }
    var ws = cellsT.map(function (t) { return Math.ceil(ctx.measureText(t).width) + pad * 2; }), tot = ws.reduce(function (a, b) { return a + b; }, 0);
    var two = tot > W - 16, cols = two ? 2 : 4, cw = [];
    if (two) { var c0 = Math.max(ws[0], ws[2]), c1 = Math.max(ws[1], ws[3]); cw = [c0, c1]; tot = c0 + c1; } else cw = ws;
    var rows = two ? 2 : 1, th = ph * rows, p = q.tpos | 0, M = 6;
    var x0 = p === 0 || p === 3 ? W - tot - M : p === 1 || p === 4 ? Math.round((W - tot) / 2) : M, y0 = p < 3 ? M : H - th - M;
    if (p < 3 && q.cap && x0 < W) y0 = Math.max(y0, 14);                 /* below the row of + marks */
    ctx.fillStyle = 'rgba(11,18,32,.78)'; ctx.fillRect(x0, y0, tot, th);
    ctx.strokeStyle = 'rgba(120,123,134,.4)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, tot - 1, th - 1);
    var x = x0;
    for (var k = 0; k < 4; k++) {
      var col = k % cols, row = two ? Math.floor(k / 2) : 0, w = cw[col], cx = x0 + (two ? (col ? cw[0] : 0) : 0), cy = y0 + row * ph;
      if (!two) { cx = x; x += w; }
      if (k === 0) { ctx.fillStyle = I.kvolRgba(z.base, 0.65); ctx.fillRect(cx + 1, cy + 1, w - 2, ph - 2); }
      if (cx > x0) { ctx.fillStyle = 'rgba(120,123,134,.3)'; ctx.fillRect(cx, cy + 3, 1, ph - 6); }
      if (row && col === 0) { ctx.fillStyle = 'rgba(120,123,134,.3)'; ctx.fillRect(x0 + 3, cy, tot - 6, 1); }
      ctx.fillStyle = '#ffffff'; ctx.fillText(cellsT[k], cx + w / 2, cy + ph / 2 + 0.5);
    }
  };
  /* inputs of one Kurdistani Volume: the lower-timeframe candles that split each column into buy and sell volume.
     Binance's public candles of the same coin, for the most recent bars only (4 requests at most, none in data-saver
     mode); older bars, other exchanges and other markets use the candle's direction, as the script does without data */
  function kvLtf(cell, q) {
    var sec = cell.tfSec(), want = q.ltf ? KV_LTF[q.ltf] : sec >= 86400 ? '1h' : sec >= 3600 ? '5m' : sec > 60 ? '1m' : '';
    var t = want && P.parseTF(want); return t && t.sec < sec ? want : '';
  }
  function kvOpt(cell, x, bars) {
    var n = bars.length, sec = cell.tfSec(), now = Date.now() / 1000, q = I.params('kvol', x.p);
    var o = { live: !cell.replay && n > 0 && now < bars[n - 1].t + sec, now: now, sec: sec, intra: null };
    if (q.split !== 0) return o;
    var ltf = kvLtf(cell, q), In = P.inst ? P.inst(cell.cfg.sym) : null, F = cell.feed, coin = In && In.coin;
    if (!ltf || !coin || ['usdt', 'irt', 'fiat'].indexOf(In.kind) < 0 || !F || ['binance', 'irt', 'fiat'].indexOf(F.src) < 0 || cell.cfg.ex || P.saver || !n) return o;
    var key = coin + '|' + cell.cfg.tf + '|' + ltf, K = cell.kvIn;
    if (!K || K.key !== key) { K = cell.kvIn = { key: key, ib: {}, m: {}, busy: 0, at: 0, from: 0 }; }
    o.intra = K.m;
    if (!K.busy && (!K.at || (o.live && Date.now() - K.at > 30000))) kvFetch(cell, K, coin, ltf, bars);
    return o;
  }
  function kvFetch(cell, K, coin, ltf, bars) {
    var n = bars.length, lsec = P.parseTF(ltf).sec, ratio = Math.max(1, cell.tfSec() / lsec), first = !K.at;
    var k0 = first ? Math.max(0, n - Math.floor(4000 / ratio)) : n - 1;
    var startMs = first ? bars[k0].t * 1000 : Math.max(bars[k0].t, K.last || 0) * 1000, endMs = Date.now();
    K.busy = 1;
    P.history(coin, ltf, startMs, endMs).then(function (rows) {
      K.busy = 0; K.at = Date.now(); if (cell.kvIn !== K) return;
      if (first) K.from = bars[k0].t;
      (rows || []).forEach(function (b) { if (b && b.t >= K.from && isFinite(b.v)) { K.ib[b.t] = b.c >= b.o ? [b.v, 0] : [0, b.v]; if (!K.last || b.t > K.last) K.last = b.t; } });
      var B = cell.bars, m = {}, ts = Object.keys(K.ib).map(Number).sort(function (a, b) { return a - b; }), j = 0;
      for (var i = 0; i < B.length; i++) {
        if (B[i].t < K.from) continue;
        var end = i + 1 < B.length ? B[i + 1].t : Infinity, up = 0, dn = 0, c = 0;
        while (j < ts.length && ts[j] < B[i].t) j++;
        while (j < ts.length && ts[j] < end) { var e = K.ib[ts[j]]; up += e[0]; dn += e[1]; c++; j++; }
        if (c) m[B[i].t] = [up, dn];
      }
      K.m = m; cell.renderInds(true);
    }).catch(function () { K.busy = 0; K.at = Date.now(); });
  }
  /* candle colouring: the chart's candles in the volume colour, when that input is on */
  function kvBars(cell, full) {
    var t = cell.cfg.type, on = null, oc = null;
    if (t === 'candle' || t === 'heikin' || t === 'bars' || t === 'hollow') cell.cfg.inds.forEach(function (x) {
      if (x.off || !cell.series[x.u] || !cell.lastVals[x.u]) return;
      if (x.id === 'kvol' && x.p && x.p.bars) on = cell.lastVals[x.u];
      else if (I.DEF[x.id] && (I.DEF[x.id].barcol || I.DEF[x.id].ours || I.DEF[x.id].pub) && cell.lastVals[x.u]._bc) oc = cell.lastVals[x.u]._bc;      /* candle colours from our indicators (ours.js) */
    });
    var was = !!cell._kvc;
    cell._kvc = cell.xform() ? null : on ? on.base.map(function (c) { return c ? I.kvolRgba(c, 1) : null; }) : oc;
    if (!cell._kvc && !was) return;
    var D = cell.disp, L = D.length; if (!L) return;
    if (full || !cell._kvc !== !was) { var pts = new Array(L); for (var i = 0; i < L; i++) pts[i] = cell.point(D[i], i ? D[i - 1] : null, i); try { cell.main.setData(pts); } catch (e) { } }
    else { try { cell.main.update(cell.point(D[L - 1], L > 1 ? D[L - 2] : null, L - 1)); } catch (e) { } }
  }

  /* ---- the overlay of a chart: economic events at the bottom, alert lines, the replay cut */
  function Overlay(cell) {
    var self = this; this.cell = cell; this.req = function () { };
    this.prim = { attached: function (p) { self.req = p.requestUpdate; }, detached: function () { }, updateAllViews: function () { },
      paneViews: function () { return [{ zOrder: function () { return 'top'; }, renderer: function () { return { draw: function (tg) { tg.useMediaCoordinateSpace(function (s) { try { self.paint(s.context, s.mediaSize.width, s.mediaSize.height); } catch (e) { } }); } }; } }]; } };
    this.flags = [];
  }
  Overlay.prototype.update = function () { this.req(); };
  Overlay.prototype.paint = function (ctx, W, H) {
    var cell = this.cell, ts = cell.chart.timeScale(), D = cell.disp, sec = cell.tfSec(), self = this;
    this.flags = []; this.H = H;
    /* layers other files draw under the alert lines (the liquidity map, liqmap.js) */
    (P.ovHooks || []).forEach(function (fn) { try { fn(ctx, W, H, cell); } catch (e) { } });
    /* alert lines */
    var LK2 = st.look, ac = LK2.aCol || '#f7931a', acT = lum(ac) > 150 ? '#1a1207' : '#ffffff';
    (LK2.aLines && P.alertLines ? P.alertLines(cell.cfg.sym, !LK2.aAct) : []).forEach(function (a) {
      var y = cell.main.priceToCoordinate(a.v); if (y == null || y < 0 || y > H) return;
      ctx.save(); ctx.globalAlpha = a.off ? 0.4 : 1; ctx.setLineDash([5, 4]); ctx.strokeStyle = rgba(ac, 0.75); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.font = '600 11px Vazirmatn, Tahoma, sans-serif'; var txt = '🔔 ' + (a.odm && a.t ? 'ODM ' + a.t + ' · ' : '') + cell.fmt(a.v), tw = ctx.measureText(txt).width + 10;
      ctx.setLineDash([]); ctx.fillStyle = rgba(ac, 0.92); ctx.fillRect(W - tw - 4, y - 9, tw, 18); ctx.fillStyle = acT; ctx.textBaseline = 'middle'; ctx.fillText(txt, W - tw + 1, y + 0.5); ctx.restore();
    });
    /* «Project order for market orders»: while the pointer is on Buy or Sell, the price it would go in at */
    if (cell._proj && LK2.tProj && cell.main) {
      var pj = cell._proj, py = cell.main.priceToCoordinate(pj.p), pc2 = pj.side === 'buy' ? '#2962ff' : '#f23645';
      if (py != null) { ctx.save(); ctx.setLineDash([6, 4]); ctx.strokeStyle = pc2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = '600 11px Vazirmatn, Tahoma, sans-serif'; var ptx = T(pj.side === 'buy' ? 'tdBuy' : 'tdSell') + ' · ' + cell.fmt(pj.p), pw = ctx.measureText(ptx).width + 10;
        ctx.fillStyle = pc2; ctx.fillRect(6, py - 9, pw, 18); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(ptx, 11, py + 0.5); ctx.restore(); }
    }
    if (cell.tcSched) cell.tcSched();
    /* replay cut line while choosing the start */
    /* TradingView's «Lock vertical cursor line by time»: the cursor's vertical line stays on that time, drawn in the crosshair's own style */
    if (cell._vlock != null && D && D.length) {
      var vi = vlockIdx(cell, cell._vlock), vx = vi == null ? null : ts.logicalToCoordinate(vi), LK3 = st.look;
      if (vx != null && vx >= 0 && vx <= W) { ctx.save(); ctx.strokeStyle = rgba(LK3.ccol || '#9598a1', 0.7); ctx.lineWidth = LK3.cw || 1; ctx.setLineDash([[], [1, 2], [4, 4], [8, 6], [1, 6]][LK3.cdash | 0] || [4, 4]);
        ctx.beginPath(); ctx.moveTo(Math.round(vx) + 0.5, 0); ctx.lineTo(Math.round(vx) + 0.5, H); ctx.stroke(); ctx.restore(); }
    }
    /* «Session breaks», as on TradingView: a dashed line where each trading day starts, on intraday timeframes; the exchange's day,
       so UTC for the crypto and world markets and Tehran (UTC+3:30) for Iran's market (Omid Dabbaghchi Mokri) */
    if (st.look.sBrk && D && D.length > 1 && sec < 86400) {
      var sr = ts.getVisibleLogicalRange();
      if (sr) {
        var soff = /^IR_/.test(cell.cfg.sym) ? 12600 : 0, si0 = Math.max(1, Math.floor(sr.from)), si1 = Math.min(D.length - 1, Math.ceil(sr.to)), hw = 0;
        ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = rgba(st.look.sBc, 0.85); ctx.lineWidth = 1; ctx.beginPath();
        for (var si = si0; si <= si1; si++) {
          if (Math.floor((D[si].t + soff) / 86400) === Math.floor((D[si - 1].t + soff) / 86400)) continue;
          var sx1 = ts.logicalToCoordinate(si), sx0 = ts.logicalToCoordinate(si - 1); if (sx1 == null) continue;
          var sx = Math.round(sx0 != null ? (sx0 + sx1) / 2 : sx1 - hw) + 0.5; if (sx0 != null) hw = (sx1 - sx0) / 2;
          if (sx < 0 || sx > W) continue; ctx.moveTo(sx, 0); ctx.lineTo(sx, H);
        }
        ctx.stroke(); ctx.restore();
      }
    }
    if (cell.cutX != null) { ctx.save(); ctx.strokeStyle = '#38bdf8'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(cell.cutX, 0); ctx.lineTo(cell.cutX, H); ctx.stroke(); ctx.restore(); }
    /* economic events */
    if (!st.ev.on || !P.calEvents || !D.length) return;
    var evs = P.calEvents(), r = ts.getVisibleLogicalRange(); if (!evs || !r) return;
    /* one flag per currency in a column, with every event of that currency behind it. A column starts at the candle of its first
       event and takes in the next ones that would touch it, counted from the oldest event on, so that moving the chart never
       regroups them. The most important currency stands lowest; when a column would climb too high, its last mark is «+n» (Omid Dabbaghchi Mokri) */
    var R = 7, G = R * 2 + 2, x0 = ts.logicalToCoordinate(0), bs = ts.logicalToCoordinate(1) - x0, now = Date.now(), cols = [], col = null, brk = {}; if (x0 == null || !(bs > 0)) return;
    evs.forEach(function (e) {
      if (st.ev.imp.indexOf(e.i) < 0 || (st.ev.cur.length && st.ev.cur.indexOf(e.c) < 0)) return;
      if (st.look.evFut && e.t * 1000 < now) return;                        /* «Only future events» */
      var lg = P.t2l(D, e.t, sec), l = lg > D.length - 1 ? lg : Math.floor(lg + 1e-9), x = x0 + l * bs;
      if (st.look.evBrk && x >= -R && x <= W + R) brk[x.toFixed(1)] = x;
      if (!col || (l - col.l) * bs >= G - 1e-6) cols.push(col = { l: l, m: {}, g: [] });
      var g = col.m[e.c]; if (!g) col.g.push(g = col.m[e.c] = { c: e.c, n: col.g.length, w: 9, L: [] });
      g.L.push(e); g.w = Math.min(g.w, 'HMLX'.indexOf(e.i));
    });
    Object.keys(brk).forEach(function (q) { var x = brk[q]; ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = rgba(st.look.evBc, 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); ctx.restore(); });   /* «Events breaks» */
    var foot = cell._wv && cell._wv.foot ? cell._wv.foot() : 0, top = H < 260 ? 3 : 4;   /* above the timeframe rows of «جان روند» */
    cols.forEach(function (o) {
      var x = x0 + o.l * bs, g = o.g; if (x < -R || x > W + R) return;
      g.sort(function (a, b) { return a.w - b.w || a.n - b.n; });
      var rest = g.length > top ? g.slice(top - 1) : null; if (rest) g = g.slice(0, top - 1);
      g.forEach(function (q, k) { var y = H - R - 3 - k * G - foot; P.flag(ctx, x, y, R, q.c, isLight()); self.flags.push({ x: x, y: y, r: R, e: q.L }); });
      if (rest) {
        var y = H - R - 3 - g.length * G - foot, L = []; rest.forEach(function (q) { L = L.concat(q.L); }); L.sort(function (a, b) { return a.t - b.t; });
        ctx.save(); ctx.fillStyle = isLight() ? '#d6d9df' : '#3a3d45'; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = isLight() ? '#20201e' : '#f1f1f1'; ctx.font = '700 8px Vazirmatn, Tahoma, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+' + loc(rest.length), x, y + 0.5); ctx.restore();
        self.flags.push({ x: x, y: y, r: R, e: L });
      }
    });
  };
  /* the events behind the flag at a point (a list), or null */
  Overlay.prototype.hitEvent = function (x, y) {
    var b = null, m = 1e9; this.flags.forEach(function (f) { var q = Math.hypot(x - f.x, y - f.y); if (q <= f.r + 3 && q < m) { m = q; b = f.e; } });
    return b;
  };
  function evTip(L) { return P.evTipList ? P.evTipList(L) : ''; }
  function markTip(m, cell) {
    if (m.kind === 'news') {
      return m.items.slice(0, 4).map(function (it) { return '<b>' + esc(newsTitle(it)) + '</b><br><small>' + esc(it.source || '') + ' · ' + esc(fmtD(Math.floor(Date.parse(it.date) / 1000))) + '</small>'; }).join('<br>') +
        (m.items.length > 4 ? '<br><small>+' + loc(m.items.length - 4) + '</small>' : '') + '<br><small>' + esc(T('clickNews')) + '</small>';
    }
    if (m.kind === 'post') {
      var r = m.r, f = function (v) { return v == null ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + '%'; };
      return '<b>' + esc(T('postBy')) + '</b><br>' + esc(fmtD(Math.floor(r.t0 / 1000))) + ' · ' + esc(cell.fmt(r.p0)) + '<br>' + esc(T('after')) + ' 1h ' + f(r.r1h) + ' · 4h ' + f(r.r4h) + ' · 24h ' + f(r.r24h) + '<br><small>' + esc(T('clickPost')) + '</small>';
    }
    var s = m.s, o = s.out || {}, rr = o.r || {};
    return '<b>' + esc(indTitle(s.ind)) + '</b> · ' + esc(s.tf) + '<br>' + esc(s.state || s.side) + (s.prev ? ' ← ' + esc(s.prev) : '') + ' · ' + esc(cell.fmt(s.price)) + '<br>' +
      Object.keys(rr).map(function (k) { return k + ' ' + (rr[k] >= 0 ? '+' : '') + rr[k] + '%'; }).join(' · ');
  }

  function newsBox(items) {                                         /* the headlines of one bar, each with its source */
    var f = h('<div class="pm-newsl"></div>');
    items.forEach(function (it) {
      var r = h('<a class="pm-newsi" target="_blank" rel="noopener nofollow"><b></b><small></small></a>');
      if (/^https?:\/\//.test(it.url || '')) r.href = it.url;
      $('b', r).textContent = newsTitle(it); $('small', r).textContent = (it.source || '') + ' · ' + fmtD(Math.floor(Date.parse(it.date) / 1000)) + ' · ' + T('nc_' + (NEWSC[it.category] ? it.category : 'news'));
      f.appendChild(r);
    });
    modal(T('newsTitle'), f);
  }

  /* ================================================================ sync between charts */
  /* As in TradingView (Omid Dabbaghchi Mokri, 2026-12-26):
     crosshair  the same moment in every chart, and the same price where the coin is the same;
     time       every chart shows the same moment, each with its own zoom: scrolling one moves the others, a click on a candle brings that moment to them;
     range      every chart shows the same dates: scrolling or zooming any of them sets all.
     The chart that leads is the one the person last touched, picked or not; a move made by this code never starts another one. */
  var syncing = false, syncSrc = null, syncA = null, crossSrc = null, crossBy = null, crossJob = null, crossRaf = 0;
  function syncLead() { return cells.indexOf(syncSrc) >= 0 ? syncSrc : active(); }
  ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(function (ev) {
    d.addEventListener(ev, function (e) {
      if (!root || cells.length < 2) return;
      var x = e.target && e.target.closest && e.target.closest('.pm-cell'), c = null;
      if (x && ev !== 'keydown') cells.forEach(function (q) { if (q.el === x) c = q; });
      syncSrc = c;                                        /* outside the charts: the buttons and keys act on the chart in use */
    }, { capture: true, passive: true });
  });
  /* the crosshair is led by the chart under the pointer only: a new price in another chart also reports its line again */
  d.addEventListener('pointerover', function (e) {
    var x = root && cells.length > 1 && e.target && e.target.closest && e.target.closest('.pm-cell'); crossSrc = null;
    if (x) cells.forEach(function (q) { if (q.el === x) crossSrc = q; });
  }, { capture: true, passive: true });
  function syncCross(src, t, p) {
    crossBy = t == null ? null : src;
    if (!st.sync.cross || cells.length < 2) return;
    var pr = null;
    if (t != null && p && p.point && !p.paneIndex) try { pr = src.main.coordinateToPrice(p.point.y); } catch (e) { }
    crossJob = { s: src, t: t, p: pr }; if (!crossRaf) crossRaf = requestAnimationFrame(crossPut);      /* once a picture, however fast the mouse reports */
  }
  function crossPut() {
    var J = crossJob, src = J && J.s, t = J && J.t; crossRaf = 0; crossJob = null; if (!J || cells.indexOf(src) < 0) return;
    cells.forEach(function (c) {
      if (c === src) return;
      var D = c.disp, lg = t == null || !D.length || !st.sync.cross ? -1 : Math.floor(P.t2l(D, t, c.tfSec()));
      if (lg < 0 || lg > D.length - 1) { crossOff(c); return; }
      try { c.chart.setCrosshairPosition(J.p != null && isFinite(J.p) && c.cfg.sym === src.cfg.sym && !src.blind && !c.blind ? J.p : D[lg].c, D[lg].t, c.main); } catch (e) { return; }
      if (c._xAt !== lg) { c._xAt = lg; c.legendLast(D[lg], D[lg - 1]); c.legendInds(lg); }                /* the row of numbers on top tells that candle too; the library reports nothing for a line it was handed */
    });
  }
  function crossOff(c) { try { c.chart.clearCrosshairPosition(); } catch (e) { } if (c._xAt != null) { c._xAt = null; c.legendLast(); if (c.legInds) c.legendInds(); } }
  /* a place on the chart is counted in candles (their left edge = a whole number), so one moment has one place on every timeframe */
  function syncView(c) { var r = c.disp.length && c.chart.timeScale().getVisibleLogicalRange(); return r ? { a: r.from, b: r.to + 1 } : null; }
  function syncPut(c, a, b) { try { c.chart.timeScale().setVisibleLogicalRange({ from: a, to: b - 1 }); } catch (e) { } }
  function syncOne(src, c, v) {
    if (c === src || c.blind || c.replay || !c.disp.length) return;
    var D = src.disp, s = src.tfSec(), D2 = c.disp, s2 = c.tfSec(), a, b, w, f;
    if (st.sync.range && !src.xform() && !c.xform()) {
      a = P.t2l(D2, P.l2t(D, v.a, s), s2); b = P.t2l(D2, P.l2t(D, v.b, s), s2);
      if (b - a < 2) a = b - 2;
      syncPut(c, a, b); return;
    }
    if (!st.sync.time) return;
    var v2 = syncView(c); if (!v2) return; w = v2.b - v2.a;
    if (!syncA && v.b >= D.length) b = D2.length + Math.min(v.b - D.length, w * 0.8);      /* the leader shows its live candle: so do the others, as far from the edge */
    else { f = syncA ? syncA.f : 1; b = P.t2l(D2, P.l2t(D, v.a + f * (v.b - v.a), s), s2) + (1 - f) * w; }
    syncPut(c, b - w, b);
  }
  function syncTime(src) {
    if (syncing || cells.length < 2 || !src || src.blind || src.replay) return;
    var v = syncView(src); if (!v) return;
    if (syncA) { var live = v.b >= src.disp.length; if (live && !syncA.live) syncA = null; else syncA.live = live; }
    syncing = true;
    try { cells.forEach(function (c) { syncOne(src, c, v); }); } finally { syncing = false; }
  }
  /* a chart whose candles or older history just came in takes its place beside the others */
  function syncJoin(c) {
    if (!(st.sync.time || st.sync.range) || cells.length < 2 || syncing) return;
    var src = syncLead(); if (c === src) { syncTime(src); return; }
    if (src.blind || src.replay) return;
    var v = syncView(src); if (!v) return;
    syncing = true; try { syncOne(src, c, v); } finally { syncing = false; }
  }
  /* a click on a candle: that moment comes to the same place on the other charts */
  function syncClick(src, x) {
    if (!st.sync.time || st.sync.range || curTool || cells.length < 2 || src.replay || src.blind) return;
    var v = syncView(src), W = 0; try { W = src.chart.timeScale().width(); } catch (e) { } if (!v || !W) return;
    var f = x / W; if (f < 0 || f > 1 || v.a + f * (v.b - v.a) > src.disp.length) return;
    syncSrc = src; syncA = { f: f, live: v.b >= src.disp.length }; syncTime(src);
  }
  /* the coin of one chart on another: its exchange goes with it, as the exchange is part of the symbol in TradingView */
  function symOn(c, sym, ex) {
    if (c.blind) return;
    ex = ex || undefined;
    if (c.cfg.sym === sym && (P.inst(sym) || {}).kind === 'usdt' && (c.cfg.ex || undefined) !== ex) { c.cfg.ex = ex; if (c.replay && P.replayStop) P.replayStop(c, true); c.load(); save(); return; }
    if (c.cfg.sym !== sym) { c.cfg.ex = ex; c.setSym(sym); }
  }
  function setSync(k, on) {
    st.sync[k] = on; var a = active(), O = cells.filter(function (c) { return c !== a && !c.blind; });
    if (on && a && !a.blind) {
      if (k === 'ind') syncInds(a);
      if (k === 'sym') O.forEach(function (c) { symOn(c, a.cfg.sym, a.cfg.ex); });
      if (k === 'tf') O.forEach(function (c) { c.setTF(a.cfg.tf); c.setType(a.cfg.type); if (a.xform() && JSON.stringify(c.cfg.tp || {}) !== JSON.stringify(a.cfg.tp || {})) c.setTP(a.cfg.tp); });
      if (k === 'time' || k === 'range') { syncSrc = null; syncA = null; syncTime(a); }
    }
    if (!on && k === 'cross') cells.forEach(crossOff);
    paintTop(); save();
  }

  /* ================================================================ drawings: changes, undo/redo, text */
  var undo = [], redo = [], curTool = null, lastStyle = null;
  function drawSnap(sym) { return { sym: sym, list: JSON.parse(JSON.stringify(DRAW[sym] || [])) }; }
  function drawChanged(sym, why, before, dd) {
    if (why === 'add') { undo.push(drawSnap(sym)); (DRAW[sym] = DRAW[sym] || []).push(dd); }
    else if (why === 'move') { var snap = drawSnap(sym); snap.list = snap.list.map(function (x) { return x.id === dd.id ? Object.assign({}, x, { pts: before }, dd._s0 ? { s: Object.assign({}, x.s, dd._s0) } : {}) : x; }); undo.push(snap);
      /* a save or another tab's copy read in while the drawing was being dragged rebuilt the list from disk; the dragged copy is the one to keep */
      var LL = DRAW[sym] || []; for (var ii = 0; ii < LL.length; ii++) if (LL[ii].id === dd.id && LL[ii] !== dd) { LL[ii] = dd; break; } }
    else undo.push(drawSnap(sym));
    if (undo.length > 80) undo.shift(); redo = [];
    afterDraw(sym);
    emit('draw' + why, sym, dd);                              /* plan.js opens the trade plan for a position that was just drawn */
  }
  function afterDraw(sym) {
    if (DRAW[sym] && !DRAW[sym].length) delete DRAW[sym];
    /* an undo or redo that takes away the selected drawing also takes away its toolbar and plan card, as in TradingView (Omid Dabbaghchi Mokri) */
    cells.forEach(function (c) { if (c.cfg.sym === sym) { if (c.drawer.sel && !c.drawer.find(c.drawer.sel)) c.drawer.select(null); c.drawer.update(); } });
    save(); emit('draws', sym); paintUndo();
  }
  function mutate(sym, f) { undo.push(drawSnap(sym)); redo = []; f(DRAW[sym] = DRAW[sym] || []); afterDraw(sym); }
  function doUndo() { var s = undo.pop(); if (!s) return; if (s.cfg != null) { redo.push({ cfg: cfgCur() }); restoreCfg(s.cfg); paintUndo(); return; } redo.push(drawSnap(s.sym)); DRAW[s.sym] = s.list; afterDraw(s.sym); }
  function doRedo() { var s = redo.pop(); if (!s) return; if (s.cfg != null) { undo.push({ cfg: cfgCur() }); restoreCfg(s.cfg); paintUndo(); return; } undo.push(drawSnap(s.sym)); DRAW[s.sym] = s.list; afterDraw(s.sym); }
  /* owner 2026-12-14: undo and redo cover the whole chart, as in TradingView, not only drawings: the symbol, the timeframe,
     the chart type, indicators added, removed, hidden or changed, the layout, sync and the look. save() runs after each such
     change and compares the chart with the copy taken before it; the saves of one action (within 0.7 s) are one step.
     The price-scale zoom is not part of it. */
  var cfgPrev = null, cfgBusy = 0, cfgAt = 0;
  function cfgCur() {
    return JSON.stringify({ layout: st.layout, sync: st.sync, look: st.look, tz: st.tz, cal: st.cal,
      charts: st.charts.map(function (c) { var o = {}; Object.keys(c).forEach(function (k) { if (k !== 'scale') o[k] = c[k]; }); return o; }) });
  }
  function cfgReset() { try { if (grid) cfgPrev = cfgCur(); } catch (e) { } }
  function trackCfg() {
    if (!undo || !grid || cfgBusy) return;
    var j; try { j = cfgCur(); } catch (e) { return; }
    if (cfgPrev == null) { cfgPrev = j; return; }
    if (j === cfgPrev) return;
    var now = Date.now(), top = undo[undo.length - 1];
    if (!(top && top.cfg != null && top.burst && now - cfgAt < 700)) { undo.push({ cfg: cfgPrev, burst: 1 }); if (undo.length > 80) undo.shift(); }
    cfgAt = now; cfgPrev = j; redo = []; paintUndo();
  }
  function restoreCfg(j) {
    var o; try { o = JSON.parse(j); } catch (e) { return; }
    if (!o || !Array.isArray(o.charts) || !o.charts.length) return;
    cfgBusy++;
    try {
      var rest = function (c) { var r = {}; Object.keys(c || {}).forEach(function (k) { if (['sym', 'tf', 'type', 'inds', 'scale'].indexOf(k) < 0) r[k] = c[k]; }); return JSON.stringify(r); };
      var noU = function (a) { return JSON.stringify((a || []).map(function (x) { var y = Object.assign({}, x); delete y.u; return y; })); };
      var easy = o.layout === st.layout && o.charts.length === st.charts.length && cells.length === Math.min(o.charts.length, LAYOUTS[o.layout] || 1) &&
        JSON.stringify([o.sync, o.look, o.tz, o.cal]) === JSON.stringify([st.sync, st.look, st.tz, st.cal]) &&
        o.charts.every(function (n, i) { return rest(n) === rest(st.charts[i]); });
      if (easy) {
        /* the copy holds every chart already, so no chart copies another while it is put back */
        var sy = st.sync; st.sync = Object.assign({}, sy, { sym: false, tf: false, ind: false });
        try {
          cells.forEach(function (c, i) {
            var n = o.charts[i]; if (!n) return;
            if (n.sym !== c.cfg.sym) c.setSym(n.sym);
            if (n.tf !== c.cfg.tf) c.setTF(n.tf);
            if (n.type !== c.cfg.type) c.setType(n.type);
            if (noU(n.inds) !== noU(c.cfg.inds)) { c.cfg.inds = n.inds || []; c.indsChanged(); }
          });
          for (var i = cells.length; i < o.charts.length; i++) st.charts[i] = Object.assign(o.charts[i], { scale: st.charts[i].scale });
        } finally { st.sync = sy; }
      } else {
        st.layout = o.layout; st.sync = o.sync; st.look = o.look; if (o.tz) st.tz = o.tz; if (o.cal) st.cal = o.cal;
        st.charts = o.charts.map(function (n, i) { n.scale = (st.charts[i] && st.charts[i].scale) || { mode: 0, auto: 1 }; return n; });
        buildGrid(); applyLook(true);
      }
      paintTop(); save();
    } finally { cfgBusy--; }
    cfgPrev = cfgCur();
  }
  /* what a keyboard shortcut does (keys.js holds which keys; the visitor can change them under Tools) */
  function runKey(k, a) {
    switch (k) {
      case 'undo': doUndo(); break;
      case 'redo': doRedo(); break;
      case 'save': writeNow(); if (st.name) { var LL = S.get('ek_pro_layouts', []); if (!Array.isArray(LL)) LL = []; LL = LL.filter(function (x) { return x.n !== st.name; }); LL.unshift({ n: st.name, at: Date.now(), s: JSON.parse(JSON.stringify(st)) }); S.set('ek_pro_layouts', LL); } toast(T(st.name ? 'layoutSaved' : 'kbSaved')); break;   /* as on TradingView, Ctrl+S also saves the named layout */
      case 'palette': if (!openModal) palette(); break;
      case 'symbol': if (!openModal) symbolSearch(''); break;
      case 'inds': if (!openModal) indDialog(); break;
      case 'alert': if (P.alertDialog) P.alertDialog(a); else { var ab = $('#pm-alert'); if (ab) ab.click(); } break;
      case 'shot': pngShot(); break;
      case 'full': fullscreen(); break;
      case 'maxc': return toggleMax(a);
      case 'reset': resetView(a); break;
      case 'live': cells.forEach(function (c) { try { if (c.chart) c.chart.timeScale().scrollToRealTime(); } catch (er) { } }); break;
      case 'hline': case 'hray': case 'vline': case 'cross': {
        /* owner 2026-12-19, as in TradingView: with the pointer over a chart the line is drawn there at once, no click needed */
        var hc = null; cells.forEach(function (c) { if (!hc && c.drawer && c.drawer._lastQ) hc = c; });
        if (hc && !hc.replay && hc.drawer.placeAt(k)) { if (curTool) setTool(null); break; }
        setTool(k); break;
      }
      case 'trend': case 'fib': case 'rect': setTool(k); break;
      case 'del': if (!a.drawer.sel) return false; removeDrawing(a, a.drawer.sel); break;
      case 'hideDraw': toolOpt('hide'); break;
      case 'hideInds': toolOpt('hideinds'); break;
      case 'scInv': scaleKey(a, 'inv'); break;
      case 'scLog': scaleKey(a, 'log'); break;
      case 'scPct': scaleKey(a, 'pct'); break;
      /* TradingView's own keys (Omid Dabbaghchi Mokri): Alt+G go to date, Alt+W add to the watchlist, Ctrl+↑/↓ zoom, ←/→ one bar */
      case 'goto': if (!openModal) goDialog(); break;
      case 'watch': if (P.watchAddCur) P.watchAddCur(a.cfg.sym); break;
      case 'zoomIn': case 'zoomOut': { var tso = a.chart.timeScale(), bs = tso.options().barSpacing || 6; tso.applyOptions({ barSpacing: Math.max(0.5, Math.min(300, k === 'zoomIn' ? bs * 1.25 : bs / 1.25)) }); break; }   // as wide as TradingView lets candles grow, so a footprint can be read (Omid Dabbaghchi Mokri)
      case 'barL': case 'barR': { if (a.replay || openModal || a.drawer.sel) return false; var tsb = a.chart.timeScale(), lr = tsb.getVisibleLogicalRange(); if (!lr) return false; var dv = k === 'barL' ? -1 : 1; tsb.setVisibleLogicalRange({ from: lr.from + dv, to: lr.to + dv }); break; }
      case 'keys': if (P.keysDialog) P.keysDialog(); break;
      default: return false;
    }
    return true;
  }
  function paintUndo() { var u = $('#pm-undo'), r = $('#pm-redo'); if (u) u.disabled = !undo.length; if (r) r.disabled = !redo.length; }
  /* TradingView's table: a grid of cells, rows and columns added or taken away here */
  function editTable(dd) {
    var sym = active().cfg.sym, tb = (Array.isArray(dd.s && dd.s.tb) && dd.s.tb.length ? dd.s.tb : [['', '', ''], ['', '', ''], ['', '', '']]).map(function (r) { return r.slice(); });
    var f = h('<form class="pm-ask pm-tbled"><div class="pm-tblg" dir="auto"></div><div class="pm-row pm-tblb"></div><div class="pm-row"><button class="pm-btn pri" type="submit">' + esc(T('ok')) + '</button><button class="pm-btn" type="button" data-x>' + esc(T('cancel')) + '</button></div></form>');
    var grid = $('.pm-tblg', f), bb = $('.pm-tblb', f);
    function read() { $$('input', grid).forEach(function (inp) { tb[+inp.dataset.r][+inp.dataset.c] = inp.value; }); }
    function draw() {
      grid.innerHTML = ''; var nc = tb[0].length; grid.style.display = 'grid'; grid.style.gridTemplateColumns = 'repeat(' + nc + ', minmax(70px, 1fr))'; grid.style.gap = '4px'; grid.style.maxHeight = '50vh'; grid.style.overflow = 'auto';
      tb.forEach(function (r, ri) { r.forEach(function (cv, ci) { var inp = h('<input class="pm-in" maxlength="60">'); inp.value = cv || ''; inp.dataset.r = ri; inp.dataset.c = ci; grid.appendChild(inp); }); });
    }
    [['tblAddR', function () { if (tb.length < 20) tb.push(tb[0].map(function () { return ''; })); }], ['tblDelR', function () { if (tb.length > 1) tb.pop(); }],
      ['tblAddC', function () { if (tb[0].length < 10) tb.forEach(function (r) { r.push(''); }); }], ['tblDelC', function () { if (tb[0].length > 1) tb.forEach(function (r) { r.pop(); }); }]].forEach(function (x) {
      var b = h('<button type="button" class="pm-btn pm-sm"></button>'); b.textContent = T(x[0]); b.onclick = function () { read(); x[1](); draw(); }; bb.appendChild(b);
    });
    draw();
    f.onsubmit = function (e) { e.preventDefault(); read(); closeModal(); var out = tb.map(function (r) { return r.map(function (v) { return String(v || '').slice(0, 60); }); }); mutate(sym, function (L) { L.forEach(function (x) { if (x.id === dd.id) { x.s = Object.assign({}, x.s || {}, { tb: out }); } }); }); };
    $('[data-x]', f).onclick = closeModal; modal(T('t_table'), f);
  }
  /* TradingView writes a text drawing's words right on the chart: a box opens where the words stand, with the old words
     selected, and the chart behind it stays as it is. Enter or a click elsewhere keeps the words, Shift+Enter starts
     a new line, Esc leaves them as they were (Omid Dabbaghchi Mokri) */
  function editText(dd) {
    if (dd.k === 'table') return editTable(dd);
    var cell = active(), sym = cell.cfg.sym, D = cell.drawer, s = dd.s || {};
    function save(v) { mutate(sym, function (L) { L.forEach(function (x) { if (x.id === dd.id) { x.s = x.s || {}; x.s.x = v.slice(0, 120); } }); }); }
    if (dd.pn) D = D.kids.filter(function (k) { return k.o.pn === dd.pn; })[0] || D;
    var pn = D.pane(), q = dd.pts && dd.pts[0] ? D.toPx(dd.pts[0]) : null, q2 = dd.pts && dd.pts[1] ? D.toPx(dd.pts[1]) : null, at = null;
    if (dd.k === 'atext') at = { x: (s.fx != null ? s.fx : 0.1) * pn.w, y: (s.fy != null ? s.fy : 0.1) * pn.h, ax: 'l', ay: 't' };
    else if (q && q.x != null && q.y != null) at = dd.k === 'note' ? { x: q.x + 12, y: q.y - 10, ax: 'l', ay: 'm' } : dd.k === 'pin' ? { x: q.x + 12, y: q.y - 20, ax: 'l', ay: 'm' }
      : dd.k === 'signpost' ? { x: q.x, y: q.y - 37, ax: 'c', ay: 'b' } : dd.k === 'comment' ? { x: q.x, y: q.y - 12, ax: 'l', ay: 'b' }
      : dd.k === 'callout' ? (q2 && q2.x != null && q2.y != null ? { x: q2.x, y: q2.y, ax: 'c', ay: 'm' } : null) : { x: q.x, y: q.y, ax: 'l', ay: 'm' };
    if (!at || !cell.box) return ask(T('editText'), s.x || '', save, T('textPh'));
    var lw = 0; try { var lp = D.o.chart.priceScale('left'); lw = lp && lp.width ? lp.width() : 0; } catch (e) { }
    var fs = Math.max(10, Math.min(40, +s.fs || 14)), ta = h('<textarea class="pm-inedit" rows="1" maxlength="120" spellcheck="false" dir="auto"></textarea>');
    ta.value = s.x || ''; ta.placeholder = T('textPh');
    ta.style.left = (lw + at.x) + 'px'; ta.style.top = (pn.top + at.y) + 'px'; ta.style.fontSize = fs + 'px';
    ta.style.color = s.tc || s.c || '#f7931a'; ta.style.fontWeight = s.bo ? '700' : ''; ta.style.fontStyle = s.ti ? 'italic' : '';
    ta.style.transform = 'translate(' + (at.ax === 'c' ? '-50%' : '0') + ',' + (at.ay === 'm' ? '-50%' : at.ay === 'b' ? '-100%' : '0') + ')';
    function fit() { ta.style.height = 'auto'; ta.style.width = 'auto'; var lines = ta.value.split('\n'), lg = Math.max.apply(null, lines.map(function (x) { return x.length; }).concat([(ta.placeholder || '').length, String(s.x || T('t_' + dd.k) || '').length])); ta.style.width = Math.min(420, Math.max(40, lg * fs * 0.62 + 12)) + 'px'; ta.style.height = ta.scrollHeight + 'px'; }
    var done = false;
    function fin(keep) { if (done) return; done = true; var v = ta.value.replace(/\s+$/, ''); ta.remove(); if (keep && v !== (s.x || '')) save(v); }
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fin(true); } else if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
    ta.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    ta.addEventListener('input', fit); ta.addEventListener('blur', function () { fin(true); });
    cell.box.appendChild(ta); fit(); setTimeout(function () { if (!done) { ta.focus(); ta.select(); } }, 0);
  }

  /* ================================================================ the workspace */
  var root, grid, wired = false;
  function active() { return cells[st.active] || cells[0]; }
  function setActive(i) {
    if (i === st.active && cells[i] && cells[i].el.classList.contains('on')) return;
    var prev = active(); if (prev && prev.drawer) { prev.drawer.setTool(null); }
    st.active = Math.max(0, Math.min(cells.length - 1, i));
    cells.forEach(function (c) { c.el.classList.toggle('on', c.i === st.active); });
    var a = active(); if (a && curTool) a.drawer.setTool(curTool);
    paintTop(); save(); emit('active', a);
  }
  /* a small chart may squeeze its candles further, or «one month» would show half of it there */
  function minGap() { return (LAYOUTS[st.layout] || 1) > 1 ? 0.1 : 0.5; }
  /* keep: only the layout changed, so the charts that stay are left as they are, with their place in time and their zoom */
  function buildGrid(keep) {
    var n = LAYOUTS[st.layout] || 1, i;
    while (st.charts.length < n) {
      var used = st.charts.map(function (c) { return c.sym; }), sym = ROT.filter(function (s) { return used.indexOf(s) < 0; })[0] || 'BTC';
      var base = st.charts[0], nc = newChart(st.sync.sym ? base.sym : sym); nc.tf = base.tf; nc.type = base.type;
      if (st.sync.sym && base.ex) nc.ex = base.ex; if (base.tp) nc.tp = tpSane(base.tp);
      nc.inds = cloneInds(base.inds);                     /* a new chart opens with the indicators of the first one, as in TradingView */
      st.charts.push(nc);
    }
    keep = keep && cells.length && cells.every(function (c) { return c.cfg === st.charts[c.i]; });
    maxed(null); syncSrc = null; syncA = null;
    if (!keep) { cells.forEach(function (c) { c.destroy(); }); cells = []; }
    /* fewer charts: the one in use is never the one that goes */
    if (keep && st.active >= n) {
      var o = n - 1, q = st.active, A = cells[q], B = cells[o], t = st.charts[q]; st.charts[q] = st.charts[o]; st.charts[o] = t;
      cells[o] = A; cells[q] = B; A.i = o; B.i = q; A.el.setAttribute('data-i', o); B.el.setAttribute('data-i', q); grid.insertBefore(A.el, B.el); st.active = o;
    }
    while (cells.length > n) cells.pop().destroy();
    grid.setAttribute('data-l', st.layout); $$('.pm-gsp', grid).forEach(function (x) { x.remove(); });
    for (i = cells.length; i < n; i++) { var c = new Cell(i); cells.push(c); grid.appendChild(c.el); }
    if (st.active >= n) st.active = 0;
    cells.forEach(function (c) { c.el.classList.toggle('on', c.i === st.active); });
    grid.classList.toggle('multi', n > 1);
    gridSizes(); splitters();
    /* only where it changes: told to a chart that has no width yet, the library squeezes its candles to the limit (and the first view then asked for older ones it did not need) */
    cells.forEach(function (c) { try { var ts = c.chart.timeScale(); if (ts.options().minBarSpacing !== minGap()) ts.applyOptions({ minBarSpacing: minGap() }); } catch (e) { } });
    paintTop(); emit('grid');
  }
  function setLayout(l) { if (!LAYOUTS[l]) return; var same = l === st.layout; st.layout = l; if (same) { maxed(null); return; } buildGrid(true); save(); }
  /* the borders between charts: dragged with the mouse or a finger, a double click gives the even sizes back (TradingView) */
  var maxC = null;
  function gridTracks() { var g = getComputedStyle(grid); return [g.gridTemplateColumns.split(' ').filter(Boolean).length, g.gridTemplateRows.split(' ').filter(Boolean).length]; }
  function gridSizes() {
    grid.style.gridTemplateColumns = grid.style.gridTemplateRows = '';
    var L = LAYSZ[st.layout], z = st.sz && st.sz[st.layout]; if (!L || maxC) return false;
    if (st.layout === '3' && matchMedia('(max-width:600px)').matches) return false;
    var n = gridTracks(); if (n[0] !== L[0].length || n[1] !== L[1].length) return false;       /* a phone stacks some layouts another way: those stay even */
    if (z) { var f = function (a) { return a.map(function (v) { return 'minmax(0,' + (+v.toFixed(4)) + 'fr)'; }).join(' '); }; grid.style.gridTemplateColumns = f(z[0]); grid.style.gridTemplateRows = f(z[1]); }
    return true;
  }
  function splitters() {
    $$('.pm-gsp', grid).forEach(function (x) { x.remove(); });
    var L = LAYSZ[st.layout]; if (!L || maxC || !gridSizes()) return;
    [0, 1].forEach(function (ax) {
      for (var k = 1; k < L[ax].length; k++) (function (k) {
        var e = h('<div class="pm-gsp ' + (ax ? 'pm-gsr' : 'pm-gsc') + '" role="separator" aria-orientation="' + (ax ? 'horizontal' : 'vertical') + '"></div>');
        e.onpointerdown = function (ev) {
          if (ev.button) return; ev.preventDefault(); ev.stopPropagation(); try { e.setPointerCapture(ev.pointerId); } catch (er) { }
          var now = getComputedStyle(grid)[ax ? 'gridTemplateRows' : 'gridTemplateColumns'].split(' ').map(parseFloat), p0 = ax ? ev.clientY : ev.clientX, min = ax ? 90 : 130, sum = now[k - 1] + now[k], raf = 0, dv = 0, went = 0;
          min = Math.min(min, sum / 2); e.classList.add('on');
          function put() {
            raf = 0; var a = Math.max(min, Math.min(sum - min, now[k - 1] + dv)), t = now.slice(), tot = now.reduce(function (x, y) { return x + y; }, 0); t[k - 1] = a; t[k] = sum - a;
            var z = (st.sz && st.sz[st.layout]) || [L[0].slice(), L[1].slice()]; z = [z[0].slice(), z[1].slice()]; z[ax] = t.map(function (v) { return v / tot * t.length; });
            st.sz = st.sz || {}; st.sz[st.layout] = z; gridSizes(); placeSp();
          }
          e.onpointermove = function (m) { dv = (ax ? m.clientY : m.clientX) - p0; if (Math.abs(dv) > 2) went = 1; if (went && !raf) raf = requestAnimationFrame(put); };
          e.onpointerup = e.onpointercancel = function () { e.onpointermove = e.onpointerup = e.onpointercancel = null; e.classList.remove('on'); if (raf) { cancelAnimationFrame(raf); put(); } if (went) save(); };
        };
        e.ondblclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); if (st.sz) delete st.sz[st.layout]; gridSizes(); placeSp(); save(); };
        e._ax = ax; e._k = k; grid.appendChild(e);
      })(k);
    });
    placeSp();
    if (!grid._ro && window.ResizeObserver) { grid._ro = new ResizeObserver(function () { if (!$('.pm-gsp', grid) && !(LAYSZ[st.layout] && cells.length > 1)) return; var ok = gridSizes(); if (ok !== !!$('.pm-gsp', grid)) splitters(); else placeSp(); }); grid._ro.observe(grid); }
  }
  function placeSp() {
    var g = getComputedStyle(grid), T0 = [g.gridTemplateColumns, g.gridTemplateRows].map(function (x) { return x.split(' ').map(parseFloat); }), gap = parseFloat(g.columnGap) || 0;
    $$('.pm-gsp', grid).forEach(function (e) {
      var p = 0; for (var i = 0; i < e._k; i++) p += T0[e._ax][i] + gap; p -= gap / 2;
      e.style[e._ax ? 'top' : 'left'] = p + 'px';
      if (e._ax && st.layout === '3') e.style.left = (T0[0][0] + gap) + 'px';                     /* the big chart has no border across it */
    });
  }
  /* one chart over the whole place and back: Alt+Enter, Alt+click or the chart's own menu, as in TradingView */
  function maxed(c) {
    if (maxC === c) return;
    maxC = c; if (!grid) return;
    grid.classList.toggle('maxed', !!c); cells.forEach(function (x) { x.el.classList.toggle('pm-mx', x === c); });
    if (c) { grid.style.gridTemplateColumns = grid.style.gridTemplateRows = ''; $$('.pm-gsp', grid).forEach(function (x) { x.remove(); }); } else if (cells.length) splitters();
  }
  function toggleMax(c) { if (cells.length < 2) return false; if (st.active !== c.i) setActive(c.i); maxed(maxC ? null : c); return true; }

  /* ---- top toolbar */
  function tfLabel(tf) { var m = /^(\d+)([smhdwM])$/.exec(tf); if (!m) return tf; return m[1] + T('u_' + (m[2] === 'M' ? 'mo' : m[2])); }
  function typeLabel(t) { return T('ty_' + t); }
  function indName(x) {
    if (LAYERS[x.id]) return T('ly_' + x.id);
    var D = I.DEF[x.id], p = x.p || {}, ps = (D && D.nameKeys ? D.nameKeys : Object.keys(D ? D.p : {})).map(function (k) { return D && D.tv ? tvVal(D, k, p[k]) : p[k]; }).filter(function (v) { return v != null; });
    return T('in_' + x.id) + (ps.length && x.id !== 'vol' ? ' (' + ps.join(', ') + ')' : '');
  }
  function paintTop() {
    var a = active(); if (!a || !root) return;
    var c = a.cfg, sb = $('#pm-sym'), tb = $('#pm-tfs'), ty = $('#pm-type');
    if (sb) sb.disabled = !!a.blind;
    if (sb && a.blind) sb.innerHTML = '<b>?</b><small>' + esc(T('blCoin')) + '</small>';           /* the blind challenge hides the coin here too */
    else if (sb) { var In = P.inst(c.sym) || {}; sb.innerHTML = '<img src="' + esc(P.logo(c.sym)) + '" alt="" width="20" height="20" onerror="this.style.visibility=\'hidden\'"><b>' + esc(In.kind === 'ir' || In.kind === 'fut' ? P.pair(c.sym) : In.base || c.sym) + '</b><small>' + (In.kind === 'ir' ? '' : In.kind === 'perp' ? '.P' : In.unit ? esc(In.unit) : '/' + esc(In.quote === 'IRT' ? T('toman') : In.quote || 'USDT')) + '</small>' + ic('search', 'sm'); }
    if (tb) {
      var favs = st.fav.slice(); if (favs.indexOf(c.tf) < 0) favs.push(c.tf);
      tb.innerHTML = favs.map(function (tf) { return '<button type="button" class="pm-tf' + (tf === c.tf ? ' on' : '') + '" data-tf="' + tf + '">' + esc(tfLabel(tf)) + '</button>'; }).join('') +
        '<button type="button" class="pm-ib" id="pm-tfmore" aria-label="' + esc(T('moreTf')) + '" title="' + esc(T('moreTf')) + '">' + ic('chev') + '</button>';
      if (a.blind) $$('button', tb).forEach(function (b) { b.disabled = true; });
      /* phones show only the active timeframe: tapping it opens the full list */
      $$('[data-tf]', tb).forEach(function (b) { b.onclick = function () { if (b.classList.contains('on') && matchMedia('(max-width:899px)').matches) { tfMenu(b); return; } applyTF(b.getAttribute('data-tf')); }; });
      $('#pm-tfmore').onclick = function (e) { tfMenu(e.currentTarget); };
    }
    var eb = $('#pm-ex');
    if (eb) {
      var usdt = (P.inst(c.sym) || {}).kind === 'usdt' && P.exList;
      eb.hidden = !usdt;
      if (usdt) { eb.textContent = P.exName(c.ex || 'binance'); eb.classList.toggle('on', !!c.ex); }
    }
    if (ty) { ty.innerHTML = ic('ty_' + c.type) + '<span>' + esc(typeLabel(c.type)) + '</span>'; ty.setAttribute('aria-label', typeLabel(c.type)); }   /* on a phone the word is hidden: the name stays */
    var tyb = $('#pm-tyfav');
    if (tyb) {
      tyb.innerHTML = (st.tyf || []).map(function (t) { return '<button type="button" class="pm-tb pm-tyf' + (t === c.type ? ' on' : '') + '" data-ty="' + t + '" aria-pressed="' + (t === c.type) + '">' + ic('ty_' + t) + '</button>'; }).join('');
      $$('[data-ty]', tyb).forEach(function (b) { var t = b.getAttribute('data-ty'); b.title = typeLabel(t); b.setAttribute('aria-label', typeLabel(t)); b.onclick = function () { applyType(t); }; });
    }
    var lay = $('#pm-lay'); if (lay) lay.setAttribute('data-n', LAYOUTS[st.layout]);
    var sc = $('#pm-scale'); if (sc) { $$('button', sc).forEach(function (b) { var k = b.getAttribute('data-s'); b.classList.toggle('on', k === 'auto' ? !!c.scale.auto : k === 'log' ? c.scale.mode === 1 : c.scale.mode === 2); }); }
    var nm = $('#pm-name'); if (nm) nm.textContent = st.name || T('draft');
    paintUndo();
  }
  function applySym(sym) { st.rsym = [sym].concat((st.rsym || []).filter(function (x) { return x !== sym; })).slice(0, 12); var a = active(); a.setSym(sym); if (st.sync.sym && !a.blind) cells.forEach(function (c) { if (c !== a) symOn(c, a.cfg.sym, a.cfg.ex); }); paintTop(); }
  function applyTF(tf) { if (!P.parseTF(tf)) { toast(T('badTf')); return; } if (st.sync.tf) cells.forEach(function (c) { if (!c.blind) c.setTF(tf); }); else if (!active().blind) active().setTF(tf); paintTop(); }
  function favToggle(tf) {
    var k = st.fav.indexOf(tf); if (k >= 0) st.fav.splice(k, 1); else if (P.parseTF(tf)) st.fav.push(tf);
    st.fav.sort(function (x, y) { return P.parseTF(x).sec - P.parseTF(y).sec; }); paintTop(); save();
  }
  /* TradingView's interval list (Omid Dabbaghchi Mokri): «custom interval» on top, then one foldable group per unit,
     one row per interval written out in full («5 minutes»), the star on the right puts it on the toolbar */
  function tfLong(tf) {
    var m = /^(\d+)([smhdwMT])$/.exec(tf); if (!m) return tf;
    var n = +m[1], u = m[2] === 'M' ? 'mo' : m[2], L = (P.STR && P.STR[LANG]) || {};
    var k = n === 1 ? 'ul1_' : n >= 11 && L['ul11_' + u] ? 'ul11_' : 'uln_';
    return n + ' ' + T(k + u);
  }
  function tfMenu(anchor) {
    var a = active(), items = [], std = [].concat(TFS.T, TFS.s, TFS.m, TFS.h, TFS.d), COL = S.get('ek_tfcol', {}) || {};
    var tk = !!(P.isBitstamp && P.isBitstamp(a.cfg.sym));      /* tick intervals: only where the site reads the market's own trades */
    /* the trader's own timeframes (typed above) get their own group, so their star can be taken off again */
    var own = st.fav.concat([a.cfg.tf]).filter(function (tf, i, L) { return std.indexOf(tf) < 0 && L.indexOf(tf) === i && P.parseTF(tf); })
      .sort(function (x, y) { return P.parseTF(x).sec - P.parseTF(y).sec; });
    var f = h('<form class="pm-tfc"><input class="pm-in" maxlength="12" placeholder="7s · 45m · 9.1266h" aria-label="" dir="ltr"><button class="pm-btn pm-tfpin" type="button">★</button><button class="pm-btn pri" type="submit">' + esc(T('ok')) + '</button></form>');
    $('input', f).setAttribute('aria-label', T('customTf'));
    function tfIn() {
      /* Persian and Arabic digits and decimal signs are read too (owner 2026-12-20: 9.1266 minutes or hours) */
      var v = $('input', f).value.trim().replace(/\s+/g, '').replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[٫,،]/g, '.');
      if (/^\d+(\.\d+)?[SHDW]$/.test(v)) v = v.toLowerCase();
      var dm = /^(\d+)\.(\d*?)0*([smhd])$/.exec(v); if (dm) v = dm[2] ? dm[1] + '.' + dm[2] + dm[3] : dm[1] + dm[3];     /* 9.50m is 9.5m, 9.0m is 9m */
      if (!P.parseTF(v)) { toast(T('badTf')); return null; } return v;
    }
    var pin = $('.pm-tfpin', f); pin.title = T('favTf'); pin.setAttribute('aria-label', T('favTf'));
    pin.onclick = function () { var v = tfIn(); if (!v) return; if (st.fav.indexOf(v) < 0) favToggle(v); closeMenu(); applyTF(v); };
    f.onsubmit = function (e) { e.preventDefault(); var v = tfIn(); if (!v) return; closeMenu(); applyTF(v); };
    items.push({ head: T('customTf') }, { html: f }, { sep: 1 });
    (tk ? ['T'] : []).concat(own.length ? ['s', 'm', 'h', 'd', 'c'] : ['s', 'm', 'h', 'd']).forEach(function (g) {
      var hd = h('<button type="button" class="pm-tfh"><span></span><b class="pm-tfch" aria-hidden="true"></b></button>'), box = h('<div class="pm-tflist" role="group"></div>');
      $('span', hd).textContent = g === 'c' ? T('customTf').replace(/\s*[(（].*$/, '') : T('tfg_' + g);
      function fold(c) { box.hidden = c; hd.classList.toggle('fold', c); hd.setAttribute('aria-expanded', String(!c)); }
      fold(!!COL[g] && (g === 'c' ? own : TFS[g]).indexOf(a.cfg.tf) < 0);
      hd.onclick = function (e) { e.stopPropagation(); COL[g] = !box.hidden; fold(COL[g]); S.set('ek_tfcol', COL); };
      (g === 'c' ? own : TFS[g]).forEach(function (tf) {
        var on = tf === a.cfg.tf, fav = st.fav.indexOf(tf) >= 0, b = h('<button type="button" role="menuitemradio" class="pm-tfi' + (on ? ' on' : '') + '" aria-checked="' + on + '"><span></span><i class="pm-fav' + (fav ? ' on' : '') + '" role="button"></i></button>');
        $('span', b).textContent = tfLong(tf); var star = $('i', b); star.textContent = '★'; star.title = T('favTf'); star.setAttribute('aria-label', T('favTf') + ' · ' + tfLong(tf));
        star.onclick = function (e) { e.stopPropagation(); favToggle(tf); star.classList.toggle('on', st.fav.indexOf(tf) >= 0); };
        b.onclick = function () { closeMenu(); applyTF(tf); }; box.appendChild(b);
      });
      items.push({ html: hd }, { html: box });
    });
    var m = menu(anchor, items, { cls: 'pm-tvm' }); m.classList.add('pm-tfmenu');
    var cur = $('.pm-tfi.on', m); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });   /* the chart's own interval in view */
  }
  function applyType(t) { var a = active(); if (st.sync.tf) cells.forEach(function (c) { if (!c.blind || c === a) c.setType(t); }); else a.setType(t); paintTop(); }
  function tyFavToggle(t) {
    st.tyf = st.tyf || []; var k = st.tyf.indexOf(t); if (k >= 0) st.tyf.splice(k, 1); else if (TYPES.indexOf(t) >= 0) st.tyf.push(t);
    st.tyf.sort(function (x, y) { return TYPES.indexOf(x) - TYPES.indexOf(y); }); paintTop(); save();
  }
  /* owner 2026-12-21 (Omid Dabbaghchi Mokri): as in TradingView, each type has a star; a starred type stays on the
     top toolbar as a one-click button, so candles or a line are one tap away without opening this list */
  function typeMenu(anchor) {
    var a = active(), items = [];
    TYPES.forEach(function (t) {
      if (t === 'renko') items.push({ head: T('ty_price') });
      var on = a.cfg.type === t, fav = (st.tyf || []).indexOf(t) >= 0, b = h('<button type="button" role="menuitemradio" class="pm-tfi pm-tyi' + (on ? ' on' : '') + '" aria-checked="' + on + '"><span class="pm-tyl">' + ic('ty_' + t) + '<span></span></span><i class="pm-fav' + (fav ? ' on' : '') + '" role="button" tabindex="0"></i></button>');
      $('.pm-tyl span', b).textContent = typeLabel(t); var star = $('i', b); star.textContent = '★'; star.title = T('favTf'); star.setAttribute('aria-label', T('favTf') + ' · ' + typeLabel(t)); star.setAttribute('aria-pressed', String(fav));
      star.onclick = function (e) { e.stopPropagation(); tyFavToggle(t); var f2 = st.tyf.indexOf(t) >= 0; star.classList.toggle('on', f2); star.setAttribute('aria-pressed', String(f2)); };
      star.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); star.onclick(e); } };
      b.onclick = function () { closeMenu(); applyType(t); };
      items.push({ html: b });
    });
    if (a.cfg.type === 'weave' && P.weaveGuide) items.push({ sep: 1 }, { label: T('wv_guide'), icon: 'ty_weave', act: function () { P.weaveGuide(); } }); if (a.cfg.type === 'weave' && P.wdir) [].splice.apply(items, [TYPES.indexOf('weave') + 1, 0].concat(P.wdir.menu()));
    if (a.cfg.type === 'life' && P.lifeGuide) items.push({ sep: 1 }, { label: T('lf_guide'), icon: 'ty_life', act: function () { P.lifeGuide(active()); } }, { label: T('lf_set'), icon: 'gear', act: function () { P.lifeSettings(active()); } });
    if (a.xform()) items.push({ sep: 1 }, { label: a.cfg.type === 'range' ? T('tp_range') + '…' : T('tyOpts'), icon: 'gear', act: function () { typeSettings(a); } });
    var m = menu(anchor, items, { cls: 'pm-tvm' }); m.classList.add('pm-tymenu');
    var cur = $('.pm-tyi.on', m); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }
  function typeSettings(cell) {
    var t = cell.cfg.type, tp = cell.cfg.tp || {}, f = h('<form class="pm-iset"></form>');
    function row(k, val, ph) { var r = h('<label class="pm-field"><span></span><input class="pm-in" type="number" step="any" min="0" inputmode="decimal"></label>'); $('span', r).textContent = T('tp_' + k); var i = $('input', r); i.name = k; i.value = val || ''; if (ph) i.placeholder = ph; f.appendChild(r); }
    if (t === 'lbreak') row('lines', tp.lines || 3);
    else { row(t === 'kagi' ? 'rev' : t === 'range' ? 'range' : 'box', tp.box || '', T('tpAuto', { v: cell.fmt(cell.boxAuto || I.autoBox(cell.bars)) })); if (t === 'pnf') row('boxes', tp.rev || 3); }
    var note = { lbreak: 'tpLinesNote', range: 'tpRangeNote' }[t] || 'tpBoxNote';
    f.appendChild(h('<p class="pm-note"></p>')); $('.pm-note', f).textContent = T(note);
    f.appendChild(h('<div class="pm-row"><button class="pm-btn pri" type="submit">' + esc(T('apply')) + '</button><button class="pm-btn" type="button" data-r>' + esc(T('reset')) + '</button></div>'));
    f.onsubmit = function (e) {
      e.preventDefault(); var o = {};
      $$('input', f).forEach(function (i) { var v = +i.value; if (i.name === 'lines') o.lines = v; else if (i.name === 'boxes') o.rev = v; else o.box = v; });
      closeModal(); (st.sync.tf ? cells.filter(function (c) { return c.cfg.type === t; }) : [cell]).forEach(function (c) { c.setTP(o); });
    };
    $('[data-r]', f).onclick = function () { closeModal(); cell.setTP({}); };
    modal(typeLabel(t), f);
  }
  function layoutMenu(anchor) {
    var small = innerWidth < 760, row = h('<div class="pm-lays"></div>');
    LAYORD.forEach(function (l) {
      if (small && LAYOUTS[l] > 4) return;
      var b = h('<button type="button" class="pm-layb' + (st.layout === l ? ' on' : '') + '" data-l="' + l + '" title="' + LAYOUTS[l] + '"><i></i></button>');
      var n = LAYOUTS[l]; $('i', b).innerHTML = new Array(n + 1).join('<s></s>');
      b.onclick = function () { closeMenu(); setLayout(l); }; row.appendChild(b);
    });
    var items = [{ head: T('layout') }, { html: row }, { head: T('sync') }];
    ['sym', 'tf', 'cross', 'time', 'range', 'ind'].forEach(function (k) { items.push({ label: T('sync_' + k), on: st.sync[k], stay: true, act: function (b) { setSync(k, !st.sync[k]); b.classList.toggle('on', st.sync[k]); } }); });
    menu(anchor, items);
  }

  /* ---- symbol search */
  /* symbol search (owner 2026-12-13: «سرو سامان بده … همه اطلاعات رو داشته باشه … پیر های مهم»): TradingView's layout —
     market tabs on top, a second row of quote or source chips where a market has them, and one row per symbol with its
     logo, the pair, the full name, the kind of market and the exchange it comes from, then the price and the day's change */
  var COINN = { BTC: 'Bitcoin', ETH: 'Ethereum', BNB: 'BNB', SOL: 'Solana', XRP: 'XRP', DOGE: 'Dogecoin', ADA: 'Cardano', TRX: 'TRON', AVAX: 'Avalanche',
    LINK: 'Chainlink', DOT: 'Polkadot', TON: 'Toncoin', SHIB: 'Shiba Inu', LTC: 'Litecoin', BCH: 'Bitcoin Cash', UNI: 'Uniswap', NEAR: 'NEAR Protocol',
    APT: 'Aptos', ICP: 'Internet Computer', ETC: 'Ethereum Classic', XLM: 'Stellar', ATOM: 'Cosmos', FIL: 'Filecoin', ARB: 'Arbitrum', OP: 'Optimism',
    SUI: 'Sui', PEPE: 'Pepe', AAVE: 'Aave', INJ: 'Injective', HBAR: 'Hedera', VET: 'VeChain', GRT: 'The Graph', ALGO: 'Algorand', SEI: 'Sei',
    TIA: 'Celestia', WIF: 'dogwifhat', BONK: 'Bonk', FLOKI: 'FLOKI', JUP: 'Jupiter', LDO: 'Lido DAO', STX: 'Stacks', IMX: 'Immutable', ENA: 'Ethena',
    TAO: 'Bittensor', PAXG: 'PAX Gold', XAUT: 'Tether Gold', USDC: 'USD Coin', FDUSD: 'First Digital USD', WLD: 'Worldcoin', ONDO: 'Ondo',
    PENDLE: 'Pendle', CRV: 'Curve DAO', SAND: 'The Sandbox', MANA: 'Decentraland', AXS: 'Axie Infinity', EGLD: 'MultiversX', THETA: 'Theta Network',
    XTZ: 'Tezos', EOS: 'EOS', NEO: 'NEO', ZEC: 'Zcash', DASH: 'Dash', RENDER: 'Render', POL: 'Polygon', TRUMP: 'Official Trump', USDT: 'Tether',
    CAKE: 'PancakeSwap', RUNE: 'THORChain', KAVA: 'Kava', QNT: 'Quant', CHZ: 'Chiliz', GALA: 'Gala', APE: 'ApeCoin', DYDX: 'dYdX', SNX: 'Synthetix',
    COMP: 'Compound', ZRO: 'LayerZero', STRK: 'Starknet', JTO: 'Jito', PYTH: 'Pyth Network', ORDI: 'ORDI', NOT: 'Notcoin', W: 'Wormhole', ENS: 'ENS', ICX: 'ICON', IOTA: 'IOTA' };
  function coinName(b) { return COINN[b] || b; }
  function fxNm(c) { return P.fx && P.fx.name ? P.fx.name(c) : c; }   /* a currency's own name, the dollar as the dollar (Omid Dabbaghchi Mokri) */
  function symInfo(x) {
    var I = P.inst(x) || {}, k = I.kind, nm = I.name ? (typeof I.name === 'string' ? I.name : I.name[LANG] || I.name.en) : '', g = I.grp || '';
    var d = k === 'usdt' ? coinName(I.base) + ' / Tether' : k === 'xq' ? coinName(I.base) + ' / ' + coinName(I.quote) : k === 'irt' ? coinName(I.base) + ' / ' + T('toman') :
      k === 'fiat' ? coinName(I.base) + ' / ' + fxNm(I.quote) : k === 'bs' ? coinName(I.base) + ' / ' + (P.fx && P.fx.name ? P.fx.name('USD') : 'USD') : k === 'fx2' || k === 'fxr' ? fxNm(I.base) + ' / ' + fxNm(I.quote) :
      k === 'perp' ? (nm || coinName(I.base)) + ' · ' + T('sk_perp') : k === 'fut' ? (nm || coinName(I.base)) + ' · ' + T('sk_fut') :
      k === 'ir' ? (I.quote === 'USD' ? (P.fx && P.fx.name ? P.fx.name('USD') : 'USD') : T('toman')) + ' · ' + T(/fund$/.test(g) ? 'sk_ifund' : 'irFree') : nm || I.base || x;
    var ty = k === 'perp' ? 'sk_perp' : k === 'fut' ? 'sk_fut' : k === 'fx2' || k === 'fxr' ? 'sk_fx' : k === 'ir' ? (g === 'goldfund' || g === 'silverfund' ? 'sk_ifund' : g === 'silver' ? 'sk_silver' : g === 'gold' || g === 'coin' ? 'sk_metal' : g === 'fx' ? 'sk_cur' : 'sk_spot') :
      k === 'gm' ? (g === 'stock' ? 'sk_stock' : g === 'commodity' ? 'sk_cmd' : I.dom ? 'sk_dom' : 'sk_idx') : 'sk_spot';
    var ex = k === 'usdt' || k === 'xq' ? 'Binance' : k === 'bs' ? 'Bitstamp' : k === 'perp' ? 'Binance Futures' : k === 'fut' ? 'Bybit' : k === 'irt' ? 'Binance × tgju' :
      k === 'fiat' ? 'Binance × ' + T('refRate') : k === 'fxr' ? T('refRate') : k === 'fx2' ? (P.fx2Source ? P.fx2Source(x) : T('refRate')) : k === 'ir' ? 'tgju' : k === 'gm' ? (I.dom ? 'CoinGecko' : 'entekhab') : I.src || '';
    return { d: d, ty: T(ty), ex: ex, I: I };
  }
  /* ---- search (owner 2026-12-15, a standing rule): the market and indicator searches find what is meant however it is typed.
     Every word of the query, in any order, is looked for in every name the item has (every language, short name, id, author),
     Persian, Arabic and Kurdish letters, digits, spaces and half-spaces are made one, and one or two wrong letters are forgiven.
     The index is built from the live lists each time a search opens, so a market or an indicator added later is found at once. */
  var FSN = { '\u064A': '\u06CC', '\u0649': '\u06CC', '\u0626': '\u06CC', '\u06CE': '\u06CC', '\u0643': '\u06A9', '\u0629': '\u0647', '\u06C0': '\u0647', '\u06D5': '\u0647', '\u0623': '\u0627', '\u0625': '\u0627', '\u0622': '\u0627', '\u0671': '\u0627', '\u0624': '\u0648', '\u06C6': '\u0648', '\u06B5': '\u0644', '\u0695': '\u0631' };
  function fsNorm(x) {
    return String(x == null ? '' : x).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640\u200C\u200D]/g, '')
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); }).replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
      .replace(/[\u0600-\u06FF]/g, function (c) { return FSN[c] || c; });
  }
  function fsWords(x) { return fsNorm(x).split(/[^0-9a-z\u0600-\u06FF]+/).filter(Boolean); }
  function fsDist(a, b, lim) {                     /* edit distance with swapped neighbours, stopping once it is past lim */
    if (Math.abs(a.length - b.length) > lim) return lim + 1;
    var n = a.length, m = b.length, p2 = null, p = [], c, i, j;
    for (j = 0; j <= m; j++) p[j] = j;
    for (i = 1; i <= n; i++) {
      c = [i]; var lo = i;
      for (j = 1; j <= m; j++) {
        var k = a[i - 1] === b[j - 1] ? 0 : 1, v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + k);
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c[j] = v; if (v < lo) lo = v;
      }
      if (lo > lim) return lim + 1; p2 = p; p = c;
    }
    return p[m];
  }
  /* names: fully searched (typos forgiven); more: words of a description, matched only from their start */
  function fsIndex(names, more) {
    var w = [], j = [], d = [], st = [];
    names.forEach(function (f) { if (!f) return; var ws = fsWords(f); if (!ws.length) return; ws.forEach(function (x) { if (w.indexOf(x) < 0) w.push(x); }); j.push(ws.join(''));
      var at = 0, s0 = []; ws.forEach(function (x) { s0.push(at); at += x.length; }); st.push(s0); });
    (more || []).forEach(function (f) { fsWords(f).forEach(function (x) { if (x.length > 2 && d.indexOf(x) < 0) d.push(x); }); });
    return { w: w, j: j, d: d, s: st };
  }
  /* a query found inside a joined name counts only where one of its words starts there: "xau" is not in FX:AUDUSD */
  function fsAtWord(J, q, s0) {
    if (!s0) return J.indexOf(q) >= 0;
    for (var k = J.indexOf(q); k >= 0; k = J.indexOf(q, k + 1)) if (s0.indexOf(k) >= 0) return true;
    return false;
  }
  function fsScore(q, ix) {
    var qw = fsWords(q); if (!qw.length) return 1;
    var qj = qw.join(''), top = 0, i, k;
    for (i = 0; i < ix.j.length; i++) { var J = ix.j[i]; if (J === qj) return 1000; if (J.indexOf(qj) === 0) top = Math.max(top, 600); else if (qj.length > 1 && fsAtWord(J, qj, ix.s && ix.s[i])) top = Math.max(top, 300); }
    if (top) return top;
    var sum = 0;
    for (k = 0; k < qw.length; k++) {
      var t = qw[k], best = 0, lim = t.length >= 7 ? 2 : 1;
      for (i = 0; i < ix.w.length && best < 100; i++) {
        var w = ix.w[i];
        if (w === t) best = 100;
        else if (w.indexOf(t) === 0) best = Math.max(best, 70);
        else if (t.length > 1 && w.indexOf(t) >= 0) best = Math.max(best, 40);
        else if (t.length >= 4 && best < 20 && (fsDist(t, w, lim) <= lim || (w.length > t.length && fsDist(t, w.slice(0, t.length), lim) <= lim))) best = 20;
      }
      for (i = 0; !best && i < ix.j.length; i++) if (t.length > 1 && ix.j[i].indexOf(t) >= 0) best = 30;
      for (i = 0; !best && i < ix.d.length; i++) if (ix.d[i].indexOf(t) === 0) best = 10;
      if (!best) return 0;
      sum += best;
    }
    return sum / qw.length;
  }
  P.fsearch = { norm: fsNorm, index: fsIndex, score: fsScore };
  /* names traders type for a market listed under another name: the world gold and silver ounce in dollars are XAUUSD and
     XAGUSD on TradingView (Omid Dabbaghchi Mokri) */
  var SYMALIAS = { FX_XAUUSD: ['XAUUSD', 'XAU', 'GOLD', 'XAU/USD', 'انس', 'انس طلا', 'ئۆنس'], FX_XAGUSD: ['XAGUSD', 'XAG', 'SILVER', 'XAG/USD', 'انس نقره'] };
  function symbolSearch(q, onPick) {             /* onPick: the watchlist's «add» uses the same search, every market */
    var pick = typeof onPick === 'function' ? onPick : applySym;
    var box = h('<div class="pm-ss"><div class="pm-sshead"><input class="pm-in" type="search" autocomplete="off" spellcheck="false"><div class="pm-sscat" role="tablist"></div><div class="pm-sssub"></div></div><div class="pm-ssl" role="listbox"></div><p class="pm-note pm-ssn"></p></div>');
    var inp = $('input', box), list = $('.pm-ssl', box), cats = $('.pm-sscat', box), subs = $('.pm-sssub', box), note = $('.pm-ssn', box), cat = 'all', sub = 'all', M = null, sel = 0;
    /* like TradingView's «All sources»: the exchanges and price sources of the open tab, one of them or all */
    var srcSel = h('<select class="pm-in pm-sssrc"></select>'), src = 'all', srcSig = '', EXC = {};
    srcSel.setAttribute('aria-label', T('allSrc')); srcSel.onchange = function () { src = srcSel.value; draw(); };
    function exOf(x) { return EXC[x] || (EXC[x] = symInfo(x).ex || ''); }
    inp.placeholder = T('searchSym'); inp.value = q || '';
    /* markets: every Binance coin against USDT, BTC, ETH and BNB and in the visitor's currency; Iran's toman markets
       (currencies, gold, coins, silver, every coin in toman) where the toman is the currency or the reader is Persian or Kurdish */
    var Q = P.fx ? P.fx.cur() : 'IRT', LOCAL = Q !== 'IRT' && Q !== 'USD', IRC = Q === 'IRT' || LANG === 'fa' || LANG === 'ckb';
    var TABS = { all: null, crypto: [['all', T('cat_all')], ['usdt', 'USDT'], ['btc', 'BTC'], ['eth', 'ETH'], ['bnb', 'BNB'], ['bs', 'USD · Bitstamp']].concat(IRC ? [['irt', T('toman')]] : [], LOCAL ? [['loc', Q]] : []),
      fut: null, fxc: [['all', T('cat_all')], ['forex', T('sk_world')]].concat(IRC ? [['fx', T('toman')]] : []), gold: null, idx: [['all', T('cat_all')], ['gm', T('sk_mkts')], ['dom', T('sk_dom')]], watch: null };
    var TNAME = { all: T('cat_all'), crypto: T('sk_crypto'), fut: T('cat_fut'), fxc: T('sk_fxc'), gold: T('cat_gold'), idx: T('sk_idxs'), watch: T('cat_watch') };
    Object.keys(TABS).forEach(function (k) {
      var b = h('<button type="button" role="tab" class="pm-chip pm-sstab' + (k === 'all' ? ' on' : '') + '" data-t="' + k + '"></button>'); b.textContent = TNAME[k];
      b.onclick = function () { cat = k; sub = 'all'; src = 'all'; $$('.pm-sstab', cats).forEach(function (x) { x.classList.toggle('on', x === b); }); paintSubs(); draw(); };
      cats.appendChild(b);
    });
    cats.appendChild(srcSel);
    /* once the lists are in, a category or a sub-tab with no market in it is not offered (no empty tab) */
    function prune() {
      if (!M) return;
      $$('.pm-sstab', cats).forEach(function (b) { var k = b.getAttribute('data-t'); b.style.display = k !== 'all' && k !== 'watch' && !listOf(k, 'all').length ? 'none' : ''; });
      if (cat !== 'all' && cat !== 'watch' && !listOf(cat, 'all').length) { cat = 'all'; sub = 'all'; $$('.pm-sstab', cats).forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-t') === 'all'); }); }
      if (TABS[cat] && sub !== 'all' && !listOf(cat, sub).length) sub = 'all';
    }
    function paintSubs() {
      subs.innerHTML = ''; var L = TABS[cat];
      if (L && M) L = L.filter(function (o) { return o[0] === 'all' || listOf(cat, o[0]).length; });
      if (L && L.length < 3) L = null;            /* «all» and one other say nothing more than «all» alone */
      subs.hidden = !L;
      (L || []).forEach(function (o) {
        var b = h('<button type="button" class="pm-chip pm-sschip' + (o[0] === sub ? ' on' : '') + '"></button>'); b.textContent = o[1];
        b.onclick = function () { sub = o[0]; src = 'all'; $$('.pm-sschip', subs).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); };
        subs.appendChild(b);
      });
    }
    paintSubs();
    var SIX = {};
    function names(x) { var I = P.inst(x); return I && I.name && typeof I.name === 'object' ? [I.name.fa, I.name.ckb, I.name.ar, I.name.en].join(' ').toLowerCase() : ''; }
    function source() { return listOf(cat, sub); }
    function listOf(cat, sub) {
      if (cat === 'watch') return P.watchSyms ? P.watchSyms() : [];
      if (!M) return [];
      var SPOTM = P.metals ? P.metals() : [], loc = M.loc || [], xq = M.xq || [], goldC = function (x) { return /^(XAUT|PAXG)(_|$)/.test(x); };
      /* gold and silver: the world ounce in dollars (tgju) for every reader, Iran's own gold and coin markets as well
         where the toman is the currency or the reader is Persian or Kurdish, plus the tokenised ounces on Binance */
      var metal = M.ir.filter(function (x) { var g = P.irGroup(x); return IRC ? /gold|coin|silver/.test(g) : /gold|silver/.test(g) && (P.inst(x) || {}).quote === 'USD'; });
      var irfx = IRC ? M.ir.filter(function (x) { return P.irGroup(x) === 'fx'; }) : [];
      var byQ = function (qq) { return xq.filter(function (x) { return x.slice(-4) === '_' + qq; }); };
      if (cat === 'crypto') return sub === 'usdt' ? M.usdt : sub === 'btc' ? byQ('BTC') : sub === 'eth' ? byQ('ETH') : sub === 'bnb' ? byQ('BNB') : sub === 'bs' ? (M.bs || []) :
        sub === 'irt' ? M.irt : sub === 'loc' ? loc : M.usdt.concat(xq, M.bs || [], IRC ? M.irt : [], loc);
      if (cat === 'fut') return M.fut || [];
      if (cat === 'fxc') return sub === 'forex' ? (M.fx2 || []) : sub === 'fx' ? irfx : (M.fx2 || []).concat(irfx);
      if (cat === 'gold') return SPOTM.concat(metal, M.usdt.filter(goldC), loc.filter(goldC));
      if (cat === 'idx') return sub === 'gm' ? (M.gm || []) : sub === 'dom' ? (M.dom || []) : (M.gm || []).concat(M.dom || []);
      return SPOTM.concat(IRC ? M.ir : [], M.usdt, xq, M.dom || [], M.fx2 || [], M.gm || [], metal, loc, IRC ? M.irt : [], M.fut || [], M.bs || []);
    }
    function paintSrc(all) {
      var ex = [], sig; all.forEach(function (x) { var e = exOf(x); if (e && ex.indexOf(e) < 0) ex.push(e); }); ex.sort();
      if (src !== 'all' && ex.indexOf(src) < 0) src = 'all';
      sig = ex.join('|') + '#' + src; if (sig === srcSig) return; srcSig = sig;
      srcSel.innerHTML = ''; srcSel.hidden = ex.length < 2;
      [['all', T('allSrc')]].concat(ex.map(function (e) { return [e, e]; })).forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; srcSel.appendChild(op); });
      srcSel.value = src;
    }
    function draw() {
      var raw = inp.value.trim();
      /* in «My watchlist» what is typed looks through every market, to add from it; with nothing typed it is the list itself */
      var mine = cat === 'watch' && !raw, seen = {}, r = [], all = cat === 'watch' && raw ? listOf('all', 'all') : source();
      inp.placeholder = cat === 'watch' ? T('ssWlFind') : T('searchSym');
      paintSrc(all);
      /* with nothing typed, the «all» tab opens on the markets the trader looked at last */
      if (!raw && cat === 'all' && M) { var have = {}; all.forEach(function (x) { have[x] = 1; }); all = (st.rsym || []).filter(function (x) { return have[x]; }).concat(all); }
      all.forEach(function (x, i) {
        if (seen[x]) return; seen[x] = 1;
        if (src !== 'all' && exOf(x) !== src) return;
        var rank = 0;
        if (raw) {
          var ix = SIX[x]; if (!ix) { var I = P.inst(x) || {}, base = I.base || x, f = symInfo(x); ix = SIX[x] = fsIndex([x, base, P.pair(x), coinName(base), names(x), I.quote].concat(SYMALIAS[x] || []), [f.d, f.ty, f.ex]); }
          var sc = fsScore(raw, ix); if (!sc) return; rank = -sc;
        }
        r.push([rank, i, x]);
      });
      r.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      /* when a name or ticker matches outright, look-alikes found only by a typo (XAUUSD and XAIUSDT) are left out */
      if (raw && r.length && -r[0][0] >= 300) r = r.filter(function (a) { return -a[0] >= 40; });
      r = r.slice(0, 150).map(function (a) { return a[2]; }); sel = 0;
      if (raw && P.exprHits) r = P.exprHits(raw).concat(r);      /* a typed formula, BTCUSDT/ETHUSDT: its chart first (ratio.js; Omid Dabbaghchi Mokri) */
      list.innerHTML = r.length ? r.map(function (x, i) {
        var f = symInfo(x);
        var on = P.watchHas && P.watchHas(x), nm = P.pair(x);
        return '<div class="pm-ssr" role="presentation" data-r="' + x + '">' + (mine ? '<button type="button" class="pm-wg" data-g="' + x + '" title="' + esc(T('dragRow')) + '" aria-label="' + esc(T('dragRow') + ' · ' + nm) + '">' + P._wlh.grip() + '</button>' : '') +
          '<button type="button" role="option" class="pm-ssi' + (i === 0 ? ' on' : '') + '" data-s="' + x + '"><img src="' + esc(P.logo(x)) + '" alt="" width="24" height="24" loading="lazy">' +
          '<span class="pm-ssm"><b dir="ltr">' + esc(P.pair(x)) + '</b><small>' + esc(f.d) + '</small></span>' +
          '<span class="pm-sst"><i>' + esc(f.ty) + '</i><small dir="ltr">' + esc(f.ex) + '</small></span>' +
          '<span class="pm-ssp">' + pxCell(x) + '</span></button>' +
          (P.watchHas ? '<button type="button" class="pm-star' + (on ? ' on' : '') + (mine ? ' pm-ssx' : '') + '" data-w="' + x + '"' + starSay(on, nm) + '>' + ic(mine ? 'x' : 'star') + '</button>' : '') + '</div>';
      }).join('') : '<p class="pm-empty">' + esc(mine ? T('ssWlEmpty') : M ? T('noMatch') : T('loading')) + '</p>';
      if (mine) { var ad = h('<button type="button" class="pm-ssadd"></button>'); ad.innerHTML = ic('plus') + '<span>' + esc(T('ssWlAdd')) + '</span>'; ad.onclick = function () { inp.focus(); }; list.appendChild(ad); }
      $$('[data-w]', list).forEach(function (b) { b.onclick = function () { starPress(b, mine); }; });
      if (mine) $$('.pm-ssr', list).forEach(function (r) {
        r.onpointerdown = function (e) { P._wlh.press(e, r, list, { items: '.pm-ssr', sc: list.closest('.pm-mbody') || list, done: orderDone }); };
        /* the same with the keyboard: arrow up and down on the handle */
        $('.pm-wg', r).onkeydown = function (e) {
          var up = e.key === 'ArrowUp', o = up ? r.previousElementSibling : e.key === 'ArrowDown' ? r.nextElementSibling : null; if (!o || !o.classList.contains('pm-ssr')) return;
          e.preventDefault(); if (up) list.insertBefore(r, o); else list.insertBefore(o, r); this.focus(); orderDone();
        };
      });
      note.textContent = cat === 'crypto' ? (sub === 'loc' ? T('locNote', { c: Q }) : sub === 'irt' ? T('irtNote') : sub === 'bs' ? T('bsNote') : /^(btc|eth|bnb)$/.test(sub) ? T('sk_xqNote') : '') :
        cat === 'fxc' ? (sub === 'fx' ? T('irNote') : sub === 'forex' ? T('fx2Note') : '') : cat === 'idx' ? (sub === 'dom' ? T('domNote') : sub === 'gm' ? T('gmNote') : '') :
        cat === 'gold' && IRC ? T('irNote') : cat === 'fut' ? T('perpNote') + ' ' + T('futNote') : cat === 'watch' ? T('ssWlNote') : '';
      $$('[data-s]', list).forEach(function (b) { b.onclick = function () { closeModal(); pick(b.getAttribute('data-s')); }; });
      /* the rows in view get their prices live while the search is open (keep.js), then the demand is dropped */
      if (P.want) { if (P.rowsOn) P.rowsOn(list, r, 'ss'); else P.want('ss', r.slice(0, 40)); }
    }
    function starSay(on, nm) { var t = T(on ? 'ssWlDel' : 'ssWlPut'); return ' aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(t) + '" aria-label="' + esc(t + ' · ' + nm) + '"'; }
    function orderDone() { P.watchOrder($$('.pm-ssr', list).map(function (x) { return x.getAttribute('data-r'); })); }
    /* one press puts the market into «My watchlist» or takes it out; the window stays open and the chart stays as it is */
    function starPress(b, mine) {
      var x = b.getAttribute('data-w'), i = $$('[data-w]', list).indexOf(b), on = P.watchToggle(x), t = T(on ? 'ssWlDel' : 'ssWlPut');
      if (mine) { draw(); var nx = $$('[data-w]', list); if (nx.length) nx[Math.min(i, nx.length - 1)].focus({ preventScroll: true }); else inp.focus(); return; }
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.title = t; b.setAttribute('aria-label', t + ' · ' + P.pair(x));
      if (on) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    }
    function pxCell(x) { var tk = P.tickers.d[x]; return tk ? '<span class="pm-num">' + P.fmt(tk.c, P.precFor(x, tk.c)) + '</span><span class="pm-num ' + (tk.chg >= 0 ? 'up' : 'dn') + '">' + (tk.chg >= 0 ? '+' : '') + (tk.chg || 0).toFixed(2) + '%</span>' + (pxOld(tk)) : '<span class="pm-num pm-old">—</span>'; }
    /* a price that is not of the last quarter of an hour says how old it is (Omid Dabbaghchi Mokri) */
    function pxOld(tk) { var a = P.pxAge ? P.pxAge(tk) || P.pxFrom(tk) : ''; return a ? '<small class="pm-old" dir="auto" title="' + esc(P.pxWhen(tk)) + '">' + esc(a) + '</small>' : ''; }
    var offTk = P.tickers.on(function (x) {
      if (!box.isConnected) { if (offTk) offTk(); if (P.want) P.want('ss', []); return; }
      var row = list.querySelector('[data-s="' + x + '"] .pm-ssp'); if (row) row.innerHTML = pxCell(x);
    });
    inp.oninput = draw;
    inp.onkeydown = function (e) {
      var it = $$('[data-s]', list); if (!it.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); it[sel].classList.remove('on'); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length; it[sel].classList.add('on'); it[sel].scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') { e.preventDefault(); closeModal(); pick(it[sel].getAttribute('data-s')); }
    };
    modal(pick === applySym ? T('symbol') : T('addSym'), box, { wide: true });
    /* the lists again when a better one is in (P.onLists), with what was typed and the open tab kept */
    function lists() { return (P.markets ? P.markets() : P.universe().then(function (u) { return { usdt: u, irt: [], ir: [] }; })).then(function (m) { M = m; prune(); paintSubs(); draw(); }); }
    var offLists = P.onLists(function () { if (!box.isConnected) return offLists(); if (P._wlh && P._wlh.dragging()) return; lists(); });
    lists(); draw();
    setTimeout(function () { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 40);
  }

  /* ---- indicators dialog */
  /* ---- Entekhab Script: write an indicator in a Pine-like language; it is interpreted, never evaluated as page code (script.js) */
  /* a visitor's script goes on the active chart (or is refreshed where it already is); strategies go to the Strategy Tester */
  function applyScript(id) {
    var a = active(), used = false;
    if (P.script.isStrat && P.script.isStrat(id)) {
      if (I.DEF[id] && !a.cfg.inds.some(function (x) { return x.id === id; })) addInd(a, id);
      cells.forEach(function (c) { if (c.cfg.inds.some(function (x) { return x.id === id; })) { c.cfg.inds.forEach(function (x) { if (x.id === id) x.p = I.params(id, x.p); }); c.indSig = ''; c.indsChanged(); } });
      if (P.stester) { if (a.cfg.strat && a.cfg.strat.id === id) P.stester.run(a); else P.stester.add(a, id); }
      return 'strat';
    }
    /* it is refreshed wherever it stands, and goes on the active chart when it is not there yet: in a layout of several charts each has its own (Omid Dabbaghchi Mokri) */
    used = a.cfg.inds.some(function (x) { return x.id === id; });
    cells.forEach(function (c) { c.cfg.inds.forEach(function (x) { if (x.id === id) x.p = I.params(id, x.p); }); if (c.cfg.inds.some(function (x) { return x.id === id; })) { c.indSig = ''; c.indsChanged(); } });
    if (!used) addInd(a, id);
    return used ? 'upd' : 'add';
  }
  function dropScript(id) {
    cells.forEach(function (c) { var k = c.cfg.inds.length; c.cfg.inds = c.cfg.inds.filter(function (x) { return x.id !== id; }); if (c.cfg.inds.length !== k) c.indsChanged(); if (c.cfg.strat && c.cfg.strat.id === id && P.stester) P.stester.remove(c); });
    P.script.remove(id); save();
  }
  /* the visitor's scripts changed elsewhere (another tab, another computer through the account): what is gone leaves the
     charts, the rest is drawn again (Omid Dabbaghchi Mokri) */
  function scriptsChanged() {
    cells.forEach(function (c) {
      var k = c.cfg.inds.length; c.cfg.inds = c.cfg.inds.filter(function (x) { return !/^us_/.test(x.id) || I.DEF[x.id]; });
      if (c.cfg.strat && /^us_/.test(c.cfg.strat.id) && !(P.script.isStrat && P.script.isStrat(c.cfg.strat.id)) && P.stester) P.stester.remove(c);
      if (c.cfg.inds.length !== k) c.indsChanged(); else if (c.cfg.inds.some(function (x) { return /^us_/.test(x.id); })) { c.renderInds(true); c.legend(); }
    });
  }
  function scriptEditor(id) {
    if (!P.script) return;
    if (P.pedit) { P.pedit.open(id); return; }
    var cur = id ? P.script.list().filter(function (x) { return x.id === id; })[0] : null, a = active();
    var f = h('<form class="pm-sc"><div class="pm-row"><input class="pm-in" name="n" maxlength="60"><select class="pm-in pm-scex"></select></div>' +
      '<textarea class="pm-in pm-sct" name="s" dir="ltr" spellcheck="false" autocapitalize="off" autocomplete="off" maxlength="20000"></textarea><p class="pm-scerr" dir="ltr"></p>' +
      '<div class="pm-row"><button class="pm-btn pri" type="submit"></button><button class="pm-btn" type="button" data-chk></button>' + (cur ? '<button class="pm-btn pm-del" type="button" data-del></button>' : '') + '<button class="pm-btn" type="button" data-x></button></div>' +
      '<details class="pm-scref"><summary></summary><p dir="ltr"></p></details></form>');
    var nm = $('[name=n]', f), ta = $('[name=s]', f), er = $('.pm-scerr', f), ex = $('.pm-scex', f);
    nm.placeholder = T('scriptName'); nm.value = cur ? cur.name : ''; ta.value = cur ? cur.src : P.script.EXAMPLES[0][1];
    ex.appendChild(new Option(T('scriptExamples'), '')); P.script.EXAMPLES.forEach(function (e, i) { ex.appendChild(new Option(e[0], String(i))); });
    ex.onchange = function () { if (ex.value !== '') { ta.value = P.script.EXAMPLES[+ex.value][1]; if (!nm.value) nm.value = P.script.EXAMPLES[+ex.value][0]; ex.value = ''; er.textContent = ''; } };
    $('[type=submit]', f).textContent = T('scriptSave'); $('[data-chk]', f).textContent = T('scriptCheck'); $('[data-x]', f).textContent = T('cancel'); if (cur) $('[data-del]', f).textContent = T('remove');
    $('summary', f).textContent = T('scriptRef');
    $('.pm-scref p', f).textContent = 'open high low close volume hl2 hlc3 ohlc4 time bar_index · x[n] · + - * / % < > <= >= == != and or not  c ? a : b\n' +
      'input(def, "title")  indicator("name", overlay=true)  plot(x, "title", color=#f7931a, style=plot.style_columns)  hline(v)  plotshape(cond, "t", location=location.belowbar, text="B")\n' +
      'ta.sma ema rma wma hma vwma stdev dev highest lowest sum cum change mom roc rsi atr tr stoch cci linreg percentrank correlation crossover crossunder cross rising falling barssince valuewhen · nz fixnan · math.abs sqrt log log10 exp pow round floor ceil sign max min avg';
    function show(r) { er.className = 'pm-scerr ' + (r.ok ? 'ok' : 'bad'); er.textContent = r.ok ? T('scriptOk', { n: r.meta.plots.length + r.meta.shapes.length }) : T('scriptLine', { n: r.line }) + ': ' + r.err; }
    $('[data-chk]', f).onclick = function () { show(P.script.check(ta.value)); };
    $('[data-x]', f).onclick = closeModal;
    if (cur) $('[data-del]', f).onclick = function () { confirmBox(T('remove'), cur.name || T('scriptEd'), function () { cells.forEach(function (c) { var k = c.cfg.inds.length; c.cfg.inds = c.cfg.inds.filter(function (x) { return x.id !== cur.id; }); if (c.cfg.inds.length !== k) c.indsChanged(); }); P.script.remove(cur.id); save(); }); };
    ta.addEventListener('keydown', function (e) { if (e.key === 'Tab') { e.preventDefault(); var st0 = ta.selectionStart; ta.value = ta.value.slice(0, st0) + '    ' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = st0 + 4; } e.stopPropagation(); });
    f.onsubmit = function (e) {
      e.preventDefault(); var r = P.script.save(cur ? cur.id : null, nm.value.trim() || (P.script.check(ta.value).meta || {}).title || 'Script', ta.value);
      if (!r.ok) { show(r); return; }
      closeModal();
      var used = false; cells.forEach(function (c) { c.cfg.inds.forEach(function (x) { if (x.id === r.id) { x.p = I.params(r.id, x.p); used = true; } }); if (c.cfg.inds.some(function (x) { return x.id === r.id; })) { c.indSig = ''; c.indsChanged(); } });
      if (!used) addInd(a, r.id); else toast(T('scriptSaved'));
    };
    modal(T('scriptEd'), f, { wide: true, nofocus: true });
  }
  var CKTV = [['ksc', 'DRuCJ6Bk-Kurdistani-Style-Cycle'], ['kspiral', 'tECCygHQ-Kurdistani-Bitcoin-Spiral-Historical-Logarithmic-Visualization'], ['kmacro', 'IUgkPeGI-Kurdistani-Macro-Regime']];
  /* the full names TradingView lists these under, so «Relative Strength Index» finds RSI first (Omid Dabbaghchi Mokri) */
  var IND_FULL = { sma: 'Simple Moving Average', ema: 'Exponential Moving Average', wma: 'Weighted Moving Average', vwma: 'Volume Weighted Moving Average',
    dema: 'Double EMA', tema: 'Triple EMA', smma: 'Smoothed Moving Average', lsma: 'Least Squares Moving Average', alma: 'Arnaud Legoux Moving Average',
    hma: 'Hull Moving Average', vwap: 'Volume Weighted Average Price', rsi: 'Relative Strength Index', macd: 'Moving Average Convergence Divergence',
    atr: 'Average True Range', adx: 'Average Directional Index', cci: 'Commodity Channel Index', obv: 'On Balance Volume', ppo: 'Price Oscillator',
    trix: 'Triple Exponential Average', kst: 'Know Sure Thing', mom: 'Momentum', zz: 'Zig Zag', macross: 'Moving Average Cross' };
  function indDialog(start) {
    var IIX = {}, CKS = {}; (I.ORDER_CK || []).concat(I.ORDER_OURS || []).forEach(function (id) { CKS[id] = 1; });
    function indIx(id) {                          /* every name the indicator has, in every language, its short name, its id and its author */
      if (IIX[id]) return IIX[id];
      var D = I.DEF[id] || {}, k = LAYERS[id] ? 'ly_' : 'in_', nm = ['en', 'fa', 'ckb', 'ar'].map(function (l) { return P.tr(l, k + id); });
      nm.push(T(k + id), id.replace(/_/g, ' '), typeof D.short === 'string' ? D.short : '', typeof D.name === 'string' ? D.name : '');
      if (CKS[id]) nm.push('Coin_Kurd', 'Kurdistani');
      if (IND_FULL[id]) nm.push(IND_FULL[id]);
      if (D.aka) nm = nm.concat(D.aka);         /* the same name in Persian and Kurdish letters (ours.js) */
      return (IIX[id] = fsIndex(nm, [T('ind_' + id), P.tr('en', 'ind_' + id)]));
    }
    var a = active(), box = h('<div class="pm-id"><div class="pm-idhead"><input class="pm-in" type="search" autocomplete="off"><div class="pm-idm" role="tablist"></div><div class="pm-idt"></div><div class="pm-idt pm-idt2"></div></div><div class="pm-idl"></div><h4 class="pm-h4"></h4><div class="pm-ida"></div><div class="pm-tplrow"></div></div>');
    var inp = $('input', box), mains = $('.pm-idm', box), tabs = $('.pm-idt', box), subs = $('.pm-idt2', box), list = $('.pm-idl', box), act = $('.pm-ida', box), main = start === 'strat' ? 'strat' : 'ind', tab = I.OURS ? 'ours' : 'over', sub = 'all';
    inp.placeholder = T('searchInd'); $('.pm-h4', box).textContent = T('activeInds');
    /* TradingView's five kinds; the indicators have their own shelf of groups below */
    [['ind', 'indicators'], ['strat', 'mt_strat'], ['prof', 'mt_prof'], ['pat', 'mt_pat'], ['smc', 'mt_smc'], ['opt', 'mt_opt'], ['mine', 'mt_mine']].forEach(function (p) { var b = h('<button type="button" role="tab" class="pm-mtab' + (p[0] === main ? ' on' : '') + '"></button>'); b.textContent = T(p[1]); b.onclick = function () { main = p[0]; $$('.pm-mtab', mains).forEach(function (x) { x.classList.toggle('on', x === b); }); tabs.style.display = main === 'ind' ? '' : 'none'; draw(); }; mains.appendChild(b); });
    [['ours', 'cat_ours'], ['over', 'cat_over'], ['pane', 'cat_pane'], ['com', 'cat_com'], ['ck', 'cat_ck'], ['ek', 'cat_ek']].forEach(function (p) { if (p[0] === 'ours' && !I.OURS) return; var b = h('<button type="button" class="pm-chip' + (p[0] === tab ? ' on' : '') + (p[0] === 'ours' ? ' pm-ours' : '') + '"></button>'); b.textContent = T(p[1]); b.onclick = function () { tab = p[0]; $$('.pm-chip', tabs).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; tabs.appendChild(b); });
    if (main !== 'ind') tabs.style.display = 'none';
    /* TradingView's dialog: the search on top, the kinds and their groups down the left side, the list on the right;
       on a phone the same parts stay in rows (Omid Dabbaghchi Mokri) */
    (function () {
      var side = h('<nav class="pm-idside"></nav>'), rt = h('<div class="pm-idr"></div>'), bd = h('<div class="pm-idb"></div>');
      side.appendChild(mains); side.appendChild(tabs);
      [subs, list, $('.pm-h4', box), act, $('.pm-tplrow', box)].forEach(function (e) { if (e) rt.appendChild(e); });
      bd.appendChild(side); bd.appendChild(rt); box.appendChild(bd); box.classList.add('pm-idtv');
    })();
    var MYST = P.script && P.script.strats ? P.script.strats() : [], SIDS = Object.keys(P.btStrats || {}).filter(function (k) { return !P.btStrats[k].btc || a.cfg.sym === 'BTC'; }).concat(MYST);
    function draw() {
      var mb0 = box.closest && box.closest('.pm-mbody'); if (mb0) mb0.scrollTop = 0;   /* a new search or group starts at the top of its list, as on TradingView */
      var q = inp.value.trim().toLowerCase(), all = I.ORDER_OVER.concat(I.ORDER_PANE, I.ORDER_COM, I.ORDER_CK, I.ORDER_PROF, I.ORDER_PAT, I.ORDER_SMC, Object.keys(LAYERS), I.ORDER_OURS || []);
      var mine = P.script ? P.script.list().map(function (x) { return x.id; }).filter(function (id) { return MYST.indexOf(id) < 0; }) : []; all = all.concat(mine);
      var ids = q ? all : main === 'opt' ? [] : main === 'smc' ? I.ORDER_SMC : main === 'mine' ? mine : main === 'prof' ? I.ORDER_PROF : main === 'pat' ? I.ORDER_PAT : main === 'strat' ? [] : tab === 'over' ? I.ORDER_OVER.concat(Object.keys(LAYERS).filter(function (k) { return !LAYERS[k].src; })) : tab === 'pane' ? I.ORDER_PANE : tab === 'com' ? I.ORDER_COM : tab === 'ck' ? I.ORDER_CK : tab === 'ours' ? (I.ORDER_OURS || []) : Object.keys(LAYERS);
      if (q) { var SC = {}; ids = ids.filter(function (id) { var v = fsScore(q, indIx(id)); if (v) SC[id] = v; return v > 0; }); ids = ids.map(function (id, i) { return [id, i]; }).sort(function (A, B) { return SC[B[0]] - SC[A[0]] || A[1] - B[1]; }).map(function (A) { return A[0]; }); }
      /* the community list (ind2.js) is long: a row of styles under its tab, each with how many it holds */
      var showSub = !q && main === 'ind' && tab === 'com' && !!I.COMCATS; subs.style.display = showSub ? '' : 'none';
      if (showSub) {
        var cnt = { all: ids.length }; ids.forEach(function (id) { var c = I.COMCAT[id]; if (c) cnt[c] = (cnt[c] || 0) + 1; });
        subs.innerHTML = ['all'].concat(I.COMCATS).filter(function (c) { return cnt[c]; }).map(function (c) { return '<button type="button" class="pm-chip' + (c === sub ? ' on' : '') + '" data-sub="' + c + '">' + esc(T('ccat_' + c)) + ' <small>' + cnt[c] + '</small></button>'; }).join('');
        $$('[data-sub]', subs).forEach(function (b) { b.onclick = function () { sub = b.getAttribute('data-sub'); draw(); list.scrollTop = 0; }; });
        if (sub !== 'all') ids = ids.filter(function (id) { return I.COMCAT[id] === sub; });
      }
      /* browsing: on the price first, then the oscillators (their own pane), each under its own heading whenever a list holds both */
      var isOsc = function (id) { var D = I.DEF[id]; return !!(D && D.pane); }, ovr = ids.filter(function (id) { return !isOsc(id); }), osc = ids.filter(isOsc);
      var split = !q && main === 'ind' && ovr.length && osc.length; if (split) ids = ovr.concat(osc);   /* a search is one list, best match first, as on TradingView */
      var sids = main === 'mine' && !q ? MYST : (q || main === 'strat') ? SIDS.filter(function (id) { return !q || fsScore(q, fsIndex(['en', 'fa', 'ckb', 'ar'].map(function (l) { return P.tr(l, 'sg_' + id); }).concat([T('sg_' + id), id]))) > 0; }) : [];
      list.innerHTML = ids.map(function (id, j) { return (split && (j === 0 || j === ovr.length) ? '<h5 class="pm-idh">' + esc(T(j ? 'cat_pane' : 'cat_over')) + ' <small>' + (j ? osc.length : ovr.length) + '</small></h5>' : '') + '<button type="button" class="pm-idi' + (I.DEF[id] && I.DEF[id].user ? ' pm-usr' : '') + '" data-id="' + id + '"><b>' + esc(LAYERS[id] ? T('ly_' + id) : T('in_' + id)) + '</b><small>' + esc(T('ind_' + id)) + '</small>' + ic('plus') + '</button>'; }).join('') +
        sids.map(function (id) { return '<button type="button" class="pm-idi" data-st="' + id + '"><b>' + esc(T('sg_' + id)) + '</b><small>' + esc(T('stratRun')) + '</small>' + ic('bt') + '</button>'; }).join('');
      if (main === 'opt' && !q) {
        var on = h('<p class="pm-p pm-mute"></p>'); on.textContent = T('optChainNote'); list.appendChild(on);
        ['BTC', 'ETH'].forEach(function (cc) { var ob = h('<button type="button" class="pm-idi"><b></b><small></small>' + ic('layers') + '</button>'); $('b', ob).textContent = T('optChain', { c: cc }); $('small', ob).textContent = 'Deribit'; ob.onclick = function () { closeModal(); if (P.options) P.options(cc); }; list.appendChild(ob); });
      }
      if (main === 'mine' && !q) {
        var nb = h('<button type="button" class="pm-btn pri pm-newsc"></button>'); nb.textContent = '+ ' + T('scriptNew'); nb.onclick = function () { closeModal(); scriptEditor(null); }; list.insertBefore(nb, list.firstChild);
        var mn = h('<p class="pm-p pm-mute"></p>'); mn.textContent = T('scriptNote'); list.insertBefore(mn, list.firstChild);
      }
      $$('.pm-usr', list).forEach(function (b) { var e = h('<span class="pm-ib pm-sced" role="button" title="' + esc(T('scriptEdit')) + '">' + ic('edit') + '</span>'); e.onclick = function (ev) { ev.stopPropagation(); closeModal(); scriptEditor(b.getAttribute('data-id')); }; b.appendChild(e); });
      if (main === 'strat' && !q) { var sn = h('<p class="pm-p pm-mute"></p>'); sn.textContent = T('stratNote'); list.insertBefore(sn, list.firstChild); }
      if (main === 'prof' && !q) { var pn = h('<p class="pm-p pm-mute"></p>'); pn.textContent = T('profNote'); list.appendChild(pn); }
      $$('[data-st]', list).forEach(function (b) { b.onclick = function () { closeModal(); if (P.stester) P.stester.add(a, b.getAttribute('data-st')); else if (P.bt) P.bt.tester(a, { id: b.getAttribute('data-st') }); }; });
      $$('[data-id]', list).forEach(function (b) { b.onclick = function () { addInd(a, b.getAttribute('data-id')); drawAct(); }; });
      if (main === 'ind' && tab === 'ck' && !q) { var nt = h('<p class="pm-p pm-mute"></p>'); nt.textContent = T('ckNote'); list.insertBefore(nt, list.firstChild); }
      if (main === 'ind' && tab === 'ours' && !q && I.OURS) {
        var os = I.OURS.state(), no = h('<p class="pm-p pm-mute"></p>'); no.textContent = T('oursNote'); list.insertBefore(no, list.firstChild);
        if (!(I.ORDER_OURS || []).length) { var nw = h('<p class="pm-p pm-mute"></p>'); nw.textContent = T(os === 'fail' ? 'oursFail' : 'oursWait'); list.appendChild(nw); if (os === 'fail') I.OURS.reload(); else setTimeout(function () { if (box.isConnected && tab === 'ours' && (I.ORDER_OURS || []).length) draw(); }, 2500); }
      }
    }
    function drawAct() {
      act.innerHTML = a.cfg.inds.length ? a.cfg.inds.map(function (x) { var nm = indName(x); return '<div class="pm-ia' + (x.off ? ' off' : '') + '" data-u="' + esc(x.u) + '"><span>' + esc(nm) + '</span>' +
        '<button type="button" class="pm-ib" data-a="eye" title="' + esc(T(x.off ? 'show' : 'hide')) + '" aria-label="' + esc(T(x.off ? 'show' : 'hide') + ' · ' + nm) + '">' + ic(x.off ? 'eyeoff' : 'eye') + '</button>' +
        (I.DEF[x.id] ? '<button type="button" class="pm-ib" data-a="set" title="' + esc(T('settings')) + '" aria-label="' + esc(T('settings') + ' · ' + nm) + '">' + ic('gear') + '</button>' : '') +
        '<button type="button" class="pm-ib" data-a="del" title="' + esc(T('remove')) + '" aria-label="' + esc(T('remove') + ' · ' + nm) + '">' + ic('trash') + '</button></div>'; }).join('') : '<p class="pm-empty">' + esc(T('noInds')) + '</p>';
      $$('.pm-ia', act).forEach(function (r) {
        var u = r.getAttribute('data-u'), x = a.cfg.inds.filter(function (z) { return z.u === u; })[0];
        $$('button', r).forEach(function (b) { b.onclick = function () {
          var k = b.getAttribute('data-a');
          if (k === 'del') { a.cfg.inds = a.cfg.inds.filter(function (z) { return z.u !== u; }); a.indsChanged(); drawAct(); }
          else if (k === 'eye') { x.off = !x.off; a.indsChanged(); drawAct(); }
          else { closeModal(); indSettings(a, x); }
        }; });
      });
    }
    inp.oninput = draw; draw(); drawAct();
    modal(T('indicators'), box, { wide: true });
  }
  function addInd(cell, id) {
    if (LAYERS[id] && cell.cfg.inds.some(function (x) { return x.id === id; })) return;
    var x = { id: id, p: I.DEF[id] ? I.params(id, {}) : {}, u: P.uid() }, SD = S.get('ek_inddef', {});
    if (SD && SD[id] && I.DEF[id]) { x.p = I.params(id, SD[id].p || {}); var sst = saneSt(id, SD[id].st); if (sst) x.st = sst; }
    if (id === 'ema' && cell.cfg.inds.some(function (z) { return z.id === 'ema' && z.p.len === 50; })) x.p.len = 200;
    cell.cfg.inds.push(x); cell.indsChanged(); toast(T('added', { n: indName(x) }));
  }
  /* An indicator's settings: Inputs, Style and Visibility, as TradingView's dialog */
  function indSettings(cell, x, tab) {
    var D = I.DEF[x.id]; if (!D) return;
    /* «our» indicators open the script's own settings (its Inputs and its outputs), from every gear: legend, indicators list, phone menu */
    if ((D.ours || D.pub) && P.Pine && P.Pine.settings && cell.series && cell.series[x.u] && cell.series[x.u].pine) { P.Pine.settings(cell, x, cell.series[x.u]); return; }
    /* TradingView's built-ins keep their source among their inputs, as TradingView does */
    if (D.tvb && x.st && x.st.src && 'src' in D.p) { var si = SRCS.indexOf(x.st.src); x.p = I.params(x.id, Object.assign({}, x.p, { src: si < 0 ? 0 : si })); delete x.st.src; if (!Object.keys(x.st).length) delete x.st; cell.indsChanged(); }
    /* TradingView's dialog: Inputs, Style and Visibility. Every change shows on the chart at once; Cancel (or ×) puts
       back what was there when it opened, Ok keeps it, Defaults resets it or saves it as the default for new ones */
    var orig = JSON.stringify({ p: x.p, st: x.st || null }), done = false;
    var wrap = h('<form class="pm-itabs"><div class="pm-itb" role="tablist"><button type="button" role="tab" data-tab="in"></button><button type="button" role="tab" data-tab="st"></button><button type="button" role="tab" data-tab="vis"></button></div>' +
      '<div class="pm-itp" data-pane="in"></div><div class="pm-itp" data-pane="st"></div><div class="pm-itp" data-pane="vis"></div>' +
      '<div class="pm-cs2f"><button type="button" class="pm-btn pm-cs2tpl" data-tpl></button><span class="pm-cs2sp"></span><button class="pm-btn" type="button" data-x></button><button class="pm-btn pri" type="submit"></button></div></form>');
    $('[data-tab=in]', wrap).textContent = T('is_inputs'); $('[data-tab=st]', wrap).textContent = T('is_style'); $('[data-tab=vis]', wrap).textContent = T('is_vis');
    var pIn = $('[data-pane=in]', wrap), pSt = $('[data-pane=st]', wrap), pVis = $('[data-pane=vis]', wrap), fin;
    function drawStyle() { var y = pSt.scrollTop; pSt.textContent = ''; pSt.appendChild(styleForm(cell, x, D)); pSt.scrollTop = y; }
    function drawIn() { fin = D.tv ? tvInputs(cell, x, D, drawStyle) : D.ui ? typedSettings(cell, x, D) : plainInputs(cell, x, D); pIn.textContent = ''; pIn.appendChild(fin); }
    drawIn(); drawStyle(); pVis.appendChild(visForm(cell, x));
    function show(t) { $$('[data-tab]', wrap).forEach(function (b) { var on = b.getAttribute('data-tab') === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }); $$('[data-pane]', wrap).forEach(function (pn) { pn.hidden = pn.getAttribute('data-pane') !== t; }); }
    $$('[data-tab]', wrap).forEach(function (b) { b.onclick = function () { show(b.getAttribute('data-tab')); }; });
    show(tab || (fin._empty ? 'st' : 'in'));
    var tplB = $('[data-tpl]', wrap); tplB.innerHTML = '<span></span>' + ic('chev', 'sm'); $('span', tplB).textContent = T('is_def');
    tplB.onclick = function (e) {
      e.stopPropagation(); var cur = $('[data-tab].on', wrap), t = cur ? cur.getAttribute('data-tab') : 'in';
      menu(tplB, [{ label: T('is_reset'), act: function () { x.p = I.params(x.id, {}); delete x.st; cell.indsChanged(); drawIn(); drawStyle(); pVis.textContent = ''; pVis.appendChild(visForm(cell, x)); show(t); } },
        { label: T('is_saveDef'), act: function () { var M = S.get('ek_inddef', {}); if (!M || typeof M !== 'object') M = {}; M[x.id] = { p: x.p, st: x.st || null }; S.set('ek_inddef', M); toast(T('is_savedDef')); } }]);
    };
    $('[data-x]', wrap).textContent = T('cancel'); $('[type=submit]', wrap).textContent = T('ok');
    function cancel() { if (done) return; done = true; if (JSON.stringify({ p: x.p, st: x.st || null }) !== orig) { var o = JSON.parse(orig); x.p = o.p; if (o.st) x.st = o.st; else delete x.st; cell.indsChanged(); } }
    $('[data-x]', wrap).onclick = function () { cancel(); closeModal(); };
    wrap.onsubmit = function (e) { e.preventDefault(); var a = d.activeElement; if (a && a.blur) a.blur(); done = true; closeModal(); };
    var m = modal(T('in_' + x.id), wrap, { wide: 1, nofocus: true, onclose: cancel }); if (m) { m.classList.add('pm-mside'); floatBox(m); }
  }
  /* the Inputs tab of a TradingView built-in: its own inputs, groups, lists and sources, under TradingView's names */
  var TVSRC = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'];
  /* the titles TradingView gives each plot of its built-ins, as its Style tab lists them */
  var TVPN = { 'rsi.v': 'RSI', 'rsi.ma': 'RSI-based MA', bu: 'Upper Bollinger Band', bl: 'Lower Bollinger Band', 'macd.hist': 'Histogram', 'macd.macd': 'MACD', 'macd.signal': 'Signal',
    'stoch.k': '%K', 'stoch.d': '%D', 'srsi.k': 'K', 'srsi.d': 'D', 'bb.mid': 'Basis', 'bb.up': 'Upper', 'bb.lo': 'Lower', 'sma.v': 'MA', 'ema.v': 'EMA', 'sma.ma': 'Smoothing Line', 'ema.ma': 'Smoothing Line',
    'atr.v': 'ATR', 'cci.v': 'CCI', 'cci.ma': 'Smoothing Line', 'mfi.v': 'MF', 'willr.v': '%R', 'adx.adx': 'ADX', 'adx.pdi': '+DI', 'adx.mdi': '-DI', 'obv.v': 'OnBalanceVolume', 'obv.ma': 'OBV-based MA',
    'roc.v': 'ROC', 'mom.v': 'Mom', 'rsi.dbu': 'Regular Bullish', 'rsi.dbe': 'Regular Bearish',
    'wma.v': 'WMA', 'hma.v': 'HMA', 'dema.v': 'DEMA', 'tema.v': 'TEMA', 'vwma.v': 'VWMA', 'smma.v': 'SMMA', 'alma.v': 'ALMA', 'lsma.v': 'LSMA', 'mgd.v': 'McGinley Dynamic',
    'macross.fast': 'Short MA', 'macross.slow': 'Long MA', 'macross.x': 'Cross', 'ribbon.m1': 'MA №1', 'ribbon.m2': 'MA №2', 'ribbon.m3': 'MA №3', 'ribbon.m4': 'MA №4',
    'env.mid': 'Basis', 'env.up': 'Upper', 'env.lo': 'Lower', 'dc.mid': 'Basis', 'dc.up': 'Upper', 'dc.lo': 'Lower', 'kc.up': 'Upper', 'kc.mid': 'Basis', 'kc.lo': 'Lower',
    'ichi.conv': 'Conversion Line', 'ichi.base': 'Base Line', 'ichi.lag': 'Lagging Span', 'ichi.spanA': 'Leading Span A', 'ichi.spanB': 'Leading Span B', 'psar.sar': 'ParabolicSAR',
    'zz.v': 'Zig Zag', 'piv.p': 'P', 'piv.r1': 'R1', 'piv.s1': 'S1', 'piv.r2': 'R2', 'piv.s2': 'S2', 'piv.r3': 'R3', 'piv.s3': 'S3', 'piv.r4': 'R4', 'piv.s4': 'S4', 'piv.r5': 'R5', 'piv.s5': 'S5', 'vol.vol': 'Volume', 'vol.ma': 'Volume MA', 'st.up': 'Up Trend', 'st.dn': 'Down Trend', 'st.mb': 'Body Middle', 'bbpow.v': 'BBPower', 'adr.v': 'ADR', 'sd.v': 'StDev', 'vwap.v': 'VWAP', 'vwap.u1': 'Upper Band #1', 'vwap.l1': 'Lower Band #1', 'vwap.u2': 'Upper Band #2', 'vwap.l2': 'Lower Band #2', 'vwap.u3': 'Upper Band #3', 'vwap.l3': 'Lower Band #3',
    'alli.jaw': 'Jaw', 'alli.teeth': 'Teeth', 'alli.lips': 'Lips', 'fract.up': 'Up fractals', 'fract.dn': 'Down fractals', 'ao.v': 'AO', 'ac.v': 'AC', 'uo.v': 'UO', 'ppo.v': 'OSC',
    'tsi.tsi': 'True Strength Index', 'tsi.signal': 'Signal', 'trix.v': 'TRIX', 'cmo.v': 'Chande MO', 'crsi.v': 'CRSI', 'fisher.fish': 'Fisher', 'fisher.trig': 'Trigger', 'rvgi.rvi': 'RVGI', 'rvgi.sig': 'Signal',
    'kst.kst': 'KST', 'kst.signal': 'Signal', 'copp.v': 'Coppock Curve', 'dpo.v': 'Detrended Price Oscillator', 'aroon.up': 'Aroon Up', 'aroon.dn': 'Aroon Down', 'vortex.vip': 'VI +', 'vortex.vim': 'VI -',
    'chop.v': 'CHOP', 'mass.v': 'Mass Index', 'bop.v': 'BOP', 'bbp.v': 'Bollinger Bands %B', 'bbw.v': 'Bollinger BandWidth', 'bbw.hx': 'Highest Expansion', 'bbw.lc': 'Lowest Contraction', 'hv.v': 'HV',
    'rvi.v': 'RVI', 'rvi.ma': 'RVI-based MA', 'cmf.v': 'MF', 'adl.v': 'Accumulation/Distribution', 'chosc.v': 'Chaikin Oscillator', 'efi.v': 'Elder Force Index', 'eom.v': 'EOM', 'pvt.v': 'PVT', 'vo.v': 'Volume Osc' };
  function tvVal(D, k, v) { var u = null; D.tv.forEach(function (q) { if (q[0] === k) u = q; }); if (!u || v == null) return v; return u[1] === 'src' ? TVSRC[v] || 'close' : u[1] === 's' ? u[3][v] : u[1] === 'b' ? (v ? 'on' : 'off') : v; }
  function TL(s) { var k = 'tv_' + String(s).replace(/[^a-z0-9%+]+/gi, '_'), r = T(k); return r === k ? s : r; }
  function tvInputs(cell, x, D, after) {
    var f = h('<div class="pm-dset pm-iset pm-tvin"></div>'), els = {};
    D.tv.forEach(function (u) {
      if (u[0] === 'g') { var g = h('<h4 class="pm-h4"></h4>'); g.textContent = TL(u[1]); f.appendChild(g); return; }
      var k = u[0], t = u[1], el;
      if (t === 'b') { el = h('<input type="checkbox">'); el.checked = !!x.p[k]; }
      else if (t === 's' || t === 'src') { el = h('<select class="pm-in"></select>'); (t === 'src' ? TVSRC : u[3]).forEach(function (o, j) { var op = new Option(o, String(j)); if (+x.p[k] === j) op.selected = true; el.appendChild(op); }); el.dir = 'ltr'; }
      else { el = h('<input class="pm-in" type="number" step="any" inputmode="decimal" dir="ltr">'); el.value = x.p[k]; var b = D.b && D.b[k]; if (b) { el.min = b[0]; el.max = b[1]; if (!b[2]) el.step = 1; } }
      el.name = k; els[k] = [el, t];
      var r = h('<label class="pm-drow"><span></span></label>'); $('span', r).textContent = TL(u[2]); r.appendChild(el); f.appendChild(r);
      el.addEventListener(t === 'n' ? 'input' : 'change', function () { read(); });
      if (t === 'n') el.addEventListener('change', function () { el.value = x.p[k]; });
    });
    function read() {
      var p = {}; Object.keys(els).forEach(function (k) { var e = els[k][0], t = els[k][1]; p[k] = t === 'b' ? (e.checked ? 1 : 0) : (t === 's' || t === 'src') ? +e.value : (e.value === '' ? x.p[k] : e.value); });
      var np = I.params(x.id, p); if (JSON.stringify(np) === JSON.stringify(x.p)) return; x.p = np; cell.indsChanged(); if (after) after();
    }
    return f;
  }
  /* the Visibility tab: the timeframes the indicator is drawn on, as in TradingView (seconds 1–59, minutes 1–59,
     hours 1–24, days 1–366, weeks 1–52, months 1–12) */
  var VIS = [['s', 59, 'is_vS'], ['m', 59, 'is_vM'], ['h', 24, 'is_vH'], ['d', 366, 'is_vD'], ['w', 52, 'is_vW'], ['M', 12, 'is_vMo']];
  function tfUnit(tf) { var m = /^(\d+)([smhdwM])$/.exec(tf || ''); return m ? [m[2], +m[1]] : null; }
  function visOn(x, tf) {
    var V = x.st && x.st.vis, u = tfUnit(tf); if (!V || !u) return true; var r = V[u[0]]; if (!r) return true;
    return !!r[0] && u[1] >= r[1] && u[1] <= r[2];
  }
  function visForm(cell, x) {
    var f = h('<div class="pm-dset pm-iset pm-visf"></div>');
    VIS.forEach(function (v) {
      var R = (x.st && x.st.vis && x.st.vis[v[0]]) || [1, 1, v[1]];
      var row = h('<div class="pm-drow pm-visr"><label class="pm-visc"><input type="checkbox"><span></span></label><input class="pm-in" type="number" min="1" step="1" dir="ltr"><span class="pm-vsl"></span><input class="pm-in" type="number" min="1" step="1" dir="ltr"></div>');
      var cb = $('input[type=checkbox]', row), ns = $$('input[type=number]', row); $('.pm-visc span', row).textContent = T(v[2]);
      cb.checked = !!R[0]; ns[0].value = R[1]; ns[1].value = R[2]; ns.forEach(function (n) { n.max = v[1]; n.disabled = !R[0]; });
      function put() {
        var a = Math.max(1, Math.min(v[1], Math.round(+ns[0].value) || 1)), b = Math.max(a, Math.min(v[1], Math.round(+ns[1].value) || v[1])), on = cb.checked ? 1 : 0;
        ns.forEach(function (n) { n.disabled = !on; });
        var S2 = Object.assign({}, x.st || {}), vis = Object.assign({}, S2.vis || {});
        if (on && a === 1 && b === v[1]) delete vis[v[0]]; else vis[v[0]] = [on, a, b];
        if (Object.keys(vis).length) S2.vis = vis; else delete S2.vis;
        x.st = saneSt(x.id, S2); if (!x.st) delete x.st; cell.indsChanged();
      }
      cb.onchange = put; ns.forEach(function (n) { n.onchange = function () { put(); var r2 = (x.st && x.st.vis && x.st.vis[v[0]]) || [1, 1, v[1]]; ns[0].value = r2[1]; ns[1].value = r2[2]; }; });
      f.appendChild(row);
    });
    return f;
  }
  /* a dialog that floats: dragged by its title bar anywhere inside the workspace, and it remembers where it was left */
  var FLOAT = { x: 0, y: 0 };
  function floatBox(m) {
    var box = $('.pm-mbox', m), head = $('.pm-mhead', m); if (!box || !head) return;
    function put(x, y) {
      box.style.transform = 'translate(0px,0px)';
      var host = m.getBoundingClientRect(), r = box.getBoundingClientRect();
      x = Math.max(host.left - r.left - r.width + 80, Math.min(host.right - r.left - 80, x));        /* 80px of the bar always stays reachable */
      y = Math.max(host.top - r.top, Math.min(host.bottom - r.top - 44, y));
      FLOAT.x = x; FLOAT.y = y; box.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    }
    put(FLOAT.x, FLOAT.y);
    head.addEventListener('pointerdown', function (e) {
      if (e.button || (e.target.closest && e.target.closest('button'))) return;
      var sx = e.clientX - FLOAT.x, sy = e.clientY - FLOAT.y;
      function mv(ev) { put(ev.clientX - sx, ev.clientY - sy); ev.preventDefault(); }
      function up() { d.removeEventListener('pointermove', mv); d.removeEventListener('pointerup', up); d.removeEventListener('pointercancel', up); m.classList.remove('drag'); }
      d.addEventListener('pointermove', mv); d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up); m.classList.add('drag'); e.preventDefault();
    });
  }
  function plainInputs(cell, x, D) {
    var f = h('<div class="pm-iset"></div>'), keys = Object.keys(D.p), src = srcOk(x.id);
    keys.forEach(function (k) {
      var row = h('<label class="pm-field"><span></span><input class="pm-in" type="number" step="any" inputmode="decimal" data-p></label>');
      $('span', row).textContent = T('p_' + k); $('input', row).value = x.p[k]; $('input', row).name = k; f.appendChild(row);
    });
    if (src) {
      var sr = h('<label class="pm-field"><span></span><select class="pm-in" name="__src"></select></label>'); $('span', sr).textContent = T('is_src');
      SRCS.forEach(function (k) { var o = new Option(T('is_src_' + k), k); if ((x.st && x.st.src || 'close') === k) o.selected = true; $('select', sr).appendChild(o); }); f.appendChild(sr);
    }
    if (!keys.length && !src) { var e = h('<p class="pm-note"></p>'); e.textContent = T('is_noin'); f.appendChild(e); f._empty = true; return f; }
    function setSrc(v) { var s2 = Object.assign({}, x.st || {}); if (v && v !== 'close') s2.src = v; else delete s2.src; x.st = saneSt(x.id, s2); if (!x.st) delete x.st; }
    function read() { var p = {}; $$('input[data-p]', f).forEach(function (i) { p[i.name] = i.value === '' ? x.p[i.name] : i.value; }); x.p = I.params(x.id, p); if (src) setSrc($('select', f).value); cell.indsChanged(); }
    $$('input[data-p]', f).forEach(function (i) { i.oninput = read; i.onchange = function () { i.value = x.p[i.name]; }; }); if (src) $('select', f).onchange = read;
    return f;
  }
  function styleForm(cell, x, D) {
    var f = h('<div class="pm-iset pm-ist"></div>'), pane = D.pane === true, tmr = 0;
    var S = JSON.parse(JSON.stringify(x.st || {}));                       /* the working copy the controls write into */
    function commit() { x.st = saneSt(x.id, S); if (!x.st) delete x.st; clearTimeout(tmr); tmr = setTimeout(function () { cell.indsChanged(); }, 90); }
    function head(t) { var g = h('<h4 class="pm-h4"></h4>'); g.textContent = t; f.appendChild(g); }
    function sel(opts, val, on) { var e = h('<select class="pm-in"></select>'); opts.forEach(function (o) { var op = new Option(o[1], String(o[0])); if (String(o[0]) === String(val)) op.selected = true; e.appendChild(op); }); e.onchange = function () { on(e.value); }; return e; }
    function col(val, on) { var e = h('<input type="color" class="pm-in">'); e.value = HEX.test(val) ? val : '#94a3b8'; e.oninput = function () { on(e.value); }; return e; }
    function rng(val, on) { var e = h('<input type="range" min="0" max="100" step="1" class="pm-rg">'); e.value = val; e.title = T('is_op'); e.setAttribute('aria-label', T('is_op')); e.oninput = function () { on(+e.value); }; return e; }
    function chk(val, on, title) { var e = h('<input type="checkbox">'); e.checked = !!val; e.title = title; e.setAttribute('aria-label', title); e.onchange = function () { on(e.checked); }; return e; }
    function num(val, on, ph) { var e = h('<input class="pm-in" type="number" step="any" inputmode="decimal" dir="ltr">'); e.value = val == null ? '' : val; if (ph) e.placeholder = ph; e.oninput = function () { on(e.value); }; return e; }
    var LINES = [0, 1, 2, 3, 4].map(function (k) { return [k, T('is_ln_' + k)]; }), WOPT = WIDTHS.map(function (w) { return [w, w + ' px']; });
    /* plots */
    head(T('is_plots'));
    D.plots.forEach(function (pl, j) {
      var key = pl[0], Q = plotSt(x, D, j), hist = pl[1] === 'hist';
      if (D.plotIf && D.plotIf[key] && !D.plotIf[key](x.p)) return;          /* TradingView hides a plot its inputs turned off */
      function put(k, v) { S.pl = S.pl || {}; S.pl[key] = S.pl[key] || {}; S.pl[key][k] = v; commit(); }
      var row = h('<div class="pm-sr"></div>'), nm = h('<b></b>'); nm.textContent = D.tvb ? TL(TVPN[x.id + '.' + key] || TVPN[key] || key) : D.plots.length === 1 ? T('in_' + x.id) : key; nm.dir = 'ltr';
      row.appendChild(chk(!Q.h, function (v) { put('h', v ? 0 : 1); }, T('is_show'))); row.appendChild(nm);
      if (hist && D.h4) [['cu', 'is_h4a'], ['ca', 'is_h4b'], ['cb', 'is_h4c'], ['cd', 'is_h4d']].forEach(function (o) { var e = col(Q[o[0]], function (v) { put(o[0], v); }); e.title = T(o[1]); e.setAttribute('aria-label', T(o[1])); row.appendChild(e); });
      else if (hist) { var u = col(Q.cu, function (v) { put('cu', v); }), dn = col(Q.cd, function (v) { put('cd', v); }); u.title = T('is_up'); dn.title = T('is_dn'); u.setAttribute('aria-label', T('is_up')); dn.setAttribute('aria-label', T('is_dn')); row.appendChild(u); row.appendChild(dn); }
      else {
        row.appendChild(col(Q.c, function (v) { put('c', v); })); row.appendChild(rng(Q.a, function (v) { put('a', v); }));
        if (pl[1] !== 'tup' && pl[1] !== 'tdn') row.appendChild(sel(WOPT, Q.w, function (v) { put('w', +v); })); if (!SHP[pl[1]]) row.appendChild(sel(LINES, Q.d, function (v) { put('d', +v); }));
        if (!SHP[pl[1]]) row.appendChild(sel([['line', T('is_t_line')], ['step', T('is_t_step')], ['dots', T('is_t_dots')], ['mark', T('is_t_mark')]], Q.t, function (v) { put('t', v); }));
        var lvDef = Q.lv != null ? !!Q.lv : pane && Q.t !== 'dots' && (!D.lastv || D.lastv.indexOf(key) >= 0);
        if (pane) { var lb = h('<label class="pm-sc"></label>'); lb.appendChild(chk(lvDef, function (v) { put('lv', v ? 1 : 0); }, T('is_axis'))); lb.appendChild(d.createTextNode(T('is_axis'))); row.appendChild(lb); }
      }
      f.appendChild(row);
    });
    /* levels: a list the trader owns */
    if (pane) {
      head(T('is_levels'));
      var box = h('<div class="pm-lvs"></div>'); f.appendChild(box);
      var drawLv = function () {
        box.textContent = '';
        var L = S.lv || levelsOf(x, D).map(function (l) { return Object.assign({}, l); });
        function own() { if (!S.lv) S.lv = L; return S.lv; }
        L.forEach(function (lv, i) {
          var row = h('<div class="pm-sr"></div>');
          row.appendChild(chk(!lv.h, function (v) { own()[i].h = v ? 0 : 1; commit(); }, T('is_show')));
          row.appendChild(num(lv.v, function (v) { if (isFinite(parseFloat(v))) { own()[i].v = parseFloat(v); commit(); } }));
          row.appendChild(col(lv.c, function (v) { own()[i].c = v; commit(); })); row.appendChild(rng(lv.a, function (v) { own()[i].a = v; commit(); }));
          row.appendChild(sel(WOPT, lv.w, function (v) { own()[i].w = +v; commit(); })); row.appendChild(sel(LINES, lv.d, function (v) { own()[i].d = +v; commit(); }));
          var lb = h('<label class="pm-sc"></label>'); lb.appendChild(chk(lv.ax, function (v) { own()[i].ax = v ? 1 : 0; commit(); }, T('is_axis'))); lb.appendChild(d.createTextNode(T('is_axis'))); row.appendChild(lb);
          var rm = h('<button type="button" class="pm-ib">' + ic('trash') + '</button>'); rm.title = T('is_del'); rm.setAttribute('aria-label', T('is_del')); rm.onclick = function () { own().splice(i, 1); commit(); drawLv(); }; row.appendChild(rm);
          box.appendChild(row);
        });
        var add = h('<button type="button" class="pm-btn pm-lva"></button>'); add.textContent = '＋ ' + T('is_add');
        add.onclick = function () { var A = own(), last = A.length ? A[A.length - 1] : null; A.push({ v: last ? last.v : 50, c: last ? last.c : '#ffffff', a: last ? last.a : 45, w: 1, d: 2, h: 0, ax: 0 }); commit(); drawLv(); var ins = $$('input[type=number]', box); if (ins.length) ins[ins.length - 1].focus(); };
        box.appendChild(add);
      };
      drawLv();
      var bg = S.bg || D.bg0 || { on: 0, c: '#7e57c2', a: 10 }, br = h('<div class="pm-sr"></div>'), bn = h('<b></b>'); bn.textContent = T('is_bg');
      function putBg(k, v) { S.bg = S.bg || Object.assign({}, D.bg0 || { on: 0, c: '#7e57c2', a: 10 }); S.bg[k] = v; commit(); }
      br.appendChild(chk(bg.on, function (v) { putBg('on', v ? 1 : 0); }, T('is_show'))); br.appendChild(bn); br.appendChild(col(bg.c, function (v) { putBg('c', v); })); br.appendChild(rng(bg.a, function (v) { putBg('a', v); })); f.appendChild(br);
    }
    if (D.grad) Object.keys(D.grad).forEach(function (k) {
      var g = D.grad[k], G = S[k] || {}, gr = h('<div class="pm-sr"></div>'), gn = h('<b></b>'); gn.textContent = TL(g[3]); gn.dir = 'ltr';
      function putG(q, val) { S[k] = Object.assign({}, S[k] || {}); S[k][q] = val; commit(); }
      gr.appendChild(chk(!G.h, function (val) { putG('h', val ? 0 : 1); }, T('is_show'))); gr.appendChild(gn); gr.appendChild(col(G.c || g[2], function (val) { putG('c', val); })); f.appendChild(gr);
    });
    if ((D.band || D.cloud) && !(D.band && D.plotIf && D.plotIf[D.band[0]] && !D.plotIf[D.band[0]](x.p))) {
      var F = S.fill || {}, bc = colSplit(D.band ? D.band[2] : 'rgba(52,211,153,.14)'), fr = h('<div class="pm-sr"></div>'), fn = h('<b></b>'); fn.textContent = T('is_fill');
      function putF(k, v) { S.fill = S.fill || { h: 0, c: bc[0], a: bc[1] }; S.fill[k] = v; commit(); }
      if (D.fillT) { fn.textContent = TL(D.fillT[0]); fn.dir = 'ltr'; }
      fr.appendChild(chk(!F.h, function (v) { putF('h', v ? 0 : 1); }, T('is_show'))); fr.appendChild(fn); fr.appendChild(col(F.c || bc[0], function (v) { putF('c', v); })); fr.appendChild(rng(F.a != null ? F.a : bc[1], function (v) { putF('a', v); })); f.appendChild(fr);
      if (!D.cloud && D.bands) D.bands.forEach(function (b, bi) {
        if (b[3] && !x.p[b[3]]) return;                     /* a band its input turned off has no fill row (TradingView hides it too) */
        var Fi = (S.fills && S.fills[bi]) || {}, bc2 = colSplit(b[2]), r2 = h('<div class="pm-sr"></div>'), n2 = h('<b></b>');
        n2.textContent = D.fillT && D.fillT[bi + 1] ? TL(D.fillT[bi + 1]) : T('is_fill') + ' ' + (bi + 2); n2.dir = 'ltr';
        function putFi(k, v) { S.fills = (S.fills || []).slice(); while (S.fills.length <= bi) S.fills.push({}); S.fills[bi] = Object.assign({ h: 0, c: bc2[0], a: bc2[1] }, S.fills[bi]); S.fills[bi][k] = v; commit(); }
        r2.appendChild(chk(!Fi.h, function (v) { putFi('h', v ? 0 : 1); }, T('is_show'))); r2.appendChild(n2); r2.appendChild(col(Fi.c || bc2[0], function (v) { putFi('c', v); })); r2.appendChild(rng(Fi.a != null ? Fi.a : bc2[1], function (v) { putFi('a', v); })); f.appendChild(r2);
      });
    }
    if (pane) {
      head(T('is_scale'));
      var sc = h('<div class="pm-sr pm-ssc"></div>');
      function lab(t, el) { var l = h('<label class="pm-sc"></label>'); l.appendChild(d.createTextNode(t + ' ')); l.appendChild(el); sc.appendChild(l); }
      lab(T('is_prec'), sel([['', T('is_auto')]].concat([0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return [n, String(n)]; })), S.prec == null ? '' : S.prec, function (v) { if (v === '') delete S.prec; else S.prec = +v; commit(); }));
      lab(T('is_min'), num(S.min, function (v) { if (v === '') delete S.min; else S.min = v; commit(); }, T('is_auto')));
      lab(T('is_max'), num(S.max, function (v) { if (v === '') delete S.max; else S.max = v; commit(); }, T('is_auto')));
      f.appendChild(sc);
    }
    /* TradingView's «Inputs in status line» and «Values in status line», for this indicator alone */
    head(T('is_outv'));
    [['si', 'is_inSL'], ['sv', 'is_valSL']].forEach(function (o) { var lb = h('<label class="pm-sc pm-slt"></label>'); lb.appendChild(chk(S[o[0]] === 1 || (S[o[0]] !== 0 && !!st.look[o[0] === 'si' ? 'iInp' : 'iVals']), function (v) { S[o[0]] = v ? 1 : 0; commit(); }, T(o[1]))); lb.appendChild(d.createTextNode(T(o[1]))); f.appendChild(lb); });
    return f;
  }

  /* settings of an indicator that lists its inputs by kind (Kurdistani Volume): groups, numbers, on/off, lists and
     colours, as in TradingView's Inputs and Style tabs. Every change shows on the chart at once. */
  function typedSettings(cell, x, D) {
    var f = h('<div class="pm-dset pm-iset pm-kvset"></div>'), els = {}, HINT = { ma: 1, lo: 1, hi: 1, ul: 1, lvl: 1, split: 1, ltf: 1, vsa: 1, trend: 1, cap: 1 };
    function lbl(k) { return T('kv_' + k); }
    D.ui.forEach(function (u) {
      if (u[0] === 'g') { var g = h('<h4 class="pm-h4"></h4>'); g.textContent = T(u[1]); f.appendChild(g); return; }
      var k = u[0], t = u[1], el;
      if (t === 'b') { el = h('<input type="checkbox">'); el.checked = !!x.p[k]; }
      else if (t === 's') { el = h('<select class="pm-in"></select>'); u[2].forEach(function (o, j) { var op = new Option(/^kv/.test(o) ? T(o) : o, String(j)); if (+x.p[k] === j) op.selected = true; el.appendChild(op); }); }
      else if (t === 'c') { el = h('<input type="color" class="pm-in">'); el.value = x.p[k]; }
      else { el = h('<input class="pm-in" type="number" step="any" inputmode="decimal" dir="ltr">'); el.value = x.p[k]; }
      el.name = k; els[k] = [el, t];
      var r = h('<label class="pm-drow"><span></span></label>'); $('span', r).textContent = lbl(k);
      if (HINT[k]) { var sm = h('<small class="pm-dhint"></small>'); sm.textContent = T('kvH_' + k); $('span', r).appendChild(sm); }
      r.appendChild(el); f.appendChild(r);
      el.addEventListener(t === 'n' ? 'change' : 'input', function () { read(); });
    });
    function read() {
      var p = {}; Object.keys(els).forEach(function (k) { var e = els[k][0], t = els[k][1]; p[k] = t === 'b' ? (e.checked ? 1 : 0) : t === 's' ? +e.value : e.value; });
      x.p = I.params(x.id, p); cell.indsChanged();
    }
    return f;
  }

  /* ---- templates (indicator sets) */
  var TPL_BUILTIN = [
    { n: 'tpl_trend', inds: [['ema', { len: 20 }], ['ema', { len: 50 }], ['ema', { len: 200 }], ['vol', {}]] },
    { n: 'tpl_mom', inds: [['rsi', {}], ['macd', {}], ['vol', {}]] },
    { n: 'tpl_vola', inds: [['bb', {}], ['atr', {}], ['vol', {}]] },
    { n: 'tpl_ichi', inds: [['ichi', {}], ['vol', {}]] },
    { n: 'tpl_scalp', inds: [['vwap', {}], ['ema', { len: 9 }], ['st', {}], ['vol', {}]] },
    { n: 'tpl_ek', inds: [['posts', {}], ['sigs', {}], ['live', {}], ['vol', {}]] }
  ];
  /* ---- ready-made workspaces: a layout, a timeframe per chart, the indicators, a theme and a candle colouring, in one
     click, on the symbol the visitor is looking at. Only what the workspace really has is used — every indicator id
     below exists in ind.js, and apply() drops any that does not. The workspace as it was is saved first under "my
     layouts", so a preset never costs the visitor their own work. [key, layout, timeframes, indicators, theme, colour, type] */
  var WS_PRESETS = [
    ['scalp', '2v', ['1m', '5m'], [['vwap'], ['ema', { len: 9 }], ['ema', { len: 21 }], ['st'], ['vol']], 'obsidian', 'vol'],
    ['day', '2v', ['15m', '1h'], [['vwap'], ['ema', { len: 20 }], ['ema', { len: 50 }], ['rsi'], ['vol']], 'dark', 'std'],
    ['swing', '2v', ['4h', '1d'], [['ema', { len: 50 }], ['ema', { len: 200 }], ['macd'], ['vol']], 'navy', 'std'],
    ['position', '2v', ['1d', '1w'], [['sma', { len: 50 }], ['sma', { len: 200 }], ['rsi']], 'midnight', 'trend'],
    ['smc', '2v', ['15m', '4h'], [['ms'], ['fvg'], ['ob'], ['eqhl']], 'glass', 'std'],
    ['fib', '1', ['4h'], [['zz'], ['piv'], ['ema', { len: 200 }]], 'gold', 'std'],
    ['vprofile', '1', ['1h'], [['vpvr'], ['vwap'], ['vol']], 'ocean', 'vol'],
    ['flow', '2v', ['5m', '15m'], [['cvd'], ['vdelta'], ['fpbar'], ['vwap']], 'cyber', 'vol'],
    ['liq', '1', ['1h'], [['eqhl'], ['fvg'], ['ob'], ['atr']], 'aurora', 'std'],
    ['mom', '1', ['4h'], [['rsi'], ['macd'], ['stoch'], ['adx']], 'galaxy', 'mom'],
    ['vola', '1', ['4h'], [['bb'], ['kc'], ['sqz'], ['atr']], 'crimson', 'std'],
    ['ichi', '1', ['1d'], [['ichi'], ['vol']], 'emerald', 'std'],
    ['cycle', '1', ['1w'], [['ksc'], ['kmacro'], ['sma', { len: 200 }]], 'gold', 'trend'],
    ['mtf', '4', ['15m', '1h', '4h', '1d'], [['ema', { len: 50 }], ['ema', { len: 200 }], ['rsi']], 'dark', 'std'],
    ['mtf6', '6', ['5m', '15m', '1h', '4h', '1d', '1w'], [['ema', { len: 50 }], ['vol']], 'obsidian', 'std'],
    ['candles', '1', ['4h'], [['cp_all'], ['ema', { len: 50 }], ['vol']], 'paper', 'std'],
    ['heikin', '1', ['4h'], [['st'], ['ema', { len: 50 }], ['rsi']], 'navy', 'std', 'heikin'],
    ['risk', '1', ['1d'], [['atr'], ['atrts'], ['ce'], ['hv']], 'arctic', 'std'],
    ['channel', '1', ['1d'], [['posts'], ['sigs'], ['live'], ['vol']], 'dark', 'std'],
    ['retro', '1', ['1d'], [['sma', { len: 20 }], ['vol']], 'retro', 'std', 'bars'],
    ['clean', '1', ['1d'], [], 'light', 'std']
  ];
  var lastPresetJ = '';
  function applyPreset(W) {
    var a = active(), sym = a ? a.cfg.sym : 'BTC', Ls = S.get('ek_pro_layouts', []); if (!Array.isArray(Ls)) Ls = [];
    /* the visitor's own workspace is kept once: trying one preset after another does not pile up copies of presets,
       and at most three such backups are kept (the oldest goes) */
    var nowJ = JSON.stringify(st);
    if (nowJ !== lastPresetJ) {
      var bk = Ls.filter(function (x) { return x && x.bk; }); while (bk.length >= 3) { var old = bk.pop(); Ls.splice(Ls.indexOf(old), 1); }
      Ls.unshift({ n: (T('wsBackup') + ' · ' + fmtD(Math.floor(Date.now() / 1000), 'date')).slice(0, 40), at: Date.now(), bk: 1, s: JSON.parse(nowJ) }); S.set('ek_pro_layouts', Ls.slice(0, 30));
    }
    var ns = JSON.parse(JSON.stringify(st));
    ns.layout = W[1]; ns.active = 0; ns.name = ''; ns.sync = Object.assign({}, ns.sync, { tf: false, sym: true });
    ns.charts = W[2].map(function (tf) {
      return { sym: sym, tf: tf, type: W[6] || 'candle', scale: { mode: 0, auto: 1 },
        inds: W[3].filter(function (z) { return I.DEF[z[0]] || LAYERS[z[0]]; }).map(function (z) { return { id: z[0], p: I.DEF[z[0]] ? I.params(z[0], z[1] || {}) : {}, u: P.uid() }; }) };
    });
    ns.look = Object.assign({}, LOOK0, THEMES[W[4]] || {}, { theme: W[4], cmode: 'std' });
    st = sane(ns); buildGrid(); applyLook(true); paintTop(); save(); lastPresetJ = JSON.stringify(st); toast(T('wsApplied', { n: T('ws_' + W[0]) }));
  }
  function presetDialog() {
    var box = h('<div class="pm-wsd"><p class="pm-enote"></p><div class="pm-wsg"></div></div>'), g = $('.pm-wsg', box); $('p', box).textContent = T('wsNote');
    WS_PRESETS.forEach(function (W) {
      var th = Object.assign({}, LOOK0, THEMES[W[4]] || {}), n = LAYOUTS[W[1]] || 1;
      var c = h('<button type="button" class="pm-wsc"><span class="pm-wsp"></span><b></b><small></small><em></em></button>'), pv = $('.pm-wsp', c);
      pv.style.background = th.bg2 ? 'linear-gradient(' + th.bg + ',' + th.bg2 + ')' : th.bg; pv.style.gridTemplateColumns = 'repeat(' + (n >= 6 ? 3 : n >= 2 ? 2 : 1) + ',1fr)';
      for (var k = 0; k < n; k++) {                         /* a few candles in the theme's own colours, one small pane per chart of the layout */
        var pane = h('<i></i>'), hs = [38, 52, 44, 66, 58, 80, 70, 62, 86];
        hs.slice(0, n > 2 ? 5 : 9).forEach(function (hh, j) { var up = (j * 7 + k * 3) % 3 !== 0, bar = h('<u></u>'); bar.style.height = hh + '%'; bar.style.background = up ? th.up : th.dn; pane.appendChild(bar); });
        pv.appendChild(pane);
      }
      $('b', c).textContent = T('ws_' + W[0]); $('small', c).textContent = W[2].join(' · ') + (W[6] ? ' · ' + typeLabel(W[6]) : '');
      $('em', c).textContent = W[3].map(function (z) { return LAYERS[z[0]] ? T('ly_' + z[0]) : T('in_' + z[0]); }).filter(function (x, i2, a2) { return a2.indexOf(x) === i2; }).join(' · ') || '—';
      c.onclick = function () { closeModal(); applyPreset(W); }; g.appendChild(c);
    });
    modal(T('wsTitle'), box, { wide: true });
  }
  function tplMenu(anchor) { menu(anchor, tplItems(anchor)); }
  function tplItems(anchor) {
    var a = active(), mine = S.get('ek_pro_tpl', []); if (!Array.isArray(mine)) mine = [];
    function apply(list) { a.cfg.inds = list.filter(function (z) { return I.DEF[z[0]] || LAYERS[z[0]]; }).map(function (z) { return { id: z[0], p: I.DEF[z[0]] ? I.params(z[0], z[1]) : {}, u: P.uid() }; }); a.indsChanged(); }
    var items = [{ label: T('wsTitle') + '…', icon: 'tpl', act: presetDialog }, { sep: true }, { head: T('tplBuilt') }];
    TPL_BUILTIN.forEach(function (t) { items.push({ label: T(t.n), act: function () { apply(t.inds); } }); });
    items.push({ head: T('tplMine') });
    if (!mine.length) items.push({ label: T('tplNone'), disabled: true });
    mine.forEach(function (t, k) { items.push({ label: t.n, hint: '✕', act: function (b) { apply(t.inds); } }); });
    items.push({ sep: true }, { label: T('tplSave'), icon: 'save', act: function () {
      ask(T('tplSave'), '', function (n) { if (!n) return; mine = mine.filter(function (t) { return t.n !== n; }); mine.unshift({ n: n.slice(0, 40), inds: a.cfg.inds.map(function (x) { return [x.id, x.p]; }) }); S.set('ek_pro_tpl', mine.slice(0, 30)); toast(T('tplSaved')); }, T('tplName'));
    } });
    if (mine.length) items.push({ label: T('tplDel'), icon: 'trash', act: function () {
      menu(anchor, mine.map(function (t, k) { return { label: t.n, icon: 'trash', act: function () { mine.splice(k, 1); S.set('ek_pro_tpl', mine); toast(T('removed')); } }; }));
    } });
    return items;
  }

  /* ---- Reset the page: every alert (all coins), the alert history, every drawing and the ODM plan go at once, and the
     indicators too when ticked. One Undo brings it all back, and a copy is kept so the last reset can still be undone later
     from the workspace menu. Settings, layouts, the watchlist and the portfolio are not touched. */
  var RBK = 'ek_pro_resetbk';
  function resetCounts() {
    var nd = 0, ni = 0; Object.keys(DRAW).forEach(function (k) { nd += (DRAW[k] || []).length; });
    cells.forEach(function (c) { ni += c.cfg.inds.length; });
    var od = S.get('ek_pro_odm', null);
    return { al: P.alertsAll ? P.alertsAll().length : 0, log: P.alertLog ? P.alertLog().length : 0, dr: nd,
      od: (od && typeof od === 'object' ? 1 : 0) + (P.odmLinesShown ? P.odmLinesShown() : 0) ? 1 : 0, ind: ni };
  }
  function resetPage() {
    closeMenu();
    var c = resetCounts(), rows = [['al', 'rsAl', c.al, 1], ['log', 'rsLog', c.log, 1], ['dr', 'rsDr', c.dr, 1], ['od', 'rsOd', c.od, 1], ['ind', 'rsInd', c.ind, 0]];
    var f = h('<form class="pm-rs"><p class="pm-p"></p><div class="pm-rsl"></div><p class="pm-note"></p><div class="pm-row"><button class="pm-btn pri pm-rsgo" type="submit"></button><button class="pm-btn" type="button" data-x></button></div></form>');
    $('.pm-p', f).textContent = T('rsLead');
    rows.forEach(function (r) {
      var l = h('<label class="pm-rsr"><input type="checkbox"><span></span><b></b></label>'), i = $('input', l);
      i.name = r[0]; i.checked = !!r[3] && r[2] > 0; i.disabled = !r[2]; $('span', l).textContent = T(r[1]); $('b', l).textContent = r[0] === 'od' ? (r[2] ? '✓' : '—') : loc(r[2]);
      if (!r[2]) l.classList.add('off'); $('.pm-rsl', f).appendChild(l);
    });
    $('.pm-note', f).textContent = T('rsNote');
    var go = $('.pm-rsgo', f); go.textContent = T('rsGo');
    function any() { return $$('.pm-rsl input', f).some(function (i) { return i.checked; }); }
    $$('.pm-rsl input', f).forEach(function (i) { i.onchange = function () { go.disabled = !any(); }; }); go.disabled = !any();
    $('[data-x]', f).textContent = T('cancel'); $('[data-x]', f).onclick = closeModal;
    f.onsubmit = function (e) {
      e.preventDefault(); var pick = {}; $$('.pm-rsl input', f).forEach(function (i) { pick[i.name] = i.checked && !i.disabled; });
      closeModal(); doReset(pick);
    };
    modal(T('rsTitle'), f);
  }
  function doReset(pick) {
    var bk = { at: Date.now() }, lines = null;
    if (pick.al && P.delAlerts) bk.al = P.delAlerts(function () { return true; });
    if (pick.log && P.alertLog) { bk.log = P.alertLog(); P.alertLog([]); }
    if (pick.od) {
      lines = P.odmSnap ? P.odmSnap() : null; if (P.odmHide) P.odmHide();
      bk.od = S.get('ek_pro_odm', null); try { localStorage.removeItem('ek_pro_odm'); } catch (e) { }
    }
    if (pick.dr) {
      bk.dr = JSON.parse(JSON.stringify(DRAW)); Object.keys(DRAW).forEach(function (k) { delete DRAW[k]; });
      undo = []; redo = []; cells.forEach(function (c) { if (c.drawer) { c.drawer.select(null); c.drawer.update(); } c.ovl.update(); });
      save(); emit('draws', null); paintUndo();
    }
    if (pick.ind) {
      bk.ind = cells.map(function (c) { return c.cfg.inds.slice(); });
      cells.forEach(function (c) { if (c.cfg.inds.length) { c.cfg.inds = []; c.indsChanged(); } });
    }
    S.set(RBK, { at: bk.at, al: bk.al || null, log: bk.log || null, dr: bk.dr || null, od: bk.od === undefined ? undefined : bk.od, n: (bk.al || []).length });
    toast(T('rsDone'), '', { label: T('undo'), act: function () { unReset(bk, lines); } });
  }
  /* put back what a Reset took; what was added after the reset is kept */
  function unReset(bk, lines) {
    if (!bk) return;
    if (bk.al && bk.al.length && P.putAlerts) P.putAlerts(bk.al);
    if (bk.log && P.alertLog) P.alertLog(bk.log.concat(P.alertLog()));
    if (bk.od !== undefined && bk.od !== null && !S.get('ek_pro_odm', null)) S.set('ek_pro_odm', bk.od);
    if (lines) lines();
    if (bk.dr) {
      Object.keys(bk.dr).forEach(function (k) { if (SYM_RE.test(k) && Array.isArray(bk.dr[k])) DRAW[k] = (DRAW[k] || []).concat(bk.dr[k].map(cleanDraw).filter(Boolean)); });
      cells.forEach(function (c) { if (c.drawer) c.drawer.update(); c.ovl.update(); }); save(); emit('draws', null);
    }
    if (bk.ind) bk.ind.forEach(function (L, i) { var c = cells[i]; if (c && L.length && !c.cfg.inds.length) { c.cfg.inds = L; c.indsChanged(); } });
    try { localStorage.removeItem(RBK); } catch (e) { }
    toast(T('rsBack'));
  }
  /* ---- workspace menu: named layouts, export/import, share link, CSV */
  function wsMenu(anchor) {
    var L = S.get('ek_pro_layouts', []); if (!Array.isArray(L)) L = [];
    /* TradingView's layout menu (Omid Dabbaghchi Mokri): Save layout, Rename…, Make a copy…, Save as…, New layout */
    function put(n) { st.name = n.slice(0, 40); L = L.filter(function (x) { return x.n !== st.name; }); L.unshift({ n: st.name, at: Date.now(), s: JSON.parse(JSON.stringify(st)) }); S.set('ek_pro_layouts', L); paintTop(); save(); toast(T('layoutSaved')); }
    function saveAsDlg(def) { ask(T('saveAs'), def, function (n) { if (n) put(n); }, T('layoutName')); }
    var items = [{ label: T('saveLay'), icon: 'save', hint: 'Ctrl + S', act: function () { if (st.name) put(st.name); else saveAsDlg(''); } },
      { label: T('renameLay'), icon: '-', disabled: !st.name, act: function () { var old = st.name; ask(T('renameLay'), old, function (n) { if (!n || n === old) return; L = L.filter(function (x) { return x.n !== old; }); S.set('ek_pro_layouts', L); put(n); }, T('layoutName')); } },
      { label: T('copyLay'), icon: 'copy', act: function () { saveAsDlg((st.name || T('draft')) + ' ' + T('copySfx')); } },
      { label: T('saveAs'), icon: '-', act: function () { saveAsDlg(st.name || ''); } },
      { label: T('newLayout'), icon: 'plus', act: function () { confirmBox(T('newLayout'), T('newLayoutQ'), function () { var keep = st.name; st = defaults(); st.name = ''; buildGrid(); save(); }); } },
      { head: T('myLayouts') }];
    if (!L.length) items.push({ label: T('noLayouts'), disabled: true });
    L.forEach(function (x) { items.push({ label: x.n, hint: fmtD(Math.floor(x.at / 1000), 'date'), act: function () { st = sane(x.s); st.name = x.n; buildGrid(); save(); toast(T('layoutLoaded', { n: x.n })); } }); });
    if (L.length) items.push({ label: T('delLayout'), icon: 'trash', act: function () { menu(anchor, L.map(function (x, k) { return { label: x.n, icon: 'trash', act: function () { L.splice(k, 1); S.set('ek_pro_layouts', L); toast(T('removed')); } }; })); } });
    items.push({ sep: true },
      { label: T('shareLink'), icon: 'share', act: shareLink },
      { label: T('csv'), icon: 'down', act: csv },
      { label: T('csvAll'), icon: 'down', act: csvAll },
      { label: T('exportJson'), icon: 'down', act: exportAll },
      { label: T('importJson'), icon: 'copy', act: importAll },
      { sep: true }, { label: T('rsTitle') + '…', icon: 'trash', act: resetPage });
    var RB = S.get(RBK, null);
    if (RB && RB.at) items.push({ label: T('rsUndoLast'), icon: 'undo', hint: fmtD(Math.floor(RB.at / 1000), 'date'), act: function () { unReset(RB, null); } });
    menu(anchor, items);
  }
  function b64u(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function packLayout() {
    var syms = {}; st.charts.slice(0, LAYOUTS[st.layout]).forEach(function (c) { syms[c.sym] = 1; });
    var dr = {}; Object.keys(syms).forEach(function (s) { if (DRAW[s]) dr[s] = DRAW[s].slice(0, 400); });
    return { v: 1, l: st.layout, y: st.sync, c: st.charts.slice(0, LAYOUTS[st.layout]), d: dr };
  }
  function shareLink() {
    var json = JSON.stringify(packLayout());
    var done = function (code) {
      var url = location.origin + '/market/#s=' + code;
      if (url.length > 60000) { toast(T('tooBig')); return; }
      var f = h('<div><input class="pm-in" readonly><div class="pm-row"><button class="pm-btn pri" type="button" data-c></button><a class="pm-btn" target="_blank" rel="noopener" data-t>Telegram</a></div><div class="pm-qr"></div><p class="pm-note"></p></div>');
      qrInto($('.pm-qr', f), url);
      $('input', f).value = url; $('[data-c]', f).textContent = T('copy'); $('.pm-note', f).textContent = T('shareNote');
      $('[data-t]', f).href = 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(T('shareText'));
      $('[data-c]', f).onclick = function () { var i = $('input', f); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast(T('copied')); }, function () { try { d.execCommand('copy'); toast(T('copied')); } catch (e) { } }); };
      modal(T('shareLink'), f, { nofocus: true });
    };
    if (window.CompressionStream) new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer().then(function (b) { done('z' + b64u(b)); }, function () { done('j' + b64u(new TextEncoder().encode(json))); });
    else done('j' + b64u(new TextEncoder().encode(json)));
  }
  /* a QR code of the link, so a phone can open the same workspace (the library loads only when asked) */
  var QRL = null;
  function qrInto(box, url) {
    if (url.length > 1500) { box.innerHTML = '<p class="pm-note">' + esc(T('qrTooBig')) + '</p>'; return; }
    QRL = QRL || new Promise(function (ok, no) { if (window.qrcode) return ok(); var sc = d.createElement('script'); sc.src = '/assets/vendor/qrcode.js?v=1'; sc.onload = ok; sc.onerror = function () { QRL = null; no(); }; d.head.appendChild(sc); });
    QRL.then(function () {
      try { var q = window.qrcode(0, 'L'); q.addData(url); q.make(); var n = q.getModuleCount() + 4, cs = Math.max(2, Math.floor(232 / n)); box.innerHTML = q.createSvgTag({ cellSize: cs, margin: cs * 2 }) + '<p class="pm-note">' + esc(T('qrNote')) + '</p>'; var sv = $('svg', box); if (sv) { sv.setAttribute('role', 'img'); sv.setAttribute('aria-label', 'QR'); } }
      catch (e) { box.innerHTML = '<p class="pm-note">' + esc(T('qrTooBig')) + '</p>'; }
    }, function () { box.textContent = ''; });
  }
  function readShare() {
    var m = /#s=([zj])([A-Za-z0-9_-]+)$/.exec(location.hash); if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    var bytes; try { bytes = unb64u(m[2]); } catch (e) { return; }
    var p = m[1] === 'z' && window.DecompressionStream ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : Promise.resolve(new TextDecoder().decode(bytes));
    p.then(function (txt) {
      var o = JSON.parse(txt); if (!o || o.v !== 1) return;
      /* a link with Coin_Kurd's own indicators (the TV channel's QR codes) can reach a visitor whose browser has not got
         their list yet: wait for it (up to 15 seconds) so sane() does not drop them */
      var need = [], tries = 0;
      (Array.isArray(o.c) ? o.c : []).forEach(function (c) { (c && Array.isArray(c.inds) ? c.inds : []).forEach(function (x) { if (x && /^our_/.test(x.id)) need.push(x.id); }); });
      (function wait() { if (need.some(function (id) { return !I.DEF[id]; }) && tries++ < 30) return setTimeout(wait, 500); ask(); })();
      function ask() {
      confirmBox(T('sharedTitle'), T('sharedQ'), function () {
        var L = S.get('ek_pro_layouts', []); if (!Array.isArray(L)) L = [];
        L.unshift({ n: T('beforeShare') + ' ' + fmtD(Math.floor(Date.now() / 1000), 'date'), at: Date.now(), s: JSON.parse(JSON.stringify(st)) }); S.set('ek_pro_layouts', L);
        var ns = sane({ layout: o.l, sync: o.y, charts: o.c }); ns.tz = st.tz; ns.side = st.side; ns.fav = st.fav; ns.tyf = st.tyf; ns.rsym = st.rsym; st = ns;
        Object.keys(o.d || {}).forEach(function (s) {
          if (!SYM_RE.test(s) || !Array.isArray(o.d[s])) return;
          var mine = DRAW[s] = DRAW[s] || [], have = {}; mine.forEach(function (x) { have[x.id] = 1; });
          o.d[s].slice(0, 400).forEach(function (x) { var c = cleanDraw(x); if (c && !have[c.id]) mine.push(c); });
        });
        buildGrid(); save(); toast(T('sharedOpened'));
      }, T('open'));
      }
    }).catch(function () { toast(T('badShare')); });
  }
  function cleanDraw(x) {
    if (!x || !P.TOOLS[x.k] || !Array.isArray(x.pts)) return null;
    var pts = x.pts.slice(0, 400).filter(function (p) { return p && isFinite(p.t); }).map(function (p) { return { t: Math.round(+p.t), p: p.p == null ? null : +p.p }; });
    if (!pts.length) return null;
    var s = x.s || {}, col = /^#[0-9a-fA-F]{6}$/.test(s.c) ? s.c : '#f7931a';
    var o = { c: col, w: Math.max(1, Math.min(6, +s.w || 1)), d: [0, 1, 2].indexOf(s.d) >= 0 ? s.d : 0, x: typeof s.x === 'string' ? s.x.slice(0, 500) : undefined, l: !!s.l, r: !!s.r, f: s.f == null ? undefined : s.f !== false };
    if (isFinite(s.fs)) o.fs = Math.max(8, Math.min(48, +s.fs));
    if (isFinite(s.fo)) o.fo = Math.max(0, Math.min(1, +s.fo));
    if (isFinite(s.ca) && +s.ca < 1) o.ca = Math.max(0, +s.ca);
    /* TradingView's line options: middle point, price labels, line ends, stats, text alignment */
    if (s.mp) o.mp = true; if (s.pl) o.pl = true; if (s.le === 1) o.le = 1; if (s.re === 1) o.re = 1; if (s.sa === true || s.sa === false) o.sa = s.sa; if (s.bo) o.bo = true; if (s.ti) o.ti = true;
    if (isFinite(s.dg)) o.dg = Math.max(0, Math.min(14, Math.round(+s.dg))); if (s.sw === false) o.sw = false;
    if (Array.isArray(s.sts)) o.sts = s.sts.filter(function (v) { return ['pr', 'pc', 'pp', 'br', 'dr', 'ds', 'an', 'vo'].indexOf(v) >= 0; });
    if (['l', 'c', 'r'].indexOf(s.sp) >= 0) o.sp = s.sp; if (['t', 'm', 'b'].indexOf(s.tv) >= 0) o.tv = s.tv; if (['l', 'c', 'r'].indexOf(s.th) >= 0) o.th = s.th;
    if (/^#[0-9a-fA-F]{6}$/.test(s.fc)) o.fc = s.fc;
    if (s.pv) o.pv = true; if (/^#[0-9a-fA-F]{6}$/.test(s.pvc)) o.pvc = s.pvc; if (isFinite(s.pvf)) o.pvf = Math.max(8, Math.min(48, +s.pvf)); if (s.pvb) o.pvb = true; if (s.pvi) o.pvi = true;
    /* TradingView's rectangle middle line: on, colour, thickness, style */
    /* TradingView's Fib options: its 24 levels, trend line, levels line, reverse, prices, levels as values or percents, labels */
    if (Array.isArray(s.fl)) o.fl = s.fl.slice(0, 24).map(function (L) { L = L || {}; return { v: isFinite(L.v) ? Math.max(-10, Math.min(100, +L.v)) : 0, on: !!L.on, c: /^#[0-9a-fA-F]{6}$/.test(L.c) ? L.c : '#787b86' }; });
    if (s.tl === false) o.tl = false; if (isFinite(s.lw)) o.lw = Math.max(1, Math.min(4, +s.lw)); if ([0, 1, 2].indexOf(s.ld) >= 0) o.ld = s.ld; if (s.rv) o.rv = true; if (typeof s.nm === 'string' && s.nm.trim()) o.nm = s.nm.trim().slice(0, 60); if (s.lg) o.lg = true; if (s.fcl) o.fcl = true; if (s.ccw) o.ccw = true;
    if (s.pr === false) o.pr = false; if (s.lvs === false) o.lvs = false; if (s.lm === 'p') o.lm = 'p'; if (['l', 'c', 'r'].indexOf(s.lh) >= 0) o.lh = s.lh; if (['t', 'm', 'b'].indexOf(s.lvv) >= 0) o.lvv = s.lvv;
    /* TradingView's Gann box: price and time levels, labels on each side, the two backgrounds, Angles */
    ['gp', 'gt'].forEach(function (z) { if (Array.isArray(s[z])) o[z] = s[z].slice(0, 12).map(function (L) { L = L || {}; return { v: isFinite(L.v) ? Math.max(-10, Math.min(10, +L.v)) : 0, on: !!L.on, c: /^#[0-9a-fA-F]{6}$/.test(L.c) ? L.c : '#787b86' }; }); });
    ['gll', 'glr', 'glt', 'glb', 'f2'].forEach(function (z) { if (s[z] === false) o[z] = false; }); if (isFinite(s.fo2)) o.fo2 = Math.max(0, Math.min(1, +s.fo2)); if (s.gan) o.gan = true; if (/^#[0-9a-fA-F]{6}$/.test(s.gac)) o.gac = s.gac;
    /* TradingView's pitchfork: its levels (tick, value, colour, thickness, style), Extend lines and Style */
    if (Array.isArray(s.pfl)) o.pfl = s.pfl.slice(0, 12).map(function (L) { L = L || {}; return { v: isFinite(L.v) ? Math.max(0, Math.min(20, +L.v)) : 0, on: !!L.on, c: /^#[0-9a-fA-F]{6}$/.test(L.c) ? L.c : '#2962ff', w: Math.max(1, Math.min(4, +L.w || 1)), d: [0, 1, 2].indexOf(L.d) >= 0 ? L.d : 0 }; });
    if (s.pex) o.pex = true; if ([0, 1, 2, 3].indexOf(s.ps) >= 0) o.ps = s.ps;
    if (s.ml) o.ml = true; if (/^#[0-9a-fA-F]{6}$/.test(s.mc)) o.mc = s.mc; if (isFinite(s.mw)) o.mw = Math.max(1, Math.min(4, +s.mw)); if ([0, 1, 2].indexOf(s.md) >= 0) o.md = s.md;
    if (Array.isArray(s.cl)) o.cl = s.cl.slice(0, 7).map(function (L) { L = L || {}; var q = { v: isFinite(L.v) ? Math.max(-10, Math.min(10, +L.v)) : 0, on: !!L.on }; if (/^#[0-9a-fA-F]{6}$/.test(L.c)) q.c = L.c; if (isFinite(L.w)) q.w = Math.max(1, Math.min(6, +L.w)); if ([0, 1, 2].indexOf(L.d) >= 0) q.d = L.d; if (isFinite(L.a) && +L.a < 1) q.a = Math.max(0, +L.a); return q; });
    if (isFinite(s.dv)) o.dv = Math.max(0.5, Math.min(5, +s.dv));
    if (isFinite(s.rows)) o.rows = Math.max(6, Math.min(80, Math.round(+s.rows)));
    if (/^#[0-9a-fA-F]{6}$/.test(s.tc)) o.tc = s.tc;
    /* TradingView's text tools: Background and Border (each on/off with its colour), Text wrap */
    if (typeof s.bgo === 'boolean') o.bgo = s.bgo; if (/^#[0-9a-fA-F]{6}$/.test(s.bgc)) o.bgc = s.bgc; if (isFinite(s.bga)) o.bga = Math.max(0, Math.min(1, +s.bga));
    if (typeof s.bdo === 'boolean') o.bdo = s.bdo; if (/^#[0-9a-fA-F]{6}$/.test(s.bdc)) o.bdc = s.bdc; if (s.wr) o.wr = true;
    if (['hl', 'oc', 'o', 'h', 'l', 'c', 'hl2'].indexOf(s.bm) >= 0) o.bm = s.bm; if (s.bpa === 'h') o.bpa = 'h';
    /* the anchored VWAP's and the volume profile's options */
    [['avw', 'AVDEF'], ['vpo', 'VPDEF']].forEach(function (Z) {
      var src9 = s[Z[0]], D9 = P[Z[1]] || {}; if (!src9 || typeof src9 !== 'object') return; var q = {};
      Object.keys(D9).forEach(function (z) { var v = src9[z], d9 = D9[z]; if (typeof d9 === 'boolean' ? typeof v === 'boolean' : typeof d9 === 'number' ? isFinite(v) : typeof v === 'string' && (/^#/.test(d9) ? /^#[0-9a-fA-F]{6}$/.test(v) : /^[a-z0-9]{1,8}$/.test(v))) q[z] = typeof d9 === 'number' ? +v : v; });
      o[Z[0]] = q;
    });
    if (isFinite(s.rows)) o.rows = Math.max(6, Math.min(200, Math.round(+s.rows)));
    /* the ghost feed's options */
    if (s.gfo && typeof s.gfo === 'object') { var gq = {}, G9 = P.GFDEF || {}; Object.keys(G9).forEach(function (z) { var v = s.gfo[z]; if (typeof G9[z] === 'string' ? /^#[0-9a-fA-F]{6}$/.test(v) : typeof G9[z] === 'boolean' ? typeof v === 'boolean' : isFinite(v)) gq[z] = typeof G9[z] === 'number' ? +v : v; }); o.gfo = gq; }
    /* the measurers' options */
    if (s.et) o.et = true; if (s.eb) o.eb = true; if (s.bd) o.bd = true; if (s.lb === false) o.lb = false; ['bdc', 'lt', 'lbc'].forEach(function (z) { if (/^#[0-9a-fA-F]{6}$/.test(s[z])) o[z] = s[z]; }); if (isFinite(s.bdw)) o.bdw = Math.max(1, Math.min(4, +s.bdw)); if (isFinite(s.lfs)) o.lfs = Math.max(8, Math.min(28, +s.lfs)); if (s.mir) o.mir = true; if (s.flip) o.flip = true;
    /* TradingView's Gann square: its levels, fans and arcs (tick, colour, thickness, style), Ranges and ratio, a typed price/bar ratio */
    ['gql', 'gqf', 'gqa', 'gfl'].forEach(function (z) { if (Array.isArray(s[z])) o[z] = s[z].slice(0, 12).map(function (L) { L = L || {}; return { on: !!L.on, c: /^#[0-9a-fA-F]{6}$/.test(L.c) ? L.c : '#787b86', w: Math.max(1, Math.min(4, +L.w || 1)), d: [0, 1, 2].indexOf(L.d) >= 0 ? L.d : 0 }; }); });
    /* TradingView's long and short position settings */
    if (s.po && typeof s.po === 'object') {
      var q9 = s.po, po9 = {}, hx9 = /^#[0-9a-fA-F]{6}$/, cl9 = function (v, a, b) { return Math.max(a, Math.min(b, +v)); };
      if (+q9.acc > 0) po9.acc = cl9(q9.acc, 0, 1e15); if (+q9.lot > 0) po9.lot = cl9(q9.lot, 0, 1e12); if (isFinite(q9.rk) && +q9.rk >= 0) po9.rk = cl9(q9.rk, 0, 1e15); if (q9.ru === 'usd' || q9.ru === '%') po9.ru = q9.ru;
      if (+q9.lev > 0) po9.lev = cl9(q9.lev, 0, 1e6); if (isFinite(q9.qp)) po9.qp = Math.round(cl9(q9.qp, -1, 8));
      ['lc', 'sc', 'tc', 'tx'].forEach(function (z) { if (hx9.test(q9[z])) po9[z] = q9[z]; }); if (isFinite(q9.lw)) po9.lw = Math.round(cl9(q9.lw, 1, 4)); if ([0, 1, 2].indexOf(q9.ld) >= 0) po9.ld = q9.ld;
      ['sa', 'ta'].forEach(function (z) { if (isFinite(q9[z])) po9[z] = cl9(q9[z], 0, 1); }); if (isFinite(q9.fs)) po9.fs = Math.round(cl9(q9.fs, 8, 40));
      ['prl', 'cmp', 'asw'].forEach(function (z) { if (typeof q9[z] === 'boolean') po9[z] = q9[z]; });
      if (Array.isArray(q9.sts)) po9.sts = q9.sts.filter(function (v) { return (P.POST || []).indexOf(v) >= 0; });
      o.po = po9;
    }
    if (/^#[0-9a-fA-F]{6}$/.test(s.fx2)) o.fx2 = s.fx2; if (isFinite(s.fxa)) o.fxa = Math.max(0, Math.min(1, +s.fxa));
    if (s.fcs && typeof s.fcs === 'object') {
      var q8 = s.fcs, fc8 = {};
      Object.keys(P.FCDEF || {}).forEach(function (z) { if (z === 'sba') { if (isFinite(q8[z])) fc8[z] = Math.max(0, Math.min(1, +q8[z])); } else if (/^#[0-9a-fA-F]{6}$/.test(q8[z])) fc8[z] = q8[z]; });
      o.fcs = fc8;
    }
    if (s.rr === false) o.rr = false; if (s.gfb === false) o.gfb = false; if (isFinite(s.pbr) && +s.pbr > 0) o.pbr = +s.pbr;
    if (s.fan === false) o.fan = false; if (s.arc === false) o.arc = false; if (s.rev) o.rev = true; if (isFinite(s.pps) && +s.pps > 0) o.pps = +s.pps;     /* Gann square fixed */
    if (isFinite(s.fx) && isFinite(s.fy)) { o.fx = Math.max(0, Math.min(1, +s.fx)); o.fy = Math.max(0, Math.min(1, +s.fy)); }
    if (Array.isArray(s.tb)) o.tb = s.tb.slice(0, 20).map(function (r) { return (Array.isArray(r) ? r : []).slice(0, 10).map(function (v) { return String(v == null ? '' : v).slice(0, 60); }); }).filter(function (r) { return r.length; });
    if (Array.isArray(s.bp)) { var bp = s.bp.slice(0, 400).filter(function (q) { return Array.isArray(q) && q.length === 4 && q.every(function (v) { return isFinite(v); }); }).map(function (q) { return q.map(Number); }); if (bp.length > 1) o.bp = bp; }
    if (Array.isArray(s.lv)) { var lv = s.lv.slice(0, 24).map(Number).filter(function (v) { return isFinite(v) && v >= -10 && v <= 100; }); if (lv.length) o.lv = lv; }
    if (s.vr && typeof s.vr === 'object') { var vr0 = {}; [['S', 59], ['m', 59], ['h', 24], ['D', 366], ['W', 52], ['M', 12]].forEach(function (u) { var z = s.vr[u[0]]; if (Array.isArray(z) && isFinite(z[0]) && isFinite(z[1])) { var a = Math.max(1, Math.min(u[1], Math.round(+z[0]))), b = Math.max(a, Math.min(u[1], Math.round(+z[1]))); if (a !== 1 || b !== u[1]) vr0[u[0]] = [a, b]; } }); if (Object.keys(vr0).length) o.vr = vr0; }
    if (Array.isArray(s.hv)) { var hv = s.hv.filter(function (v) { return ['S', 'm', 'h', 'D', 'W', 'M'].indexOf(v) >= 0; }); if (hv.length) o.hv = hv; }
    var r = { id: String(x.id || P.uid()).slice(0, 20), k: x.k, pts: pts, s: o, lk: !!x.lk, hd: !!x.hd };
    /* the indicator pane a drawing belongs to (RSI, volume...): without it a line drawn on the RSI was moved onto the price pane at the next save and seemed erased */
    if (typeof x.pn === 'string' && /^[A-Za-z0-9_.-]{1,40}$/.test(x.pn)) r.pn = x.pn;
    if (isFinite(x.u) && +x.u > 0) r.u = +x.u;
    return r;
  }
  function csv() {
    var a = active(), bars = a.replay ? a.bars.slice(0, a.replay.i + 1) : a.bars; if (!bars.length) { toast(T('noData', { s: a.cfg.sym })); return; }
    var cols = [], vals = [];
    a.cfg.inds.forEach(function (x) { if (!I.DEF[x.id] || x.off) return; I.cur = a; var v = I.compute(x.id, bars, x.p); I.cur = null; Object.keys(v).forEach(function (k) { if (k === 'dir') return; cols.push(x.id + (Object.keys(x.p).length ? '(' + Object.keys(x.p).map(function (q) { return x.p[q]; }).join(' ') + ')' : '') + '.' + k); vals.push(v[k]); }); });
    var lines = ['time_utc,time_local,unix,open,high,low,close,volume' + (cols.length ? ',' + cols.join(',') : '')];
    bars.forEach(function (b, i) { lines.push(new Date(b.t * 1000).toISOString().replace('.000Z', 'Z') + ',' + csvq(fmtT(b.t, 'fulls')) + ',' + b.t + ',' + b.o + ',' + b.h + ',' + b.l + ',' + b.c + ',' + b.v + (vals.length ? ',' + vals.map(function (v) { return I.ok(v[i]) ? +v[i].toPrecision(12) : ''; }).join(',') : '')); });
    download('entekhab_' + fileSym(a.cfg.sym) + '_' + a.cfg.tf + '_' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + lines.join('\n') + '\n', 'text/csv');
    toast(T('csvDone', { n: loc(bars.length) }));
  }
  function csvq(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function fileSym(sym) { return String(P.pair ? P.pair(sym) : sym).replace(/[^A-Za-z0-9]+/g, '') || 'chart'; }
  function csvAll() {                                                  /* every chart of the layout in one file, a row per bar */
    var lines = ['symbol,timeframe,time_utc,time_local,unix,open,high,low,close,volume'], n = 0;
    cells.forEach(function (a) {
      var bars = a.replay ? a.bars.slice(0, a.replay.i + 1) : a.bars, sy = csvq(P.pair ? P.pair(a.cfg.sym) : a.cfg.sym);
      bars.forEach(function (b) { n++; lines.push(sy + ',' + a.cfg.tf + ',' + new Date(b.t * 1000).toISOString().replace('.000Z', 'Z') + ',' + csvq(fmtT(b.t, 'fulls')) + ',' + b.t + ',' + b.o + ',' + b.h + ',' + b.l + ',' + b.c + ',' + b.v); });
    });
    if (!n) { toast(T('noData', { s: '' })); return; }
    download('entekhab_layout_' + cells.length + 'charts_' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + lines.join('\n') + '\n', 'text/csv');
    toast(T('csvDone', { n: loc(n) }));
  }
  var KEYS = ['ek_pro', 'ek_pro_draw', 'ek_pro_alerts', 'ek_pro_layouts', 'ek_pro_tpl', 'ek_pro_watch', 'ek_pro_dpre'];
  function exportAll() { var o = { app: 'entekhab.net/market', v: 1, at: new Date().toISOString() }; KEYS.forEach(function (k) { o[k] = S.get(k, null); }); o.ek_pro = st; o.ek_pro_draw = DRAW; download('entekhab-market-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(o), 'application/json'); }
  function importAll() {
    var inp = h('<input type="file" accept="application/json,.json" hidden>'); d.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files[0]; inp.remove(); if (!f || f.size > 3e6) { toast(T('badFile')); return; }
      f.text().then(function (txt) {
        var o = JSON.parse(txt); if (!o || o.app !== 'entekhab.net/market') throw 0;
        confirmBox(T('importJson'), T('importQ'), function () {
          st = sane(o.ek_pro); DRAW = {};
          Object.keys(o.ek_pro_draw || {}).forEach(function (s) { if (SYM_RE.test(s) && Array.isArray(o.ek_pro_draw[s])) DRAW[s] = o.ek_pro_draw[s].map(cleanDraw).filter(Boolean); });
          ['ek_pro_alerts', 'ek_pro_layouts', 'ek_pro_tpl', 'ek_pro_watch'].forEach(function (k) { if (o[k] != null) S.set(k, o[k]); });
          save(); location.reload();
        });
      }).catch(function () { toast(T('badFile')); });
    };
    inp.click();
  }

  /* ---- snapshot, fullscreen, settings */
  function pngShot() {
    var a = active(), cv, noPos = !st.look.tSnap; P._noPos = noPos; if (noPos) a.drawer.update();
    try { cv = a.chart.takeScreenshot(true); } catch (e) { P._noPos = false; toast(T('snapErr')); return; }
    P._noPos = false; if (noPos) a.drawer.update();
    var out = d.createElement('canvas'), pad = 34; out.width = cv.width; out.height = cv.height + pad;
    var x = out.getContext('2d'); x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, out.width, out.height); x.drawImage(cv, 0, pad);
    x.fillStyle = '#f7931a'; x.font = '700 15px Vazirmatn, Tahoma, sans-serif'; x.textBaseline = 'middle';
    x.fillText(P.pair(a.cfg.sym) + ' · ' + tfLabel(a.cfg.tf) + ' · ' + fmtT(Math.floor(Date.now() / 1000)) + ' (' + tzLabel() + ')', 12, pad / 2);
    x.fillStyle = '#9a9a94'; x.textAlign = 'right'; x.fillText('entekhab.net/market', out.width - 12, pad / 2);
    out.toBlob(function (b) { if (b) download('entekhab_' + a.cfg.sym + '_' + a.cfg.tf + '_' + Date.now() + '.png', b, 'image/png'); });
  }
  function fullscreen() {
    var r = root;
    if (d.fullscreenElement) { d.exitFullscreen(); return; }
    if (r.requestFullscreen) r.requestFullscreen().catch(function () { r.classList.toggle('pm-fs'); fit(); }); else { r.classList.toggle('pm-fs'); fit(); }
  }
  /* TradingView's time-zone list (its own zones and Baghdad), each shown as «(UTC+3:30) Tehran» and ordered by its offset today */
  var TZS = ['local', 'UTC'].concat((function () {
    var L = 'Pacific/Honolulu America/Juneau America/Anchorage America/Los_Angeles America/Vancouver America/Phoenix America/Denver America/Chicago America/Mexico_City America/El_Salvador America/Bogota America/Lima America/New_York America/Toronto America/Caracas America/Halifax America/Santiago America/Argentina/Buenos_Aires America/Sao_Paulo Atlantic/Reykjavik Africa/Casablanca Europe/London Europe/Dublin Europe/Lisbon Africa/Lagos Africa/Tunis Europe/Amsterdam Europe/Belgrade Europe/Berlin Europe/Bratislava Europe/Brussels Europe/Budapest Europe/Copenhagen Europe/Luxembourg Europe/Madrid Europe/Malta Europe/Oslo Europe/Paris Europe/Prague Europe/Rome Europe/Stockholm Europe/Vienna Europe/Warsaw Europe/Zurich Africa/Cairo Africa/Johannesburg Asia/Jerusalem Asia/Nicosia Europe/Athens Europe/Bucharest Europe/Helsinki Europe/Riga Europe/Tallinn Europe/Vilnius Africa/Nairobi Asia/Baghdad Asia/Bahrain Asia/Kuwait Asia/Qatar Asia/Riyadh Europe/Istanbul Europe/Moscow Asia/Tehran Asia/Dubai Asia/Muscat Asia/Kabul Asia/Ashkhabad Asia/Karachi Asia/Almaty Asia/Colombo Asia/Kolkata Asia/Kathmandu Asia/Dhaka Asia/Yangon Asia/Bangkok Asia/Ho_Chi_Minh Asia/Jakarta Asia/Chongqing Asia/Hong_Kong Asia/Manila Asia/Shanghai Asia/Singapore Asia/Taipei Australia/Perth Asia/Seoul Asia/Tokyo Australia/Adelaide Australia/Brisbane Australia/Sydney Pacific/Norfolk Pacific/Auckland Pacific/Chatham Pacific/Fakaofo'.split(' ').filter(function (z) { try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return true; } catch (e) { return false; } });
    return L.map(function (z, i) { return [tzOff(z), i, z]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (a) { return a[2]; });
  })());
  function tzOff(z) {
    try { var p = new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: 'shortOffset' }).formatToParts(new Date()).filter(function (x) { return x.type === 'timeZoneName'; })[0].value.match(/GMT([+-])(\d+)(?::(\d+))?/); return p ? (p[1] === '-' ? -1 : 1) * (+p[2] * 60 + (+p[3] || 0)) : 0; } catch (e) { return 0; }
  }
  function tzLab(z) {
    if (z === 'local') return T('tzLocal'); if (z === 'UTC') return 'UTC';
    var m = tzOff(z), a = Math.abs(m), o = 'UTC' + (m < 0 ? '-' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + ('0' + a % 60).slice(-2) : '');
    return '(' + o + ') ' + z.split('/').pop().replace(/_/g, ' ');
  }
  function tzItems() { return TZS.map(function (z) { return { label: tzLab(z), on: st.tz === z, act: function () { setTZ(z); } }; }); }
  /* TradingView's price scale menu (Omid Dabbaghchi Mokri): reset, auto, lock to bar ratio, invert, the four scale
     modes, which side the scale sits on, and the full settings */
  function scaleMode(cell, m) { cells.forEach(function (c) { if (st.sync.tf || c === cell) c.cfg.scale.mode = m; }); cells.forEach(function (c) { c.applyPrec(); }); paintTop(); save(); }
  function scaleKey(cell, k) {
    var sc = cell.cfg.scale;
    if (k === 'inv') { sc.inv = sc.inv ? 0 : 1; cell.applyPrec(); save(); }
    else if (k === 'log') scaleMode(cell, sc.mode === 1 ? 0 : 1);
    else if (k === 'pct') scaleMode(cell, sc.mode === 2 ? 0 : 2);
    else if (k === 'auto') { sc.auto = sc.auto ? 0 : 1; cell.applyPrec(); paintTop(); save(); }
  }
  function scaleMenu(cell, ev) {
    var sc = cell.cfg.scale, L = st.look, left = L.pscale === 'left';
    function lock() { var on = !L.lock; if (on) { var lr = cell.lockCalc(); if (lr > 0) L.lockR = lr; } L.lock = on ? 1 : 0; applyLook(true); save(); }
    var items = [
      { label: T('scReset'), icon: 'rst', hint: 'Alt + R', act: function () { sc.auto = 1; cell.applyPrec(); try { cell.chart.priceScale(left ? 'left' : 'right').applyOptions({ autoScale: true }); } catch (e) { } paintTop(); save(); } },
      { sep: 1 },
      { label: T('scAutoFit'), on: !!sc.auto, act: function () { scaleKey(cell, 'auto'); } },
      { label: T('c2Lock'), on: !!L.lock, disabled: sc.mode !== 0, act: lock },
      { label: T('scInvert'), on: !!sc.inv, hint: 'Alt + I', act: function () { scaleKey(cell, 'inv'); } },
      { sep: 1 },
      { label: T('scNormal'), on: sc.mode === 0, act: function () { scaleMode(cell, 0); } },
      { label: T('scPct'), on: sc.mode === 2, hint: 'Alt + P', act: function () { scaleMode(cell, 2); } },
      { label: T('scIdx'), on: sc.mode === 3, act: function () { scaleMode(cell, 3); } },
      { label: T('scLog'), on: sc.mode === 1, hint: 'Alt + L', act: function () { scaleMode(cell, 1); } },
      { sep: 1 },
      { label: T(left ? 'scToRight' : 'scToLeft'), act: function () { L.pscale = left ? 'right' : 'left'; applyLook(true); save(); } },
      { sep: 1 },
      { label: T('scMore'), icon: 'gear', act: function () { if (st.active !== cell.i) setActive(cell.i); chartSettings('scales'); } }
    ];
    try { var hy = ev.clientY - cell.box.getBoundingClientRect().top, hi = P.alertHereItem && hy < cell.chart.panes()[0].getHeight() && P.alertHereItem(cell, cell.main.coordinateToPrice(hy)); if (hi) items.unshift(hi, { sep: 1 }); } catch (e) { }
    menu(cell.box, items, { cls: 'pm-tvm', at: { x: ev.clientX, y: ev.clientY } });
  }
  /* TradingView's time scale menu (Omid Dabbaghchi Mokri): reset the chart view, the time zone, the full settings */
  function timeMenu(cell, ev) {
    var items = [
      { label: T('ctxReset'), icon: 'rst', hint: 'Alt + R', act: function () { resetView(cell); } },
      { sep: 1 },
      { label: T('timezone'), hint: tzLab(st.tz), icon: 'time', sub: tzItems() },
      { sep: 1 },
      { label: T('scMore'), icon: 'gear', act: function () { if (st.active !== cell.i) setActive(cell.i); chartSettings('scales'); } }
    ];
    menu(cell.box, items, { cls: 'pm-tvm', at: { x: ev.clientX, y: ev.clientY } });
  }
  /* ---- the right-click menu, as on TradingView: what it offers depends on what is under the cursor */
  function cellMenu(cell, ev) {
    var r = cell.box.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    /* a right-click on a price scale opens that scale's own menu, as on TradingView */
    var rw0 = 0, lw0 = 0; try { rw0 = cell.chart.priceScale('right').width(); } catch (e) { } try { lw0 = cell.chart.priceScale('left').width(); } catch (e) { }
    if ((rw0 && ev.clientX >= r.right - rw0) || (lw0 && ev.clientX <= r.left + lw0)) { scaleMenu(cell, ev); return; }
    var th0 = 0; try { th0 = cell.chart.timeScale().height(); } catch (e) { }
    if (th0 && ev.clientY >= r.bottom - th0) { timeMenu(cell, ev); return; }
    var hit = null, price = null, items = [], sym = cell.cfg.sym, L = DRAW[sym] || [];
    try { hit = cell.drawer && cell.drawer.hit(x, y); } catch (e) { }
    try { price = cell.main ? cell.main.coordinateToPrice(y) : null; } catch (e) { }
    if (hit) {
      var dd = hit.d, nm = (dd.s && dd.s.nm) || T('t_' + dd.k);
      items.push({ head: nm });
      items.push({ label: T('settings'), icon: 'gear', act: function () { drawSettings(cell, cell.drawer.find(dd.id) || dd); } });
      items.push({ label: T('clone'), icon: 'copy', act: function () { cloneDrawing(cell, dd); } });
      items.push({ label: T(dd.lk ? 'unlock' : 'lock'), icon: dd.lk ? 'unlock' : 'lock', act: function () { mutate(sym, function (A) { A.forEach(function (z) { if (z.id === dd.id) z.lk = !z.lk; }); }); } });
      items.push({ label: T('hide'), icon: 'eyeoff', act: function () { mutate(sym, function (A) { A.forEach(function (z) { if (z.id === dd.id) z.hd = true; }); }); } });
      items.push({ label: T('alertOnDraw'), icon: 'bell', act: function () { if (P.alertDialog) P.alertDialog(cell, { draw: cell.drawer.find(dd.id) || dd }); } });
      items.push({ label: T('remove'), icon: 'trash', act: function () { removeDrawing(cell, dd.id); } });
      items.push({ sep: 1 });
    }
    /* an ODM level under the cursor */
    var oh = P.odmHit ? P.odmHit(cell, y) : null;
    if (oh) {
      items.push({ head: 'ODM · ' + oh.t + ' · ' + fmtP(sym, oh.p) });
      items.push({ label: T('ctxOpenOdm'), icon: 'long', act: function () { if (P.odmDialog) P.odmDialog(); } });
      if (P.odmExt && P.odmExt(cell) != null) items.push({ label: T(P.odmExt(cell) ? 'odExtOff' : 'odExt'), icon: 'extr', act: function () { P.odmToggleExt(); } });
      items.push({ label: T('ctxOdmHide'), icon: 'trash', act: function () { P.odmClear(cell, true); } });
      items.push({ sep: 1 });
    }
    /* an alert line under the cursor */
    var ah = null;
    if (!oh && P.alertLines) P.alertLines(sym).forEach(function (a) { var yy = null; try { yy = cell.main.priceToCoordinate(a.v); } catch (e) { } if (yy != null && Math.abs(yy - y) <= 6 && (!ah || Math.abs(yy - y) < ah.d)) ah = { a: a, d: Math.abs(yy - y) }; });
    if (ah) {
      items.push({ head: '🔔 ' + fmtP(sym, ah.a.v) });
      if (P.alertEdit) items.push({ label: T('al_edit'), icon: 'edit', act: function () { P.alertEdit(ah.a.id); } });
      items.push({ label: T('ctxAlDel'), icon: 'trash', act: function () { delAlertsUndo(function (z) { return z.id === ah.a.id; }); } });
      items.push({ sep: 1 });
    }
    /* inside the ODM position's box */
    var oz = !oh && P.odmZoneHit ? P.odmZoneHit(cell, x, y) : null;
    if (oz && !ah) {
      items.push({ head: 'ODM · ' + oz.t + ' · ' + fmtP(sym, oz.p) });
      items.push({ label: T('ctxOpenOdm'), icon: 'long', act: function () { if (P.odmDialog) P.odmDialog(); } });
      if (P.odmExt && P.odmExt(cell) != null) items.push({ label: T(P.odmExt(cell) ? 'odExtOff' : 'odExt'), icon: 'extr', act: function () { P.odmToggleExt(); } });
      items.push({ label: T('ctxOdmHide'), icon: 'trash', act: function () { P.odmClear(cell, true); } });
      items.push({ sep: 1 });
    }
    /* owner 2026-12-18: the chart's own part of the menu is TradingView's, row for row: Reset chart view · Copy price · Paste ·
       Lock vertical cursor line by time · Table view · Object tree · Chart template · Remove drawings · Remove indicators · Settings…
       (rows with no icon keep the icon's room, as on TradingView, so the words line up) */
    items.push({ label: T('ctxReset'), icon: 'rst', hint: 'Alt + R', act: function () { resetView(cell); } });
    items.push({ sep: 1 });
    if (price != null && isFinite(price)) {
      var pt = fmtP(sym, price), cp = pt.replace(/[^0-9.\-]/g, '');
      if (!cp || !isFinite(+cp)) cp = String(+price.toPrecision(10));
      items.push({ label: T('ctxCopyP', { p: pt }), icon: '-', act: function () { copyText(cp); } }); if (P.alertHereItem) items.push(P.alertHereItem(cell, price));
    }
    items.push({ label: T('ctxPaste'), icon: '-', hint: 'Ctrl + V', disabled: !dClip, act: function () { pasteDrawing(cell); } });
    items.push({ sep: 1 });
    var lx = x; try { lx = x - (cell.chart.priceScale('left').width() || 0); } catch (e) { }
    items.push({ label: T(cell._vlock != null ? 'ctxVUnlock' : 'ctxVLock'), icon: '-', act: function () { vlockSet(cell, cell._vlock != null ? null : vlockTime(cell, lx)); } });
    items.push({ sep: 1 });
    items.push({ label: T('ctxTable'), icon: '-', act: function () { tableView(cell); } });
    items.push({ label: T('objTree'), icon: '-', act: function () { setSide('obj'); } });
    items.push({ label: T('ctxTpl'), icon: '-', sub: tplItems(cell.box) });
    var nD = L.length, nI = cell.cfg.inds.length, nOdm = P.odmLinesShown ? P.odmLinesShown(cell) : 0, nOal = P.odmAlertCount ? P.odmAlertCount(sym) : 0, nAl = P.alertLines ? P.alertLines(sym).length : 0;
    if (nD || nI || nOdm || nOal || nAl) items.push({ sep: 1 });
    if (nD) items.push({ label: T(nD === 1 ? 'ctxRmDraw1' : 'ctxRmDraw', { n: nD }), icon: '-', act: function () { var n = (DRAW[sym] || []).length; mutate(sym, function (L2) { L2.length = 0; }); if (cell.drawer) cell.drawer.select(null); toast(T('ctxDrawGone', { n: n }), '', { label: T('undo'), act: doUndo }); } });
    if (nI) items.push({ label: T(nI === 1 ? 'ctxRmInd1' : 'ctxRmInd', { n: nI }), icon: '-', act: function () { removeInd(cell, cell.cfg.inds.slice()); } });
    /* Entekhab's own lines (ODM levels, price alerts) go the same way, under TradingView's two rows */
    if (nOdm || nOal) items.push({ label: T('ctxOdmLv'), icon: '-', act: function () { P.odmClear(cell, true); } });
    if (nAl) items.push({ label: T('ctxAlAll'), icon: '-', hint: String(nAl), act: function () { delAlertsUndo(function (a) { return P.isLineAlert ? P.isLineAlert(a, sym) : a.on && a.k === 'price' && a.sym === sym; }); } });
    items.push({ sep: 1 });
    items.push({ label: T('settings') + '…', icon: 'gear', act: function () { chartSettings('sym'); } });
    menu(cell.box, items, { at: { x: ev.clientX, y: ev.clientY }, touch: ev.pointerType === 'touch' || !!(ev.sourceCapabilities && ev.sourceCapabilities.firesTouchEvents) });
  }
  /* «Reset chart view» (Alt+R): the time scale back to its start and the prices back to auto */
  function resetView(cell) { try { cell.chart.timeScale().resetTimeScale(); } catch (e) { } cell.cfg.scale.auto = 1; cell.applyPrec(); paintTop(); save(); }
  /* «Lock vertical cursor line by time»: the bar time under the cursor (past the last bar it counts on in whole bars) */
  function vlockTime(cell, px) {
    var D = cell.disp, ts = cell.chart.timeScale(), lg = ts.coordinateToLogical(px); if (lg == null || !D.length) return null;
    lg = Math.round(lg); var sec = cell.tfSec() || 60, n = D.length - 1;
    return lg < 0 ? D[0].t + lg * sec : lg > n ? D[n].t + (lg - n) * sec : D[lg].t;
  }
  function vlockIdx(cell, t) {
    var D = cell.disp, n = D.length - 1, sec = cell.tfSec() || 60; if (n < 0) return null;
    if (t > D[n].t) return n + (t - D[n].t) / sec; if (t < D[0].t) return (t - D[0].t) / sec;
    var lo = 0, hi = n; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (D[m].t <= t) lo = m; else hi = m - 1; } return lo;
  }
  function vlockSet(cell, t) { cell._vlock = t; try { cell.chart.applyOptions({ crosshair: allOpts(cell).crosshair }); } catch (e) { } cell.ovl.update(); }   /* only the crosshair: the view must not move */
  /* «Table view»: the chart's bars as a table, newest first, as TradingView lists them */
  function tableView(cell) {
    var D = cell.disp || [], rows = D.slice(-500).reverse(), sym = cell.cfg.sym;
    var box = h('<div class="pm-tview" dir="ltr" style="max-height:62vh;overflow:auto;font-size:12px;font-variant-numeric:tabular-nums"><table style="width:100%;border-collapse:collapse"><thead></thead><tbody></tbody></table></div>');
    var th = '<tr>' + ['tvDate', 'tvOpen', 'tvHigh', 'tvLow', 'tvClose', 'tvChg', 'tvVol'].map(function (k, j) { return '<th style="position:sticky;top:0;background:var(--pm-bg,#131315);padding:6px 8px;text-align:' + (j ? 'right' : 'left') + ';font-weight:600;border-bottom:1px solid rgba(128,128,128,.3)">' + esc(T(k)) + '</th>'; }).join('') + '</tr>';
    $('thead', box).innerHTML = th;
    var td = 'padding:4px 8px;text-align:right;border-bottom:1px solid rgba(128,128,128,.12)';
    $('tbody', box).innerHTML = rows.map(function (b, i) {
      var pv = rows[i + 1], ch = pv && pv.c ? (b.c - pv.c) / pv.c * 100 : null, col = ch == null ? '' : ch >= 0 ? 'color:' + (st.look.up || '#26a69a') : 'color:' + (st.look.dn || '#ef5350');
      return '<tr><td style="' + td + ';text-align:left;white-space:nowrap">' + esc(fmtT(b.t)) + '</td><td style="' + td + '">' + esc(fmtP(sym, b.o)) + '</td><td style="' + td + '">' + esc(fmtP(sym, b.h)) + '</td><td style="' + td + '">' + esc(fmtP(sym, b.l)) + '</td><td style="' + td + '">' + esc(fmtP(sym, b.c)) + '</td><td style="' + td + ';' + col + '">' + (ch == null ? '' : (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%') + '</td><td style="' + td + '">' + (b.v != null && isFinite(b.v) ? Number(b.v).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '') + '</td></tr>';
    }).join('');
    modal(T('ctxTable') + ' · ' + (P.pair ? P.pair(sym) : sym) + ' · ' + tfLabel(cell.cfg.tf), box, { wide: true });
  }
  /* the "Remove from chart" part of the right-click menu: each thing on this chart can go one by one or all together,
     and each removal can be undone from the note that follows it */
  function delAlertsUndo(fn) {
    var gone = P.delAlerts ? P.delAlerts(fn) : []; if (!gone.length) return;
    toast(T('ctxAlGone', { n: gone.length }), '', { label: T('undo'), act: function () { P.putAlerts(gone); } });
  }
  function removeInd(cell, list) {
    var was = cell.cfg.inds.slice(), us = list.map(function (x) { return x.u; });
    cell.cfg.inds = cell.cfg.inds.filter(function (z) { return us.indexOf(z.u) < 0; }); cell.indsChanged();
    toast(list.length === 1 ? T('ctxRemoved', { x: indName(list[0]) }) : T('ctxIndsGone', { n: list.length }), '', { label: T('undo'), act: function () { cell.cfg.inds = was; cell.indsChanged(); } });
  }
  function drawLabel(sym, x) { var p0 = x.pts && x.pts[0]; return ((x.s && x.s.nm) || T('t_' + x.k)) + (p0 && isFinite(p0.p) ? ' · ' + fmtP(sym, p0.p) : '') + (x.hd ? ' · ' + T('hide') : ''); }
  function removeItems(cell, ev) {
    var sym = cell.cfg.sym, L = DRAW[sym] || [], I0 = cell.cfg.inds, o = [], at = { at: { x: ev.clientX, y: ev.clientY } };
    var nOdm = P.odmLinesShown ? P.odmLinesShown(cell) : 0, nOal = P.odmAlertCount ? P.odmAlertCount(sym) : 0, nAl = P.alertLines ? P.alertLines(sym).length : 0;
    o.push({ head: T('ctxRemoveH') });
    function back() { return { label: T('ctxBack'), icon: 'back', act: function () { cellMenu(cell, ev); } }; }
    if (I0.length === 1) o.push({ label: T('ctxRemoved1', { x: indName(I0[0]) }), icon: 'fx', act: function () { removeInd(cell, I0.slice()); } });
    else if (I0.length) o.push({ label: T('ctxIndOne'), icon: 'fx', hint: String(I0.length), act: function () {
      var it = [{ head: T('indicators') }];
      cell.cfg.inds.forEach(function (x) { it.push({ label: indName(x), icon: 'trash', act: function () { removeInd(cell, [x]); } }); });
      it.push({ sep: 1 }, { label: T('ctxAllInds', { n: cell.cfg.inds.length }), icon: 'trash', act: function () { removeInd(cell, cell.cfg.inds.slice()); } }, back());
      menu(cell.box, it, at);
    } });
    if (L.length === 1) o.push({ label: T('ctxRemoved1', { x: drawLabel(sym, L[0]) }), icon: 'pen', act: function () { removeDrawing(cell, L[0].id); toast(T('ctxRemoved', { x: drawLabel(sym, L[0]) }), '', { label: T('undo'), act: doUndo }); } });
    else if (L.length) o.push({ label: T('ctxDrwOne'), icon: 'pen', hint: String(L.length), act: function () {
      var it = [{ head: T('ctxDrwH') }];
      (DRAW[sym] || []).slice(-40).reverse().forEach(function (x) { it.push({ label: drawLabel(sym, x), icon: 'trash', act: function () { removeDrawing(cell, x.id); toast(T('ctxRemoved', { x: drawLabel(sym, x) }), '', { label: T('undo'), act: doUndo }); } }); });
      it.push({ sep: 1 }, { label: T('ctxAllDraw', { n: (DRAW[sym] || []).length }), icon: 'trash', act: function () { var n = (DRAW[sym] || []).length; mutate(sym, function (L2) { L2.length = 0; }); cell.drawer.select(null); toast(T('ctxDrawGone', { n: n }), '', { label: T('undo'), act: doUndo }); } }, back());
      menu(cell.box, it, at);
    } });
    if (nOdm || nOal) o.push({ label: T('ctxOdmLv'), icon: 'long', act: function () { P.odmClear(cell, true); } });
    if (nAl) o.push({ label: T('ctxAlAll'), icon: 'bell', hint: String(nAl), act: function () { delAlertsUndo(function (a) { return P.isLineAlert ? P.isLineAlert(a, sym) : a.on && a.k === 'price' && a.sym === sym; }); } });
    var any = L.length + I0.length + nOdm + nOal;
    if (any && (!!L.length + !!I0.length + !!(nOdm || nOal)) > 1) o.push({ label: T('ctxClearAll'), icon: 'trash', act: function () {
      confirmBox(T('ctxClearAll'), T('ctxClearQ', { s: P.pair ? P.pair(sym) : sym }), function () {
        if ((DRAW[sym] || []).length) { mutate(sym, function (L2) { L2.length = 0; }); if (cell.drawer) cell.drawer.select(null); }
        var was = cell.cfg.inds.slice(); if (was.length) { cell.cfg.inds = []; cell.indsChanged(); }
        var odg = P.delAlerts ? P.delAlerts(function (a) { return P.isOdmAlert(a, sym); }) : []; if (P.odmLinesShown && P.odmLinesShown(cell)) P.odmHide();
        toast(T('ctxCleared'), '', { label: T('undo'), act: function () { if (was.length) { cell.cfg.inds = was; cell.indsChanged(); } if (odg.length) P.putAlerts(odg); doUndo(); } });
      }, T('remove'));
    } });
    if (!any && !nOal && !nAl) o.push({ label: T('ctxNothing'), disabled: true });
    return o;
  }
  function cloneDrawing(cell, dd) {
    var sym = cell.cfg.sym, src = cell.drawer.find(dd.id) || dd, bars = cell.disp, step = bars.length > 1 ? (bars[bars.length - 1].t - bars[0].t) / Math.max(1, bars.length - 1) * 3 : 0;
    var copy = JSON.parse(JSON.stringify(src)); copy.id = P.uid(); copy.pts = copy.pts.map(function (q) { return { t: q.t + step, p: q.p }; }); copy.lk = false;
    mutate(sym, function (A) { A.push(copy); }); cell.drawer.select(copy.id); toast(T('cloned'));
  }
  function fmtP(sym, v) { return P.fmt(v, P.precFor ? P.precFor(sym, v) : null); }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast(T('copied')); }, function () { toast(t); });
    else toast(t);
  }

  /* ---- the chart's settings, TradingView's four tabs: symbol · scales · appearance · crosshair and mouse */
  /* ===================== TradingView's Settings: what each option does on the chart (2026-12-12) ===================== */
  function lum(hx) { var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hx || ''); return m ? 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16) : 128; }
  /* «Title»: the symbol's name, its description or its ticker */
  function symTitle(sym) { var L = st.look, In = P.inst(sym) || {}; if (L.sTm === 'ticker') return P.pair(sym, true) || P.pair(sym); if (L.sTm === 'desc') return In.name || P.pair(sym); return P.pair(sym); }
  /* the status line as TradingView writes it: the short title, then each input's value with a space between
     (on/off inputs are left out), e.g. «RSI 14 close SMA 14 2» */
  var TVSHORT = { rsi: 'RSI', macd: 'MACD', stoch: 'Stoch', srsi: 'Stoch RSI', bb: 'BB', sma: 'SMA', ema: 'EMA', atr: 'ATR', cci: 'CCI', mfi: 'MFI', willr: '%R', adx: 'DMI', obv: 'OBV',
    roc: 'ROC', mom: 'Mom', wma: 'WMA', hma: 'HMA', dema: 'DEMA', tema: 'TEMA', vwma: 'VWMA', smma: 'SMMA', alma: 'ALMA', lsma: 'LSMA', mgd: 'McGinley Dynamic', macross: 'MA Cross',
    ribbon: 'MA Ribbon', zz: 'ZigZag', piv: 'Pivots', env: 'Env', dc: 'DC', kc: 'KC', ichi: 'Ichimoku', psar: 'SAR', st: 'Supertrend', vwap: 'VWAP', alli: 'Alligator', fract: 'Fractals', ao: 'AO', ac: 'AC', uo: 'UO',
    ppo: 'PPO', tsi: 'TSI', trix: 'TRIX', cmo: 'ChandeMO', crsi: 'CRSI', fisher: 'Fisher', rvgi: 'RVGI', kst: 'KST', copp: 'Coppock', dpo: 'DPO', aroon: 'Aroon', vortex: 'VI', chop: 'CHOP',
    mass: 'MI', bbpow: 'BBP', adr: 'ADR', sd: 'StDev', bop: 'BOP', bbp: 'BB %B', bbw: 'BBW', hv: 'HV', rvi: 'RVI', cmf: 'CMF', adl: 'Accum/Dist', chosc: 'Chaikin Osc', efi: 'EFI', eom: 'EOM',
    pvt: 'PVT', vo: 'Volume Osc', vol: 'Volume' };
  function statusName(x, withInputs) {
    var D = I.DEF[x.id];
    if (!D || !D.tvb || !TVSHORT[x.id]) return withInputs ? indName(x) : indShort(x);
    if (!withInputs) return TVSHORT[x.id];
    var p = x.p || {}, vals = [];
    D.tv.forEach(function (u) { if (u[0] === 'g' || u[1] === 'b' || p[u[0]] == null) return; vals.push(tvVal(D, u[0], p[u[0]])); });
    return TVSHORT[x.id] + (vals.length ? ' ' + vals.join(' ') : '');
  }
  function indShort(x) { return indName(x).replace(/\s*\([^()]*\)\s*$/, ''); }
  /* «Date format» and «Day of week on labels», in the calendar and time zone the chart already uses */
  function dateStr(t, f) {
    var L = st.look; f = f || L.dfmt; var wd = L.dow ? fmtT(t, 'wd') + ' ' : '';
    if (f === 'auto') return wd + fmtT(t, 'date');
    var q = {}; try { dtf(f === 'dMy' || f === 'Mdy' ? 'pS' : 'pN').formatToParts(new Date(t * 1000)).forEach(function (p) { q[p.type] = p.value; }); } catch (e) { return wd + fmtT(t, 'date'); }
    var y = q.year || '', m = q.month || '', dd = q.day || '';
    return wd + (f === 'dMy' ? dd + ' ' + m + " '" + y.slice(-2) : f === 'Mdy' ? m + ' ' + dd + ', ' + y : f === 'dmy' ? dd + '-' + m + '-' + y : f === 'mdy' ? m + '/' + dd + '/' + y : y + '-' + m + '-' + dd);
  }
  /* where Buy or Sell put a position (the «Execution marks»); kept apart from the workspace so nothing else changes */
  function execList() { var o = S.get('ek_exec', {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  function execAdd(sym, side, p, t) { var o = execList(), a = (o[sym] || []).slice(-49); a.push({ s: side, p: +p, t: t }); o[sym] = a; S.set('ek_exec', o); }
  function bsbHtml() {
    return '<div class="pm-bsb" dir="ltr"><button type="button" class="pm-bss" data-bs="sell"><b></b><small>' + esc(T('tdSell')) + '</small></button><span class="pm-bssp"></span>' +
      '<button type="button" class="pm-bsbb" data-bs="buy"><b></b><small>' + esc(T('tdBuy')) + '</small></button></div>';
  }
  P.tradeLook = function () { return st.look; };
  P.lastOf = function (sym) { for (var i = 0; i < cells.length; i++) { var c = cells[i]; if (c.cfg.sym === sym && c.disp.length) return c.disp[c.disp.length - 1].c; } return null; };
  P.tickOf = function (sym) { for (var i = 0; i < cells.length; i++) if (cells[i].cfg.sym === sym) return Math.pow(10, -cells[i].prec()); return 0; };
  /* «Execution sound»: five short tones made in the page, no sound files */
  var ACX = null;
  P.tone = function (kind, vol) {
    try { ACX = ACX || new (window.AudioContext || window.webkitAudioContext)(); if (ACX.state === 'suspended') ACX.resume(); } catch (e) { return; }
    var c = ACX, v = Math.max(0, Math.min(1, (vol == null ? 50 : vol) / 100)) * 0.3; if (!(v > 0.0002)) return;
    var N = { thin: [[1568, 0, 0.09]], bell: [[880, 0, 0.6], [1320, 0, 0.4]], pop: [[420, 0, 0.08]], chime: [[1046, 0, 0.25], [1318, 0.12, 0.32]], ding: [[1318, 0, 0.4]] }[kind] || [[1568, 0, 0.09]];
    N.forEach(function (n) {
      var o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + n[1];
      o.type = kind === 'pop' ? 'triangle' : 'sine'; o.frequency.value = n[0]; o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[2]); o.start(t0); o.stop(t0 + n[2] + 0.03);
    });
  };
  /* «Bid and ask» (and the prices on Buy and Sell): Binance's best bid and ask, read every 3 seconds while a chart needs them.
     Only for Binance's USDT pairs shown in USDT; everywhere else the last price stands in. */
  var BA = {}, baT = null;
  function baOk(cell) {
    var In = P.inst(cell.cfg.sym) || {}, F = cell.feed, src = F && F.src;
    return !cell.replay && !cell.blind && In.kind === 'usdt' && (!src || src === 'binance' || src === 'store') && (!cell.cfg.ex || cell.cfg.ex === 'binance') && (!P.fx || P.fx.cur() === 'USD');
  }
  function baPoll() {
    var need = {}; cells.forEach(function (c) { if (baOk(c) && (st.look.bam !== 'h' || st.look.sBuy)) need[c.cfg.sym] = 1; });
    var ks = Object.keys(need); if (!ks.length || d.hidden) { baT = ks.length ? setTimeout(baPoll, 6000) : null; return; }
    ks.forEach(function (sym) {
      fetch('https://data-api.binance.vision/api/v3/ticker/bookTicker?symbol=' + encodeURIComponent(sym + 'USDT')).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !(+j.bidPrice > 0) || !(+j.askPrice > 0)) return; BA[sym] = { b: +j.bidPrice, a: +j.askPrice };
        cells.forEach(function (c) { if (c.cfg.sym === sym) { c.baUpd(); c.tickHooks(); } });
      }).catch(function () { });
    });
    baT = setTimeout(baPoll, 3000);
  }
  function baStart() { if (!baT) baT = setTimeout(baPoll, 30); }
  /* the site's own layers, switched from Settings › Events for every chart at once */
  function lyOn(id) { var a = active(); return !!(a && a.cfg.inds.some(function (x) { return x.id === id && !x.off; })); }
  function lySet(id, on) {
    cells.forEach(function (c) {
      var has = c.cfg.inds.filter(function (x) { return x.id === id; });
      if (on) { if (!has.length) c.cfg.inds.push({ id: id, p: {}, u: P.uid() }); else has.forEach(function (x) { delete x.off; }); }
      else c.cfg.inds = c.cfg.inds.filter(function (x) { return x.id !== id; });
      c.indsChanged();
    });
  }
  /* «News notification»: a note when a new headline about a coin on screen arrives (checked every 5 minutes) */
  var NWT = null;
  function newsPoll() {
    clearTimeout(NWT); NWT = null; if (!st.look.newsN) return;
    NWT = setTimeout(newsPoll, 300000);
    P.getJSON('/data/news.json?v=' + Math.floor(Date.now() / 3e5)).then(function (j) {
      if (!j || !Array.isArray(j.items)) return;
      var seen = S.get('ek_news_seen', null), first = !Array.isArray(seen), want = {}; if (first) seen = [];
      cells.forEach(function (c) { want[newsBase(c.cfg.sym)] = 1; });
      var fresh = j.items.filter(function (it) { return it && Array.isArray(it.coins) && it.coins.some(function (k) { return want[k]; }) && seen.indexOf(it.link || it.title) < 0; });
      fresh.forEach(function (it) { seen.push(it.link || it.title); }); if (seen.length > 400) seen = seen.slice(-400); S.set('ek_news_seen', seen);
      if (first || !fresh.length) return;
      var it = fresh[0];
      toast('📰 ' + newsTitle(it) + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ')' : ''), 'long', { label: T('c2Read'), act: function () { newsBox(fresh.slice(0, 6)); } });
    }).catch(function () { });
  }
  setTimeout(newsPoll, 8000);
  /* Buy and Sell on the chart. Nothing here reaches an exchange: they put a long or short position drawing on the chart
     at the ask or bid (the last price elsewhere), as the site's paper trade. With one-click trading off, Buy and Sell
     pick the long or short tool so the position is placed by hand. */
  function tradeAt(cell, side) {
    if (cell.blind || cell.replay) { toast(T('tdNoRep')); return; }
    if (!st.look.t1c) { setActive(cell.i); setTool(side === 'buy' ? 'long' : 'short'); if (!st.look.tRej) toast(T('td1cOff')); return; }
    placePos(cell, side);
  }
  function placePos(cell, side, price) {
    var p = price != null ? price : cell.sidePrice(side), D = cell.disp; if (!(p > 0) || !D.length || !cell.drawer) return;
    var t = D[D.length - 1].t, k = side === 'buy' ? 'long' : 'short', sgn = k === 'long' ? 1 : -1, span = 24 * cell.tfSec(), dr = cell.drawer;
    setActive(cell.i);
    dr.cur = { id: P.uid(), k: k, pts: [{ t: t, p: p }, { t: t + span, p: p * (1 + sgn * 0.02) }, { t: t + span, p: p * (1 - sgn * 0.02) }], s: dr.style(k) };   /* risk/reward 1, as TradingView */
    dr.finish(); execAdd(cell.cfg.sym, side, p, t); cell.marks();
    if (st.look.tSnd) P.tone(st.look.tSound, st.look.tVol);
    if (!st.look.tRej) toast(T(side === 'buy' ? 'tdDoneB' : 'tdDoneS', { p: cell.fmt(p) }));
  }

  Cell.prototype.scaleTitle = function () {
    var L = st.look; if (this.blind) return ''; var o = [];
    if (L.sName) o.push(P.pair(this.cfg.sym, true) || P.pair(this.cfg.sym));
    if (L.symV === 'pct') { var tk = P.tickers && P.tickers.d[this.cfg.sym], D = this.disp, n = D.length, ch = tk && tk.chg != null ? +tk.chg : n > 1 ? (D[n - 1].c / D[n - 2].c - 1) * 100 : null; if (ch != null && isFinite(ch)) o.push((ch >= 0 ? '+' : '') + ch.toFixed(2) + '%'); }
    return o.join(' ');
  };
  Cell.prototype.plReset = function () { if (this._plm !== this.main) { this._plm = this.main; this._hiL = this._loL = this._bidL = this._askL = null; this._hlk = this._bak = null; } };
  Cell.prototype.extras = function () {
    if (!this.main) return; this.plReset(); this.hlUpd(); this.baUpd(); this.lockUpd(); this.chromeUpd();
    if (baOk(this) && (st.look.bam !== 'h' || st.look.sBuy)) baStart();
  };
  Cell.prototype.chromeUpd = function () {
    var self = this;
    if (!this._puH) { this._puH = 1; this.el.addEventListener('pointerup', function () { setTimeout(function () { self.paneUpd(); }, 60); }); }
    this.scw(); this.navUpd(); this.paneUpd(); this.tcSched();
  };
  Cell.prototype.tickHooks = function () {
    if (!this.main) return;
    var t = this.scaleTitle(); if (t !== this._stt) { this._stt = t; try { this.main.applyOptions({ title: t }); } catch (e) { } }
    this.hlUpd();
    var bs = $('.pm-bsb', this.el);
    if (bs) {
      var q = this.sidePrice('sell'), r = this.sidePrice('buy'), sb = $('[data-bs=sell] b', bs), bb = $('[data-bs=buy] b', bs), sp = $('.pm-bssp', bs), ba = BA[this.cfg.sym];
      if (sb) sb.textContent = q ? this.fmt(q) : '—'; if (bb) bb.textContent = r ? this.fmt(r) : '—';
      if (sp) sp.textContent = ba && baOk(this) ? this.fmt(ba.a - ba.b) : '';
    }
  };
  Cell.prototype.sidePrice = function (side) { var ba = BA[this.cfg.sym], D = this.disp; if (ba && baOk(this)) return side === 'buy' ? ba.a : ba.b; return D.length ? D[D.length - 1].c : null; };
  Cell.prototype.legendHooks = function () {
    var self = this, leg = $('.pm-leg', this.el), L = st.look; if (!leg) return;
    leg.classList.toggle('pm-lbg', !!L.iBg); leg.style.setProperty('--pm-lbga', String(L.iBga / 100));
    $$('.pm-bsb button', leg).forEach(function (b) {
      var sd = b.getAttribute('data-bs');
      b.onmouseenter = function () { var p = self.sidePrice(sd); if (p) { self._proj = { side: sd, p: p }; self.ovl.update(); } };
      b.onmouseleave = function () { self._proj = null; self.ovl.update(); };
      b.onclick = function (e) { e.stopPropagation(); self._proj = null; self.ovl.update(); tradeAt(self, sd); };
    });
    if (L.wm === 2 && this._wmR !== !!this.replay) { this._wmR = !!this.replay; setWatermark(this); }
    this.tickHooks();
  };
  /* «High and low»: the highest and lowest price on screen, on the scale (and as lines) */
  Cell.prototype.hlUpd = function () {
    var L = st.look, m = this.main; if (!m) return; this.plReset();
    var D = this.disp, r = this.chart.timeScale().getVisibleLogicalRange();
    if (!L.hilo || this.blind || !D.length || !r) { if (this._hiL) { try { m.removePriceLine(this._hiL); m.removePriceLine(this._loL); } catch (e) { } this._hiL = this._loL = null; this._hlk = null; } return; }
    var a = Math.max(0, Math.floor(r.from)), z = Math.min(D.length - 1, Math.ceil(r.to)), hi = -Infinity, lo = Infinity;
    for (var i = a; i <= z; i++) { if (D[i].h > hi) hi = D[i].h; if (D[i].l < lo) lo = D[i].l; }
    if (!isFinite(hi) || !isFinite(lo)) return;
    var col = L.hlc || L.text, k = hi + '|' + lo + '|' + col + '|' + L.hilo; if (k === this._hlk && this._hiL) return; this._hlk = k;
    var o = { color: col, lineWidth: 1, lineStyle: 2, lineVisible: L.hilo === 2, axisLabelVisible: true };
    if (this._hiL) { this._hiL.applyOptions(Object.assign({ price: hi, title: 'H' }, o)); this._loL.applyOptions(Object.assign({ price: lo, title: 'L' }, o)); }
    else { this._hiL = m.createPriceLine(Object.assign({ price: hi, title: 'H' }, o)); this._loL = m.createPriceLine(Object.assign({ price: lo, title: 'L' }, o)); }
  };
  Cell.prototype.baUpd = function () {
    var L = st.look, m = this.main; if (!m) return; this.plReset();
    var ba = BA[this.cfg.sym], on = L.bam !== 'h' && ba && baOk(this);
    if (!on) { if (this._bidL) { try { m.removePriceLine(this._bidL); m.removePriceLine(this._askL); } catch (e) { } this._bidL = this._askL = null; this._bak = null; } return; }
    var k = ba.b + '|' + ba.a + '|' + L.bam + '|' + L.bidc + L.askc; if (k === this._bak && this._bidL) return; this._bak = k;
    var lv = L.bam === 'vl', ob = { price: ba.b, color: L.bidc, lineWidth: 1, lineStyle: 0, lineVisible: lv, axisLabelVisible: true, title: T('c2Bid') }, oa = { price: ba.a, color: L.askc, lineWidth: 1, lineStyle: 0, lineVisible: lv, axisLabelVisible: true, title: T('c2Ask') };
    if (this._bidL) { this._bidL.applyOptions(ob); this._askL.applyOptions(oa); } else { this._bidL = m.createPriceLine(ob); this._askL = m.createPriceLine(oa); }
  };
  /* «Lock price to bar ratio»: the price span on screen follows the number of bars, so zooming keeps the same slope */
  Cell.prototype.lockGeo = function () {
    var ts = this.chart.timeScale(), r = ts.getVisibleLogicalRange(), W = ts.width(), pn = this.chart.panes()[0], H = pn && pn.getHeight ? pn.getHeight() : 0, ps = this.main && this.main.priceScale(), vr = ps && ps.getVisibleRange ? ps.getVisibleRange() : null;
    return r && W > 0 && H > 0 && vr ? { N: r.to - r.from, W: W, H: H, ps: ps, vr: vr } : null;
  };
  Cell.prototype.lockCalc = function () { var g = this.lockGeo(); return g && g.N > 0 ? +((g.vr.to - g.vr.from) / g.H / (g.N / g.W)).toPrecision(6) : 0; };
  Cell.prototype.lockUpd = function () {
    var L = st.look; if (!L.lock || !(L.lockR > 0) || this.cfg.scale.mode !== 0 || !this.main) return;
    var g = this.lockGeo(); if (!g) return;
    var span = L.lockR * g.N / g.W * g.H, mid = (g.vr.from + g.vr.to) / 2; if (!(span > 0) || Math.abs((g.vr.to - g.vr.from) - span) / span < 0.002) return;
    try { g.ps.setAutoScale(false); g.ps.setVisibleRange({ from: mid - span / 2, to: mid + span / 2 }); } catch (e) { }
  };
  /* the corner of the price scale: the currency («Currency and Unit») and the A and L buttons («Scale modes») */
  Cell.prototype.scw = function () {
    var L = st.look, el = this._scw, self = this;
    if ((L.sCur === 'hidden' && L.sAL === 'hidden') || L.pscale === 'none') { if (el) el.hidden = true; return; }
    if (!el) {
      el = this._scw = h('<div class="pm-scw" dir="ltr"><span class="pm-scc"></span><span class="pm-scal"><button type="button" data-m="a" title="' + esc(T('scAuto')) + '">A</button><button type="button" data-m="l" title="' + esc(T('scLog')) + '">L</button></span></div>');
      this.el.appendChild(el);
      $$('button', el).forEach(function (b) { b.onpointerdown = function (e) { e.stopPropagation(); }; b.onclick = function (e) { e.stopPropagation(); var sc = self.cfg.scale; if (b.getAttribute('data-m') === 'a') sc.auto = sc.auto ? 0 : 1; else sc.mode = sc.mode === 1 ? 0 : 1; self.applyPrec(); paintTop(); save(); }; });
    }
    el.hidden = false;
    var side = L.pscale === 'left' ? 'left' : 'right', w = 0, th = 0; try { w = this.chart.priceScale(side).width(); th = this.chart.timeScale().height(); } catch (e) { }
    el.style.width = Math.max(30, w) + 'px'; el.style.bottom = (th + 2) + 'px'; el.style.left = side === 'left' ? '0px' : ''; el.style.right = side === 'left' ? '' : '0px';
    var c = $('.pm-scc', el), al = $('.pm-scal', el), sc = this.cfg.scale;
    c.className = 'pm-scc pm-v-' + L.sCur; c.textContent = this.blind ? '' : symCur(this.cfg.sym); c.hidden = !c.textContent; c.style.background = L.bg2 || L.bg || '';
    al.className = 'pm-scal pm-v-' + L.sAL; $('[data-m=a]', el).classList.toggle('on', !!sc.auto); $('[data-m=l]', el).classList.toggle('on', sc.mode === 1);
    /* as on TradingView, with indicator panes under the price the label sits at the foot of the price pane, not under the last pane */
    var p0 = 0; try { var pz = this.chart.panes(); if (pz.length > 1 && pz[0].getHeight) p0 = pz[0].getHeight(); } catch (e) { }
    if (p0) { el.style.bottom = ''; el.style.top = Math.max(0, p0 - el.offsetHeight - 2) + 'px'; } else el.style.top = '';
  };
  /* as on TradingView, the currency label steps aside while the last-price label (with its change and countdown) sits on it */
  Cell.prototype.scOver = function () {
    var el = this._scw, c = el && !el.hidden && $('.pm-scc', el); if (!c) return;
    var hide = false, D = this.disp, b = D && D[D.length - 1];
    if (b && this.main && st.look.lastLab && !this.blind) {
      try {
        var y = this.main.priceToCoordinate(b.c), fs = (this.chart.options().layout || {}).fontSize || 12;
        if (y != null) {
          var rows = (st.look.lpct && D.length > 1 && !this.replay ? 1 : 0) + (this._cd && this._cd.txt ? 1 : 0);
          var top0 = this.chart.chartElement().getBoundingClientRect().top, r = c.getBoundingClientRect();
          var lt = top0 + y - fs * 0.8, lb = top0 + y + fs * 1.6 * rows + fs * 0.8;
          hide = r.height > 0 && lb > r.top && lt < r.bottom;
        }
      } catch (e) { }
    }
    if (c.style.visibility !== (hide ? 'hidden' : '')) c.style.visibility = hide ? 'hidden' : '';
  };
  /* «Plus button»: a + on the price scale at the crosshair: an alert, a line or a position at that price */
  Cell.prototype.plusMove = function (p) {
    var L = st.look, el = this._plus, self = this;
    if (!L.plus || this.blind || L.pscale === 'none' || !this.main) { if (el) el.hidden = true; return; }
    if (!el) {
      el = this._plus = h('<button type="button" class="pm-plus" aria-label="+" hidden>+</button>'); this.el.appendChild(el);
      el.onpointerdown = function (e) { e.stopPropagation(); };
      el.onclick = function (e) {
        e.stopPropagation(); var pr = el._p, sym = self.cfg.sym; if (pr == null) return;
        menu(el, [{ head: self.fmt(pr) },
          { label: T('ctxAlert'), icon: 'bell', act: function () { if (P.alertDialog) P.alertDialog(self, { price: pr }); } },
          { label: T('ctxHline'), icon: 'hline', act: function () { var t = self.disp.length ? self.disp[Math.max(0, self.disp.length - 20)].t : Math.floor(Date.now() / 1000); mutate(sym, function (A) { A.push({ id: P.uid(), k: 'hline', pts: [{ t: t, p: pr }], s: Object.assign({ c: '#f7931a', w: 1, d: 0, x: '' }, lastStyle || {}) }); }); } },
          { label: T('tdBuy') + ' · ' + self.fmt(pr), icon: 'long', act: function () { placePos(self, 'buy', pr); } },
          { label: T('tdSell') + ' · ' + self.fmt(pr), icon: 'short', act: function () { placePos(self, 'sell', pr); } }]);
      };
    }
    clearTimeout(this._plT);
    var pn = this.chart.panes()[0], H = pn && pn.getHeight ? pn.getHeight() : 0;
    if (!p || !p.point || p.point.y > H) { this._plT = setTimeout(function () { if (!el.matches(':hover') && !openMenu) el.hidden = true; }, 1200); return; }
    var pr = this.main.coordinateToPrice(p.point.y); if (pr == null) return;
    el._p = pr; el.hidden = false;
    var side = L.pscale === 'left' ? 'left' : 'right', w = 0; try { w = this.chart.priceScale(side).width(); } catch (e) { }
    el.style.top = Math.round(this.box.offsetTop + p.point.y - 9) + 'px';
    if (side === 'left') { el.style.left = (w + 1) + 'px'; el.style.right = ''; } else { el.style.right = (w + 1) + 'px'; el.style.left = ''; }
  };
  /* «Navigation» buttons: zoom out, zoom in, scroll, reset */
  Cell.prototype.navUpd = function () {
    var L = st.look, el = this._nav, self = this;
    if (L.navb === 'hidden') { if (el) el.hidden = true; return; }
    if (!el) {
      el = this._nav = h('<div class="pm-navb" dir="ltr"><button type="button" data-n="zo" title="' + esc(T('c2ZoomOut')) + '">−</button><button type="button" data-n="zi" title="' + esc(T('c2ZoomIn')) + '">+</button>' +
        '<button type="button" data-n="l" title="' + esc(T('c2ScrollL')) + '">‹</button><button type="button" data-n="r" title="' + esc(T('c2ScrollR')) + '">›</button><button type="button" data-n="rs" title="' + esc(T('ctxReset')) + '">⟲</button>' +
        '<button type="button" data-n="mx" title="' + esc(T('kb_maxc')) + '">⤢</button></div>');
      this.el.appendChild(el);
      $$('button', el).forEach(function (b) {
        b.onpointerdown = function (e) { e.stopPropagation(); };
        b.onclick = function (e) {
          e.stopPropagation(); var ts = self.chart.timeScale(), k = b.getAttribute('data-n'), o = ts.options(); if (k === 'mx') { toggleMax(self); return; }
          if (k === 'zi' || k === 'zo') ts.applyOptions({ barSpacing: Math.max(0.5, Math.min(300, o.barSpacing * (k === 'zi' ? 1.25 : 0.8))) });
          else if (k === 'l' || k === 'r') ts.scrollToPosition(ts.scrollPosition() + (k === 'l' ? -10 : 10), true);
          else { ts.applyOptions({ barSpacing: st.look.space, rightOffset: st.look.roff }); ts.scrollToRealTime(); self.cfg.scale.auto = 1; self.applyPrec(); paintTop(); save(); }
        };
      });
    }
    el.hidden = false; el.className = 'pm-navb pm-v-' + L.navb; $('[data-n=mx]', el).hidden = cells.length < 2;
    var th = 0; try { th = this.chart.timeScale().height(); } catch (e) { } el.style.bottom = (th + 24) + 'px';
  };
  /* «Pane» buttons: move an indicator pane up or down, make it fill the chart, fold it, remove it */
  Cell.prototype.paneMap = function () { var self = this, m = []; this.cfg.inds.forEach(function (x) { var r = self.series[x.u]; if (!r || x.off || !(r.pane > 0)) return; (m[r.pane] = m[r.pane] || []).push(x); }); return m; };
  Cell.prototype.paneStretch = function () {
    var ps = this.chart.panes(), mx = this._pmax, col = this._pcol || {}, map = this.paneMap();
    if (mx != null && mx >= ps.length) mx = this._pmax = null;
    try { ps.forEach(function (pn, k) { var folded = k > 0 && map[k] && col[map[k][0].u]; pn.setStretchFactor(mx != null ? (k === mx ? 1000 : 0.02) : folded ? 0.02 : k === 0 ? (ps.length > 2 ? 2.4 : 3) : 1); }); } catch (e) { }
  };
  Cell.prototype.paneUpd = function () {
    var L = st.look, self = this, box = this._pbx, ps = this.chart.panes();
    this.plgPos(); this.scw();
    if (L.paneb === 'hidden' || ps.length < 2) { if (box) { box.innerHTML = ''; box._h = ''; } return; }
    if (!box) { box = this._pbx = h('<div class="pm-pbx"></div>'); this.el.appendChild(box); }
    box.className = 'pm-pbx pm-v-' + L.paneb;
    var map = this.paneMap(), cr = this.el.getBoundingClientRect(), sw = 0, col = this._pcol = this._pcol || {}; try { sw = this.chart.priceScale(L.pscale === 'left' ? 'left' : 'right').width(); } catch (e) { }
    function b(a, t, s) { return '<button type="button" data-a="' + a + '" title="' + esc(T(t)) + '" aria-label="' + esc(T(t)) + '">' + s + '</button>'; }
    var html = '';
    ps.forEach(function (pn, k) {
      var he = pn.getHTMLElement && pn.getHTMLElement(); if (!he) return; var r = he.getBoundingClientRect(); if (!r.height) return;
      var xs = map[k] || [], fold = xs[0] && col[xs[0].u];
      if (k > 0 && !xs.length) return;
      html += '<div class="pm-pb" dir="ltr" data-k="' + k + '" style="top:' + Math.round(r.top - cr.top + 3) + 'px;' + (L.pscale === 'left' ? 'left' : 'right') + ':' + Math.round(sw + 6) + 'px">' +
        (k > 1 ? b('up', 'c2PUp', '↑') : '') + (k > 0 && k < ps.length - 1 ? b('dn', 'c2PDn', '↓') : '') + b(self._pmax === k ? 'rst' : 'max', self._pmax === k ? 'c2PRst' : 'c2PMax', self._pmax === k ? '❐' : '⛶') +
        (k > 0 ? b(fold ? 'exp' : 'col', fold ? 'c2PExp' : 'c2PCol', fold ? '▢' : '▁') + b('del', 'remove', '✕') : '') + '</div>';
    });
    if (box._h === html) return; box._h = html; box.innerHTML = html;
    $$('.pm-pb button', box).forEach(function (bt) {
      bt.onpointerdown = function (e) { e.stopPropagation(); };
      bt.onclick = function (e) {
        e.stopPropagation(); var k = +bt.parentNode.getAttribute('data-k'), a = bt.getAttribute('data-a'), m2 = self.paneMap(), xs = m2[k] || [];
        if (a === 'max') self._pmax = k; else if (a === 'rst') self._pmax = null;
        else if (a === 'col' || a === 'exp') xs.forEach(function (x) { if (a === 'col') col[x.u] = 1; else delete col[x.u]; });
        else if (a === 'del') { var us = xs.map(function (x) { return x.u; }); self.cfg.inds = self.cfg.inds.filter(function (x) { return us.indexOf(x.u) < 0; }); self._pmax = null; self.indsChanged(); return; }
        else if (a === 'up' || a === 'dn') {
          var j = a === 'up' ? k - 1 : k + 1, grp = [], gi = k - 1, gj = j - 1;
          for (var q = 1; q < m2.length; q++) grp.push(m2[q] || []);
          if (gj < 0 || gj >= grp.length) return; var tmp = grp[gi]; grp[gi] = grp[gj]; grp[gj] = tmp;
          var inPane = {}; grp.forEach(function (g) { g.forEach(function (x) { inPane[x.u] = 1; }); });
          self.cfg.inds = self.cfg.inds.filter(function (x) { return !inPane[x.u]; }).concat([].concat.apply([], grp)); self._pmax = null; self.indsChanged(); return;
        }
        self.paneStretch(); box._h = ''; setTimeout(function () { self.paneUpd(); }, 60);
      };
    });
  };
  /* «Trading controls» and «Reverse position button»: on each position's entry line, reverse it or close it */
  Cell.prototype.tcSched = function () { var self = this; if (this._tcR) return; this._tcR = requestAnimationFrame(function () { self._tcR = 0; self.tcUpd(); }); };
  Cell.prototype.tcUpd = function () {
    var L = st.look, box = this._tcb, self = this, list = (DRAW[this.cfg.sym] || []).filter(function (dd) { return (dd.k === 'long' || dd.k === 'short') && dd._g && dd._g.pos && !dd.hd; });
    if (!L.tPos || L.tCtl === 'hidden' || !list.length || this.blind) { if (box) { box.innerHTML = ''; box._h = ''; } return; }
    if (!box) { box = this._tcb = h('<div class="pm-tcb"></div>'); this.el.appendChild(box); }
    box.className = 'pm-tcb pm-v-' + L.tCtl;
    var lw = 0; if (L.pscale === 'left' || L.pscale === 'both') { try { lw = this.chart.priceScale('left').width(); } catch (e) { } }
    var html = list.map(function (dd) {
      var q = dd._g.pos, x = Math.max(q.x0, q.x1) + lw, y = self.box.offsetTop + q.ye;
      return '<span class="pm-tc" dir="ltr" data-id="' + esc(dd.id) + '" style="left:' + Math.round(x + 4) + 'px;top:' + Math.round(y - 10) + 'px">' +
        (L.tRev ? '<button type="button" data-a="rev" title="' + esc(T('c2Rev')) + '">⇅</button>' : '') + '<button type="button" data-a="x" title="' + esc(T('c2Close')) + '">✕</button></span>';
    }).join('');
    if (html === box._h) return; box._h = html; box.innerHTML = html;
    $$('.pm-tc button', box).forEach(function (bt) {
      bt.onpointerdown = function (e) { e.stopPropagation(); };
      bt.onclick = function (e) {
        e.stopPropagation(); var id = bt.parentNode.getAttribute('data-id'), a = bt.getAttribute('data-a');
        mutate(self.cfg.sym, function (A) { for (var i = 0; i < A.length; i++) if (A[i].id === id) { if (a === 'x') A.splice(i, 1); else { var dd = A[i], t1 = dd.pts[1].p; dd.k = dd.k === 'long' ? 'short' : 'long'; dd.pts[1].p = dd.pts[2].p; dd.pts[2].p = t1; } break; } });
        if (st.look.tSnd) P.tone(st.look.tSound, st.look.tVol);
      };
    });
  };

  /* Chart settings: TradingView's own Settings dialog, tab for tab and option for option, in its order (owner
     2026-12-12: «exactly like TradingView's settings; add what the site needs, never leave anything out»). Every change
     shows on the chart at once; Cancel (and ✕) puts everything back as it was when the dialog opened, Ok keeps it.
     The site's own options that TradingView doesn't have come after TradingView's in each tab, and two tabs of the
     site's own (crosshair & mouse, drawings) come after Events. */
  var CS_TABS = [['sym', 'c2tSym'], ['status', 'c2tStatus'], ['scales', 'c2tScales'], ['canvas', 'c2tCanvas'], ['trading', 'c2tTrading'], ['alerts', 'c2tAlerts'], ['events', 'c2tEvents'], ['cross', 'csCross'], ['draw', 'csDraw']];
  function csState() {
    return JSON.stringify({ look: st.look, tz: st.tz, cal: st.cal, ev: st.ev, sound: st.sound, hnd: st.hnd, magnet: st.magnet | 0, sc: cells.map(function (c) { return c.cfg.scale; }), cur: P.fx ? P.fx.cur() : '',
      ly: { posts: lyOn('posts'), sigs: lyOn('sigs'), news: lyOn('news') } });
  }
  function csRestore(js) {
    var o = JSON.parse(js), indL = st.look.indL, nw = st.look.newsN;
    st.look = saneLook(o.look); st.tz = o.tz; st.cal = o.cal; st.ev = o.ev; st.sound = o.sound; st.hnd = o.hnd; P.handle = st.hnd;
    if ((st.magnet | 0) !== o.magnet) setMagnet(o.magnet);
    cells.forEach(function (c, i) { if (o.sc[i]) c.cfg.scale = o.sc[i]; c.drawer && c.drawer.update(); });
    if (P.fx && o.cur && P.fx.cur() !== o.cur) P.fx.set(o.cur);
    ['posts', 'sigs', 'news'].forEach(function (id) { if (lyOn(id) !== o.ly[id]) lySet(id, o.ly[id]); });
    FMT = {}; relocalize(); applyLook(true);
    if (indL !== st.look.indL) cells.forEach(function (c) { c.indSig = ''; c.renderInds(true); c.legend(); });
    if (nw !== st.look.newsN) newsPoll();
    cells.forEach(function (c) { c.marks(); c.ovl.update(); }); paintTop(); save();
  }
  function chartSettings(tab) {
    closeMenu();
    var L = st.look, orig = csState(), done = false, a0 = active();
    var f = h('<form class="pm-cs2"><div class="pm-cs2t" role="tablist"></div><div class="pm-cs2p"></div>' +
      '<div class="pm-cs2f"><button type="button" class="pm-btn pm-cs2tpl" data-tpl></button><span class="pm-cs2sp"></span><button class="pm-btn" type="button" data-x></button><button class="pm-btn pri" type="submit"></button></div></form>');
    var tb = $('.pm-cs2t', f), pane = $('.pm-cs2p', f);
    function V(k) { return st.look[k]; }
    function after(k) {
      if (['indL', 'iTitle', 'iInp', 'iVals'].indexOf(k) >= 0) cells.forEach(function (c) { if (k === 'indL') { c.indSig = ''; c.renderInds(true); } c.legendInds(); c.legend(); });
      if (k === 'newsN') newsPoll();
      if (k === 'h12' || k === 'dow' || k === 'dfmt') { FMT = {}; relocalize(); }
      cells.forEach(function (c) { c.drawer && c.drawer.update(); c.ovl.update(); c.marks(); });
    }
    function put(k, v, redraw) { st.look[k] = v; L = st.look; applyLook(true); after(k); if (redraw) paint(); }
    /* the controls: each writes one setting and shows it at once */
    function cb(k, redraw) { var i = h('<input type="checkbox" class="pm-cs2c">'); i.checked = !!V(k); i.onchange = function () { put(k, i.checked ? 1 : 0, redraw !== false); }; return i; }
    function col(k, dflt) {
      var i = h('<input type="color" class="pm-cs2col">'); i.value = V(k) || (typeof dflt === 'function' ? dflt() : dflt) || '#ffffff'; i.title = T('c2Colour');
      i.oninput = function () { put(k, i.value); }; return i;
    }
    function sel(k, opts, conv, redraw) {
      var se = h('<select class="pm-in pm-cs2s"></select>');
      opts.forEach(function (o) { var x = new Option(o[1], String(o[0])); if (String(V(k)) === String(o[0])) x.selected = true; se.appendChild(x); });
      se.onchange = function () { var v = conv === 'n' ? +se.value : se.value; put(k, v, redraw !== false); }; return se;
    }
    function num(k, lo, hi, step, w) {
      var i = h('<input type="number" class="pm-in pm-cs2n">'); i.min = lo; i.max = hi; i.step = step; i.value = V(k); if (w) i.style.width = w;
      i.onchange = function () { var v = Math.max(lo, Math.min(hi, +i.value)); if (!isFinite(v)) v = lo; i.value = v; put(k, v); }; i.addEventListener('keydown', function (e) { e.stopPropagation(); }); return i;
    }
    function sld(k, lo, hi, step, cb2) {
      var w = h('<span class="pm-cs2r"><input type="range"><b></b></span>'), i = $('input', w), o = $('b', w);
      i.min = lo; i.max = hi; i.step = step; i.value = V(k); o.textContent = loc(V(k));
      i.oninput = function () { o.textContent = loc(+i.value); put(k, +i.value); }; if (cb2) i.onchange = function () { cb2(+i.value); }; return w;
    }
    function sec(k) { var e = h('<div class="pm-cs2h"></div>'); e.textContent = T(k); return e; }
    /* one row: an optional box, the name, and the controls on the right; nested rows are indented and follow their parent */
    function row(box, lbl, ctl, o) {
      o = o || {}; var r = h('<div class="pm-cs2row' + (o.kid ? ' kid' : '') + (o.off ? ' off' : '') + '"><label class="pm-cs2l"></label><span class="pm-cs2v"></span></div>'), l = $('label', r), v = $('.pm-cs2v', r);
      if (box) l.appendChild(box); var sp = h('<span></span>'); sp.textContent = typeof lbl === 'string' ? T(lbl) : ''; l.appendChild(sp);
      if (o.hint) { var sm = h('<small class="pm-dhint"></small>'); sm.textContent = T(o.hint); sp.appendChild(sm); }
      (Array.isArray(ctl) ? ctl : ctl ? [ctl] : []).forEach(function (c) { if (c) v.appendChild(c); });
      if (o.off) $$('input,select,button', r).forEach(function (x) { if (x !== box) x.disabled = true; });
      return r;
    }
    function note(k) { var p = h('<p class="pm-cs2note"></p>'); p.textContent = T(k); return p; }
    var VIS = [['always', T('c2vAlways')], ['hover', T('c2vHover')], ['hidden', T('c2vHidden')]];
    function nowA() { return active() || a0; }
    var B = {};
    /* ---- Symbol */
    B.sym = function (P1) {
      P1.appendChild(sec('c2hCandles'));
      P1.appendChild(row(cb('pc'), 'c2PrevClose'));
      P1.appendChild(row(cb('body'), 'c2Body', [col('up'), col('dn')]));
      P1.appendChild(row(cb('border'), 'c2Borders', [col('bu', function () { return V('up'); }), col('bd', function () { return V('dn'); })]));
      P1.appendChild(row(cb('wick'), 'c2Wick', [col('wu', function () { return V('up'); }), col('wd', function () { return V('dn'); })]));
      P1.appendChild(row(cb('hollow'), 'csHollow', null, { hint: 'csHollowH' }));
      P1.appendChild(row(null, 'csLineC', [col('line'), sld('lw', 1, 6, 1)]));
      P1.appendChild(sec('c2hData'));
      var pr = [[-1, T('c2Default')]]; for (var q = 0; q <= 10; q++) pr.push([q, q ? '0.' + new Array(q).join('0') + '1' : '1']);
      P1.appendChild(row(null, 'c2Prec', sel('prec', pr, 'n')));
      var tz = h('<select class="pm-in pm-cs2s"></select>'); TZS.forEach(function (z) { var x = new Option(tzLab(z), z); if (st.tz === z) x.selected = true; tz.appendChild(x); });
      tz.onchange = function () { setTZ(tz.value); }; P1.appendChild(row(null, 'timezone', tz));
      var cl = h('<select class="pm-in pm-cs2s"></select>'); [['greg', T('greg')], ['jalali', T('jalali')]].forEach(function (o) { var x = new Option(o[1], o[0]); if (st.cal === o[0]) x.selected = true; cl.appendChild(x); });
      cl.onchange = function () { st.cal = cl.value; FMT = {}; relocalize(); save(); }; P1.appendChild(row(null, 'calendar', cl));
      if (P.fx) {
        var cse = h('<select class="pm-in pm-cs2s"></select>'), cc = P.fx.cur(), seenC = {};
        ['USN', 'USD', 'IRT', cc, P.fx.defaultFor(LANG)].forEach(function (k) { if (!k || seenC[k]) return; seenC[k] = 1; var o = new Option(curLabel(k) + ' · ' + (k === 'IRT' ? P.fx.name(k) : curName(k)), k); if (k === cc) o.selected = true; cse.appendChild(o); });
        cse.appendChild(new Option(T('curSearch'), '*'));
        cse.onchange = function () { if (cse.value === '*') { curDialog(); return; } P.fx.set(cse.value); }; P1.appendChild(row(null, 'curTitle', cse));
      }
    };
    /* ---- Status line */
    B.status = function (P2) {
      P2.appendChild(sec('c2hInstr'));
      P2.appendChild(row(cb('sLogo'), 'c2Logo'));
      P2.appendChild(row(cb('sTitle'), 'c2Title2', sel('sTm', [['name', T('c2tmName')], ['desc', T('c2tmDesc')], ['ticker', T('c2tmTicker')]]), {}));
      P2.appendChild(row(cb('sMkt'), 'c2Mkt'));
      P2.appendChild(row(cb('sVals'), 'c2Vals'));
      P2.appendChild(row(cb('sChg'), 'c2Chg'));
      P2.appendChild(row(cb('sVol'), 'c2Vol'));
      P2.appendChild(row(cb('sDay'), 'c2Day'));
      P2.appendChild(row(cb('sBuy'), 'c2BuySell'));
      P2.appendChild(sec('c2hInds'));
      P2.appendChild(row(cb('iTitle'), 'c2ITitles'));
      P2.appendChild(row(cb('iInp'), 'c2IInputs', null, { kid: 1, off: !V('iTitle') }));
      P2.appendChild(row(cb('iVals'), 'c2IValues'));
      P2.appendChild(row(cb('iBg'), 'c2IBg', sld('iBga', 0, 100, 5), { off: !V('iBg') }));
    };
    /* ---- Scales and lines */
    B.scales = function (P3) {
      var a = nowA();
      P3.appendChild(sec('c2hPScale'));
      P3.appendChild(row(null, 'c2CurUnit', sel('sCur', VIS)));
      P3.appendChild(row(null, 'c2ScModes', sel('sAL', VIS)));
      var lk = cb('lock', false), lr = num('lockR', 0, 1e15, 'any', '9em');
      lk.onchange = function () { var on = lk.checked; if (on) { var r = a.lockCalc(); if (r > 0) st.look.lockR = r; } put('lock', on ? 1 : 0, true); };
      P3.appendChild(row(lk, 'c2Lock', lr, { off: !V('lock') }));
      P3.appendChild(row(null, 'c2Place', sel('pscale', [['auto', T('c2Auto')], ['left', T('scLeft')], ['right', T('scRight')], ['both', T('scBoth')], ['none', T('scNone')]])));
      var sm = h('<select class="pm-in pm-cs2s"></select>'); [['0', 'scNormal'], ['1', 'scLog'], ['2', 'scPct'], ['3', 'scIdx']].forEach(function (o) { var x = new Option(T(o[1]), o[0]); if (String(a.cfg.scale.mode) === o[0]) x.selected = true; sm.appendChild(x); });
      sm.onchange = function () { var v = +sm.value; cells.forEach(function (c) { if (st.sync.tf || c === a) c.cfg.scale.mode = v; }); cells.forEach(function (c) { c.applyPrec(); }); paintTop(); save(); };
      P3.appendChild(row(null, 'scMode', sm, { hint: 'scModeH' }));
      var ai = h('<input type="checkbox" class="pm-cs2c">'); ai.checked = !!a.cfg.scale.auto; ai.onchange = function () { a.cfg.scale.auto = ai.checked ? 1 : 0; a.applyPrec(); paintTop(); save(); }; P3.appendChild(row(ai, 'scAuto'));
      var iv = h('<input type="checkbox" class="pm-cs2c">'); iv.checked = !!a.cfg.scale.inv; iv.onchange = function () { a.cfg.scale.inv = iv.checked ? 1 : 0; a.applyPrec(); save(); }; P3.appendChild(row(iv, 'scInvert', null, { hint: 'scInvertH' }));
      P3.appendChild(sec('c2hLabels'));
      P3.appendChild(row(cb('noOv'), 'c2NoOv'));
      P3.appendChild(row(cb('plus'), 'c2Plus'));
      P3.appendChild(row(cb('lpct'), 'c2Lpct'));
      P3.appendChild(row(cb('cd'), 'c2Cd'));
      var sv = h('<select class="pm-in pm-cs2s"></select>'), cur = V('last') && V('lastLab') ? 'vl' : V('lastLab') ? 'v' : V('last') ? 'l' : 'h';
      [['vl', T('c2ValLine')], ['v', T('c2Val')], ['l', T('c2Line')], ['h', T('c2vHidden')]].forEach(function (o) { var x = new Option(o[1], o[0]); if (o[0] === cur) x.selected = true; sv.appendChild(x); });
      sv.onchange = function () { st.look.last = sv.value === 'vl' || sv.value === 'l' ? 1 : 0; put('lastLab', sv.value === 'vl' || sv.value === 'v' ? 1 : 0, true); };
      P3.appendChild(row(null, 'c2Symbol', [sv, col('plc', function () { return V('ccol'); }), sel('pls', [[0, T('stSolid')], [1, T('stDotted')], [2, T('stDashed')], [3, T('crLargeDash')], [4, T('crSparse')]], 'n'), sel('plw', [[1, '1px'], [2, '2px'], [3, '3px'], [4, '4px']], 'n')]));
      P3.appendChild(row(null, '', sel('symV', [['scale', T('c2PriceVal')], ['pct', T('c2PricePct')]]), { kid: 1 }));
      P3.appendChild(row(cb('sName'), 'c2SymName', null, { kid: 1 }));
      P3.appendChild(row(null, 'c2IndFin', sel('indL', [['v', T('c2Val')], ['nv', T('c2NameVal')], ['h', T('c2vHidden')]])));
      P3.appendChild(row(null, 'c2HiLo', [sel('hilo', [[0, T('c2vHidden')], [1, T('c2Val')], [2, T('c2ValLine')]], 'n'), col('hlc', function () { return V('text'); })]));
      P3.appendChild(row(null, 'c2BidAsk', [sel('bam', [['h', T('c2vHidden')], ['v', T('c2Val')], ['vl', T('c2ValLine')]]), col('bidc'), col('askc')], { hint: 'c2BidAskH' }));
      P3.appendChild(sec('c2hTime'));
      P3.appendChild(row(cb('dow'), 'c2Dow'));
      var EX = 875491200, df = [['auto', T('c2Auto') + ' · ' + dateStr(EX, 'auto')]]; ['dMy', 'Mdy', 'dmy', 'mdy', 'ymd'].forEach(function (k) { df.push([k, dateStr(EX, k)]); });
      P3.appendChild(row(null, 'c2DateF', sel('dfmt', df)));
      P3.appendChild(row(null, 'c2Hours', sel('h12', [[0, T('c2H24')], [1, T('c2H12')]], 'n')));
      P3.appendChild(row(cb('sec'), 'scSec'));
      P3.appendChild(row(null, 'scSpace', sld('space', 1, 40, 0.5)));
    };
    /* ---- Canvas */
    B.canvas = function (P4) {
      P4.appendChild(sec('c2hBasic'));
      P4.appendChild(row(null, 'csTheme', (function () {
        var se = h('<select class="pm-in pm-cs2s"></select>'); THEME_LIST.forEach(function (o) { var x = new Option(T(o[1]), o[0]); if (V('theme') === o[0]) x.selected = true; se.appendChild(x); });
        se.onchange = function () { st.look = saneLook(Object.assign({}, st.look, THEMES.dark, LOOK0_COL(), THEMES[se.value], { theme: se.value })); L = st.look; applyLook(true); paint(); }; return se;
      })()));
      var bgm = h('<select class="pm-in pm-cs2s"></select>'); [['s', T('c2Solid')], ['g', T('c2Grad')]].forEach(function (o) { var x = new Option(o[1], o[0]); if ((V('bg2') ? 'g' : 's') === o[0]) x.selected = true; bgm.appendChild(x); });
      bgm.onchange = function () { put('bg2', bgm.value === 'g' ? (V('bg2') || V('bg')) : '', true); };
      P4.appendChild(row(null, 'c2Bg', [bgm, col('bg'), V('bg2') ? col('bg2') : null]));
      P4.appendChild(row(cb('gv'), 'c2VGrid', col('gvc', function () { return V('grid'); })));
      P4.appendChild(row(cb('gh'), 'c2HGrid', col('ghc', function () { return V('grid'); })));
      P4.appendChild(row(null, 'c2Sep', col('sepc', function () { return V('grid'); })));
      P4.appendChild(row(null, 'c2Cursor', [col('ccol'), sel('cdash', [[0, T('stSolid')], [1, T('stDotted')], [2, T('stDashed')], [3, T('crLargeDash')], [4, T('crSparse')]], 'n'), sel('cw', [[1, '1px'], [2, '2px'], [3, '3px'], [4, '4px']], 'n')]));
      P4.appendChild(row(null, 'c2Wm', [sel('wm', [[0, T('c2vHidden')], [1, T('c2Visible')], [2, T('c2WmRep')]], 'n'), col('wmcol')]));
      if (V('wm')) {
        var wt = h('<input class="pm-in pm-cs2s" maxlength="40">'); wt.value = V('wmt'); wt.placeholder = T('csWmAuto'); wt.oninput = function () { st.look.wmt = wt.value.replace(/[<>]/g, '').slice(0, 40); applyLook(); }; wt.addEventListener('keydown', function (e) { e.stopPropagation(); });
        P4.appendChild(row(null, 'csWmText', wt, { kid: 1 })); P4.appendChild(row(null, 'csWmSize', sld('wmsize', 16, 140, 2), { kid: 1 })); P4.appendChild(row(null, 'csWmA', sld('wma', 0, 40, 1), { kid: 1 }));
      }
      P4.appendChild(row(null, 'csGridS', sel('gs', [[0, T('stSolid')], [1, T('stDotted')], [2, T('stDashed')]], 'n')));
      P4.appendChild(row(null, 'csGridA', sld('ga', 0, 30, 0.5)));
      P4.appendChild(sec('c2hScales'));
      var fs = []; for (var q = 9; q <= 20; q++) fs.push([q, String(q)]);
      P4.appendChild(row(null, 'c2Text', [col('text'), sel('fsize', fs, 'n')]));
      P4.appendChild(row(null, 'c2Lines', col('slc', function () { return V('text'); })));
      P4.appendChild(row(null, 'csFont', sel('font', [[0, T('fnSans')], [1, T('fnSerif')], [2, T('fnMono')], [3, T('thTv')]], 'n')));
      P4.appendChild(row(cb('border2'), 'scBorder')); P4.appendChild(row(cb('tsBorder'), 'scTsBorder'));
      P4.appendChild(sec('c2hButtons'));
      P4.appendChild(row(null, 'c2Nav', sel('navb', VIS)));
      P4.appendChild(row(null, 'c2Pane', sel('paneb', VIS)));
      P4.appendChild(sec('c2hMargins'));
      P4.appendChild(row(null, 'c2Top', [num('mtop', 0, 40, 1, '5em'), h('<i class="pm-cs2u">%</i>')]));
      P4.appendChild(row(null, 'c2Bottom', [num('mbot', 0, 40, 1, '5em'), h('<i class="pm-cs2u">%</i>')]));
      var ub = h('<i class="pm-cs2u"></i>'); ub.textContent = T('c2Bars');
      P4.appendChild(row(null, 'c2Right', [num('roff', 0, 300, 1, '5em'), ub]));
    };
    /* ---- Trading */
    B.trading = function (P5) {
      P5.appendChild(note('c2TdNote'));
      P5.appendChild(sec('c2hGeneral'));
      P5.appendChild(row(cb('sBuy'), 'c2BuySell'));
      P5.appendChild(row(cb('t1c'), 'c2OneClick'));
      var snd = sel('tSound', [['thin', T('c2sThin')], ['bell', T('c2sBell')], ['pop', T('c2sPop')], ['chime', T('c2sChime')], ['ding', T('c2sDing')]], null, false);
      snd.addEventListener('change', function () { P.tone(V('tSound'), V('tVol')); });
      P5.appendChild(row(cb('tSnd'), 'c2ExSnd', [sld('tVol', 0, 100, 5, function (v) { P.tone(V('tSound'), v); }), snd], { off: !V('tSnd') }));
      P5.appendChild(row(cb('tRej'), 'c2Rej'));
      P5.appendChild(sec('c2hAppear'));
      P5.appendChild(row(cb('tPos'), 'c2PosOrd'));
      P5.appendChild(row(cb('tRev'), 'c2RevBtn', null, { kid: 1, off: !V('tPos') }));
      P5.appendChild(row(null, 'c2TdCtl', sel('tCtl', VIS), { kid: 1, off: !V('tPos') }));
      P5.appendChild(row(cb('tProj'), 'c2Proj'));
      P5.appendChild(row(cb('tPnl'), 'c2Pnl'));
      var PN = [['money', T('c2Money')], ['pct', T('c2Pct')], ['ticks', T('c2Ticks')]];
      P5.appendChild(row(null, 'c2PnlPos', sel('tPnlP', PN), { kid: 1, off: !V('tPnl') }));
      P5.appendChild(row(null, 'c2PnlBr', sel('tPnlB', PN), { kid: 1, off: !V('tPnl') }));
      P5.appendChild(row(cb('tExe'), 'c2ExeMarks'));
      P5.appendChild(row(cb('tExeL'), 'c2ExeLab', null, { kid: 1, off: !V('tExe') }));
      P5.appendChild(row(cb('tExt'), 'c2ExtLines'));
      P5.appendChild(row(null, 'c2Align', sel('tAlign', [['left', T('scLeft')], ['center', T('c2Center')], ['right', T('scRight')]])));
      P5.appendChild(row(cb('tSnap'), 'c2Snap'));
    };
    /* ---- Alerts */
    B.alerts = function (P6) {
      P6.appendChild(sec('c2hLineVis'));
      P6.appendChild(row(cb('aLines'), 'c2ALines', col('aCol'), { off: !V('aLines') }));
      P6.appendChild(row(cb('aAct'), 'c2AActive', null, { kid: 1, off: !V('aLines') }));
      P6.appendChild(sec('c2hNotif'));
      var so = h('<input type="checkbox" class="pm-cs2c">'); so.checked = !!st.sound; so.onchange = function () { st.sound = so.checked ? 1 : 0; save(); paint(); };
      P6.appendChild(row(so, 'c2AVol', sld('aVol', 0, 100, 5, function (v) { P.tone('chime', v); }), { off: !st.sound }));
      P6.appendChild(row(cb('aHide'), 'c2AHide'));
    };
    /* ---- Events */
    B.events = function (P7) {
      var ideaId = V('ideasOf'), ion = h('<input type="checkbox" class="pm-cs2c">'); ion.checked = lyOn(ideaId);
      ion.onchange = function () { lySet(ideaId, ion.checked); paint(); };
      var io = h('<select class="pm-in pm-cs2s"></select>'); [['posts', T('c2IdPosts')], ['sigs', T('c2IdSigs')]].forEach(function (o) { var x = new Option(o[1], o[0]); if (o[0] === ideaId) x.selected = true; io.appendChild(x); });
      io.onchange = function () { var was = lyOn(ideaId); if (was) lySet(ideaId, false); st.look.ideasOf = io.value; save(); if (was) lySet(io.value, true); paint(); };
      P7.appendChild(row(ion, 'c2Ideas', io, { hint: 'c2IdeasH' }));
      P7.appendChild(row(cb('sBrk'), 'c2SBrk', col('sBc')));
      var EV = st.ev, eo = h('<input type="checkbox" class="pm-cs2c">'); eo.checked = !!EV.on;
      eo.onchange = function () { EV.on = eo.checked ? 1 : 0; save(); cells.forEach(function (c) { c.ovl.update(); }); paint(); };
      P7.appendChild(row(eo, 'c2Econ'));
      P7.appendChild(row(cb('evFut'), 'c2EvFut', null, { kid: 1, off: !EV.on }));
      P7.appendChild(row(cb('evBrk'), 'c2EvBrk', col('evBc'), { kid: 1, off: !EV.on }));
      var imp = h('<span class="pm-cs2imp"></span>');
      [['H', 'c2ImpH'], ['M', 'c2ImpM'], ['L', 'c2ImpL']].forEach(function (o) { var lb = h('<label><input type="checkbox"> <span></span></label>'), i = $('input', lb); $('span', lb).textContent = T(o[1]); i.checked = EV.imp.indexOf(o[0]) >= 0; i.disabled = !EV.on;
        i.onchange = function () { var s2 = EV.imp.filter(function (z) { return z !== o[0]; }); if (i.checked) s2.push(o[0]); EV.imp = s2; save(); cells.forEach(function (c) { c.ovl.update(); }); }; imp.appendChild(lb); });
      P7.appendChild(row(null, 'c2Imp', imp, { kid: 1 }));
      var no = h('<input type="checkbox" class="pm-cs2c">'); no.checked = lyOn('news'); no.onchange = function () { lySet('news', no.checked); paint(); };
      P7.appendChild(row(no, 'c2News'));
      P7.appendChild(row(cb('newsN'), 'c2NewsN'));
    };
    /* ---- the site's own: crosshair and mouse */
    B.cross = function (P8) {
      P8.appendChild(row(null, 'csCrossMode', sel('cross', [[0, T('crFree')], [1, T('crMagnet')], [2, T('crOff')]], 'n')));
      P8.appendChild(row(cb('clab'), 'csCrossLab'));
      P8.appendChild(row(cb('scroll'), 'csScroll')); P8.appendChild(row(cb('zoom'), 'csZoom', null, { hint: 'csZoomH' }));
      P8.appendChild(row(cb('pinch'), 'csPinch')); P8.appendChild(row(cb('kinetic'), 'csKinetic'));
    };
    /* ---- the site's own: drawing handles and the magnet */
    B.draw = function (P9) {
      var HN = st.hnd = st.hnd || { mode: 'transparent', tr: 0.9 };
      function hApply() { P.handle = st.hnd; cells.forEach(function (c) { c.drawer.update(); }); save(); }
      var hmS = h('<select class="pm-in pm-cs2s"></select>'); [['minimal', 'hdMin'], ['transparent', 'hdTr'], ['normal', 'hdNorm'], ['contrast', 'hdCon']].forEach(function (o) { var x = new Option(T(o[1]), o[0]); if (HN.mode === o[0]) x.selected = true; hmS.appendChild(x); });
      var hw = h('<span class="pm-cs2r"><input type="range" min="0" max="100" step="5"><b></b></span>'), hi = $('input', hw), ho = $('b', hw);
      hi.value = Math.round(HN.tr * 100); ho.textContent = hi.value + '%'; hi.disabled = HN.mode !== 'transparent';
      hmS.onchange = function () { HN.mode = hmS.value; hi.disabled = HN.mode !== 'transparent'; hApply(); };
      hi.oninput = function () { HN.tr = +hi.value / 100; ho.textContent = hi.value + '%'; hApply(); };
      P9.appendChild(row(null, 'hdMode', hmS, { hint: 'hdModeH' })); P9.appendChild(row(null, 'hdTrans', hw));
      var mgS = h('<select class="pm-in pm-cs2s"></select>'); [[0, 'magnetOff'], [1, 'magnetW'], [2, 'magnetS']].forEach(function (o) { var x = new Option(T(o[1]), o[0]); if ((st.magnet | 0) === o[0]) x.selected = true; mgS.appendChild(x); });
      mgS.onchange = function () { setMagnet(+mgS.value); }; P9.appendChild(row(null, 'hdMag', mgS, { hint: 'hdMagH' }));
    };
    tab = B[tab] ? tab : tab === 'scale' ? 'scales' : tab === 'look' ? 'canvas' : 'sym';
    function paint() { var y = pane.scrollTop, el = h('<div class="pm-cs2pp"></div>'); B[tab](el); pane.innerHTML = ''; pane.appendChild(el); pane.scrollTop = y; }
    CS_TABS.forEach(function (t, j) {
      if (j === 7) tb.appendChild(h('<span class="pm-cs2tsep"></span>'));
      var b = h('<button type="button" role="tab" class="pm-cs2tb' + (t[0] === tab ? ' on' : '') + '" data-t="' + t[0] + '"></button>'); b.innerHTML = ic(CS_IC[t[0]]) + '<span></span>'; $('span', b).textContent = T(t[1]);
      b.setAttribute('aria-selected', t[0] === tab ? 'true' : 'false');
      b.onclick = function () { tab = t[0]; $$('.pm-cs2tb', tb).forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); }); pane.scrollTop = 0; paint(); };
      tb.appendChild(b);
    });
    paint();
    /* the footer: Template (defaults, saved looks), Cancel, Ok */
    var tplB = $('[data-tpl]', f); tplB.innerHTML = '<span></span>' + ic('chev', 'sm'); $('span', tplB).textContent = T('c2Tpl');
    tplB.onclick = function (e) {
      e.stopPropagation(); var my = S.get('ek_lk_tpl', []); if (!Array.isArray(my)) my = [];
      var items = [{ label: T('c2TplDef'), act: function () { st.look = look0(); L = st.look; applyLook(true); after('indL'); cells.forEach(function (c) { c.indSig = ''; c.renderInds(true); c.legend(); }); paint(); } },
        { label: T('c2TplSave'), act: function () {
          /* «Save as…» asks for a name in a dialog of its own; this one opens again afterwards, and its Cancel still undoes everything */
          done = true; CS_ORIG = { s: orig, t: Date.now() };
          ask(T('c2TplSave'), '', function (n) { n = (n || '').replace(/[<>]/g, '').slice(0, 40).trim(); if (n) { my = my.filter(function (x) { return x.n !== n; }); my.unshift({ n: n, look: st.look }); S.set('ek_lk_tpl', my.slice(0, 20)); toast(T('c2TplSaved', { n: n })); } chartSettings(tab); });
        } }];
      if (my.length) { items.push({ sep: 1 }); my.forEach(function (x) { items.push({ label: x.n, act: function () { st.look = saneLook(x.look); L = st.look; applyLook(true); cells.forEach(function (c) { c.indSig = ''; c.renderInds(true); c.legend(); }); after('h12'); paint(); } }); });
        items.push({ sep: 1 }); my.forEach(function (x) { items.push({ label: T('c2TplDel', { n: x.n }), icon: 'trash', act: function () { S.set('ek_lk_tpl', my.filter(function (z) { return z.n !== x.n; })); toast(T('c2TplGone', { n: x.n })); } }); }); }
      menu(tplB, items);
    };
    $('[data-x]', f).textContent = T('cancel'); $('[type=submit]', f).textContent = T('ok');
    function cancel() { if (done) return; done = true; if (csState() !== orig) csRestore(orig); }
    $('[data-x]', f).onclick = function () { cancel(); closeModal(); };
    f.onsubmit = function (e) { e.preventDefault(); done = true; save(); closeModal(); };
    if (CS_ORIG && Date.now() - CS_ORIG.t < 300000) orig = CS_ORIG.s; CS_ORIG = null;
    var m = modal(T('c2Title'), f, { nofocus: true, onclose: cancel });
    if (m) m.classList.add('pm-cs2m', 'pm-nodim');
  }
  var CS_ORIG = null, CS_IC = { sym: 'candle', status: 'eye', scales: 'scale', canvas: 'brush', trading: 'long', alerts: 'bell', events: 'cal', cross: 'cross', draw: 'trend' };
  function LOOK0_COL() { var o = {}; ['bg', 'bg2', 'text', 'up', 'dn', 'grid', 'ga', 'gs', 'ccol', 'cdash', 'wmcol', 'line', 'font', 'fsize', 'pls', 'hlc'].forEach(function (k) { o[k] = LOOK0[k]; }); return o; }

  function settingsMenu(anchor) {
    var items = [{ label: T('csTitle'), icon: 'gear', act: function () { chartSettings('sym'); } }, { sep: 1 },
      { label: T('langTitle'), hint: LROW[LANG] ? LROW[LANG][1] : '', icon: 'globe', act: langDialog },
      { label: T('curTitle'), hint: P.fx ? curLabel(P.fx.cur()) : '', act: curDialog },
      { label: T('timezone'), hint: tzLab(st.tz), icon: 'time', sub: tzItems() }];
    items.push({ head: T('calendar') },
      { label: T('greg'), on: st.cal === 'greg', act: function () { st.cal = 'greg'; FMT = {}; relocalize(); save(); } },
      { label: T('jalali'), on: st.cal === 'jalali', act: function () { st.cal = 'jalali'; FMT = {}; relocalize(); save(); } },
      { head: T('data') },
      { label: T('saver'), on: !!P.saver, hint: P.saverAuto ? T('saverAuto') : '', act: function () { st.saver = !P.saver; P.setSaver(st.saver); save(); toast(st.saver ? T('saverOn') : T('saverOff')); } },
      { label: T('sound'), on: !!st.sound, act: function () { st.sound = st.sound ? 0 : 1; save(); } });
    menu(anchor, items);
  }
  function setTZ(z) { st.tz = z; FMT = {}; relocalize(); save(); }
  function relocalize() { cells.forEach(function (c) { c.chart.applyOptions(locOpts(c)); c.legend(); }); clockTick(); emit('tz'); }

  /* ---- the language menu: every language of the workspace (the site's own first: Kurdish first, English last) */
  /* the header's language group on market pages: a globe first (all 50), then the site's own four (owner, 2026-11-15) */
  function headerGlobe() {
    var g = document.getElementById('langs');
    if (!g || g.querySelector('.pm-hglobe')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pm-hglobe'; b.title = T('langTitle'); b.setAttribute('aria-label', T('langTitle'));
    /* Sorani and Kurmanji are one language: the badge counts Kurdish once (50, not 51; owner 2026-11-27) */
    b.innerHTML = ic('globe') + '<b>' + (P.LANG_COUNT || (P.LANGS || []).length || 50) + '</b>';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); langDialog(); });
    g.insertBefore(b, g.firstChild);
  }
  setTimeout(headerGlobe, 0);
  function langDialog() {
    closeMenu();
    var box = h('<div class="pm-lgd"><input class="pm-in" type="search" autocomplete="off" spellcheck="false"><div class="pm-lgl" role="listbox"></div><p class="pm-note pm-kurd" translate="no"></p></div>');
    var inp = $('input', box), list = $('.pm-lgl', box);
    inp.placeholder = T('langSearch'); inp.setAttribute('aria-label', T('langSearch'));
    var kn = P.KURD_NOTE || {}, kp = $('.pm-kurd', box), kt = kn[LANG] || kn.en;
    if (kt) { kp.textContent = kt; kp.setAttribute('lang', (LROW[LANG] || [])[4] || LANG); } else kp.remove();
    function draw() {
      var q = inp.value.trim().toLowerCase();
      var L = (P.LANGS || []).filter(function (r) { return !q || (r[1] + ' ' + r[2] + ' ' + r[0]).toLowerCase().indexOf(q) >= 0; });
      list.innerHTML = L.length ? L.map(function (r) {
        var fl = P.langFlag ? P.langFlag(r[0]) : '';
        return '<button type="button" role="option" aria-selected="' + (r[0] === LANG) + '" class="pm-lgi' + (r[0] === LANG ? ' on' : '') + '" data-lg="' + r[0] + '">' +
          (fl ? '<img class="pm-lgf" src="' + esc(fl) + '" alt="" loading="lazy" width="26" height="26">' : '') +
          '<span class="pm-lgt"><b translate="no" lang="' + esc(r[4]) + '" dir="' + r[5] + '">' + esc(r[1]) + '</b><small translate="no" lang="en" dir="ltr">' + esc(r[2]) + '</small></span></button>';
      }).join('') : '<p class="pm-empty">' + esc(T('noMatch')) + '</p>';
      $$('[data-lg]', list).forEach(function (b) { b.onclick = function () { goLang(b.getAttribute('data-lg')); }; });
    }
    inp.oninput = draw; draw();
    var m = modal(T('langTitle'), box, { wide: true, nofocus: matchMedia('(pointer: coarse)').matches });
    rail($('.pm-mbody', m));
  }

  /* The gold bar beside the languages: how tall it is says how much of the list you are seeing, where it sits says
     where you are, and dragging it carries you there. The browser's own bar is a grey sliver on some machines and
     an invisible overlay on others, so the panel draws this one itself — still one bar, not two. */
  function rail(body) {
    if (!body || $('.pm-rail', body)) return;
    var r = h('<div class="pm-rail" aria-hidden="true"><i></i><b></b></div>');
    body.insertBefore(r, body.firstChild);
    var track = $('i', r), thumb = $('b', r), MIN = 28;
    function draw() {
      var hh = body.clientHeight, total = body.scrollHeight, room = total - hh;
      if (room <= 2) { r.style.display = 'none'; return; }
      r.style.display = '';
      track.style.top = '8px'; track.style.height = (hh - 16) + 'px';
      var th = Math.max(MIN, Math.round((hh - 16) * hh / total));
      thumb.style.height = th + 'px';
      thumb.style.top = Math.round(8 + (hh - 16 - th) * (body.scrollTop / room)) + 'px';
    }
    body.addEventListener('scroll', draw, { passive: true });
    body.addEventListener('input', draw);                 /* the search box shortens the list */
    if (window.ResizeObserver) new ResizeObserver(draw).observe(body);
    setTimeout(draw, 0); draw();
    thumb.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var hh = body.clientHeight, th = thumb.offsetHeight, span = hh - 16 - th, room = body.scrollHeight - hh;
      var y0 = e.clientY, top0 = parseFloat(thumb.style.top) || 8;
      r.classList.add('on');
      function move(ev) {
        var t = Math.min(8 + span, Math.max(8, top0 + ev.clientY - y0));
        body.scrollTop = span > 0 ? (t - 8) / span * room : 0;
      }
      function up() { r.classList.remove('on'); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); }
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
  }

  /* ---- the currency prices are shown in, and the visitor's own rate for it (fx.js keeps both) */
  var UNITS = ['USDT', 'USD'], TGJU = 'tgju', XAPI = 'exchange-api';                               /* (kept out of T(…): the strings test reads literals there as keys) */
  function curLabel(c) { return c === 'USD' ? 'USDT' : c === 'USN' ? 'USD' : c === 'IRT' ? T('toman') : c; }
  /* as on TradingView, the corner of the price scale names the currency the symbol itself is priced in (BTC/USDT reads
     USDT, a fund reads toman, an index in points reads nothing), not the site's currency choice (Omid Dabbaghchi Mokri) */
  function symCur(sym) {
    var I = P.inst ? P.inst(sym) : null; if (!I) return P.fx ? curLabel(P.fx.cur()) : 'USDT';
    if (I.unit) return I.unit === 'B$' ? 'USD' : '';
    var q = I.quote || 'USDT'; return q === 'IRT' ? T('toman') : q;
  }
  /* the plain USDT pairs read as tether, so that they are never taken for the US dollar (USN) */
  function curName(c) { return c === 'USD' && P.fx.pv() ? T('curTether') : P.fx.name(c); }
  function refName(src) { return src === 'ecb' ? 'ECB' : src === 'xapi' ? 'exchange-api' : src || ''; }
  function curDialog() {
    closeMenu();
    var box = h('<div class="pm-cud"><div class="pm-cuh"></div><input class="pm-in" type="search" autocomplete="off" spellcheck="false"><div class="pm-cul" role="listbox"></div><p class="pm-note"></p></div>');
    var head = $('.pm-cuh', box), inp = $('input', box), list = $('.pm-cul', box), LT = null;
    inp.placeholder = T('curSearch'); inp.setAttribute('aria-label', T('curSearch')); $('.pm-note', box).textContent = T('curNote');
    function refLine(code) {
      if (code === 'USD') return T('curPlain');
      if (code === 'USN') { var u = P.fx.usdt(), dol = curLabel(code); return T('curRef', { v: P.fmt(u, 4), c: dol, s: XAPI }) + ' · ' + T('curUsdNote'); }
      if (code === 'IRT') { var r = P.rateAt ? P.rateAt(Date.now() / 1000) : null, tm = T('toman'); return r ? T('curRef', { v: P.fmt(r, 0), c: tm, s: TGJU }) : TGJU; }
      var x = LT && LT.r && LT.r[code]; if (!x) return '';
      return T('curRef', { v: P.fmt(x[0], P.prec(x[0])), c: code, s: refName(x[2]) + ' · ' + x[1] });       /* a rate keeps its decimals (155.78 yen) */
    }
    function drawHead() {
      var c = P.fx.cur(), own = P.fx.own(c);
      head.innerHTML = '<div class="pm-cur1"><img src="' + esc(P.fx.flag(c)) + '" alt="" width="30" height="30"><div><b></b><small></small></div></div>' +
        (c === 'USD' || c === 'USN' ? '' : '<form class="pm-own"><b class="pm-ownt"></b><div class="pm-row"><input class="pm-in" type="number" min="0" step="any" inputmode="decimal" required><select class="pm-in"><option value="USDT"></option><option value="USD"></option></select></div>' +
          '<div class="pm-row"><button class="pm-btn pri" type="submit"></button>' + (own ? '<button class="pm-btn" type="button" data-a="ref"></button>' : '') + '</div><small class="pm-note"></small></form>');
      $('.pm-cur1 b', head).textContent = c === 'IRT' ? P.fx.name(c) : curLabel(c) + ' · ' + curName(c);
      $('.pm-cur1 small', head).textContent = own ? T('ownLine', { v: P.fmt(own.v, P.prec(own.v)), c: curLabel(c), per: own.per }) : refLine(c);
      var f = $('.pm-own', head); if (!f) return;
      $('.pm-ownt', f).textContent = T('ownRate'); $('button[type=submit]', f).textContent = T('ownSave'); $('.pm-note', f).textContent = T('ownNote', { c: curLabel(c) });
      var vi = $('input', f), pi = $('select', f), ops = $$('option', pi);
      ops[0].textContent = T('perUnit', { u: UNITS[0], c: curLabel(c) }); ops[1].textContent = T('perUnit', { u: UNITS[1], c: curLabel(c) });
      vi.setAttribute('aria-label', T('ownRate'));
      if (own) { vi.value = own.v; pi.value = own.per; }
      else { var rx = c === 'IRT' ? (P.rateAt ? P.rateAt(Date.now() / 1000) : null) : LT && LT.r && LT.r[c] ? LT.r[c][0] : null; if (rx) vi.placeholder = P.fmt(rx, c === 'IRT' ? 0 : P.prec(rx)).replace(/,/g, ''); }
      var rb = $('[data-a="ref"]', f); if (rb) { rb.textContent = T('ownClear'); rb.onclick = function () { P.fx.clearOwn(c); toast(T('ownCleared', { c: curLabel(c) })); drawHead(); draw(); }; }
      f.onsubmit = function (e) {
        e.preventDefault(); var v = +String(vi.value).replace(/[,\s]/g, '');
        if (!(v > 0) || !isFinite(v)) { toast(T('badValue')); return; }
        if (P.fx.setOwn(c, v, pi.value)) { toast(T('ownSet', { c: curLabel(c) })); drawHead(); draw(); }
      };
    }
    function codes() {
      var all = LT && LT.r ? Object.keys(LT.r).filter(function (k) { return /^[A-Z]{3}$/.test(k); }) : [], seen = {}, out = [];
      all.sort(function (a, b) { return P.fx.name(a).localeCompare(P.fx.name(b), LOCS[LANG] || 'en'); });
      [P.fx.cur(), P.fx.defaultFor(LANG), P.fx.pv() ? 'USN' : '', 'USD', 'IRT'].concat(all).forEach(function (k) { if (k && !seen[k]) { seen[k] = 1; out.push(k); } });
      return out;
    }
    function draw() {
      var q = inp.value.trim().toLowerCase(), cur = P.fx.cur(), sug = P.fx.defaultFor(LANG);
      var L = codes().filter(function (k) { return !q || (k + ' ' + curLabel(k) + ' ' + curName(k) + ' ' + P.fx.name(k, 'en') + (k === 'USD' ? ' tether usdt' : k === 'USN' ? ' usd dollar' : '')).toLowerCase().indexOf(q) >= 0; });
      list.innerHTML = L.length ? L.map(function (k) {
        return '<button type="button" role="option" aria-selected="' + (k === cur) + '" class="pm-cui' + (k === cur ? ' on' : '') + '" data-c="' + k + '"><img src="' + esc(P.fx.flag(k)) + '" alt="" width="22" height="22" loading="lazy">' +
          '<b>' + esc(curLabel(k)) + '</b><span>' + esc(curName(k)) + (k === sug ? ' <i class="pm-sug">' + esc(T('curSuggest')) + '</i>' : '') + '</span><small>' + esc(refLine(k)) + '</small></button>';
      }).join('') : '<p class="pm-empty">' + esc(LT ? T('noMatch') : T('loading')) + '</p>';
      $$('[data-c]', list).forEach(function (b) { b.onclick = function () { P.fx.set(b.getAttribute('data-c')); drawHead(); draw(); }; });
    }
    inp.oninput = draw; drawHead(); draw();
    modal(T('curTitle'), box, { wide: true, nofocus: true });
    P.fx.latest().then(function (j) { LT = j; drawHead(); draw(); }, function () { LT = { r: {} }; draw(); });
    /* the toman's rate (tgju) where the toman matters: shown on its row and offered as the input's example */
    if ((P.fx.cur() === 'IRT' || LANG === 'fa' || LANG === 'ckb') && P.quoteRate && !(P.rateAt && P.rateAt(Date.now() / 1000))) P.quoteRate('IRT').load().then(function () { if (box.isConnected) { drawHead(); draw(); } }, function () { });
  }
  function paintCur() {
    var b = $('#pm-cur'); if (b && P.fx) { var c = P.fx.cur(), own = P.fx.own(c); b.innerHTML = '<img src="' + esc(P.fx.flag(c)) + '" alt="" width="18" height="18"><span>' + esc(curLabel(c)) + '</span>' + (own ? '<i class="pm-owndot" title="' + esc(T('yourRate')) + '"></i>' : ''); }
    var lb = $('#pm-lang span'); if (lb && LROW[LANG]) lb.textContent = LROW[LANG][1];
  }
  /* a new currency: charts of coins in the old one move to the new one (USDT charts stay), lists follow */
  function swapSym(sym, to) {
    var In = P.inst(sym); if (!In) return sym;
    if (In.kind === 'irt' || In.kind === 'fiat') return to === 'USD' ? In.base : to === 'IRT' ? In.base + '_IRT' : In.base + '_' + P.fx.sq(to);
    /* choosing the real dollar moves a USDT chart to the same coin in dollars (BTC → BTC/USD); other currencies leave USDT charts as they are */
    if (In.kind === 'usdt' && to === 'USN') return In.base + '_USD';
    if (In.kind === 'fxr') return to === 'USD' ? 'BTC' : to === 'IRT' ? 'IR_USDT' : 'USDT_' + P.fx.sq(to);
    return sym;
  }
  if (P.fx) P.fx.on(function (what, code) {
    if (!root) return;
    if (what === 'cur') {
      st.charts.forEach(function (c, i) { var n = swapSym(c.sym, code); if (n !== c.sym && SYM_RE.test(n)) { if (cells[i]) cells[i].setSym(n); else c.sym = n; } });
      paintCur(); paintTop(); setSide(st.side, true); emit('cur', code);
    }
    if (what === 'rate') { cells.forEach(function (c) { c.legend(); }); paintCur(); emit('rate', code); }
  });

  /* ---- bottom bar */
  var RANGES = [['1D', 86400, '1m'], ['5D', 432000, '5m'], ['1M', 2592000, '30m'], ['3M', 7776000, '1h'], ['6M', 15552000, '2h'], ['YTD', 'ytd', '1d'], ['1Y', 31536000, '1d'], ['5Y', 157680000, '1w'], ['All', 'all', '1w']];
  /* TradingView's «Sync date range» (Omid Dabbaghchi Mokri): a date range picked on one chart is picked on every chart */
  function setRange(r) {
    var want = r[2], L = st.sync.range ? cells.filter(function (c) { return !c.blind; }) : [active()];
    L.forEach(function (a) { if (a.cfg.tf !== want) { a.pendingRange = r[1]; a.setTF(want); } else a.showRange(r[1]); });
    paintTop();
  }
  function goDate(cell, ts) {
    var D = cell.disp; if (!D.length) { cell.pendingGo = ts; return; }
    if (ts < D[0].t) {
      if (cell.feed && !cell.feed.full) { cell.pendingGo = ts; cell.goTries = (cell.goTries || 0) + 1; if (cell.goTries > 12) { cell.pendingGo = null; cell.goTries = 0; toast(T('tooFar')); return; } cell.feed.more().then(function (ok) { if (!ok) { cell.pendingGo = null; toast(T('tooFar')); } }); return; }
      toast(T('tooFar')); ts = D[0].t;
    }
    cell.goTries = 0;
    var lg = P.t2l(D, ts, cell.tfSec()), r = cell.chart.timeScale().getVisibleLogicalRange(), w = r ? (r.to - r.from) : 120;
    cell.chart.timeScale().setVisibleLogicalRange({ from: lg - w / 2, to: lg + w / 2 });
  }
  function goDialog() {
    var f = h('<form class="pm-go"><label class="pm-field"><span></span><input class="pm-in" type="date" required></label><label class="pm-field"><span></span><input class="pm-in" type="time" value="00:00"></label><div class="pm-row"><button class="pm-btn pri" type="submit"></button></div><p class="pm-note"></p></form>');
    var sp = $$('span', f); sp[0].textContent = T('date'); sp[1].textContent = T('time') + ' (UTC)'; $('button', f).textContent = T('go'); $('.pm-note', f).textContent = T('goNote');
    $('input[type=date]', f).max = new Date().toISOString().slice(0, 10);
    f.onsubmit = function (e) { e.preventDefault(); var dv = $('input[type=date]', f).value, tv = $('input[type=time]', f).value || '00:00'; var ts = Date.parse(dv + 'T' + tv + ':00Z') / 1000; if (!isFinite(ts)) return; closeModal(); goDate(active(), ts); };
    modal(T('goTo'), f);
  }
  function cdText(cell) {
    var D = cell.disp, sec = cell.tfSec(); if (!st.look.cd || !D || !D.length || cell.replay || sec < 60 || cell.lateAt()) return '';
    var t0 = D[D.length - 1].t, end = t0 + sec;
    if (sec >= 28 * 86400) { var d = new Date(t0 * 1000), m = Math.max(1, Math.round(sec / (30 * 86400))); end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()) / 1000; }
    var left = end - Date.now() / 1000;
    if (left < 0 || left > end - t0) return '';
    var dd = Math.floor(left / 86400), hh = Math.floor(left % 86400 / 3600), mm = Math.floor(left % 3600 / 60), ss = Math.floor(left % 60);
    return (dd ? dd + 'd ' : '') + (dd || hh ? String(hh).padStart(2, '0') + ':' : '') + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
  }
  function clockTick() {
    var c = $('#pm-clock'); if (c) c.textContent = fmtT(Math.floor(Date.now() / 1000), 'hms') + ' (' + tzLabel() + ')';
    cells.forEach(function (cell) {
      var e = $('.pm-cd', cell.el); if (e && e.textContent) e.textContent = '';   /* the countdown lives on the price scale now */
      cell.lateUpd();
      if (!cell._cd) { cell.scOver(); return; }
      var t = cdText(cell); if (t !== cell._cd.txt) { cell._cd.txt = t; if (cell._cd.req) cell._cd.req(); }
      cell.scOver();
    });
  }

  /* ================================================================ build the page */
  /* TradingView's left toolbar: each button keeps the tool last picked from its group; the small arrow opens the group */
  var TGROUPS = [
    { id: 'cur', rows: [['cursor', 'dot', 'arrowc', 'demo', 'eraser']], heads: ['g_cursors'] },
    { id: 'lines', rows: [['trend', 'ray', 'info', 'ext', 'angle', 'hline', 'hray', 'vline', 'cross'], ['channel', 'regress', 'flat', 'disjoint'], ['pitch', 'schiff', 'mschiff', 'inside']], heads: ['g_lines', 'g_channels', 'g_pitch'] },
    { id: 'fib', rows: [['fib', 'fibext', 'fibch', 'fibtz', 'fibfan', 'fibtime', 'fibcirc', 'fibspiral', 'fibarc', 'fibwedge', 'pitchfan'], ['gannbox', 'gannsqf', 'gannsq', 'gann']], heads: ['g_fib', 'g_gann'] },
    { id: 'pat', rows: [['xabcd', 'cypher', 'hs', 'abcd', 'tri', 'drives'], ['ewimp', 'ewcor', 'ewtri', 'ewdbl', 'ewtrp'], ['cyclic', 'tcycle', 'sine']], heads: ['g_pat', 'g_elliott', 'g_cycles'] },
    { id: 'fc', rows: [['long', 'short', 'forecast', 'barpat', 'ghost', 'proj'], ['avwap', 'vrp', 'avp'], ['prange', 'drange', 'measure']], heads: ['g_proj', 'g_vol', 'g_measurer'] },
    { id: 'shape', rows: [['brush', 'hl'], ['arrowmk', 'arrow', 'arrowup', 'arrowdn', 'arrowlt', 'arrowrt'], ['rect', 'rrect', 'path', 'circ', 'circle', 'poly', 'tri3', 'arc', 'curve', 'dcurve']], heads: ['g_brush', 'g_arrows', 'g_shapes'] },
    { id: 'ann', rows: [['text', 'atext', 'note', 'pnote', 'pin', 'table', 'callout', 'comment', 'plabel', 'signpost', 'flag']], heads: ['g_text'] },
    { id: 'emo', emoji: 1 }
  ];
  var EMOJI = ['⭐', '🚀', '🔥', '💥', '⚡', '💰', '💸', '💎', '🎯', '📌', '🚩', '⚠️', '✅', '❌', '❓', '❗',
    '🐂', '🐻', '🐳', '🦄', '👀', '😎', '😱', '🤔', '😂', '😭', '👍', '👎', '🙏', '💪',
    '🌙', '☀️', '🎉', '🔔', '⏰', '📈', '📉', '⬆️', '⬇️', '➡️', '⬅️', '🔴', '🟢', '🟡', '🔵', '₿'];
  var CMODES = { cursor: 1, dot: 1, arrowc: 1, demo: 1, eraser: 1 };
  function groupOf(t) { for (var i = 0; i < TGROUPS.length; i++) { var G = TGROUPS[i]; if (G.rows && G.rows.some(function (r) { return r.indexOf(t) >= 0; })) return G; } return null; }
  /* a tool's tooltip: its name and, like TradingView, its key («Trend line (Alt + T)») */
  function tipT(t) { var kb = P.keys && P.keys.tool ? P.keys.tool(t) : ''; return T('t_' + t) + (kb ? ' (' + kb + ')' : ''); }
  function grpTool(G) { var t = st.tg && st.tg[G.id]; return t && G.rows.some(function (r) { return r.indexOf(t) >= 0; }) ? t : G.rows[0][0]; }
  function build() {
    root = $('#pro'); if (!root) return;
    root.setAttribute('translate', 'no'); root.classList.add('notranslate'); root.setAttribute('lang', TAG()); d.body.classList.add('pm-on');
    de.lang = TAG(); de.dir = RTL() ? 'rtl' : 'ltr';
    root.innerHTML =
      '<div class="pm-top" role="toolbar">' +
        '<button type="button" class="pm-symb" id="pm-sym"></button>' +
        '<button type="button" class="pm-exb" id="pm-ex" title="' + esc(T('exTitle')) + '" hidden></button>' +
        '<div class="pm-tfs" id="pm-tfs"></div>' +
        '<button type="button" class="pm-tb" id="pm-type"></button>' +
        '<div class="pm-tyfav" id="pm-tyfav" role="group"></div>' +
        '<button type="button" class="pm-tb" id="pm-ind" aria-label="' + esc(T('indicators')) + '">' + ic('fx') + '<span>' + esc(T('indicators')) + '</span></button>' +
        /* owner 2026-12-13: ODM sits right after the indicators, in Bitcoin orange */
        '<button type="button" class="pm-tb pm-odtb" id="pm-odm" title="' + esc(T('odTitle')) + '">' + ic('layers') + '<span>' + esc(T('odBtn')) + '</span></button>' +
        '<button type="button" class="pm-tb" id="pm-tpl" title="' + esc(T('templates')) + '">' + ic('tpl') + '<span class="pm-hide-s">' + esc(T('templates')) + '</span></button>' +
        /* TradingView keeps Alert on the top bar, right before Replay */
        '<button type="button" class="pm-tb" id="pm-alert" title="' + esc(T('alert')) + ' (Alt+A)">' + ic('bell') + '<span>' + esc(T('alert')) + '</span></button>' +
        '<button type="button" class="pm-tb" id="pm-rep">' + ic('replay') + '<span>' + esc(T('replay')) + '</span></button>' +
        /* owner 2026-12-23: the chart in 3D (assets/pro/m3d.js, fetched on the first click) */
        '<button type="button" class="pm-tb pm-3dtb" id="pm-3d" aria-pressed="false" title="' + esc(T('m3Title')) + '">' + ic('cube') + '<span>' + esc(T('m3Btn')) + '</span></button>' +
        '<button type="button" class="pm-tb pm-tbx" id="pm-code" title="' + esc(T('scriptEd')) + '">' + ic('code') + '<span class="pm-hide-s">' + esc(T('scriptShort')) + '</span></button>' +
        '<button type="button" class="pm-tb pm-tbx" id="pm-scr" title="' + esc(T('screenerBtn')) + '">' + ic('scan') + '<span class="pm-hide-s">' + esc(T('screenerBtn')) + '</span></button>' +
        '<button type="button" class="pm-tb pm-tbx" id="pm-pf" title="' + esc(T('pfTitle')) + '">' + ic('wallet') + '<span class="pm-hide-s">' + esc(T('pfShort')) + '</span></button>' +
        '<button type="button" class="pm-tb" id="pm-xt" title="' + esc(T('xt_title')) + '" aria-haspopup="menu">' + ic('plus') + '<span class="pm-hide-s">' + esc(T('xt_btn')) + '</span></button>' +
        '<button type="button" class="pm-tb pm-tbx" id="pm-bt" title="' + esc(T('tester')) + '">' + ic('bt') + '<span class="pm-hide-s">' + esc(T('testerShort')) + '</span></button>' +
        '<button type="button" class="pm-ib" id="pm-lay" title="' + esc(T('layout')) + '">' + ic('grid') + '</button>' +
        '<button type="button" class="pm-ib" id="pm-undo" title="' + esc(T('undo')) + '">' + ic('undo') + '</button>' +
        '<button type="button" class="pm-ib" id="pm-redo" title="' + esc(T('redo')) + '">' + ic('redo') + '</button>' +
        '<span class="pm-grow"></span>' +
        '<button type="button" class="pm-tb pm-ws" id="pm-ws"><span id="pm-name"></span><i id="pm-saved" class="pm-saved ok"></i>' + ic('chev', 'sm') + '</button>' +
        '<button type="button" class="pm-ib" id="pm-data" title="' + esc(T('dlTitle')) + '" aria-label="' + esc(T('dlTitle')) + '">' + ic('down') + '</button>' +
        '<button type="button" class="pm-ib" id="pm-shot" title="' + esc(T('snapshot')) + '">' + ic('camera') + '</button>' +
        '<button type="button" class="pm-ib" id="pm-fs" title="' + esc(T('fullscreen')) + '">' + ic('full') + '</button>' +
        '<button type="button" class="pm-ib" id="pm-set" title="' + esc(T('settings')) + '">' + ic('gear') + '</button>' +
        '<button type="button" class="pm-ib pm-sidebtn" id="pm-sidebtn" title="' + esc(T('panels')) + '">' + ic('side') + '</button>' +
      '</div>' +
      '<div class="pm-body"><div class="pm-tools" id="pm-tools" role="toolbar" aria-label="' + esc(T('drawing')) + '"></div><div class="pm-grid" id="pm-grid"></div>' +
        '<aside class="pm-side" id="pm-side"><div class="pm-stabs" role="tablist"></div><div class="pm-spanel"></div></aside></div>' +
      '<div class="pm-bot"><div class="pm-ranges" id="pm-ranges"></div><button type="button" class="pm-ib" id="pm-go" title="' + esc(T('goTo')) + '">' + ic('cal') + '</button>' +
        '<button type="button" class="pm-ib pm-penb" id="pm-pen" title="' + esc(T('drawing')) + '">' + ic('pen') + '</button><button type="button" class="pm-ib pm-thb" id="pm-theme"></button>' +
        /* TradingView's bottom tabs: the screener, the script editor and the strategy tester open from the same row */
        '<span class="pm-btabs" role="group"><button type="button" class="pm-tb" id="pm-bt-scr" aria-label="' + esc(T('screenerBtn')) + '">' + ic('tpl') + '<span class="pm-hide-s">' + esc(T('screenerBtn')) + '</span></button>' +
        (P.pedit ? '<button type="button" class="pm-tb" id="pm-bt-ed" aria-label="' + esc(T('scriptEd')) + '">' + ic('code') + '<span class="pm-hide-s">' + esc(T('scriptEd')) + '</span></button>' : '') +
        '<button type="button" class="pm-tb" id="pm-bt-st" aria-label="' + esc(T('tester')) + '">' + ic('long') + '<span class="pm-hide-s">' + esc(T('tester')) + '</span></button></span><span class="pm-grow"></span>' +
        /* language and currency sit with the clock (the visitor's own settings); first in the row on phones */
        '<button type="button" class="pm-tb pm-lgb" id="pm-lang" title="' + esc(T('langTitle')) + '" aria-label="' + esc(T('langTitle')) + '">' + ic('globe') + '<span class="pm-hide-s"></span></button>' +
        '<button type="button" class="pm-tb pm-curb" id="pm-cur" title="' + esc(T('curTitle')) + '" aria-label="' + esc(T('curTitle')) + '"></button>' +
        '<button type="button" class="pm-clock" id="pm-clock" title="' + esc(T('timezone')) + '"></button><div class="pm-scale" id="pm-scale"><button type="button" data-s="pct">%</button><button type="button" data-s="log">log</button><button type="button" data-s="auto">auto</button></div></div>';
    grid = $('#pm-grid');
    /* tools */
    buildTools();
    /* ranges */
    var rg = $('#pm-ranges'); RANGES.forEach(function (r) { var b = h('<button type="button"></button>'); b.textContent = r[0] === 'All' ? T('all') : r[0]; b.onclick = function () { setRange(r); }; rg.appendChild(b); });
    /* toolbar actions */
    $('#pm-sym').onclick = function () { symbolSearch(''); };
    $('#pm-type').onclick = function (e) { typeMenu(e.currentTarget); };
    $('#pm-ind').onclick = indDialog;
    $('#pm-ex').onclick = function (e) {
      var a = active();
      menu(e.currentTarget, [{ head: T('exTitle') }].concat(P.exList().map(function (id) {
        return { label: P.exName(id), hint: id === 'binance' ? T('exAuto') : P.EX[id].q, on: (a.cfg.ex || 'binance') === id, act: function () { a.setEx(id); if (st.sync.sym && !a.blind) cells.forEach(function (c) { if (c !== a && !c.blind && c.cfg.sym === a.cfg.sym) c.setEx(id); }); } };
      })).concat([{ sep: 1 }, { html: (function () { var p = h('<p class="pm-mnote"></p>'); p.textContent = T('exNote'); return p; })() }]));
    };
    $('#pm-code').onclick = function () { scriptEditor(null); };
    /* owner 2026-12-14: the watchlist side panel is as wide as the visitor drags it (computer only; a double click puts it back) */
    (function () {
      var side = $('#pm-side', root); if (!side) return;
      var grip = h('<div class="pm-srz" role="separator" aria-orientation="vertical" title="' + esc(T('resize') || '') + '"></div>'); side.appendChild(grip);
      var LIM = function (w) { return Math.round(Math.max(220, Math.min(w, Math.min(760, root.clientWidth * 0.6)))); };
      var put = function (w) { if (w) root.style.setProperty('--pm-sw', LIM(w) + 'px'); else root.style.removeProperty('--pm-sw'); };
      try { var w0 = +localStorage.getItem('ek_sidew'); if (w0) put(w0); } catch (e) { }
      grip.addEventListener('pointerdown', function (e) {
        if (e.button) return; e.preventDefault(); var pan = $('.pm-spanel', side); if (!pan) return;
        var x0 = e.clientX, w = pan.getBoundingClientRect().width, onRight = side.getBoundingClientRect().left > root.getBoundingClientRect().left + root.clientWidth / 2, raf = 0, last = w;
        grip.setPointerCapture && grip.setPointerCapture(e.pointerId); root.classList.add('pm-sizing');
        var mv = function (ev) { last = LIM(w + (onRight ? x0 - ev.clientX : ev.clientX - x0)); put(last); if (!raf) raf = requestAnimationFrame(function () { raf = 0; fit(); }); };
        var up = function () { grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); root.classList.remove('pm-sizing'); try { localStorage.setItem('ek_sidew', String(last)); } catch (er) { } fit(); };
        grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
      });
      grip.addEventListener('dblclick', function () { put(0); try { localStorage.removeItem('ek_sidew'); } catch (er) { } fit(); });
    })();
    /* owner 2026-12-14: when the top bar does not fit, an arrow at each end that still hides buttons says there is more, and moves it */
    (function () {
      var top = $('.pm-top', root); if (!top) return;
      if (getComputedStyle(root).position === 'static') root.style.position = 'relative';
      var mk = function (side) { var b = h('<button type="button" class="pm-tarr pm-tarr' + side + '" tabindex="-1" aria-hidden="true" hidden>' + ic('chev') + '</button>'); root.appendChild(b); return b; };
      var L = mk('l'), R = mk('r');
      function upd() {
        var max = top.scrollWidth - top.clientWidth, x = top.scrollLeft, rtl = getComputedStyle(top).direction === 'rtl';
        var r = top.getBoundingClientRect(), pr = root.getBoundingClientRect();
        [L, R].forEach(function (b) { b.style.top = (r.top - pr.top + root.clientTop) + 'px'; b.style.height = r.height + 'px'; });
        L.style.left = (r.left - pr.left - root.clientLeft) + 'px'; R.style.left = (r.right - pr.left - root.clientLeft - 26) + 'px';
        var leftEnd = rtl ? -x >= max - 2 : x <= 2, rightEnd = rtl ? x >= -2 : x >= max - 2;
        put(L, max <= 2 || leftEnd); put(R, max <= 2 || rightEnd);
      }
      /* an arrow that runs out under the pointer stays (dimmed) until the pointer leaves, so the site-menu logo under it does not open on its own */
      function put(b, v) {
        if (v && !b.hidden && b.matches(':hover')) { b.classList.add('pm-tarrz'); b.onmouseleave = function () { b.onmouseleave = null; b.classList.remove('pm-tarrz'); upd(); }; return; }
        if (!v) { b.classList.remove('pm-tarrz'); b.onmouseleave = null; }
        b.hidden = v;
      }
      L.onclick = function () { top.scrollBy({ left: -top.clientWidth * 0.6, behavior: 'smooth' }); };
      R.onclick = function () { top.scrollBy({ left: top.clientWidth * 0.6, behavior: 'smooth' }); };
      top.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd);
      try { new ResizeObserver(upd).observe(top); } catch (e) { }
      setTimeout(upd, 300); setTimeout(upd, 1500);
    })();
    $('#pm-pf').onclick = function () { if (P.portfolio) P.portfolio(); };
    $('#pm-odm').onclick = function () { if (P.odmDialog) P.odmDialog(); };
    $('#pm-xt').onclick = function () { if (P.xtMenu) P.xtMenu(this); };
    $('#pm-data').onclick = function () { if (P.dataLib) P.dataLib(); };
    $('#pm-scr').onclick = function () { if (P.screener) P.screener(); };
    $('#pm-tpl').onclick = function (e) { tplMenu(e.currentTarget); };
    $('#pm-rep').onclick = function () { if (P.replayToggle) P.replayToggle(active()); };
    $('#pm-3d').onclick = function () { open3d(active()); };
    $('#pm-bt').onclick = function () { if (P.stester) P.stester.show(active()); };
    $('#pm-alert').onclick = function () { if (P.alertDialog) P.alertDialog(active()); };
    $('#pm-lay').onclick = function (e) { layoutMenu(e.currentTarget); };
    $('#pm-undo').onclick = doUndo; $('#pm-redo').onclick = doRedo;
    $('#pm-ws').onclick = function (e) { wsMenu(e.currentTarget); };
    $('#pm-shot').onclick = pngShot; $('#pm-fs').onclick = fullscreen;
    $('#pm-set').onclick = function (e) { settingsMenu(e.currentTarget); };
    $('#pm-cur').onclick = curDialog; $('#pm-lang').onclick = langDialog;
    $('#pm-theme').onclick = toggleTheme; themeBtn();
    paintCur();
    $('#pm-go').onclick = goDialog;
    $('#pm-bt-scr').onclick = function () { if (P.screener) P.screener(); };
    if ($('#pm-bt-ed')) $('#pm-bt-ed').onclick = function () { setSide(st.side === 'pine' ? null : 'pine'); };
    $('#pm-bt-st').onclick = function () { if (P.stester) P.stester.toggle(active()); };
    $('#pm-clock').onclick = function (e) { menu(e.currentTarget, tzItems(), { cls: 'pm-tzm' }); var on = document.querySelector('.pm-tzm .pm-mi.on'); if (on) on.scrollIntoView({ block: 'center' }); };
    $('#pm-pen').onclick = function () { root.classList.toggle('pm-pens'); fit(); };
    $('#pm-sidebtn').onclick = function () { setSide(st.side ? null : 'watch'); };
    $$('#pm-scale button').forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute('data-s'), sc = active().cfg.scale;
        if (k === 'auto') sc.auto = sc.auto ? 0 : 1; else if (k === 'log') sc.mode = sc.mode === 1 ? 0 : 1; else sc.mode = sc.mode === 2 ? 0 : 2;
        active().applyPrec(); paintTop(); save();
      };
    });
    buildSide();
    fit();
    if (wired) return;
    wired = true;
    /* language buttons in the site header */
    var LG = d.getElementById('langs');
    if (LG) LG.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-l]'); if (!b) return;
      var l = b.getAttribute('data-l');
      if (PAGE_LANG) { e.preventDefault(); goLang(l); return; }                        /* a /market/<code>/ page: the site's switch goes back to /market/ */
      if (l === 'ar' || LANG === 'ar') return;      /* Arabic switches are handled by ar.js (it reloads) */
      if (['fa', 'ckb', 'en'].indexOf(l) < 0 || l === LANG) return;
      try { localStorage.setItem('ck_lang', l); } catch (er) { }
      var turn = function () {
        LANG = l; FMT = {}; FMTD = {}; if (P.fx) P.fx.init(l); root.setAttribute('lang', l); de.lang = l; de.dir = RTL() ? 'rtl' : 'ltr';
        var keep = st; closeModal(); closeMenu(); cells.forEach(function (c) { c.destroy(); }); cells = []; build(); st = keep; buildGrid(); emit('lang');
        pageText();
      };
      if (!(P.words && P.words(l, turn))) turn();      /* on the published site a language's words are a file of their own (scripts/market_words.mjs): first they, then the switch */
    });
    if (window.ResizeObserver) new ResizeObserver(debounce(fit, 60)).observe(d.body);
    addEventListener('storage', function (e) {
      if (e.key && (/^ek_pd_[0-9a-f]$/.test(e.key) || e.key === 'ek_pro_draw')) absorb('tab');
      if (!MG && e.key === 'ek_pro_draw') { var nd = S.get('ek_pro_draw', {}); if (nd && typeof nd === 'object' && !Array.isArray(nd)) { DRAW = nd; cells.forEach(function (c) { c.drawer.update(); c.ovl.update(); }); } }
      if (e.key) emit('storage', e.key);
    });
    addEventListener('load', function () { fit(); setTimeout(fit, 1200); setTimeout(fit, 3500); });
    addEventListener('resize', debounce(fit, 80));
    d.addEventListener('fullscreenchange', function () { root.classList.toggle('pm-fs', !!d.fullscreenElement); fit(); });
  }
  /* the workspace fills the screen under the site header and above the mobile tab bar */
  function fit() {
    if (!root) return;
    if (root.classList.contains('pm-fs')) { root.style.height = ''; return; }
    var top = root.getBoundingClientRect().top + scrollY, bh = 0;
    ['ekb', 'nxr'].forEach(function (id) { var b = d.getElementById(id); if (!b) return; var cs = getComputedStyle(b); if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position !== 'fixed') return; var r = b.getBoundingClientRect(); if (r.height && r.top > innerHeight / 2) bh = Math.max(bh, innerHeight - r.top); });
    var vis = top - scrollY, hgt = Math.max(420, innerHeight - Math.max(0, vis) - bh - 8);
    root.style.height = hgt + 'px';
  }
  var eraserOn = false;
  /* like TradingView: picking a tool by shortcut or menu puts it on its group's rail button */
  function grpShow(t) {
    TGROUPS.forEach(function (G) {
      if (!G.rows || !G.rows.some(function (r) { return r.indexOf(t) >= 0; })) return;
      var tb = $('#pm-tools [data-g="' + G.id + '"] [data-tool]'); if (!tb) return;
      st.tg = st.tg || {}; if (st.tg[G.id] !== t) { st.tg[G.id] = t; save(); }
      if (tb.getAttribute('data-tool') !== t) { tb.setAttribute('data-tool', t); tb.innerHTML = ic(t); tb.title = tipT(t); tb.setAttribute('aria-label', T('t_' + t)); }
    });
  }
  function setTool(t) {
    closeFly();
    if (CMODES[t]) { eraserOn = t === 'eraser'; if (!eraserOn) { st.cm = t; save(); } curTool = null; }
    else { curTool = t || null; eraserOn = false; if (t) grpShow(t); }
    cells.forEach(function (c) { c.drawer.setTool(c.i === st.active ? curTool : null); c.drawer.eraser = eraserOn; });
    applyCm(); paintTools(); toolBar();
  }
  /* the tool's own settings appear as soon as it is picked: they are what the next drawing starts with */
  function toolBar() {
    $$('.pm-toolbar').forEach(function (x) { x.remove(); });
    if (!curTool || curTool === 'zoom' || curTool === 'measure') return;
    var cell = active(), bar = h('<div class="pm-selbar pm-toolbar" role="toolbar"><b class="pm-tbn"></b></div>'), ls = lastStyle || {};
    $('.pm-tbn', bar).textContent = T('t_' + curTool);
    function set(k, v) { lastStyle = Object.assign({ c: '#f7931a', w: 1, d: 0 }, lastStyle || {}); lastStyle[k] = v; toolBar(); }
    COLORS.forEach(function (c) { var b = h('<button type="button" class="pm-sw' + ((ls.c || '#f7931a') === c ? ' on' : '') + '" style="background:' + c + '" aria-label="' + c + '"></button>'); b.onclick = function () { set('c', c); }; bar.appendChild(b); });
    var w = h('<button type="button" class="pm-ib pm-wb">' + (ls.w || 1) + 'px</button>'); w.onclick = function () { set('w', ((ls.w || 1) % 4) + 1); }; bar.appendChild(w);
    var ds = h('<button type="button" class="pm-ib pm-wb">' + ['━', '┅', '┈'][ls.d || 0] + '</button>'); ds.onclick = function () { set('d', ((ls.d || 0) + 1) % 3); }; bar.appendChild(ds);
    var hint = h('<small class="pm-tbh"></small>'); hint.textContent = T('toolHint'); bar.appendChild(hint);
    cell.el.appendChild(bar);
  }
  /* TradingView's «Demonstration» cursor (Omid Dabbaghchi Mokri): a soft round spot follows the pointer over the chart,
     and a ring spreads out of it on every press, so a viewer of a stream or a screen share can follow the pointer */
  var demoEl = null;
  function demoCursor() {
    if (!root || demoEl) return;
    demoEl = h('<i class="pm-demo" aria-hidden="true"></i>'); document.body.appendChild(demoEl);
    function on(e) { return root.classList.contains('pm-cm-demo') && e.target && e.target.closest && e.target.closest('#pro .pm-grid'); }
    addEventListener('pointermove', function (e) { if (!on(e)) { demoEl.style.opacity = '0'; return; } demoEl.style.opacity = '1'; demoEl.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; }, { passive: true });
    addEventListener('pointerdown', function (e) { if (!on(e)) return; var r = h('<i class="pm-demor" aria-hidden="true"></i>'); r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(function () { r.remove(); }, 700); }, true);
  }
  function applyCm() {
    var hide = !curTool && !eraserOn && (st.cm === 'dot' || st.cm === 'arrowc' || st.cm === 'demo');
    cells.forEach(function (c) { try { c.chart.applyOptions({ crosshair: { vertLine: { visible: !hide }, horzLine: { visible: !hide } } }); } catch (e) { } });
  }
  function buildTools() {
    var tools = $('#pm-tools'), th = '';
    TGROUPS.forEach(function (G) {
      var t = G.emoji ? 'emoji' : grpTool(G), icon = G.emoji ? emoBtnHtml(st.emoji || EMOJI[0]) : ic(t);
      th += '<div class="pm-tg" data-g="' + G.id + '"><button type="button" class="pm-tool" data-tool="' + t + '" title="' + esc(G.emoji ? T('t_emoji') : tipT(t)) + '" aria-label="' + esc(T(G.emoji ? 't_emoji' : 't_' + t)) + '">' + icon + '</button>' +
        '<button type="button" class="pm-tfly" data-fly="' + G.id + '" aria-label="' + esc(T('moreTools')) + '" aria-haspopup="menu"><i></i></button></div>';
    });
    th += '<i class="pm-tsep"></i>' +
      '<button type="button" class="pm-tool" data-tool="measure" title="' + esc(tipT('measure')) + '">' + ic('measure') + '</button>' +
      '<button type="button" class="pm-tool" data-tool="zoom" title="' + esc(tipT('zoom')) + '">' + ic('zoomin') + '</button>' +
      '<button type="button" class="pm-tool" data-opt="zoomout" title="' + esc(T('zoomOut')) + '">' + ic('zoomout') + '</button>' +
      '<i class="pm-tsep"></i>' +
      '<div class="pm-tg"><button type="button" class="pm-tool' + (st.magnet ? ' on' : '') + '" data-opt="magnet" title="' + esc(T(st.magnet === 2 ? 'magnetS' : 'magnetW')) + '">' + ic(st.magnet === 2 ? 'magnet2' : 'magnet') + '</button><button type="button" class="pm-tfly" data-fly="magnet" aria-label="' + esc(T('magnet')) + '"><i></i></button></div>' +
      '<button type="button" class="pm-tool' + (st.keep ? ' on' : '') + '" data-opt="keep" title="' + esc(T('keepDraw')) + '">' + ic('keep') + '</button>' +
      '<button type="button" class="pm-tool" data-opt="lockall" title="' + esc(T('lockAll')) + '">' + ic('lock') + '</button>' +
      '<div class="pm-tg"><button type="button" class="pm-tool" data-opt="hide" title="' + esc(T('hideAll')) + '">' + ic('eye') + '</button><button type="button" class="pm-tfly" data-fly="hide" aria-label="' + esc(T('hideAll')) + '"><i></i></button></div>' +
      '<div class="pm-tg"><button type="button" class="pm-tool" data-opt="clear" title="' + esc(T('clearAll')) + '">' + ic('trash') + '</button><button type="button" class="pm-tfly" data-fly="clear" aria-label="' + esc(T('clearAll')) + '"><i></i></button></div>';
    tools.innerHTML = th;
    $$('[data-tool]', tools).forEach(function (b) { b.onclick = function () { setTool(b.getAttribute('data-tool')); }; });
    $$('[data-fly]', tools).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); flyout(b, b.getAttribute('data-fly')); }; });
    $$('[data-opt]', tools).forEach(function (b) { b.onclick = function () { toolOpt(b.getAttribute('data-opt'), b); }; });
    paintTools(); favBar();
  }
  function paintTools() {
    var on = curTool || (eraserOn ? 'eraser' : st.cm || 'cursor');
    $$('#pm-favbar [data-ft]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-ft') === (curTool || (eraserOn ? 'eraser' : null))); });
    $$('#pm-tools [data-tool]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tool') === on); });
    $$('#pm-tools [data-opt="magnet"]').forEach(function (b) { b.classList.toggle('on', !!st.magnet); b.innerHTML = ic(st.magnet === 2 ? 'magnet2' : 'magnet'); b.title = T(st.magnet === 2 ? 'magnetS' : st.magnet ? 'magnetW' : 'magnet'); });
    if (root) { root.classList.toggle('pm-cm-dot', st.cm === 'dot' && !curTool && !eraserOn); root.classList.toggle('pm-cm-arrow', st.cm === 'arrowc' && !curTool && !eraserOn); root.classList.toggle('pm-cm-erase', eraserOn && !curTool); root.classList.toggle('pm-cm-demo', st.cm === 'demo' && !curTool && !eraserOn); demoCursor(); }
  }
  /* ---- favourite tools: a star in every tool list, and a small bar floating over the chart that holds them.
     The bar can be dragged anywhere inside the workspace (its place is kept as a fraction of the workspace, so it
     survives a resize), its buttons can be dragged into another order, and it disappears when the last star is removed. */
  function favTools() { return st.ftools || []; }
  function toggleFav(t) {
    var a = favTools().slice(), k = a.indexOf(t);
    if (k >= 0) a.splice(k, 1); else { if (a.length >= 24) { toast(T('favFull')); return false; } a.push(t); }
    st.ftools = a; save(); favBar(); return k < 0;
  }
  function favBar() {
    var old = $('#pm-favbar'); if (old) old.remove();
    var a = favTools(); if (!a.length || !root) return;
    var bar = h('<div id="pm-favbar" class="pm-favbar" role="toolbar" aria-label="' + esc(T('favTools')) + '"><i class="pm-fgrip" title="' + esc(T('favMove')) + '"></i></div>');
    var on = curTool || (eraserOn ? 'eraser' : null), dragT = null;
    a.forEach(function (t) {
      var b = h('<button type="button" class="pm-tool pm-ftool' + (t === on ? ' on' : '') + '" draggable="true" data-ft="' + t + '" title="' + esc(tipT(t)) + '" aria-label="' + esc(T('t_' + t)) + '">' + ic(t) + '</button>');
      b.onclick = function () { setTool(curTool === t ? null : t); };
      b.oncontextmenu = function (e) { e.preventDefault(); e.stopPropagation(); menu(b, [{ label: T('favDel'), icon: 'star', act: function () { toggleFav(t); } }]); };
      b.ondragstart = function (e) { dragT = t; b.classList.add('drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t); } catch (x) { } };
      b.ondragend = function () { dragT = null; b.classList.remove('drag'); };
      b.ondragover = function (e) { if (dragT && dragT !== t) e.preventDefault(); };
      b.ondrop = function (e) { e.preventDefault(); if (!dragT || dragT === t) return; var l = favTools().slice(), from = l.indexOf(dragT), to = l.indexOf(t); if (from < 0 || to < 0) return; l.splice(from, 1); l.splice(to, 0, dragT); st.ftools = l; save(); favBar(); };
      bar.appendChild(b);
    });
    root.appendChild(bar);
    function place() {
      var R = root.getBoundingClientRect(), w = bar.offsetWidth, hh = bar.offsetHeight, fb = st.fbar || { x: 0.05, y: 0.14 };            /* first time: under the legend, clear of the selection bar */
      bar.style.left = Math.round(Math.max(st.fbar ? 4 : 52, Math.min(R.width - w - 4, fb.x * (R.width - w)))) + 'px';
      bar.style.top = Math.round(Math.max(4, Math.min(R.height - hh - 4, fb.y * (R.height - hh)))) + 'px';
    }
    place();
    var grip = $('.pm-fgrip', bar);
    grip.onpointerdown = function (e) {
      e.preventDefault(); var R = root.getBoundingClientRect(), ox = e.clientX - bar.offsetLeft, oy = e.clientY - bar.offsetTop; grip.setPointerCapture && grip.setPointerCapture(e.pointerId);
      grip.onpointermove = function (m) {
        var w = bar.offsetWidth, hh = bar.offsetHeight, x = Math.max(4, Math.min(R.width - w - 4, m.clientX - ox)), y = Math.max(4, Math.min(R.height - hh - 4, m.clientY - oy));
        bar.style.left = x + 'px'; bar.style.top = y + 'px'; st.fbar = { x: R.width > w ? x / (R.width - w) : 0, y: R.height > hh ? y / (R.height - hh) : 0 };
      };
      grip.onpointerup = grip.onpointercancel = function () { grip.onpointermove = null; save(); };
    };
  }
  addEventListener('resize', function () { if ($('#pm-favbar')) favBar(); });

  /* ---- the emoji / sticker / icon picker (emoji.js holds the three sets) */
  var emoTab = 'emo', emoCat = 'mk';
  function emoHtml(x) {
    if (x && x.slice(0, 4) === 'stk:' && P.STK[x.slice(4)]) { var K = P.STK[x.slice(4)]; return '<span class="pm-stk" style="background:' + K[1] + ';color:' + K[2] + '">' + esc(K[0]) + '</span>'; }
    if (x && x.slice(0, 4) === 'ico:' && P.ICO[x.slice(4)]) return '<svg class="pm-icoi" viewBox="0 0 24 24" aria-hidden="true"><path d="' + P.ICO[x.slice(4)] + '"/></svg>';
    return '<span class="pm-emo">' + esc(x || EMOJI[0]) + '</span>';
  }
  function emoBtnHtml(x) { return x && x.slice(0, 4) === 'stk:' ? '<span class="pm-emo">🏷️</span>' : emoHtml(x); }
  function pickEmo(x) {
    if (!P.emoOk(x)) return;
    st.emoji = x; st.emoR = [x].concat((st.emoR || []).filter(function (y) { return y !== x; })).slice(0, 24); save();
    var tb = $('#pm-tools [data-g="emo"] [data-tool]'); if (tb) tb.innerHTML = emoBtnHtml(x);
    closeFly(); setTool('emoji');
  }
  function emoPicker(f) {
    var top = h('<div class="pm-ecats" role="tablist"></div>'), body = h('<div class="pm-ebody"></div>'), foot = h('<div class="pm-etabs" role="tablist"></div>');
    f.appendChild(top); f.appendChild(body); f.appendChild(foot);
    function cell(x, wide) { var b = h('<button type="button" class="pm-emob' + (wide ? ' wide' : '') + '">' + emoHtml(x) + '</button>'); b.onclick = function (e) { e.stopPropagation(); pickEmo(x); }; return b; }
    function title(t) { var hd = h('<div class="pm-fh"></div>'); hd.textContent = t; body.appendChild(hd); }
    function grid(list, wide) { var g = h('<div class="pm-emog' + (wide ? ' wide' : '') + '"></div>'); list.forEach(function (x) { g.appendChild(cell(x, wide)); }); body.appendChild(g); }
    function paint() {
      top.innerHTML = ''; body.innerHTML = ''; body.scrollTop = 0;
      $$('button', foot).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === emoTab); });
      if (emoTab === 'emo') {
        var cats = P.emoCats(), rec = (st.emoR || []).filter(function (x) { return x.slice(0, 4) !== 'stk:' && x.slice(0, 4) !== 'ico:'; });
        if (emoCat === 'rec' && !rec.length) emoCat = 'mk';
        [{ id: 'rec', tab: '🕘' }].concat(cats).forEach(function (c) {
          if (c.id === 'rec' && !rec.length) return;
          var b = h('<button type="button" role="tab" class="pm-ecat' + (c.id === emoCat ? ' on' : '') + '" title="' + esc(T('ec_' + c.id)) + '" aria-label="' + esc(T('ec_' + c.id)) + '"></button>'); b.textContent = c.tab;
          b.onclick = function (e) { e.stopPropagation(); emoCat = c.id; paint(); }; top.appendChild(b);
        });
        var cur = cats.filter(function (c) { return c.id === emoCat; })[0];
        title(T('ec_' + emoCat)); grid(emoCat === 'rec' ? rec : cur ? cur.list : []);
      } else if (emoTab === 'stk') {
        top.style.display = 'none';
        P.STK_GROUPS.forEach(function (gr) { title(T('sg_' + gr)); grid(Object.keys(P.STK).filter(function (id) { return P.STK[id][3] === gr; }).map(function (id) { return 'stk:' + id; }), true); });
      } else {
        top.style.display = 'none'; title(T('emoIcons')); grid(Object.keys(P.ICO).map(function (id) { return 'ico:' + id; }));
        var nt = h('<div class="pm-enote"></div>'); nt.textContent = T('emoIcoNote'); body.appendChild(nt);
      }
      if (emoTab === 'emo') top.style.display = '';
    }
    [['emo', 'emoEmojis'], ['stk', 'emoStickers'], ['ico', 'emoIcons']].forEach(function (t) {
      var b = h('<button type="button" role="tab" data-t="' + t[0] + '"></button>'); b.textContent = T(t[1]);
      b.onclick = function (e) { e.stopPropagation(); emoTab = t[0]; paint(); }; foot.appendChild(b);
    });
    paint();
  }

  /* ---- the command palette (Ctrl+K / Cmd+K): every tool and the main actions, found by typing */
  function palette() {
    closeMenu(); closeFly();
    var rows = [];
    TGROUPS.forEach(function (G) { (G.rows || []).forEach(function (r) { r.forEach(function (t) { rows.push({ n: T('t_' + t), g: T('favTools'), i: ic(t), act: function () { setTool(t); } }); }); }); });
    [['csTitle', 'gear', function () { chartSettings('sym'); }], ['indicators', 'fx', function () { indDialog(); }], ['symbol', 'layers', function () { symbolSearch(''); }],
      ['ctxFit', 'fit', function () { var a = active(); if (a) a.chart.timeScale().fitContent(); }], ['fullscreen', 'expand', function () { fullscreen(); }],
      ['t_emoji', 'emoji', function () { var b = $('#pm-tools [data-fly="emo"]'); if (b) flyout(b, 'emo'); }], ['wsTitle', 'tpl', function () { presetDialog(); }], ['rcTitle', 'scale', function () { if (P.riskCentre) P.riskCentre(); }], ['mtfTitle', 'grid', function () { if (P.mtf) P.mtf(); }], ['plBoardT', 'wallet', function () { if (P.riskBoard) P.riskBoard(); }], ['djTitle', 'note', function () { if (P.journal) P.journal(); }], ['odTitle', 'layers', function () { if (P.odmDialog) P.odmDialog(); }], ['dlTitle', 'down', function () { if (P.dataLib) P.dataLib(); }], ['rsTitle', 'trash', function () { resetPage(); }]].forEach(function (a) { rows.push({ n: T(a[0]), g: T('palActions'), i: ic(a[1]), act: a[2] }); });
    THEME_LIST.forEach(function (th) { rows.push({ n: T('csTheme') + ': ' + T(th[1]), g: T('palActions'), i: ic('gear'), act: function () { st.look = saneLook(Object.assign({}, LOOK0, THEMES[th[0]], { theme: th[0] })); applyLook(true); } }); });
    st.fav.forEach(function (tf) { rows.push({ n: tf, g: T('palTf'), i: ic('cal'), act: function () { applyTF(tf); } }); });
    var f = h('<div class="pm-pal"><input class="pm-in" type="search" autocomplete="off" spellcheck="false"><div class="pm-pall" role="listbox"></div></div>'), inp = $('input', f), list = $('.pm-pall', f), sel = 0, shown = [];
    inp.placeholder = T('palHint');
    function paint() {
      var q = inp.value.trim().toLowerCase(); shown = rows.filter(function (r) { return !q || r.n.toLowerCase().indexOf(q) >= 0; }).slice(0, 60); sel = Math.min(sel, Math.max(0, shown.length - 1)); list.innerHTML = '';
      shown.forEach(function (r, k) { var b = h('<button type="button" role="option" class="pm-palr' + (k === sel ? ' on' : '') + '">' + r.i + '<span></span><small></small></button>'); $('span', b).textContent = r.n; $('small', b).textContent = r.g; b.onclick = function () { closeModal(); r.act(); }; list.appendChild(b); });
      if (!shown.length) { var e = h('<div class="pm-enote"></div>'); e.textContent = T('palNone'); list.appendChild(e); }
    }
    inp.oninput = function () { sel = 0; paint(); };
    inp.onkeydown = function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!shown.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; paint(); var o = $('.pm-palr.on', list); if (o && o.scrollIntoView) o.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); if (shown[sel]) { var r = shown[sel]; closeModal(); r.act(); } }
    };
    paint(); modal(T('palTitle'), f, { nofocus: true }); setTimeout(function () { inp.focus(); }, 30);
  }

  /* the group's list, TradingView style: headings, an icon and a name per tool */
  var openFly = null;
  function closeFly() { if (openFly) { openFly.remove(); openFly = null; } }
  function flyout(btn, gid) {
    if (openFly && openFly._g === gid) { closeFly(); return; }
    closeFly(); closeMenu();
    var f = h('<div class="pm-fly" role="menu" dir="' + (RTL() ? 'rtl' : 'ltr') + '" lang="' + TAG() + '"></div>'); f._g = gid;
    function item(key, label, icon, onA, act, favable) {
      var kb = favable && P.keys && P.keys.tool ? P.keys.tool(key) : '';
      var b = h('<button type="button" role="menuitem" class="pm-fi' + (onA ? ' on' : '') + '">' + icon + '<span></span>' + (kb ? '<small class="pm-fkb" dir="ltr"></small>' : '') + '</button>'); $('span', b).textContent = label; if (kb) $('.pm-fkb', b).textContent = kb;
      b.onclick = function (e) { e.stopPropagation(); closeFly(); act(); }; f.appendChild(b);
      if (favable) {                                       /* the star: one click keeps the tool on the favourites bar */
        var isF = favTools().indexOf(key) >= 0, sb = h('<i class="pm-star' + (isF ? ' on' : '') + '" role="button" tabindex="0" aria-pressed="' + isF + '" title="' + esc(T(isF ? 'favDel' : 'favAdd')) + '">' + ic('star') + '</i>');
        sb.onclick = function (e) { e.stopPropagation(); var on = toggleFav(key); sb.classList.toggle('on', on); sb.setAttribute('aria-pressed', on); sb.title = T(on ? 'favDel' : 'favAdd'); sb.classList.remove('pop'); void sb.offsetWidth; sb.classList.add('pop'); };
        sb.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sb.onclick(e); } };
        b.appendChild(sb);
      }
    }
    function head(k) { var hd = h('<div class="pm-fh"></div>'); hd.textContent = T(k); f.appendChild(hd); }
    var G = TGROUPS.filter(function (x) { return x.id === gid; })[0];
    if (G && G.emoji) {
      f.classList.add('pm-fly-emo'); emoPicker(f);
    } else if (G) {
      G.rows.forEach(function (row, i) {
        if (G.heads && G.heads[i]) head(G.heads[i]);
        row.forEach(function (t) { item(t, T('t_' + t), ic(t), t === (curTool || (eraserOn ? 'eraser' : st.cm || 'cursor')), function () { st.tg = st.tg || {}; st.tg[G.id] = t; save(); var tb = $('#pm-tools [data-g="' + G.id + '"] [data-tool]'); if (tb) { tb.setAttribute('data-tool', t); tb.innerHTML = ic(t); tb.title = tipT(t); tb.setAttribute('aria-label', T('t_' + t)); } setTool(t); }, true); });
      });
    } else if (gid === 'magnet') {
      item('m0', T('magnetOff'), ic('magnet'), !st.magnet, function () { setMagnet(0); });
      item('m1', T('magnetW'), ic('magnet'), st.magnet === 1, function () { setMagnet(1); });
      item('m2', T('magnetS'), ic('magnet2'), st.magnet === 2, function () { setMagnet(2); });
    } else if (gid === 'hide') {
      item('hd', T('hideDraw'), ic('pen'), false, function () { toolOpt('hide'); });
      item('hi', T('hideInds'), ic('fx'), false, function () { toolOpt('hideinds'); });
      item('ha', T('hideBoth'), ic('eyeoff'), false, function () { toolOpt('hide'); toolOpt('hideinds'); });
    } else if (gid === 'clear') {
      item('cd', T('clearDraw'), ic('pen'), false, function () { toolOpt('clear'); });
      item('ci', T('clearInds'), ic('fx'), false, function () { toolOpt('clearinds'); });
      item('ca', T('clearBoth'), ic('trash'), false, function () { toolOpt('clearboth'); });
      item('rs', T('rsTitle') + '…', ic('undo'), false, function () { closeFly(); resetPage(); });
    }
    (root || d.body).appendChild(f); openFly = f;
    var r = btn.getBoundingClientRect(), R = root.getBoundingClientRect(), fw = f.offsetWidth, fh = f.offsetHeight, rail = $('#pm-tools').getBoundingClientRect();
    var x, y;
    if (rail.width > rail.height) { x = r.left - R.left; y = rail.top - R.top - fh - 6; }               /* phones: the rail is a row at the bottom */
    else { x = rail.right - R.left + 4; y = r.top - R.top - 6; }
    x = Math.max(4, Math.min(R.width - fw - 4, x)); y = Math.max(4, Math.min(R.height - fh - 4, y));
    f.style.left = x + 'px'; f.style.top = y + 'px';
  }
  d.addEventListener('pointerdown', function (e) { if (openFly && !openFly.contains(e.target) && !(e.target.closest && e.target.closest('.pm-tfly'))) closeFly(); }, true);
  function setMagnet(v) { st.magnet = v; cells.forEach(function (c) { c.drawer.magnet = v; }); save(); paintTools(); }
  function toolOpt(o, b) {
    var a = active(), sym = a.cfg.sym, L = DRAW[sym] || [];
    if (o === 'magnet') setMagnet(st.magnet ? 0 : 1);
    else if (o === 'keep') { st.keep = st.keep ? 0 : 1; if (b) b.classList.toggle('on', !!st.keep); cells.forEach(function (c) { c.drawer.keep = !!st.keep; }); save(); }
    else if (o === 'lockall') { if (!L.length) return; var lk = L.some(function (x) { return !x.lk; }); mutate(sym, function (L2) { L2.forEach(function (x) { x.lk = lk; }); }); toast(T(lk ? 'lockedAll' : 'unlockedAll')); }
    else if (o === 'hide') { if (!L.length) return; var hide = L.some(function (x) { return !x.hd; }); mutate(sym, function (L2) { L2.forEach(function (x) { x.hd = hide; }); }); var hb = $('#pm-tools [data-opt="hide"]'); if (hb) hb.innerHTML = ic(hide ? 'eyeoff' : 'eye'); }
    else if (o === 'hideinds') { if (!a.cfg.inds.length) return; var off = a.cfg.inds.some(function (x) { return !x.off; }); a.cfg.inds.forEach(function (x) { x.off = off; }); a.indsChanged(); }
    else if (o === 'clear') { if (!L.length) return; confirmBox(T('clearAll'), T('clearQ', { s: sym }), function () { mutate(sym, function (L2) { L2.length = 0; }); toast(T('undoHint')); }); }
    else if (o === 'clearinds') { if (!a.cfg.inds.length) return; confirmBox(T('clearInds'), T('clearIndsQ'), function () { a.cfg.inds = []; a.indsChanged(); }); }
    else if (o === 'clearboth') { confirmBox(T('clearBoth'), T('clearQ', { s: sym }), function () { if (L.length) mutate(sym, function (L2) { L2.length = 0; }); if (a.cfg.inds.length) { a.cfg.inds = []; a.indsChanged(); } }); }
    else if (o === 'zoomout') {
      var ts = a.chart.timeScale(), prev = a._zst && a._zst.pop();
      if (prev) ts.setVisibleLogicalRange(prev);
      else { var r = ts.getVisibleLogicalRange(); if (r) { var m = (r.from + r.to) / 2, w = (r.to - r.from) || 50; ts.setVisibleLogicalRange({ from: m - w, to: m + w }); } }
      a.chart.priceScale('right').applyOptions({ autoScale: true });
    }
  }
  /* zoom in: the box the visitor drew becomes the visible time range */
  function zoomTo(cell, dd) {
    var ts = cell.chart.timeScale(), bars = cell.disp, sec = cell.tfSec(), a = P.t2l(bars, dd.pts[0].t, sec), b = P.t2l(bars, dd.pts[1].t, sec);
    if (a == null || b == null || Math.abs(b - a) < 2) { toast(T('zoomSmall')); return; }
    cell._zst = cell._zst || []; var r = ts.getVisibleLogicalRange(); if (r) { cell._zst.push({ from: r.from, to: r.to }); if (cell._zst.length > 20) cell._zst.shift(); }
    ts.setVisibleLogicalRange({ from: Math.min(a, b), to: Math.max(a, b) });
  }

  /* ---- saved settings: every tool keeps as many named styles as the visitor wants, and one of them can be the
     style new drawings of that tool are born with. They live in the visitor's own store beside the workspace,
     so "Export everything" carries them to another device. */
  var PRE = S.get('ek_pro_dpre', {}); if (!PRE || typeof PRE !== 'object' || Array.isArray(PRE)) PRE = {};
  var PREK = ['c', 'w', 'd', 'f', 'fo', 'l', 'r', 'lv', 'dv', 'rows', 'fs', 'tc', 'bm', 'mir', 'flip', 'fan', 'arc', 'rev', 'ml', 'mc', 'mw', 'md', 'fl', 'tl', 'lw', 'ld', 'rv', 'pr', 'lvs', 'lm', 'lh', 'lvv', 'pfl', 'pex', 'ps', 'gp', 'gt', 'gll', 'glr', 'glt', 'glb', 'f2', 'fo2', 'gan', 'gac', 'gql', 'gqf', 'gqa', 'rr', 'gfl', 'gfb', 'po', 'fcs', 'fx2', 'fxa', 'bpa', 'sts', 'et', 'eb', 'bd', 'bdc', 'bdw', 'lt', 'lfs', 'lb', 'lbc', 'fc', 'gfo', 'avw', 'vpo'];
  function preOf(k) { var o = PRE[k]; if (!o || typeof o !== 'object') o = PRE[k] = { def: null, list: [] }; if (!Array.isArray(o.list)) o.list = []; return o; }
  /* owner 2026-12-20: every setting the visitor makes is kept, for every tool, so a style takes all of a drawing's
     settings except what belongs to that one drawing (its name, its text, its table, where it shows) */
  var PRESKIP = { nm: 1, x: 1, tb: 1, hv: 1, vr: 1, pps: 1 };
  function preStyle(k, ns) { var o = {}; Object.keys(ns || {}).forEach(function (x) { if (!PRESKIP[x] && x.charAt(0) !== '_' && ns[x] !== undefined) o[x] = JSON.parse(JSON.stringify(ns[x])); }); if (k === 'emoji' && ns && ns.x) o.x = ns.x; return o; }
  /* as TradingView: a tool's next drawing is born with the settings its last edited drawing was given */
  function preLast(k, s) { if (!k || !s || !P.TOOLS[k]) return; preOf(k).last = preStyle(k, s); preSave(); }
  function preSave() { S.set('ek_pro_dpre', PRE); }

  /* ---- a drawing's settings: Style · Text · Coordinates · Visibility (TradingView's four tabs) */
  var LVKIND = { fib: 'FIB', fibext: 'FIBX', fibch: 1, fibtz: 1, fibfan: 1, fibtime: 1, fibcirc: 1, fibarc: 1, fibwedge: 1, pitchfan: 1, gannbox: 1, gannsqf: 1 };
  var EXTK = { trend: 1, arrow: 1, channel: 1, fib: 1, fibext: 1, info: 1, regress: 1, flat: 1, fibch: 1 };
  var FILLK = { curve: 1, dcurve: 1, table: 1, rect: 1, circle: 1, channel: 1, rrect: 1, circ: 1, poly: 1, tri3: 1, arc: 1, regress: 1, flat: 1, disjoint: 1, pitch: 1, schiff: 1, mschiff: 1, inside: 1, fibch: 1, gannbox: 1, gannsqf: 1, gannsq: 1, xabcd: 1, cypher: 1, hs: 1, tri: 1, tcycle: 1, proj: 1, prange: 1, drange: 1, measure: 1 };
  var MSK = { prange: 1, drange: 1, measure: 1 };   /* TradingView's three measurers */
  var TFCATS = [['S', 'vSec'], ['m', 'vMin'], ['h', 'vHour'], ['D', 'vDay'], ['W', 'vWeek'], ['M', 'vMonth']];
  /* TradingView's text tools: no Style tab, their Text tab holds everything */
  var RTXK = { text: 1, atext: 1, note: 1, pin: 1, signpost: 1, comment: 1, callout: 1 };
  function drawSettings(cell, dd, openTab) {
    var sym = cell.cfg.sym, s = dd.s || {}, k = dd.k, tabs = [['style', 'stStyle']];
    if (P.TEXTY[k] || k === 'emoji' || { trend: 1, ray: 1, ext: 1, info: 1, arrow: 1, channel: 1, flat: 1, disjoint: 1 }[k] || MSK[k]) tabs.push(['text', 'stText']);
    if (k === 'proj' || k === 'barpat') tabs.push(['vis', 'stVis']); else tabs.push(['coord', 'stCoord'], ['vis', 'stVis']);
    if (k === 'long' || k === 'short') tabs = [['inp', 'st_inputs'], ['style', 'stStyle'], ['vis', 'stVis']];   /* as TradingView: Inputs, Style, Visibility */
    if (k === 'ghost' || k === 'avwap' || k === 'vrp') tabs = [['inp', 'st_inputs'], ['style', 'stStyle'], ['coord', 'stCoord'], ['vis', 'stVis']];   /* as TradingView: Inputs, Style, Visibility */
    if (RTXK[k]) tabs = k === 'atext' ? [['text', 'stText'], ['vis', 'stVis']] : [['text', 'stText'], ['coord', 'stCoord'], ['vis', 'stVis']];   /* as TradingView: Text, Coordinates, Visibility */
    var f = h('<form class="pm-dset"><div class="pm-dtabs" role="tablist"></div><div class="pm-dpane"></div><div class="pm-dname" hidden><input class="pm-in" maxlength="40"><button type="button" class="pm-btn pri pm-sm"></button><button type="button" class="pm-btn pm-sm"></button></div><div class="pm-row pm-dfoot"><button type="button" class="pm-in pm-tvdd pm-dtpl"><span></span><b class="pm-mar" aria-hidden="true" style="transform:rotate(90deg)"></b></button><i class="pm-dsp"></i><button class="pm-btn" type="button" data-x>' + esc(T('cancel')) + '</button><button class="pm-btn pri" type="submit">' + esc(T('ok')) + '</button></div></form>');
    var repaint = [];
    var panes = {}, tb = $('.pm-dtabs', f), pane = $('.pm-dpane', f);
    function row(lbl, el) { var r = h('<label class="pm-drow"><span></span></label>'); $('span', r).textContent = T(lbl); r.appendChild(el); return r; }
    /* style */
    var P1 = h('<div></div>'), col = h('<input type="color" class="pm-in">'); col.value = /^#[0-9a-f]{6}$/i.test(s.c || '') ? s.c : '#f7931a'; P1.appendChild(row('stColor', col));
    var wd = h('<select class="pm-in"></select>'); [1, 2, 3, 4, 5, 6].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n + 'px'; if ((s.w || 1) === n) o.selected = true; wd.appendChild(o); }); P1.appendChild(row('stWidth', wd));
    var dsh = h('<select class="pm-in"></select>'); [['stSolid', 0], ['stDashed', 1], ['stDotted', 2]].forEach(function (x) { var o = h('<option></option>'); o.value = x[1]; o.textContent = T(x[0]); if ((s.d || 0) === x[1]) o.selected = true; dsh.appendChild(o); }); P1.appendChild(row('stLine', dsh));
    var pvo = null, fl = null, fo = null, exl = null, exr = null, lvIn = null, dv = null, rows = null, clRows = null, fcl = null, exS = null;
    var FIBK = { fib: 1, fibext: 1, fibch: 1, fibtz: 1, fibtime: 1, fibcirc: 1, fibarc: 1, fibwedge: 1, pitchfan: 1 }, fbo = null, PFKK = { pitch: 0, schiff: 1, mschiff: 2, inside: 3 }, pfo = null, gbo = null;
    var nmV = typeof s.nm === 'string' ? s.nm : '', ccwC = null, mlC = null, mlV = { c: /^#[0-9a-f]{6}$/i.test(s.mc || '') ? s.mc : (/^#[0-9a-f]{6}$/i.test(s.c || '') ? s.c : '#f7931a'), w: s.mw || 1, d: s.md != null ? s.md : 1 };
    /* TradingView's «Line» row for every tool but the channel (owner 2026-12-15 23:07): one button with the colour and
       the line, opening the colour picker with opacity, thickness and line style; for the line tools also the two
       line ends, Extend, Middle point, Price labels and the INFO block (Stats, Stats position, Always show stats) */
    var LXK = { trend: 1, ray: 1, ext: 1, info: 1, arrow: 1 }, caV = s.ca != null ? s.ca : 1, leV = s.le === 1 ? 1 : 0, reV = s.re === 1 || k === 'arrow' ? 1 : 0;
    var mpC = null, plC = null, spS = null, saC = null, stsV = Array.isArray(s.sts) ? s.sts.slice() : k === 'info' ? ['pr', 'pc', 'pp', 'br', 'dr', 'ds', 'an'] : [];
    function endIc(left, arrow) { return '<svg viewBox="0 0 28 28" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true">' + (left ? '<path d="M6 14h16"/>' + (arrow ? '<path d="M11 9.5 6 14l5 4.5"/>' : '<circle cx="6" cy="14" r="1" fill="currentColor"/>') : '<path d="M6 14h16"/>' + (arrow ? '<path d="M17 9.5 22 14l-5 4.5"/>' : '<circle cx="22" cy="14" r="1" fill="currentColor"/>')) + '</svg>'; }
    if (k !== 'channel') {
      [col, wd, dsh].forEach(function (el) { var r0 = el.closest('.pm-drow'); if (r0) r0.style.display = 'none'; });
      var lr = h('<div class="pm-drow pm-tvline"><span></span><div class="pm-tvlr"><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i><i class="pm-tvln"></i></button></div></div>'), lb = $('.pm-tvlb', lr);
      $('span', lr).textContent = T(k === 'rect' ? 'stBorder' : 'lnLine');
      var paintLb = function () { var sw = $('.pm-tvsw i', lb); sw.style.background = col.value; sw.style.opacity = caV; var ln = $('.pm-tvln', lb); ln.style.borderTopWidth = Math.min(4, +wd.value || 1) + 'px'; ln.style.borderTopStyle = ['solid', 'dashed', 'dotted'][+dsh.value || 0]; ln.style.borderTopColor = '#dbdbdb'; };
      paintLb();
      lb.onclick = function (e) { e.stopPropagation(); colorPop(lb, col.value, caV, function (c, a) { if (c) col.value = c; if (a != null) caV = a; paintLb(); }, { w: +wd.value, d: +dsh.value, onW: function (n) { wd.value = n; paintLb(); }, onD: LINEK[k] || LXK[k] ? function (n) { dsh.value = n; paintLb(); } : null }); };
      if (LXK[k] || k === 'curve' || k === 'dcurve' || k === 'flat' || k === 'disjoint') {
        [['l', function () { return leV; }, function (v) { leV = v; }], ['r', function () { return reV; }, function (v) { reV = v; }]].forEach(function (E) {
          var eb = h('<button type="button" class="pm-tvlb pm-tvend"></button>'), left = E[0] === 'l';
          var paintE = function () { eb.innerHTML = endIc(left, E[1]() === 1) + '<b class="pm-mar" aria-hidden="true" style="transform:rotate(90deg)"></b>'; eb.title = T(left ? 'stLeftEnd' : 'stRightEnd'); };
          paintE();
          eb.onclick = function (ev) { ev.stopPropagation(); menu(eb, [0, 1].map(function (v) { return { label: T(v ? 'endArrow' : 'endNormal'), pre: h('<span class="pm-mwl">' + endIc(left, v === 1) + '</span>'), on: E[1]() === v, act: function () { E[2](v); paintE(); } }; }), { cls: 'pm-tvm' }); };
          $('.pm-tvlr', lr).appendChild(eb);
        });
      }
      if (k === 'rect') {
        /* TradingView's rectangle: Extend, Border, Middle line, Background */
        exS = h('<select class="pm-in"></select>'); [['exNone', 0], ['exLeft', 3], ['exRight', 1], ['exBoth', 2]].forEach(function (z) { var o = h('<option></option>'); o.value = z[1]; o.textContent = T(z[0]); exS.appendChild(o); });
        exS.value = s.l && s.r ? 2 : s.r ? 1 : s.l ? 3 : 0; P1.appendChild(row('stExtend', exS));
      }
      P1.appendChild(lr);
      if (k === 'fibspiral') { var ccr = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', ccr).textContent = T('stCcw'); ccwC = $('input', ccr); ccwC.checked = !!s.ccw; P1.appendChild(ccr); }
      if (k === 'curve' || k === 'dcurve' || k === 'flat' || k === 'disjoint') {
        /* TradingView's curve and double curve: Extend under the Line row */
        exS = h('<select class="pm-in"></select>'); [['exNone', 0], ['exLeft', 3], ['exRight', 1], ['exBoth', 2]].forEach(function (z) { var o = h('<option></option>'); o.value = z[1]; o.textContent = T(z[0]); exS.appendChild(o); });
        exS.value = s.l && s.r ? 2 : s.r ? 1 : s.l ? 3 : 0; P1.appendChild(row('stExtend', exS));
      }
      if (k === 'flat' || k === 'disjoint') {
        /* TradingView's Flat top/bottom and Disjoint channel: Prices, on or off, with their colour, size, bold and italic */
        var pvr = h('<label class="pm-drow pm-tvck pm-tvbg pm-tvpv"><input type="checkbox"><span></span><button type="button" class="pm-tvlb pm-tvcb"><i class="pm-tvsw"><i></i></i></button><select class="pm-in pm-tvfs"></select><button type="button" class="pm-tvtg"><b>B</b></button><button type="button" class="pm-tvtg"><i>I</i></button></label>');
        pvo = { on: $('input', pvr), c: /^#[0-9a-f]{6}$/i.test(s.pvc || '') ? s.pvc : col.value, fs: $('select', pvr) }; pvo.on.checked = !!s.pv; $('span', pvr).textContent = T('stPrices');
        var pvb = $$('button', pvr), pvcb = pvb[0]; pvo.bo = pvb[1]; pvo.it = pvb[2];
        [10, 11, 12, 14, 16, 20, 24].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; if ((s.pvf || 12) === n) o.selected = true; pvo.fs.appendChild(o); });
        $('.pm-tvsw i', pvcb).style.background = pvo.c;
        pvcb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(pvcb, pvo.c, null, function (c) { if (c) { pvo.c = c; $('.pm-tvsw i', pvcb).style.background = c; } }); };
        [[pvo.bo, s.pvb], [pvo.it, s.pvi]].forEach(function (z) { z[0].classList.toggle('on', !!z[1]); z[0].onclick = function (e) { e.preventDefault(); e.stopPropagation(); z[0].classList.toggle('on'); }; });
        var paintPv = function () { var off = !pvo.on.checked; pvr.classList.toggle('off', off); [pvcb, pvo.fs, pvo.bo, pvo.it].forEach(function (el) { el.disabled = off; }); };
        pvo.on.onchange = paintPv; paintPv(); repaint.push(paintPv); P1.appendChild(pvr);
      }
      if (k === 'rect') {
        var mlr = h('<label class="pm-drow pm-tvck pm-tvbg"><input type="checkbox"><span></span><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i><i class="pm-tvln"></i></button></label>');
        mlC = $('input', mlr); mlC.checked = !!s.ml; $('span', mlr).textContent = T('stMidLine');
        var mlb = $('.pm-tvlb', mlr), paintMl = function () {
          $('.pm-tvsw i', mlb).style.background = mlV.c; var ln = $('.pm-tvln', mlb); ln.style.borderTopColor = mlV.c; ln.style.borderTopWidth = Math.min(4, mlV.w) + 'px'; ln.style.borderTopStyle = ['solid', 'dashed', 'dotted'][mlV.d] || 'dashed';
          mlb.disabled = !mlC.checked; mlr.classList.toggle('off', !mlC.checked);
        };
        mlb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(mlb, mlV.c, null, function (c) { if (c) mlV.c = c; paintMl(); }, { w: mlV.w, d: mlV.d, onW: function (n) { mlV.w = n; paintMl(); }, onD: function (n) { mlV.d = n; paintMl(); } }); };
        mlC.onchange = paintMl; paintMl(); repaint.push(paintMl); P1.appendChild(mlr);
      }
    }
    if (k === 'channel') {
      /* as TradingView: a row per level (-0.25 … 1.25) with its tick, value, colour and line; 0 and 1 are always drawn.
         The 0 row is the drawing's own colour, thickness and line style. Then Extend and Background. */
      [col, wd, dsh].forEach(function (el) { var r0 = el.closest('.pm-drow'); if (r0) r0.style.display = 'none'; });
      clRows = []; P.chanLv(s).forEach(function (L, i) {
        var r = h('<div class="pm-drow pm-clv"><input type="checkbox"><input class="pm-in" dir="ltr" inputmode="decimal"><input type="color" class="pm-in"><select class="pm-in"></select></div>'), ins = $$('input', r), se = $('select', r);
        ins[0].checked = L.on; ins[1].value = String(L.v); if (L.v === 0 || L.v === 1) { ins[0].style.visibility = 'hidden'; ins[0].checked = true; }
        ins[2].value = /^#[0-9a-f]{6}$/i.test(L.c || '') ? L.c : col.value;
        [1, 2, 3, 4].forEach(function (w) { [0, 1, 2].forEach(function (dd2) { var o = h('<option></option>'); o.value = w + ':' + dd2; o.textContent = w + 'px'; se.appendChild(o); }); });
        var lw0 = L.w || s.w || 1, ld0 = L.d != null ? L.d : (s.d || 0), rA = L.v === 0 ? (s.ca != null ? +s.ca : 1) : (L.a != null ? L.a : 1); se.value = lw0 + ':' + ld0; if (!se.value) se.value = '1:0';
        if (L.v === 0) { ins[2].value = col.value; ins[2].oninput = function () { col.value = ins[2].value; }; se.onchange = function () { var z = se.value.split(':'); wd.value = z[0]; dsh.value = z[1]; }; }
        ins[2].hidden = true; se.hidden = true;
        var cb2 = h('<button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i><i class="pm-tvln"></i></button>'); r.appendChild(cb2);
        var paintR = function () {
          if (L.v === 0) { ins[2].value = col.value; se.value = (wd.value || 1) + ':' + (dsh.value || 0); }
          var z = se.value.split(':'); $('.pm-tvsw i', cb2).style.background = ins[2].value; $('.pm-tvsw i', cb2).style.opacity = rA;
          var ln = $('.pm-tvln', cb2); ln.style.borderTopColor = ins[2].value; ln.style.borderTopWidth = Math.min(4, +z[0] || 1) + 'px'; ln.style.borderTopStyle = ['solid', 'dashed', 'dotted'][+z[1] || 0];
          var off = !ins[0].checked; r.classList.toggle('off', off); ins[1].disabled = off;
        };
        cb2.onclick = function (e) {
          e.stopPropagation(); var z = se.value.split(':');
          colorPop(cb2, ins[2].value, rA, function (c, a) { if (c) { ins[2].value = c; if (L.v === 0) col.value = c; } if (a != null) rA = a; paintR(); },
            { w: +z[0] || 1, d: +z[1] || 0, onW: function (n) { var q = se.value.split(':'); se.value = n + ':' + (q[1] || 0); if (L.v === 0) wd.value = n; paintR(); }, onD: function (n) { var q = se.value.split(':'); se.value = (q[0] || 1) + ':' + n; if (L.v === 0) dsh.value = n; paintR(); } });
        };
        ins[0].onchange = paintR; paintR(); repaint.push(paintR);
        clRows.push({ on: ins[0], v: ins[1], c: ins[2], l: se, base: L.v === 0, a: function () { return rA; } }); P1.appendChild(r);
      });
      /* TradingView: «Extend left line» and «Extend right line», each its own tick */
      [['stExtL', 'l'], ['stExtR', 'r']].forEach(function (z) { var er = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', er).textContent = T(z[0]); var ei = $('input', er); ei.checked = !!s[z[1]]; if (z[1] === 'l') exl = ei; else exr = ei; P1.appendChild(er); });
      var bgr = h('<label class="pm-drow pm-tvck pm-tvbg"><input type="checkbox"><span></span><button type="button" class="pm-tvlb pm-tvbgb"><i class="pm-tvsw"><i></i></i></button></label>');
      fl = $('input', bgr); fl.checked = s.f !== false; $('span', bgr).textContent = T('stFill');
      fcl = h('<input type="color" class="pm-in" hidden>'); fcl.value = /^#[0-9a-f]{6}$/i.test(s.fc || '') ? s.fc : col.value;
      fo = h('<input type="range" min="0" max="100" step="1" class="pm-rng" hidden>'); fo.value = Math.round((s.fo != null ? s.fo : 0.2) * 100);
      bgr.appendChild(fcl); bgr.appendChild(fo);
      var bgb = $('.pm-tvbgb', bgr), paintBg = function () { var sw = $('.pm-tvsw i', bgb); sw.style.background = fcl.value; sw.style.opacity = (+fo.value || 0) / 100; bgb.disabled = !fl.checked; bgr.classList.toggle('off', !fl.checked); };
      bgb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(bgb, fcl.value, (+fo.value || 0) / 100, function (c, a) { if (c) fcl.value = c; if (a != null) fo.value = Math.round(a * 100); paintBg(); }); };
      fl.onchange = paintBg; paintBg(); repaint.push(paintBg); P1.appendChild(bgr);
    }
    else if (FILLK[k] && !FIBK[k] && !(k in PFKK) && k !== 'gannbox' && k !== 'gannsqf' && k !== 'gannsq') {
      var bgr = h('<label class="pm-drow pm-tvck pm-tvbg"><input type="checkbox"><span></span><button type="button" class="pm-tvlb pm-tvbgb"><i class="pm-tvsw"><i></i></i></button></label>');
      fl = $('input', bgr); fl.checked = k === 'curve' || k === 'dcurve' ? s.f === true : s.f !== false; $('span', bgr).textContent = T('stFill');
      fcl = h('<input type="color" class="pm-in" hidden>'); fcl.value = /^#[0-9a-f]{6}$/i.test(s.fc || '') ? s.fc : col.value;
      fo = h('<input type="range" min="0" max="100" step="1" class="pm-rng" hidden>'); fo.value = Math.round((s.fo != null ? s.fo : 0.07) * 100);
      bgr.appendChild(fcl); bgr.appendChild(fo);
      var bgb = $('.pm-tvbgb', bgr), paintBg = function () { var sw = $('.pm-tvsw i', bgb); sw.style.background = fcl.value; sw.style.opacity = (+fo.value || 0) / 100; bgb.disabled = !fl.checked; bgr.classList.toggle('off', !fl.checked); };
      bgb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(bgb, fcl.value, (+fo.value || 0) / 100, function (c, a) { if (c) fcl.value = c; if (a != null) fo.value = Math.round(a * 100); paintBg(); }); };
      fl.onchange = paintBg; paintBg(); repaint.push(paintBg); P1.appendChild(bgr);
      if (k === 'proj') {
        if (!/^#[0-9a-f]{6}$/i.test(s.fc || '')) fcl.value = '#2962ff'; if (s.fo == null) fo.value = 20;
        var sx2 = { c: /^#[0-9a-f]{6}$/i.test(s.fx2 || '') ? s.fx2 : '#9c27b0', a: s.fxa != null ? s.fxa : 0.2 }, bg2b = h('<button type="button" class="pm-tvlb pm-tvbgb pm-sec2"><i class="pm-tvsw"><i></i></i></button>');
        var paintBg2 = function () { var sw = $('.pm-tvsw i', bg2b); sw.style.background = sx2.c; sw.style.opacity = Math.max(0.15, sx2.a); bg2b.disabled = !fl.checked; };
        bg2b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(bg2b, sx2.c, sx2.a, function (c, a) { if (c) sx2.c = c; if (a != null) sx2.a = a; paintBg2(); }); };
        bgb.after(bg2b); var ofl = fl.onchange; fl.onchange = function () { ofl(); paintBg2(); }; paintBg2(); repaint.push(paintBg2); paintBg();
        P1.insertBefore(bgr, P1.firstChild); var lnr = $('.pm-tvline > span', P1); if (lnr) lnr.textContent = T('stBorder');
        var secBg = sx2;
      }
    }
    var mso = null;
    if (MSK[k] && fl) {
      /* TradingView's Price range / Date range / Date and price range: Line, Border (date and price range), Background,
         Extend (left and right, or top and bottom), INFO: Stats, Label (text colour and size), Label background */
      var M0 = P.msOpt(k, s); mso = { sts: Object.keys(M0.st), ex: k === 'prange' ? { l: M0.el, r: M0.er } : { t: M0.et, b: M0.eb }, lt: M0.lt, lbc: M0.lbc, bdc: M0.bdc, bdw: M0.bdw };
      if (!/^#[0-9a-f]{6}$/i.test(s.fc || '')) fcl.value = col.value; if (s.fo == null) fo.value = 15; paintBg();
      var ckr = function (lbl, on) { var r = h('<label class="pm-drow pm-tvck pm-tvbg"><input type="checkbox"><span></span></label>'); $('span', r).textContent = T(lbl); $('input', r).checked = !!on; return r; };
      if (k === 'measure') {
        var bdr = ckr('stBorder', M0.bd), bdb = h('<button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i><i class="pm-tvln"></i></button>'); bdr.appendChild(bdb); mso.bd = $('input', bdr);
        var paintBd = function () { $('.pm-tvsw i', bdb).style.background = mso.bdc; var ln = $('.pm-tvln', bdb); ln.style.borderTopColor = '#dbdbdb'; ln.style.borderTopWidth = mso.bdw + 'px'; ln.style.borderTopStyle = 'solid'; bdb.disabled = !mso.bd.checked; bdr.classList.toggle('off', !mso.bd.checked); };
        bdb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(bdb, mso.bdc, null, function (c) { if (c) mso.bdc = c; paintBd(); }, { w: mso.bdw, onW: function (n) { mso.bdw = n; paintBd(); } }); };
        mso.bd.onchange = paintBd; paintBd(); repaint.push(paintBd); P1.insertBefore(bdr, bgr);
      } else {
        var EXO = k === 'prange' ? [['l', 'exLeft'], ['r', 'exRight']] : [['t', 'exTop'], ['b', 'exBottom']];
        var exB = h('<button type="button" class="pm-in pm-tvdd"><span></span><b class="pm-mar" aria-hidden="true" style="transform:rotate(90deg)"></b></button>');
        var paintEx = function () { var on = EXO.filter(function (z) { return mso.ex[z[0]]; }).map(function (z) { return T(z[1]); }); $('span', exB).textContent = on.length ? on.join(', ') : T('exNone'); };
        exB.onclick = function (e) { e.stopPropagation(); var mm = menu(exB, EXO.map(function (z) { var ck = h('<span class="pm-mck' + (mso.ex[z[0]] ? ' on' : '') + '"></span>'); return { label: T(z[1]), pre: ck, stay: true, act: function () { mso.ex[z[0]] = !mso.ex[z[0]]; ck.classList.toggle('on', mso.ex[z[0]]); paintEx(); } }; }), { cls: 'pm-tvm' }); mm.style.minWidth = exB.offsetWidth + 'px'; };
        paintEx(); P1.appendChild(row('stExtend', exB));
      }
      var ih2 = h('<div class="pm-tvsec"></div>'); ih2.textContent = T('stInfo'); P1.appendChild(ih2);
      var MSKEYS = { pr: 'sPr', pc: 'sPc', pp: 'sPp', br: 'sBr', dr: 'sDr', vo: 'sVo' }, SK2 = P.MSST[k].map(function (z) { return [z, MSKEYS[z]]; });
      var stB2 = h('<button type="button" class="pm-in pm-tvdd"><span></span><b class="pm-mar" aria-hidden="true" style="transform:rotate(90deg)"></b></button>');
      var paintSt2 = function () { var names = SK2.filter(function (z) { return mso.sts.indexOf(z[0]) >= 0; }).map(function (z) { return T(z[1]); }); $('span', stB2).textContent = names.length ? names[0] + (names.length > 1 ? ', …' : '') : T('stHidden'); };
      stB2.onclick = function (e) {
        e.stopPropagation();
        var mm = menu(stB2, SK2.map(function (z) { var ck = h('<span class="pm-mck' + (mso.sts.indexOf(z[0]) >= 0 ? ' on' : '') + '"></span>'); return { label: T(z[1]), pre: ck, stay: true, act: function () { var i = mso.sts.indexOf(z[0]); if (i >= 0) mso.sts.splice(i, 1); else mso.sts.push(z[0]); ck.classList.toggle('on', i < 0); paintSt2(); } }; }), { cls: 'pm-tvm' });
        mm.style.minWidth = stB2.offsetWidth + 'px';
      };
      paintSt2(); P1.appendChild(row('stStats', stB2));
      var lbr = h('<div class="pm-drow pm-mslab"><span></span><div class="pm-tvtr"></div></div>'), ltb = h('<button type="button" class="pm-tvlb pm-tvcb"><i class="pm-tvsw"><i></i></i></button>');
      $('span', lbr).textContent = T('stLabel');
      var paintLt = function () { $('.pm-tvsw i', ltb).style.background = mso.lt; };
      ltb.onclick = function (e) { e.stopPropagation(); colorPop(ltb, mso.lt, null, function (c) { if (c) mso.lt = c; paintLt(); }); };
      mso.lfs = h('<select class="pm-in pm-tvfs"></select>'); [10, 11, 12, 14, 16, 20, 24, 28].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; if (M0.lfs === n) o.selected = true; mso.lfs.appendChild(o); });
      $('.pm-tvtr', lbr).appendChild(ltb); $('.pm-tvtr', lbr).appendChild(mso.lfs); paintLt(); P1.appendChild(lbr);
      var lbgr = ckr('stLabelBg', M0.lb), lbgb = h('<button type="button" class="pm-tvlb pm-tvbgb"><i class="pm-tvsw"><i></i></i></button>'); lbgr.appendChild(lbgb); mso.lb = $('input', lbgr);
      var paintLb2 = function () { $('.pm-tvsw i', lbgb).style.background = mso.lbc; lbgb.disabled = !mso.lb.checked; lbgr.classList.toggle('off', !mso.lb.checked); };
      lbgb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(lbgb, mso.lbc, null, function (c) { if (c) mso.lbc = c; paintLb2(); }); };
      mso.lb.onchange = paintLb2; paintLb2(); repaint.push(paintLb2); P1.appendChild(lbgr);
      mso.get = function (ns) {
        ns.sts = mso.sts.slice(); ns.lt = mso.lt; ns.lfs = +mso.lfs.value || 12; ns.lb = mso.lb.checked; ns.lbc = mso.lbc;
        if (k === 'measure') { ns.bd = mso.bd.checked; ns.bdc = mso.bdc; ns.bdw = mso.bdw; }
        else if (k === 'prange') { ns.l = !!mso.ex.l; ns.r = !!mso.ex.r; } else { ns.et = !!mso.ex.t; ns.eb = !!mso.ex.b; }
      };
    }
    if (k in PFKK) {
      /* TradingView's pitchfork dialog: Extend lines, Median, the nine levels (tick, value, colour and line), Use one color,
         Background with its transparency, Style (Original, Schiff, Modified Schiff, Inside) */
      pfo = { rows: [] };
      var exr2 = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); pfo.ex = $('input', exr2); pfo.ex.checked = !!s.pex; $('span', exr2).textContent = T('stExtLns');
      P1.insertBefore(exr2, lr); $('span', lr).textContent = T('stMedian');
      var pfAfter = lr.nextSibling, pfAdd = function (el) { P1.insertBefore(el, pfAfter); };
      P.pfLv(s).forEach(function (L) {
        var r = h('<div class="pm-drow pm-clv"><input type="checkbox"><input class="pm-in" dir="ltr" inputmode="decimal"><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i><i class="pm-tvln"></i></button></div>'), ins = $$('input', r), bt = $('button', r);
        var R = { on: ins[0], v: ins[1], c: L.c, w: L.w || 1, d: L.d || 0 }; ins[0].checked = !!L.on; ins[1].value = String(L.v);
        R.paint = function () { $('.pm-tvsw i', bt).style.background = R.c; var ln = $('.pm-tvln', bt); ln.style.borderTopColor = R.c; ln.style.borderTopWidth = Math.min(4, R.w) + 'px'; ln.style.borderTopStyle = ['solid', 'dashed', 'dotted'][R.d] || 'solid'; r.classList.toggle('off', !ins[0].checked); ins[1].disabled = !ins[0].checked; };
        bt.onclick = function (e) { e.stopPropagation(); colorPop(bt, R.c, null, function (cc) { if (cc) R.c = cc; R.paint(); }, { w: R.w, d: R.d, onW: function (n) { R.w = n; R.paint(); }, onD: function (n) { R.d = n; R.paint(); } }); };
        ins[0].onchange = R.paint; R.paint(); repaint.push(R.paint); pfo.rows.push(R); pfAdd(r);
      });
      var ocr2 = h('<div class="pm-drow"><span></span><div class="pm-tvlr"><button type="button" class="pm-tvlb pm-fboc"><i class="pm-tvsw"><i></i></i></button></div></div>'), ocb2 = $('.pm-fboc', ocr2); $('span', ocr2).textContent = T('stOneCol');
      ocb2.onclick = function (e) { e.stopPropagation(); colorPop(ocb2, pfo.rows[0].c, null, function (cc) { if (!cc) return; pfo.rows.forEach(function (R) { R.c = cc; R.paint(); }); }); };
      pfAdd(ocr2);
      var pbr = h('<label class="pm-drow pm-tvck pm-fbbg"><input type="checkbox"><span></span><input type="range" min="0" max="100" step="1" class="pm-rng"></label>');
      fl = $('input', pbr); fl.checked = s.f !== false; $('span', pbr).textContent = T('stFill'); fo = $('.pm-rng', pbr); fo.value = Math.round((s.fo != null ? s.fo : 0.2) * 100);
      fl.onchange = function () { fo.disabled = !fl.checked; }; fo.disabled = !fl.checked; pfAdd(pbr);
      pfo.ps = h('<select class="pm-in"></select>'); [['pfOrig', 0], ['pfSchiff', 1], ['pfMSchiff', 2], ['pfInside', 3]].forEach(function (z) { var o = h('<option></option>'); o.value = z[1]; o.textContent = T(z[0]); pfo.ps.appendChild(o); });
      pfo.ps.value = s.ps != null ? s.ps : PFKK[k]; pfAdd(row('stStyle', pfo.ps));
      pfo.set = function (o) {
        if (Array.isArray(o.pfl)) o.pfl.forEach(function (L, i) { var R = pfo.rows[i]; if (!R || !L) return; R.on.checked = !!L.on; R.v.value = String(L.v); if (L.c) R.c = L.c; if (L.w) R.w = L.w; if (L.d != null) R.d = L.d; R.paint(); });
        if (o.pex !== undefined) pfo.ex.checked = !!o.pex; if (o.ps != null) pfo.ps.value = o.ps;
      };
    }
    if (k === 'gannbox' || k === 'fibfan') {
      /* TradingView's Gann box dialog: PRICE LEVELS (tick, value, colour), Left labels, Right labels, Background,
         TIME LEVELS, Top labels, Bottom labels, Background, Use one color, Angles, Reverse */
      lr.style.display = 'none'; gbo = { gp: [], gt: [] };
      var gbHead = function (key) { var e = h('<div class="pm-dsh"></div>'); e.textContent = T(key); P1.appendChild(e); };
      var gbGrid = function (arr, out) {
        var gg = h('<div class="pm-fibg"></div>');
        P.gbLv(arr).forEach(function (L) {
          var cl = h('<div class="pm-fibc"><input type="checkbox"><input class="pm-in" dir="ltr" inputmode="decimal"><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i></button></div>'), ci = $$('input', cl), cb3 = $('button', cl);
          var R = { on: ci[0], v: ci[1], c: L.c }; ci[0].checked = !!L.on; ci[1].value = String(L.v);
          R.paint = function () { $('.pm-tvsw i', cb3).style.background = R.c; cl.classList.toggle('off', !ci[0].checked); ci[1].disabled = !ci[0].checked; };
          cb3.onclick = function (e) { e.stopPropagation(); colorPop(cb3, R.c, null, function (cc) { if (cc) R.c = cc; R.paint(); }); };
          ci[0].onchange = R.paint; R.paint(); out.push(R); gg.appendChild(cl);
        });
        P1.appendChild(gg);
      };
      var gbCk = function (lbl, on) { var r = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', r).textContent = T(lbl); $('input', r).checked = !!on; P1.appendChild(r); return $('input', r); };
      var gbBg = function (on, a) { var r = h('<label class="pm-drow pm-tvck pm-fbbg"><input type="checkbox"><span></span><input type="range" min="0" max="100" step="1" class="pm-rng"></label>'), c0 = $('input', r), rg = $('.pm-rng', r); c0.checked = on; $('span', r).textContent = T('stFill'); rg.value = Math.round(a * 100); c0.onchange = function () { rg.disabled = !c0.checked; }; rg.disabled = !c0.checked; P1.appendChild(r); return [c0, rg]; };
      gbHead('gbPrice'); gbGrid(s.gp, gbo.gp); gbo.ll = gbCk('stLeftLbl', s.gll !== false); gbo.lr = gbCk('stRightLbl', s.glr !== false);
      var bg1 = gbBg(s.f !== false, s.fo != null ? s.fo : 0.2); fl = bg1[0]; fo = bg1[1];
      gbHead('gbTime'); gbGrid(s.gt, gbo.gt); gbo.lt = gbCk('stTopLbl', s.glt !== false); gbo.lb = gbCk('stBotLbl', s.glb !== false);
      var bg2 = gbBg(s.f2 !== false, s.fo2 != null ? s.fo2 : 0.2); gbo.f2 = bg2[0]; gbo.fo2 = bg2[1];
      var ocr3 = h('<div class="pm-drow"><span></span><div class="pm-tvlr"><button type="button" class="pm-tvlb pm-fboc"><i class="pm-tvsw"><i></i></i></button></div></div>'), ocb3 = $('.pm-fboc', ocr3); $('span', ocr3).textContent = T('stOneCol');
      ocb3.onclick = function (e) { e.stopPropagation(); colorPop(ocb3, gbo.gp[0] ? gbo.gp[0].c : '#787b86', null, function (cc) { if (!cc) return; gbo.gp.concat(gbo.gt).forEach(function (R) { R.c = cc; R.paint(); }); }); };
      P1.appendChild(ocr3);
      var anr = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i></button></label>'), anb = $('button', anr);
      gbo.an = $('input', anr); gbo.an.checked = !!s.gan; gbo.ac = /^#[0-9a-f]{6}$/i.test(s.gac || '') ? s.gac : '#787b86'; $('span', anr).textContent = T('stAngles');
      var paintAn = function () { $('.pm-tvsw i', anb).style.background = gbo.ac; anb.disabled = !gbo.an.checked; anr.classList.toggle('off', !gbo.an.checked); };
      anb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(anb, gbo.ac, null, function (cc) { if (cc) gbo.ac = cc; paintAn(); }); };
      gbo.an.onchange = paintAn; paintAn(); P1.appendChild(anr);
      gbo.rv = gbCk('stRev', s.rv);
      /* TradingView's Fib speed resistance fan: the same price and time levels and labels, one Background, a Grid */
      if (k === 'fibfan') { bg2[0].closest('.pm-drow').style.display = 'none'; $('span', anr).textContent = T('stGrid'); gbo.an.checked = s.gan !== false; if (!/^#[0-9a-f]{6}$/i.test(s.gac || '')) gbo.ac = '#153899'; paintAn(); P1.insertBefore(anr, gbo.rv.closest('.pm-drow')); P1.insertBefore(ocr3, anr); }
      gbo.set = function (o) {
        [['gp', 'gp'], ['gt', 'gt']].forEach(function (z) { if (Array.isArray(o[z[0]])) o[z[0]].forEach(function (L, i) { var R = gbo[z[1]][i]; if (!R || !L) return; R.on.checked = !!L.on; R.v.value = String(L.v); if (L.c) R.c = L.c; R.paint(); }); });
        if (o.gll !== undefined) gbo.ll.checked = o.gll !== false; if (o.glr !== undefined) gbo.lr.checked = o.glr !== false; if (o.glt !== undefined) gbo.lt.checked = o.glt !== false; if (o.glb !== undefined) gbo.lb.checked = o.glb !== false;
        if (o.f2 !== undefined) { gbo.f2.checked = o.f2 !== false; gbo.fo2.disabled = !gbo.f2.checked; } if (o.fo2 != null) gbo.fo2.value = Math.round(o.fo2 * 100);
        if (o.gan !== undefined) gbo.an.checked = !!o.gan; if (o.gac) gbo.ac = o.gac; paintAn(); if (o.rv !== undefined) gbo.rv.checked = !!o.rv;
      };
    }
    if (FIBK[k]) {
      /* TradingView's Fib retracement / Trend-based Fib extension: Trend line, Levels line, Extend, its 24 levels
         (tick, value, colour), Use one color, Background, Reverse, Prices, Levels, Labels, Font size */
      var tlC = h('<input type="checkbox">'); tlC.checked = s.tl !== false; lr.insertBefore(tlC, lr.firstChild); lr.classList.add('pm-fibtl'); $('span', lr).textContent = T('stTrendLn');
      fbo = { tl: tlC, lw: s.lw || 1, ld: s.ld || 0, rows: [] };
      var lnPrev = function (w, dd3) { return '<i style="display:block;width:28px;height:0;background:none;border-top:' + w + 'px ' + ['solid', 'dashed', 'dotted'][dd3] + ' currentColor"></i>'; };
      var llr = h('<div class="pm-drow"><span></span><div class="pm-tvlr"><button type="button" class="pm-tvlb pm-fbln"></button><button type="button" class="pm-tvlb pm-fbln"></button></div></div>'), fbB = $$('.pm-fbln', llr);
      $('span', llr).textContent = T('stLvLine');
      var paintLL = function () { fbB[0].innerHTML = lnPrev(fbo.lw, 0); fbB[1].innerHTML = lnPrev(1, fbo.ld); };
      fbB[0].onclick = function (e) { e.stopPropagation(); menu(fbB[0], [1, 2, 3, 4].map(function (n) { return { label: n + 'px', pre: h('<span class="pm-mwl">' + lnPrev(n, 0) + '</span>'), on: fbo.lw === n, act: function () { fbo.lw = n; paintLL(); } }; }), { cls: 'pm-tvm' }); };
      fbB[1].onclick = function (e) { e.stopPropagation(); menu(fbB[1], [['stSolid', 0], ['stDashed', 1], ['stDotted', 2]].map(function (z) { return { label: T(z[0]), pre: h('<span class="pm-mwl">' + lnPrev(1, z[1]) + '</span>'), on: fbo.ld === z[1], act: function () { fbo.ld = z[1]; paintLL(); } }; }), { cls: 'pm-tvm' }); };
      paintLL(); repaint.push(paintLL); P1.appendChild(llr);
      exS = h('<select class="pm-in"></select>'); [['exNone', 0], ['exLeft', 3], ['exRight', 1], ['exBoth', 2]].forEach(function (z) { var o = h('<option></option>'); o.value = z[1]; o.textContent = T(z[0]); exS.appendChild(o); });
      exS.value = s.l && s.r ? 2 : s.r ? 1 : s.l ? 3 : 0; P1.appendChild(row('stExtend', exS));
      var grid = h('<div class="pm-fibg"></div>');
      P.fibLv(k, s).forEach(function (L) {
        var cl = h('<div class="pm-fibc"><input type="checkbox"><input class="pm-in" dir="ltr" inputmode="decimal"><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i></button></div>'), ci = $$('input', cl), cb3 = $('button', cl);
        var R = { on: ci[0], v: ci[1], c: L.c };
        ci[0].checked = !!L.on; ci[1].value = String(L.v);
        R.paint = function () { $('.pm-tvsw i', cb3).style.background = R.c; cl.classList.toggle('off', !ci[0].checked); ci[1].disabled = !ci[0].checked; };
        cb3.onclick = function (e) { e.stopPropagation(); colorPop(cb3, R.c, null, function (cc) { if (cc) R.c = cc; R.paint(); }); };
        ci[0].onchange = R.paint; R.paint(); fbo.rows.push(R); grid.appendChild(cl);
      });
      P1.appendChild(grid);
      var ocr = h('<div class="pm-drow"><span></span><div class="pm-tvlr"><button type="button" class="pm-tvlb pm-fboc"><i class="pm-tvsw"><i></i></i></button></div></div>'), ocb = $('.pm-fboc', ocr); $('span', ocr).textContent = T('stOneCol');
      ocb.onclick = function (e) { e.stopPropagation(); colorPop(ocb, fbo.rows[0].c, null, function (cc) { if (!cc) return; fbo.rows.forEach(function (R) { R.c = cc; R.paint(); }); }); };
      P1.appendChild(ocr);
      var fbr = h('<label class="pm-drow pm-tvck pm-fbbg"><input type="checkbox"><span></span><input type="range" min="0" max="100" step="1" class="pm-rng"></label>');
      fl = $('input', fbr); fl.checked = s.f !== false; $('span', fbr).textContent = T('stFill'); fo = $('.pm-rng', fbr); fo.value = Math.round((s.fo != null ? s.fo : k === 'fibch' ? 0.2 : 0.15) * 100);
      fl.onchange = function () { fo.disabled = !fl.checked; }; fo.disabled = !fl.checked; P1.appendChild(fbr);
      var fck = function (lbl, on) { var r = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', r).textContent = T(lbl); $('input', r).checked = !!on; P1.appendChild(r); return r; };
      fbo.rv = $('input', fck('stRev', s.rv)); fbo.pr = $('input', fck('stPrices', s.pr !== false));
      var lvr = fck('stLvls', s.lvs !== false); fbo.lvs = $('input', lvr);
      var fsel = function (opts, v) { var se = h('<select class="pm-in"></select>'); opts.forEach(function (z) { var o = h('<option></option>'); o.value = z[0]; o.textContent = z[2] ? z[1] : T(z[1]); se.appendChild(o); }); se.value = v; return se; };
      fbo.lm = fsel([['v', 'lmV'], ['p', 'lmP']], s.lm === 'p' ? 'p' : 'v'); lvr.appendChild(fbo.lm);
      var tzK = k === 'fibtz' || k === 'fibtime'; fbo.lh = fsel([['l', 'posL'], ['c', 'posC'], ['r', 'posR']], s.lh || (tzK ? 'r' : 'l')); fbo.lv2 = fsel([['t', 'posT'], ['m', 'posM'], ['b', 'posB']], s.lvv || (tzK ? 'b' : 'm'));
      var lbr = row('stLabels', fbo.lh); lbr.appendChild(fbo.lv2); P1.appendChild(lbr);
      fbo.fs = fsel([10, 11, 12, 14, 16, 20, 24, 28, 32, 40].map(function (n) { return [n, n, 1]; }), s.fs || 12); P1.appendChild(row('stSize', fbo.fs));
      var lgr = fck('stLogFib', s.lg); fbo.lg = $('input', lgr);
      if (k === 'fibarc') fbo.fcl = $('input', fck('stFullCirc', s.fcl));   /* TradingView's Fib speed resistance arcs: Full circles */
      /* TradingView's Fib channel has no Trend line, Reverse or Log scale rows */
      if (k === 'fibch') { lr.style.display = 'none'; fbo.rv.closest('.pm-drow').style.display = 'none'; lgr.style.display = 'none'; }
      /* TradingView's Fib time zone / Trend-based Fib time: Trend line, Levels line, the levels, Use one color, Background
         (off at first), Labels; no Extend, Reverse, Prices or Log scale */
      /* TradingView's Fib circles / arcs: Trend line, Levels line, the levels, Use one color, Background, Levels */
      /* TradingView's Fib wedge: Trend line, Levels line, the levels, Use one color, Background, Levels; its Pitchfan:
         Median, Levels line, the levels, Use one color, Background */
      if (k === 'fibwedge') { [exS, fbo.rv, fbo.pr, fbo.lh].forEach(function (el) { var r0 = el.closest('.pm-drow'); if (r0) r0.style.display = 'none'; }); lgr.style.display = 'none'; }
      if (k === 'pitchfan') { tlC.style.display = 'none'; $('span', lr).textContent = T('stMedian'); [exS, fbo.rv, fbo.pr, fbo.lh, fbo.fs].forEach(function (el) { var r0 = el.closest('.pm-drow'); if (r0) r0.style.display = 'none'; }); lvr.style.display = 'none'; lgr.style.display = 'none'; }
      if (k === 'fibcirc' || k === 'fibarc') { [exS, fbo.rv, fbo.pr, fbo.lh].forEach(function (el) { var r0 = el.closest('.pm-drow'); if (r0) r0.style.display = 'none'; }); lgr.style.display = 'none'; }
      if (tzK) { [exS, fbo.rv, fbo.pr].forEach(function (el) { var r0 = el.closest('.pm-drow'); if (r0) r0.style.display = 'none'; }); lgr.style.display = 'none'; fbo.lm.style.display = 'none'; $('span', lvr).textContent = T('stLabels'); lvr.appendChild(fbo.lh); lvr.appendChild(fbo.lv2); lbr.style.display = 'none'; if (k === 'fibtz' && s.f !== true) { fl.checked = false; fo.disabled = true; } }
      fbo.set = function (o) {
        if (Array.isArray(o.fl)) o.fl.forEach(function (L, i) { var R = fbo.rows[i]; if (!R || !L) return; R.on.checked = !!L.on; R.v.value = String(L.v); if (L.c) R.c = L.c; R.paint(); });
        if (o.tl !== undefined) tlC.checked = o.tl !== false; if (o.lw) fbo.lw = o.lw; if (o.ld != null) fbo.ld = o.ld; paintLL();
        if (o.rv !== undefined) fbo.rv.checked = !!o.rv; if (o.pr !== undefined) fbo.pr.checked = o.pr !== false; if (o.lvs !== undefined) fbo.lvs.checked = o.lvs !== false;
        if (o.lm) fbo.lm.value = o.lm; if (o.lh) fbo.lh.value = o.lh; if (o.lvv) fbo.lv2.value = o.lvv; if (o.fs) fbo.fs.value = o.fs;
        if (exS && o.l !== undefined) exS.value = o.l && o.r ? 2 : o.r ? 1 : o.l ? 3 : 0;
      };
    }
    if (EXTK[k] && k !== 'channel' && k !== 'flat' && !LXK[k] && !FIBK[k]) { if (k === 'trend' || k === 'arrow' || k === 'info') { exl = h('<input type="checkbox">'); exl.checked = !!s.l; P1.appendChild(row('stExtL', exl)); } exr = h('<input type="checkbox">'); exr.checked = !!s.r; P1.appendChild(row('stExtR', exr)); }
    if (LXK[k]) {
      if (k === 'trend' || k === 'info' || k === 'arrow') {
        exS = h('<select class="pm-in"></select>'); [['exNone', 0], ['exLeft', 3], ['exRight', 1], ['exBoth', 2]].forEach(function (z) { var o = h('<option></option>'); o.value = z[1]; o.textContent = T(z[0]); exS.appendChild(o); });
        exS.value = s.l && s.r ? 2 : s.r ? 1 : s.l ? 3 : 0; P1.appendChild(row('stExtend', exS));
      }
      var ckRow = function (lbl, on) { var r = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', r).textContent = T(lbl); $('input', r).checked = !!on; P1.appendChild(r); return $('input', r); };
      mpC = ckRow('stMidPt', s.mp); plC = ckRow('stPriceL', s.pl);
      var ih = h('<div class="pm-tvsec"></div>'); ih.textContent = T('stInfo'); P1.appendChild(ih);
      var SK = [['pr', 'sPr'], ['pc', 'sPc'], ['pp', 'sPp'], ['br', 'sBr'], ['dr', 'sDr'], ['ds', 'sDs'], ['an', 'sAn']];
      var stB = h('<button type="button" class="pm-in pm-tvdd"><span></span><b class="pm-mar" aria-hidden="true" style="transform:rotate(90deg)"></b></button>');
      var paintSt = function () { var names = SK.filter(function (z) { return stsV.indexOf(z[0]) >= 0; }).map(function (z) { return T(z[1]); }); $('span', stB).textContent = names.length ? names[0] + (names.length > 1 ? ', …' : '') : T('stHidden'); };
      paintSt();
      stB.onclick = function (e) {
        e.stopPropagation();
        var mm = menu(stB, SK.map(function (z) {
          var ck = h('<span class="pm-mck' + (stsV.indexOf(z[0]) >= 0 ? ' on' : '') + '"></span>');
          return { label: T(z[1]), pre: ck, stay: true, act: function () { var i = stsV.indexOf(z[0]); if (i >= 0) stsV.splice(i, 1); else stsV.push(z[0]); ck.classList.toggle('on', i < 0); paintSt(); } };
        }), { cls: 'pm-tvm' });
        mm.style.minWidth = stB.offsetWidth + 'px';
      };
      P1.appendChild(row('stStats', stB));
      spS = h('<select class="pm-in"></select>'); [['l', 'posL'], ['c', 'posC'], ['r', 'posR']].forEach(function (z) { var o = h('<option></option>'); o.value = z[0]; o.textContent = T(z[1]); spS.appendChild(o); }); spS.value = s.sp || 'r';
      P1.appendChild(row('stStatsPos', spS));
      saC = ckRow('stAlways', s.sa != null ? s.sa : k === 'info');
    }
    if (LVKIND[k] && !FIBK[k] && k !== 'gannbox' && k !== 'gannsqf' && k !== 'fibfan') { var def = LVKIND[k] === 'FIB' ? P.FIB : LVKIND[k] === 'FIBX' ? P.FIBX : P.LV[k]; lvIn = h('<input class="pm-in" dir="ltr" maxlength="200">'); lvIn.value = (s.lv && s.lv.length ? s.lv : def).join(', '); P1.appendChild(row('stLevels', lvIn)); var rs = h('<button type="button" class="pm-btn sm"></button>'); rs.textContent = T('stReset'); rs.onclick = function () { lvIn.value = def.join(', '); }; P1.appendChild(rs); }
    if (k === 'regress') { dv = h('<input type="number" class="pm-in" min="0.5" max="5" step="0.1" dir="ltr">'); dv.value = s.dv || 2; P1.appendChild(row('stDev', dv)); }
    var bmS = null, mirC = null, flipC = null;
    var gfo = null;
    if (k === 'gann') {
      /* TradingView's Gann fan dialog: its nine rays (tick, name, colour and line), Use one color, Background, Labels */
      lr.style.display = 'none'; gfo = { rows: [] };
      P.gfLv(s).forEach(function (Q) {
        var r = h('<div class="pm-drow pm-clv pm-gfr"><input type="checkbox"><span class="pm-gqn" dir="ltr"></span><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i><i class="pm-tvln"></i></button></div>'), cb = $('input', r), bt = $('button', r);
        var R = { on: cb, c: Q.c, w: Q.w || 1, d: Q.d || 0 }; cb.checked = !!Q.on; $('.pm-gqn', r).textContent = Q.n;
        R.paint = function () { $('.pm-tvsw i', bt).style.background = R.c; var ln = $('.pm-tvln', bt); ln.style.borderTopColor = R.c; ln.style.borderTopWidth = Math.min(4, R.w) + 'px'; ln.style.borderTopStyle = ['solid', 'dashed', 'dotted'][R.d] || 'solid'; r.classList.toggle('off', !cb.checked); };
        bt.onclick = function (e) { e.stopPropagation(); colorPop(bt, R.c, null, function (cc) { if (cc) R.c = cc; R.paint(); }, { w: R.w, d: R.d, onW: function (n) { R.w = n; R.paint(); }, onD: function (n) { R.d = n; R.paint(); } }); };
        cb.onchange = R.paint; R.paint(); gfo.rows.push(R); P1.appendChild(r);
      });
      var ocr5 = h('<div class="pm-drow"><span></span><div class="pm-tvlr"><button type="button" class="pm-tvlb pm-fboc"><i class="pm-tvsw"><i></i></i></button></div></div>'), ocb5 = $('.pm-fboc', ocr5); $('span', ocr5).textContent = T('stOneCol');
      ocb5.onclick = function (e) { e.stopPropagation(); colorPop(ocb5, gfo.rows[0].c, null, function (cc) { if (!cc) return; gfo.rows.forEach(function (R) { R.c = cc; R.paint(); }); }); };
      P1.appendChild(ocr5);
      var gfb = h('<label class="pm-drow pm-tvck pm-fbbg"><input type="checkbox"><span></span><input type="range" min="0" max="100" step="1" class="pm-rng"></label>');
      fl = $('input', gfb); fl.checked = s.f !== false; $('span', gfb).textContent = T('stFill'); fo = $('.pm-rng', gfb); fo.value = Math.round((s.fo != null ? s.fo : 0.2) * 100);
      fl.onchange = function () { fo.disabled = !fl.checked; }; fo.disabled = !fl.checked; P1.appendChild(gfb);
      var gfl2 = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); gfo.lb = $('input', gfl2); gfo.lb.checked = s.gfb !== false; $('span', gfl2).textContent = T('stLabels'); P1.appendChild(gfl2);
      gfo.set = function (o) {
        if (Array.isArray(o.gfl)) o.gfl.forEach(function (L2, i) { var R = gfo.rows[i]; if (!R || !L2) return; R.on.checked = !!L2.on; if (L2.c) R.c = L2.c; if (L2.w) R.w = L2.w; if (L2.d != null) R.d = L2.d; R.paint(); });
        if (o.gfb !== undefined) gfo.lb.checked = o.gfb !== false;
      };
    }
    var gqo = null;
    if (k === 'gannsqf' || k === 'gannsq') {
      /* TradingView's Gann square dialog: LEVELS, FANS and ARCS (tick, name, colour and line), Use one color, Background,
         Reverse; the Gann square also has Price/bar ratio and Ranges and ratio (font size, bold, italic) */
      lr.style.display = 'none'; gqo = { gql: [], gqf: [], gqa: [] };
      var gqHead = function (key) { var e = h('<div class="pm-dsh"></div>'); e.textContent = T(key); P1.appendChild(e); };
      var gqGrid = function (list, out) {
        var gg = h('<div class="pm-fibg"></div>');
        list.forEach(function (Q) {
          var cl = h('<div class="pm-fibc"><input type="checkbox"><span class="pm-gqn" dir="ltr"></span><button type="button" class="pm-tvlb"><i class="pm-tvsw"><i></i></i><i class="pm-tvln"></i></button></div>'), cb = $('input', cl), bt = $('button', cl);
          var R = { on: cb, c: Q.c, w: Q.w || 1, d: Q.d || 0 }; cb.checked = !!Q.on; $('.pm-gqn', cl).textContent = Q.n;
          R.paint = function () { $('.pm-tvsw i', bt).style.background = R.c; var ln = $('.pm-tvln', bt); ln.style.borderTopColor = R.c; ln.style.borderTopWidth = Math.min(4, R.w) + 'px'; ln.style.borderTopStyle = ['solid', 'dashed', 'dotted'][R.d] || 'solid'; cl.classList.toggle('off', !cb.checked); };
          bt.onclick = function (e) { e.stopPropagation(); colorPop(bt, R.c, null, function (cc) { if (cc) R.c = cc; R.paint(); }, { w: R.w, d: R.d, onW: function (n) { R.w = n; R.paint(); }, onD: function (n) { R.d = n; R.paint(); } }); };
          cb.onchange = R.paint; R.paint(); out.push(R); gg.appendChild(cl);
        });
        P1.appendChild(gg);
      };
      gqHead('gqLevels'); gqGrid(P.gqLv(s), gqo.gql);
      gqHead('stFans'); gqGrid(P.gqFan(s), gqo.gqf);
      gqHead('stArcs'); gqGrid(P.gqArc(s), gqo.gqa);
      var ocr4 = h('<div class="pm-drow"><span></span><div class="pm-tvlr"><button type="button" class="pm-tvlb pm-fboc"><i class="pm-tvsw"><i></i></i></button></div></div>'), ocb4 = $('.pm-fboc', ocr4); $('span', ocr4).textContent = T('stOneCol');
      ocb4.onclick = function (e) { e.stopPropagation(); colorPop(ocb4, gqo.gql[0].c, null, function (cc) { if (!cc) return; gqo.gql.concat(gqo.gqf, gqo.gqa).forEach(function (R) { R.c = cc; R.paint(); }); }); };
      P1.appendChild(ocr4);
      var gqb = h('<label class="pm-drow pm-tvck pm-fbbg"><input type="checkbox"><span></span><input type="range" min="0" max="100" step="1" class="pm-rng"></label>');
      fl = $('input', gqb); fl.checked = s.f !== false; $('span', gqb).textContent = T('stFill'); fo = $('.pm-rng', gqb); fo.value = Math.round((s.fo != null ? s.fo : 0.2) * 100);
      fl.onchange = function () { fo.disabled = !fl.checked; }; fo.disabled = !fl.checked; P1.appendChild(gqb);
      var gqr = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); gqo.rv = $('input', gqr); gqo.rv.checked = !!(s.rv || s.rev); $('span', gqr).textContent = T('stRev'); P1.appendChild(gqr);
      if (k === 'gannsq') {
        var A0 = dd.pts[0], B0 = dd.pts[1], gtf = P.parseTF(cell.cfg.tf), gsec = (gtf && gtf.sec) || 60, gbars = A0 && B0 ? Math.max(1, Math.round(Math.abs(B0.t - A0.t) / gsec)) : 1;
        gqo.r0 = A0 && B0 ? +(Math.abs(B0.p - A0.p) / gbars).toPrecision(7) : 0;
        gqo.pb = h('<input class="pm-in" dir="ltr" type="number" step="any" min="0">'); gqo.pb.value = gqo.r0 || ''; P1.appendChild(row('stPbr', gqo.pb));
        var rrr = h('<div class="pm-drow pm-tvck pm-gqrr"><label class="pm-tvck"><input type="checkbox"><span></span></label><div class="pm-tvlr"><select class="pm-in pm-fsz"></select><button type="button" class="pm-tvtg" aria-pressed="false"><b>B</b></button><button type="button" class="pm-tvtg" aria-pressed="false"><i>I</i></button></div></div>');
        gqo.rr = $('input', rrr); gqo.rr.checked = s.rr !== false; $('label span', rrr).textContent = T('stRngRatio');
        gqo.fs = $('select', rrr); [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; gqo.fs.appendChild(o); }); gqo.fs.value = s.fs || 12;
        var tg = $$('.pm-tvtg', rrr); gqo.bo = tg[0]; gqo.it = tg[1];
        gqo.tg = function (bt, on) { bt.setAttribute('aria-pressed', on ? 'true' : 'false'); bt.classList.toggle('on', !!on); };
        [[gqo.bo, s.bo], [gqo.it, s.ti]].forEach(function (z) { gqo.tg(z[0], z[1]); z[0].onclick = function (e) { e.preventDefault(); gqo.tg(z[0], z[0].getAttribute('aria-pressed') !== 'true'); }; });
        var paintRr = function () { gqo.fs.disabled = gqo.bo.disabled = gqo.it.disabled = !gqo.rr.checked; }; gqo.rr.onchange = paintRr; paintRr(); P1.appendChild(rrr);
      }
      gqo.set = function (o) {
        ['gql', 'gqf', 'gqa'].forEach(function (z) { if (Array.isArray(o[z])) o[z].forEach(function (L2, i) { var R = gqo[z][i]; if (!R || !L2) return; R.on.checked = !!L2.on; if (L2.c) R.c = L2.c; if (L2.w) R.w = L2.w; if (L2.d != null) R.d = L2.d; R.paint(); }); });
        if (o.rv !== undefined) gqo.rv.checked = !!o.rv;
        if (gqo.rr) { if (o.rr !== undefined) gqo.rr.checked = o.rr !== false; if (o.fs) gqo.fs.value = o.fs; if (o.bo !== undefined) gqo.tg(gqo.bo, o.bo); if (o.ti !== undefined) gqo.tg(gqo.it, o.ti); gqo.rr.onchange(); }
      };
    }
    if (k === 'barpat') {
      /* TradingView's bars pattern: Color, Mode (HL bars, OC bars, Line - close, open, high, low, HL/2), Mirrored, Flipped */
      bmS = h('<select class="pm-in pm-bpm"></select>'); [['hl', 'bmHL'], ['oc', 'bmOC'], ['c', 'bmC'], ['o', 'bmO'], ['h', 'bmH'], ['l', 'bmL'], ['hl2', 'bmHL2']].forEach(function (x) { var o = h('<option></option>'); o.value = x[0]; o.textContent = T(x[1]); if ((s.bm || 'hl') === x[0]) o.selected = true; bmS.appendChild(o); }); P1.appendChild(row('stMode', bmS));
      var ckb = function (lbl, on) { var r = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', r).textContent = T(lbl); $('input', r).checked = !!on; P1.appendChild(r); return $('input', r); };
      mirC = ckb('stMirror', s.mir); flipC = ckb('stFlip', s.flip);
      var lnr2 = $('.pm-tvline > span', P1); if (lnr2) lnr2.textContent = T('stColor'); P1.classList.add('pm-bpdlg');
    }
    if (k === 'avp') { rows = h('<input type="number" class="pm-in" min="6" max="80" step="1" dir="ltr">'); rows.value = s.rows || 24; P1.appendChild(row('stRows', rows)); }
    /* TradingView's long and short position: Inputs (account size, lot size, risk in % or money, entry price, leverage, the
       profit and stop levels in ticks or price, qty precision) and Style (lines, stop colour, target colour, text, price
       labels, INFO: stats, compact stats mode, always show stats) */
    var poo = null;
    if (k === 'long' || k === 'short') {
      if (typeof lr !== 'undefined' && lr) lr.style.display = 'none';
      var po = P.posOpt(s), PI = h('<div class="pm-poin"></div>'), sgp = k === 'long' ? 1 : -1, tk = (P.tickOf && P.tickOf(sym)) || Math.pow(10, -(cell.prec ? cell.prec() : 2));
      var dec = Math.max(0, Math.round(-Math.log10(tk))), nfix = function (v) { return (+v).toFixed(dec); };
      var numIn = function (v) { var i = h('<input type="number" class="pm-in pm-pon" dir="ltr" step="any">'); i.value = v; return i; };
      var rowX = function (lbl, els) { var r = h('<div class="pm-drow pm-porow"><span></span><div class="pm-pofl"></div></div>'); $('span', r).textContent = T(lbl); els.forEach(function (e) { $('.pm-pofl', r).appendChild(e); }); PI.appendChild(r); return r; };
      var sec2 = function (lbl) { var x = h('<div class="pm-tvsec"></div>'); x.textContent = T(lbl); PI.appendChild(x); };
      poo = { acc: numIn(po.acc), lot: numIn(po.lot), rk: numIn((+po.rk).toFixed(2)), lev: numIn((+po.lev).toFixed(1)), en: numIn(nfix(dd.pts[0].p)) };
      var usd = h('<span class="pm-pou">USD</span>'); rowX('lpAcc', [poo.acc, usd]); rowX('lpLot', [poo.lot]);
      poo.ru = h('<select class="pm-in pm-pos"></select>'); [['%', '%'], ['usd', 'USD']].forEach(function (z) { var o = h('<option></option>'); o.value = z[0]; o.textContent = z[1]; poo.ru.appendChild(o); }); poo.ru.value = po.ru === 'usd' ? 'usd' : '%';
      rowX('lpRisk', [poo.rk, poo.ru]);
      /* risk in money and in percent are the same amount: switching the unit converts the number, as TradingView does */
      poo.ru.onchange = function () { var a = +poo.acc.value || 0, v = +poo.rk.value || 0; poo.rk.value = (poo.ru.value === 'usd' ? a * v / 100 : (a ? v / a * 100 : 0)).toFixed(2); };
      rowX('rcEntry', [poo.en]); rowX('lpLev', [poo.lev]);
      var lvl = function (pi) { var off = Math.abs(dd.pts[pi].p - dd.pts[0].p); return { t: numIn(Math.round(off / tk)), p: numIn(nfix(dd.pts[pi].p)) }; };
      sec2('lpProfit'); poo.tp = lvl(1); rowX('lpTicks', [poo.tp.t]); rowX('lpPrice', [poo.tp.p]);
      sec2('lpStopLv'); poo.sl = lvl(2); rowX('lpTicks', [poo.sl.t]); rowX('lpPrice', [poo.sl.p]);
      /* ticks and price are one value: typing either updates the other; a new entry keeps the ticks */
      [[poo.tp, 1], [poo.sl, -1]].forEach(function (z) {
        var L2 = z[0], dir = z[1] * sgp;
        L2.t.oninput = function () { var e = +poo.en.value; if (isFinite(e)) L2.p.value = nfix(e + dir * Math.abs(+L2.t.value || 0) * tk); };
        L2.p.oninput = function () { var e = +poo.en.value, v = +L2.p.value; if (isFinite(e) && isFinite(v)) L2.t.value = Math.round(Math.abs(v - e) / tk); };
      });
      poo.en.oninput = function () { poo.tp.t.oninput(); poo.sl.t.oninput(); };
      poo.qp = h('<select class="pm-in pm-pos"></select>'); [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n < 0 ? T('lpDef') : String(n); poo.qp.appendChild(o); }); poo.qp.value = String(po.qp >= 0 ? po.qp : -1);
      var qr = rowX('lpQtyP', [poo.qp]); qr.classList.add('pm-poqp');
      panes.inp = PI;
      /* style */
      poo.v = { lc: po.lc, lw: po.lw, ld: po.ld, sc: po.sc, sa: po.sa, tc: po.tc, ta: po.ta, tx: po.tx };
      var swb = function (line) { return h('<button type="button" class="pm-tvlb' + (line ? '' : ' pm-tvbgb') + '"><i class="pm-tvsw"><i></i></i>' + (line ? '<i class="pm-tvln"></i>' : '') + '</button>'); };
      var lnB = swb(true), scB = swb(false), tcB = swb(false), txB = swb(false), V = poo.v;
      var paintPo = function () {
        var a = $('.pm-tvsw i', lnB); a.style.background = V.lc; var ln = $('.pm-tvln', lnB); ln.style.borderTopColor = '#dbdbdb'; ln.style.borderTopWidth = Math.min(4, V.lw) + 'px'; ln.style.borderTopStyle = ['solid', 'dashed', 'dotted'][V.ld] || 'solid';
        $('.pm-tvsw i', scB).style.background = V.sc; $('.pm-tvsw i', scB).style.opacity = Math.max(0.15, V.sa);
        $('.pm-tvsw i', tcB).style.background = V.tc; $('.pm-tvsw i', tcB).style.opacity = Math.max(0.15, V.ta);
        $('.pm-tvsw i', txB).style.background = V.tx;
      };
      lnB.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(lnB, V.lc, null, function (c) { if (c) V.lc = c; paintPo(); }, { w: V.lw, d: V.ld, onW: function (n) { V.lw = n; paintPo(); }, onD: function (n) { V.ld = n; paintPo(); } }); };
      scB.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(scB, V.sc, V.sa, function (c, a) { if (c) V.sc = c; if (a != null) V.sa = a; paintPo(); }); };
      tcB.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(tcB, V.tc, V.ta, function (c, a) { if (c) V.tc = c; if (a != null) V.ta = a; paintPo(); }); };
      txB.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(txB, V.tx, null, function (c) { if (c) V.tx = c; paintPo(); }); };
      paintPo(); repaint.push(paintPo);
      var srow = function (lbl, els) { var r = h('<div class="pm-drow pm-porow"><span></span><div class="pm-pofl"></div></div>'); $('span', r).textContent = T(lbl); els.forEach(function (e) { $('.pm-pofl', r).appendChild(e); }); P1.appendChild(r); return r; };
      srow('lpLines', [lnB]); srow('lpStopC', [scB]); srow('lpTargetC', [tcB]);
      poo.fs = h('<select class="pm-in pm-pos"></select>'); [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; poo.fs.appendChild(o); }); poo.fs.value = String(po.fs || 12);
      srow('stText', [txB, poo.fs]);
      var ck2 = function (lbl, on) { var r = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', r).textContent = T(lbl); $('input', r).checked = !!on; P1.appendChild(r); return $('input', r); };
      poo.prl = ck2('stPriceL', po.prl);
      var ih2 = h('<div class="pm-tvsec"></div>'); ih2.textContent = T('stInfo'); P1.appendChild(ih2);
      var PSK = P.POST.map(function (z) { return [z, 'ls_' + z]; }); poo.sts = po.sts.slice();
      var stB2 = h('<button type="button" class="pm-in pm-tvdd"><span></span><b class="pm-mar" aria-hidden="true" style="transform:rotate(90deg)"></b></button>');
      var paintSt2 = function () { var names = PSK.filter(function (z) { return poo.sts.indexOf(z[0]) >= 0; }).map(function (z) { return T(z[1]); }); $('span', stB2).textContent = names.length ? names.join(', ') : T('stHidden'); };
      paintSt2(); repaint.push(paintSt2);
      stB2.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var mm = menu(stB2, PSK.map(function (z) {
          var ck = h('<span class="pm-mck' + (poo.sts.indexOf(z[0]) >= 0 ? ' on' : '') + '"></span>');
          return { label: T(z[1]), pre: ck, stay: true, act: function () { var i = poo.sts.indexOf(z[0]); if (i >= 0) poo.sts.splice(i, 1); else poo.sts.push(z[0]); ck.classList.toggle('on', i < 0); paintSt2(); } };
        }), { cls: 'pm-tvm' });
        if (mm) mm.style.minWidth = stB2.offsetWidth + 'px';
      };
      srow('stStats', [stB2]).classList.add('pm-posts');
      poo.cmp = ck2('lpCmp', po.cmp); poo.asw = ck2('stAlways', po.asw);
      poo.get = function () {
        var o = { acc: +poo.acc.value > 0 ? +poo.acc.value : 1000, lot: +poo.lot.value > 0 ? +poo.lot.value : 1, rk: Math.max(0, +poo.rk.value || 0), ru: poo.ru.value, lev: +poo.lev.value > 0 ? +poo.lev.value : 1, qp: +poo.qp.value,
          lc: V.lc, lw: V.lw, ld: V.ld, sc: V.sc, sa: V.sa, tc: V.tc, ta: V.ta, tx: V.tx, fs: +poo.fs.value || 12, prl: poo.prl.checked, sts: poo.sts.slice(), cmp: poo.cmp.checked, asw: poo.asw.checked };
        return o;
      };
      /* the three prices from the Inputs tab: entry, target, stop; null when they do not make a long (target over the entry,
         stop under it) or a short */
      poo.prices = function () { var e = +poo.en.value, t = +poo.tp.p.value, sl = +poo.sl.p.value; if (!(e > 0) || !(t > 0) || !(sl > 0)) return null; if (sgp > 0 ? !(t > e && sl < e) : !(t < e && sl > e)) return null; return [e, t, sl]; };
      poo.set = function (o) {
        if (!o) return; ['acc', 'lot'].forEach(function (z) { if (o[z] > 0) poo[z].value = o[z]; }); if (o.rk != null) poo.rk.value = (+o.rk).toFixed(2); if (o.ru) poo.ru.value = o.ru === 'usd' ? 'usd' : '%'; if (o.lev > 0) poo.lev.value = (+o.lev).toFixed(1); if (o.qp != null) poo.qp.value = String(o.qp);
        ['lc', 'lw', 'ld', 'sc', 'sa', 'tc', 'ta', 'tx'].forEach(function (z) { if (o[z] != null) V[z] = o[z]; }); if (o.fs) poo.fs.value = String(o.fs);
        if (o.prl != null) poo.prl.checked = !!o.prl; if (Array.isArray(o.sts)) poo.sts = o.sts.slice(); if (o.cmp != null) poo.cmp.checked = !!o.cmp; if (o.asw != null) poo.asw.checked = !!o.asw; paintPo(); paintSt2();
      };
    }
    /* TradingView's position forecast: Line, then the text, background and border of the source box and of the target box,
       and the text and background of the SUCCESS and FAILURE badges */
    var avo = null, vpo = null;
    /* colour rows like TradingView's: a label, an optional tick, then one swatch per colour (opacity where asked) */
    var swRow = function (box, V, lbl, ck, keys, alphaKey) {
      var r = h(ck ? '<label class="pm-drow pm-tvck pm-tvbg pm-gfrow"><input type="checkbox"><span></span></label>' : '<div class="pm-drow pm-gfrow"><span></span><div class="pm-pofl"></div></div>'), into = ck ? r : $('.pm-pofl', r);
      $('span', r).textContent = T(lbl);
      var bs = keys.map(function (key) {
        var b = h('<button type="button" class="pm-tvlb pm-tvbgb"><i class="pm-tvsw"><i></i></i></button>'), pnt = function () { var i2 = $('.pm-tvsw i', b); i2.style.background = V[key]; i2.style.opacity = alphaKey ? Math.max(0.15, +V[alphaKey]) : 1; };
        b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(b, V[key], alphaKey ? +V[alphaKey] : null, function (c, a) { if (c) V[key] = c; if (alphaKey && a != null) V[alphaKey] = a; pnt(); }); };
        pnt(); into.appendChild(b); return b;
      });
      if (ck) { var c0 = $('input', r); c0.checked = !!V[ck]; var pc = function () { V[ck] = c0.checked; r.classList.toggle('off', !c0.checked); bs.forEach(function (b) { b.disabled = !c0.checked; }); }; c0.onchange = pc; pc(); }
      box.appendChild(r); return r;
    };
    var numIn2 = function (v, mn, mx, stp) { var i = h('<input type="number" class="pm-in" dir="ltr">'); i.min = mn; i.max = mx; i.step = stp || 1; i.value = v; return i; };
    var selIn = function (v, opts) { var se2 = h('<select class="pm-in"></select>'); opts.forEach(function (z) { var o = h('<option></option>'); o.value = z[0]; o.textContent = /^(av|vp)[A-Z]/.test(z[1]) ? T(z[1]) : z[1]; se2.appendChild(o); }); se2.value = v; return se2; };
    if (k === 'avwap') {
      /* TradingView's anchored VWAP: Inputs (Source, Bands calculation mode, three bands with their multipliers);
         Style (VWAP, the bands' colours, the background between the first bands) */
      var lra = $('.pm-tvline', P1); if (lra) lra.style.display = 'none';
      var A0 = P.avOpt(s), AV = {}; Object.keys(P.AVDEF).forEach(function (z) { AV[z] = A0[z]; });
      var PIa = h('<div></div>'); avo = {};
      avo.src = selIn(AV.src, [['open', 'open'], ['high', 'high'], ['low', 'low'], ['close', 'close'], ['hl2', 'hl2'], ['hlc3', 'hlc3'], ['ohlc4', 'ohlc4']]); PIa.appendChild(row('avSrc', avo.src));
      avo.bm = selIn(AV.bm, [['sd', 'avSd'], ['pct', 'avPct']]); PIa.appendChild(row('avMode', avo.bm));
      [1, 2, 3].forEach(function (n) {
        var r = h('<label class="pm-drow pm-tvck pm-gfrow"><input type="checkbox"><span></span></label>'), cb = $('input', r); cb.checked = !!AV['b' + n]; $('span', r).textContent = T('avBand') + ' #' + n;
        var mi = numIn2(AV['m' + n], 0.1, 10, 0.1); r.appendChild(mi); avo['b' + n] = cb; avo['m' + n] = mi; PIa.appendChild(r);
      });
      panes.inp = PIa;
      swRow(P1, AV, 'avVwap', null, ['vc']); swRow(P1, AV, 'avB1', null, ['c1']); swRow(P1, AV, 'avB2', null, ['c2']); swRow(P1, AV, 'avB3', null, ['c3']); swRow(P1, AV, 'stFill', 'bg', ['bgc'], 'bga');
      avo.get = function () { var o = {}; Object.keys(AV).forEach(function (z) { o[z] = AV[z]; }); o.src = avo.src.value; o.bm = avo.bm.value; [1, 2, 3].forEach(function (n) { o['b' + n] = avo['b' + n].checked; o['m' + n] = Math.max(0.1, Math.min(10, +avo['m' + n].value || n)); }); return o; };
    }
    if (k === 'vrp') {
      /* TradingView's fixed range volume profile: Inputs (Rows, Volume, Value area volume); Style (volume colours,
         value area, POC, value area high and low, background, width) */
      var lrv = $('.pm-tvline', P1); if (lrv) lrv.style.display = 'none';
      var V0 = P.vpOpt(s), VV = {}; Object.keys(P.VPDEF).forEach(function (z) { VV[z] = V0[z]; });
      var PIv = h('<div></div>'); vpo = { rl: selIn(VV.rl, [['n', 'vpLayN'], ['t', 'vpLayT']]), rows: numIn2(VV.rl === 't' ? VV.tk : s.rows || 24, 1, 1000000), vol: selIn(VV.vol, [['ud', 'vpUD'], ['tot', 'vpTot'], ['dl', 'vpDelta']]), va: numIn2(VV.va, 1, 100) };
      /* TradingView's Rows layout (Number of rows / Ticks per row) and Row size */
      vpo.rl.onchange = function () { vpo.rows.value = vpo.rl.value === 't' ? (VV.rl === 't' ? VV.tk : 1) : (s.rows || 24); };
      PIv.appendChild(row('vpLay', vpo.rl)); PIv.appendChild(row('vpRowSz', vpo.rows)); PIv.appendChild(row('vpVol', vpo.vol)); PIv.appendChild(row('vpVA', vpo.va)); panes.inp = PIv;
      swRow(P1, VV, 'vpUpDn', null, ['cu', 'cd']); swRow(P1, VV, 'vpPoc', 'poc', ['pc']); swRow(P1, VV, 'vpVAL', 'vl', ['vlc']); swRow(P1, VV, 'stFill', 'bg', ['bgc'], 'bga');
      vpo.pw = numIn2(VV.pw, 5, 100); P1.appendChild(row('vpW', vpo.pw));
      vpo.get = function (ns) { var o = {}; Object.keys(VV).forEach(function (z) { o[z] = VV[z]; }); o.vol = vpo.vol.value; o.rl = vpo.rl.value; o.va = Math.max(1, Math.min(100, +vpo.va.value || 70)); if (o.rl === 't') o.tk = Math.max(1, Math.min(1000000, Math.round(+vpo.rows.value) || 1)); o.pw = Math.max(5, Math.min(100, +vpo.pw.value || 30)); if (o.rl !== 't') ns.rows = Math.max(6, Math.min(200, Math.round(+vpo.rows.value) || 24)); ns.vpo = o; };
    }
    var gho = null;
    if (k === 'ghost') {
      /* TradingView's ghost feed: Inputs (Avg HL in minticks, Variance), Style (Candles, Borders, Wick, Transparency) */
      var lr0 = $('.pm-tvline', P1); if (lr0) lr0.style.display = 'none';
      var G0 = P.gfOpt(s), GV = {}; if (!(s.gfo && s.gfo.ahl) && dd._ahl) G0.ahl = dd._ahl; Object.keys(P.GFDEF).forEach(function (z) { GV[z] = G0[z]; });
      var PIg = h('<div></div>'), nIn = function (v, mn, mx) { var i = h('<input type="number" class="pm-in" dir="ltr">'); i.min = mn; i.max = mx; i.step = 1; i.value = v; return i; };
      gho = { ahl: nIn(GV.ahl, 1, 100000), vr: nIn(GV.vr, 0, 100) };
      PIg.appendChild(row('gfAhl', gho.ahl)); PIg.appendChild(row('gfVar', gho.vr)); panes.inp = PIg;
      var gsw = function (key) { var b = h('<button type="button" class="pm-tvlb pm-tvbgb"><i class="pm-tvsw"><i></i></i></button>'); b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(b, GV[key], null, function (c) { if (c) GV[key] = c; $('.pm-tvsw i', b).style.background = GV[key]; }); }; $('.pm-tvsw i', b).style.background = GV[key]; return b; };
      var gRow = function (lbl, ck, keys) {
        var r = h(ck ? '<label class="pm-drow pm-tvck pm-tvbg pm-gfrow"><input type="checkbox"><span></span></label>' : '<div class="pm-drow pm-gfrow"><span></span><div class="pm-pofl"></div></div>'), box = ck ? r : $('.pm-pofl', r);
        $('span', r).textContent = T(lbl); var bs = keys.map(function (z) { var b = gsw(z); box.appendChild(b); return b; });
        if (ck) { var c0 = $('input', r); c0.checked = !!GV[ck]; var pc = function () { GV[ck] = c0.checked; r.classList.toggle('off', !c0.checked); bs.forEach(function (b) { b.disabled = !c0.checked; }); }; c0.onchange = pc; pc(); }
        P1.appendChild(r);
      };
      gRow('gfCandles', null, ['cu', 'cd']); gRow('gfBorders', 'bo', ['bu', 'bd']); gRow('gfWick', 'wk', ['wc']);
      gho.tr = h('<input type="range" min="0" max="100" step="1" class="pm-rng">'); gho.tr.value = GV.tr; P1.appendChild(row('gfTr', gho.tr));
      gho.get = function () { var o = {}; Object.keys(GV).forEach(function (z) { o[z] = GV[z]; }); o.ahl = Math.max(1, Math.min(100000, Math.round(+gho.ahl.value) || 238)); o.vr = Math.max(0, Math.min(100, Math.round(+gho.vr.value) || 0)); o.tr = Math.max(0, Math.min(100, +gho.tr.value || 0)); return o; };
    }
    var fco = null;
    if (k === 'forecast') {
      P1.classList.add('pm-fcdlg');
      var fq = P.fcOpt(s), FV = {}; Object.keys(P.FCDEF).forEach(function (z) { FV[z] = fq[z]; });
      var fsw = function () { return h('<button type="button" class="pm-tvlb pm-tvbgb"><i class="pm-tvsw"><i></i></i></button>'); };
      var FR = [['st', 'fcSrcT'], ['sb', 'fcSrcB', 'sba'], ['sbd', 'fcSrcBd'], ['tt', 'fcTgtT'], ['tb', 'fcTgtB'], ['tbd', 'fcTgtBd'], ['okt', 'fcOkT'], ['okb', 'fcOkB'], ['ngt', 'fcNgT'], ['ngb', 'fcNgB']];
      var fbs = {};
      var paintFc = function () { FR.forEach(function (z) { var i = $('.pm-tvsw i', fbs[z[0]]); i.style.background = FV[z[0]]; i.style.opacity = z[2] ? Math.max(0.15, FV[z[2]]) : 1; }); };
      FR.forEach(function (z) {
        var b = fsw(); fbs[z[0]] = b;
        b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(b, FV[z[0]], z[2] ? FV[z[2]] : null, function (c, a) { if (c) FV[z[0]] = c; if (z[2] && a != null) FV[z[2]] = a; paintFc(); }); };
        var r = h('<div class="pm-drow pm-porow pm-fcrow"><span></span><div class="pm-pofl"></div></div>'); $('span', r).textContent = T(z[1]); $('.pm-pofl', r).appendChild(b); P1.appendChild(r);
      });
      paintFc(); repaint.push(paintFc);
      fco = {
        get: function () { var o = {}; Object.keys(FV).forEach(function (z) { o[z] = FV[z]; }); return o; },
        set: function (o) { if (!o) return; Object.keys(FV).forEach(function (z) { if (o[z] != null) FV[z] = o[z]; }); paintFc(); }
      };
    }
    panes.style = P1;
    /* text */
    var tx = null, fs = null, tcol = null, boB = null, itB = null, tvS = null, thS = null, rto = null;
    /* TradingView's patterns: a Text row (colour, size, bold, italic) under Line */
    var PATK = { xabcd: 1, cypher: 1, hs: 1, abcd: 1, tri: 1, drives: 1 };
    /* shapes and arrow marks whose Text tab is TradingView's: colour, size, bold, italic and the text */
    var SHTX = { circle: 1, circ: 1, arrowmk: 1, arrowup: 1, arrowdn: 1, arrowlt: 1, arrowrt: 1 };
    if (PATK[k]) {
      tcol = h('<input type="color" class="pm-in pm-tvcol">'); tcol.value = /^#[0-9a-f]{6}$/i.test(s.tc || '') ? s.tc : '#ffffff';
      var ptb = h('<button type="button" class="pm-tvlb pm-tvcb"><i class="pm-tvsw"><i></i></i></button>'); $('.pm-tvsw i', ptb).style.background = tcol.value;
      ptb.onclick = function (e) { e.stopPropagation(); colorPop(ptb, tcol.value, null, function (c) { if (c) { tcol.value = c; $('.pm-tvsw i', ptb).style.background = c; } }); };
      fs = h('<select class="pm-in pm-tvfs"></select>'); [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; if ((s.fs || 12) === n) o.selected = true; fs.appendChild(o); });
      boB = h('<button type="button" class="pm-tvtg" aria-pressed="false"><b>B</b></button>'); itB = h('<button type="button" class="pm-tvtg" aria-pressed="false"><i>I</i></button>');
      [[boB, s.bo], [itB, s.ti]].forEach(function (z) { z[0].classList.toggle('on', !!z[1]); z[0].onclick = function () { z[0].classList.toggle('on'); }; });
      var ptr = h('<div class="pm-drow"><span></span><div class="pm-tvtr"></div></div>'); $('span', ptr).textContent = T('stText'); [ptb, fs, boB, itB].forEach(function (el) { $('.pm-tvtr', ptr).appendChild(el); });
      var pln = $('.pm-tvline', P1); if (pln && pln.nextSibling) P1.insertBefore(ptr, pln.nextSibling); else P1.appendChild(ptr);
    }
    /* TradingView's Elliott waves: Degree and Show wave under Line */
    var EWK = { ewimp: 1, ewcor: 1, ewtri: 1, ewdbl: 1, ewtrp: 1 }, ewDg = null, ewSw = null;
    if (EWK[k]) {
      ewDg = h('<select class="pm-in"></select>'); ['Supermillennium', 'Millennium', 'Submillennium', 'Grand Supercycle', 'Supercycle', 'Cycle', 'Primary', 'Intermediate', 'Minor', 'Minute', 'Minuette', 'Subminuette', 'Micro', 'Submicro', 'Miniscule'].forEach(function (n, i) { var o = h('<option></option>'); o.value = i; o.textContent = n; ewDg.appendChild(o); });
      ewDg.value = isFinite(s.dg) ? s.dg : 7;
      var edr = h('<div class="pm-drow"><span></span><div class="pm-tvtr"></div></div>'); $('span', edr).textContent = T('ewDg'); $('.pm-tvtr', edr).appendChild(ewDg);
      var esr = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); ewSw = $('input', esr); ewSw.checked = s.sw !== false; $('span', esr).textContent = T('ewSw');
      var eln = $('.pm-tvline', P1); if (eln && eln.nextSibling) { P1.insertBefore(esr, eln.nextSibling); P1.insertBefore(edr, esr); } else { P1.appendChild(edr); P1.appendChild(esr); }
    }
    else if (LXK[k] || k === 'channel' || k === 'flat' || k === 'disjoint' || k === 'rect' || SHTX[k] || MSK[k]) {
      /* TradingView's Text tab for a line (and the parallel channel, written along its first line): colour, size, bold, italic, the text, and its alignment (vertical, horizontal) */
      var P2L = h('<div class="pm-tvtext"><div class="pm-tvtr"></div></div>'), tr0 = $('.pm-tvtr', P2L);
      tcol = h('<input type="color" class="pm-in pm-tvcol">'); tcol.value = /^#[0-9a-f]{6}$/i.test(s.tc || '') ? s.tc : (/^#[0-9a-f]{6}$/i.test(s.c || '') ? s.c : '#f7931a');
      var tcb = h('<button type="button" class="pm-tvlb pm-tvcb"><i class="pm-tvsw"><i></i></i></button>'); $('.pm-tvsw i', tcb).style.background = tcol.value;
      tcb.onclick = function (e) { e.stopPropagation(); colorPop(tcb, tcol.value, null, function (c) { if (c) { tcol.value = c; $('.pm-tvsw i', tcb).style.background = c; } }); };
      fs = h('<select class="pm-in pm-tvfs"></select>'); [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; if ((s.fs || (k === 'arrowmk' ? 16 : 14)) === n) o.selected = true; fs.appendChild(o); });
      boB = h('<button type="button" class="pm-tvtg" aria-pressed="false"><b>B</b></button>'); itB = h('<button type="button" class="pm-tvtg" aria-pressed="false"><i>I</i></button>');
      [[boB, k === 'arrowmk' ? s.bo !== false : s.bo], [itB, s.ti]].forEach(function (z) { z[0].classList.toggle('on', !!z[1]); z[0].onclick = function () { z[0].classList.toggle('on'); }; });
      tr0.appendChild(tcb); tr0.appendChild(fs); tr0.appendChild(boB); tr0.appendChild(itB);
      tx = h('<textarea class="pm-in pm-tvta" rows="3" maxlength="120"></textarea>'); tx.placeholder = T('stAddText'); tx.value = s.x || ''; P2L.appendChild(tx);
      tvS = h('<select class="pm-in"></select>'); [['t', 'posT'], ['m', k === 'rect' ? 'posIn' : 'posM'], ['b', 'posB']].forEach(function (z) { var o = h('<option></option>'); o.value = z[0]; o.textContent = T(z[1]); tvS.appendChild(o); }); tvS.value = s.tv || (k === 'rect' ? 'm' : 't');
      thS = h('<select class="pm-in"></select>'); [['l', 'posL'], ['c', 'posC'], ['r', 'posR']].forEach(function (z) { var o = h('<option></option>'); o.value = z[0]; o.textContent = T(z[1]); thS.appendChild(o); }); thS.value = s.th || (k === 'channel' || k === 'flat' || k === 'disjoint' ? 'l' : 'c');
      var al = row('stTextAlign', tvS); al.appendChild(thS); if (!MSK[k] && !SHTX[k]) P2L.appendChild(al);
      panes.text = P2L;
    }
    else if (RTXK[k]) {
      /* TradingView's Text tab for Text, Note, Pin, Signpost, Comment and Callout: colour, size, bold, italic; the text;
         (Note and Pin: the marker's colour); Background and Border, each on or off with its colour; Text wrap */
      var RD = (P.RTD || {})[k] || {}, hx6 = function (v, d) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : d; };
      var P2R = h('<div class="pm-tvtext"><div class="pm-tvtr"></div></div>'), trr = $('.pm-tvtr', P2R);
      tcol = h('<input type="color" class="pm-in pm-tvcol">'); tcol.value = hx6(s.tc, hx6(RD.tc, hx6(s.c, '#f7931a')));
      var rtb = h('<button type="button" class="pm-tvlb pm-tvcb"><i class="pm-tvsw"><i></i></i></button>'), pRt = function () { $('.pm-tvsw i', rtb).style.background = tcol.value; };
      rtb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(rtb, tcol.value, null, function (c) { if (c) { tcol.value = c; pRt(); } }); };
      fs = h('<select class="pm-in pm-tvfs"></select>'); [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; if ((s.fs || RD.fs || 14) === n) o.selected = true; fs.appendChild(o); });
      boB = h('<button type="button" class="pm-tvtg" aria-pressed="false"><b>B</b></button>'); itB = h('<button type="button" class="pm-tvtg" aria-pressed="false"><i>I</i></button>');
      [[boB, s.bo], [itB, s.ti]].forEach(function (z) { z[0].classList.toggle('on', !!z[1]); z[0].onclick = function () { z[0].classList.toggle('on'); }; });
      [rtb, fs, boB, itB].forEach(function (el) { trr.appendChild(el); });
      tx = h('<textarea class="pm-in pm-tvta" rows="4" maxlength="500"></textarea>'); tx.placeholder = T('stAddText'); tx.value = s.x || ''; P2R.appendChild(tx);
      rto = { bgc: hx6(s.bgc, hx6(RD.bgc, col.value)), bga: s.bga != null ? +s.bga : RD.bga != null ? RD.bga : 1, bdc: hx6(s.bdc, col.value) };
      var swr = function (lbl, on, cur) { var r = h('<label class="pm-drow pm-tvck pm-tvbg"><input type="checkbox"><span></span><button type="button" class="pm-tvlb pm-tvbgb"><i class="pm-tvsw"><i></i></i></button></label>'); $('span', r).textContent = T(lbl); $('input', r).checked = !!on; P2R.appendChild(r); return r; };
      if (k === 'note' || k === 'pin') {
        var lbr = h('<div class="pm-drow"><span></span><div class="pm-tvtr"><button type="button" class="pm-tvlb pm-tvcb"><i class="pm-tvsw"><i></i></i></button></div></div>'), lbb = $('button', lbr);
        $('span', lbr).textContent = T('stLabel'); var pLb = function () { $('.pm-tvsw i', lbb).style.background = col.value; };
        lbb.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(lbb, col.value, null, function (c) { if (c) { col.value = c; pLb(); } }); };
        P2R.appendChild(lbr); pLb(); repaint.push(pLb);
      }
      var bgR = swr('stFill', typeof s.bgo === 'boolean' ? s.bgo : RD.bgo), bdR = swr('stBorder', typeof s.bdo === 'boolean' ? s.bdo : RD.bdo);
      rto.bgo = $('input', bgR); rto.bdo = $('input', bdR);
      var bgB = $('.pm-tvbgb', bgR), bdB = $('.pm-tvbgb', bdR);
      var pRx = function () {
        pRt(); var a = $('.pm-tvsw i', bgB); a.style.background = rto.bgc; a.style.opacity = Math.max(0.15, rto.bga); bgB.disabled = !rto.bgo.checked; bgR.classList.toggle('off', !rto.bgo.checked);
        var b2 = $('.pm-tvsw i', bdB); b2.style.background = rto.bdc; bdB.disabled = !rto.bdo.checked; bdR.classList.toggle('off', !rto.bdo.checked);
      };
      bgB.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(bgB, rto.bgc, rto.bga, function (c, a) { if (c) rto.bgc = c; if (a != null) rto.bga = a; pRx(); }); };
      bdB.onclick = function (e) { e.preventDefault(); e.stopPropagation(); colorPop(bdB, rto.bdc, null, function (c) { if (c) rto.bdc = c; pRx(); }); };
      rto.bgo.onchange = pRx; rto.bdo.onchange = pRx;
      if (k === 'text' || k === 'atext' || k === 'comment' || k === 'callout') { var wrr = h('<label class="pm-drow pm-tvck"><input type="checkbox"><span></span></label>'); $('span', wrr).textContent = T('stWrap'); rto.wr = $('input', wrr); rto.wr.checked = !!s.wr; P2R.appendChild(wrr); }
      rto.set = function (o) {
        if (typeof o.bgo === 'boolean') rto.bgo.checked = o.bgo; if (typeof o.bdo === 'boolean') rto.bdo.checked = o.bdo;
        if (o.bgc) rto.bgc = o.bgc; if (o.bga != null) rto.bga = +o.bga; if (o.bdc) rto.bdc = o.bdc; if (rto.wr && o.wr !== undefined) rto.wr.checked = !!o.wr;
        if (o.bo !== undefined) boB.classList.toggle('on', !!o.bo); if (o.ti !== undefined) itB.classList.toggle('on', !!o.ti); pRx();
      };
      pRx(); repaint.push(pRx); panes.text = P2R;
    }
    else if (P.TEXTY[k] || k === 'emoji') {
      var P2 = h('<div></div>');
      if (k === 'emoji' && /^(stk|ico):/.test(s.x || '')) { tx = null; } else if (k === 'emoji') { tx = h('<select class="pm-in"></select>'); [s.x].concat(st.emoR || [], EMOJI).filter(function (x, i2, a2) { return x && !/^(stk|ico):/.test(x) && a2.indexOf(x) === i2; }).forEach(function (em) { var o = h('<option></option>'); o.value = em; o.textContent = em; if (s.x === em) o.selected = true; tx.appendChild(o); }); P2.appendChild(row('t_emoji', tx)); }
      else { tx = h('<textarea class="pm-in" rows="3" maxlength="120"></textarea>'); tx.value = s.x || ''; P2.appendChild(row('stTextL', tx)); tcol = h('<input type="color" class="pm-in">'); tcol.value = /^#[0-9a-f]{6}$/i.test(s.tc || '') ? s.tc : (k === 'text' || k === 'atext' ? (s.c || '#f7931a') : k === 'pin' ? '#e5e7eb' : '#0b0b0c'); if (k !== 'text' && k !== 'atext') P2.appendChild(row('stTextC', tcol)); else tcol = null; }
      fs = h('<select class="pm-in"></select>'); [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].forEach(function (n) { var o = h('<option></option>'); o.value = n; o.textContent = n; if ((s.fs || (k === 'emoji' ? 26 : k === 'text' || k === 'atext' ? 14 : 11)) === n) o.selected = true; fs.appendChild(o); });
      if (k === 'emoji' && [10, 11, 12, 14, 16, 20, 24, 28, 32, 40].indexOf(s.fs || 26) < 0) { var o26 = h('<option selected></option>'); o26.value = s.fs || 26; o26.textContent = s.fs || 26; fs.appendChild(o26); }
      P2.appendChild(row('stSize', fs)); panes.text = P2;
    }
    /* coordinates, as TradingView: each anchor's price and bar number (counted on the loaded candles; past the last
       candle the count goes on with the timeframe's step) */
    var P3 = h('<div class="pm-dcoord"></div>'), cin = [], cB = cell.disp || [], cSec = cell.tfSec ? cell.tfSec() : 86400;
    var barOf = function (tt) { var n = cB.length; if (!n) return 0; if (tt > cB[n - 1].t) return n - 1 + Math.round((tt - cB[n - 1].t) / cSec); if (tt < cB[0].t) return Math.round((tt - cB[0].t) / cSec); var lo2 = 0, hi2 = n - 1; while (lo2 < hi2) { var md = (lo2 + hi2 + 1) >> 1; if (cB[md].t <= tt) lo2 = md; else hi2 = md - 1; } return lo2; };
    var timeOf = function (bi) { var n = cB.length; if (!n) return NaN; if (bi >= 0 && bi < n) return cB[bi].t; return bi < 0 ? cB[0].t + bi * cSec : cB[n - 1].t + (bi - n + 1) * cSec; };
    var coffIn = null; (k === 'channel' && dd.pts.length === 3 ? dd.pts.slice(0, 2) : dd.pts.slice(0, 12)).forEach(function (p, i) {
      var r = h('<div class="pm-drow2"><b></b><input class="pm-in" dir="ltr" inputmode="decimal"><input class="pm-in pm-cbar" type="number" step="1" dir="ltr"></div>');
      $('b', r).textContent = '#' + (i + 1); var ins = $$('input', r);
      ins[0].value = p.p == null ? '' : String(+p.p.toPrecision(10)); if (p.p == null) ins[0].disabled = true;
      ins[0].placeholder = T('lpPrice'); ins[1].placeholder = T('stBar'); ins[0].title = T('lpPrice'); ins[1].title = T('stBar');
      ins.b0 = barOf(p.t); ins[1].value = ins.b0;
      cin.push(ins); P3.appendChild(r);
    });
    if (k === 'channel' && dd.pts.length === 3) { var A0 = dd.pts[0], B0 = dd.pts[1], C0 = dd.pts[2], tB0 = B0.t - A0.t, at0 = tB0 ? A0.p + (B0.p - A0.p) * (C0.t - A0.t) / tB0 : A0.p; coffIn = h('<input class="pm-in" dir="ltr" inputmode="decimal">'); coffIn.value = String(+(C0.p - at0).toPrecision(10)); P3.appendChild(row('stOffset', coffIn)); }
    if (dd.pts.length > 12) { var more = h('<p class="pm-p"></p>'); more.textContent = T('stManyPts'); P3.appendChild(more); }
    var nt = h('<p class="pm-p pm-mute"></p>'); nt.textContent = T('stCoordHint'); P3.appendChild(nt); panes.coord = P3;
    /* visibility on timeframes */
    var P4 = h('<div></div>'), vis = {};
    /* TradingView's Visibility: each unit with its tick and the range of its counts (Minutes 1 to 59 …) */
    var visR = {};
    TFCATS.forEach(function (c, ci) {
      var mx = VIS[ci][1], R0 = (s.vr && s.vr[c[0]]) || [1, mx];
      var vr2 = h('<div class="pm-drow pm-visr"><label class="pm-visc"><input type="checkbox"><span></span></label><input class="pm-in" type="number" min="1" step="1" dir="ltr"><span class="pm-vsl"></span><input class="pm-in" type="number" min="1" step="1" dir="ltr"></div>');
      var cb = $('input[type=checkbox]', vr2), nn = $$('input[type=number]', vr2); $('.pm-visc span', vr2).textContent = T(c[1]);
      cb.checked = !(s.hv && s.hv.indexOf(c[0]) >= 0); nn[0].value = R0[0]; nn[1].value = R0[1];
      nn.forEach(function (n) { n.max = mx; n.disabled = !cb.checked; n.onchange = function () { var a = Math.max(1, Math.min(mx, Math.round(+nn[0].value) || 1)), b = Math.max(a, Math.min(mx, Math.round(+nn[1].value) || mx)); nn[0].value = a; nn[1].value = b; }; });
      cb.onchange = function () { nn.forEach(function (n) { n.disabled = !cb.checked; }); };
      vis[c[0]] = cb; visR[c[0]] = [nn, mx]; P4.appendChild(vr2);
    });
    panes.vis = P4;
    tabs.forEach(function (t, i) {
      var b = h('<button type="button" role="tab" class="pm-dtab' + (i ? '' : ' on') + '"></button>'); b.textContent = T(t[1]);
      b.onclick = function () { $$('.pm-dtab', tb).forEach(function (x) { x.classList.toggle('on', x === b); }); pane.innerHTML = ''; pane.appendChild(panes[t[0]]); };
      tb.appendChild(b);
    });
    /* the style the form is showing, shared by OK and by "save these settings" */
    function collect(bad) {
    var ns = { c: col.value, w: +wd.value, d: +dsh.value };
    if (fl) { ns.f = fl.checked; ns.fo = Math.max(0, Math.min(1, +fo.value / 100)); }
    if (fcl) ns.fc = fcl.value;
    if (exS) { var ev = +exS.value; ns.l = ev === 2 || ev === 3; ns.r = ev === 1 || ev === 2; }
    if (clRows) { var cbad = false; ns.cl = clRows.map(function (R) { var v = parseFloat(String(R.v.value).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; })); if (!isFinite(v) || v < -10 || v > 10) cbad = true; var z = R.l.value.split(':'); var o2 = R.base ? { v: v, on: true } : { v: v, on: R.on.checked, w: +z[0], d: +z[1] }; if (!R.base && R.c.value.toLowerCase() !== col.value.toLowerCase()) o2.c = R.c.value; var ra = R.a(); if (R.base) ns.ca = ra < 1 ? Math.max(0, ra) : 1; else if (ra < 1) o2.a = Math.max(0, +ra.toFixed(3)); return o2; }); if (cbad) { toast(T('stBadLv')); return null; } }
    if (exl) ns.l = exl.checked; if (exr) ns.r = exr.checked;
    if (pfo) {
      var pbad = false; ns.pfl = pfo.rows.map(function (R) { var v = parseFloat(String(R.v.value).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace('٫', '.')); if (!isFinite(v) || v <= 0 || v > 20) { if (R.on.checked) pbad = true; v = 0; } return { v: v, on: R.on.checked, c: R.c, w: R.w, d: R.d }; });
      if (pbad) { toast(T('stBadLv')); return null; }
      ns.pex = pfo.ex.checked; ns.ps = +pfo.ps.value;
    }
    if (gbo) {
      var gbad = false, gnum = function (R) { var v = parseFloat(String(R.v.value).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace('٫', '.')); if (!isFinite(v) || v < -10 || v > 10) { if (R.on.checked) gbad = true; v = 0; } return { v: v, on: R.on.checked, c: R.c }; };
      ns.gp = gbo.gp.map(gnum); ns.gt = gbo.gt.map(gnum); if (gbad) { toast(T('stBadLv')); return null; }
      ns.gll = gbo.ll.checked; ns.glr = gbo.lr.checked; ns.glt = gbo.lt.checked; ns.glb = gbo.lb.checked; ns.f2 = gbo.f2.checked; ns.fo2 = Math.max(0, Math.min(1, +gbo.fo2.value / 100));
      ns.gan = gbo.an.checked; ns.gac = gbo.ac; ns.rv = gbo.rv.checked;
    }
    if (fbo) {
      var fbad = false; ns.fl = fbo.rows.map(function (R) { var v = parseFloat(String(R.v.value).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace('٫', '.')); if (!isFinite(v) || v < -10 || v > 100) { if (R.on.checked) fbad = true; v = 0; } return { v: v, on: R.on.checked, c: R.c }; });
      if (fbad) { toast(T('stBadLv')); return null; }
      ns.lv = ns.fl.filter(function (L) { return L.on; }).map(function (L) { return L.v; }); ns.tl = fbo.tl.checked; ns.lw = fbo.lw; ns.ld = fbo.ld;
      ns.rv = fbo.rv.checked; ns.lg = (k === 'fib' || k === 'fibext') && fbo.lg.checked; if (fbo.fcl) ns.fcl = fbo.fcl.checked; ns.pr = fbo.pr.checked; ns.lvs = fbo.lvs.checked; ns.lm = fbo.lm.value; ns.lh = fbo.lh.value; ns.lvv = fbo.lv2.value; ns.fs = +fbo.fs.value || 12;
    }
    if (mlC) { ns.ml = mlC.checked; ns.mc = mlV.c; ns.mw = mlV.w; ns.md = mlV.d; }
    if (lvIn) { var lv = lvIn.value.split(/[,\s،]+/).filter(Boolean).map(Number); if (!lv.length || lv.length > 24 || lv.some(function (v) { return !isFinite(v) || v < -10 || v > 100; })) { toast(T('stBadLv')); return null; } ns.lv = lv; }
    if (dv) ns.dv = Math.max(0.5, Math.min(5, +dv.value || 2)); if (rows) ns.rows = Math.max(6, Math.min(80, Math.round(+rows.value || 24)));
    if (bmS) { ns.bm = bmS.value; ns.mir = mirC.checked; ns.flip = flipC.checked; }
    if (poo) ns.po = poo.get();
    if (fco) ns.fcs = fco.get();
    if (gho) ns.gfo = gho.get();
    if (avo) ns.avw = avo.get(); if (vpo) vpo.get(ns);
    if (secBg) { ns.fx2 = secBg.c; ns.fxa = secBg.a; }
    if (gfo) { ns.gfl = gfo.rows.map(function (R) { return { on: R.on.checked, c: R.c, w: R.w, d: R.d }; }); ns.gfb = gfo.lb.checked; }
    if (gqo) {
      ['gql', 'gqf', 'gqa'].forEach(function (z) { ns[z] = gqo[z].map(function (R) { return { on: R.on.checked, c: R.c, w: R.w, d: R.d }; }); });
      ns.rv = gqo.rv.checked; delete ns.rev; if (s.pps > 0) ns.pps = s.pps;
      if (gqo.pb) { var gpv = +gqo.pb.value; if (gpv > 0 && Math.abs(gpv - gqo.r0) > 1e-12 * Math.max(1, gpv)) ns.pbr = gpv; ns.rr = gqo.rr.checked; ns.fs = +gqo.fs.value || 12; ns.bo = gqo.bo.getAttribute('aria-pressed') === 'true'; ns.ti = gqo.it.getAttribute('aria-pressed') === 'true'; }
    }
    if (tx) ns.x = String(tx.value).slice(0, rto ? 500 : 120); if (k === 'emoji' && !P.emoOk(ns.x)) ns.x = '⭐'; if (fs) ns.fs = Math.max(8, Math.min(48, +fs.value || 14)); if (tcol) ns.tc = tcol.value;
    if (k !== 'channel') ns.ca = caV < 1 ? Math.max(0, caV) : 1;
    if (ewDg) { ns.dg = +ewDg.value; ns.sw = ewSw.checked; }
    if (rto) {
      ns.bo = boB.classList.contains('on'); ns.ti = itB.classList.contains('on'); ns.bgo = rto.bgo.checked; ns.bgc = rto.bgc; ns.bga = rto.bga; ns.bdo = rto.bdo.checked; ns.bdc = rto.bdc; ns.wr = !!(rto.wr && rto.wr.checked);
      /* a signpost's pole, a comment's tail and a callout's line take the plate's colour; text's colour is its own */
      if (k === 'signpost' || k === 'comment' || k === 'callout') ns.c = rto.bgc; if (k === 'text' || k === 'atext') ns.c = tcol.value;
    }
    if ((PATK[k] || SHTX[k]) && boB) { ns.bo = boB.classList.contains('on'); ns.ti = itB.classList.contains('on'); }
    if ((k === 'channel' || k === 'rect' || k === 'flat' || k === 'disjoint') && boB) { ns.bo = boB.classList.contains('on'); ns.ti = itB.classList.contains('on'); ns.tv = tvS.value; ns.th = thS.value; }
    if (mso) { mso.get(ns); if (boB) { ns.bo = boB.classList.contains('on'); ns.ti = itB.classList.contains('on'); } }
    if (k === 'curve' || k === 'dcurve' || k === 'flat' || k === 'disjoint') { ns.le = leV; ns.re = reV; }
    if (pvo) { ns.pv = pvo.on.checked; ns.pvc = pvo.c; ns.pvf = +pvo.fs.value || 12; ns.pvb = pvo.bo.classList.contains('on'); ns.pvi = pvo.it.classList.contains('on'); }
    if (ccwC) ns.ccw = ccwC.checked;
    if (LXK[k]) { ns.le = leV; ns.re = reV; ns.mp = mpC.checked; ns.pl = plC.checked; ns.sts = stsV.slice(); ns.sp = spS.value; ns.sa = saC.checked; if (boB) { ns.bo = boB.classList.contains('on'); ns.ti = itB.classList.contains('on'); ns.tv = tvS.value; ns.th = thS.value; } }
    return ns;
    }
    /* the visitor's own saved settings for this tool: pick one to fill the form, save the form under a name,
       delete one, or mark one as the style new drawings of this tool are born with. */
    function applyStyle(o) {
      if (!o) return;
      if (o.c && /^#[0-9a-f]{6}$/i.test(o.c)) col.value = o.c;
      if (o.w) wd.value = o.w; if (o.d != null) dsh.value = o.d;
      if (fl && o.f !== undefined) fl.checked = o.f !== false;
      if (fo && o.fo != null) fo.value = Math.round(o.fo * 100);
      if (exl && o.l !== undefined) exl.checked = !!o.l; if (exr && o.r !== undefined) exr.checked = !!o.r;
      if (exS && o.l !== undefined) exS.value = o.l && o.r ? 2 : o.r ? 1 : o.l ? 3 : 0;
      if (fbo) fbo.set(o);
      if (gbo) gbo.set(o);
      if (gqo) gqo.set(o);
      if (gfo) gfo.set(o);
      if (poo && o.po) poo.set(o.po);
      if (fco && o.fcs) fco.set(o.fcs);
      if (secBg) { if (o.fx2) secBg.c = o.fx2; if (o.fxa != null) secBg.a = o.fxa; repaint.forEach(function (f) { f(); }); }
      if (pfo) pfo.set(o);
      if (mlC && o.ml !== undefined) { mlC.checked = !!o.ml; if (o.mc) mlV.c = o.mc; if (o.mw) mlV.w = o.mw; if (o.md != null) mlV.d = o.md; }
      if (lvIn && o.lv && o.lv.length) lvIn.value = o.lv.join(', ');
      if (dv && o.dv != null) dv.value = o.dv; if (rows && o.rows != null) rows.value = o.rows;
      if (fs && o.fs != null) fs.value = o.fs; if (tcol && o.tc) tcol.value = o.tc; if (rto) rto.set(o);
      if (k === 'emoji' && tx && o.x) tx.value = o.x;
    }
    var pr = preOf(k), nrow = $('.pm-dname', f), pname = $('input', nrow), nbs = $$('button', nrow), tplB = $('.pm-dtpl', f);
    $('span', tplB).textContent = T('tplBtn'); pname.placeholder = T('stPreName'); nbs[0].textContent = T('ok'); nbs[1].textContent = T('cancel');
    function useStyle(o) { applyStyle(o); repaint.forEach(function (fn) { fn(); }); if (typeof paintLb === 'function') paintLb(); }
    /* a template or the tool's defaults reach every part of the window: it opens again on the same tab with that style;
       the drawing changes only on OK, as in TradingView */
    function reopen(sty) {
      var on = $('.pm-dtab.on', tb), ti2 = on ? $$('.pm-dtab', tb).indexOf(on) : 0, keep = {};
      ['x', 'tb', 'hv', 'vr'].forEach(function (z) { if (s[z] !== undefined) keep[z] = s[z]; }); if (nmV.trim()) keep.nm = nmV.trim();
      closeMenu(); closeModal(); drawSettings(cell, { id: dd.id, k: k, pts: dd.pts, s: Object.assign({}, sty, keep) }, tabs[ti2] && tabs[ti2][0]);
    }
    function factory() { var o = P.Drawer.prototype.style.call({ o: {} }, k); o.x = undefined; return o; }
    function naming(on) { nrow.hidden = !on; if (on) { pname.value = ''; pname.focus(); } }
    function storePre() {
      var ns = collect(); if (!ns) return;
      var nm = pname.value.slice(0, 40).trim(); if (!nm) { pname.focus(); return; }
      var st2 = preStyle(k, ns), at = -1;
      pr.list.forEach(function (it, i) { if (it.n === nm) at = i; });
      if (at >= 0) pr.list[at] = { n: nm, s: st2 }; else pr.list.push({ n: nm, s: st2 });
      preSave(); naming(false); toast(T('stPreSaved'), 'ok');
    }
    nbs[0].onclick = storePre; nbs[1].onclick = function () { naming(false); };
    pname.onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); storePre(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); naming(false); }
    };
    /* TradingView's Template menu: Save as…, Apply defaults, then the saved templates (each with its own remove);
       ours adds «Use for new drawings of this tool» */
    tplB.onclick = function (e) {
      e.stopPropagation();
      var items = [{ label: T('tplSaveAs'), act: function () { naming(true); } }, { label: T('tplDefaults'), act: function () { reopen(factory()); } },
        { label: T('stPreDef'), pre: h('<span class="pm-mck' + (pr.def ? ' on' : '') + '"></span>'), act: function () { var ns = collect(); if (!ns) return; pr.def = pr.def ? null : preStyle(k, ns); preSave(); } }];
      if (pr.list.length) items.push({ sep: 1 });
      pr.list.forEach(function (it) {
        var b2 = h('<button type="button" role="menuitem" class="pm-mi pm-tplit"><span></span><i class="pm-tplx" role="button"></i></button>');
        $('span', b2).textContent = it.n; $('.pm-tplx', b2).innerHTML = ic('x'); $('.pm-tplx', b2).title = T('stPreDel');
        b2.onclick = function (ev) {
          if (ev.target.closest('.pm-tplx')) { ev.stopPropagation(); var i = pr.list.indexOf(it); if (i >= 0) { pr.list.splice(i, 1); preSave(); } b2.parentNode.removeChild(b2); return; }
          reopen(Object.assign({}, collect() || s, JSON.parse(JSON.stringify(it.s))));
        };
        items.push({ html: b2 });
      });
      var mm = menu(tplB, items, { cls: 'pm-tvm pm-tplm' }); if (mm) mm.style.minWidth = Math.max(200, tplB.offsetWidth) + 'px';
    };
    pane.appendChild(panes[tabs[0][0]]);
    $('[data-x]', f).onclick = closeModal;
    f.onsubmit = function (e) {
      e.preventDefault();
      var ns = collect(); if (!ns) return;
      var bad = false, npts = null;
      var hv = TFCATS.filter(function (c) { return !vis[c[0]].checked; }).map(function (c) { return c[0]; }); if (hv.length) ns.hv = hv;
      var vrO = {}; TFCATS.forEach(function (c) { var z = visR[c[0]], a = Math.max(1, Math.min(z[1], Math.round(+z[0][0].value) || 1)), b = Math.max(a, Math.min(z[1], Math.round(+z[0][1].value) || z[1])); if (a !== 1 || b !== z[1]) vrO[c[0]] = [a, b]; }); if (Object.keys(vrO).length) ns.vr = vrO;
      npts = dd.pts.map(function (p, i) {
        if (!cin[i]) return p;
        var pr = cin[i][0].disabled ? p.p : parseFloat(String(cin[i][0].value).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[,٬]/g, ''));
        var bi = Math.round(+cin[i][1].value);
        if (!isFinite(pr) || String(cin[i][1].value).trim() === '' || !isFinite(bi)) { bad = true; return p; }
        var tt = bi === cin[i].b0 ? p.t : timeOf(bi); if (!isFinite(tt)) { bad = true; return p; }     /* an unchanged bar keeps its exact time */
        return { t: Math.round(tt), p: p.p == null ? null : pr };
      });
      if (coffIn && npts.length === 3) { var cv = parseFloat(String(coffIn.value).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[,٬]/g, '')); if (!isFinite(cv)) bad = true; else npts[2] = { t: npts[0].t, p: npts[0].p + cv }; }
      if (poo) { var pz = poo.prices(); if (!pz) bad = true; else npts = npts.map(function (p, i) { return i < 3 ? { t: p.t, p: pz[i] } : p; }); }
      if (bad) { toast(T('stBadPt')); return; }
      closeModal();
      mutate(sym, function (L) { L.forEach(function (x) { if (x.id === dd.id) { var keepS = x.s || {}; x.s = Object.assign({}, keepS, ns); if (nmV.trim()) x.s.nm = nmV.trim().slice(0, 60); else delete x.s.nm; if (!hv.length) delete x.s.hv; if (!ns.vr) delete x.s.vr; x.pts = npts; lastStyle = { c: x.s.c, w: x.s.w, d: x.s.d }; preLast(x.k, x.s); } }); });
      var nd = cell.drawer.find(dd.id); if (nd) { cell.drawer.select(nd.id); selBar(cell, nd); }
    };
    modal(s.nm || T('t_' + k), f, { nofocus: true });
    if (openModal) openModal.classList.add('pm-nodim');   /* owner 2026-12-18: the chart stays clear behind a settings window, as in TradingView */
    var mbx = openModal && $('.pm-mbox', openModal); if (mbx) mbx.classList.add('pm-tvdlg');
    /* TradingView's pencil beside the title: renames this drawing (Enter keeps it, Esc goes back, empty brings the tool's name back) */
    if (mbx) (function () {
      var hb = $('.pm-mhead b', mbx), pen = h('<button type="button" class="pm-ib pm-mren"><svg viewBox="0 0 18 18" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M3 15l.8-3.2L12 3.6l2.4 2.4-8.2 8.2L3 15zM10.6 5l2.4 2.4"/></svg></button>');
      pen.title = T('stRename'); pen.setAttribute('aria-label', T('stRename')); hb.after(pen);
      pen.onclick = function (e) {
        e.preventDefault(); var inp = h('<input class="pm-in pm-mrenin" maxlength="60">'); inp.value = nmV || T('t_' + k); hb.replaceWith(inp); pen.style.display = 'none'; inp.focus(); inp.select();
        var fin = false, done = function (keep) { if (fin) return; fin = true; if (keep) nmV = inp.value.trim() === T('t_' + k) ? '' : inp.value.trim(); hb.textContent = nmV || T('t_' + k); inp.replaceWith(hb); pen.style.display = ''; };
        inp.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); done(true); } else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); done(false); } };
        inp.onblur = function () { done(true); };
      };
    })();
    if (openTab) { var ti = tabs.map(function (t) { return t[0]; }).indexOf(openTab); if (ti >= 0) { var tbs = $$('.pm-dtab', tb); if (tbs[ti]) tbs[ti].click(); } }
  }
  on('drawsel', function (cell, dd) { selBar(cell, dd); });
  /* the small bar over a selected drawing, as TradingView's (owner 2026-12-15 23:07): grip, line colour, background colour,
     text colour, thickness, line style, settings, alert, lock, delete, and «more» with visual order, intervals, clone, copy, hide */
  var COLORS = ['#f7931a', '#facc15', '#34d399', '#38bdf8', '#a78bfa', '#f472b6', '#ff5a4d', '#e5e7eb'];
  var TVPAL = [
    ['#ffffff', '#dbdbdb', '#b8b8b8', '#9c9c9c', '#808080', '#636363', '#4a4a4a', '#2e2e2e', '#0f0f0f', '#000000'],
    ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63'],
    ['#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0'],
    ['#faa1a4', '#ffcc80', '#fff59d', '#a5d6a7', '#70ccbd', '#80deea', '#90bff9', '#b39ddb', '#ce93d8', '#f48fb1'],
    ['#f77c80', '#ffb74d', '#fff176', '#81c784', '#42bda8', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292'],
    ['#f7525f', '#ffa726', '#ffee58', '#66bb6a', '#22ab94', '#26c6da', '#3179f5', '#7e57c2', '#ab47bc', '#ec407a'],
    ['#b22833', '#f57c00', '#fbc02d', '#388e3c', '#056656', '#0097a7', '#1848cc', '#512da8', '#7b1fa2', '#c2185b'],
    ['#801922', '#e65100', '#f57f17', '#1b5e20', '#00332a', '#006064', '#0c3299', '#311b92', '#4a148c', '#880e4f']
  ];
  /* our own look-alike icons, drawn on TradingView's 28-pixel grid */
  var SBIC = {
    pen: '<path d="M4.5 13.5 12 6l2 2-7.5 7.5H4.5z"/><path d="m10.5 7.5 2 2"/>',
    fillc: '<path d="M3.5 9 8.5 4l5 5-5 5z"/><path d="M6 2.5 8.5 4"/><path d="M14.5 10.5s1.3 1.6 1.3 2.4a1.3 1.3 0 0 1-2.6 0c0-.8 1.3-2.4 1.3-2.4z" fill="currentColor" stroke="none"/>',
    textc: '<path d="M4 4.5h10M9 4.5v10.5"/>',
    dots: '<circle cx="8" cy="14" r="1.5" fill="currentColor" stroke="none"/><circle cx="14" cy="14" r="1.5" fill="currentColor" stroke="none"/><circle cx="20" cy="14" r="1.5" fill="currentColor" stroke="none"/>',
    sty0: '<path d="M5 14h18" stroke-width="2"/>', sty1: '<path d="M5 14h4M12 14h4M19 14h4" stroke-width="2"/>', sty2: '<path d="M5 14h1M9 14h1M13 14h1M17 14h1M21 14h1" stroke-width="2"/>',
    gear: '<path d="M14 10.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/><path d="M12.3 5.5h3.4l.5 2.3 1.6.9 2.2-.8 1.7 2.9-1.8 1.6v1.8l1.8 1.6-1.7 2.9-2.2-.8-1.6.9-.5 2.3h-3.4l-.5-2.3-1.6-.9-2.2.8-1.7-2.9 1.8-1.6v-1.8L6.3 10.8 8 7.9l2.2.8 1.6-.9z"/>',
    bell: '<path d="M9.5 18.5v-6a4.5 4.5 0 0 1 9 0v6l1.5 1.5H8z"/><path d="M12.5 22.5h3"/>',
    lock: '<rect x="8.5" y="13" width="11" height="9" rx="1.5"/><path d="M10.5 13v-3a3.5 3.5 0 0 1 7 0v3"/>',
    unlock: '<rect x="8.5" y="13" width="11" height="9" rx="1.5"/><path d="M10.5 13v-3a3.5 3.5 0 0 1 6.8-1.2"/>',
    trash: '<path d="M7.5 9h13M11.5 9V6.5h5V9M9.5 9l.8 13h7.4l.8-13M12.5 12.5v6M15.5 12.5v6"/>'
  };
  function sbi(n, small) { return '<svg class="pm-ic' + (small ? ' pm-sbs' : '') + '" viewBox="0 0 ' + (small ? 18 : 28) + ' ' + (small ? 18 : 28) + '" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + SBIC[n] + '</svg>'; }
  var LINEK = { fib: 1, fibext: 1, trend: 1, ray: 1, ext: 1, hline: 1, hray: 1, vline: 1, arrow: 1, info: 1, angle: 1, cross: 1, path: 1, poly: 1, curve: 1, dcurve: 1, arc: 1, channel: 1, regress: 1, flat: 1, disjoint: 1, pitch: 1, schiff: 1, mschiff: 1, inside: 1 };
  /* TradingView's colour picker: its palette, a custom colour and the opacity; the settings window adds thickness and line style */
  function colorPop(anchor, cur, alpha, pick, extra) {
    var box = h('<div class="pm-cpk"></div>'), cur0 = String(cur || '').toLowerCase(), rg = null, inp = null, sw = [];
    function hl(c) { sw.forEach(function (b) { b.classList.toggle('on', b._c === c); }); if (rg) rg.style.setProperty('--cpc', c); }
    TVPAL.forEach(function (row, ri) {
      var r = h('<div class="pm-cpr' + (ri === 1 ? ' gap' : '') + '"></div>');
      row.forEach(function (c) { var b = h('<button type="button" class="pm-cps" aria-label="' + c + '"></button>'); b._c = c; b.style.background = c; sw.push(b); b.onclick = function (e) { e.stopPropagation(); cur0 = c; hl(c); pick(c, null); if (alpha == null && !extra) closeMenu(); }; r.appendChild(b); });
      box.appendChild(r);
    });
    box.appendChild(h('<div class="pm-cpsep"></div>'));
    var cu = h('<label class="pm-cpplus" title="+"><svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M9 3v12M3 9h12"/></svg><input type="color"></label>'), ci = $('input', cu); ci.value = /^#[0-9a-f]{6}$/i.test(cur || '') ? cur : '#f7931a';
    ci.oninput = function () { cur0 = ci.value; hl(cur0); pick(ci.value, null); }; ci.onclick = function (e) { e.stopPropagation(); };
    box.appendChild(cu);
    if (alpha != null) {
      var op = h('<div class="pm-cpop"><div class="pm-cpt"></div><div class="pm-cpor"><input type="range" min="0" max="100" step="1" class="pm-cprg"><label class="pm-cpin"><input type="text" inputmode="numeric" dir="ltr" maxlength="3"><span>%</span></label></div></div>');
      rg = $('input[type=range]', op); inp = $('.pm-cpin input', op);
      $('.pm-cpt', op).textContent = T('stOpacityS'); rg.value = inp.value = Math.round(alpha * 100);
      rg.oninput = function () { inp.value = rg.value; pick(null, +rg.value / 100); }; rg.onclick = function (e) { e.stopPropagation(); };
      inp.onchange = function () { var v = Math.max(0, Math.min(100, Math.round(+String(inp.value).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }) || 0))); inp.value = rg.value = v; pick(null, v / 100); };
      inp.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); inp.onchange(); } };
      box.appendChild(op);
    }
    if (extra) {
      /* thickness and line style as TradingView's segmented rows */
      var th = h('<div class="pm-cpop"><div class="pm-cpt"></div><div class="pm-cpseg"></div></div>'); $('.pm-cpt', th).textContent = T('stWidth');
      [1, 2, 3, 4].forEach(function (n) { var b = h('<button type="button" class="pm-cpsg"><i></i></button>'); $('i', b).style.height = n + 'px'; b.classList.toggle('on', extra.w === n); b.onclick = function (e) { e.stopPropagation(); $$('.pm-cpsg', th).forEach(function (x) { x.classList.toggle('on', x === b); }); extra.onW(n); }; $('.pm-cpseg', th).appendChild(b); });
      box.appendChild(th);
      if (extra.onD) {
        var ls = h('<div class="pm-cpop"><div class="pm-cpt"></div><div class="pm-cpseg"></div></div>'); $('.pm-cpt', ls).textContent = T('stLine');
        [0, 1, 2].forEach(function (n) { var b = h('<button type="button" class="pm-cpsg pm-cpsd">' + sbi('sty' + n) + '</button>'); b.classList.toggle('on', (extra.d || 0) === n); b.onclick = function (e) { e.stopPropagation(); $$('.pm-cpsg', ls).forEach(function (x) { x.classList.toggle('on', x === b); }); extra.onD(n); }; $('.pm-cpseg', ls).appendChild(b); });
        box.appendChild(ls);
      }
    }
    hl(cur0);
    box.onclick = function (e) { e.stopPropagation(); };
    menu(anchor, [{ html: box }], { cls: 'pm-cpm' });
  }
  /* a drawing copied with Ctrl+C, pasted with Ctrl+V on the chart that has the cursor */
  var dClip = null;
  function copyDrawing(dd) { dClip = JSON.parse(JSON.stringify(dd)); toast(T('copied')); }
  function pasteDrawing(cell) {
    if (!dClip) return false;
    if (dClip.ind) { var ni = cloneInds([dClip.ind])[0]; cell.cfg.inds.push(ni); cell.indsChanged(); return true; }   /* an indicator copied from its legend row */
    var nd = JSON.parse(JSON.stringify(dClip)); nd.id = P.uid(); delete nd.lk; delete nd.hd;
    var sec = cell.tfSec() * 5; nd.pts.forEach(function (p) { p.t += sec; }); dClip.pts.forEach(function (p) { p.t += sec; });
    mutate(cell.cfg.sym, function (L) { L.push(nd); }); cell.drawer.select(nd.id); return true;
  }
  function tfCat(cell) { var tf = P.parseTF(cell.cfg.tf), sec = (tf && tf.sec) || 3600; return sec < 60 ? 0 : sec < 3600 ? 1 : sec < 86400 ? 2 : sec < 604800 ? 3 : sec < 2592000 ? 4 : 5; }
  function selBar(cell, dd) {
    $$('.pm-selbar').forEach(function (x) { x.parentNode.removeChild(x); });
    if (!dd) return;
    var sym = cell.cfg.sym, bar = h('<div class="pm-selbar" role="toolbar"></div>'), s0 = dd.s || {}, k = dd.k, col0 = s0.c || '#f7931a';
    function upd(f, keep) { mutate(sym, function (L) { L.forEach(function (x) { if (x.id === dd.id) { x.s = x.s || {}; f(x); lastStyle = { c: x.s.c, w: x.s.w, d: x.s.d }; preLast(x.k, x.s); } }); }); var nd = cell.drawer.find(dd.id); if (nd && !keep) selBar(cell, nd); else if (nd) { dd = nd; s0 = nd.s || {}; } }
    function btn(icon, title, cls, under) { var b = h('<button type="button" class="pm-ib pm-sbb' + (cls ? ' ' + cls : '') + '" title="' + esc(title) + '" aria-label="' + esc(title) + '">' + icon + (under ? '<i class="pm-sbu"><i></i></i>' : '') + '</button>'); if (under) $('.pm-sbu i', b).style.background = under; bar.appendChild(b); return b; }
    var grip = h('<span class="pm-sbgrip" aria-hidden="true"><svg viewBox="0 0 8 12" width="8" height="12" fill="currentColor"><circle cx="1.5" cy="1.5" r="1.5"/><circle cx="6.5" cy="1.5" r="1.5"/><circle cx="1.5" cy="6" r="1.5"/><circle cx="6.5" cy="6" r="1.5"/><circle cx="1.5" cy="10.5" r="1.5"/><circle cx="6.5" cy="10.5" r="1.5"/></svg></span>');
    bar.appendChild(grip);
    /* the grip moves the bar, as on TradingView */
    grip.onpointerdown = function (e) {
      e.preventDefault(); var R = cell.el.getBoundingClientRect(), B = bar.getBoundingClientRect(), ox = e.clientX - B.left, oy = e.clientY - B.top;
      function mv(ev) { var x = Math.max(0, Math.min(R.width - B.width, ev.clientX - R.left - ox)), y = Math.max(0, Math.min(R.height - B.height, ev.clientY - R.top - oy)); bar.style.left = x + 'px'; bar.style.top = y + 'px'; bar.style.transform = 'none'; selBar.pos = { x: x, y: y }; }
      function up() { d.removeEventListener('pointermove', mv); d.removeEventListener('pointerup', up); }
      d.addEventListener('pointermove', mv); d.addEventListener('pointerup', up);
    };
    var ca0 = s0.ca != null ? s0.ca : 1;
    var pc = btn(sbi('pen', 1), T('stColor'), 'pm-sbc', col0); if (ca0 < 1) $('.pm-sbu i', pc).style.opacity = ca0;
    pc.onclick = function (e) { e.stopPropagation(); colorPop(pc, col0, ca0, function (c, a) { upd(function (x) { if (c) x.s.c = c; if (a != null) { if (a >= 1) delete x.s.ca; else x.s.ca = a; } }, true); var u = $('.pm-sbu i', pc); if (c) { u.style.background = c; col0 = c; } if (a != null) { u.style.opacity = a; ca0 = a; } }); };
    if (FILLK[k]) { var fc0 = s0.fc || col0, fa0 = s0.fo != null ? s0.fo : (k === 'channel' ? 0.2 : 0.1), fb = btn(sbi('fillc', 1), T('stFill'), 'pm-sbc', s0.f === false || ((k === 'curve' || k === 'dcurve') && s0.f !== true) ? 'transparent' : fc0); $('.pm-sbu i', fb).style.opacity = Math.max(0.25, fa0);
      fb.onclick = function (e) { e.stopPropagation(); colorPop(fb, fc0, fa0, function (c, a) { upd(function (x) { if (c) { x.s.fc = c; x.s.f = true; } if (a != null) { x.s.fo = Math.max(0, Math.min(1, a)); x.s.f = true; } }, true); var u = $('.pm-sbu i', fb); if (c) { u.style.background = c; fc0 = c; } if (a != null) fa0 = a; }); }; }
    if (P.TEXTY[k] && k !== 'emoji') { var tc0 = s0.tc || col0, tcb = btn(sbi('textc', 1), T('stTextC'), 'pm-sbc', tc0); tcb.onclick = function (e) { e.stopPropagation(); colorPop(tcb, tc0, null, function (c) { if (c) upd(function (x) { x.s.tc = c; }); }); }; }
    var w0 = s0.w || 1, wb = btn('<span class="pm-sbwl"><i></i></span><span class="pm-sbwt" dir="ltr">' + w0 + 'px</span>', T('stWidth'), 'pm-sbwb'); $('.pm-sbwl i', wb).style.height = Math.min(4, w0) + 'px';
    wb.onclick = function (e) { e.stopPropagation(); menu(wb, [1, 2, 3, 4].map(function (n) { var ln = h('<span class="pm-mwl"><i></i></span>'); $('i', ln).style.height = n + 'px'; return { label: n + 'px', pre: ln, on: w0 === n, act: function () { upd(function (x) { x.s.w = n; }); } }; }), { cls: 'pm-tvm' }); };
    if (LINEK[k]) { var d0 = s0.d || 0, sb = btn(sbi('sty' + d0), T('stLine')); sb.onclick = function (e) { e.stopPropagation(); menu(sb, [['lnLine', 0], ['lnDashed', 1], ['lnDotted', 2]].map(function (z) { return { label: T(z[0]), pre: h('<span class="pm-mwl">' + sbi('sty' + z[1]) + '</span>'), on: d0 === z[1], act: function () { upd(function (x) { x.s.d = z[1]; }); } }; }), { cls: 'pm-tvm' }); }; }
    var gs = btn(sbi('gear'), T('settings'), 'pm-gsb'); gs.onclick = function () { drawSettings(cell, cell.drawer.find(dd.id) || dd); };
    if (['hline', 'hray', 'trend', 'ray', 'ext', 'channel'].indexOf(k) >= 0 && P.alertDialog) { var al = btn(sbi('bell'), T('alertHere')); al.onclick = function () { P.alertDialog(cell, { draw: cell.drawer.find(dd.id) || dd }); }; }
    var lk = btn(sbi(dd.lk ? 'lock' : 'unlock'), T(dd.lk ? 'unlock' : 'lock'), dd.lk ? 'on' : ''); lk.onclick = function () { upd(function (x) { x.lk = !x.lk; }); };
    var del = btn(sbi('trash'), T('remove'), 'pm-del'); del.onclick = function () { removeDrawing(cell, dd.id); };
    var mo = btn(sbi('dots'), T('more')); mo.onclick = function (e) {
      e.stopPropagation();
      function order(dir) { mutate(sym, function (L) { var i = L.findIndex(function (x) { return x.id === dd.id; }); if (i < 0) return; var it2 = L.splice(i, 1)[0]; if (dir === 'top') L.push(it2); else if (dir === 'bottom') L.unshift(it2); else L.splice(Math.max(0, Math.min(L.length, i + (dir === 'up' ? 1 : -1))), 0, it2); }); }
      function vis(mode) { var c = tfCat(cell), cats = TFCATS.map(function (x) { return x[0]; }); upd(function (x) { var hv = cats.filter(function (z, i) { return mode === 'above' ? i < c : mode === 'below' ? i > c : mode === 'only' ? i !== c : false; }); if (hv.length) x.s.hv = hv; else delete x.s.hv; }, true); }
      menu(mo, [
        { label: T('vOrder'), sub: [
          { label: T('toFront'), act: function () { order('top'); } }, { label: T('toBack'), act: function () { order('bottom'); } },
          { label: T('fwdOne'), act: function () { order('up'); } }, { label: T('bwdOne'), act: function () { order('down'); } }] },
        { label: T('visIntervals'), sub: [
          { label: T('viAbove'), act: function () { vis('above'); } }, { label: T('viBelow'), act: function () { vis('below'); } },
          { label: T('viOnly'), act: function () { vis('only'); } }, { label: T('viAll'), act: function () { vis('all'); } }] },
        { sep: 1 },
        { label: T('cloneD'), hint: 'Ctrl + Drag', act: function () { cloneDrawing(cell, cell.drawer.find(dd.id) || dd); } },
        { label: T('copy'), hint: 'Ctrl + C', act: function () { copyDrawing(cell.drawer.find(dd.id) || dd); } },
        { sep: 1 },
        { label: T('hideDrawing'), act: function () { upd(function (x) { x.hd = true; }, true); cell.drawer.select(null); } }
      ], { cls: 'pm-tvm' });
    };
    cell.el.appendChild(bar);
    if (selBar.pos) { var CR = cell.el.getBoundingClientRect(), BW = bar.offsetWidth, BH = bar.offsetHeight; bar.style.left = Math.max(0, Math.min(CR.width - BW, selBar.pos.x)) + 'px'; bar.style.top = Math.max(0, Math.min(CR.height - BH, selBar.pos.y)) + 'px'; bar.style.transform = 'none'; }
  }
  function removeDrawing(cell, id) { var sym = cell.cfg.sym; mutate(sym, function (L) { var k = L.findIndex(function (x) { return x.id === id; }); if (k >= 0) L.splice(k, 1); }); cell.drawer.select(null); }

  /* ---- side panel host (the panels themselves are in panels.js) */
  var PANELS = {};
  function buildSide() {
    var tabs = $('.pm-stabs', root);
    tabs.innerHTML = [['watch', 'star', 'watchlist'], ['alerts', 'bell', 'alerts'], ['cal', 'cal', 'ecoCal'], ['obj', 'layers', 'objTreeDw']].concat(P.pedit ? [['pine', 'code', 'scriptEd']] : [], [['help', 'help', 'helpTab']]).map(function (t) {
      return '<button type="button" role="tab" class="pm-stab" data-p="' + t[0] + '" title="' + esc(T(t[2])) + '">' + ic(t[1]) + '<span>' + esc(T(t[2])) + '</span></button>';
    }).join('') + '<button type="button" class="pm-ib pm-sclose" title="' + esc(T('close')) + '" aria-label="' + esc(T('close')) + '">' + ic('x') + '</button>' +
      '<button type="button" class="pm-ib pm-sfold" title="' + esc(T('close')) + '" aria-label="' + esc(T('close')) + '">' + ic('fold') + '</button>';
    $$('.pm-stab', tabs).forEach(function (b) { b.onclick = function () { var p = b.getAttribute('data-p'); setSide(st.side === p ? null : p); }; });   /* a click on the open tab folds the panel away */
    $('.pm-sclose', tabs).onclick = function () { setSide(null); };
    $('.pm-sfold', tabs).onclick = function () { setSide(null); };
    setSide(st.side, true);
  }
  function setSide(p, quiet) {
    st.side = p; root.classList.toggle('pm-noside', !p); root.classList.toggle('pm-sidepine', p === 'pine');
    $$('.pm-stab', root).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-p') === p); b.setAttribute('aria-selected', b.getAttribute('data-p') === p ? 'true' : 'false'); });
    var box = $('.pm-spanel', root); box.innerHTML = ''; box.dir = RTL() ? 'rtl' : 'ltr';
    if (p && PANELS[p]) { var inner = h('<div class="pm-sin"></div>'); box.appendChild(inner); try { PANELS[p](inner); } catch (e) { if (window.console) console.error(e); } }
    if (!quiet) save();
    setTimeout(fit, 0);
  }

  /* ---- keyboard */
  d.addEventListener('keydown', function (e) {
    if (root && openModal && e.key === 'Escape') { e.preventDefault(); closeModal(); return; }   /* as on TradingView, Esc closes a dialog also while its text box has the cursor */
    if (!root || e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    var a = active(); if (!a) return;
    if (e.key === 'Escape') { if (openModal) closeModal(); else if (openMenu) closeMenu(); else if (openFly) closeFly(); else if (a.drawer.busy()) a.drawer.cancel(); else if (openFly) closeFly(); else if (curTool || eraserOn) setTool(null); else a.drawer.select(null); return; }
    if (P.keys && P.keys.rec) return;                                 /* the shortcuts page is waiting for a new key */
    if (!P.keys && (e.key === 'Delete' || e.key === 'Backspace') && a.drawer.sel) { e.preventDefault(); removeDrawing(a, a.drawer.sel); return; }
    /* Alt+Shift+← (Option+Shift+← on a Mac): back to the live candle, as in TradingView, on every chart of the layout */
    if (!P.keys && e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowLeft' || e.code === 'ArrowLeft') && !openModal) {
      e.preventDefault(); cells.forEach(function (c) { try { if (c.chart) c.chart.timeScale().scrollToRealTime(); } catch (er) { } }); return;
    }
    if (/^Arrow(Left|Right|Up|Down)$/.test(e.key) && a.drawer.sel && !e.ctrlKey && !e.metaKey && !e.altKey && !openModal && a.drawer.nudge && a.drawer.nudge(e.key, e.shiftKey)) { e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && !openModal && (e.code === 'KeyC' || e.key.toLowerCase() === 'c') && a.drawer.sel && !(window.getSelection && String(window.getSelection()))) { var sd = a.drawer.find(a.drawer.sel); if (sd) { e.preventDefault(); copyDrawing(sd); return; } }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && !openModal && (e.code === 'KeyV' || e.key.toLowerCase() === 'v') && dClip) { if (pasteDrawing(a)) { e.preventDefault(); return; } }
    var kact = P.keys ? P.keys.match(e) : null;
    if (kact) { if ((!openModal || kact === 'undo' || kact === 'redo') && runKey(kact, a)) { e.preventDefault(); return; } }
    else if (!P.keys) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!openModal) palette(); return; }
      if (e.altKey && !e.ctrlKey) { var map = e.shiftKey ? { r: 'rect' } : { t: 'trend', h: 'hline', j: 'hray', v: 'vline', c: 'cross', f: 'fib' }, k = map[(/^Key([A-Z])$/.exec(e.code || '') || [0, e.key])[1].toLowerCase()]; if (k) { e.preventDefault(); setTool(k); return; } }
    }
    if (P.replayKey && P.replayKey(a, e)) return;
    /* a bare letter starts a symbol search; the key's place counts, so it also works with the Persian or Kurdish keyboard on */
    var lt = /^Key([A-Z])$/.exec(e.code || ''), ch = lt ? lt[1] : /^[a-zA-Z]$/.test(e.key) ? e.key.toUpperCase() : '';
    if (!e.ctrlKey && !e.metaKey && !e.altKey && ch && !openModal) { e.preventDefault(); symbolSearch(ch); }
  });

  /* ---- the SEO text under the workspace follows the language too */
  function pageText() { $$('.pm-head [data-lang], section.pm-about[data-lang]').forEach(function (e) { e.hidden = e.getAttribute('data-lang') !== LANG; }); }

  /* ================================================================ public surface for panels.js and replay.js */
  P.resetPage = resetPage;
  P.app = {
    T: T, LANG: function () { return LANG; }, RTL: RTL, loc: loc, esc: esc, h: h, $: $, $$: $$, ic: ic, toast: toast, modal: modal, closeModal: closeModal, ask: ask, confirm: confirmBox,
    menu: menu, closeMenu: closeMenu, wm: function (c) { setWatermark(c); }, paintTop: function () { paintTop(); }, on: on, emit: emit, st: function () { return st; }, save: save, cells: function () { return cells; }, active: active, setActive: setActive,
    applySym: applySym, symInfo: symInfo, fmtT: fmtT, fmtD: fmtD, tzLabel: tzLabel, panels: PANELS, setSide: setSide, DRAW: function () { return DRAW; }, mutate: mutate, removeDrawing: removeDrawing,
    plotName: function (x, key) { var D = I.DEF[x.id] || { plots: [] }; return D.tvb ? TL(TVPN[x.id + '.' + key] || TVPN[key] || key) : D.plots.length === 1 ? T('in_' + x.id) : key; },   /* for the alert dialog (Omid Dabbaghchi Mokri) */
    goDate: goDate, tzOffset: tzOffset, indName: indName, tfLabel: tfLabel, download: download, SYM_RE: SYM_RE, debounce: debounce, symbolSearch: function (q, cb) { symbolSearch(q, cb); },
    indDialog: function (m) { indDialog(m); }, applyScript: function (id) { return applyScript(id); }, dropScript: function (id) { dropScript(id); }, scriptsChanged: function () { scriptsChanged(); }, floatBox: function (m) { floatBox(m); }, indSettings: function (c, x) { indSettings(c, x); }, chartSettings: function (t) { chartSettings(t); }, look: function () { return st.look; },

    langDialog: function () { langDialog(); }, curDialog: function () { curDialog(); }, curLabel: function (c) { return curLabel(c); },
    undo: function () { doUndo(); }, redo: function () { doRedo(); }
  };

  function boot() {
    if (!$('#pro')) return;
    P.setSaver(st.saver == null ? P.saverAuto : st.saver);
    build(); buildGrid(); pageText(); readShare();
    if (legacyNew) save();                              /* drawings from the old single key move into the per-symbol keys */
    de.style.setProperty('--pm-bg', st.look.bg); root.classList.toggle('pm-light', isLight()); cells.forEach(setWatermark);
    /* /market/#lang and /market/#cur open the language or currency menu (the bot's «50 languages» button) */
    if (/^#(lang|cur)$/.test(location.hash)) { var mh = location.hash.slice(1); history.replaceState(null, '', location.pathname + location.search); setTimeout(mh === 'lang' ? langDialog : curDialog, 300); }
    /* /market/#chart=BTC&tf=4h: the chart a fired alert is about (the inbox in «فضای من», the alert e-mail). Omid Dabbaghchi Mokri */
    var cm = /^#chart=([A-Z0-9_]{1,24})(?:&tf=(\d{1,3}[mhdwM]))?$/.exec(location.hash);
    if (cm) {
      history.replaceState(null, '', location.pathname + location.search); var ctr = 0;
      (function cwait() {
        if (!active()) { if (ctr++ < 60) setTimeout(cwait, 300); return; }
        if (SYM_RE.test(cm[1]) && P.inst(cm[1]) && active().cfg.sym !== cm[1]) applySym(cm[1]); if (cm[2] && P.parseTF(cm[2]) && active().cfg.tf !== cm[2]) applyTF(cm[2]);
      })();
    }
    /* /market/#ours=<id> (the «live chart» button on /indicators/) puts one of Coin_Kurd's own indicators on the open chart,
       or shows it again when it is there but hidden; &s=BTC&tf=4h also picks the market and the timeframe. Nothing else on the
       chart changes (Omid Dabbaghchi Mokri) */
    var om = /^#ours=([a-z0-9][a-z0-9-]{1,40})(?:&s=([A-Z0-9_]{1,24}))?(?:&tf=(\d{1,3}[mhdwM]))?$/.exec(location.hash);
    if (om) {
      history.replaceState(null, '', location.pathname + location.search);
      var oid = 'our_' + om[1].replace(/[^a-z0-9]/g, ''), otr = 0, osw = false;
      (function owait() {
        /* the chart left open last time may have no candles just now: after 3 seconds the link's own market is opened
           without waiting for them (Omid Dabbaghchi Mokri) */
        if (!osw && I.DEF[oid] && active() && ((active().bars && active().bars.length) || otr >= 6)) {
          osw = true;
          if (om[2] && SYM_RE.test(om[2]) && active().cfg.sym !== om[2]) applySym(om[2]);
          if (om[3] && P.parseTF(om[3]) && active().cfg.tf !== om[3]) applyTF(om[3]);
        }
        if (!osw || !active() || !active().bars || !active().bars.length) { if (otr++ < 60) setTimeout(owait, 500); return; }
        var oc = active(), has = oc.cfg.inds.filter(function (x) { return x.id === oid; })[0];
        if (!has) addInd(oc, oid); else if (has.off) { has.off = false; oc.indsChanged(); }
      })();
    }
    /* a chart restored from storage, a file or a link on a coin the site has no logo for moves to BTC (the rule above,
       once the logo index is known). Its drawings stay saved (owner 2026-12-13: drawings are never deleted for him) */
    P.logos(); P.logosFresh.then(function (L) {
      /* P.hasLogo asks about the coin of a symbol (BTC_IRT, BTC_EUR → BTC; IR_USD, USDT_EUR → their own icons):
         L.has(symbol) alone sent every toman chart back to BTC on each visit */
      var has = function (s) { return P.hasLogo ? P.hasLogo(s) : L.has(s); };
      var moved = 0;
      cfgBusy++; try { cells.forEach(function (c) { if (!has(c.cfg.sym)) { c.setSym('BTC'); moved++; } }); } finally { cfgBusy--; }
      if (moved) { paintTop(); cfgReset(); save(); emit('draws'); }
      if (moved) toast(T('noLogo'));
    });
    idbGet().then(function (k) {                       /* the copy in IndexedDB is newer (localStorage was full or cleared): use it */
      var lsAt = +S.get('ek_pro_at_cache', 0) || 0;
      if (!k || !k.st || !(k.at > lsAt + 1000)) { if (!k && lsAt) idbPut({ at: lsAt, st: st, draw: DRAW }); return; }
      st = sane(k.st);
      Object.keys(k.draw || {}).forEach(function (s) {                  /* join, never replace: what is here now stays */
        if (!SYM_RE.test(s) || !Array.isArray(k.draw[s])) return;
        var L = DRAW[s] || [], have = {}; L.forEach(function (x) { have[x.id] = 1; });
        k.draw[s].map(cleanDraw).filter(Boolean).forEach(function (x) { if (!have[x.id]) L.push(x); });
        if (L.length) DRAW[s] = L;
      });
      buildGrid(); paintTop(); emit('draws'); cfgReset(); save();
    });
    setInterval(clockTick, 1000); clockTick(); cfgReset();
    emit('ready');
    var ld = $('.pm-loading'); if (ld) ld.remove();
  }
  /* start after every deferred script (panels.js, replay.js) has run: DOMContentLoaded only fires after them. A timer
     set from here could fire between two deferred scripts on a slow connection and start without their panels */
  var started = false;
  function start() { if (started) return; started = true; boot(); }
  if (d.readyState === 'complete') setTimeout(start, 0);
  else { d.addEventListener('DOMContentLoaded', start); addEventListener('load', start); }
})();
