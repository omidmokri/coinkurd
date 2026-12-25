/* entekhab.net: the memory of the "vanishing walls" view of the 3D chart, on Omid's own server. Author: Omid Dabbaghchi Mokri.
   It reads the public spot order book of Binance for a few coins (one WebSocket line each, no key, no account) and keeps what the page itself would
   have seen: which big orders stood, for how long, and whether the price reached them. The rules are not written twice: the class Book comes out of
   the page's own file (assets/pro/m3v.js, same commit), so both always say the same.
   GET /walls?s=BTCUSDT   the newest 400 that vanished or were met, the whole day in numbers, what stands now, and the price of the last hour (every 10 seconds)
   GET /liqs?s=BTCUSDT    the day's liquidations (liqs.mjs)
   GET /health            how it is doing
   Nothing about a visitor is read, kept or logged. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const E = process.env, PORT = +(E.PORT || 8098), DIR = E.DATA || '/data', FILE = path.join(DIR, 'walls.json'), PAIRS = (E.PAIRS || 'BTCUSDT,ETHUSDT,SOLUSDT').split(',');
const API = E.API || 'https://data-api.binance.vision/api/v3/', WSS = E.WSS || 'wss://data-stream.binance.vision/ws/', DAY = 86400, MAX = 30000, now = () => Date.now() / 1000;
const box = { window: { PRO: {} }, document: {} }; vm.runInNewContext(fs.readFileSync(E.M3V || new URL('./m3v.js', import.meta.url), 'utf8'), box); const Book = box.window.PRO.m3v.Book;
const log = (...a) => console.log(new Date().toISOString().slice(0, 19), ...a);
let KEPT = {}; try { KEPT = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { }
const good = x => x && x.e > now() - DAY && x.p > 0 && x.u > 0 && x.t <= x.e;

class Watch {
  constructor(pair) { this.pair = pair; this.bk = new Book(pair.replace(/USDT$/, '')); this.bk.cap = MAX; this.buf = []; this.tries = 0; this.reads = 0; this.breaks = 0; this.at = 0; const k = KEPT[pair]; this.old = k && Array.isArray(k.done) ? k.done.filter(good) : []; this.path = k && Array.isArray(k.path) ? k.path.filter(q => q[0] > now() - 3600) : []; this.line(); this.keep(k); }
  /* what an earlier run left: go on with the same size and the same beginning, unless it stood still for more than half an hour */
  keep(k) {
    if (!this.old.length) return; const u = Math.min(...this.old.map(x => x.u)); let m = +k.min || 0;
    if (!m) { m = this.bk.min; while (m > u && m > this.bk.min / 10 * 1.01) m = Math.max(this.bk.min / 10, m / 2); }
    this.bk.fix = this.bk.min = m; const at = k.at || this.old[this.old.length - 1].e; if (now() - at < 1800) this.from = k.from || this.old[0].e;
  }
  async read() {
    const r = await fetch(API + 'depth?symbol=' + this.pair + '&limit=5000', { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json(); if (!Array.isArray(j.bids) || !j.bids.length) throw new Error('book'); this.reads++; this.bk.snap(j, now()); const q = this.buf; this.buf = []; for (const x of q) if (!this.bk.diff(x, now())) return this.again('hole');
  }
  /* a missing piece: the book is read again, never more than once in 15 seconds */
  again(why) { if (this.busy) return; this.busy = true; this.breaks++; this.bk.ready = false; const w = Math.max(300, 15000 - (Date.now() - (this.last || 0))); setTimeout(() => { this.last = Date.now(); this.read().catch(e => { log(this.pair, why, e.message); setTimeout(() => this.again('retry'), 20000); }).finally(() => { this.busy = false; }); }, w); }
  line() {
    const w = this.ws = new WebSocket(WSS + this.pair.toLowerCase() + '@depth@1000ms');
    w.onopen = () => { this.tries = 0; this.buf = []; this.again('start'); };
    w.onmessage = e => { if (w !== this.ws) return; this.at = Date.now(); let j; try { j = JSON.parse(e.data); } catch { return; } if (j.e !== 'depthUpdate') return; if (!this.bk.ready) { if (this.buf.push(j) > 900) this.buf.shift(); return; } if (!this.bk.diff(j, now())) { this.buf = [j]; this.again('hole'); } };
    w.onclose = () => { if (w !== this.ws) return; this.bk.ready = false; setTimeout(() => this.line(), Math.min(60000, 2000 * ++this.tries)); }; w.onerror = () => { };
  }
  /* a line that went quiet without closing */
  alive() { if (this.at && Date.now() - this.at > 45000) { this.at = Date.now(); const w = this.ws; this.ws = null; try { w.close(); } catch { } this.bk.ready = false; this.line(); } }
  all() { return this.old.filter(good).concat(this.bk.done); }
  done(n) { return this.all().slice(-n).map(x => ({ s: x.s, p: x.p, t: Math.round(x.t), e: Math.round(x.e), u: Math.round(x.u), met: !!x.met, d: +(+x.d).toFixed(3), ...(x.mv ? { mv: x.mv } : {}), ...(x.from ? { from: true } : {}) })); }
  road() { let last = 0; const P = this.path.concat(this.bk.path.map(q => [Math.round(q[0]), +((q[1] + q[2]) / 2).toPrecision(8)])), o = []; for (const q of P) if (q[0] > now() - 3600 && q[0] - last >= 10) { o.push(q); last = q[0]; } return o; }
  /* from when on the list is whole: a day ago, or the start of the recording */
  begin() { const B = this.bk; return Math.max(now() - DAY, B.done.length >= MAX ? B.done[0].e : this.from || B.t0 || now()); }
  /* the whole day in numbers; the page gets only the newest 400 one by one */
  day() { const s = this.begin(), L = this.all().filter(x => x.e >= s), g = L.filter(x => !x.met); return { since: Math.round(s), gone: g.length, mv: g.filter(x => x.mv).length, met: L.length - g.length }; }
  json() { const B = this.bk; return { v: 1, s: this.pair, t: Math.round(now()), since: Math.round(this.begin()), day: this.day(), min: B.min, ok: B.ready, done: this.done(400), stand: B.stand().map(w => ({ s: w.s, p: w.p, t: Math.round(w.t), u: Math.round(w.u), ...(w.from ? { from: true } : {}) })), path: this.road() }; }
}
const W = new Map(PAIRS.map(p => [p, new Watch(p)]));
/* the liquidations (liqs.mjs) ride along; without that file, or if it fails, the walls go on alone */
let LQ = null; import('./liqs.mjs').then(m => { LQ = m.liqs(PAIRS); }).catch(e => log('liqs', e.message));
setInterval(() => W.forEach(w => w.alive()), 15000);
function save() { const o = {}; W.forEach((w, k) => { o[k] = { at: Math.round(now()), from: Math.round(w.begin()), min: w.bk.t0 ? w.bk.min : w.bk.fix, done: w.done(MAX), path: w.road() }; }); try { fs.writeFileSync(FILE + '.new', JSON.stringify(o)); fs.renameSync(FILE + '.new', FILE); } catch (e) { log('save', e.message); } }
setInterval(save, 120000); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { save(); try { if (LQ) LQ.save(); } catch { } process.exit(0); });

const C = new Map();
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), H = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=5', 'x-content-type-options': 'nosniff' };
  const say = (c, b) => { r.writeHead(c, H); r.end(q.method === 'HEAD' ? undefined : b); };
  if (q.method !== 'GET' && q.method !== 'HEAD') return say(405, '{}');
  if (u.pathname === '/health') return say(200, JSON.stringify({ ok: [...W.values()].every(w => w.bk.ready), mb: Math.round(process.memoryUsage().rss / 1048576), up: Math.round(process.uptime()), liqs: LQ ? LQ.health() : null, pairs: [...W.values()].map(w => ({ s: w.pair, ready: w.bk.ready, min: w.bk.min, stand: w.bk.stand().length, since: w.day().since, gone: w.day().gone, met: w.day().met, reads: w.reads, breaks: w.breaks })) }));
  if (u.pathname === '/liqs') { const p = u.searchParams.get('s') || ''; let c = C.get('l' + p); if (!c || Date.now() - c.at > 3000) { const j = LQ && LQ.json(p); if (!j) return say(404, '{"error":"unknown"}'); C.set('l' + p, c = { at: Date.now(), b: JSON.stringify(j) }); } return say(200, c.b); }
  const w = u.pathname === '/walls' && W.get(u.searchParams.get('s') || ''); if (!w) return say(404, '{"error":"unknown"}');
  let c = C.get(w.pair); if (!c || Date.now() - c.at > 3000) C.set(w.pair, c = { at: Date.now(), b: JSON.stringify(w.json()) }); say(200, c.b);
}).listen(PORT, () => log('walls on', PORT, PAIRS.join(' ')));
