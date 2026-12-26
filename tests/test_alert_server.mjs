/* Author: Omid Dabbaghchi Mokri
   The alerts checked while the site is closed (server/alerts/alerts.mjs): a made-up market and a clock of our own, every case counted.
   Nothing leaves this computer.   node tests/test_alert_server.mjs */
process.env.NO_START = '1'; const HERE = new URL('..', import.meta.url).pathname; process.env.SITE_FILES = HERE + 'assets/pro';
const { checker, canCheck, PROBE } = await import(HERE + 'server/alerts/alerts.mjs');
let n = 0, bad = 0; const ok = (c, what, x) => { n++; if (!c) { bad++; console.log('FAIL', what, x === undefined ? '' : JSON.stringify(x)); } };
const T0 = Date.UTC(2026, 11, 21, 0, 0, 0) / 1000;            /* a Monday */
/* the price of every minute; a test puts its own moves into MOVES: minute → [low, high, close] */
let MOVES = {}, base = m => 100 + 3 * Math.sin(m / 400) + Math.sin(m / 37), DOWN = false, calls = 0, HALT = 0, now = 0;
const min = m => { const o = MOVES['c' + (m - 1)] ?? base(m - 1), c = MOVES['c' + m] ?? base(m), x = MOVES[m]; return { o, c, h: Math.max(o, c, x ? x[1] : 0), l: Math.min(o, c, x ? x[0] : 1e9) }; };
const SEC = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
async function fetcher(u) {
  calls++; if (DOWN) throw new Error('down'); const q = new URL(u); if (!/klines$/.test(q.pathname)) return new Response('{}', { status: 404 });
  const s = SEC[q.searchParams.get('interval')], a = Math.ceil(+q.searchParams.get('startTime') / 1000 / s) * s, z = Math.min(+q.searchParams.get('endTime') / 1000, now / 1000, HALT || 1e12), out = [];
  for (let t = a; t <= z && out.length < 1000; t += s) { let o, h = 0, l = 1e9, c; for (let k = 0; k < s / 60; k++) { const m = (t - T0) / 60 + k; if (T0 + m * 60 > now / 1000) break; const b = min(m); if (!k) o = b.o; h = Math.max(h, b.h); l = Math.min(l, b.l); c = b.c; } out.push([t * 1000, o, h, l, c, 10 + (t / 60) % 7]); }
  return new Response(JSON.stringify(out), { status: 200 });
}
const at = m => { now = (T0 + m * 60 + 3) * 1000; };
const mk = state => checker({ now: () => now, fetcher, state });
let id = 0; const rule = (m, a) => ({ r: 'r' + ++id, g: Math.round((T0 + m * 60) * 1000), a: Object.assign({ sym: 'BTC', k: 'price', c: 'up', v: 1000, mode: 'once', btf: '1h', from: 0 }, a) });
async function play(X, from, to, step = 1) { for (let m = from; m <= to; m += step) { at(m); await X.round(); } return X.DB.q.splice(0); }
const M = 4000;      /* a minute with enough past before it for the indicators */

{ /* a crossing, once; a spike inside one minute; nothing before the alert was set */
  MOVES = { [M + 5]: [90, 130, 0], [M - 3]: [90, 140, 0] }; MOVES[M + 5].pop(); MOVES[M - 3].pop(); at(M); const X = mk(); const r = rule(M, { v: 125 }), d = rule(M, { v: 135 }); X.put(r); X.put(d); const q = await play(X, M + 1, M + 20);
  ok(q.length === 1 && q[0].r === r.r && q[0].s === 'o' && Math.abs(q[0].t / 1000 - (T0 + (M + 5) * 60)) < 60 && q[0].p === 130, 'a spike of a few seconds is seen, once, at its minute; what was before the alert is not', q);
  ok(q[0].t <= now, 'the time told is not in the future');
}
{ /* as late as said */
  MOVES = { [M + 5]: [90, 130] }; at(M); const X = mk(); X.put(rule(M, { v: 125 })); let when = null; for (let m = M + 1; m < M + 10 && !when; m++) { at(m); await X.round(); if (X.DB.q.length) when = now - X.DB.q[0].t; } ok(when > 0 && when < 66000, 'told within 66 seconds of its moment', when);
}
{ /* restart: state on disk; nothing twice, nothing lost */
  MOVES = { [M + 5]: [90, 130], [M + 12]: [90, 130] }; at(M); let X = mk(); const once = rule(M, { v: 125 }), bar = rule(M, { v: 125, mode: 'bar' }), ev = rule(M, { v: 125, mode: 'every' }); [once, bar, ev].forEach(X.put); const q1 = await play(X, M + 1, M + 7); const st = JSON.parse(JSON.stringify(X.DB)); X = mk(st); [once, bar, ev].forEach(X.put); const q2 = await play(X, M + 7, M + 8), q3 = await play(X, M + 9, M + 14);
  ok(q1.length === 3 && q2.length === 0, 'after a restart the same firing is not told again', { q1, q2 }); ok(q3.length === (Math.floor((M + 5) / 60) === Math.floor((M + 12) / 60) ? 1 : 2) && q3.some(x => x.r === ev.r), 'and the next one is', q3);
  /* down for eight minutes over a crossing */
  MOVES = { [M + 5]: [90, 130] }; at(M); X = mk(); X.put(rule(M, { v: 125 })); await play(X, M + 1, M + 3); X = mk(JSON.parse(JSON.stringify(X.DB))); const q4 = await play(X, M + 11, M + 12); ok(q4.length === 1 && !q4[0].late, 'a crossing while the service was away for eight minutes is told when it is back', q4);
  at(M); X = mk(); const w = rule(M, { v: 125 }); X.put(w); await play(X, M + 1, M + 3); X = mk(JSON.parse(JSON.stringify(X.DB))); const q5 = await play(X, M + 45, M + 46); ok(q5.length === 1 && q5[0].late === 1 && X.DB.st[w.r].on, 'after three quarters of an hour it is marked late and the alert goes on waiting', q5);
  MOVES[M + 60] = [90, 130]; const q6 = await play(X, M + 47, M + 62); ok(q6.length === 1 && !q6[0].late && q6[0].s === 'o', 'and rings at the next crossing', q6);
}
{ /* the source is down, then back; the market stands still */
  MOVES = { [M + 5]: [90, 130] }; at(M); const X = mk(); X.put(rule(M, { v: 125 })); DOWN = true; const q0 = await play(X, M + 1, M + 7); DOWN = false; const q = await play(X, M + 8, M + 9); ok(!q0.length && q.length === 1 && !q[0].late, 'no answer from the source: nothing is made up, and the crossing is told once it answers', { q0, q });
  HALT = T0 + (M + 20) * 60; MOVES = {}; const Y = mk(); at(M + 19); Y.put(rule(M + 19, { v: 1, c: 'gt' })); const g = await play(Y, M + 200, M + 205); HALT = 0; ok(g.every(x => x.late) , 'a market that stopped: its old candles do not ring', g);
}
{ /* the conditions */
  MOVES = {}; const b = m => min(m).c, p0 = b(M);
  const run = async (a, moves, to = 30) => { MOVES = moves || {}; at(M); const X = mk(), r = rule(M, a); X.put(r); const q = await play(X, M + 1, M + to); return { q, st: X.DB.st[r.r], X }; };
  let z = await run({ c: 'gt', v: 50 }); ok(z.q.length === 1, '«above» that already holds rings at once', z.q);
  z = await run({ c: 'gt', v: 50, mode: 'every' }, {}, 10); ok(z.q.length >= 8 && z.q.length <= 10 && new Set(z.q.map(x => x.s)).size === z.q.length, '«once a minute»: at most one a minute, each with its own name', z.q.length);
  z = await run({ c: 'gt', v: 50, mode: 'bar', btf: '5m' }, {}, 21); ok(z.q.length === 5 && z.q.every(x => +x.s.slice(1) % 300 === 0), '«once per candle»: one for each five-minute candle', z.q.map(x => x.s));
  z = await run({ k: 'range', c: 'out', v: 80, v2: 120 }, { [M + 9]: [70, 101] }); ok(z.q.length === 1 && z.q[0].p === 70, 'leaving a channel', z.q);
  z = await run({ c: 'pup', v: 10, base: p0, mode: 'every' }, Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['c' + (M + i), p0 * 1.12 ** Math.floor(i / 10)]))); ok(z.q.length === 2 && z.st.base > p0 * 1.2, '«up 10%» again and again: each counts from the last', z);
  z = await run({ k: 'draw', c: 'cross', did: 'd', dk: 'trend', d: { id: 'd', k: 'trend', pts: [{ t: T0 + (M - 10) * 60, p: 150 }, { t: T0 + (M + 30) * 60, p: 70 }], s: {} } }); const L = m => 150 - 80 * (m - M + 10) / 40, x = (z.q[0].t / 1000 - T0) / 60; ok(z.q.length === 1 && Math.abs(L(x) - b(Math.round(x))) < 4, 'a sloped line that comes down on the price: at the minute they meet', { x, l: L(x), p: b(Math.round(x)) });
  z = await run({ exp: (T0 + (M + 4) * 60) * 1000, v: 125 }, { [M + 5]: [90, 130] }); ok(!z.q.length, 'over its end date: silent', z.q);
  z = await run({ mode: 'close', c: 'up', v: 125, btf: '5m' }, { [M + 2]: [90, 130] }); ok(!z.q.length, '«on close»: a wick does not ring', z.q);
  z = await run({ mode: 'close', c: 'up', v: 125, btf: '5m' }, Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['c' + (M + 2 + i), 130]))); ok(z.q.length === 1 && +z.q[0].s.slice(1) % 300 === 0 && z.q[0].p === 130, 'a close beyond it does', z.q);
  z = await run({ k: 'move', c: 'mupp', v: 8, nb: 3, btf: '5m', mode: 'close' }, Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['c' + (M + 9 + i), 115]))); ok(z.q.length >= 1 && z.q.length <= 3, 'up 8% within three candles', z.q);
  /* indicators: the server's answer against the page's own reading of the same candles */
  const X = mk(), P = X.R.P; for (const [nm, a] of [['RSI', { k: 'ind', c: 'up', v: 55, tf: '5m', mode: 'close', ind: { id: 'rsi', len: 14 } }], ['two averages', { k: 'ind', c: 'up', tf: '5m', mode: 'close', ind: { id: 'xma', len: 9, len2: 21 } }], ['MACD', { k: 'ind', c: 'down', tf: '15m', mode: 'close', ind: { id: 'macd' } }], ['Bollinger', { k: 'ind', c: 'gt', tf: '5m', mode: 'close', ind: { id: 'bb', len: 20 } }], ['any built-in', { k: 'ind', c: 'cross', v: 50, tf: '5m', mode: 'close', ind: { id: 'gen', def: 'rsi', k: 'v', p: { len: 14 } } }]]) {
    z = await run(a, {}, 700); const s = SEC[a.tf] / 60, B = []; for (let t = M + 700 - s * 1100 - (M + 700) % s; t + s <= M + 700; t += s) { let h = 0, l = 1e9; for (let k = 0; k < s; k++) { const q = min(t + k); h = Math.max(h, q.h); l = Math.min(l, q.l); } B.push({ t: T0 + t * 60, o: min(t).o, h, l, c: min(t + s - 1).c, v: 10 + ((T0 + t * 60) / 60) % 7 }); }
    const want = []; for (let i = 300; i < B.length; i++) if (B[i].t + s * 60 > T0 + M * 60 && P.alertEval(a, B.slice(0, i + 1))) want.push('t' + B[i].t); const got = z.q.map(x => x.s); ok(want.length > 0 && JSON.stringify(want) === JSON.stringify(got), nm + ': the same candles as on the page', { want: want.length, got: got.length, d: want.filter(x => !got.includes(x)).concat(got.filter(x => !want.includes(x))).slice(0, 4) });
  }
  z = await run({ k: 'multi', tf: '5m', mode: 'close', expr: 'ta.rsi(close, 14) > 55 and close > ta.ema(close, 20)' }, {}, 400); ok(z.q.length >= 1 && new Set(z.q.map(x => x.s)).size === z.q.length, 'several conditions: at the candle where they turn true', z.q.length);
  z = await run({ k: 'ind', c: 'up', v: 70, tf: '1h', mode: 'once', rt: 1, ind: { id: 'rsi', len: 14 } }, Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['c' + (M + 6 + i), 118])), 30); ok(z.q.length === 1 && z.q[0].t < (T0 + (M + 12) * 60) * 1000, 'read on the open candle where the person asked for it', z.q);
}
{ /* what it does not take, and a rule that is wrong */
  MOVES = {}; at(M); const X = mk(); ok(canCheck(X.R, { sym: 'BTC', k: 'price' }) && !canCheck(X.R, { sym: 'BTC', k: 'our', ind: {} }) && !canCheck(X.R, { sym: 'BTC', k: 'ind', ind: { id: 'gen', def: 'nope' } }) && !canCheck(X.R, { sym: 'BTC', k: 'multi', tf: '1h', expr: 'evil(' }) && !canCheck(X.R, { sym: 'BTC', k: 'ind', ind: { id: 'gen', def: '__proto__' } }), 'knows what it can check');
  const w = rule(M, { k: 'ind', c: 'up', tf: '5m', mode: 'close', ind: { id: 'gen', def: 'nope', k: 'v' } }), g = rule(M, { c: 'gt', v: 1 }); X.put(w); X.put(g); const q = await play(X, M + 1, M + 2); ok(q.length === 1 && q[0].r === g.r, 'a rule it cannot read stops nobody else', q); X.put({ r: g.r }); ok(!X.DB.rules[g.r] && !X.DB.st[g.r], 'dropped when the person deletes it');
  ok(Object.entries(PROBE).every(([k, s]) => (X.R.P.inst(s) || {}).kind === k), 'every kind of market is tried on a symbol of that very kind', Object.entries(PROBE).map(([k, s]) => [k, (X.R.P.inst(s) || {}).kind]));
  /* cost: a thousand price alerts on 60 markets and 300 indicator alerts, on this computer */
  const Y = mk(), S = Array.from({ length: 60 }, (_, i) => 'C' + i); for (let i = 0; i < 1000; i++) Y.put(rule(M, { sym: S[i % 60], v: 1000 + i })); for (let i = 0; i < 300; i++) Y.put(rule(M, { sym: S[i % 60], k: 'ind', c: 'up', v: 99, tf: '5m', mode: 'close', ind: { id: 'rsi', len: 14 } })); await play(Y, M + 1, M + 1); calls = 0; const c = process.cpuUsage(); at(M + 2); const r = await Y.round(), u = process.cpuUsage(c); at(M + 5); const c2 = process.cpuUsage(), r2 = await Y.round(), u2 = process.cpuUsage(c2); console.log('cost', { calls, ordinary_minute: r, cpu_ms: Math.round((u.user + u.system) / 1000), candle_minute: r2, cpu2_ms: Math.round((u2.user + u2.system) / 1000), mb: Math.round(process.memoryUsage().rss / 1048576) }); ok(calls < 200, 'one question per market a minute', calls);
}
console.log(bad ? bad + ' of ' + n + ' FAILED' : 'ALL GOOD ' + n); process.exit(bad ? 1 : 0);
