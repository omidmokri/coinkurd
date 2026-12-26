// Author: Omid Dabbaghchi Mokri
/* The header stands still. Its price chip takes turns through seventeen markets, and until 2026-12-26 its width followed each name and price, so the
   glass capsule and the menu beside it moved every four seconds (owner: «اندازه این منو باید ثابت باشه … نه اینکه هر ارزی عوض میشه اونم حرکت کنه»).
     PW=/path/to/playwright CHROME=/usr/bin/google-chrome node tests/test_header_still.mjs [part/parts]
   BASE=https://entekhab.net looks at the site itself; without it this checkout is served from here. Without a browser only the style rules are checked. */
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = path.resolve(new URL('..', import.meta.url).pathname); let bad = 0;
const ok = (c, n, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c || x === undefined ? '' : '  -> ' + JSON.stringify(x).slice(0, 600))); if (!c) bad++; };

/* the style rules: one width everywhere, and never one that follows the words */
const css = ['chrome', 'ui2', 'nx', 'deep'].map(f => fs.readFileSync(path.join(R, 'assets', f + '.css'), 'utf8')).concat(fs.readFileSync(path.join(R, 'assets/pro/pro.css'), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const own = [...css.matchAll(/([^{}]*\.nx-tick(?![\w-])[^{}]*)\{([^{}]*)\}/g)].filter(m => m[1].split(',').some(s => /\.nx-tick(:hover)?\s*$/.test(s)));
ok(own.some(m => /(^|;)width:\d+px/.test(m[2]) && /flex:0 0 auto/.test(m[2])), 'the price has a place of a fixed width');
ok(!own.some(m => /(min|max)-width:/.test(m[2]) || /(^|;)width:(?!\d+px)/.test(m[2])), 'and no width that follows the words', own.map(m => m[2].slice(0, 90)));

/* every market at its longest: six figures for a coin, a fall of more than ten percent for a share; two without a change of the day */
const q = (p, pc, d) => ({ p, pc, t: 1798310743, d });
const FULL = { BTC: q(188888, 170000, 0), GOLD: q(3888.8, 3700, 1), EURUSD: q(1.0888, 1.09, 4), NDX: q(88888, 95000, 0), ETH: q(8888.8, 9999, 0), SILVER: q(142.88, 160, 2), AAPL: q(888.88, 1000, 2), NVDA: q(188.88, 0, 2), SPX: q(18888, 20200, 0), SOL: q(888.88, 1000, 2), GBPUSD: q(1.2888, 1.29, 4), MSFT: q(888.88, 1000, 2), TSLA: q(888.88, 1000, 2), USDJPY: q(188.88, 189.9, 2), AMZN: q(888.88, 1000, 2), GOOGL: q(888.88, 1000, 2), META: q(736.89, 0, 2) };
const LS = { fa: { ck_lang: 'fa' }, ckb: { ck_lang: 'ckb' }, kmr: { ck_lang: 'en', ek_l: 'kmr' }, en: { ck_lang: 'en' }, ar: { ck_lang: 'en', ek_ar: '1' } };
const W = [1920, 1658, 1536, 1366, 1280, 1000, 700, 390, 360, 320];
let chromium = null; try { ({ chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright')); } catch (e) { }
if (!chromium) console.log('skip  in the browser: PW is not set');
else {
  const T = { html: 'text/html; charset=utf-8', js: 'application/javascript', mjs: 'application/javascript', css: 'text/css', json: 'application/json', woff2: 'font/woff2', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png' };
  let BASE = process.env.BASE || ''; const local = !BASE;
  if (local) await new Promise(r => { const s = http.createServer((a, b) => { let f = path.join(R, decodeURIComponent(new URL(a.url, 'http://x').pathname)); try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); const t = fs.readFileSync(f); b.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); b.end(t); } catch (e) { b.writeHead(404); b.end(); } }).listen(0, '127.0.0.1', () => { BASE = 'http://127.0.0.1:' + s.address().port; s.unref(); r(); }); });
  const br = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'].concat(local ? ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] : []) });
  /* each page in every language and at every width, the widths taking turns through the languages on the inner page and the market */
  let runs = []; const L = Object.keys(LS);
  for (const w of W) L.forEach((l, i) => { runs.push(['/tools/', l, w]); if ((W.indexOf(w) + i) % 2 === 0) runs.push(['/', l, w]); else runs.push(['/market/', l, w]); });
  runs.push(['/market/', 'fa', 1658, 'light'], ['/tools/', 'fa', 1658, 'light'], ['/tools/', 'fa', 1658, 'still'], ['/tools/', 'fa', 1658, 'error'], ['/', 'fa', 1366, 'error']);
  const [part, parts] = (process.argv[2] || '1/1').split('/').map(Number); runs = runs.filter((x, i) => i % parts === part - 1);
  const one = async ([u, l, w, how]) => {
    const phone = w < 700, c = await br.newContext({ viewport: { width: w, height: 760 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block', colorScheme: how === 'light' ? 'light' : 'dark', reducedMotion: how === 'still' ? 'reduce' : 'no-preference' });
    await c.addInitScript(([o, light]) => {
      try { for (const k in o) localStorage.setItem(k, o[k]); if (light) localStorage.setItem('pm_theme', 'light'); } catch (e) { }
      /* the round of the chip in ten seconds instead of seventy */
      const si = window.setInterval; window.setInterval = function (f, t, ...a) { return si.call(window, f, t === 4200 || t === 8000 ? 580 : t, ...a); };
    }, [LS[l], how === 'light']);
    const p = await c.newPage(); let go; const wait = new Promise(r => go = r);
    /* the numbers come late, so that «—» and the first price are measured too */
    await p.route(/\/data\/(quotes|ticker)\.json/, async r => { await wait; return how === 'error' ? r.fulfill({ status: 503, body: '' }) : /ticker/.test(r.request().url()) ? r.fulfill({ contentType: 'application/json', body: '{}' }) : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ t: 1, q: FULL }) }); });
    await p.route(/sslip\.io|binance|kraken|coinbase|bybit|okx/, r => r.abort());
    try { await p.goto(BASE + u, { waitUntil: 'domcontentloaded', timeout: 60000 }); } catch (e) { ok(false, `${u} ${l} ${w}: opens`, String(e).slice(0, 120)); await c.close(); return; }
    await p.waitForFunction(() => document.querySelector('#ekh .nx-tick .nx-now') && document.fonts.status === 'loaded', null, { timeout: 30000 }).catch(() => { });
    await p.waitForTimeout(3200);
    const m = p.evaluate(ms => new Promise(done => {
      const H = document.getElementById('ekh'), t = H.querySelector('.nx-tick'), tv = t.querySelector('.nx-tv'), E = [H.querySelector('.ek-brand'), H.querySelector('.ek-nav'), H.querySelector('.ek-tools'), ...H.querySelectorAll('.ek-tools>:not(.nx-tick):not([class^=br-]),.ek-tools>.nx-tick,.ek-lang>button,.ek-nav .ek-mt,.ek-nav .ek-ml')].filter(e => e && e.offsetParent);
      const name = e => e.className.split(' ').slice(0, 2).join('.') + (e.dataset.l || ''), base = E.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.width]; }), off = {}, cut = {}, seen = {}; let n = 0, live = 0; const t0 = performance.now();
      const step = () => { n++;
        E.forEach((e, i) => { const r = e.getBoundingClientRect(), d = Math.max(Math.abs(r.left - base[i][0]), Math.abs(r.width - base[i][1])); if (d > 0.01) off[name(e)] = Math.max(off[name(e)] || 0, +d.toFixed(2)); });
        const k = tv.querySelector('.nx-sym').textContent, B = t.getBoundingClientRect(); seen[k] = 1;
        for (const e of [...tv.children]) { const r = e.getBoundingClientRect(); if (r.width && (r.right > B.right - 4 || r.left < B.left || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')) cut[k + ' ' + tv.textContent] = 1; }
        /* a live price of a coin, longer and shorter by turns */
        if (n % 40 === 0) t.querySelectorAll('b[data-live]').forEach(b => { b.dataset.v = live++ % 2 ? '99.5' : '188888.4'; });
        if (performance.now() - t0 < ms) requestAnimationFrame(step); else done({ off, cut: Object.keys(cut), seen: Object.keys(seen), wide: document.documentElement.scrollWidth - innerWidth, end: Math.round(Math.max(E[0].getBoundingClientRect().right, H.querySelector('.ek-tools').getBoundingClientRect().right) - innerWidth), start: Math.round(H.querySelector('.ek-tools').getBoundingClientRect().left), n: E.length });
      }; step(); }), how === 'error' ? 4000 : how ? 11500 : 11500);
    await p.waitForTimeout(400); go(); const r = await m, tag = `${u} ${l} ${w}${how ? ' ' + how : ''}`;
    ok(!Object.keys(r.off).length, `${tag}: nothing in the header moves (${r.n} parts, ${r.seen.length} markets)`, r.off);
    ok(!r.cut.length, `${tag}: every name and price has room`, r.cut); ok(r.end <= 0 && r.start >= 0, `${tag}: the header stays on the screen`, [r.start, r.end]);
    ok(how === 'error' ? r.seen.length >= 1 : r.seen.length >= 14, `${tag}: a whole round was seen`, r.seen);
    if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, tag.replace(/\W+/g, '_') + '.png'), clip: { x: 0, y: 0, width: w, height: 84 } });
    await c.close();
  };
  const K = +process.env.AT_ONCE || 5; await Promise.all(Array.from({ length: K }, async () => { while (runs.length) await one(runs.shift()); }));
  await br.close();
}
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
