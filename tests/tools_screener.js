/* Author: Omid Dabbaghchi Mokri
   The screener of /market/'s Tools menu (assets/pro/screener.js). The technical rating, the oscillators, the performance and the
   relative volume are worked out here a second time, from TradingView's published rules and in another way than the page does. */
const DAY = 86400, near = (a, b, tol = 1e-6) => a == null || b == null ? a == b : Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

/* ---------------------------------------------------------------- the published rules, written plainly */
function rules(B) {
  const C = B.map(b => b.c), Hi = B.map(b => b.h), Lo = B.map(b => b.l), n = B.length, L = n - 1, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const win = (a, i, k) => a.slice(i - k + 1, i + 1), SMA = (a, k, i = a.length - 1) => mean(win(a, i, k));
  const smooth = (a, k, w) => { const o = Array(k - 1).fill(NaN); let v = mean(a.slice(0, k)); o.push(v); for (let i = k; i < a.length; i++) { v += (a[i] - v) * w; o.push(v); } return o; };
  const EMA = (a, k) => smooth(a, k, 2 / (k + 1)), RMA = (a, k) => smooth(a, k, 1 / k);
  const up = C.map((c, i) => i ? Math.max(c - C[i - 1], 0) : 0).slice(1), dn = C.map((c, i) => i ? Math.max(C[i - 1] - c, 0) : 0).slice(1), U = RMA(up, 14), D = RMA(dn, 14), RSI = [NaN].concat(U.map((u, i) => 100 * u / (u + D[i])));
  const pos = (a, h, l, i, k) => { const H = Math.max(...win(h, i, k)), Z = Math.min(...win(l, i, k)); return 100 * (a[i] - Z) / (H - Z); };
  const K = i => mean([0, 1, 2].map(j => pos(C, Hi, Lo, i - j, 14))), Dd = i => mean([0, 1, 2].map(j => K(i - j))), SK = i => mean([0, 1, 2].map(j => pos(RSI, RSI, RSI, i - j, 14))), SD = i => mean([0, 1, 2].map(j => SK(i - j)));
  const TP = B.map(b => (b.h + b.l + b.c) / 3), CCI = i => { const m = SMA(TP, 20, i); return (TP[i] - m) / (0.015 * mean(win(TP, i, 20).map(x => Math.abs(x - m)))); };
  const TR = B.map((b, i) => i ? Math.max(b.h, C[i - 1]) - Math.min(b.l, C[i - 1]) : b.h - b.l), pd = [], nd = []; for (let i = 1; i < n; i++) { const u = Hi[i] - Hi[i - 1], d = Lo[i - 1] - Lo[i]; pd.push(u > d && u > 0 ? u : 0); nd.push(d > u && d > 0 ? d : 0); }
  const T14 = RMA(TR.slice(1), 14), P14 = RMA(pd, 14).map((x, i) => 100 * x / T14[i]), N14 = RMA(nd, 14).map((x, i) => 100 * x / T14[i]), DX = P14.map((p, i) => 100 * Math.abs(p - N14[i]) / (p + N14[i])).slice(13), ADX = RMA(DX, 14);
  const mid = B.map(b => (b.h + b.l) / 2), AO = i => SMA(mid, 5, i) - SMA(mid, 34, i), e12 = EMA(C, 12), e26 = EMA(C, 26), MACD = C.map((c, i) => e12[i] - e26[i]).slice(25), SIG = EMA(MACD, 9);
  const BPr = i => C[i] - Math.min(Lo[i], C[i - 1]), rng = i => Math.max(Hi[i], C[i - 1]) - Math.min(Lo[i], C[i - 1]), part = k => { let a = 0, b = 0; for (let i = L; i > L - k; i--) { a += BPr(i); b += rng(i); } return a / b; }, UO = 100 * (4 * part(7) + 2 * part(14) + part(28)) / 7;
  const e13 = EMA(C, 13), bull = i => Hi[i] - e13[i], bear = i => Lo[i] - e13[i], e50 = EMA(C, 50)[L], px = C[L], WR = i => pos(C, Hi, Lo, i, 14) - 100, MOM = i => C[i] - C[i - 10], end = (a, k = 0) => a[a.length - 1 - k];
  const wm = (a, i, k) => { let s = 0, w = 0; for (let j = 0; j < k; j++) { s += a[i - j] * (k - j); w += k - j; } return s / w; }, raw = i => 2 * wm(C, i, 4) - wm(C, i, 9), HMA = (raw(L) * 3 + raw(L - 1) * 2 + raw(L - 2)) / 6;
  const V = win(B, L, 20), VWMA = V.reduce((s, b) => s + b.c * b.v, 0) / V.reduce((s, b) => s + b.v, 0), don = (i, k) => (Math.max(...win(Hi, i, k)) + Math.min(...win(Lo, i, k))) / 2, conv = don(L, 9), base = don(L, 26), A = (don(L - 25, 9) + don(L - 25, 26)) / 2, Bb = don(L - 25, 52);
  const v = (b, s) => b ? 1 : s ? -1 : 0, ma = m => v(m < px, m > px), P = end(P14), M = end(N14), a0 = AO(L), a1 = AO(L - 1), a2 = AO(L - 2);
  const mas = [10, 20, 30, 50, 100, 200].flatMap(k => [ma(SMA(C, k)), ma(end(EMA(C, k)))]).concat(ma(VWMA), ma(HMA), v(A > Bb && base > A && conv > base && px > conv, A < Bb && base < A && conv < base && px < conv));
  const osc = [v(RSI[L] < 30 && RSI[L] > RSI[L - 1], RSI[L] > 70 && RSI[L] < RSI[L - 1]), v(K(L) < 20 && Dd(L) < 20 && K(L) > Dd(L), K(L) > 80 && Dd(L) > 80 && K(L) < Dd(L)), v(CCI(L) < -100 && CCI(L) > CCI(L - 1), CCI(L) > 100 && CCI(L) < CCI(L - 1)),
    v(P > M && end(ADX) > 20 && end(ADX) > end(ADX, 1), P < M && end(ADX) > 20 && end(ADX) > end(ADX, 1)), v((a1 <= 0 && a0 > 0) || (a0 > 0 && a1 > 0 && a0 > a1 && a2 > a1), (a1 >= 0 && a0 < 0) || (a0 < 0 && a1 < 0 && a0 < a1 && a2 < a1)), v(MOM(L) > MOM(L - 1), MOM(L) < MOM(L - 1)), v(end(MACD) > end(SIG), end(MACD) < end(SIG)),
    v(px < e50 && SK(L) < 20 && SD(L) < 20 && SK(L) > SD(L), px > e50 && SK(L) > 80 && SD(L) > 80 && SK(L) < SD(L)), v(WR(L) < -80 && WR(L) > WR(L - 1), WR(L) > -20 && WR(L) < WR(L - 1)), v(px > e50 && bear(L) < 0 && bear(L) > bear(L - 1), px < e50 && bull(L) > 0 && bull(L) < bull(L - 1)), v(UO > 70, UO < 30)];
  return { rsi: RSI[L], stk: K(L), std: Dd(L), srk: SK(L), cci: CCI(L), adx: end(ADX), pdi: P, ndi: M, ao: a0 / px * 100, macd: end(MACD) / px * 100, macs: end(SIG) / px * 100, wr: WR(L), uo: UO, bbp: (bull(L) + bear(L)) / px * 100, atr: end(RMA(TR, 14)) / px * 100, e200: end(EMA(C, 200)), s200: SMA(C, 200), hma: HMA, vwma: VWMA, nm: mas.length, no: osc.length, rtm: mean(mas), rto: mean(osc), rt: (mean(mas) + mean(osc)) / 2 };
}

module.exports = async (S, L) => {
  /* three visitors at a time, so that the file stays quick */
  const lanes = [], lane = f => lanes.push(f().catch(e => ok('the check ran to its end', false, e.stack)));
  const { ok } = L, now = () => Date.now() / 1000;
  const rows = p => p.evaluate(() => [...document.querySelectorAll('.pm-scx tr[data-s]')].map(r => ({ s: r.dataset.s, v: [...r.children].slice(1, -1).map(c => c.textContent.trim()) })));
  const heads = p => p.evaluate(() => [...document.querySelectorAll('.pm-scx th [data-k]')].map(b => b.dataset.k).slice(1));
  const status = p => p.evaluate(() => document.querySelector('.pm-scx-st').textContent);
  const esc = async p => { await p.keyboard.press('Escape'); await p.waitForTimeout(60); };
  const T = (p, k, v) => p.evaluate(([k, v]) => PRO.app.T(k, v), [k, v]);
  const idle = p => p.waitForFunction(() => PRO._scr2.Q.busy === 0 && !PRO._scr2.Q.list.length && !document.querySelector('.pm-scx-w'), null, { timeout: 30000 });
  const open = async p => { await p.evaluate(() => PRO.screener()); await p.waitForSelector('.pm-scx tr[data-s]'); };

  /* ---- 1. laptop, Persian: the numbers */
  lane(async () => { const { page, ctx } = await S.open({ lang: 'fa', ls: { ek_pro_scr2: JSON.stringify({ m: 'crypto', tab: 'ov', cols: { ov: ['c', 'p', 'q', 'rv', 'vr', 'rt', 'rsi', 'pw', 'tr'], pf: ['c', 'pm'] }, f: [], k: 'q', d: -1, scr: 'u:0', mine: [{ n: 'قدیمی', f: [{ k: 'rsi', op: 'lt', a: 30 }], k: 'rsi', d: 1, tab: 'ov', cols: ['c', 'rsi'] }] }), ek_pro_scrtech2: '{"BTC":{}}' } });
    for (const c of ['BTC', 'ETH', 'PEPE', 'SOL', 'XRP']) for (const tf of [DAY, 14400]) {
      const B = L.bars(c, tf, 0, now(), 1000), x = await page.evaluate(b => PRO._scr2.tech(b), B), r = rules(B), bad = Object.keys(r).filter(k => !near(x[k], r[k], 1e-7));
      ok(`${c} ${tf === DAY ? '1D' : '4h'}: 26 votes and ${Object.keys(r).length - 3} figures as TradingView's rules give them`, !bad.length && r.nm === 15 && r.no === 11, bad.map(k => [k, x[k], r[k]]));
    }
    ok('rating names at ±0.1 and ±0.5', (await page.evaluate(() => [0.51, 0.5, 0.11, 0.1, -0.1, -0.11, -0.5, -0.51].map(PRO._scr2.rateOf))).join() === 'sb,b,b,n,n,s,s,ss');
    const few = await page.evaluate(b => PRO._scr2.tech(b), L.bars('BTC', DAY, now() - 40 * DAY, now())); ok('a young market votes with what it has, and shows no figure it cannot have', few.e200 == null && few.nm < 15 && few.rsi > 0 && few.rt != null, few.nm);
    await S.tool(page, await T(page, 'screenerBtn')); await page.waitForSelector('.pm-scx tr[data-s]'); await idle(page); await page.waitForTimeout(700);
    ok('an old saved state: its own column set stays, an untouched one becomes the new one, its screens are kept', await page.evaluate(() => { const s = PRO._scr2.state(); return s.cols.ov.join() === PRO._scr2.TABS.ov.join() && s.cols.pf.join() === 'c,pm' && s.mine[0].n === 'قدیمی' && !localStorage.getItem('ek_pro_scrtech2'); }));
    const H = await heads(page), R = await rows(page); ok('the overview: 24-hour and today\'s change, relative volume, market cap, rating', H.join() === 'c,p24,p,q,rv,mc,rt,rsi,pw,pm', H);
    ok('the biggest volume is first', R.length > 8 && R.every((r, i) => !i || L.day(r.s).v * L.day(r.s).c <= L.day(R[i - 1].s).v * L.day(R[i - 1].s).c * 1.03), R.slice(0, 4).map(r => r.v[3]));
    const bad = []; for (const r of R.slice(0, 8)) {
      const B = L.bars(r.s, DAY, 0, now(), 1000), d = L.day(r.s), t = now(), at = n => B.filter(b => b.t <= t - n * DAY).pop().o, f = x => parseFloat(x.replace(/[+%×,]/g, '')), x = rules(B), e = { p24: (d.c / d.o - 1) * 100, rv: d.v / (B.slice(-11, -1).reduce((a, b) => a + b.v, 0) / 10), rsi: x.rsi, pw: (d.c / at(7) - 1) * 100, pm: (d.c / at(30) - 1) * 100 };
      for (const k in e) if (Math.abs(f(r.v[H.indexOf(k)]) - e[k]) > (k === 'rv' ? 0.35 : 0.2)) bad.push([r.s, k, r.v[H.indexOf(k)], e[k].toFixed(2)]);
    }
    ok('on screen: change, relative volume (24 h ÷ 10 full days), RSI, 1 week, 1 month, recomputed', !bad.length, bad);
    ok('only the rows on screen were read, not all 712', await page.evaluate(() => Object.keys(PRO._scr2.TK['1d']).length) < 45, page.asked.binance); await S.shot(page, 'scr_fa');
    /* a filter reads everything it needs and says what is missing meanwhile */
    await page.fill('.pm-sxq', 'ap'); await page.waitForTimeout(300); page.hosts.binance = { delay: 1500 }; await page.click('[data-fk="rsi"]'); await page.click('.pm-scx-qk .pm-chip >> nth=2'); await page.waitForTimeout(500); const st = await status(page);
    ok('while a filter reads, the line above says how many markets are left', /[۰-۹]+ بازار دیگر/.test(st), st); await S.shot(page, 'scr_fa_reading'); page.hosts.binance = null;
    await page.waitForFunction(() => PRO._scr2.Q.busy === 0 && !PRO._scr2.Q.list.length, null, { timeout: 40000 }); await page.waitForTimeout(800);
    const all = await page.evaluate(() => { const o = PRO._scr2, d = o.TK['1d']; const my = Object.keys(d).filter(s => /AP/.test(s)); return { n: my.length, hit: my.filter(s => d[s].x && d[s].x.rsi > 70).length }; }), st2 = await status(page), num = x => +(/^[۰-۹]+/.exec(x) || ['0'])[0].replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776);
    ok('when all are read the count is the true one and nothing is said to be missing', all.n > 8 && num(st2) === all.hit && !/خوانده نشده|دیگر را/.test(st2), [all, st2]);
    await page.click('.pm-sxpill.on [data-fx]'); await page.fill('.pm-sxq', ''); await page.waitForTimeout(300);
    /* thousands of rows: only those on screen are in the page; the order holds to the last row */
    const dom = await page.evaluate(async () => { const w = document.querySelector('.pm-scx .pm-sxw'), n = document.querySelectorAll('.pm-scx tr[data-s]').length, t = performance.now(); for (let i = 1; i <= 20; i++) { w.scrollTop = w.scrollHeight * i / 20; await new Promise(r => requestAnimationFrame(r)); } await new Promise(r => setTimeout(r, 100)); const th = document.querySelector('.pm-scx th').getBoundingClientRect(), b = w.getBoundingClientRect(), td = document.querySelector('.pm-scx tr[data-s] td').getBoundingClientRect(); w.scrollLeft = -40; return { n, ms: performance.now() - t, head: Math.abs(th.top - b.top) < 3, col: Math.abs(td.right - b.right) < 4, last: [...document.querySelectorAll('.pm-scx tr[data-s]')].pop().dataset.s }; });
    ok('scrolling through 712 rows keeps a small page, the head and the first column in place', dom.n < 40 && dom.head && dom.col, dom);
    /* numbers in Persian digits, with M; another column on the right-hand side; a crossing */
    ok('typed numbers', await page.evaluate(() => [['۲٫۵', 2.5], ['-۱٬۰۰۰', -1000], ['10M', 1e7], ['١٫٥k', 1500], ['−3%', -3], ['abc', NaN], ['', NaN]].every(([a, b]) => Object.is(PRO._scr2.num(a), b))));
    await page.click('[data-fk="q"]'); await page.fill('.pm-sxfv input', 'الف'); const okOff = await page.isDisabled('.pm-sxfp [data-ok]'), hint = await page.textContent('.pm-scx-n'); await page.fill('.pm-sxfv input', '۱۰۰M'); const hit = await page.textContent('.pm-scx-n'); await S.shot(page, 'scr_fa_filter'); await page.click('.pm-sxfp [data-ok]'); await page.waitForTimeout(150);
    const R2 = await rows(page); ok('a wrong number is told, a right one shows its matches before it is applied', okOff && /عدد/.test(hint) && /[۰-۹]/.test(hit) && num(await status(page)) === num(hit) && R2.every(r => /M$/.test(r.v[3]) && parseFloat(r.v[3]) > 100), [hint, hit, await status(page)]);
    const P = await page.evaluate(() => { const o = PRO._scr2, r = Object.assign(o.row('BTC'), { rsi: 50 }); r.e50 = 10; r.e200 = 9; r.pv = Object.assign({}, r.pv, { e50: 8, e200: 9 }); return [o.pass(r, { k: 'e50', op: 'gt', r: 'e200' }), o.pass(r, { k: 'e50', op: 'cu', r: 'e200' }), o.pass(r, { k: 'e50', op: 'cd', r: 'e200' }), o.pass(r, { k: 'rsi', op: 'nb', a: 200, b: 300 }), o.pass(r, { k: 'rsi', op: 'bt', a: 300, b: 200 }), o.pass({ s: 'NOPE1', c: 1 }, { k: 'rsi', op: 'gt', a: 1 })]; });
    ok('above, crossing, outside, between; a market not read is «not known», neither in nor out', JSON.stringify(P) === '[1,1,0,1,0,null]', P);
    /* save, change, rename without losing the window, delete and undo */
    await page.click('.pm-scx [data-a="scr"]'); await page.click('.pm-menu .pm-mi >> nth=0'); if (await page.$('.pm-sxfp input[maxlength]')) { await page.fill('.pm-sxfp input[maxlength]', 'حجم بالا'); await page.keyboard.press('Enter'); } await page.waitForTimeout(150);
    ok('naming a screen happens inside the screener', await page.evaluate(() => !!document.querySelector('.pm-scx') && !document.querySelector('.pm-menu')));
    await page.click('[data-k="p24"]'); await page.waitForTimeout(100); ok('a saved screen that was changed carries a dot', !!(await page.$('.pm-scx-dot')));
    await page.click('.pm-scx [data-a="scr"]'); await page.click('.pm-menu .pm-mi:has-text("' + await T(page, 'sxDel') + '")'); await page.click('.pm-tbtn'); await page.waitForTimeout(100); ok('a deleted screen comes back with undo', await page.evaluate(() => PRO._scr2.state().mine.length >= 1 && PRO._scr2.state().scr.indexOf('u:') === 0));
    /* keys, selection, star, Escape */
    await page.click('.pm-scx [data-a="clr"]'); await page.focus('.pm-scx .pm-sxw'); for (const k of ['ArrowDown', 'ArrowDown', 'Space', 'End', 'Space']) await page.keyboard.press(k); await page.waitForTimeout(150);
    ok('arrows, End and Space select rows; a bar offers what to do with them', await page.evaluate(() => !document.querySelector('.pm-scx-bar').hidden && document.querySelectorAll('.pm-scx-bar [data-b]').length === 5 && !!document.querySelector('tr.cur.sel')));
    await S.shot(page, 'scr_fa_sel'); await page.click('[data-b="only"]'); await page.waitForTimeout(100); ok('«only these» shows the two', (await rows(page)).length === 2); const star = (await rows(page))[0].s; await page.click('[data-b="star"]');
    ok('they go into the watchlist', await page.evaluate(s => JSON.parse(localStorage.getItem('ek_watch') || '[]').includes(s), star)); await page.click('[data-b="x"]');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.pm-sxtop [data-a="csv"]')]), csv = require('fs').readFileSync(await dl.path(), 'utf8').split('\n'); ok('the CSV holds every row', csv.length > 700 && csv[1].split(',').length === H.length + 1, [csv.length, csv[1]]);
    await page.click('[data-hm="rsi"]'); await page.click('.pm-menu .pm-mi:has-text("' + await T(page, 'scx_mvb') + '")'); ok('a column moves', (await heads(page)).join().includes('rsi,rt')); await page.click('[data-hm="rsi"]'); await page.click('.pm-menu .pm-mi:has-text("' + await T(page, 'scx_rmc') + '")'); ok('…and goes', !(await heads(page)).includes('rsi'));
    await page.click('.pm-scx [data-a="cols"]'); await page.fill('.pm-scx-cp input', 'rsi'); await page.waitForTimeout(100); await S.shot(page, 'scr_fa_cols'); await page.click('.pm-scx-cp [data-ck="rsi"]'); await esc(page); ok('the column picker finds and adds; Escape closes only the picker', (await heads(page)).includes('rsi') && !!(await page.$('.pm-scx')) && !(await page.$('.pm-menu')));
    /* the timeframe of the technicals */
    await page.click('.pm-scx [data-a="tf"]'); await S.shot(page, 'scr_fa_tf'); await page.click('.pm-scx-tm .pm-mi >> nth=6'); await idle(page); await page.waitForTimeout(700); const h4 = await heads(page), r4 = (await rows(page))[2], b4 = L.bars(r4.s, 14400, 0, now(), 1000); ok('4-hour RSI after choosing 4 hours', Math.abs(parseFloat(r4.v[h4.indexOf('rsi')]) - rules(b4).rsi) < 0.6, [r4.s, r4.v[h4.indexOf('rsi')], rules(b4).rsi]);
    /* closed and opened again after a reload: the kept candles are used, only the new ones are asked for */
    await esc(page); ok('Escape closes the window', !(await page.$('.pm-scx'))); const had = await page.evaluate(() => Object.keys(PRO._scr2.TK['4h'])); await page.reload(); await page.waitForFunction(() => window.PRO && PRO.app && PRO.app.cells().length && PRO.app.cells()[0].bars.length > 100); const lims = []; page.on('request', q => { const m = /klines\?symbol=(\w+?)USDT&interval=(\w+)&limit=(\d+)/.exec(q.url()); if (m && m[1] !== 'BTC') lims.push(m.slice(1, 4).join(' ')); });
    await open(page); await idle(page); ok('after a reload everything is as it was left, from this browser\'s own candles', (await heads(page)).join() === h4.join() && await page.evaluate(() => PRO._scr2.state().tf) === '4h' && had.length > 10 && !lims.filter(x => / 1000$/.test(x) && had.includes(x.split(' ')[0])).length, [had.length, lims.slice(0, 5)]);
    await page.click('.pm-scx tr[data-s="SOL"] .pm-scx-nm').catch(() => page.click('.pm-scx tr[data-s] .pm-scx-nm')); await page.waitForTimeout(200); ok('a row opens its chart', !(await page.$('.pm-scx')) && (await page.evaluate(() => PRO.app.active().cfg.sym)) !== 'BTC'); await ctx.close(); });

  /* ---- 2. the other markets, no source, light theme */
  const tg = [/tgju\.org/, u => { if (/ajax/.test(u.pathname)) return { current: { price_dollar_rl: { p: '1,850,000', h: '1,860,000', l: '1,840,000', dp: 0.5, dt: 'high', ts: new Date(Date.now() + 126e5).toISOString().slice(0, 19).replace('T', ' ') } } }; const t = [], o = [], h = [], l = [], c = [], v = []; L.bars('IRUSD', DAY, now() - 500 * DAY, now()).forEach(b => { t.push(b.t); o.push(b.o * 1e4); h.push(b.h * 1e4); l.push(b.l * 1e4); c.push(b.c * 1e4); v.push(0); }); return { s: 'ok', t, o, h, l, c, v }; }];
  lane(async () => { const { page, ctx } = await S.open({ lang: 'fa', more: { tg } }); const fxB = L.bars('EURUSD', DAY, now() - 900 * DAY, now()).map(b => [b.t - 7200, b.o / 100, b.h / 100, b.l / 100, b.c / 100, b.v]), yr = t => String(new Date(t * 1000).getUTCFullYear()), z = fxB[fxB.length - 1];
    await page.route(/\/data\/(fxo|last\.json)/, r => { const u = new URL(r.request().url()), y = /1d\/(\d{4})\.json/.exec(u.pathname), J = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (/last\.json/.test(u.pathname)) return J({ p: { FX_EURUSD: [Math.floor(now()) - 600, z[4], z[1], z[2], z[3]] } }); if (/index/.test(u.pathname)) return J({ t: 1, s: { EURUSD: { '1d': [fxB[0][0], z[0], fxB.length] } } }); return y && /EURUSD/.test(u.pathname) ? J(fxB.filter(b => yr(b[0]) === y[1])) : r.fulfill({ status: 404, body: '{}' }); });
    const past = await page.evaluate(() => PRO.history('FX_EURUSD', '1d', Date.now() - 700 * 864e5, Date.now()).then(b => b.length, e => String(e))); ok('past candles of a forex pair can be asked for (they always failed)', past > 650, past);
    await open(page); const seen = {};
    for (const m of ['perp', 'gm', 'com', 'fx', 'dom', 'iran', 'irt', 'watch']) {
      const name = m === 'iran' ? await T(page, 'scr_iran') : m === 'watch' ? await T(page, 'myList') : await T(page, 'scx_m_' + m); await page.click('.pm-scx [data-a="mk"]'); await page.click('.pm-scx-mm .pm-mi:has-text("' + name + '")'); await page.waitForTimeout(1200); await idle(page).catch(() => { });
      await page.waitForTimeout(700); const one = { gm: 'GM_AAPL', iran: 'IR_USD', fx: 'FX_EURUSD' }[m]; if (one) await page.waitForFunction(s => document.querySelector('tr[data-s=' + s + ']'), one, { timeout: 12000 }).then(() => idle(page)).then(() => page.waitForTimeout(700)).catch(() => { }); seen[m] = { h: await heads(page), r: await rows(page), st: await status(page) }; await S.shot(page, 'scr_m_' + m);
    }
    const eu = seen.fx.r.find(r => r.s === 'FX_EURUSD'), eB = fxB.map(b => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: 0 })); ok('forex: the pair\'s RSI from the site\'s own candles', eu && Math.abs(parseFloat(eu.v[seen.fx.h.indexOf('rsi')]) - rules(eB).rsi) < 0.05, [eu, rules(eB).rsi]); const no = ['p24', 'q', 'rv', 'mc']; ok('perpetual futures: volume, change, rating; today\'s change from the contract\'s own day', seen.perp.r.length > 8 && seen.perp.h.includes('rv') && seen.perp.r.slice(0, 6).every(r => r.v.every((x, i) => x !== '' && (x !== '—' || seen.perp.h[i] === 'mc'))), seen.perp.r[0]);
    const spx = seen.gm.r.find(r => r.s === 'GM_AAPL'), J = JSON.parse(require('fs').readFileSync(L.ROOT + '/data/markets/AAPL.json', 'utf8')).bars.map(b => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] || 0 }));
    ok('shares: RSI from the site\'s own daily file; no 24-hour column and no «volume in dollars» of an index', spx && !['p24', 'q', 'av'].some(k => seen.gm.h.includes(k)) && Math.abs(parseFloat(spx.v[seen.gm.h.indexOf('rsi')]) - rules(J.slice(-1000)).rsi) < 0.02, [spx, rules(J.slice(-1000)).rsi]);
    ok('forex, metals, dominance and Iran show only columns they have', ['fx', 'com', 'dom', 'iran'].every(m => no.every(k => !seen[m].h.includes(k))), seen.fx.h);
    ok('Iran: the dollar in toman with its technicals', seen.iran.r.some(r => r.s === 'IR_USD' && /185,000/.test(r.v[0]) && /[\d.]+/.test(r.v[seen.iran.h.indexOf('rsi')])), seen.iran.r[0]); ok('the watchlist is a market too', seen.watch.r.some(r => r.s === 'BTC') && seen.irt.r.length > 8, seen.watch.r.length);
    await esc(page); await page.evaluate(() => document.querySelector('#pm-theme').click()); await page.evaluate(() => { PRO._scr2.state().m = 'crypto'; }); await open(page); await idle(page); await page.waitForTimeout(600); await S.shot(page, 'scr_light'); await ctx.close(); });
  lane(async () => { const by = [/api\.bybit\.com/, u => { const cat = u.searchParams.get('category'); if (/time$/.test(u.pathname)) return { retCode: 0 }; if (/tickers/.test(u.pathname)) return { retCode: 0, result: { list: ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'ADA'].map(c => { const d = L.day(c); return { symbol: c + 'USDT', lastPrice: '' + d.c, prevPrice24h: '' + d.o, highPrice24h: '' + d.h, lowPrice24h: '' + d.l, turnover24h: '' + d.v * d.c, volume24h: '' + d.v }; }) } }; if (/kline/.test(u.pathname) && cat === 'spot') { const c = u.searchParams.get('symbol').replace('USDT', ''); return { retCode: 0, result: { list: L.bars(c, DAY, 0, now(), 1000).reverse().map(b => [b.t * 1000 + '', b.o + '', b.h + '', b.l + '', b.c + '', b.v + '']) } }; } return 404; }];
    const { page, ctx } = await S.open({ lang: 'en', hosts: { binance: 451, fapi: 451 }, more: { by }, wait: false }); await page.waitForFunction(() => window.PRO && PRO.screener && PRO.app && PRO._wlh && document.querySelector('#pm-xt')); await page.waitForTimeout(1500); await open(page); await page.waitForTimeout(3500);
    const note = await page.textContent('.pm-scx-note'), R = await rows(page), H = await heads(page), b = R.find(r => r.s === 'BTC'); ok('Binance refuses (451): Bybit\'s figures under Bybit\'s name', /Bybit/.test(note) && b && Math.abs(parseFloat(b.v[H.indexOf('rsi')]) - rules(L.bars('BTC', DAY, 0, now(), 1000)).rsi) < 0.3, [note, b]); await S.shot(page, 'scr_en_451'); await ctx.close(); });
  await Promise.all(lanes); lanes.length = 0;

  /* ---- 3. four languages, two widths */
  for (const lang of ['fa', 'ckb', 'ar', 'en']) for (const w of [1366, 390]) {
    if (lanes.length >= 3) { await Promise.all(lanes); lanes.length = 0; } lane(async () => {
    const { page, ctx } = await S.open({ lang, w }); await open(page); await idle(page); await page.waitForTimeout(500); const s = await S.sane(page);
    const cut = await page.evaluate(() => { const o = []; document.querySelectorAll('.pm-scx th [data-k] span,.pm-scx td bdi,.pm-scx td .pm-sxrt').forEach(e => { const c = e.closest('th,td').getBoundingClientRect(), r = e.getBoundingClientRect(); if (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 1 || r.bottom > c.bottom + 1) o.push(e.textContent); }); const m = document.querySelector('.pm-scx .pm-sxw').getBoundingClientRect(); return { o: o.slice(0, 5), tab: Math.round(m.height) }; });
    ok(`[${lang} ${w}] no raw word, nothing cut or outside, room for the table`, !s.keys.length && !s.out && !s.cut.length && !cut.o.length && cut.tab > 330, [s, cut]); await S.shot(page, `scr_${lang}_${w}`);
    if (w > 600) {
      const wide = await page.evaluate(async () => {
        const o = PRO._scr2, c = o.state(); c.cols.my = Object.keys(o.F); document.querySelector('[data-tab=my]').click(); await new Promise(r => setTimeout(r, 120));
        const n = document.querySelectorAll('.pm-scx th').length, b = [...document.querySelectorAll('.pm-scx th [data-k] span')].filter(e => { const x = e.closest('th').getBoundingClientRect(), y = e.getBoundingClientRect(); return y.left < x.left || y.right > x.right || y.top < x.top || y.bottom > x.bottom + 1; }).map(e => e.textContent);
        document.querySelector('[data-tab=ov]').click(); return { n, b };
      });
      ok(`[${lang}] all ${wide.n - 2} columns at once: every name fits its head`, wide.n > 60 && !wide.b.length, wide);
    }
    await page.click('[data-fk="rt"], [data-fk="rsi"]'); await page.waitForTimeout(100); const p = await S.sane(page, '.pm-menu'); ok(`[${lang} ${w}] the filter box fits`, !p.keys.length && !p.out && !p.cut.length, p); if (w < 600) await S.shot(page, `scr_${lang}_${w}_f`); await ctx.close(); });
  }
  await Promise.all(lanes);
};
