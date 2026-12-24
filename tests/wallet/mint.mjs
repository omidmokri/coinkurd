// Author: Omid Dabbaghchi Mokri.
// A small Cashu mint in memory, for testing the chat's wallet with no real money and no network: real blind
// signatures (secp256k1), so the wallet's own cryptography is exercised. Paths: /v1/info, keys, keysets, swap,
// checkstate, restore, mint and melt quotes. `ctl` breaks things on purpose (lost answers, slow payments).
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const cx = { crypto: crypto.webcrypto, TextEncoder, TextDecoder, Uint8Array, Uint32Array, console };
cx.window = cx; cx.globalThis = cx; vm.createContext(cx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/chat/noble.js'), 'utf8') + ';window.EKN=EKN;', cx);
const P = cx.EKN.secp256k1.ProjectivePoint || cx.EKN.secp256k1.Point, N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const sha = b => crypto.createHash('sha256').update(b).digest(), hex = b => Buffer.from(b).toString('hex');
const DOM = Buffer.from('Secp256k1_HashToCurve_Cashu_');
export function h2c(secret) { const m = sha(Buffer.concat([DOM, Buffer.from(secret, 'utf8')])); for (let i = 0; i < 65536; i++) { const c = Buffer.alloc(4); c.writeUInt32LE(i); try { return P.fromHex('02' + hex(sha(Buffer.concat([m, c])))); } catch { } } }
export class Mint {
  constructor(name, fee = 0) {
    this.name = name; this.fee = fee; this.k = {}; this.pub = {};
    for (let i = 0; i < 21; i++) { const a = String(2 ** i), k = BigInt('0x' + hex(sha(name + a))) % N; this.k[a] = k; this.pub[a] = P.BASE.multiply(k).toHex(true); }
    const all = Buffer.concat(Object.values(this.pub).map(x => Buffer.from(x, 'hex')));
    this.id = '00' + hex(sha(all)).slice(0, 14); this.spent = new Set(); this.pending = new Set(); this.signed = new Map(); this.quotes = {}; this.melts = {};
    this.ctl = { autopay: true, dropAnswer: '', down: false, melt: 'PAID' }; this.log = [];
  }
  sign(o) { const C = P.fromHex(o.B_).multiply(this.k[String(o.amount)]).toHex(true), s = { amount: +o.amount, id: this.id, C_: C }; this.signed.set(o.B_, s); return s; }
  Y(p) { return h2c(p.secret).toHex(true); }
  take(inputs, to) {
    let s = 0; const ys = inputs.map(p => { const Y = h2c(p.secret); if (Y.multiply(this.k[String(p.amount)]).toHex(true) !== p.C) throw [10003, 'Token could not be verified']; s += +p.amount; return Y.toHex(true); });
    if (new Set(ys).size !== ys.length) throw [11007, 'Duplicate inputs'];
    if (ys.some(y => this.spent.has(y))) throw [11001, 'Token already spent.']; if (ys.some(y => this.pending.has(y))) throw [11002, 'Token is pending'];
    ys.forEach(y => this[to].add(y)); return { s, ys };
  }
  feeOf(n) { return Math.ceil(n * this.fee / 1000); }
  fresh(outs) { if (outs.some(o => this.signed.has(o.B_))) throw [11003, 'outputs already signed']; }
  invoice(n) { return 'lnbc' + n + '0n1' + Array.from(crypto.randomBytes(160), x => 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'[x & 31]).join(''); }   // looks like an invoice, pays nothing
  handle(m, p, body) {
    const b = body ? JSON.parse(body) : {}; let q;
    if (p === '/v1/info') return { name: this.name, version: 'test/1', nuts: { 4: { methods: [{ method: 'bolt11', unit: 'sat' }], disabled: false }, 5: { methods: [{ method: 'bolt11', unit: 'sat' }], disabled: false }, 7: { supported: true }, 8: { supported: true }, 9: { supported: true } } };
    if (p === '/v1/keysets') return { keysets: [{ id: this.id, unit: 'sat', active: true, input_fee_ppk: this.fee }] };
    if (p.startsWith('/v1/keys')) return { keysets: [{ id: this.id, unit: 'sat', active: true, input_fee_ppk: this.fee, keys: this.pub }] };
    if (p === '/v1/swap') {
      this.fresh(b.outputs); const out = b.outputs.reduce((a, o) => a + +o.amount, 0), inn = b.inputs.reduce((a, o) => a + +o.amount, 0);
      if (inn - this.feeOf(b.inputs.length) !== out) throw [11005, 'Transaction is not balanced']; this.take(b.inputs, 'spent'); return { signatures: b.outputs.map(o => this.sign(o)) };
    }
    if (p === '/v1/checkstate') return { states: b.Ys.map(Y => ({ Y, state: this.spent.has(Y) ? 'SPENT' : this.pending.has(Y) ? 'PENDING' : 'UNSPENT', witness: null })) };
    if (p === '/v1/restore') { const o = b.outputs.filter(x => this.signed.has(x.B_)); return { outputs: o, signatures: o.map(x => this.signed.get(x.B_)) }; }
    if (p === '/v1/mint/quote/bolt11' && m === 'POST') { const id = hex(crypto.randomBytes(8)); this.quotes[id] = { quote: id, request: this.invoice(b.amount), amount: b.amount, unit: 'sat', state: this.ctl.autopay ? 'PAID' : 'UNPAID', expiry: null }; return { ...this.quotes[id], state: 'UNPAID' }; }
    if ((q = /^\/v1\/mint\/quote\/bolt11\/(\w+)$/.exec(p))) return this.quotes[q[1]];
    if (p === '/v1/mint/bolt11') { q = this.quotes[b.quote]; if (q.state !== 'PAID') throw [q.state === 'ISSUED' ? 20002 : 20001, 'quote not payable']; this.fresh(b.outputs); q.state = 'ISSUED'; return { signatures: b.outputs.map(o => this.sign(o)) }; }
    if (p === '/v1/melt/quote/bolt11') { const id = hex(crypto.randomBytes(8)); this.melts[id] = { quote: id, amount: +/lnbc(\d+)0n1/.exec(b.request)[1], fee_reserve: 2, unit: 'sat', request: b.request, state: 'UNPAID', expiry: Math.floor(Date.now() / 1000) + 3600, payment_preimage: null }; return this.melts[id]; }
    if ((q = /^\/v1\/melt\/quote\/bolt11\/(\w+)$/.exec(p))) { const x = this.melts[q[1]]; return { ...x, ys: undefined, outs: undefined }; }
    if (p === '/v1/melt/bolt11') {
      q = this.melts[b.quote]; if (this.ctl.melt === 'REFUSE') throw [20004, 'Lightning payment failed'];
      const t = this.take(b.inputs, 'pending'); q.ys = t.ys; q.paidIn = t.s - this.feeOf(b.inputs.length); q.outs = b.outputs || []; q.state = 'PENDING';
      if (this.ctl.melt === 'PAID') this.finish(q.quote, true); return { ...q, ys: undefined, outs: undefined };
    }
    throw [404, 'no such path ' + p];
  }
  finish(id, paid) {
    const q = this.melts[id]; q.ys.forEach(y => { this.pending.delete(y); if (paid) this.spent.add(y); }); q.state = paid ? 'PAID' : 'UNPAID'; if (!paid) return;
    q.payment_preimage = '00'.repeat(32); let ch = q.paidIn - q.amount - 1; q.change = []; let i = 0;   // 1 sat of real fee, the rest comes back
    for (let a = 1 << 20; a > 0 && ch > 0; a >>= 1) if (ch >= a && q.outs[i]) { q.change.push(this.sign({ ...q.outs[i++], amount: a })); ch -= a; }
  }
  /** Playwright route handler */
  route() { return async r => {
    const u = new URL(r.request().url()), m = r.request().method(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' };
    if (this.ctl.down) return r.abort('internetdisconnected'); if (m === 'OPTIONS') return r.fulfill({ status: 200, headers: h });
    let out, st = 200; try { out = this.handle(m, u.pathname, r.request().postData()); } catch (e) { if (!Array.isArray(e)) { console.log('MINT BUG', e); } st = 400; out = { code: e[0], detail: e[1] || String(e) }; }
    this.log.push(m + ' ' + u.pathname + ' ' + st);
    if (this.ctl.dropAnswer && u.pathname === this.ctl.dropAnswer) { this.ctl.dropAnswer = ''; return r.abort('connectionreset'); }
    return r.fulfill({ status: st, headers: h, body: JSON.stringify(out) });
  }; }
}
