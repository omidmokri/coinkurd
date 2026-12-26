/* Pictures, words and numbers of the site's own tools on the live site, for posts. Publishes nothing. Author: Omid Dabbaghchi Mokri
   Usage: PW=…/playwright node social/lab.mjs OUT PART */
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright'); const [,, OUT, PART] = process.argv; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const save = (n, o) => fs.writeFileSync(path.join(OUT, n), typeof o === 'string' ? o : JSON.stringify(o));
const get = async u => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } await new Promise(r => setTimeout(r, 1500)); } console.log('no', u); return null; };
async function chart({ coin, tf, modes, id, cam }) {
  const ctx = await b.newContext({ viewport: { width: 1080, height: 1350 }, timezoneId: 'UTC', serviceWorkers: 'block', recordHar: { path: path.join(OUT, id + '.har'), content: 'embed', urlFilter: /binance|okx|bybit|sslip|coingecko/ } });
  const p = await ctx.newPage(); p.setDefaultTimeout(60000); const err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('ek_lifeg', '0'); } catch (e) { } });
  try {
    await p.goto(`https://entekhab.net/market/?lang=fa&r=${tf}#s=${coin}&tf=${tf}`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells()[0] && PRO.app.cells()[0].bars.length > 200);
    await p.evaluate(tf => { const c = PRO.app.cells()[0]; if (c.cfg.tf !== tf) c.setTF(tf); PRO.app.paintTop(); }, tf); await p.waitForTimeout(2500);
    await p.evaluate(() => PRO.m3d && PRO.m3d.open ? PRO.m3d.open(PRO.app.cells()[0]) : document.querySelector('#pm-3d').click());
    await p.waitForFunction(() => PRO.m3d && PRO.m3d.state() && !PRO.m3d.state().loading && PRO.m3d.state().cols > 5, null, { timeout: 90000 }); await p.waitForTimeout(3500);
    for (const m of modes) {
      const st = m.startsWith('style:') ? m.slice(6) : null;
      await p.evaluate(([m, st]) => { const q = st ? `.m3d-sub [data-k="${st}"],[data-k="${st}"]` : `[data-k="${m}"]`; const e = [...document.querySelectorAll(q)].find(x => x.closest('.m3d')) || document.querySelector(q); if (e && !e.classList.contains('on')) e.click(); return !!e; }, [m, st]);
      await p.waitForTimeout(3000); await p.waitForFunction(() => { const s = PRO.m3d.state(); return s && !s.loading && !s.moving; }, null, { timeout: 90000 }).catch(() => 0); await p.waitForTimeout(m === 'walls' ? 12000 : 2500);
      const tag = [id, m.replace(':', '-')].join('_');
      save(tag + '.json', await p.evaluate(() => ({ s: PRO.m3d.state(), p: PRO.m3p && PRO.m3p.state(), m: PRO.m3m && PRO.m3m.state && PRO.m3m.state(), v: PRO.m3v && PRO.m3v.state && PRO.m3v.state(), cards: [...document.querySelectorAll('.m3d-card')].filter(e => !e.hidden).map(e => e.innerText), labs: [...document.querySelectorAll('.m3d-labs > *')].filter(e => e.style.display !== 'none').map(e => e.className + '|' + e.innerText) })));
      await p.screenshot({ path: path.join(OUT, tag + '.jpg'), type: 'jpeg', quality: 82 }); console.log(tag, 'ok');
    }
  } catch (e) { console.log(id, 'FAIL', String(e.message || e).slice(0, 300)); await p.screenshot({ path: path.join(OUT, id + '_fail.jpg'), type: 'jpeg', quality: 70 }).catch(() => 0); }
  console.log(id, 'errors', JSON.stringify(err.slice(0, 3))); await ctx.close();
}
async function pages(list) { for (const [id, u, w = 1080, h = 1350, wait = 6000] of list) { const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 600 ? 2.5 : 1, timezoneId: 'UTC', serviceWorkers: 'block', locale: 'fa' }), p = await ctx.newPage(); try { await p.goto('https://entekhab.net' + u, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(wait); await p.screenshot({ path: path.join(OUT, id + '.jpg'), type: 'jpeg', quality: 80 }); await p.screenshot({ path: path.join(OUT, id + '_full.jpg'), type: 'jpeg', quality: 60, fullPage: true }); console.log(id, 'ok'); } catch (e) { console.log(id, 'FAIL', String(e.message).slice(0, 200)); } await ctx.close(); } }
if (PART === 'a') {
  const K = {}, B = 'https://data-api.binance.vision/api/v3/klines?symbol='; for (const c of ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'DOGE', 'ADA', 'TRX', 'LINK', 'AVAX', 'LTC', 'TON', 'SUI', 'NEAR', 'HYPE', 'ZEC', 'PAXG']) { K[c] = {}; for (const t of ['1d', '4h', '1h']) K[c][t] = (await get(`${B}${c}USDT&interval=${t}&limit=1000`) || []).map(q => [q[0] / 1000, +q[1], +q[2], +q[3], +q[4], +q[7], +q[10], q[8]]); }
  K.BTC['5m'] = (await get(B + 'BTCUSDT&interval=5m&limit=1000') || []).map(q => [q[0] / 1000, +q[1], +q[2], +q[3], +q[4], +q[7], +q[10], q[8]]); K.at = Date.now(); save('klines.json', K);
  for (const s of ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']) { save('walls_' + s + '.json', await get('https://walls.77-216-236-152.sslip.io/walls?s=' + s) || {}); save('liqs_' + s + '.json', await get('https://walls.77-216-236-152.sslip.io/liqs?s=' + s) || {}); }
  await chart({ id: 'btc4h', coin: 'BTC', tf: '4h', modes: ['level', 'days', 'floors', 'style:weave', 'style:life'] });
} else if (PART === 'b') { await chart({ id: 'btc1h', coin: 'BTC', tf: '1h', modes: ['walls', 'style:candles', 'style:weave', 'style:life'] }); await chart({ id: 'eth4h', coin: 'ETH', tf: '4h', modes: ['level', 'days', 'style:weave'] }); }
else if (PART === 'c') { await chart({ id: 'btc1d', coin: 'BTC', tf: '1d', modes: ['level', 'floors', 'style:weave', 'style:life', 'many'] }); await chart({ id: 'sol4h', coin: 'SOL', tf: '4h', modes: ['level', 'walls', 'days'] }); }
else await pages([['heatmap', '/heatmap/'], ['bubbles', '/bubbles/'], ['moneyflow', '/money-flow/'], ['world', '/world/', 1080, 1350, 9000], ['liquidity', '/liquidity/'], ['liqmap', '/charts/liquidation-heatmap/', 1080, 1350, 9000], ['unlocks', '/unlocks/'], ['etf', '/etf/'], ['dna', '/dna/'], ['safety', '/safety/'], ['time', '/time/'], ['dex', '/dex/'], ['odm', '/market/?lang=fa#s=BTC&tf=4h', 1080, 1350, 9000], ['terminal', '/terminal/'], ['tools', '/tools/'], ['lab', '/lab/'], ['station', '/station/', 1080, 1350, 9000]]);
await b.close(); console.log(PART, 'END');
