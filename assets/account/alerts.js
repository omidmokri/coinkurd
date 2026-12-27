/* entekhab.net — the chart's alerts in the visitor's account: which alerts go to «فضای من» and to e-mail, what fired, and the
   confirmed address. Author: Omid Dabbaghchi Mokri.
   Used by /market/ (assets/pro/alert.js, alertui.js) and by /me/ (me/inbox.js). Does nothing, and asks the network for nothing, until
   the visitor is signed in and an alert is ticked for one of the two places, or one of the two pages asks for the list.
     a.ib = 1   this alert goes to the inbox in «فضای من»        a.em = 1   this alert goes to the confirmed e-mail
   The page says what an alert reads like (ekAlerts.words, given by the page that knows the condition's words). */
(function () {
  'use strict';
  var A = self.EK_ACCT || {}, API = A.api; if (!API || !A.alerts || self.ekAlerts) return;
  var KA = 'ek_pro_alerts', KS = 'ek_alsent_cache', KQ = 'ek_alout_cache', INFO = null, INFOT = 0, IP = null, L = [], busy = null, again = false, tm = 0;
  function rd(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function signed() { var s = rd('ek_sync', null); return !!(s && s.on); }
  function me() { var s = rd('ek_sync', null); return s && s.on ? String(s.acct || '1') : ''; }
  function tell(w) { L.slice().forEach(function (f) { try { f(w); } catch (e) { } }); }
  function call(m, p, b, keep) {
    return fetch(API + '/v1/alerts' + p, { method: m, credentials: 'include', cache: 'no-store', keepalive: !!keep, headers: b ? { 'content-type': 'application/json' } : undefined, body: b ? JSON.stringify(b) : undefined }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (r.ok) return j; var e = new Error(j.error || 'failed'); e.code = r.status === 401 ? 'signed_out' : j.error || 'failed'; throw e; });
    });
  }
  function lang() { var l = (document.documentElement.lang || 'fa').toLowerCase(); return l === 'ku' || l === 'krd' || l.indexOf('ckb') === 0 ? 'ckb' : l === 'fa' ? 'fa' : 'en'; }
  function dest(a) { return (a.ib ? 1 : 0) | (a.em ? 2 : 0); }
  function info(fresh) {
    if (!signed()) return Promise.reject(Object.assign(new Error('signed_out'), { code: 'signed_out' }));
    if (!fresh && INFO && Date.now() - INFOT < 60000) return Promise.resolve(INFO); if (IP) return IP;
    return (IP = call('GET', '').then(function (j) { IP = null; INFO = j; INFOT = Date.now(); if (j.server) j.server.off = j.server.now - INFOT; tell('info'); return j; }, function (e) { IP = null; throw e; }));
  }
  /* can the server check this one while the site is closed? → seconds it may take, or 0. What it can read is measured by itself every hour */
  function reach(a) {
    var s = INFO && INFO.server, P = self.PRO, I = P && P.inst ? P.inst(a.sym) : { kind: 'usdt' }, k = I && I.kind, lag = s && s.kinds && s.kinds[k]; if (!s || !(lag > 0) || s.now - s.seen > 9e5) return 0;
    var no = (INFO.rules || []).some(function (x) { return x[0] === a.id && x[2]; }); if (no) return 0;
    if (a.k === 'our' || (a.k === 'draw' && /^(fx2|ir)$/.test(k))) return 0;
    if (a.k === 'ind') { var x = a.ind || {}; if (x.id === 'pubc') return 0; if (x.id === 'gen') { var D = P && P.ind && P.ind.DEF[x.def]; if (!D || D.pub || D.ours || D.user || D.upine) return 0; } }
    return lag;
  }
  /* what identifies this version of an alert: a change by the visitor (from moves), a tick, another language of its words */
  function keyOf(a) { return [a.from || a.at, dest(a), a.exp || 0, a.nm || '', a.msg || '', lang()].join('|'); }
  function sent() { var s = rd(KS, null); return s && s.u === me() && s.m ? s : { u: me(), m: {} }; }
  function sync() {
    if (!signed()) return Promise.resolve(); if (busy) { again = true; return busy; }
    busy = flush().then(function () {
      var S = sent(), AL = rd(KA, []), put = [], del = [], keys = {}, W = self.ekAlerts.words; if (!Array.isArray(AL)) return;
      var here = {}; AL.forEach(function (a) { if (a && a.id) here[a.id] = a; });
      AL.forEach(function (a) {
        if (!a || !a.on || !dest(a) || !a.id || put.length >= 40 || !W) return; if (a.k !== 'draw' && S.m[a.id] === keyOf(a)) return;
        var w = W(a), k = keyOf(a) + (w && w.a && w.a.d ? '|' + JSON.stringify(w.a.d) : ''); if (!w) { if (w === null && S.m[a.id]) del.push(a.id); return; }      /* null: its line was deleted */
        if (S.m[a.id] === k) return; put.push({ a: w.a || a, d: dest(a), ct: w.ct, sn: w.sn, nm: a.nm, msg: a.msg }); keys[a.id] = k;
      });
      Object.keys(S.m).forEach(function (id) { var a = here[id]; if (!a || !a.on || !dest(a)) del.push(id); });
      if (!put.length && !del.length) return;
      return call('POST', '/rules', { put: put, del: del }).then(function (j) {
        S = sent(); del.forEach(function (id) { delete S.m[id]; }); var rang = [], no = [];
        Object.keys(j.res || {}).forEach(function (id) { var r = j.res[id]; if (r === 'ok' || r === 'same') S.m[id] = keys[id]; else if (r === 'done') rang.push(id); else { S.m[id] = keys[id]; no.push([id, r]); } });
        wr(KS, S); INFOT = 0; if (rang.length) settle(rang); if (no.length) tell({ refused: no });
      });
    }).catch(function (e) { if (e && e.code === 'signed_out') { INFO = null; tell('info'); } }).then(function () { busy = null; if (again) { again = false; sync(); } });
    return busy;
  }
  /* alerts set to ring once that the server rang while this browser was away: switched off here too, and written in the page's log */
  function settle(ids) {
    return call('GET', '/inbox').then(function (j) { return j.list || []; }, function () { return []; }).then(function (ev) {
      var AL = rd(KA, []), LG = rd('ek_pro_alert_log', []), any = false; if (!Array.isArray(AL)) return; if (!Array.isArray(LG)) LG = [];
      AL.forEach(function (a) {
        if (!a || !a.on || ids.indexOf(a.id) < 0) return; var e = ev.filter(function (x) { return x.aid === a.id && !x.late; })[0]; a.on = false; a.last = e ? e.t : Date.now(); a.n = (a.n || 0) + 1; delete a.ms; any = true;
        if (e) { LG.unshift({ t: e.t, id: a.id, sym: a.sym, nm: a.nm, p: e.p, msg: (e.sn || a.sym) + ' ' + (e.ct || '') }); }
      });
      if (!any) return; LG.sort(function (x, y) { return y.t - x.t; }); wr(KA, AL); wr('ek_pro_alert_log', LG.slice(0, 200)); try { dispatchEvent(new Event('ek-alerts')); } catch (e) { }
    });
  }
  /* the page rang an alert: told at once, or kept and told when the network is back (within a day). An alert that rings before the
     server has heard of it (true the moment it was made, or just changed) carries its own condition along, which is told first */
  function report(a, e) {
    if (!signed() || !dest(a)) return; var S = sent(), q = rd(KQ, []); if (!Array.isArray(q)) q = [];
    var x = { u: me(), aid: a.id, g: a.from || a.at, s: e.s, t: e.t, p: e.p }, W = self.ekAlerts.words, w = W && String(S.m[a.id] || '').indexOf(keyOf(a)) !== 0 ? W(a) : null;
    if (w) x.put = { a: w.a || a, d: dest(a), ct: w.ct, sn: w.sn, nm: a.nm, msg: a.msg };
    q.push(x); wr(KQ, q.slice(-60)); if (S.m[a.id] || !a.on) sync(); else soon(50);
  }
  function flush() {
    var u = me(), q = rd(KQ, []); if (!Array.isArray(q)) q = []; var mine = q.filter(function (x) { return x && x.u === u && Date.now() - x.t < 864e5; }); if (!mine.length) { if (q.length) wr(KQ, null); return Promise.resolve(); }
    var b = mine.slice(0, 20), put = {}; b.forEach(function (x) { if (x.put) put[x.aid] = x.put; }); put = Object.keys(put).map(function (k) { return put[k]; });
    return (put.length ? call('POST', '/rules', { put: put, del: [] }) : Promise.resolve()).then(function () { return call('POST', '/report', { ev: b.map(function (x) { return { aid: x.aid, g: x.g, s: x.s, t: x.t, p: x.p }; }) }, true); }).then(function () {
      var n = rd(KQ, []); wr(KQ, (Array.isArray(n) ? n : []).filter(function (x) { return !b.some(function (y) { return y.aid === x.aid && y.s === x.s && y.g === x.g; }); })); tell('fired'); if (mine.length > 20) return flush();
    });
  }
  function soon(ms) { clearTimeout(tm); tm = setTimeout(sync, ms == null ? 900 : ms); }
  function wanted() { var AL = rd(KA, []), S = rd(KS, null); return (Array.isArray(AL) && AL.some(function (a) { return a && a.on && dest(a); })) || !!(S && S.m && Object.keys(S.m).length) || (rd(KQ, []) || []).length > 0; }
  /* now and then, while the page is looked at: what was rung elsewhere, what is still to be told */
  function check() {
    if (document.hidden || !signed() || !wanted()) return;
    info(true).then(function (j) { var S = sent(), have = {}; (j.rules || []).forEach(function (x) { have[x[0]] = 1; }); var ch = false; Object.keys(S.m).forEach(function (id) { if (!have[id]) { delete S.m[id]; ch = true; } }); if (ch) wr(KS, S); return sync(); }).catch(function () { });
  }
  self.ekAlerts = {
    words: null, signed: signed, info: info, now: function () { return INFO; }, reach: reach, dest: dest, sync: soon, syncNow: sync, report: report, lang: lang,
    on: function (f) { L.push(f); return function () { L = L.filter(function (x) { return x !== f; }); }; },
    inbox: function () { return call('GET', '/inbox').then(function (j) { return j.list || []; }); },
    mark: function (b) { return call('POST', '/inbox', b).then(function (j) { INFOT = 0; return j; }); },
    mailStart: function (to) { var z = 'UTC'; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { } return call('POST', '/mail/start', { email: to, lang: lang(), tz: z }); },
    mailConfirm: function (f, c) { return call('POST', '/mail/confirm', { flow: f, code: c }).then(function (j) { return info(true).then(function () { return j; }, function () { return j; }); }); },
    mailOff: function () { return call('POST', '/mail/off', {}).then(function () { return info(true).catch(function () { }); }); },
    stop: function (t) { return call('POST', '/stop', { t: t }); }
  };
  addEventListener('ek-alerts', function () { if (signed() && wanted()) soon(); });
  addEventListener('online', function () { if (signed() && wanted()) soon(1500); });
  addEventListener('ek:signedout', function () { INFO = null; wr(KS, null); wr(KQ, null); tell('info'); });
  document.addEventListener('visibilitychange', check); setTimeout(check, 5000); setInterval(check, 180000);
})();
