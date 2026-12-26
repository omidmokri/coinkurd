/* Author: Omid Dabbaghchi Mokri
   «Alert» of /market/: the dialog, the panel and the engine that checks. Every way an alert can fire is played with prices made here
   (page.LIVE is what the live socket says) and counted: once or again as chosen, over a reload, in two tabs, in the background.
   Run: ONLY=alert node tests/pro_tools.js /tmp/shots-alert */
module.exports = async (S, L) => {
  const T0 = Date.now(), ok = L.ok, sleep = ms => new Promise(f => setTimeout(f, ms));
  const wait = async (page, fn, arg, ms = 6000) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
  const add = (page, a) => page.evaluate(a => { a = Object.assign({ id: PRO.uid(), sym: 'BTC', k: 'price', mode: 'once', on: true, at: Date.now(), msg: '' }, a); PRO.addAlert(a); return a.id; }, a);
  const log = (page, id) => page.evaluate(id => JSON.parse(localStorage.getItem('ek_pro_alert_log') || '[]').filter(x => !id || x.id === id), id);
  const al = (page, id) => page.evaluate(id => PRO._alerts().find(a => a.id === id), id);
  const clean = page => page.evaluate(() => { PRO.delAlerts(() => true); PRO.alertLog([]); document.querySelectorAll('.al-pop,.pm-toast').forEach(x => x.remove()); });
  const ticks = async (page, c, list, ms = 1150) => { for (const p of list) { page.LIVE[c] = p; await sleep(ms); } };
  const p0 = L.px('BTC', Date.now() / 1000);

  /* ================================================================ the dialog, with real clicks */
  const { page, ctx } = await S.open({ lang: 'fa' }); page.LIVE.BTC = p0; await wait(page, p => Math.abs((PRO.tickers.d.BTC || {}).c - p) < 1, p0);
  await S.tool(page, 'هشدار'); await page.waitForSelector('.al-d');
  const g = await page.evaluate(() => { const b = document.querySelector('.al-d [type=submit]').getBoundingClientRect(), m = document.querySelector('.pm-mbox').getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2), box = document.querySelector('.al-body').getBoundingClientRect(); const over = [...document.querySelectorAll('.al-f')].filter(f => f.getClientRects().length).filter(f => { const a = f.querySelector('.al-fl').getBoundingClientRect(), c = f.querySelector('.al-fc').getBoundingClientRect(); return !(a.right <= c.left || a.left >= c.right); }).length; return { inside: b.bottom < m.bottom && m.bottom <= innerHeight, hit: !!hit.closest('[type=submit]'), over, last: document.querySelector('.al-where').getBoundingClientRect().bottom <= box.bottom + 1 }; });
  ok('1366×768: the button is whole and can be pressed, no label runs into its field, all settings fit', g.inside && g.hit && !g.over && g.last, g);
  const num = await page.evaluate(() => ['۵۰٬۰۰۰', '50,000.5', '۱٫۲۵', '1/5', '٤٢', '1,5', ' 12 345 ', '−3', 'abc', '', '1.2.3', '5e3'].map(PRO.numIn));
  ok('numbers as people type them: Persian and Arabic digits, separators, a Persian decimal; words are no number', JSON.stringify(num) === JSON.stringify([50000, 50000.5, 1.25, 1.5, 42, 1.5, 12345, -3, null, null, null, null]), num);
  await page.fill('.al-d [name=v]', 'الکی'); await page.click('.al-d [type=submit]');
  ok('a wrong value: says so inside the dialog, which stays open', await page.evaluate(() => { const e = document.querySelector('.al-err'); return e && !e.hidden && e.textContent.length > 5; }));
  await page.selectOption('.al-d [name=c]', 'up'); await page.fill('.al-d [name=v]', '۵۰٬۰۰۰');
  const h1 = await page.evaluate(() => document.querySelector('.al-hint').textContent.replace(/[\u2066-\u2069]/g, ''));
  ok('the dialog says how far that price is', Math.abs(+(/[+−]\d+\.\d\d(?=%)/.exec(h1) || ['NaN'])[0].replace('−', '-') - (50000 / p0 - 1) * 100) < 0.2, h1);
  /* the preview line is on the chart and can be dragged */
  await page.waitForFunction(() => /50,000/.test((document.querySelector('.al-tag') || {}).textContent || ''), null, { timeout: 3000 }).catch(() => { });
  const y = await page.evaluate(() => { const c = PRO.app.active(), r = c.box.getBoundingClientRect(); return { x: r.right - 160, y: r.top + c.main.priceToCoordinate(50000), y2: r.top + c.main.priceToCoordinate(54000), tag: (document.querySelector('.al-tag') || {}).textContent, from: JSON.stringify(c.chart.timeScale().getVisibleLogicalRange()) }; });
  await page.mouse.move(y.x, y.y); await page.mouse.down(); await page.mouse.move(y.x, (y.y + y.y2) / 2, { steps: 4 }); await page.mouse.move(y.x, y.y2, { steps: 4 }); await page.mouse.up();
  const dr = await page.evaluate(() => ({ v: PRO.numIn(document.querySelector('.al-d [name=v]').value), from: JSON.stringify(PRO.app.active().chart.timeScale().getVisibleLogicalRange()) }));
  ok('the preview line: its price is on the chart, dragging it changes the value and the chart stands still', /50,000/.test(y.tag || '') && Math.abs(dr.v / 54000 - 1) < 0.004 && dr.from === y.from, { y, dr });
  await page.click('.al-tabs [data-k=msg]'); await page.fill('.al-d [name=nm]', 'سقف مهم'); await page.click('.al-ph .pm-chip >> nth=0'); await page.click('.al-ph .pm-chip >> nth=3');
  const pv = await page.evaluate(() => document.querySelector('.al-prev p').textContent);
  await page.click('.al-tabs [data-k=ntf]'); const nt = await page.evaluate(() => ({ p: Notification.permission, t: document.querySelector('.al-n:nth-child(2) small').textContent, want: PRO.STR.fa['al_np_' + Notification.permission], tg: document.querySelector('[name=tg]').disabled })); await S.shot(page, 'al_notify_fa');
  ok('message: placeholders are filled in the preview; the notification row tells the browser’s real state', /^BTCUSDT\d+(\.\d+)?$/.test(pv) && Math.abs(+pv.slice(7) / p0 - 1) < 0.003 && nt.t === nt.want && nt.tg === false, { pv, nt });
  await page.click('.al-tabs [data-k=set]'); await page.selectOption('.al-d [name=exp]', 'date'); await page.fill('.al-d [name=expd]', '2020-01-01T00:00'); await page.click('.al-d [type=submit]');
  const past = await page.evaluate(() => !document.querySelector('.al-err').hidden); const dd = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 16); await page.fill('.al-d [name=expd]', dd); await page.click('.al-d [type=submit]'); await sleep(200);
  const a1 = await page.evaluate(() => PRO._alerts()[0]);
  ok('an end in the past is refused; one ahead is kept to the minute, with the name and the message', past && a1 && a1.exp === Date.parse(dd + ':00Z') && a1.nm === 'سقف مهم' && a1.tx === '{{ticker}}{{close}}' && a1.c === 'up' && Math.abs(a1.v / 54000 - 1) < 0.004, a1);
  const link = await page.evaluate(() => { let u; const o = window.open; window.open = x => { u = x; return null; }; PRO._al.sendToBot({ sym: 'BTC', k: 'price', c: 'up', v: 72155.5 }); window.open = o; return u; });
  ok('the Telegram link is unchanged', link === 'https://t.me/Kurd_kurdistan_bot?start=a_BTC_72155d5', link);

  /* ================================================================ the maths of the conditions, against a table worked out by hand */
  const M = await page.evaluate(() => { const h = (a, q, p) => PRO._alertHit(a, q, p, 0, 0) != null ? 1 : 0, P = (c, v) => ({ k: 'price', c, v }), R = c => ({ k: 'range', c, v: 10, v2: 20 });
    const steps = [[5, 9], [9, 10], [10, 11], [11, 21], [21, 20], [20, 9], [9, 25], [12, 13]]; const o = {};
    ['cross', 'up', 'down', 'gt', 'lt'].forEach(c => { o[c] = steps.map(s => h(P(c, 10), s[0], s[1])).join(''); }); ['in', 'ex', 'ins', 'outs'].forEach(c => { o[c] = steps.map(s => h(R(c), s[0], s[1])).join(''); });
    const B = [100, 104, 98, 101, 103].map((c, t) => ({ t, c })); o.mv = [['mup', 5, 3], ['mup', 6, 3], ['mdn', 1, 2], ['mupp', 5.1, 3], ['mupp', 5.2, 3], ['mup', 1, 9]].map(z => PRO._alertMove({ c: z[0], v: z[1], nb: z[2] }, B, 4) != null ? 1 : 0).join(''); return o; });
  ok('crossing, greater / less, entering, exiting, inside, outside, moving by a value or percent within n candles', JSON.stringify(M) === JSON.stringify({ cross: '01000110', up: '01000010', down: '00000100', gt: '00111011', lt: '10000100', in: '01001000', ex: '00010100', ins: '01101001', outs: '10010110', mv: '100100' }), M);
  await clean(page);

  /* ================================================================ live prices: once, again, per candle, per minute */
  const up = p0 * 1.01, id = {}; await ticks(page, 'BTC', [p0]);
  id.once = await add(page, { c: 'up', v: up }); id.down = await add(page, { c: 'down', v: p0 * 0.99 }); id.min = await add(page, { c: 'cross', v: up, mode: 'every' }); id.bar = await add(page, { c: 'cross', v: up, mode: 'bar', btf: '1d' }); id.off = await add(page, { c: 'up', v: up, on: false }); id.in = await add(page, { k: 'range', c: 'in', v: up, v2: p0 * 1.03 });
  id.pct = await add(page, { c: 'pup', v: 1, base: p0, mode: 'every' }); id.old = await add(page, { c: 'up', v: up, exp: Date.now() - 5 });
  await page.evaluate(() => { window.__n = PRO._alertTones || 0; PRO.app.mutate('BTC', L => { L.push({ id: 'hl1', k: 'hline', pts: [{ t: 1, p: 1 }], s: {} }); }); });
  await page.evaluate(v => { PRO.app.DRAW().BTC.find(x => x.id === 'hl1').pts[0].p = v; }, p0 * 1.015); id.hl = await add(page, { k: 'draw', did: 'hl1', dk: 'hline', c: 'up' });
  const quiet = (await log(page)).length;
  await ticks(page, 'BTC', [p0 * 1.02]); await wait(page, id => PRO._alerts().find(a => a.id === id).n === 1, id.once); await sleep(300); const c1 = await page.evaluate(() => document.querySelectorAll('.al-pop').length); await S.shot(page, 'al_rang_fa');
  await ticks(page, 'BTC', [p0, p0 * 1.02, p0]); const N = {}; for (const k in id) N[k] = (await log(page, id[k])).length;
  ok('nothing rings before its time; each rings exactly as often as chosen', quiet === 0 && JSON.stringify(N) === JSON.stringify({ once: 1, down: 0, min: 1, bar: 1, off: 0, in: 1, pct: 1, old: 0, hl: 1 }), { quiet, N });
  const st = [await al(page, id.once), await al(page, id.min), await al(page, id.pct), await al(page, id.old)];
  ok('«only once» is off after ringing, the others stay on; n% counts on from the new price; the ended one is off', st[0].on === false && st[1].on === true && Math.abs(st[2].base / (p0 * 1.02) - 1) < 1e-6 && c1 === 3, { c1, st: st.map(a => a.on) });

  /* ================================================================ over a reload, and what happened while no page was open */
  const n0 = (await log(page)).length; await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.PRO && PRO._alerts && PRO.tickers.d.BTC && !PRO.tickers.d.BTC.kept); await sleep(2500);
  ok('a reload rings nothing again and keeps every alert', (await log(page)).length === n0 && (await page.evaluate(() => PRO._alerts().length)) === 9, (await log(page)).length);
  await clean(page); const jp = await page.evaluate(() => PRO.tickers.d.BTC.c), jid = await add(page, { c: 'up', v: jp * 1.02 }); await sleep(1200); page.LIVE.BTC = jp * 1.03; await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(page, () => JSON.parse(localStorage.getItem('ek_pro_alert_log') || '[]').length > 0, null, 9000); ok('a price that jumps over the level while the page is loading again still rings, once', (await log(page, jid)).length === 1 && !(await log(page, jid))[0].ms); await clean(page);
  const now = Math.floor(Date.now() / 1000), mins = L.bars('ETH', 60, now - 7000, now - 200), mx = Math.max(...mins.map(b => b.h)), top = mins.find(b => b.h === mx), before = L.bars('ETH', 60, now - 7000, top.t - 60);
  if (before.length > 3) {
    const lv = Math.max(...before.map(b => b.h)) * 0.25 + mx * 0.75;
    await page.addInitScript(({ lv, now }) => { if (sessionStorage.getItem('gap')) return; sessionStorage.setItem('gap', '1'); localStorage.setItem('ek_pro_alert_log', '[]'); localStorage.setItem('ek_pro_alerts', JSON.stringify([{ id: 'gap1', sym: 'ETH', k: 'price', c: 'up', v: lv, mode: 'once', on: true, at: (now - 90000) * 1000, msg: '' }])); localStorage.setItem('ek_pro_alseen_cache', JSON.stringify({ t: (now - 7000) * 1000 })); }, { lv, now });
    await page.reload({ waitUntil: 'domcontentloaded' }); await wait(page, () => JSON.parse(localStorage.getItem('ek_pro_alert_log') || '[]').length > 0, null, 12000); await sleep(400);
    const gp = await page.evaluate(() => ({ l: PRO.alertLog(), a: PRO._alerts()[0], pops: document.querySelectorAll('.al-pop').length, tones: PRO._alertTones || 0 })), first = mins.find(b => b.t > now - 6900 && b.h >= lv);
    ok('a crossing while the page was closed: no ringing, one line in the log at its own minute, and the alert stays armed', gp.l.length === 1 && gp.l[0].ms === 1 && Math.abs(gp.l[0].t / 1000 - first.t) <= 60 && gp.a.on === true && gp.pops === 0 && gp.tones === 0, { t: gp.l[0] && gp.l[0].t / 1000, first: first.t, n: gp.l.length, on: gp.a.on });
  }
  await clean(page);

  /* ================================================================ in the background: read from candles when the socket sleeps */
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); PRO._wsPause(); });
  const t2 = Math.floor(Date.now() / 1000), m2 = L.bars('SOL', 60, t2 - 600, t2 - 61), k2 = m2.slice(2), hi = Math.max(...k2.map(b => b.h)), lo = m2[1].c;
  await page.evaluate(({ v, f }) => { PRO.addAlert({ id: 'bg1', sym: 'SOL', k: 'price', c: 'gt', v, mode: 'once', on: true, at: f, from: f, msg: '' }); PRO._alertStart.bg1 = f; PRO._alertChk.SOL = Math.floor(f / 60000) * 60; }, { v: lo + (hi - lo) * 0.5, f: (t2 - 470) * 1000 });
  await wait(page, () => PRO._alerts()[0].n === 1, null, 1000); await page.evaluate(() => PRO._alertRound()); await wait(page, () => PRO._alerts()[0].n === 1, null, 5000);
  const bg = await page.evaluate(() => ({ a: PRO._alerts()[0], title: document.title, l: PRO.alertLog()[0] }));
  ok('a hidden tab: the spike is read from the one-minute candles and rings, with a bell on the tab’s name', bg.a.n === 1 && /🔔/.test(bg.title) && (hi === lo || !!bg.l), { n: bg.a.n, t: bg.title.slice(0, 20) });
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await clean(page);

  /* ================================================================ two tabs of one browser: one ring */
  page.LIVE.BTC = p0; const two = (await S.open({ ctx, lang: 'fa' })).page; two.LIVE.BTC = p0; await sleep(1300);
  await wait(two, () => PRO._alertLead()); const lead = [await page.evaluate(() => PRO._alertLead()), await two.evaluate(() => PRO._alertLead())];
  const z0 = await page.evaluate(() => PRO._alertTones || 0), t1 = await add(page, { c: 'up', v: up }), t1e = await add(two, { c: 'up', v: up, mode: 'every' }); await sleep(700); page.LIVE.BTC = two.LIVE.BTC = p0 * 1.02; await wait(two, id => (PRO._alerts().find(a => a.id === id) || {}).n >= 1, t1); await sleep(1500);
  const w = { a: (await log(page, t1)).length, b: (await log(two, t1e)).length, on: [(await al(page, t1)).on, (await al(two, t1)).on], pops: [await page.evaluate(() => document.querySelectorAll('.al-pop').length), await two.evaluate(() => document.querySelectorAll('.al-pop').length)], tones: [await page.evaluate(() => PRO._alertTones || 0), await two.evaluate(() => PRO._alertTones || 0)] };
  ok('two tabs: one of them does the work, one ring, both lists agree', lead[0] === false && lead[1] === true && w.a === 1 && w.b === 1 && !w.on[0] && !w.on[1] && w.pops[0] === 0 && w.pops[1] === 2 && w.tones[0] === z0 && w.tones[1] === 2, { lead, w });
  await two.close(); ok('…and when it is closed the other takes over', await wait(page, () => PRO._alertLead(), null, 3000)); await clean(page);

  /* ================================================================ the other markets */
  page.LIVE.BTC = p0; const F = L.HOSTS.fapi[1]; let perp = p0; page.hosts.fapi = (u, r) => { const a = F(u, r); if (/ticker\/24hr/.test(u.pathname) && a && a.lastPrice) a.lastPrice = String(perp); return a; };
  const ip = await add(page, { sym: 'BTC_PERP', c: 'up', v: p0 * 1.01 }); await wait(page, p => PRO.tickers.d.BTC_PERP && Math.abs(PRO.tickers.d.BTC_PERP.c / p - 1) < 1e-6, p0); perp = p0 * 1.03;
  const ir = await add(page, { sym: 'IR_USD', c: 'up', v: 100500 }), fx = await add(page, { sym: 'FX_EURUSD', c: 'down', v: 1.08 }), rat = await page.evaluate(() => { const b = PRO.tickers.d.BTC.c, e = PRO.tickers.d.ETH; return e ? b / e.c : null; });
  const put = (s, c) => page.evaluate(([s, c]) => PRO._tkPut(s, { c, o: c, h: c, l: c, q: 0, src: 'tgju', t: Date.now() }), [s, c]);
  for (const [a, b] of [[100000, 1.0812], [101000, 1.0793], [100000, 1.081], [102000, 1.079]]) { await put('IR_USD', a); await put('FX_EURUSD', b); }
  const kept = await add(page, { sym: 'IR_EUR', c: 'gt', v: 1 }); await page.evaluate(() => { PRO._tkPut('IR_EUR', { c: 5e4, o: 5e4, h: 5e4, l: 5e4, t: Date.now() - 864e5, kept: 1, src: 'site' }); });
  const r1 = L.px('BTC', Date.now() / 1000), er = L.px('ETH', Date.now() / 1000), ra = await add(page, { sym: 'RT_BTC__ETH', c: 'up', v: p0 / er * 1.015 }); await sleep(2500); page.LIVE.BTC = p0 * 1.03;
  await wait(page, id => (PRO._alerts().find(a => a.id === id) || {}).n >= 1, ra, 8000); await wait(page, id => (PRO._alerts().find(a => a.id === id) || {}).n >= 1, ip, 11000);
  const ot = { perp: (await log(page, ip)).length, ir: (await log(page, ir)).length, fx: (await log(page, fx)).length, kept: (await log(page, kept)).length, ratio: (await log(page, ra)).length };
  ok('perpetual, Iran’s dollar, forex and a ratio of two coins ring once each; a kept (old) price never rings', JSON.stringify(ot) === JSON.stringify({ perp: 1, ir: 1, fx: 1, kept: 0, ratio: 1 }), ot); await clean(page);

  /* ================================================================ candles: closed ones only, also where the source never says «closed» */
  const cl = await page.evaluate(() => {
    const s = 60, t0 = Math.floor(Date.now() / 60000) * 60, mk = c => c.map((x, i) => ({ t: t0 - (c.length - 1 - i) * s, o: x, h: x + 0.1, l: x - 0.1, c: x, v: 1 })), n = {}, cnt = id => PRO.alertLog().filter(x => x.id === id).length, up = [...Array(40).keys()].map(i => 100 + Math.sin(i / 3)), add = a => { a = Object.assign({ id: 'c' + Math.random(), sym: 'LTC', tf: '1m', btf: '1m', mode: 'once', on: true, at: Date.now() - 45000, from: Date.now() - 45000, msg: '' }, a); PRO._alertStart[a.id] = a.from; PRO._alerts().unshift(a); localStorage.setItem('ek_pro_alerts', JSON.stringify(PRO._alerts())); PRO.app.emit('x'); return a.id; };
    const close = add({ k: 'price', c: 'up', v: 105, mode: 'close' }), sm = add({ k: 'multi', expr: 'close > 105', mode: 'close' }), ma = add({ k: 'ind', ind: { id: 'ma', len: 5, ma: 'ema' }, c: 'up', mode: 'close' }), mv = add({ k: 'move', c: 'mup', v: 5, nb: 3, mode: 'close' }), our = add({ k: 'our', ind: { def: 'tst', nm: 'x' }, c: 'buy' }), all = [close, sm, ma, mv, our], again = () => { PRO._alertRT[our].ot = 0; };
    PRO.ind.USER.tst = B => ({ _b: B.map(b => b.c === 110 && b.t === t0 ? 1 : 0), _s: B.map(() => 0), _x: B.map(() => 0) });      /* a strategy of Entekhab's own: its buy signal is on that candle */
    const open = mk(up.concat([90, 110]));                       /* the spike is on the candle still open */
    PRO._alertBarClose('LTC', '1m', open, { closed: false }); n.open = all.map(cnt).join(''); again();
    const next = open.concat([{ t: t0 + s, o: 110, h: 111, l: 109, c: 110, v: 1 }]);      /* a new one is forming, so it is closed */
    PRO._alertBarClose('LTC', '1m', next, { closed: false }); n.closed = all.map(cnt).join(''); again(); PRO._alertBarClose('LTC', '1m', next, { closed: false }); n.again = all.map(cnt).join(''); return n;
  });
  ok('«once per bar close», smart, indicator, movement and strategy alerts: silent on the open candle, one ring when it has closed, none twice', cl.open === '00000' && cl.closed === '11111' && cl.again === '11111', cl); await clean(page);

  /* ================================================================ the panel and the lines */
  await page.evaluate(() => PRO.app.setSide('alerts')); await page.waitForSelector('.al-empty'); const la = await add(page, { c: 'up', v: p0 * 1.05, nm: 'یک' }), lb = await add(page, { sym: 'ETH', c: 'down', v: 1000 }); await sleep(300);
  await page.fill('.al-tools [name=q]', 'eth'); const q1 = await page.evaluate(() => document.querySelectorAll('.pm-ar').length); await page.fill('.al-tools [name=q]', '۱٬۰۰۰'); const q2 = await page.evaluate(() => document.querySelectorAll('.pm-ar').length); await page.fill('.al-tools [name=q]', '');
  await page.click(`.pm-ar[data-id="${la}"] [data-a=tog]`); const off = (await al(page, la)).on; await page.click(`.pm-ar[data-id="${la}"] [data-a=tog]`); const on = (await al(page, la)).on;
  await page.click(`.pm-ar[data-id="${la}"] [data-a=more]`); await page.click('.pm-menu .pm-mi >> nth=0'); await sleep(150); const dup = await page.evaluate(() => PRO._alerts().length);
  await page.click(`.pm-ar[data-id="${lb}"] [data-a=edit]`); await page.waitForSelector('.al-d'); const e1 = await page.evaluate(() => ({ v: document.querySelector('.al-d [name=v]').value, c: document.querySelector('.al-d [name=c]').value, t: document.querySelector('.pm-mhead b').textContent })); await page.fill('.al-d [name=v]', '1100'); await page.click('.al-d [type=submit]'); await sleep(150); const e2 = await al(page, lb);
  ok('panel: search (Persian digits too), pause, restart, duplicate, edit in place', q1 === 1 && q2 === 1 && off === false && on === true && dup === 3 && e1.v === '1000' && e1.c === 'down' && /ETH/.test(e1.t) && e2.v === 1100 && (await page.evaluate(() => PRO._alerts().length)) === 3, { q1, q2, off, on, dup, e1, v: e2.v });
  await S.shot(page, 'al_panel_fa'); await page.evaluate(() => { PRO.delAlerts(a => a.nm && / 2$/.test(a.nm)); }); const ln = await page.evaluate(v => { const c = PRO.app.active(), r = c.box.getBoundingClientRect(); return { x: r.left + 120, y: r.top + c.main.priceToCoordinate(v), y2: r.top + c.main.priceToCoordinate(v * 1.04) }; }, p0 * 1.05);
  await page.mouse.move(ln.x, ln.y); await page.mouse.down(); await page.mouse.move(ln.x, ln.y2, { steps: 5 }); await page.mouse.up(); await sleep(150); const mvd = (await al(page, la)).v; await page.click('.pm-toast .pm-tbtn'); await sleep(100); const back = (await al(page, la)).v;
  ok('an alert line is dragged to another price, and «undo» puts it back', Math.abs(mvd / (p0 * 1.05 * 1.04) - 1) < 0.004 && back === p0 * 1.05, { mvd, back });
  /* a right-click: on the chart and on the price scale */
  const rc = async (x, yy) => { await page.mouse.click(x, yy, { button: 'right' }); await page.waitForSelector('.pm-menu'); const want = await page.evaluate(y => { const c = PRO.app.active(); return c.main.coordinateToPrice(y - c.box.getBoundingClientRect().top); }, yy); await page.locator('.pm-menu .pm-mi', { hasText: 'هشدار روی' }).first().click(); await page.waitForSelector('.al-d'); const v = await page.evaluate(() => PRO.numIn(document.querySelector('.al-d [name=v]').value)); await page.keyboard.press('Escape'); return Math.abs(v / want - 1) < 1e-4 && !(await page.$('.al-d')); };
  const bx = await page.evaluate(() => { const r = PRO.app.active().box.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top }; }), r3 = [await rc(bx.l + 200, bx.t + 60), await rc(bx.r - 20, bx.t + 90)];
  ok('right-click on the chart and on the price scale: an alert at exactly that price; Escape closes it', r3[0] && r3[1], r3);
  await page.click('.al-seg [data-t=log]'); await page.evaluate(() => { PRO.alertLogAdd({ t: Date.now(), id: 'x', sym: 'BTC', msg: 'یک خط' }); }); await page.click('[data-a=clr]'); const lc = (await log(page)).length; await page.click('.pm-toast .pm-tbtn'); const lz = (await log(page)).length;
  ok('the log is cleared, and can be brought back', lc === 0 && lz === 1, { lc, lz }); await ctx.close();

  /* ================================================================ four languages, laptop and phone: dialog, smart builder, panel */
  const bad = [];
  for (const wd of [1366, 390]) await Promise.all(['fa', 'ckb', 'ar', 'en'].map(async lang => {
    const o = await S.open({ lang, w: wd, ls: { ek_pro_alerts: JSON.stringify([{ id: 'a', sym: 'BTC', k: 'price', c: 'up', v: 60000.5, mode: 'once', on: true, at: 1, msg: 'x' }, { id: 'b', sym: 'BTC', k: 'ind', ind: { id: 'rsi', len: 14 }, c: 'up', v: 70, tf: '4h', mode: 'close', on: false, n: 2, at: 1, msg: '' }, { id: 'c', sym: 'ETH', k: 'range', c: 'in', v: 1500, v2: 1600, btf: '1h', mode: 'bar', on: true, at: 1, msg: '' }]) } }), pg = o.page, chk = async (n, sel) => { const s = await S.sane(pg, sel); if (s.missing || s.keys.length || s.out || s.cut.length) bad.push([lang, wd, n, s]); };
    await pg.evaluate(() => PRO.alertDialog(PRO.app.active())); await pg.waitForSelector('.al-d'); await pg.waitForTimeout(350); await chk('dialog'); if (lang === 'fa' || lang === 'en') await S.shot(pg, `al_dialog_${lang}${wd}`);
    for (const c of ['in', 'mup', 'pmv']) await pg.selectOption('.al-d [name=c]', c); await chk('move'); await pg.selectOption('.al-d [name=src]', 'q:xma'); await chk('ind'); for (const k of ['msg', 'ntf']) { await pg.click(`.al-tabs [data-k=${k}]`); await chk(k); }
    const over = await pg.evaluate(() => { const b = document.querySelector('.al-body'); return b.scrollWidth > b.clientWidth + 1; }); if (over) bad.push([lang, wd, 'sideways']);
    await pg.evaluate(() => { PRO.app.closeModal(); PRO.smartAlert(PRO.app.active()); }); await pg.waitForSelector('.pm-sa'); await pg.waitForTimeout(150); await chk('smart'); await pg.evaluate(() => { PRO.app.closeModal(); PRO.app.setSide('alerts'); }); await pg.waitForSelector('.al-r'); await pg.waitForTimeout(250); await chk('panel', '.pm-spanel'); if (lang === 'ckb' || lang === 'en') await S.shot(pg, `al_panel_${lang}${wd}`);
    await o.ctx.close();
  }));
  ok('fa, ckb, ar, en at laptop and phone width: no raw key, nothing cut, nothing wider than its place', !bad.length, bad.slice(0, 4)); console.log('alert: ' + Math.round((Date.now() - T0) / 1000) + ' s');
};
