/* Author: Omid Dabbaghchi Mokri
   Alerts of /market/ to «فضای من» and to e-mail, seen from the browser, against the real account code (tests/alert_account.mjs).
   Real clicks: ticking the two places, confirming an address, an alert that rings on the page, one the server rings while the page is
   shut, the inbox on /me/, the stop link of a mail. No mail leaves and no real host is asked.
   Run (Node 22.15 or newer):  node tests/pro_notify.js [folder for pictures]        ONLY=out,lang,way runs some parts */
const L = require('./tools_lib');
(async () => {
  const { account } = await import('./alert_account.mjs'), S = await L.start(), ok = L.ok, sleep = ms => new Promise(f => setTimeout(f, ms));
  const wait = async (page, fn, arg, ms = 8000) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
  const IN = { ek_sync: JSON.stringify({ on: 1, acct: 'test', v: {}, at: Date.now() }), ek_pro_al_def: '{}' };
  const list = page => page.evaluate(() => PRO._alerts()), p0 = () => L.px('BTC', Date.now() / 1000);
  const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), part = async (n, f) => { if (ONLY.length && !ONLY.includes(n)) return; try { await f(); } catch (e) { ok(n + ': the check ran to its end', false, e.stack); } };
  const dialog = async page => { page.setDefaultTimeout(8000); await page.evaluate(() => PRO.alertDialog(PRO.app.active())); await page.waitForSelector('.al-d'); await page.click('.al-tabs [data-k=ntf]'); await page.waitForSelector('.al-d [name=ib]'); };

  /* ================================================================ signed out: nothing is asked, the two places say why */
  await part('out', async () => {
    const A = await account(), { page, ctx } = await S.open({ lang: 'fa', before: p => A.route(p, () => null) }); await dialog(page);
    const g = await page.evaluate(() => ({ ib: document.querySelector('.al-d [name=ib]').disabled, em: document.querySelector('.al-d [name=em]').disabled, t: document.querySelector('.al-d [data-p=ntf]').innerText, b: !!document.querySelector('.al-nx button') }));
    ok('signed out: both places are shown, cannot be ticked, and say to sign in', g.ib && g.em && g.b && /وارد/.test(g.t), g); ok('signed out: the account is asked for nothing about alerts', !A.calls.some(c => /alerts/.test(c)), A.calls); await S.shot(page, 'out_fa'); await ctx.close();
  });
  /* ================================================================ signed in, every language and width */
  await part('lang', async () => { for (const [lang, w] of [['fa', 1366], ['fa', 500], ['ckb', 390], ['ckb', 1366], ['en', 390], ['ar', 500]]) {
    const A = await account(), who = await A.person(); await A.server('/v1/alerts/jobs', { since: 0, st: { kinds: { usdt: 70 } } });
    const { page, ctx } = await S.open({ lang, w, ls: IN, before: p => A.route(p, () => who) }); await dialog(page);
    await wait(page, () => { const e = document.querySelector('.al-d [name=ib]'); return e && !e.disabled; }); await page.evaluate(() => document.querySelector('.al-d [name=ib]').click()); await sleep(600);
    ok(`[${lang} ${w}] nothing raw, cut or wider than the screen`, (s => !s.out && !(s.keys || []).length && !(s.cut || []).length)(await S.sane(page)), await S.sane(page)); await S.shot(page, `ntf_${lang}_${w}`); await ctx.close();
  } });
  /* ================================================================ the whole way: tick, confirm, ring on the page, inbox, mail */
  await part('way', async () => {
  const A = await account(), who = await A.person(); let cut = false; await A.server('/v1/alerts/jobs', { since: 0, st: { kinds: { usdt: 70 } } });
  const { page, ctx } = await S.open({ lang: 'fa', ls: IN, before: p => A.route(p, () => who, { cut: () => cut }) }); page.LIVE.BTC = Math.round(p0()); await sleep(1500);
  page.setDefaultTimeout(8000); await S.tool(page, 'هشدار'); await page.waitForSelector('.al-d'); await page.selectOption('.al-d [name=c]', 'up'); await page.fill('.al-d [name=v]', String(page.LIVE.BTC + 100)); await page.click('.al-tabs [data-k=ntf]');
  await wait(page, () => !document.querySelector('.al-d [name=ib]').disabled); const off = await page.evaluate(() => [document.querySelector('.al-d [name=ib]').checked, document.querySelector('.al-d [name=em]').checked]); ok('both are off until ticked', !off[0] && !off[1], off);
  await page.waitForSelector('.al-nx input'); await page.fill('.al-nx input', 'nonsense'); await page.click('.al-nx .pm-btn:not([hidden]) >> nth=-1'); await wait(page, () => document.querySelector('.al-me').textContent.length > 3); ok('a wrong address is said so, nothing is sent', A.out.length === 0, await page.textContent('.al-me'));
  await page.fill('.al-nx input', 'visitor@example.com'); await page.click('.al-nx .pm-btn >> nth=-1'); await wait(page, () => /کد/.test(document.querySelector('.al-me').textContent)); ok('a code goes to the address, once', A.out.length === 1 && A.out[0].to[0] === 'visitor@example.com', A.out.length);
  const code = /\b(\d{6})\b/.exec(A.out[0].text)[1]; await S.shot(page, 'code'); await page.fill('.al-nx input', code === '111111' ? '222222' : '111111'); await page.press('.al-nx input', 'Enter'); ok('a wrong code is refused', await wait(page, () => /درست نیست|اشتباه/.test((document.querySelector('.al-me') || {}).textContent || '')), await page.textContent('.al-me').catch(() => ''));
  await page.fill('.al-nx input', code.replace(/\d/g, c => '۰۱۲۳۴۵۶۷۸۹'[c])); await page.press('.al-nx input', 'Enter'); ok('the right code, in Persian digits, switches the e-mail on', await wait(page, () => { const e = document.querySelector('.al-d [name=em]'); return e && !e.disabled && e.checked; }));
  await page.click('.al-d [name=ib]'); await sleep(200); const say = await page.textContent('.al-np'); ok('the dialog says how late it can be and that the server must know the alert', /دقیقه/.test(say) && /سرور/.test(say), say); await S.shot(page, 'both');
  await page.click('.al-d [type=submit]'); await sleep(2200); const a1 = (await list(page))[0]; ok('the alert carries the two ticks', a1 && a1.ib === 1 && a1.em === 1, a1);
  const row = A.sql.prepare('SELECT * FROM al_rules').all(); ok('the server got it, sealed', row.length === 1 && row[0].dest === 3 && !/BTC/.test(JSON.stringify(row)), row.length);
  page.LIVE.BTC += 300; await wait(page, () => PRO.alertLog().length > 0, null, 10000); await sleep(1500); const ev = A.sql.prepare('SELECT * FROM al_events').all(), mails = A.out.slice(1);
  ok('it rings on the page: one line in the inbox, one mail', ev.length === 1 && mails.length === 1, [ev.length, mails.length]); ok('the mail reads right and links to the chart', mails[0] && /market\/#chart=BTC&tf=/.test(mails[0].text) && /BTC/.test(mails[0].subject), mails[0] && [mails[0].subject, mails[0].text]);
  const jobs = await A.server('/v1/alerts/jobs', { since: 0, st: { kinds: { usdt: 70 } } }); ok('the server no longer checks an alert that rang once', jobs.rules.filter(r => r.a).length === 0, jobs);
  /* ---------------- the network goes at the moment it rings: told when it is back */
  await page.evaluate(v => PRO.addAlert({ id: 'net1', sym: 'BTC', k: 'price', c: 'up', v, mode: 'once', on: true, at: Date.now(), msg: '', ib: 1 }), page.LIVE.BTC + 100); await sleep(1800); cut = true; page.LIVE.BTC += 300; await wait(page, () => PRO.alertLog().length > 1, null, 10000); await sleep(1500); const e0 = A.sql.prepare("SELECT * FROM al_events WHERE aid='net1'").all().length;
  cut = false; await page.evaluate(() => dispatchEvent(new Event('online'))); await sleep(3000); ok('the network was away: the line arrives when it is back, once, without a mail that was not ticked', e0 === 0 && A.sql.prepare("SELECT * FROM al_events WHERE aid='net1'").all().length === 1 && A.out.length === 2, [e0, A.out.length]);
  /* ---------------- the page is shut; the server rings it */
  await page.evaluate(v => PRO.addAlert({ id: 'shut1', sym: 'ETH', k: 'price', c: 'up', v, mode: 'once', on: true, at: Date.now(), nm: 'سقف <img src=x onerror=alert(1)>', msg: 'یادم باشد', ib: 1 }), L.px('ETH', Date.now() / 1000) * 1.5); await sleep(1800);
  const J = (await A.server('/v1/alerts/jobs', { since: 0, st: { kinds: { usdt: 70 } } })).rules.filter(r => r.a && r.a.sym === 'ETH')[0]; ok('the checking service gets the condition without a name or a message', J && !/سقف|یادم/.test(JSON.stringify(J)), J);
  await page.goto('about:blank'); await A.server('/v1/alerts/fired', { ev: [{ r: J.r, g: J.g, s: 'o', t: Date.now() - 1000, p: 2400.5 }] });
  await page.goto(S.url + '/market/?lang=fa'); ok('opened again: an alert the server rang is off here too, and stands in the page’s own log', await wait(page, () => window.PRO && PRO._alerts && PRO._alerts().some(a => a.id === 'shut1' && !a.on) && PRO.alertLog().some(x => x.id === 'shut1'), null, 20000));

  /* ================================================================ the inbox */
  const shotMe = async (n, lang, w) => { await page.setViewportSize({ width: w, height: w < 600 ? 844 : 900 }); await page.evaluate(l => { localStorage.setItem('ck_lang', l); }, lang); await page.goto(S.url + '/me/?lang=' + lang + '#alerts'); await wait(page, () => document.querySelectorAll('#ekInbox .ib-i').length > 0); await sleep(700);
    const g = await page.evaluate(() => { const b = document.getElementById('ekInbox'), r = b.getBoundingClientRect(); const sw = document.documentElement.scrollWidth; b.style.display = 'none'; const without = document.documentElement.scrollWidth; b.style.display = ''; return { sw, without, w: sw > Math.max(innerWidth, without) + 1, vis: r.height > 100, l: r.left, r: r.right, iw: innerWidth, t: b.innerText.slice(0, 80), n: (document.querySelector('#mxTabs [data-tab=alerts] .ib-n') || {}).textContent }; }); ok(`inbox [${lang} ${w}] is there, fits the screen, the tab has the number`, !g.w && g.vis && g.l >= -1 && g.r <= g.iw + 1 && !!g.n, g); await page.locator('#ekInbox').screenshot({ path: S.out + '/' + n + '.png' }); };
  await shotMe('inbox_fa', 'fa', 1366); await shotMe('inbox_fa_500', 'fa', 500); await shotMe('inbox_ckb_390', 'ckb', 390); await shotMe('inbox_en', 'en', 1366); await page.goto(S.url + '/me/?lang=fa#alerts'); await wait(page, () => document.querySelectorAll('#ekInbox .ib-i').length === 3);
  const I = await page.evaluate(() => [...document.querySelectorAll('#ekInbox .ib-i')].map(x => ({ t: x.innerText, h: x.querySelector('a').getAttribute('href'), img: x.querySelectorAll('img').length, nw: x.classList.contains('nw') }))); ok('three lines, the newest first, each with its chart; a name with code in it is only text', I.length === 3 && I.every(x => /^\/market\/#chart=(BTC|ETH)/.test(x.h) && x.img === 1 && x.nw) && I.some(x => /onerror/.test(x.t) && /یادم باشد/.test(x.t)), I);
  await page.click('#ekInbox .ib-i >> nth=0 >> button >> nth=0'); await sleep(500); ok('one is marked as read, and stays so', A.sql.prepare('SELECT count(*) n FROM al_events WHERE seen=1').get().n === 1 && await page.evaluate(() => document.querySelectorAll('#ekInbox .ib-i.nw').length === 2));
  await page.click('#ekInbox .ib-i >> nth=0 >> button >> nth=0'); await sleep(500); ok('and as unread again', A.sql.prepare('SELECT count(*) n FROM al_events WHERE seen=1').get().n === 0);
  await page.click('#ekInbox .ib-i >> nth=0 >> button >> nth=1'); await sleep(500); ok('one is deleted', await page.evaluate(() => document.querySelectorAll('#ekInbox .ib-i').length === 2));
  await page.click('#ekInbox .ib-bar .btn >> nth=1'); await page.click('#ekInbox .ib-bar .btn >> nth=1'); await sleep(200); ok('delete all asks first: «no» deletes nothing', await page.evaluate(() => document.querySelectorAll('#ekInbox .ib-i').length === 2));
  const href = I.find(x => /ETH/.test(x.h)).h; await page.goto(S.url + href); ok('the link opens that chart', await wait(page, () => window.PRO && PRO.app && PRO.app.active() && PRO.app.active().cfg.sym === 'ETH' && location.hash === '', null, 20000));
  await page.goto('about:blank'); await page.goto(S.url + '/me/?lang=fa#alerts'); await wait(page, () => document.querySelectorAll('#ekInbox .ib-i').length === 2);
  await page.click('#ekInbox .ib-bar .btn >> nth=1'); await page.click('#ekInbox .ib-bar .btn >> nth=0'); await sleep(600); ok('delete all: gone from the page and nothing readable left on the server', await page.evaluate(() => !document.querySelector('#ekInbox .ib-i')) && !A.sql.prepare('SELECT box FROM al_events').all().some(x => x.box), A.sql.prepare('SELECT * FROM al_events').all().length);
  /* ---------------- the stop link of a mail, in a browser that is signed out */
  const tok = /ek_alstop=([A-Za-z0-9_-]{32})/.exec(mails[0].text)[1], o = await S.open({ lang: 'fa', wait: false, before: p => A.route(p, () => null) });
  await o.page.goto(S.url + '/me/?lang=fa#ek_alstop=' + tok); await o.page.waitForSelector('.ib-stop'); ok('the stop link asks first; only opening it stops nothing', A.sql.prepare('SELECT count(*) n FROM al_mail').get().n === 1 && await o.page.evaluate(() => !/ek_alstop/.test(location.href) && document.querySelector('.ib-stop').getBoundingClientRect().height > 40)); await sleep(900); ok('the question stands in the middle of the screen', await o.page.evaluate(() => { const r = document.querySelector('.ib-stop').getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight; })); await S.shot(o.page, 'stop');
  await o.page.click('.ib-stop .btn.p'); await sleep(700); ok('pressed: the address is deleted from the server', A.sql.prepare('SELECT count(*) n FROM al_mail').get().n === 0, await o.page.textContent('.ib-stop')); await o.ctx.close(); await ctx.close();
  });
  /* ================================================================ no mail service: said honestly, the inbox works */
  await part('out', async () => { const B = await account({ mail: false }), w = await B.person(), x = await S.open({ lang: 'fa', ls: IN, before: p => B.route(p, () => w) }); await dialog(x.page); await wait(x.page, () => !document.querySelector('.al-d [name=ib]').disabled); await sleep(500); const g = await x.page.evaluate(() => [document.querySelector('.al-d [name=em]').disabled, !!document.querySelector('.al-nx input'), document.querySelector('.al-d [data-p=ntf]').innerText]); ok('without a mail service the e-mail row is shut and says so', g[0] && !g[1], g[2]); await S.shot(x.page, 'nomail'); await x.ctx.close(); });
  await S.done();
})().catch(e => { console.error(e); process.exit(1); });
