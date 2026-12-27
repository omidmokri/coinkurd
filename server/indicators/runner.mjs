// Author: Omid Dabbaghchi Mokri
// Entekhab indicator runner for Omid's own server (server mode).
// Signs in to his vault with the server key (read-only runner sign-in), opens the vault's /runner page in a headless
// Chromium and leaves its automatic mode running day and night. The indicators run inside that page, exactly as on his
// PC. This file never reads, logs or stores indicator code: the code goes from the vault into the page's memory only.
//
// What server mode changes, all from outside the page:
//   - no daily request ceiling and as many helpers as this machine has cores (one core is left for everything else);
//   - every market the site lists and every timeframe, longer timeframes first, the rest as fast as the cores allow;
//   - candles come straight from the exchanges and tgju (markets.mjs, the vault's own market code), not through Cloudflare;
//   - every result is kept on this server and served read-only by the small API below (/v1/list, /v1/ind, /v1/scene,
//     /v1/sig, /v1/health); only the markets and timeframes Omid ticked in the vault still go to Cloudflare as before.
// His saved runner settings in the vault are never changed from here.
import { chromium } from 'playwright-core';
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync, promises as fsp, mkdirSync, statSync, readdirSync, unlinkSync } from 'node:fs';
import { availableParallelism, totalmem, loadavg } from 'node:os';
import { gzipSync, gunzipSync } from 'node:zlib';
import http from 'node:http';
import path from 'node:path';
import * as MK from './markets.mjs';
import { patchCore, CORE_VER, patchPinets } from './corefix.mjs';

const VAULT = (process.env.VAULT_URL || '').replace(/\/+$/, '');
if (!(/^https:\/\/[a-z0-9.-]+$/i.test(VAULT) || (process.env.RUNNER_TEST === '1' && /^http:\/\/127\.0\.0\.1:\d+$/.test(VAULT)))) { console.error('VAULT_URL must be https://host'); process.exit(2); }
const KEY = createPrivateKey(readFileSync(process.env.KEY_FILE || '/run/secrets/runner.key'));
const SIG = (process.env.SIG_URL || 'https://sig.entekhab.net').replace(/\/+$/, '');
const DATA = process.env.DATA_DIR || '/data';
const PORT = +process.env.API_PORT || 8080;
const CORES = availableParallelism(), MEM_MB = Math.round(totalmem() / 1048576);
const LIMIT_MB = Math.round((+String(process.env.RUNNER_MEM || '').replace(/m$/i, '') || MEM_MB * 0.55));
// a helper with a big script and 5000 bars uses about 250 MB; keep one core for the page, the API and the system
const HELPERS = Math.max(1, +process.env.HELPERS || Math.min(Math.max(1, CORES - 1), Math.floor((LIMIT_MB - 600) / 250)));
const UNITS = Math.max(3, Math.ceil(HELPERS / 2));
// ---- Kurdistani Mokri Strategy as TradingView works it out (owner 2026-12-24: the site shows it once it is the same).
// A strategy remembers every trade since its first bar, and TradingView starts it some 20,000 bars back and works out closed
// bars only. The other scripts keep 1000 bars and the open bar. So these scripts run in a browser of their own beside the
// main one: long history, closed bars, few helpers, their own queue. The main page no longer runs them, and a problem in
// one browser leaves the other alone. The sizes (three numbers, checked and kept
// within bounds) are read from deep.json in the same public repo folder, so they can be tuned without a new install.
// Omid Dabbaghchi Mokri
const DEEP_IDS = String(process.env.DEEP_IDS || 'kurdistani-mokri-strategy').split(',').map(x => x.trim()).filter(Boolean), DEEP_TFS = ['15m', '1h', '2h', '4h', '1d'], SIG_TFS = ['15m', '1h', '4h', '1d'];
const DEEP = { on: process.env.DEEP !== '0' && HELPERS > 1, min: 20000, helpers: 1, top: 4, ext: 20000, ht: 1, at: 0, last: [], open: 0, why: '' };
const DEEP_URL = process.env.DEEP_URL || 'https://raw.githubusercontent.com/omidmokri/coinkurd/server-all-markets/server/indicators/deep.json';
const isDeep = id => DEEP.on && DEEP_IDS.includes(id);
// His other main scripts keep statistics too (net profit, profit factor, number of trades), and on 1000 bars those are not
// TradingView's (Kurdistan Roj on BTCUSDT 1h, 2026-12-24: 31 trades and +10.21 % there, one and +0.77 % here). So they run a
// second time in the long-history browser. That result is kept beside the usual one, under the script's name with DSUF, and is
// the one shown while it is fresh; until it is ready, the usual one is shown. Which scripts: also (worked out on closed bars, as
// TradingView does with a strategy) and live (indicators: with the bar still open), both read from deep.json and only from
// this list. atop: on how many of the most open markets it is kept ready; on any other, when someone opens it.
// Omid Dabbaghchi Mokri
const DSUF = '--d', ALSO_OK = ['kurdistan-roj', 'kurdistan-omid-d-mokri', 'kurdistan-roj-rsi', 'kurdistani-mokri', 'kurdistan-eagle-v2', 'kurdistani-rsi-helper'];
Object.assign(DEEP, { also: ['kurdistan-roj', 'kurdistan-omid-d-mokri', 'kurdistan-roj-rsi'], live: [], atop: 2, mext: 1000, drain: false, reopen: false });
const LATE = { '15m': 2 * 86400, '1h': 14 * 86400, '2h': 14 * 86400, '4h': 14 * 86400, '1d': 30 * 86400 };   // how long after its next bar a long-history result is still shown: some bars old, but with TradingView's trades, until its new run has ended; the short history has other ones (2026-12-27: Omid D Mokri on bitcoin's hour, 231 trades). Opening the chart asks for the new run
// feed: scripts the Telegram group's signals read on a few more markets and timeframes (Kurdistan Eagle 2 on the day and the week
// for fifteen big coins, owner 2026-12-25). They run in the long-history browsers on closed bars only, once a bar closes, and are
// kept under the name with DSUF. The site goes on showing its own result; this one is read with &c=1 (Omid Dabbaghchi Mokri)
DEEP.feed = { ids: [], tfs: [], syms: [] };
const isFeedId = id => DEEP.on && DEEP.feed.ids.includes(id), isFeed = (id, s, tf) => isFeedId(id) && DEEP.feed.tfs.includes(tf) && DEEP.feed.syms.includes(s);
const isAlso = id => DEEP.on && (DEEP.also.includes(id) || DEEP.live.includes(id)), isLive = id => DEEP.on && DEEP.live.includes(id);
const MAIN_HELPERS = DEEP.on ? Math.max(1, HELPERS - 2) : HELPERS;   // three long runs at once need the other cores (2026-12-25)
const ALL_TFS = MK.TF_IDS;
const TFS = (process.env.TFS || 'all') === 'all' ? ALL_TFS : process.env.TFS.split(',').filter(t => ALL_TFS.includes(t));
// the timeframes worked out ahead and listed on the site (Omid, Dec 14): 1, 5 and 15 minutes, 1, 2 and 4 hours, day, week
const PRE_TFS = String(process.env.PRE_TFS || '1m,5m,15m,1h,2h,4h,1d,1w').split(',').map(t => t.trim()).filter(t => TFS.includes(t));
const MARKETS = process.env.MARKETS || 'all';                       // all, or top:N (the N biggest coins plus Iran, forex, futures)
const D1_ROWS = +process.env.D1_ROWS || 80000;                      // most rows a day sent on to Cloudflare (its free limit is 100 000)
const SCN_GB = +process.env.SCN_GB || 20;                           // most disk the full pictures may use
const STALL_MS = 20 * 60e3, RELOGIN_MS = 3 * 3600e3, DIAG_MS = 20 * 3600e3, LOOK_MS = 60e3, ORIGINS = ['https://entekhab.net', 'https://www.entekhab.net'];
const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace('T', ' '), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const secOf = tf => (tf === '1M' ? 2592000 : MK.TFX[tf]);
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,79}$/i;

// ---------------------------------------------------------------- Omid's saved settings (read only) and the server's
let ORIG = null, uni = null, uniAt = 0;
function tfsOf(cfg, id) {                                          // as the vault decides which timeframes an indicator sends
  const only = cfg.only && cfg.only[id];
  if (Array.isArray(only) && only.length) return only;
  const f = cfg.fit && cfg.fit[id], t = f && Array.isArray(f.t) ? ALL_TFS.filter(x => f.t.includes(x)) : [];
  const ticked = Array.isArray(cfg.tfs) ? cfg.tfs : [];
  if (!t.length) return ticked;
  const both = ticked.filter(x => t.includes(x));
  if (both.length || !ticked.length) return both.length ? both : t;
  const d = x => Math.min(...ticked.map(y => Math.abs(Math.log(secOf(x) / secOf(y)))));
  return [t.reduce((a, b) => (d(b) < d(a) ? b : a))];
}
function runSyms(cfg) {
  const o = [...(cfg.syms || [])];
  if (cfg.cur && cfg.cur.length) for (const s of cfg.syms) { const k = MK.kindOf(s); if (k && k.kind === 'usdt') for (const c of cfg.cur) o.push(s + '_' + c); }
  return o;
}
async function universe() {
  if (uni && Date.now() - uniAt < 6 * 3600e3) return uni;
  try { const u = await MK.universe(); uni = u; uniAt = Date.now(); } catch (e) { if (!uni) throw e; }
  return uni;
}
async function allSyms() {
  const u = await universe();
  let coins = u.coins;
  const m = /^top:(\d+)$/.exec(MARKETS); if (m) coins = coins.slice(0, +m[1]);
  return [...coins, ...u.fut.map(b => b + '_F1'), ...u.ir.map(x => 'IR_' + x[0]), ...u.fx2.map(p => 'FX_' + p)].filter(s => MK.SYM_RE.test(s));
}
let SYMS = [];
const RATE = [];   // [time, results] once a minute, for the last hour
setInterval(() => { RATE.push([Date.now(), stat.runs]); if (RATE.length > 61) RATE.shift(); }, 60e3);
function perMin(min) { if (RATE.length < 2) return null; const b = RATE[RATE.length - 1], a = RATE[Math.max(0, RATE.length - 1 - min)]; return b[0] > a[0] ? +((b[1] - a[1]) / ((b[0] - a[0]) / 60e3)).toFixed(1) : null; }
async function serverCfg(orig) {
  SYMS = await allSyms();
  // every market and timeframe; an indicator Omid pinned to its own timeframes keeps them (his choice)
  return { ...orig, ids: Array.isArray(orig.ids) ? orig.ids.filter(id => !isDeep(id)) : orig.ids, syms: SYMS, cur: [], tfs: PRE_TFS, fit: mergedFit(orig), only: orig.only || {} };   // the vault's own check: scripts that cannot run here are skipped
}
// a script the vault's own check (on his PC) could not run is checked again here, with this server's engine fixes
// (corefix.mjs): the page checks it on BTC as it checks any new script, and what it finds is kept on this server only
// (only the timeframe names, as the vault keeps them). His saved settings in the vault are not changed.
const SFIT_F = path.join(DATA, 'fit-server.json');
let SFIT = {};
try { const j = JSON.parse(readFileSync(SFIT_F, 'utf8')); if (j && j.ev === CORE_VER && j.fit && typeof j.fit === 'object') SFIT = j.fit; } catch { }
function mergedFit(orig) {
  const o = { ...((orig && orig.fit) || {}) };
  for (const [id, f] of Object.entries(o)) if (f && f.k === 'fail') { if (SFIT[id]) o[id] = SFIT[id]; else delete o[id]; }
  return o;
}
async function keepFit(fit) {
  if (!fit || typeof fit !== 'object' || !ORIG) return;
  let n = 0;
  for (const [id, f] of Object.entries(fit)) {
    const was = ORIG.fit && ORIG.fit[id];
    if (!ID_RE.test(id) || !was || was.k !== 'fail' || !f || typeof f !== 'object') continue;
    SFIT[id] = { t: Array.isArray(f.t) ? ALL_TFS.filter(x => f.t.includes(x)) : [], k: /^[a-z]{1,10}$/.test(f.k) ? f.k : 'fail', at: Date.now() }; n++;
  }
  if (n) { await writeAtomic(SFIT_F, JSON.stringify({ ev: CORE_VER, fit: SFIT })); log('checked again here:', n, 'scripts the vault could not run;', Object.values(SFIT).filter(x => x.k !== 'fail').length, 'of', Object.keys(SFIT).length, 'now run'); }
}

// ---------------------------------------------------------------- candles, straight from the sources
const bars = new Map(), BARS_MAX = 6000, NODATA = new Map(), NOWHY = new Map();
async function candles(s, tf) {
  const k = MK.kindOf(s);
  if (!k || !Object.prototype.hasOwnProperty.call(MK.TFX, tf)) return [400, { error: 'bad' }];
  // a timeframe under a day on a market that has days only (gold funds, the daily rates): only a script's request.security
  // asks it, and it gets the days laid over those bars (markets.mjs spreadRows; Omid Dabbaghchi Mokri)
  const spread = !MK.tfOk(k, tf);
  if (spread && !(MK.TFX[tf] < 86400 && MK.tfOk(k, '1d') && MK.spreadRows)) return [422, { error: 'tf' }];
  // the bar still open changes all the time: the candles are read again at most once a minute (Omid Dabbaghchi Mokri)
  const now = Math.floor(Date.now() / 1000), sec = secOf(tf), key = s + '|' + tf + '|' + Math.floor(now / Math.min(sec, 60));
  if ((NODATA.get(s + '|' + tf) || 0) > Date.now()) return [502, { error: 'no data' }];
  let e = bars.get(key);
  if (!e) {
    e = (spread ? MK.spreadRows(s, tf, now, []) : MK.marketRows(s, tf, now, [])).then(r => { if (!r || !r.length) throw new Error('empty'); return r; });
    bars.set(key, e);
    e.catch(er => { bars.delete(key); NODATA.set(s + '|' + tf, Date.now() + 600e3); NOWHY.set(s + '|' + tf, String(er && er.message || er).replace(/https?:\/\/\S+/g, '(url)').slice(0, 80)); if (NOWHY.size > 3000) NOWHY.delete(NOWHY.keys().next().value); });
    while (bars.size > BARS_MAX) bars.delete(bars.keys().next().value);
  }
  try { return [200, { k: await e }]; } catch { return [502, { error: 'no data' }]; }
}

// the long history for the strategies: kept in memory, only its newest part is asked again. The chart's own bars end at the
// last closed one (deepChart); the higher timeframes the script asks keep the bar still open (Omid Dabbaghchi Mokri)
// The group's coins keep their place: they are looked at after every closed candle, and with 48 places for all markets their four
// histories were asked anew each time, half a minute before the script could start (Omid Dabbaghchi Mokri, 2026-12-26)
const deepBarsC = new Map(), deepBarsG = new Map(), ASKT = {};      // ASKT: tf -> [whole histories asked, mean seconds, longest]
async function deepCandles(s, tf, closed, last = 0, from = 0) {
  const k = MK.kindOf(s);
  if (!k || !Object.prototype.hasOwnProperty.call(MK.TFX, tf) || !MK.tfOk(k, tf)) return candles(s, tf);
  const now = Math.floor(Date.now() / 1000), key = s + '|' + tf + '|' + DEEP.min;
  const own = SIG_SYMS.includes(s), C = own ? deepBarsG : deepBarsC; let e = C.get(key);
  try {
    if (!e || now - e.full > 12 * 3600) {
      const t0 = Date.now(), r = await MK.deepRows(s, tf, now, DEEP.min); if (!r || !r.length) return [502, { error: 'no data' }]; e = { full: now, at: now, r };
      const x = ASKT[tf] || (ASKT[tf] = [0, 0, 0]), t = (Date.now() - t0) / 1000; x[1] = +((x[0] * x[1] + t) / (x[0] + 1)).toFixed(1); x[0]++; x[2] = Math.max(x[2], Math.round(t));
    }
    else if (now - e.at >= 20) {
      const r = await MK.marketRows(s, tf, now, []);
      if (r && r.length && r[0][0] <= e.r[e.r.length - 1][0]) e = { ...e, at: now, r: e.r.filter(x => x[0] < r[0][0]).concat(r) };
      else { const f = await MK.deepRows(s, tf, now, DEEP.min); if (f && f.length) e = { full: now, at: now, r: f }; }
    }
  } catch (er) { if (!e) return [502, { error: 'no data' }]; }
  C.delete(key); C.set(key, e); while (C.size > (own ? SIG_SYMS.length * 8 : 48)) C.delete(C.keys().next().value);
  const o = closed ? e.r.filter(x => x[6] <= Date.now()) : from ? e.r.filter(x => x[0] >= from) : e.r;
  return [200, { k: last && closed ? o.slice(-last) : o }];
}
// are these the bars of a chart (they end at the last closed one), or a higher timeframe that a running script reads?
// A chart asked from here starts at once; otherwise a run in progress on a lower timeframe is the one that asks
// Each long run has a browser of its own (a lane), so the page that asks says which run it is for (Omid Dabbaghchi Mokri)
function deepChart(s, tf, lane) {
  const c = lane && lane.cur; if (!c) return true;
  if (c.s === s && c.tf === tf) return !c.live;
  return !(secOf(tf) > secOf(c.tf));
}
// a look may read less of the higher timeframes too: the bars over its own ones and DEEP.sht more before them (0: all of them)
const lookFrom = (c, s, tf) => (c && c.q.short && c.s === s && DEEP.sht && MK.TFX[tf] && secOf(tf) > secOf(c.tf) ? Date.now() - (c.q.short * secOf(c.tf) + DEEP.sht * secOf(tf)) * 1000 : 0);
// a picture of 26,000 bars is cut to the newest 1000, the bars the site's chart holds: only the values that go bar by bar.
// Every line, label, box, table and trade stays as the script drew it (Omid Dabbaghchi Mokri)
function cutX(x, n) { if (!Array.isArray(x) || x.length - 1 <= n) return null; const N = x.length - 1; let t = x[0]; for (let i = 2; i < 2 + N - n; i++) t += (x[i] | 0) * x[1]; return [t, x[1], ...x.slice(2 + N - n)]; }
function cutArr(o, N, n) { if (Array.isArray(o)) return o.length === N ? o.slice(-n) : o.map(v => (v && typeof v === 'object' ? cutArr(v, N, n) : v)); const q = {}; for (const [k, v] of Object.entries(o)) q[k] = v && typeof v === 'object' ? cutArr(v, N, n) : v; return q; }
function cutRes(v, n = 1000, dm = 0) {                                     // dm: worked out with this many bars
  try { const j = JSON.parse(v), N = j.x.length - 1, o = { ...j, x: cutX(j.x, n) || j.x, dm }; if (o.l) o.l = cutArr(o.l, N, n); if (o.k) o.k = cutArr(o.k, N, n); return JSON.stringify(o); } catch { return v; }
}
function cutScn(z, n = 1000) {
  try {
    const i = z.indexOf(':'), j = JSON.parse(gunzipSync(Buffer.from(z.slice(i + 1), 'base64')).toString('utf8')), N = j.x.length - 1, x = cutX(j.x, n);
    if (!x) return z; return z.slice(0, i + 1) + gzipSync(Buffer.from(JSON.stringify({ ...j, x, p: cutArr(j.p || [], N, n) }))).toString('base64');
  } catch { return z; }
}

// a perpetual contract's latest candles for /market, for visitors whose own network reaches no exchange (Iran, mostly):
// asked again at most every 10 seconds per market and timeframe, whatever the number of visitors
const live = new Map();
async function liveCandles(s, tf) {
  const k = MK.kindOf(s);
  // gold and silver spot too (FX_XAUUSD, FX_XAGUSD): the store's bars and the live bid (owner 2026-12-23, Omid Dabbaghchi Mokri)
  // and the quarterly futures (BTC_F1, ETH_F1), for a visitor whose country Bybit refuses (2026-12-25)
  const spot = !!k && k.kind === 'fx2' && MK.M15.has(k.a + k.b);
  if (!k || (k.kind !== 'perp' && k.kind !== 'fut' && !spot) || !Object.prototype.hasOwnProperty.call(MK.TFX, tf) || !MK.tfOk(k, tf)) return [400, { error: 'bad' }];
  const key = s + '|' + tf + '|' + Math.floor(Date.now() / (spot ? 4e3 : 10e3));
  let e = live.get(key);
  if (!e) {
    e = MK.marketRows(s, tf, Math.floor(Date.now() / 1000), []).then(r => { if (!r || !r.length) throw new Error('empty'); return r.slice(-1500); });
    e.catch(() => { }); live.set(key, e);
    while (live.size > 600) live.delete(live.keys().next().value);
  }
  try { return [200, { s, tf, k: await e }]; } catch { return [502, { error: 'no data' }]; }
}

// ---------------------------------------------------------------- the result store (latest result per market, timeframe, indicator)
mkdirSync(path.join(DATA, 'res'), { recursive: true }); mkdirSync(path.join(DATA, 'scn'), { recursive: true });
const fileKey = (...a) => a.map(x => encodeURIComponent(x)).join('~');
const lane = new Map();                                            // one write at a time per file
function serial(f, fn) { const p = (lane.get(f) || Promise.resolve()).then(fn, fn), tail = p.catch(() => { }); lane.set(f, tail); tail.then(() => { if (lane.get(f) === tail) lane.delete(f); }); return p; }
async function writeAtomic(f, body) { const t = f + '.tmp' + process.pid; await fsp.writeFile(t, body); await fsp.rename(t, f); }
// results worked out on prices that were wrong at the source are taken away once, and made again: the lira's candles were ten
// times too high until 2026-12-25 21:00 UTC (Omid Dabbaghchi Mokri)
const REDO = [['FX_USDTRY', Date.UTC(2026, 11, 25, 21)]];
for (const d of ['res', 'scn']) for (const n of readdirSync(path.join(DATA, d))) for (const [s, t] of REDO) {
  if (!n.startsWith(fileKey(s) + '~')) continue;
  const f = path.join(DATA, d, n); try { if (statSync(f).mtimeMs < t) unlinkSync(f); } catch { }
}
const scnIdx = new Map(); let scnBytes = 0;
function scanScenes() {
  for (const n of readdirSync(path.join(DATA, 'scn'))) {
    if (n.includes('.tmp')) continue;
    try { const s = statSync(path.join(DATA, 'scn', n)); scnIdx.set(n, { size: s.size, at: s.mtimeMs }); scnBytes += s.size; } catch { }
  }
}
async function trimScenes() {
  const cap = SCN_GB * 1073741824; if (scnBytes <= cap) return;
  const old = [...scnIdx.entries()].sort((a, b) => a[1].at - b[1].at);
  for (const [n, v] of old) { if (scnBytes <= cap * 0.9) break; try { await fsp.unlink(path.join(DATA, 'scn', n)); } catch { } scnIdx.delete(n); scnBytes -= v.size; }
  log('pictures over', SCN_GB, 'GB: the oldest were removed; now', (scnBytes / 1073741824).toFixed(1), 'GB');
}
let storeAt = Date.now();
const stat = { runs: 0, units: 0, sent: 0, sentRows: 0, day: '', rowsToday: 0, since: Date.now(), last10: 0, perTf: {} };
async function store(b) {
  const s = String(b.s || ''), tf = String(b.tf || '');
  if (!MK.SYM_RE.test(s) || !ALL_TFS.includes(tf)) return 0;
  const res = b.res && typeof b.res === 'object' ? b.res : {}, scn = b.scn && typeof b.scn === 'object' ? b.scn : {};
  const rk = Object.keys(res).filter(id => ID_RE.test(id) && typeof res[id] === 'string' && res[id].length <= 20000);
  if (rk.length) {
    const f = path.join(DATA, 'res', fileKey(s, tf) + '.json');
    await serial(f, async () => {
      let cur = {}; try { cur = JSON.parse(await fsp.readFile(f, 'utf8')); } catch { }
      for (const id of rk) cur[id] = res[id];
      await writeAtomic(f, JSON.stringify(cur));
      const e = await recIdx(s, tf);
      for (const id of rk) { try { const j = JSON.parse(res[id]); e[id] = [lastBar(j), j.r | 0, j.dm | 0]; TRY.delete(s + '|' + tf + '|' + id); } catch { } }
    });
  }
  for (const [id, z] of Object.entries(scn)) {
    if (!ID_RE.test(id) || typeof z !== 'string' || z.length > 400000 || !/^\d{9,11}:[A-Za-z0-9+/]+={0,2}$/.test(z)) continue;
    const n = fileKey(s, tf, id) + '.b64', f = path.join(DATA, 'scn', n);
    await serial(f, () => writeAtomic(f, z));
    const o = scnIdx.get(n); scnBytes += z.length - (o ? o.size : 0); scnIdx.set(n, { size: z.length, at: Date.now() });
  }
  stat.runs += rk.length; stat.units++; stat.perTf[tf] = (stat.perTf[tf] || 0) + rk.length; if (rk.length) storeAt = Date.now();
  return rk.length;
}
async function readRes(s, tf) { try { return JSON.parse(await fsp.readFile(path.join(DATA, 'res', fileKey(s, tf) + '.json'), 'utf8')); } catch { return null; } }
async function readScn(s, tf, id) { try { return await fsp.readFile(path.join(DATA, 'scn', fileKey(s, tf, id) + '.b64'), 'utf8'); } catch { return null; } }

// what still goes to Cloudflare: only what Omid ticked in the vault, and never more rows a day than D1_ROWS
function forwardPart(b) {
  if (!ORIG) return null;
  const today = new Date().toISOString().slice(0, 10); if (stat.day !== today) { stat.day = today; stat.rowsToday = 0; }
  if (!runSyms(ORIG).includes(b.s)) return null;
  // Cloudflare's copy is only the site's spare, and its free database holds 500 MB: it was full on 2026-12-24 with the
  // pictures of every script on every market. Only his main indicators are sent now, so it can't fill again; the rest are
  // kept here on the server, which works them out anew whenever they are asked (Omid Dabbaghchi Mokri)
  const spare = new Set([...WARM_IDS, ...WARM_TOP]), all = spare.has('all');
  const on = new Set((ORIG.ids || []).filter(id => (all || spare.has(id)) && b.tf !== '2h' && WARM_TFS.includes(b.tf) && tfsOf(ORIG, id).includes(b.tf)));
  if (!on.size) return null;
  const res = {}, scn = {};
  for (const [id, v] of Object.entries(b.res || {})) if (on.has(id)) res[id] = typeof v === 'string' ? closedOnly(v, b.tf) : v;   // marks on closed bars only
  for (const [id, v] of Object.entries(b.scn || {})) if (on.has(id)) scn[id] = v;
  const rows = (Object.keys(res).length ? 1 : 0) + Object.keys(scn).length;
  if (!rows || stat.rowsToday + rows > D1_ROWS) return null;
  stat.rowsToday += rows;
  return { s: b.s, tf: b.tf, res, scn };
}

// ---------------------------------------------------------------- the runner page, patched from outside
const WANT_JS = `
;window.__ids = function () { try { return liveIds(); } catch (e) { return []; } };
;window.__want = function (s, tf, only, pri) {
  if (stopped) return -1;
  if (!TFS[tf]) return -2;
  if (!tfOk(s, tf)) return -3;
  const key = s + '|' + tf + '|1';
  let ids = liveIds().filter(id => tfsFor(id).includes(tf));
  if (Array.isArray(only)) ids = ids.filter(id => only.includes(id));
  if (!ids.length) return -4;
  const a = active.find(u => u.key === key);
  if (a) {                                   // already running for the automatic queue: only the asked scripts' waiting runs go first
    const mine = jobs.filter(j => j.unit === a && ids.includes(j.id));
    if (mine.length) { jobs = jobs.filter(j => !mine.includes(j)); for (const j of mine) j.pr = pri || 1; const n = jobs.findIndex(j => (j.pr || 0) < (pri || 1) + (pri === 2 && !window.__deep ? 1 : 0)); jobs.splice(n < 0 ? jobs.length : n, 0, ...mine); }
    if (!mine.length && window.__deep) return 2;                    // the long-history page: other scripts of this market run now, these start after them
    pump(); return 3;
  }
  const i = units.findIndex(u => u.key === key);
  if (i >= 0) {                              // waiting in the automatic queue: the asked scripts leave it and go first, the rest wait their turn
    const q = units[i];
    if (q && Array.isArray(q.ids)) { q.ids = q.ids.filter(id => !ids.includes(id)); if (!q.ids.length) units.splice(i, 1); } else units.splice(i, 1);
  } else inQ.add(key);
  startUnit({ key, s, tf, send: true, ids, left: 0, res: {}, scn: {}, styles: {}, prio: pri || 1 });
  return 1;
};
// a run that never ends would hold its helper, and a market whose candles never come would hold a whole unit, for good:
// every 30 seconds such a run is ended (as a timeout) and the queue moves on
;(function () {
  const STUCK_BARS = 180e3, STUCK_JOB = RUN_MS + 120e3;
  const wd = window.__wd = { jobs: 0, units: 0, orphans: 0, last: 0 };
  setInterval(() => {
    if (stopped) return;
    const now = performance.now(), t = Date.now(); let ch = false;
    for (const slot of slots) { const j = slot.job; if (j && j.t0 && now - j.t0 > STUCK_JOB) { try { finish(slot, { kind: 'timeout' }); spawn(slot); } catch { } wd.jobs++; ch = true; } }
    for (const u of active.slice()) {
      if (u.probe) continue;
      if (u.running) { if (u.t0 && t - u.t0 > STUCK_BARS) { u.cancel = true; u.running = false; try { endUnit(u); } catch { } wd.units++; ch = true; } continue; }
      if (u.left > 0 && !jobs.some(j => j.unit === u) && !slots.some(x => x.job && x.job.unit === u)) { u.left = 0; try { endUnit(u); } catch { } wd.orphans++; ch = true; }
    }
    if (ch) { wd.last = t; pump(); }
  }, 30e3);
  // what the queue holds now: markets, timeframes and counts only
  window.__wstate = function () {
    const now = performance.now(), t = Date.now(), byTf = {};
    for (const u of units) byTf[u.tf] = (byTf[u.tf] || 0) + 1;
    return {
      stopped, auto: !!(document.getElementById('auto') || {}).checked, queued: units.length, queuedByTf: byTf,
      active: active.map(u => ({ k: String(u.key).slice(0, 40), run: !!u.running, left: u.left | 0, prio: !!u.prio, probe: !!u.probe, age: u.t0 ? Math.round((t - u.t0) / 1000) : null })),
      jobs: jobs.length, prioJobs: jobs.filter(j => j.unit && j.unit.prio).length,
      ms: (function () { const W = window.__ms; if (!W || !W.n) return null; const tf = {}; for (const k in W.tf) tf[k] = [W.tf[k][0], Math.round(W.tf[k][1] / W.tf[k][0])]; return { n: W.n, avg: Math.round(W.sum / W.n), tf }; })(),
      slots: slots.map(x => x.job ? { k: String(x.job.unit.key).slice(0, 40), age: Math.round((now - (x.job.t0 || now)) / 1000), w: !!x.w } : { idle: 1, w: !!x.w }),
      done: doneJobs, vis: window.__vis || null, sendFails: sendFail, noData: dataBad.size, noDataSome: [...dataBad.keys()].slice(0, 12), wd,
    };
  };
})();`;
// a visitor who changed a setting waits in front of the chart, so that run goes before everything else; it stood at the end
// of a queue of thousands (2026-12-25). Such a run carries the job's own number, 24 letters and digits, in its unit
// (Omid Dabbaghchi Mokri)
const JOBS_JS = `
;(function () {
  const X = /^[0-9a-f]{24}$/, has = o => { if (!o || typeof o !== 'object') return false; for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string' && X.test(v)) return true; } return false; };
  const vis = o => { if (!o || typeof o !== 'object') return false; if (has(o)) return true; for (const k of ['job', 'req', 'run', 'x']) if (has(o[k])) return true; return o.unit && o.unit !== o ? vis(o.unit) : false; };
  const V = window.__vis = { units: 0, runs: 0 };
  const front = L => { let n = 0; for (let i = 0; i < L.length; i++) if (vis(L[i])) { if (i > n) { const [q] = L.splice(i, 1); L.splice(n, 0, q); } n++; } return n; };
  try {
    const p0 = pump;
    pump = function () {
      // it starts at once, also when as many markets as allowed are open: at the front of the list it still waited for one of them
      // to end, with a hundred scripts each (2026-12-25). The same way a chart opened on the site starts (__want)
      try { for (let i = units.length - 1; i >= 0; i--) if (vis(units[i])) { const [u] = units.splice(i, 1); u.prio = 3; V.units++; startUnit(u); } } catch { }
      try { if (front(jobs)) V.runs++; } catch { }
      return p0.apply(this, arguments);
    };
  } catch { }
})();`;
// the scripts the vault's own check could not run: each is tried on BTC and what stopped it is noted (the kind of error
// and the names of Pine's own functions on that line, from the engine's fixed list). Only that is kept; no code, no output.
const DIAG_JS = `
;(function () {
  const NS = /^(ta|math|str|array|matrix|map|request|strategy|chart|polyline|line|label|box|table|timeframe|syminfo|barstate|color|input|ticker|session|linefill|runtime|log|plot|plotshape|plotchar|plotcandle|plotbar|plotarrow|hline|fill|bgcolor|barcolor|alertcondition|alert|indicator|library|import|type|method|varip|var|switch|while|for|if|na|nz|fixnan|time|timenow|time_close|bar_index|last_bar_index|volume|open|high|low|close|hl2|hlc3|ohlc4|hlcc4|xloc|yloc|extend|shape|location|size|position|text|font|display|format|scale|dividends|earnings|splits|currency|adjustment|backadjustment|settlement_as_close|order|alert|dayofweek|year|month|weekofyear|dayofmonth|hour|minute|second)(\\.|$)/;
  const nm = x => (typeof x === 'string' && x.length <= 40 && (NS.test(x) || ['=>', ':=', '?:', '[]', '"text"', 'indent', '(none)'].includes(x)) ? x : (typeof x === 'string' && x ? '(name)' : undefined));
  window.__dres = {};
  window.__dnote = function (id, tf, err, m) {
    const r = window.__dres[id] || (window.__dres[id] = {});
    if (!err) { const c = (m && m.counts) || {}; r[tf] = { k: c.lines || c.signals || c.segs || c.bars || c.tables ? 'ok' : 'empty' }; return; }
    const o = { k: String(err.kind || 'runtime').slice(0, 20) };
    if (err.fn) o.fn = err.kind === 'libfn' ? String(err.fn).replace(/[^\\w]/g, '').slice(0, 40) : nm(String(err.fn));
    if (typeof err.shape === 'string') o.shape = err.shape.replace(/[^A-Za-z0-9 ."…:,()\\[\\]=_<>+*\\/?!&|%-]/g, '').slice(0, 1000);
    if (Array.isArray(err.feat)) o.feat = err.feat.map(nm).filter(Boolean).slice(0, 10);
    if (err.id) o.id = nm(String(err.id));
    if (err.v) o.v = +err.v || 0;
    if (typeof err.lib === 'string') o.lib = err.lib.replace(/[^\\w .\\/-]/g, '').slice(0, 60);
    if (err.why) o.why = String(err.why).slice(0, 12);
    if (typeof err.sym === 'string') o.sym = err.sym.replace(/[^A-Z0-9:._!]/g, '').slice(0, 30);
    if (typeof err.tf === 'string') o.tf = err.tf.replace(/[^A-Za-z0-9]/g, '').slice(0, 6);
    if (typeof err.msg === 'string' && err.kind !== 'stopped') o.msg = err.msg.replace(/[^A-Za-z0-9 ."…:,()'\\[\\]=_-]/g, '').slice(0, 160);
    // a script that stops itself keeps its own words private; only which of these plain words its message holds is noted
    if (err.kind === 'stopped' && typeof err.msg === 'string') o.words = ['timeframe', 'interval', 'symbol', 'ticker', 'market', 'crypto', 'forex', 'futures', 'exchange', 'volume', 'bars', 'history', 'intraday', 'daily', 'weekly', 'minute', 'hour', 'higher', 'lower', 'chart', 'input', 'setting', 'license', 'access', 'expired', 'date', 'user', 'premium', 'request', 'security', 'strategy', 'session'].filter(w => err.msg.toLowerCase().includes(w));
    if (typeof err.line === 'number') o.line = err.line;
    r[tf] = o;
  };
  // why the last run of a script on a market and timeframe did not run, in the same plain words as a check run (Omid Dabbaghchi Mokri)
  window.__lerr = new Map();
  window.__enote = function (s, tf, id, err) {
    const keep = window.__dres, tmp = {}; window.__dres = tmp;
    try { window.__dnote(id, tf, err); } finally { window.__dres = keep; }
    const o = (tmp[id] || {})[tf]; if (!o) return; o.at = Math.floor(Date.now() / 1000);
    const k = s + '|' + tf + '|' + id; window.__lerr.delete(k); window.__lerr.set(k, o);
    if (window.__lerr.size > 5000) window.__lerr.delete(window.__lerr.keys().next().value);
  };
  window.__lerrOf = function (s, tf) { const out = {}, pre = s + '|' + tf + '|'; for (const [k, v] of window.__lerr) if (k.startsWith(pre)) out[k.slice(pre.length)] = v; return out; };
  window.__diag = function (ids, tfs) {
    ids = ids.filter(id => items.some(x => x.id === id)); if (!ids.length || stopped) return 0;
    for (const tf of tfs) if (TFS[tf]) startUnit({ key: 'diag|' + tf, s: 'BTC', tf, send: false, diag: true, ids, left: 0, res: null, scn: null, styles: null, prio: 0 });
    return ids.length;
  };
  // whether each library a script imports is in the vault now (found by its name or its library("…") line); yes or no only
  window.__names = () => items.map(x => String(x.name || '').replace(/[^\\w .&+()-]/g, '').slice(0, 60)).slice(0, 300);
  window.__libs = async function (paths) {
    const o = {};
    for (const p of paths.slice(0, 30)) { try { o[p] = !!(await libCode(String(p).split('/')[1], p)); } catch { o[p] = false; } }
    return o;
  };
})();`;
let diagAt = 0;
async function diag() {
  if (!page || !ORIG || diagAt) return;
  const ids = Object.entries(ORIG.fit || {}).filter(([, f]) => f && f.k === 'fail').map(([id]) => id).filter(id => ID_RE.test(id));
  if (!ids.length) return;
  try { const n = await page.evaluate(([a, b]) => window.__diag ? window.__diag(a, b) : 0, [ids, ['5m', '1h', '4h', '1d']]); if (n) { diagAt = Date.now(); log('checking why', n, 'scripts did not run (BTC 5m, 1h, 4h and 1d)'); } } catch { }
}

// a site visitor opened a market and timeframe that has no result yet: run it now (at most a few at a time)
// a market and timeframe someone has open on the site runs first, for the indicators on that chart only, on any market
// the sources have (not only the listed ones), and again after every closed candle while the chart stays open
const WANT_CAP = +process.env.WANT_CAP || 1200;                     // most runs asked from the site in 10 minutes
const ASKS = {}, VIS = { got: 0, at: 0 };
const wantAt = new Map(), pend = new Map(); let wantWin = 0, wantN = 0;
const WST = { asked: 0, noPage: 0, notWantable: 0, cool: 0, capped: 0, queued: 0, r: {}, last: [] };
const coolOf = tf => Math.min(10 * 60e3, Math.max(40e3, secOf(tf) * 1000));
function wantable(s, tf) { const k = MK.kindOf(s); return !!k && MK.tfOk(k, tf) && TFS.includes(tf) && !((NODATA.get(s + '|' + tf) || 0) > Date.now()); }
function want(s, tf, id, pri = 2, again = false) {                   // pri 2: a chart open on the site · 1: kept ready · again: the second, long-history run
  const deep = !!id && (isDeep(id) || again), lv = again && isLive(id), key = s + '|' + tf + (deep ? '|deep' + (lv ? 'L' : again ? 'A' : '') : ''), now = Date.now(), wk = s + '|' + tf + '|' + (id || '*') + (again ? DSUF : '');
  WST.asked++;
  if (deep) return wantDeep(s, tf, id, pri, again, lv, wk, now);
  if (!page) { WST.noPage++; return false; }
  if (!wantable(s, tf)) { WST.notWantable++; return false; }
  if ((wantAt.get(wk) || 0) > now - coolOf(tf)) { WST.cool++; return false; }
  if (now - wantWin > 10 * 60e3) { wantWin = now; wantN = 0; }
  if (wantN >= WANT_CAP) { WST.capped++; return false; }
  wantAt.set(wk, now); wantN++; WST.queued++;
  if (wantAt.size > 20000) for (const [q, t] of wantAt) if (t < now - 10 * 60e3) wantAt.delete(q);
  let p = pend.get(key);
  if (!p) { p = { s, tf, ids: new Set(), all: false, tries: 0, deep, live: lv, pri: 1 }; pend.set(key, p); setTimeout(() => flushWant(key), 400); }
  p.pri = Math.max(p.pri, pri); if (id) p.ids.add(id); else p.all = true;
  return true;
}
// the long runs wait here, not in the browser: each is asked by itself when a helper is free, so its candles are new, its
// result is stored as it ends, and what waits is still there when the browser is opened afresh. First (3) his own strategy on
// the coins of the group's signals and his other scripts on bitcoin and ether, then (2) a chart open on the site, every fourth
// place at the least, then (1) the rest. Among equals the one that has waited longest for its timeframe: five minutes count
// four times as much on 15 minutes as on an hour (Omid Dabbaghchi Mokri, 2026-12-25)
const DQ = new Map(); let dqBusy = false, dqN = 0;
const SIG_SYMS = String(process.env.SIG_SYMS || 'BTC,ETH,SOL,BNB,XRP,DOGE,ADA,AVAX,LINK').split(',').map(x => x.trim()).filter(x => MK.SYM_RE.test(x));
const SIG_IDS = ['kurdistan-roj', 'kurdistan-roj-rsi'];           // the group's other two scripts: long runs from an hour up; on 15 minutes the short run is as good for a signal and always new
// more markets for the group's signals (owner 2026-12-26: gold, UNI, HBAR, ZEC, NEAR, HYPE, ORDI, INJ), read from deep.json: "more":
// { syms, m15, no }. They are looked at as the first ones are, always after them, so that those get no later. m15: his strategy
// on 15 minutes too, as far as the server keeps up; no: 'script|market' that is left alone (Omid Dabbaghchi Mokri)
const SIG_BASE = SIG_SYMS.slice(); DEEP.more = { syms: [], m15: false, no: [] };
const isMore = s => SIG_SYMS.indexOf(s) >= SIG_BASE.length, sigOff = (s, id, tf) => isMore(s) && (DEEP.more.no.includes(id + '|' + s) || (tf === '15m' && isDeep(id) && !DEEP.more.m15));
function setMore(m) {
  const L = (v, ok, n) => (Array.isArray(v) ? [...new Set(v.map(String))].filter(ok).slice(0, n) : []), o = m && typeof m === 'object' ? m : {};
  DEEP.more = { syms: L(o.syms, x => MK.SYM_RE.test(x) && !SIG_BASE.includes(x), 24), m15: o.m15 === true, no: L(o.no, x => /^[a-z0-9_-]{1,80}\|[A-Z0-9_]{1,24}$/i.test(x), 100) };
  SIG_SYMS.splice(SIG_BASE.length, SIG_SYMS.length, ...DEEP.more.syms);
}
const isFirst = (s, id, tf) => SIG_SYMS.includes(s) && SIG_TFS.includes(tf) && (isDeep(id) || (SIG_IDS.includes(id) && tf !== '15m')) && !sigOff(s, id, tf);
// A long run takes about 200 seconds, and the group's 9 coins need 27 of them an hour and more: two browsers never caught up,
// and a 15-minute signal came an hour late (2026-12-25 16:00). Most closed candles bring no trade, so after each one a short
// look runs first: the same script on the last DEEP.short bars, about 20 seconds. It is never shown and never sent. If its
// trades are the ones of the stored long run and nothing new came after it, that long run still stands (CHK). If a trade came,
// the long run is worked out at once, before everything else, and only that one is read by the group and the site. Where the
// short look's trades differ from the long run's even once, that chart is worked out in full every time from then on for a day.
// Every long run is made anew in any case after RENEW, and it tells whether the looks before it had missed a trade.
// Omid Dabbaghchi Mokri, 2026-12-25
const SHORT = '~s', RENEW = { '15m': 8 * 3600, '1h': 24 * 3600, '2h': 2 * 86400, '4h': 3 * 86400 }, CHK_F = path.join(DATA, 'checked.json');
Object.assign(DEEP, { short: 3000, wide: 1000, sht: 0 });
let CHK = {};                                                      // 's|tf|id' -> { a: last bar looked at, at, bad: until, n, dif, ev, mis }
try { const j = JSON.parse(readFileSync(CHK_F, 'utf8')); if (j && j.v === 1 && j.c && typeof j.c === 'object') CHK = j.c; } catch { }
let chkT = 0; const keepChk = () => { if (!chkT) chkT = setTimeout(() => { chkT = 0; writeAtomic(CHK_F, JSON.stringify({ v: 1, c: CHK })).catch(() => { }); }, 3000); };
const LOOK = {};                                                   // tf -> [looks, mean seconds from the close of the candle to its answer, longest, trades seen, looks that differed]
// the trades of a picture: [entry time, exit time or 0], in order
function tradesOf(z) {
  try { const j = JSON.parse(gunzipSync(Buffer.from(z.slice(z.indexOf(':') + 1), 'base64')).toString('utf8')), N = j.x.length - 1; let t = j.x[0]; for (let i = 2; i <= N; i++) t += (j.x[i] | 0) * j.x[1];
    return { a: t, x0: j.x[0], t: (Array.isArray(j.TR) ? j.TR : []).filter(q => q && isT(q.et)).map(q => [q.et, isT(q.xt) ? q.xt : 0]) }; } catch { return null; }
}
// a short look against the stored long run: the entries and exits both could see must be the same ones, and what is newer than
// the long run's last bar is news. The look's first 40 % is only for its averages to settle and is left out
function compareTrades(sh, lo) {
  const W = Math.max(sh.x0 + 0.4 * (sh.a - sh.x0), lo.t.length ? lo.t[0][0] : 0), ev = t => { const o = []; for (const [e, x] of t) { if (e < W) continue; o.push('e' + e); if (x) o.push('x' + e + ':' + x); } return o; };
  const at = k => +k.split(':').pop().replace(/^\D/, ''), S = ev(sh.t), L = new Set(ev(lo.t)), old = S.filter(k => at(k) <= lo.a), so = new Set(old);
  return { same: old.filter(k => L.has(k)).length, dif: old.filter(k => !L.has(k)).length + [...L].filter(k => at(k) <= sh.a && !so.has(k)).length, fresh: S.length - old.length };
}
async function shortDone(q, z) {
  const k = q.s + '|' + q.tf + '|' + q.id, c = CHK[k] || (CHK[k] = {}), use = isDeep(q.id) ? q.id : q.id + DSUF, now = Date.now();
  const sh = typeof z === 'string' ? tradesOf(z) : null, lz = await readScn(q.s, q.tf, use), lo = lz ? tradesOf(lz) : null;
  c.at = Math.floor(now / 1000); c.n = (c.n | 0) + 1;
  let full = !sh || !lo;
  if (!full) {
    const d = compareTrades(sh, lo); c.same = d.same; c.ev = d.fresh;
    if (d.dif) { c.dif = (c.dif | 0) + 1; c.bad = c.at + 86400; full = true; }
    else if (d.fresh) { full = true; c.news = (c.news | 0) + 1; }
    else c.a = sh.a;
    const l = LOOK[q.tf] || (LOOK[q.tf] = [0, 0, 0, 0, 0]), late = Math.round(now / 1000 - sh.a - secOf(q.tf)); l[1] = Math.round((l[0] * l[1] + late) / (l[0] + 1)); l[0]++; l[2] = Math.max(l[2], late); if (d.fresh) l[3]++; if (d.dif) l[4]++;
  }
  if (full) wantDeep(q.s, q.tf, q.id, 4, !isDeep(q.id), false, q.s + '|' + q.tf + '|' + q.id + (isDeep(q.id) ? '' : DSUF), now);
  keepChk();
}
// a new long run: had the looks since the last one missed a trade?
function longDone(k, z, before) {
  const c = CHK[k]; if (!c || !c.a) return; const n = typeof z === 'string' ? tradesOf(z) : null; if (!n) return;
  const lo = before ? tradesOf(before) : null; if (!lo || c.a <= lo.a) return;
  const mis = n.t.some(([e, x]) => (e > lo.a && e <= c.a) || (x > lo.a && x <= c.a)); if (!mis) return;
  c.mis = (c.mis | 0) + 1; c.bad = Math.floor(Date.now() / 1000) + 3 * 86400; keepChk(); log('a short look had missed a trade:', k, '- worked out in full from now on');
}
// how the next closed candle of a chart of the group is looked at: false = it is new, 's' = a short look, 'l' = the long run
function sigNeed(e, key, k, tf, now) {
  const c = CHK[k], sec = secOf(tf), good = e && e[0] && e[2] === key;
  if (!good) return 'l';
  if (Math.max(e[0], c && c.a || 0) + 2 * sec > now) return false;
  return RENEW[tf] && DEEP.short && !(c && c.bad > now) && now - e[0] < 0.35 * DEEP.short * sec ? 's' : 'l';
}
const isNear = s => WARM_SYMS.slice(0, DEEP.atop).includes(s);     // bitcoin and ether: among the rest they wait a quarter as long
function wantDeep(s, tf, id, pri, again, lv, wk, now) {
  if (!DEEP_TFS.includes(tf) && !isFeed(id, s, tf)) { WST.noPage++; return false; }
  if (!wantable(s, tf)) { WST.notWantable++; return false; }
  const key = s + '|' + tf + '|' + id + (again ? DSUF : ''), q = DQ.get(key);
  if (q) { q.pri = Math.max(q.pri, pri); q.live = lv; return true; }
  if (LN.some(l => l.cur && !l.cur.over && l.cur.key === key)) return true;                                    // it runs now
  if (pri < 4 && (wantAt.get(wk) || 0) > now - Math.max(coolOf(tf), 600e3)) { WST.cool++; return false; }
  if (tooBig(key, pri)) { WST.big = (WST.big | 0) + 1; return false; }
  if (DQ.size >= 400 && pri < 3) { WST.capped++; return false; }
  wantAt.set(wk, now); WST.queued++; DQ.set(key, { s, tf, id, pri, live: lv, at: now, tries: 0 });
  return true;
}
function wantShort(s, tf, id) {
  const key = s + '|' + tf + '|' + id + SHORT, now = Date.now();
  if (DQ.has(key) || LN.some(l => l.cur && !l.cur.over && l.cur.key === key) || !wantable(s, tf) || (wantAt.get(key) || 0) > now - 90e3) return;
  wantAt.set(key, now); WST.queued++; DQ.set(key, { s, tf, id, pri: 3, live: false, short: DEEP.short, at: now, tries: 0 });
}
// how long a run takes, in seconds, as measured here
const runSec = q => { const x = DEEP.ms && DEEP.ms[q.id + ' ' + q.tf + (q.short ? ' short' : '')]; return x ? x[1] : q.short ? 40 : secOf(q.tf) >= 86400 ? 25 : 200; };
// Three long runs in one page passed the 4 GB that all helpers of one page may hold together (Chrome's own limit): the page
// closed itself with the work of minutes, and near the limit every run went slowly (2026-12-25 12:20). So each run has a
// browser of its own, with one helper. A lane: { i, ctx, page, at, runs, cur (the run under way), next, fail }
const LN = [], HEAVY = new Set(['kurdistan-omid-d-mokri']);        // HEAVY: the longest and largest run, one at a time
// A run that filled the memory twice within a day is left alone for six hours (a run of the group's signals: twenty minutes): it
// was asked again without end, and each time everything had to start anew (2026-12-27 05:02). Omid Dabbaghchi Mokri
const BIG = new Map(), tooBig = (k, pri) => { const b = BIG.get(k); return !!b && b.n >= 2 && Date.now() - b.at < (pri >= 3 ? 1200e3 : 6 * 3600e3); };
function wasBig(k) { const b = BIG.get(k), n = b && Date.now() - b.at < 86400e3 ? b.n + 1 : 1; BIG.set(k, { n, at: Date.now() }); return n; }
const memFull = () => { const M = memMax(); return M ? memNow() / M : 0; };
async function closeLane(l, why) {
  const c = l.cur, x = l.ctx; l.page = null; l.ctx = null; l.cur = null;
  if (why) DEEP.why = why + ' ' + new Date().toISOString().slice(11, 16);
  if (c && !c.over) { c.q.tries = (c.q.tries | 0) + 1; if (c.q.tries <= 3 && !DQ.has(c.key)) DQ.set(c.key, c.q); }   // its run is asked again
  try { await x?.close(); } catch { }
}
async function dqStep() {
  if (dqBusy || !DQ.size) return; dqBusy = true;
  try {
    for (const l of LN) {
      if (!l.page || !DQ.size) continue; const pg = l.page;
      let w = null, ids = 0; try { [w, ids] = await pg.evaluate(() => [window.__wstate ? window.__wstate() : null, (window.__ids ? window.__ids() : []).length]); } catch { }
      if (!w || w.stopped || !ids || l.page !== pg) continue;
      if (w.jobs || w.slots.some(x => !x.idle) || w.active.some(a => !a.probe) || (l.cur && Date.now() - l.cur.t < 3000)) continue;   // at work
      if (l.cur) { l.cur = null; l.runs++; }
      const busy = LN.filter(x => x.cur), full = memFull();
      if (full > 0.68 && (busy.length || full > 0.8)) { if (l.runs) await closeLane(l); continue; }   // a run adds up to 2 GB: not now; an idle browser gives its memory back
      const now = Date.now(), wait = q => (now - q.at) / 1000 / Math.min(secOf(q.tf), 7200) * (isNear(q.s) ? 4 : 1), hv = busy.some(x => HEAVY.has(x.cur.q.id));
      const l2 = [...DQ.entries()].filter(([, q]) => !(hv && HEAVY.has(q.id))); if (!l2.length) return;
      // among the group's coins the quick ones first (a look, a day's run), then the full runs. Among the site's charts the time
      // waited is weighed against the time it takes, so that a day's chart of 20 seconds is not behind many of three minutes; a
      // chart somebody opened and found empty counts five times (Omid Dabbaghchi Mokri, 2026-12-25)
      const quick = q => q.pri >= 3 && (q.short || runSec(q) <= 60) ? 1 : 0, rank = q => q.pri >= 3 ? wait(q) : q.pri === 2 && now - q.at > 40 * 60e3 ? 1e6 + (now - q.at) / 1000 : (now - q.at) / 1000 / Math.max(10, runSec(q)) * (isNear(q.s) ? 2 : 1) * (q.none ? 5 : 1);
      l2.sort((a, b) => (b[1].boot | 0) - (a[1].boot | 0) || b[1].pri - a[1].pri || (a[1].pri >= 3 ? isMore(a[1].s) - isMore(b[1].s) : 0) || quick(b[1]) - quick(a[1]) || rank(b[1]) - rank(a[1]));
      // A chart that has waited 40 minutes goes before the quick ones: these came back every ten minutes and the longest run,
      // Omid D Mokri on bitcoin's hour, was never reached (2026-12-27)
      // one browser takes every fourth run from the charts open on the site; the other one only when no coin of the group waits
      let pick = ((LN.length === 1 || l.i > 0) && ++dqN % 4 === 0 && l2.find(x => x[1].pri === 2)) || l2[0];
      // the first browser is free again when a quarter of an hour ends, for the short looks of the group's coins
      const side = q => q.pri < 3 || (q.pri === 3 && isMore(q.s));
      if (l.i === 0 && LN.length > 1 && side(pick[1]) && !pick[1].boot) { const left = 900 - (now / 1000) % 900; pick = l2.find(x => !side(x[1]) || runSec(x[1]) * 1.2 < left); if (!pick) continue; }
      // the other one takes what ends before the quarter if there is such a run
      else if (side(pick[1]) && !pick[1].boot) { const left = 900 - (now / 1000) % 900; pick = l2.find(x => !side(x[1]) || runSec(x[1]) * 1.1 < left) || pick; }
      const [key, q] = pick;
      l.cur = { s: q.s, tf: q.tf, live: !!q.live, t: now, key, q };
      let r = 0; try { r = await pg.evaluate(([a, b, c, d]) => window.__want ? window.__want(a, b, c, d) : 0, [q.s, q.tf, [q.id], q.pri]); } catch { r = -9; }
      WST.r[r] = (WST.r[r] || 0) + 1; WST.last.push([Math.floor(Date.now() / 1000), q.s, q.tf, r]); if (WST.last.length > 15) WST.last.shift();
      if (r === 1 || r === 3 || (r !== 2 && ++q.tries > 5)) { if (DQ.get(key) === q) DQ.delete(key); }
      if (r !== 1 && r !== 3) l.cur = null;
      else log(q.short ? 'short look' : 'long run', l.i + 1 + ':', q.s, q.tf, q.id, 'after', Math.round((now - q.at) / 1000), 's ·', DQ.size, 'waiting');
    }
  } finally { dqBusy = false; }
}
setInterval(() => { dqStep().catch(() => { dqBusy = false; }); }, 2000);
async function flushWant(key) {
  const p = pend.get(key); if (!p) return;
  let r = 0;
  try { r = await page.evaluate(([a, b, c, d]) => window.__want ? window.__want(a, b, c, d) : 0, [p.s, p.tf, p.all ? null : [...p.ids], p.pri]); } catch { r = -9; }
  WST.r[r] = (WST.r[r] || 0) + 1; WST.last.push([Math.floor(Date.now() / 1000), p.s, p.tf, r]); if (WST.last.length > 15) WST.last.shift();
  if (r === 2 && ++p.tries < 60) { setTimeout(() => flushWant(key), 4000); return; }   // this chart is running now: its next run starts when it ends
  pend.delete(key);
  if (r === 1 || r === 3) log(r === 3 ? 'moved first (open on the site):' : 'run now (open on the site):', p.s, p.tf, p.all ? 'all' : [...p.ids].join(' '));
}
// ---- his main indicators are kept ready on every market of the site, on 15 minutes, 1 hour, 4 hours and the day (owner
// 2026-12-24: «همه بازارهایی که اینجا هستن ... ۱۵ دقیقه، ۱ ساعت، ۴ ساعت، روزانه»). Every minute the results that a newer
// candle has made old, or that are missing, are asked, as a chart open on the site would ask them, in this order:
//   1. the group's coins on 15 minutes, the markets people open most (WARM_SYMS) from 1 hour up
//   2. every coin on the day, then on 4 hours, then the other markets the same
//   3. every market on 2 hours, 1 hour, then on 15 minutes, as far as the helpers keep up (his order of 2026-12-25)
// A market and timeframe the queue has not reached is run the moment someone opens it (want), before all of these.
// Omid Dabbaghchi Mokri
const envList = (v, d) => String(v || d).split(',').map(x => x.trim()).filter(Boolean);
const WARM_SYMS = envList(process.env.WARM_SYMS, 'BTC,ETH,FX_XAUUSD,FX_XAGUSD,XAU_PERP,XAG_PERP,SOL,BNB,XRP,DOGE,ADA,AVAX,LINK,'
  + 'IR_USD,IR_USDT,IR_GERAM18,IR_ABSHODE,IR_SEKEE,IR_GFAYAR,IR_GFMESGHAL,IR_GFLOTUSS,FX_EURUSD,FX_GBPUSD,FX_USDJPY').filter(x => MK.SYM_RE.test(x));
if (!WARM_SYMS.includes('FX_XAUUSD')) WARM_SYMS.splice(2, 0, 'FX_XAUUSD');          // spot gold is always kept warm (owner 2026-12-23)
if (!WARM_SYMS.includes('FX_XAGUSD')) WARM_SYMS.splice(WARM_SYMS.indexOf('FX_XAUUSD') + 1, 0, 'FX_XAGUSD');   // and spot silver
MK.spotStart(DATA);                                                                   // the live bid of gold, silver and the currency pairs
const WARM_TFS = envList(process.env.WARM_TFS, '15m,1h,2h,4h,1d').filter(t => TFS.includes(t));
const WARM_BACKLOG = +process.env.WARM_BACKLOG || 0;   // most asked runs waiting at once (0: 12 for each helper)
const WARM_MIN = +process.env.WARM_MIN || 30;           // most runs asked in a minute: the rest of the minute goes to the vault's own round
                                                       // (his other scripts, the trade bot's signals), which would otherwise never come up
const WARM_IDS = envList(process.env.WARM_IDS, 'kurdistani-mokri-strategy,kurdistani-mokri,kurdistan-omid-d-mokri,kurdistan-eagle-v2,kurdistani-rsi-helper,kurdistan-roj,kurdistan-roj-rsi');
const WARM_TOP = envList(process.env.WARM_TOP, 'kurdistan-eagle-pro,kurdistan-eagle-pro-md3po');   // kept ready on WARM_SYMS only
const WARM = { rounds: 0, asked: 0, ids: [], at: 0, ms: 0, tfs: WARM_TFS, markets: 0, fresh: 0, freshSome: [], need: 0, left: 0, backlog: 0, tiers: [] };
// the last bar and the time of each result, kept in memory: reading 651 markets' files every minute would cost more than it brings
const RIDX = new Map();                                            // 's|tf' -> { id: [last bar, ran] }
async function recIdx(s, tf) {
  const k = s + '|' + tf; let e = RIDX.get(k); if (e) return e;
  e = {}; const all = await readRes(s, tf);
  for (const [id, v] of Object.entries(all || {})) { try { const j = JSON.parse(v); e[id] = [lastBar(j), j.r | 0, j.dm | 0]; } catch { } }
  const c = RIDX.get(k); if (c) return c;
  RIDX.set(k, e); return e;
}
// a result is due when a newer candle has opened since its last bar. A market that was already shut when it ran (Iran at
// night, forex at the weekend, a fund on a holiday) is looked at again now and then, not every minute
const SHUT = tf => (secOf(tf) >= 86400 ? 6 * 3600 : secOf(tf) >= 14400 ? 2 * 3600 : 3600);
function due(e, tf, now = Date.now() / 1000) {
  if (!e || !e[0]) return true;
  if (e[0] + secOf(tf) > now) return false;
  const shut = e[1] >= e[0] + secOf(tf) + Math.min(secOf(tf), 1800);
  return shut ? now - e[1] >= SHUT(tf) : true;
}
// a run that was asked and brought nothing (too few candles, a script that stops itself) is asked again later and later
const TRY = new Map();                                             // 's|tf|id' -> [times, last asked]
function rested(k, now = Date.now()) { const t = TRY.get(k); return !t || now - t[1] >= Math.min(86400e3, 15 * 60e3 * 2 ** (t[0] - 1)); }
const COIN = s => /^[A-Z0-9]{1,12}$/.test(s);
function warmPlan(syms, top, ids, extra) {                         // [markets, timeframes, tier, scripts] in the order they are asked
  // his order of 2026-12-25 16:26: his indicators on every coin, the day and 4 hours first, then 2 hours and 1 hour, 15 minutes
  // last; the biggest coins first in each. Before them only the two scripts the group reads on 15 minutes from here, and the
  // markets people open most. A futures market whose coin is here already is left out: the site shows the coin's own result
  const has = t => WARM_TFS.includes(t), rest = syms.filter(s => !top.includes(s) && !/_F1$/.test(s)), coins = rest.filter(COIN), other = rest.filter(s => !COIN(s)), out = [];
  if (has('15m')) out.push([SIG_SYMS, ['15m'], 'group', ids.filter(id => SIG_IDS.includes(id))]);
  out.push([top, ['1d', '4h', '2h', '1h'].filter(has), 'top', [...ids, ...extra]]);
  for (const t of ['1d', '4h']) if (has(t)) out.push([coins, [t], t, ids], [other, [t], t + ' other', ids]);
  for (const t of ['2h', '1h']) if (has(t)) out.push([[...coins, ...other], [t], t, ids]);
  if (has('15m')) out.push([[...top, ...coins, ...other], ['15m'], '15m', ids]);
  return out;
}
let warming = false;
async function warm() {
  if (!page || warming || process.env.WARM === '0') return;
  warming = true;
  try {
    const t0 = Date.now();
    let live = [];
    try { live = await page.evaluate(() => (window.__ids ? window.__ids() : [])); } catch { return; }
    if (!Array.isArray(live) || !live.length) return;
    const ids = WARM_IDS.includes('all') ? live : WARM_IDS.filter(id => live.includes(id) && !isDeep(id)), extra = WARM_TOP.filter(id => live.includes(id) && !ids.includes(id));
    WARM.ids = [...ids, ...extra]; if (!WARM.ids.length) return;
    let backlog = 0; try { const w = await page.evaluate(() => window.__wstate ? window.__wstate().prioJobs : 0); backlog = +w || 0; } catch { }
    const syms = [...new Set([...WARM_SYMS, ...SYMS])], top = WARM_SYMS.slice(), need = [], fresh = [], tiers = [];
    for (const [list, tfs, name, mine] of warmPlan(syms, top, ids, extra)) {
      let n = 0, ok = 0;
      for (const s of list) {
        let good = true;
        for (const tf of tfs) {
          if (!wantable(s, tf)) continue;
          const e = await recIdx(s, tf);
          for (const id of mine) {
            n++;
            if (!due(e[id], tf)) { ok++; continue; }
            good = false;
            if (rested(s + '|' + tf + '|' + id)) need.push([s, tf, id]);
          }
        }
        if (good && name === 'top') fresh.push(s);
      }
      tiers.push([name, ok, n]);
    }
    // only as many as the helpers can take: the rest is asked next minute, the most important market first
    const room = Math.max(0, Math.min((WARM_BACKLOG || HELPERS * 12) - backlog, WARM_MIN)), go = need.slice(0, room);
    for (let i = 0; i < go.length; i++) if (want(...go[i], 1)) {     // in this order, behind the charts open on the site
      WARM.asked++; const k = go[i].join('|'), t = TRY.get(k); TRY.set(k, [t ? t[0] + 1 : 1, Date.now()]);
    }
    Object.assign(WARM, { markets: syms.length, fresh: fresh.length, freshSome: fresh.slice(0, 30), need: need.length, left: need.length - go.length, backlog, tiers });
    WARM.rounds++; WARM.at = Date.now(); WARM.ms = Date.now() - t0;
  } finally { warming = false; }
}
// the strategies' own round: the most open markets on the four timeframes, then every market on the day and on 4 hours,
// a few at a time; any other market runs when someone opens it (Omid Dabbaghchi Mokri)
async function warmDeep() {
  if (!LN.some(l => l.page)) return;
  const now = Date.now() / 1000, plan = [], top = WARM_SYMS.slice(0, DEEP.top), rest = [...new Set([...WARM_SYMS, ...SYMS])].filter(s => !top.includes(s) && !SIG_SYMS.includes(s));
  // after a start his scripts with trades run on bitcoin's hour before anything else, new or not: the install looks at these
  if (!DEEP.boot) {
    DEEP.boot = 1; const at = Date.now(); let made = 0; try { made = statSync('/app/runner.mjs').mtimeMs; } catch { made = at; }
    if (at - made < 40 * 60e3)                                       // not after a plain restart: the group's coins would wait for them
    for (const id of [...DEEP_IDS, ...DEEP.also]) { const k = 'BTC|1h|' + id + (isDeep(id) ? '' : DSUF); wantAt.set(k, at); DQ.set(k, { s: 'BTC', tf: '1h', id, pri: 3, live: false, at, tries: 0, boot: 1 }); }
  }
  // the coins of the group's signals, after every closed candle of each timeframe, before everything else
  const sig = {}, late = [];
  const look = async (s, tf, id, again, g) => {
    const e = (await recIdx(s, tf))[id + (again ? DSUF : '')], key = again ? alsoKey(id) : deepKey(), k = s + '|' + tf + '|' + id, need = sigNeed(e, key, k, tf, now); g[1]++;
    if (!need) { g[0]++; return; }
    // gold: the market was shut when it was last looked at (its night pause, the weekend): again now and then, not every minute
    if (s.startsWith('FX_')) { const c = CHK[k], a = Math.max(e && e[0] || 0, c && c.a || 0), at = Math.max(e && e[1] || 0, c && c.at || 0); if (a && at >= a + 2 * secOf(tf) + Math.min(secOf(tf), 1800) && now - at < SHUT(tf)) { g[0]++; return; } }
    if (e && e[0] && !isMore(s)) late.push(Math.round(now - Math.max(e[0], CHK[k] && CHK[k].a || 0) - 2 * secOf(tf)));
    if (need === 's') { const lk = k + (again ? DSUF : ''); const lq = DQ.get(lk); if (!(lq && lq.pri >= 3) && !LN.some(l => l.cur && !l.cur.over && l.cur.key === lk)) wantShort(s, tf, id); return; }   // a long run that waits behind the site's charts does not hold the look back
    if (e && e[2] === key && now - e[1] < 0.6 * secOf(tf)) return;
    want(s, tf, id, 3, again);
  };
  for (const tf of SIG_TFS) for (const s of SIG_SYMS) for (const id of DEEP_IDS) if (wantable(s, tf) && !sigOff(s, id, tf)) { const g = tf + (isMore(s) ? ' more' : ''); await look(s, tf, id, false, sig[g] || (sig[g] = [0, 0])); }
  DEEP.sig = sig; DEEP.sigLate = late.length ? Math.max(...late) : 0;
  // the group's other two scripts on the same coins, on 1 hour, 4 hours and the day
  for (const tf of ['1h', '4h', '1d']) for (const s of SIG_SYMS) for (const id of SIG_IDS) if (isAlso(id) && wantable(s, tf) && !sigOff(s, id, tf)) { const g = tf + ' roj' + (isMore(s) ? ' more' : ''); await look(s, tf, id, true, sig[g] || (sig[g] = [0, 0])); }
  // the feed's rows
  const feed = {};
  for (const tf of DEEP.feed.tfs) for (const s of DEEP.feed.syms) for (const id of DEEP.feed.ids) {
    if (!wantable(s, tf)) continue; const e = (await recIdx(s, tf))[id + DSUF], g = feed[tf] || (feed[tf] = [0, 0]), k = s + '|' + tf + '|' + id + DSUF; g[1]++;
    if (e && e[0] && e[2] === alsoKey(id) && e[0] + 2 * secOf(tf) > now) { g[0]++; continue; }
    if (!rested(k)) continue;
    if (want(s, tf, id, 3, true)) { const t = TRY.get(k); TRY.set(k, [t ? t[0] + 1 : 1, Date.now()]); }
  }
  DEEP.fed = feed;
  // the rest, as he put it (2026-12-25 16:26): the day of every coin, then 4 hours, then 2 hours and 1 hour, 15 minutes last.
  // Every third place goes to the long pictures of bitcoin and ether and to charts of the group whose long run is due again
  const room = DEEP.helpers * 3 - DQ.size, near = WARM_SYMS.slice(0, DEEP.atop), also = [...DEEP.also, ...DEEP.live].filter(id => !DEEP_IDS.includes(id)), wide = rest.slice(0, DEEP.wide), A = [];
  for (const [k, c] of Object.entries(CHK)) {
    const [s, tf, id] = k.split('|'), suf = isDeep(id) ? '' : DSUF, e = RENEW[tf] && isFirst(s, id, tf) && wantable(s, tf) ? (await recIdx(s, tf))[id + suf] : null;
    if (e && c.a > e[0] && now - e[1] > RENEW[tf]) A.push([s, tf, [id], suf, 1]);
  }
  for (const tf of ['1d', '4h', '2h', '1h', '15m']) for (const s of near) { A.push([s, tf, also.filter(id => !isFirst(s, id, tf)), DSUF]); if (!SIG_SYMS.includes(s) || tf === '2h') A.push([s, tf, DEEP_IDS]); }
  const B = []; for (const tf of ['1d', '4h']) for (const s of [...top.filter(s => !SIG_SYMS.includes(s) && !near.includes(s)), ...wide]) B.push([s, tf, DEEP_IDS]);
  while (A.length || B.length) { if (A.length) plan.push(A.shift()); plan.push(...B.splice(0, 2)); }
  let n = 0, ok = 0, need = 0;
  for (const [s, tf, ids, suf = '', due = 0] of plan) for (const id of ids) {
    if (!wantable(s, tf)) continue;
    const e = (await recIdx(s, tf))[id + suf], old = !e || !e[0] || (e[0] + 2 * secOf(tf) <= now && now - e[1] >= Math.max(1800, Math.min(secOf(tf), 6 * 3600))) || e[2] !== (suf ? alsoKey(id) : deepKey());
    if (!old && !due) { ok++; continue; }
    need++; const k = s + '|' + tf + '|' + id + suf; if (n >= room || !rested(k)) continue;
    if (want(s, tf, id, 1, !!suf)) { n++; const t = TRY.get(k); TRY.set(k, [t ? t[0] + 1 : 1, Date.now()]); }
  }
  DEEP.ok = ok; DEEP.need = need;
}
// a result made before the newest closed candle of its timeframe
function lastBar(j) {
  if (!j || typeof j !== 'object') return 0;
  if (isT(j.a)) return j.a;
  if (!Array.isArray(j.x) || j.x.length < 2 || !isT(j.x[0])) return 0;
  let t = j.x[0]; for (let i = 2; i < j.x.length; i++) t += (j.x[i] | 0) * j.x[1];
  return t;
}
// a result's last bar is the one that was open when it ran: once a newer bar has opened, the result is old
const isOld = (t, tf) => !t || t + secOf(tf) <= Math.floor(Date.now() / 1000);
// the bar still open now (its time), for a timeframe; the trade bot and Cloudflare see closed bars only (Omid Dabbaghchi Mokri)
const openBar = tf => { const s = secOf(tf), n = Math.floor(Date.now() / 1000); return tf === '1M' ? Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1) / 1000 : tf === '1w' ? n - (((n - 345600) % 604800) + 604800) % 604800 : n - n % s; };
function closedOnly(v, tf) {
  try { const j = JSON.parse(v), ob = openBar(tf); if (Array.isArray(j.s)) j.s = j.s.filter(q => !(Array.isArray(q) && isT(q[0]) && q[0] >= ob)); if (isT(j.a) && j.a >= ob) j.a = ob - secOf(tf); return JSON.stringify(j); } catch { return v; }
}
const maxAge = tf => Math.max(5, Math.min(30, Math.floor(secOf(tf) / 6)));
function patchRunner(js, deep = false) {
  const P = [
    ['const POOL = 8, UNITS = 3,', `const POOL = ${deep ? 1 : MAIN_HELPERS}, UNITS = ${deep ? 1 : UNITS},`],
    ['BUDGET = 60000', 'BUDGET = 1e15'],
    // on the server many markets run at once, so one script may take longer than the vault's own 3 minutes
    ['RUN_MS = 180e3', deep ? 'RUN_MS = 2400e3' : 'RUN_MS = 600e3'],
    // the page keeps candles a minute, not a whole bar: the bar still open is drawn as it stands (Omid Dabbaghchi Mokri)
    ['function slotOf(tf, now) { return tf === \'1M\' ? new Date(now).toISOString().slice(0, 7) : Math.floor(now / 1000 / TFS[tf][1]); }',
      deep ? 'function slotOf(tf, now) { return Math.floor(now / 1e3); }' : 'function slotOf(tf, now) { return Math.floor(now / 60e3); }'],
    ['active.push(u); u.running = true;', 'active.push(u); u.running = true; u.t0 = Date.now();'],
    // a library saved with its version in the name (enhanced_ta_14) is taken first for that version
    ['  const it = items.find(x => want.includes(norm(x.name)));',
      '  const ver = String(path || \'\').split(\'/\')[2] || \'\', au = norm(String(path || \'\').split(\'/\')[0] || \'\'), aw = au ? want.map(w => au + w) : [];\n'
      + '  const vers = L => ver ? L.flatMap(w => [w + ver, w + \'v\' + ver]) : [], all = L => L.length ? items.filter(x => L.includes(norm(x.name))) : [];\n'
      + '  // two saved with one name (ta by LucF, ta by TradingView): the one whose header names the author of the import (© LucF), read in memory only\n'
      + '  const pick = async L => { const c = all(L); if (c.length < 2 || !au) return c[0]; for (const x of c) { try { if (norm((await codeOf(x.id)).slice(0, 800)).includes(\'©\' + au)) return x; } catch { } } return c[0]; };\n'
      + '  // the name saved with the author (LucF ta) wins over a library of another author with the same name (TradingView ta)\n'
      + '  const it = (await pick(vers(aw))) || (await pick(aw)) || (await pick(vers(want))) || (await pick(want));'],
    // longer timeframes first; within a timeframe, in the order they came (the biggest markets first)
    ['inQ.add(key); units.push({ key, s, tf, send, ids, left: 0, res: {}, scn: {}, styles: {} });',
      'inQ.add(key); { const nu = { key, s, tf, send, ids, left: 0, res: {}, scn: {}, styles: {} }, v = (TFS[tf] || [0, 0])[1]; let i = units.length; while (i > 0 && (TFS[units[i - 1].tf] || [0, 0])[1] < v) i--; units.splice(i, 0, nu); }'],
    // a market and timeframe someone opened on the site jumps the queue: its runs go first
    // a check run (see DIAG_JS) notes why a script did not run: the kind of error and Pine's own names, never the code
    ['  const u = j.unit, ms = performance.now() - j.t0;\n',
      '  const u = j.unit, ms = performance.now() - j.t0;\n  if (u.diag) window.__dnote(j.id, u.tf, err, m); else if (err && err.kind !== \'empty\' && window.__enote) window.__enote(u.s, u.tf, j.id, err);\n'
      + '  { const W = window.__ms || (window.__ms = { n: 0, sum: 0, tf: {} }), q = W.tf[u.tf] || (W.tf[u.tf] = [0, 0]); W.n++; W.sum += ms; q[0]++; q[1] += ms; }\n'],
    // a market split by __want (asked scripts first, the rest still queued) keeps its place in the queue's list of markets
    ['u.ended = true; inQ.delete(u.key);', 'u.ended = true; if (!units.some(x => x.key === u.key)) inQ.delete(u.key);'],
    ['for (const id of u.ids) { jobs.push({ rid: ++rid, id, unit: u }); u.left++; }',
      // a chart open on the site goes first (2, the newest ask at the very front), then the main indicators kept ready (1), then
      // the automatic round (0): what is kept ready stood before a visitor's chart whenever it was asked later (Omid Dabbaghchi Mokri)
      '{ const pr = u.prio | 0, add = u.ids.map(id => ({ rid: ++rid, id, unit: u, pr })); u.left += add.length; const n = pr ? jobs.findIndex(j => (j.pr || 0) < pr + (pr === 2 && !window.__deep ? 1 : 0)) : -1; jobs.splice(n < 0 ? jobs.length : n, 0, ...add); }'],
  ];
  for (const [a, b] of P) { if (js.includes(a)) js = js.replace(a, b); else log('runner page changed: one server-mode change did not apply (' + a.slice(0, 30) + ')'); }
  // the store has quarters and hours of gold, silver and 25 currency pairs (markets.mjs M15): the page's own check ran FX_
  // pairs on days only, so EURUSD on 1h and 4h never ran, whoever opened it. Iran's market follows markets.mjs too, so a
  // fund added there needs no change in the vault. Its check is kept for every other market
  // (Omid Dabbaghchi Mokri, 2026-12-24)
  if (/function\s+tfOk\s*\(/.test(js)) js = js.replace(/function\s+tfOk\s*\(/, 'function tfOk0(') + METAL_JS;
  else if (/\b(const|let|var)\s+tfOk\s*=/.test(js)) js = js.replace(/\b(const|let|var)\s+tfOk\s*=/, '$1 tfOk0 =') + METAL_JS;
  else log('runner page changed: forex, gold and silver stay on days (its timeframe check was not found)');
  return js + (deep ? WANT_JS.replace('RUN_MS + 120e3', '2520e3') : WANT_JS) + DIAG_JS + (deep ? DEEP_JS : JOBS_JS);
}
// the timeframes running now, so the candles a run asks can be told from a chart's own
const DEEP_JS = `
;(function () {
  window.__running = () => slots.map(x => x.job && x.job.unit ? x.job.unit.tf : null).filter(Boolean);
  window.__deep = 1;
  // __hold: nothing new starts, so this browser can be opened afresh as soon as the runs under way end; __new: a helper that
  // has done a run is made anew before the next one, which gives its memory back (deep.json renew)
  try {
    const p0 = pump;
    pump = function () {
      // the page's own round put bitcoin's four timeframes in here again and again, all scripts in one go: they held every place,
      // so nothing of the server's own queue ever started (install of 2026-12-25 11:12). Only what is asked runs here
      for (let i = units.length - 1; i >= 0; i--) if (!units[i].prio && !units[i].probe && !units[i].diag) { units.splice(i, 1); window.__dropped = (window.__dropped | 0) + 1; }
      if (window.__hold) return;
      if (window.__new) for (const x of slots) if (!x.job && x.__used && x.w) { x.__used = 0; try { spawn(x); } catch { } }
      const r = p0.apply(this, arguments); for (const x of slots) if (x.job) x.__used = 1; return r;
    };
    const s0 = startUnit;
    startUnit = function (u) { if (u && !u.prio && !u.probe && !u.diag) { window.__dropped = (window.__dropped | 0) + 1; return; } return s0.apply(this, arguments); };
  } catch { }
})();`;
const METAL_JS = `
;var __M15 = ${JSON.stringify([...MK.M15])}, __IR = ${JSON.stringify(Object.fromEntries(Object.entries(MK.IRCAT).map(([k, v]) => [k, v[3] ? 86400 : 300])))};
;function tfOk(s, tf) {
  const m = /^FX_([A-Z]{6})$/.exec(String(s || ''));
  if (m && __M15.includes(m[1])) { const t = TFS[tf]; return !!t && (t[1] >= 86400 || (t[1] >= 900 && t[1] % 900 === 0)); }
  const q = /^IR_([A-Z0-9]+)$/.exec(String(s || ''));
  if (q && __IR[q[1]]) { const t = TFS[tf]; return !!t && t[1] >= __IR[q[1]]; }
  return tfOk0(s, tf);
}
;window.__tfx = 1;
`;
// a bar closes on the whole second its next one opens, as time_close says on TradingView; Binance writes a thousandth less
// (Omid Dabbaghchi Mokri)
const whole = o => (o && Array.isArray(o.k) ? { ...o, k: o.k.map(r => (Array.isArray(r) && r[6] % 1000 === 999 ? [...r.slice(0, 6), r[6] + 1] : r)) } : o);
const json = (route, status, o) => route.fulfill({ status, contentType: 'application/json; charset=utf-8', body: JSON.stringify(o) });
// the smallest order step of each Binance spot pair in dollars-tether (public market rules): { BTCUSDT: 5 } is 0.00001
let STEPS = { BTCUSDT: 5 }, stepsAt = 0;
async function lotSteps() {
  if (Date.now() - stepsAt < 24 * 3600e3) return STEPS;
  try {
    const r = await fetch('https://data-api.binance.vision/api/v3/exchangeInfo?permissions=SPOT', { signal: AbortSignal.timeout(20000) }), j = await r.json(), o = {};
    for (const x of j.symbols || []) {
      if (!x || x.quoteAsset !== 'USDT' || !/^[A-Z0-9]{2,20}USDT$/.test(x.symbol)) continue;
      const st = +((x.filters || []).find(f => f.filterType === 'LOT_SIZE') || {}).stepSize, k = Math.round(-Math.log10(st)); if (st > 0 && k >= 0 && k <= 8) o[x.symbol] = k;
    }
    if (o.BTCUSDT >= 0) { STEPS = o; stepsAt = Date.now(); }
  } catch { }
  return STEPS;
}
async function routes(ctx, deep = false) {
  const V = VAULT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await ctx.route(new RegExp('^' + V + '/runner\\.js(\\?.*)?$'), async route => {
    const r = await route.fetch(); const body = patchRunner(await r.text(), deep);
    await route.fulfill({ response: r, body });
  });
  // the error notes for the check above: a runtime or name error also gets the shape of its message (Pine's own words
  // only; every other word is blanked by msgShape, as for syntax errors)
  await ctx.route(new RegExp('^' + V + '/runner-core\\.js(\\?.*)?$'), async route => {
    const r = await route.fetch(); let body = await r.text();
    for (const [a, b] of [["return { kind: 'runtime', line };", "return { kind: 'runtime', line, msg: msgShape(name + ' ' + msg) };"],
      ["id: q && (FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1])) ? q[1] : undefined };", "id: q && (FEAT_NS.test(q[1]) || FEAT_WORDS.has(q[1])) ? q[1] : undefined, msg: msgShape(msg) };"]]) {
      if (body.includes(a)) body = body.replace(a, b); else log('runner core changed: an error-note change did not apply');
    }
    const fx = patchCore(body); body = fx.body;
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
    const px = patchPinets(body, deep ? DEEP.ext : DEEP.mext, await lotSteps(), DEEP.ht); body = px.body;
    if (px.missed.length) log('engine changed:', px.missed.length, 'engine fixes did not apply');
    await route.fulfill({ response: r, body });
  });
  // a visitor's changed settings: the long-history browser asked for them too, took them and kept them behind its own runs of
  // many minutes, so they never came back. Only the main browser takes them (Omid Dabbaghchi Mokri, 2026-12-24)
  if (deep) await ctx.route(new RegExp('^' + V + '/api/jobs(\\?.*)?$'), route => json(route, 200, { ok: true, jobs: [] }));
  // how often the main browser asks for them, how many it got, and how many answers of any kind it sent back (numbers only)
  else ctx.on('response', async r => {
    try {
      const u = new URL(r.url()); if (u.origin !== new URL(VAULT).origin || !u.pathname.startsWith('/api/')) return;
      const k = r.request().method()[0] + ' ' + u.pathname.split('/').slice(1, 3).join('/').slice(0, 24), q = ASKS[k] || (ASKS[k] = [0, 0, 0]); q[0]++; q[1] = r.status(); q[2] = Math.floor(Date.now() / 1000);
      if (u.pathname === '/api/jobs' && r.ok()) { const j = await r.json(), l = Array.isArray(j) ? j : Array.isArray(j.jobs) ? j.jobs : j.job ? [j.job] : []; if (l.length) { VIS.got += l.length; VIS.at = Math.floor(Date.now() / 1000); } }
    } catch { }
  });
  await ctx.route(new RegExp('^' + V + '/api/(runcfg|runfit|universe|candles|signals|pushmeta)(\\?.*)?$'), async route => {
    const q = route.request(), u = new URL(q.url()), p = u.pathname, m = q.method();
    try {
      if (deep) {
        if (p === '/api/runcfg' && m === 'GET') {
          const r = await route.fetch(), j = await r.json(); if (!r.ok() || !j.cfg) return route.fulfill({ response: r });
          const ids = (j.cfg.ids || []).filter(id => isDeep(id) || isAlso(id) || isFeedId(id));
          return json(route, 200, { cfg: { ...j.cfg, ids, syms: ['BTC'], cur: [], tfs: [...new Set([...DEEP_TFS, ...DEEP.feed.tfs])], only: {}, bars: 30000 } });
        }
        if (p === '/api/runcfg' || p === '/api/runfit') return json(route, 200, { ok: true });
        if (p === '/api/candles') { const s = u.searchParams.get('s') || '', tf = u.searchParams.get('tf') || '', c = deep.cur, [st, o] = await deepCandles(s, tf, deepChart(s, tf, deep), c && c.q.short && c.s === s && c.tf === tf ? c.q.short : 0, lookFrom(c, s, tf)); return json(route, st, whole(o)); }
      }
      if (p === '/api/runcfg' && m === 'GET') {
        const r = await route.fetch(); const j = await r.json();
        if (!r.ok() || !j.cfg) return route.fulfill({ response: r });
        ORIG = j.cfg; return json(route, 200, { cfg: await serverCfg(ORIG) });
      }
      if (p === '/api/runfit' && m === 'POST') {
        let b = null; try { b = JSON.parse(q.postData() || 'null'); } catch { }
        await keepFit(b && b.fit);
        return json(route, 200, ORIG ? { fit: mergedFit(ORIG) } : { ok: true });
      }
      if (p === '/api/runcfg' || p === '/api/runfit') return json(route, 200, ORIG ? { cfg: await serverCfg(ORIG) } : { ok: true });   // his saved settings stay as he left them
      if (p === '/api/universe') return json(route, 200, await universe());
      if (p === '/api/candles') { const [st, o] = await candles(u.searchParams.get('s') || '', u.searchParams.get('tf') || ''); return json(route, st, whole(o)); }
      if (p === '/api/pushmeta' && m === 'POST') {                  // the outputs' look (no code): kept here too, then sent on as before
        try { const b = JSON.parse(q.postData() || 'null'); if (b && b.list && typeof b.list === 'object') await saveStyles(b.list); } catch { }
        return route.continue();
      }
      if (p === '/api/signals' && m === 'POST') {
        let b = null; try { b = JSON.parse(q.postData() || 'null'); } catch { }
        if (!b || typeof b !== 'object') return json(route, 400, { error: 'bad' });
        if (deep) {
          const z = Object.values(b.scn || {})[0], v = Object.values(b.res || {})[0]; let nb = 0, a = 0; try { const j = JSON.parse(v); nb = j.x.length - 1; a = lastBar(j); } catch { }
          const live = a && a + secOf(b.tf) > Date.now() / 1000 + 2; if (live) DEEP.open++;                     // a bar still open got in: shown, and run again
          DEEP.last.push([Math.floor(Date.now() / 1000), String(b.s || '').slice(0, 20), String(b.tf || ''), nb, a, typeof z === 'string' ? z.length : 0, live ? 1 : 0]); if (DEEP.last.length > 12) DEEP.last.shift();
          const cq = deep.cur && deep.cur.q;
          if (deep.cur) { deep.cur.over = 1; const T = DEEP.ms || (DEEP.ms = {}), k = deep.cur.q.id + ' ' + b.tf + (cq.short ? ' short' : ''), x = T[k] || (T[k] = [0, 0, 0]), t = Math.round((Date.now() - deep.cur.t) / 1000); x[1] = Math.round((x[0] * x[1] + t) / (x[0] + 1)); x[0]++; x[2] = Math.max(x[2], t); }   // runs, mean and longest in seconds
          if (cq && cq.short) { if (cq.s === b.s && cq.tf === b.tf && !live) await shortDone(cq, (b.scn || {})[cq.id]); return json(route, 200, { ok: true, n: 0 }); }   // looked at, never kept
          if (a && !live) for (const id of Object.keys(b.res || {})) { const k = b.s + '|' + b.tf + '|' + id; if (CHK[k]) longDone(k, (b.scn || {})[id], await readScn(b.s, b.tf, isDeep(id) ? id : id + DSUF)); }
          if (a && !live) for (const id of Object.keys(b.res || {})) { const g = DEEP.good || (DEEP.good = {}), x = g[id] || (g[id] = [0, 0, '']); x[0]++; x[1] = Math.floor(Date.now() / 1000); x[2] = b.s + ' ' + b.tf; }   // finished and kept
          if (a && !live && cq && cq.boot && cq.s === b.s && cq.tf === b.tf) (DEEP.boots || (DEEP.boots = {}))[cq.id] = Math.floor(Date.now() / 1000);   // the install waits for these
          for (const id of Object.keys(b.res || {})) if (typeof b.res[id] === 'string') b.res[id] = cutRes(b.res[id], 1000, live && !isLive(id) ? 1 : isDeep(id) ? deepKey() : alsoKey(id));
          for (const id of Object.keys(b.scn || {})) if (typeof b.scn[id] === 'string') b.scn[id] = cutScn(b.scn[id]);
          for (const o of [b.res, b.scn]) for (const id of Object.keys(o || {})) if (!isDeep(id)) { if (isAlso(id) || isFeedId(id)) o[id + DSUF] = o[id]; delete o[id]; }
        }
        const n = await store(b), fw = deep ? null : forwardPart(b);                       // the strategies' results stay on this server
        if (fw) { stat.sent++; stat.sentRows += (Object.keys(fw.res).length ? 1 : 0) + Object.keys(fw.scn).length; return route.continue({ postData: JSON.stringify(fw) }); }
        return json(route, 200, { ok: true, n });
      }
    } catch (e) { log('problem in', p, String(e && e.message || e).slice(0, 120)); return json(route, 502, { error: 'server' }); }
    return route.continue();
  });
}

function signature() {
  const ts = Date.now();
  return { ts, sig: sign(null, Buffer.from('entekhab-runner-login|' + ts), KEY).toString('base64') };
}
async function signIn(pg = page) {
  const st = await pg.evaluate(async b => {
    const r = await fetch('/auth/machine', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    return r.status;
  }, signature());
  if (st !== 200) throw new Error('sign-in refused (' + st + ')');
}
let ctx, page, signedAt = 0, lastState = '';
async function open() {
  if (!page || page.isClosed()) {
    page = await ctx.newPage();
    page.on('crash', () => { log('page crashed; opening it again'); page = null; });
  }
  await page.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 });
  await signIn(); signedAt = Date.now(); if (Date.now() - diagAt > DIAG_MS) diagAt = 0;   // the page is opened again every 3 hours, so a script Omid saves and ticks in the vault joins in by itself; the check of failing scripts runs once in 20 hours (Omid Dabbaghchi Mokri)
  await page.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 });
  await page.waitForSelector('#state', { timeout: 60e3 });
  await readNames();
  log('runner page open; automatic mode:', await page.$eval('#auto', e => e.checked ? 'on' : 'off'), '· helpers', MAIN_HELPERS, 'of', CORES, 'cores ·', SYMS.length, 'markets ·', TFS.length, 'timeframes');
}
async function look() {
  const st = await page.$eval('#state', e => e.textContent.trim().slice(0, 200)).catch(() => null);
  if (st === null) throw new Error('runner page is not showing');
  if (/ورودت تموم شده/.test(st)) throw new Error('signed out');
  if (st !== lastState) { lastState = st; }
}
// the strategies' own browser. Whatever goes wrong here is noted and tried again later; the main page is not touched
let deepAt = 0;
// what a stored result was made with: another depth, rule or revision means it is made again
const deepKey = () => DEEP.min + DEEP.ext + DEEP.ht * 100000 + (DEEP.rev | 0);
// a result of the second run made by an engine before the copies of request.security's arrays (corefix p) is not shown
const alsoKey = id => deepKey() + (id === 'kurdistan-omid-d-mokri' ? 4e8 : 3e8);   // 3e8: worked out again with TradingView's rule for old lines (corefix v, w; 2026-12-26); 4e8: Omid D Mokri once more, as its published copy draws (corefix asPublished); the one before is shown until then
async function deepCfg() {
  if (Date.now() - DEEP.at < 600e3) return false; DEEP.at = Date.now();
  const n = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d), o = [DEEP.min, DEEP.helpers, DEEP.ext, DEEP.ht, DEEP.rev, DEEP.also, DEEP.live, JSON.stringify(DEEP.feed)].join(), mx = DEEP.mext + '|' + DEEP.ht;
  const ls = (v, d) => (Array.isArray(v) ? v.filter(x => ALSO_OK.includes(x)) : d);
  try {
    const r = await fetch(DEEP_URL, { signal: AbortSignal.timeout(10000) }); if (!r.ok) return false;
    const j = await r.json(); DEEP.min = n(j.min, 1000, 20000, DEEP.min); DEEP.helpers = n(j.lanes === undefined ? j.helpers : j.lanes, 1, Math.max(1, HELPERS - 2), DEEP.helpers); DEEP.top = n(j.top, 0, 60, DEEP.top); DEEP.ext = n(j.ext, 0, 30000, DEEP.ext); DEEP.ht = n(j.ht, 0, 30000, DEEP.ht); DEEP.rev = n(j.rev, 0, 9999, 0);
    DEEP.live = ls(j.live, DEEP.live); DEEP.also = ls(j.also, DEEP.also).filter(x => !DEEP.live.includes(x)); DEEP.atop = n(j.atop, 0, 30, DEEP.atop); DEEP.mext = n(j.mext, 0, 5000, DEEP.mext); DEEP.renew = j.renew === true; DEEP.short = j.short === 0 ? 0 : n(j.short, 1500, 10000, DEEP.short); DEEP.wide = n(j.wide, 0, 2000, DEEP.wide); DEEP.sht = j.sht === 0 ? 0 : n(j.sht, 1000, 20000, DEEP.sht);
    setMore(j.more);
    const f = j.feed && typeof j.feed === 'object' ? j.feed : {}, L = (v, ok, m) => (Array.isArray(v) ? [...new Set(v.map(String))].filter(ok).slice(0, m) : []);
    DEEP.feed = { ids: L(f.ids, x => ID_RE.test(x) && !DEEP_IDS.includes(x), 3), tfs: L(f.tfs, x => TFS.includes(x) && secOf(x) >= 14400, 3), syms: L(f.syms, x => MK.SYM_RE.test(x), 40) };
  } catch { }
  if (mx !== DEEP.mext + '|' + DEEP.ht) DEEP.reopen = true;            // the main page reads its engine again
  return o !== [DEEP.min, DEEP.helpers, DEEP.ext, DEEP.ht, DEEP.rev, DEEP.also, DEEP.live, JSON.stringify(DEEP.feed)].join();
}
// the memory really in use (without the disk cache) and the container's limit, in MB
const CG = (process.env.RUNNER_TEST === '1' && process.env.CG_DIR) || '/sys/fs/cgroup';   // another folder in tests only
const memNow = () => { try { const t = readFileSync(CG + '/memory.stat', 'utf8'); return Math.round((+/^anon (\d+)/m.exec(t)[1] + +(/^shmem (\d+)/m.exec(t) || [0, 0])[1]) / 1048576); } catch { return 0; } };
const memMax = () => { try { const v = readFileSync(CG + '/memory.max', 'utf8').trim(); return v === 'max' ? 0 : Math.round(+v / 1048576); } catch { return 0; } };
async function openLane(l) {
  l.ctx = await chromium.launchPersistentContext((process.env.PROFILE_DIR || '/tmp/profile') + '-deep' + (l.i || ''), { headless: true, args: ['--disable-dev-shm-usage', '--disk-cache-size=40000000', '--js-flags=--max-old-space-size=2800'], viewport: { width: 1280, height: 900 }, locale: 'fa-IR' });
  await routes(l.ctx, l);
  const cx = l.ctx, pg = await cx.newPage(); pg.on('crash', () => { if (l.ctx !== cx) return; log('long run', l.i + 1 + ': its browser closed itself; opening it again'); DEEP.crash = (DEEP.crash | 0) + 1; closeLane(l, 'crash').catch(() => { }); });
  await pg.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 }); await signIn(pg);
  await pg.goto(VAULT + '/runner', { waitUntil: 'domcontentloaded', timeout: 60e3 }); await pg.waitForSelector('#state', { timeout: 60e3 });
  try { await pg.evaluate(v => { window.__new = v; }, DEEP.renew ? 1 : 0); } catch { }
  l.page = pg; l.at = Date.now(); l.runs = 0; l.fail = 0; deepAt = deepAt || Date.now();
}
// Both kinds of browser share the container's memory. Looked at every two seconds, by itself: the round below can take a minute
// when many candles close at once, and in that minute the memory went from half full to the end, so that the whole runner was
// stopped and started anew (2026-12-26 19:19, 2026-12-27 05:02). The largest run gives way, else the one that started last, and
// is asked again; one that did it twice rests (BIG). Omid Dabbaghchi Mokri
let memBusy = false;
async function memGuard() {
  const m = memNow(), M = memMax(); DEEP.peak = Math.max(DEEP.peak || 0, m); if (memBusy || !DEEP.on || !M || m < M * 0.78) return;
  const l = LN.filter(x => x.ctx).sort((a, b) => (b.cur && HEAVY.has(b.cur.q.id) ? 1 : 0) - (a.cur && HEAVY.has(a.cur.q.id) ? 1 : 0) || (b.cur ? b.cur.t : 0) - (a.cur ? a.cur.t : 0))[0]; if (!l) return;
  memBusy = true;
  try {
    const c = l.cur && !l.cur.over ? l.cur : null, n = c ? wasBig(c.key) : 0; if (c) { if (n >= 2) c.q.tries = 9; else c.q.tries--; }
    log('memory is short (' + m + ' of ' + M + ' MB): one long run is closed' + (c ? ': ' + c.s + ' ' + c.tf + ' ' + c.q.id + (n >= 2 ? ', it rests now' : ', asked again') : ''));
    l.next = Date.now() + 60e3; await Promise.race([closeLane(l, 'memory ' + m + '/' + M), sleep(15e3)]); await sleep(4000);
  } finally { memBusy = false; }
}
// what ran when the runner was last stopped without a goodbye: written every ten seconds, read at the start (numbers and names only)
const ALIVE_F = path.join(DATA, 'alive.json'); try { const a = JSON.parse(readFileSync(ALIVE_F, 'utf8')); if (a && !a.bye) DEEP.before = a; } catch { }
const alive = bye => JSON.stringify({ at: Math.floor(Date.now() / 1000), mem: memNow(), node: Math.round(process.memoryUsage().rss / 1048576), runs: LN.map(l => (l.cur && !l.cur.over ? [l.cur.s, l.cur.tf, l.cur.q.id, Math.round((Date.now() - l.cur.t) / 1000)] : null)), bye: bye ? 1 : 0 });
async function deepStep() {
  if (!DEEP.on) return;
  if (await deepCfg()) {
    for (const l of LN) await closeLane(l);
    const mine = k => { const id = k.split('|')[2] || ''; return id.endsWith(DSUF) || isDeep(id); };
    for (const o of [TRY, wantAt]) for (const k of [...o.keys()]) if (mine(k) && !DQ.has(k)) o.delete(k);
  }
  while (LN.length > DEEP.helpers) await closeLane(LN.pop());
  while (LN.length < DEEP.helpers) LN.push({ i: LN.length, ctx: null, page: null, at: 0, runs: 0, cur: null, next: 0, fail: 0 });
  for (const l of LN) {
    if (l.page && !l.cur && (l.page.isClosed() || Date.now() - l.at > 6 * 3600e3)) await closeLane(l);
    if (l.page || Date.now() < l.next || memFull() > 0.75) continue;
    try { if (l.ctx) await closeLane(l); await openLane(l); log('long run', l.i + 1 + ': browser open ·', DEEP.min, 'bars or more'); }
    catch (e) {
      DEEP.why = String(e && e.message || e).replace(/https?:\/\/\S+/g, '(url)').slice(0, 120); log('strategy page problem:', DEEP.why);
      await closeLane(l); l.next = Date.now() + Math.min(30 * 60e3, 30e3 * 2 ** ++l.fail);
    }
  }
  try { await warmDeep(); } catch (e) { log('strategy round problem:', String(e && e.message || e).slice(0, 120)); }
}
async function deepState() {                                       // what the long runs' browsers do now, as one
  const o = { jobs: 0, active: [], slots: [], ms: null, done: 0, fails: 0, errs: [], lanes: [] };
  for (const l of LN) {
    let w = null; try { w = l.page ? await l.page.evaluate(() => { const w = window.__wstate ? window.__wstate() : null; return w && { jobs: w.jobs, active: w.active, slots: w.slots, ms: w.ms, done: w.done, fails: w.sendFails, errs: [...(window.__lerr || [])].slice(-6) }; }) : null; } catch { }
    o.lanes.push({ open: l.page ? Math.floor(l.at / 1000) : 0, runs: l.runs, cur: l.cur ? [l.cur.s, l.cur.tf, l.cur.q.id, Math.round((Date.now() - l.cur.t) / 1000)] : null });
    if (!w) continue; o.jobs += w.jobs; o.active.push(...w.active); o.slots.push(...w.slots); o.done += w.done | 0; o.fails += w.fails | 0; o.errs.push(...w.errs);
  }
  o.ms = DEEP.ms || null; return o;
}
function report() {
  const mins = (Date.now() - stat.since) / 60e3;
  log(`done in the last ${Math.round(mins)} min: ${stat.runs - stat.last10} results (${Math.round((stat.runs - stat.last10) / Math.max(1, mins))}/min) · to Cloudflare today ${stat.rowsToday} rows · pictures ${(scnBytes / 1073741824).toFixed(2)} GB`);
  stat.last10 = stat.runs; stat.since = Date.now();
}

// ---------------------------------------------------------------- the read-only API (behind Caddy, HTTPS)
const PRUNE = 1000, SIDE = { b: 'buy', s: 'sell', e: 'exit' }, PUSH_UNIT = { ...MK.TFX, '1M': 86400 };
const isT = t => Number.isInteger(t) && t > 946684800 && t < 4102444800;
const r6 = v => { if (!Number.isFinite(v) || v === 0) return v; const d = Math.max(0, 5 - Math.floor(Math.log10(Math.abs(v)))); return +v.toFixed(Math.min(d, 10)); };   // sig.entekhab.net's round6
const lv = x => (Number.isFinite(x) && x > 0 ? r6(x) : undefined);
const COLOR = c => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : null);
function decodeRec(def, sym, tf, j, maxOut) {                     // the same checks as sig.entekhab.net
  if (!j || typeof j !== 'object' || !Array.isArray(j.x) || j.x.length < 2 || j.x.length > 5002) return null;
  const t0 = j.x[0], u = j.x[1];
  if (!isT(t0) || ![PUSH_UNIT[tf], 60, 1].includes(u)) return null;
  const t = [t0];
  for (let i = 2; i < j.x.length; i++) { const d = j.x[i]; if (!Number.isInteger(d) || d <= 0) return null; t.push(t[t.length - 1] + d * u); }
  const n = t.length, from = Math.max(0, n - maxOut), lines = {};
  for (const key of Object.keys((def.style && def.style.lines) || {})) {
    const a = j.l && Array.isArray(j.l[key]) && j.l[key].length === n ? j.l[key] : null, pts = [];
    if (a) for (let i = from; i < n; i++) if (Number.isFinite(a[i])) pts.push([t[i], r6(a[i])]);
    lines[key] = pts;
  }
  const signals = (Array.isArray(j.s) ? j.s : []).filter(q => Array.isArray(q) && isT(q[0]) && SIDE[q[1]]).slice(-500).map(q => {
    const o = { t: q[0], side: SIDE[q[1]] }; if (lv(q[2]) !== undefined) o.entry = lv(q[2]); return o; });
  const segs = (Array.isArray(j.g) ? j.g : []).filter(q => Array.isArray(q) && isT(q[0]) && Number.isFinite(q[1]) && isT(q[2]) && Number.isFinite(q[3])).slice(-60).map(q => ({
    a: [q[0], r6(q[1])], b: [q[2], r6(q[3])], c: COLOR(q[4]) || '#94a3b8', w: Math.min(4, Math.max(1, q[5] | 0 || 1)), x: ['r', 'l', 'b'].includes(q[6]) ? q[6] : 'n' }));
  const out = { id: def.id, s: sym, tf, asOf: isT(j.a) ? j.a : t[n - 1], ran: isT(j.r) ? j.r : 0, lines, signals, segs };
  if (def.style && def.style.bars && Array.isArray(j.k) && Array.isArray(j.k[0]) && Array.isArray(j.k[1]) && j.k[1].length === n) {
    const pal = j.k[0].slice(0, 32).map(COLOR), bs = [];
    for (let i = from; i < n; i++) { const c = Number.isInteger(j.k[1][i]) ? pal[j.k[1][i]] : null; if (c) bs.push([t[i], c]); }
    out.bars = bs;
  }
  return out;
}
let sigList = null, sigListAt = 0, STY = {};
try { STY = JSON.parse(readFileSync(path.join(DATA, 'styles.json'), 'utf8')) || {}; } catch { }
async function saveStyles(l) {
  for (const [id, st] of Object.entries(l)) if (ID_RE.test(id) && st && typeof st === 'object' && st.lines && typeof st.lines === 'object') { const { __in, ...rest } = st; STY[id] = rest; }
  await serial(path.join(DATA, 'styles.json'), () => writeAtomic(path.join(DATA, 'styles.json'), JSON.stringify(STY)));
}
// The names of the ticked scripts (id and name only, never code), read from the vault with the runner's own sign-in. The list
// on sig.entekhab.net loses an entry when a script is unticked and gets it back only after its next run; on 2026-12-24 a
// test left 3 of 100 there. The server keeps every script's look itself (styles.json), so its own list stays whole.
// Omid Dabbaghchi Mokri
let NAMES = {};
try { NAMES = JSON.parse(readFileSync(path.join(DATA, 'names.json'), 'utf8')) || {}; } catch { }
async function readNames() {
  try {
    const a = await page.evaluate(async () => {
      const r = await fetch('/api/list', { credentials: 'same-origin' }); if (!r.ok) return null;
      const j = await r.json(), l = Array.isArray(j) ? j : Object.values(j || {}).find(Array.isArray);
      return (l || []).map(x => [String(x && x.id || ''), String(x && x.name || '').slice(0, 60)]);
    });
    if (!Array.isArray(a) || !a.length) return;
    NAMES = Object.fromEntries(a.filter(x => ID_RE.test(x[0]) && x[1]));
    await serial(path.join(DATA, 'names.json'), () => writeAtomic(path.join(DATA, 'names.json'), JSON.stringify(NAMES)));
  } catch { }
}
async function baseList() {
  if (sigList && Date.now() - sigListAt < 600e3) return sigList;
  try { const r = await fetch(SIG + '/v1/list', { headers: { origin: ORIGINS[0] }, signal: AbortSignal.timeout(15000) }); if (r.ok) { sigList = await r.json(); sigListAt = Date.now(); } } catch { }
  return sigList;
}
async function list() {
  const B = await baseList(), ids = new Set((ORIG && ORIG.ids) || []), L = B && Array.isArray(B.list) ? B : { list: [], symbols: [] };
  const got = new Set(L.list.map(x => x && x.id));
  const own = [...ids].filter(id => !got.has(id) && NAMES[id] && STY[id] && STY[id].lines).map(id => ({ id, name: { en: NAMES[id], fa: NAMES[id] }, style: STY[id] }));
  if (!L.list.length && !own.length) return null;
  const out = [...L.list, ...own].filter(x => x && (!ids.size || ids.has(x.id))).map(x => ({ ...x, tfs: (ORIG && ORIG.only && Array.isArray(ORIG.only[x.id]) && ORIG.only[x.id].length) ? ORIG.only[x.id].filter(t => PRE_TFS.includes(t)) : PRE_TFS })).filter(x => x.tfs.length);
  return { list: out, symbols: SYMS.length ? SYMS : L.symbols, tfs: PRE_TFS, server: 1 };
}
const hits = new Map();
function limited(ip) { const m = Math.floor(Date.now() / 60e3), k = ip + '|' + m, n = (hits.get(k) || 0) + 1; hits.set(k, n); if (hits.size > 20000) hits.clear(); return n > 240; }
function send(res, req, status, body, extra = {}) {
  const o = req.headers.origin, h = { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': status === 200 ? 'public, max-age=30' : 'no-store', vary: 'Origin', ...extra };
  if (ORIGINS.includes(o)) { h['access-control-allow-origin'] = o; h['access-control-allow-methods'] = 'GET'; }
  res.writeHead(status, h); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
async function proxySig(req, res, p, qs) {
  try {
    const r = await fetch(SIG + p + qs, { headers: { origin: ORIGINS[0] }, signal: AbortSignal.timeout(20000) });
    const b = Buffer.from(await r.arrayBuffer());
    return send(res, req, r.status, b, r.headers.get('content-encoding') === 'gzip' ? { 'content-encoding': 'gzip' } : {});
  } catch { return send(res, req, 502, { error: 'upstream' }); }
}
const api = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x'), p = u.pathname.split('/').filter(Boolean), ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    if (req.method === 'OPTIONS') return send(res, req, 204, '');
    if (req.method !== 'GET' || p[0] !== 'v1') return send(res, req, 404, { error: 'not_found' });
    if (limited(ip)) return send(res, req, 429, { error: 'slow_down' });
    // the list of Omid's indicators (names, timeframes, styles) and the check of failing scripts are read only by
    // entekhab.net's own pages (the site's /market and the TV stream open entekhab.net): other callers get 403
    if ((p[1] === 'list' || p[1] === 'diag' || p[1] === 'why') && !ORIGINS.includes(req.headers.origin)) return send(res, req, 403, { error: 'forbidden' });
    if (p[1] === 'health') { let m15 = 0; try { m15 = page ? await page.evaluate(() => window.__tfx || 0) : 0; } catch { } return send(res, req, 200, { ok: true, metal15: m15, cores: CORES, memMB: MEM_MB, helpers: HELPERS, markets: SYMS.length, tfs: TFS, preTfs: PRE_TFS, load: loadavg().map(x => +x.toFixed(2)), perMin10: perMin(10), perMin60: perMin(60), results: stat.runs, units: stat.units, cloudflareRowsToday: stat.rowsToday, picturesGB: +(scnBytes / 1073741824).toFixed(2), state: lastState }, { 'cache-control': 'no-store' }); }
    if (p[1] === 'state' && p.length === 2) {
      let pg = null; try { pg = page ? await page.evaluate(() => window.__wstate ? window.__wstate() : null) : null; } catch { pg = 'error'; }
      let dp = null; try { dp = await deepState(); } catch { dp = 'error'; }
      const nd = [...NODATA].filter(([, t]) => t > Date.now());
      return send(res, req, 200, { now: Math.floor(Date.now() / 1000), lastStore: Math.floor(storeAt / 1000), signedAt: Math.floor(signedAt / 1000), want: WST, warm: { ...WARM, syms: WARM_SYMS }, listed: ((await list()) || { list: [] }).list.length, mem: [memNow(), memMax(), Math.round(process.memoryUsage().rss / 1048576)], big: [...BIG].map(([k, b]) => [k, b.n, Math.floor(b.at / 1000)]).slice(-20), asks: ASKS, visitor: VIS, deep: { ...DEEP, look: LOOK, asked: ASKT, kept: [deepBarsG.size, deepBarsC.size], checked: (() => { const v = Object.values(CHK), n = Date.now() / 1000; return { charts: v.length, full: v.filter(c => c.bad > n).length, looks: v.reduce((a, c) => a + (c.n | 0), 0), trades: v.reduce((a, c) => a + (c.news | 0), 0), differed: v.reduce((a, c) => a + (c.dif | 0), 0), missed: v.reduce((a, c) => a + (c.mis | 0), 0) }; })(), wait: (() => { const o = { 1: 0, 2: 0, 3: 0, 4: 0 }; for (const q of DQ.values()) o[q.pri] = (o[q.pri] || 0) + 1; return o; })(), ids: DEEP_IDS, steps: Object.keys(STEPS).length, opened: Math.floor(deepAt / 1000), page: dp }, noData: nd.length, noDataSome: nd.slice(0, 20).map(([k]) => [k, NOWHY.get(k) || '']), page: pg }, { 'cache-control': 'no-store' });
    }
    if (p[1] === 'diag' && p.length === 2) {                        // why each script the vault marked as failing does not run
      let r = {}, libs = {}; try { r = page ? await page.evaluate(() => window.__dres || {}) : {}; } catch { }
      const want = [...new Set(Object.values(r).flatMap(x => Object.values(x || {})).filter(e => e && e.k === 'import' && typeof e.lib === 'string').map(e => e.lib))];
      try { if (want.length && page) libs = await page.evaluate(w => window.__libs ? window.__libs(w) : {}, want); } catch { }
      const fit = {}; for (const id of Object.keys(SFIT)) fit[id] = SFIT[id].k;
      let names = []; try { names = page ? await page.evaluate(() => window.__names ? window.__names() : []) : []; } catch { }
      return send(res, req, 200, { at: diagAt, res: r, libs, fit, names }, { 'cache-control': 'no-store' });
    }
    if (p[1] === 'why' && p.length === 2) {                         // why each script did not run on one market and timeframe, at its last try
      const s = u.searchParams.get('s') || '', tf = u.searchParams.get('tf') || '';
      if (!MK.SYM_RE.test(s) || !ALL_TFS.includes(tf)) return send(res, req, 400, { error: 'bad_request' });
      let e = {}; try { e = page ? await page.evaluate(([a, b]) => (window.__lerrOf ? window.__lerrOf(a, b) : {}), [s, tf]) : {}; } catch { }
      return send(res, req, 200, { s, tf, errs: e }, { 'cache-control': 'no-store' });
    }
    // the live bid of gold and silver for the price chip in the site's header: tiny, read every few seconds (Omid Dabbaghchi Mokri)
    if (p[1] === 'spot' && p.length === 2) return send(res, req, 200, { q: MK.spotNow() }, { 'cache-control': 'public, max-age=5' });
    if (p[1] === 'candles' && p.length === 2) {
      if (!ORIGINS.includes(req.headers.origin)) return send(res, req, 403, { error: 'forbidden' });
      const [st, o] = await liveCandles(u.searchParams.get('s') || '', u.searchParams.get('tf') || '');
      return send(res, req, st, o, { 'cache-control': st === 200 ? 'public, max-age=5' : 'no-store' });
    }
    if (p[1] === 'list' && p.length === 2) { const L = await list(); return L ? send(res, req, 200, L) : proxySig(req, res, '/v1/list', ''); }
    const s = u.searchParams.get('s') || '', tf = u.searchParams.get('tf') || '';
    if (p[1] === 'sig' && p.length === 2) {                         // compact buy/sell marks of every indicator, for the trade bot
      if (!MK.SYM_RE.test(s) || !ALL_TFS.includes(tf)) return send(res, req, 400, { error: 'bad_request' });
      const all = await readRes(s, tf); if (!all) return send(res, req, 404, { error: 'not_ready' });
      const out = {};
      for (const [id, v] of Object.entries(all)) { if (id.endsWith(DSUF)) continue; try { const j = JSON.parse(closedOnly(v, tf)); out[id] = { r: isT(j.r) ? j.r : 0, a: isT(j.a) ? j.a : 0, s: (Array.isArray(j.s) ? j.s : []).filter(q => Array.isArray(q) && isT(q[0]) && SIDE[q[1]]).slice(-50).map(q => [q[0], q[1], lv(q[2]) || 0]) }; } catch { } }
      return send(res, req, 200, { s, tf, ind: out });
    }
    const id = p[2] || '';
    if ((p[1] === 'ind' || p[1] === 'scene') && p.length === 3 && ID_RE.test(id)) {
      const mayAsk = ORIGINS.includes(req.headers.origin) || !(isFirst(s, id, tf) || isFeed(id, s, tf));   // the group's charts have a round of their own: its reader starts no run
      const other = [...u.searchParams.keys()].some(k => k !== 's' && k !== 'tf' && k !== 'c'), closed = u.searchParams.get('c') === '1';
      if (!other && MK.SYM_RE.test(s) && ALL_TFS.includes(tf)) {
        const all = await readRes(s, tf);
        if (closed && !(isDeep(id) || isAlso(id) || isFeed(id, s, tf))) return send(res, req, 404, { error: 'not_ready' });
        let rec = null, use = id; try { rec = all && all[id] ? JSON.parse(all[id]) : null; } catch { }
        // the second, long-history result of his other main scripts: shown while it is not too old (LATE), because the short
        // history gives other lines and other trades than TradingView; a newer one is asked at the next closed bar
        if (closed && isFeed(id, s, tf)) {          // the feed's own result, closed bars only, or none
          let d = null; try { d = all && all[id + DSUF] ? JSON.parse(all[id + DSUF]) : null; } catch { }
          if (!d || (d.dm | 0) !== alsoKey(id)) return send(res, req, 404, { error: 'not_ready' }); rec = d; use = id + DSUF;
        } else if (isAlso(id) && DEEP_TFS.includes(tf) && !(tf === '15m' && SIG_IDS.includes(id) && SIG_SYMS.includes(s) && !WARM_SYMS.slice(0, DEEP.atop).includes(s))) {
          let d = null; try { d = all && all[id + DSUF] ? JSON.parse(all[id + DSUF]) : null; } catch { }
          const now = Date.now() / 1000, sec = secOf(tf), n = isLive(id) ? 1 : 2, lb = d ? lastBar(d) : 0, ok = d && ((d.dm | 0) === alsoKey(id) || (d.dm | 0) === alsoKey(id) - 1e8);
          const hot = WARM_SYMS.slice(0, DEEP.atop).includes(s), k = isLive(id) || sec >= 3600 ? n : hot ? 3 : 8;   // 15 minutes: every bar on the two main markets, every two hours on the others
          if (!ok || (d.dm | 0) !== alsoKey(id) || lb + k * sec <= now || (isLive(id) && now - (d.r | 0) > Math.max(600, coolOf(tf) / 1000))) if (mayAsk) want(s, tf, id, hot ? 2 : 1, true);
          if (ok && lb + n * sec + (isLive(id) ? Math.max(1800, sec) : LATE[tf] || Math.max(7200, sec)) > now) { rec = d; use = id + DSUF; }
        }
        // a newer bar has opened, or the open bar's values are older than the timeframe's cool-down: run it again for this chart
        // (a strategy worked out on closed bars has a new result only when a bar closes)
        if (mayAsk && rec && use === id && (isDeep(id) ? lastBar(rec) + 2 * secOf(tf) <= Date.now() / 1000 : isOld(lastBar(rec), tf) || Date.now() - (rec.r | 0) * 1000 > coolOf(tf))) want(s, tf, id);
        const cc = { 'cache-control': 'public, max-age=' + maxAge(tf) };
        if (p[1] === 'ind') {
          const L = await baseList(), def = (L && L.list && L.list.find(x => x.id === id)) || (STY[id] && { id, style: STY[id] });
          if (rec && def) {
            const tag = '"i' + (rec.r | 0) + '-' + lastBar(rec) + '"';
            if (req.headers['if-none-match'] === tag) return send(res, req, 304, '', { ...cc, etag: tag });
            try { const o = decodeRec(def, s, tf, rec, PRUNE); if (o) return send(res, req, 200, o, { ...cc, etag: tag }); } catch { }
          }
        } else {
          const z = await readScn(s, tf, use), b = z && z.slice(z.indexOf(':') + 1);
          if (b && /^[A-Za-z0-9+/]+={0,2}$/.test(b)) {
            const tag = '"s' + z.slice(0, z.indexOf(':')) + '-' + b.length + '"';
            if (req.headers['if-none-match'] === tag) return send(res, req, 304, '', { ...cc, etag: tag });
            return send(res, req, 200, Buffer.from(b, 'base64'), { 'content-encoding': 'gzip', ...cc, etag: tag });
          }
        }
      }
      if (!other && MK.SYM_RE.test(s) && ALL_TFS.includes(tf)) {        // not made here yet: run it now
        const q = wantable(s, tf) && (!mayAsk || want(s, tf, id) || pend.has(s + '|' + tf + (isDeep(id) ? '|deep' : '')) || (wantAt.get(s + '|' + tf + '|' + id) || 0) > Date.now() - (isDeep(id) ? 1800e3 : coolOf(tf)));
        const wq = q && mayAsk && isDeep(id) && DQ.get(s + '|' + tf + '|' + id); if (wq) wq.none = 1;
        return send(res, req, 404, q ? { error: 'not_ready', queued: 1 } : { error: 'not_ready' });
      }
      return proxySig(req, res, u.pathname, u.search);
      // (the visitor's own browser then asks sig.entekhab.net: proxied from here, every visitor would share this server's one address there)
    }
    return send(res, req, 404, { error: 'not_found' });
  } catch (e) { try { send(res, req, 500, { error: 'server' }); } catch { } }
});

async function main() {
  scanScenes();
  api.listen(PORT, '0.0.0.0', () => log('API on port', PORT));
  log(`server mode: ${CORES} cores, ${MEM_MB} MB memory (${LIMIT_MB} MB for this), ${HELPERS} helpers, markets ${MARKETS}, timeframes ${TFS.join(',')}`);
  try { SYMS = await allSyms(); log('markets on the site:', SYMS.length); } catch { log('market list did not come; trying again later'); }
  ctx = await chromium.launchPersistentContext(process.env.PROFILE_DIR || '/tmp/profile', {
    headless: true, args: ['--disable-dev-shm-usage', '--disk-cache-size=60000000', '--js-flags=--max-old-space-size=2048'], viewport: { width: 1280, height: 900 }, locale: 'fa-IR',
  });
  await routes(ctx);
  setInterval(report, 10 * 60e3); setInterval(() => { memGuard().catch(() => { }); }, 2000); setInterval(() => { writeAtomic(ALIVE_F, alive(false)).catch(() => { }); }, 10e3); let deepBusy = false; setTimeout(() => setInterval(async () => { if (deepBusy) return; deepBusy = true; try { await deepStep(); } finally { deepBusy = false; } }, 15e3), 60e3); setTimeout(() => setInterval(() => { if (Date.now() - signedAt > 60e3) warm().catch(() => { }); }, 60e3), 30e3); setInterval(() => trimScenes().catch(() => { }), 3600e3);
  let fails = 0;
  for (;;) {
    try {
      if (!page || page.isClosed() || DEEP.reopen || Date.now() - signedAt > RELOGIN_MS) { DEEP.reopen = false; await open(); }
      await look(); fails = 0;
      if (Date.now() - Math.max(storeAt, signedAt) > STALL_MS) {
        let busy = true; try { const w = await page.evaluate(() => window.__wstate ? window.__wstate() : null); busy = !w || w.queued > 0 || w.active.length > 0; } catch { }
        if (busy) { log('no result stored for', Math.round((Date.now() - storeAt) / 60e3), 'min: opening the runner page again'); storeAt = Date.now(); await open(); }
      }
      if (!diagAt && Date.now() - signedAt > 90e3) await diag();
    } catch (e) {
      fails++; log('problem:', String(e && e.message || e).slice(0, 200), '- trying again');
      try { if (page && !page.isClosed()) await page.close(); } catch { }
      page = null;
      await sleep(Math.min(30 * 60e3, 30e3 * 2 ** Math.min(fails, 6)));
      continue;
    }
    await sleep(LOOK_MS);
  }
}
process.on('SIGTERM', async () => { try { await writeAtomic(ALIVE_F, alive(true)); } catch { } try { await ctx?.close(); } catch { } for (const l of LN) try { await l.ctx?.close(); } catch { } process.exit(0); });
main().catch(e => { log('stopped:', String(e && e.message || e).slice(0, 200)); process.exit(1); });
