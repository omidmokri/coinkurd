/* Entekhab browser extension — service worker
   Every 5 minutes: market snapshot from entekhab.net (+ live prices from Binance's public data API when reachable),
   the toolbar tooltip price, price alerts and (optional) new Coin_Kurd post notifications. Nothing about the user is sent anywhere.

   ⚠️⚠️⚠️ THE LOGO RULE — set by the site's owner, and repeated by him: THE LOGO IS NEVER COVERED. ⚠️⚠️⚠️
   Chrome draws a badge (setBadgeText) ON TOP of the toolbar icon — over the logo — whatever its length, and an
   earlier version did exactly that with the price. So this extension:
     • never sets badge text (only ever setBadgeText({ text: '' }), which clears it),
     • never sets a badge colour and never paints its own icon (no setIcon with imageData / canvas),
     • never draws anything over the logo in the popup.
   The price lives in the icon's TOOLTIP instead (setTitle) and inside the popup.
   scripts/build_extension.py refuses to package a build that breaks this, and tests/test_extension_logo.py checks
   the popup. Do not bring the badge back — not shorter, not smaller, not as an option. */
'use strict';
const SITE = 'https://entekhab.net';
const BINANCE = 'https://data-api.binance.vision/api/v3';
const DEFAULTS = { lang: 'fa', tip: 'BTC', alerts: [], notifyPosts: false, lastPostId: 0 };

async function settings() {
  const s = await chrome.storage.local.get(Object.keys(DEFAULTS).concat('badge'));
  if (s.badge !== undefined) {               // 1.5.x kept its coin under "badge": it now names the tooltip's coin
    if (s.tip === undefined) { s.tip = s.badge; await chrome.storage.local.set({ tip: s.tip }); }
    await chrome.storage.local.remove('badge'); delete s.badge;
  }
  return { ...DEFAULTS, ...s };
}

async function getJSON(url, ms = 10000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

// live prices for a handful of coins; falls back silently to the site snapshot
async function live(coins) {
  const syms = [...new Set(coins)].filter(c => /^[A-Z0-9]{2,12}$/.test(c) && !['USDT', 'USDC', 'GOLD'].includes(c)).map(c => c + 'USDT');
  if (!syms.length) return {};
  try {
    const d = await getJSON(`${BINANCE}/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(syms))}&type=MINI`, 8000);
    const o = {}; d.forEach(x => { const p = +x.lastPrice, op = +x.openPrice; o[x.symbol.replace(/USDT$/, '')] = { price: p, chg24: op ? (p / op - 1) * 100 : null }; });
    return o;
  } catch (e) { return {}; }
}

/* the only badge call this extension may make: an empty one, which removes any badge an older version left */
async function clearIcon() { try { await chrome.action.setBadgeText({ text: '' }); } catch (e) { } }

async function tick() {
  const s = await settings();
  let market = null;
  try { market = await getJSON(`${SITE}/data/market.json?t=${Date.now()}`); } catch (e) { }
  const want = [s.tip, ...s.alerts.map(a => a.coin)].filter(c => c && c !== 'OFF');
  const lv = await live(want);
  const price = c => (lv[c] && lv[c].price) || ((market && market.coins || []).find(x => x.coin === c) || {}).price;
  const chg = c => (lv[c] && lv[c].chg24 != null ? lv[c].chg24 : ((market && market.coins || []).find(x => x.coin === c) || {}).chg24);
  const patch = { checkedAt: Date.now(), live: lv };
  if (market) { patch.market = market; patch.marketAt = Date.now(); }
  await chrome.storage.local.set(patch);

  // the toolbar icon: the logo alone, never covered (THE LOGO RULE above) — the price goes in its tooltip
  await clearIcon();
  const tc = s.tip && s.tip !== 'OFF' ? s.tip : null;
  if (tc && price(tc)) {
    const ch = chg(tc);
    await chrome.action.setTitle({ title: `${tc}: $${price(tc).toLocaleString('en-US', { maximumFractionDigits: 6 })}` + (ch != null ? ` (${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%)` : '') + ' — Entekhab' });
  } else await chrome.action.setTitle({ title: chrome.i18n.getMessage('extTitle') || 'Entekhab' });

  // price alerts (one-shot)
  let changed = false;
  for (const a of s.alerts) {
    if (a.hit) continue;
    const p = price(a.coin); if (!p) continue;
    if ((a.op === '>' && p >= a.price) || (a.op === '<' && p <= a.price)) {
      a.hit = Date.now(); changed = true;
      const up = a.op === '>', px = '$' + p.toLocaleString('en-US', { maximumFractionDigits: 6 });
      const N = {
        fa: ['هشدار قیمت', `${a.coin} ${up ? 'بالاتر از' : 'پایین‌تر از'} $${a.price} رسید — ${px}`],
        ckb: ['ئاگاداریی نرخ', `${a.coin} گەیشتە ${up ? 'سەرووی' : 'خوارووی'} $${a.price} — ${px}`],
        ar: ['تنبيه السعر', `بلغ ${a.coin} ${up ? 'أعلى من' : 'أدنى من'} $${a.price} — ${px}`],
        en: ['Price alert', `${a.coin} went ${up ? 'above' : 'below'} $${a.price} — ${px}`]
      }[s.lang] || [];
      const id = 'alert-' + a.id;
      await notify(id, `${N[0] || 'Entekhab'}: ${a.coin}`, N[1] || `${a.coin} ${px}`, `${SITE}/coins/${a.coin.toLowerCase()}/`);
    }
  }
  if (changed) await chrome.storage.local.set({ alerts: s.alerts });

  // new channel posts
  if (s.notifyPosts) {
    try {
      const d = await getJSON(`${SITE}/api/v1/posts_latest.json?t=${Date.now()}`);
      const posts = d.posts || [], top = posts.length ? posts[0].id : 0;
      if (s.lastPostId && top > s.lastPostId) {
        for (const p of posts.filter(x => x.id > s.lastPostId).slice(0, 3).reverse()) await notify('post-' + p.id, 'Coin_Kurd', p.title || '', p.page || `${SITE}/p/${p.id}/`);
      }
      if (top) await chrome.storage.local.set({ lastPostId: top, posts: posts.slice(0, 20), postsAt: Date.now() });
    } catch (e) { }
  }
}

async function notify(id, title, message, url) {
  const { links = {} } = await chrome.storage.local.get('links');
  links[id] = url; const keys = Object.keys(links); if (keys.length > 60) keys.slice(0, keys.length - 60).forEach(k => delete links[k]);
  await chrome.storage.local.set({ links });
  chrome.notifications.create(id, { type: 'basic', iconUrl: 'icons/icon128.png', title, message: String(message).slice(0, 240), priority: 1 });
}
chrome.notifications.onClicked.addListener(async id => {
  const { links = {} } = await chrome.storage.local.get('links');
  if (links[id] && links[id].startsWith(SITE)) chrome.tabs.create({ url: links[id] });
  chrome.notifications.clear(id);
});

function ensureAlarm() { chrome.alarms.get('tick', a => { if (!a) chrome.alarms.create('tick', { periodInMinutes: 5, delayInMinutes: 0.1 }); }); }
chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(Object.keys(DEFAULTS).concat('badge'));
  const init = {};
  if (cur.badge !== undefined) { if (cur.tip === undefined) init.tip = cur.badge; await chrome.storage.local.remove('badge'); }   // 1.5.x → 1.6
  for (const k in DEFAULTS) if (cur[k] === undefined && init[k] === undefined) init[k] = DEFAULTS[k];
  if (Object.keys(init).length) await chrome.storage.local.set(init);
  await clearIcon();
  ensureAlarm(); tick();
});
chrome.runtime.onStartup.addListener(() => { clearIcon(); ensureAlarm(); tick(); });
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'tick') tick(); });
chrome.runtime.onMessage.addListener((m, _s, reply) => { if (m && m.type === 'refresh') { tick().then(() => reply({ ok: true })).catch(() => reply({ ok: false })); return true; } });
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && (ch.tip || ch.alerts)) tick(); });

// omnibox:  "ek btc" → coin page,  "ek academy" / "ek lab" / … → section
/* every page of the site's menu, from the same generated list as the popup (Chrome's worker loads it here, Firefox lists it in its manifest) */
if (typeof importScripts === 'function') importScripts('pages.js');
const PAGES = [
  ['encyclopedia', '/encyclopedia/', 'دانشنامهٔ بازارهای مالی · Encyclopedia of financial markets'],
  ['enc', '/encyclopedia/', 'دانشنامه · Encyclopedia'],
  ['satoshi', '/satoshi/', 'داستان ساتوشی · Satoshi’s story'],
  ['map', '/map/', 'نقشهٔ یادگیری · Learning map'],
  ['battle', '/battle/', 'نبرد من · My Battle'],
  ['apps', '/app/', 'اپلیکیشن‌ها: اندروید، آیفون، ویندوز · Apps: Android, iPhone, Windows'],
  ['bot', '/trade-bot/', 'ربات معامله‌گر انتخاب · Entekhab trading bot'],
  ['academy', '/academy/', 'آکادمی کریپتو · Crypto Academy'], ['lab', '/academy/lab/', 'آزمایشگاه و شبیه‌ساز · Lab & simulator'],
  ['learn', '/learn/', 'مسیر یادگیری · Learning path'], ['glossary', '/academy/glossary/', 'اصطلاحات · Glossary'],
  ['dashboard', '/dashboard/', 'داشبورد بازار · Market dashboard'], ['tools', '/tools/', 'ابزارها · Tools'],
  ['safety', '/safety/', 'بررسی کلاهبرداری و امنیت · Scam & safety check'], ['terminal', '/terminal/', 'ترمینال · Terminal'], ['coins', '/coins/', 'همهٔ کوین‌ها · All coins']
];
for (const c of (self.EK_PAGES || { cats: [] }).cats) for (const it of c.items) {
  const k = it.h.replace(/^\/|\/$/g, '').split('/').pop();
  if (/^[a-z0-9-]{2,40}$/.test(k) && !PAGES.some(p => p[0] === k)) PAGES.push([k, it.h, it.t.fa + ' · ' + it.t.en]);
}
function xml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c])); }
chrome.omnibox.setDefaultSuggestion({ description: 'Entekhab: نام کوین (btc, eth…) یا market, journal, calendar, floor, satoshi, academy, apps' });
chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  const q = text.trim().toLowerCase(); const { market } = await chrome.storage.local.get('market');
  const coins = ((market && market.coins) || []).map(c => c.coin.toLowerCase());
  const out = [];
  coins.filter(c => c.startsWith(q)).slice(0, 5).forEach(c => out.push({ content: `${SITE}/coins/${c}/`, description: `<match>${xml(c.toUpperCase())}</match> — <url>entekhab.net/coins/${xml(c)}/</url>` }));
  PAGES.filter(p => p[0].startsWith(q) || (q.length > 1 && p[2].toLowerCase().includes(q))).filter((p, i, a) => a.findIndex(x => x[1] === p[1]) === i).slice(0, 5).forEach(p => out.push({ content: SITE + p[1], description: `<match>${xml(p[0])}</match> — ${xml(p[2])}` }));
  suggest(out);
});
chrome.omnibox.onInputEntered.addListener(text => {
  const q = text.trim(); let url;
  if (q.startsWith(SITE + '/')) url = q;
  else { const p = PAGES.find(x => x[0] === q.toLowerCase()); url = p ? SITE + p[1] : /^[a-z0-9]{2,12}$/i.test(q) ? `${SITE}/coins/${q.toLowerCase()}/` : `${SITE}/academy/`; }
  chrome.tabs.update({ url });
});

/* ---------- Browser guard (Omid Dabbaghchi Mokri) ----------
   Off until the reader turns it on in Settings, which also asks the browser for the one extra permission it needs
   (webNavigation: see which site a tab is about to open). It never sends the sites you visit anywhere. Once a day it
   downloads the first 4 bytes of the SHA-256 of every domain on the public scam lists (MetaMask, ScamSniffer,
   Phishing.Database, OpenPhish) from entekhab's checker; a site is looked up here, in the browser, and only
   when its 4 bytes match does it ask for the full hashes behind those 4 bytes — thousands of names share each — to be
   sure. A listed site is replaced by a warning page; "continue anyway" lets that one site through for this session. */
const GUARD = 'https://guard.77-216-236-152.sslip.io/guard/';
let GP = null;
function gDec(b64) { const s = atob(b64), u = new Uint32Array(s.length / 4); for (let i = 0; i < u.length; i++) u[i] = ((s.charCodeAt(i * 4) << 24) | (s.charCodeAt(i * 4 + 1) << 16) | (s.charCodeAt(i * 4 + 2) << 8) | s.charCodeAt(i * 4 + 3)) >>> 0; return u; }
async function guardLoad(force) {
  const s = await chrome.storage.local.get(['gPre', 'gAt']);
  if (!force && s.gPre && Date.now() - (s.gAt || 0) < 864e5) { GP = gDec(s.gPre); return; }
  try { const d = await getJSON(GUARD + 'prefix', 60000); if (d && d.p) { await chrome.storage.local.set({ gPre: d.p, gAt: Date.now(), gN: d.n }); GP = gDec(d.p); return; } } catch (e) { }
  if (s.gPre) GP = gDec(s.gPre);
}
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function gHas(p) { let lo = 0, hi = GP.length; while (lo < hi) { const m = (lo + hi) >> 1; if (GP[m] < p) lo = m + 1; else hi = m; } return lo < GP.length && GP[lo] === p; }
async function guardNav(d) {
  if (d.frameId !== 0 || !/^https?:/.test(d.url)) return;
  const { guardOn, blockList = [] } = await chrome.storage.local.get(['guardOn', 'blockList']); if (!guardOn && !blockList.length) return;
  let host; try { host = new URL(d.url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { return; }
  if (host === 'entekhab.net' || host.endsWith('.entekhab.net')) return;
  /* site firewall (owner 2026-12-22, Omid Dabbaghchi Mokri): the sites the reader blocked themselves, with their
     subdomains, never open; the list stays in this browser and is changed only in the extension's settings */
  if (blockList.length) {
    const hp = host.split('.');
    for (let i = 0; i < hp.length - 1; i++) if (blockList.includes(hp.slice(i).join('.'))) { chrome.tabs.update(d.tabId, { url: chrome.runtime.getURL('guard.html') + '?b#' + encodeURIComponent(d.url) }); return; }
  }
  if (!guardOn) return;
  const ses = chrome.storage.session ? await chrome.storage.session.get('gAllow') : {}; if ((ses.gAllow || []).includes(host)) return;
  if (!GP) await guardLoad(false); if (!GP || !GP.length) return;
  const parts = host.split('.'), cands = []; for (let i = 0; i < parts.length - 1; i++) cands.push(parts.slice(i).join('.'));
  for (const c of cands) {
    const h = await sha(c), p = parseInt(h.slice(0, 8), 16); if (!gHas(p)) continue;
    let full = []; try { full = (await getJSON(GUARD + 'hit?p=' + h.slice(0, 8), 10000)).h || []; } catch (e) { }
    if (full.includes(h)) { chrome.tabs.update(d.tabId, { url: chrome.runtime.getURL('guard.html') + '#' + encodeURIComponent(d.url) }); return; }
  }
}
function guardWire() { if (chrome.webNavigation && !chrome.webNavigation.onBeforeNavigate.hasListener(guardNav)) chrome.webNavigation.onBeforeNavigate.addListener(guardNav); }
guardWire();
if (chrome.permissions && chrome.permissions.onAdded) chrome.permissions.onAdded.addListener(() => { guardWire(); guardLoad(true); });
chrome.alarms.create('guard', { periodInMinutes: 720 });
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'guard') chrome.storage.local.get('guardOn').then(s => { if (s.guardOn) guardLoad(false); }); });
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m && m.guard === 'allow' && m.host && sender.url && sender.url.startsWith(chrome.runtime.getURL('guard.html'))) {
    (chrome.storage.session ? chrome.storage.session.get('gAllow') : Promise.resolve({})).then(s => { const a = (s.gAllow || []).concat(m.host).slice(-50); return chrome.storage.session ? chrome.storage.session.set({ gAllow: a }) : null; }).then(() => reply(true));
    return true;
  }
  if (m && m.guard === 'load') { guardLoad(true).then(() => reply(!!(GP && GP.length))); return true; }
});
