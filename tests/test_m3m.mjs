/* The sums behind the 3D chart's timeframe floors and similar days (assets/pro/m3m.js). Author: Omid Dabbaghchi Mokri
   Usage: node tests/test_m3m.mjs */
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), sb = { window: { PRO: {} } }; sb.document = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/pro/m3m.js'), 'utf8'), sb);
const C = sb.window.PRO.m3m.calc; let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'PASS ' : 'FAIL ') + n + (v ? '' : ' — ' + JSON.stringify(x))); };
/* a zigzag that turns at exactly 110 three times and at 100 three times */
const z = []; for (let i = 0; i < 120; i++) { const k = i % 40, p = k < 20 ? 100 + k / 2 : 110 - (k - 20) / 2; z.push({ t: i * 3600, o: p, c: p, h: p + 0.1, l: p - 0.1 }); }
const tr = C.turns(z); ok('turns only at the tops and the bottoms', tr.every(x => x.s === 1 ? Math.abs(x.p - 110.1) < 1e-9 : Math.abs(x.p - 99.9) < 1e-9) && tr.filter(x => x.s === 1).length === 3 && tr.filter(x => x.s === -1).length === 2, tr);
const L = C.levels(z); ok('two levels, counted', L.list.length === 2 && L.list.some(l => l.n === 3) && L.list.some(l => l.n === 2), L.list.map(l => [l.p, l.n]));
const A = { lv: L }, B = { lv: { list: [{ p: 110.3, n: 2, turns: [], last: 1 }, { p: 105, n: 2, turns: [], last: 1 }] } }, M = C.meet([A, null, B], 0.3);
ok('timeframes meet within the tolerance and only there', M.filter(m => m.n === 2).length === 1 && Math.abs(M.find(m => m.n === 2).p - 110.2) < 1e-9 && M.length === 3, M.map(m => [m.p, m.ks]));
ok('a group is never wider than its limit', C.pack([{ p: 1 }, { p: 1.2 }, { p: 1.4 }, { p: 1.6 }], 0.3).every(g => g[g.length - 1].p - g[0].p <= 0.3 + 1e-12));
/* a year of hours whose days repeat every 7 days, with seeded noise: the nearest days must be the same weekday, and the counts must equal a count by hand */
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5, by = {}; let lp = Math.log(100); const N = 24 * 330, shape = Array.from({ length: 168 }, () => rnd() * 0.02);
for (let i = 0; i < N; i++) { lp += shape[i % 168] + rnd() * 0.002; by[i * 3600] = { t: i * 3600, c: Math.exp(lp) }; }
const T = (N - 1) * 3600, D = C.shape(by, T, 0, 'X'); ok('the nearest days are the same weekday', D.near.every(x => (T - x.t) % (7 * 86400) === 0), D.near.map(x => (T - x.t) / 86400));
ok('sorted by likeness', D.near.every((x, i) => !i || x.d >= D.near[i - 1].d)); const end = t => by[t + 86400].c / by[t].c - 1;
ok('what came after is the real next 24 hours', D.near.every(x => Math.abs(x.post[24] / 100 - end(x.t)) < 1e-9)); ok('the count is right', D.up === D.near.filter(x => end(x.t) > 0).length && D.up + D.down === D.near.length);
let up = 0, n = 0; for (let d = 1; T - d * 86400 - 86400 >= 0; d++) { const t = T - d * 86400; let u = 0; for (let i = 0; i < 720; i++) if (by[t - (i + 1) * 3600]) u++; if (u <= 240) continue; n++; if (end(t) > 0) up++; }
ok('the baseline counts every day', D.all === n && Math.abs(D.allUp - up / n * 100) < 1e-9, [D.all, n, D.allUp, up / n * 100]);
const gap = { ...by }; delete gap[T - 5 * 3600]; let threw = false; try { C.shape(gap, T, 0, 'X'); } catch (e) { threw = true; } ok('a missing hour is said, never filled in', threw);
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
