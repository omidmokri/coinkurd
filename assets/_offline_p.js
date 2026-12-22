/* entekhab.net — offline mode on every page. Author: Omid Dabbaghchi Mokri.
   When the connection drops, a thin bar says so and shows when the last prices were received, so a stored price is
   never mistaken for a live one. When the connection returns, the bar goes, the service worker refreshes the
   saved pages and data (sw.js, "warm"), and the page hears an "ek-online" event to refresh what it shows.
   It also makes sure the service worker is registered on pages that do not load assets/ui.js. */
(function () {
  'use strict';
  var d = document, de = d.documentElement, w = window, nav = navigator, bar = null, wasOff = false;
  if (w.ekOffline) { return; }
  function lang() { var l = de.lang; return l === 'ckb' || l === 'fa' ? l : 'en'; }
  function L(fa, ckb, en) { var l = lang(); return l === 'fa' ? fa : l === 'ckb' ? ckb : en; }
  /* the time in the page's own digits, 24-hour, with the date when it is from an earlier day */
  function digits(x) { var l = lang(), z = l === 'fa' ? '۰۱۲۳۴۵۶۷۸۹' : l === 'ckb' ? '٠١٢٣٤٥٦٧٨٩' : ''; return z ? String(x).replace(/[0-9]/g, function (c) { return z[+c]; }) : String(x); }
  function when(t) {
    var dt = new Date(t), p = function (n) { return ('0' + n).slice(-2); }, s = p(dt.getHours()) + ':' + p(dt.getMinutes());
    if (new Date().toDateString() !== dt.toDateString()) { s = dt.getFullYear() + '/' + p(dt.getMonth() + 1) + '/' + p(dt.getDate()) + ' ' + s; }
    return digits(s);
  }
  function lastSync() {
    if (!w.caches) { return Promise.resolve(null); }
    /* the time written inside the saved price file is when those prices were recorded; the save time is the fallback */
    return caches.match(location.origin + (location.pathname.split('/').slice(0,4).join('/'))+'/data/ticker.json').then(function (r) { return r ? r.json() : null; }).then(function (j) {
      var t = j && Date.parse(j.t);
      if (t > 0) { return { t: t }; }
      return caches.open('ek-v1-meta').then(function (c) { return c.match('/__ek/meta'); }).then(function (r) { return r ? r.json() : null; });
    }).catch(function () { return null; });
  }
  function style() {
    if (d.getElementById('ek-off-css')) { return; }
    var s = d.createElement('style'); s.id = 'ek-off-css';
    s.textContent = '.ek-off{position:fixed;inset-inline:0;bottom:0;z-index:450;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;' +
      'padding:9px 14px calc(9px + env(safe-area-inset-bottom));background:#2a1d06;color:#ffd79a;border-top:1px solid #f7931a66;font:600 .86rem/1.6 Vazirmatn,Tahoma,system-ui,sans-serif;text-align:center;box-shadow:0 -8px 24px #0008}' +
      '.ek-off b{color:#fff}.ek-off i{font-style:normal;opacity:.8;font-weight:400}.ek-off.ok{background:#0d2a17;color:#9be3b4;border-top-color:#2ecc7166}' +
      '.ek-off.over{padding-bottom:9px}';
    d.head.appendChild(s);
  }
  /* sit just above the phone tab bar when it is on screen */
  function place() {
    if (!bar) { return; }
    var tb = d.getElementById('ekb'), h = tb && getComputedStyle(tb).display !== 'none' ? tb.getBoundingClientRect().height : 0;
    bar.style.bottom = h ? h + 'px' : ''; bar.classList.toggle('over', !!h);
  }
  addEventListener('resize', place);
  function show() {
    style();
    if (!bar) { bar = d.createElement('div'); bar.className = 'ek-off'; bar.setAttribute('role', 'status'); d.body.appendChild(bar); }
    bar.classList.remove('ok'); bar.hidden = false; place();
    bar.textContent = '';
    var a = d.createElement('span'); a.textContent = '📴 ' + L('اینترنت قطع است؛ صفحه‌ها و داده‌ها از آخرین نسخهٔ ذخیره‌شده نشان داده می‌شوند.', 'ئینتەرنێت پچڕاوە؛ پەڕە و داتاکان لە دوایین وەشانی پاشەکەوتکراوەوە پیشان دەدرێن.', 'You are offline; pages and data come from the last saved copy.');
    bar.appendChild(a);
    lastSync().then(function (m) {
      if (!bar || bar.classList.contains('ok')) { return; }
      var b = d.createElement('i');
      if (m && m.t) { b.textContent = L('آخرین قیمت دریافت‌شده: ', 'دوایین نرخی وەرگیراو: ', 'Last prices received: '); var t = d.createElement('b'); t.textContent = when(m.t); t.dir = 'auto'; b.appendChild(t); }
      else { b.textContent = L('هنوز قیمتی ذخیره نشده است.', 'هێشتا هیچ نرخێک پاشەکەوت نەکراوە.', 'No prices saved yet.'); }
      bar.appendChild(b);
    });
    de.classList.add('ek-offline');
  }
  /* the sections of the site in this page's language, read from its own menu and footer, so the whole site keeps
     opening without internet, not only the pages already visited */
  function sections() {
    var seen = {}, out = [];
    [].forEach.call(d.querySelectorAll('#ekh a[href], #ekf a[href], #eks a[href], #ekb a[href]'), function (a) {
      var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return; }
      if (u.origin !== location.origin || !/^\/[a-z0-9\/_-]*\/$/i.test(u.pathname) || seen[u.pathname]) { return; }
      seen[u.pathname] = 1; out.push(u.pathname);
    });
    return out.slice(0, 80);
  }
  function warm() { try { var c = nav.serviceWorker && nav.serviceWorker.controller; if (c) { c.postMessage({ t: 'warm', pages: sections() }); } } catch (e) { } }
  /* ask the browser to keep this site's storage (what the visitor wrote and sent first, then the saved site) instead of
     clearing it when the device runs low; most browsers decide quietly, at most once a day */
  function persist() {
    try {
      if (!nav.storage || !nav.storage.persist) { return; }
      var k = 'ek_persist_ask', last = +localStorage.getItem(k) || 0;
      if (Date.now() - last < 864e5) { return; }
      localStorage.setItem(k, String(Date.now()));
      nav.storage.persisted().then(function (p) { if (!p) { return nav.storage.persist(); } }).catch(function () { });
    } catch (e) { }
  }
  function online() {
    de.classList.remove('ek-offline');
    if (wasOff && bar) {
      bar.classList.add('ok'); bar.textContent = '✓ ' + L('اتصال برگشت؛ داده‌ها تازه شدند.', 'پەیوەندی گەڕایەوە؛ داتاکان نوێ کرانەوە.', 'Back online; data refreshed.');
      setTimeout(function () { if (bar && bar.classList.contains('ok')) { bar.hidden = true; } }, 4000);
    }
    wasOff = false;
    warm();
    try { w.dispatchEvent(new Event('ek-online')); } catch (e) { }
  }
  function offline() { wasOff = true; show(); }
  function boot() {
    addEventListener('offline', offline);
    addEventListener('online', online);
    if (nav.onLine === false || /[?&]offtest/.test(location.search)) { offline(); }
    if ('serviceWorker' in nav) {
      nav.serviceWorker.register((location.pathname.split('/').slice(0,4).join('/'))+'/_sw_p.js').catch(function () { });
      /* refresh the saved pages a little after load, when the page has done its own work (sw.js limits how often) */
      setTimeout(function () { if (nav.onLine !== false) { warm(); } }, 8000);
      persist();
    }
  }
  w.ekOffline = { lastSync: lastSync };
  if (d.readyState === 'loading') { d.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
