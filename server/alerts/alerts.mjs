/* entekhab.net — the chart's alerts, checked while the site is closed. Author: Omid Dabbaghchi Mokri.
   For the alerts a signed-in person ticked «فضای من» or e-mail on. Runs on Omid's own server; Node only, no packages.

     · what to check comes from the account service (cloudflare/account/src/alerts.js) every 20 seconds: a random name and the condition.
       This service never learns whose alert it is, its name, its message or an address, and it has no HTTP door of its own.
     · the conditions are the page's own code (assets/pro/alert.js, ind.js, ind2.js, script.js) on the page's own candles (data.js and the
       other market files), loaded here as they are: the page and the server cannot disagree about what a crossing is.
     · every minute, a moment after a candle closed: prices are followed through one-minute candles from the point last looked at, so a
       spike between two looks is seen; indicators are read on closed candles, and on the open one where the alert says so.
     · a candle that comes too late is not news: it goes to the inbox with a mark, without a mail, and the alert goes on waiting.
     · what was looked at and what still has to be told is on disk before it is sent, and every firing has a fixed name, so a restart
       neither loses one nor tells one twice. */
import vm from 'node:vm';
import fs from 'node:fs';
import crypto from 'node:crypto';

const DIR = process.env.DATA || '/data', APP = process.env.SITE_FILES || '/app/site', API = process.env.API || 'https://api.entekhab.net', SITE = 'https://entekhab.net';
const START = process.env.NO_START !== '1', UA = 'entekhab-alerts/1 (+https://entekhab.net/market/)';
const FILES = ['ind', 'ind2', 'script', 'data', 'fx', 'markets', 'perp', 'bits', 'alert'];
const KEEP = 1000, PAIRS = 600, EVALMS = 1200;
/* the kinds of market whose candles this service can read, each with one symbol to try them on */
export const PROBE = { usdt: 'BTC', xq: 'ETH_BTC', perp: 'BTC_PERP', irt: 'BTC_IRT', fiat: 'BTC_EUR', fx2: 'FX_EURUSD', ir: 'IR_USD', fut: 'BTC_F1' };
const SLOW = { fx2: 1, ir: 1 };                /* sources that change every minutes or hours by nature: asked every ten minutes */
const log = (...a) => console.log(new Date().toISOString().slice(0, 19), ...a);

/* ---------------------------------------------------------------- the page's files, in a room of their own */
export function load(fetcher) {
  const nop = () => { }, el = () => ({ style: {}, classList: { add: nop, remove: nop, toggle: nop }, setAttribute: nop, appendChild: nop, addEventListener: nop, querySelector: () => null }), mem = new Map();
  const w = { console: { log: nop, warn: nop, error: nop, info: nop, debug: nop }, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: nop, URL, URLSearchParams, AbortController, AbortSignal, TextDecoder, TextEncoder, Response, performance,
    WebSocket: class { close() { } send() { } addEventListener() { } }, addEventListener: nop, removeEventListener: nop, dispatchEvent: nop, matchMedia: () => ({ matches: false, addEventListener: nop }),
    navigator: { onLine: true, userAgent: UA }, location: { pathname: '/market/', search: '', hash: '', protocol: 'https:', origin: SITE, hostname: 'entekhab.net' },
    localStorage: { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); } },
    fetch: (u, o = {}) => fetcher(String(u).startsWith('/') ? SITE + u : String(u), o),
    document: { hidden: false, documentElement: { lang: 'en' }, addEventListener: nop, removeEventListener: nop, createElement: el, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, body: el(), head: el() } };
  w.window = w.self = w; const ctx = vm.createContext(w), read = f => fs.readFileSync(`${APP}/${f}.js`, 'utf8');
  for (const f of FILES) {
    if (f === 'alert') {      /* the little of the page that alert.js asks for while it is being read */
      const P = w.PRO; w.__D = {}; P.logos = P.logos || nop; P.logosFresh = new Promise(nop);
      P.app = { T: k => k, esc: String, h: el, $: () => null, $$: () => [], ic: () => '', cells: () => [], on: nop, emit: nop, st: () => ({}), look: () => ({}), RTL: () => false, panels: {}, DRAW: () => w.__D, SYM_RE: /./, tfLabel: String, fmtD: String, toast: nop };
    }
    vm.runInContext(read(f), ctx, { filename: f + '.js', timeout: 20000 });
  }
  const P = w.PRO, C = P._alertCore;
  /* a person's rule never holds this service up: each reading has a time limit */
  const limited = fn => { w.__job = fn; try { return vm.runInContext('__job()', ctx, { timeout: EVALMS }); } finally { w.__job = null; } };
  return { P, C, w, limited };
}

/* ---------------------------------------------------------------- can this service check it? (the page asks the same in alertui.js) */
export function canCheck(R, a) {
  const I = R.P.inst(a.sym); if (!I || !PROBE[I.kind]) return false;
  if (a.k === 'draw') return !SLOW[I.kind];                                  /* a slope across closed hours needs the chart's own candles */
  if (a.k === 'multi') { if (!R.C.sec(a.tf)) return false; const c = R.P.script.cond(a.expr); return !!(c && c.ok); }
  if (a.k === 'ind') return ['rsi', 'ma', 'xma', 'macd', 'bb', 'st', 'stoch', 'vol'].includes(a.ind.id) || (a.ind.id === 'gen' && Object.prototype.hasOwnProperty.call(R.P.ind.DEF, a.ind.def));
  return a.k === 'price' || a.k === 'range' || a.k === 'move';
}

/* ---------------------------------------------------------------- one checker: rules in, firings out */
export function checker({ now = () => Date.now(), fetcher, state } = {}) {
  const R = load(fetcher), { P, C } = R, DB = Object.assign({ v: 1, rev: 0, rules: {}, st: {}, q: [], no: [] }, state);
  const cache = new Map(), kinds = {}, asked = new Map(); let evalMs = 0, evals = 0;
  const kind = s => (P.inst(s) || {}).kind || '';
  const barKind = a => a.k === 'ind' || a.k === 'multi' || a.k === 'move' || a.mode === 'close';
  const tfOf = a => a.k === 'ind' || a.k === 'multi' ? a.tf : C.barTF(a);

  function put(r) {                                /* { r, g, a } to check, { r } to drop */
    if (!r.a) { delete DB.rules[r.r]; delete DB.st[r.r]; return; }
    const was = DB.rules[r.r], s = DB.st[r.r]; DB.rules[r.r] = { g: r.g, a: r.a };
    if (!was || !s || was.g !== r.g) DB.st[r.r] = { t: Math.max(r.g, now() - 15 * 60e3) / 1000, on: 1, base: r.a.base };       /* a new one counts from when it was set */
    if (!R.limited(() => canCheck(R, r.a))) { DB.st[r.r].no = 1; if (!DB.no.includes(r.r)) DB.no.push(r.r); }
  }
  /* a firing gets the name the page gives the same firing (alert.js, sendOut) */
  function fire(ref, a, s, o) {
    const t = Math.round(o.at); if (a.exp && t > a.exp) return false;
    if (a.mode === 'every' && s.last && t - s.last < 60000) return false;
    let n = 'o'; if (a.mode !== 'once') { const sec = C.sec(C.barTF(a)), b = o.bar != null ? o.bar : a.mode === 'bar' ? Math.floor(t / 1000 / sec) * sec : null; if (b != null) { if (s.bar === b) return false; s.bar = b; n = 't' + b; } else n = 'e' + Math.floor(t / 60000); }
    s.last = t; if (a.mode === 'once') s.on = 0; else if (C.PCT[a.c] && o.p > 0) s.base = o.p;
    DB.q.push({ r: ref, g: DB.rules[ref].g, s: n, t, p: o.p }); return true;
  }
  function late(ref, s, o) { const t = Math.round(o.at); if (s.ms && s.ms >= t) return; s.ms = t; DB.q.push({ r: ref, g: DB.rules[ref].g, s: 'm' + Math.floor(t / 1000), t, p: o.p, late: 1 }); }
  const withBase = (a, s) => C.PCT[a.c] ? { ...a, base: s.base } : a;

  async function hist(sym, tf, from) {
    const T = now(), B = (await P.history(sym, tf, from * 1000, T) || []).filter(b => b && isFinite(b.c) && b.t >= from && b.t <= T / 1000), sec = C.sec(tf), k = kind(sym);
    const done = B.filter(b => b.t + sec <= T / 1000); if (done.length) { const lag = Math.round(T / 1000 - (done[done.length - 1].t + sec)); kinds[k] = { ok: 1, lag: kinds[k] && kinds[k].ok ? Math.round((kinds[k].lag * 3 + lag) / 4) : lag, tf, at: T }; }
    return { closed: done, open: B.length && B[B.length - 1].t + sec > T / 1000 ? B[B.length - 1] : null };
  }
  /* the price's way through the closed candles since the last look (alert.js, walk) */
  function walk(ref, a, s, B, sec) {
    const T = now() / 1000, lim = C.late(a.sym, false); let q = s.p != null && s.pt <= s.t + sec ? s.p : null, qt = s.pt, told = false;
    for (const b of B) {
      if (b.t + sec <= s.t) continue; if (b.t < DB.rules[ref].g / 1000 && q == null) { q = b.c; qt = b.t + sec; continue; }          /* it began before the alert was set */
      if (q == null) { q = b.o; qt = b.t; }
      const path = b.c >= b.o ? [b.o, b.l, b.h, b.c] : [b.o, b.h, b.l, b.c];
      for (let j = 0; j < 4 && s.on; j++) {
        const t = b.t + sec * j / 3.0001, lv = C.hit(withBase(a, s), q, path[j], qt, t); q = path[j]; qt = t; if (lv == null || told) continue;
        if (T - (b.t + sec) <= lim) fire(ref, a, s, { p: path[j], at: t * 1000 }); else if (!C.STATE[a.c]) { told = true; late(ref, s, { p: path[j], at: t * 1000 }); }
      }
      s.t = b.t + sec; s.p = q; s.pt = qt; if (!s.on) return;
    }
  }
  function onBars(ref, a, s, c, sec) {
    const B = c.closed, n = B.length; if (n < 3) return; const T = now() / 1000, x = withBase(a, s);
    let i = n - 1; while (i >= 0 && B[i].t + sec > s.t) i--; i++;
    if (i < n) {
      const hit = C.bars(x, B), lim = C.late(a.sym, false);
      if (hit) for (; i < n && s.on; i++) { const end = B[i].t + sec, z = i > 0 && hit(i); if (!z || (a.rt && s.last && s.last / 1000 >= B[i].t)) continue; const o = { p: B[i].c, bar: B[i].t, at: end * 1000 }; if (T - end <= lim) fire(ref, a, s, o); else late(ref, s, o); }
      s.t = B[n - 1].t + sec;
    }
    if (!c.open || !s.on || a.mode === 'close' || !(a.rt || a.k === 'move')) return;
    const O = B.concat(c.open), h2 = C.bars(x, O), on = !!(h2 && h2(n)); if (on && (a.k === 'move' || C.STATE[a.c] || s.was === 0)) fire(ref, a, s, { p: c.open.c, at: T * 1000, bar: a.mode === 'bar' ? c.open.t : null }); s.was = on ? 1 : 0;
  }
  const run = (ref, s, fn) => { const t = performance.now(); try { R.limited(fn); } catch (e) { s.err = (s.err || 0) + 1; if (s.err > 3) s.no = 1; } evalMs += performance.now() - t; evals++; };

  async function round() {
    const T = now() / 1000, by = new Map();
    for (const [ref, r] of Object.entries(DB.rules)) { const s = DB.st[ref]; if (!s || !s.on || s.no || (r.a.exp && now() > r.a.exp)) continue; if (!by.has(r.a.sym)) by.set(r.a.sym, []); by.get(r.a.sym).push([ref, r.a, s]); }
    const L = [...by.keys()]; evalMs = evals = 0;
    async function sym(S) {
      const list = by.get(S), k = kind(S), every = SLOW[k] ? 600 : 50, tick = list.filter(x => !barKind(x[1])), bars = new Map();
      for (const x of list) if (barKind(x[1])) { const tf = tfOf(x[1]); if (!bars.has(tf)) bars.set(tf, []); bars.get(tf).push(x); }
      if (tick.length && T - (asked.get(S) || 0) >= every) {
        const from = Math.min(...tick.map(x => x[2].t)), g = C.gap(S, T - from);
        if (g) { asked.set(S, T); const c = await hist(S, g[0], Math.floor(from / g[1]) * g[1]); for (const [ref, a, s] of tick) { if (a.k === 'draw') { R.w.__D = { [S]: [a.d] }; } run(ref, s, () => walk(ref, a, s, c.closed, g[1])); } }
      }
      for (const [tf, xs] of bars) {
        const key = S + '|' + tf, sec = C.sec(tf); let c = cache.get(key); const wantOpen = xs.some(x => x[1].mode !== 'close' && (x[1].rt || x[1].k === 'move')), last = c && (c.open ? c.open.t : c.closed.length ? c.closed[c.closed.length - 1].t + sec : 0);
        if (!c || ((wantOpen || T >= last + sec) && T - c.at >= every)) {
          const from = c && c.closed.length ? c.closed[c.closed.length - 1].t : Math.floor(T / sec - KEEP) * sec, h = await hist(S, tf, Math.max(0, from)), m = new Map((c ? c.closed : []).map(b => [b.t, b])); h.closed.forEach(b => m.set(b.t, b));
          c = { at: T, open: h.open, closed: [...m.values()].sort((x, y) => x.t - y.t).slice(-KEEP) }; cache.delete(key); cache.set(key, c); if (cache.size > PAIRS) cache.delete(cache.keys().next().value);
        }
        for (const [ref, a, s] of xs) { if (a.k === 'draw') R.w.__D = { [S]: [a.d] }; run(ref, s, () => onBars(ref, a, s, c, sec)); }
      }
    }
    let bad = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (L.length) { const S = L.shift(); try { await sym(S); } catch (e) { bad++; } } }));
    return { syms: by.size, bad, evals, ms: Math.round(evalMs) };
  }
  /* once an hour each kind of market is tried, so the page can say what works here now and how late it is */
  async function probe() { for (const [k, s] of Object.entries(PROBE)) { try { const sec = SLOW[k] ? 14 * 864e2 : 1800, g = C.gap(s, SLOW[k] ? 3600 : 60); const c = await hist(s, g[0], Math.floor(now() / 1000 - sec)); if (!c.closed.length) throw 0; } catch (e) { kinds[k] = { ok: 0, at: now() }; } } }
  return { R, DB, put, round, probe, kinds, status: () => ({ kinds: Object.fromEntries(Object.entries(kinds).map(([k, x]) => [k, x.ok ? x.lag + (SLOW[k] ? 600 : 60) : -1])) }) };
}

/* ---------------------------------------------------------------- the service around it */
if (START) {
  const F = DIR + '/state.json', KEY = crypto.createPrivateKey({ key: JSON.parse(fs.readFileSync(process.env.VAPID || '/vapid/vapid.json', 'utf8')).jwk, format: 'jwk' });
  let state = null; try { state = JSON.parse(fs.readFileSync(F, 'utf8')); } catch { }
  const get = (u, o) => fetch(u, { method: 'GET', signal: o.signal || AbortSignal.timeout(15000), headers: { 'user-agent': UA } });
  const X = checker({ fetcher: get, state }), DB = X.DB; let was = '';
  function save() { const t = JSON.stringify(DB); if (t === was) return; fs.writeFileSync(DIR + '/state.tmp', t, { mode: 0o600 }); fs.renameSync(DIR + '/state.tmp', F); was = t; }
  async function api(path, body) {
    const t = JSON.stringify(body), ts = Date.now(), sig = crypto.sign('sha256', Buffer.from(`ek-alerts-1\n${path}\n${ts}\n${crypto.createHash('sha256').update(t).digest('hex')}`), { key: KEY, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    const r = await fetch(API + path, { method: 'POST', body: t, headers: { 'content-type': 'application/json', 'x-ek-t': String(ts), 'x-ek-s': sig, 'user-agent': UA }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json();
  }
  let full = 0, told = 0, polling = false, sending = false, okAt = 0;
  async function poll() {
    if (polling) return; polling = true;
    try {
      const all = Date.now() - full > 6 * 36e5; let since = all ? 0 : DB.rev, more = true; const seen = new Set(), st = Date.now() - told > 6e5 && Object.keys(X.kinds).length ? X.status() : undefined;
      while (more) { const no = DB.no.slice(0, 50), j = await api('/v1/alerts/jobs', { since, st, no }); DB.no.splice(0, no.length); for (const r of j.rules) { seen.add(r.r); X.put(r); } more = j.more; if (j.rev <= since && more) break; since = j.rev; }
      if (all) { for (const k of Object.keys(DB.rules)) if (!seen.has(k)) X.put({ r: k }); full = Date.now(); } if (st) told = Date.now(); DB.rev = Math.max(since, all ? 0 : DB.rev); okAt = Date.now(); save();
    } catch (e) { log('poll', e.message); } polling = false;
  }
  async function send() {
    if (sending || !DB.q.length) return; sending = true;
    try { while (DB.q.length) { const b = DB.q.slice(0, 20); const j = await api('/v1/alerts/fired', { ev: b }); DB.q.splice(0, b.length); save(); log('told', b.length, (j.res || []).join(' ')); } }
    catch (e) { log('send', e.message); DB.q = DB.q.filter(e2 => Date.now() - e2.t < 864e5); } sending = false;
  }
  let busy = false, n = 0;
  async function minute() {
    if (busy) return; busy = true; const c0 = process.cpuUsage();
    try { const r = await X.round(); save(); send(); const c = process.cpuUsage(c0); if (n++ % 15 === 0 || r.bad) log('round', JSON.stringify({ rules: Object.keys(DB.rules).length, ...r, cpu_ms: Math.round((c.user + c.system) / 1000), mb: Math.round(process.memoryUsage().rss / 1048576) })); } catch (e) { log('round', e.message); } busy = false;
    fs.writeFileSync(DIR + '/health.json', JSON.stringify({ t: Date.now(), api: okAt, rules: Object.keys(DB.rules).length, waiting: DB.q.length, kinds: X.status().kinds }));
  }
  const next = () => { const d = 60000 - Date.now() % 60000 + 3000; setTimeout(() => { next(); minute(); }, d); };
  await X.probe(); log('markets', JSON.stringify(X.status().kinds)); await poll(); await minute(); next(); setInterval(poll, 20000); setInterval(send, 15000); setInterval(() => X.probe(), 36e5);
  process.on('SIGTERM', () => { save(); process.exit(0); });
}
