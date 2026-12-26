/* entekhab.net — the site in the other 43 languages.

   The menu keeps the site's own four (کوردی · فارسی · العربية · English). Beside them turns a globe: it opens the
   rest, and a reader who picks one gets the English page translated here string by string from the dictionaries
   scripts/i18n_site.py writes (/i18n/<code>/common.json, /page/<page>.json, /js/<script>.json). Numbers are matched
   as {1}, {2}…, so "2,191 transactions" uses the entry "{1} transactions", and text the page's own scripts write
   later is translated as it appears. A string with no entry yet stays in English.

   Arabic has its own layer (assets/ar.js) and is untouched by this one; the two never run together. The globe only
   offers a language once enough of the site is translated into it (/i18n/langs.json). The encyclopedia stays in its
   own three languages. */
/* Every class and id here starts with ekw- (or ek-tr-/ek-i18n- for the ids): the site already uses ek-gl on
   twenty-one of its own menu and footer elements, and a styling rule meant for this globe collapsed all of them.
   Check a name against the live pages before adding one. */
(function () {
  'use strict';
  var d = document, de = d.documentElement, w = window;
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
             set: function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } } };
  /* a language copy (/de/heatmap/, scripts/build_lang_pages.py) uses the dictionary of the page it copies */
  var PATH = (window.EKLP && window.EKLP.src) || location.pathname, ENC = /^\/encyclopedia\//.test(PATH);
  /* The page's own language wins over a saved one (the head snippet, scripts/i18n_ar.py LANG_FIX, already cleared a
     stale choice; this is the same rule for a page that loads this script without it): with the site switched to
     Persian or Kurdish no world language is left on top, and a page copy (/de/heatmap/) is always its own language. */
  var CK = ls.get('ck_lang'), LP = window.EKLP && window.EKLP.c && window.EKLP.c !== 'fa' ? window.EKLP.c : '';
  if (!LP && (CK === 'fa' || CK === 'ckb') && ls.get('ek_l')) ls.set('ek_l', null);
  var CODE = ls.get('ek_l') || '';
  var ON = !!CODE && !ENC && ls.get('ek_ar') !== '1';
  /* a switch to Persian or Kurdish made by any of the site's own scripts (the apps' own pickers, /market/, a menu)
     ends the world language there and then: the choice is dropped and, unless the page is already leaving, it reloads
     in the language just picked, so no German menu stays on a Persian page */
  if (ON && !LP) try {
    var SI = Storage.prototype.setItem, LEAVING = false;
    w.addEventListener('pagehide', function () { LEAVING = true; });
    w.addEventListener('beforeunload', function () { LEAVING = true; });
    Storage.prototype.setItem = function (k, v) {
      SI.apply(this, arguments);
      if (k === 'ck_lang' && (v === 'fa' || v === 'ckb') && this === w.localStorage && ON) {
        ON = false;
        try { this.removeItem('ek_l'); } catch (e) { }
        setTimeout(function () { if (!LEAVING) location.reload(); }, 400);
      }
    };
  } catch (e) { }
  var LANGS = null, ME = null, FLAGS = {}, KURD = {}, TOTAL = 0, FONTS = {}, LABELS = '', MODS = {}, TOP = null;
  /* the site's own apps wrap their page in translate="no" to keep the Arabic layer out (they have their own Arabic);
     they have no text in these languages, so this layer does go into them -- scripts/i18n_ar.py OWN_IDS, the same list */
  var OWN_ID = { 'ob-main': 1, ob: 1, 'mm-main': 1, mm: 1, 'wl-main': 1, wl: 1 }, OWN_CL = /(^|\s)(mm-toast|mm-tip|mm-modal|mm-menu|wl-mbox)(\s|$)/;
  function own(e) { return OWN_ID[e.id] === 1 || OWN_CL.test(e.getAttribute('class') || ''); }
  /* The header's own language group, and nothing else. `.lsw` on /learn/, /glossary/, /library/ and /map/
     is those pages' own three-way switch for the lesson text (Kurdish, Persian, English); putting the globe
     there gave the reader two globes on one page and hid the Persian the switch exists to offer. */
  var BAR = '#langs,.ek-lang,.ekm-lang';   /* .ekm-lang: the language row of the site menu (assets/ui2.js) */

  /* ------------------------------------------------------------------ the globe and its panel */
  /* The pill is the one /market/ already uses (.pm-hglobe): same gradient, height, corner, weight and gap, so the
     two headers read as one. What is added is only attention: the globe turns, a sheen crosses it now and then, and
     a ring breathes around it until the reader has opened it once. */
  var CSS = '.ekw-globe{position:relative;display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 9px;'
    + 'border:0;border-radius:9px;cursor:pointer;font:700 .78rem/1 inherit;color:#e0ddd9;overflow:hidden;'
    + 'background-image:linear-gradient(135deg,#835700,#b47208 55%,#b36e0e);vertical-align:middle;flex:0 0 auto}'
    + '.ekw-globe>svg{width:15px;height:15px;display:block;flex:0 0 auto}'
    + '.ekw-globe>b{font:inherit;letter-spacing:.2px}'
    + '.ekw-globe::after{content:"";position:absolute;top:0;bottom:0;width:38%;left:-45%;pointer-events:none;'
    + 'background:linear-gradient(100deg,transparent,rgba(255,255,255,.42),transparent);animation:ekw-sheen 5.5s ease-in-out infinite}'
    /* moved with transform, not left: the graphics chip does it alone, where the other laid the page out on every frame. The ring
       calls a reader who has never opened the globe six times on a page and then rests; in the closed menu nothing moves
       (Omid Dabbaghchi Mokri, 2026-12-26) */
    + '@keyframes ekw-sheen{0%,62%{transform:none}88%,100%{transform:translateX(421%)}}'
    + '.ekw-globe.ekw-new{animation:ekw-ring 2.6s ease-out 6}'
    + '#ekm:not(.open) .ekw-globe,#ekm:not(.open) .ekw-globe::after,#ekm:not(.open) .ekw-spin{animation:none}'
    + '@keyframes ekw-ring{0%{box-shadow:0 0 0 0 rgba(247,169,26,.6)}70%{box-shadow:0 0 0 9px rgba(247,169,26,0)}100%{box-shadow:0 0 0 0 rgba(247,169,26,0)}}'
    + '.ekw-globe:hover{filter:brightness(1.14)}'
    + '.ekw-globe:hover .ekw-spin{animation-duration:2.2s}'
    + '.ekw-spin{animation:ekw-turn 11s linear infinite}@keyframes ekw-turn{to{transform:rotate(360deg)}}'   /* the globe was meant to turn from the first day; the turning itself was never written */
    + '@media (prefers-reduced-motion:reduce){.ekw-spin,.ekw-globe::after,.ekw-globe.ekw-new{animation:none}}'
    + '.ekw-wrap{position:fixed;inset:0;z-index:2147483000;background:rgba(6,5,2,.74);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px}'
    + '.ekw-panel{width:min(780px,100%);max-height:min(80vh,680px);font-family:var(--ekw-ui,var(--ek-font,system-ui,sans-serif));display:flex;flex-direction:column;border-radius:18px;overflow:hidden;'
    + 'background:linear-gradient(160deg,#17120a,#0d0b07);border:1px solid rgba(247,169,26,.34);box-shadow:0 24px 70px rgba(0,0,0,.65);color:#f2ead9}'
    + '.ekw-head{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(247,169,26,.2)}'
    + '.ekw-head b{font-size:15px;font-weight:700;flex:1;text-align:start}'
    + '.ekw-head span{font-size:12px;color:#b9a67e}'
    + '.ekw-head button{background:transparent;border:0;color:#b9a67e;font-size:22px;line-height:1;cursor:pointer;padding:2px 6px;border-radius:8px}'
    + '.ekw-head button:hover{color:#fff;background:rgba(255,255,255,.08)}'
    + '.ekw-search{margin:12px 16px 4px;padding:9px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#f2ead9;font:inherit;font-size:14px;outline:0}'
    + '.ekw-search:focus{border-color:rgba(247,169,26,.6)}'
    /* One scroller, not one per section: two lists that each scrolled put two bars down the same edge. That one bar
       is now the panel's own — a thin gold rail that lights up under the pointer — and the scrolling itself is part
       of the panel: the section title stays at the top while its languages pass under it, and each card arrives out
       of a short blur as it comes into view. Everything here is decoration: a browser that knows none of it shows
       the same list, and so does a reader who asks for less motion. */
    + '.ekw-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;-ms-overflow-style:none}'
    + '.ekw-body::-webkit-scrollbar{width:0;height:0}'
    /* the panel's own bar, drawn here because the browser's own is a grey sliver on some machines and an invisible
       overlay on others. It sticks to the top of the scrollport, so it rides the list without scrolling away. */
    + '.ekw-rail{position:sticky;top:0;height:0;z-index:6;pointer-events:none}'
    + '.ekw-rail>i{position:absolute;inset-inline-end:5px;width:4px;border-radius:99px;background:rgba(247,169,26,.13);pointer-events:none}'
    + '.ekw-rail>b{position:absolute;inset-inline-end:3px;width:8px;border-radius:99px;pointer-events:auto;cursor:grab;'
    + 'background:linear-gradient(180deg,#ffe3a6,#f7a91a 48%,#c9761a);box-shadow:0 0 0 1px rgba(255,255,255,.28),0 0 14px rgba(247,169,26,.45);'
    + 'transition:width .16s,inset-inline-end .16s,box-shadow .16s,filter .16s}'
    + '.ekw-rail>b:hover,.ekw-rail.ekw-drag>b{width:12px;inset-inline-end:1px;filter:brightness(1.12);box-shadow:0 0 0 1px rgba(255,255,255,.45),0 0 22px rgba(247,169,26,.75)}'
    + '.ekw-rail.ekw-drag>b{cursor:grabbing}'
    /* the section title holds the top of the panel while its own languages scroll past it */
    + '.ekw-sec{position:sticky;top:0;z-index:3;padding:10px 16px 6px;font-size:11px;color:#9b8a66;letter-spacing:.4px;text-align:start;'
    + 'background:linear-gradient(180deg,rgba(20,15,8,.97) 62%,rgba(20,15,8,0));backdrop-filter:blur(6px)}'
    /* each card comes into focus as it enters — scroll-driven, so it follows the finger exactly, forwards and back */
    + '@keyframes ekw-arrive{from{opacity:.08;translate:0 18px;filter:blur(4px)}to{opacity:1;translate:0 0;filter:blur(0)}}'
    + '@supports (animation-timeline:view()){@media (prefers-reduced-motion:no-preference){'
    + '.ekw-list button{animation:ekw-arrive linear both;animation-timeline:view(block);animation-range:entry 0% entry 55%}}}'
    + '.ekw-list{padding:4px 10px 14px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}'
    /* four to a row on a computer (owner, 2026-11-27), three on a tablet, two on a phone */
    + '@media (max-width:700px){.ekw-list{grid-template-columns:repeat(3,minmax(0,1fr))}}'
    + '@media (max-width:520px){.ekw-list{grid-template-columns:repeat(2,minmax(0,1fr))}}'
    + '.ekw-list button{display:flex;align-items:center;gap:10px;padding:8px 11px;border-radius:11px;border:1px solid transparent;'
    + 'background:rgba(255,255,255,.04);color:#f2ead9;cursor:pointer;font:inherit;text-align:start;transition:background .15s,border-color .15s,transform .12s}'
    + '.ekw-list button:active{transform:scale(.97)}'
    + '.ekw-flag{width:26px;height:26px;border-radius:50%;object-fit:cover;flex:0 0 auto;display:block;'
    + 'box-shadow:0 0 0 1px rgba(255,255,255,.22),0 2px 6px rgba(0,0,0,.45)}'
    + '.ekw-txt{display:flex;flex-direction:column;gap:1px;min-width:0}'
    + '.ekw-list button:hover{background:rgba(247,169,26,.16);border-color:rgba(247,169,26,.5)}'
    + '.ekw-list button.on{background:rgba(247,169,26,.22);border-color:rgba(247,169,26,.8)}'
    + '.ekw-list .n{font-size:14.5px;font-weight:500;line-height:1.35;overflow-wrap:anywhere}.ekw-list .e{font-size:11px;color:#a89770;font-family:Inter,system-ui,sans-serif}'
    + '.ekw-list .n:lang(ur){line-height:2}'
    + '.ekw-head span{direction:ltr;unicode-bidi:isolate}'
    + '.ekw-foot{padding:10px 16px;border-top:1px solid rgba(247,169,26,.2);font-size:12px;color:#9b8a66;text-align:start}'
    + '.ekw-kurd{margin:0 0 6px;color:#d8b46a;font-weight:500;line-height:1.75;font-size:13px}.ekw-kurd:last-child{margin:0}'
    + '.ekw-foot button{background:transparent;border:0;color:#f7a91a;cursor:pointer;font:inherit;padding:0;text-decoration:underline}'
    + 'html.ek-tr-wait body{opacity:0!important}';

  var GLOBE = '<svg class="ekw-spin" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#fff6e4" stroke-width="1.7" stroke-linecap="round">'
    + '<circle cx="12" cy="12" r="9.2"/>'
    + '<g><ellipse cx="12" cy="12" rx="4" ry="9.2"/><path d="M3.1 9.2h17.8M3.1 14.8h17.8"/></g>'
    + '</svg>';

  var T = {   /* the panel's own words, in the site's four languages */
    ckb: { t: 'زمان', s: 'زمان بگەڕێ…', b: 'گەڕانەوە بۆ زمانەکانی ماڵپەڕ', o: 'زمانەکانی ماڵپەڕ', m: 'زمانی تر' },
    fa: { t: 'زبان', s: 'جست‌وجوی زبان…', b: 'بازگشت به زبان‌های خود سایت', o: 'زبان‌های سایت', m: 'زبان‌های دیگر' },
    ar: { t: 'اللغة', s: 'ابحث عن لغة…', b: 'العودة إلى لغات الموقع', o: 'لغات الموقع', m: 'لغات أخرى' },
    en: { t: 'Language', s: 'Search a language…', b: 'Back to the site’s own languages', o: 'The site’s languages', m: 'More languages' }
  };
  /* in one of the 46 more languages the panel's own labels come from the site's dictionary for it, word for word as
     they stand in T.en (scripts/i18n_site.py puts them in the corpus); one with no entry yet stays in English */
  var PTR = null;
  function words() {
    if (de.classList.contains('ek-ar')) return T.ar;   /* the Arabic layer keeps lang="en" on the page */
    var l = de.getAttribute('lang') || ls.get('ck_lang') || 'en';
    if (T[l]) return T[l];
    if (!ON || !PTR) return T.en;
    var o = {}; for (var k in T.en) { var r = PTR(T.en[k]); o[k] = (r && r !== T.en[k]) ? r : T.en[k]; } return o;
  }

  /* each language in its own typeface (scripts/pro_langs.py FONT): the face's @font-face file is added once, and
     the browser fetches only the slices the text on screen needs */
  var FONT_DONE = {};
  function fontCss(href) {
    if (!href || FONT_DONE[href]) return; FONT_DONE[href] = 1;
    var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = href; (d.head || de).appendChild(l);
  }
  function stack(code) { var f = FONTS[code]; return f ? f[0] : ''; }
  function style() { if (d.getElementById('ek-i18n-s')) return; var s = d.createElement('style'); s.id = 'ek-i18n-s'; s.textContent = CSS; (d.head || de).appendChild(s); }

  /* The site's own languages come first in the panel, Persian and Arabic among them; picking one simply clicks the
     real button the header already has, so nothing about the site's own switching is reimplemented here. */
  var OWN_NAME = { ckb: 'کوردی', fa: 'فارسی', ar: 'العربية', en: 'English' };
  function siteLangs() {
    var box = d.querySelector(BAR);
    if (!box) return [];
    return [].map.call(box.querySelectorAll('button[data-l]'), function (b) {
      /* each named in its own words, whatever the page translator has done to the header button's text */
      var c = b.getAttribute('data-l');
      return { code: c, native: OWN_NAME[c] || (b.textContent || '').trim(), btn: b, on: b.classList.contains('on') };
    }).filter(function (x) { return x.code && x.native; });
  }

  /* The gold bar beside the list: how tall it is says how much of the list you are seeing, where it sits says
     where you are, and dragging it carries you there. It follows the list itself, so the search box narrowing the
     list down to three languages makes it disappear, exactly as it should. */
  function rail(body) {
    var r = body.querySelector('.ekw-rail'), track = r.querySelector('i'), thumb = r.querySelector('b'), MIN = 28;
    function draw() {
      var h = body.clientHeight, total = body.scrollHeight, room = total - h;
      if (room <= 2) { r.style.display = 'none'; return; }
      r.style.display = '';
      track.style.top = '8px'; track.style.height = (h - 16) + 'px';
      var th = Math.max(MIN, Math.round((h - 16) * h / total));
      thumb.style.height = th + 'px';
      thumb.style.top = Math.round(8 + (h - 16 - th) * (body.scrollTop / room)) + 'px';
    }
    body.addEventListener('scroll', draw, { passive: true });
    body.addEventListener('input', draw);                 /* the search box shortens the list */
    if (w.ResizeObserver) new ResizeObserver(draw).observe(body);
    setTimeout(draw, 0); draw();

    thumb.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var h = body.clientHeight, th = thumb.offsetHeight, span = h - 16 - th, room = body.scrollHeight - h;
      var y0 = e.clientY, top0 = parseFloat(thumb.style.top) || 8;
      r.classList.add('ekw-drag');
      try { thumb.setPointerCapture(e.pointerId); } catch (err) { }
      function move(ev) {
        var t = Math.min(8 + span, Math.max(8, top0 + ev.clientY - y0));
        body.scrollTop = span > 0 ? (t - 8) / span * room : 0;
      }
      function up() {
        r.classList.remove('ekw-drag');
        w.removeEventListener('pointermove', move); w.removeEventListener('pointerup', up);
      }
      w.addEventListener('pointermove', move); w.addEventListener('pointerup', up);
    });
  }

  function openPanel() {
    if (!LANGS || !LANGS.length || d.querySelector('.ekw-wrap')) return;
    var W = words(), own = siteLangs();
    var wrap = d.createElement('div'); wrap.className = 'ekw-wrap'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    var dir = (de.getAttribute('dir') === 'rtl') ? 'rtl' : 'ltr';
    wrap.innerHTML = '<div class="ekw-panel" dir="' + dir + '"><div class="ekw-head"><b></b><span></span>'
      + '<button type="button" aria-label="close">×</button></div>'
      + '<input class="ekw-search" type="search" autocomplete="off">'
      + '<div class="ekw-body"><div class="ekw-rail" aria-hidden="true"><i></i><b></b></div>'
      + '<div class="ekw-sec ekw-sec1"></div><div class="ekw-list ekw-own"></div>'
      + '<div class="ekw-sec ekw-sec2"></div><div class="ekw-list ekw-more"></div>'
      + '</div>'
      + '<div class="ekw-foot"></div></div>';
    wrap.querySelector('.ekw-head b').textContent = W.t;
    /* the head shows how many are ready out of the languages the site is being carried to: 29 / 50 */
    var nReady = count(d.querySelector(BAR));
    var cnt = wrap.querySelector('.ekw-head span'); cnt.setAttribute('dir', 'ltr');
    cnt.textContent = nReady + (TOTAL > nReady ? ' / ' + TOTAL : '');
    fontCss(LABELS);
    var ui = de.getAttribute('lang') || 'en'; if (stack(ui)) { wrap.querySelector('.ekw-panel').style.setProperty('--ekw-ui', stack(ui)); fontCss(FONTS[ui][1]); }
    wrap.querySelector('.ekw-search').setAttribute('placeholder', W.s);
    wrap.querySelector('.ekw-sec1').textContent = W.o;
    wrap.querySelector('.ekw-sec2').textContent = W.m;

    function card(code, native, english, active) {
      /* translate="no" on the element that carries lang: the page translator stops there, so "English" stays English */
      var b = d.createElement('button'); b.type = 'button'; b.setAttribute('data-code', code); b.setAttribute('lang', code); b.setAttribute('translate', 'no');
      if (active) b.className = 'on';
      b.innerHTML = '<img class="ekw-flag" alt="" loading="lazy" width="26" height="26">'
        + '<span class="ekw-txt"><span class="n"></span><span class="e"></span></span>';
      var f = FLAGS[code], img = b.querySelector('.ekw-flag');
      if (f) img.src = f; else img.remove();
      var n = b.querySelector('.n'); n.textContent = native;
      var F = FONTS[code]; if (F) n.style.fontFamily = "'EKL " + F[2] + "'," + F[0];
      b.querySelector('.e').textContent = english || '';
      return b;
    }
    var ownList = wrap.querySelector('.ekw-own'), moreList = wrap.querySelector('.ekw-more');
    own.forEach(function (x) { x.el = card(x.code, x.native, '', !ON && x.on); x.el.setAttribute('data-own', '1'); ownList.appendChild(x.el); });
    LANGS.forEach(function (L) { L.el = card(L.code, L.native, L.english, L.code === CODE); moreList.appendChild(L.el); });

    var foot = wrap.querySelector('.ekw-foot');
    /* Kurdish counts once; the line under the lists says so in the owner's approved words (2026-11-27) */
    var kl = de.classList.contains('ek-ar') ? 'ar' : (de.getAttribute('lang') || CODE || 'en'), kt = KURD[kl] || KURD.en;
    if (kt) { var kp = d.createElement('p'); kp.className = 'ekw-kurd'; kp.setAttribute('lang', kl); kp.setAttribute('translate', 'no'); kp.textContent = kt; if (stack(kl)) { kp.style.fontFamily = stack(kl); fontCss(FONTS[kl][1]); } foot.appendChild(kp); }
    if (ON) { var back = d.createElement('button'); back.type = 'button'; back.textContent = W.b; back.setAttribute('data-back', '1'); foot.appendChild(back); }
    d.body.appendChild(wrap);
    wrap.querySelector('.ekw-search').focus();

    wrap.addEventListener('input', function (e) {
      var q = (e.target.value || '').trim().toLowerCase();
      function show(x, hay) { x.el.style.display = (!q || hay.indexOf(q) >= 0) ? '' : 'none'; }
      own.forEach(function (x) { show(x, (x.native + ' ' + x.code).toLowerCase()); });
      LANGS.forEach(function (L) { show(L, (L.native + ' ' + L.english + ' ' + L.code).toLowerCase()); });
    });

    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.closest('.ekw-head button')) { wrap.remove(); return; }
      if (e.target.closest('[data-back]')) { ls.set('ek_l', null); location.reload(); return; }
      var b = e.target.closest('button[data-code]'); if (!b) return;
      var c = b.getAttribute('data-code');
      if (b.hasAttribute('data-own')) {          /* one of the site's own: let its real button do the work */
        ls.set('ek_l', null);
        var real = null;
        own.forEach(function (x) { if (x.code === c) real = x.btn; });
        wrap.remove();
        if (real) { real.style.display = ''; real.click(); real.style.display = 'none'; }
        else location.reload();
        return;
      }
      ls.set('ek_l', c); ls.set('ek_ar', null); ls.set('ck_lang', 'en');
      var en = d.querySelector('link[rel="alternate"][hreflang="en"]');
      if (en && en.getAttribute('href')) { try { var u = new URL(en.getAttribute('href'), location.href); if (u.pathname !== location.pathname) { location.href = u.href; return; } } catch (err) { } }
      location.reload();
    });
    rail(wrap.querySelector('.ekw-body'));
    w.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { wrap.remove(); w.removeEventListener('keydown', esc); } });
  }

  /* The site's own Persian and Arabic live inside the globe now, so the bar carries only Kurdish and English and
     reads the same on every page. Their buttons are not removed, only hidden: the panel clicks the real ones, so
     the switch keeps working exactly as the site already wrote it. */
  var INSIDE = ['fa', 'ar'];
  function seen() { return ls.get('ekw_seen') === '1'; }

  /* Sorani and Kurmanji are two ways of writing one language, so they count once: the site offers 66 languages,
     not 51. The badge on the globe and the number in the panel head are the same count, worked out the same way. */
  var SAME = { kmr: 'ckb' };
  function count(box) {
    var seen = {}, n = 0;
    function add(code) { var c = SAME[code] || code; if (c && !seen[c]) { seen[c] = 1; n++; } }
    if (box) [].forEach.call(box.querySelectorAll('button[data-l]'), function (b) { add(b.getAttribute('data-l')); });
    (LANGS || []).forEach(function (x) { add(x.code); });
    return n;
  }

  /* /market/ runs its own 47-language picker on the very same pill (.pm-hglobe).
     Two globes side by side is the bug the owner reported, so only one may ever show:
     on /market/ the page's own picker wins and this layer stays out of the menu;
     everywhere else that pill has no dictionaries behind it, so it gives way to ours. */
  function onMarket() {
    return /^\/market(\/|$)/.test(location.pathname);
  }

  function globe() {
    if (!LANGS || !LANGS.length) return;
    var mk = onMarket();
    [].forEach.call(d.querySelectorAll(BAR), function (box) {
      if (!mk) [].forEach.call(box.querySelectorAll('.pm-hglobe'), function (p) {
        if (p.style.display !== 'none') p.style.display = 'none';
      });
      /* the site menu's own row keeps all four of its names: the globe only joins it */
      if (!box.classList.contains('ekm-lang')) INSIDE.forEach(function (l) {
        var b = box.querySelector('button[data-l="' + l + '"]');
        if (b && b.style.display !== 'none') b.style.display = 'none';
      });
      if (mk) return;                               /* /market/ keeps its own picker: no second globe */
      var g = box.querySelector('.ekw-globe');
      if (!g) {
        g = d.createElement('button'); g.type = 'button'; g.className = 'ekw-globe';
        g.setAttribute('title', words().t); g.setAttribute('aria-label', words().t);
        g.innerHTML = GLOBE + '<b></b>';
        g.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          ls.set('ekw_seen', '1'); g.classList.remove('ekw-new');
          g.setAttribute('title', words().t); g.setAttribute('aria-label', words().t);
          openPanel();
        });
        box.insertBefore(g, box.firstChild);          /* the same place /market/ keeps it */
        /* the site switches between Persian, Kurdish and English without a reload: the globe's name follows it */
        try { new MutationObserver(function () { var t = words().t; if (g.getAttribute('aria-label') !== t) { g.setAttribute('title', t); g.setAttribute('aria-label', t); } }).observe(de, { attributes: true, attributeFilter: ['lang', 'class'] }); } catch (e) { }
      }
      /* only a new number is written: the observer below watches this same row, so writing the old number again called it back
         sixteen times a second for as long as the page was open (found 2026-12-26, Omid Dabbaghchi Mokri) */
      var n = String(count(box)), bn = g.querySelector('b'); if (bn.textContent !== n) bn.textContent = n;
      g.classList.toggle('ekw-new', !seen());
    });
  }

  /* leaving for one of the site's own four: drop the chosen language first */
  w.addEventListener('click', function (ev) {
    if (!ON) return;
    var b = ev.target.closest && ev.target.closest('button[data-l]');
    if (!b || !b.closest(BAR)) return;
    ls.set('ek_l', null);
  }, true);

  function boot() {
    style(); globe();
    /* the header rebuilds itself (the menu, the tab bar): put the globe back whenever it does */
    try {
      var mo = new MutationObserver(function () { if (!tick) tick = setTimeout(function () { tick = 0; globe(); }, 60); });
      [].forEach.call(d.querySelectorAll(BAR), function (b) { mo.observe(b, { childList: true }); });
      if (d.body) mo.observe(d.body, { childList: true, subtree: true });
    } catch (e) { }
  }
  var tick = 0;
  fetch('/i18n/langs.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    LANGS = (j && j.ready) || [];
    FLAGS = (j && j.flags) || {};
    KURD = (j && j.kurd) || {}; TOTAL = +(j && j.total) || 0;
    FONTS = (j && j.fonts) || {}; LABELS = (j && j.labels) || '';
    ((j && j.js) || []).forEach(function (n) { MODS[n] = 1; });
    if (j && j.top) { TOP = {}; j.top.forEach(function (n) { TOP[n] = 1; }); }   /* the scripts of /assets/ that have words of their own */
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === CODE) ME = LANGS[i];
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
    if (ON && ME) translate();
    else de.classList.remove('ek-tr-wait');
  }).catch(function () { de.classList.remove('ek-tr-wait'); });

  /* ------------------------------------------------------------------ the page, string by string */
  function translate() {
    /* the header's one language button names the language in its own words (ui2.js reads this) */
    if (ME.native) de.setAttribute('data-ek-lname', ME.native);
    de.setAttribute('lang', CODE); de.setAttribute('dir', ME.dir);
    /* the whole page in the language's own face: the site's styles all read --ek-font */
    if (stack(CODE)) { fontCss(FONTS[CODE][1]); de.style.setProperty('--ek-font', stack(CODE)); }
    /* a page script that sets its own language again after load (the homepage's setLang puts "en" back) loses to the
       language the page is shown in, so screen readers, hyphenation and fonts follow the words on the page */
    function fixdir() {
      if (d.body && d.body.getAttribute('dir') && d.body.getAttribute('dir') !== ME.dir) d.body.setAttribute('dir', ME.dir);
      if (de.getAttribute('lang') !== CODE) de.setAttribute('lang', CODE);
      if (de.getAttribute('dir') !== ME.dir) de.setAttribute('dir', ME.dir);
    }
    var M = {}, TB = {}, memo = {}, nmemo = 0, DONE = {};
    function key(u) { u = u.replace(/^\/+|\/+$/g, '') || 'home'; return u.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').slice(0, 120); }
    var page = PATH.replace(/index\.html$/, '').replace(/\.html$/, '');
    var base = '/i18n/' + CODE + '/';
    var urls = [base + 'common.json', base + 'page/' + key(page) + '.json'];
    [].forEach.call(d.querySelectorAll('script[src^="/"]'), function (s) {
      var src = s.getAttribute('src').split('?')[0], m = src.match(/^\/assets\/([\w.-]+)\.js$/);
      if (m) { if (m[1] !== 'i18n' && m[1] !== 'ar' && (!TOP || TOP[m[1]])) urls.push(base + 'js/' + m[1] + '.json'); return; }
      /* a script in a folder (/assets/obs/i18n.js, /battle/i18n.js): "assets.obs.i18n", when it has a dictionary */
      m = src.match(/^\/((?:[\w-]+\/)+[\w.-]+)\.js$/);
      if (m && MODS[m[1].replace(/\//g, '.')]) urls.push(base + 'js/' + m[1].replace(/\//g, '.') + '.json');
    });
    /* the assistant: chrome.js adds ask.js after this may run, and ask.js loads ask-x.js only when it opens, so their
       words were missing whenever the page was translated first (half a greeting in English, owner 2026-12-04) */
    ['ask', 'ask-x'].forEach(function (n) { var u = base + 'js/' + n + '.json'; if (urls.indexOf(u) < 0) urls.push(u); });
    /* the same number keys as the dictionaries (scripts/i18n_ar.py NUM: a digit not after a letter or "{"), so "EMA20/50"
       is "EMA2{1}/{2}" here as there and the scanner's EMA labels find their entries */
    var NUM = /(^|[^A-Za-z{])(\d[\d,]*(?:\.\d+)?)/g;
    function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    /* the same words with other capitals ("Market News" for the cached "Market news") */
    var LM = {}, TRIM = {};
    function add(dict) {
      for (var k in dict) {
        if (M[k]) continue; M[k] = dict[k];
        var lk = k.toLowerCase(); if (!LM.hasOwnProperty(lk)) LM[lk] = k;
        /* a label kept with the dash or colon the page joined to it ("Scanner track record —") also answers for the bare label */
        var bk = k.replace(/[\s—–:·]+$/, ''); if (bk !== k && /[A-Za-z]{2}/.test(bk) && !TRIM.hasOwnProperty(bk)) TRIM[bk] = String(dict[k]).replace(/[\s—–:·]+$/, '');
        if (/\{\d+\}/.test(k) && /[A-Za-z]{2}/.test(k.replace(/\{\d+\}/g, ''))) {
          var order = [], re = esc(k).replace(/\\\{(\d+)\\\}/g, function (m, n) { order.push(+n); return '(.+?)'; });
          var lits = k.split(/\{\d+\}/).filter(function (x) { return x.trim(); });
          var lw = ((lits[0] || '').toLowerCase().match(/[a-z0-9$#%+.-]+/) || [''])[0];
          /* a template with a long sentence around its {n} may take words there ("Last decision: {1} · {2}" with
             "no change · 28 Oct 2026"); a short one ("{1} min ago") keeps to numbers, so it never swallows a label */
          var loose = lits.join('').replace(/[^A-Za-z]/g, '').length >= 12;
          try { (TB[lw] || (TB[lw] = [])).push([new RegExp('^' + re + '$'), dict[k], order, lits, loose]); } catch (e) { }
        }
      }
    }
    /* what a loose {n} may hold: a date or time ("4 Dec 2026 22:06", "30 min", "UTC+3"), kept as it is, or parts the
       dictionary knows ("no change", "My device · UTC+0"), each put in the language; anything else and the template
       is not used, so a sentence is never half translated */
    var UNIT = /\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Mon|Tue|Wed|Thu|Fri|Sat|Sun|UTC|GMT|[AP]M|min|h|d|m|s)\b/g;
    function dateish(x) { x = x.replace(/[\u2066-\u2069\u200e\u200f]/g, ''); return /\d/.test(x) && !/[A-Za-z]/.test(x.replace(UNIT, '')) && !/[·•|;]/.test(x); }
    var DEEP = 0;
    function slot(c) {
      if (dateish(c)) return c;
      if (DEEP) return null;
      var ps = c.split(/(\s+[·•|]\s+)/), out = '';
      DEEP++;
      try {
        for (var i = 0; i < ps.length; i++) {
          var p = ps[i], q = p.trim(); if (i % 2 || !/[A-Za-z]{2}/.test(q) || dateish(q)) { out += p; continue; }
          var x = look(q); if (x == null) return null; out += p.replace(q, x);
        }
      } finally { DEEP--; }
      return out;
    }
    function fill(a, vals) { return a.replace(/\{(\d+)\}/g, function (m, i) { return vals[i - 1] != null ? vals[i - 1] : m; }); }
    function tryT(L, t) {
      for (var i = 0; i < L.length; i++) {
        var tp = L[i], at = 0, ok2 = true;
        for (var q = 0; q < tp[3].length; q++) { var f = t.indexOf(tp[3][q], at); if (f < 0) { ok2 = false; break; } at = f + tp[3][q].length; }
        if (!ok2) continue;
        /* a {n} stands for a number: a capture holding words or a separator means the template swallowed a joined
           label ("{1} min ago" once took "scanner: DELAYED · 46" for its number) */
        var m = tp[0].exec(t); if (m) { var v = [], bad = false; for (var j = 0; j < tp[2].length; j++) { var c = m[j + 1]; if (/[A-Za-z]{2}|[·•|;—]|: /.test(c)) { c = tp[4] ? slot(c) : null; if (c == null) { bad = true; break; } } v[tp[2][j] - 1] = c; } if (!bad) return fill(tp[1], v); }
      }
      return null;
    }
    function look(t) {
      var nums = [], k = t.replace(NUM, function (m, p, n) { nums.push(n); return p + '{' + nums.length + '}'; });
      if (M[k]) return fill(M[k], nums);
      var lk = LM[k.toLowerCase()]; if (lk && /[A-Z]/.test(k)) return fill(M[lk], nums);
      if (TRIM.hasOwnProperty(k)) return fill(TRIM[k], nums);
      if (t.length > 400) return null;
      var ws = {}, lt = t.toLowerCase(); lt.replace(/[a-z0-9$#%+.-]+/g, function (x) { ws[x] = 1; return x; }); ws[''] = 1;
      for (var w0 in ws) { var L = TB[w0]; if (L) { var r = tryT(L, t); if (r != null) return r; } }
      return null;
    }
    var EDGE = /^[^A-Za-z0-9{$£€]+|[\s:·↗↓→←…~›»]+$/g, EDGE2 = /^[^A-Za-z0-9{$£€]+|[\s:·↗↓→←…~›».;—–]+$/g;
    /* the label without what the page put around it: first as the dictionary keeps a sentence (with its full stop),
       then without a closing stop or dash as well */
    function bare(p) {
      var cs = [p.replace(EDGE, ''), p.replace(EDGE2, '')];
      for (var i = 0; i < 2; i++) {
        var c = cs[i]; if (!c || c === p || (i && c === cs[0])) continue;
        var y = look(c); if (y == null) y = numEdge(c);
        if (y != null) { var i0 = p.indexOf(c); return p.slice(0, i0) + y + p.slice(i0 + c.length); }
      }
      return null;
    }
    /* a number the page puts before or after a known label ("137 coins scanned", "more findings (12)") or a known
       label joined to a known time ("updated 54 min ago"): the words are looked up alone and the number kept */
    function numEdge(t) {
      var m = t.match(/^(.*[A-Za-z].*?)(\s*\(\s*\d[\d,.]*\s*\)|\s+\d[\d,.]*\s*%?)$/);
      if (m) { var a = look(m[1]); if (a != null) return a + m[2]; }
      m = t.match(/^(\d[\d,.]*\s*%?\s+)(.*[A-Za-z].*)$/);
      if (m) { var b = look(m[2]); if (b != null) return m[1] + b; }
      var i = t.search(/\s\d/);
      if (i > 0) { var x = look(t.slice(0, i).trim()), y = x != null ? look(t.slice(i + 1).trim()) : null; if (y != null) return x + ' ' + y; }
      return null;
    }
    /* a label the page's scripts join from parts ("scanner: DELAYED · 46 min ago", "RSI overbought, Volume spike")
       has no entry of its own: each part is looked up alone, and the whole is used only when every part left in
       English is a ticker or a number, so a sentence is never half translated */
    var SEPS1 = /(\s+[·•|—–+]\s+|,\s+|:\s+)/, SEPS2 = /(\s+[·•|—–+]\s+|,\s+|;\s+|:\s+)/;
    function part(p) {
      var x = look(p); if (x != null) return x;
      x = numEdge(p.trim()); if (x != null) return p.replace(p.trim(), x);
      return bare(p);
    }
    /* names and units only ("Binance 1h", "CoinGecko"): nothing there to translate */
    var NAMES = /^\s*(?:[A-Z][\w.&$%+-]*|\d[\d.,]*(?:[a-z]{1,3}|%)?)(?:\s+(?:[A-Z][\w.&$%+-]*|\d[\d.,]*(?:[a-z]{1,3}|%)?))*\s*$/;
    /* split first as the dictionaries keep a "a; b" phrase whole ("conflicting findings; take care"), then at "; " too
       (the scanner's 💡 line joins its parts with it: each part whole first, then each part's own pieces) */
    var SEPS3 = /(;\s+)/;
    function pieces(t) { var r = pieces1(t, SEPS1); if (r != null || !/;\s/.test(t)) return r; r = pieces1(t, SEPS3); return r != null ? r : pieces1(t, SEPS2); }
    function pieces1(t, SEPS) {
      if (t.length > 300 || !SEPS.test(t)) return null;
      var ps = t.split(SEPS), out = '', any = false;
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i]; if (i % 2 || !p || !/[A-Za-z]{2}/.test(p)) { out += p; continue; }
        var x = part(p);
        if (x != null) { out += x; any = true; } else if (/[a-z]{3}/.test(p) && !/^\s*[A-Z0-9][\w.&$%+-]*\s*$|^\s*[\w-]+\.[a-z]{2,}\s*$/.test(p) && !NAMES.test(p)) return null; else out += p;
      }
      return any ? out : null;
    }
    function tr(raw) {
      var t = raw.replace(/\s+/g, ' ').trim();
      if (!t || t.length > 4000 || !/[A-Za-z]{2}/.test(t)) return null;
      if (memo.hasOwnProperty(t)) return memo[t];
      var r = look(t);
      if (r == null) r = bare(t);
      if (r == null) r = numEdge(t);
      if (r == null) r = pieces(t);
      if (nmemo++ > 20000) { memo = {}; DONE = {}; nmemo = 0; }
      return (memo[t] = r);
    }
    var SKIP = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, NOSCRIPT: 1, KBD: 1 };
    function ok(el2) {
      for (var e = el2; e && e !== d.body; e = e.parentNode) {
        if (e.nodeType !== 1) continue;
        if (SKIP[e.tagName] || e.hasAttribute('data-l') || e.classList.contains('ekw-panel') || (e.getAttribute('translate') === 'no' && !own(e)) || e.classList.contains('notranslate')) return false;
        var lg = e.getAttribute('lang'); if (lg) return lg === 'en' || lg === CODE;
      }
      return true;
    }
    var ATTR = ['placeholder', 'title', 'aria-label', 'alt'];
    function textNode(n) {
      var v = n.nodeValue; if (!v || !/[A-Za-z]/.test(v) || !ok(n.parentNode)) return;
      if (DONE.hasOwnProperty(v)) return;
      var r = tr(v); if (r == null) return;
      var nv = v.match(/^\s*/)[0] + r + v.match(/\s*$/)[0];
      if (nv !== v) { DONE[nv] = 1; n.nodeValue = nv; }
    }
    function el(e) {
      if (e.nodeType !== 1 || !ok(e)) return;
      for (var i = 0; i < ATTR.length; i++) {
        var v = e.getAttribute(ATTR[i]);
        if (v && /[A-Za-z]/.test(v) && !DONE.hasOwnProperty(v)) { var r = tr(v); if (r != null && r !== v) { DONE[r] = 1; e.setAttribute(ATTR[i], r); } }
      }
    }
    function walk(root) {
      if (root.nodeType === 3) { textNode(root); return; }
      if (root.nodeType !== 1) return;
      el(root);
      var it = d.createTreeWalker(root, 5, null), n;
      while ((n = it.nextNode())) { if (n.nodeType === 3) textNode(n); else el(n); }
    }
    var pend = [], sched = 0;
    function flush() { sched = 0; var p = pend; pend = []; for (var i = 0; i < p.length; i++) if (p[i].isConnected) walk(p[i]); fixdir(); globe(); }
    function queue(n) { pend.push(n); if (!sched) sched = (w.requestAnimationFrame || setTimeout)(flush); }
    function title() { if (DONE.hasOwnProperty(d.title)) return; var r = tr(d.title); if (r && r !== d.title) { DONE[r] = 1; d.title = r; } }

    Promise.all(urls.map(function (u) { return fetch(u).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }); })).then(function (all) {
      all.forEach(add);
      PTR = tr;
      /* for a script that joins a name to a number itself (the header's price chip: "Silver (per ounce) $31.20"): it asks for
         the name alone, since the joined text has no entry of its own */
      w.ekTr = function (t) { var r = tr(t); return r == null ? t : r; };
      /* the language's tag for Intl dates and numbers: the site's own codes are not all standard ones */
      w.ekLocale = { jp: 'ja', cn: 'zh-CN', tw: 'zh-TW', kr: 'ko', iw: 'he', gr: 'el', se: 'sv', cz: 'cs', br: 'pt-BR', cat: 'ca', bal: 'ur', kmr: 'ku', no: 'nb' }[CODE] || CODE;
      /* scripts that drew before the dictionaries arrived (dates, units) draw again in the language */
      setTimeout(function () { try { d.dispatchEvent(new Event('ek-tr-ready')); } catch (e) { } }, 0);
      function run() {
        walk(d.body); title(); fixdir(); globe(); de.classList.remove('ek-tr-wait');
        /* a page script that sets its title after load (the homepage's own docTitle) is put back in the language */
        try { var tt = d.querySelector('title'); if (tt) new MutationObserver(title).observe(tt, { childList: true, characterData: true, subtree: true }); } catch (e) { }
        new MutationObserver(function (ms) {
          for (var i = 0; i < ms.length; i++) {
            var m = ms[i];
            if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) queue(m.addedNodes[j]); }
            else if (m.type === 'characterData') queue(m.target);
            else if (m.type === 'attributes' && m.target) queue(m.target);
          }
        }).observe(d.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
      }
      if (d.body) run(); else d.addEventListener('DOMContentLoaded', run);
    }).catch(function () { de.classList.remove('ek-tr-wait'); });
  }
})();
