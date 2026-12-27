/* entekhab.net — site chrome runtime (no dependencies).
   Author: Omid Dabbaghchi Mokri.
   Language labels for header/footer, mega menus, mobile "all sections" sheet, search, active links, app prompts. */
/* In-app notifications and the app's own alarm sound (owner 2026-12-05).
   "When someone in the app turns alerts on, the app itself has to show the notification, and the alarm has to be
   theirs to set in My space, so it does not sound like everything else on the phone, without taking room there."
   The Android app is a WebView, and a WebView has no Notification API: every alert on the site (price alerts, the
   calendar's reminders, My space) asked `window.Notification`, found nothing, and stayed silent. So where the API is
   missing, this provides it: the same constructor, permission and requestPermission the site already calls, drawn as
   a banner at the top of the page with the chosen sound. Nothing else had to change. It shows while the app is open;
   a closed app runs no page, so it cannot ring, and the confirmation says exactly that.
   Browsers that have the real API keep it untouched. The text of a banner is always written as text, never markup.
   window.ekAlarm: get() · set({s,v,n,vib}) · play(name?) · sounds · mount(el) · show(title, body, tag) */
(function () {
  'use strict';
  var w = window, d = document, KEY = 'ek_alarm', PKEY = 'ek_ntp';
  /* each sound is a few notes: [frequency Hz, start s, length s, wave] */
  var SOUNDS = {
    chime: [[880, 0, .2, 'sine'], [1174.66, .17, .34, 'sine']],
    bell: [[1318.5, 0, .7, 'triangle'], [2637, 0, .35, 'sine']],
    pulse: [[1000, 0, .09, 'square'], [1000, .16, .09, 'square'], [1000, .32, .09, 'square']],
    rise: [[523.25, 0, .12, 'sine'], [659.25, .11, .12, 'sine'], [783.99, .22, .12, 'sine'], [1046.5, .33, .3, 'sine']],
    soft: [[440, 0, .5, 'sine'], [554.37, .22, .6, 'sine']],
    off: []
  };
  var ORDER = ['chime', 'bell', 'pulse', 'rise', 'soft', 'off'];
  var TX = {
    fa: { t: 'صدای هشدار برنامه', chime: 'زنگ دوتایی', bell: 'ناقوس', pulse: 'سه بوق', rise: 'بالارونده', soft: 'ملایم', off: 'بی‌صدا', test: 'امتحان', vol: 'بلندی', rep: 'تکرار', vib: 'لرزش', on: 'اعلان‌های درون‌برنامه روشن شد. تا وقتی برنامه باز است، هشدارها همین بالا نمایش داده می‌شوند.', x: 'بستن' },
    ckb: { t: 'دەنگی ئاگاداریی بەرنامە', chime: 'زەنگی دووانە', bell: 'ناقووس', pulse: 'سێ بیپ', rise: 'بەرزبووەوە', soft: 'نەرم', off: 'بێ دەنگ', test: 'تاقیکردنەوە', vol: 'بەرزی', rep: 'دووبارە', vib: 'لەرزین', on: 'ئاگادارییەکانی ناو بەرنامە چالاک کران. تا بەرنامەکە کراوە بێت، ئاگادارییەکان هەر لێرە لە سەرەوە پیشان دەدرێن.', x: 'داخستن' },
    en: { t: 'App alarm sound', chime: 'Two-tone chime', bell: 'Bell', pulse: 'Three beeps', rise: 'Rising', soft: 'Soft', off: 'Silent', test: 'Test', vol: 'Volume', rep: 'Repeat', vib: 'Vibrate', on: 'In-app notifications are on. While the app is open, alerts appear here at the top.', x: 'Close' }
  };
  function L() { var l = d.documentElement.lang || 'fa'; return TX[l] || TX.en; }
  function get() {
    var c = {}; try { c = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { }
    return { s: SOUNDS.hasOwnProperty(c.s) ? c.s : 'chime', v: typeof c.v === 'number' && c.v >= 0 && c.v <= 1 ? c.v : .8, n: c.n === 2 || c.n === 3 ? c.n : 1, vib: c.vib === 0 ? 0 : 1 };
  }
  function set(p) { var c = get(), k; for (k in p) if (c.hasOwnProperty(k)) c[k] = p[k]; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { } return get(); }
  /* sound: one AudioContext, opened by the first touch (a page may not start audio on its own) */
  var AC = null;
  function ctx() { if (!AC) { var C = w.AudioContext || w.webkitAudioContext; if (!C) return null; try { AC = new C(); } catch (e) { return null; } } if (AC.state === 'suspended') { try { AC.resume(); } catch (e) { } } return AC; }
  function unlock() { ctx(); d.removeEventListener('pointerdown', unlock, true); d.removeEventListener('keydown', unlock, true); }
  d.addEventListener('pointerdown', unlock, true); d.addEventListener('keydown', unlock, true);
  function play(name) {
    var c = get(), notes = SOUNDS[SOUNDS.hasOwnProperty(name) ? name : c.s], a = ctx(); if (!a || !notes.length || c.v <= 0) return;
    var span = 0, i, r; for (i = 0; i < notes.length; i++) span = Math.max(span, notes[i][1] + notes[i][2]);
    for (r = 0; r < c.n; r++) for (i = 0; i < notes.length; i++) {
      var n = notes[i], t0 = a.currentTime + .03 + r * (span + .25) + n[1], o = a.createOscillator(), g = a.createGain();
      o.type = n[3]; o.frequency.value = n[0];
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(.0002, c.v * (n[3] === 'square' ? .16 : .4)), t0 + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + n[2]);
      o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + n[2] + .03);
    }
  }
  /* the banner */
  var CSS = '#ekn{position:fixed;z-index:2147483000;top:calc(8px + env(safe-area-inset-top));left:8px;right:8px;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;font-family:var(--ek-font,Vazirmatn,system-ui,sans-serif)}' +
    '#ekn .ekn-c{pointer-events:auto;box-sizing:border-box;width:min(100%,440px);display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 10px;align-items:start;padding:12px 12px 12px 14px;border-radius:18px;color:#fff;background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.02)),rgba(9,9,14,.96);box-shadow:inset 0 0 0 1px rgba(255,207,107,.5),0 18px 44px rgba(0,0,0,.6);animation:ekn-in .35s cubic-bezier(.2,.8,.2,1)}' +
    '#ekn .ekn-i{grid-row:1/3;font-size:1.3rem;line-height:1.4}#ekn b{font-size:.95rem;font-weight:800;line-height:1.6;overflow-wrap:anywhere}#ekn p{grid-column:2;margin:0;font-size:.88rem;line-height:1.8;color:rgba(255,255,255,.82);white-space:pre-line;overflow-wrap:anywhere}' +
    '#ekn button{grid-row:1/3;grid-column:3;width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;font-size:1rem;cursor:pointer}' +
    '@keyframes ekn-in{from{opacity:0;transform:translateY(-14px)}}@media (prefers-reduced-motion:reduce){#ekn .ekn-c{animation:none}}' +
    '.ek-al{margin:0 0 12px;border:1px solid rgba(255,255,255,.1);border-radius:14px;background:rgba(255,255,255,.03);font-size:.9rem}.ek-al summary{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;cursor:pointer;list-style:none;font-weight:700}.ek-al summary::-webkit-details-marker{display:none}.ek-al summary span{margin-inline-start:auto;font-weight:500;opacity:.7}' +
    '.ek-al-b{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center;padding:4px 14px 14px}.ek-al-b label{display:inline-flex;align-items:center;gap:6px}.ek-al-b select,.ek-al-b button{height:40px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:#0a0a0c;color:inherit;font:inherit}.ek-al-b input[type=range]{width:120px}';
  function host() {
    var h = d.getElementById('ekn'); if (h) return h;
    var s = d.createElement('style'); s.textContent = CSS; d.head.appendChild(s);
    h = d.createElement('div'); h.id = 'ekn'; h.setAttribute('role', 'status'); h.setAttribute('aria-live', 'polite'); (d.body || d.documentElement).appendChild(h); return h;
  }
  function show(title, body, tag) {
    var h = host(), c = d.createElement('div'), i = d.createElement('span'), b = d.createElement('b'), p = d.createElement('p'), x = d.createElement('button'), old;
    if (tag) { old = h.querySelector('[data-tag="' + String(tag).replace(/[^\w.:-]/g, '') + '"]'); if (old) old.remove(); c.setAttribute('data-tag', String(tag).replace(/[^\w.:-]/g, '')); }
    c.className = 'ekn-c'; i.className = 'ekn-i'; i.textContent = '🔔'; b.textContent = String(title == null ? '' : title).slice(0, 140); p.textContent = String(body == null ? '' : body).slice(0, 600);
    x.type = 'button'; x.textContent = '✕'; x.setAttribute('aria-label', L().x); x.onclick = function () { c.remove(); };
    c.appendChild(i); c.appendChild(b); c.appendChild(x); c.appendChild(p); h.insertBefore(c, h.firstChild);
    while (h.children.length > 4) h.lastChild.remove();
    setTimeout(function () { c.remove(); }, 15000);
    play(); if (get().vib && navigator.vibrate) { try { navigator.vibrate([180, 90, 180]); } catch (e) { } }
  }
  /* the setting: one closed line in My space, opened only by whoever wants to change it */
  function mount(el) {
    if (!el) return; var t = L(), c = get(), i, h = '';
    for (i = 0; i < ORDER.length; i++) h += '<option value="' + ORDER[i] + '"' + (c.s === ORDER[i] ? ' selected' : '') + '>' + t[ORDER[i]] + '</option>';
    el.innerHTML = '<details class="ek-al"><summary>🔔 ' + t.t + '<span data-al="cur">' + t[c.s] + '</span></summary><div class="ek-al-b">' +
      '<select data-al="s" aria-label="' + t.t + '">' + h + '</select><button type="button" data-al="t">▶ ' + t.test + '</button>' +
      '<label>' + t.vol + ' <input type="range" data-al="v" min="0" max="1" step="0.05" value="' + c.v + '"></label>' +
      '<label>' + t.rep + ' <select data-al="n"><option' + (c.n === 1 ? ' selected' : '') + '>1</option><option' + (c.n === 2 ? ' selected' : '') + '>2</option><option' + (c.n === 3 ? ' selected' : '') + '>3</option></select></label>' +
      '<label><input type="checkbox" data-al="vib"' + (c.vib ? ' checked' : '') + '> ' + t.vib + '</label></div></details>';
    var q = function (k) { return el.querySelector('[data-al="' + k + '"]'); };
    q('s').onchange = function () { set({ s: this.value }); q('cur').textContent = L()[this.value]; play(); };
    q('t').onclick = function () { play(); };
    q('v').onchange = function () { set({ v: +this.value }); play(); };
    q('n').onchange = function () { set({ n: +this.value }); };
    q('vib').onchange = function () { set({ vib: this.checked ? 1 : 0 }); };
  }
  w.ekAlarm = { get: get, set: set, play: play, sounds: ORDER.slice(), mount: mount, show: show };
  if (!('Notification' in w)) {
    var N = function (title, o) { show(title, o && o.body, o && o.tag); this.close = function () { }; };
    Object.defineProperty(N, 'permission', { get: function () { try { return localStorage.getItem(PKEY) === 'granted' ? 'granted' : 'default'; } catch (e) { return 'default'; } } });
    N.requestPermission = function (cb) {
      var was = N.permission; try { localStorage.setItem(PKEY, 'granted'); } catch (e) { }
      if (was !== 'granted') show('entekhab.net', L().on, 'ek-ntp');
      if (typeof cb === 'function') cb('granted'); return Promise.resolve('granted');
    };
    N.ekInApp = true; w.Notification = N;
  }
  function boot() {
    var b = d.getElementById('ekAlarmBox'); mount(b);
    /* the page may set its language after this ran (a saved Kurdish choice): redraw the line in that language */
    if (b && w.MutationObserver) new MutationObserver(function () { if (!b.querySelector('details[open]')) mount(b); }).observe(d.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();
})();
/* Broken images: an image whose source is gone (expired news CDN, missing archive file) is hidden instead of
   showing a broken icon; if it was the only thing inside a link/figure "thumb" wrapper, the wrapper is hidden too.
   Capture-phase listener catches lazy images that fail later; the scan catches ones that failed before this ran. */
(function () {
  function gone(im) {
    if (!im || im.tagName !== 'IMG' || im.dataset.ekBroken) return;
    im.dataset.ekBroken = '1';
    im.style.display = 'none';
    var p = im.parentElement;
    if (p && p !== document.body && p.children.length === 1 && !(p.textContent || '').trim() &&
        /(^|\s)(img|thumb|pic|photo|media|cover)\b|FIGURE|PICTURE/i.test((p.className || '') + ' ' + p.tagName)) p.style.display = 'none';
  }
  window.__ekImgGone = gone;
  document.addEventListener('error', function (ev) { gone(ev.target); }, true);
  function scan() {
    var a = document.images;
    for (var i = 0; i < a.length; i++) { var im = a[i]; if (im.complete && im.getAttribute('src') && im.naturalWidth === 0) gone(im); }
  }
  scan(); window.addEventListener('load', scan);
})();
/* The currency the site's coin prices are shown in: the US dollar (USD, the default) or tether (USDT).
   Coin prices come from Binance's USDT markets; in dollars each is × the dollar value of one tether
   (data/fx/latest.json "usdt", exchange-api, refreshed every 6 hours and kept in this browser). The choice is kept in
   this browser (ek_unit); the menu's USD | USDT row and /market's currency menu set it.
   window.ekUnit: get() 'USD'|'USDT' · set(u) · px(usdtPrice) → shown value · fmt(usdtPrice) → '$51,020' or '₮51,112'
   · rate() dollars per tether · on(fn) */
(function () {
  'use strict';
  var K = 'ek_unit', KR = 'ek_usdt', L = [], rate = 1, asked = false;
  function g(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function s(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function cached() { try { var o = JSON.parse(g(KR) || 'null'); return o && o.v > 0.9 && o.v < 1.1 && o.t > 0 ? o : null; } catch (e) { return null; } }
  var C = cached(); if (C) rate = C.v;
  function tell() {
    var u = get();
    L.slice().forEach(function (f) { try { f(u); } catch (e) { } });
    try { document.dispatchEvent(new CustomEvent('ek-unit', { detail: u })); } catch (e) { }
  }
  function load() {
    if (asked) return; asked = true;
    var c = cached(); if (c && Date.now() - c.t < 6 * 36e5) return;
    if (!window.fetch) return;
    fetch('/data/fx/latest.json?v=' + Math.floor(Date.now() / 36e5)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var v = j && +j.usdt; if (!(v > 0.9 && v < 1.1)) return;
      var ch = Math.abs(v - rate) > 1e-9; rate = v; s(KR, JSON.stringify({ v: v, t: Date.now() })); if (ch && get() === 'USD') tell();
    }, function () { });
  }
  function get() { return g(K) === 'USDT' ? 'USDT' : 'USD'; }
  function set(u) { u = u === 'USDT' ? 'USDT' : 'USD'; var was = get(); s(K, u); if (u !== was) tell(); }
  function px(p) { load(); return get() === 'USD' ? p * rate : p; }
  function num(v, dg) { return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: dg != null ? dg : v >= 1000 ? 0 : v >= 1 ? 2 : v >= 0.01 ? 5 : 8 }); }
  function fmt(p, dg) { var v = px(+p); return (get() === 'USD' ? '$' : '₮') + num(v, dg); }
  window.ekUnit = { get: get, set: set, px: px, fmt: fmt, num: num, rate: function () { load(); return rate; }, on: function (f) { L.push(f); } };
  window.addEventListener('storage', function (e) { if (e.key === K) tell(); });
})();
(function () {
  'use strict';
  /* Android app 1.5.0 and older, two faults of its own that only the site can cure on a phone that has it (Omid Dabbaghchi Mokri):
     1. a file on entekhab.net is handed to Android, and Android hands it straight back to the app, over and over. The page therefore
        fetches the newer app itself and saves it with the app's own «Save as» window; the person opens it from the Files app;
     2. it reads a file the page has made (picture, CSV, backup) with fetch('blob:…'), which the page's security rule refuses. */
  var d = document, ua = navigator.userAgent || '';
  var OLD = (function () { var m = ua.match(/EntekhabApp\/(\d+)\.(\d+)/); return !!m && (+m[1] < 1 || (+m[1] === 1 && +m[2] < 6)); })();
  function say(o) { var l; try { l = localStorage.getItem('ck_lang'); } catch (e) { } window.alert(o[l] || o[d.documentElement.getAttribute('lang')] || o.fa); }
  if (OLD) {
    d.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || !/^https?:$/.test(a.protocol) || !/^(www\.)?entekhab\.net$/.test(a.hostname) || !/\.(apk|exe|msi|zip|xpi)$/i.test(a.pathname)) return;
      e.preventDefault(); if (window.__ekApk) return;
      if (!/^\/app\/[\w.-]+\.apk$/.test(a.pathname)) {
        return say({ fa: 'این فایل برای کامپیوتر است. entekhab.net را در مرورگر کامپیوتر باز کنید.', ckb: 'ئەم فایلە بۆ کۆمپیوتەرە. entekhab.net لە وێبگەڕی کۆمپیوتەر بکەرەوە.', en: 'This file is for a computer. Open entekhab.net in the browser of your computer.' });
      }
      window.__ekApk = 1;
      fetch(a.pathname).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
        say({ fa: 'نسخهٔ تازه آماده است. در پنجرهٔ بعد «ذخیره» را بزنید، سپس فایل را از برنامهٔ Files، پوشهٔ Downloads، باز کنید تا نصب شود.', ckb: 'وەشانی نوێ ئامادەیە. لە پەنجەرەی داهاتوو «پاشەکەوت» دابگرە، پاشان فایلەکە لە ئەپی Files، بوخچەی Downloads، بکەرەوە تا دابمەزرێت.', en: 'The new version is ready. Press Save in the next window, then open the file from the Files app, folder Downloads, to install it.' });
        var u = URL.createObjectURL(new Blob([b], { type: 'application/vnd.android.package-archive' })), x = d.createElement('a');
        x.href = u; x.download = a.pathname.split('/').pop(); d.body.appendChild(x); x.click(); x.remove(); setTimeout(function () { URL.revokeObjectURL(u); window.__ekApk = 0; }, 4000);
      }).catch(function () { window.__ekApk = 0; say({ fa: 'دریافت نشد؛ اینترنت را ببینید و دوباره بزنید.', ckb: 'وەرنەگیرا؛ ئینتەرنێت بپشکنە و دووبارە لێی بدە.', en: 'The download failed; check your connection and press again.' }); });
    }, true);
    (function () {
      var U = window.URL, F = window.fetch, keep = {}; if (!U || !U.createObjectURL || !F || !window.Response) return;
      var mk = U.createObjectURL, rm = U.revokeObjectURL;
      U.createObjectURL = function (o) { var u = mk.apply(U, arguments); if (o instanceof Blob) keep[u] = o; return u; };
      U.revokeObjectURL = function (u) { rm.apply(U, arguments); if (keep[u]) setTimeout(function () { delete keep[u]; }, 60000); };
      window.fetch = function (x) { var b = typeof x === 'string' && keep[x]; return b ? Promise.resolve(new Response(b)) : F.apply(window, arguments); };
    })();
  }
})();
(function () {
  'use strict';
  var d = document, de = d.documentElement, H = d.getElementById('ekh'), F = d.getElementById('ekf'), B = d.getElementById('ekb');
  if (!H) return;
  var ls = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  /* clickjacking protection: GitHub Pages cannot send X-Frame-Options / frame-ancestors */
  /* one exception: the site's own TV page (/tv/) shows site pages in a frame of its own */
  var TVF = false; try { TVF = window.top !== window.self && window.top.location.origin === location.origin && /^\/tv\//.test(window.top.location.pathname); } catch (e) { }
  /* …and Telegram in a browser (web.telegram.org) shows the bot's pages in a frame: only when it is itself the frame's only parent (Omid Dabbaghchi Mokri) */
  var TGF = false; try { var ao = location.ancestorOrigins; TGF = window.parent === window.top && window.top !== window.self && (ao ? ao.length === 1 && ao[0] === 'https://web.telegram.org' : /^https:\/\/web\.telegram\.org\//.test(d.referrer)); } catch (e) { }
  if (TVF) de.classList.add('ek-tvf');
  else if (TGF) de.classList.add('ek-tgf');
  else if (window.top !== window.self) { try { window.top.location.href = location.href; } catch (e) { d.body && (d.body.style.display = 'none'); } }
  /* inside one of the apps (Android, Windows, or the iPhone/desktop web app): no "get the app" prompts */
  var UA = navigator.userAgent || '', APP = /EntekhabApp|EntekhabWin/i.test(UA) || navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (APP) de.classList.add('ek-app');
  var X = function (n) { var m = { close: '<path d="M6 6l12 12M18 6 6 18"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2"/>', swords: '<path d="M3 3h4l10 10"/><path d="m14.5 15.5 2.5 2.5"/><path d="M21 3h-4L7 13"/><path d="m9.5 15.5-2.5 2.5"/><path d="m5 15 4 4"/><path d="m19 15-4 4"/><path d="m3.5 20.5 2-2"/><path d="m20.5 20.5-2-2"/>', down: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>' }; return '<svg class="ek-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + m[n] + '</svg>'; };
  var tri = function (fa, ckb, en, tag, cls) { tag = tag || 'span'; return '<' + tag + ' class="ek-i' + (cls ? ' ' + cls : '') + '" data-fa="' + fa + '" data-ckb="' + ckb + '" data-en="' + en + '">' + fa + '</' + tag + '>'; };

  /* ---------- language ---------- */
  /* Arabic: English labels, translated by ar.js. The live market's 43 other languages (/market/<code>/, html lang="de",
     "ja" …): English labels too — the site's menus exist in its four languages only */
  var cur = function () { var l = (de.getAttribute('lang') || 'fa').toLowerCase(); return (l.indexOf('ckb') === 0 || l === 'ku') ? 'ckb' : l.indexOf('fa') === 0 ? 'fa' : 'en'; };
  /* the switch marks the page's language only when it is one of the site's four */
  var known = function () { var l = (de.getAttribute('lang') || 'fa').toLowerCase(); return /^(fa|ckb|ku|en|ar)\b/.test(l); };
  var chromeLang = null;
  function label(l) {
    chromeLang = l;
    /* the menus' language, for what follows it (the assistant, assets/ask.js) */
    if (window.EKCL !== l) { window.EKCL = l; try { window.dispatchEvent(new Event('ek-clang')); } catch (e) { } }
    var all = d.querySelectorAll('.ek-i'), i, v;
    for (i = 0; i < all.length; i++) { v = all[i].getAttribute('data-' + l); if (v != null && all[i].textContent !== v) all[i].textContent = v; }
    var ar = d.querySelectorAll('[data-a' + l + ']');
    for (i = 0; i < ar.length; i++) { v = ar[i].getAttribute('data-a' + l); ar[i].setAttribute('aria-label', v); ar[i].setAttribute('title', v); }
    var bs = d.querySelectorAll('#langs button,#eks .ek-lang button');
    for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', known() && bs[i].getAttribute('data-l') === l);
    var sk = d.querySelector('.ek-skip'); if (sk) sk.textContent = sk.getAttribute('data-' + l) || { fa: 'پرش به محتوا', ckb: 'بازدان بۆ ناوەڕۆک', en: 'Skip to content' }[l];   /* data-en holds a language copy's own words */
    var q = d.querySelector('#ekq input'); if (q) q.placeholder = PH[l];
  }
  var PH = { fa: 'جستجو در مطالب، کوین‌ها و اصطلاحات…', ckb: 'گەڕان لە بابەت، دراو و زاراوەکان…', en: 'Search posts, coins and terms…' };
  /* pages with their own i18n (homepage, tool pages) switch <html lang>; we follow it */
  /* decided at click time, not at load: a page's own runtime may register after this deferred script */
  function pageI18nNow() { return !!(window.uiLang || window.I18N || d.querySelector('[data-t],[data-i]')); }
  try { new MutationObserver(function () { label(cur()); }).observe(de, { attributes: true, attributeFilter: ['lang'] }); } catch (e) { }
  function setLang(l) {
    if (pageI18nNow()) return; // the page's own handler on #langs does the work and changes <html lang>
    if (typeof window.EKSET === 'function') { window.EKSET(l); return; }  // static-page runtime missed the click
    var alt = d.querySelector('link[rel="alternate"][hreflang="' + l + '"]'), href = alt && alt.getAttribute('href');
    ls.set('ck_lang', l);
    if (href) { try { var u = new URL(href, location.href); if (u.pathname !== location.pathname) { location.href = u.href; return; } } catch (e) { } }
    label(l);
    /* nothing on this page follows the language (Persian-only content, e.g. the academy lessons):
       say so instead of leaving a translated menu over untranslated text */
    if (l !== 'fa') setTimeout(function () {
      /* a page handler registered after ours has had its turn by now; only if <html lang> did not move
         and the page carries no per-language copies is it really untranslated */
      if (cur() !== l && !d.querySelector('[data-lang]:not(#ekh):not(#ekf):not(#ekb)')) noCopy(l);
    }, 700);
  }
  function noCopy(l) {
    var m = { ckb: 'ئەم پەڕەیە هێشتا تەنها بە فارسییە؛ مێنوو و بەشە گشتییەکان گۆڕدران.', en: 'This page is only in Persian for now; the menus and shared parts switched to English.' }[l];
    var t = d.getElementById('ek-nocopy');
    if (!t) { t = d.createElement('div'); t.id = 'ek-nocopy'; t.className = 'ek-rd-toast'; t.setAttribute('role', 'status'); d.body.appendChild(t); }
    t.setAttribute('dir', l === 'en' ? 'ltr' : 'rtl'); t.textContent = m; t.classList.add('on');
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 5000);
  }
  var LG = d.getElementById('langs');
  if (LG) LG.addEventListener('click', function (e) { var b = e.target.closest('button[data-l]'); if (b) setLang(b.getAttribute('data-l')); });

  /* ---------- mega menus ---------- */
  var mis = [].slice.call(H.querySelectorAll('.ek-mi')), tOpen = null, tClose = null;
  function shut(ex) { mis.forEach(function (m) { if (m !== ex) { m.classList.remove('open'); m.querySelector('.ek-mt').setAttribute('aria-expanded', 'false'); } }); }
  function open(m) { shut(m); m.classList.add('open'); m.querySelector('.ek-mt').setAttribute('aria-expanded', 'true'); }
  var hover = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  mis.forEach(function (m) {
    var bt = m.querySelector('.ek-mt');
    if (hover) {
      m.addEventListener('mouseenter', function () { clearTimeout(tClose); clearTimeout(tOpen); tOpen = setTimeout(function () { open(m); }, 70); });
      m.addEventListener('mouseleave', function () { clearTimeout(tOpen); tClose = setTimeout(function () { m.classList.remove('open'); bt.setAttribute('aria-expanded', 'false'); }, 220); });
    }
    bt.addEventListener('click', function (e) { e.stopPropagation(); if (m.classList.contains('open')) shut(); else open(m); });
    bt.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); open(m); var f = m.querySelector('.ek-it'); f && f.focus(); } });
    m.addEventListener('focusout', function (e) { if (!m.contains(e.relatedTarget)) { m.classList.remove('open'); bt.setAttribute('aria-expanded', 'false'); } });
  });
  d.addEventListener('click', function (e) { if (!e.target.closest('.ek-mi')) shut(); });
  d.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { var o = H.querySelector('.ek-mi.open'); shut(); if (o) o.querySelector('.ek-mt').focus(); closeSheet(); closeSearch(); }
    if (e.key === '/' && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea|select/i.test((e.target.tagName || '')) && !e.target.isContentEditable) { e.preventDefault(); openSearch(); }
  });
  addEventListener('scroll', function () { H.classList.toggle('ek-sc', scrollY > 4); }, { passive: true });

  /* ---------- active links ---------- */
  var path = location.pathname.replace(/index\.html$/, '');
  function score(href) {
    if (!href || href.charAt(0) === '#' || /^https?:|^mailto:/.test(href)) return 0;
    if (href.indexOf('#') > 0) return 0;
    var u = href.split('?')[0];
    if (u === '/') return path === '/' ? 1 : 0;
    var p = path.replace(/^\/(en|ckb)\//, '/');
    return p.indexOf(u) === 0 ? u.length : 0;
  }
  function markActive(scope, sel) {
    var best = null, bs = 0;
    [].forEach.call(scope.querySelectorAll(sel), function (a) { var s = score(a.getAttribute('href')); if (s > bs) { bs = s; best = a; } });
    if (best) { best.classList.add('on'); best.setAttribute('aria-current', 'page'); var mi = best.closest('.ek-mi'); if (mi) { mi.classList.add('on'); var mt = mi.querySelector('.ek-mt'); if (mt) mt.classList.add('ekg', 'ekg-pill'); } }
  }
  markActive(H, '.ek-it,.ek-ml');
  if (B) markActive(B, '.ek-tab');

  /* ---------- "all sections" sheet (mobile) ---------- */
  var S = null, Q = null;
  function buildSheet() {
    S = d.createElement('div'); S.id = 'eks'; S.setAttribute('role', 'dialog'); S.setAttribute('aria-modal', 'true');
    var h = '<div class="ek-bd" data-x></div><div class="ek-sh"><div class="ek-grab"></div><div class="ek-hd">' + tri('همهٔ بخش‌ها', 'هەموو بەشەکان', 'All sections', 'b') +
      '<button class="ek-x" type="button" data-x aria-label="close">' + X('close') + '</button></div>';
    var battle = H.querySelector('.ek-ml.ek-hot');
    mis.forEach(function (m, i) {
      h += '<h4>' + m.querySelector('.ek-mt .ek-i').outerHTML + '</h4><div class="ek-tiles">';
      if (i === 0 && battle) h += '<a class="ek-tile ek-hot" href="' + battle.getAttribute('href') + '">' + X('swords') + battle.querySelector('.ek-i').outerHTML + '</a>';
      [].forEach.call(m.querySelectorAll('.ek-it'), function (a) {
        var t = a.querySelector('.ek-tt').cloneNode(true); t.className = 'ek-i';
        h += '<a class="ek-tile" href="' + a.getAttribute('href') + '"' + (a.target ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + a.querySelector('.ek-ic').innerHTML + t.outerHTML + '</a>';
      });
      h += '</div>';
    });
    var soc = F && F.querySelector('.ekf-soc'), apps = F && F.querySelector('.ekf-apps');
    if (soc) h += '<h4>' + F.querySelector('.ekf-h').outerHTML + '</h4><div class="ek-socs">' + soc.innerHTML + '</div>';
    h += '<h4>' + tri('زبان و اپلیکیشن', 'زمان و ئەپ', 'Language & app') + '</h4><div class="ek-row"><div class="ek-lang"><button type="button" data-l="ckb" lang="ckb">کوردی</button><button type="button" data-l="fa" lang="fa">فارسی</button>' + (d.querySelector('#langs button[data-l="ar"]:not([hidden])') || (function () { try { return localStorage.getItem('ek_ar_test') === '1'; } catch (e) { return false; } })() ? '<button type="button" data-l="ar" lang="ar">العربية</button>' : '') + '<button type="button" data-l="en" lang="en">English</button></div>' +
      '<div class="ek-cur" role="group" translate="no" aria-label="' + tri('واحد قیمت', 'یەکەی نرخ', 'Price currency') + '"><button type="button" data-u="USD">$ USD</button><button type="button" data-u="USDT">₮ USDT</button></div>' +
      (apps ? '<div class="ekf-apps">' + apps.innerHTML + '</div>' : '') + '</div></div>';
    S.innerHTML = h; d.body.appendChild(S);
    function curMark() { var u = window.ekUnit ? ekUnit.get() : 'USD'; [].forEach.call(S.querySelectorAll('.ek-cur button'), function (b) { var on = b.getAttribute('data-u') === u; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
    curMark(); d.addEventListener('ek-unit', curMark);
    S.addEventListener('click', function (e) {
      if (e.target.closest('[data-x]')) { closeSheet(); return; }
      var cu = e.target.closest('.ek-cur button[data-u]');
      if (cu) { if (window.ekUnit) ekUnit.set(cu.getAttribute('data-u')); curMark(); return; }
      var b = e.target.closest('.ek-lang button[data-l]');
      if (b) { var hb = d.querySelector('#langs button[data-l="' + b.getAttribute('data-l') + '"]'); hb && hb.click(); return; }
      if (e.target.closest('a')) closeSheet();
    });
    /* swipe down to close */
    var sh = S.querySelector('.ek-sh'), y0 = null, dy = 0;
    sh.addEventListener('touchstart', function (e) { if (sh.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
    sh.addEventListener('touchmove', function (e) { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy > 0) sh.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    sh.addEventListener('touchend', function () { if (y0 == null) return; sh.style.transform = ''; if (dy > 90) closeSheet(); y0 = null; });
    markActive(S, '.ek-tile');
    label(chromeLang || cur());
  }
  var lastFocus = null;
  function openSheet() { if (!S) buildSheet(); lastFocus = d.activeElement; S.classList.add('open'); d.body.style.overflow = 'hidden'; setTimeout(function () { var x = S.querySelector('.ek-x'); x && x.focus(); }, 60); }
  function closeSheet() { if (!S || !S.classList.contains('open')) return; S.classList.remove('open'); d.body.style.overflow = ''; lastFocus && lastFocus.focus && lastFocus.focus(); }
  if (B) B.addEventListener('click', function (e) { if (e.target.closest('.ek-all')) { e.preventDefault(); openSheet(); } });

  /* ---------- «Markets» tab (phone): two choices (owner approved the preview 2026-12-21; Omid Dabbaghchi Mokri) ----------
     The tab used to open the smart dashboard only; now a small sheet offers the smart dashboard and the live market.
     The link itself still points at /dashboard/, so without this script the tab works as before. */
  var MK = B && B.querySelector('.ek-tab[href="/dashboard/"]'), M = null;
  if (MK && /^\/(?:en\/|ckb\/|krd\/(?:kmr\/)?)?market\//.test(location.pathname)) { MK.classList.add('on'); MK.setAttribute('aria-current', 'page'); }
  function buildMk() {
    var icoM = '<svg class="ek-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16"/><path d="M7 15l3-4 3 2 4-6"/><path d="M8 6v3M12 8v4M16 5v4" opacity=".6"/></svg>';
    var icoD = MK.querySelector('svg') ? MK.querySelector('svg').outerHTML : '';
    M = d.createElement('div'); M.id = 'ekmk';   /* its own id: #ekm is the site menu (assets/ui2.js); sharing it broke that menu (Omid Dabbaghchi Mokri, 2026-12-22) */ M.setAttribute('role', 'dialog'); M.setAttribute('aria-modal', 'true');
    M.innerHTML = '<div class="ek-bd" data-x></div><div class="ek-msh">' + tri('بازار', 'بازاڕ', 'Markets', 'h6') +
      '<a href="/dashboard/"><i>' + icoD + '</i><span>' + tri('داشبورد هوشمند بازار', 'داشبۆردی زیرەکی بازاڕ', 'Smart market dashboard', 'b') + tri('رژیم بازار، ترس و طمع، ریسک و نبض کل بازار', 'ڕژێمی بازاڕ، ترس و تەماع، مەترسی و لێدانی بازاڕ', 'Market regime, fear & greed, risk and breadth', 'small') + '</span></a>' +
      '<a href="/market/"><i>' + icoM + '</i><span>' + tri('بازار زنده', 'بازاڕی زیندوو', 'Live market', 'b') + tri('چارت حرفه‌ای، اندیکاتورها، ابزار رسم و هشدار', 'چارتی پیشەیی، ئیندیکاتۆر، ئامرازی کێشان و ئاگادارکەرەوە', 'Pro chart, indicators, drawing tools and alerts', 'small') + '</span></a></div>';
    d.body.appendChild(M);
    M.addEventListener('click', function (e) { if (e.target.closest('[data-x]') || e.target.closest('a')) closeMk(); });
    markActive(M, '.ek-msh a');
    label(chromeLang || cur());
  }
  function openMk() { if (!M) buildMk(); M.setAttribute('dir', cur() === 'en' ? 'ltr' : 'rtl'); M.classList.add('open'); MK.setAttribute('aria-expanded', 'true'); de.classList.add('ek-mko'); setTimeout(function () { var a = M.querySelector('.ek-msh a'); a && a.focus(); }, 60); }
  function closeMk() { if (!M || !M.classList.contains('open')) return; M.classList.remove('open'); MK.setAttribute('aria-expanded', 'false'); de.classList.remove('ek-mko'); }
  if (MK) {
    MK.setAttribute('aria-haspopup', 'dialog'); MK.setAttribute('aria-expanded', 'false');
    MK.addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (M && M.classList.contains('open')) closeMk(); else openMk(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMk(); });
  }

  /* ---------- search ---------- */
  function buildSearch() {
    Q = d.createElement('div'); Q.id = 'ekq'; Q.setAttribute('role', 'dialog'); Q.setAttribute('aria-modal', 'true');
    Q.innerHTML = '<div class="ek-bd" data-x></div><form role="search" action="/" method="get"><input type="search" name="q" autocomplete="off" enterkeyhint="search" maxlength="80" aria-label="search">' +
      '<button type="submit">' + X('search') + '</button></form><div class="ek-qh"><a href="/?q=BTC">BTC</a><a href="/?q=ETH">ETH</a><a href="/?q=هاوینگ">هاوینگ</a><a href="/glossary/">' +
      tri('واژه‌نامه', 'فەرهەنگ', 'Glossary') + '</a><a href="/coins/">' + tri('کوین‌ها', 'دراوەکان', 'Coins') + '</a></div>';
    d.body.appendChild(Q);
    Q.addEventListener('click', function (e) { if (e.target.closest('[data-x]')) closeSearch(); });
    Q.querySelector('form').addEventListener('submit', function (e) {
      var v = (Q.querySelector('input').value || '').trim().slice(0, 80);
      if (!v) { e.preventDefault(); return; }
      if (path === '/' && typeof window.ekSearch === 'function') { e.preventDefault(); window.ekSearch(v); closeSearch(); }
    });
    label(chromeLang || cur());
  }
  function openSearch() { if (!Q) buildSearch(); Q.classList.add('open'); setTimeout(function () { Q.querySelector('input').focus(); }, 30); }
  function closeSearch() { if (Q) Q.classList.remove('open'); }
  var sb = H.querySelector('.ek-sb'); if (sb) sb.addEventListener('click', openSearch);
  window.ekChrome = { openSearch: openSearch, openSheet: openSheet, label: label };

  /* ---------- read aloud: everything happens on the visitor's command ----------
     header button -> menu (whole page / pick a section), selecting text -> a speaker bubble,
     Alt+R reads the selection or the page (or pauses), Esc stops. The engine (assets/reader.js)
     and its voices load only on first use. The AudioContext is created here, inside the click or
     key press, because browsers only let audio start from a user gesture. */
  var RDV = '9', rdP = null, SPK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var RDT = {
    fa: { page: 'خواندن کل صفحه', pick: 'انتخاب یک بخش برای خواندن', stop: 'توقف خواندن', sel: 'خواندن متن انتخاب‌شده', tip: 'یا هر متنی را انتخاب کنید و دکمهٔ بلندگو را بزنید. میان‌بُر: Alt+R، توقف: Esc' },
    ckb: { page: 'خوێندنەوەی هەموو پەڕەکە', pick: 'هەڵبژاردنی بەشێک بۆ خوێندنەوە', stop: 'ڕاگرتنی خوێندنەوە', sel: 'خوێندنەوەی دەقی هەڵبژێردراو', tip: 'یان هەر دەقێک هەڵبژێرە و دوگمەی بڵندگۆ دابگرە. کورتەڕێ: Alt+R، ڕاگرتن: Esc' },
    en: { page: 'Read the whole page', pick: 'Pick a section to read', stop: 'Stop reading', sel: 'Read the selected text', tip: 'Or select any text and tap the speaker. Shortcut: Alt+R, stop: Esc' }
  };
  function rdt() { return RDT[chromeLang || cur()] || RDT.fa; }
  function gesture() { try { var A = window.AudioContext || window.webkitAudioContext; if (!window.__ekAC && A) window.__ekAC = new A(); if (window.__ekAC) window.__ekAC.resume(); } catch (e) { } }
  function reader() { gesture(); return rdP || (rdP = import('/assets/reader.js?v=' + RDV).then(function (m) { return m.default; }, function (e) { rdP = null; throw e; })); }
  window.ekReader = reader;   /* other page scripts (e.g. /kids/play/) read text through the same reader instance */
  function selRange() {
    var s = window.getSelection && getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return null;
    if (String(s).trim().length < 2) return null;
    var r = s.getRangeAt(0), a = r.commonAncestorContainer; a = a.nodeType === 1 ? a : a.parentNode;
    if (!a || a.closest('input,textarea,[contenteditable="true"],#ekh,.ek-rd,.ek-rd-menu')) return null;
    return r;
  }
  var rdMenu = null, rdb = H.querySelector('.ek-rdb');
  function closeRdMenu() { if (rdMenu) rdMenu.classList.remove('on'); if (rdb) rdb.setAttribute('aria-expanded', 'false'); }
  function openRdMenu() {
    var T = rdt();
    if (!rdMenu) {
      rdMenu = d.createElement('div'); rdMenu.className = 'ek-rd-menu'; rdMenu.setAttribute('role', 'menu');
      d.body.appendChild(rdMenu);
      d.addEventListener('click', function (e) { if (rdMenu.classList.contains('on') && !rdMenu.contains(e.target) && !(rdb && rdb.contains(e.target))) closeRdMenu(); });
    }
    var sel = selRange(), items = [];
    if (sel) items.push(['sel', T.sel]);
    items.push(['page', T.page], ['pick', T.pick]);
    var stopBtn = d.querySelector('.ek-rd.on') ? '<button type="button" role="menuitem" data-a="stop">' + T.stop + '</button>' : '';
    rdMenu.innerHTML = stopBtn + items.map(function (x) { return '<button type="button" role="menuitem" data-a="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<p>' + T.tip + '</p>';
    rdMenu.setAttribute('dir', (chromeLang || cur()) === 'en' ? 'ltr' : 'rtl');
    var keep = sel ? sel.cloneRange() : null;
    [].forEach.call(rdMenu.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        var a = b.getAttribute('data-a'); closeRdMenu();
        reader().then(function (R) { if (a === 'stop') R.stop(); else if (a === 'page') R.page(); else if (a === 'pick') R.pick(); else if (a === 'sel' && keep) R.range(keep); });
      });
    });
    var r = rdb.getBoundingClientRect(), w = 250;
    rdMenu.style.top = Math.round(r.bottom + 8) + 'px';
    rdMenu.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))) + 'px';
    rdMenu.classList.add('on'); rdb.setAttribute('aria-expanded', 'true');
    var f = rdMenu.querySelector('button'); if (f) f.focus();
  }
  if (rdb) rdb.addEventListener('click', function (e) { e.stopPropagation(); gesture(); if (rdMenu && rdMenu.classList.contains('on')) closeRdMenu(); else openRdMenu(); });
  var bub = null, bubT = 0;
  function placeBub() {
    var r = selRange();
    if (!r) { if (bub) bub.classList.remove('on'); return; }
    if (!bub) {
      bub = d.createElement('button'); bub.type = 'button'; bub.className = 'ek-rd-bub'; bub.innerHTML = SPK;
      bub.addEventListener('mousedown', function (e) { e.preventDefault(); });          /* keep the selection */
      bub.addEventListener('click', function () { var s = selRange(); bub.classList.remove('on'); if (s) { var k = s.cloneRange(); reader().then(function (R) { R.range(k); }); } });
      d.body.appendChild(bub);
    }
    bub.setAttribute('aria-label', rdt().sel); bub.title = rdt().sel;
    var rs = r.getClientRects(), b = rs.length ? rs[rs.length - 1] : r.getBoundingClientRect();
    var x = ((chromeLang || cur()) === 'en' ? b.right : b.left) - 19;
    bub.style.left = Math.round(Math.max(8, Math.min(innerWidth - 46, x)) + scrollX) + 'px';
    bub.style.top = Math.round(b.bottom + 10 + scrollY) + 'px';
    bub.classList.add('on');
  }
  d.addEventListener('selectionchange', function () { clearTimeout(bubT); bubT = setTimeout(placeBub, 260); });
  d.addEventListener('keydown', function (e) {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyR') {
      if (e.defaultPrevented) return;                    /* on /market/ Alt+R is «reset chart view»: the page took it, so nothing is read aloud (Omid Dabbaghchi Mokri) */
      e.preventDefault(); var s = selRange(), k = s ? s.cloneRange() : null;
      reader().then(function (R) { if (k) R.range(k); else if (R.playing) R.toggle(); else R.page(); });
    } else if (e.key === 'Escape') {
      closeRdMenu();
      if (rdP) rdP.then(function (R) { if (R.playing) R.stop(); });
    }
  });

  /* ---------- footer ---------- */
  if (F) {
    var yr = F.querySelector('.ek-yr'); if (yr) yr.textContent = new Date().getFullYear();
    /* «همهٔ بخش‌ها»: the footer is short now; this opens the full menu (the same one the «همه» tab opens) */
    var fa = F.querySelector('.ekf-all'), ba = B && B.querySelector('.ek-all');
    if (fa && ba) fa.addEventListener('click', function (e) { e.preventDefault(); ba.click(); });
    var mq = window.matchMedia ? matchMedia('(max-width:640px)') : { matches: false };
    var cols = [].slice.call(F.querySelectorAll('.ekf-col'));
    var acc = function () { cols.forEach(function (c) { if (mq.matches) c.removeAttribute('open'); else c.setAttribute('open', ''); }); };
    acc(); if (mq.addEventListener) mq.addEventListener('change', acc); else if (mq.addListener) mq.addListener(acc);
    cols.forEach(function (c) { c.querySelector('summary').addEventListener('click', function (e) { if (!mq.matches) e.preventDefault(); }); });
  }

  /* ---------- web app install (PWA) + Android app prompt ---------- */
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.EK_PWA = e; d.dispatchEvent(new Event('ek:pwa')); });
  if (!APP && /Android/i.test(UA) && path.indexOf('/app/') !== 0 && !/[?&]noapp/.test(location.search)) {
    var t0 = +ls.get('ek_app_dismiss') || 0;
    if (Date.now() - t0 > 14 * 864e5) setTimeout(function () {
      var a = d.createElement('div'); a.id = 'eka'; a.setAttribute('role', 'dialog'); a.setAttribute('aria-label', 'Entekhab Android app');
      a.innerHTML = '<img src="/assets/icon-126.webp" alt="" width="42" height="42"><p>' + tri('اپ اندروید انتخاب', 'ئەپی ئەندرۆیدی Entekhab', 'Entekhab for Android', 'b') +
        tri('سریع‌تر، تمام‌صفحه و بدون نوار مرورگر', 'خێراتر، پڕشاشە و بێ شریتی وێبگەڕ', 'Faster, full screen, no browser bar') + '</p><a href="/app/">' + tri('دانلود', 'داگرتن', 'Get it') +
        '</a><button type="button" aria-label="close">' + X('close') + '</button>';
      d.body.appendChild(a); label(chromeLang || cur());
      a.querySelector('button').addEventListener('click', function () { ls.set('ek_app_dismiss', String(Date.now())); a.remove(); });
    }, 2600);
  }

  /* ---------- iPhone / iPad: the home-screen app ----------
     Apple allows no app files from outside its store (and its store removes apps for Iranian users), so on iOS
     Entekhab installs from Safari as a web app: full screen, its own icon, no browser bar. Only iOS gets these
     tags and the splash picture — drawn here at the device's exact size, so no other visitor downloads a byte. */
  var IOS = /iP(hone|od|ad)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  var STANDALONE = navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (IOS) {
    var meta = function (n, c) { if (d.querySelector('meta[name="' + n + '"]')) return; var m = d.createElement('meta'); m.name = n; m.content = c; d.head.appendChild(m); };
    meta('apple-mobile-web-app-capable', 'yes'); meta('mobile-web-app-capable', 'yes');
    meta('apple-mobile-web-app-status-bar-style', 'black'); meta('apple-mobile-web-app-title', 'انتخاب');
    if (!STANDALONE) {
      var r0 = window.devicePixelRatio || 1, W = Math.round(screen.width * r0), SH = Math.round(screen.height * r0), SK = 'ek_splash_' + W + 'x' + SH;
      var putSplash = function (href) { var l = d.createElement('link'); l.rel = 'apple-touch-startup-image'; l.href = href; d.head.appendChild(l); };
      var kept = null; try { kept = sessionStorage.getItem(SK); } catch (e) { }
      if (kept) putSplash(kept);
      else setTimeout(function () {               // drawn once a session, after the page has settled
        var sp = new Image();
        sp.onload = function () {
          try {
            var cv = d.createElement('canvas'); cv.width = W; cv.height = SH; var g = cv.getContext('2d');
            g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, W, SH);
            var gl = g.createRadialGradient(W / 2, SH / 2 - W * 0.05, 0, W / 2, SH / 2 - W * 0.05, W * 0.45);
            gl.addColorStop(0, 'rgba(247,147,26,.22)'); gl.addColorStop(1, 'rgba(247,147,26,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, SH);
            var s = Math.round(Math.min(W, SH) * 0.34), x0 = (W - s) / 2, y0 = (SH - s) / 2 - s * 0.15;
            g.save(); if (g.roundRect) { g.beginPath(); g.roundRect(x0, y0, s, s, s * 0.22); g.clip(); }
            g.drawImage(sp, x0, y0, s, s); g.restore();
            g.fillStyle = '#a8a49c'; g.font = Math.round(s * 0.11) + 'px -apple-system, Helvetica, sans-serif'; g.textAlign = 'center';
            g.fillText('entekhab.net', W / 2, (SH + s) / 2 + s * 0.12);
            var href = cv.toDataURL('image/jpeg', 0.86);
            putSplash(href); try { sessionStorage.setItem(SK, href); } catch (e) { }
          } catch (e) { }
        };
        sp.src = '/assets/icon-512.png';
      }, 1500);
    }
  }
  if (IOS && !STANDALONE && path.indexOf('/app/') !== 0 && !/[?&]noapp/.test(location.search)) {
    var t2 = +ls.get('ek_ios_dismiss') || 0;
    if (Date.now() - t2 > 14 * 864e5) setTimeout(function () {
      var a = d.createElement('div'); a.id = 'eka'; a.setAttribute('role', 'dialog'); a.setAttribute('aria-label', 'Entekhab for iPhone');
      a.innerHTML = '<img src="/assets/apple-touch-126.webp" alt="" width="42" height="42"><p>' + tri('انتخاب روی آیفون', 'ئینتیخاب لەسەر ئایفۆن', 'Entekhab on your iPhone', 'b') +
        tri('تمام‌صفحه و با آیکون خودش، با سه لمس', 'پڕشاشە و بە ئایکۆنی خۆی، بە سێ دەستلێدان', 'Full screen with its own icon, in three taps') + '</p><a href="/app/#iphone">' + tri('نصب', 'دامەزراندن', 'Install') +
        '</a><button type="button" aria-label="close">' + X('close') + '</button>';
      d.body.appendChild(a); label(chromeLang || cur());
      a.querySelector('button').addEventListener('click', function () { ls.set('ek_ios_dismiss', String(Date.now())); a.remove(); });
      a.querySelector('a').addEventListener('click', function () { ls.set('ek_ios_dismiss', String(Date.now())); });
    }, 2600);
  }

  /* ---------- inside the Android app: offer the newer APK when /app/app.json lists one ---------- */
  var mv = UA.match(/EntekhabApp\/(\d+(?:\.\d+)*)/);
  if (mv) setTimeout(function () {
    var cmpV = function (a, b) { a = a.split('.'); b = b.split('.'); for (var i = 0; i < Math.max(a.length, b.length); i++) { var x = +a[i] || 0, y = +b[i] || 0; if (x !== y) return x > y ? 1 : -1; } return 0; };
    fetch('/app/app.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !/^\d+(\.\d+)*$/.test(j.version || '') || !/^[\w.-]+\.apk$/.test(j.file || '') || cmpV(j.version, mv[1]) <= 0) return;
      var seen = String(ls.get('ek_upd_seen') || '').split('|');
      if (seen[0] === j.version && Date.now() - (+seen[1] || 0) < 3 * 864e5) return;
      /* a version below reinstall_below was signed with another key: Android will not install the new one over it,
         so those readers are told to remove this app first and are sent to the install guide, not straight to the file */
      var re = /^\d+(\.\d+)*$/.test(j.reinstall_below || '') && cmpV(j.reinstall_below, mv[1]) > 0;
      var a = d.createElement('div'); a.id = 'eka'; a.className = 'ek-upd'; a.setAttribute('role', 'dialog'); a.setAttribute('aria-label', 'Entekhab app update');
      a.innerHTML = '<img src="/assets/icon-126.webp" alt="" width="42" height="42"><p>' + tri('نسخهٔ تازهٔ اپ آماده است', 'وەشانی نوێی ئەپ ئامادەیە', 'App update available', 'b') +
        (re ? tri('نسخهٔ ' + j.version + ' — اول این اپ را حذف کنید، بعد نسخهٔ تازه را نصب کنید', 'وەشانی ' + j.version + ' — سەرەتا ئەم ئەپە بسڕەوە، پاشان وەشانە نوێیەکە دابمەزرێنە', 'Version ' + j.version + ' — remove this app first, then install the new one')
            : tri('نسخهٔ ' + j.version + ' — روی نسخهٔ فعلی نصب می‌شود', 'وەشانی ' + j.version + ' — لەسەر وەشانی ئێستا دادەمەزرێت', 'Version ' + j.version + ' installs over this one')) +
        '</p><a href="' + (re ? '/app/#android' : '/app/' + j.file) + '">' +
        tri('به‌روزرسانی', 'نوێکردنەوە', 'Update') + '</a><button type="button" aria-label="close">' + X('close') + '</button>';
      d.body.appendChild(a); label(chromeLang || cur());
      var bye = function () { ls.set('ek_upd_seen', j.version + '|' + Date.now()); a.remove(); };
      a.querySelector('button').addEventListener('click', bye); a.querySelector('a').addEventListener('click', bye);
    }).catch(function () {});
  }, 3000);

  /* the support assistant on every page — it used to live on the homepage alone */
  if (!window.__ekAsk && !d.querySelector('script[src*="/assets/ask.js"]')) {
    var ac = d.createElement('link'); ac.rel = 'stylesheet'; ac.href = '/assets/ask.css?v=13'; d.head.appendChild(ac);
    var as = d.createElement('script'); as.src = '/assets/ask.js?v=16'; as.defer = true; d.body.appendChild(as);
  }

  /* the note pad's handle and key N on every page (assets/pad/); the pad itself is fetched on the first open. Omid Dabbaghchi Mokri */
  if (!window.ekPad && !/^\/kids(\/|$)/.test(location.pathname) && !d.querySelector('script[src*="/assets/pad/pad.js"]')) {
    var nj = d.createElement('script'); nj.src = '/assets/pad/pad.js?v=12'; nj.defer = true; d.body.appendChild(nj);
  }

  /* price and indicator alerts (ek_pro_alerts, also set by hand in «فضای من») are checked on every page, not only on
     /market (owner 2026-12-21). The watcher keeps out of /market's way itself and downloads nothing when no alert is on. */
  try {
    if ((/"on":true/.test(localStorage.getItem('ek_pro_alerts') || '') || localStorage.getItem('ek_push')) && !d.querySelector('script[src*="/assets/alert-watch.js"]')) {
      var aw = d.createElement('script'); aw.src = '/assets/alert-watch.js?v=5'; aw.defer = true; d.body.appendChild(aw);
    }
  } catch (e) { /* storage blocked: no alerts to check */ }

  /* the optional account: a visitor who signed in (in «فضای من») gets their saved data synced on every page.
     Nobody else downloads a byte of it, and nothing on any page waits for it. */
  try {
    if (/"on":1/.test(localStorage.getItem('ek_sync') || '') && !d.querySelector('script[src*="/assets/account/sync.js"]')) {
      ['config', 'merge', 'sync'].forEach(function (n) { var s = d.createElement('script'); s.src = '/assets/account/' + n + '.js?v=' + (n === 'config' ? 7 : 6); s.async = false; d.body.appendChild(s); });
    }
  } catch (e) { /* storage blocked: nothing to sync */ }

  label(pageI18nNow() ? cur() : (de.getAttribute('lang') ? cur() : (ls.get('ck_lang') || 'fa')));
})();

/* breathing light (owner 2026-11-26): marks the frames that carry it (.br, styled in chrome.css), gives each one its edge (br-edge)
   and its layer of two drifting clouds (.br-neb), and lets the light run only while a frame is on screen. Under
   prefers-reduced-motion it still runs, in a calmer form; nothing at all where the browser cannot mask an edge.
   One clock moves all of it, fifteen times a second, as it was drawn to. As style sheet animations (they were that until today) the
   edges had the browser style and paint the page on every frame, sixty times a second, for as long as a page stood open: a sixth of a
   laptop's time. Only the frames in sight move, only in the tab in front. Phones keep the still edge of the style sheet
   (html.ek-lite). Omid Dabbaghchi Mokri, 2026-12-26 */
(function () {
  var w = window, d = document, de = d.documentElement;
  try { if (!('IntersectionObserver' in w && w.CSS && (CSS.supports('mask-composite', 'exclude') || CSS.supports('-webkit-mask-composite', 'xor')))) return; } catch (e) { return; }
  var SITE = ['#ekh .ek-nav', '#ekh .ek-tools', '#ekb', '#ekf .ekf-quick', '#ekf .ekf-col', '#ekf .ekf-apps .ek-badge', '.hx-fr',
    '#ekm .ekm-q', '#ekm .ekm-pane>.ekm-pi', '#ekm .ekm-lang'];   /* not the app download badges: they stand still (owner 2026-12-24) */
  var EVERY = ['#ob', '.ob-ac', '.ob-hubf'];
  var RM = !!(w.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), live = [], clock = 0, beat = 0;
  function has(c) { return de.classList.contains(c); }
  /* where a cloud is: right and down in per cent of its frame, turn, size; there and back again */
  var ONE = [[-14, 6, -4, 1], [6, -8, 7, 1.14], [16, 5, -2, 1.04]], TWO = [[14, -4, 5, 1.08], [-8, 7, -6, 1], [-16, -6, 3, 1.12]];
  function drift(K, q) {
    q %= 2; if (q > 1) q = 2 - q; var n = q < .5 ? 0 : 1, x = q * 2 - n, a = K[n], b = K[n + 1]; x = x * x * (3 - 2 * x);
    function v(i) { return (a[i] + (b[i] - a[i]) * x).toFixed(2); }
    return 'scale(1.7,2.4) translate(' + v(0) + '%,' + v(1) + '%) rotate(' + v(2) + 'deg) scale(' + v(3) + ')';
  }
  function wave(t, s, lo, hi) { return ((lo + hi) / 2 - (hi - lo) / 2 * Math.cos(6.2832 * t / s)).toFixed(3); }
  function move() {
    var few = has('nx-lite'); if (d.hidden || has('ek-still') || (few && ++beat % 2)) return;
    var t = performance.now() / 1000;
    live.forEach(function (x) {
      var p = x._br, u = t + x._brD, s; if (!p || !p[0].isConnected) return;
      s = p[0].style; if (!RM) s.setProperty('--br-a', (u * 40 % 360).toFixed(1) + 'deg');
      s.backgroundPosition = '0 0,' + (u / (RM ? 22 : 10) % 1 * 100).toFixed(2) + '% 0'; s.opacity = wave(t, RM ? 8 : 6, .5, 1);
      if (RM) { p[1].style.opacity = wave(u, 12, .25, 1); p[2].style.opacity = wave(u + 6, 12, .25, 1); return; }
      p[1].style.transform = drift(ONE, u / 19); if (!few) p[2].style.transform = drift(TWO, u / 27);
    });
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var x = e.target, k = live.indexOf(x), on = e.isIntersecting; x.classList.toggle('br-on', on);
      if (on && k < 0) live.push(x); else if (!on && k >= 0) live.splice(k, 1);
    });
    if (live.length && !clock) { clock = setInterval(move, 66); move(); } else if (!live.length && clock) { clearInterval(clock); clock = 0; }
  }, { rootMargin: '60px' });
  /* a frame whose insides are rebuilt (the observatory's #ob) gets its light back */
  var mo = 'MutationObserver' in w ? new MutationObserver(function (ms) { ms.forEach(function (m) { neb(m.target); }); }) : null;
  function neb(el) {
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (c.classList.contains('br-neb')) return;
    if (el._br && el._br[0].parentNode) el._br[0].parentNode.removeChild(el._br[0]);
    var s = d.createElement('span'), g = d.createElement('br-edge'); s.className = 'br-neb'; s.innerHTML = '<br-cloud></br-cloud><br-cloud></br-cloud>';
    s.setAttribute('aria-hidden', 'true'); g.setAttribute('aria-hidden', 'true');
    el._br = [g, s.firstChild, s.lastChild]; el.classList.add('br-e'); el.insertBefore(g, el.firstChild); el.insertBefore(s, g);
  }
  function mark(el, still) {
    if (el.classList.contains('br')) { if (el._br) neb(el); return; }
    if (still) el.style.position = 'relative';
    el.style.isolation = 'isolate';                     /* the clouds sit behind the frame's content */
    el.classList.add('br'); if (has('ek-lite')) return;
    el._brD = Math.random() * 18;                       /* each frame's light starts at its own place */
    neb(el); if (mo) mo.observe(el, { childList: true }); io.observe(el);
  }
  function scan() {
    var sel = (has('ek-v3') ? SITE.concat(EVERY) : EVERY).join(','), M = d.getElementById('ekm'), L, P;
    if (M && M.classList.contains('open')) M = null;
    /* first every read, then every write: one style pass for the whole page instead of one for each frame. The full-screen
       menu gets its light when it is opened, not while it is closed */
    try {
      L = [].filter.call(d.querySelectorAll(sel), function (e) { return !(M && M.contains(e)); });
      P = L.map(function (e) { return !e.classList.contains('br') && w.getComputedStyle(e).position === 'static'; });
      L.forEach(function (e, i) { mark(e, P[i]); });
      /* the light along the top of the footer: a small bar that slides by itself (chrome.css .br-line) */
      var F = d.getElementById('ekf'), b; if (F && has('ek-v3') && !has('ek-lite') && !F.querySelector('.br-line')) { b = d.createElement('span'); b.className = 'br-line'; b.setAttribute('aria-hidden', 'true'); b.innerHTML = '<br-bar></br-bar>'; F.appendChild(b); io.observe(b); }
    } catch (e) { }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', scan); else scan();
  w.addEventListener('load', function () { setTimeout(scan, 300); });
  /* the full-screen menu (#ekm) is built ahead or on the first tap: its panels are marked once it has opened and stands still */
  if ('MutationObserver' in w) {
    var mm = new MutationObserver(function () { if (d.getElementById('ekm')) { mm.disconnect(); opened(); } });
    var opened = function () {
      var M = d.getElementById('ekm'), mc = null, on = function () { if (!M.classList.contains('open')) return; if (mc) mc.disconnect(); setTimeout(scan, 480); };
      if (M.classList.contains('open')) { on(); return; }
      mc = new MutationObserver(on); mc.observe(M, { attributes: true, attributeFilter: ['class'] });
    };
    var watch = function () { if (d.getElementById('ekm')) opened(); else mm.observe(d.body, { childList: true }); };
    if (d.body) watch(); else d.addEventListener('DOMContentLoaded', watch);
  }
  w.ekBreath = scan;
})();
/* a motion nobody sees rests (2026-12-26). A style sheet animation that never ends, and a drawing that moves by itself (<animate>,
   <animateTransform>), have the browser style and paint the page sixty times a second even when they stand eleven screens below the
   reader; far below, even a plain move or fade is no longer the graphics card's own work. They stand still while they are out of sight
   and go on when they come back. Omid Dabbaghchi Mokri */
(function () {
  var w = window, d = document, Q = 0;
  if (!('IntersectionObserver' in w) || !d.getAnimations || /^\/(?:tv|battle|station)\//.test(location.pathname)) return;
  var of = new WeakMap(), seen = new Set(), met = {};      /* box looked at → what rests with it; boxes in sight; how often a motion's name asked for a look */
  var st = d.createElement('style'); st.textContent = '[data-ek-rest],[data-ek-rest]::before,[data-ek-rest]::after{animation-play-state:paused!important}'; (d.head || d.documentElement).appendChild(st);
  function rest(x) {
    var on = x.boxes.some(function (b) { return seen.has(b); }); if (on === x.on) return; x.on = on;
    if (x.svg) { try { if (on) x.el.unpauseAnimations(); else x.el.pauseAnimations(); } catch (e) { } }
    else if (on) x.el.removeAttribute('data-ek-rest'); else x.el.setAttribute('data-ek-rest', '');
  }
  var io = new IntersectionObserver(function (es) {
    var L = new Set(); es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); (of.get(e.target) || []).forEach(function (x) { L.add(x); }); });
    L.forEach(rest);
  }, { rootMargin: '150px' });
  /* the element itself, and the nearest box around it: a line that slides in from outside is seen by its frame, not by itself */
  function watch(el, svg) {
    var x = el._ekRest = { el: el, svg: svg, boxes: [el], on: true }, p = el.parentElement, n = 0;
    for (var q = el; q && q !== d.body; q = q.parentElement) { var f = w.getComputedStyle(q).position; if (f === 'fixed' || f === 'sticky') return; }
    while (p && p !== d.body && n++ < 6) { var r = p.getBoundingClientRect(); if (r.width > 1 && r.height > 1) { x.boxes.push(p); break; } p = p.parentElement; }
    x.boxes.forEach(function (b) { if (!of.has(b)) of.set(b, []); of.get(b).push(x); io.observe(b); });
  }
  function scan() {
    Q = 0; try {
      d.getAnimations().forEach(function (a) {
        var f = a.effect, el = f && f.target; if (el && !el._ekRest && a.animationName && a.playState === 'running' && f.getComputedTiming().iterations === Infinity) watch(el);
      });
      [].forEach.call(d.querySelectorAll('svg animate,svg animateTransform,svg animateMotion'), function (m) { var s = m.ownerSVGElement; while (s && s.ownerSVGElement) s = s.ownerSVGElement; if (s && !s._ekRest && s.pauseAnimations) watch(s, true); });
    } catch (e) { }
  }
  function soon() { if (!Q) Q = setTimeout(function () { if (w.requestIdleCallback) w.requestIdleCallback(scan, { timeout: 1500 }); else scan(); }, 700); }
  if (d.readyState === 'complete') soon(); else w.addEventListener('load', soon);
  d.addEventListener('animationstart', function (e) { var n = e.animationName; met[n] = (met[n] || 0) + 1; if (met[n] < 7) soon(); }, true);
})();
/* «نسخهٔ سبک»: the light copy of the page the reader is on (it was an inline handler; the strict pages refused it). Omid Dabbaghchi Mokri */
(function () { var f = function () { var a = document.querySelector('a.ekf-lite'); if (a) a.href = '/lite' + location.pathname.replace(/^\/lite(?=\/)/, '') + '?lite=1'; }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); })();
/* motion switched off on this device (the switch is on the Observatory pages, assets/obs/worlds.js) */
(function () { try { if (localStorage.getItem('ek_motion') === 'off') document.documentElement.classList.add('ek-still'); } catch (e) { } })();
/* offline mode: a bar when the connection drops, with the time of the last prices received, and the saved pages
   refreshed when it returns (assets/offline.js). Author: Omid Dabbaghchi Mokri. */
(function () { try { if (document.querySelector('script[data-ek-off]')) return; var s = document.createElement('script'); s.src = '/assets/offline.js?v=5'; s.async = true; s.setAttribute('data-ek-off', '1'); (document.head || document.documentElement).appendChild(s); } catch (e) { } })();
/* Rest on phones (owner 2026-12-22: «برنامه اندرویدی خیلی سنگینه و کلی هنگ داره باید سبکترش کرد»). Omid Dabbaghchi Mokri.
   The decorative loops (the breathing light round the frames and its clouds, the homepage coin and its galaxy, small
   pulses and floating badges) ran for as long as a page stayed open. On a phone that kept the processor busy most of the
   time even while nobody touched the screen (measured on a slowed-down phone profile: 5 of every 6 seconds on the home
   page and in My space), which is what made the app stutter, heat up and drain the battery. Now, after 8 seconds with no
   touch, scroll or key, they stop where they are, and the first touch, scroll or key starts them again, so the design is
   the same whenever someone is looking at it. Spinners and progress keep moving. Computers with a mouse are unchanged.
   How: the element of each endless decorative animation gets data-ekr while resting (one rule in chrome.css pauses it,
   so the page's own play/pause rules still apply once it is gone), and window.ekRest + the ek:rest / ek:wake events
   tell the canvas animations (assets/nx-coin.js, assets/nx-cosmos.js) to hold still. */
(function () {
  'use strict';
  var w = window, d = document, nav = w.navigator || {};
  var phone = /EntekhabApp\//.test(nav.userAgent || '') || !!(w.matchMedia && matchMedia('(pointer:coarse)').matches) ||
    (nav.deviceMemory && nav.deviceMemory <= 4);
  if (!phone) return;
  var IDLE = 8000, timer = 0, held = [], KEEP = /spin|load|wait|busy|prog|skel|shim|pend|sync|send|rec/i;
  w.ekRest = false;
  function rest() {
    timer = 0;
    if (w.ekRest || d.hidden) return;
    w.ekRest = true;
    if (d.getAnimations) {
      var seen = [];
      d.getAnimations().forEach(function (a) {
        try {
          var ef = a.effect, t = ef && ef.target, tm = ef && ef.getTiming();
          if (!t || !tm || tm.iterations !== Infinity || a.playState !== 'running') return;
          if (KEEP.test(a.animationName || '') || KEEP.test(typeof t.className === 'string' ? t.className : '')) return;
          if (t.hasAttribute && !t.hasAttribute('data-ekr') && seen.indexOf(t) < 0) seen.push(t);
        } catch (e) { }
      });
      seen.forEach(function (t) { t.setAttribute('data-ekr', ''); });
      held = seen;
    }
    try { d.dispatchEvent(new Event('ek:rest')); } catch (e) { }
  }
  function wake() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(rest, IDLE);
    if (!w.ekRest) return;
    w.ekRest = false;
    var h = held; held = [];
    h.forEach(function (t) { t.removeAttribute('data-ekr'); });
    try { d.dispatchEvent(new Event('ek:wake')); } catch (e) { }
  }
  ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'].forEach(function (k) { w.addEventListener(k, wake, { capture: true, passive: true }); });
  d.addEventListener('visibilitychange', function () { if (!d.hidden) wake(); });
  w.ekRestNow = rest; w.ekWakeNow = wake;   /* for tests */
  timer = setTimeout(rest, IDLE);
})();
/* Security in the site menu (owner 2026-12-22: «لینک آنتی ویروس کجا اپلیکیشن است؟» and «روی منو سایت هم امنیت رو اضافه کن»).
   Omid Dabbaghchi Mokri. A group «امنیت» in the menu for every visitor: the scam check, the antivirus apps, the browser
   extension and the firewall. Inside the Android app (user agent EntekhabApp/x.y.z) it is the menu's first group and opens
   the app's own screens: the phone guard (antivirus) at /app/guard/ and, from app 1.2.0, the app firewall at /app/firewall/;
   /app/ there also gets a card with the same two ways in. Elsewhere it stands before «بیشتر». */
(function () {
  'use strict';
  var d = document, H = d.getElementById('ekh');
  if (!H || H.getAttribute('data-sec')) return;
  H.setAttribute('data-sec', '1');
  var m = /EntekhabApp\/(\d+)\.(\d+)/.exec(navigator.userAgent || ''), app = !!m;
  var ver = app ? +m[1] * 1000 + +m[2] : 0, guard = ver >= 1001, fw = ver >= 1002;   /* phone guard from app 1.1, firewall from 1.2 */
  var lang = function () { var l = d.documentElement.lang || 'fa'; return l === 'ckb' || l === 'kmr' ? 1 : l === 'fa' ? 0 : 2; };
  var TX = {
    grp: ['امنیت', 'ئاسایش', 'Security'],
    gT: ['محافظ گوشی (آنتی‌ویروس)', 'پارێزەری مۆبایل (دژەڤایرۆس)', 'Phone guard (antivirus)'],
    gD: ['برنامه‌ها و فایل‌های گوشی را حتی وقتی اپ بسته است بررسی می‌کند', 'ئەپ و فایلەکانی مۆبایل دەپشکنێت تەنانەت کاتێک ئەپەکە داخراوە', 'Checks the phone\'s apps and files even when the app is closed'],
    fT: ['فایروال برنامه‌ها', 'فایەروۆڵی بەرنامەکان', 'App firewall'],
    fD: ['اینترنت هر برنامه‌ای را که بخواهید قطع می‌کند', 'ئینتەرنێتی هەر بەرنامەیەک کە بتەوێت دەبڕێت', 'Cuts the internet of any app you choose'],
    fU: ['برای فایروال، نسخهٔ تازهٔ اپ را از صفحهٔ اپلیکیشن‌ها نصب کنید', 'بۆ فایەروۆڵ، وەشانی نوێی ئەپەکە لە پەڕەی ئەپەکان دابمەزرێنە', 'For the firewall, install the new app version from the Apps page'],
    gU: ['برای آنتی‌ویروس، نسخهٔ تازهٔ اپ را از صفحهٔ اپلیکیشن‌ها نصب کنید', 'بۆ دژەڤایرۆس، وەشانی نوێی ئەپەکە لە پەڕەی ئەپەکان دابمەزرێنە', 'For the antivirus, install the new app version from the Apps page'],
    old: ['🛡 این نسخهٔ اپ هنوز آنتی‌ویروس و فایروال ندارد. نسخهٔ تازه را از همین صفحه نصب کنید؛ اطلاعاتتان می‌ماند.', '🛡 ئەم وەشانەی ئەپ هێشتا دژەڤایرۆس و فایەروۆڵی نییە. وەشانی نوێ لەم پەڕەیە دابمەزرێنە؛ زانیارییەکانت دەمێنن.', '🛡 This app version has no antivirus or firewall yet. Install the new version from this page; your data stays.'],
    sT: ['بررسی کلاهبرداری', 'پشکنینی فێڵبازی', 'Scam check'],
    sD: ['لینک، توکن، آدرس کیف پول، پیام و فایل', 'بەستەر، تۆکن، ناونیشانی جزدان، نامە و فایل', 'Link, token, wallet address, message and file'],
    aT: ['آنتی‌ویروس گوشی و ویندوز', 'دژەڤایرۆسی مۆبایل و ویندۆز', 'Antivirus for phone and Windows'],
    aD: ['اپ اندروید و ویندوز با محافظ و فایروال', 'ئەپی ئەندرۆید و ویندۆز بە پارێزەر و فایەروۆڵ', 'Android and Windows apps with guard and firewall'],
    eT: ['افزونهٔ محافظ مرورگر', 'پێوەکراوی پارێزەری وێبگەڕ', 'Browser guard extension'],
    eD: ['هشدار سایت‌های فیشینگ و فهرست مسدود خودتان', 'ئاگادارکردنەوە لە ماڵپەڕی فیشینگ و لیستی بلۆکی خۆت', 'Phishing site warnings and your own block list'],
    wT: ['فایروال', 'فایەروۆڵ', 'Firewall'],
    wD: ['قطع اینترنت برنامه‌ها و سایت‌هایی که می‌خواهید', 'بڕینی ئینتەرنێتی ئەو بەرنامە و ماڵپەڕانەی دەتەوێت', 'Cut the internet of the apps and sites you choose'],
    pT: ['نگهداری رمزها', 'پاراستنی وشە نهێنییەکان', 'Password manager'],
    pD: ['راهنمای KeePassXC: نصب، استفاده و پشتیبان‌گیری', 'ڕێنمایی KeePassXC: دامەزراندن، بەکارهێنان و پاشەکەوت', 'KeePassXC guide: install, use and back up'],
    card: ['🛡 امنیت همین گوشی، داخل همین اپ:', '🛡 ئاسایشی ئەم مۆبایلە، لە ناو ئەم ئەپەدا:', '🛡 Security for this phone, inside this app:']
  };
  var esc = function (t) { return t.replace(/"/g, '&quot;'); };
  var attrs = function (k) { var t = TX[k]; return ' data-fa="' + esc(t[0]) + '" data-ckb="' + esc(t[1]) + '" data-en="' + esc(t[2]) + '"'; };
  var now = function (k) { return TX[k][lang()]; };
  var svg = function (p) { return '<svg class="ek-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + p + '</svg>'; };
  var IC = {
    shield: svg('<path d="M12 3 4.5 6v6c0 4.9 3.2 8.2 7.5 9 4.3-.8 7.5-4.1 7.5-9V6Z"/><path d="M12 8v5M12 16h.01"/>'),
    wall: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M3 15h18M9 5v5M15 10v5M9 15v4"/>'),
    look: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4M8.5 11l1.8 1.8 3.2-3.3"/>'),
    key: svg('<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 8.3-8.3"/><path d="m15.5 7.5 3 3"/>'),
    plug: svg('<path d="M9 3h6v4a2 2 0 1 0 0 4v4h-4a2 2 0 1 1-4 0H3V9h4a2 2 0 1 0 0-4Z" transform="translate(2 3)"/>')
  };
  var item = function (href, ic, t, ds) {
    return '<a class="ek-it" href="' + href + '"><span class="ek-ic">' + IC[ic] + '</span><span class="ek-tx"><b class="ek-i ek-tt"' + attrs(t) + '>' + now(t) +
      '</b><small class="ek-i ek-ds"' + attrs(ds) + '>' + now(ds) + '</small></span></a>';
  };
  var fwHref = fw ? '/app/firewall/' : '/app/';
  var its = app
    ? item(guard ? '/app/guard/' : '/app/', 'shield', 'gT', guard ? 'gD' : 'gU') + item(fwHref, 'wall', 'fT', fw ? 'fD' : 'fU') + item('/safety/', 'look', 'sT', 'sD') + item('/safety/passwords/', 'key', 'pT', 'pD')
    : item('/safety/', 'look', 'sT', 'sD') + item('/app/', 'shield', 'aT', 'aD') + item('/extension/', 'plug', 'eT', 'eD') + item('/safety/#fw', 'wall', 'wT', 'wD') + item('/safety/passwords/', 'key', 'pT', 'pD');
  /* the group is in the page's own header (scripts/chrome.py NAV, «امنیت»); a page built before that gets it here */
  var g = H.querySelector('.ek-mi[data-k="sec"]'), first = H.querySelector('.ek-mi'), more = H.querySelector('.ek-mi[data-k="more"]');
  if (!g) {
    g = d.createElement('div'); g.className = 'ek-mi'; g.setAttribute('data-k', 'sec');
    g.innerHTML = '<button class="ek-mt" type="button" aria-expanded="false" aria-haspopup="true"><span class="ek-i"' + attrs('grp') + '>' + now('grp') + '</span>' +
      '<svg class="ek-svg ek-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg></button>' +
      '<div class="ek-mp"><div class="ek-mg">' + its + '</div></div>';
    if (more) more.parentNode.insertBefore(g, more); else if (first) first.parentNode.appendChild(g); else return;
    /* and the copy of /safety/ that older pages still list under Tools goes, so it shows once */
    var dup = H.querySelector('.ek-mi[data-k="tools"] a.ek-it[href="/safety/"]'); if (dup) dup.parentNode.removeChild(dup);
  } else if (app) g.querySelector('.ek-mg').innerHTML = its;
  if (app && first && first !== g) first.parentNode.insertBefore(g, first);   /* inside the app it is the first group */
  /* /app/ inside the app: a card at the top, since the page is about installing what is already here */
  if (app && /^\/(?:(?:krd|ckb|en|ar)\/)?app\/?$/.test(location.pathname)) {
    var main = d.querySelector('main') || d.body, c = d.createElement('div');
    c.className = 'ek-phsec';
    c.innerHTML = guard ? '<p class="ek-i"' + attrs('card') + '>' + now('card') + '</p><div>' +
      '<a href="/app/guard/"><span class="ek-i"' + attrs('gT') + '>' + now('gT') + '</span></a>' +
      '<a href="' + fwHref + '"><span class="ek-i"' + attrs('fT') + '>' + now('fT') + '</span></a></div>'
      : '<p class="ek-i"' + attrs('old') + '>' + now('old') + '</p>';
    var st = d.createElement('style');
    st.textContent = '.ek-phsec{margin:12px 0 16px;padding:14px;border:1px solid rgba(247,147,26,.5);border-radius:16px;background:rgba(247,147,26,.07);font-family:var(--ek-font,inherit)}' +
      '.ek-phsec p{margin:0 0 10px;font-weight:700;line-height:1.8}.ek-phsec div{display:flex;flex-wrap:wrap;gap:8px}' +
      '.ek-phsec a{flex:1 1 140px;display:flex;align-items:center;justify-content:center;min-height:46px;padding:0 12px;border-radius:12px;background:#f7931a;color:#111;font-weight:800;text-decoration:none;text-align:center}' +
      '.ek-phsec a+a{background:rgba(255,255,255,.08);color:inherit;border:1px solid rgba(255,255,255,.18)}';
    d.head.appendChild(st);
    main.insertBefore(c, main.firstChild);
  }
})();
/* the light frame for phones (chrome.css html.ek-lite), for pages without the early tag. Omid Dabbaghchi Mokri. */
(function () { try { var n = navigator; if (/EntekhabApp\//.test(n.userAgent) || matchMedia('(pointer:coarse)').matches || n.deviceMemory <= 4) document.documentElement.classList.add('ek-lite'); } catch (e) { } })();
/* iPhone and iPad: a field whose letters are smaller than 16 px makes the whole page zoom in when it is tapped, and it stays zoomed.
   The field that is tapped gets that size just before (nothing happens on other machines). Omid Dabbaghchi Mokri, 2026-12-26 */
(function () {
  try { if (!(window.CSS && CSS.supports('-webkit-touch-callout', 'none'))) return; } catch (e) { return; }
  document.addEventListener('touchstart', function (e) {
    var x = e.target && e.target.closest && e.target.closest('input,select,textarea');
    if (x && !/^(?:checkbox|radio|range|color|file|button|submit|image)$/.test(x.type) && parseFloat(getComputedStyle(x).fontSize) < 16) x.style.fontSize = '16px';
  }, { passive: true, capture: true });
})();
/* signs: a sign stays on the left of its number in a right-to-left line. "-0.938" in a Persian or Kurdish line is drawn "0.938-", because
   the sign has no direction of its own; a left-to-right mark before it (nothing to see) keeps it in place. The built pages carry the
   mark already (scripts/signs.py, the same rule); this does it for the numbers a page's script writes. A page that is being put
   into another language keeps its sentences as they are until they are translated: there only bare numbers get the mark.
   Not on the pages that redraw hundreds of numbers a second in left-to-right boxes. Author: Omid Dabbaghchi Mokri, 2026-12-25 */
(function () {
  'use strict';
  var d = document, w = window, SIGN, DATE, ANY, BARE;
  if (!w.MutationObserver || !d.createTreeWalker || /^\/(?:[a-z-]{2,3}\/)?(?:market|battle|floor|board|games)\//.test(location.pathname)) return;
  try {
    SIGN = new RegExp('(^|[^\\p{L}\\p{N}_.:/)\\]\u2013\u2014\\-+\u2212\u200e\u2066])([\u2212+\\-])(?=[$\u20ae]?\\p{Nd})', 'gu');
    /* 2026-12-06 after Persian words is drawn 06-12-2026: the same mark keeps year, month and day in order */
    DATE = new RegExp('(^|[^\\p{L}\\p{N}_.:/\\-\u200e\u2066])(?=[0-9۰-۹]{4}-(?:[0-9۰-۹]{2}-[0-9۰-۹]{2}|W[0-9]{2})(?!\\p{Nd}))', 'gu');
    ANY = new RegExp('[\u2212+\\-][$\u20ae]?\\p{Nd}|\\p{Nd}-W\\d', 'u'); BARE = new RegExp('^[^\\p{L}]*$', 'u');
  } catch (e) { return; }
  var other = false; try { other = !!localStorage.getItem('ek_l') || localStorage.getItem('ek_ar') === '1'; } catch (e) { }
  var OUT = /^(?:SCRIPT|STYLE|TEXTAREA|NOSCRIPT|CODE|PRE|TITLE)$/i;
  /* the text is judged first. Only a line that needs the mark asks the browser which way it runs, just before the next picture is
     drawn and all of them together: asked one by one, in the middle of a page's own writing, each question made the browser style the
     whole page again (up to a third of a second on a phone at every opening. Omid Dabbaghchi Mokri, 2026-12-26) */
  var Q = [], ra = 0, tm = 0;
  function fix(t) { return t.replace(SIGN, '$1\u200e$2').replace(DATE, '$1\u200e'); }
  function one(n) {
    var t = n.data, p; if (!t || t.length > 6000 || !ANY.test(t) || (other && !BARE.test(t))) return;
    p = n.parentElement; if (!p || OUT.test(p.tagName) || p.isContentEditable || fix(t) === t) return;
    Q.push(n); if (!ra) { ra = requestAnimationFrame(run); tm = setTimeout(run, 400); }   /* the clock: a page in the background draws no pictures */
  }
  function run() {
    var L = Q, R; cancelAnimationFrame(ra); clearTimeout(tm); Q = []; ra = 0;
    R = L.map(function (n) { var p = n.parentElement; return !!p && getComputedStyle(p).direction === 'rtl' && !!p.closest('[dir="auto"]') + 1; });
    L.forEach(function (n, i) {
      var t = n.data, v; if (!R[i] || !t || (v = fix(t)) === t) return;
      if (R[i] === 2 && v.charCodeAt(0) === 8206) v = '\u200f' + v;   /* a line whose first letter chooses its direction keeps it */
      n.data = v;
    });
  }
  function all(e) {
    if (e.nodeType === 3) return one(e);
    if (e.nodeType !== 1 || OUT.test(e.tagName)) return;
    var k = d.createTreeWalker(e, 4, null), n; while ((n = k.nextNode())) one(n);
  }
  function go() {
    all(d.body);
    new MutationObserver(function (l) {
      for (var i = 0; i < l.length; i++) { if (l[i].type === 'characterData') { one(l[i].target); continue; } for (var a = l[i].addedNodes, j = 0; j < a.length; j++) all(a[j]); }
    }).observe(d.body, { subtree: true, childList: true, characterData: true });
  }
  if (d.body) go(); else d.addEventListener('DOMContentLoaded', go);
})();
