// Author: Omid Dabbaghchi Mokri. Is Cloudflare's own counter script still put into our pages, and does a page open without errors? node tests/audit/edge.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright-core'), B = process.env.BASE || 'https://entekhab.net';
const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--mute-audio'] });
for (const [u, w] of [['/', 1366], ['/', 390], ['/market/', 1366], ['/me/', 390], ['/encyclopedia/', 1366], ['/charts/mvrv/', 1366], ['/swap/', 1366], ['/chat/', 1366], ['/dex/', 390], ['/time/', 390], ['/en/', 1366], ['/krd/', 390]]) {
  const c = await br.newContext({ viewport: { width: w, height: 800 }, locale: 'fa-IR', timezoneId: 'Asia/Baghdad', serviceWorkers: 'block' }), p = await c.newPage(), err = [], cf = new Set(); let head = null;
  p.on('console', m => { if (m.type() === 'error') err.push(m.text().replace(/\s+/g, ' ').slice(0, 150)); }); p.on('pageerror', e => err.push('page: ' + String(e.message).slice(0, 150)));
  p.on('request', r => { if (/cloudflareinsights|\/cdn-cgi\/rum/.test(r.url())) cf.add(r.url().split('?')[0].slice(0, 90)); });
  p.on('response', async r => { if (!head && r.request().isNavigationRequest() && r.frame() === p.mainFrame() && r.status() === 200) head = r.headers(); });
  await p.goto(B + u, { waitUntil: 'load', timeout: 60000 }).catch(e => err.push('goto ' + String(e.message).slice(0, 80))); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => ({ beacon: [...document.scripts].filter(s => /cloudflareinsights/.test(s.src) || s.hasAttribute('data-cf-beacon')).length, title: document.title.slice(0, 40), wait: Math.round((performance.getEntriesByType('navigation')[0] || {}).responseStart - (performance.getEntriesByType('navigation')[0] || {}).requestStart), first: Math.round((performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0) }));
  console.log(u.padEnd(16), w, 'counter script:', r.beacon, cf.size ? 'asked: ' + [...cf].join(' ') : '', '| kept:', head && head['cf-cache-status'], 'age', head && head['age'], head && head['cache-control'], '| wait', r.wait, 'first paint', r.first, '|', r.title, err.length ? '\n      errors: ' + [...new Set(err)].slice(0, 5).join(' ¦ ') : ''); await c.close(); }
await br.close();
