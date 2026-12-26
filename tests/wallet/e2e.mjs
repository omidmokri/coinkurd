// Author: Omid Dabbaghchi Mokri.
// The chat's wallet from end to end in a real browser, against the in-memory mint (mint.mjs): no real money, no
// network, nothing sent to any relay. Two people, two browsers; the "Bluetooth" between them is the app's own message
// bridge joined by this test. Run: PW=<folder with node_modules of playwright-core and @sparticuz/chromium> node tests/wallet/e2e.mjs [shots dir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { Mint } from './mint.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), SHOTS = process.argv[2] || '';
const req = createRequire(path.join(process.env.PW || ROOT, 'x.js')); const { chromium } = req('playwright-core'), cm = req('@sparticuz/chromium').default || req('@sparticuz/chromium');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else if (process.env.V) console.log('ok  ', m); };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
await new Promise(r => srv.listen(0, r)); const BASE = 'http://localhost:' + srv.address().port;
const M = new Mint('mint-a', 0), F = new Mint('mint-fee', 100), TN = new Mint('Cashu testnut', 0), MA = 'https://mint-a.test', MF = 'https://mint-fee.test', MT = 'https://testnut.cashu.space';
const b = await chromium.launch({ executablePath: await cm.executablePath(), args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'], headless: true });
const errs = [];
async function person(name, o = {}) {
  const c = await b.newContext({ viewport: { width: o.w || 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/158 Mobile ' + (o.app ? 'EntekhabApp/1.5.0' : ''), serviceWorkers: 'block' });
  await c.route('**/*', r => { const u = r.request().url(); if (u.startsWith(BASE)) return r.continue(); if (u.startsWith(MA)) return M.route()(r); if (u.startsWith(MF)) return F.route()(r); if (u.startsWith(MT)) return TN.route()(r); return r.abort(); });
  await c.addInitScript(({ lang }) => { if (!localStorage.getItem('ck_lang')) localStorage.setItem('ck_lang', lang); localStorage.setItem('ek_chat_help', '1'); const W = window.WebSocket; window.WebSocket = function () { const s = { readyState: 0, send() { }, close() { }, addEventListener() { }, removeEventListener() { } }; return s; }; window.WebSocket.prototype = W.prototype; }, { lang: o.lang || 'en' });
  const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(name + ': ' + e.message)); p.on('dialog', d => { p.dlg = d.message(); p.no ? d.dismiss() : d.accept(p.say || undefined); });
  p.name_ = name; return p;
}
const W = (p, f, a) => p.evaluate(f, a), store = p => W(p, () => JSON.parse(localStorage.getItem('ek_cashu_v1') || 'null'));
const bal = async (p, m) => ((await store(p)).mints[m] || { proofs: [] }).proofs.reduce((a, x) => a + x.amount, 0);
const wbtn = (p, t) => p.locator('#ch-wallet button:visible, #ch-wallet a.ch-btn:visible', { hasText: t }).first();
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 80)); } return false; };
const shot = async (p, f) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, f + '.png') }); };
async function openWallet(p) { await W(p, () => document.getElementById('ch-wallet-btn').click()); await p.waitForSelector('#ch-wallet:not([hidden])'); }
async function on(p) { await p.goto(BASE + '/chat/', { waitUntil: 'load' }); await openWallet(p); await wbtn(p, 'I understand').click(); }
async function addMint(p, u) { await p.fill('#ch-wallet input[type=url]', u); await wbtn(p, 'Add mint').click(); await until(async () => (await store(p)).mints[u]); }
const tab = (p, t) => p.locator('#ch-wallet .ch-wtabs button', { hasText: t }).click();
async function topup(p, mint, amt) { await tab(p, 'Receive'); await p.selectOption('#ch-wallet select', mint); await p.fill('#ch-wallet input[type=number]', String(amt)); await wbtn(p, 'Create invoice').click(); }
async function make(p, mint, amt) { await tab(p, 'Send'); await p.locator('#ch-wallet select').first().selectOption(mint); await p.fill('#ch-wallet input[type=number]', String(amt)); const k = (await store(p)).sent.length; await wbtn(p, 'Make token').click(); await until(async () => (await store(p)).sent.length > k); return (await store(p)).sent.at(-1).token; }
async function take(p, tok) { await tab(p, 'Receive'); await p.fill('#ch-wallet textarea', tok); await p.locator('#ch-wallet button.ch-pri:visible', { hasText: 'Receive' }).click(); }

async function basics() {
  const A = await person('A'), B = await person('B');
  await A.goto(BASE + '/chat/#wallet'); await A.waitForSelector('#ch-help:not([hidden])'); ok(await A.locator('#ch-g-wallet').getAttribute('open') !== null, 'address #wallet opens the guide at the wallet');
  await shot(A, 'guide-en'); await A.locator('#ch-g-wallet [data-gact=wallet]').click(); await A.waitForSelector('#ch-wallet:not([hidden])'); ok(true, 'guide button opens the wallet'); await shot(A, 'intro-en');
  await wbtn(A, 'I understand').click(); await shot(A, 'home-empty-en');
  await wbtn(A, 'Get 100 test sat').click(); ok(await until(async () => await bal(A, MT) === 100), '100 practice sat'); await A.waitForTimeout(300); await shot(A, 'home-test-en');
  ok(/^0/.test(await A.locator('.ch-wbal b').innerText()), 'practice money is not in the balance'); ok(/100/.test(await A.locator('.ch-wbal .ch-wtest').innerText()), 'practice money is shown apart');
  await addMint(A, MA); M.ctl.autopay = false; await topup(A, MA, 100); await A.waitForSelector('.ch-wqr'); await shot(A, 'invoice-en');
  ok(await A.locator('#ch-wallet a[href^="lightning:"]').count() === 1, 'lightning: link in a browser'); await A.waitForTimeout(3500); ok(await bal(A, MA) === 0, 'nothing before the invoice is paid');
  Object.values(M.quotes).forEach(q => q.state = 'PAID'); ok(await until(async () => await bal(A, MA) === 100), 'invoice paid: 100 in');
  const t1 = await make(A, MA, 21); ok(await bal(A, MA) === 79, 'token of 21 leaves 79'); await shot(A, 'token-en');
  await B.goto(BASE + '/chat/'); await openWallet(B); await wbtn(B, 'I understand').click(); await take(B, t1); ok(await until(async () => await bal(B, MA) === 21), 'B received 21'); ok(/not in your list/.test(B.dlg || ''), 'B was asked about the new mint');
  await tab(A, 'Send'); await wbtn(A, 'Check status').click(); ok(await until(async () => (await store(A)).sent.length === 0), 'A sees it was taken'); ok(await until(async () => await A.locator('.ch-wcode').count() === 0), 'a used token is no longer on show');
  const t2 = await make(A, MA, 30); await wbtn(A, 'Take back').click(); ok(await until(async () => await bal(A, MA) === 79), 'A took 30 back'); ok((await store(A)).hist.at(-1).k === 'back', 'history says taken back'); ok(await until(async () => await A.locator('.ch-wcode').count() === 0), 'a token taken back is no longer on show');
  await take(B, t2); await until(async () => (await store(B)).bad.length === 1); ok(await bal(B, MA) === 21 && (await store(B)).bad.length === 1, 'a token spent before is refused and marked');
  await tab(A, 'Send'); await A.locator('#ch-wallet textarea').fill(M.invoice(40)); await wbtn(A, 'Check the cost').click(); ok(await until(async () => await bal(A, MA) === 38), 'paid 40 out by Lightning, 1 fee, change back: ' + await bal(A, MA)); ok(/40.*2/s.test(A.dlg), 'fee was shown first');
  M.ctl.melt = 'REFUSE'; await tab(A, 'Send'); await A.locator('#ch-wallet textarea').fill(M.invoice(10)); await wbtn(A, 'Check the cost').click(); await A.waitForTimeout(1500); ok(await bal(A, MA) === 38 && !(await store(A)).hold.length, 'refused payment: all money back ' + await bal(A, MA));
  M.ctl.melt = 'PENDING'; await A.locator('#ch-wallet textarea').fill(M.invoice(10)); await wbtn(A, 'Check the cost').click(); await until(async () => (await store(A)).hold.length === 1); ok(await bal(A, MA) === 26, 'payment on its way: 12 set aside'); await tab(A, 'Wallet'); await shot(A, 'hold-en');
  const id = Object.keys(M.melts).at(-1); M.finish(id, true); await W(A, () => window.EKWALLET.settle()); ok(await until(async () => !(await store(A)).hold.length) && await bal(A, MA) === 27, 'it was paid later; change came back ' + await bal(A, MA));
  await tab(A, 'Send'); await A.locator('#ch-wallet textarea').fill(M.invoice(10)); await wbtn(A, 'Check the cost').click(); await until(async () => (await store(A)).hold.length === 1); M.finish(Object.keys(M.melts).at(-1), false); await A.reload(); await A.waitForTimeout(4800); ok(await until(async () => await bal(A, MA) === 27 && !(await store(A)).hold.length), 'it failed later, page was closed: money back by itself ' + await bal(A, MA));
  M.ctl.melt = 'PAID';
}
async function lost() {
  const m = new Mint('mint-lost'), U = 'https://mint-lost.test', A = await person('L'), B = await person('K');
  for (const p of [A, B]) { await p.context().route(U + '/**', m.route()); await on(p); await addMint(p, U); }
  m.ctl.dropAnswer = '/v1/mint/bolt11'; await topup(A, U, 64); ok(await until(async () => await bal(A, U) === 64, 15000), 'answer to minting lost: 64 still arrive');
  await A.waitForTimeout(300); m.ctl.dropAnswer = '/v1/swap'; await tab(A, 'Send'); await A.fill('#ch-wallet input[type=number]', '5'); await wbtn(A, 'Make token').click(); await A.waitForTimeout(700);
  ok((await store(A)).sent.length === 0, 'answer to the split lost: no token made from coins that may be spent'); await W(A, () => window.EKWALLET.settle()); ok(await until(async () => await bal(A, U) === 64 && !(await store(A)).work.length), 'the money is back after asking again: ' + await bal(A, U));
  const t = await make(A, U, 5); ok(await bal(A, U) === 59, 'then sending works: ' + await bal(A, U));
  m.ctl.dropAnswer = '/v1/swap'; await take(B, t); await until(async () => (await store(B)).pend.length === 1); ok((await store(B)).pend.length === 1 && await bal(B, U) === 0, 'answer to receiving lost: kept');
  await W(B, () => window.EKWALLET.settle()); ok(await until(async () => await bal(B, U) === 5 && !(await store(B)).pend.length), 'and it is received, not called spent: ' + await bal(B, U)); ok((await store(B)).got.length === 1 && !(await store(B)).bad.length, 'marked received');
  const all = [...(await store(A)).mints[U].proofs, ...(await store(B)).mints[U].proofs]; ok(all.every(x => !m.spent.has(m.Y(x))), 'every coin the wallets show is good at the mint');
  /* two tabs of one wallet */
  const A2 = await A.context().newPage(); A2.on('dialog', d => d.accept()); await A2.goto(BASE + '/chat/'); await openWallet(A2); await Promise.all([make(A, U, 3), make(A2, U, 4)]);
  await until(async () => await bal(A, U) === 52); const s = await store(A); ok(await bal(A, U) === 52 && s.sent.slice(-2).reduce((a, x) => a + x.a, 0) === 7, 'two tabs at once: nothing lost ' + await bal(A, U)); ok(new Set(s.mints[U].proofs.map(x => x.secret)).size === s.mints[U].proofs.length, 'no secret twice');
}
async function fees() {
  const A = await person('F'), B = await person('G'); await on(A); await on(B); await addMint(A, MF); await topup(A, MF, 100); await until(async () => await bal(A, MF) === 100); const t = await make(A, MF, 20); await take(B, t);
  ok(await until(async () => await bal(B, MF) === 20), 'mint with a fee: the receiver gets the full amount ' + await bal(B, MF)); ok(await bal(A, MF) < 80, 'the sender pays the fee ' + await bal(A, MF));
  /* backup and restore */
  await tab(A, 'Backup'); const [d] = await Promise.all([A.waitForEvent('download'), wbtn(A, 'Download backup file').click()]); const f = '/tmp/ek-wallet-test.json'; await d.saveAs(f); const j = fs.readFileSync(f, 'utf8'); ok(!/"seed"/.test(j), 'the backup does not carry the seed');
  const C = await person('H'); await on(C); await tab(C, 'Backup'); await C.setInputFiles('#ch-wallet input[type=file]', f); ok(await until(async () => await bal(C, MF) === await bal(A, MF)), 'restored on another device'); fs.unlinkSync(f);
}
/* two phones with the app, side by side, no internet: the token goes in a private message over the bridge */
async function nearby() {
  const m = new Mint('mint-near'), U = 'https://mint-near.test', A = await person('N1', { app: true }), B = await person('N2', { app: true }), P = [A, B];
  for (const p of P) { await p.context().route(U + '/**', r => p.cut ? r.abort('internetdisconnected') : m.route()(r)); const o = p === A ? B : A;
    await p.exposeFunction('__out', async s => { const q = JSON.parse(s); if (q.t === 'on') { p.run = true; for (const x of P) await x.evaluate(k => window.__in && window.__in(k), JSON.stringify({ t: 'st', v: 1, run: !!x.run, want: !!x.run, n: A.run && B.run ? 1 : 0, bt: true })); } if (q.t === 'pub' && o.run) await o.evaluate(k => window.__in(k), JSON.stringify({ t: 'ev', d: q.d })); });
    await p.addInitScript(() => { window.addEventListener('load', () => { const c = new MessageChannel(); c.port1.onmessage = e => window.__out(e.data); window.__in = s => c.port1.postMessage(s); window.dispatchEvent(new MessageEvent('message', { data: 'ekmesh1', ports: [c.port2], source: null })); }); });
    await on(p); await addMint(p, U); }
  await topup(A, U, 50); await until(async () => await bal(A, U) === 50); ok(await A.locator('#ch-wallet a[href^="lightning:"]').count() === 0, 'no lightning: link inside the app');
  const t = await make(A, U, 8); ok(!!t, 'token made while online');
  m.ctl.down = true; for (const p of P) { await p.context().setOffline(true); await W(p, () => { document.querySelector('#ch-wallet .ch-x').click(); document.getElementById('ch-near-btn').click(); }); }
  ok(await until(() => A.run && B.run), 'Bluetooth chat on, both');
  await B.fill('#ch-in', 'hello'); await B.click('#ch-send'); await A.waitForSelector('.ch-msg:not(.me) .ch-who'); await shot(A, 'near-en'); await A.click('.ch-msg:not(.me) .ch-who'); await A.click('#ch-m-dm');
  await A.waitForSelector('#ch-pay:not([hidden])'); await shot(A, 'dm-pay-en'); await A.click('#ch-pay'); await A.waitForSelector('#ch-wallet:not([hidden])'); await wbtn(A, 'Put in message').click(); await A.click('#ch-send'); await A.waitForSelector('.ch-okn'); ok(true, 'token sent, 📶 shown'); await shot(A, 'dm-sent-en');
  ok(await until(async () => await B.locator('#ch-dms .ch-dmrow').count() > 0), 'B has the private message'); await W(B, () => document.querySelector('#ch-dms .ch-dmrow').click()); await B.waitForSelector('.ch-tok .ch-pri'); await shot(B, 'dm-got-en'); await B.locator('.ch-tok .ch-pri').click();
  ok(await until(async () => (await store(B)).pend.length === 1), 'B took it offline: kept'); ok(await bal(B, U) === 0, 'not counted as money yet'); await B.waitForTimeout(200); await shot(B, 'dm-kept-en'); ok(/not confirmed/.test(await B.locator('.ch-tok-wait').innerText()), 'card says not confirmed');
  /* offline token from small change */
  await A.click('#ch-pay'); const have = (await store(A)).mints[U].proofs.map(x => x.amount); await A.fill('#ch-wallet input[type=number]', String(Math.min(...have))); await wbtn(A, 'Make token').click(); ok(await until(async () => (await store(A)).sent.length === 2), 'token made offline from small change'); const s2 = (await store(A)).sent.at(-1);
  ok(/Without internet/.test(A.dlg), 'asked first'); A.no = true; const left = (await store(A)).mints[U].proofs.map(x => x.amount), tot = left.reduce((a, x) => a + x, 0), can = new Set(left.reduce((q, x) => q.concat(q.map(y => y + x)), [0])); let odd = tot; while (can.has(odd)) odd--; await A.fill('#ch-wallet input[type=number]', String(odd)); await wbtn(A, 'Make token').click(); await A.waitForTimeout(500); ok(/nearest amount/.test(A.dlg) || odd < 1, 'says the nearest amount when it cannot be exact: ' + A.dlg.slice(0, 150)); A.no = false;
  m.ctl.down = false; for (const p of P) await p.context().setOffline(false);
  ok(await until(async () => await bal(B, U) === 8, 12000), 'internet back: 8 confirmed by itself'); await B.waitForTimeout(400); ok(await B.locator('.ch-tok-ok').count() === 1, 'card says received');
  await openWallet(B); await take(B, s2.token); ok(await until(async () => await bal(B, U) === 8 + s2.a), 'the offline token is good: ' + s2.a);
  /* a cheat: the same token spent before the receiver is online */
  const t3 = await make(A, U, 2); B.cut = true; await B.context().setOffline(true); await take(B, t3); await until(async () => (await store(B)).pend.length === 1); await tab(A, 'Send'); await wbtn(A, 'Take back').click(); await until(async () => (await store(A)).hist.at(-1).k === 'back'); const was = await bal(B, U);
  await tab(B, 'Wallet'); await shot(B, 'kept-list-en'); B.cut = false; await B.context().setOffline(false); ok(await until(async () => (await store(B)).bad.length === 1 && !(await store(B)).pend.length, 12000) && await bal(B, U) === was, 'a token spent elsewhere meanwhile gives nothing and is marked');
  /* the Android app has no 'online' event: with nobody touching the page, a kept token is still offered to its mint again */
  const t4 = await make(A, U, 4), had = await bal(B, U); m.ctl.down = true; await take(B, t4); ok(await until(async () => (await store(B)).pend.length === 1), 'mint out of reach: kept'); m.ctl.down = false;
  ok(await until(async () => await bal(B, U) === had + 4, 40000) && !(await store(B)).pend.length, 'no online event: received by itself anyway');
}
async function looks() {
  for (const [lang, w] of [['fa', 390], ['ckb', 390], ['fa', 1280]]) { const p = await person('S' + lang, { lang, w }); await p.goto(BASE + '/chat/#wallet'); await p.waitForSelector('#ch-help:not([hidden])'); await p.waitForTimeout(500); await shot(p, `guide-${lang}-${w}`);
    const d = p.locator('details.ch-g'); const c = await d.count(); for (let i = 0; i < c; i++) { if (/کروم|Chrome|فەرمی|رسمی/.test(await d.nth(i).locator('summary').innerText()) || (await d.nth(i).locator('.ch-gws').count())) { await W(p, i => { const a = document.querySelectorAll('details.ch-g'); a.forEach((x, k) => x.open = k === i); a[i].scrollIntoView(); }, i); await p.waitForTimeout(200); await shot(p, `wallets-${lang}-${w}`); } }
    ok(await W(p, () => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll ' + lang + w); await p.click('#ch-help-ok'); await openWallet(p); await shot(p, `intro-${lang}-${w}`); await p.locator('#ch-wallet .ch-pri').first().click(); await shot(p, `home-${lang}-${w}`); await p.context().close(); }
}
const only = process.env.ONLY, jobs = { basics, lost, fees, nearby, looks };
await Promise.all(Object.keys(jobs).filter(k => !only || only.split(',').includes(k)).map(k => jobs[k]().catch(e => { bad++; console.log('FAIL', k, String(e).slice(0, 700)); })));
ok(!errs.length, 'page errors: ' + errs.slice(0, 5).join(' | '));
await b.close(); srv.close(); console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
