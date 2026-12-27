// Author: Omid Dabbaghchi Mokri. The bot's buttons in Telegram's web version open our pages in a frame of web.telegram.org: they must show
// there, and stay hidden in anybody else's frame. The live site with this copy's assets/chrome.js.   node tests/tg_frame_live.mjs
import { chromium, firefox } from 'playwright'; import fs from 'fs'; import { execSync } from 'child_process';
const js = fs.readFileSync(new URL('../assets/chrome.js', import.meta.url), 'utf8');
const urls = [...new Set(JSON.parse(execSync(`python3 -c "import sys,json;sys.path.insert(0,'scripts');import bot_site as B;print(json.dumps([x['web_app']['url'] for k in B.PAGES for r in B.open_rows(k,'fa') for x in r if 'web_app' in x]))"`)).concat(['https://entekhab.net/market/', 'https://entekhab.net/safety/?tab=url']))];
let bad = 0;
for (const [name, eng] of [['chromium', chromium], ['firefox', firefox]]) {
  const br = await eng.launch(), cx = await br.newContext({ viewport: { width: 420, height: 740 }, serviceWorkers: 'block' });
  await cx.route('https://entekhab.net/assets/chrome.js*', r => r.fulfill({ contentType: 'text/javascript', body: js }));
  for (const h of ['web.telegram.org', 'evil.example']) await cx.route(`https://${h}/**`, r => r.fulfill({ contentType: 'text/html', body: `<body style="margin:0"><iframe style="width:420px;height:740px;border:0" sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-modals" src="${new URL(r.request().url()).searchParams.get('u')}"></iframe>` }));
  if (eng === chromium) { const h = (await cx.request.get('https://entekhab.net/journal/')).headers(); console.log('headers:', h['x-frame-options'], '|', h['content-security-policy']); }
  const one = async (h, u) => {
    const p = await cx.newPage(); let s = {};
    try { await p.goto(`https://${h}/k/?u=${encodeURIComponent(u)}`, { timeout: 40000 }); await p.waitForTimeout(6000); const f = p.frames().find(x => x.url().startsWith('https://entekhab.net'));
      s = f ? await f.evaluate(() => ({ n: document.body.innerText.length, shown: getComputedStyle(document.body).display !== 'none', c: document.querySelectorAll('canvas').length, w: document.documentElement.scrollWidth })) : { none: p.frames().map(x => x.url().slice(0, 60)) }; } catch (e) { s = { err: String(e).slice(0, 80) }; }
    const ok = h === 'evil.example' ? s.shown === false || (s.none && s.none.length === 2 && !s.none[1].includes('entekhab.net')) :      // hidden by the page, or never let in
      s.shown && (s.n > 200 || s.c > 0) && s.w <= 424; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, h, u, JSON.stringify(s)); await p.close();
  };
  for (let i = 0; i < urls.length; i += 5) await Promise.all(urls.slice(i, i + 5).map(u => one('web.telegram.org', u)));
  await one('evil.example', 'https://entekhab.net/journal/'); await br.close();
}
console.log(bad, 'failures'); process.exit(bad ? 1 : 0);
