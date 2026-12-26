/* Author: Omid Dabbaghchi Mokri
   «بک‌تست» / Backtest, item 0 of the Tools menu, and the Strategy Tester at the foot of /market/ (stester.js, stopt.js, backtest.js).
   Every figure on screen is worked out a second time here by sim(), written from TradingView's own description of its broker
   emulator and not from the site's code: signal at a close → fill at the next open; inside a candle open → nearer extreme →
   farther extreme → close; percentages of the position; closed and open trades apart. */
const fs = require('fs');

/* ---------------------------------------------------------------- the second implementation */
function ema(v, n) { const o = Array(v.length).fill(null); let s = 0; for (let i = 0; i < v.length; i++) { if (i < n) { s += v[i]; if (i === n - 1) o[i] = s / n; } else o[i] = o[i - 1] + (v[i] - o[i - 1]) * 2 / (n + 1); } return o; }
function emaCross(B, a, b) { const c = B.map(x => x.c), f = ema(c, a), s = ema(c, b); return B.map((_, i) => !i || s[i - 1] == null ? 0 : f[i - 1] <= s[i - 1] && f[i] > s[i] ? 1 : f[i - 1] >= s[i - 1] && f[i] < s[i] ? -1 : 0); }
function rsiSig(B, n, lo, hi) {
  let g = 0, l = 0; const r = B.map(() => null);
  for (let i = 1; i < B.length; i++) { const d = B[i].c - B[i - 1].c, u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= n) { g += u / n; l += w / n; } else { g += (u - g) / n; l += (w - l) / n; } if (i >= n) r[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
  return B.map((_, i) => !i || r[i - 1] == null ? 0 : r[i - 1] < lo && r[i] >= lo ? 1 : r[i - 1] > hi && r[i] <= hi ? -1 : 0);
}
/* c: { bal, pct | cash | qty, fee (%), feeOrd (cash an order), slip (%), sl, tp (%), pyr, from (first bar traded) } */
function sim(B, sig, c) {
  let cash = c.bal, lots = [], side = 0, fees = 0; const T = [], eq = [], fee = (q, p) => c.feeOrd != null ? c.feeOrd : q * p * c.fee / 100, slip = (c.slip || 0) / 100;
  const val = p => cash + lots.reduce((s, x) => s + x.q * (p - x.p) * side, 0), touch = p => lots.forEach(x => { x.hi = Math.max(x.hi, p); x.lo = Math.min(x.lo, p); });
  let hi = c.bal, ddIn = 0; const low = p => { ddIn = Math.max(ddIn, hi - val(p)); };
  const exit = (p, t, i, mkt) => { touch(p); low(p); const x = mkt ? p * (1 - side * slip) : p, Q = lots.reduce((s, y) => s + y.q, 0), f = fee(Q, x); lots.forEach(y => { const pnl = y.q * (x - y.p) * side - y.f - f * y.q / Q; T.push({ side, p: y.p, x, q: y.q, i0: y.i, i1: i, t0: y.t, t1: t, pnl, pct: pnl / (y.q * y.p) * 100, hi: y.hi, lo: y.lo, f: y.f + f * y.q / Q }); }); cash += lots.reduce((s, y) => s + y.q * (x - y.p) * side, 0) - f; fees += f; lots = []; side = 0; hi = Math.max(hi, cash); ddIn = Math.max(ddIn, hi - cash); };
  const enter = (d, p, t, i) => { const E = val(p), x = p * (1 + d * slip), q = (c.cash ? c.cash : c.qty ? c.qty * x : E * c.pct / 100) / x; if (q * x > E - lots.reduce((s, y) => s + y.q * y.p, 0) + 1e-6) return; const f = fee(q, x); cash -= f; fees += f; side = d; lots.push({ q, p: x, t, i, f, hi: x, lo: x }); };
  const avg = () => lots.reduce((s, y) => s + y.q * y.p, 0) / lots.reduce((s, y) => s + y.q, 0);
  for (let i = c.from || 0; i < B.length; i++) {
    const b = B[i], stop = () => c.sl ? avg() * (1 - side * c.sl / 100) : null, goal = () => c.tp ? avg() * (1 + side * c.tp / 100) : null;
    if (side) { const s = stop(), g = goal(); touch(b.o); low(b.o); if (s != null && (b.o - s) * side <= 0) exit(b.o, b.t, i, true); else if (g != null && (b.o - g) * side >= 0) exit(b.o, b.t, i, false); }
    const d = i > (c.from || 0) ? sig[i - 1] : 0;
    if (d) { if (side && side !== d) exit(b.o, b.t, i, true); if (!side || lots.length < (c.pyr || 1)) enter(d, b.o, b.t, i); }
    const P = Math.abs(b.h - b.o) < Math.abs(b.o - b.l) ? [b.o, b.h, b.l, b.c] : [b.o, b.l, b.h, b.c];
    for (let k = 1; k < 4 && side; k++) {
      const s = stop(), g = goal(), hitS = s != null && (P[k] - s) * side <= 0, hitG = g != null && (P[k] - g) * side >= 0;
      if (hitS) exit(s, b.t, i, true); else if (hitG) exit(g, b.t, i, false); else { touch(P[k]); low(P[k]); }
    }
    eq.push({ t: b.t, e: val(b.c) }); hi = Math.max(hi, val(b.c));
  }
  const last = B[B.length - 1], W = T.filter(x => x.pnl > 0), L = T.filter(x => x.pnl < 0), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  let pk = c.bal, dd = 0; eq.forEach(x => { pk = Math.max(pk, x.e); dd = Math.max(dd, pk - x.e); });
  /* calendar months (UTC), 2 % a year risk-free, population deviation */
  const M = new Map(); eq.forEach(x => M.set(new Date(x.t * 1000).toISOString().slice(0, 7), x.e)); let p0 = c.bal; const R = [...M.values()].map(e => { const r = e / p0 - 1; p0 = e; return r; }), mean = sum(R, x => x) / R.length, sd = Math.sqrt(sum(R, x => (x - mean) ** 2) / R.length), dn = Math.sqrt(sum(R, x => Math.min(0, x - 0.02 / 12) ** 2) / R.length);
  const first = T.length ? T[0].i0 : lots.length ? lots[0].i : c.from || 0;
  return { T, open: lots.length, openPnl: lots.length ? sum(lots, y => y.q * (last.c - y.p) * side - y.f) : 0, tot: val(last.c) - c.bal, net: sum(T, x => x.pnl), gp: sum(W, x => x.pnl), gl: -sum(L, x => x.pnl), win: T.length ? W.length / T.length * 100 : null, fees, dd, ddIn, sharpe: (mean - 0.02 / 12) / sd, sortino: (mean - 0.02 / 12) / dn, months: R.length, bh: c.bal * (last.c / B[first].o - 1) };
}
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6) * Math.max(1, Math.abs(b));
const numOf = s => parseFloat(String(s).replace(/[−–]/g, '-').replace(/[, ]/g, '').replace(/[^\d.+-].*$/, ''));

module.exports = async (S, L) => {
  const ok = L.ok, take = page => page.evaluate(() => { const R = PRO.stester.result(); return !R || !R.acct ? { err: R && R.err } : { bars: R.bars, all: R.all, m: { ...R.m, st: { sharpe: R.m.st.sharpe, sortino: R.m.st.sortino, per: R.m.st.per, pern: R.m.st.pern } }, cfg: R.cfg, start: R.acct.start, id: R.id, miss: R.miss, fees: R.acct.fees }; });
  const ready = (page, k) => page.waitForFunction(k => { const R = PRO.stester.result(), c = PRO.app.active(); return R && !R.busy && (R.acct || R.err) && (!k || R.key.indexOf(k) === 0) && R.cell === c; }, k || '', { timeout: 15000 });
  /* the figures a person reads: label → text of the «all» column (or of the tile) */
  const read = (page, tab) => page.evaluate(async tab => { document.querySelector('.pm-sttab[data-t="' + tab + '"]').click(); await new Promise(f => setTimeout(f, 60)); const o = {}; document.querySelectorAll('.pm-stb tr[data-r]').forEach(r => { o[r.getAttribute('data-r')] = r.children[1].querySelector('.pm-num') ? r.children[1].querySelector('.pm-num').textContent : r.children[1].textContent; }); if (tab === 'ov') o.tiles = [...document.querySelectorAll('.pm-stk')].map(t => [...t.querySelectorAll('.pm-num')].map(x => x.textContent)); return o; }, tab);
  const apply = async (page, vals, prop) => { await page.click('#pm-st [data-a="set"]'); await page.waitForSelector('.pm-stset'); if (prop) await page.click('[data-tb="pr"]'); for (const k in vals) { const q = '.pm-stset [name="' + k + '"]'; if (await page.evaluate(q => document.querySelector(q).tagName, q) === 'SELECT') await page.selectOption(q, String(vals[k])); else await page.fill(q, String(vals[k])); } await page.click('.pm-stset [type="submit"]'); await page.waitForTimeout(250); };

  {
    const { page, ctx } = await S.open({ lang: 'fa' });
    /* ---- 1. the item opens the docked tester, not the indicators' window; one click runs a strategy */
    await S.tool(page, 0);
    const e = await page.evaluate(() => { const s = document.querySelector('#pm-st'); return { modal: !!document.querySelector('.pm-modal'), show: !!s && !s.hidden, h: s && s.getBoundingClientRect().height, picks: document.querySelectorAll('.pm-bkp').length, text: (document.querySelector('.pm-bk0h p') || {}).textContent, on: document.querySelector('#pm-bt-st').classList.contains('on') }; });
    ok('Tools › Backtest opens the tester under the chart, with a line that explains it and ready strategies', !e.modal && e.show && e.h > 150 && e.picks >= 8 && /BTC/.test(e.text) && e.on, e); await S.shot(page, 'bt_empty');
    await page.click('.pm-bkp[data-st="macross"]'); await ready(page);
    let D = await take(page), B = D.bars, c = { bal: 10000, pct: 10, fee: 0.1 }, X = sim(B, emaCross(B, 9, 21), c);
    ok('one click on «EMA cross»: the same trades as a second engine finds', D.m && D.m.tr.length === X.T.length && X.T.length > 10 && X.T.every((t, i) => { const r = D.m.tr[i]; return r.t.side === t.side && r.t.t0 === t.t0 && r.t.t1 === t.t1 && near(r.t.entry, t.p) && near(r.t.exit, t.x) && near(r.t.pnl, t.pnl) && near(r.t.pct, t.pct); }), { here: X.T.length, page: D.m && D.m.tr.length });
    const at = new Map(B.map((b, i) => [b.t, i])), sg = emaCross(B, 9, 21);
    ok('every entry stands at the open of the candle after its signal', D.m.tr.every(r => { const i = at.get(r.t.t0); return near(r.t.entry, B[i].o) && sg[i - 1] === r.t.side; }));
    ok('run-up and drawdown of a trade stop where the trade ends (not at the rest of its last candle)', X.T.every((t, i) => near(D.m.tr[i].ru, (t.side > 0 ? t.hi - t.p : t.p - t.lo) * t.q) && near(D.m.tr[i].dd, (t.side > 0 ? t.p - t.lo : t.hi - t.p) * t.q)));
    const ov = await read(page, 'ov'), pf = await read(page, 'perf'), rr = await read(page, 'rr'), Z = ov.tiles;
    ok('total P&L counts the open trade too, and equals the end of the equity curve', near(numOf(Z[0][0]), X.tot, 6e-3) && near(D.m.tot, X.tot) && near(D.m.tot, D.m.all.net + D.m.opl), Z[0]);
    ok('win rate, profit factor, trades', near(numOf(Z[3][0]), X.win, 5e-3) && near(numOf(Z[4][0]), X.gp / X.gl, 6e-4) && numOf(Z[2][0]) === X.T.length, [Z[2], Z[3], Z[4]]);
    ok('max drawdown inside the candles, and on closes', near(D.m.ddi, X.ddIn) && near(numOf(Z[1][0]), X.ddIn, 6e-3) && near(D.m.dd, X.dd) && X.ddIn >= X.dd, { page: [Z[1], rr.bk_ddC], here: [X.ddIn, X.dd] });
    ok('net profit, commission, open P&L, buy & hold', near(numOf(pf.st_net), X.net, 6e-3) && near(numOf(pf.st_comm), X.fees, 6e-3) && near(numOf(pf.st_openpl), X.openPnl, 6e-3) && near(numOf(pf.st_bhr), X.bh, 6e-3), [pf.st_net, pf.st_comm, pf.st_openpl, pf.st_bhr, X.bh]);
    ok('Sharpe and Sortino from monthly returns less 2% a year, as TradingView has them', X.months > 20 && near(numOf(rr.bk_sharpe), X.sharpe, 1e-3) && near(numOf(rr.bk_sortino), X.sortino, 1e-3), [rr.bk_sharpe, X.sharpe, rr.bk_sortino, X.sortino, X.months]);
    /* ---- 2. the item with a strategy present shows it straight away; × closes the panel and keeps the strategy */
    await S.tool(page, 0); ok('pressed again with a strategy on the chart, it stays open on its report', await page.evaluate(() => !document.querySelector('#pm-st').hidden && !!document.querySelector('.pm-stb table, .pm-stk') && !document.querySelector('.pm-modal')));
    await page.click('#pm-st [data-a="rm"]'); ok('× closes the panel; the strategy and its marks stay on the chart', await page.evaluate(() => document.querySelector('#pm-st').hidden && PRO.app.active().cfg.strat.id === 'macross' && PRO.app.active().btMarks.length > 20));
    await page.click('#pm-bt-st'); ok('the bottom bar opens it again', await page.evaluate(() => !document.querySelector('#pm-st').hidden));
    /* ---- 3. the list: order, a press goes to the trade, the files */
    await page.click('.pm-sttab[data-t="lt"]'); await page.click('.pm-bks[data-s="pnl"]');
    const byPnl = await page.evaluate(() => [...document.querySelectorAll('.pm-sttr')].slice(0, 6).map(t => +t.getAttribute('data-n')));
    const want = X.T.map((t, i) => [t.pnl, i + 1]).concat(X.open ? [[X.openPnl, X.T.length + 1]] : []).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]);
    ok('the list sorts by profit', JSON.stringify(byPnl) === JSON.stringify(want), { byPnl, want });
    await page.click('.pm-bks[data-s="n"]'); await page.click('.pm-bks[data-s="n"]'); await page.click('.pm-sttr[data-n="3"]'); await page.waitForTimeout(300);
    const go = await page.evaluate(() => { const c = PRO.app.active(), r = c.chart.timeScale().getVisibleRange(), t = PRO.stester.result().m.tr[2].t; return { in: r.from <= t.t0 && r.to >= t.t0, hot: c.btMarks.filter(m => m.size === 2).length, row: document.querySelectorAll('.pm-sttr.on').length }; });
    ok('a press on a trade brings the chart to it and lights its marks', go.in && go.hot === 2 && go.row === 1, go); await S.shot(page, 'bt_list');
    await page.waitForFunction(() => PRO.app.active().bars.length > 1000, null, { timeout: 8000 }).catch(() => { }); await page.waitForTimeout(900);
    const kept = await page.evaluate(() => ({ chart: PRO.app.active().bars.length, test: PRO.stester.result().bars.length, more: !document.querySelector('.pm-bkmo').hidden, sel: document.querySelector('.pm-sttr.on').getAttribute('data-n') }));
    ok('older candles that the chart reads on the way don’t change the test; they are offered', kept.chart > kept.test && kept.test === B.length && kept.more && kept.sel === '3', kept);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pm-st [data-a="csv"]')]), csv = fs.readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '').trim().split('\n').map(l => l.split(','));
    ok('the CSV holds every closed trade, with commission, run-up, drawdown and the running sum', csv.length === X.T.length + 1 && near(+csv[csv.length - 1][csv[0].indexOf('cumulative_pnl')], X.net) && near(+csv[1][csv[0].indexOf('commission')], X.T[0].f) && +csv[1][csv[0].indexOf('drawdown')] >= 0, csv[0].join(','));
    /* a candle closes while the list is being read: the place in it is kept */
    await page.evaluate(() => { document.querySelector('.pm-stb').scrollTop = 200; PRO.app.emit('tick', PRO.app.active(), PRO.app.active().bars[0], true); }); await page.waitForTimeout(700);
    ok('a candle that closes doesn’t throw the reader back to the top', await page.evaluate(() => Math.abs(document.querySelector('.pm-stb').scrollTop - 200) < 3)); await page.click('.pm-bkmo'); await ready(page);
    /* ---- 4. settings: every property against the second engine; Persian digits; wrong input */
    await apply(page, { bal: '۵۰۰۰', size: '۱۰۰۰', szt: 1, fee: '2', feet: 1, slip: '٠٫٠۵', sl: 4, tp: 9 }, true); await ready(page); D = await take(page); B = D.bars;
    X = sim(B, emaCross(B, 9, 21), { bal: 5000, cash: 1000, feeOrd: 2, slip: 0.05, sl: 4, tp: 9 });
    ok('capital, cash per order, cash commission, slippage, stop and target (typed with Persian digits)', D.start === 5000 && D.m.tr.length === X.T.length && near(D.m.all.net, X.net) && near(D.m.ddi, X.ddIn) && near(D.fees, X.fees) && X.T.every((t, i) => near(D.m.tr[i].t.exit, t.x) && near(D.m.tr[i].ru, (t.side > 0 ? t.hi - t.p : t.p - t.lo) * t.q)), { n: [D.m && D.m.tr.length, X.T.length], net: [D.m && D.m.all.net, X.net], dd: [D.m.ddi, X.ddIn] });
    await page.click('#pm-st [data-a="set"]'); await page.click('[data-tb="pr"]'); await page.fill('.pm-stset [name="lev"]', '900'); await page.click('.pm-stset [type="submit"]');
    const bad = await page.evaluate(() => ({ open: !!document.querySelector('.pm-stset'), msg: (document.querySelector('.pm-bkerr') || {}).textContent, mark: !!document.querySelector('[name="lev"][aria-invalid]') })); ok('a value outside its limits is named, not swapped in silence', bad.open && bad.mark && /۱۲۵/.test(bad.msg), bad);
    await S.shot(page, 'bt_settings'); await page.click('.pm-stset [data-x]');
    /* another currency: 5,000 USDT is half of the default, so half of the default there */
    await page.evaluate(() => PRO.app.applySym('BTC_IRT')); await ready(page, 'BTC_IRT'); D = await take(page); ok('the capital goes over to another currency at the same size', D.start === 5e7, D.start);
    await page.evaluate(() => PRO.app.applySym('BTC')); await ready(page, 'BTC|');
    await page.click('#pm-st [data-a="set"]'); await page.click('.pm-stset [data-r]'); await ready(page);
    /* ---- 5. pyramiding, on the RSI strategy */
    await page.evaluate(() => PRO.stester.add(PRO.app.active(), 'rsi')); await ready(page); await apply(page, { pyr: 3 }, true); await ready(page); D = await take(page); B = D.bars; X = sim(B, rsiSig(B, 14, 30, 70), { bal: 10000, pct: 10, fee: 0.1, pyr: 3 });
    ok('pyramiding: each entry is a trade of its own', D.m.tr.length === X.T.length && near(D.m.all.net, X.net) && near(D.m.tot, X.tot) && X.T.some((t, i) => i && t.t1 === X.T[i - 1].t1), { n: [D.m.tr.length, X.T.length], net: [D.m.all.net, X.net] });
    /* ---- 6. dates: the candles before them warm the averages up, trades begin inside them */
    await page.evaluate(() => PRO.stester.add(PRO.app.active(), 'macross')); await page.selectOption('.pm-strng select', 'd90'); await ready(page); await page.waitForTimeout(200); D = await take(page);
    let i0 = D.all.findIndex(b => b.t === D.bars[0].t); X = sim(D.all, emaCross(D.all, 9, 21), { bal: 10000, pct: 10, fee: 0.1, from: i0 });
    ok('last 90 days: averages ready from the first day, no trade before it', D.bars.length >= 90 && D.bars.length <= 92 && i0 > 60 && D.m.tr.length === X.T.length && X.T.length >= 1 && near(D.m.tot, X.tot) && D.m.tr.every(r => r.t.t0 >= D.bars[0].t), { n: D.bars.length, i0, tr: D.m.tr.length });
    ok('a result of few trades says so', await page.evaluate(() => { document.querySelector('.pm-sttab[data-t="ov"]').click(); return /۳۰|کم است/.test((document.querySelector('.pm-bkwarn') || {}).textContent || ''); }));
    await page.selectOption('.pm-strng select', 'custom'); await page.fill('[data-d="from"]', '2026-06-01'); await page.fill('[data-d="to"]', '2026-01-01'); await page.waitForTimeout(300);
    ok('dates the wrong way round are explained', await page.evaluate(() => !!document.querySelector('.pm-bke') && !document.querySelector('.pm-stk')));
    await page.selectOption('.pm-strng select', 'all'); await ready(page); await page.waitForTimeout(300); D = await take(page);
    ok('the entire history reaches the first day of the market', D.bars[0].t === L.LIST0 && D.bars.every((b, i) => !i || b.t - D.bars[i - 1].t === 86400), { n: D.bars.length }); await S.shot(page, 'bt_all');
    /* ---- 7. what is chosen is there after a reload */
    await page.reload(); await page.waitForFunction(() => window.PRO && PRO.stester && PRO.stester.result() && PRO.stester.result().acct, null, { timeout: 20000 });
    ok('strategy, dates and panel are remembered', await page.evaluate(() => PRO.app.active().cfg.strat.id === 'macross' && document.querySelector('.pm-strng select').value === 'all' && !document.querySelector('#pm-st').hidden));
    await page.selectOption('.pm-strng select', 'chart'); await ready(page); await page.waitForTimeout(200);
    /* ---- 8. the optimizer searches 70 % and is judged on the other 30 % */
    await page.click('#pm-st [data-a="opt"]'); await page.waitForSelector('.pm-bko form'); await page.click('.pm-bko [type="submit"]'); await page.waitForSelector('.pm-bkot', { timeout: 20000 }); D = await take(page); B = D.bars;
    const O = await page.evaluate(() => ({ rows: PRO.btOptLast.rows.map(r => ({ q: r.q, a: r.a.netPct, an: r.a.n, b: r.b.netPct, bn: r.b.n })), cut: PRO.btOptLast.cutT, v: document.querySelector('.pm-bkv').textContent, shown: document.querySelectorAll('.pm-bkot tr[data-j]').length }));
    const cut = Math.floor(B.length * 0.7), chk = [0, 5, O.rows.length - 1].map(k => { const r = O.rows[k], s = emaCross(B, r.q.fast, r.q.slow), a = sim(B.slice(0, cut), s, { bal: 10000, pct: 10, fee: 0.1 }), b = sim(B, s, { bal: 10000, pct: 10, fee: 0.1, from: cut }); return near(r.a, a.tot / 100, 1e-6) && near(r.b, b.tot / 100, 1e-5) && r.an === a.T.length && r.bn === b.T.length; });
    ok('the search sees the first 70% only; the last 30% is run apart; ranked by the first', O.cut === B[cut - 1].t && chk.every(Boolean) && O.rows.every((r, i) => !i || r.a <= O.rows[i - 1].a || r.an < 5) && O.rows.length > 30 && O.v.length > 20, { chk, n: O.rows.length, v: O.v }); await S.shot(page, 'bt_opt');
    await page.click('.pm-bkot [data-u="1"]'); await page.waitForTimeout(300); await ready(page);
    ok('«Use» puts that setting on the chart', await page.evaluate(q => JSON.stringify(PRO.app.active().cfg.strat.q) === q && !document.querySelector('.pm-modal'), JSON.stringify(O.rows[1].q)));
    /* ---- 9. other markets */
    for (const s of ['BTC_PERP', 'IR_USD', 'RT_BTC__ETH', 'GM_SPX', 'PEPE']) {
      await page.evaluate(s => PRO.app.applySym(s), s); const gone = await page.evaluate(() => !document.querySelector('.pm-stk')); await ready(page, s + '|'); D = await take(page); const q = await page.evaluate(() => PRO.app.active().cfg.strat.q); X = D.bars && sim(D.bars, emaCross(D.bars, q.fast, q.slow), { bal: D.start, pct: 10, fee: 0.1 });
      ok(`[${s}] the old figures leave at once, the new ones are right`, gone && D.m && D.m.tr.length === X.T.length && near(D.m.tot, X.tot) && near(D.m.ddi, X.ddIn), { n: D.m && D.m.tr.length, tot: D.m && D.m.tot, err: D.err });
    }
    await page.evaluate(() => PRO.app.applySym('FX_EURUSD')); await page.waitForTimeout(100);
    const fxB = L.bars('BTC', 86400, Date.now() / 1000 - 86400 * 600, Date.now() / 1000).map(b => ({ ...b, o: b.o / 45000, h: b.h / 45000, l: b.l / 45000, c: b.c / 45000 }));
    await page.evaluate(B => { const c = PRO.app.active(); c.bars = B; PRO.app.emit('data', c); }, fxB); await ready(page, 'FX_EURUSD|'); D = await take(page); ok('[FX_EURUSD] runs in dollars', D.m && D.m.tr.length > 5 && await page.evaluate(() => /USD/.test(document.querySelector('.pm-stb').textContent)), D.err);
    /* a script's own strategy() line sets the account */
    await page.evaluate(() => { PRO.app.applySym('BTC'); const r = PRO.UP.put(null, { name: 'mine', kind: 'str', src: '//@version=6\nstrategy("mine", overlay=true, initial_capital=2500, default_qty_type=strategy.percent_of_equity, default_qty_value=50, commission_value=0.2)\nn = input.int(9, "Quick")\na = ta.ema(close, n)\nb = ta.ema(close, 21)\nif ta.crossover(a, b)\n    strategy.entry("L", strategy.long)\nif ta.crossunder(a, b)\n    strategy.entry("S", strategy.short)' }); PRO.app.applyScript(PRO.script.strats()[0]); }); await page.waitForTimeout(400); await ready(page, 'BTC|'); D = await take(page); X = D.bars && sim(D.bars, emaCross(D.bars, 9, 21), { bal: 2500, pct: 50, fee: 0.2 });
    ok('a written strategy runs with the capital, size and commission of its strategy() line', D.start === 2500 && D.m.tr.length === X.T.length && Math.abs(D.m.tot / X.tot - 1) < 0.03, { start: D.start, n: D.m && [D.m.tr.length, X.T.length], tot: D.m && [D.m.tot, X.tot], err: D.err });
    /* taller: laid over the whole workspace, so the chart is not squeezed to a strip */
    const big = await page.evaluate(async () => { document.querySelector('#pm-st [data-a="max"]').click(); await new Promise(f => setTimeout(f, 200)); const q = s => document.querySelector(s).getBoundingClientRect(); return { gapT: q('#pm-st').top - q('.pm-top').bottom, gapB: q('.pm-bot').top - q('#pm-st').bottom, cv: q('.pm-steq').height }; }); await S.shot(page, 'bt_max'); await page.click('#pm-st [data-a="max"]');
    ok('maximized: from the top bar to the bottom bar, the equity chart taking the room', Math.abs(big.gapT) < 2 && Math.abs(big.gapB) < 2 && big.cv > 300, big);
    await page.evaluate(() => PRO.app.applySym('FX_EURUSD')); await page.waitForTimeout(100); await page.evaluate(B => { const c = PRO.app.active(); c.bars = B; PRO.app.emit('data', c); }, fxB); await page.waitForTimeout(300);
    /* a young market */
    await page.evaluate(() => { const c = PRO.app.active(); c.bars = c.bars.slice(-18); c._btHist = null; PRO.app.emit('data', c); }); await page.waitForTimeout(300); ok('18 candles: said in words with the number', await page.evaluate(() => /۱۸/.test((document.querySelector('.pm-bke') || {}).textContent || '')));
    /* the published signals belong to Bitcoin */
    await page.evaluate(() => { PRO.app.applySym('ETH'); PRO.stester.add(PRO.app.active(), 'ek'); }); await page.waitForTimeout(500); ok('Bitcoin’s signals on another market: explained, with a way on', await page.evaluate(() => !!document.querySelector('.pm-bke .pm-btn')));
    /* taking the strategy off leaves the panel with the ready list and no marks */
    await page.click('.pm-bkn'); await page.click('.pm-menu .pm-mi:last-child'); await page.waitForTimeout(200); ok('taken off: no marks, the ready ones are offered again', await page.evaluate(() => !PRO.app.active().cfg.strat && !(PRO.app.active().btMarks || []).length && !!document.querySelector('.pm-bkp')));
    await ctx.close();
  }
  /* ---- 10. a source that breaks off: the test goes on with what is here and says so; then the older candles come */
  {
    const { page, ctx } = await S.open({ lang: 'en' }); await page.evaluate(() => PRO.stester.add(PRO.app.active(), 'macd')); await ready(page); page.hosts.binance = 'cut'; page.hosts.fapi = 'cut';
    await page.selectOption('.pm-strng select', 'all'); await page.waitForFunction(() => { const R = PRO.stester.result(); return R && !R.busy && (R.miss || R.err); }, null, { timeout: 25000 }); let D = await take(page);
    ok('older candles cut off: tested on the ones here, said so, with «try again»', D.m && D.bars.length >= 900 && await page.evaluate(() => /could not be read/.test(document.querySelector('.pm-bkwarn').textContent) && !!document.querySelector('.pm-bkwarn button')), D.miss || D.err);
    page.hosts.binance = undefined; page.hosts.fapi = undefined; await page.click('.pm-bkwarn button'); await page.waitForFunction(() => { const R = PRO.stester.result(); return R && !R.busy && R.bars && R.bars.length > 2500; }, null, { timeout: 25000 }); ok('«try again» brings the rest', true); await ctx.close();
  }
  /* ---- 11. four languages, laptop and phone */
  for (const lang of ['fa', 'ckb', 'ar', 'en']) for (const w of [1366, 390]) {
    const { page, ctx } = await S.open({ lang, w }), bad = []; await page.evaluate(() => PRO.stester.show());
    const look = async (n, sel) => { const s = await S.sane(page, sel), j = JSON.stringify(s); if (s.missing || (s.keys || []).length || s.out || (s.cut || []).length) bad.push(n + ' ' + j); };
    await look('empty', '#pm-st'); if (lang !== 'fa') await S.shot(page, `bt_${lang}_${w}_empty`); await page.click('.pm-bkp[data-st="macross"]'); await ready(page);
    for (const t of ['ov', 'perf', 'ta', 'rr', 'lt', 'pp']) { await page.click(`.pm-sttab[data-t="${t}"]`); await page.waitForTimeout(60); await look(t, '#pm-st'); if ((lang === 'ckb' || lang === 'ar') && /ov|rr/.test(t) || lang === 'en' && w === 390 && t === 'ov') await S.shot(page, `bt_${lang}_${w}_${t}`); }
    const g = await page.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), a = r('#pm-st .pm-sth'), b = r('#pm-st .pm-bktb'), s = r('.pm-strng select'); return { over: s.bottom > b.top + 1 || a.bottom > b.top + 1, wide: document.documentElement.scrollWidth > innerWidth }; }); if (g.over || g.wide) bad.push(JSON.stringify(g));
    await page.click('#pm-st [data-a="set"]'); await page.click('[data-tb="pr"]'); await look('settings', '.pm-mbox'); if (lang === 'ckb') await S.shot(page, `bt_${lang}_${w}_set`); await page.evaluate(() => PRO.app.closeModal());
    await page.click('.pm-bkn'); await page.click('.pm-menu .pm-mi:nth-child(2)'); await page.waitForSelector('.pm-bko form'); await look('optimizer', '.pm-mbox'); if (/fa|ar/.test(lang)) { await page.click('.pm-bko [type="submit"]'); await page.waitForSelector('.pm-bkot', { timeout: 20000 }); await look('results', '.pm-mbox'); if (lang === 'ar') await S.shot(page, `bt_${lang}_${w}_opt`); }
    ok(`[${lang} ${w}] nothing cut, no raw key, nothing over anything`, !bad.length, bad.join(' | ')); await ctx.close();
  }
  /* ---- 11b. bar replay: the strategy trades as far as the replay has gone; the practice account keeps its own report */
  {
    const { page, ctx } = await S.open({ lang: 'fa' }); await page.evaluate(() => PRO.stester.add(PRO.app.active(), 'macross')); await ready(page); await page.evaluate(() => { const c = PRO.app.active(); PRO._replay.begin(c, c.bars.slice(), c.bars.length - 300); PRO._replay.step(c, 1); }); await page.waitForTimeout(500); let D = await take(page);
    ok('in bar replay the test ends at the candle shown', D.bars.length === await page.evaluate(() => PRO.app.active().replay.i + 1), D.bars && D.bars.length);
    const r = await page.evaluate(() => { const c = PRO.app.active(); PRO.bt.market(c, 1); for (let i = 0; i < 20; i++) PRO._replay.step(c, 1); PRO.bt.market(c, 0); const A = c.replay.acct; PRO.bt.report(c); return { n: A.trades.length, net: A.trades[0].pnl, want: A.trades[0].qty * (A.trades[0].exit - A.trades[0].entry) - A.trades[0].qty * (A.trades[0].exit + A.trades[0].entry) * 0.001, cards: document.querySelectorAll('.pm-btr .pm-btc').length, s: document.querySelector('.pm-btr').textContent }; });
    ok('the practice account of the replay still counts and reports', r.n === 1 && near(r.net, r.want) && r.cards >= 18 && !/NaN|undefined|bk_/.test(r.s), { net: r.net, want: r.want, cards: r.cards }); await ctx.close();
  }
  /* ---- 12. light theme */
  { const { page, ctx } = await S.open({ lang: 'fa' }); await page.click('#pm-theme').catch(() => { }); await page.evaluate(() => PRO.stester.add(PRO.app.active(), 'st')); await ready(page); await S.shot(page, 'bt_light'); await page.click('.pm-sttab[data-t="perf"]'); await page.evaluate(() => { document.querySelector('.pm-stb').scrollTop = 1e4; }); await S.shot(page, 'bt_light_perf'); await ctx.close(); }
};
