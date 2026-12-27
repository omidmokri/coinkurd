/* entekhab.net service worker — installable app + offline reading. Author: Omid Dabbaghchi Mokri.
   Pages, data and scripts: network first (always fresh when online), cached copy when offline.
   Images and fonts: cache first. Third-party requests (Binance, TradingView…) are never touched. */
const V = 'ek-v1', STATIC = V + '-static', PAGES = V + '-pages', DATA = V + '-data';
const DHOST = 'https://data.entekhab.net';   /* scripts/data_host.py */
const CORE = ['/', '/offline.html', '/assets/ui.css', '/assets/ui.js', '/assets/logo-h.webp', '/assets/favicon-32.png', '/assets/icon-192.png',
  /* the text fonts, served from this domain since 2026-11-20: cached on install so an offline page reads in its own typeface */
  '/assets/fonts/Vazirmatn-Regular.woff2?v=1', '/assets/fonts/Vazirmatn-Bold.woff2?v=1'];
self.addEventListener('install', e => { e.waitUntil(caches.open(STATIC).then(c => c.addAll(CORE.concat(['/assets/offline.js']))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V + '-') && !k.startsWith('ek-tts-'))   /* voices (~90 MB each) survive site updates */.map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const META = V + '-meta', META_KEY = '/__ek/meta';
/* kept ready for reading without internet: the home page, today's report, my space, the indicators, the encyclopedia,
   the glossary, the coins list and the data they show (prices, indicator state). Refreshed at most every 30 minutes,
   and never on a connection that asks to save data. */
const WARM_PAGES = ['/', '/today/', '/me/', '/indicators/', '/encyclopedia/', '/glossary/', '/coins/', '/chat/'];
const WARM_DATA = ['/data/quotes.json', '/data/ticker.json', '/data/indicators.json', '/data/kind.json', '/data/live.json', '/data/signals.json', '/data/fx/latest.json',
  /* Omid's quotes: the line of the day on /me/ and the list on /quotes/ (a language whose file is not there yet is skipped) */
  '/data/quotes/fa.json', '/data/quotes/ckb.json', '/data/quotes/en.json',
  /* the home page asks for the week's posts only when a room opens (index.html beforeRoom): kept here so the archive opens offline too */
  '/data/meta.json', '/data/post_new.json', '/data/posts_week.json',
  /* My space, the live market's first picture, the heatmap, the tools, the academy and the chat's list of places */
  '/data/market.json', '/data/posts_me.json', '/data/mm.json', '/data/score.json', '/data/last.json', '/data/logos/index.json', '/data/ohlc/index.json',
  '/data/candles/BTC_1d.json', '/data/candles/BTC_1h.json', '/data/chat/relays.json', '/encyclopedia/index.json', '/encyclopedia/meta.json'];
/* the scripts and style sheets a page names, in either kind of quotes, wherever they lie on this site (/assets/, /me/, /station/ …;
   until 2026-12-27 only /assets/ in double quotes was read, and the journal, the board, the station and seven more opened
   without their scripts). What a script fetches by itself is named here, beside the script that does. */
const WITH = { '/assets/board/page.js': ['words.js', 'draw.js', 'app.js', 'live.js', 'cloud.js', 'templates.js', 'market.js', 'pdf.js'] };
/* the letters of the headings and the marks at the foot of every page */
const WARM_LOOK = ['/assets/fonts/SpaceGrotesk-500.woff2', '/assets/fonts/SpaceGrotesk-700.woff2', '/assets/fonts/Vazirmatn-Black.woff2',
  '/assets/coin-front.webp', '/assets/coin-back.webp', '/assets/apple-touch-icon.png'].concat(['telegram', 'youtube', 'x', 'instagram', 'facebook'].map(n => '/assets/brands/' + n + '.svg'));
function codeOf(html, page) {
  const out = [], base = location.origin + page, add = h => {
    let u; try { u = new URL(h.replace(/&amp;/g, '&'), base); } catch (e) { return; }
    if (u.origin !== location.origin || !/\.(m?js|css)$/.test(u.pathname) || u.pathname === '/sw.js') return;
    out.push(u.pathname + u.search);
    (WITH[u.pathname] || []).forEach(f => out.push(u.pathname.replace(/[^/]+$/, f) + u.search));
  };
  for (const x of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*(["'])([^"'#]+)\1/g)) add(x[2]);
  for (const x of html.matchAll(/"u":"(\/assets\/[^"#]+)"/g)) add(x[1]);
  /* the live market's words lie apart by language (scripts/market_words.mjs); the page's own is enough here */
  const l = (/<html[^>]*\blang=["']?([a-z]+)/.exec(html) || [])[1], w = l && new RegExp('/assets/pro/words-' + l + '\\.js\\?v=\\w+').exec(html);
  if (w) add(w[0]);
  return out;
}
async function meta(patch) {
  const c = await caches.open(META), r = await c.match(META_KEY);
  let m = {}; try { m = r ? await r.json() : {}; } catch (e) { m = {}; }
  if (patch) { Object.assign(m, patch); await c.put(META_KEY, new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } })); }
  return m;
}
let warming = null;
/* room on the device: the visitor's own things (what they wrote, sent or keep in My space) live outside these caches and
   are never touched here; when space runs short, the oldest saved site pages and files go first */
async function roomy() {
  try {
    const est = self.navigator.storage && await self.navigator.storage.estimate();
    if (!est || !est.quota) return true;
    if (est.usage / est.quota < 0.8) return true;
    await trim(PAGES, 60); await trim(STATIC, 100);
    return false;
  } catch (e) { return true; }
}
async function warm(force, extra) {
  if (warming) return warming;
  const sd = self.navigator && self.navigator.connection && self.navigator.connection.saveData;
  const m = await meta();
  if (sd || (!force && m.w && Date.now() - m.w < 30 * 60 * 1000)) return;
  const list = WARM_PAGES.concat((extra || []).filter(u => typeof u === 'string' && /^\/[a-z0-9\/_-]{0,80}\/$/i.test(u) && !u.includes('//'))).filter((u, i, a) => a.indexOf(u) === i).slice(0, 150);
  warming = (async () => {
    const pages = await caches.open(PAGES), data = await caches.open(DATA), stat = await caches.open(STATIC), subs = new Set(WARM_LOOK);
    for (const u of list) {
      if (!(await roomy())) break;
      try {
        const res = await fetch(u, { cache: 'no-cache' });
        if (!res.ok || res.type !== 'basic') continue;
        const html = await res.clone().text();
        await pages.put(location.origin + u, res);
        for (const x of codeOf(html, u)) subs.add(x);
      } catch (e) { }
    }
    /* a file is asked for again when the page names a newer version of it (?v=), so a saved page never meets an older script */
    const ver = (await meta()).ver || {}, now = {};
    for (const u of subs) {
      try {
        const [f, q] = u.split('?'), k = location.origin + f; now[f] = q || '';
        if (ver[f] === now[f] && await stat.match(k)) continue;
        const r = await fetch(u); if (r.ok && r.type === 'basic') await stat.put(k, r); else delete now[f];
      } catch (e) { delete now[u.split('?')[0]]; }
    }
    await meta({ ver: now });
    let gotData = false;
    for (const u of WARM_DATA) { try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok && r.type === 'basic') { await data.put(location.origin + u, r); gotData = true; } } catch (e) { } }
    await meta(gotData ? { w: Date.now(), t: Date.now() } : { w: Date.now() });
  })().finally(() => { warming = null; });
  return warming;
}
self.addEventListener('message', e => { if (e.data && e.data.t === 'warm') e.waitUntil(warm(false, Array.isArray(e.data.pages) ? e.data.pages : [])); });
async function trim(name, max) { const c = await caches.open(name), ks = await c.keys(); for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]); }
/* the answer goes to the page at once and is saved beside it: saving first held a big file (the 15 MB archive) back until
   the last byte, and a full disk turned a good answer into an error */
async function netFirst(req, name, key, max, e) {
  try {
    const res = await fetch(req);
    if (res.ok && (res.type === 'basic' || (res.type === 'cors' && new URL(req.url).origin === DHOST))) {
      const copy = res.clone();
      e.waitUntil((async () => { try { const c = await caches.open(name); await c.put(key, copy); await trim(name, max); if (name === DATA) await meta({ t: Date.now() }); } catch (x) { } })());
    }
    return res;
  } catch (err) {
    const hit = await caches.match(key);
    if (hit) return hit;
    if (req.mode === 'navigate') return (await caches.match('/offline.html')) || Response.error();
    return Response.error();
  }
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  /* old price files from the site's second host: kept for reading without internet under this site's own address, like the rest of /data/ */
  if (u.origin === DHOST && u.pathname.startsWith('/data/') && u.pathname.endsWith('.json')) { e.respondWith(netFirst(req, DATA, location.origin + u.pathname, 60, e)); return; }
  if (u.origin !== location.origin) return;
  const key = u.origin + u.pathname;                       // ignore ?v= cache-busters so the store stays small
  if (req.mode === 'navigate') { e.respondWith(netFirst(req, PAGES, key, 240, e)); return; }
  if (/^\/(data|encyclopedia|academy)\//.test(u.pathname) && u.pathname.endsWith('.json')) { e.respondWith(netFirst(req, DATA, key, 60, e)); return; }
  if (/\.(m?js|css|webmanifest)$/.test(u.pathname)) { e.respondWith(netFirst(req, STATIC, key, 500, e)); return; }
  /* ignoreSearch: the text fonts are kept on install under their address with ?v= */
  if (/\.(webp|png|jpg|jpeg|svg|ico|woff2?)$/.test(u.pathname)) {
    e.respondWith(caches.open(STATIC).then(c => c.match(key, { ignoreSearch: true }).then(m => m || fetch(req).then(res => { if (res.ok && res.type === 'basic') c.put(key, res.clone()); return res; }))));
  }
});

/* ---------- alert notifications even when the site is closed (Omid Dabbaghchi Mokri) ----------
   The page asks for this; the worker subscribes this browser to its own free push service (Chrome, Firefox, Edge,
   Safari) and gives Omid's server the push address and the alerts. When an alert fires there, a push with no content
   wakes this worker, which fetches the text and shows it. Pages talk to the server only through here. */
const PUSH = 'https://push.77-216-236-152.sslip.io/push/', PUSH_KEY = '/__ek/push';
const PT = {
  fa: { hi: '✓ اعلان هشدارها روشن شد؛ حتی وقتی سایت بسته است خبرت می‌کنیم.', gen: 'یکی از هشدارهایت فعال شد؛ برای دیدن بزن.' },
  ckb: { hi: '✓ ئاگادارکردنەوەی ئاگادارکەرەوەکان چالاک کرا؛ تەنانەت کاتێک ماڵپەڕ داخراوە ئاگادارت دەکەینەوە.', gen: 'یەکێک لە ئاگادارکەرەوەکانت کاری کرد؛ بۆ بینین دەستی لێ بدە.' },
  en: { hi: '✓ Alert notifications are on; you will hear from us even when the site is closed.', gen: 'One of your alerts fired; tap to see it.' }
};
async function pget() { try { const r = await (await caches.open(META)).match(PUSH_KEY); return r ? await r.json() : {}; } catch (e) { return {}; } }
async function pset(o) { const c = await caches.open(META); await c.put(PUSH_KEY, new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } })); }
async function pid(sub) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sub.endpoint)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32); }
const b64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); const r = atob(s + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(r, c => c.charCodeAt(0)); };
async function pj(path, body) {
  const r = await fetch(PUSH + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'http ' + r.status); return j;
}
const lng = l => (l === 'ckb' || l === 'en' ? l : 'fa');
async function pushOn(d) {
  const st = await pget(), lang = lng(d.lang); await pset(Object.assign(st, { lang }));
  let sub = await self.registration.pushManager.getSubscription();
  if (!sub) { const k = await pj('key'); sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(k.k) }); }
  const j = await pj('sub', { ep: sub.endpoint, lang, alerts: Array.isArray(d.alerts) ? d.alerts.slice(0, 50) : [] });
  return { ok: true, id: j.id, n: j.n };
}
async function pushOff() {
  const sub = await self.registration.pushManager.getSubscription();
  if (sub) { try { await pj('off', { ep: sub.endpoint }); } catch (e) { } try { await sub.unsubscribe(); } catch (e) { } }
  return { ok: true };
}
async function pushFired(after) {
  const sub = await self.registration.pushManager.getSubscription(); if (!sub) return { ok: false, gone: true };
  const id = await pid(sub), r = await fetch(PUSH + 'fired?id=' + id + '&after=' + (+after || 0));
  if (r.status === 404) return { ok: false, gone: true };
  const j = await r.json(); return { ok: true, log: Array.isArray(j.log) ? j.log : [] };
}
self.addEventListener('message', e => {
  const d = e.data, port = e.ports && e.ports[0]; if (!d || typeof d.t !== 'string' || d.t.indexOf('push-') !== 0) return;
  const job = d.t === 'push-on' || d.t === 'push-sync' ? pushOn(d) : d.t === 'push-off' ? pushOff() : d.t === 'push-fired' ? pushFired(d.after) : Promise.resolve({ ok: false });
  e.waitUntil(job.then(r => { if (port) port.postMessage(r); }, err => { if (port) port.postMessage({ ok: false, error: String(err && err.message || err) }); }));
});
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    const st = await pget(), T = PT[lng(st.lang)];
    let evs = [];
    try { const sub = await self.registration.pushManager.getSubscription(); if (sub) { const r = await fetch(PUSH + 'pending?id=' + await pid(sub)); if (r.ok) evs = ((await r.json()).q || []).slice(-10); } } catch (x) { }
    if (!evs.length) return self.registration.showNotification('entekhab.net', { body: T.gen, tag: 'ekpro', icon: '/assets/icon-192.png', data: { u: '/me/#alerts' } });
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cl.forEach(c => c.postMessage({ t: 'push-fired', evs }));
    for (const v of evs) {
      if (v.hello) await self.registration.showNotification('entekhab.net', { body: T.hi, tag: 'ekpro-hello', icon: '/assets/icon-192.png', data: { u: '/me/#alerts' } });
      else await self.registration.showNotification(String(v.title || 'entekhab.net').slice(0, 80), { body: String(v.body || '').slice(0, 240), tag: 'ekpro-' + String(v.aid || '').slice(0, 40), renotify: true, icon: '/assets/icon-192.png', data: { u: '/me/#alerts' } });
    }
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = new URL('/me/#alerts', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cl => {
    for (const c of cl) { if (new URL(c.url).pathname === '/me/' && 'focus' in c) { c.navigate(u).catch(() => { }); return c.focus(); } }
    return self.clients.openWindow(u);
  }));
});
