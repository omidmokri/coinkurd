/* Author: Omid Dabbaghchi Mokri
   /market/ → Tools → derivatives desk (assets/pro/deriv.js): seven exchanges played here in their own answer formats from one market, the
   figures counted again, exchanges that refuse (451), are cut or list no such coin, the site's copy of OKX where nothing answers, coins
   quoted by the thousand, the shared pointer, the period, another coin, and every language and width. Run: ONLY=deriv node tests/pro_tools.js */
const H = 3600, D = 86400, SH = { binance: 1, bybit: 0.6, okx: 0.35, bitget: 0.5, hyper: 0.25, gate: 0.2, deribit: 0.1 };
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 1e-3 : e) * Math.max(1e-12, Math.abs(b));
module.exports = async (S, L) => {
  const px = (c, t) => L.px(c, t), oi = (c, t, k) => L.oi(c, t) * SH[k], now = () => Math.floor(Date.now() / 1000), F = L.funding, one = c => c.replace(/^1000000|^1000|1000$/, ''), mul = s => /^1000000/.test(s) ? 1e6 : /1000/.test(s) ? 1e3 : 1;
  const steps = (st, n) => [...Array(n).keys()].map(i => (Math.floor(now() / st) - i) * st);                 /* newest first, as most of them answer */
  const K = { PEPE: 1 };                                                                                        /* quoted by the thousand on Binance and Bybit */
  const bySym = s => { const c = one(s.replace(/USDT$/, '')); return K[c] ? mul(s) === 1e3 && s === '1000' + c + 'USDT' ? c : null : /1000/.test(s) ? null : L.PERPS.includes(c) || c === 'XAU' ? c : null; };
  const more = {
    bybit: [/api\.bybit\.com/, u => {
      const q = u.searchParams, s = q.get('symbol') || '', c = bySym(s), m = mul(s), R = l => ({ retCode: 0, retMsg: 'OK', result: { category: 'linear', list: l } }), t = now(), iv = { '5min': 300, '15min': 900, '30min': 1800, '1h': H, '4h': 4 * H, '15': 900, '30': 1800, '60': H, '240': 4 * H }[q.get('intervalTime') || q.get('period') || q.get('interval')], n = +(q.get('limit') || 50);
      if (/time$/.test(u.pathname)) return R([]); if (!c) return { retCode: 10001, retMsg: 'params error: symbol invalid', result: {} };
      if (/tickers/.test(u.pathname)) return R([{ symbol: s, lastPrice: String(px(c, t) * m), markPrice: String(px(c, t) * m * 1.0004), indexPrice: String(px(c, t) * m), openInterest: String(oi(c, t, 'bybit') / m), openInterestValue: String(oi(c, t, 'bybit') * px(c, t)), fundingRate: String(F(c, t) / 2), fundingIntervalHour: '4', nextFundingTime: String((Math.floor(t / 14400) + 1) * 14400000) }]);
      if (/open-interest/.test(u.pathname)) return R(steps(iv, Math.min(200, n)).map(x => ({ openInterest: String(oi(c, x, 'bybit') / m), timestamp: String(x * 1000) })));
      if (/kline/.test(u.pathname)) return R(steps(iv, n).map(x => [String(x * 1000), String(px(c, x) * m), '0', '0', '0', '0', '0']));
      if (/account-ratio/.test(u.pathname)) return R(steps(iv, n).map(x => { const r = L.ls(c, x, 0) * 1.1; return { symbol: s, buyRatio: String(r / (1 + r)), sellRatio: String(1 / (1 + r)), timestamp: String(x * 1000) }; }));
      if (/funding\/history/.test(u.pathname)) return R(steps(14400, 400).filter(x => x * 1000 >= +q.get('startTime') && x * 1000 <= +q.get('endTime')).slice(0, 200).map(x => ({ symbol: s, fundingRate: String(F(c, x) / 2), fundingRateTimestamp: String(x * 1000) })));
      return 404;
    }],
    okx: [/www\.okx\.com/, u => {
      const q = u.searchParams, c = (q.get('instId') || q.get('ccy') || '').split('-')[0], ok = d => ({ code: '0', msg: '', data: d }), t = now(), st = { '5m': 300, '1H': H }[q.get('period')];
      if (/time$/.test(u.pathname)) return ok([{ ts: String(Date.now()) }]); if (!L.PERPS.includes(c)) return { code: '51001', msg: 'Instrument ID does not exist', data: [] };
      if (/funding-rate$/.test(u.pathname)) { const n = (Math.floor(t / 28800) + 1) * 28800000; return ok([{ instId: c + '-USDT-SWAP', fundingRate: String(F(c, t)), fundingTime: String(n), nextFundingTime: String(n + 28800000) }]); }
      if (/open-interest$/.test(u.pathname)) return ok([{ oi: '1', oiCcy: String(oi(c, t, 'okx')), oiUsd: String(oi(c, t, 'okx') * px(c, t)), ts: String(t * 1000) }]);
      if (/mark-price/.test(u.pathname)) return ok([{ markPx: String(px(c, t) * 0.9998) }]); if (/index-tickers/.test(u.pathname)) return ok([{ idxPx: String(px(c, t)) }]);
      if (/funding-rate-history/.test(u.pathname)) return ok(steps(28800, 300).filter(x => !q.get('after') || x * 1000 < +q.get('after')).slice(0, 100).map(x => ({ fundingRate: String(F(c, x)), realizedRate: String(F(c, x)), fundingTime: String(x * 1000) })));
      if (/open-interest-volume/.test(u.pathname)) return ok(steps(st, st === 300 ? 576 : 720).map(x => [String(x * 1000), String(oi(c, x, 'okx') * px(c, x)), '1']));
      if (/long-short-account-ratio/.test(u.pathname)) return ok(steps(st, st === 300 ? 576 : 720).map(x => [String(x * 1000), String(L.ls(c, x, 0) * 0.9)]));
      if (/taker-volume/.test(u.pathname)) return ok(steps(st, st === 300 ? 576 : 720).map(x => [String(x * 1000), '1000', String(1000 * L.ls(c, x, 2))]));
      return 404;
    }],
    bitget: [/api\.bitget\.com/, u => {
      const s = u.searchParams.get('symbol') || '', c = s.replace(/USDT$/, ''), t = now(), ok = d => ({ code: '00000', msg: 'success', data: d }); if (!L.PERPS.includes(c)) return 400;
      if (/ticker$/.test(u.pathname)) return ok([{ symbol: s, lastPr: String(px(c, t)), markPrice: String(px(c, t)), indexPrice: String(px(c, t)), holdingAmount: String(oi(c, t, 'bitget')), fundingRate: String(F(c, t)) }]);
      if (/current-fund-rate/.test(u.pathname)) return ok([{ symbol: s, fundingRate: String(F(c, t)), fundingRateInterval: '8', nextUpdate: String((Math.floor(t / 28800) + 1) * 28800000) }]);
      return ok(steps(28800, 100).map(x => ({ symbol: s, fundingRate: String(F(c, x)), fundingTime: String(x * 1000) })));
    }],
    hyper: [/api\.hyperliquid\.xyz/, (u, req) => {
      const b = JSON.parse(req.postData() || '{}'), t = now(), L1 = ['BTC', 'ETH', 'SOL', 'kPEPE'], co = n => n === 'kPEPE' ? ['PEPE', 1e3] : [n, 1];
      if (b.type === 'metaAndAssetCtxs') return [{ universe: L1.map(n => ({ name: n, maxLeverage: 40 })) }, L1.map(n => { const [c, m] = co(n); return { funding: String(F(c, t) / 8), openInterest: String(oi(c, t, 'hyper') / m), markPx: String(px(c, t) * m), oraclePx: String(px(c, t) * m) }; })];
      const [c] = co(b.coin); return steps(H, 800).reverse().filter(x => x * 1000 >= b.startTime).slice(0, 500).map(x => ({ coin: b.coin, fundingRate: String(F(c, x) / 8), premium: '0', time: x * 1000 + 40 }));
    }],
    gate: [/api\.gateio\.ws/, u => {
      const t = now(), c = (u.searchParams.get('contract') || u.pathname.split('/').pop()).replace('_USDT', ''); if (!L.PERPS.includes(c)) return 400; const st = L.IV[u.searchParams.get('interval')];
      if (/contracts\//.test(u.pathname)) return { name: c + '_USDT', quanto_multiplier: '0.0001', position_size: oi(c, t, 'gate') / 0.0001, mark_price: String(px(c, t)), index_price: String(px(c, t)), funding_rate: String(F(c, t)), funding_interval: 28800, funding_next_apply: (Math.floor(t / 28800) + 1) * 28800 };
      if (/funding_rate/.test(u.pathname)) return steps(28800, 200).map(x => ({ t: x, r: String(F(c, x)) }));
      return steps(st, +u.searchParams.get('limit')).reverse().map(x => ({ time: x, open_interest_usd: 2 * oi(c, x, 'gate') * px(c, x), long_users: Math.round(1000 * L.ls(c, x, 0)), short_users: 1000, top_long_size: 100 * L.ls(c, x, 1), top_short_size: 100, long_taker_size: 50 * L.ls(c, x, 2), short_taker_size: 50, long_liq_usd: 1000 + x / st % 7 * 500, short_liq_usd: 800 + x / st % 5 * 300 }));
    }],
    deribit: [/www\.deribit\.com/, u => {
      const s = u.searchParams.get('instrument_name'), t = now(), m = /^([A-Z]+)(_USDC)?-PERPETUAL$/.exec(s), c = m && m[1]; if (!m || (!m[2] && !/BTC|ETH/.test(c)) || !/^(BTC|ETH|SOL)$/.test(c)) return 400;
      if (/ticker/.test(u.pathname)) return { jsonrpc: '2.0', result: { instrument_name: s, mark_price: px(c, t), index_price: px(c, t), open_interest: m[2] ? oi(c, t, 'deribit') : oi(c, t, 'deribit') * px(c, t), funding_8h: F(c, t), current_funding: 0 } };
      return { result: steps(H, 720).reverse().filter(x => x * 1000 >= +u.searchParams.get('start_timestamp')).map(x => ({ timestamp: x * 1000, interest_8h: F(c, x), interest_1h: F(c, x) / 8, index_price: px(c, x) })) };
    }],
    walls: [/walls\./, () => ({ v: 1, s: 'BTCUSDT', t: now(), since: now() - D, up: { bn: true, by: true }, day: { n: 10, long: 3e6, short: 1e6 }, big: [] })]
  };
  /* Binance knows PEPE only as 1000PEPE */
  const fapi = u => { const q = u.searchParams, s = q.get('symbol'); if (!s && /ticker\/price/.test(u.pathname)) return L.HOSTS.fapi[1](u).concat([{ symbol: '1000PEPEUSDT', price: '0.004' }]); if (!s || !/PEPE|XAU/.test(s)) return L.HOSTS.fapi[1](u); if (s === 'PEPEUSDT') return 400; const c = one(s.replace(/USDT$/, '')), m = mul(s), t = now(); if (/premiumIndex/.test(u.pathname)) return { symbol: s, markPrice: String(px(c, t) * m), indexPrice: String(px(c, t) * m), lastFundingRate: String(F(c, t)), nextFundingTime: (Math.floor(t / 28800) + 1) * 28800000 }; if (/openInterest$/.test(u.pathname)) return { symbol: s, openInterest: String(L.oi(c, t) / m) }; if (/fundingRate/.test(u.pathname)) return [{ fundingTime: Math.floor(t / 28800) * 28800000, fundingRate: String(F(c, t)) }]; q.set('symbol', 'BTCUSDT'); return L.HOSTS.fapi[1](u); };
  const copy = () => ({ updated_at: new Date(Date.now() - 12 * 60000).toISOString(), source: 'OKX public API', swaps: [{ coin: 'BTC', oi_usd: 1.7e9, funding: 0.0042, funding_ann: 4.6 }], BTC: { long_short: steps(H, 48).reverse().map(x => [x * 1000, 1.5]).map((x, i) => [x[0], 1.5 + i / 100]), taker: steps(H, 48).reverse().map(x => [x * 1000, 100, 120]), oi_hist: steps(H, 72).reverse().map((x, i) => [x * 1000, 1.6e9 + i * 1e6, 1]), liq: { long_usd_24h: 5e5, short_usd_24h: 2e5, since: Date.now() - 864e5 } } });
  const open = async (o, cp) => { const r = await S.open(Object.assign({ more }, o, { hosts: Object.assign({ fapi }, o.hosts) })); await r.page.route(/\/data\/derivatives\.json/, x => cp ? x.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(copy()) }) : x.fulfill({ status: 404, body: '{}' })); return r; };
  const calm = page => page.waitForFunction(() => { const b = document.querySelector('.pm-dv'); return b && !b.querySelector('.pm-xdg.old') && !/…$/.test(b.querySelector('.pm-dvm').textContent) && !/…$/.test(b.querySelector('.pm-dvl').textContent); }, null, { timeout: 20000 }).then(() => page.waitForTimeout(250));
  const read = page => page.evaluate(() => ({ cards: [...document.querySelectorAll('.pm-dv .pm-xc')].map(c => ({ t: c.querySelector('small').textContent, v: c.querySelector('.pm-xkb1').textContent, all: c.innerText.replace(/\n/g, ' | ') })), rows: [...document.querySelectorAll('.pm-dvt tbody tr')].map(r => [...r.children].map(c => c.textContent)), say: [...document.querySelectorAll('.pm-dvg p')].map(p => p.textContent).join(' | '), figs: [...document.querySelectorAll('.pm-dv figure')].map(f => ({ t: f.querySelector('figcaption b').textContent, leg: [...f.querySelectorAll('.pm-xki')].map(x => x.textContent), ink: (() => { const c = f.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i]) n++; return n; })() })), miss: document.querySelector('.pm-dvm').textContent, lead: document.querySelector('.pm-dvl').textContent, other: document.querySelector('.pm-dvo').hidden ? '' : document.querySelector('.pm-dvo').textContent, bad: !!document.querySelector('.pm-dvg .pm-btn') }));
  const full = r => r.cards.every(c => c.v && !/^—?$/.test(c.v)) && r.figs.every(f => f.ink > 200) && r.rows.every(x => x.every(y => y && !/^—$/.test(y)));
  {
    const { page, ctx } = await open({ lang: 'fa' }); await S.tool(page, 5); await calm(page); let r = await read(page); await S.shot(page, 'deriv_fa');
    L.ok('deriv: seven exchanges side by side, eight cards, six charts, nothing empty', r.rows.length === 7 && r.cards.length === 8 && r.figs.length === 6 && full(r) && !r.miss && !r.bad, [r.rows.length, r.cards.map(c => c.v), r.figs.map(f => f.ink), r.miss]);
    const t = now(), row = n => r.rows.find(x => x[0].startsWith(n)), f8 = F('BTC', t) * 100, pf = s => parseFloat(s);
    L.ok('deriv: funding of 1, 4 and 8 hours is brought to 8 hours and to a year', ['Binance', 'Bybit', 'OKX', 'Bitget', 'Hyperliquid', 'Gate', 'Deribit'].every(n => near(pf(row(n)[4]), f8, 0.03) && near(pf(row(n)[5]), f8 * 3 * 365, 0.03)) && /1/.test(row('Hyperliquid')[3]) && near(pf(row('Bybit')[3]), f8 / 2, 0.03), r.rows.map(x => x.slice(3, 6).join(' ')));
    const sum = Object.values(SH).reduce((a, b) => a + b, 0) * L.oi('BTC', t) * px('BTC', t); L.ok('deriv: open interest is the sum of the exchanges', near(pf(r.cards[0].v.slice(1)) * 1e9, sum, 0.01), [r.cards[0].all, sum]);
    const at = z => L.oi('BTC', z) * px('BTC', z), h0 = Math.floor(t / H) * H, d24 = (at(h0) / at(h0 - D) - 1) * 100;   /* counted between two points of the hourly record, so by the last full hour */
    L.ok('deriv: its change in 24 hours', Math.abs(pf(/([+-][\d.]+)%/.exec(r.cards[0].all)[1]) - d24) < 0.9, [r.cards[0].all, d24]);
    L.ok('deriv: the contract against the index', near(pf(row('Bybit')[8]), 0.04, 0.05) && near(pf(row('OKX')[8]), -0.02, 0.06), r.rows.map(x => x[8]));
    L.ok('deriv: every card names its source, and its time where it has one', r.cards.every(c => /Binance|Bybit|OKX|Gate|Hyper/.test(c.all)) && r.cards.filter(c => /\d\d:\d\d · [^|]*$/.test(c.all)).length >= 6, r.cards.map(c => c.all.slice(-40)));
    const col = await page.evaluate(() => [...document.querySelectorAll('.pm-dv .pm-xc')].slice(4, 7).map(c => getComputedStyle(c.querySelector('.pm-xkb1')).color + c.className)); L.ok('deriv: a ratio over 1 is not painted as good', new Set(col).size === 1 && !/up/.test(col[0]), col);
    const liq = r.cards[7].all; L.ok('deriv: forced closures add up the sources named', /\$4\.\d+M/.test(liq) && /Binance \+ Bybit/.test(liq) && /Gate/.test(liq), liq);
    /* one pointer for all charts */
    const c = await page.locator('.pm-dv figure canvas').first(); await c.scrollIntoViewIfNeeded(); const b = await c.boundingBox(); await page.mouse.move(b.x + (b.width - 60) * 0.5, b.y + 60); await page.waitForTimeout(150); const r2 = await read(page), th = Math.round((t - 3.5 * D) / H) * H, exp = L.oi('BTC', th) * px('BTC', th);
    L.ok('deriv: the pointer reads every chart at the same time', near(pf(r2.figs[0].leg[0].replace(/^\D+/, '')) * 1e9, exp, 0.02) && near(pf(r2.figs[2].leg[0].replace(/^\D+/, '')), L.ls('BTC', th, 0), 0.03) && r2.figs[1].leg.length === 7, [r2.figs[0].leg, exp, r2.figs[2].leg, L.ls('BTC', th, 0)]); await S.shot(page, 'deriv_fa_hover');
    await page.locator('.pm-dv figure').first().locator('[data-v=pct]').click(); await page.waitForTimeout(200); r = await read(page); L.ok('deriv: open interest in per cent starts every exchange at the same point', r.figs[0].leg.every(x => /%$/.test(x)), r.figs[0].leg);
    /* the period is kept, another coin, one quoted by the thousand */
    await page.evaluate(() => { document.querySelector('.pm-mbody').scrollTop = 0; }); await page.locator('.pm-dvr [data-v="24h"]').click(); await calm(page); r = await read(page); L.ok('deriv: another period is read', r.figs.length === 6 && full(r) && await page.evaluate(() => JSON.parse(localStorage.getItem('ek_pro_deriv')).r) === '24h', r.figs.map(f => f.ink));
    await page.click('.pm-dvh .pm-xkb'); await page.waitForTimeout(300); await page.keyboard.type('PEPE'); await page.waitForTimeout(200); await page.keyboard.press('Enter'); await calm(page); r = await read(page); const pe = px('PEPE', now());
    L.ok('deriv: PEPE is found where it is quoted by the thousand, with the price and size of one coin', near(+row2(r, 'Binance')[7].replace(/,/g, ''), pe, 0.01) && near(+row2(r, 'Hyper')[7], pe, 0.01) && near(+row2(r, 'Bybit')[7], pe, 0.01) && /Deribit.*ندارد/.test(r.say) && !r.bad, r.rows.map(x => [x[0], x[1], x[7]])); await S.shot(page, 'deriv_fa_pepe');
    await page.locator('.pm-dvh > .pm-btn').click(); await page.waitForTimeout(500); const sy = await page.evaluate(() => PRO.app.active().cfg.sym); L.ok('deriv: the contract’s own chart opens', sy === '1000PEPE_PERP', sy); await ctx.close();
  }
  function row2(r, n) { return r.rows.find(x => x[0].startsWith(n)); }
  {   /* Binance refuses the country, Deribit is cut: said by name, the others fill the desk; later Binance answers */
    const { page, ctx } = await open({ lang: 'en', hosts: { fapi: 451, deribit: 'cut' } }); await page.evaluate(() => PRO.xtools.deriv()); await calm(page); let r = await read(page); await S.shot(page, 'deriv_en_451');
    L.ok('deriv: an exchange that refuses is named, and the desk is full all the same', /Binance *Does not serve/.test(r.say) && /Deribit *Did not answer/.test(r.say) && r.cards.length === 8 && r.figs.length === 6 && full(r) && r.bad, [r.say, r.cards.length, r.miss]);
    page.hosts.fapi = fapi; await page.click('.pm-dvg .pm-btn'); await page.waitForTimeout(300); await calm(page); r = await read(page); L.ok('deriv: «try again» brings it back', /\$/.test(row2(r, 'Binance')[1]), row2(r, 'Binance')); await ctx.close();
  }
  {   /* nothing answers, as on many Iranian lines: the site's copy of OKX, with its time */
    const cut = { fapi: 'cut', bybit: 'cut', okx: 'cut', bitget: 'cut', hyper: 'cut', gate: 'cut', deribit: 'cut', walls: 'cut' }; const { page, ctx } = await open({ lang: 'fa', hosts: cut }, true); await page.evaluate(() => PRO.xtools.deriv()); await calm(page); let r = await read(page); await S.shot(page, 'deriv_fa_copy');
    L.ok('deriv: with every exchange cut the site’s own copy fills it, and says that it is one', /\$1\.70B/.test(row2(r, 'OKX')[1]) && /نسخهٔ سایت/.test(row2(r, 'OKX')[0]) && r.cards.length >= 5 && r.figs.length === 3 && full(r) && /الان نشان داده نمی‌شود/.test(r.miss) && /نسخهٔ خود سایت/.test(r.lead) && /Binance.*Deribit/.test(r.say), [r.lead, r.say, r.cards.map(c => c.all), r.figs.map(f => f.leg), r.miss]);
    await page.click('.pm-dvh .pm-xkb'); await page.waitForTimeout(400); await page.keyboard.type('SOL'); await page.waitForTimeout(200); await page.keyboard.press('Enter'); await page.waitForTimeout(300); await calm(page); r = await read(page); await S.shot(page, 'deriv_fa_none');
    L.ok('deriv: with nothing at all it says so, with no empty box', !r.cards.length && !r.figs.length && /هیچ‌کدام از صرافی‌ها/.test(r.lead) && !r.rows.length && r.bad, r.lead); await ctx.close();
  }
  {   /* a chart that has no contract, gold that has one, a ratio, slow exchanges */
    const { page, ctx } = await open({ lang: 'en', hosts: { okx: { delay: 2500 } } }); const co = await page.evaluate(() => ['BTC', 'BTC_PERP', '1000PEPE_PERP', 'PEPE', 'ETH_BTC', 'BTC_IRT', 'FX_EURUSD', 'FX_XAUUSD', 'IR_USD', 'GM_SPX', 'RT_FX_EURUSD__SOL', 'EX_k1-d-ETH', 'BTC_F1'].map(s => PRO._deriv.coinOf(s)));
    L.ok('deriv: the coin of every kind of chart', JSON.stringify(co) === JSON.stringify(['BTC', 'BTC', 'PEPE', 'PEPE', 'ETH', 'BTC', null, 'XAU', null, null, 'SOL', 'ETH', 'BTC']), co);
    await page.evaluate(() => { PRO.app.applySym('FX_EURUSD'); PRO.xtools.deriv(); }); await page.waitForTimeout(900); let r = await read(page); L.ok('deriv: it opens at once and fills as the exchanges answer', r.cards.length >= 5 && /OKX *Asking/.test(r.say) && /EUR\/USD has no perpetual/.test(r.other), [r.other, r.say]); await calm(page); await ctx.close();
  }
  for (const [lang, w] of [['fa', 390], ['ckb', 1366], ['ckb', 390], ['ar', 1366], ['ar', 390], ['en', 1366], ['en', 390]]) {
    const { page, ctx } = await open({ lang, w }); if (lang === 'en' && w > 999) await page.evaluate(() => document.getElementById('pro').classList.add('pm-light')); await page.evaluate(() => PRO.xtools.deriv()); await calm(page); const s = await S.sane(page); await S.shot(page, `deriv_${lang}_${w}`);
    L.ok(`[${lang} ${w}] deriv: words, width and buttons are in order`, !s.missing && !s.keys.length && !s.out && !s.cut.length, s); await page.evaluate(() => { document.querySelector('.pm-mbody').scrollTop = 700; }); await page.waitForTimeout(150); await S.shot(page, `deriv_${lang}_${w}b`); await ctx.close();
  }
};
