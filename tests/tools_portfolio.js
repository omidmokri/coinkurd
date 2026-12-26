/* Author: Omid Dabbaghchi Mokri
   «Portfolio» of the Tools menu (assets/pro/portfolio.js), by real clicks: node tests/pro_tools.js, ONLY=portfolio.
   What it guards: the old saved list comes over whole; figures worked out again here; a sale of more than was held is
   refused in plain words; every change can be taken back; a price that cannot be read is named and left out; files. */
const fs = require('fs');
module.exports = async (S, L) => {
  const D = 864e5, D0 = 86400, day = n => Math.floor((Date.now() - n * D) / 1000), flat = s => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '');
  const num = s => parseFloat(flat(s).replace(/−/g, '-').replace(/[^\d.\-]/g, '')), near = (a, b, t) => Math.abs(a - b) <= (t || 1e-6) * Math.max(1, Math.abs(b));
  const old = { lists: [{ n: '', rows: [{ s: 'BTC', q: 0.5, p: 40000 }, { s: 'ETH', q: 2, p: 1500 }] }, { n: 'دوم', rows: [{ s: 'SOL', q: 10, p: 20 }] }], cur: 1 };
  const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('ek_pro_pf')));
  const cards = page => page.$$eval('.pm-fobar ~ .pm-focards .pm-btc', a => a.map(x => x.querySelector('b').textContent));
  const rates = async page => { await page.route(/\/data\/fx\/(USDT|EUR)\.json/, r => r.fulfill({ json: { c: 'X', src: 'ecb', from: '2024-03-01', v: Array(1100).fill(/EUR/.test(r.request().url()) ? 0.9 : 0.999) } })); };
  const live = page => page.waitForFunction(() => PRO.tickers.d.BTC && PRO.tickers.d.ETH && document.querySelector('.pm-focards'), null, { timeout: 9000 });

  /* ---- one long visit, in Persian */
  {
    const { page, ctx } = await S.open({ lang: 'fa', ls: { ek_pro_pf: JSON.stringify(old), ek_pro_fx: '{"c":"USD","own":{}}' } }); await rates(page);
    await S.tool(page, 1); let B = await saved(page);
    L.ok('the old list comes over whole, as undated opening purchases', B.v === 2 && B.lists.length === 2 && B.lists.find(l => l.n === '').tx.length === 2 && B.lists.find(l => l.n === 'دوم').tx[0].q === 10 && B.lists.every(l => l.tx.every(x => x.o === 1 && x.t === 0)), B.lists.map(l => l.n + ':' + l.tx.length));
    L.ok('it opens on the list that was open before', /دوم/.test(await page.textContent('.pm-fopick'))); await page.click('.pm-fopick'); await page.click('.pm-menu .pm-mi >> nth=' + B.lists.findIndex(l => l.n === '')); await live(page); await page.waitForTimeout(900);
    const V = await page.evaluate(() => { const c = [...document.querySelectorAll('.pm-focards .pm-btc b')].map(x => x.textContent), t = PRO.tickers.d; return { c, b: t.BTC.c, e: t.ETH.c, bo: t.BTC.o, eo: t.ETH.o }; }), val = 0.5 * V.b + 2 * V.e;
    L.ok('value = amount × price of now', near(num(V.c[0]), val, 2e-3) && near(V.b, L.px('BTC', Date.now() / 1000), 5e-3), [V.c[0], val]);
    L.ok('unrealised = value − cost', near(num(V.c[2]), val - 23000, 1e-2), [V.c[2], val - 23000]); L.ok('day change from the day\'s open', near(num(V.c[1]), 0.5 * (V.b - V.bo) + 2 * (V.e - V.eo), 0.05), V.c[1]);
    L.ok('no minus or plus on the wrong side: the number is a left-to-right island', await page.$$eval('.pm-fo .pm-num', a => a.length > 10 && a.every(x => x.getAttribute('dir') === 'ltr')));
    await S.shot(page, 'pf_fa');

    /* a purchase, with Persian digits; the price is there already and says where it is from */
    await page.click('.pm-fo [data-a="add"]'); await page.waitForFunction(() => document.querySelector('.pm-fof [name=p]').value > 0);
    L.ok('the form opens calm: nothing is called wrong before anything was typed', !(await page.$('.pm-fof .pm-cw2')) && (await page.textContent('[data-pxs]')).length > 5);
    await page.click('.pm-fof [type=submit]'); L.ok('an empty amount is asked for in words', (await page.textContent('.pm-foerr')).length > 5);
    await page.fill('.pm-fof [name=q]', '۰٫۵'); await page.fill('.pm-fof [name=p]', '۴۲٬۰۰۰'); await page.fill('.pm-fof [name=f]', '۲۰'); L.ok('what it will cost, while typing', num(await page.textContent('.pm-fosum b')) === 21020, await page.textContent('.pm-fosum'));
    await page.click('.pm-fof [type=submit]'); await page.waitForSelector('.pm-fot'); let avg = await page.textContent('tr[data-s=BTC] .c-avg'); L.ok('average price: (0.5×40000 + 0.5×42000 + 20) ÷ 1', num(avg) === 41020, avg);
    /* a sale: too much is refused and says how much there was */
    await page.click('tr[data-s=BTC] [data-m]'); await page.click('.pm-menu .pm-mi >> nth=1'); await page.waitForSelector('.pm-fof [data-held] button'); L.ok('the sale says what is held', (await page.textContent('[data-held] button')) === '1');
    await page.fill('.pm-fof [name=q]', '1.2'); await page.fill('.pm-fof [name=p]', '50000'); await page.click('.pm-fof [type=submit]'); let er = await page.textContent('.pm-foerr'); L.ok('selling more than held is refused, with the amount and the day', /1/.test(er) && /BTC/.test(er) && (await saved(page)).lists.find(l => l.n === '').tx.length === 3, er);
    await S.shot(page, 'pf_over');
    await page.fill('.pm-fof [name=q]', '0.4'); await page.fill('.pm-fof [name=f]', '10'); L.ok('the profit of this sale before it is saved, against the oldest purchase', near(num(await page.textContent('.pm-fosum span:nth-child(2) b')), 0.4 * 50000 - 10 - 0.4 * 40000), await page.textContent('.pm-fosum'));
    await page.click('.pm-fof [type=submit]'); await page.waitForSelector('.pm-fot'); const fig = async () => [num(await page.textContent('tr[data-s=BTC] .c-real')), num(await page.textContent('tr[data-s=BTC] .c-avg')), num(await page.textContent('tr[data-s=BTC] .c-qty'))], same = (a, b) => a.every((x, i) => near(x, b[i], 1e-4)); let g = await fig();
    L.ok('first in, first out: the sale is counted against the oldest purchase, the average is that of what is left', same(g, [3990, 41700, 0.6]), g); L.ok('one line says how it is counted', /FIFO/.test(await page.textContent('.pm-fofoot .pm-note')));
    await page.click('[data-how=avg]'); g = await fig(); L.ok('average cost, by choice: other figures, other line, remembered', same(g, [3582, 41020, 0.6]) && !/FIFO/.test(await page.textContent('.pm-fofoot .pm-note')) && (await page.evaluate(() => JSON.parse(localStorage.getItem('ek_pro_pfv')).how)) === 'avg', g);
    await page.click('[data-how=""]'); g = await fig(); await page.$eval('.pm-fofoot', e => e.scrollIntoView({ block: 'end' })); await S.shot(page, 'pf_how'); L.ok('and back', same(g, [3990, 41700, 0.6]), g);
    /* the purchase it stands on cannot go; the sale can, and comes back */
    await page.click('.pm-fo [data-tab=tx]'); let rows = await page.$$('.pm-fott tbody tr'); L.ok('four transactions', rows.length === 4); const buyId = (await saved(page)).lists.find(l => l.n === '').tx.find(x => x.k === 'b' && x.t).id;
    const sellId = (await saved(page)).lists.find(l => l.n === '').tx.find(x => x.k === 's').id; await page.click(`tr[data-id="${sellId}"] [data-d]`); L.ok('deleted', (await saved(page)).lists.find(l => l.n === '').tx.length === 3);
    await page.click('.pm-toast .pm-tbtn'); L.ok('«undo» in the message brings it back', (await saved(page)).lists.find(l => l.n === '').tx.some(x => x.id === sellId)); await page.waitForTimeout(100);
    /* editing */
    await page.click(`tr[data-id="${buyId}"] [data-e]`); L.ok('the edit form carries what was saved', await page.$eval('.pm-fof', f => f.q.value === '0.5' && f.p.value === '42000' && f.f.value === '20')); await page.fill('.pm-fof [name=q]', '1.5'); await page.fill('.pm-fof [name=n]', '=HYPERLINK("x")'); await page.click('.pm-fof [type=submit]'); await page.waitForSelector('.pm-fott'); L.ok('edited in place', (await saved(page)).lists.find(l => l.n === '').tx.find(x => x.id === buyId).q === 1.5);
    L.ok('a note is text, never markup', (await page.textContent('.pm-fon')) === '=HYPERLINK("x")');
    /* the page's symbol search, there and back, also without a choice */
    await page.click('.pm-fo [data-a=add]'); await page.fill('.pm-fof [name=q]', '7'); await page.click('[data-sym]'); await page.waitForSelector('.pm-ss input'); await page.keyboard.press('Escape'); await page.waitForSelector('.pm-fof [name=q]'); L.ok('the search closed without a choice: the form is as it was', await page.inputValue('.pm-fof [name=q]') === '7');
    await page.click('[data-sym]'); await page.fill('.pm-ss input', 'AAPL'); await page.click('.pm-ssl [data-s="GM_AAPL"]'); await page.waitForSelector('.pm-fof [name=q]'); await page.waitForTimeout(500); L.ok('a US share chosen in the page\'s own search, priced in dollars', /USD/.test(await page.textContent('.pm-fof')) && (await page.inputValue('.pm-fof [name=q]')) === '7' && +(await page.inputValue('.pm-fof [name=p]')) > 0);
    const ago = new Date(Date.now() - 100 * D).toISOString().slice(0, 10); await page.fill('.pm-fof [name=d]', ago); await page.waitForFunction(() => +document.querySelector('.pm-fof [name=p]').value > 0, null, { timeout: 6000 });
    const file = JSON.parse(fs.readFileSync(L.ROOT + '/data/markets/AAPL.json', 'utf8')).bars, dn = Date.parse(ago) / D, want = file.filter(b => Math.floor((b[0] + 43200) / D0) <= dn).pop()[4]; L.ok('another date brings that day\'s close', near(+(await page.inputValue('.pm-fof [name=p]')), want), [ago, want]);
    await page.click('.pm-fof [type=submit]'); await page.waitForSelector('.pm-fott');
    /* the performance chart with its benchmark */
    await page.click('.pm-fo [data-tab=perf]'); await page.waitForSelector('.pm-fosvg', { timeout: 9000 }); L.ok('performance: two lines and their figures', (await page.$$('.pm-fosvg path[stroke="#f7931a"],.pm-fosvg path[stroke="#38bdf8"]')).length === 2 && (await page.$$('.pm-foch .pm-btc')).length >= 5); await S.shot(page, 'pf_perf_fa');
    await page.click('.pm-fo [data-tab=alloc]'); await page.waitForSelector('.pm-foal li'); const sh = await page.$$eval('.pm-foal li span:nth-of-type(1)', a => a.map(x => parseFloat(x.textContent))); L.ok('the shares add up to 100', near(sh.reduce((a, b) => a + b, 0), 100, 1e-3), sh);
    /* files */
    await page.click('.pm-fo [data-a=more]'); let [dl] = await Promise.all([page.waitForEvent('download'), page.click('.pm-menu .pm-mi >> nth=1')]); const own = fs.readFileSync(await dl.path(), 'utf8'); await page.click('.pm-fo [data-a=more]'); [dl] = await Promise.all([page.waitForEvent('download'), page.click('.pm-menu .pm-mi >> nth=2')]); const tv = fs.readFileSync(await dl.path(), 'utf8');
    L.ok('the file for TradingView has its columns and its names', /^\uFEFFSymbol,Side,Qty,Fill Price,Commission,Closing Time\r\nBINANCE:/.test(tv) && /NASDAQ:AAPL,buy,7,/.test(tv), tv.slice(0, 160)); L.ok('a note that looks like a formula is made harmless', own.includes(`"'=HYPERLINK`));
    const before = (await saved(page)).lists.find(l => l.n === '').tx.length; await page.click('.pm-fopick'); await page.click('.pm-menu .pm-mi:has-text("پورتفولیوی تازه")'); await page.fill('.pm-foname input', 'از فایل'); await page.keyboard.press('Enter'); await page.waitForSelector('.pm-foempty'); await S.shot(page, 'pf_empty_fa'); await page.click('.pm-fo [data-a=imp]'); await page.waitForTimeout(400);
    await page.setInputFiles('.pm-fof input[type=file]', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from(own + 'NOPE:XYZ1,buy,1,1,,2024-01-01,,,\r\nBTC,sell,900,1,,2026-01-01,,,\r\n') }); await page.waitForSelector('[data-go]'); L.ok('the import says what it leaves out, by line', (await page.$$('.pm-foir li')).length === 2, await page.textContent('.pm-foir .pm-cw2')); await S.shot(page, 'pf_import_fa');
    await page.click('[data-go]'); await page.waitForSelector('.pm-fott'); B = await saved(page); L.ok('our own file opens again without a loss', B.lists.find(l => l.n === 'از فایل').tx.length === before);
    /* remembered */
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.PRO && PRO.app && PRO.portfolio && PRO.app.cells().length && PRO.app.cells()[0].bars.length > 100); await rates(page); await S.tool(page, 1); await page.waitForSelector('.pm-fott'); L.ok('after a reload: the same portfolio, the same tab', /از فایل/.test(await page.textContent('.pm-fopick'))); await page.keyboard.press('Escape'); L.ok('Escape closes it', !(await page.$('.pm-fo')));
    /* the prices are not asked for while the tool is closed */
    L.ok('closed: it asks for no prices', await page.evaluate(() => { let n = null; const w = PRO.want; PRO.want = (k, l) => { if (k === 'pf') n = l.length; return w(k, l); }; PRO.portfolio(); PRO.app.closeModal(); PRO.want = w; return n === 0; })); await ctx.close();
  }

  /* ---- every language at laptop and phone width, in several currencies, with a market nobody has a price for */
  const tx = [['b', 'BTC', 0.5, 40000, 300, 20], ['s', 'BTC', 0.2, 52000, 100, 10], ['b', 'ETH', 4, 1500, 200, 0], ['b', 'IR_GERAM18', 10, 14e6, 60, 0], ['b', 'GM_AAPL', 5, 240, 90, 1], ['b', 'IR_GFTABESH', 30, 2e5, 50, 0]].map((a, i) => ({ id: 'a' + i, k: a[0], s: a[1], q: a[2], p: a[3], f: a[5], t: day(a[4]), u: 1 })).concat({ id: 'd', k: 'd', c: 'USDT', q: 40000, t: day(400), u: 1 });
  const each = async ([lang, cur, w]) => {
    const { page, ctx } = await S.open({ lang, w, ls: { ek_pro_pf: JSON.stringify({ v: 2, X: {}, cur: 0, lists: [{ id: 'main', n: '', cur, u: 1, rows: [], tx }] }) } }); await rates(page); await page.evaluate(() => PRO.portfolio()); await live(page); await page.waitForTimeout(500); const bad = [];
    for (const t of ['hold', 'tx', 'alloc', 'perf']) { await page.click('.pm-fo [data-tab=' + t + ']'); await page.waitForTimeout(t === 'perf' ? 600 : 60); const r = await S.sane(page), wide = await page.$eval('.pm-mbody', b => b.scrollWidth - b.clientWidth); if (r.keys.length || r.out || r.cut.length || (w < 600 && wide > 1)) bad.push(t + JSON.stringify(r) + wide); if (w < 600 || t === 'hold') await S.shot(page, `pf_${lang}_${w}_${t}`); }
    await page.click('.pm-fo [data-a=add]'); await page.waitForTimeout(150); const r = await S.sane(page); if (r.keys.length || r.out || r.cut.length) bad.push('form' + JSON.stringify(r)); if (w < 600) await S.shot(page, `pf_${lang}_${w}_form`); await page.click('[data-x]');
    L.ok(`[${lang} ${w}] every page of it fits and reads`, !bad.length, bad.join(' ')); L.ok(`[${lang} ${w}] a market without a price is named, not counted`, /تابش|Tabesh/i.test(await page.textContent('.pm-foleft')));
    { await page.click('.pm-fo [data-tab=hold]'); const n = await page.textContent('.pm-fofoot .pm-note'), own = await page.evaluate(() => PRO.app.T('pf_footCur', { c: '#' }).split('#')[0]); L.ok(`[${lang} ${w}] bought in another money: a line says the rate's own move is part of the profit`, own.length > 10 && n.includes(own), n); }
    if (cur === 'USD') { const c = await cards(page), v = await page.evaluate(() => PRO.tickers.d.BTC.c * 0.3 + PRO.tickers.d.ETH.c * 4), aapl = JSON.parse(fs.readFileSync(L.ROOT + '/data/markets/index.json', 'utf8')).items.find(x => x.id === 'AAPL').last[1] * 5; const cash = 40000 - 20020 + 10390 - 6000 - 6 - (14e7 / 1) * 0; L.ok('in dollars: shares count as dollars, coins at the dollar value of one tether', num(c[0]) > aapl && num(c[0]) < v + aapl + cash + 5000, [c[0], v + aapl]); }
    await ctx.close();
  };
  const Q = [['fa', 'IRT', 390], ['ckb', 'USDT', 1366], ['ar', 'EUR', 390], ['en', 'USD', 1366], ['ar', 'USDT', 1366], ['en', 'IRT', 390], ['ckb', 'IRT', 390]], run = async () => { while (Q.length) await each(Q.shift()); }; await Promise.all([run(), run(), run()]);
  /* light theme */
  { const { page, ctx } = await S.open({ lang: 'fa', ls: { ek_pro_pf: JSON.stringify(Object.assign({}, old, { cur: 0 })) } }); await page.evaluate(() => document.querySelector('#pm-theme').click()); await page.waitForTimeout(300); await page.evaluate(() => PRO.portfolio()); await live(page); await page.waitForTimeout(500); await S.shot(page, 'pf_light'); await page.click('.pm-fo [data-a=add]'); await S.shot(page, 'pf_light_form'); await ctx.close(); }
};
