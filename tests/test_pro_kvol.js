/* Kurdistani Volume (assets/pro/ind.js, id 'kvol'): checked on real BTC 1h candles from the site's own store
   (data/ohlc/BTC/1h, Binance's closed candles) against an independent calculation written here.
   Also checks its six smart-alert presets fire on the same bars as the indicator's own marks.   node tests/test_pro_kvol.js */
global.window = global; global.localStorage = { getItem: () => null, setItem: () => {} };
const fs = require('fs'), R = __dirname + '/../assets/pro/', D = __dirname + '/../data/ohlc/BTC/1h/';
require(R + 'ind.js'); require(R + 'script.js'); require(R + 'salert.js');
const P = global.PRO, I = P.ind;
let n = 0, bad = 0;
function ok(c, what, x) { n++; if (!c) { bad++; console.log('FAIL', what, x === undefined ? '' : JSON.stringify(x)); } }
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

const files = fs.readdirSync(D).filter(f => /\.json$/.test(f)).sort().slice(-3);
const B = [].concat(...files.map(f => JSON.parse(fs.readFileSync(D + f, 'utf8')))).map(r => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] }));
ok(B.length > 1000, 'enough real candles', B.length);

const q = I.params('kvol', {});
ok(q.ma === 40 && q.lo === 0.9 && q.hi === 1.8 && q.ul === 3 && q.gap === 3 && q.trend === 0 && q.bars === 0, 'defaults as in the original', q);
const o = I.compute('kvol', B, q);

/* independent: plain loops */
const V = B.map(b => b.v), N = B.length;
const sma = (a, L, i) => { if (i < L - 1) return NaN; let s = 0; for (let k = i - L + 1; k <= i; k++) s += a[k]; return s / L; };
const lowest = (a, L, i) => { if (i < L - 1) return NaN; let m = Infinity; for (let k = i - L + 1; k <= i; k++) m = Math.min(m, a[k]); return m; };
const SP = B.map(b => b.h - b.l);
let maBad = 0, rvBad = 0, tierBad = 0, capBad = 0, cnt = [0, 0, 0, 0];
const effI = [], bcI = [], scI = [], dryI = [];
for (let i = 0; i < N; i++) {
  const m = sma(V, 40, i), rv = V[i] / m;
  if (i >= 39) {
    if (!near(o.ma[i], m)) maBad++;
    if (!near(o.rv[i], rv)) rvBad++;
    const t = rv > 3 ? 3 : rv > 1.8 ? 2 : rv < 0.9 ? 0 : 1; cnt[t]++;
    if (o.tier[i] !== t) tierBad++;
    if (o.cap[i] !== (V[i] > m * 4) || !near(o.sv[i], Math.min(V[i], m * 4))) capBad++;
    if (!near(o.hl[i], m * 1.8) || !near(o.ul[i], m * 3)) maBad++;
    const sp = SP[i] / sma(SP, 20, i), hi = rv > 1.8, ul = rv > 3;
    if (hi && sp < 0.7) effI.push(i);
    if (ul && sp > 1.5 && B[i].c > B[i].o) bcI.push(i);
    if (ul && sp > 1.5 && B[i].c < B[i].o) scI.push(i);
    if (rv < 0.9 && V[i] === lowest(V, 20, i)) dryI.push(i);
  }
}
ok(maBad === 0, 'volume MA(40) and level lines match on every bar', maBad);
ok(rvBad === 0, 'RVOL matches on every bar', rvBad);
ok(tierBad === 0, 'tiers low/normal/high/ultra match', tierBad);
ok(capBad === 0, 'spikes over 4× MA capped and marked', capBad);
ok(cnt.every(c => c > 0), 'all four tiers occur on real BTC data', cnt);

/* VSA marks: ◆ ▲ ▼ share one minimum gap of 3 bars; the dry-up dot has none */
const any = [...new Set([...effI, ...bcI, ...scI])].sort((a, b) => a - b), kept = new Set(); let last = -1e9;
for (const i of any) if (i - last > 3) { kept.add(i); last = i; }
const marks = k => o[k].map((x, i) => x ? i : -1).filter(i => i >= 0), keep = a => a.filter(i => kept.has(i));
ok(JSON.stringify(marks('eff')) === JSON.stringify(keep(effI)), 'effort-without-result marks', [marks('eff').length, keep(effI).length]);
ok(JSON.stringify(marks('bc')) === JSON.stringify(keep(bcI)), 'buying climax marks', [marks('bc').length, keep(bcI).length]);
ok(JSON.stringify(marks('sc')) === JSON.stringify(keep(scI)), 'selling climax marks', [marks('sc').length, keep(scI).length]);
ok(JSON.stringify(marks('dry')) === JSON.stringify(dryI), 'dry-up marks', [marks('dry').length, dryI.length]);

/* buy/sell split without intrabar data: whole bar on the candle's side */
let spBad = 0; for (let i = 40; i < N; i++) { const exp = B[i].c >= B[i].o ? o.sv[i] : 0; if (!near(o.sb[i], exp)) spBad++; }
ok(spBad === 0, 'buy part falls back to candle direction', spBad);
/* with intrabar data */
const intra = {}; intra[B[N - 2].t] = [30, 10];
const o2 = I.compute('kvol', B, q, { intra });
ok(near(o2.bp[N - 2], 75) && near(o2.sb[N - 2], o2.sv[N - 2] * 0.75), 'intrabar split 30/10 → 75% buy', [o2.bp[N - 2]]);
/* projected volume: half the bar gone → twice the volume so far */
const o3 = I.compute('kvol', B, q, { live: true, sec: 3600, now: B[N - 1].t + 1800 });
ok(near(o3.now.proj, V[N - 1] * 2), 'projected volume of the open bar', [o3.now.proj, V[N - 1]]);

/* alerts: presets fire where the raw conditions hold */
const S = (k) => P.script.cond(P.sa.expr(P.saPresets[k]).expr).series(B);
const on = (s) => s.map((x, i) => x > 0 ? i : -1).filter(i => i >= 0);
const raw = { kvEff: effI, kvBc: bcI, kvSc: scI, kvDry: dryI };
for (const k of Object.keys(raw)) ok(JSON.stringify(on(S(k))) === JSON.stringify(raw[k]), 'alert preset ' + k, [on(S(k)).length, raw[k].length]);
const hiI = [], ulI = []; for (let i = 39; i < N; i++) { const rv = o.rv[i]; if (rv > 3) ulI.push(i); else if (rv > 1.8) hiI.push(i); }
ok(JSON.stringify(on(S('kvUltra'))) === JSON.stringify(ulI), 'alert preset kvUltra', [on(S('kvUltra')).length, ulI.length]);
ok(JSON.stringify(on(S('kvHigh'))) === JSON.stringify(hiI), 'alert preset kvHigh', [on(S('kvHigh')).length, hiI.length]);

const L = N - 1;
console.log('BTC 1h last closed:', new Date(B[L].t * 1000).toISOString(), 'vol', V[L].toFixed(2), 'MA40', o.ma[L].toFixed(2), 'RVOL', o.rv[L].toFixed(3), 'tiers', cnt, 'marks', [effI.length, bcI.length, scI.length, dryI.length]);
console.log('test_pro_kvol.js:', n, 'checks,', bad, 'failed');
process.exit(bad ? 1 : 0);
