// Author: Omid Dabbaghchi Mokri
// The backtest runner: Omid's indicators over the past, on his own server, as they would have looked at the time.
//
// It opens the vault's runner page exactly as the live runner does (same sign-in, same engine fixes) and asks it to run
// his indicators again and again, each time with the candles cut at one past moment. Only what an indicator marked in
// the newest stretch before that moment is used, so nothing from the future can slip in. Then a sample of the marks is
// checked one by one: the candles are cut right after the mark's own candle, and the mark must already be there.
//
// The code goes from the vault into the page's memory only. This file never reads, logs or stores it. What is kept in
// /out: for every run the market, timeframe, moment and the marks (time and side), and the results worked out of them.
import { createRequire } from 'node:module';
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync, existsSync, writeFileSync, appendFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { report, checked, agree } from './report.mjs';
import { deepReport, deepProbes } from './strategy.mjs';
const APP = process.env.APP_DIR || '/app';
const { chromium } = createRequire(APP + '/')('playwright-core');
const MK = await import(APP + '/markets.mjs');
const { patchCore, patchPinets } = await import(APP + '/corefix.mjs');

const TEST = process.env.RUNNER_TEST === '1', VAULT = (process.env.VAULT_URL || '').replace(/\/+$/, '');
if (!(/^https:\/\/[a-z0-9.-]+$/i.test(VAULT) || (TEST && /^http:\/\/127\.0\.0\.1:\d+$/.test(VAULT)))) { console.error('VAULT_URL must be https://host'); process.exit(2); }
const KEY = createPrivateKey(readFileSync(process.env.KEY_FILE || '/run/secrets/runner.key'));
const OUT = process.env.OUT_DIR || '/out', LIVE = process.env.LIVE_DIR || '/live', HELPERS = Math.max(1, +process.env.HELPERS || 3);
// DEEP=1: only a strategy, worked out as the live server and TradingView do: some 20,000 bars, closed bars only (its own OUT_DIR)
const DEEP = process.env.DEEP === '1', DEEP_MIN = +process.env.DEEP_MIN || 20000;
const list = (v, d) => String(v || d).split(',').map(x => x.trim()).filter(Boolean);
const SYMS = list(process.env.SYMS, 'BTC,ETH,SOL');
const MAIN = list(process.env.MAIN_IDS, 'kurdistani-mokri,kurdistan-omid-d-mokri,kurdistan-eagle-v2,kurdistan-eagle-pro,kurdistan-eagle-pro-md3po,kurdistan-roj,kurdistan-roj-rsi');
// timeframe: candles tested, and how many candles lie between two cuts
const SPAN = JSON.parse(process.env.SPAN || '{"4h":[2000,100],"1h":[2000,100],"1d":[1000,100]}');
const PROBES = +process.env.PROBES || 8, WINDOW = 1000;   // 1000 candles, the open one among them, as the live runner gives
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/i, HOUR = 3600;
const secOf = tf => MK.TFX[tf];
const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace('T', ' '), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const writeAtomic = (f, b) => { writeFileSync(f + '.tmp', b); renameSync(f + '.tmp', f); };

// ---------------------------------------------------------------- the plan (kept, so a restart goes on where it was)
const planF = path.join(OUT, 'plan.json'), runsF = path.join(OUT, 'runs.jsonl'), progF = path.join(OUT, 'progress.json');
let plan;
if (existsSync(planF)) plan = JSON.parse(readFileSync(planF, 'utf8'));
else {
  const now = Math.floor(Date.now() / 1000), end = {}; for (const tf of Object.keys(SPAN)) end[tf] = Math.floor(now / secOf(tf)) * secOf(tf);
  plan = { at: now, end, span: SPAN, syms: SYMS, main: MAIN, others: null, twins: {} };
  writeAtomic(planF, JSON.stringify(plan));
}
const SP = plan.span, TFL = Object.keys(SP);
const done = new Map();                                             // id|s|tf|cut -> the run
if (existsSync(runsF)) for (const l of readFileSync(runsF, 'utf8').split('\n')) { if (!l) continue; try { const r = JSON.parse(l); if (r.e === 'data' && r.w === undefined) continue; /* from before the retries: asked again */ done.set([r.id, r.k, r.tf, r.cut].join('|'), r); } catch { } }

// the other indicators worth testing: those whose newest live result on these markets holds at least one buy mark; an
// indicator whose marks are all the same as another's (a copy of one script) is tested once
function others() {
  const seen = {}, buys = new Set();
  for (const s of plan.syms) for (const tf of TFL) {
    let j = {}; try { j = JSON.parse(readFileSync(path.join(LIVE, encodeURIComponent(s) + '~' + tf + '.json'), 'utf8')); } catch { continue; }
    for (const [id, v] of Object.entries(j)) {
      if (!ID_RE.test(id)) continue;
      let r; try { r = JSON.parse(v); } catch { continue; }
      const m = (Array.isArray(r.s) ? r.s : []).filter(q => Array.isArray(q));
      if (m.some(q => q[1] === 'b')) buys.add(id);
      (seen[id] || (seen[id] = [])).push(s + tf + ':' + m.map(q => q[0] + q[1]).join(','));
    }
  }
  const by = new Map(), twins = {}, out = [];
  for (const id of [...plan.main.filter(x => buys.has(x)), ...[...buys].filter(x => !plan.main.includes(x)).sort()]) {
    const k = seen[id].join(';'), t = by.get(k);
    if (t && k.length > 200) { twins[id] = t; continue; }
    by.set(k, id); if (!plan.main.includes(id)) out.push(id);
  }
  return { out, twins };
}

// ---------------------------------------------------------------- candles, cut at a past moment
const nums = k => [+k[1], +k[2], +k[3], +k[4], +k[5]];
async function getJ(u) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.status === 429 || r.status === 418) await sleep(60e3); if (!r.ok) throw Object.assign(new Error('http ' + r.status), { no: r.status === 400 }); return await r.json(); }
    catch (e) { if (i >= 4 || e.no) throw e; await sleep(1500 * (i + 1)); }
  }
}
const BN = process.env.BN_URL || 'https://data-api.binance.vision', NAT = new Set(['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '3d', '1w', '1M']);
async function klines(pair, tf, from, to) {                        // bars that open in [from, to)
  const out = []; let a = from;
  while (a < to) {
    const j = await getJ(`${BN}/api/v3/klines?symbol=${pair}&interval=${tf}&limit=1000&startTime=${a * 1000}&endTime=${to * 1000 - 1}`);
    if (!Array.isArray(j) || !j.length) break;
    for (const k of j) out.push([k[0] / 1000, ...nums(k)]);
    const last = j[j.length - 1][0] / 1000; if (j.length < 1000 || last < a) break; a = last + 1;
  }
  return out;
}
const once = new Map(), perCut = new Map();                         // whole histories are kept; the ones for a single moment pass by
const keep = (M, max) => (k, f) => { let p = M.get(k); if (!p) { p = f(); M.set(k, p); p.catch(() => M.delete(k)); if (M.size > max) M.delete(M.keys().next().value); } return p; };
const cached = keep(once, 500), cachedCut = keep(perCut, 60);
const closeOf = (t, tf) => { if (tf !== '1M') return t + secOf(tf); const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; };
const oldest = Math.min(...TFL.map(tf => plan.end[tf] - (SP[tf][0] + WINDOW + 5) * secOf(tf)));
const newest = Math.max(...TFL.map(tf => plan.end[tf])) + HOUR;
const hours = pair => cached('h|' + pair, () => klines(pair, '1h', oldest, newest));
const chart = (s, tf) => cached('c|' + s + tf, () => klines(MK.kindOf(s).base + 'USDT', tf, plan.end[tf] - (SP[tf][0] + WINDOW + 5) * secOf(tf), newest));
const lower = (rows, t) => { let a = 0, b = rows.length; while (a < b) { const m = (a + b) >> 1; if (rows[m][0] < t) a = m + 1; else b = m; } return a; };
// what a chart showed at the moment `cut`: closed bars, the bigger bar still being made (from its hours so far), and the
// bar that has just opened, which holds only its opening price. In the runner's own form, as markets.mjs marketRows gives
// it: [open time in milliseconds, open, high, low, close, volume, close time in milliseconds]
export async function rowsAt(s, tf, cut) {
  const k = MK.kindOf(s), sec = tf === '1M' ? 2592000 : secOf(tf);
  if (!k || !sec) return null;
  const pair = k.kind === 'usdt' ? k.base + 'USDT' : k.kind === 'pair' ? k.pair : '';
  if (pair && NAT.has(tf)) {
    try { const r = await coinAt(k.kind === 'usdt' ? s : '', pair, tf, sec, cut); if (r.length) return r.map(x => [x[0] * 1000, x[1], x[2], x[3], x[4], x[5], closeOf(x[0], tf) * 1000]); }
    catch (e) { if (!e.no) throw e; }                              // no such pair on Binance: the live source below may have it
  }
  const all = await cached('m|' + s + tf, async () => { const now = Math.floor(Date.now() / 1000);
    return (await (MK.tfOk(k, tf) ? MK.marketRows(s, tf, now, []) : sec < 86400 && MK.tfOk(k, '1d') && MK.spreadRows ? MK.spreadRows(s, tf, now, []) : null)) || []; });
  return all.filter(r => r[6] <= cut * 1000);                       // other markets: the live source's own rows, closed by then
}
async function coinAt(s, pair, tf, sec, cut, whole) {
  let rows = whole || (SP[tf] && plan.syms.includes(s) ? await chart(s, tf) : null);
  if (!rows) rows = await cachedCut('w|' + pair + tf + cut, () => klines(pair, tf, cut - (WINDOW + 2) * sec, cut));
  const W = whole ? whole.length + 2 : WINDOW, out = rows.slice(0, lower(rows, cut)).slice(-W);
  if (!out.length) return out;
  const H = await hours(pair), last = out[out.length - 1], made = t => {      // a bar from its hours so far, up to the moment
    const part = H.slice(lower(H, t), lower(H, cut));
    return part.length ? [t, part[0][1], Math.max(...part.map(r => r[2])), Math.min(...part.map(r => r[3])), part[part.length - 1][4], part.reduce((a, r) => a + r[5], 0)] : null;
  };
  const next = closeOf(last[0], tf);
  if (next > cut) { if (sec > HOUR) { const m = made(last[0]); out.pop(); if (m) out.push(m); } }                     // still being made at that moment
  else if (next === cut) { const i = lower(H, cut), o = H[i] && H[i][0] === cut ? H[i][1] : last[4]; out.push([cut, o, o, o, o, last[5] * 0.02]); }
  else if (sec > HOUR) { const m = made(next); if (m) out.push(m); }
  return out.slice(-W);
}
// the history TradingView works a script out on (as deepBars in markets.mjs): the chart's bars end at the last closed one, a
// higher timeframe the script reads reaches back further and keeps the bar still being made. The first bar stays the same
// for every past moment, so two moments differ only in what came after
const deepFrom = tf => { const d = new Date((plan.end[tf] - DEEP_MIN * secOf(tf)) * 1000); return DEEP_MIN < 20000 ? d.getTime() / 1000 : Math.max(Date.UTC(2010, 0, 1), Date.UTC(d.getUTCFullYear(), secOf(tf) < 3600 ? d.getUTCMonth() : 0, 1)) / 1000; };
const deepHist = (pair, tf, from) => cached('d|' + pair + tf + from, () => klines(pair, tf, from, newest));
const deepBars = (s, tf) => deepHist(MK.kindOf(s).base + 'USDT', tf, deepFrom(tf));
export async function deepAt(s, tf, cut, unit) {
  const k = MK.kindOf(s), sec = tf === '1M' ? 2592000 : secOf(tf);
  if (!k || !sec || !SP[unit] || k.kind !== 'usdt' || !NAT.has(tf)) return rowsAt(s, tf, cut);
  const form = r => r.map(x => [x[0] * 1000, x[1], x[2], x[3], x[4], x[5], closeOf(x[0], tf) * 1000]);
  if (tf === unit) { const a = await deepBars(s, tf); return form(a.slice(0, lower(a, cut)).filter(x => closeOf(x[0], tf) <= cut)); }
  const pair = k.base + 'USDT', a = await deepHist(pair, tf, Math.max(Date.UTC(2010, 0, 1) / 1000, deepFrom(unit) - (sec > secOf(unit) ? DEEP_MIN * sec : 0)));
  return form(await coinAt('', pair, tf, sec, cut, a));
}

// ---------------------------------------------------------------- the runner page
const V = VAULT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function patchRunner(js) {
  const P = [
    [/const POOL = \d+, UNITS = \d+,/, () => `const POOL = ${HELPERS}, UNITS = 1,`, 1],
    ['BUDGET = 60000', 'BUDGET = 1e15'],
    ['RUN_MS = 180e3', DEEP ? 'RUN_MS = 2400e3' : 'RUN_MS = 420e3'],
    // a library saved with its version in the name (enhanced_ta_14) is taken first for that version
    ['  const it = items.find(x => want.includes(norm(x.name)));',
      '  const ver = String(path || \'\').split(\'/\')[2] || \'\', au = norm(String(path || \'\').split(\'/\')[0] || \'\'), aw = au ? want.map(w => au + w) : [];\n'
      + '  const vers = L => ver ? L.flatMap(w => [w + ver, w + \'v\' + ver]) : [], all = L => L.length ? items.filter(x => L.includes(norm(x.name))) : [];\n'
      + '  // two saved with one name (ta by LucF, ta by TradingView): the one whose header names the author of the import (© LucF), read in memory only\n'
      + '  const pick = async L => { const c = all(L); if (c.length < 2 || !au) return c[0]; for (const x of c) { try { if (norm((await codeOf(x.id)).slice(0, 800)).includes(\'©\' + au)) return x; } catch { } } return c[0]; };\n'
      + '  // the name saved with the author (LucF ta) wins over a library of another author with the same name (TradingView ta)\n'
      + '  const it = (await pick(vers(aw))) || (await pick(aw)) || (await pick(vers(want))) || (await pick(want));'],
  ];
  for (const [a, b, must] of P) { const hit = a instanceof RegExp ? a.test(js) : js.includes(a); if (hit) js = js.replace(a, b); else if (must) throw new Error('the runner page changed: helpers could not be set'); else log('runner page: one change did not apply (' + String(a).slice(0, 30) + ')'); }
  return js + `
;(function () {
  // candles are asked for the run's own moment: the run that asks is known when its helper's message arrives
  let cutNow = 0, unitNow = ''; const kept = new Map(), first = getBars;
  getBars = function (s, tf) {
    if (!cutNow) return first(s, tf);
    const cut = cutNow, u = unitNow, k = s + '|' + tf + '|' + cut + '|' + u, hit = kept.get(k); if (hit) return hit;
    const p = fetch('/api/candles?s=' + encodeURIComponent(s) + '&tf=' + encodeURIComponent(tf) + '&cut=' + cut + '&u=' + u, { credentials: 'same-origin' })
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok || !Array.isArray(j.k) || !j.k.length) throw { why: r.status === 422 ? 'tf' : 'nodata', sym: s, tf }; return flatRows(j.k); });
    p.catch(() => { if (kept.get(k) === p) kept.delete(k); }); kept.set(k, p); while (kept.size > ${DEEP ? 12 : 60}) kept.delete(kept.keys().next().value);
    return p;
  };
  const om = onMsg; onMsg = function (slot, m) { cutNow = (slot.job && slot.job.unit && slot.job.unit.cut) || 0; unitNow = (slot.job && slot.job.unit && slot.job.unit.tf) || ''; try { return om(slot, m); } finally { cutNow = 0; } };
  const su = startUnit; startUnit = function (u) { cutNow = u.cut || 0; unitNow = u.tf; try { return su(u); } finally { cutNow = 0; } };
  const fi = finish; finish = function (slot, err, m) {
    const j = slot.job, u = j && j.unit;
    if (u && u.bt) {
      const rec = m && m.rec, s = rec && Array.isArray(rec.s) ? rec.s.filter(q => Array.isArray(q) && Number.isInteger(q[0]) && 'bse'.includes(q[1])).map(q => [q[0], q[1]]) : [];
      window.__btOut({ id: j.id, k: u.s, tf: u.tf, cut: u.cut, n: rec && Array.isArray(rec.x) ? rec.x.length - 1 : 0, s, e: err && err.kind !== 'empty' ? String(err.kind).slice(0, 12) : rec && rec.a !== u.cut - ${DEEP ? 'TFS[u.tf][1]' : 0} ? 'time' : '', w: err && err.kind === 'data' ? String(err.why || '').slice(0, 10) : undefined, q: m && m.counts && Array.isArray(m.counts.q) && m.counts.q.length ? m.counts.q : undefined, ms: Math.round(performance.now() - j.t0) });
    }
    return fi(slot, err, m);
  };
  // the helper that runs a script is told the moment first, so a script that asks the time gets that moment
  const tag = slot => { const w = slot.w; if (!w || w.__tag) return; w.__tag = 1; const pm = w.postMessage; w.postMessage = function (m, t) { if (m && m.type === 'run') pm.call(w, { type: '__cut', cut: (slot.job && slot.job.unit && slot.job.unit.cut) || 0 }); return t === undefined ? pm.call(w, m) : pm.call(w, m, t); }; };
  const sp = spawn; spawn = function (slot) { const r = sp(slot); tag(slot); return r; };
  const eu = endUnit; endUnit = function (u) { if (u.bt && !u.told) { u.told = 1; window.__btEnd(u.key, dataBad.has(u.s + ' ' + u.tf)); dataBad.delete(u.s + ' ' + u.tf); } return eu(u); };
  window.__btGo = function (u) {
    if (stopped) return 0;
    const have = u.ids.filter(id => items.some(x => x.id === id)); if (!have.length) return -1;
    startUnit({ key: u.key, s: u.s, tf: u.tf, cut: u.cut, bt: 1, send: false, ids: have, left: 0, res: null, scn: null, styles: null, prio: 1 });
    return have.length;
  };
  window.__btReady = () => (stopped ? -1 : items.length && slots.some(x => x.w) ? 1 : 0);
  window.__btQuiet = () => { const a = document.getElementById('auto'); if (a) a.checked = false; slots.forEach(tag); try { clearQueue(); } catch { } };
})();`;
}
const CLOCK_JS = `
;(function () {
  const R = Date; let off = 0; const now = () => R.now() + off;
  self.addEventListener('message', e => { const m = e.data; if (m && m.type === '__cut') { off = m.cut ? m.cut * 1000 + 60000 - R.now() : 0; e.stopImmediatePropagation(); } });
  const P = new Proxy(R, { construct: (T, a, N) => Reflect.construct(T, a.length ? a : [now()], N === P ? T : N), apply: () => new R(now()).toString(), get: (T, p) => (p === 'now' ? now : T[p]) });
  self.Date = P;
})();
`;
// each market's smallest order step, as the live server gives it to a strategy
let steps = null;
async function lotSteps() {
  if (steps) return steps; const o = {};
  for (const s of plan.syms) { try { const j = await getJ(`${BN}/api/v3/exchangeInfo?symbol=${s}USDT`), st = +j.symbols[0].filters.find(f => f.filterType === 'LOT_SIZE').stepSize, k = Math.round(-Math.log10(st)); if (k >= 0 && k <= 8) o[s + 'USDT'] = k; } catch { } }
  return steps = Object.keys(o).length ? o : null;
}
// The live server's engine fixes must really be in what the page gets. They are counted here when they go in, and the first
// result is refused without them: a test on another engine than the live one would give numbers that mean nothing.
const FIXED = { engine: 0, core: 0, fault: '' };
function fixed(what, before, x, bad) {
  if (x.body === before || !x.body || bad) FIXED.fault = 'the ' + what + ' fixes did not go in'; else FIXED[what]++;
}
function fixesIn() { if (!FIXED.fault && !(FIXED.engine && FIXED.core)) FIXED.fault = 'the page ran without the engine fixes'; return !FIXED.fault; }
function stopForFixes() { writeAtomic(progF, JSON.stringify({ stage: 'stopped', why: FIXED.fault, at: Math.floor(Date.now() / 1000) })); log('stopped:', FIXED.fault); process.exit(0); }
const json = (route, status, o) => route.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(o) });
async function routes(ctx) {
  await ctx.route(new RegExp('^' + V + '/runner\\.js(\\?.*)?$'), async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: patchRunner(await r.text()) }); });
  // the error notes for the check above: a runtime or name error also gets the shape of its message (Pine's own words
  // only; every other word is blanked by msgShape, as for syntax errors)
  await ctx.route(new RegExp('^' + V + '/runner-core\\.js(\\?.*)?$'), async route => {
    const r = await route.fetch(); let body = await r.text();
    for (const [a, b] of [["return { kind: 'runtime', line };", "return { kind: 'runtime', line, msg: msgShape(name + ' ' + msg) };"],
      ["id: q && (FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1])) ? q[1] : undefined };", "id: q && (FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1])) ? q[1] : undefined, msg: msgShape(msg) };"]]) {
      if (body.includes(a)) body = body.replace(a, b); else log('runner core changed: an error-note change did not apply');
    }
    // a strategy's own trades beside its marks: when, side, price and size of each part, nothing else
    const TQ = [["  const barOf = (t, bi) =>", "  const TRQ = [], barOf = (t, bi) =>"],
      ["    if (i1 !== undefined) raw.push({ i: i1,", "    if (i1 !== undefined) { const z = tr.status === 'closed' ? barOf(tr.exit_time, tr.exit_bar_index) : undefined; TRQ.push([sec(bars[i1].openTime), tr.size > 0 ? 1 : -1, +tr.entry_price || 0, Math.abs(tr.size), z === undefined ? 0 : sec(bars[z].openTime), +tr.exit_price || 0]); }\n    if (i1 !== undefined) raw.push({ i: i1,"],
      ["  const counts = { lines:", `  const counts = { q: TRQ.slice(-${DEEP ? 6000 : 400}), lines:`]];
    if (TQ.every(([a]) => body.split(a).length === 2)) for (const [a, b] of TQ) body = body.replace(a, () => b); else log('runner core changed: the strategy trades are not read');
    const fx = patchCore(body);
    fixed('core', body, fx);
    body = fx.body;
    if (fx.missed.length) log('runner core changed:', fx.missed.length, 'engine fixes did not apply');
    await route.fulfill({ response: r, body });
  });
  // the engine's own message for a member access it refuses says what kind of expression it was (node kinds and the
  // engine's own $ names only; a name of the script is shown as own)
  await ctx.route(new RegExp('^' + V + '/pinets\\.js(\\?.*)?$'), async route => {
    const r = await route.fetch(); let body = await r.text();
    const re = /case"MemberExpression":if\((\w+)\.computed\)if\(\1\.property\?\.type==="Literal"\)(\w+)\(\1\.property\.value\);else throw new (\w+)\("dynamic computed member access is not allowed"\)/;
    const nd = (t, k) => '(' + t + '&&' + t + '.' + k + '?' + t + '.' + k + '.type+(' + t + '.' + k + '.type==="Identifier"?(/^\\$/.test(' + t + '.' + k + '.name)?":"+' + t + '.' + k + '.name.replace(/\\$/g,"S"):":own"):' + t + '.' + k + '.type==="MemberExpression"&&' + t + '.' + k + '.property&&' + t + '.' + k + '.property.type==="Identifier"?(/^(\\$|const|let|var|glb|params|_)/.test(' + t + '.' + k + '.property.name)?"."+' + t + '.' + k + '.property.name.replace(/\\$/g,"S").replace(/_[A-Za-z].*$/,"_x"):".own"):""):"-")';
    if (re.test(body)) body = body.replace(re, (m, t, f, E) => m.slice(0, -1) + '+" obj="+' + nd(t, 'object') + '+" prop="+' + nd(t, 'property') + ')');
    else log('engine changed: the member-access note did not apply');
    // the last argument: a strategy's higher timeframes start where TradingView's do
    const px = patchPinets(body, DEEP ? 20000 : 0, DEEP ? await lotSteps() : null, DEEP ? 1 : 0);
    fixed('engine', body, px, DEEP && px.missed.includes('higher timeframe history'));
    body = px.body;
    if (px.missed.length) log('engine changed:', px.missed.length, 'engine fixes did not apply');
    await route.fulfill({ response: r, body });
  });
  await ctx.route(new RegExp('^' + V + '/runner-worker\\.js(\\?.*)?$'), async route => { const r = await route.fetch(); await route.fulfill({ response: r, body: CLOCK_JS + await r.text() }); });
  await ctx.route(new RegExp('^' + V + '/api/(runcfg|runfit|candles|signals|pushmeta)(\\?.*)?$'), async route => {
    const q = route.request(), u = new URL(q.url()), p = u.pathname;
    try {
      if (p === '/api/runcfg' && q.method() === 'GET') {            // his settings, read only; nothing runs by itself here
        const r = await route.fetch(); const j = await r.json(); if (!r.ok() || !j.cfg) return route.fulfill({ response: r });
        const fit = {}; for (const [id, f] of Object.entries(j.cfg.fit || {})) fit[id] = { ...f, at: Date.now() + 864e5 };
        return json(route, 200, { cfg: { ...j.cfg, fit, syms: ['BTC'], cur: [], tfs: ['1w'], ids: [], ...(DEEP ? { bars: 30000 } : {}) } });
      }
      if (p === '/api/candles') {
        const cut = +u.searchParams.get('cut'); if (!cut) return json(route, 502, { error: 'no data' });
        const a = [u.searchParams.get('s') || '', u.searchParams.get('tf') || '', cut], rows = DEEP ? await deepAt(...a, u.searchParams.get('u') || '') : await rowsAt(...a);
        return rows && rows.length ? json(route, 200, { k: rows }) : json(route, 502, { error: 'no data' });
      }
      return json(route, 200, { ok: true, n: 0 });                  // nothing is sent on and no setting is changed
    } catch (e) { return json(route, 502, { error: 'no data' }); }
  });
}
function signature() {
  const ts = Date.now();
  return { ts, sig: sign(null, Buffer.from('entekhab-runner-login|' + ts), KEY).toString('base64') };
}
async function signIn(page) {
  const st = await page.evaluate(async b => {
    const r = await fetch('/auth/machine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    return r.status;
  }, signature());
  if (st !== 200) throw new Error('sign-in refused (' + st + ')');
}

const again = new Map(); let ctx, page; const flying = new Map(); let lastOut = Date.now(), fresh = 0, freshAt = 0;
function onOut(r) {
  if (!r || !ID_RE.test(r.id)) return;
  if (!fixesIn()) stopForFixes();
  if (r.e === 'code' || r.e === 'engine') return;                   // not the script's fault: tried again
  const key = [r.id, r.k, r.tf, r.cut].join('|'); if (done.has(key)) return;
  if (r.e === 'data') { const n = (again.get(key) || 0) + 1; again.set(key, n); lastOut = Date.now(); if (n < 3) return; }   // no candles: asked again in the next pass, written down the third time
  done.set(key, r); appendFileSync(runsF, JSON.stringify(r) + '\n'); lastOut = Date.now(); fresh++;
}
async function open() {
  if (page) { try { await page.close(); } catch { } }
  flying.clear();
  page = await ctx.newPage(); page.on('crash', () => { log('page crashed'); page = null; });
  await page.exposeFunction('__btOut', onOut); await page.exposeFunction('__btEnd', (k, bad) => { const f = flying.get(k); if (f) { f.bad = bad; flying.delete(k); if (bad) for (const id of f.u.ids) onOut({ id, k: f.u.s, tf: f.u.tf, cut: f.u.cut, n: 0, s: [], e: 'data', w: 'chart', ms: 0 }); } });
  await page.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 });
  await signIn(page);
  await page.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 });
  for (let i = 0; i < 60; i++) { if (FIXED.fault) stopForFixes(); const r = await page.evaluate(() => (window.__btReady ? window.__btReady() : 0)).catch(() => 0); if (r === 1) { await page.evaluate(() => window.__btQuiet()); lastOut = Date.now(); log('runner page open'); return; } if (r < 0) break; await sleep(1000); }
  throw new Error('the runner page did not get ready');
}
// runs every unit of the list (skipping what is done), three times at most
async function work(units, stage) {
  const left = u => u.ids.filter(id => !done.has([id, u.s, u.tf, u.cut].join('|')));
  const total = units.reduce((a, u) => a + u.ids.length, 0), t0 = Date.now(), f0 = fresh; let said = 0;
  for (let pass = 0; pass < 3; pass++) {
    const q = units.map(u => ({ ...u, ids: left(u) })).filter(u => u.ids.length); let fails = 0;
    while (q.length || flying.size) {
      if (FIXED.fault) stopForFixes();
      try {
        // a long history leaves memory behind: the page is opened afresh after every few runs
        if (DEEP && page && !flying.size && fresh - freshAt >= 4) { try { await page.close(); } catch { } page = null; }
        if (!page || page.isClosed()) { await open(); freshAt = fresh; }
        while (q.length && [...flying.values()].reduce((a, f) => a + f.u.ids.length, 0) < HELPERS * (DEEP ? 1 : 4)) {
          const u = q.shift(), key = 'bt|' + u.s + '|' + u.tf + '|' + u.cut + '|' + pass + '|' + Math.random().toString(36).slice(2, 7);
          flying.set(key, { u, at: Date.now() });
          const r = await page.evaluate(x => window.__btGo(x), { ...u, key });
          if (r === 0) throw new Error('signed out');
          if (r < 0) flying.delete(key);
        }
        if (Date.now() - lastOut > (DEEP ? 45 : 15) * 60e3) throw new Error('no result for a long time');
        fails = 0;
      } catch (e) {
        log('problem:', String(e && e.message || e).slice(0, 160)); for (const f of flying.values()) q.push({ ...f.u, ids: left(f.u) }); flying.clear(); page = null;
        if (++fails > 6) throw new Error('gave up after 6 tries: ' + String(e && e.message || e).slice(0, 120));
        await sleep(TEST ? 500 : 20e3 * fails); lastOut = Date.now();
      }
      if (Date.now() - said > 10e3) {
        said = Date.now(); const n = total - units.reduce((a, u) => a + left(u).length, 0), rate = (fresh - f0) / Math.max(1, (Date.now() - t0) / 60e3);
        writeAtomic(progF, JSON.stringify({ stage, done: n, total, perMin: +rate.toFixed(1), minutesLeft: rate > 0 ? Math.ceil((total - n) / rate) : null, at: Math.floor(Date.now() / 1000) }));
      }
      await sleep(TEST ? 50 : 1000);
    }
  }
}
const walk = ids => TFL.flatMap(tf => { const [n, st] = SP[tf], out = []; for (let i = 0; i < Math.ceil(n / st); i++) for (const s of plan.syms) out.push({ s, tf, cut: plan.end[tf] - i * st * secOf(tf), ids }); return out; });
// the sample checked at its own moment: marks spread evenly over the tested candles
function probes(ids) {
  const by = new Map();
  for (const id of ids) for (const tf of TFL) for (const s of plan.syms) {
    const [n, st] = SP[tf], sec = secOf(tf), all = [];
    for (let i = 0; i < Math.ceil(n / st); i++) { const cut = plan.end[tf] - i * st * sec, r = done.get([id, s, tf, cut].join('|')); if (r) for (const q of r.s) if (q[0] >= cut - st * sec && q[0] + sec < cut) all.push(q[0]); }
    const u = [...new Set(all)].sort((a, b) => a - b), k = Math.min(PROBES, u.length);
    for (let i = 0; i < k; i++) { const cut = u[Math.floor((i + 0.5) * u.length / k)] + sec, key = s + '|' + tf + '|' + cut; if (!by.has(key)) by.set(key, { s, tf, cut, ids: [] }); by.get(key).ids.push(id); }
  }
  return [...by.values()];
}
// marks that were not there at their own moment: when did they come? The same moments a few candles later are looked at
const LATER = [1, 2, 3, 5, 10, 20];
function followUps(ids) {
  const by = new Map();
  for (const id of ids) for (const tf of TFL) {
    const c = checked({ id, tf, plan, done, secOf }); if (c.miss.length < 3 || c.hit / (c.hit + c.miss.length) >= 0.9) continue;
    const step = c.miss.length / Math.min(4, c.miss.length);
    for (let i = 0; i < Math.min(4, c.miss.length); i++) { const [s, t] = c.miss[Math.floor(i * step)];
      for (const d of LATER) { const cut = t + (1 + d) * secOf(tf); if (cut > plan.end[tf]) continue; const key = s + '|' + tf + '|' + cut; if (!by.has(key)) by.set(key, { s, tf, cut, ids: [] }); by.get(key).ids.push(id); } }
  }
  return [...by.values()];
}
async function finishStage(name, ids) {
  const C = {}; for (const s of plan.syms) for (const tf of TFL) C[s + tf] = (await chart(s, tf)).filter(r => r[0] + secOf(tf) <= plan.end[tf]);
  const { text, data } = report({ name, ids, plan, done, candles: C, secOf });
  writeAtomic(path.join(OUT, name + '.json'), JSON.stringify(data)); writeAtomic(path.join(OUT, name + '.txt'), text);
  log('results ready:', name); if (TEST) console.log(text);
}
async function main() {
  ctx = await chromium.launchPersistentContext(process.env.PROFILE_DIR || '/tmp/profile', { headless: true, executablePath: process.env.CHROME || undefined, args: ['--disable-dev-shm-usage', '--js-flags=--max-old-space-size=' + (DEEP ? 4096 : 2048), ...(TEST ? ['--no-sandbox', '--headless=shell'] : [])], viewport: { width: 1100, height: 800 }, locale: 'fa-IR' });
  await routes(ctx);
  if (DEEP) {
    const ids = plan.main, live = (s, tf) => { try { return JSON.parse(readFileSync(path.join(LIVE, encodeURIComponent(s) + '~' + tf + '.json'), 'utf8')); } catch { return {}; } };
    await lotSteps(); log('strategy:', ids.join(', '), '· order steps', JSON.stringify(steps));
    await work(TFL.flatMap(tf => plan.syms.map(s => ({ s, tf, cut: plan.end[tf], ids }))), 'strategy');
    const say = async () => { const C = {}; for (const s of plan.syms) for (const tf of TFL) C[s + tf] = (await deepBars(s, tf)).filter(r => r[0] + secOf(tf) <= plan.end[tf]);
      const { text, data } = deepReport({ ids, plan, done, candles: C, secOf, live }); writeAtomic(path.join(OUT, 'strategy.json'), JSON.stringify(data)); writeAtomic(path.join(OUT, 'strategy.txt'), text); return text; };
    await say(); log('results ready; now a sample of the trades is looked at again at its own moment');
    await work(deepProbes({ ids, plan, done, secOf, n: +process.env.DEEP_PROBES || 4 }), 'strategy-check');
    const t = await say(); if (TEST) console.log(t);
    writeAtomic(progF, JSON.stringify({ stage: 'done', at: Math.floor(Date.now() / 1000) })); await ctx.close(); log('finished'); process.exit(0);
  }
  if (!plan.others) { const o = others(); plan.others = o.out; plan.twins = o.twins; writeAtomic(planF, JSON.stringify(plan)); }
  const main = plan.main.filter(id => !plan.twins[id]);
  // first the newest moment, where the live indicators show what must come out; when it differs, nothing more runs
  if (!plan.same) {
    await work(TFL.flatMap(tf => plan.syms.map(s => ({ s, tf, cut: plan.end[tf], ids: main }))), 'compare');
    const c = agree({ ids: main, plan, done, secOf, live: (s, tf) => { try { return JSON.parse(readFileSync(path.join(LIVE, encodeURIComponent(s) + '~' + tf + '.json'), 'utf8')); } catch { return {}; } } });
    writeAtomic(path.join(OUT, 'compare.txt'), c.text); log('compared with the live signals:', c.same, 'same,', c.differ, 'different');
    if (!(c.same >= (TEST ? 5 : 100) && c.same / (c.same + c.differ) >= 0.85)) { writeAtomic(progF, JSON.stringify({ stage: 'differs', at: Math.floor(Date.now() / 1000) })); log('stopped: the signals do not match the live ones'); await ctx.close(); process.exit(0); }
    plan.same = c.same / (c.same + c.differ); writeAtomic(planF, JSON.stringify(plan));
  }
  for (const [name, ids] of [['main', main], ['all', plan.others]]) {
    if (!ids.length || existsSync(path.join(OUT, name + '.txt'))) continue;
    log('stage', name + ':', ids.length, 'indicators');
    await work(walk(ids), name); await work(probes(ids), name + '-check'); await work(followUps(ids), name + '-late');
    await finishStage(name, name === 'all' ? [...main, ...ids] : ids);
  }
  writeAtomic(progF, JSON.stringify({ stage: 'done', at: Math.floor(Date.now() / 1000) }));
  await ctx.close(); log('finished'); process.exit(0);
}
process.on('SIGTERM', () => process.exit(0));
main().catch(e => { log('stopped:', String(e && e.message || e).slice(0, 200)); process.exit(1); });
