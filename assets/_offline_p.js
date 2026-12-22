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
  function when(t) {
    var dt = new Date(t), loc = lang() === 'fa' ? 'fa-IR' : lang() === 'ckb' ? 'ckb-IQ' : 'en-GB', s = '';
    try {
      var o = { hour: '2-digit', minute: '2-digit' };
      if (Date.now() - t > 20 * 3600 * 1000) { o.day = 'numeric'; o.month = 'short'; }
      s = dt.toLocaleString(loc, o);
    } catch (e) { s = ('0' + dt.getHours()).slice(-2) + ':' + ('0' + dt.getMinutes()).slice(-2); }
    return s;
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
  function warm() { try { var c = nav.serviceWorker && nav.serviceWorker.controller; if (c) { c.postMessage({ t: 'warm' }); } } catch (e) { } }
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
    }
  }
  w.ekOffline = { lastSync: lastSync };
  if (d.readyState === 'loading') { d.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
