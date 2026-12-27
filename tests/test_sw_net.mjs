// Author: Omid Dabbaghchi Mokri
// sw.js, "network first": the page gets its answer at once and even when saving it fails; the saved copy serves offline.
// Run: node tests/test_sw_net.mjs
import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
let bad = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + x)); if (!c) bad++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
function worker({ putMs = 0, putFails = false } = {}) {
  const on = {}, store = new Map(); let net = async () => new Response('{"a":1}');
  const cache = { match: async k => { const r = store.get(String(k.url || k)); return r && r.clone(); }, keys: async () => [...store.keys()], delete: async k => store.delete(k),
    put: async (k, r) => { await wait(putMs); if (putFails) throw new DOMException('full', 'QuotaExceededError'); store.set(String(k), new Response(await r.text())); } };
  const self = { addEventListener: (t, f) => (on[t] = on[t] || []).push(f), location: new URL('https://entekhab.net/sw.js'), clients: {}, registration: {}, navigator: {} };
  vm.runInNewContext(src, { self, location: self.location, caches: { open: async () => cache, match: cache.match, keys: async () => [] }, fetch: r => net(r), URL, Response, Promise, Date, JSON, Object, Array, setTimeout, console, TextEncoder, Uint8Array, atob, crypto });
  const basic = r => Object.defineProperty(r, 'type', { value: 'basic' });
  return { store, net: f => { net = f; }, basic, async get(u, mode = 'cors') { let ans; const later = []; on.fetch.forEach(f => f({ request: { url: u, method: 'GET', mode }, respondWith: p => { ans = p; }, waitUntil: p => later.push(p) })); const res = await ans; return { res, later: () => Promise.all(later) }; } };
}
const U = 'https://entekhab.net/data/posts.json?v=1';
{ const w = worker({ putMs: 600 }); w.net(async () => w.basic(new Response('{"a":1}'))); const t = Date.now(), g = await w.get(U);
  ok('answers before the copy is saved', Date.now() - t < 300 && (await g.res.text()) === '{"a":1}', Date.now() - t);
  await g.later(); ok('and saves it', w.store.has('https://entekhab.net/data/posts.json'), [...w.store.keys()]);
  w.net(async () => { throw new TypeError('offline'); }); const o = await w.get(U + '2'); ok('offline: the saved copy', (await o.res.text()) === '{"a":1}'); }
{ const w = worker({ putFails: true }); w.net(async () => w.basic(new Response('{"a":2}'))); const g = await w.get(U);
  ok('a full disk does not spoil the answer', g.res.ok && (await g.res.text()) === '{"a":2}', g.res.status); await g.later(); }
/* what a page names is what gets saved */
{ const c = vm.createContext({ self: { addEventListener() {}, location: new URL('https://entekhab.net/sw.js') }, location: new URL('https://entekhab.net/sw.js'), URL }); vm.runInContext(src + ';this.codeOf=codeOf;this.WITH=WITH', c);
  const h = `<html lang="ckb"><link rel='stylesheet' href='/assets/board/board.css?v=9'><link rel="icon" href="/favicon.ico"><script src='/assets/board/page.js?v=9' defer></script><script src="app.js?v=6"></script><script src="https://s3.tradingview.com/tv.js"></script><script>x={"ckb":"/assets/pro/words-ckb.js?v=ab12","fa":"/assets/pro/words-fa.js?v=cd"}</script><script type="application/json">[{"u":"/assets/nx.js?v=3"}]</script>`;
  const l = c.codeOf(h, '/encyclopedia/');
  ok('single quotes, relative, by language, and the files a script brings', ['/assets/board/board.css?v=9', '/assets/board/page.js?v=9', '/assets/board/app.js?v=9', '/encyclopedia/app.js?v=6', '/assets/pro/words-ckb.js?v=ab12', '/assets/nx.js?v=3'].every(x => l.includes(x)) && !l.some(x => /tradingview|words-fa|ico/.test(x)), l.join(' '));
  for (const [k, v] of Object.entries(c.WITH)) for (const f of v) ok('the board has ' + f, fs.existsSync(new URL('..' + k.replace(/[^/]+$/, f), import.meta.url))); }
console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
