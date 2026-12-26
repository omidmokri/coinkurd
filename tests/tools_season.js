/* Author: Omid Dabbaghchi Mokri
   /market/ → Tools → seasonality (assets/pro/season.js): the figures counted again here from the same market, the running month and year,
   month names in the reader's language, markets that had no table before (toman, coin against coin, forex, a ratio), the years' lines
   and their values under the pointer, hours, CSV, a source that does not answer. Run: ONLY=season node tests/pro_tools.js */
const R = require('./tools_ratio'), D = 86400, H = 3600, fs = require('fs');
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, near = (a, b, e) => Math.abs(a - b) <= (e || 0.051);
module.exports = async (S, L) => {
  const now = Math.floor(Date.now() / 1000), Y = new Date().getUTCFullYear(), M = new Date().getUTCMonth(), close = t => L.px('BTC', Math.min(t, now)), end = (y, m) => close(Date.UTC(y, m + 1, 1) / 1000);
  const ret = (y, m) => (end(y, m) / end(y, m - 1) - 1) * 100;
  const wait = (page, sel) => page.waitForSelector(sel, { timeout: 25000 });
  const pick = async (page, q) => { await page.click('.pm-seh .pm-xkb'); await page.waitForTimeout(250); await page.keyboard.type(q); await page.waitForTimeout(200); await page.keyboard.press('Enter'); };
  {
    const { page, ctx } = await S.open({ lang: 'fa', hosts: { binance: R.binance(L) }, more: { tgju: R.TGJU } }); await R.fxStore(page, L);
    await S.tool(page, 8); await wait(page, '.pm-se canvas'); await page.waitForTimeout(400);
    /* the years' lines */
    const li = await page.evaluate(() => [...document.querySelectorAll('.pm-xki')].map(b => [b.textContent, b.classList.contains('off')]));
    const y25 = (end(Y - 1, 11) / end(Y - 2, 11) - 1) * 100, yn = (close(now) / end(Y - 1, 11) - 1) * 100, vOf = n => parseFloat((li.find(x => x[0].startsWith(String(n))) || [''])[0].slice(4));
    L.ok('season: a line for every year since the first candle, the last five shown', li.length === Y - 2018 + 2 && li.filter(x => !x[1]).length === 6, li.map(x => x.join(':')));
    L.ok('season: a year’s line ends at the year’s change, this year’s at today’s', near(vOf(Y - 1), y25) && near(vOf(Y), yn, 0.3), [vOf(Y - 1), y25, vOf(Y), yn]);
    const full = []; for (let y = 2019; y < Y; y++) full.push((end(y, 11) / end(y - 1, 11) - 1) * 100); const av = parseFloat(li[0][0].replace(/^.*?([+-][\d.]+%)$/, '$1')); L.ok('season: the average is of the full years only', near(av, mean(full)) && li[0][0].includes(String(full.length)), [li[0], mean(full)]);
    const c = await page.locator('.pm-se canvas').boundingBox(); await page.mouse.move(c.x + 4 + (c.width - 64) * 0.5, c.y + 90); await page.waitForTimeout(200);
    const at = await page.evaluate(y => [...document.querySelectorAll('.pm-xki')].map(b => b.textContent).find(t => t.startsWith(String(y))), Y - 2), t6 = Date.UTC(Y - 2, 5, 30) / 1000 + D, near6 = [0, 1, 2, 3].map(k => (close(t6 + (k - 1) * D) / end(Y - 3, 11) - 1) * 100);
    L.ok('season: the pointer reads the values of that day of the year', parseFloat(at.slice(4)) !== vOf(Y - 2) && near6.some(v => near(parseFloat(at.slice(4)), v)), [at, near6]); await S.shot(page, 'season_fa_line');
    /* the months */
    await page.click('.pm-seh [data-v=month]'); await wait(page, '.pm-setb table'); await S.shot(page, 'season_fa_month');
    const tb = await page.evaluate(() => ({ h: [...document.querySelectorAll('.pm-xst thead th')].map(x => x.textContent), r: [...document.querySelectorAll('.pm-xst tbody tr')].map(r => [...r.children].map(c => c.textContent + (c.classList.contains('run') ? '*' : ''))) })), row = y => tb.r.find(r => r[0] === String(y));
    L.ok('season: month names are Persian', tb.h[1] === 'ژانویه' && tb.h[10] === 'اکتبر' && tb.h[12] === 'دسامبر', tb.h);
    const wrong = []; for (let y = 2019; y < Y; y++) for (let m = 0; m < 12; m++) if (!near(parseFloat(row(y)[m + 1]), ret(y, m))) wrong.push([y, m, row(y)[m + 1], ret(y, m)]); L.ok('season: every month of every full year is right', !wrong.length, wrong.slice(0, 4));
    const rn = row(Y)[M + 1]; L.ok('season: the running month is shown, marked, and in no average', /\*$/.test(rn) && near(parseFloat(rn), (close(now) / end(Y, M - 1) - 1) * 100, 0.3) && row(Y)[13].endsWith('*'), [rn, row(Y)[13]]);
    const col = []; for (let y = 2019; y < Y; y++) col.push(ret(y, M)); if (M) { /* 2018's month counts from February on */ col.push(ret(2018, M)); }
    L.ok('season: average, rose and count of a month', near(parseFloat(tb.r[0][M + 1]), mean(col)) && near(parseFloat(tb.r[2][M + 1]), col.filter(x => x > 0).length / col.length * 100, 0.6) && +tb.r[3][M + 1] === col.length, [tb.r.slice(0, 4).map(r => r[M + 1]), mean(col), col.length]);
    L.ok('season: the year column counts full years only', near(parseFloat(tb.r[0][13]), mean(full)) && +tb.r[3][13] === full.length && row(2018)[13].endsWith('*'), tb.r.slice(0, 4).map(r => r[13]));
    /* fewer years */
    await page.locator('.pm-sey select').first().selectOption(String(Y - 3)); const n3 = await page.evaluate(() => [...document.querySelectorAll('.pm-xst tbody tr')].map(r => r.children[2].textContent)); L.ok('season: the years chosen are the ones counted', n3.length === 8 && +n3[3] === 4 && near(parseFloat(n3[0]), mean([Y - 3, Y - 2, Y - 1, Y].map(y => ret(y, 1)))), n3);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.pm-seh > .pm-btn').click()]), csv = fs.readFileSync(await dl.path(), 'utf8').split('\n'); L.ok('season: the CSV holds the same figures', /seasonality_BTC_month/.test(dl.suggestedFilename()) && csv.length === 9 && near(+csv[1].split(',')[2], ret(Y - 3, 1), 1e-3), csv.slice(0, 2));
    /* the week: one weekday counted again */
    await page.locator('.pm-sey select').first().selectOption('2018'); await page.click('.pm-seh [data-v=week]'); await wait(page, '.pm-xsw .pm-xc'); const mo = []; for (let t = L.LIST0 + D; t < now; t += D) if (new Date(t * 1000).getUTCDay() === 1) mo.push((close(t + D) / L.px('BTC', t) - 1) * 100);
    const wk = await page.evaluate(() => [...document.querySelectorAll('.pm-xsw .pm-xc')].map(x => x.innerText.split('\n'))); L.ok('season: Mondays are counted right and named in Persian', wk.length === 7 && wk[0][0] === 'دوشنبه' && near(parseFloat(wk[0][1]), mean(mo), 0.011) && wk[0].join(' ').includes(mo.length.toLocaleString('en-US')), [wk[0], mean(mo), mo.length]); await S.shot(page, 'season_fa_week');
    /* the hours */
    await page.click('.pm-seh [data-v=hour]'); await wait(page, '.pm-xsw.h .pm-xc'); const hr = []; for (let t = Math.ceil((now - 180 * D) / H) * H; t < now; t += H) if (t % D === 9 * H) hr.push((L.px('BTC', Math.min(now, t + H)) / L.px('BTC', t) - 1) * 100);
    const h9 = await page.evaluate(() => { const c = document.querySelectorAll('.pm-xsw.h .pm-xc'); return [c.length, c[9].innerText.split('\n')]; }); L.ok('season: the hour from 09:00 is counted right', h9[0] === 24 && h9[1][0] === '09:00' && near(parseFloat(h9[1][1]), mean(hr), 0.003), [h9, mean(hr), hr.length]); await S.shot(page, 'season_fa_hour');
    /* markets that said «could not be read» or «not enough» */
    await page.click('.pm-seh [data-v=month]');
    for (const [q, n, from] of [['XAUUSD', 'FX_XAUUSD', '2019-01-02'], ['EURUSD', 'FX_EURUSD', '2019-01-02'], ['BTC_IRT', 'BTC_IRT', ''], ['SOL', 'SOL', '2018-01-01']]) {
      await pick(page, q); await page.waitForTimeout(300); await wait(page, '.pm-setb table'); const x = await page.evaluate(() => ({ l: document.querySelector('.pm-seld').textContent, n: document.querySelectorAll('.pm-xst tbody tr').length, k: document.querySelector('.pm-seh .pm-xkb b').textContent, bg: [...document.querySelectorAll('.pm-xst tbody tr:nth-child(n+5) td')].map(c => +((/, ?([\d.]+)\)/.exec(c.style.background) || [])[1] || 0)).filter(Boolean) }));
      L.ok(`season: ${n} has its table`, x.n >= 8 && x.l.includes(from) && Math.max(...x.bg) > 0.85, [x.k, x.l, x.n, Math.max(...x.bg)]); if (n === 'FX_EURUSD') await S.shot(page, 'season_fa_eurusd');
    }
    await page.evaluate(() => { PRO.app.closeModal(); PRO.app.applySym('RT_ETH__BTC'); }); await page.waitForTimeout(500); await page.evaluate(() => PRO.xtools.season()); await wait(page, '.pm-setb table'); const rt = await page.evaluate(y => [...document.querySelectorAll('.pm-xst tbody tr')].find(r => r.children[0].textContent === String(y)).children[3].textContent, Y - 1), q = (y, m) => { const t = Date.UTC(y, m + 1, 1) / 1000; return L.px('ETH', t) / L.px('BTC', t); };
    L.ok('season: a ratio chart has its table', near(parseFloat(rt), (q(Y - 1, 2) / q(Y - 1, 1) - 1) * 100), rt); await ctx.close();
  }
  {   /* no source answers: said so, with «try again», which works once one does */
    const { page, ctx } = await S.open({ lang: 'en', hosts: { binance: R.binance(L) } }); await page.evaluate(() => { const f = PRO.feed, a = PRO.firstBars, no = () => Promise.reject(new Error('cut')); PRO.feed = () => null; PRO.firstBars = no; window.back = () => { PRO.feed = f; PRO.firstBars = a; }; PRO.xtools.season(); });
    await wait(page, '.pm-xke button'); await S.shot(page, 'season_en_down'); const t = await page.evaluate(() => document.querySelector('.pm-xke p').textContent); await page.evaluate(() => window.back()); await page.click('.pm-xke button'); await wait(page, '.pm-se canvas'); L.ok('season: a history that cannot be read is said, and «try again» brings the picture', /BTC\/USDT could not be read/.test(t), t);
    await page.click('.pm-seh .pm-xkb'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); const o = await page.evaluate(() => [!!document.querySelector('.pm-se'), document.querySelector('.pm-xkpan').hidden]); await page.keyboard.press('Escape'); L.ok('season: Escape closes the market list first, then the dialog', o[0] && o[1] && !await page.locator('.pm-se').count(), o); await ctx.close();
  }
  for (const [lang, w, v] of [['fa', 390, 'month'], ['ckb', 1366, 'month'], ['ckb', 390, 'line'], ['ar', 390, 'week'], ['ar', 1366, 'month'], ['en', 1366, 'line'], ['en', 390, 'hour']]) {
    const { page, ctx } = await S.open({ lang, w, hosts: { binance: R.binance(L) } }); await page.evaluate(() => PRO.xtools.season()); await wait(page, '.pm-se canvas'); if (v !== 'line') { await page.click(`.pm-seh [data-v=${v}]`); await wait(page, v === 'month' ? '.pm-setb table' : '.pm-xsw .pm-xc'); } if (lang === 'en' && w > 999) await page.evaluate(() => { document.getElementById('pro').classList.add('pm-light'); document.querySelector('.pm-seq .pm-chip').click(); }); await page.waitForTimeout(250);
    await S.shot(page, `season_${lang}_${w}`); const s = await S.sane(page), mm = await page.evaluate(() => [...document.querySelectorAll('.pm-xst thead th')].map(x => x.textContent)); L.ok(`[${lang} ${w}] season: words, width and buttons are in order`, !s.missing && !s.keys.length && !s.out && !s.cut.length && (lang === 'en' || !mm.some(x => /[A-Za-z]/.test(x))), [s, mm.slice(0, 4)]); await ctx.close();
  }
};
