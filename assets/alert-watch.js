/* entekhab.net — Author: Omid Dabbaghchi Mokri.
   The live market's price and indicator alerts (ek_pro_alerts), checked on every page of the site, not
   only on /market: Binance's public price every 20 seconds while the page is in view, an indicator on each closed candle.
   /market checks them itself, so the checking stays out of its way there, and here too while a tab of /market is open anywhere
   in this browser: it holds the lock «ek-alerts» (assets/pro/alert.js), and an alert must not ring twice. A fired alert goes into the same history, switches
   itself off when it was set for once, and shows a toast (with a sound unless the alert was set silent). */
(function () {
  'use strict';
  var MARKET = /^\/(?:[a-z]{2,3}(?:-[a-z]+)?\/)?market(?:\/|$)/.test(location.pathname);
  var K = 'ek_pro_alerts', KL = 'ek_pro_alert_log', API = 'https://data-api.binance.vision/api/v3/', SYM = /^[A-Z0-9]{1,12}$/;
  var IND = { rsi: 1, ma: 1, xma: 1 }, prev = {}, kl = {}, busy = false;
  function rd(k) { try { var v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function wr(k, v) { try { if (window.ls && ls.set) ls.set(k, v); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function J(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function fmt(v) { v = +v; var d = v >= 1000 ? 0 : v >= 1 ? 2 : v >= .01 ? 4 : 8; return v.toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function live(a, now) { return a && a.on && SYM.test(a.sym || '') && !(a.exp && now > a.exp) && (a.k === 'price' || (a.k === 'ind' && a.ind && IND[a.ind.id] && a.tf)); }
  /* indicator math, as the live market computes it */
  function ema(v, n) { var k = 2 / (n + 1), o = [], s = 0, p = null; for (var i = 0; i < v.length; i++) { if (i < n - 1) { s += v[i]; o.push(null); continue; } if (p === null) { s += v[i]; p = s / n; } else p = v[i] * k + p * (1 - k); o.push(p); } return o; }
  function sma(v, n) { var o = [], s = 0; for (var i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; o.push(i >= n - 1 ? s / n : null); } return o; }
  function rsi(v, n) { var o = [null], g = 0, l = 0; for (var i = 1; i < v.length; i++) { var d = v[i] - v[i - 1], up = d > 0 ? d : 0, dn = d < 0 ? -d : 0; if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } else o.push(null); } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } } return o; }
  function hitInd(a, c) {
    var x = a.ind, n = c.length, i = n - 1, j = n - 2; if (n < 3) return false;
    if (x.id === 'rsi') { var r = rsi(c, x.len || 14), v1 = r[i], v0 = r[j], L = +a.v; if (v1 == null || v0 == null) return false; return a.c === 'up' ? v0 < L && v1 >= L : a.c === 'down' ? v0 > L && v1 <= L : a.c === 'gt' ? v1 > L : v1 < L; }
    var s = x.id === 'ma' ? c : ema(c, x.len || 9), ref = x.id === 'ma' ? (x.ma === 'sma' ? sma : ema)(c, x.len || 50) : ema(c, x.len2 || 21);
    if (s[i] == null || s[j] == null || ref[i] == null || ref[j] == null) return false;
    return a.c === 'up' ? s[j] < ref[j] && s[i] >= ref[i] : s[j] > ref[j] && s[i] <= ref[i];
  }
  var W = { pup: '↗ +', pdn: '↘ −', pmv: '↕ ±', up: '↗', down: '↘', cross: '↕', gt: '>', lt: '<' };
  function text(a, p) {
    if (a.k === 'price') return a.sym + '/USDT ' + (W[a.c] || '') + ({ pup: 1, pdn: 1, pmv: 1 }[a.c] ? a.v + '%' : ' ' + fmt(a.v)) + ' · ' + fmt(p);
    var x = a.ind, nm = x.id === 'rsi' ? 'RSI ' + (x.len || 14) + ' ' + (W[a.c] || '') + ' ' + a.v : x.id === 'ma' ? (x.ma === 'sma' ? 'SMA ' : 'EMA ') + (x.len || 50) + ' ' + W[a.c] : 'EMA ' + (x.len || 9) + '/' + (x.len2 || 21) + ' ' + W[a.c];
    return a.sym + '/USDT · ' + nm + ' · ' + a.tf;
  }
  function toast(m) {
    var t = document.createElement('div'); t.className = 'ek-aw-t'; t.setAttribute('role', 'status'); t.dir = 'ltr'; t.textContent = '🔔 ' + m;
    t.style.cssText = 'position:fixed;z-index:400;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:min(92vw,520px);padding:12px 18px;border-radius:14px;background:#17181b;color:#fff;border:1px solid rgba(247,147,26,.6);box-shadow:0 16px 40px rgba(0,0,0,.5);font:600 .9rem/1.6 system-ui,sans-serif;text-align:center';
    document.body.appendChild(t); setTimeout(function () { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 450); }, 9000);
  }
  function tfMs(tf) { var m = /^(\d+)([mhdw])$/.exec(tf || ''); return m ? +m[1] * { m: 6e4, h: 36e5, d: 864e5, w: 6048e5 }[m[2]] : 36e5; }
  var ctx = null;
  function beep() { try { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = ctx || new C(); [0, .18].forEach(function (dt, k) { var o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = k ? 1046 : 784; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.0001, ctx.currentTime + dt); g.gain.exponentialRampToValueAtTime(.25, ctx.currentTime + dt + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + dt + .16); o.start(ctx.currentTime + dt); o.stop(ctx.currentTime + dt + .18); }); } catch (e) { } }
  /* fire: read the list again first, so a change made meanwhile in another tab is not undone */
  function fire(id, msg, set) {
    var L = rd(K), a = null; for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === id) a = L[i];
    if (!a || !a.on) return; var now = Date.now();
    var keep = a.mode === 'every' || a.mode === 'bar' || a.mode === 'close';
    if (a.mode === 'every' && a.last && now - a.last < 60000) return;
    if ((a.mode === 'bar' || a.mode === 'close') && a.k === 'price') { var bk = Math.floor(now / tfMs(a.btf || a.tf || '1h')); if (a.wb === bk) return; set.wb = bk; }
    for (var k in set) a[k] = set[k];
    a.last = now; a.n = (a.n || 0) + 1; if (!keep) a.on = false;
    var lg = rd(KL); lg.unshift({ t: now, id: a.id, sym: a.sym, msg: msg + (a.msg ? ' · ' + a.msg : '') });
    wr(K, L); wr(KL, lg.slice(0, 100));
    toast(msg + (a.msg ? ' · ' + a.msg : '')); if (a.snd !== false) { if (window.ekAlarm && ekAlarm.play) { try { ekAlarm.play(); } catch (e) { beep(); } } else beep(); }
    if (window.Notification && Notification.permission === 'granted') { try { new Notification('entekhab.net · ' + a.sym, { body: msg, tag: 'ekpro-' + a.id, icon: '/assets/icon-192.png' }); } catch (e) { } }
    try { window.dispatchEvent(new Event('ek-alerts')); } catch (e) { }
  }
  function tick() {
    if (MARKET || busy || document.hidden || pushLive()) return; var now = Date.now(), A = rd(K).filter(function (a) { return live(a, now); }); if (!A.length) return;
    busy = true; marketOpen().then(function (on) { if (on) busy = false; else look(A, now); });
  }
  function marketOpen() {
    if (!navigator.locks || !navigator.locks.query) return Promise.resolve(false);
    return navigator.locks.query().then(function (q) { return (q.held || []).some(function (l) { return l.name === 'ek-alerts'; }); }).catch(function () { return false; });
  }
  /* rang in a tab of /market that is out of sight: this page, the one being read, shows it too (its sound was played there) */
  window.addEventListener('storage', function (e) {
    if (e.key !== KL || MARKET || document.hidden) return; var x = rd(KL)[0], o = null; try { o = JSON.parse(e.oldValue || '[]')[0]; } catch (z) { }
    if (x && !x.ms && Date.now() - x.t < 10000 && !(o && o.t === x.t && o.id === x.id) && !/^(news:|ev-)/.test(x.id || '')) toast(x.msg);
  });
  function look(A, now) {
    var syms = {}, pairs = {};
    A.forEach(function (a) { if (a.k === 'price') syms[a.sym] = 1; else pairs[a.sym + '|' + a.tf] = 1; });
    var jobs = Object.keys(syms).map(function (s) { return J(API + 'ticker/price?symbol=' + s + 'USDT').then(function (j) { var p = j && +j.price; if (!(p > 0)) return;
      A.forEach(function (a) {
        if (a.k !== 'price' || a.sym !== s) return;
        var q = prev[a.id] != null ? prev[a.id] : a.px; prev[a.id] = p; if (q == null) return;
        var at = function (v, c) { return c === 'cross' ? (q < v && p >= v) || (q > v && p <= v) : c === 'up' ? q < v && p >= v : c === 'down' ? q > v && p <= v : c === 'gt' ? p > v : c === 'lt' ? p < v : false; };
        var b = a.base, hit;
        if (a.c === 'pup' || a.c === 'pdn' || a.c === 'pmv') { if (!(b > 0)) return; var u = b * (1 + a.v / 100), d = b * (1 - a.v / 100); hit = a.c === 'pup' ? at(u, 'up') : a.c === 'pdn' ? at(d, 'down') : at(u, 'up') || at(d, 'down'); }
        else hit = at(+a.v, a.c);
        if (hit) fire(a.id, text(a, p), a.mode === 'every' ? { px: p, base: ({ pup: 1, pdn: 1, pmv: 1 }[a.c] ? p : a.base) } : { px: p });
      });
    }); });
    Object.keys(pairs).forEach(function (k) {
      var sp = k.split('|'), c = kl[k];
      if (c && now < c.next) { check(sp[0], sp[1], c); return; }
      jobs.push(J(API + 'klines?symbol=' + sp[0] + 'USDT&interval=' + sp[1] + '&limit=300').then(function (r) {
        if (!Array.isArray(r) || r.length < 3) return;
        var closed = r.filter(function (b) { return +b[6] < Date.now(); }), last = r[r.length - 1];
        kl[k] = { c: closed.map(function (b) { return +b[4]; }), t: Math.floor(+closed[closed.length - 1][0] / 1000), ct: +closed[closed.length - 1][6], next: +last[6] + 1500 };
        check(sp[0], sp[1], kl[k]);
      }));
    });
    function check(s, tf, c) {
      A.forEach(function (a) { if (a.k === 'ind' && a.sym === s && a.tf === tf && a.bar !== c.t && c.ct > (+a.from || +a.at || 0) && hitInd(a, c.c)) fire(a.id, text(a), { bar: c.t }); });
    }
    Promise.all(jobs).then(function () { busy = false; }, function () { busy = false; });
  }
  setTimeout(tick, 3000); setInterval(tick, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });

  /* ---- notifications even when the site is closed: the alerts are also checked on Omid's server, which wakes this
     browser through its own free push service. On here, the page stops checking by itself (the server does it, so an
     alert never fires twice), keeps the server's copy in step whenever the alerts change, and takes in what fired while
     the site was closed. If the server cannot be reached for half a day, the page goes back to checking by itself. */
  var PK = 'ek_push', SW = navigator.serviceWorker, applying = null;
  var canPush = !!(SW && window.PushManager && window.Notification && window.MessageChannel && location.protocol === 'https:');
  function pst() { try { var o = JSON.parse(localStorage.getItem(PK) || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function psv(o) { try { if (o) localStorage.setItem(PK, JSON.stringify(o)); else localStorage.removeItem(PK); } catch (e) { } }
  function pushLive() { var s = pst(); return !!(s.on && canPush && Notification.permission === 'granted' && Date.now() - (+s.ok || 0) < 432e5); }
  function plang() { var l = (document.documentElement.lang || 'fa').toLowerCase(); return l === 'ckb' || l === 'fa' ? l : 'en'; }
  function hsh(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return String(h); }
  function swMsg(m) {
    return SW.ready.then(function (reg) {
      return new Promise(function (ok, no) {
        var ch = new MessageChannel(), tm = setTimeout(function () { no(new Error('timeout')); }, 30000);
        ch.port1.onmessage = function (ev) { clearTimeout(tm); var d = ev.data || {}; if (d.ok) ok(d); else no(new Error(d.error || 'failed')); };
        (reg.active || SW.controller).postMessage(m, [ch.port2]);
      });
    });
  }
  /* what fired on the server: switch the alert as the server did, add it to the history, and say it if the page is in view */
  function applyFired(evs, loud) {
    var s = pst(), la = +s.la || 0, L = rd(K), lg = rd(KL), news = [], any = false;
    (evs || []).forEach(function (v) {
      if (!v || v.hello || !(+v.t > la) || typeof v.aid !== 'string') return;
      var here = false;                                      /* this browser rang it already, a moment before the server's word came */
      for (var i = 0; i < L.length; i++) {
        var a = L[i]; if (!a || a.id !== v.aid) continue; if (+a.last && Math.abs(+a.last - +v.t) < 120000) here = true;
        if (!(+a.last >= +v.t)) { var st = v.set || {}; ['on', 'last', 'n', 'px', 'base', 'wb', 'bar'].forEach(function (k) { if (st[k] !== undefined && st[k] !== null) a[k] = st[k]; }); }
      }
      any = true; if (+v.t > (+s.la || 0)) s.la = +v.t; if (here) return;
      lg.unshift({ t: +v.t, id: v.aid, sym: String(v.sym || ''), msg: String(v.body || '').slice(0, 240) }); news.push(v);
    });
    if (!any) return;
    lg.sort(function (x, y) { return y.t - x.t; });
    wr(K, L); wr(KL, lg.slice(0, 100)); s.h = hsh(JSON.stringify(rd(K))); psv(s);
    if (loud && news.length && !document.hidden) { toast(news[0].body); beep(); }
    try { window.dispatchEvent(new Event('ek-alerts')); } catch (e) { }
  }
  function catchUp() {
    var s = pst(); if (!s.on || !canPush) return Promise.resolve();
    return applying || (applying = swMsg({ t: 'push-fired', after: +s.la || 0 }).then(function (r) { applyFired(r.log, false); }, function () { }).then(function () { applying = null; }));
  }
  function sync(force) {
    var s = pst(); if (!s.on || !canPush || Notification.permission !== 'granted') return Promise.resolve();
    return catchUp().then(function () {
      var A = rd(K), h = hsh(JSON.stringify(A)); s = pst();
      if (!force && h === s.h && Date.now() - (+s.ok || 0) < 216e5) return;
      return swMsg({ t: 'push-sync', lang: plang(), alerts: A }).then(function () { s = pst(); s.h = h; s.ok = Date.now(); psv(s); });
    }).catch(function () { });
  }
  window.ekPush = {
    ok: canPush, state: function () { var s = pst(); return { on: !!s.on, live: pushLive(), denied: canPush && Notification.permission === 'denied' }; },
    on: function () {
      if (!canPush) return Promise.reject(new Error('unsupported'));
      /* a permission box left unanswered (or hidden by the browser's quiet mode) must not hold the switch forever */
      var ask = Notification.permission === 'granted' ? 'granted' : new Promise(function (ok, no) { var tm = setTimeout(function () { no(new Error('noanswer')); }, 45000); Promise.resolve(Notification.requestPermission()).then(function (p) { clearTimeout(tm); ok(p); }, function (x) { clearTimeout(tm); no(x); }); });
      return Promise.resolve(ask).then(function (p) {
        if (p !== 'granted') throw new Error('denied');
        var A = rd(K); return swMsg({ t: 'push-on', lang: plang(), alerts: A }).then(function () { psv({ on: 1, ok: Date.now(), h: hsh(JSON.stringify(A)), la: Date.now() }); });
      });
    },
    off: function () { psv(null); return canPush ? swMsg({ t: 'push-off' }).catch(function () { }) : Promise.resolve(); }
  };
  if (canPush) {
    SW.addEventListener('message', function (e) { if (e.data && e.data.t === 'push-fired' && pst().on) applyFired(e.data.evs, true); });
    window.addEventListener('ek-alerts', function () { setTimeout(function () { sync(false); }, 400); });
    window.addEventListener('storage', function (e) { if (e.key === K) sync(false); });
    window.addEventListener('ek-online', function () { sync(false); });
    setTimeout(function () { sync(false); }, 2500);
    setInterval(function () { if (!document.hidden) sync(false); }, 60000);   /* picks up changes made by /market itself */
  }
})();
