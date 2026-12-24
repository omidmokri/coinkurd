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
    return caches.match(location.origin + '/data/ticker.json').then(function (r) { return r ? r.json() : null; }).then(function (j) {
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
      '.ek-off.over{padding-bottom:9px}.ek-off[hidden]{display:none!important}';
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
    return out.slice(0, 140);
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
    if (nav.onLine === false) { offline(); }
    if ('serviceWorker' in nav) {
      nav.serviceWorker.register('/sw.js').catch(function () { });
      /* refresh the saved pages a little after load, when the page has done its own work (sw.js limits how often) */
      setTimeout(function () { if (nav.onLine !== false) { warm(); } }, 8000);
      persist();
    }
  }
  /* ---------- the bridge to the Entekhab app's nearby (Bluetooth) network: the same code as in assets/chat/chat.js ---------- */
  (function (w) {
    if (w.ekMesh) { return; }
    var M = w.ekMesh = {
      port: null, st: null, fns: [], ok: false,
      on: function (fn) { M.fns.push(fn); if (M.ok) { fn({ t: 'port' }); if (M.st) { fn(M.st); } } },
      send: function (o) {
        try {
          if (M.port) { M.port.postMessage(JSON.stringify(o)); return true; }
          if (M.ok && w.chrome && w.chrome.webview) { w.chrome.webview.postMessage(JSON.stringify(o)); return true; }
        } catch (e) { }
        return false;
      }
    };
    function got(data) {
      var o = null; try { o = typeof data === 'string' && data.length < 400000 ? JSON.parse(data) : null; } catch (e) { }
      if (!o || typeof o.t !== 'string') { return; }
      if (o.t === 'st') { M.st = o; }
      for (var i = 0; i < M.fns.length; i++) { try { M.fns[i](o); } catch (e) { } }
    }
    function ready() { M.ok = true; for (var i = 0; i < M.fns.length; i++) { try { M.fns[i]({ t: 'port' }); } catch (e) { } } M.send({ t: 'st' }); }
    if (!/Entekhab(App|Win)\//.test(navigator.userAgent)) { return; }
    /* Android: the app gives this page (only https://entekhab.net) one message port; a frame inside the page cannot */
    w.addEventListener('message', function (ev) {
      if (ev.source !== null || ev.data !== 'ekmesh1' || !ev.ports || ev.ports.length !== 1) { return; }
      if (M.port) { try { M.port.close(); } catch (e) { } }
      M.port = ev.ports[0]; M.port.onmessage = function (m) { got(m.data); }; ready();
    });
    /* Windows (WebView2): the app answers only https://entekhab.net through chrome.webview */
    if (w.chrome && w.chrome.webview && w.chrome.webview.addEventListener) {
      w.chrome.webview.addEventListener('message', function (ev) { if (ev.data === 'ekmesh1') { if (!M.ok) { ready(); } return; } if (M.ok) { got(ev.data); } });
      try { w.chrome.webview.postMessage('{"t":"hello"}'); } catch (e) { }
    }
  })(w);
  /* ---------- the site copy from phones nearby (Entekhab app, Bluetooth) - Omid Dabbaghchi Mokri ----------
     The app may hold a newer signed copy of the site that it got from another phone with no internet
     (scripts/mesh_bundle.py makes it). When that copy is newer than what this browser last saved, its files go into the
     same offline store the service worker reads (sw.js). They are checked twice: the app checked the signature and
     every file, and this page checks the signature and every file again before saving. */
  var MESH_PUB = 'f684999af0ee6fadcb5fd1fdd5a365b80ba52825a03437c5fd0eaef1e2a5ed2d1e1f0e6cf055c64da448efb3c16acec0446039e1861c1568a7e3a73d4e66b24b', CACHE = { p: 'ek-v1-pages', d: 'ek-v1-data', s: 'ek-v1-static' }, meshBusy = false, meshWait = {};
  function hex(b) { var s = ''; b = new Uint8Array(b); for (var i = 0; i < b.length; i++) { s += ('0' + b[i].toString(16)).slice(-2); } return s; }
  function unb64(s) { var r = atob(s), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) { u[i] = r.charCodeAt(i); } return u; }
  function meshMeta() { return caches.open('ek-v1-meta').then(function (c) { return c.match('/__ek/meta'); }).then(function (r) { return r ? r.json() : {}; }).catch(function () { return {}; }); }
  function meshFile(h) { return new Promise(function (ok) { meshWait[h] = ok; w.ekMesh.send({ t: 'uf', h: h }); setTimeout(function () { if (meshWait[h]) { delete meshWait[h]; ok(null); } }, 30000); }); }
  function meshTake(o) {
    if (meshBusy || !o.v || typeof o.m !== 'string' || typeof o.s !== 'string' || MESH_PUB.length !== 128 || !w.caches || !w.crypto || !crypto.subtle) { return; }
    meshBusy = true;
    var man, key, pub = new Uint8Array(65); pub[0] = 4; for (var i = 0; i < 64; i++) { pub[i + 1] = parseInt(MESH_PUB.substr(i * 2, 2), 16); }
    meshMeta().then(function (m) {
      if (o.v <= (m.mv || 0) || o.v * 1000 <= Math.max(m.w || 0, m.t || 0)) { throw 0; }   /* not newer than what is saved */
      return crypto.subtle.importKey('raw', pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    }).then(function (k) {
      key = k;
      return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unb64(o.s), new TextEncoder().encode(o.m));
    }).then(function (good) {
      if (!good) { throw 0; }
      man = JSON.parse(o.m);
      if (man.v !== o.v || !Array.isArray(man.files) || man.files.length > 300) { throw 0; }
      var chain = Promise.resolve();
      man.files.forEach(function (f) {
        if (!/^[0-9a-f]{64}$/.test(f.h) || !/^\/[a-z0-9\/._-]{0,160}$/.test(f.p) || f.p.indexOf('..') >= 0) { return; }
        chain = chain.then(function () { return meshFile(f.h); }).then(function (b64) {
          if (!b64) { throw 0; }
          var raw = unb64(b64);
          return crypto.subtle.digest('SHA-256', raw).then(function (d) {
            if (hex(d) !== f.h) { throw 0; }
            var name = /\/$|\.html$/.test(f.p) ? CACHE.p : /^\/data\/.*\.json$/.test(f.p) ? CACHE.d : CACHE.s;
            return caches.open(name).then(function (c) { return c.put(location.origin + f.p, new Response(raw, { headers: { 'content-type': String(f.t || 'application/octet-stream') } })); });
          });
        });
      });
      return chain;
    }).then(function () {
      return caches.open('ek-v1-meta').then(function (c) {
        return meshMeta().then(function (m) { m.mv = o.v; m.t = Math.max(m.t || 0, o.v * 1000); return c.put('/__ek/meta', new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } })); });
      });
    }).catch(function () { }).then(function () { meshBusy = false; });
  }
  var meshSeen = 0;
  w.ekMesh.on(function (o) {
    if (o.t === 'port') { w.ekMesh.send({ t: 'uq' }); }
    else if (o.t === 'st' && o.uv && o.uv !== meshSeen) { meshSeen = o.uv; w.ekMesh.send({ t: 'uq' }); }
    else if (o.t === 'uv') { meshTake(o); }
    else if (o.t === 'ufd' && typeof o.h === 'string' && meshWait[o.h]) { var f = meshWait[o.h]; delete meshWait[o.h]; f(typeof o.d === 'string' ? o.d : null); }
  });
  w.ekOffline = { lastSync: lastSync };
  if (d.readyState === 'loading') { d.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
