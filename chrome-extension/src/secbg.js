/* Entekhab browser extension: the security part of the background. Author: Omid Dabbaghchi Mokri.
   Everything here is off until the reader turns it on in the Security tab, and each part asks the browser for its own
   permission at that moment:
     guardOn   warns before a listed or look-alike site opens         webNavigation
     pageOn    warns inside pages (swapped address, recovery phrase)  access to pages
     dlOn      holds a suspicious download until the reader decides   downloads
   WHAT LEAVES THE BROWSER: for the scam lists, the first 4 bytes of the SHA-256 of a site's name, and only when they are in
   the list kept here or the reader asked for a check. Thousands of names share 4 bytes. No page address, page text,
   message, wallet address or download is sent, logged or stored; of warnings only their number is kept.
   Everything a page or its script says is treated as hostile: it is checked for kind and length, never used as code or HTML. */
'use strict';
const GUARD = 'https://guard.77-216-236-152.sslip.io/guard/';
const EXT = chrome.runtime.getURL('');
const mem = chrome.storage.session;                       // memory only: gone when the browser closes, closed to pages
/* what is kept on disk is closed to the script that runs inside pages, too */
try { if (chrome.storage.local.setAccessLevel) { const p = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }); if (p && p.catch) p.catch(() => { }); } } catch (e) { }

/* ---------- the scam lists: MetaMask, ScamSniffer, Phishing.Database, OpenPhish, as 4-byte prefixes, renewed once a day */
let GP = null;
function gDec(b64) { const s = atob(b64), u = new Uint32Array(s.length / 4); for (let i = 0; i < u.length; i++) u[i] = ((s.charCodeAt(i * 4) << 24) | (s.charCodeAt(i * 4 + 1) << 16) | (s.charCodeAt(i * 4 + 2) << 8) | s.charCodeAt(i * 4 + 3)) >>> 0; return u; }
async function guardLoad(force) {
  const s = await chrome.storage.local.get(['gPre', 'gAt']);
  if (!force && s.gPre && Date.now() - (s.gAt || 0) < 864e5) { GP = gDec(s.gPre); return; }
  try { const d = await getJSON(GUARD + 'prefix', 60000); if (d && typeof d.p === 'string' && d.p.length % 4 === 0) { GP = gDec(d.p); await chrome.storage.local.set({ gPre: d.p, gAt: Date.now(), gN: +d.n || 0 }); return; } } catch (e) { }
  if (s.gPre) GP = gDec(s.gPre);
}
async function sha(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
function gHas(p) { let lo = 0, hi = GP.length; while (lo < hi) { const m = (lo + hi) >> 1; if (GP[m] < p) lo = m + 1; else hi = m; } return lo < GP.length && GP[lo] === p; }
/* 'yes' | 'no' | 'maybe' (its 4 bytes are listed, the full list could not be asked) | 'unknown' (no list at hand) */
async function inList(host, asked) {
  if (EKS.isIP(host) || EKS.homeNet(host)) return 'no'; const dom = EKS.regDomain(host); if (EKS.OFFICIAL.has(dom)) return 'no';
  if (!GP) await guardLoad(false); const have = !!(GP && GP.length); if (!have && !asked) return 'unknown';
  const parts = host.split('.'); let sad = '';
  for (let i = 0; i < parts.length - 1; i++) {
    const name = parts.slice(i).join('.'); if (name.length < dom.length) break;
    const h = await sha(name); if (have && !gHas(parseInt(h.slice(0, 8), 16))) continue;
    try { const d = await getJSON(GUARD + 'hit?p=' + h.slice(0, 8), 10000); if (Array.isArray(d.h) && d.h.includes(h)) return 'yes'; } catch (e) { sad = have ? 'maybe' : 'unknown'; }
  }
  return sad || 'no';
}

/* ---------- before a page opens */
const lang = async () => { const { lang: l } = await chrome.storage.local.get('lang'); return EKW.LG.includes(l) ? l : 'fa'; };
async function count(k) { const { secN = {} } = await chrome.storage.local.get('secN'); secN[k] = (+secN[k] || 0) + 1; await chrome.storage.local.set({ secN }); }
const seen = new Map();                                    // tab → the host just looked at, so one opening is looked at once
async function guardNav(d) {
  if (d.frameId !== 0 || !/^https?:/.test(d.url)) return;
  const { guardOn, blockList = [] } = await chrome.storage.local.get(['guardOn', 'blockList']); if (!guardOn && !blockList.length) return;
  const p = EKS.parse(d.url); if (!p) return; const host = p.host;
  if (host === 'entekhab.net' || host.endsWith('.entekhab.net')) return;
  const stop = how => { const to = EXT + 'guard.html' + how + '#' + encodeURIComponent(d.url); return chrome.tabs.update(d.tabId, { url: to }).catch(() => { }); };
  /* site firewall (owner 2026-12-22): the sites the reader blocked themselves, with their subdomains, never open;
     the list stays in this browser and is changed only in the extension's own window */
  if (blockList.length) { const hp = host.split('.'); for (let i = 0; i < hp.length - 1; i++) if (blockList.includes(hp.slice(i).join('.'))) { stop('?b'); return; } }
  if (!guardOn) return;
  const { gAllow = [] } = await mem.get('gAllow'); if (gAllow.includes(host)) return;
  const l = EKS.link(d.url); if (l && ((l.like && EKS.HARD.has(l.like.how)) || (l.why.some(w => w.k === 'user' && w.lv === 'r') && d.how !== 'done'))) { count('site'); stop('?l'); return; }
  const r = await inList(host); if (r === 'yes' || r === 'maybe') { count('site'); stop(r === 'yes' ? '' : '?m'); }
}
/* onBeforeNavigate sees the address that was typed or clicked; onCommitted sees where the redirects ended */
function navStart(d) { if (d.frameId === 0) { seen.set(d.tabId, d.url); if (seen.size > 500) seen.delete(seen.keys().next().value); guardNav(d); } }
function navDone(d) { if (d.frameId === 0) { const was = seen.get(d.tabId); seen.delete(d.tabId); const a = was && EKS.parse(was), b = EKS.parse(d.url); if (!a || !b || a.host !== b.host) guardNav({ frameId: 0, tabId: d.tabId, url: d.url, how: 'done' }); } }
function wire(ev, f) { if (ev && !ev.hasListener(f)) ev.addListener(f); }
function guardWire() { if (chrome.webNavigation) { wire(chrome.webNavigation.onBeforeNavigate, navStart); wire(chrome.webNavigation.onCommitted, navDone); } if (chrome.downloads) { wire(chrome.downloads.onCreated, dlNew); wire(chrome.downloads.onChanged, dlNamed); } }

/* ---------- inside pages: the script is registered only while its switch is on and the reader has allowed it */
const PAGES_OK = { origins: ['https://*/*', 'http://*/*'] };
async function pageSync() {
  if (!chrome.scripting || !chrome.scripting.registerContentScripts) return; const { pageOn } = await chrome.storage.local.get('pageOn');
  const ok = pageOn && await chrome.permissions.contains(PAGES_OK), now = (await chrome.scripting.getRegisteredContentScripts({ ids: ['ek-page'] }).catch(() => [])).length > 0;
  if (ok && !now) await chrome.scripting.registerContentScripts([{ id: 'ek-page', js: ['sec.js', 'bip39.js', 'pageguard.js'], matches: PAGES_OK.origins, runAt: 'document_start', allFrames: true, persistAcrossSessions: true }]).catch(() => { });
  if (!ok && now) await chrome.scripting.unregisterContentScripts({ ids: ['ek-page'] }).catch(() => { });
}

/* ---------- downloads: paused, never deleted; what happens next is the reader's word on check.html */
const dlSeen = new Set(), dlAt = [];
/* the real file name often comes after the start */
async function dlNamed(d) { if (!d.filename || !d.filename.current || !EKS.file(d.filename.current).two) return; const [it] = await chrome.downloads.search({ id: d.id }); if (it) dlNew(it); }
async function dlNew(it) {
  const { dlOn } = await chrome.storage.local.get('dlOn'); if (!dlOn || it.state && it.state !== 'in_progress') return;
  const src = [it.finalUrl, it.url].map(u => String(u || '').replace(/^blob:/, '')).filter(u => /^https?:/.test(u)), why = []; let host = '';
  for (const u of [...new Set(src)]) { const l = EKS.link(u); if (!l) continue; host = l.host; if (l.like && EKS.HARD.has(l.like.how)) why.push({ k: l.like.how, lv: 'r', v: l.like.to }); else if (await inList(l.host) === 'yes') why.push({ k: 'listed', lv: 'r', v: '' }); }
  const f = EKS.file(it.filename || src[0] || ''), f2 = EKS.file((src[0] || '').split(/[?#]/)[0]); const two = f.two ? f : f2.two ? f2 : null; if (two) why.push({ k: 'two', lv: 'r', v: two.name });
  if (!why.length || dlSeen.has(it.id)) return; dlSeen.add(it.id);
  let held = false; try { await chrome.downloads.pause(it.id); held = true; } catch (e) { }
  /* a page that starts them by the dozen gets them all held, but not a dozen windows */
  const now = Date.now(); while (dlAt.length && now - dlAt[0] > 6e4) dlAt.shift(); dlAt.push(now); count('dl'); if (dlAt.length > 4) return;
  await present({ t: 'dl', id: it.id, held, host, name: (two || (f.name ? f : f2)).name, why: why.filter((w, i, a) => a.findIndex(x => x.k === w.k) === i) });
  notify('ek-dl-' + it.id, 'Entekhab', EKW.w(await lang())('nDl'), 'https://entekhab.net/safety/');
}

/* ---------- a check the reader asked for: the result waits in memory under a random name, the page's address says nothing */
async function present(o) {
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join(''), { chk = {} } = await mem.get('chk');
  chk[id] = o; const k = Object.keys(chk); while (k.length > 12) delete chk[k.shift()]; await mem.set({ chk }); await chrome.tabs.create({ url: EXT + 'check.html#' + id });
}
async function look(l) { const r = l.official ? 'no' : await inList(l.host, true); l.why.unshift(r === 'yes' ? { k: 'listed', lv: 'r', v: '' } : r === 'no' ? { k: 'unlisted', lv: 'g', v: '' } : { k: 'unlist', lv: 'a', v: '' }); if (l.official) l.why.shift(); if (r === 'yes') l.lv = 'bad'; else if (r !== 'no' && l.lv === 'ok') l.lv = 'warn'; return l; }
async function check(raw) {
  const q = EKS.what(String(raw || '').slice(0, 8000)); if (!q) return null;
  if (q.t === 'link') await look(q.l);
  if (q.t === 'text') { for (const l of q.m.links) await look(l); if (q.m.links.some(l => l.lv === 'bad')) q.m.lv = 'bad'; else if (q.m.links.some(l => l.lv === 'warn') && q.m.lv === 'ok') q.m.lv = 'warn'; }
  return q;
}

/* ---------- right-click: "check this link", "check the selected text" */
async function menus() {
  if (!chrome.contextMenus) return; const w = EKW.w(await lang());
  await new Promise(r => chrome.contextMenus.removeAll(() => { void chrome.runtime.lastError; r(); }));
  for (const [id, title, contexts] of [['ek-link', w('mLink'), ['link']], ['ek-sel', w('mSel'), ['selection']]]) chrome.contextMenus.create({ id, title, contexts }, () => void chrome.runtime.lastError);
}
if (chrome.contextMenus) chrome.contextMenus.onClicked.addListener(async i => { const q = await check(i.menuItemId === 'ek-link' ? i.linkUrl : i.selectionText); if (q) present(q); });

/* ---------- the switches. The browser may close our window while it asks, so what was asked for is written down first
   (secWant) and switched on here, once the permission is really there */
const NEED = { guardOn: { permissions: ['webNavigation'] }, pageOn: PAGES_OK, dlOn: { permissions: ['downloads'] } };
async function apply() {
  const s = await chrome.storage.local.get(['secWant', 'guardOn', 'pageOn', 'dlOn', 'blockList']), set = {}, want = s.secWant || {};
  for (const k in NEED) { const ok = await chrome.permissions.contains(NEED[k]).catch(() => false); if (ok && want[k] && Date.now() - want[k] < 6e5) set[k] = true; else if (!ok && s[k]) set[k] = false; }
  if (s.secWant) await chrome.storage.local.remove('secWant'); if (Object.keys(set).length) await chrome.storage.local.set(set);
  guardWire(); await pageSync(); if (set.guardOn && !GP) await guardLoad(true);
}
let applying = Promise.resolve(); const applyNow = () => applying = applying.then(apply, apply);
if (chrome.permissions.onAdded) chrome.permissions.onAdded.addListener(applyNow);
if (chrome.permissions.onRemoved) chrome.permissions.onRemoved.addListener(applyNow);
chrome.runtime.onInstalled.addListener(() => { menus(); applyNow(); });
chrome.runtime.onStartup.addListener(() => { menus(); applyNow(); });
chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.lang) menus(); if (area === 'local' && ch.pageOn) pageSync(); });
chrome.alarms.get('guard', a => { if (!a) chrome.alarms.create('guard', { periodInMinutes: 720 }); });
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'guard') chrome.storage.local.get(['guardOn', 'dlOn']).then(s => { if (s.guardOn || s.dlOn) guardLoad(false); }); });
guardWire();

/* ---------- messages. Our own pages may ask for anything below; the script inside a page only for the first group */
const lastNote = new Map();
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || typeof m !== 'object' || sender.id !== chrome.runtime.id) return; const ours = String(sender.url || '').startsWith(EXT), say = p => { Promise.resolve(p).then(r => reply(r === undefined ? null : r)).catch(() => reply(null)); return true; };
  if (!ours) {
    if (!sender.tab) return;
    if (m.sec === 'hello') return say(lang());
    /* the address copied last, for three minutes, in memory only: a paste on another site is compared with it */
    if (m.sec === 'copy') return say(typeof m.a === 'string' && EKS.kind(m.a) ? mem.set({ cp: { a: m.a.trim(), at: Date.now() } }).then(() => true) : mem.remove('cp').then(() => true));
    /* answered with yes, no or twin, never with the address: a page must not learn what was copied elsewhere */
    if (m.sec === 'paste') return say(typeof m.a === 'string' && EKS.kind(m.a) ? mem.get('cp').then(({ cp }) => !cp || Date.now() - cp.at > 18e4 || EKS.kind(cp.a) !== EKS.kind(m.a) ? '' : EKS.same(cp.a, m.a) ? 'same' : EKS.twins(cp.a, m.a) ? 'twin' : 'other') : '');
    if (m.sec === 'warned' && ['twin', 'other', 'swap', 'seed', 'ask'].includes(m.k)) { const t = sender.tab.id, was = lastNote.get(t) || 0; if (Date.now() - was > 3000) { lastNote.set(t, Date.now()); if (lastNote.size > 200) lastNote.delete(lastNote.keys().next().value); count('page'); } return say(true); }
    return;
  }
  if (m.guard === 'allow' && typeof m.host === 'string') return say(mem.get('gAllow').then(({ gAllow = [] }) => mem.set({ gAllow: gAllow.concat(m.host.slice(0, 253)).slice(-50) })).then(() => true));
  if (m.sec === 'apply') return say(applyNow().then(() => true));
  if (m.sec === 'look' && typeof m.u === 'string') { const l = EKS.link(m.u); return say(l ? look(l) : null); }
  if (m.sec === 'check') return say(check(m.q));
  if (m.sec === 'chk' && /^[0-9a-f]{24}$/.test(m.id)) return say(mem.get('chk').then(({ chk = {} }) => chk[m.id] || null));
  if (m.sec === 'dl' && Number.isInteger(m.id) && chrome.downloads) return say((m.go ? chrome.downloads.resume(m.id) : chrome.downloads.cancel(m.id)).then(() => true, () => false));
});
