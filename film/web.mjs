// Author: Omid Dabbaghchi Mokri.
// Films the chat on the site in a desktop browser. The page is the site's own; only the message relays are a small one
// inside this script, so no test message reaches a real public channel. node web.mjs OUT [local site folder]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const OUT = process.argv[2] || '/tmp/web', ROOT = process.argv[3] || ''; fs.mkdirSync(OUT, { recursive: true });
const req = createRequire(path.join(process.env.PW || process.cwd(), 'x.js')), { chromium } = req('playwright-core'); let exe; try { const c = req('@sparticuz/chromium'); exe = await (c.default || c).executablePath(); } catch { }
let BASE = 'https://entekhab.net';
if (ROOT) { const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }); await new Promise(r => srv.listen(0, r)); BASE = 'http://localhost:' + srv.address().port; }
/* the little relay */
const evs = [], socks = new Set();
const match = (f, e) => (!f.kinds || f.kinds.includes(e.kind)) && (!f.authors || f.authors.includes(e.pubkey)) && (!f.ids || f.ids.includes(e.id)) && (!f.since || e.created_at >= f.since) && Object.keys(f).filter(k => k[0] === '#').every(k => e.tags.some(t => t[0] === k[1] && f[k].includes(t[1])));
function relay(ws) { const s = { ws, subs: {}, seen: new Set() }; socks.add(s); ws.onClose(() => socks.delete(s));
  ws.onMessage(d => { let m; try { m = JSON.parse(d); } catch { return; }
    if (m[0] === 'REQ') { s.subs[m[1]] = m.slice(2); for (const e of evs) if (m.slice(2).some(f => match(f, e))) ws.send(JSON.stringify(['EVENT', m[1], e])); ws.send(JSON.stringify(['EOSE', m[1]])); }
    else if (m[0] === 'CLOSE') delete s.subs[m[1]];
    else if (m[0] === 'EVENT') { const e = m[1]; if (!evs.some(x => x.id === e.id)) evs.push(e); ws.send(JSON.stringify(['OK', e.id, true, ''])); for (const o of socks) for (const id in o.subs) if (!o.seen.has(e.id + id) && o.subs[id].some(f => match(f, e))) { o.seen.add(e.id + id); o.ws.send(JSON.stringify(['EVENT', id, e])); } } }); }
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true }), meta = {}, S = 2.4; let seq = 0;
async function person(nick) {
  const c = await b.newContext({ viewport: { width: 1360, height: 765 }, deviceScaleFactor: S, locale: 'fa-IR', serviceWorkers: 'block' });
  await c.routeWebSocket(/.*/, ws => { if (/binance|okx|bybit|coinbase|kraken|stream/.test(ws.url())) { if (!ROOT) ws.connectToServer(); return; } relay(ws); });
  await c.addInitScript(() => { if (!localStorage.getItem('ck_lang')) { localStorage.setItem('ck_lang', 'fa'); } localStorage.setItem('ek_chat_help', '1'); });
  const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('dialog', d => { console.log('dialog:', d.message()); d.accept(); }); await p.goto(BASE + '/chat/', { waitUntil: 'load' }); await p.waitForSelector('#ch-app:not([hidden])'); await p.waitForTimeout(2500); return p;
}
const box = async l => { const r = await l.boundingBox(); return r && [r.x * S, r.y * S, r.width * S, r.height * S].map(Math.round); };
async function shot(p, name, o = {}) { const rects = {}; for (const k in o) { rects[k] = await box(typeof o[k] === 'string' ? p.locator(o[k]).first() : o[k]); } await p.screenshot({ path: `${OUT}/${name}.png` }); meta[name] = { d: 'W', i: ++seq, rects }; fs.writeFileSync(OUT + '/meta.json', JSON.stringify(meta, null, 1)); console.log('shot', name, JSON.stringify(rects)); }
const mid = (p, sel) => p.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center' })).then(() => p.waitForTimeout(500));
const press = async (p, name, l, o = {}) => { if (typeof l === 'string') l = p.locator(l).first(); await shot(p, name, { tap: l, ...o }); await l.click(); await p.waitForTimeout(900); };
const top = p => p.evaluate(() => { const a = document.getElementById('ch-app'); window.scrollTo(0, a.getBoundingClientRect().top + scrollY - 92); }).then(() => p.waitForTimeout(500));
const A = await person(), B = await person();
await shot(A, 'W-page'); await top(A); await shot(A, 'W-start', { tap: '[data-act="cities"]', rooms: '[data-act="rooms"]' }); await A.click('[data-act="cities"]'); await A.waitForTimeout(900);
await top(A); await mid(A, '#ch-cities'); await top(A); await shot(A, 'W-cities', { box: '#ch-cities', tap: A.locator('#ch-cities button', { hasText: 'سلیمانیه' }) }); await A.locator('#ch-cities button', { hasText: 'سلیمانیه' }).click(); await A.waitForTimeout(2500); await top(A);
await shot(A, 'W-chan', { title: '#ch-title', far: '#ch-sub .ch-far', levels: '#ch-levels', list: '#ch-list' });
await B.evaluate(() => { const i = document.getElementById('ch-nick'); i.value = 'هیوا'; document.getElementById('ch-nick-f').requestSubmit(); }); await B.locator('#ch-cities button', { hasText: 'سلیمانیه' }).click(); await B.waitForTimeout(1500);
await mid(A, '#ch-nick'); await top(A); await A.fill('#ch-nick', ''); await shot(A, 'W-nick0', { box: '#ch-nick' }); await A.fill('#ch-nick', 'سارا'); await press(A, 'W-nick', '#ch-nick-f button');
await shot(A, 'W-compose0', { box: '#ch-in' }); const M = 'سلام! کسی از سلیمانیه این‌جا هست؟'; for (const n of [4, 9, 15, 24, M.length]) { await A.fill('#ch-in', M.slice(0, n)); if (n < M.length) await shot(A, 'W-type' + n); }
await press(A, 'W-compose', '#ch-send'); await A.waitForTimeout(5000); await shot(A, 'W-sent', { box: A.locator('.ch-msg.me').last() });
await B.fill('#ch-in', 'سلام سارا، آره من هستم.'); await B.click('#ch-send'); await A.waitForSelector('.ch-msg:not(.me)'); await A.waitForTimeout(1500); await shot(A, 'W-reply', { box: A.locator('.ch-msg:not(.me)').last() });
await mid(A, '#ch-rooms'); await top(A); await shot(A, 'W-rooms', { box: '#ch-rooms' });
await press(A, 'W-name', A.locator('.ch-msg:not(.me) .ch-who').last()); await shot(A, 'W-menu', { box: '#ch-menu', tap: '#ch-m-dm', mute: '#ch-m-mute', tag: '#ch-m-name' }); await A.click('#ch-m-dm'); await A.waitForTimeout(900);
await A.fill('#ch-in', 'این رو فقط تو می‌بینی.'); await press(A, 'W-dm', '#ch-send'); await A.waitForTimeout(2500); await B.waitForSelector('#ch-dms .ch-dmrow'); await B.locator('#ch-dms .ch-dmrow').first().click(); await B.fill('#ch-in', 'رسید! خصوصی و رمزنگاری‌شده.'); await B.click('#ch-send'); await A.waitForSelector('.ch-msg:not(.me)'); await A.waitForTimeout(1500);
await shot(A, 'W-dm2', { title: '#ch-head,.ch-head', ok: A.locator('.ch-msg.me .ch-ok').last(), att: '#ch-att', mic: '#ch-mic', tag: A.locator('.ch-msg:not(.me) .ch-who').last(), msg: A.locator('.ch-msg.me').last() });
await A.locator('details:has(#ch-gnew-f)').evaluateAll(a => a.forEach(d => d.open = true)); await mid(A, '#ch-gnew-n'); await top(A); await A.fill('#ch-gnew-n', 'دوستای کوه'); await press(A, 'W-group', '#ch-gnew-f button', { box: '#ch-gnew-n' }); await A.waitForTimeout(1500); await top(A); if (await A.locator('#ch-ginv').isHidden()) await A.click('#ch-g-inv'); await A.waitForTimeout(500);
await A.evaluate(() => { const c = document.getElementById('ch-ginv-code'); c.style.filter = 'blur(5px)'; }); await shot(A, 'W-invite', { box: '#ch-ginv', copy: '#ch-ginv-copy' });
await mid(A, '#ch-near-btn'); await top(A); await press(A, 'W-near-btn', '#ch-near-btn'); await A.waitForTimeout(900); await top(A); await shot(A, 'W-near', { box: '.ch-near', tap: '.ch-near a' });
await A.click('#ch-help-btn'); await A.waitForTimeout(900); await shot(A, 'W-guide', { box: '#ch-help .ch-hbox,#ch-help > *' }); await A.keyboard.press('Escape'); await shot(A, 'W-guide-btn', { tap: '#ch-help-btn' });
await mid(A, '#ch-wipe'); await top(A); await shot(A, 'W-wipe', { tap: '#ch-wipe', wallet: '#ch-wallet-btn' }); await A.click('#ch-wipe'); await shot(A, 'W-wiped').catch(e => console.log('wiped shot missed')); await A.waitForTimeout(3500); await A.waitForSelector('#ch-app:not([hidden])'); await top(A); await shot(A, 'W-fresh', { nick: '#ch-nick' });
try { await A.goto(BASE + '/app/', { waitUntil: 'load' }); await A.waitForTimeout(2500); await shot(A, 'W-app'); for (const [n, t] of [['W-app-win', 'ویندوز — برنامه'], ['W-app-and', 'اندروید — نصب']]) { const h = A.locator('h2,h3', { hasText: t }).first(); await h.evaluate(e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 110)); await A.waitForTimeout(1200); await shot(A, n, { box: h }); } } catch (e) { console.log('app page', e.message.slice(0, 200)); }
await b.close(); console.log('WEB DONE'); process.exit(0);
