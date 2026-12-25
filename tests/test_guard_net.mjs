/* Author: Omid Dabbaghchi Mokri. node tests/test_guard_net.mjs — the scam checker (server/guard/guard.mjs) never opens an inside address, whatever
   name, number, redirect or changing DNS answer a visitor gives it, and still reads a public page. No outside network: a pretended name server. */
import http from 'node:http'; import zlib from 'node:zlib'; import dns from 'node:dns';
const { _t } = await import('../server/guard/guard.mjs'); let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('✗ ' + m); } };
const IN = ['0.0.0.0', '10.1.2.3', '100.64.0.1', '127.0.0.1', '127.8.8.8', '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.0.0.8', '192.168.1.1', '198.18.0.1', '203.0.113.9', '224.0.0.1', '240.0.0.1', '255.255.255.255',
  '::', '::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'febf::1', 'ff02::1', 'not-an-address', ''];
const OUT = ['1.1.1.1', '8.8.8.8', '100.128.0.1', '172.32.0.1', '172.15.0.1', '192.167.1.1', '198.17.0.1', '198.20.0.1', '223.255.255.255', '2606:4700::1111', '2a00:1450:4001::200e'];
IN.forEach(a => ok(_t.privateIP(a), a + ' is an inside address')); OUT.forEach(a => ok(!_t.privateIP(a), a + ' is a public address'));
let hits = 0, page = (q, r) => { r.end('<title>claim now</title> enter your seed phrase, connect wallet'); };
const srv = http.createServer((q, r) => { hits++; page(q, r); }); await new Promise(k => srv.listen(0, '127.0.0.1', k)); const port = srv.address().port;
const names = {}, asked = []; const ask = (h, o, cb) => { asked.push(h); const a = names[h]; const L = typeof a === 'function' ? a() : a; L ? cb(null, L.map(x => ({ address: x, family: x.includes(':') ? 6 : 4 }))) : cb(Object.assign(new Error('no name'), { code: 'ENOTFOUND' })); };
_t.test(ask);
names['inside.test'] = ['127.0.0.1']; names['mixed.test'] = ['93.184.216.34', '10.0.0.5'];
ok(await _t.pageLook('http://inside.test:8080/') === null && await _t.pageLook('http://mixed.test/') === null, 'a name that leads inside, or partly inside, is not opened');
ok(await _t.pageLook('http://127.0.0.1:8080/') === null && await _t.pageLook('http://2130706433/') === null && await _t.pageLook('http://0x7f.1/') === null && await _t.pageLook('http://[::1]/') === null && await _t.pageLook('http://[::ffff:127.0.0.1]/') === null, 'nor an address written as numbers, in any of their forms');
ok((await _t.certOf('127.0.0.1')).none && (await _t.certOf('inside.test')).none, 'nor for a look at the certificate');
ok(await _t.pageLook('http://far.test:22/') === null && await _t.pageLook('ftp://far.test/') === null && asked.indexOf('far.test') < 0, 'only the ports and kinds of a web page');
let turn = 0; names['turn.test'] = () => (turn++ ? ['127.0.0.1'] : ['93.184.216.34']); await Promise.race([_t.pageLook('http://turn.test/'), new Promise(k => setTimeout(k, 1500))]);
ok(turn === 1, 'a name is looked up once: the answer that was checked is the one that is used');
ok(hits === 0, 'nothing inside was ever reached');
/* a public page, played by the server above: 127.0.0.1 counts as public from here on, 127.0.0.2 stays inside */
_t.test(ask, a => a !== '127.0.0.1'); names['shop.test'] = ['127.0.0.1']; const real = http.request; http.request = (u, o, cb) => real(Object.assign(new URL(u), { port: u.port === '8080' ? port : u.port }), o, cb);
const S = 'http://shop.test:8080'; let r = await _t.pageLook(S + '/'); ok(r && ['seed', 'wallet', 'claim'].every(k => r.f.includes(k)), 'a public page is read and its words are found');
const body = 'x'.repeat(5000) + ' setApprovalForAll'; for (const [z, f] of [['gzip', zlib.gzipSync], ['br', zlib.brotliCompressSync], ['deflate', zlib.deflateSync]]) { page = (q, a) => { a.writeHead(200, { 'content-encoding': z }); a.end(f(body)); }; r = await _t.pageLook(S + '/'); ok(r && r.f.includes('drain'), 'a page sent as ' + z); }
page = (q, a) => { a.writeHead(200, { 'content-encoding': 'gzip' }); a.end(zlib.gzipSync(Buffer.alloc(60e6, 32))); }; const t0 = Date.now(); r = await _t.pageLook(S + '/'); ok(r && Date.now() - t0 < 4000, 'a page that swells to 60 MB is cut at 1.5 MB');
names['back.test'] = ['127.0.0.2']; let seen = 0; page = (q, a) => { if (q.url === '/') { a.writeHead(302, { location: '/next' }); a.end(); } else if (q.url === '/next') { a.writeHead(301, { location: 'http://back.test:8080/' }); a.end(); } else { seen++; a.end('?'); } };
ok(await _t.pageLook(S + '/') === null && !seen, 'a redirect that leads inside is not followed'); page = (q, a) => { if (q.url === '/') { a.writeHead(302, { location: '/ok' }); a.end(); } else a.end('eth_signTypedData'); }; r = await _t.pageLook(S + '/'); ok(r && r.final === S + '/ok' && r.f[0] === 'drain', 'a redirect on the same site is');
page = (q, a) => { a.writeHead(302, { location: '/again' + Math.random() }); a.end(); }; r = await _t.pageLook(S + '/'); ok(r && r.f.length === 0, 'an endless chain ends'); page = (q, a) => { a.writeHead(302, { location: 'http://' }); a.end(); }; ok(await _t.pageLook(S + '/') === null, 'a broken address in a redirect');
console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks`); srv.close(); process.exit(bad ? 1 : 0);
