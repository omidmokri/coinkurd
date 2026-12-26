// Author: Omid Dabbaghchi Mokri
/* A page that has opened comes to rest: nothing keeps rewriting it, the edges' light moves fifteen times a second and not sixty, and the
   phone's menu shows what it is asked for. Found and repaired 2026-12-26; this keeps it so.
     BASE=http://127.0.0.1:8080 PW=/path/to/node_modules/playwright CHROME=/usr/bin/google-chrome node tests/test_quiet_pages.mjs [paths,]
   BASE is a built copy of the site. Without a browser only the style rules are checked. */
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = path.resolve(new URL('..', import.meta.url).pathname), BASE = process.env.BASE || ''; let bad = 0; const ok = (c, n, x) => { console.log((c ? 'ok   ' : 'FAIL ') + n + (c || x === undefined ? '' : '  -> ' + JSON.stringify(x).slice(0, 300))); if (!c) bad++; };

/* a rule like «[class*=x] *» has the browser style everything under an element whenever any class on it changes */
for (const f of ['chrome', 'ui2', 'nx', 'deep', 'ask', 'ui']) { const t = fs.readFileSync(path.join(R, 'assets', f + '.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); const m = t.match(/\[class[*^$|~]?=[^\]]*\][^{},]*[\s>+~][^{},]*/g) || []; ok(!m.length, f + '.css asks no element for the class of what it stands in', m); }

/* a motion that never ends is a move or a fade, which the graphics chip does alone; the few others are named here with their reason */
const KNOWN = { 'ekg-spin': 'the turning edge of three invitations, still out of sight', mmFlow: 'fifteen steps a second', 'nx-flow': 'only on the line of the panel under the pointer', 'ask-av': 'the button before .ask-v2, which switches it off', 'ob-sksh': 'only until the numbers have come' };
for (const f of ['chrome.css', 'ui2.css', 'nx.css', 'deep.css', 'ask.css', 'ui.css', 'academy.css', 'mm/mm.css', 'world/world.css', 'obs/obs.css', 'obs/space.css']) {
  const t = fs.readFileSync(path.join(R, 'assets', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), K = {}, odd = []; for (const m of t.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) K[m[1]] = [...new Set([...m[2].matchAll(/[{;]\s*([\w-]+)\s*:/g)].map(x => x[1]))].filter(x => !/^(transform|opacity|translate|rotate|scale|filter|animation-timing-function)$/.test(x));
  for (const m of t.matchAll(/animation:([^;}]*)/g)) for (const one of m[1].split(/,(?![^(]*\))/)) if (/\binfinite\b/.test(one)) for (const w of one.trim().split(/\s+/)) if (K[w] && K[w].length && !KNOWN[w]) odd.push(w + ': ' + K[w].join(' '));
  ok(!odd.length, f + ': no endless motion that has the page painted again and again', [...new Set(odd)]);
}
let chromium = null; try { ({ chromium } = createRequire(import.meta.url)(process.env.PW || 'playwright')); } catch (e) { }
if (!BASE || !chromium) console.log('skip  in the browser: BASE or PW is not set');
else {
  const br = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const open = async (u, phone) => { const p = await (await br.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' })).newPage(); p.err = []; p.on('pageerror', e => p.err.push(String(e))); await p.goto(BASE + u, { waitUntil: 'load' }); await p.waitForTimeout(6000); return p; };
  for (const u of (process.argv[2] || '/calendar/,/coins/btc/,/tools/').split(',')) for (const phone of [true, false]) {
    const p = await open(u, phone), n = await p.evaluate(() => new Promise(r => { const m = {}; let k = 0; const o = new MutationObserver(l => l.forEach(x => { const e = x.target.nodeType === 1 ? x.target : x.target.parentElement, s = (e ? e.tagName.toLowerCase() + '.' + String(e.className.baseVal ?? e.className).split(' ')[0] : '?') + ' ' + x.type; if (/^br-(edge|cloud)/.test(s)) return; k++; m[s] = (m[s] || 0) + 1; })); o.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true }); setTimeout(() => { o.disconnect(); r([k / 3, Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4)]); }, 3000); }));
    ok(n[0] < 12, `${u} ${phone ? 'phone' : 'laptop'}: at rest (${n[0].toFixed(1)} changes a second)`, n[1]);
    const a = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect.getTiming().iterations === Infinity).map(a => [a.animationName, [...new Set(a.effect.getKeyframes().flatMap(f => Object.keys(f)))].filter(k => !/^(offset|computedOffset|easing|composite|transform|opacity|translate|rotate|scale)$/.test(k)).join()]).filter(x => x[1]));
    ok(!a.length, '   and nothing endless that the graphics chip cannot do alone', a); ok(!p.err.length, '   no script error', p.err); await p.close();
  }
  /* a motion nobody sees rests, and goes on when it comes into sight (assets/chrome.js) */
  { const p = await open('/academy/', false), look = () => p.evaluate(() => [...document.querySelectorAll('[data-ek-rest]')].map(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; })); await p.waitForTimeout(2600);
    const a = await look(); ok(a.length > 0 && !a.includes(true), '/academy/: what moves out of sight stands still', a); await p.evaluate(() => { const e = document.querySelector('[data-ek-rest]'); if (e) { e.id = e.id || 'was-resting'; e.scrollIntoView({ block: 'center' }); } }); await p.waitForTimeout(700);
    const b = await look(), c = await p.evaluate(() => { const e = document.getElementById('was-resting'); return !!e && document.getAnimations().some(x => x.effect.target === e && x.playState === 'running'); }); ok(!b.includes(true) && c, '   and moves again when the reader comes to it', [b, c]); await p.close(); }
  { const p = await open('/calendar/', true), top = i => p.evaluate(i => Math.round(document.querySelectorAll('#ekm .ekm-cat[data-k]')[i].getBoundingClientRect().top), i); await p.tap('#ekb .ek-all'); await p.waitForTimeout(900);
    for (const i of [2, 5]) { const b = await p.evaluate(i => { const c = document.querySelectorAll('#ekm .ekm-cat[data-k]')[i]; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, i); await p.touchscreen.tap(...b); await p.waitForTimeout(900); const y = await top(i); ok(y > 40 && y < 200, `phone menu: group ${i + 1} opens at the top of the screen`, y); }
    await p.tap('#ekm input[type=search]'); await p.keyboard.type('بیت'); await p.waitForTimeout(500); const r = await p.evaluate(() => { const a = document.querySelector('#ekm-res a[href]'), b = a && a.getBoundingClientRect(), m = document.getElementById('ekm').getBoundingClientRect(); return [b ? Math.round(b.top) : -1, Math.round(m.top), Math.round(innerHeight - m.bottom)]; }); ok(r[0] > 0 && r[0] < 400, 'phone menu: the answers of its search are on the screen', r); ok(r[1] === 0 && r[2] === 0, 'phone menu: it fills the screen while searching', r); await p.close(); }
  await br.close();
}
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
