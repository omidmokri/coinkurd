// Author: Omid Dabbaghchi Mokri
/* A reader of English (or Kurdish) opens a page that has no address of its own in his language: it stands in it from the first paint.
     BASE=http://127.0.0.1:8080 PW=/path/to/node_modules/playwright CHROME=/usr/bin/google-chrome node tests/test_early_lang.mjs [paths,]
   BASE is a built copy of the site. The rule itself: tests/test_early_lang.py */
import { createRequire } from 'node:module';
const BASE = process.env.BASE || ''; let bad = 0, chromium = null; const ok = (c, n, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c || x === undefined ? '' : '  -> ' + JSON.stringify(x))); if (!c) bad++; };
try { ({ chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright')); } catch (e) { }
if (!BASE || !chromium) { console.log('skip  BASE or PW is not set'); process.exit(0); }
const br = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
for (const u of (process.argv[2] || '/calendar/,/tools/,/learn/,/dashboard/,/glossary/,/charts/mvrv/,/heatmap/,/dna/btc/,/me/,/dex/,/trade-bot/guide/').split(',')) for (const l of ['en', 'ckb', 'fa']) {
  const p = await (await br.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' })).newPage(), err = []; p.on('pageerror', e => err.push(String(e).slice(0, 120)));
  await p.addInitScript(l => { localStorage.setItem('ck_lang', l); window.__cls = 0; window.__lg = 0; new PerformanceObserver(x => { for (const e of x.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    /* the language of the page at its first frame, and whether the class was ever there */
    requestAnimationFrame(function f() { const h = document.documentElement; if (!h || !document.body) return requestAnimationFrame(f); window.__first = window.__first || h.lang + ' ' + h.dir; if (h.classList.contains('ek-lg')) window.__lg = 1; }); }, l);
  await p.goto(BASE + u, { waitUntil: 'load' }); await p.waitForTimeout(2200);
  const r = await p.evaluate(() => ({ first: window.__first, last: document.documentElement.lang + ' ' + document.documentElement.dir, cls: +window.__cls.toFixed(3), left: document.documentElement.classList.contains('ek-lg'), was: window.__lg,
    wrong: [...document.querySelectorAll('main [data-lang],main [data-rl]')].filter(e => e.offsetHeight && (e.dataset.rl || e.dataset.lang) !== document.documentElement.lang).length })), want = l + (l === 'en' ? ' ltr' : ' rtl');
  ok(r.first === want && r.last === want, `${u} ${l}: in its language from the first frame to the last`, r); ok(r.cls < .1, `   and nothing is thrown about (${r.cls})`); ok(!r.left && !r.wrong, '   every word in sight, no copy of another language', r);
  if (l === 'fa') ok(!r.was, '   a Persian reader waits for nothing'); ok(!err.length, '   no script error', err); await p.close();
}
await br.close(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
