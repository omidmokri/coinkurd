// Author: Omid Dabbaghchi Mokri. node tests/test_guard_lists.mjs: the scam lists as fingerprints. A made-up list of a million names
// must be found, looked up and served right, in the memory the server gives this service.
import crypto from 'node:crypto';
import { _t as G } from '../server/guard/guard.mjs';
let n = 0, bad = 0; const ok = (c, m, g) => { n++; if (!c) { bad++; console.log('✗', m, g ?? ''); } };
const mk = (from, to) => { const b = new G.Bag(); for (let i = from; i < to; i++) b.add('scam' + i + '.example'); return b; };
G.SRC.MetaMask = { bag: mk(0, 3e5), n: 3e5, w: ['scam5.example'], f: [] }; G.SRC.ScamSniffer = { bag: mk(2e5, 5e5), n: 3e5 }; const big = mk(4e5, 14e5); big.add('*.WWW.binance.com'); big.add('www.evil-one.example'); G.SRC['Phishing.Database'] = { bag: big, n: big.n };
G.L.allow = new Set(['scam5.example']); const t = Date.now(); let lag = 0, last = Date.now(); const iv = setInterval(() => { lag = Math.max(lag, Date.now() - last); last = Date.now(); }, 10);
await G.buildHashes(); clearInterval(iv); const took = Date.now() - t, hb = G.L.hb, N = hb.length / 32;
ok(N === 14e5 + 1 - 1, 'doubles are one, the allowed and the official left out', N); let sorted = true; for (let i = 1; i < N; i++) if (hb.compare(hb, i * 32, i * 32 + 32, i * 32 - 32, i * 32) >= 0) { sorted = false; break; } ok(sorted, 'in order');
ok(G.listed('scam7.example') === 'MetaMask' && G.listed('a.b.scam250000.example') === 'MetaMask,ScamSniffer' && G.listed('scam450000.example') === 'ScamSniffer,Phishing.Database' && G.listed('evil-one.example') === 'Phishing.Database', 'looked up with its lists', G.listed('a.b.scam250000.example'));
ok(G.listed('good.example') === '' && G.listed('scam5.example') === '' && G.listed('binance.com') === '' && G.listed('example') === '', 'and nothing else');
const h = crypto.createHash('sha256').update('scam123456.example').digest('hex'); ok(G.hashesFor(parseInt(h.slice(0, 8), 16)).includes(h), 'the extension finds the full hash'); const pre = Buffer.from(G.L.pre, 'base64'); ok(pre.length / 4 === G.L.preN && G.L.preN > 13.9e5, 'the prefixes', G.L.preN);
const rss = Math.round(process.memoryUsage().rss / 1048576); ok(rss < 330, 'memory', rss); ok(lag < 1500, 'the service answers meanwhile', lag); console.log(`${took} ms, ${rss} MB, longest pause ${lag} ms`); console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks`); process.exit(bad ? 1 : 0);
