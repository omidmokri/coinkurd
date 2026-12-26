// Author: Omid Dabbaghchi Mokri.
// Films the real Entekhab app on two Android emulators: live site, the Cashu project's practice mint, Bluetooth between
// the two. Every touch is a real touch; before each one the screen is kept with the place that is pressed.
import { execFileSync, spawnSync } from 'node:child_process'; import fs from 'node:fs';
const OUT = process.argv[2] || '/tmp/app'; fs.mkdirSync(OUT, { recursive: true });
const PKG = 'net.entekhab.app', DEV = { A: { s: 'emulator-5554', p: 9301 }, B: { s: 'emulator-5556', p: 9302 } }, meta = {};
const sleep = ms => new Promise(r => setTimeout(r, ms)), log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const adb = (d, ...a) => { const r = spawnSync('adb', ['-s', DEV[d].s, ...a], { encoding: 'utf8', timeout: 60000, maxBuffer: 1e8 }); return (r.stdout || '') + (r.stderr || ''); };
const sh = (d, c) => adb(d, 'shell', c).trim();
async function cdp(d) {
  const D = DEV[d]; if (D.ws && D.ws.readyState === 1) return D; let t;
  for (let i = 0; i < 40; i++) {
    const pid = sh(d, `pidof ${PKG}`).split(/\s+/)[0]; if (pid) { adb(d, 'forward', `tcp:${D.p}`, `localabstract:webview_devtools_remote_${pid}`);
      try { t = (await (await fetch(`http://127.0.0.1:${D.p}/json`)).json()).find(x => x.type === 'page' && /entekhab/.test(x.url)); if (t) break; } catch { } } await sleep(1500);
  }
  if (!t) throw new Error('no page on ' + d);
  D.ws = new WebSocket(t.webSocketDebuggerUrl.replace('localhost', '127.0.0.1')); D.n = 0; D.w = {}; await new Promise((r, j) => { D.ws.onopen = r; D.ws.onerror = j; });
  D.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && D.w[m.id]) { D.w[m.id](m); delete D.w[m.id]; } }; return D;
}
async function send(d, method, params = {}) { const D = await cdp(d), id = ++D.n; return new Promise((r, j) => { const t = setTimeout(() => j(new Error('cdp timeout ' + method)), 90000); D.w[id] = m => { clearTimeout(t); m.error ? j(new Error(JSON.stringify(m.error))) : r(m.result); }; D.ws.send(JSON.stringify({ id, method, params })); }); }
async function ev(d, js) { const r = await send(d, 'Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(d + ' js: ' + JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; }
const find = (sel, txt, last) => `(()=>{const q=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.getClientRects().length&&(${JSON.stringify(txt || '')}===''||e.textContent.includes(${JSON.stringify(txt || '')})));return q[${last ? 'q.length-1' : 0}]})()`;
const until = async (f, ms, what) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await f()) return true; } catch { } await sleep(700); } throw new Error('waited in vain: ' + what); };
const dump = d => { sh(d, 'uiautomator dump /sdcard/u.xml'); return sh(d, 'cat /sdcard/u.xml'); };
const nb = s => { const m = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(s); return m && [+m[1], +m[2], m[3] - m[1], m[4] - m[2]]; };
function origin(d) { if (DEV[d].o) return DEV[d].o; const n = dump(d).split('<node').find(x => /class="android.webkit.WebView"/.test(x)); DEV[d].o = n ? nb(n) : [0, 63, 1080, 2214]; log(d, 'webview at', DEV[d].o); return DEV[d].o; }
async function rect(d, e, scroll) {
  if (scroll) { await ev(d, `(()=>{const e=${e};if(e)e.scrollIntoView({block:'${scroll}'})})()`); await sleep(900); }
  const r = await ev(d, `(()=>{const e=${e};if(!e)return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height,devicePixelRatio]})()`); if (!r) return null; const o = origin(d);
  return [o[0] + r[0] * r[4], o[1] + r[1] * r[4], r[2] * r[4], r[3] * r[4]].map(Math.round);
}
let seq = 0;
async function shot(d, name, rects = {}) {
  const f = `${OUT}/${name}.png`; const b = execFileSync('adb', ['-s', DEV[d].s, 'exec-out', 'screencap', '-p'], { maxBuffer: 1e8, timeout: 60000 }); fs.writeFileSync(f, b);
  meta[name] = { d, i: ++seq, rects }; fs.writeFileSync(OUT + '/meta.json', JSON.stringify(meta, null, 1)); log('shot', name, JSON.stringify(rects));
}
const touch = (d, r) => sh(d, `input tap ${Math.round(r[0] + r[2] / 2)} ${Math.round(r[1] + r[3] / 2)}`);
/* a touch inside the page: a short one, because on a slow emulator 'input tap' turns into a long press */
const tapIn = async (d, r) => { const o = origin(d), k = await ev(d, 'devicePixelRatio'); await send(d, 'Input.synthesizeTapGesture', { x: (r[0] + r[2] / 2 - o[0]) / k, y: (r[1] + r[3] / 2 - o[1]) / k, duration: 40, tapCount: 1, gestureSourceType: 'touch' }); };
/* keep the screen with the place marked, then press it */
async function press(d, name, e, o = {}) { let r = await rect(d, e, o.scroll); if (r) { const w = origin(d); if (r[1] < w[1] + 170 && !/ch-side-btn|ch-x/.test(e) || r[1] + r[3] > w[1] + w[3] - 40 || r[1] < w[1]) r = await rect(d, e, 'center'); } if (!r) { await shot(d, 'ERR-' + name); throw new Error('not found: ' + name); } if (name) await shot(d, name, { tap: r }); await tapIn(d, r); await sleep(o.wait || 1200); return r; }
async function type(d, e, t) { await ev(d, `(()=>{const e=${e};e.focus({preventScroll:true});})()`); await sleep(300); await send(d, 'Input.insertText', { text: t }); await sleep(700); if (/mInputShown=true/.test(sh(d, 'dumpsys input_method'))) { await ev(d, `document.activeElement&&document.activeElement.blur()`); await sleep(900); } }
const store = d => ev(d, `JSON.parse(localStorage.getItem('ek_cashu_v1')||'null')`);
const bal = async d => { const s = await store(d); let n = 0; for (const u in s.mints) for (const p of s.mints[u].proofs) n += +p.amount; return n; };
const ask = d => ev(d, `Promise.race([fetch('https://testnut.cashu.space/v1/info',{cache:'no-store'}).then(r=>'answered '+r.status),new Promise(r=>setTimeout(()=>r('no answer'),6000))]).catch(e=>'failed')`);
/* flight mode with Bluetooth left on: no Wi-Fi, no mobile data */
const net = async (d, on) => {
  if (!on) sh(d, 'settings put global airplane_mode_radios cell,wifi,nfc,wimax; svc wifi disable; svc data disable; cmd connectivity airplane-mode enable'); else sh(d, 'cmd connectivity airplane-mode disable; svc wifi enable; svc data enable');
  /* the app has no network-state permission, so navigator.onLine never changes in it: ask for a real page instead */
  await until(async () => (await ask(d)).startsWith('answered') === on, 90000, d + ' net ' + on); await sleep(on ? 2500 : 2000);
  log(d, 'net', on, '| a real request:', await ask(d), '| onLine', await ev(d, 'navigator.onLine'), '| bluetooth', sh(d, 'settings get global bluetooth_on'));
};
async function native(d, name, re, ms = 15000) { let n; await until(() => { n = dump(d).split('<node').find(x => re.test(x)); return !!n; }, ms, 'dialog ' + name); const r = nb(n); await sleep(500); await shot(d, name, { tap: r }); touch(d, r); await sleep(1500); }
const W = '#ch-wallet ', wbtn = (t, last) => find(W + 'button', t, last);
const side = async (d, name) => { if (!await ev(d, `document.getElementById('ch-app').classList.contains('side-open')`)) await press(d, name, find('#ch-side-btn')); };
const closeSide = async d => { await ev(d, `(()=>{const a=document.getElementById('ch-app');if(!a.classList.contains('side-open'))return;const b=[...document.querySelectorAll('.ch-side .ch-x,#ch-side .ch-x,#ch-side-close')].find(e=>e.getClientRects().length);if(b)b.click();else a.classList.remove('side-open')})()`); await sleep(900); };
const closeW = d => ev(d, `(()=>{const b=document.querySelector('#ch-wallet .ch-x');if(b&&b.getClientRects().length)b.click()})()`);

async function open(d) {
  sh(d, `am start -a android.intent.action.VIEW -d https://entekhab.net/chat/ -n ${PKG}/.MainActivity`); await cdp(d);
  await until(() => ev(d, `!!document.getElementById('ch-app')&&document.readyState==='complete'`), 90000, 'chat page');
  await ev(d, `localStorage.setItem('ck_lang','fa');localStorage.setItem('ek_chat_help','1')`);
  sh(d, `am start -a android.intent.action.VIEW -d https://entekhab.net/chat/?x=1 -n ${PKG}/.MainActivity`); await sleep(6000); if (DEV[d].ws) { try { DEV[d].ws.close(); } catch { } DEV[d].ws = null; }
  await until(() => ev(d, `!!document.getElementById('ch-app')&&document.readyState==='complete'&&!document.getElementById('ch-app').hidden`), 90000, 'chat page again');
  log(d, await ev(d, `navigator.userAgent+' '+innerWidth+'x'+innerHeight+' '+devicePixelRatio+' '+document.documentElement.lang`)); await sleep(5000);
}
async function name(d, n, shots) { await side(d, null); await rect(d, find('#ch-nick'), 'center'); await ev(d, `document.getElementById('ch-nick').value=''`); await type(d, find('#ch-nick'), n); if (shots) await shot(d, d + '-nick', { box: await rect(d, find('#ch-nick')) }); await ev(d, `document.getElementById('ch-nick-f').requestSubmit()`); await sleep(800); await ev(d, `document.activeElement&&document.activeElement.blur()`); await closeSide(d); }
async function walletOn(d) {
  if (d === 'A') { await shot(d, d + '-chat', { tap: await rect(d, find('#ch-side-btn')) }); }
  await side(d, null); await press(d, d + '-side-wallet', find('#ch-wallet-btn'), { scroll: 'center', wait: 2500 });
  await until(() => ev(d, `!!(${wbtn('فهمیدم')})`), 40000, 'wallet intro'); await ev(d, `document.querySelector('#ch-wallet .ch-wintro').scrollIntoView({block:'start'})`); await sleep(700); await shot(d, d + '-intro');
  await press(d, d + '-intro-go', wbtn('فهمیدم'), { scroll: 'center' }); await shot(d, d + '-wallet-new', { tap: await rect(d, wbtn('گرفتن ۱۰۰')) });
}
async function make(d, n, pre) {
  await press(d, pre + '-tab-send', find('.ch-wtabs button', 'ارسال'), { scroll: 'center' });
  await rect(d, find(W + 'input[type=number]'), 'center'); await shot(d, pre + '-amount0', { box: await rect(d, find(W + 'input[type=number]')) });
  await type(d, find(W + 'input[type=number]'), String(n)); const had = (await store(d)).sent.length; await press(d, pre + '-amount', wbtn('ساخت توکن'), { wait: 500 });
  await until(async () => (await store(d)).sent.length > had, 60000, 'token'); await sleep(1500);
  await rect(d, find(W + '.ch-wcode'), 'center'); await shot(d, pre + '-token', { box: await rect(d, find(W + '.ch-wcode')) });
  await rect(d, wbtn('پس گرفتن'), 'center'); await shot(d, pre + '-list', { back: await rect(d, wbtn('پس گرفتن')), row: await rect(d, find(W + '.ch-wrow', 'پس گرفتن')) });
}
async function near(d) {
  await side(d, null); await press(d, d + '-side-near', find('#ch-near-btn'), { scroll: 'center', wait: 1500 });
  for (let i = 0; i < 3; i++) { try { await native(d, `${d}-perm${i + 1}`, /permission_allow_button"/, 9000); } catch { break; } }
  await until(async () => /بلوتوث: /.test(await ev(d, `document.getElementById('ch-status').textContent`)), 40000, 'mesh on ' + d); await shot(d, d + '-near-on');
}
const count = d => ev(d, `document.getElementById('ch-status').textContent`);
async function giveToken(pre) {                       /* A, in the private talk with B: the bitcoin button, then the first token of the list */
  await press('A', pre + '-dm', find('#ch-pay'), { wait: 2000 });
  await press('A', pre + '-put', wbtn('گذاشتن در پیام', false), { scroll: 'center', wait: 1500 });
  await press('A', pre + '-composer', find('#ch-send'), { wait: 1500 }); await until(() => ev('A', `[...document.querySelectorAll('.ch-msg.me')].pop().querySelector('.ch-okn')!==null`), 60000, '📶');
  await ev('A', `document.getElementById('ch-list').scrollTop=1e6`); await sleep(600); await shot('A', pre + '-sent', { box: await rect('A', find('.ch-msg.me', '', true)), ok: await rect('A', find('.ch-okn', '', true)) });
}
async function takeToken(pre, known) {
  await press('B', pre + '-card', find('.ch-tok .ch-btn', 'دریافت در کیف', true), { scroll: 'center', wait: 1500 });
  if (!known) await native('B', pre + '-ask', /android:id\/button1"/);
  await until(async () => (await store('B')).pend.length > 0, 60000, 'kept'); await sleep(1500); await rect('B', find('.ch-tok', '', true), 'center'); await shot('B', pre + '-kept', { box: await rect('B', find('.ch-tok', '', true)) });
}
async function main() {
  for (const d of 'AB') await open(d);
  await shot('A', 'A-first'); await name('A', 'سارا', true); await name('B', 'هیوا');
  await walletOn('A'); await walletOn('B');
  await press('A', 'A-get100', wbtn('گرفتن ۱۰۰'), { scroll: 'center', wait: 300 }); await shot('A', 'A-get100-wait'); await until(async () => await bal('A') === 100, 90000, '100 sat'); await sleep(1500);
  await ev('A', `document.querySelector('#ch-wallet .ch-wbal').scrollIntoView({block:'center'})`); await sleep(500); await shot('A', 'A-has100', { box: await rect('A', find('.ch-wbal .ch-wtest')), row: await rect('A', find(W + '.ch-wrow')) });
  await make('A', 21, 'A21'); await ev('A', `document.querySelector('#ch-wallet .ch-wbal').scrollIntoView({block:'center'})`); await sleep(500); await shot('A', 'A-after21', { box: await rect('A', find('.ch-wbal .ch-wtest')) }); log('left', await bal('A'));
  /* what real money needs: only looked at */
  await press('A', '', find('.ch-wtabs button', 'کیف')); await rect('A', find(W + 'input[type=url]'), 'center'); await shot('A', 'A-real-mint', { box: await rect('A', find(W + 'form')) });
  await press('A', '', find('.ch-wtabs button', 'دریافت')); await shot('A', 'A-real-recv', { box: await rect('A', find(W + '.ch-wsec', 'لایتنینگ')) });
  await press('A', '', find('.ch-wtabs button', 'ارسال')); await rect('A', find(W + '.ch-wsec', 'بیرون بردن'), 'center'); await shot('A', 'A-real-send', { box: await rect('A', find(W + '.ch-wsec', 'بیرون بردن')) });
  await press('A', '', find('.ch-wtabs button', 'پشتیبان')); await shot('A', 'A-backup', { box: await rect('A', find(W + '.ch-wsec', 'پشتیبان گرفتن')) });
  await closeW('A'); await closeW('B');
  await net('A', false); await net('B', false); await shot('A', 'A-offline'); await shot('B', 'B-offline');
  await near('A'); await near('B');
  await until(async () => /۱ دستگاه/.test(await count('A')) && /۱ دستگاه/.test(await count('B')), 180000, 'the two see each other'); await sleep(1500);
  await shot('A', 'A-near1', { box: await rect('A', find('.ch-near-st')), st: await rect('A', find('.ch-bt')) }); await shot('B', 'B-near1');
  await type('B', find('#ch-in'), 'سلام، من هیوام'); await press('B', 'B-hello', find('#ch-send')); await until(() => ev('A', `!!document.querySelector('.ch-msg:not(.me) .ch-who')`), 60000, 'hello'); await sleep(1000);
  await shot('B', 'B-hello-sent'); await press('A', 'A-hello', find('.ch-msg:not(.me) .ch-who')); await press('A', 'A-menu', find('#ch-m-dm')); await giveToken('S1');
  await until(() => ev('B', `!!document.querySelector('#ch-dms .ch-dmrow')`), 60000, 'private message'); await sleep(1000); await shot('B', 'B-got-note', { tap: await rect('B', find('#ch-side-btn')) }); await side('B', null);
  await press('B', 'B-dms', find('#ch-dms .ch-dmrow'), { scroll: 'center', wait: 2500 }); await takeToken('R1');
  await net('B', true); await sleep(1500); await shot('B', 'B-online', { box: await rect('B', find('.ch-tok', '', true)), tap: await rect('B', find('#ch-pay')) });
  if (await bal('B') !== 21) { log('not taken by itself yet, the wallet is opened'); } await press('B', '', find('#ch-pay'), { wait: 1500 }); await until(async () => await bal('B') === 21, 90000, 'B has 21'); await sleep(2000);
  await press('B', '', find('.ch-wtabs button', 'کیف')); await ev('B', `document.querySelector('#ch-wallet .ch-wbal').scrollIntoView({block:'center'})`); await sleep(500); await shot('B', 'B-has21', { box: await rect('B', find('.ch-wbal .ch-wtest')) }); await closeW('B'); await sleep(1200); await rect('B', find('.ch-tok', '', true), 'center'); await shot('B', 'R1-done', { box: await rect('B', find('.ch-tok', '', true)) });
  await net('A', true); await press('A', '', find('#ch-pay'), { wait: 2000 }); await press('A', 'A-check', wbtn('بررسی وضعیت'), { scroll: 'center', wait: 500 }); await until(() => ev('A', `!!(${find(W + '.ch-wrow', 'گیرنده دریافت کرد')})`), 60000, 'A sees it'); await sleep(600); await shot('A', 'A-checked', { box: await rect('A', find(W + '.ch-wrow', 'گیرنده دریافت کرد')) });
  /* the cheat: a token of 5 handed over offline, taken back by the sender first */
  await closeW('A'); await press('A', '', find('#ch-pay'), { wait: 1500 }); await make('A', 5, 'A5'); await closeW('A'); await net('A', false); await net('B', false);
  await until(async () => /۱ دستگاه/.test(await count('A')) && /۱ دستگاه/.test(await count('B')), 180000, 'in range again'); await giveToken('S2');
  await until(() => ev('B', `[...document.querySelectorAll('.ch-tok .ch-btn')].some(b=>b.textContent.includes('دریافت در کیف'))`), 60000, 'second token'); await takeToken('R2', true);
  await net('A', true); await press('A', '', find('#ch-pay'), { wait: 2000 }); await press('A', 'S2-back', wbtn('پس گرفتن'), { scroll: 'center', wait: 500 }); await until(async () => (await store('A')).hist.at(-1).k === 'back', 60000, 'taken back'); await sleep(600); await shot('A', 'S2-backed');
  await net('B', true); await press('B', '', find('#ch-pay'), { wait: 1500 }); await until(async () => (await store('B')).bad.length > 0, 90000, 'B sees it is spent'); await closeW('B'); await sleep(1500); await rect('B', find('.ch-tok', '', true), 'center'); await shot('B', 'R2-bad', { box: await rect('B', find('.ch-tok', '', true)) });
  log('ALL DONE', 'A', await bal('A'), 'B', await bal('B'));
}
main().then(() => process.exit(0), async e => { log('FAILED', e.message); for (const d of 'AB') { try { await shot(d, 'ERR-' + d); } catch { } } process.exit(1); });
