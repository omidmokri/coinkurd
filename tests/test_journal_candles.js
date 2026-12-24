/* Author: Omid Dabbaghchi Mokri. node tests/test_journal_candles.js — which candles are asked for, and from whom (sources imitated in their own formats). */
'use strict';
const C = require('../assets/journal/candles.js'), J = require('../assets/journal/core.js'); let n = 0, bad = 0;
const eq = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('✗', m, JSON.stringify(a).slice(0, 300), JSON.stringify(b).slice(0, 300)); } };
const M = 6e4, H = 36e5, D = 864e5, T = Date.UTC(2026, 2, 2, 10, 17, 30), now = T + 400 * D;
let S = C.plan(T, T + 5 * H, now); eq(S.map(s => s[0] / M), [1, 15, 60], 'short trade: minutes, then quarters, then hours'); eq(S[0][1], Date.UTC(2026, 2, 2, 10, 17), 'from the entry minute'); eq(S[0][2], S[1][1], 'no gap');
S = C.plan(T, T + 9 * D, now); eq(S.map(s => s[0] / M), [1, 60, 1, 15, 60], 'long trade'); eq(S.every((s, i) => !i || s[1] === S[i - 1][2]), true, 'no gap, no overlap'); eq(C.plan(T, T + H, T + 2 * H).every(s => s[2] <= T + 2 * H), true, 'never past now');
S = C.plan(T, T + 5 * H, now); eq(S.slice(0, 2).map(s => (s[2] - s[1]) / M), [703, 4320], 'entry 10:17, exit 15:17: minutes to 22:00, then quarters for three days'); eq(S[2][2], T + 5 * H + 30 * D, 'to the thirtieth day'); eq(C.plan(T, T + 5 * H, now, H).map(s => s[0] / M), [60], 'a source with hours only');
eq(C.unit('1000PEPE'), { c: 'PEPE', f: 1000 }, 'a thousand coins a contract'); eq(C.unit('BTC'), { c: 'BTC', f: 1 }, 'one coin');
const asked = []; const px = t => 100 + Math.sin(t / H) * 5;
global.fetch = (u, o0) => { asked.push(u); const q = new URL(u, 'https://x').searchParams, ok = j => Promise.resolve({ ok: true, json: () => Promise.resolve(j) }), er = s => Promise.resolve({ ok: false, status: s });
  const sym = q.get('symbol');
  if (u.includes('binance')) { if (sym !== 'BTCUSDT' && sym !== 'PEPEUSDT') return er(400); const L = q.get('interval') === '1m' ? M : H, out = [], k = sym === 'PEPEUSDT' ? 1e-3 : 1; for (let t = Math.ceil(+q.get('startTime') / L) * L; t <= +q.get('endTime') && out.length < 1000; t += L) out.push([t, px(t) * k + '', (px(t) + 1) * k + '', (px(t) - 1) * k + '', px(t + L) * k + '', '1']); return ok(out); }
  if (u.includes('bybit')) { if (sym !== 'HYPEUSDT') return ok({ retCode: 10001, result: {} }); const L = +q.get('interval') * M, out = []; for (let t = Math.ceil(+q.get('start') / L) * L; t <= +q.get('end') && out.length < 1000; t += L) out.push([String(t), '50', '51', '49', '50', '1']); return ok({ retCode: 0, result: { list: out.reverse() } }); }
  if (u.includes('hyperliquid')) { const w = JSON.parse(o0.body); if (w.req.coin !== 'xyz:XYZ100') return er(500); const L = w.req.interval === '1m' ? M : w.req.interval === '15m' ? 15 * M : H, out = []; if (L === M) return ok([]); for (let t = Math.ceil(w.req.startTime / L) * L; t <= w.req.endTime; t += L) out.push({ t, T: t + L - 1, s: w.req.coin, i: w.req.interval, o: '25000', h: '25050', l: '24950', c: '25010', v: '1', n: 1 }); return ok(out); }
  let m = /^\/data\/ohlc\/(NVDA|CL)_PERP\/1h\/(\d{4})-(\d\d)\.json$/.exec(u); if (m) { if (m[3] === '04') return er(404); const out = [], a = Date.UTC(+m[2], m[3] - 1, 1), z = Date.UTC(+m[2], +m[3], 1); for (let t = a; t < z; t += H) out.push([t / 1000, 150, 152, 148, 151, 1, 1]); return ok(out); }
  return er(404); };
const tr = o => J.clean(Object.assign({ id: 'a', y: 'BTC', mk: 'c', s: 1, q: 1, e: px(T), x: px(T + 5 * H), t0: T, t1: T + 5 * H }, o)), fits = t => b => J.heat(t, b).hs === 1;
(async () => {
  let t = tr({}), b = await C.path(t, fits(t)); eq(asked.length, 3, 'three requests'); eq(b.every((x, i) => !i || x[0] >= b[i - 1][0] + b[i - 1][5]), true, 'bars in order'); let h = J.heat(t, b); eq(h.hs, 1, 'fits'); eq(h.hi >= Math.max(t.e, t.x) && h.lo <= Math.min(t.e, t.x), true, 'holds entry and exit');
  t = tr({ y: '1000PEPE' }); b = await C.path(t, fits(t)); eq(Math.abs(b[0][1] - px(b[0][0])) < 1e-9, true, 'price multiplied back');
  t = tr({ y: 'HYPE', e: 50, x: 50 }); b = await C.path(t, fits(t)); eq([b[0][1], b[0][0] < b[1][0]], [50, true], 'Bybit when Binance has no such coin, oldest first');
  t = tr({ y: 'NVDA', e: 150, x: 151 }); let k0 = asked.length; b = await C.path(t, fits(t)); eq([b.length > 600, b[0][5] / H, asked.slice(k0).some(u => /binance|bybit/.test(u))], [true, 1, false], 'a US share comes from the site\'s own store, and a month not there yet does not spoil it'); t = tr({ y: J.sym('USOIL.cash').c, e: 150, x: 151 }); k0 = asked.length; b = await C.path(t, fits(t)); eq(/CL_PERP/.test(asked[k0]), true, 'oil under its contract name');
  t = tr({ y: J.sym('NAS100').c, e: 25000, x: 25010 }); b = await C.path(t, fits(t)); eq([b[0][1], b[0][5] / H], [25000, 1], 'an index: hours when its minutes are gone'); t = tr({ y: J.sym('US30').c, e: 42000, x: 42010 }); await C.path(t, fits(t)).then(() => eq(1, 0, 'must refuse'), e => eq(e.none, 1, 'an index nobody lists has no source'));
  t = tr({ e: 9000, x: 9001 }); await C.path(t, fits(t)).then(() => eq(1, 0, 'must refuse'), e => eq([e.none, e.mis, e.seen && e.seen.length === 2 && e.seen[0] <= e.seen[1] && e.seen[1] < 9000], [1, 1, true], 'a price that does not fit is refused, and the real one is told'));
  t = tr({ y: 'NOPE' }); await C.path(t, fits(t)).then(() => eq(1, 0, 'must refuse'), e => eq([e.none, !!e.mis], [1, false], 'an unknown market'));
  const N = asked.length; await C.path(t, fits(t)).catch(() => 0); eq(asked.length, N, 'an unknown market is not asked again'); t = tr({ mk: 'irt' }); await C.path(t).catch(() => 0); eq(asked.length, N, 'toman markets ask nobody');
  global.fetch = () => Promise.reject(new Error('offline')); t = tr({ t0: T + 1 }); await C.path(t, fits(t)).then(() => eq(1, 0, 'offline'), e => eq(!!e.none, false, 'offline is not "no such market"'));
  console.log(bad ? `${bad} of ${n} failed` : `ok: ${n} checks`); process.exit(bad ? 1 : 0);
})();
