/* entekhab.net service worker — installable app + offline reading. Author: Omid Dabbaghchi Mokri.
   Pages, data and scripts: network first (always fresh when online), cached copy when offline.
   Images and fonts: cache first. Third-party requests (Binance, TradingView…) are never touched. */
const V = 'ek-v1', STATIC = V + '-static', PAGES = V + '-pages', DATA = V + '-data';
const CORE = ['/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/_p.html', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/offline_p.html', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/ui.css', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/ui.js', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/logo-h.webp', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/favicon-32.png', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/icon-192.png',
  /* the text fonts, served from this domain since 2026-11-20: cached on install so an offline page reads in its own typeface */
  '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/fonts/Vazirmatn-Regular.woff2?v=1', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/fonts/Vazirmatn-Bold.woff2?v=1'];
self.addEventListener('install', e => { e.waitUntil(caches.open(STATIC).then(c => c.addAll(CORE.concat(['/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/assets/offline.js']))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V + '-') && !k.startsWith('ek-tts-'))   /* voices (~90 MB each) survive site updates */.map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const META = V + '-meta', META_KEY = '/__ek/meta';
/* kept ready for reading without internet: the home page, today's report, my space, the indicators, the encyclopedia,
   the glossary, the coins list and the data they show (prices, indicator state). Refreshed at most every 30 minutes,
   and never on a connection that asks to save data. */
const WARM_PAGES = ['/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/today/', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/me/', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/indicators/', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/encyclopedia/', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/glossary/', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/coins/', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/chat/'];
const WARM_DATA = ['/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/quotes.json', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/ticker.json', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/indicators.json', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/kind.json', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/live.json', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/signals.json', '/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/fx/latest.json'];
async function meta(patch) {
  const c = await caches.open(META), r = await c.match(META_KEY);
  let m = {}; try { m = r ? await r.json() : {}; } catch (e) { m = {}; }
  if (patch) { Object.assign(m, patch); await c.put(META_KEY, new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } })); }
  return m;
}
let warming = null;
async function warm(force) {
  if (warming) return warming;
  const sd = self.navigator && self.navigator.connection && self.navigator.connection.saveData;
  const m = await meta();
  if (sd || (!force && m.w && Date.now() - m.w < 30 * 60 * 1000)) return;
  warming = (async () => {
    const pages = await caches.open(PAGES), data = await caches.open(DATA), stat = await caches.open(STATIC), subs = new Set();
    for (const u of WARM_PAGES) {
      try {
        const res = await fetch(u, { cache: 'no-cache' });
        if (!res.ok || res.type !== 'basic') continue;
        const html = await res.clone().text();
        await pages.put(location.origin + u, res);
        for (const x of html.matchAll(/(?:src|href)="(\/omidmokri\/coinkurd\/[0-9a-f]+\/assets\/[^"#?]+\.(?:js|css))(?:\?[^"]*)?"/g)) subs.add(x[1]);
      } catch (e) { }
    }
    for (const u of subs) { try { if (!(await stat.match(location.origin + u))) { const r = await fetch(u); if (r.ok && r.type === 'basic') await stat.put(location.origin + u, r); } } catch (e) { } }
    let gotData = false;
    for (const u of WARM_DATA) { try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok && r.type === 'basic') { await data.put(location.origin + u, r); gotData = true; } } catch (e) { } }
    await meta(gotData ? { w: Date.now(), t: Date.now() } : { w: Date.now() });
  })().finally(() => { warming = null; });
  return warming;
}
self.addEventListener('message', e => { if (e.data && e.data.t === 'warm') e.waitUntil(warm(false)); });
async function trim(name, max) { const c = await caches.open(name), ks = await c.keys(); for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]); }
async function netFirst(req, name, key, max) {
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') { const c = await caches.open(name); await c.put(key, res.clone()); trim(name, max); if (name === DATA) meta({ t: Date.now() }); }
    return res;
  } catch (err) {
    const hit = await caches.match(key);
    if (hit) return hit;
    if (req.mode === 'navigate') return (await caches.match('/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/offline_p.html')) || Response.error();
    return Response.error();
  }
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (u.origin !== location.origin) return;
  const key = u.origin + u.pathname;                       // ignore ?v= cache-busters so the store stays small
  if (req.mode === 'navigate') { e.respondWith(netFirst(req, PAGES, key, 80)); return; }
  if (u.pathname.startsWith('/omidmokri/coinkurd/e24bc35c43deaf4b46f55b6478ebf9e53373ae21/data/') && u.pathname.endsWith('.json')) { e.respondWith(netFirst(req, DATA, key, 60)); return; }
  if (/\.(js|css|webmanifest)$/.test(u.pathname)) { e.respondWith(netFirst(req, STATIC, key, 120)); return; }
  if (/\.(webp|png|jpg|jpeg|svg|ico|woff2?)$/.test(u.pathname)) {
    e.respondWith(caches.open(STATIC).then(c => c.match(key).then(m => m || fetch(req).then(res => { if (res.ok && res.type === 'basic') c.put(key, res.clone()); return res; }))));
  }
});
