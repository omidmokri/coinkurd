// Author: Omid Dabbaghchi Mokri. The offline copy as the apps and the browsers keep it: open the home page, let the worker
// fill its store, cut the internet, open the main pages. HERE=1: entekhab.net is android/files-test-server.py on this
// machine, the live site with some files of this copy (LOCAL='/sw.js /assets/chrome.js'). Usage: node tests/offline_live.mjs [https://entekhab.net] [lang path ''|/krd|/en]
import { chromium } from 'playwright'; import http from 'http'; import net from 'net';
// the internet of this browser is one small tunnel here; closing it cuts the pages and the worker alike (setOffline leaves the worker online)
let cut = false; const socks = new Set(), tun = http.createServer((q, r) => r.destroy());
tun.on('connect', (q, c, h) => { if (cut) return c.destroy(); const [ho, po] = q.url.split(':'), s = net.connect(...(process.env.HERE && ho === 'entekhab.net' ? [8443, '127.0.0.1'] : [po, ho]), () => { c.write('HTTP/1.1 200 OK\r\n\r\n'); s.write(h); s.pipe(c); c.pipe(s); }); for (const x of [s, c]) { socks.add(x); x.on('error', () => { s.destroy(); c.destroy(); }); x.on('close', () => socks.delete(x)); } });
await new Promise(r => tun.listen(8899, r));
const B = process.argv[2] || 'https://entekhab.net', LP = process.argv[3] || '';
const PAGES = ['/', '/market/', '/board/', '/me/', '/journal/', '/floor/', '/notes/', '/station/', '/chat/', '/academy/', '/games/', '/calendar/', '/safety/', '/safety/passwords/', '/app/', '/trader/', '/indicators/', '/tools/', '/time/', '/heatmap/', '/charts/', '/encyclopedia/', '/today/', '/map/'];
const br = await chromium.launch({ proxy: { server: 'http://127.0.0.1:8899' }, args: process.env.HERE ? ['--ignore-certificate-errors'] : [] }), cx = await br.newContext({ viewport: { width: 1366, height: 768 } }), p = await cx.newPage();
await p.goto(B + LP + '/', { waitUntil: 'load' });
let last = -1, same = 0;
for (let i = 0; i < 40 && same < 3; i++) {
  await p.waitForTimeout(6000);
  const n = await p.evaluate(async () => { let o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).length; const e = await navigator.storage.estimate(); o.mb = Math.round(e.usage / 1e6); return o; });
  const s = Object.values(n).slice(0, -1).reduce((a, b) => a + b, 0); same = s === last && i > 3 ? same + 1 : 0; last = s; if (same === 3 || i % 8 === 0) console.log('saved', JSON.stringify(n));
}
// the same places in this language, by the menu's own links
const menu = await p.evaluate(() => [...document.querySelectorAll('#ekh a[href], #ekf a[href]')].map(a => new URL(a.href).pathname));
const at = u => LP ? menu.find(m => m === LP + u || (m.startsWith(u) && u !== '/' && m.slice(u.length) === LP.slice(1) + '/')) || (u === '/' ? LP + '/' : null) : u;
await p.close(); cut = true; for (const x of socks) x.destroy(); await cx.setOffline(true);
let bad = 0;
const one = async u => {
  const q = await cx.newPage(), miss = new Set(), err = [];
  q.on('requestfailed', r => { const x = r.url(); if (x.startsWith(B)) miss.add(x.slice(B.length).split('?')[0]); }); q.on('pageerror', e => err.push(String(e).slice(0, 120)));
  let s; try { await q.goto(B + u, { waitUntil: 'load', timeout: 30000 }); await q.waitForTimeout(5000); s = await q.evaluate(() => ({ off: /آفلاین/.test(document.title) || !!document.querySelector('meta[name=ek-offline-page]'), t: document.title.slice(0, 50), e404: /404/.test(document.title), n: document.body.innerText.length, bar: document.documentElement.classList.contains('ek-offline') })); } catch (e) { s = { fail: String(e).slice(0, 100) }; }
  const code = [...miss].filter(x => /\.(m?js|css)$/.test(x)), ok = !s.fail && s.n > 300 && !s.off && !s.e404 && !code.length && !err.length; if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'LOOK', u, JSON.stringify(s), code.length ? 'code missing: ' + code.join(' ') : '', miss.size - code.length ? 'files missing: ' + [...miss].filter(x => !code.includes(x)).slice(0, 8).join(' ') : '', err.length ? 'errors: ' + [...new Set(err)].join(' | ') : '');
  await q.close();
};
const list = [...new Set(PAGES.map(at).filter(Boolean))]; console.log('no address in this language:', PAGES.filter(x => !at(x)).join(' '));
for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(one));
console.log(bad, 'to look at'); await br.close(); process.exit(0);
