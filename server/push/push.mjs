/* entekhab.net alert notifications on Omid's own server — Author: Omid Dabbaghchi Mokri.
   The price and indicator alerts a visitor sets in «فضای من» are checked here every 30 seconds too, so they arrive as a
   phone or computer notification even when the site is closed. Delivery is the browser's own free push service
   (Web Push with VAPID keys made on this server); a message waits there up to a day when the device is off or offline.
   POST /push/sub   {ep, lang, alerts}   turn on / update (ep: the browser's push address, only known push services)
   POST /push/off   {ep}                 turn off and forget everything
   GET  /push/key                        the public VAPID key
   GET  /push/pending?id=                what fired since the last look (the notification text), then cleared
   GET  /push/fired?id=&after=           the last 50 firings, so the page can update its own copy of the alerts
   GET  /push/health
   Kept: the push address, the alerts and the last 50 firings, nothing else; no name, no IP address. Node only, no packages. */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';

const PORT = +(process.env.PORT || 8096), DIR = process.env.DATA || '/data';
const ORIGINS = ['https://entekhab.net', 'https://www.entekhab.net'];
const API = 'https://data-api.binance.vision/api/v3/';
const MAX_SUBS = 5000, MAX_ALERTS = 50, TICK = 30000, UA = 'entekhab-push/1 (+https://entekhab.net/me/)';
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.push\.apple\.com$/];

/* ---------- storage: one JSON file, written whole and swapped in ---------- */
let db = { subs: {} };
try { db = JSON.parse(fs.readFileSync(DIR + '/db.json', 'utf8')); if (!db || typeof db.subs !== 'object') db = { subs: {} }; } catch { }
let saveT = 0;
function save() { if (saveT) return; saveT = setTimeout(() => { saveT = 0; try { fs.writeFileSync(DIR + '/db.tmp', JSON.stringify(db)); fs.renameSync(DIR + '/db.tmp', DIR + '/db.json'); } catch (e) { console.error('save', e.message); } }, 1500); }

/* ---------- VAPID keys, made once ---------- */
const b64u = b => Buffer.from(b).toString('base64url');
let V;
try { V = JSON.parse(fs.readFileSync(DIR + '/vapid.json', 'utf8')); } catch { }
if (!V || !V.jwk || !V.pub) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const j = publicKey.export({ format: 'jwk' });
  V = { jwk: privateKey.export({ format: 'jwk' }), pub: b64u(Buffer.concat([Buffer.from([4]), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')])) };
  fs.writeFileSync(DIR + '/vapid.json', JSON.stringify(V), { mode: 0o600 });
}
const KEY = crypto.createPrivateKey({ key: V.jwk, format: 'jwk' });
const jwtCache = new Map();
function vapid(aud) {
  const c = jwtCache.get(aud); if (c && c.exp - 3600 > Date.now() / 1000) return c.tok;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), p = b64u(JSON.stringify({ aud, exp, sub: 'https://entekhab.net/me/' }));
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + p), { key: KEY, dsaEncoding: 'ieee-p1363' });
  const tok = h + '.' + p + '.' + b64u(sig); jwtCache.set(aud, { tok, exp }); return tok;
}
/* a push without a payload: the browser's worker wakes and asks /push/pending for the text */
async function push(id) {
  const s = db.subs[id]; if (!s) return 0;
  const u = new URL(s.ep);
  try {
    const r = await fetch(s.ep, { method: 'POST', headers: { TTL: '86400', Urgency: 'high', 'Content-Length': '0', Authorization: 'vapid t=' + vapid(u.origin) + ', k=' + V.pub }, signal: AbortSignal.timeout(10000) });
    if (r.status === 404 || r.status === 410) { delete db.subs[id]; save(); }
    else if (r.status >= 400) console.error('push', u.host, r.status);
    return r.status;
  } catch (e) { console.error('push', u.host, e.message); return 0; }
}

/* ---------- what an alert may hold (the same shape «فضای من» saves) ---------- */
const SYM = /^[A-Z0-9]{1,12}$/, TF = /^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d|3d|1w)$/;
const num = v => typeof v === 'number' && isFinite(v) ? v : (typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : undefined);
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n) : undefined;
function clean(a) {
  if (!a || typeof a !== 'object' || typeof a.id !== 'string' || !/^[\w-]{1,40}$/.test(a.id) || !SYM.test(a.sym || '')) return null;
  const o = { id: a.id, sym: a.sym, on: !!a.on, k: a.k === 'ind' ? 'ind' : 'price', c: str(a.c, 8) || '', v: num(a.v), mode: ['once', 'every', 'bar', 'close'].includes(a.mode) ? a.mode : 'once',
    tf: TF.test(a.tf || '') ? a.tf : undefined, btf: TF.test(a.btf || '') ? a.btf : undefined, base: num(a.base), px: num(a.px), exp: num(a.exp), from: num(a.from), at: num(a.at), msg: str(a.msg, 120),
    last: num(a.last), n: num(a.n), wb: num(a.wb), bar: num(a.bar) };
  if (o.k === 'ind') {
    const x = a.ind || {}; if (!['rsi', 'ma', 'xma'].includes(x.id) || !o.tf) return null;
    o.ind = { id: x.id, len: Math.min(500, Math.max(1, num(x.len) || 0)) || undefined, len2: Math.min(500, Math.max(1, num(x.len2) || 0)) || undefined, ma: x.ma === 'sma' ? 'sma' : 'ema' };
  }
  if (o.v === undefined) return null;
  return o;
}
const live = (a, now) => a.on && !(a.exp && now > a.exp);

/* ---------- the checks, as the page does them (assets/alert-watch.js) ---------- */
function ema(v, n) { const k = 2 / (n + 1), o = []; let s = 0, p = null; for (let i = 0; i < v.length; i++) { if (i < n - 1) { s += v[i]; o.push(null); continue; } if (p === null) { s += v[i]; p = s / n; } else p = v[i] * k + p * (1 - k); o.push(p); } return o; }
function sma(v, n) { const o = []; let s = 0; for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; o.push(i >= n - 1 ? s / n : null); } return o; }
function rsi(v, n) { const o = [null]; let g = 0, l = 0; for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1], up = d > 0 ? d : 0, dn = d < 0 ? -d : 0; if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } else o.push(null); } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } } return o; }
function hitInd(a, c) {
  const x = a.ind, n = c.length, i = n - 1, j = n - 2; if (n < 3) return false;
  if (x.id === 'rsi') { const r = rsi(c, x.len || 14), v1 = r[i], v0 = r[j], L = +a.v; if (v1 == null || v0 == null) return false; return a.c === 'up' ? v0 < L && v1 >= L : a.c === 'down' ? v0 > L && v1 <= L : a.c === 'gt' ? v1 > L : a.c === 'lt' ? v1 < L : (v0 < L && v1 >= L) || (v0 > L && v1 <= L); }
  const s = x.id === 'ma' ? c : ema(c, x.len || 9), ref = x.id === 'ma' ? (x.ma === 'sma' ? sma : ema)(c, x.len || 50) : ema(c, x.len2 || 21);
  if (s[i] == null || s[j] == null || ref[i] == null || ref[j] == null) return false;
  return a.c === 'up' ? s[j] < ref[j] && s[i] >= ref[i] : s[j] > ref[j] && s[i] <= ref[i];
}
const W = { pup: '↗ +', pdn: '↘ −', pmv: '↕ ±', up: '↗', down: '↘', cross: '↕', gt: '>', lt: '<' };
const fmt = v => { v = +v; const d = v >= 1000 ? 0 : v >= 1 ? 2 : v >= .01 ? 4 : 8; return v.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
function text(a, p) {
  if (a.k === 'price') return a.sym + '/USDT ' + (W[a.c] || '') + ({ pup: 1, pdn: 1, pmv: 1 }[a.c] ? a.v + '%' : ' ' + fmt(a.v)) + ' · ' + fmt(p);
  const x = a.ind, nm = x.id === 'rsi' ? 'RSI ' + (x.len || 14) + ' ' + (W[a.c] || '') + ' ' + a.v : x.id === 'ma' ? (x.ma === 'sma' ? 'SMA ' : 'EMA ') + (x.len || 50) + ' ' + W[a.c] : 'EMA ' + (x.len || 9) + '/' + (x.len2 || 21) + ' ' + W[a.c];
  return a.sym + '/USDT · ' + nm + ' · ' + a.tf;
}
const tfMs = tf => { const m = /^(\d+)([mhdw])$/.exec(tf || ''); return m ? +m[1] * { m: 6e4, h: 36e5, d: 864e5, w: 6048e5 }[m[2]] : 36e5; };
function fire(id, a, msg, set) {
  const s = db.subs[id], now = Date.now(), keep = a.mode === 'every' || a.mode === 'bar' || a.mode === 'close';
  if (a.mode === 'every' && a.last && now - a.last < 60000) return;
  if ((a.mode === 'bar' || a.mode === 'close') && a.k === 'price') { const bk = Math.floor(now / tfMs(a.btf || a.tf || '1h')); if (a.wb === bk) return; set.wb = bk; }
  Object.assign(a, set); a.last = now; a.n = (a.n || 0) + 1; if (!keep) a.on = false;
  const body = msg + (a.msg ? ' · ' + a.msg : '');
  const ev = { t: now, aid: a.id, sym: a.sym, title: 'entekhab.net · ' + a.sym, body, set: { on: a.on, last: now, n: a.n, px: a.px, base: a.base, wb: a.wb, bar: a.bar } };
  s.q.push(ev); if (s.q.length > 30) s.q.shift();
  s.log.unshift(ev); if (s.log.length > 50) s.log.length = 50;
  save(); push(id);
}
const prev = new Map(), kl = new Map();
async function J(u) { try { const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10000) }); return r.ok ? await r.json() : null; } catch { return null; } }
let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    const now = Date.now(), syms = new Set(), pairs = new Set();
    for (const s of Object.values(db.subs)) for (const a of s.a) if (live(a, now)) { if (a.k === 'price') syms.add(a.sym); else pairs.add(a.sym + '|' + a.tf); }
    const px = {};
    const list = [...syms];
    for (let i = 0; i < list.length; i += 100) {
      const j = await J(API + 'ticker/price?symbols=' + encodeURIComponent(JSON.stringify(list.slice(i, i + 100).map(s => s + 'USDT'))));
      if (Array.isArray(j)) for (const r of j) if (r && r.symbol && +r.price > 0) px[r.symbol.replace(/USDT$/, '')] = +r.price;
      else for (const s of list.slice(i, i + 100)) { const o = await J(API + 'ticker/price?symbol=' + s + 'USDT'); if (o && +o.price > 0) px[s] = +o.price; }
    }
    for (const k of pairs) {
      const c = kl.get(k); if (c && now < c.next) continue;
      const [s, tf] = k.split('|'), r = await J(API + 'klines?symbol=' + s + 'USDT&interval=' + tf + '&limit=300');
      if (!Array.isArray(r) || r.length < 3) continue;
      const closed = r.filter(b => +b[6] < Date.now()), last = r[r.length - 1];
      kl.set(k, { c: closed.map(b => +b[4]), t: Math.floor(+closed[closed.length - 1][0] / 1000), ct: +closed[closed.length - 1][6], next: +last[6] + 1500 });
    }
    for (const [id, s] of Object.entries(db.subs)) for (const a of s.a) {
      if (!live(a, now)) continue;
      if (a.k === 'price') {
        const p = px[a.sym]; if (!(p > 0)) continue;
        const key = id + '|' + a.id, q = prev.has(key) ? prev.get(key) : a.px; prev.set(key, p); if (q == null) continue;
        const at = (v, c) => c === 'cross' ? (q < v && p >= v) || (q > v && p <= v) : c === 'up' ? q < v && p >= v : c === 'down' ? q > v && p <= v : c === 'gt' ? p > v : c === 'lt' ? p < v : false;
        let hit; const b = a.base;
        if (a.c === 'pup' || a.c === 'pdn' || a.c === 'pmv') { if (!(b > 0)) continue; const u = b * (1 + a.v / 100), d = b * (1 - a.v / 100); hit = a.c === 'pup' ? at(u, 'up') : a.c === 'pdn' ? at(d, 'down') : at(u, 'up') || at(d, 'down'); }
        else hit = at(+a.v, a.c);
        if (hit) fire(id, a, text(a, p), a.mode === 'every' ? { px: p, base: ({ pup: 1, pdn: 1, pmv: 1 }[a.c] ? p : a.base) } : { px: p });
      } else {
        const c = kl.get(a.sym + '|' + a.tf);
        if (c && a.bar !== c.t && c.ct > (+a.from || +a.at || 0) && hitInd(a, c.c)) fire(id, a, text(a), { bar: c.t });
      }
    }
  } catch (e) { console.error('tick', e.message); }
  busy = false;
}
const START = process.env.NO_START !== '1';   /* the tests import this file without starting the service */
if (START) { setInterval(tick, TICK); setTimeout(tick, 5000); }

/* ---------- http ---------- */
const hits = new Map();
if (START) setInterval(() => hits.clear(), 600000);
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
function limited(req) { const ip = ipOf(req); const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); return n > 240; }
function send(res, code, obj, origin) {
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
  if (ORIGINS.includes(origin)) { h['access-control-allow-origin'] = origin; h['vary'] = 'Origin'; }
  res.writeHead(code, h); res.end(JSON.stringify(obj));
}
function body(req) { return new Promise(ok => { let n = 0; const ch = []; req.on('data', d => { n += d.length; if (n > 65536) { req.destroy(); ok(null); } else ch.push(d); }); req.on('end', () => { try { ok(JSON.parse(Buffer.concat(ch).toString('utf8'))); } catch { ok(null); } }); req.on('error', () => ok(null)); }); }
function epOK(ep) { try { const u = new URL(ep); return u.protocol === 'https:' && !u.username && !u.port && ep.length < 800 && PUSH_HOSTS.some(r => r.test(u.hostname)); } catch { return false; } }
const idOf = ep => crypto.createHash('sha256').update(ep).digest('hex').slice(0, 32);
const ID = /^[0-9a-f]{32}$/;
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '', u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') { res.writeHead(204, ORIGINS.includes(origin) ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'Origin' } : {}); return res.end(); }
  if (limited(req)) return send(res, 429, { error: 'slow down' }, origin);
  if (req.method === 'GET' && u.pathname === '/push/health') return send(res, 200, { ok: true, subs: Object.keys(db.subs).length }, origin);
  if (req.method === 'GET' && u.pathname === '/push/key') return send(res, 200, { k: V.pub }, origin);
  if (req.method === 'POST' && (u.pathname === '/push/sub' || u.pathname === '/push/off')) {
    if (origin && !ORIGINS.includes(origin)) return send(res, 403, { error: 'origin' }, origin);
    const b = await body(req); if (!b || !epOK(b.ep)) return send(res, 400, { error: 'bad request' }, origin);
    const id = idOf(b.ep);
    if (u.pathname === '/push/off') { delete db.subs[id]; save(); return send(res, 200, { ok: true }, origin); }
    if (!db.subs[id] && Object.keys(db.subs).length >= MAX_SUBS) return send(res, 503, { error: 'full' }, origin);
    if (!db.subs[id]) { const ip = ipOf(req), k = 'new|' + ip, n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > 10) return send(res, 429, { error: 'slow down' }, origin); }
    const old = db.subs[id], keepState = {};
    if (old) for (const a of old.a) keepState[a.id] = a;
    const A = (Array.isArray(b.alerts) ? b.alerts : []).map(clean).filter(Boolean).slice(0, MAX_ALERTS).map(a => {
      const o = keepState[a.id];   /* the same alert: what this server already fired stays, unless the page knows more */
      if (o) {
        /* fired here after the page last heard: that firing (and a once-alert switching itself off) stands */
        if (o.last && !(a.last >= o.last) && o.on === false) a.on = false;
        for (const k of ['last', 'n', 'wb', 'bar']) if (o[k] !== undefined && (a[k] === undefined || o[k] > a[k])) a[k] = o[k];
      }
      return a;
    });
    db.subs[id] = { ep: b.ep, lang: ['fa', 'ckb', 'en'].includes(b.lang) ? b.lang : 'fa', a: A, q: old ? old.q : [], log: old ? old.log : [], t: old ? old.t : Date.now(), s: Date.now() };
    if (!old) {   /* first time: a hello notification, which also proves this push address is real */
      db.subs[id].q.push({ t: Date.now(), hello: 1 });
      const code = await push(id);
      if (code === 400 || code === 401 || code === 403 || code === 404 || code === 410 || code === 0) { delete db.subs[id]; save(); return send(res, 400, { error: 'push address did not answer' }, origin); }
    }
    save(); return send(res, 200, { ok: true, id, n: A.length }, origin);
  }
  if (req.method === 'GET' && (u.pathname === '/push/pending' || u.pathname === '/push/fired')) {
    const id = u.searchParams.get('id') || ''; if (!ID.test(id)) return send(res, 400, { error: 'bad id' }, origin);
    const s = db.subs[id]; if (!s) return send(res, 404, { error: 'unknown' }, origin);
    if (u.pathname === '/push/pending') { const q = s.q; s.q = []; save(); return send(res, 200, { q }, origin); }
    const after = +u.searchParams.get('after') || 0; return send(res, 200, { log: s.log.filter(e => e.t > after) }, origin);
  }
  send(res, 404, { error: 'not found' }, origin);
});
if (START) server.listen(PORT, () => console.log('entekhab-push on', PORT, 'subs', Object.keys(db.subs).length));
export { vapid, V, clean, hitInd, tick, db, server, idOf, epOK };
