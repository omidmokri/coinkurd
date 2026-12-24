/* The sums behind the 3D chart's timeframe floors, similar days (assets/pro/m3m.js) and vanishing walls (assets/pro/m3v.js). Author: Omid Dabbaghchi Mokri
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
/* a made-up order book: one wall pulled early, one reached by the price, one moved, one that flickers, one too small */
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/pro/m3v.js'), 'utf8'), sb); const Bk = sb.window.PRO.m3v.Book, B1 = new Bk('BTC'); let u = 10;
const small = (s, a) => Array.from({ length: 50 }, (_, i) => [String(100000 + s * (i + 1) * 10), a]);
B1.snap({ lastUpdateId: 10, bids: [...small(-1, '0.1'), ['99700', '20'], ['99600', '15'], ['99955', '12'], ['99500', '11'], ['99400', '12'], ['99300', '13']], asks: [...small(1, '0.1'), ['100300', '20']] }, 1000);
ok('the size stays at $1M when six stand', B1.min === 1e6 && B1.walls.size === 7, [B1.min, B1.walls.size]);
const step = (t, b, a) => B1.diff({ U: u + 1, u: ++u, b: b || [], a: a || [] }, t);
for (let t = 1001; t < 1010; t++) step(t); step(1010, [['99700', '0']]);                       /* pulled, price at 100000 */
step(1011, null, [['100300', '0'], ['100350', '20']]);                                          /* moved */
step(1012, [['99800', '30']]); step(1014, [['99800', '0']]);                                   /* two seconds only */
step(1015, [['99990', '0'], ['99980', '0'], ['99970', '0'], ['99960', '0']]); step(1017, [['99955', '3']]);   /* the price comes down to 99955 and eats it */
const by2 = p => B1.done.find(x => x.p === p);
ok('pulled before the price', by2(99700) && !by2(99700).met && Math.abs(by2(99700).d - 0.3) < 0.01 && by2(99700).e === 1010, by2(99700)); ok('moved is said', by2(100300) && by2(100300).mv === 100350, by2(100300));
ok('a flicker is no wall', !by2(99800)); ok('met by the price', by2(99955) && by2(99955).met, by2(99955)); ok('the others still stand', B1.stand().length === 5, B1.stand().map(x => x.p));
ok('a missing piece asks for the book again', B1.diff({ U: u + 5, u: u + 6, b: [], a: [] }, 1020) === false);
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
