/* Author: Omid Dabbaghchi Mokri
   The figures under the watchlist of /market/ (assets/pro/panels.js, volOf): a 24-hour volume is what one named exchange traded, in a
   named currency; the sum of all exchanges in the site's own copy, or a price kept from an earlier visit, never stands in for it. */
module.exports = async (S, L) => {
  for (const [lang, w] of [['fa', 1366], ['ckb', 390], ['ar', 1366], ['en', 390]]) {
    const { page, ctx } = await S.open({ lang, w }); await page.evaluate(() => PRO.want('test', ['BTC'])); await page.waitForFunction(() => PRO.tickers.d.BTC && PRO.tickers.d.BTC.q > 0);
    const R = await page.evaluate(() => {
      const put = (s, o) => PRO._tkPut(s, Object.assign({ c: 100, o: 90, h: 110, l: 80, q: 5e6 }, o)), v = s => { const x = PRO.volOf(s); return x && [x.v, x.from, x.unit]; }, D = PRO.tickers.d, out = {};
      out.bn = v('BTC'); out.q = D.BTC.q; const k = Object.assign({}, D.BTC);
      const as = o => { D.BTC = Object.assign({}, k, o); return v('BTC'); };
      out.okx = as({ src: 'okx', fall: true }); out.site = as({ src: 'site', kept: true }); out.kept = as({ kept: true }); out.none = as({ q: 0 }); D.BTC = k;
      put('BTC_PERP', { src: 'binancef' }); out.perp = v('BTC_PERP'); put('BTC_F1', { src: 'bybit' }); out.fut = v('BTC_F1'); put('IR_GERAM18', { src: 'tgju' }); out.gold = v('IR_GERAM18');
      put('BTC_IRT', { src: 'irt' }); out.irt = v('BTC_IRT'); D.BTC = Object.assign({}, k, { kept: true }); out.irtKept = v('BTC_IRT'); D.BTC = k; out.toman = PRO.app.T('toman'); return out;
    });
    const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    L.ok(`[${lang} ${w}] the volume comes from the market's own exchange and is named with its unit`, eq(R.bn, [R.q, 'Binance', 'USDT']) && eq(R.perp, [5e6, 'Binance', 'USDT']) && eq(R.fut, [5e6, 'Bybit', 'USD']) && eq(R.irt, [5e6, 'Binance', R.toman]), JSON.stringify(R));
    L.ok(`[${lang} ${w}] another exchange stands in under its own name; a sum of all, a kept or an empty figure is not shown`, eq(R.okx, [R.q, 'OKX', 'USDT']) && !R.site && !R.kept && !R.none && !R.gold && !R.irtKept, JSON.stringify(R));
    if (w > 600) {
      await page.evaluate(() => { if (!document.querySelector('.pm-wsum')) document.querySelector('[role=tab]').click(); }); await page.waitForSelector('.pm-wsum .pm-sumf b');
      const t = await page.textContent('.pm-wsum .pm-sumf'), wide = await page.$eval('.pm-wsum', e => e.scrollWidth - e.clientWidth); L.ok(`[${lang}] under the list: exchange, figure, unit; the change says what it counts from`, /Binance/.test(t) && /USDT/.test(t) && /UTC|24|۲۴|٢٤/.test(t) && wide <= 1, t); await S.shot(page, 'watch_' + lang);
    }
    await ctx.close();
  }
};
