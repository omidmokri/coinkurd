/* entekhab.net scam checker on Omid's own server — Author: Omid Dabbaghchi Mokri.
   POST /guard/url   {u}           a link or site: public phishing and malware lists, GoPlus, domain age (RDAP), the
                                    security certificate, look-alikes of known brands, and what the page itself asks for.
   POST /guard/addr  {a}           a wallet address: GoPlus address security and the ScamSniffer address list.
   POST /guard/text  {t, img, lang} a message or a screenshot: fixed scam rules, every link and address found in it,
                                    and, when Omid has put a Gemini key on the server, a short reading by the model.
   POST /guard/file  (raw bytes)   a file up to 25 MB: ClamAV on this server, and VirusTotal by fingerprint when a key is set.
   POST /guard/hashes {h:[{s,k}]}   the Entekhab Android app's phone guard: SHA-256 fingerprints of installed apps and
                                    files (never the files): MalwareBazaar's public list and VirusTotal, cached, within
                                    VirusTotal's free limits. Any origin (the app sends none).
   POST /guard/seen  {h:[sha256]}  has this server itself scanned that very file lately? ok | bad, for the files under public posts of
                                    /floor/ (v7). Only the fingerprint and the answer stay, in memory, for 30 days; no name, no sender, no file.
   GET  /guard/health
   GET  /guard/prefix, /guard/hit?p=xxxx   list data for the browser extension's guard (asked by the first 2 bytes of a hash)
   Nothing a visitor sends is written to disk or kept after the answer. Lists are public and free; they refresh every
   6 hours in memory. Calls per address and per day are limited. Node only, no packages. */
import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import https from 'node:https';
import zlib from 'node:zlib';
import { lookup as dnsLookup } from 'node:dns';
import crypto from 'node:crypto';
import fs from 'node:fs';

const PORT = +(process.env.PORT || 8095);
const CLAMD = process.env.CLAMD || '/run/clamav/clamd.ctl';
const ORIGINS = ['https://entekhab.net', 'https://www.entekhab.net'];
const KEY = n => { try { return fs.readFileSync('/run/secrets/' + n, 'utf8').trim(); } catch { return ''; } };
const GEMINI = KEY('gemini.key'), VT = KEY('virustotal.key'); let AIERR = null;
const UA = 'entekhab-guard/1 (+https://entekhab.net/safety/)';

/* ---------- helpers ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, { ms = 8000, json = true, max = 40e6, headers = {} } = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { 'user-agent': UA, ...headers }, redirect: 'follow' });
    if (!r.ok) return { status: r.status };
    const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) return { status: 413 };
    return { status: 200, body: json ? JSON.parse(b.toString('utf8')) : b.toString('utf8') };
  } catch { return { status: 0 }; } finally { clearTimeout(t); }
}
const MULTI = new Set(['co.uk', 'org.uk', 'ac.uk', 'com.au', 'net.au', 'co.jp', 'com.br', 'com.tr', 'co.ir', 'ac.ir', 'org.ir', 'gov.ir', 'com.cn', 'co.in', 'co.kr', 'com.ru', 'co.za', 'com.mx', 'com.ar', 'com.sa', 'com.eg', 'com.iq', 'gov.iq', 'edu.iq']);
function regDomain(host) { const p = host.split('.'); if (p.length <= 2) return host; const t2 = p.slice(-2).join('.'); return MULTI.has(t2) ? p.slice(-3).join('.') : t2; }
function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
/* Every address that is not on the open internet: this server itself, its containers, the provider's own network, test and
   tunnel ranges. A visitor names the site to look at, so this list is what keeps the checker from being used to look inside. */
const IN4 = new net.BlockList(), IN6 = new net.BlockList();   /* two lists: in one, the IPv4-in-IPv6 range would also match every plain IPv4 address */
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) IN4.addSubnet(a, n, 'ipv4');
for (const [a, n] of [['::', 128], ['::1', 128], ['::ffff:0:0', 96], ['::ffff:0:0:0', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2001::', 23], ['2001:db8::', 32], ['2002::', 16],
  ['3fff::', 20], ['5f00::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8]]) IN6.addSubnet(a, n, 'ipv6');
let privateIP = ip => { const v = net.isIP(ip); return !v || (v === 4 ? IN4.check(ip, 'ipv4') : IN6.check(ip, 'ipv6')); }, resolve = dnsLookup;
/* The name is looked up once, checked, and the connection goes to that very answer. Before 2026-12-25 it was looked up twice,
   once for the check and once by the connection, and a name server that answers differently the second time could lead the
   checker to an inside address (DNS rebinding). Used by every connection to an address a visitor named. */
function publicLookup(host, o, cb) {
  resolve(host, { all: true, family: o.family || 0 }, (e, L) => {
    if (e) return cb(e); if (!L.length || L.some(x => privateIP(x.address))) return cb(Object.assign(new Error('not a public address'), { code: 'EPRIVATE' }));
    if (o.all) cb(null, L); else cb(null, L[0].address, L[0].family);
  });
}
const bareHost = h => h.replace(/^\[|\]$/g, ''), openHost = h => !net.isIP(bareHost(h)) || !privateIP(bareHost(h));   /* an address written as numbers is never looked up, so it is checked here */

/* ---------- brands people are tricked with (official domains) ---------- */
const BRANDS = {
  binance: ['binance.com', 'binance.us', 'binance.info'], coinbase: ['coinbase.com'], metamask: ['metamask.io'], trustwallet: ['trustwallet.com'],
  kraken: ['kraken.com'], bybit: ['bybit.com'], okx: ['okx.com'], kucoin: ['kucoin.com'], bitget: ['bitget.com'], gate: ['gate.io', 'gate.com'],
  mexc: ['mexc.com'], htx: ['htx.com'], huobi: ['huobi.com'], bingx: ['bingx.com'], lbank: ['lbank.com'], toobit: ['toobit.com'], coinex: ['coinex.com'],
  uniswap: ['uniswap.org'], pancakeswap: ['pancakeswap.finance'], opensea: ['opensea.io'], ledger: ['ledger.com'], trezor: ['trezor.io'],
  phantom: ['phantom.app', 'phantom.com'], tonkeeper: ['tonkeeper.com'], telegram: ['telegram.org', 't.me'], hyperliquid: ['hyperliquid.xyz'],
  nobitex: ['nobitex.ir'], wallex: ['wallex.ir'], ramzinex: ['ramzinex.com'], exir: ['exir.io'], bitpin: ['bitpin.ir', 'bitpin.org'], tabdeal: ['tabdeal.org'],
  aban: ['abantether.com'], excoino: ['excoino.com'], arzdigital: ['arzdigital.com'], blockchain: ['blockchain.com'], tether: ['tether.to'], tronlink: ['tronlink.org'],
  entekhab: ['entekhab.net'], coingecko: ['coingecko.com'], coinmarketcap: ['coinmarketcap.com'], tradingview: ['tradingview.com'], etherscan: ['etherscan.io'], bscscan: ['bscscan.com'],
};
const OFFICIAL = new Set(Object.values(BRANDS).flat());
const GENERIC = new Set(['gate', 'ledger', 'blockchain', 'phantom', 'tether', 'entekhab', 'aban', 'exir', 'telegram', 'okx', 'htx', 'mexc', 'lbank', 'coinex']);   /* plain words too: flagged only beside bait words */

/* ---------- public lists (refresh every 6 h) ---------- */
const L = { url: new Set(), addr: new Map(), allow: new Set(), fuzzy: [], at: 0, n: {} };
/* v8 (2026-12-27): the lists are read line by line and kept only as SHA-256 fingerprints. Until v7 every download was held as
   text, then as an array, then in a table, several times over; when the lists grew, that passed the 384 MB this service may
   use and it was restarted again and again, with no lists at all. A name now costs 33 bytes for each source, once. */
/* services that carry millions of pages: one bad page on them must not mark the whole service (the page itself stays in L.url) */
const SHARED = 'google.com docs.google.com drive.google.com sites.google.com forms.gle storage.googleapis.com github.com github.io gitlab.io pages.dev workers.dev r2.dev vercel.app netlify.app web.app firebaseapp.com blogspot.com wordpress.com weebly.com weeblysite.com wixsite.com wixstudio.com glitch.me notion.site onrender.com ngrok-free.app ngrok.io trycloudflare.com godaddysites.com webflow.io framer.app framer.website square.site ipfs.io dweb.link mediafire.com mega.nz telegra.ph t.me bit.ly tinyurl.com t.co goo.gl is.gd v.gd ow.ly buff.ly rebrand.ly cutt.ly shorturl.at rb.gy t.ly tiny.cc s.id lnkd.in linktr.ee dropbox.com onedrive.live.com live.com 1drv.ms sharepoint.com microsoft.com office.com amazonaws.com s3.amazonaws.com cloudfront.net azurewebsites.net windows.net herokuapp.com x.com twitter.com facebook.com instagram.com whatsapp.com youtube.com linkedin.com discord.com discord.gg medium.com reddit.com apple.com icloud.com yahoo.com canva.com qrco.de yun.ir b2n.ir plink.ir'.split(' ');
const NAMES = ['MetaMask', 'ScamSniffer', 'Phishing.Database', 'OpenPhish'], MOST = 3e6;
const h32 = d => crypto.createHash('sha256').update(d).digest();
const cleanDom = d => { d = String(d || '').trim().toLowerCase().replace(/^\*\./, '').replace(/^www\./, ''); return !d || d.length > 253 || d.includes(' ') ? '' : d; };
class Bag {   /* fingerprints in blocks of 1 MB, so growing never copies */
  constructor() { this.b = []; this.n = 0; }
  add(d) { d = cleanDom(d); if (!d || this.n >= MOST) return; const at = this.n & 32767; if (!at) this.b.push(Buffer.allocUnsafe(1 << 20)); h32(d).copy(this.b[this.n >> 15], at * 32); this.n++; }
}
const SRC = {}, SRCERR = {};   /* each source's last good download, so one failed download never shrinks the lists */
const keep = (name, v, status) => { if (v && v.n) { SRC[name] = v; delete SRCERR[name]; } else { SRCERR[name] = status; console.log('list', name, 'failed', status, SRC[name] ? '(kept the last one)' : ''); } };
async function eachLine(url, { ms, max }, fn) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { 'user-agent': UA }, redirect: 'follow' }); if (!r.ok) return r.status;
    const dec = new TextDecoder(); let rest = '', size = 0;
    for await (const part of r.body) { size += part.length; if (size > max) { c.abort(); return 413; } const p = (rest + dec.decode(part, { stream: true })).split('\n'); rest = p.pop(); if (rest.length > 5000) rest = ''; for (const l of p) { const x = l.trim(); if (x && x[0] !== '#') fn(x); } }
    if (rest.trim() && rest[0] !== '#') fn(rest.trim()); return 200;
  } catch { return 0; } finally { clearTimeout(t); }
}
async function loadLists() {
  let r = await get('https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/config.json', { ms: 45000 }), v = null;
  if (r.body && Array.isArray(r.body.blacklist)) { const bag = new Bag(); r.body.blacklist.forEach(d => bag.add(d)); v = { bag, n: bag.n, w: (r.body.whitelist || []).map(d => String(d).toLowerCase()), f: (r.body.fuzzylist || []).map(String) }; }
  keep('MetaMask', v, r.status); r = v = null;
  r = await get('https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/domains.json', { ms: 45000 });
  if (Array.isArray(r.body)) { const bag = new Bag(); r.body.forEach(d => bag.add(d)); v = { bag, n: bag.n }; }
  keep('ScamSniffer', v, r.status); r = v = null;
  r = await get('https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/address.json', { ms: 45000 });
  keep('ScamSnifferAddr', Array.isArray(r.body) ? { a: r.body.map(a => String(a).toLowerCase()), n: r.body.length } : null, r.status); r = null;
  { const bag = new Bag(), st = await eachLine('https://phish.co.za/latest/phishing-domains-ACTIVE.txt', { ms: 240000, max: 200e6 }, d => bag.add(d)); keep('Phishing.Database', st === 200 && bag.n ? { bag, n: bag.n } : null, st); }
  { const bag = new Bag(), url = new Set(), st = await eachLine('https://openphish.com/feed.txt', { ms: 45000, max: 20e6 }, x => { if (/^https?:\/\//.test(x) && url.size < 1e5) { url.add(x); try { bag.add(new URL(x).hostname); } catch { } } }); keep('OpenPhish', st === 200 && url.size ? { bag, url, n: url.size } : null, st); }   /* URLhaus stopped free downloads (410 Gone) */
  { const d = new Set(), st = await eachLine('https://bazaar.abuse.ch/export/txt/sha256/recent/', { ms: 60000, max: 30e6 }, x => { x = x.toLowerCase(); if (/^[0-9a-f]{64}$/.test(x) && d.size < 2e5) d.add(x); }); keep('MalwareBazaar', st === 200 && d.size ? { d, n: d.size } : null, st); if (d.size) MB = d; }
  const mm = SRC.MetaMask || { w: [], f: [] }, adr = SRC.ScamSnifferAddr;
  L.allow = new Set(mm.w); L.fuzzy = mm.f; L.url = (SRC.OpenPhish || {}).url || new Set(); L.addr = new Map((adr ? adr.a : []).map(a => [a, 'ScamSniffer']));
  await buildHashes(); L.at = Date.now(); L.n = { domains: L.hb ? L.hb.length / 32 : 0, urls: L.url.size, addresses: L.addr.size }; L.src = Object.fromEntries(Object.entries(SRC).map(([k, x]) => [k, x.n]));
  console.log('lists', JSON.stringify(L.n), JSON.stringify(L.src), Math.round(process.memoryUsage().rss / 1048576) + ' MB');
}
/* every listed name's SHA-256, sorted, and beside it which lists name it. The checker looks names up here, and so does the
   browser extension: it keeps only the first 4 bytes of each and asks for the full hashes behind one 4-byte prefix when a
   visited site matches, asking by 2 bytes only since 1.12, which a dozen listed names share, so the server does not learn which site it was. */
async function buildHashes() {
  const bags = NAMES.map((k, i) => [SRC[k] && SRC[k].bag, 1 << i]).filter(b => b[0]), total = bags.reduce((a, b) => a + b[0].n, 0); if (!total) return;
  const skip = new Set([...OFFICIAL, ...L.allow, ...SHARED].map(d => h32(d).toString('hex'))), at = new Uint32Array(65537), hb = Buffer.allocUnsafe(total * 32), sb = Buffer.allocUnsafe(total), one = Buffer.allocUnsafe(32), rest = () => new Promise(r => setImmediate(r));
  const each = async f => { for (const [g, bit] of bags) for (let i = 0; i < g.n; i++) { f(g.b[i >> 15], (i & 32767) * 32, bit); if (!(i & 65535)) await rest(); } };
  await each((b, o) => { at[b.readUInt16BE(o) + 1]++; }); for (let i = 0; i < 65536; i++) at[i + 1] += at[i];   /* first into 65,536 drawers by the first two bytes */
  const put = at.slice(); await each((b, o, bit) => { const p = put[b.readUInt16BE(o)]++; b.copy(hb, p * 32, o, o + 32); sb[p] = bit; });
  let m = 0;                                                                                                      /* then each drawer in order, and doubles into one */
  for (let k = 0; k < 65536; k++) {
    const a = at[k], z = at[k + 1];
    for (let i = a + 1; i < z; i++) { hb.copy(one, 0, i * 32, i * 32 + 32); const bit = sb[i]; let j = i; while (j > a && one.compare(hb, (j - 1) * 32, j * 32) < 0) { hb.copy(hb, j * 32, (j - 1) * 32, j * 32); sb[j] = sb[j - 1]; j--; } one.copy(hb, j * 32); sb[j] = bit; }
    for (let i = a; i < z; i++) { if (m && hb.compare(hb, i * 32, i * 32 + 32, (m - 1) * 32, m * 32) === 0) { sb[m - 1] |= sb[i]; continue; } if (m !== i) { hb.copy(hb, m * 32, i * 32, i * 32 + 32); sb[m] = sb[i]; } m++; }
    if (!(k & 2047)) await rest();
  }
  let n = 0; const pre = Buffer.allocUnsafe(m * 4); let q = 0, prev = -1;
  for (let i = 0; i < m; i++) { if (skip.has(hb.toString('hex', i * 32, i * 32 + 32))) continue; if (n !== i) { hb.copy(hb, n * 32, i * 32, i * 32 + 32); sb[n] = sb[i]; } const p = hb.readUInt32BE(n * 32); if (p !== prev) { pre.writeUInt32BE(p, q * 4); q++; prev = p; } n++; if (!(i & 131071)) await rest(); }
  const small = n * 32 < hb.length * 0.9; L.hb = small ? Buffer.from(hb.subarray(0, n * 32)) : hb.subarray(0, n * 32); L.sb = small ? Buffer.from(sb.subarray(0, n)) : sb.subarray(0, n);
  L.pre = pre.subarray(0, q * 4).toString('base64'); L.preN = q; L.preAt = Date.now(); L.preBody = JSON.stringify({ v: L.preAt, n: L.preN, p: L.pre });   /* made once, not for every reader */
}
function firstAt(p) { const hb = L.hb; let lo = 0, hi = hb.length / 32; while (lo < hi) { const mid = (lo + hi) >> 1; if (hb.readUInt32BE(mid * 32) < p) lo = mid + 1; else hi = mid; } return lo; }
function hashesFor(p) {   /* binary search on the sorted hashes for one 4-byte prefix */
  const hb = L.hb; if (!hb) return []; const n = hb.length / 32, out = [];
  for (let i = firstAt(p); i < n && hb.readUInt32BE(i * 32) === p && out.length < 64; i++) out.push(hb.toString('hex', i * 32, i * 32 + 32));
  return out;
}
/* the same for only the first 2 bytes: a dozen names or so in one answer, so the one asked about stays among them */
function hashesFor2(p) { const hb = L.hb; if (!hb) return []; const n = hb.length / 32, out = []; for (let i = firstAt(p * 65536); i < n && hb.readUInt16BE(i * 32) === p && out.length < 1000; i++) out.push(hb.toString('hex', i * 32, i * 32 + 32)); return out; }
function listed(host) {   /* the names of the lists that hold this site or a site above it, '' when none does */
  const hb = L.hb; if (!hb) return ''; const p = host.split('.'), n = hb.length / 32;
  for (let i = 0; i < p.length - 1; i++) { const h = h32(p.slice(i).join('.')), k = h.readUInt32BE(0); for (let j = firstAt(k); j < n && hb.readUInt32BE(j * 32) === k; j++) if (h.compare(hb, j * 32, j * 32 + 32) === 0) return NAMES.filter((_, b) => L.sb[j] & (1 << b)).join(','); }
  return '';
}

/* ---------- checks ---------- */
async function rdapAge(dom) {
  const r = await get('https://rdap.org/domain/' + encodeURIComponent(dom), { ms: 9000, headers: { accept: 'application/rdap+json' } });
  if (!r.body) return null; const ev = (r.body.events || []).find(e => e.eventAction === 'registration'); if (!ev) return null;
  const t = Date.parse(ev.eventDate); return isFinite(t) ? Math.floor((Date.now() - t) / 86400e3) : null;
}
function certOf(host) {
  host = bareHost(host); if (!openHost(host)) return Promise.resolve({ none: true });
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; try { s.destroy(); } catch { } res(v); } };
    const s = tls.connect({ host, port: 443, servername: net.isIP(host) ? '' : host, lookup: publicLookup, rejectUnauthorized: false, timeout: 7000 }, () => {
      const c = s.getPeerCertificate(); if (!c || !c.valid_from) return fin({ none: true });
      fin({ ok: s.authorized, issuer: (c.issuer && (c.issuer.O || c.issuer.CN)) || '', from: Date.parse(c.valid_from), to: Date.parse(c.valid_to), err: s.authorizationError || '' });
    });
    s.on('error', () => fin({ none: true })); s.on('timeout', () => fin({ none: true }));
  });
}
const PORTS = new Set(['', '80', '443', '8080', '8443']);
function readPage(url) {   /* one request to a public address: { to } for a redirect, { html } for a page, null for anything else */
  return new Promise(res => {
    const x = new URL(url); if (!/^https?:$/.test(x.protocol) || !PORTS.has(x.port) || !openHost(x.hostname)) return res(null);
    let done = false, q = null; const t = setTimeout(() => fin(null), 8000), fin = v => { if (done) return; done = true; clearTimeout(t); res(v); try { q && q.destroy(); } catch { } };
    q = (x.protocol === 'https:' ? https : http).request(x, { lookup: publicLookup, agent: false, headers: { accept: 'text/html,*/*;q=0.8', 'accept-encoding': 'gzip, br',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36' } }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) return fin({ to: r.headers.location });
      const z = String(r.headers['content-encoding'] || '').toLowerCase(), b = /gzip/.test(z) ? r.pipe(zlib.createGunzip()) : /br/.test(z) ? r.pipe(zlib.createBrotliDecompress()) : /deflate/.test(z) ? r.pipe(zlib.createInflate()) : r;
      let n = 0; const parts = [], end = () => fin({ html: Buffer.concat(parts).toString('utf8') });
      b.on('data', d => { if (done) return; parts.push(d); n += d.length; if (n >= 1.5e6) end(); }); b.on('end', end); b.on('error', () => fin(null)); r.on('error', () => fin(null));
    });
    q.on('error', () => fin(null)); q.end();
  });
}
async function pageLook(u) {   /* the page itself, read like a browser would but never run; public addresses only */
  let url = u, html = '';
  for (let hop = 0; hop < 4; hop++) {
    const r = await readPage(url); if (!r) return null; if (r.html != null) { html = r.html; break; }
    try { url = new URL(r.to, url).href; } catch { return null; }
  }
  const h = html.toLowerCase(), f = [];
  if (/(seed|recovery|secret)[\s-]*phrase|mnemonic|private[\s-]*key|عبارت\s*بازیابی|کلمات\s*بازیابی|کلید\s*خصوصی|ڕستەی\s*گەڕاندنەوە/.test(h)) f.push('seed');
  if (/seaport|setapprovalforall|eth_signtypeddata|permit2|increaseallowance|drainer|inferno|angel\s*drainer|pink\s*drainer/.test(h)) f.push('drain');
  if (/walletconnect|web3modal|connect\s*wallet|reown|rainbowkit|wagmi/.test(h)) f.push('wallet');
  if (/airdrop|claim\s*(now|reward|token)|giveaway|ایردراپ|ایر\s*دراپ|جایزه|دریافت\s*توکن/.test(h)) f.push('claim');
  return { final: url, f };
}
async function goplusSite(u) { const r = await get('https://api.gopluslabs.io/api/v1/phishing_site?url=' + encodeURIComponent(u), { ms: 9000 }); return r.body && r.body.result ? +r.body.result.phishing_site === 1 : null; }

async function checkUrl(raw) {
  let s = String(raw || '').trim(); if (!s || s.length > 2000) return [400, { error: 'link' }];
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let x; try { x = new URL(s); } catch { return [400, { error: 'link' }]; }
  if (!/^https?:$/.test(x.protocol) || !x.hostname.includes('.')) return [400, { error: 'link' }];
  const host = x.hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, ''), dom = regDomain(host);
  const R = { host, dom, items: [] }, add = (k, lv, v) => R.items.push({ k, lv, v }); let score = 0;
  const official = OFFICIAL.has(dom) || L.allow.has(dom) || L.allow.has(host);
  const [hit, gp, age, cert, page] = await Promise.all([
    Promise.resolve(listed(host)), goplusSite(x.href), net.isIP(host) ? null : rdapAge(dom), certOf(x.hostname), pageLook(x.href).catch(() => null)]);
  const urlHit = L.url.has(x.href) || L.url.has(x.href.replace(/\/$/, ''));
  const srcs = new Set(String(hit || '').split(',').filter(Boolean)); if (urlHit) srcs.add('OpenPhish'); if (gp) srcs.add('GoPlus');
  if (srcs.size && !official) { score += 60 + 10 * (srcs.size - 1); add('lists', 'r', [...srcs].join('، ')); } else add('lists', 'g', '');
  if (net.isIP(host)) { score += 25; add('ip', 'r', host); }
  if (host.includes('xn--')) { score += 20; add('puny', 'a', host); }
  if (!official) {
    const lab = dom.split('.')[0], parts = [lab.replace(/-/g, '')].concat(host.split(/[.-]/).filter(x => x.length >= 3)), flat = host.replace(/[-.]/g, ''); let like = '';
    const bait = /wallet|login|signin|secure|support|claim|airdrop|verify|validat|connect|bonus|gift|reward|recover|restore|sync|unlock|giveaway|promo|kyc|auth/.test(flat);
    for (const [b, doms] of Object.entries(BRANDS)) {
      if (GENERIC.has(b) && !(bait && parts.includes(b))) continue;
      if (parts.includes(b) || (b.length >= 5 && flat.includes(b)) || (b.length >= 5 && parts.some(x => x !== b && lev(x, b) <= (b.length > 6 ? 2 : 1)))) { like = doms[0]; break; }
    }
    if (!like) for (const f of L.fuzzy) { const fl = f.split('.')[0]; if (fl.length >= 5 && parts.some(x => lev(x, fl) <= 2)) { like = f; break; } }
    if (like) { score += 35; add('like', 'r', like); }
  } else add('official', 'g', dom);
  if (age == null) { if (!net.isIP(host)) { score += 4; add('age', 'a', null); } }
  else if (age < 30) { score += 25; add('age', 'r', age); } else if (age < 180) { score += 10; add('age', 'a', age); } else add('age', 'g', age);
  if (cert.none) { score += 12; add('cert', 'a', 'none'); }
  else { const d = Math.floor((Date.now() - cert.from) / 86400e3); if (!cert.ok) { score += 15; add('cert', 'r', 'bad'); } else if (d < 7 && !official) { score += 5; add('cert', 'a', d); } else add('cert', 'g', cert.issuer); }
  if (page) {
    const f = page.f, final = (() => { try { return new URL(page.final).hostname; } catch { return host; } })();
    if (regDomain(final) !== dom) add('redir', 'a', final);
    if (!official) {
      if (f.includes('drain')) { score += 40; add('page', 'r', 'drain'); }
      else if (f.includes('seed')) { score += 35; add('page', 'r', 'seed'); }
      else if (f.includes('wallet') && f.includes('claim')) { score += 20; add('page', 'a', 'claim'); }
      else if (f.includes('wallet')) add('page', 'a', 'wallet');
      else add('page', 'g', '');
    } else add('page', 'g', '');
  } else add('page', 'n', '');
  if (official && !srcs.size) score = Math.min(score, 5);
  R.score = Math.min(100, score); R.level = R.score >= 60 ? 'bad' : R.score >= 30 ? 'warn' : 'ok';
  return [200, R];
}

const EVM = /\b0x[a-fA-F0-9]{40}\b/g, TRON = /\bT[1-9A-HJ-NP-Za-km-z]{33}\b/g, BTC = /\b(bc1[ac-hj-np-z02-9]{25,62}|[13][1-9A-HJ-NP-Za-km-z]{25,34})\b/g;
async function checkAddr(raw) {
  const a = String(raw || '').trim(); let kind = '';
  if (/^0x[a-fA-F0-9]{40}$/.test(a)) kind = 'evm'; else if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a)) kind = 'tron';
  else if (/^(bc1[ac-hj-np-z02-9]{25,62}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/.test(a)) kind = 'btc'; else if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) kind = 'sol';
  if (!kind) return [400, { error: 'address' }];
  const R = { a, kind, items: [] }, add = (k, lv, v) => R.items.push({ k, lv, v }); let score = 0;
  const ss = L.addr.get(a.toLowerCase());
  if (ss) { score += 70; add('lists', 'r', ss); } else add('lists', 'g', '');
  if (kind === 'evm' || kind === 'tron') {
    const r = await get('https://api.gopluslabs.io/api/v1/address_security/' + a + (kind === 'tron' ? '?chain_id=tron' : ''), { ms: 9000 });
    const g = r.body && r.body.result;
    if (g) {
      const F = ['phishing_activities', 'stealing_attack', 'cybercrime', 'money_laundering', 'blackmail_activities', 'sanctioned', 'darkweb_transactions', 'fake_kyc', 'honeypot_related_address', 'financial_crime', 'malicious_mining_activities', 'blacklist_doubt', 'fake_token', 'mixer'];
      const bad = F.filter(k => String(g[k]) === '1');
      if (bad.length) { score += 60 + 5 * (bad.length - 1); bad.forEach(k => add('gp_' + k, 'r', '')); } else add('goplus', 'g', '');
      if (String(g.contract_address) === '1') add('contract', 'a', '');
    } else add('goplus', 'n', '');
  } else add('goplus', 'n', '');
  R.score = Math.min(100, score); R.level = R.score >= 60 ? 'bad' : R.score >= 30 ? 'warn' : 'ok';
  return [200, R];
}

/* message rules in Persian, Sorani, English and Arabic: each is a known shape of crypto scam */
const RULES = [
  ['seed', 'r', 60, /(seed|recovery|secret)[\s-]*(phrase|words)|mnemonic|private[\s-]*key|۱۲\s*کلمه|12\s*کلمه|۲۴\s*کلمه|عبارت\s*(بازیابی|پشتیبان)|کلمات\s*(بازیابی|عبور\s*کیف)|کلید\s*خصوصی|ڕستەی\s*(گەڕاندنەوە|نهێنی)|کلیلی\s*تایبەت|عبارة\s*الاسترداد|المفتاح\s*الخاص/i],
  ['double', 'r', 30, /(double|2x|x2|triple)\s*(your|the)?\s*(crypto|btc|usdt|eth|money)|send\s*\d+.{0,30}(receive|get\s*back)|دو\s*برابر|۲\s*برابر|سه\s*برابر|بفرست.{0,40}(برگرد|دریافت\s*کن)|دوو\s*هێندە|ضعف|مضاعف/i],
  ['profit', 'r', 25, /guaranteed\s*(profit|return)|risk[\s-]*free\s*(profit|return)|\d{1,3}\s*%\s*(daily|per\s*day|weekly|a\s*day)|سود\s*(تضمینی|قطعی|روزانه\s*\d)|بدون\s*ریسک|درآمد\s*(تضمینی|روزانه)|قازانجی\s*(گەرەنتی|مسۆگەر|ڕۆژانە)|بێ\s*مەترسی|ربح\s*(مضمون|يومي)/i],
  ['giveaway', 'a', 20, /airdrop|giveaway|claim\s*(your|now|free)|free\s*(btc|usdt|eth|crypto|tokens?)|ایردراپ|ایر\s*دراپ|هدیه\s*(رایگان|ارز)|جایزه\s*(ارز|تتر|بیت)|توکن\s*رایگان|دیاری\s*بێبەرامبەر|خەڵات|مجاناً|جائزة/i],
  ['urgent', 'a', 12, /urgent|immediately|within\s*\d+\s*(hours?|minutes?)|last\s*chance|act\s*now|account\s*(will\s*be\s*)?(suspended|locked|closed)|فوری|فوراً|همین\s*الان|فقط\s*(امروز|\d+\s*ساعت)|حساب.{0,15}(مسدود|بسته|قفل)\s*(می‌شود|میشود|شد)|بەپەلە|خێرا|حسابەکەت.{0,15}(دادەخرێت|دەبەسترێت)|عاجل|فوراً/i],
  ['support', 'a', 15, /(support|admin|helpdesk|customer\s*service).{0,40}(dm|message\s*me|whatsapp|telegram|contact)|validate|verify\s*your\s*wallet|sync\s*(your\s*)?wallet|rectify|پشتیبانی.{0,40}(پیام\s*بده|پی\s*وی|واتساپ|تلگرام)|ادمین.{0,30}پی\s*وی|تأیید\s*کیف\s*پول|همگام.?سازی\s*کیف|سەپۆرت.{0,30}(نامە|تێلێگرام)|پشتگیری/i],
  ['task', 'a', 20, /(task|job|work\s*from\s*home).{0,60}(deposit|usdt|recharge)|کار\s*در\s*منزل|درآمد\s*از\s*خانه|تسک.{0,40}(واریز|تتر)|شارژ\s*حساب.{0,30}(کمیسیون|سود)|کاری\s*ماڵەوە/i],
  ['invest', 'a', 15, /(signal|vip)\s*(group|channel).{0,40}(pay|fee|deposit)|account\s*manager|investment\s*plan|pump\s*group|پنل\s*(سرمایه.?گذاری|vip)|مدیریت\s*حساب.{0,20}(شما|درصد)|سرمایه.?گذاری\s*با\s*سود|گروه\s*پامپ|بەڕێوەبردنی\s*هەژمار/i],
  ['wallet', 'a', 15, /connect\s*(your\s*)?wallet|approve\s*(the\s*)?(transaction|contract)|sign\s*(this|the)\s*(message|transaction)|کیف\s*پول.{0,20}(را\s*)?(وصل|متصل)|اتصال\s*کیف\s*پول|تایید\s*تراکنش|امضا\s*(کنید|کن)|جزدان.{0,20}(ببەستە|پەیوەست)/i],
];
async function checkText(b) {
  const t = String(b.t || '').slice(0, 6000), img = typeof b.img === 'string' ? b.img : '', lang = ['fa', 'ckb', 'en', 'ar', 'kmr'].includes(b.lang) ? b.lang : 'fa';
  if (!t.trim() && !img) return [400, { error: 'text' }];
  const R = { items: [], links: [], addrs: [] }, add = (k, lv, v) => R.items.push({ k, lv, v }); let score = 0;
  for (const [k, lv, w, re] of RULES) if (re.test(t)) { score += w; add('rule_' + k, lv, ''); }
  const links = [...new Set((t.match(/\bhttps?:\/\/[^\s<>"'،]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|xyz|app|info|top|site|online|live|pro|vip|cc|me|finance|exchange|ir|co|club|link|shop|store|biz|us|ru|tk|ml|ga|cf|gq|cn|in|asia|life|world|fun|bond|sbs|cfd|lat|icu)(?:\/[^\s<>"'،]*)?/gi) || []).map(s => s.replace(/[).,!؟?]+$/, '')))].slice(0, 3);
  const addrs = [...new Set([...(t.match(EVM) || []), ...(t.match(TRON) || []), ...(t.match(BTC) || [])])].slice(0, 3);
  const [lr, ar] = await Promise.all([Promise.all(links.map(u => checkUrl(u).then(([c, r]) => c === 200 ? r : null))), Promise.all(addrs.map(a => checkAddr(a).then(([c, r]) => c === 200 ? r : null)))]);
  lr.forEach(r => { if (r) { R.links.push({ host: r.host, score: r.score, level: r.level }); score = Math.max(score, r.score) + (r.level === 'bad' ? 10 : 0); } });
  ar.forEach(r => { if (r) { R.addrs.push({ a: r.a, score: r.score, level: r.level }); score = Math.max(score, r.score); } });
  if (GEMINI && (t.trim() || img)) {
    const ai = await gemini(t, img, lang).catch(() => null);
    if (ai) { R.ai = ai; if (ai.risk >= 70) score = Math.max(score, ai.risk); else if (ai.risk >= 40) score = Math.max(score, Math.min(score + 15, ai.risk)); }
  }
  if (img && !R.ai) R.noai = true;
  R.score = Math.min(100, score); R.level = R.score >= 60 ? 'bad' : R.score >= 30 ? 'warn' : 'ok';
  return [200, R];
}
const LN = { fa: 'Persian', ckb: 'Central Kurdish (Sorani, Arabic script)', en: 'English', ar: 'Arabic', kmr: 'Kurmanji Kurdish (Latin script)' };
async function gemini(t, img, lang) {
  const prompt = `You check messages and screenshots for crypto scams for ordinary people. Judge only what is shown. Reply in ${LN[lang]} only, as JSON: {"risk": 0-100, "kind": "<scam type in a few words, or empty>", "why": ["<short reason>", ...max 4], "do": "<one short sentence: what the reader should do>"}. Never repeat seed phrases, private keys, passwords or codes that appear in the input. Text: """${t.slice(0, 4000)}"""`;
  const parts = [{ text: prompt }];
  if (img) { const m = /^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(img); if (m && m[3].length < 4.5e6) parts.push({ inline_data: { mime_type: m[1], data: m[3] } }); }
  for (const model of ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-2.0-flash']) {
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 25000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: c.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1, responseMimeType: 'application/json', maxOutputTokens: 1500 } }) });
      if (!r.ok) { const e = await r.json().catch(() => ({})); AIERR = { at: new Date().toISOString(), model, status: r.status, why: String((e.error && [e.error.status, e.error.message].filter(Boolean).join(': ')) || '').replace(/AIza[0-9A-Za-z_-]+/g, '…').slice(0, 160) }; if (r.status === 400 && /API key|API_KEY/i.test(AIERR.why)) break; continue; }
      const j = await r.json(), s = j.candidates && j.candidates[0] && j.candidates[0].content && (j.candidates[0].content.parts || []).map(p => p.text || '').join('');
      const o = JSON.parse(String(s || '').replace(/^```(?:json)?|```$/g, '').trim()); const risk = Math.max(0, Math.min(100, +o.risk || 0));
      const clean = x => String(x || '').replace(/<[^>]*>/g, '').slice(0, 220);
      AIERR = null;
      return { risk, kind: clean(o.kind), why: (Array.isArray(o.why) ? o.why : []).slice(0, 4).map(clean), do: clean(o.do) };
    } catch (e) { AIERR = { at: new Date().toISOString(), model, status: 0, why: String(e && e.name || e).slice(0, 60) }; } finally { clearTimeout(tm); }
  }
  return null;
}

/* file: ClamAV through clamd's socket (INSTREAM), never written to disk here */
function clamScan(buf) {
  return new Promise(res => {
    const s = net.createConnection(CLAMD); let out = ''; const t = setTimeout(() => { s.destroy(); res({ err: 'timeout' }); }, 60000);
    s.on('error', () => { clearTimeout(t); res({ err: 'clamd' }); });
    s.on('data', d => { out += d.toString(); });
    s.on('end', () => { clearTimeout(t); const m = /stream:\s*(.+?)\s+FOUND/.exec(out); res(m ? { found: m[1] } : /stream:\s*OK/.test(out) ? { ok: true } : { err: out.replace(/\0/g, '').trim().slice(0, 80) || 'clamd' }); });
    s.on('connect', () => {
      s.write('zINSTREAM\0');
      for (let i = 0; i < buf.length; i += 65536) { const c = buf.subarray(i, i + 65536), h = Buffer.alloc(4); h.writeUInt32BE(c.length); s.write(h); s.write(c); }
      s.end(Buffer.alloc(4));
    });
  });
}
/* v7: what the scan of a file said, by its fingerprint alone */
const SEEN = new Map(), SEEN_TTL = 30 * 864e5;
function remember(h, v) { SEEN.delete(h); SEEN.set(h, { v, at: Date.now() }); if (SEEN.size > 50000) SEEN.delete(SEEN.keys().next().value); }
function checkSeen(b) {
  const list = Array.isArray(b && b.h) ? b.h.slice(0, 20) : null; if (!list) return [400, { error: 'h' }]; const r = {};
  for (const x of list) { const s = String(x || '').toLowerCase(); if (!/^[0-9a-f]{64}$/.test(s)) continue; if (MB.has(s)) { r[s] = 'bad'; continue; } const c = SEEN.get(s); if (c && Date.now() - c.at < SEEN_TTL) r[s] = c.v; }
  return [200, { r }];
}
const RISKY = /\.(exe|scr|com|pif|bat|cmd|msi|msix|appx|apk|xapk|dll|js|jse|vbs|vbe|wsf|wsh|hta|ps1|lnk|jar|iso|img|reg|cpl|apkm)$/i;
async function checkFile(buf, name) {
  const R = { size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), items: [] }, add = (k, lv, v) => R.items.push({ k, lv, v }); let score = 0;
  name = String(name || '').slice(0, 200);
  const cv = await clamScan(buf);
  if (cv.found) { score += 80; add('clam', 'r', cv.found); } else if (cv.ok) add('clam', 'g', ''); else add('clam', 'n', '');
  if (VT) {
    const r = await get('https://www.virustotal.com/api/v3/files/' + R.sha256, { ms: 12000, headers: { 'x-apikey': VT } });
    const st = r.body && r.body.data && r.body.data.attributes && r.body.data.attributes.last_analysis_stats;
    if (st) { const bad = (st.malicious || 0), sus = (st.suspicious || 0); if (bad >= 3) { score += 70; add('vt', 'r', bad); } else if (bad + sus >= 1) { score += 30; add('vt', 'a', bad + sus); } else add('vt', 'g', 0); }
    else add('vt', 'n', r.status === 404 ? 'new' : '');
  }
  if (/\.[a-z0-9]{2,4}\.(exe|scr|com|bat|cmd|js|vbs|lnk|apk)$/i.test(name)) { score += 60; add('double', 'r', name); }
  else if (RISKY.test(name)) { score += 15; add('type', 'a', name.split('.').pop()); }
  const head = buf.subarray(0, 4).toString('latin1');
  if (head.startsWith('MZ') && !/\.(exe|dll|scr|com|msi|sys)$/i.test(name)) { score += 30; add('hidden', 'r', 'exe'); }
  if (head === 'PK\u0003\u0004' && buf.includes(Buffer.from('vbaProject.bin'))) { score += 25; add('macro', 'a', ''); }
  R.score = Math.min(100, score); R.level = R.score >= 60 ? 'bad' : R.score >= 30 ? 'warn' : 'ok';
  if (R.level === 'bad') remember(R.sha256, 'bad'); else if (cv.ok && R.level === 'ok') remember(R.sha256, 'ok');   /* no antivirus, no word */
  return [200, R];
}

/* ---------- phone guard (v6): fingerprints from the Android app ---------- */
let MB = new Set();                                   /* MalwareBazaar: recent malware SHA-256 */
const HC = new Map(), HQ = [], HQS = new Set();       /* cache of answers, queue for VirusTotal */
let vtDay = '', vtN = 0, vtWait = 0;
const VT_DAY = 480;                                   /* the free key allows 500 a day and 4 a minute */
const TTL = { bad: 3650 * 864e5, sus: 7 * 864e5, ok: 30 * 864e5, unknown: 864e5 };
function verdict(s) {
  if (MB.has(s)) return { v: 'bad', src: 'MalwareBazaar' };
  const c = HC.get(s); if (c && Date.now() - c.at < (TTL[c.v] || 864e5)) return { v: c.v, n: c.n, src: c.src };
  return null;
}
function checkHashes(b) {
  const list = Array.isArray(b && b.h) ? b.h.slice(0, 100) : null; if (!list) return [400, { error: 'h' }];
  const r = {};
  for (const it of list) {
    const s = String(it && it.s || '').toLowerCase(); if (!/^[0-9a-f]{64}$/.test(s)) continue;
    const v = verdict(s); if (v) { r[s] = v; continue; }
    if (!VT) { r[s] = { v: 'nocheck' }; continue; }
    if (!HQS.has(s) && HQ.length < 5000) { HQ.push(s); HQS.add(s); }
    r[s] = { v: 'pending' };
  }
  return [200, { r, q: HQ.length }];
}
async function vtStep() {
  const today = new Date().toISOString().slice(0, 10); if (today !== vtDay) { vtDay = today; vtN = 0; }
  if (!VT || !HQ.length || vtN >= VT_DAY || Date.now() < vtWait) return;
  const s = HQ.shift(); HQS.delete(s); vtN++;
  const r = await get('https://www.virustotal.com/api/v3/files/' + s, { ms: 12000, headers: { 'x-apikey': VT } });
  if (r.status === 429 || r.status === 0) { HQ.unshift(s); HQS.add(s); vtWait = Date.now() + 120e3; return; }
  let v = 'unknown', n = 0;
  const st = r.body && r.body.data && r.body.data.attributes && r.body.data.attributes.last_analysis_stats;
  if (st) { const bad = st.malicious || 0, sus = st.suspicious || 0; n = bad; v = bad >= 3 ? 'bad' : bad + sus >= 1 ? 'sus' : 'ok'; if (v === 'sus') n = bad + sus; }
  else if (r.status !== 404) { v = 'unknown'; }
  HC.set(s, { v, n, src: 'VirusTotal', at: Date.now() });
  if (HC.size > 200000) HC.delete(HC.keys().next().value);
}

/* ---------- server ---------- */
const LIM = { url: [60, 4000], addr: [60, 4000], text: [20, 1500], file: [30, 1500], hashes: [120, 40000], seen: [240, 60000] };
const hits = new Map(), dayN = {}; let day = '';
function cors(o) { return { 'access-control-allow-origin': o, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, x-name', 'access-control-max-age': '86400', vary: 'Origin', 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }; }
export function handle(req, res) {
  const origin = String(req.headers.origin || ''), o = ORIGINS.includes(origin) ? origin : ORIGINS[0];
  const send = (code, body) => { if (res.headersSent) return; res.writeHead(code, cors(o)); res.end(JSON.stringify(body)); };
  const path = (req.url || '').split('?')[0], kind = (/^\/guard\/(url|addr|text|file|hashes|seen)$/.exec(path) || [])[1];
  if (req.method === 'OPTIONS') { res.writeHead(204, cors(o)); return res.end(); }
  if (path === '/guard/health' && req.method === 'GET') return send(200, { ok: true, v: 8, rss: Math.round(process.memoryUsage().rss / 1048576), lists: L.n, mb: MB.size, hq: HQ.length, vtToday: vtN, src: L.src || {}, srcErr: SRCERR, listsAt: L.at ? new Date(L.at).toISOString() : null, ai: !!GEMINI, aiErr: AIERR || null, vt: !!VT });
  if (req.method === 'GET' && (path === '/guard/prefix' || path === '/guard/hit')) {   /* public list data for the extension: any origin */
    const pub = (code, body, age) => { res.writeHead(code, { 'access-control-allow-origin': '*', 'content-type': 'application/json', 'cache-control': `public, max-age=${age}`, 'x-content-type-options': 'nosniff' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
    if (!L.pre) return pub(503, { error: 'lists not ready' }, 60);
    if (path === '/guard/prefix') return pub(200, L.preBody, 3600);
    const hx = (/[?&]p=([0-9a-f]{8}|[0-9a-f]{4})(?:&|$)/.exec(req.url || '') || [])[1]; if (!hx) return pub(400, { error: 'p' }, 60);
    return pub(200, { h: hx.length === 4 ? hashesFor2(parseInt(hx, 16)) : hashesFor(parseInt(hx, 16)) }, 3600);   /* 4 bytes: extension 1.11 and older */
  }
  if (!kind || req.method !== 'POST') return send(404, { error: 'not found' });
  if (kind !== 'hashes' && !ORIGINS.includes(origin)) return send(403, { error: 'origin' });
  const today = new Date().toISOString().slice(0, 10); if (today !== day) { day = today; for (const k in dayN) dayN[k] = 0; hits.clear(); }
  if ((dayN[kind] || 0) >= LIM[kind][1]) return send(503, { error: 'busy' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '?').split(',')[0].trim().slice(0, 64), key = kind + '|' + ip;
  const now = Date.now(), h = (hits.get(key) || []).filter(t => now - t < 3600e3);
  if (h.length >= LIM[kind][0]) return send(429, { error: 'slow down' });
  h.push(now); hits.set(key, h); dayN[kind] = (dayN[kind] || 0) + 1;
  const MAX = kind === 'file' ? 25 * 1048576 : kind === 'text' ? 6.5e6 : kind === 'hashes' ? 20000 : 8000;
  let size = 0, chunks = [], gone = false;
  req.on('data', c => { size += c.length; if (size > MAX) { gone = true; send(413, { error: 'too big' }); req.destroy(); } else chunks.push(c); });
  req.on('end', async () => {
    if (gone) return; const buf = Buffer.concat(chunks); chunks = null;
    try {
      let out;
      if (kind === 'file') { if (!buf.length) return send(400, { error: 'empty' }); out = await checkFile(buf, decodeURIComponent(String(req.headers['x-name'] || ''))); }
      else { let b; try { b = JSON.parse(buf.toString('utf8')); if (!b || typeof b !== 'object') throw 0; } catch { return send(400, { error: 'bad body' }); }
        out = kind === 'url' ? await checkUrl(b.u) : kind === 'addr' ? await checkAddr(b.a) : kind === 'hashes' ? checkHashes(b) : kind === 'seen' ? checkSeen(b) : await checkText(b); }
      send(out[0], out[1]);
    } catch (e) { console.error(kind, String(e && e.message || e).slice(0, 200)); send(503, { error: 'check' }); }
  });
}
export const _t = { hashesFor2, buildHashes, listed, hashesFor, Bag, SRC, checkUrl, checkAddr, checkText, checkFile, regDomain, lev, L, loadLists, RULES, checkHashes, checkSeen, SEEN, vtStep, HC, HQ, setMB: x => { MB = x; },
  pageLook, certOf, privateIP: x => privateIP(x), test: (ask, inside) => { if (ask) resolve = ask; if (inside) privateIP = inside; } };   /* the last ones are for tests/test_guard_net.mjs */

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const srv = http.createServer(handle);
  srv.requestTimeout = 90000; srv.headersTimeout = 10000;
  srv.listen(PORT, '0.0.0.0', () => console.log('scam checker on', PORT, 'ai', !!GEMINI, 'vt', !!VT));
  const refresh = () => loadLists().catch(e => console.error('lists', e.message));
  refresh(); setInterval(refresh, 6 * 3600e3).unref();
  let tries = 0; setInterval(() => { if (Object.keys(SRCERR).length && tries++ < 6) refresh(); else if (!Object.keys(SRCERR).length) tries = 0; }, 20 * 60e3).unref();   /* a list that failed is tried again after 20 minutes (6 times), not only every 6 hours */
  setInterval(() => vtStep().catch(e => console.error('vt', e.message)), 16e3).unref();   /* one VirusTotal look-up every 16 s: under 4 a minute */
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some(t => now - t < 3600e3)) hits.delete(k); }, 600e3).unref();
}
