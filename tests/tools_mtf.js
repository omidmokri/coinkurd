/* Author: Omid Dabbaghchi Mokri
   The timeframe matrix (Tools ▸ Timeframe matrix): its figures against a second calculation written here from the same market,
   the whole table inside the window, clicks that move the chart, the watchlist matrix, sources that fail, and what is remembered. */
module.exports = async (S, L) => {
  const ok = L.ok, avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const closed = (c, s, now, n = 1000) => L.bars(c, s, 0, now, n + 1).filter(b => b.t + s <= now).slice(-n);
  const emaL = (v, n) => { let e = avg(v.slice(0, n)); for (let i = n; i < v.length; i++) e += (v[i] - e) * 2 / (n + 1); return e; };
  const rsiAll = (c, n = 14) => { const o = []; let g = 0, l = 0; for (let i = 1; i < c.length; i++) { const u = Math.max(0, c[i] - c[i - 1]), d = Math.max(0, c[i - 1] - c[i]); if (i <= n) { g += u / n; l += d / n; } else { g += (u - g) / n; l += (d - l) / n; } o[i] = i < n ? null : 100 - 100 / (1 + g / l); } return o; };
  const open = (page, sym) => page.evaluate(s => PRO.mtf(s), sym);
  const full = page => page.waitForFunction(() => document.querySelectorAll('.pm-tmx tbody tr').length && !document.querySelector('.pm-tmx tbody td.pm-enote'), null, { timeout: 15000 });
  const txt = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].map(x => x.textContent), sel);

  { /* the figures, on BTC 4h and 1d */
    const { page, ctx } = await S.open({ lang: 'fa' });
    await S.tool(page, 'ماتریس تایم‌فریم'); await full(page); const now = Date.now() / 1000;
    const got = await page.evaluate(() => { const o = {}; ['1h', '4h', '1d'].forEach(tf => { const e = PRO._mtf.cache['BTC|' + tf]; o[tf] = Object.assign({ n: e.B.length, last: e.B[e.B.length - 1].t }, JSON.parse(JSON.stringify(e.r))); }); return o; });
    for (const [tf, s] of [['1h', 3600], ['4h', 14400], ['1d', 86400]]) {
      const B = closed('BTC', s, now), c = B.map(b => b.c), n = c.length - 1, r = got[tf], near = (a, b, t = 2e-4) => Math.abs(a - b) <= t * Math.max(1, Math.abs(b));
      ok(`${tf}: a thousand closed candles, the last one the last that has closed`, r.n >= 999 && r.last === B[n].t, [r.n, r.last, B[n].t]);
      const R = rsiAll(c); ok(`${tf}: RSI, EMA 20, 50 and 200 = a second calculation`, near(r.rsi, R[n]) && near(r.e20, emaL(c, 20)) && near(r.e50, emaL(c, 50)) && near(r.e200, emaL(c, 200)), [r.rsi, R[n], r.e200, emaL(c, 200)]);
      const V = {}; r.rate.ma.concat(r.rate.os).forEach(x => { V[x.k] = x; }); const p = c[n];
      let good = r.rate.ma.length === 15 && r.rate.os.length === 11; const bad = [];
      for (const k of [10, 20, 30, 50, 100, 200]) for (const [nm, v] of [['EMA', emaL(c, k)], ['SMA', avg(c.slice(-k))]]) { const x = V[`${nm} (${k})`]; if (!near(x.v, v) || x.a !== Math.sign(p - v)) bad.push(nm + k); }
      const HH = m => Math.max(...B.slice(-m).map(b => b.h)), LL = m => Math.min(...B.slice(-m).map(b => b.l)), wr = -100 * (HH(14) - p) / (HH(14) - LL(14)); if (!near(V['Williams %R (14)'].v, wr)) bad.push('W%R');
      const m0 = p - c[n - 10], m1 = c[n - 1] - c[n - 11]; if (V['Momentum (10)'].a !== Math.sign(m0 - m1)) bad.push('Mom');
      const hl = B.map(b => (b.h + b.l) / 2), ao = avg(hl.slice(-5)) - avg(hl.slice(-34)); if (!near(V['Awesome Oscillator'].v, ao, 1e-3)) bad.push('AO');
      const tp = B.slice(-20).map(b => (b.h + b.l + b.c) / 3), cci = (tp[19] - avg(tp)) / (0.015 * avg(tp.map(x => Math.abs(x - avg(tp))))); if (!near(V['CCI (20)'].v, cci, 1e-3)) bad.push('CCI');
      const vb = B.slice(-20), vw = vb.reduce((a, b) => a + b.c * b.v, 0) / vb.reduce((a, b) => a + b.v, 0); if (!near(V['VWMA (20)'].v, vw)) bad.push('VWMA');
      const bp = m => { let a = 0, b = 0; for (let i = n - m + 1; i <= n; i++) { a += c[i] - Math.min(B[i].l, c[i - 1]); b += Math.max(B[i].h, c[i - 1]) - Math.min(B[i].l, c[i - 1]); } return a / b; }; if (!near(V['Ultimate Oscillator (7, 14, 28)'].v, 100 * (4 * bp(7) + 2 * bp(14) + bp(28)) / 7, 1e-3)) bad.push('UO');
      const sr = i => { const w = R.slice(i - 13, i + 1), a = Math.min(...w), b = Math.max(...w); return 100 * (R[i] - a) / (b - a); }; if (!near(V['Stochastic RSI Fast (3, 3, 14, 14)'].v, avg([n, n - 1, n - 2].map(sr)), 5e-3)) bad.push('StochRSI');
      ok(`${tf}: 15 averages and 11 oscillators, the values and votes of 19 of them worked out again`, good && !bad.length, bad);
      const ma = avg(r.rate.ma.map(x => x.a)), os = avg(r.rate.os.map(x => x.a)), rt = (ma + os) / 2, w = rt > 0.5 ? 'خرید قوی' : rt > 0.1 ? 'خرید' : rt >= -0.1 ? 'خنثی' : rt >= -0.5 ? 'فروش' : 'فروش قوی';
      const shown = (await txt(page, `.pm-tmx tr[data-tf="${tf}"] td:nth-child(2)`))[0]; ok(`${tf}: the rating on screen is the mean of the two halves`, shown === w, [shown, w, rt]);
    }
    /* the look: nothing cut, Persian digits in the sentence, the minus sign in front */
    const F = await page.evaluate(() => { const w = document.querySelector('.pm-tmxtw'); return { over: w.scrollWidth - w.clientWidth, sum: document.querySelector('.pm-tmx .pm-mtfs').textContent, th: [...document.querySelectorAll('.pm-mtft th')].length }; });
    ok('1366: all twelve columns fit, the last one too', F.over <= 1 && F.th === 12, F); ok('the sentence uses Persian digits only', !/[0-9]/.test(F.sum) && /۵/.test(F.sum), F.sum);
    await S.shot(page, 'mtf_fa');
    await page.hover('.pm-mtft tr[data-tf="4h"] td:nth-child(8)'); const tip = (await txt(page, '.pm-tmxtip'))[0]; ok('the RSI cell explains itself with its number and its limits', tip.includes(got['4h'].rsi.toFixed(1).replace(/\.0$/, '')) && /55/.test(tip) && /45/.test(tip), tip); await S.shot(page, 'mtf_tip');
    /* the votes of a row, then a changed threshold that reaches the table too, then back */
    await page.click('.pm-mtft tr[data-tf="4h"] td:nth-child(2) button'); const parts = await page.evaluate(() => [document.querySelector('.pm-tmxgh b').textContent, document.querySelectorAll('.pm-tmxp tbody tr').length]); ok('a press on a rating shows its 26 votes', /4h/.test(parts[0]) && parts[1] === 26, parts);
    await page.evaluate(() => document.querySelectorAll('.pm-tmx details').forEach(d => { d.open = true; })); await page.fill('[data-th=adx]', '۹۹'); await page.press('[data-th=adx]', 'Tab');
    const reg = await txt(page, '.pm-mtft tbody td:nth-child(12)'); ok('a threshold in Persian digits applies to every row at once (ADX 99: everything is a range)', reg.length === 5 && reg.every(x => /رنج/.test(x)), reg);
    ok('the texts follow the changed threshold', /99/.test((await txt(page, '.pm-tmx .pm-cw2'))[0]), (await txt(page, '.pm-tmx .pm-cw2'))[0]);
    await S.shot(page, 'mtf_regime'); await page.click('.pm-rgth .pm-btn'); ok('back to the standard thresholds', (await page.inputValue('[data-th=adx]')) === '20');
    /* a press on a row moves the chart */
    await page.click('.pm-mtft tr[data-tf="4h"] td:nth-child(6)'); await page.waitForTimeout(300); ok('a press on a row opens that timeframe on the chart', await page.evaluate(() => PRO.app.active().cfg.tf === '4h' && !document.querySelector('.pm-modal')));
    /* the watchlist: markets down, timeframes across */
    await open(page); await page.click('[data-v=list]'); await full(page); await page.waitForTimeout(400);
    const G = await page.evaluate(() => ({ rows: document.querySelectorAll('.pm-tmxl tbody tr').length, cells: [...document.querySelectorAll('.pm-tmxl .pm-sxrt')].length, eth: document.querySelectorAll('.pm-tmxl tbody tr')[1].children[4].textContent, v: PRO._mtf.cache['ETH|1d'].r.rate.rt }));
    ok('the watchlist matrix: seven markets by five timeframes, every cell filled', G.rows === 7 && G.cells === 35, G); await S.shot(page, 'mtf_list');
    await page.selectOption('.pm-tmxm', 'rsi'); await full(page); await page.click('.pm-tmxl th:nth-child(5) button'); await page.waitForTimeout(150);
    const col = (await txt(page, '.pm-tmxl tbody td:nth-child(5)')).map(Number), er = rsiAll(closed('ETH', 86400, Date.now() / 1000).map(b => b.c)).pop(); ok('RSI of every market, sorted from the highest', col.length === 7 && col.every((x, i) => !i || col[i - 1] >= x) && col.some(x => Math.abs(x - er) < 0.06), [col, er]);
    await page.reload(); await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length && PRO.app.cells()[0].bars.length > 100); await open(page); await full(page);
    ok('after a reload: the watchlist, RSI and the sorting are as they were left', await page.evaluate(() => document.querySelector('.pm-tmxm').value === 'rsi' && document.querySelector('[data-v=list]').classList.contains('on') && /↓/.test(document.querySelector('.pm-tmxl thead').textContent)));
    await page.click('.pm-tmxl tbody tr:nth-child(3) td:nth-child(4)'); await page.waitForTimeout(300); ok('a press on a cell opens that market and that timeframe', await page.evaluate(() => PRO.app.active().cfg.tf === '4h' && PRO.app.active().cfg.sym !== 'BTC'), await page.evaluate(() => PRO.app.active().cfg)); await ctx.close();
  }
  { /* a month closes on the first of the next month, not after 30 days */
    const { page, ctx } = await S.open({ lang: 'en' });
    ok('31 December is not a closed month', await page.evaluate(() => { const M = PRO.mtfCalc, t = Date.UTC(2026, 11, 1) / 1000, at = Date.UTC(2026, 11, 31, 12) / 1000; return M.closedOnly([{ t }], 2592000, at, false, 1).length === 0 && M.closedOnly([{ t }], 2592000, Date.UTC(2027, 0, 1) / 1000, false, 1).length === 1; }));
    /* the source goes away: every row says so, and a press reads it again */
    page.hosts.binance = 451; await open(page, 'SOL'); await full(page); let e = await txt(page, '.pm-tmxe .pm-enote'); ok('a source that refuses: said in every row, with «Try again»', e.length === 5 && /did not arrive/.test(e[0]) && await page.locator('.pm-tmxe button').count() === 5, e); await S.shot(page, 'mtf_451');
    delete page.hosts.binance; const cut = await page.locator('.pm-tmxe button').count(); await page.waitForTimeout(200); await page.click('.pm-tmxe button'); await page.waitForTimeout(1500); ok('«Try again» reads that row', await page.locator('.pm-tmxe').count() < cut, await page.locator('.pm-tmxe').count());
    await page.evaluate(() => PRO.app.closeModal());
    /* markets whose source is not Binance's candles */
    for (const s of ['FX_EURUSD', 'BTC_PERP', 'RT_BTC__ETH', 'IR_USD', 'FX_XAUUSD']) { await open(page, s); await full(page).catch(() => 0); const t = await page.evaluate(() => [...document.querySelectorAll('.pm-mtft tbody tr')].map(r => r.children[0].textContent + '|' + r.children[1].textContent).join(' ')); ok(`${s}: every row has a rating or says why not`, !/…/.test(t) && !/undefined|NaN/.test(t), t); await page.evaluate(() => PRO.app.closeModal()); }
    /* a market shut two days a week, with no volume, whose source stopped ten days ago */
    await page.evaluate(() => { const h0 = PRO.history; window._asked = []; PRO.history = (s, tf, a, b) => { if (s !== 'IR_USD') return h0(s, tf, a, b); const n = PRO.parseTF(tf).sec, o = []; window._asked.push([tf, Math.round((b - a) / 1000 / n)]); for (let t = Math.ceil(a / 1000 / n) * n; t < b / 1000 - 10 * 86400; t += n) if (new Date(t * 1000).getUTCDay() % 6 && t % 86400 < 36000) { const p = 100 + 10 * Math.sin(t / 9e5); o.push({ t, o: p, h: p + 1, l: p - 1, c: p + 0.3, v: 0 }); } return Promise.resolve(o); }; Object.keys(PRO._mtf.cache).forEach(k => delete PRO._mtf.cache[k]); });
    await open(page, 'IR_USD'); await full(page); const I = await page.evaluate(() => ({ asked: window._asked.filter(x => x[0] === '1h'), n: PRO._mtf.cache['IR_USD|1h'].B.length, vol: document.querySelector('[data-tf="1h"] td:nth-child(10)').textContent, tip: document.querySelector('[data-tf="1h"] td:nth-child(10)')._tip, date: document.querySelector('[data-tf="1h"] td small').textContent }));
    ok('a market with closed hours: a wider window is read, volume says it has none, the old last candle carries its date', I.asked.length === 2 && I.n > 900 && I.vol === '—' && /no traded volume/.test(I.tip) && /Dec/.test(I.date), I); await S.shot(page, 'mtf_ir'); await page.evaluate(() => PRO.app.closeModal());
    await page.focus('body'); await open(page, 'ETH'); await page.keyboard.press('Escape'); ok('Escape closes it', !(await page.locator('.pm-modal').count())); await ctx.close();
  }
  for (const lang of ['fa', 'ckb', 'ar', 'en']) for (const w of [1366, 390]) {
    const { page, ctx } = await S.open({ lang, w }); await open(page); await full(page); const a = await S.sane(page); await page.evaluate(() => document.querySelectorAll('.pm-tmx details').forEach(d => { d.open = true; })); const b = await S.sane(page);
    const o = await page.evaluate(() => { const m = document.querySelector('.pm-mbody'); return { side: m.scrollWidth - m.clientWidth, tab: document.querySelector('.pm-tmxtw').scrollWidth - document.querySelector('.pm-tmxtw').clientWidth }; });
    ok(`[${lang} ${w}] nothing cut, no raw word`, !a.out && !a.cut.length && !a.keys.length && !b.keys.length && !b.cut.length && o.side <= 1 && (w < 600 || o.tab <= 1), [a, b, o]);
    if (w < 600) { await page.tap('.pm-mtft tr[data-tf="1h"] td:nth-child(3)'); ok(`[${lang} phone] a tap explains the cell and leaves the chart alone`, await page.evaluate(() => { const t = document.querySelector('.pm-tmxtip'); return !t.hidden && t.textContent.length > 20 && !!document.querySelector('.pm-modal'); })); await S.shot(page, 'mtf_phone_' + lang); }
    else if (lang !== 'fa') { if (lang === 'ar') await page.evaluate(() => document.querySelector('#pro').classList.add('pm-light')); await S.shot(page, 'mtf_' + lang); } await ctx.close();
  }
};
