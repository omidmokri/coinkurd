/* Author: Omid Dabbaghchi Mokri
   /market/ → Tools → ratio and spread (assets/pro/ratio.js): typed formulas, the pickers, the preview's figures counted again here, saved
   symbols of both kinds, markets whose candles open at different hours, the symbol search and the watchlist price. Run: ONLY=ratio */
const FX0 = Date.UTC(2019, 0, 2) / 1000, D = 86400, H = 3600;
const fxP = (L, p, t) => ({ EURUSD: 1.1, XAUUSD: 2600, XAGUSD: 30 })[p] * (1 + 0.06 * Math.sin(t / D / 90 + p.length + p.charCodeAt(1)) + 0.01 * Math.sin(t / D / 5) + 0.003 * Math.sin(t / D * 5));
/* the site's store of forex candles, as data/fxo keeps it: days carry the date of the forex day at 00:00 UTC, hours run Sunday 22:00 to Friday 22:00 UTC */
const fxBars = (L, p, s, a, b) => { const o = []; for (let t = Math.ceil(a / s) * s; t <= b; t += s) { const wd = new Date(t * 1000).getUTCDay(), hr = Math.floor(t % D / H); if (s === D ? wd === 0 || wd === 6 : wd === 6 || (wd === 0 && hr < 22) || (wd === 5 && hr >= 22)) continue; const x = fxP(L, p, t), c = fxP(L, p, t + s); o.push([t, x, Math.max(x, c) * 1.0005, Math.min(x, c) * 0.9995, c, 5]); } return o; };
async function fxStore(page, L) {
  const now = Math.floor(Date.now() / 1000), lh = fxBars(L, 'EURUSD', H, now - 6 * D, now - 7200).pop()[0], ld = fxBars(L, 'EURUSD', D, now - 6 * D, now - D).pop()[0];
  await page.route(/\/data\/fxo\//, r => {
    const u = new URL(r.request().url()), m = /fxo\/([A-Z]+)\/(1h|1d)\/(\d{4})(?:-(\d\d))?\.json/.exec(u.pathname), J = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (/index\.json/.test(u.pathname)) { const s = {}; ['EURUSD', 'XAUUSD', 'XAGUSD'].forEach(p => { s[p] = { '1h': [FX0, lh, 1], '1d': [FX0, ld, 1] }; }); return J({ v: 3, t: 'x', s }); }
    if (!m || !['EURUSD', 'XAUUSD', 'XAGUSD'].includes(m[1])) return r.fulfill({ status: 404, body: '{}' });
    const y = +m[3], a = m[4] ? Date.UTC(y, +m[4] - 1, 1) / 1000 : Date.UTC(y, 0, 1) / 1000, b = (m[4] ? Date.UTC(y, +m[4], 1) : Date.UTC(y + 1, 0, 1)) / 1000 - 1;
    return J(fxBars(L, m[1], m[2] === '1h' ? H : D, Math.max(a, FX0), Math.min(b, m[2] === '1h' ? lh : ld)));
  });
}
/* tgju, in rials: days at 00:00 UTC, hours on Tehran's half hour */
const irP = (g, t) => (/usd|price_dollar/.test(g) ? 900000 : 90000000) * (1 + 0.2 * Math.sin(t / D / 200) + 0.01 * Math.sin(t / D * 3));
const TGJU = [/tgju\.org/, u => {
  if (/history/.test(u.pathname)) {
    const g = u.searchParams.get('symbol'), r = u.searchParams.get('resolution'), now = Date.now() / 1000, s = /^\d+$/.test(r) ? +r * 60 : D, n = s === D ? 1500 : 1200, off = s < D && s >= 1800 ? 1800 : 0, o = { s: 'ok', t: [], o: [], h: [], l: [], c: [] };
    for (let t = Math.floor((now - off) / s) * s + off - (n - 1) * s; t <= now; t += s) { const a = irP(g, t), c = irP(g, t + s); o.t.push(t); o.o.push(a); o.h.push(Math.max(a, c)); o.l.push(Math.min(a, c)); o.c.push(c); } return o;
  }
  return 404;
}];
/* Binance as it is where the shared harness simplifies: a start before a coin's first day answers from that day, weeks open on Monday, months on the first */
const binance = L => u => {
  const q = u.searchParams, iv = q.get('interval'), st = +q.get('startTime') || 0; if (!/klines$/.test(u.pathname)) return L.HOSTS.binance[1](u);
  if (st && st < L.LIST0 * 1000) q.set('startTime', String(L.LIST0 * 1000)); if (q.get('endTime') && +q.get('endTime') < L.LIST0 * 1000) return [];
  if (iv !== '1w' && iv !== '1M') return L.klines(u);
  const c = q.get('symbol').replace(/USDT$/, ''), key = t => { const x = new Date(t * 1000); return iv === '1M' ? Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1) / 1000 : t - ((t - 345600) % 604800 + 604800) % 604800; }, o = [];
  L.bars(c, D, st / 1000 || 0, Date.now() / 1000).forEach(b => { const k = key(b.t), z = o[o.length - 1]; if (z && z[0] === k * 1000) { z[2] = Math.max(z[2], b.h); z[3] = Math.min(z[3], b.l); z[4] = b.c; } else o.push([k * 1000, b.o, b.h, b.l, b.c, b.v, 0, 0, 1, b.v / 2]); }); return o.slice(-(+q.get('limit') || 500));
};
const near = (a, b, e) => Math.abs(a - b) <= Math.abs(b) * (e || 1e-9) + 1e-12;

module.exports = async (S, L) => {
  const ls = { ek_pro_ratio: JSON.stringify({ l: ['SP_BTC__ETH', 'RT_BAD', 'EX_ETH-x-k2-m-SOL'] }) };
  {
    const { page, ctx } = await S.open({ lang: 'fa', ls, more: { tgju: TGJU }, hosts: { binance: binance(L) } }); await fxStore(page, L);
    await S.tool(page, 7); await page.waitForSelector('.pm-rx'); await page.waitForFunction(() => /\d/.test((document.querySelector('.pm-rxh b') || {}).textContent || ''), null, { timeout: 15000 }); await page.waitForTimeout(300);
    await S.shot(page, 'ratio_fa');
    const val = () => page.evaluate(() => ({ v: document.querySelector('.pm-rx input[type=text]').value, m: document.querySelector('.pm-rxe').textContent, bad: document.querySelector('.pm-rxe').classList.contains('bad'), off: document.querySelector('.pm-rxg .pm-btn').disabled, a: document.querySelectorAll('.pm-rxb .pm-xkb b')[0].textContent, b: document.querySelectorAll('.pm-rxb .pm-xkb b')[1].textContent, chips: [...document.querySelectorAll('.pm-rxr')].map(r => [...r.querySelectorAll('.pm-chip')].map(b => b.textContent)) }));
    let v = await val(); L.ok('ratio: it opens on the chart’s market against another one', v.v === 'BTCUSDT/ETHUSDT' && !v.bad && !v.off, v);
    L.ok('ratio: the last ones used are offered, a broken one is left out, and only pairs this page has', v.chips.length === 2 && v.chips[0].length === 2 && v.chips[1].includes('ETH ÷ BTC') && v.chips[1].some(x => /طلا.*÷.*نقره/.test(x)), v.chips);
    /* what each typed formula becomes */
    const F = await page.evaluate(() => ['BTC/ETH', 'BTCUSDT/ETHUSDT', 'binance:btcusdt / binance:ethusdt', 'BTC-ETH', 'BTC−ETH', 'btc×۲-eth', '1/BTC', '(BTC+ETH)/2', 'BTC/(ETH/SOL)', 'BTC-(ETH-SOL)', '-BTC+2*ETH', 'BTC/USDT', 'BTCUSDT.P/BTC', 'XAUUSD/XAGUSD', 'gold/silver', 'EUR/USD*2', 'BTC.D/TOTAL', 'BTC/1,000', 'BTC/BTC', 'BTC/', '(BTC/ETH', 'BTC ETH', 'NOTACOIN/BTC', '', '2*3', 'BTC+ETH+SOL+XRP+ADA+BNB+DOGE'].map(s => { try { return PRO.exprSym(s); } catch (e) { return '!' + e.k; } }));
    const want = ['RT_BTC__ETH', 'RT_BTC__ETH', 'RT_BTC__ETH', 'SP_BTC__ETH', 'SP_BTC__ETH', 'EX_BTC-x-k2-m-ETH', 'EX_k1-d-BTC', 'EX_o-BTC-p-ETH-c-d-k2', 'EX_BTC-d-o-ETH-d-SOL-c', 'EX_BTC-m-o-ETH-m-SOL-c', 'EX_n-BTC-p-k2-x-ETH', 'BTC', 'RT_BTC_PERP__BTC', 'RT_FX_XAUUSD__FX_XAGUSD', 'RT_FX_XAUUSD__FX_XAGUSD', 'EX_FX_EURUSD-x-k2', 'RT_GM_BTCD__GM_TOTAL', 'EX_BTC-d-k1000', 'EX_BTC-d-BTC', '!end', '!end', '!sym', '!sym', '!empty', '!one', '!many'];
    L.ok('ratio: typed formulas become the right chart, and a wrong one says what is wrong', JSON.stringify(F) === JSON.stringify(want), F.map((x, i) => x === want[i] ? '' : x + ' ≠ ' + want[i]).filter(Boolean));
    const back = await page.evaluate(l => l.filter(s => s[0] === 'E' && PRO.exprSym(PRO._ratio.write(s)) !== s), want); L.ok('ratio: a saved formula is written back as the same one', !back.length, back);
    /* typing, the list that opens, an error, Persian digits */
    const inp = page.locator('.pm-rx input[type=text]'); await inp.fill(''); await inp.pressSequentially('SO'); await page.waitForTimeout(150);
    L.ok('ratio: the list of markets opens while a name is typed', await page.evaluate(() => { const l = document.querySelector('.pm-rxi .pm-xkpl'); return !l.hidden && l.firstChild.textContent.includes('SOL'); }));
    await page.keyboard.press('Enter'); await page.keyboard.type('/'); await page.waitForTimeout(450); v = await val(); L.ok('ratio: an unfinished formula says so and cannot be opened', v.bad && v.off && v.v === 'SOLUSDT/', v);
    await S.shot(page, 'ratio_fa_err');
    await page.keyboard.press('Escape'); await page.waitForTimeout(100); if (!await page.locator('.pm-rx').count()) await S.tool(page, 7);
    await inp.fill('SOL/ETH*۲'); await page.waitForTimeout(500); v = await val(); L.ok('ratio: Persian digits count', !v.bad && /SOL ÷ ETH × 2/.test(v.m), v);
    /* the pickers, swap, 1/x */
    await page.locator('.pm-rxr .pm-chip', { hasText: 'SOL ÷ ETH' }).click(); await page.click('.pm-rxw'); v = await val(); L.ok('ratio: swap turns A ÷ B into B ÷ A', v.v === 'ETHUSDT/SOLUSDT' && /ETH/.test(v.a) && /SOL/.test(v.b), v);
    await page.locator('.pm-rxk .pm-chip', { hasText: '1/x' }).click(); v = await val(); L.ok('ratio: 1/x turns it over', v.v === 'SOLUSDT/ETHUSDT', v.v);
    { const cut = await page.evaluate(() => [...document.querySelectorAll('.pm-rxb .pm-xkb *')].filter(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflow !== 'visible' && getComputedStyle(x).display !== 'inline').map(x => x.textContent)); L.ok('both names in the pickers are whole', !cut.length, cut); }
    await page.locator('.pm-rxb .pm-xkb').nth(1).click(); await page.waitForTimeout(400); await page.keyboard.type('XRP'); await page.waitForTimeout(150); await page.keyboard.press('Enter'); v = await val(); L.ok('ratio: a market picked in the second box goes into the formula', v.v === 'SOLUSDT/XRPUSDT', v.v);
    /* the preview's figures, counted again from the market of the test */
    await page.locator('.pm-rxr .pm-chip', { hasText: /^ETH ÷ BTC$/ }).click(); await page.waitForFunction(() => document.querySelectorAll('.pm-rxp .pm-xc').length === 4, null, { timeout: 9000 }); await page.waitForTimeout(900);
    const now = Math.floor(Date.now() / 1000), d0 = Math.floor(now / D) * D, cl = [], ra = [], rb = []; for (let i = 89; i >= 0; i--) { const t = d0 - i * D, e = i ? t + D : now; cl.push(L.px('ETH', e) / L.px('BTC', e)); } for (let i = 90; i >= 1; i--) { const f = c => Math.log(L.px(c, i === 1 ? now : d0 - (i - 2) * D) / L.px(c, d0 - (i - 1) * D)); ra.push(f('ETH')); rb.push(f('BTC')); }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length, sd = a => Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)), cor = mean(ra.map((x, i) => (x - mean(ra)) * (rb[i] - mean(rb)))) * ra.length / (ra.length - 1) / sd(ra) / sd(rb);
    const c = await page.evaluate(() => [...document.querySelectorAll('.pm-rxp .pm-xc bdi.pm-xkb1')].map(x => parseFloat(x.textContent)).concat(parseFloat(document.querySelector('.pm-rxh b').textContent)));
    const z = (cl[89] - mean(cl)) / sd(cl), pc = cl.filter(x => x <= cl[89]).length / 90 * 100;
    L.ok('ratio: average, distance, place and correlation are right', near(c[0], mean(cl), 1e-3) && Math.abs(c[1] - z) < 0.03 && Math.abs(c[2] - pc) < 1.6 && Math.abs(c[3] - cor) < 0.02 && near(c[4], cl[89], 1e-3), [c, [mean(cl), z, pc, cor, cl[89]]]);
    await page.hover('.pm-rxv canvas', { position: { x: 300, y: 60 } }); await S.shot(page, 'ratio_fa_live');
    /* opened, remembered, and the chart's candle is the quotient of the two */
    await page.click('.pm-rxg .pm-btn'); await page.waitForFunction(() => PRO.app.active().cfg.sym === 'RT_ETH__BTC' && PRO.app.active().bars.length > 300, null, { timeout: 9000 });
    const bar = await page.evaluate(() => { const b = PRO.app.active().bars; return b[b.length - 5]; }), e = L.bar('ETH', bar.t, D), b = L.bar('BTC', bar.t, D), q = ['o', 'h', 'l', 'c'].map(k => e[k] / b[k]);
    L.ok('ratio: the chart’s candle is the quotient of the two markets’ candles', near(bar.o, q[0], 1e-6) && near(bar.c, q[3], 1e-6) && near(bar.h, Math.max(...q), 1e-6) && near(bar.l, Math.min(...q), 1e-6), [bar, q]);
    L.ok('ratio: what was opened comes first in «last used»', (await page.evaluate(() => JSON.parse(localStorage.getItem('ek_pro_ratio')).l[0])) === 'RT_ETH__BTC');
    /* markets that open their candles at other hours */
    const T = await page.evaluate(async () => {
      const out = {}; for (const [s, tf] of [['RT_BTC__FX_XAUUSD', '1d'], ['RT_BTC__FX_XAUUSD', '4h'], ['RT_BTC__FX_XAUUSD', '1w'], ['RT_BTC__IR_USD', '4h'], ['RT_BTC__IR_USD', '1w'], ['RT_IR_USD__FX_EURUSD', '1d'], ['EX_k1-d-BTC', '1h'], ['SP_BTC__ETH', '1M']]) {
        out[s + ' ' + tf] = await new Promise(ok => { let h, n = 0; const end = F => { clearTimeout(t); h.off(); ok({ n: F.bars.length, st: F.state, last: F.bars.slice(-3), step: F.bars.length > 3 ? [...new Set(F.bars.slice(-40).map((b, i, a) => i ? b.t - a[i - 1].t : 0).slice(1))].sort((a, b) => a - b) : [], mod: F.bars.length ? F.bars[F.bars.length - 1].t % 14400 : null }); }, t = setTimeout(() => end(h.feed), 7000); h = PRO.feed(s, tf, (w, F) => { if (F.bars.length > (tf === '1M' ? 40 : 90)) setTimeout(() => { if (!n++) end(F); }, 500); }); });
      } return out;
    });
    L.ok('ratio: bitcoin in gold has candles on 4 hours, days and weeks', T['RT_BTC__FX_XAUUSD 4h'].n > 90 && T['RT_BTC__FX_XAUUSD 1d'].n > 90 && T['RT_BTC__FX_XAUUSD 1w'].n > 90 && T['SP_BTC__ETH 1M'].n > 40 && T['RT_BTC__FX_XAUUSD 4h'].mod === 0, Object.keys(T).map(k => k + ': ' + T[k].n));
    L.ok('ratio: a coin against Iran’s dollar has them too, though Tehran’s hours are half an hour off', T['RT_BTC__IR_USD 4h'].n > 60 && T['RT_BTC__IR_USD 1w'].n > 60 && T['RT_IR_USD__FX_EURUSD 1d'].n > 60, Object.keys(T).map(k => k + ': ' + T[k].n));
    const g = T['RT_BTC__FX_XAUUSD 4h'].last[0]; let o4 = null, c4 = null; for (let i = 0; i < 4; i++) { const f = fxBars(L, 'XAUUSD', H, g.t + i * H, g.t + i * H)[0]; if (!f) continue; const k = L.bar('BTC', g.t + i * H, H); if (o4 == null) o4 = k.o / f[1]; c4 = k.c / f[4]; }
    L.ok('ratio: such a 4-hour candle is made of the hours both have', near(g.o, o4, 1e-6) && near(g.c, c4, 1e-6), [g, o4, c4]);
    /* history for a replay, the first candle, and prices in lists */
    const R = await page.evaluate(async () => { const now = Date.now(), a = await PRO.history('RT_BTC__FX_EURUSD', '1d', now - 400 * 864e5, now - 300 * 864e5), f = await PRO.firstBars('RT_ETH__BTC', '1d'); PRO.tickers.watch(['BTC', 'RT_ETH__BTC', 'EX_ETH-x-k2-m-SOL']); await new Promise(r => setTimeout(r, 1800)); return { a: a.length, f: f[0].t, t: PRO.tickers.d.RT_ETH__BTC, e: PRO.tickers.d['EX_ETH-x-k2-m-SOL'] }; });
    L.ok('ratio: older candles are found for a replay, also with a currency pair', R.a > 60 && R.a < 80, R.a); L.ok('ratio: the first candle is the first both have', R.f === L.LIST0, R.f);
    const n1 = Date.now() / 1000; L.ok('ratio: a ratio in the watchlist has a price', R.t && near(R.t.c, L.px('ETH', n1) / L.px('BTC', n1), 2e-3) && R.e && near(R.e.c, 2 * L.px('ETH', n1) - L.px('SOL', n1), 2e-3), [R.t, R.e]);
    /* very small numbers keep their digits */
    L.ok('ratio: a tiny ratio is not rounded to zero', await page.evaluate(() => PRO.precFor('RT_PEPE__BTC', 8.4e-11)) >= 13);
    /* the symbol search answers a formula */
    await page.evaluate(() => PRO.app.symbolSearch('')); await page.waitForTimeout(500); await page.locator('.pm-ss input').fill('SOLUSDT/BTCUSDT'); await page.waitForTimeout(300);
    const s1 = await page.evaluate(() => { const r = document.querySelector('.pm-ssl [data-s]'); return r ? [r.getAttribute('data-s'), r.textContent] : null; }); L.ok('ratio: the symbol search offers a typed formula first', s1 && s1[0] === 'RT_SOL__BTC', s1); await S.shot(page, 'ratio_search');
    await page.keyboard.press('Enter'); await page.waitForTimeout(500); L.ok('ratio: Enter opens it', await page.evaluate(() => PRO.app.active().cfg.sym) === 'RT_SOL__BTC');
    await page.evaluate(() => PRO.app.applySym('EX_ETH-x-k2-m-SOL')); await page.waitForTimeout(900); await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.active() && PRO.app.active().bars.length > 100, null, { timeout: 15000 });
    L.ok('ratio: a formula’s chart is still there after a reload', await page.evaluate(() => PRO.app.active().cfg.sym) === 'EX_ETH-x-k2-m-SOL'); await page.waitForTimeout(400);
    const top = await page.evaluate(() => { const o = [document.getElementById('pm-sym').textContent]; for (const s of ['RT_FX_XAUUSD__FX_XAGUSD', 'EX_k1-d-BTC']) { const I = PRO.inst(s); o.push(I.base + I.unit); } return o.map(x => x.replace(/\u200E/g, '').trim()); }); L.ok('ratio: the top bar writes the whole formula', JSON.stringify(top) === JSON.stringify(['ETH × 2 − SOL', 'XAUUSD ÷ XAGUSD', '1 ÷ BTC']), top); await S.shot(page, 'ratio_chart'); await ctx.close();
  }
  for (const [lang, w] of [['fa', 390], ['ckb', 1366], ['ckb', 390], ['ar', 390], ['en', 1366], ['en', 390]]) {
    const { page, ctx } = await S.open({ lang, w, more: { tgju: TGJU } }); await fxStore(page, L); await page.evaluate(() => PRO.xtools.ratio()); await page.waitForTimeout(1500);
    if (lang === 'en' && w > 999) { await page.evaluate(() => { document.getElementById('pro').classList.add('pm-light'); }); await page.locator('.pm-rxr .pm-chip', { hasText: /BTC ÷ .?Gold/ }).click(); await page.waitForTimeout(1500); }
    if (w < 600) await page.evaluate(() => { document.querySelector('.pm-mbody').scrollTop = 0; }); await S.shot(page, `ratio_${lang}_${w}`); const s = await S.sane(page); L.ok(`[${lang} ${w}] ratio: words, width and buttons are in order`, !s.missing && !s.keys.length && !s.out && !s.cut.length, s);
    if (w < 600) { await page.evaluate(() => { document.querySelector('.pm-mbody').scrollTop = 9999; }); await page.waitForTimeout(200); await S.shot(page, `ratio_${lang}_${w}b`); }
    await ctx.close();
  }
};
module.exports.fxStore = fxStore; module.exports.fxBars = fxBars; module.exports.fxP = fxP; module.exports.TGJU = TGJU; module.exports.binance = binance;
