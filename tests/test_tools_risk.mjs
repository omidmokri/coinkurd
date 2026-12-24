/* Author: Omid Dabbaghchi Mokri. node tests/test_tools_risk.mjs [folder with node_modules/jsdom] — the position size card of
   /tools/ worked by a pretend visitor in jsdom: risk as percent or as money, target as a price or in R, in three languages,
   against cases worked out by hand. The page's own script runs as it is; every download comes back empty. */
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const at = process.argv[2] || '.', { JSDOM, VirtualConsole } = createRequire(path.resolve(at, 'x.js'))('jsdom'), R = path.resolve(new URL('..', import.meta.url).pathname), F = f => fs.readFileSync(path.join(R, f), 'utf8');
let n = 0, bad = 0; const ok = (c, m, x) => { n++; if (!c) { bad++; console.log('✗', m, x === undefined ? '' : JSON.stringify(x)); } }, wait = ms => new Promise(r => setTimeout(r, ms));
async function open(lang) {
  const errs = [], vc = new VirtualConsole(); vc.on('jsdomError', e => { if (!/Not implemented|Could not load/.test(e.message)) errs.push(e.message); });
  const html = F('tools/index.html').replace('<script src="/assets/ui.js"></script>', () => '<script>' + F('assets/ui.js') + '</script>').replace(/<script src="[^"]*"[^>]*><\/script>/g, '').replace(/<link rel="stylesheet"[^>]*>/g, '');
  const w = new JSDOM(html, { url: 'https://entekhab.net/tools/', runScripts: 'dangerously', virtualConsole: vc, beforeParse(w) { w.localStorage.setItem('ck_lang', lang); w.fetch = () => Promise.resolve({ ok: false }); w.scrollTo = () => { }; w.matchMedia = () => ({ matches: false, addEventListener() { }, addListener() { } }); } }).window; w.addEventListener('error', e => errs.push(e.message)); await wait(400);
  const d = w.document, $ = s => d.querySelector(s), T = k => w.eval('T(' + JSON.stringify(k) + ')');
  const set = o => { for (const k in o) { const x = $('#' + k); x.value = o[k]; x.dispatchEvent(new w.Event('input', { bubbles: true })); } }, get = () => Object.fromEntries([...d.querySelectorAll('#rOut > div')].map(x => [x.querySelector('small').textContent, x.querySelector('b').textContent])), warn = () => $('#rWarn').textContent;
  return { w, d, $, T, set, get, warn, errs };
}
const v = await open('en'), { $, set, get, warn, T } = v, same = (got, want, m) => ok(JSON.stringify(got) === JSON.stringify(want), m, got);
ok($('#rPctU').value === 'p' && $('#rTpU').value === 'p' && $('#rPct').value === '1' && $('#rCap').value === '1000', 'percent and price unless changed');
/* long 100, stop 95, target 110, 1% of 1,000 = 10 at risk; 10 / 5% = 200 → 2 units, 20 of profit, 2R, one win in three */
set({ rEn: 100, rSl: 95, rTp: 110 }); const base = { 'Position size': '$200', Units: '2', 'Loss if stopped': '$10', 'Margin needed': '$200', 'R:R': '2.00', 'Break-even win rate': '33.3%', 'Profit at target': '$20' }; same(get(), base, 'as before: percent and a price'); ok(warn() === '', 'nothing to warn about');
/* the same target in R: twice the 5 between entry and stop → 110 */
set({ rTpU: 'r', rTp: 2 }); same(get(), { 'Position size': '$200', Units: '2', 'Loss if stopped': '$10', 'Margin needed': '$200', 'Target price': '$110', 'R:R': '2.00', 'Break-even win rate': '33.3%', 'Profit at target': '$20' }, 'the target in R');
/* 25 of money: 25 / 5% = 500 → 5 units; 3R = 115 → 75; one in four; 25 of 1,000 = 2.5% */
set({ rPctU: 'm', rPct: 25, rTp: 3 }); same(get(), { 'Position size': '$500', Units: '5', 'Loss if stopped': '$25', 'Margin needed': '$500', 'Risk as share of capital': '2.5%', 'Target price': '$115', 'R:R': '3.00', 'Break-even win rate': '25.0%', 'Profit at target': '$75' }, 'the risk in money');
/* short 100, stop 104, 20 of money: 20 / 4% = 500; 2R below = 92 → 40. Twice the money: liquidation near 150, behind the stop */
set({ rSide: 'short', rSl: 104, rPct: 20, rTp: 2, rLev: 2 }); same(get(), { 'Position size': '$500', Units: '5', 'Loss if stopped': '$20', 'Margin needed': '$250', 'Risk as share of capital': '2%', 'Target price': '$92', 'R:R': '2.00', 'Break-even win rate': '33.3%', 'Profit at target': '$40', 'Approx. liquidation price': '$150' }, 'a short in money and R'); ok(warn() === '', 'a short: no warning');
/* a short cannot aim below zero: 30 × 4 = 120 under 100 */
set({ rTp: 30 }); ok(warn() === T('wTpR') && !('R:R' in get()) && !('Target price' in get()) && get()['Position size'] === '$500', 'an impossible target is said and not counted', get());
/* a fee of 0.1% a side, long 100/95, 10 of money, 2R: 10 / (0.05 + 0.001 × 1.95) = 192.4928; its fees 0.3754; profit 19.2493 − 0.4042 = 18.845 */
set({ rSide: 'long', rSl: 95, rPct: 10, rTp: 2, rLev: 1, rFee: 0.1 }); let g = get(); ok(g['Position size'] === '$192.49' && g['Loss if stopped'] === '$10' && g['Fees if stopped'] === '$0.38' && g['Target price'] === '$110' && g['Profit at target'] === '$18.85' && g['R:R'] === '1.88', 'fees stay inside the risk', g); set({ rFee: '' });
/* refusals and warnings */
set({ rSl: 101 }); ok(!$('#rOut').children.length && warn() === T('wStop'), 'long: a stop above the entry is refused'); set({ rSide: 'short', rSl: 99 }); ok(!$('#rOut').children.length && warn() === T('wStop'), 'short: a stop below the entry is refused'); set({ rSide: 'long', rSl: 100 }); ok(warn() === T('wStop'), 'a stop at the entry too');
set({ rSl: 50, rPct: 2000 }); ok(warn().includes(T('wCap')), 'more money than the capital'); set({ rPct: 0 }); ok(!$('#rOut').children.length && warn() === '', 'no risk, nothing shown'); set({ rPct: -5 }); ok(!$('#rOut').children.length, 'nor a negative one');
set({ rPctU: 'p', rPct: 1, rTpU: 'p', rTp: 110, rSl: 95 }); same(get(), base, 'back to percent and price: the first answer again'); set({ rTp: 90 }); g = get(); ok(warn() === T('wTpS') && Object.keys(g).length === 4 && g['Position size'] === '$200', 'a target on the wrong side is said and not counted', g); set({ rTp: 100 }); ok(warn() === T('wTpS'), 'nor one at the entry'); set({ rSide: 'short', rSl: 105, rTp: 110 }); ok(warn() === T('wTpS') && !('R:R' in get()), 'short: a target above the entry'); set({ rTp: 90 }); ok(warn() === '' && get()['R:R'] === '2.00', 'short: below is right'); set({ rSide: 'long', rSl: 95, rTp: '' }); g = get(); ok(Object.keys(g).length === 4, 'no target: four figures', g);
/* a change of language keeps the units */
set({ rPctU: 'm', rTpU: 'r' }); v.w.eval("lang='fa';uiLang(render)"); ok($('#rPctU').value === 'm' && $('#rTpU').value === 'r', 'units survive a change of language'); ok(!v.errs.length, 'no errors', v.errs);
for (const l of ['fa', 'ckb', 'en']) {
  const x = await open(l); ok(x.$('#rPctU').options.length === 2 && x.$('#rTpU').options.length === 2 && x.$('#rPctU').getAttribute('aria-label') === x.T('rUnitL'), l + ' two units each'); x.set({ rPctU: 'm', rPct: 1500, rTpU: 'r', rTp: 2, rEn: 0.5, rSl: 0.4 }); const t = x.$('#risk').textContent; ok(!/NaN|undefined|null|\[object/.test(t), l + ' clean text', t.match(/.{0,20}(NaN|undefined|null|\[object).{0,20}/)); ok(x.get()[x.T('tpAt')] === '$0.7' && x.warn().includes(x.T('wCap')), l + ' figures', x.get());
  for (const k of ['riskU', 'rUnits', 'tUnits', 'rUnitL', 'tUnitL', 'tpAt', 'riskOf', 'wCap', 'wTpR', 'wTpS']) ok(x.w.eval('I.' + l + '[' + JSON.stringify(k) + ']'), l + ' has ' + k); ok(!x.errs.length, l + ' no errors', x.errs);
}
console.log(bad ? `test_tools_risk.mjs: ${bad} of ${n} failed` : `test_tools_risk.mjs: ok: ${n} checks`); process.exit(bad ? 1 : 0);
