/* entekhab.net drawing board on Omid's own server. Author: Omid Dabbaghchi Mokri.
   Two small jobs for /board/, in one Node service without packages:
   1. A class drawing together (WebSocket /live). The browser makes the class code; the room's name and the key both come out of it by PBKDF2, so this
      service gets the name only and every drawing, picture and student's name passes through it encrypted. It decides who may draw: only the
      one who opened the class (host token) gives and takes the pen, closes the door, removes someone, ends the class. A class is kept in memory
      alone and is gone when it ends, three hours after its teacher left, or twelve hours after it began.
   2. Boards kept for a visitor's other computers (/box). What is stored is encrypted in the browser with a key that never comes here; the box is
      opened by a token made from that key. Limits on size, number and new boxes; a box nobody opened for 400 days is removed.
   Text frames are orders (JSON), binary frames carry data, first byte = kind:
     to the server   1 change · 2 passing (a stroke under way, a pointer; never kept) · 3 the look now (host) · 4 whole board + seq (host) · 5 key + picture
     to the browser  1 n16 seq32 change · 2 n16 passing · 3 look · 4 seq32 whole board · 5 key picture
   No address is kept: only a salted hash, in memory, for the limits. */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const E = process.env, PORT = +(E.PORT || 8097), DIR = E.DATA || '/data', BOX = path.join(DIR, 'box');
const ORIGINS = new Set((E.ORIGINS || 'https://entekhab.net,https://www.entekhab.net').split(','));
const MB = 1048576, MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const LIM = { rooms: 60, people: 150, perIp: 60, newRooms: 12, mem: +(E.MEM_MB || 320) * MB, room: 48 * MB, op: 2 * MB, pass: 64 * 1024, snap: 8 * MB, file: 4 * MB, files: 120, log: 400, logB: 600 * 1024, idle: 3 * HOUR, life: 12 * HOUR,
  item: 9 * MB, meta: 64 * 1024, items: 400, box: 80 * MB, all: +(E.BOX_GB || 6) * 1024 * MB, free: 4 * 1024 * MB, newBox: 5, newAll: 400, keep: 400 * DAY };
const SALT = crypto.randomBytes(16), now = () => Date.now(), sha = s => crypto.createHash('sha256').update(s).digest('hex');
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const ipOf = q => sha(SALT + String(q.headers['x-forwarded-for'] || q.socket.remoteAddress || '').split(',').pop().trim()).slice(0, 20);

/* ---------- counters that forget ---------- */
const CNT = new Map();
function over(name, max, ms) { const t = now(); let c = CNT.get(name); if (!c || c.t < t) CNT.set(name, c = { n: 0, t: t + ms }); return ++c.n > max; }
setInterval(() => { const t = now(); for (const [k, c] of CNT) if (c.t < t) CNT.delete(k); }, 10 * MIN).unref();

/* ================================================================ WebSocket (RFC 6455), the part a browser needs */
class Sock {
  constructor(s, head, max) { this.s = s; this.max = max; this.buf = head && head.length ? head : Buffer.alloc(0); this.parts = []; this.size = 0; this.kind = 0; this.seen = now(); this.dead = false; this.onmsg = this.onend = () => { };
    s.setNoDelay(true); s.setTimeout(0); s.on('data', d => { this.seen = now(); this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; try { this.read(); } catch { this.end(1002); } }); s.on('error', () => this.gone()); s.on('close', () => this.gone()); if (this.buf.length) setImmediate(() => { try { this.read(); } catch { this.end(1002); } }); }
  gone() { if (this.dead) return; this.dead = true; this.buf = Buffer.alloc(0); this.parts = []; this.onend(); }
  read() {
    while (!this.dead) {
      const b = this.buf; if (b.length < 2) return; const fin = b[0] & 128, op = b[0] & 15; if (b[0] & 112 || !(b[1] & 128)) return this.end(1002); let n = b[1] & 127, o = 2;
      if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); o = 4; } else if (n === 127) { if (b.length < 10) return; if (b.readUInt32BE(2)) return this.end(1009); n = b.readUInt32BE(6); o = 10; }
      if (n + this.size > this.max) return this.end(1009); if (b.length < o + 4 + n) return; const m = b.subarray(o, o + 4), d = Buffer.from(b.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) d[i] ^= m[i & 3]; this.buf = b.subarray(o + 4 + n);
      if (op >= 8) { if (!fin || n > 125) return this.end(1002); if (op === 8) return this.end(1000); if (op === 9) this.frame(10, d); continue; }
      if (op) { if (this.kind || op > 2) return this.end(1002); this.kind = op; } else if (!this.kind) return this.end(1002);
      this.parts.push(d); this.size += n; if (!fin) { if (this.parts.length > 4000) return this.end(1009); continue; } const k = this.kind, all = this.parts.length === 1 ? d : Buffer.concat(this.parts); this.parts = []; this.size = 0; this.kind = 0; this.onmsg(k === 1 ? all.toString('utf8') : all);
    }
  }
  frame(op, d) { if (this.dead) return; const n = d.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : Buffer.alloc(10); if (n >= 65536) { h[0] = 128 | op; h[1] = 127; h.writeUInt32BE(n, 6); } this.s.cork(); this.s.write(h); this.s.write(d); this.s.uncork(); if (this.s.writableLength > 24 * MB) this.end(1013); }
  json(o) { this.frame(1, Buffer.from(JSON.stringify(o))); }
  get slow() { return this.s.writableLength > 256 * 1024; }
  end(code) { if (this.dead) return; const c = Buffer.alloc(2); c.writeUInt16BE(code || 1000); try { this.s.write(Buffer.concat([Buffer.from([136, 2]), c])); this.s.end(); } catch { } setTimeout(() => this.s.destroy(), 1500).unref(); this.gone(); }
}

/* ================================================================ classes */
const ROOMS = new Map(), ID = /^[0-9a-f]{32}$/; let MEM = 0;
function hold(R, n) { R.mem += n; MEM += n; }
function u32(n) { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; }
function head(k, n, seq) { const b = Buffer.alloc(seq == null ? 3 : 7); b[0] = k; b.writeUInt16BE(n, 1); if (seq != null) b.writeUInt32BE(seq >>> 0, 3); return b; }
function may(R, c) { return c.host || (!R.lock && (c.p.d == null ? R.draw : c.p.d)); }
function tell(R, o, but) { for (const c of R.on) if (c !== but) c.w.json(o); }
function pour(R, b, but, easy) { for (const c of R.on) if (c !== but && c.ready && !(easy && c.w.slow)) c.w.frame(2, b); }
function people(R) { clearTimeout(R.who); R.who = setTimeout(() => { R.who = 0; const live = new Map(); for (const c of R.on) if (!c.host) live.set(c.p.n, 1); const L = []; for (const p of R.ppl.values()) if (live.has(p.n)) L.push({ n: p.n, nm: p.nm, d: p.d, h: p.h || 0 }); for (const c of R.on) c.w.json(c.host ? { t: 'who', l: L } : { t: 'cnt', c: L.length }); }, 250); }
function finish(R, why) { ROOMS.delete(R.id); MEM -= R.mem; clearTimeout(R.who); for (const c of R.on) { c.w.json({ t: 'end', w: why }); c.w.end(1000); } R.on.clear(); }
function state(c) { const R = c.R; return { t: 'me', d: may(R, c) ? 1 : 0, lock: R.lock, all: R.draw, door: R.door }; }
/* all a newcomer or a returning one needs: what came after `seq`, or the whole board and what came after it */
function catchUp(c, seq) { const R = c.R; let L = R.log; if (seq != null && seq >= R.base && seq <= R.seq) L = L.filter(x => x.s > seq); else { c.w.json({ t: 'whole' }); if (R.snap) c.w.frame(2, Buffer.concat([Buffer.from([4]), u32(R.base), R.snap])); } for (const x of L) c.w.frame(2, x.b); if (R.look) c.w.frame(2, R.look); c.ready = 1; c.w.json({ t: 'sync', s: R.seq }); }
function join(c, m) {
  if (c.R || typeof m.r !== 'string' || !ID.test(m.r) || typeof m.d !== 'string' || !ID.test(m.d)) return c.w.end(1008); const nm = typeof m.nm === 'string' && m.nm.length <= 400 ? m.nm : ''; let R = ROOMS.get(m.r), host = false;
  if (typeof m.h === 'string' && ID.test(m.h)) {
    if (!R) { if (!m.open) return bye(c, 'none'); if (ROOMS.size >= LIM.rooms || MEM > LIM.mem) return bye(c, 'busy'); if (over('r' + c.ip, LIM.newRooms, HOUR)) return bye(c, 'often'); R = { id: m.r, h: sha(m.h), ep: crypto.randomBytes(6).toString('hex'), at: now(), left: now(), on: new Set(), ppl: new Map(), ban: new Set(), n: 0, seq: 0, base: 0, log: [], logB: 0, snap: null, look: null, files: new Map(), draw: 0, lock: 0, door: 0, mem: 0, who: 0 }; ROOMS.set(m.r, R); }
    if (!same(R.h, sha(m.h))) return bye(c, 'none'); host = true;
  }
  if (!R) { if (over('g' + c.ip, 300, 10 * MIN)) return bye(c, 'often'); return bye(c, 'none'); }
  if (!host) { if (R.ban.has(m.d)) return bye(c, 'out'); if (R.door && !R.ppl.has(m.d)) return bye(c, 'door'); if (R.on.size >= LIM.people || (!R.ppl.has(m.d) && R.ppl.size >= LIM.people * 4)) return bye(c, 'full'); }
  c.R = R; c.host = host; c.w.max = (host ? LIM.snap : LIM.file) + 128;                  /* big frames only from who is inside */
  let p = host ? { n: 0 } : R.ppl.get(m.d); if (!p) { p = { n: ++R.n, k: m.d }; R.ppl.set(m.d, p); } if (!host) p.nm = nm; c.p = p;
  for (const x of R.on) if (x.p.n === p.n) { x.w.json({ t: 'twice' }); R.on.delete(x); x.w.end(1000); } R.on.add(c);
  c.w.json({ t: 'hi', n: p.n, host: host ? 1 : 0, ep: R.ep, fresh: R.snap ? 0 : 1, files: host ? [...R.files.keys()] : undefined, c: R.on.size }); c.w.json(state(c)); catchUp(c, m.ep === R.ep && Number.isInteger(m.s) ? m.s : null); people(R);
}
function bye(c, w) { c.w.json({ t: 'no', w }); c.w.end(1000); }
function order(c, m) {
  const R = c.R; if (!R) return m.t === 'join' ? join(c, m) : c.w.end(1008); if (m.t === 'need') { const f = typeof m.k === 'string' && R.files.get(m.k); if (f && !over('f' + c.ip, 600, 10 * MIN)) c.w.frame(2, Buffer.concat([Buffer.from([5]), Buffer.from(m.k, 'hex'), f])); return; } if (m.t === 'whole') { if (!over('w' + c.id, 12, 10 * MIN)) catchUp(c, null); return; } if (m.t === 'ping') return c.w.json({ t: 'pong' });
  if (m.t === 'hand' && !c.host) { c.p.h = m.v ? now() : 0; return people(R); } if (!c.host) return;
  const who = [...R.ppl.values()].find(p => p.n === m.n), upd = () => { for (const x of R.on) x.w.json(state(x)); people(R); };
  if (m.t === 'role' && who) { who.d = m.v ? 1 : 0; who.h = 0; upd(); } else if (m.t === 'all') { R.draw = m.v ? 1 : 0; for (const p of R.ppl.values()) delete p.d; upd(); } else if (m.t === 'lock') { R.lock = m.v ? 1 : 0; upd(); } else if (m.t === 'door') { R.door = m.v ? 1 : 0; upd(); }
  else if (m.t === 'kick' && who) { R.ban.add(who.k); R.ppl.delete(who.k); for (const x of [...R.on]) if (x.p === who) { x.w.json({ t: 'no', w: 'out' }); R.on.delete(x); x.w.end(1000); } people(R); } else if (m.t === 'end') finish(R, 'end');
}
function data(c, b) {
  const R = c.R; if (!R || b.length < 2) return c.w.end(1008); const k = b[0], d = b.subarray(1);
  if (k === 1) { if (d.length > LIM.op) return c.w.json({ t: 'nack', big: 1 }); if (!may(R, c)) return c.w.json({ t: 'nack' }); if (R.mem + d.length > LIM.room) return c.w.json({ t: 'nack', big: 1 }); const s = ++R.seq, f = Buffer.concat([head(1, c.p.n, s), d]); R.log.push({ s, b: f }); R.logB += f.length; hold(R, f.length); pour(R, f, c); c.w.json({ t: 'ack', s }); if ((R.log.length > LIM.log || R.logB > LIM.logB) && now() - (R.ask || 0) > 15000) { R.ask = now(); for (const x of R.on) if (x.host) x.w.json({ t: 'snap' }); } }
  else if (k === 2) { if (d.length > LIM.pass || !may(R, c)) return; pour(R, Buffer.concat([head(2, c.p.n), d]), c, 1); }
  else if (k === 3 && c.host) { if (d.length > LIM.pass) return; R.look = Buffer.from(b); pour(R, R.look, c); }
  else if (k === 4 && c.host) { if (d.length < 5 || d.length > LIM.snap) return c.w.json({ t: 'big' }); const s = d.readUInt32BE(0); if (s < R.base || s > R.seq) return; const first = !R.snap; hold(R, d.length - 4 - (R.snap ? R.snap.length : 0)); R.snap = Buffer.from(d.subarray(4)); R.base = s; let n = 0; R.log = R.log.filter(x => { if (x.s > s) return true; n += x.b.length; return false; }); R.logB -= n; hold(R, -n); if (first) for (const x of R.on) if (!x.host && x.ready) catchUp(x, null); }
  else if (k === 5) { if (d.length < 40 || d.length > LIM.file + 16 || !may(R, c)) return; const key = d.subarray(0, 16).toString('hex'); if (R.files.has(key)) return; if (R.files.size >= LIM.files || R.mem + d.length > LIM.room || MEM > LIM.mem) return c.w.json({ t: 'big' }); R.files.set(key, Buffer.from(d.subarray(16))); hold(R, d.length); pour(R, Buffer.concat([Buffer.from([5]), d]), c); }
}
let CID = 0; const PER = new Map();
function live(req, s, hd) {
  const key = req.headers['sec-websocket-key'], ip = ipOf(req); if (!ORIGINS.has(req.headers.origin || '') || !key || req.headers['sec-websocket-version'] !== '13' || (PER.get(ip) || 0) >= LIM.perIp || over('c' + ip, 400, 10 * MIN)) { s.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
  PER.set(ip, (PER.get(ip) || 0) + 1); const c = { id: ++CID, ip, w: new Sock(s, hd, 4096), R: null, host: false, p: null, ready: 0, tk: 120, tb: 3 * MB, tt: now() }; ALL.add(c);
  c.w.onmsg = m => {
    const t = now(), q = (t - c.tt) / 1000; c.tt = t; c.tk = Math.min(160, c.tk + q * 40) - 1; c.tb = Math.min(12 * MB, c.tb + q * (c.host ? 1.5 * MB : 200 * 1024)) - m.length; if (c.tk < 0 || c.tb < -8 * MB) return c.w.end(1008); if (!c.R && typeof m !== 'string') return c.w.end(1008);
    if (typeof m === 'string') { if (m.length > 4096) return c.w.end(1009); let o; try { o = JSON.parse(m); } catch { return c.w.end(1007); } if (o && typeof o === 'object') order(c, o); } else data(c, m);
  };
  c.w.onend = () => { ALL.delete(c); const n = (PER.get(ip) || 1) - 1; if (n > 0) PER.set(ip, n); else PER.delete(ip); const R = c.R; if (R && R.on.delete(c)) { if (c.host) { R.left = now(); tell(R, { t: 'host', v: 0 }); } people(R); } };
  setTimeout(() => { if (!c.R) c.w.end(1008); }, 15000).unref();
}
const ALL = new Set();
setInterval(() => { const t = now(); for (const c of ALL) { if (t - c.w.seen > 75000) c.w.end(1001); else c.w.frame(9, Buffer.alloc(0)); } for (const R of [...ROOMS.values()]) { let h = 0; for (const c of R.on) if (c.host) h = 1; if (h) R.left = t; if (t - R.left > LIM.idle || t - R.at > LIM.life) finish(R, 'time'); } }, 25000).unref();

/* ================================================================ boards for other computers */
fs.mkdirSync(BOX, { recursive: true }); let USED = 0, BOXES = 0, PUTS = 0; const IDX = new Map(), BUSY = new Map();
const dirOf = id => path.join(BOX, id.slice(0, 2), id);
for (const a of fs.readdirSync(BOX)) { let L = []; try { L = fs.readdirSync(path.join(BOX, a)); } catch { } for (const id of L) try { const x = JSON.parse(fs.readFileSync(path.join(BOX, a, id, 'index.json'), 'utf8')); BOXES++; for (const n in x.f) USED += x.f[n].s; } catch { } }
function load(id) { let x = IDX.get(id); if (x) return x; try { x = JSON.parse(fs.readFileSync(path.join(dirOf(id), 'index.json'), 'utf8')); } catch { return null; } if (!x || !x.f || !x.k) return null; IDX.set(id, x); if (IDX.size > 300) IDX.delete(IDX.keys().next().value); return x; }
function store(id, x) { const p = path.join(dirOf(id), 'index.json'); fs.writeFileSync(p + '.new', JSON.stringify(x)); fs.renameSync(p + '.new', p); IDX.set(id, x); }
const weight = x => Object.values(x.f).reduce((a, f) => a + f.s, 0);
function room() { try { const s = fs.statfsSync(DIR); return s.bavail * s.bsize > LIM.free; } catch { return true; } }
function body(q, max) { return new Promise((ok, no) => { const L = []; let n = 0; q.on('data', d => { n += d.length; if (n > max) { no(Object.assign(new Error('big'), { code: 413 })); q.destroy(); } else L.push(d); }); q.on('end', () => ok(Buffer.concat(L))); q.on('error', no); q.on('aborted', () => no(new Error('cut'))); }); }
const fail = (c, w) => Object.assign(new Error(w), { code: c, w });
async function box(q, r, id, name) {
  const ip = ipOf(q), tok = String(q.headers['x-box'] || ''); if (!ID.test(tok)) throw fail(401, 'key'); if (over('b' + ip, 1500, 10 * MIN)) throw fail(429, 'often'); let x = load(id); if (x && !same(x.k, sha(tok))) { if (over('k' + ip, 20, HOUR)) throw fail(429, 'often'); throw fail(403, 'key'); }
  if (q.method === 'GET' && !name) { if (!x) return { json: { r: 0, f: {}, s: 0, max: LIM.box } }; if ((/[?&]r=(\d+)/.exec(q.url) || [])[1] === String(x.r)) return { json: { r: x.r, same: 1, s: weight(x), max: LIM.box } }; if (now() - (x.at || 0) > DAY) { x.at = now(); store(id, x); } const f = {}; for (const n in x.f) f[n] = { r: x.f[n].r, s: x.f[n].s, m: x.f[n].m }; return { json: { r: x.r, f, s: weight(x), max: LIM.box } }; }
  if (q.method === 'GET') { if (!x || !Object.hasOwn(x.f, name)) throw fail(404, 'none'); return { file: path.join(dirOf(id), name), rev: x.f[name].r }; }
  if (q.method === 'DELETE') { if (x && Object.hasOwn(x.f, name)) { USED -= x.f[name].s; delete x.f[name]; x.r++; store(id, x); fs.rmSync(path.join(dirOf(id), name), { force: true }); } return { json: { ok: 1 } }; }
  if (q.method !== 'PUT') throw fail(405, 'method'); if (PUTS >= 24) throw fail(503, 'busy'); PUTS++; const b = await body(q, LIM.item).finally(() => { PUTS--; }), ml = b.length >= 4 ? b.readUInt32BE(0) : -1; if (ml < 0 || ml > LIM.meta || 4 + ml > b.length) throw fail(400, 'shape'); x = load(id);
  if (!x) { if (over('n' + ip, LIM.newBox, DAY) || over('nn', LIM.newAll, DAY)) throw fail(429, 'often'); x = { k: sha(tok), r: 0, at: now(), f: {} }; fs.mkdirSync(dirOf(id), { recursive: true }); BOXES++; } else if (!same(x.k, sha(tok))) throw fail(403, 'key');
  const o = Object.hasOwn(x.f, name) ? x.f[name] : null, was = q.headers['x-was']; if (was != null && String(o ? o.r : 0) !== String(was)) throw fail(409, 'newer'); if (!o && Object.keys(x.f).length >= LIM.items) throw fail(507, 'full'); const add = b.length - (o ? o.s : 0); if (weight(x) + add > LIM.box) throw fail(507, 'full'); if (add > 0 && (USED + add > LIM.all || !room())) throw fail(507, 'disk');
  const p = path.join(dirOf(id), name); fs.writeFileSync(p + '.new', b.subarray(4 + ml)); fs.renameSync(p + '.new', p); USED += add; x.r++; x.f[name] = { r: x.r, s: b.length, m: b.subarray(4, 4 + ml).toString('base64') }; x.at = now(); store(id, x); return { json: { r: x.r } };
}
/* boxes nobody opened for a very long time */
function sweep() { const t = now(); for (const a of fs.readdirSync(BOX)) for (const id of fs.readdirSync(path.join(BOX, a))) { const x = load(id); if (x && t - (x.at || t) > LIM.keep) { USED -= weight(x); BOXES--; IDX.delete(id); fs.rmSync(dirOf(id), { recursive: true, force: true }); } } } setInterval(() => { try { sweep(); } catch (e) { console.error('sweep', e.message); } }, DAY).unref();

const srv = http.createServer(async (q, r) => {
  const u = q.url.split('?')[0], org = q.headers.origin, H = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'Origin' }; if (org && ORIGINS.has(org)) { H['access-control-allow-origin'] = org; H['access-control-expose-headers'] = 'x-rev'; }
  const send = (c, o) => { if (r.headersSent) return; r.writeHead(c, { ...H, 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  try {
    if (u === '/health') return send(200, { ok: 1, v: 1, classes: ROOMS.size, people: ALL.size, boxes: BOXES, mb: Math.round(USED / MB) });
    const m = /^\/box\/([0-9a-f]{32})(?:\/([0-9a-f]{32}))?$/.exec(u); if (!m) return send(404, { e: 'none' }); if (!org || !ORIGINS.has(org)) return send(403, { e: 'origin' });
    if (q.method === 'OPTIONS') { r.writeHead(204, { ...H, 'access-control-allow-methods': 'GET, PUT, DELETE', 'access-control-allow-headers': 'x-box, x-was, content-type', 'access-control-max-age': '86400' }); return r.end(); }
    const prev = BUSY.get(m[1]) || Promise.resolve(), job = prev.catch(() => { }).then(() => box(q, r, m[1], m[2])); BUSY.set(m[1], job); job.catch(() => { }).finally(() => { if (BUSY.get(m[1]) === job) BUSY.delete(m[1]); }); const a = await job;
    if (a.json) return send(200, a.json); r.writeHead(200, { ...H, 'content-type': 'application/octet-stream', 'x-rev': String(a.rev) }); fs.createReadStream(a.file).on('error', () => r.destroy()).pipe(r);
  } catch (e) { if (!e.code || !(e.code > 0)) console.error('box', e.message); send(e.code > 0 ? e.code : 500, { e: e.w || 'failed' }); }
});
srv.on('upgrade', (q, s, h) => { s.on('error', () => { }); if (q.url.split('?')[0] === '/live') live(q, s, h); else s.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n'); });
srv.requestTimeout = 180000; srv.headersTimeout = 20000; srv.listen(PORT, () => console.log('board service on ' + PORT));
process.on('SIGTERM', () => { for (const c of ALL) c.w.end(1012); srv.close(); setTimeout(() => process.exit(0), 800); });
