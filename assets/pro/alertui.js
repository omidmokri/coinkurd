/* Author: Omid Dabbaghchi Mokri. entekhab.net/market — alerts, what is seen of them: the dialog that makes and edits an alert
   (Settings · Message · Notifications, as on TradingView), the side panel with the list and the log, and the lines on the chart that
   can be dragged. Loaded by alert.js, the engine, the first time one of these is needed; P._al is what the two share. */
(function () {
  'use strict';
  var P = window.PRO, A = P && P.app, E = P && P._al; if (!A || !E || E.dialog) return;
  var T = A.T, esc = A.esc, h = A.h, $ = A.$, $$ = A.$$, ic = A.ic, S = P.store, d = document;
  var numIn = E.numIn, dec = E.dec, prec = E.prec, fmtP = E.fmtP, boxP = E.boxP, lri = E.lri, fsi = E.fsi, px = E.px, name = E.name, kind = E.kind, minSec = E.minSec, PCT = E.PCT, STATE = E.STATE, MODES = E.MODES, MODE_T = E.MODE_T, LINES = E.LINES, HOLD = E.HOLD, SND = E.SND, SDUR = E.SDUR, byId = E.byId, fresh = E.fresh, toggle = E.toggle, edit = E.edit, copyOf = E.copyOf, delOne = E.delOne, targets = E.targets, secOf = E.secOf, levelsAt = E.levelsAt, drawingOf = E.drawingOf, hitOf = E.hitOf, gv = E.gv, condText = E.condText, modeText = E.modeText, saying = E.saying, expand = E.expand, livePx = E.livePx, indSeries = E.indSeries, ourSig = E.ourSig, lined = E.lined, botOK = E.botOK, sendToBot = E.sendToBot, tone = E.tone, perm = E.perm, redraw = E.redraw;

  /* ================================================================ the dialog that makes and edits an alert */
  var OPG = [['al_gx', ['cross', 'up', 'down', 'gt', 'lt']], ['al_gc', ['in', 'ex', 'ins', 'outs']], ['al_gp', ['pup', 'pdn', 'pmv']], ['al_gm', ['mup', 'mdn', 'mupp', 'mdnp']]];
  var RANGE = { in: 1, ex: 1, ins: 1, outs: 1 }, MOVE = { mup: 1, mdn: 1, mupp: 1, mdnp: 1 };
  var QOPS = { rsi: ['up', 'down', 'gt', 'lt'], bb: ['gt', 'lt'], vol: ['gt'] }, LEN = { rsi: 14, bb: 20, ma: 50, xma: 9, st: 10, stoch: 14, vol: 20 }, LV = { rsi: 70, stoch: 80, vol: 2 };
  function opLabel(o) { return T((RANGE[o] || MOVE[o] ? 'al_o_' : 'c_') + o); }
  function field(key, inner, cls) { return '<div class="al-f' + (cls ? ' ' + cls : '') + '"><span class="al-fl">' + esc(T(key)) + '</span><div class="al-fc">' + inner + '</div></div>'; }
  function sel(n) { return '<select class="pm-in" name="' + n + '"></select>'; }
  function num(n, ph) { return '<input class="pm-in al-num" name="' + n + '" type="text" dir="ltr" inputmode="decimal" autocomplete="off"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>'; }
  function opt(s, v, label) { var o = new Option(label, v); s.appendChild(o); return o; }
  function group(s, label) { var g = d.createElement('optgroup'); g.label = label; s.appendChild(g); return g; }
  function plotN(x, k) { return A.plotName ? A.plotName(x, k) : k; }

  /* ---- the parts every alert has, whichever dialog makes it (this one and the smart builder): how often, until when,
     its name and message, and how it tells you. Each part is { el, read(a) → an error key or nothing } */
  var DEFK = 'ek_pro_al_def';
  function trigPart(o, a0) {
    var el = h('<div>' + field('trigger', sel('mode') + '<small class="al-h"></small>') + '</div>'), M = $('select', el), hint = $('small', el);
    function modes(list, note) { var v = M.value || (a0 && a0.mode) || 'once'; M.innerHTML = ''; list.forEach(function (m) { opt(M, m, T(MODE_T[m])); }); M.value = list.indexOf(v) >= 0 ? v : v === 'bar' || v === 'every' ? 'close' : list[0]; el._note = note; say(); }
    function say() { hint.textContent = T('al_m_' + M.value) + (el._note ? ' ' + T(el._note) : ''); }
    M.addEventListener('change', function () { say(); if (o.on) o.on(); }); modes(MODES);
    return { el: el, modes: modes, value: function () { return M.value; }, read: function (a) { a.mode = MODES.indexOf(M.value) >= 0 ? M.value : 'once'; } };
  }
  function toLocal(ms) { var z = new Date(ms + A.tzOffset(ms / 1000) * 1000); return z.toISOString().slice(0, 16); }
  function fromLocal(v) { var m = Date.parse(v + ':00Z'); return isFinite(m) ? m - A.tzOffset(m / 1000) * 1000 : NaN; }        /* the box shows the chart's own time zone */
  function expPart(o, a0) {
    var el = h('<div>' + field('al_exp', sel('exp') + '<input class="pm-in" type="datetime-local" name="expd" dir="ltr" hidden><small class="al-h"></small>') + '</div>'), E = $('select', el), D = $('input', el), hint = $('small', el);
    [['0', 0], ['h', 3600e3], ['d', 86400e3], ['w', 7 * 86400e3], ['m', 30 * 86400e3]].forEach(function (x) { opt(E, String(x[1]), T('exp_' + x[0])); }); opt(E, 'date', T('al_expD'));
    D.value = toLocal(a0 && a0.exp > Date.now() ? a0.exp : Date.now() + 7 * 86400e3); if (a0 && a0.exp > Date.now()) E.value = 'date';
    function ms() { return E.value === 'date' ? fromLocal(D.value) : +E.value > 0 ? Date.now() + +E.value : 0; }
    function say() { D.hidden = E.value !== 'date'; var t = ms(); hint.textContent = !t ? (t === 0 ? T('al_expNo') : '') : T('expUntil', { t: A.fmtD(Math.floor(t / 1000)) }) + ' · ' + A.tzLabel(); }
    E.addEventListener('change', say); D.addEventListener('input', say); say();
    return { el: el, read: function (a) { var t = ms(); if (t === 0) { delete a.exp; return; } if (!(t > Date.now())) return 'al_ePast'; a.exp = t; } };
  }
  function msgPart(o, a0) {
    var el = h('<div>' + field('al_name', '<input class="pm-in" name="nm" maxlength="60" autocomplete="off">') + field('al_msg', '<textarea class="pm-in" name="msg" rows="3" maxlength="300"></textarea><div class="al-ph"></div><small class="al-h"></small>') + '<div class="al-prev"><small></small><p></p></div></div>');
    var N = $('[name=nm]', el), M = $('textarea', el), ph = $('.al-ph', el), pre = $('.al-prev p', el); $('.al-prev small', el).textContent = T('al_msgPrev'); $('.al-h', el).textContent = T('al_msgHow');
    N.placeholder = T('al_nameP'); M.placeholder = T('al_msgP'); if (a0) { N.value = a0.nm || ''; M.value = a0.tx || a0.msg || ''; }
    HOLD.forEach(function (k) {
      var b = h('<button type="button" class="pm-chip" dir="ltr"></button>'); b.textContent = '{{' + k + '}}'; b.title = T('al_p_' + k);
      b.onclick = function () { var s = M.selectionStart == null ? M.value.length : M.selectionStart, e = M.selectionEnd == null ? s : M.selectionEnd; M.value = M.value.slice(0, s) + b.textContent + M.value.slice(e); M.focus(); M.selectionStart = M.selectionEnd = s + b.textContent.length; say(); }; ph.appendChild(b);
    });
    function say() { var a = o.draft && o.draft(); if (!a) { pre.textContent = '—'; return; } read(a); var p = o.live ? o.live() : null, auto = saying(a) + (p != null ? ' — ' + T('nowAt') + ' ' + px(a.sym, p) : ''); pre.textContent = a.tx ? expand(a.tx, a, { p: p }) : auto + (a.msg ? ' · ' + a.msg : ''); }
    function read(a) {
      var nm = N.value.trim().slice(0, 60), tx = M.value.trim().slice(0, 300); if (nm) a.nm = nm; else delete a.nm;
      if (/\{\{\s*[a-z_]+\s*\}\}/.test(tx)) { a.tx = tx; a.msg = tx.replace(/\{\{[^}]*\}\}/g, '').replace(/\s+/g, ' ').trim().slice(0, 80); } else { delete a.tx; a.msg = tx.slice(0, 200); }
    }
    [N, M].forEach(function (i) { i.addEventListener('input', say); i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') A.closeModal(); }); });
    return { el: el, say: say, read: read };
  }
  function ntfPart(o, a0) {
    var D = S.get(DEFK, null) || {}, z = a0 || D, el = h('<div class="al-ns"></div>');
    function row(n, on, title, desc) { var r = h('<div class="al-n"><label><input type="checkbox" name="' + n + '"><span><b></b><small></small></span></label><div class="al-nx"></div></div>'); $('input', r).checked = on; $('b', r).textContent = T(title); $('small', r).textContent = desc ? T(desc) : ''; el.appendChild(r); return r; }
    row('ts', z.ts !== false, 'al_nPage', 'al_nPageD');
    var br = row('nt', z.nt !== false, 'notif', '');
    function state() {
      var p = perm(), x = $('.al-nx', br); x.innerHTML = ''; $('small', br).textContent = T('al_np_' + (p === 'na' ? 'na' : p)); br.classList.toggle('bad', p === 'denied' || p === 'na'); $('input', br).disabled = p === 'na';
      if (p === 'default') { var b = h('<button type="button" class="pm-btn sm"></button>'); b.textContent = T('al_allow'); b.onclick = function () { Promise.resolve(Notification.requestPermission()).then(function () { state(); paintViews(true); }, state); }; x.appendChild(b); }
    }
    state();
    var sn = row('snd', z.snd !== false, 'al_nSnd', 'al_nSndD'), sx = $('.al-nx', sn), k = h(sel('sk')), dur = h(sel('sd')), pl = h('<button type="button" class="pm-btn sm">' + ic('play') + '</button>');
    SND.forEach(function (s) { opt(k, s, T('al_s_' + s)); }); k.value = SND.indexOf(z.snd) >= 0 ? z.snd : 'ring'; SDUR.forEach(function (s) { opt(dur, String(s), s ? T('al_sFor', { n: s }) : T('al_sOnce')); }); dur.value = SDUR.indexOf(+z.sd) >= 0 ? String(z.sd) : '0';
    pl.title = pl.ariaLabel = T('al_listen'); pl.onclick = function () { tone(k.value); }; k.addEventListener('change', function () { tone(k.value); }); sx.appendChild(k); sx.appendChild(dur); sx.appendChild(pl);
    if (!A.st().sound) { var off = h('<div class="al-warn"><span></span><button type="button" class="pm-btn sm"></button></div>'); $('span', off).textContent = T('al_sndOff'); $('button', off).textContent = T('al_sndOn'); $('button', off).onclick = function () { A.st().sound = 1; A.save(); off.remove(); }; sn.appendChild(off); }
    /* the visitor's own places: the inbox in «فضای من» and the confirmed e-mail (assets/account/alerts.js). Off until ticked */
    var X = window.ekAlerts, bx = null, em = null, want = { ib: z.ib === 1, em: z.em === 1 }, FL = null;
    if (X) {
      bx = row('ib', false, 'al_nBox', ''); em = row('em', false, 'al_nMail', ''); if (!(window.EK_ACCT && EK_ACCT.mail)) { em.style.display = 'none'; want.em = false; }
      ['ib', 'em'].forEach(function (n) { $('[name=' + n + ']', el).addEventListener('change', function () { want[n] = this.checked; if (o.on) o.on(); places(); }); });
      var priv = h('<p class="al-where al-np"></p>'); el.appendChild(priv); priv.textContent = T('al_nPriv'); places(); if (X.signed()) X.info().then(places, places);
      var un = X.on(function (w) { if (!el.isConnected) { if (el._was) un(); return; } if (w === 'info') places(); }); setTimeout(function () { el._was = 1; }, 3000);
    }
    function link(host, key, fn) { var b = h('<button type="button" class="pm-btn sm"></button>'); b.textContent = T(key); b.onclick = fn; host.appendChild(b); return b; }
    function places() {
      var on = X.signed(), I = on && X.now(), bi = $('input', bx), ei = $('input', em), nb = $('.al-nx', bx), a = o.draft && o.draft(), lag = a && I ? X.reach(a) : 0; nb.innerHTML = '';
      bi.disabled = !on; bi.checked = on && want.ib; $('small', bx).textContent = T(on ? 'al_nBoxD' : 'al_nSign');
      if (!on) link(nb, 'al_nIn', function () { window.open('/me/', '_blank', 'noopener'); });
      var can = !!(I && I.mail && I.mail.can), to = I && I.mail && I.mail.to; ei.disabled = !on || !to; ei.checked = on && !!to && want.em;
      $('small', em).textContent = !on ? T('al_nSign') : !I ? '…' : !can ? T('al_nMailNo') : to ? T('al_nMailTo', { m: lri(to) }) : T('al_nMailD');
      var me = $('.al-nx', em); if (!(on && can && !to)) { me.innerHTML = ''; FL = null; } else if (!me.firstChild) mailForm(me);
      priv.textContent = (on && (want.ib || want.em) && a ? (lag > 5400 ? T('al_shut') : lag ? T('al_nSrv', { n: A.loc(Math.max(2, Math.ceil(lag / 60) + 1)) }) : T(I && I.server && I.server.now - I.server.seen > 9e5 ? 'al_nSrvOff' : 'al_nSrvNo')) + ' ' : '') + T('al_nPriv');
    }
    function mailForm(host) {
      host.innerHTML = ''; var i = h('<input class="pm-in" type="email" dir="ltr" autocomplete="email" inputmode="email" maxlength="254">'), b, e = h('<small class="al-me" role="status"></small>'), dead = false; i.placeholder = i.ariaLabel = T('al_nMailP');
      function say(k, v) { e.textContent = k ? T(k, v) : ''; }
      function fail(x) { b.disabled = false; var c = x && x.code; say(c === 'bad_email' ? 'al_eMail' : c === 'bad_code' ? 'al_eCode' : c === 'expired' ? 'al_eCodeOld' : c === 'slow_down' ? 'al_eSlow' : 'al_eNet'); if (c === 'expired' || (c === 'slow_down' && FL)) { FL = null; mailForm(host); $('small', host).textContent = T(c === 'expired' ? 'al_eCodeOld' : 'al_eSlow'); } }
      function go() {
        if (b.disabled) return; b.disabled = true; say('');
        if (!FL) X.mailStart(i.value).then(function (r) { FL = r.flow; b.disabled = false; b.textContent = T('al_nCodeOk'); i.value = ''; i.type = 'text'; i.inputMode = 'numeric'; i.autocomplete = 'one-time-code'; i.maxLength = 12; i.placeholder = i.ariaLabel = T('al_nCodeP'); say('al_nCodeTo', { m: lri(r.to) }); i.focus(); }, fail);
        else { var c = numIn(i.value); X.mailConfirm(FL, c >= 0 ? ('00000' + c).slice(-6) : '').then(function () { FL = null; want.em = true; host.innerHTML = ''; places(); }, fail); }
      }
      host.appendChild(i); b = link(host, 'al_nCode', go); host.appendChild(e); i.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); go(); } if (ev.key === 'Escape') A.closeModal(); });
    }
    var tg = null; if (o.bot) { tg = row('tg', false, 'al_nTg', 'al_nTgD'); }
    return { el: el, tg: function (ok) { if (tg) tg.classList.toggle('no', !ok); if (tg) { $('input', tg).disabled = !ok; $('small', tg).textContent = T(ok ? 'al_nTgD' : 'al_nTgNo'); } }, wantsTg: function () { return !!tg && !$('input', tg).disabled && $('input', tg).checked; },
      read: function (a) {
        var c = function (n) { return $('[name=' + n + ']', el).checked; }; ['ts', 'nt', 'snd', 'sd', 'ib', 'em'].forEach(function (q) { delete a[q]; });
        if (!c('ts')) a.ts = false; if (!c('nt')) a.nt = false; if (!c('snd')) a.snd = false; else if (k.value !== 'ring') a.snd = k.value; if (+dur.value) a.sd = +dur.value;
        if (X && X.signed()) { if (want.ib) a.ib = 1; if (want.em && (!X.now() || X.now().mail.to)) a.em = 1; }
      }, places: function () { if (X) places(); }, keep: function (a) { S.set(DEFK, { ts: a.ts, nt: a.nt, snd: a.snd, sd: a.sd, ib: a.ib, em: a.em }); if (a.nt !== false && perm() === 'default') try { Promise.resolve(Notification.requestPermission()).then(function () { paintViews(true); }); } catch (e) { } } };
  }
  /* where this alert is looked at, in one plain sentence */
  function whereKey(a) {
    if (window.ekAlerts && (a.ib || a.em) && ekAlerts.signed() && ekAlerts.now()) return ekAlerts.reach(a) ? 'al_wAcct' : 'al_wAcctNo';
    var known = (a.k === 'price' || (a.k === 'ind' && /^(rsi|ma|xma)$/.test(a.ind && a.ind.id))) && /^[A-Z0-9]{1,12}$/.test(a.sym);
    if (known && window.ekPush && ekPush.state && ekPush.state().live) return 'al_wPush'; return known ? 'al_wSite' : 'al_wMarket';
  }
  /* a market that is closed now: currencies and the ounce at the weekend (Friday to Sunday 22:00 UTC), Iran's market when its price has stood for hours */
  function shut(sym) {
    var k = kind(sym), t = P.tickers.d[sym], z = new Date(), w = z.getUTCDay(), hr = z.getUTCHours();
    return k === 'fx2' ? w === 6 || (w === 5 && hr >= 22) || (w === 0 && hr < 22) : k === 'ir' ? !!(t && t.t && Date.now() - t.t > 4 * 36e5) : false;
  }
  function freshText(sym) {                                 /* the source of the price and how fresh it is */
    var I = P.inst(sym) || {}, k = I.kind, t = P.tickers.d[sym], age = t && P.pxAge ? P.pxAge(t) : '', from = P.pxFrom && P.pxFrom(t) || { usdt: 'Binance', xq: 'Binance', perp: 'Binance Futures', irt: 'Binance × tgju', fiat: 'Binance', ir: 'tgju', fut: 'Bybit', bs: 'Bitstamp', ratio: 'Entekhab', fx2: I.metal ? 'Swissquote' : 'Dukascopy' }[k] || (I.src === 'site' ? 'Entekhab' : I.src) || '';
    var how = k === 'usdt' || k === 'xq' || k === 'irt' || k === 'fiat' || k === 'ratio' ? (P.saver ? 'al_fMin' : 'al_fLive') : k === 'perp' || k === 'fut' ? 'al_f10' : k === 'fx2' ? (I.metal ? 'al_f20' : 'al_fHour') : k === 'ir' || k === 'bs' ? 'al_f30' : 'al_fDay';
    return T('al_src', { s: fsi(String(from)) }) + ' · ' + (age ? T('al_old', { t: age }) : T(how));
  }
  function whole(title, f, o) {                             /* tabs on top, the buttons always in sight at the bottom */
    var m = A.modal(title, f, Object.assign({ wide: 1, nofocus: true }, o)); if (!m) return m;
    m.classList.add('pm-mside', 'al-m'); if (A.floatBox) A.floatBox(m); return m;
  }
  function tabs(f, list) {
    var bar = $('.al-tabs', f); function go(k) { $$('button', bar).forEach(function (b) { var on = b.getAttribute('data-k') === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); $$('.al-tab', f).forEach(function (p) { p.hidden = p.getAttribute('data-p') !== k; }); $('.al-body', f).scrollTop = 0; if (f._tab) f._tab(k); }
    list.forEach(function (x) { var b = h('<button type="button" role="tab" data-k="' + x[0] + '"></button>'); b.textContent = T(x[1]); b.onclick = function () { go(x[0]); }; bar.appendChild(b); }); go(list[0][0]); return go;
  }
  var SHELL = '<form class="al-d" novalidate><div class="al-tabs pm-seg" role="tablist"></div><div class="al-body"><div class="al-tab" data-p="set"></div><div class="al-tab" data-p="msg"></div><div class="al-tab" data-p="ntf"></div></div><p class="al-err" role="alert" hidden></p><div class="al-foot"><button class="pm-btn" type="button" data-x></button><button class="pm-btn pri" type="submit"></button></div></form>';
  var TABS = [['set', 'al_tSet'], ['msg', 'al_tMsg'], ['ntf', 'al_tNtf']];

  E.dialog = function (cell, preset) {
    preset = preset || {}; if (preset.edit && !byId(preset.edit.id)) preset.edit = null;
    var E0 = preset.edit || null, sym = E0 ? E0.sym : cell.cfg.sym, here = cell.cfg.sym === sym, bars = here && !cell.replay ? cell.bars : [];
    function live() { var t = livePx(sym); return t ? t.c : bars.length ? bars[bars.length - 1].c : null; }          /* never the price of a replay */
    var f = h(SHELL), G = $('[data-p=set]', f), ERR = $('.al-err', f); f.classList.add('pm-af'); $('[data-x]', f).textContent = T('cancel'); $('[type=submit]', f).textContent = T(E0 ? 'al_save' : 'create'); $('[data-x]', f).onclick = A.closeModal;
    G.innerHTML = '<div class="al-sym"><img alt="" width="24" height="24"><div><b></b><small></small></div><span class="pm-num" dir="ltr"></span></div>' +
      field('cond', sel('src') + sel('gk') + '<span class="al-q"><i></i>' + num('len') + num('len2') + '<select class="pm-in" name="ma"><option value="ema">EMA</option><option value="sma">SMA</option></select></span>' + sel('c')) +
      field('al_val', sel('gt') + '<span class="al-v"><i></i>' + num('v') + '<i></i>' + num('v2') + num('nb') + '<i></i></span>', 'al-vr') +
      '<div class="al-hint pm-tgt"></div>' + (P.smartAlert && !E0 ? '<button type="button" class="pm-link al-more"></button>' : '') + field('tf', sel('tf'), 'al-tf') + '<label class="al-wait"><input type="checkbox" name="wt" checked><span></span></label>';
    $('.al-sym img', f).src = P.logo(sym); $('.al-sym b', f).textContent = P.pair(sym); $('.al-sym small', f).textContent = freshText(sym);
    var SR = $('[name=src]', f), GK = $('[name=gk]', f), C = $('[name=c]', f), GT = $('[name=gt]', f), V = $('[name=v]', f), V2 = $('[name=v2]', f), NB = $('[name=nb]', f), TF = $('[name=tf]', f), LN = $('[name=len]', f), LN2 = $('[name=len2]', f), MA = $('[name=ma]', f), WT = $('[name=wt]', f), VI = $$('.al-v i', f), HT = $('.al-hint', f);
    [[SR, 'al_sSrc'], [GK, 'gPlot'], [C, 'cond'], [GT, 'gTo'], [V, 'value'], [V2, 'al_v2'], [NB, 'al_nb'], [LN, 'length'], [LN2, 'slowLen'], [MA, 'maType']].forEach(function (x) { x[0].title = x[0].ariaLabel = T(x[1]); });
    $('.al-q i', f).textContent = T('length'); $('.al-wait span', f).textContent = T('al_wait'); if (E0 && E0.rt) WT.checked = false;

    /* ---- what the condition can be about */
    var SRC = {}, g1 = group(SR, T('al_sPrice')), last0 = live();
    function add(g, k, label, x) { SRC[k] = x; g.appendChild(new Option(label, k)); }
    add(g1, 'price', T('al_sPx', { s: P.pair(sym, true) }), { t: 'price' });
    var gi = group(SR, T('al_sInd')), gd = group(SR, T('al_sDraw')), gq = group(SR, T('al_sQ'));
    if (here) (cell.cfg.inds || []).forEach(function (x) {
      var D = P.ind.DEF[x.id]; if (!D || x.off) return; var nm = String(A.indName ? A.indName(x) : x.id).slice(0, 60);
      if (D.pub) { var al = P.ind.PUB ? P.ind.PUB.alerts(x.id) : []; if (al.length) add(gi, 'g:' + x.u, nm, { t: 'pub', def: x.id, nm: nm, al: al, ov: x.pn && x.pn.ov }); return; }
      if (D.ours) { add(gi, 'g:' + x.u, nm, { t: 'our', def: x.id, nm: nm }); return; }
      if (D.plots && D.plots.length) add(gi, 'g:' + x.u, nm, { t: 'gen', def: x.id, p: x.p, nm: nm, x: x, plots: D.plots.map(function (p) { return p[0]; }), lv: (D.levels || [])[0] });
    });
    (A.DRAW()[sym] || []).filter(function (q) { return LINES[q.k]; }).slice(-40).reverse().forEach(function (q) {
      var me = preset.draw && preset.draw.id === q.id || E0 && E0.did === q.id, lg = here && cell.cfg.scale && cell.cfg.scale.mode === 1 ? 1 : 0, L = levelsAt({ sym: sym, did: q.id, lg: lg }, Date.now() / 1000); if ((!L || q.hd) && !me) return;
      add(gd, 'd:' + q.id, ((q.s && q.s.nm) || T('t_' + q.k)) + (L ? ' · ' + fmtP(sym, L[0]) + (L[0] !== L[1] ? ' – ' + fmtP(sym, L[1]) : '') : ''), { t: 'draw', d: q, lg: lg });
    });
    ['rsi', 'ma', 'xma', 'macd', 'bb', 'st', 'stoch', 'vol'].forEach(function (x) { add(gq, 'q:' + x, T('ai_' + x), { t: 'q', id: x }); });
    if (E0 && E0.ind) {                                    /* the alert's own indicator, when the open chart does not have it */
      var ex = E0.ind, D0 = P.ind.DEF[ex.def], own = { nm: ex.nm || ex.def, def: ex.def, p: ex.p };
      if (E0.k === 'our') { own.t = 'our'; own.sig = ['buy', 'sell', 'exit', 'any']; own.tf = E0.tf; add(gi, 'e', own.nm, own); }
      else if (ex.id === 'pubc') { own.t = 'pub'; own.ov = ex.ov; own.al = P.ind.PUB ? P.ind.PUB.alerts(ex.def) : []; add(gi, 'e', own.nm, own); }
      else if (ex.id === 'gen') { own.t = 'gen'; own.x = { id: ex.def, p: ex.p || {} }; own.plots = D0 && D0.plots ? D0.plots.map(function (p) { return p[0]; }) : [ex.k]; add(gi, 'e', own.nm, own); }
    }
    [gi, gd].forEach(function (g) { if (!g.children.length) g.remove(); });
    function cur() { return SRC[SR.value] || SRC.price; }

    /* ---- the lines under it follow the choice */
    var trig = trigPart({ on: ui }, E0), exp = expPart({}, E0), ntf = ntfPart({ bot: 1, draft: function () { try { var r = build(); return r.a || null; } catch (e) { return null; } } }, E0), msg = msgPart({ draft: function () { var r = build(); return r.a || null; }, live: live }, E0);
    G.appendChild(trig.el); G.appendChild(exp.el); var wh = h('<p class="al-where"></p>'); G.appendChild(wh); $('[data-p=msg]', f).appendChild(msg.el); $('[data-p=ntf]', f).appendChild(ntf.el);
    var ms0 = Math.max(60, minSec(sym)), tf0 = E0 ? (E0.tf || E0.btf) : cell.cfg.tf;
    A.st().fav.concat(['5m', '15m', '1h', '4h', '1d', '1w', tf0]).filter(function (x, i, L) { var t = P.parseTF(x); return L.indexOf(x) === i && t && !t.tick && t.sec >= ms0; }).sort(function (a, b) { return secOf(a) - secOf(b); }).forEach(function (x) { opt(TF, x, A.tfLabel(x)); });
    TF.value = tf0; if (!TF.value) TF.value = TF.querySelector('[value="1h"]') ? '1h' : TF.options[0].value;
    function ops() {
      var x = cur(), was = C.value; C.innerHTML = '';
      if (x.t === 'draw') (x.d.k === 'channel' ? ['out', 'in', 'cup', 'cdown', 'ins'] : ['cross', 'up', 'down', 'gt', 'lt']).forEach(function (o) { opt(C, o, T(/^(gt|lt|in|ins)$/.test(o) ? 'al_d_' + o : 'dc_' + o)); });
      else if (x.t === 'pub') x.al.forEach(function (t, i) { opt(C, String(i), t); });
      else if (x.t === 'our') { if (x.sig && x.sig.length) x.sig.forEach(function (s) { opt(C, s, T('al_s_' + s)); }); else opt(C, '', x.sig ? '—' : T('loading')); }
      else if (x.t === 'q') (QOPS[x.id] || ['up', 'down']).forEach(function (o) { opt(C, o, T('ac_' + x.id + '_' + o, { v: '…' })); });
      else OPG.slice(0, x.t === 'price' ? 4 : 2).forEach(function (g) { var og = group(C, T(g[0])); g[1].forEach(function (o) { og.appendChild(new Option(opLabel(o), o)); }); });
      if ($$('option', C).some(function (o) { return o.value === was; })) C.value = was;
    }
    /* a strategy of Entekhab's own: which signals it has here, asked of the server that runs it (ours.js); up to 15 seconds */
    function ourLook() {
      var x = cur(); if (x.t !== 'our' || !bars.length || (x.sig && x.tf === TF.value)) return; if (x.tf !== TF.value) { x.tf = TF.value; x.sig = null; x.t0 = Date.now(); ops(); }
      var got = ['buy', 'sell', 'exit', 'any'].map(function (c) { return ourSig({ c: c, sym: sym, tf: x.tf, ind: { def: x.def } }, bars); });
      if (got[0]) { x.sig = ['buy', 'sell', 'exit', 'any'].filter(function (c, i) { return got[i].some(Boolean); }); if (x.sig.length === 2) x.sig.pop(); } else if (Date.now() - x.t0 > 15000) x.sig = []; else return;
      ops(); ui();
    }
    function srcUI(keep) {
      var x = cur(); ops();
      var gen = x.t === 'gen'; if (gen) { GK.innerHTML = ''; x.plots.forEach(function (p) { opt(GK, p, plotN(x.x, p)); }); }
      GK.hidden = !gen || x.plots.length < 2; $('.al-q', f).hidden = x.t !== 'q' || x.id === 'macd'; LN2.hidden = x.id !== 'xma'; MA.hidden = x.id !== 'ma';
      if (!keep) { if (x.t === 'q') { LN.value = LEN[x.id] || 14; LN2.value = 21; V.value = LV[x.id] || ''; } else if (gen) V.value = x.lv != null ? x.lv : 0; else if (x.t === 'price') V.value = boxP(sym, preset.price != null ? +preset.price : live()); V2.value = ''; }
      plotsTo(); ui();
    }
    function plotsTo() { var x = cur(), was = GT.value; GT.innerHTML = ''; if (x.t !== 'gen') return; opt(GT, '', T('al_typed')); x.plots.forEach(function (p) { if (p !== GK.value) opt(GT, p, plotN(x.x, p)); }); GT.value = was; if (GT.selectedIndex < 0) GT.value = ''; }
    /* a default that makes sense for the operator just chosen, unless a value was typed for it already */
    function opValues() {
      var o = C.value, p = live(), x = cur(), v = numIn(V.value); if (x.t !== 'price') { if (RANGE[o] && isNaN(numIn(V2.value))) { V2.value = dec((v || 0) + 20); } return; }
      if (PCT[o] || o === 'mupp' || o === 'mdnp') { if (!(v > 0) || v > 100) V.value = PCT[o] ? 5 : 2; }
      else if (MOVE[o]) { if (p > 0 && !(v > 0 && v < p * 0.5)) V.value = boxP(sym, p * 0.01); }
      else if (p != null) {
        if (!isFinite(v) || (Math.abs(v) <= 100 && Math.abs(p) > 300)) V.value = boxP(sym, p);
        if (RANGE[o]) { v = numIn(V.value); if (!isFinite(numIn(V2.value))) { if (Math.abs(v / p - 1) < 0.002) { V.value = boxP(sym, p * 0.98); V2.value = boxP(sym, p * 1.02); } else { V2.value = boxP(sym, Math.max(v, p * 2 - v)); V.value = boxP(sym, Math.min(v, p * 2 - v)); } } }
      }
      if (MOVE[o] && !(numIn(NB.value) > 0)) NB.value = 3;
    }
    function ui() {
      ourLook(); var x = cur(), o = C.value, val = x.t === 'price' || (x.t === 'gen' && !GT.value) || (x.t === 'q' && !!LV[x.id]), rng = val && RANGE[o] && x.t !== 'q', mv = x.t === 'price' && MOVE[o], pc = PCT[o] || o === 'mupp' || o === 'mdnp';
      GT.hidden = x.t !== 'gen' || x.plots.length < 2 || !!RANGE[o]; if (RANGE[o] && x.t === 'gen') val = rng = true;
      $('.al-vr', f).hidden = !(val || (x.t === 'gen' && !GT.hidden)); $('.al-v', f).hidden = !val; V2.hidden = !rng; NB.hidden = !mv;
      VI[0].textContent = x.t === 'price' && pc ? '%' : rng ? T('al_from') : x.id === 'vol' && x.t === 'q' ? '×' : ''; VI[1].textContent = rng ? T('al_to') : mv ? T('al_within') : ''; VI[2].textContent = mv ? T('al_candles') : ''; VI.forEach(function (i) { i.hidden = !i.textContent; });
      var closed = x.t === 'pub' || x.t === 'our', isInd = x.t === 'gen' || x.t === 'q'; if (f._cl !== closed) { f._cl = closed; trig.modes(closed ? ['once', 'close'] : MODES, closed ? 'al_onClose' : ''); }
      var m = trig.value(); $('.al-tf', f).hidden = !(isInd || closed || mv || m === 'bar' || m === 'close'); $('.al-wait', f).hidden = !isInd || m === 'close';
      paint();
    }
    /* ---- the alert as the dialog has it now → { a } or { err, el } */
    function build() {
      var x = cur(), o = C.value, a = E0 ? JSON.parse(JSON.stringify(E0)) : { id: P.uid(), sym: sym, at: Date.now() }, v = numIn(V.value), v2 = numIn(V2.value), any = (P.inst(sym) || {}).op === '-' || kind(sym) === 'gm';
      ['k', 'c', 'v', 'v2', 'nb', 'base', 'btf', 'tf', 'ind', 'did', 'dk', 'lg', 'rt', 'bar', 'wb', 'expd', 'ms', 'sg'].forEach(function (k) { delete a[k]; }); a.on = true; trig.read(a);
      var bad = function (e, el) { return { err: e, el: el }; }, btf = TF.value || '1h';
      a.c = o;
      if (x.t === 'price') {
        a.btf = btf; a.px = live(); if (!isFinite(v) || (!any && !(v > 0))) return bad('al_eNum', V);
        if (RANGE[o]) { if (!isFinite(v2) || (!any && !(v2 > 0))) return bad('al_eNum', V2); if (v === v2) return bad('al_eSame', V2); a.k = 'range'; a.v = Math.min(v, v2); a.v2 = Math.max(v, v2); }
        else if (MOVE[o]) { var nb = Math.round(numIn(NB.value)); if (!(nb >= 1 && nb <= 500)) return bad('al_eBars', NB); if (!(v > 0)) return bad('al_eNum', V); a.k = 'move'; a.v = v; a.nb = nb; }
        else { a.k = 'price'; a.v = v; if (PCT[o]) { if (!(v > 0) || (o !== 'pup' && v >= 100)) return bad('al_ePct', V); if (!(a.px > 0)) return bad('al_eNoPx'); a.base = E0 && E0.base > 0 && E0.c === o && E0.v === v ? E0.base : a.px; } }
      } else if (x.t === 'draw') {
        a.k = 'draw'; a.did = x.d.id; a.dk = x.d.k; a.btf = btf; if (x.lg) a.lg = 1; a.px = live(); if (!levelsAt(a, Date.now() / 1000)) return bad('lineEnded');
      } else if (x.t === 'our') { if (!o) return bad(x.sig ? 'al_ourNo' : 'al_ourWait'); a.k = 'our'; a.tf = btf; a.ind = { def: x.def, nm: x.nm }; }
      else {
        a.k = 'ind'; a.tf = btf; if (a.mode !== 'close' && !WT.checked) a.rt = 1; if (x.t === 'pub') delete a.rt;
        if (x.t === 'pub') { a.c = 'pub'; a.ind = { id: 'pubc', def: x.def, k: +o || 0, nm: x.nm, kn: String(x.al[+o || 0] || '').slice(0, 60) }; if (x.ov) a.ind.ov = JSON.parse(JSON.stringify(x.ov)); }
        else if (x.t === 'gen') {
          a.ind = { id: 'gen', def: x.def, p: JSON.parse(JSON.stringify(x.p || {})), k: GK.value, nm: x.nm, kn: String(plotN(x.x, GK.value)).slice(0, 40) };
          if (RANGE[o]) { if (!isFinite(v)) return bad('al_eNum', V); if (!isFinite(v2)) return bad('al_eNum', V2); if (v === v2) return bad('al_eSame', V2); a.v = Math.min(v, v2); a.v2 = Math.max(v, v2); }
          else if (GT.value) { a.ind.k2 = GT.value; a.ind.k2n = String(plotN(x.x, GT.value)).slice(0, 40); }
          else { if (!isFinite(v)) return bad('al_eNum', V); a.v = v; }
        } else {
          var len = Math.round(numIn(LN.value)), l2 = Math.round(numIn(LN2.value)); a.ind = { id: x.id };
          if (x.id !== 'macd') { if (!(len >= 2 && len <= 400)) return bad('al_eLen', LN); a.ind.len = len; } if (x.id === 'ma') a.ind.ma = MA.value;
          if (x.id === 'xma') { if (!(l2 >= 3 && l2 <= 400)) return bad('al_eLen', LN2); if (l2 <= len) return bad('fastSlowAl', LN2); a.ind.len2 = l2; }
          if (LV[x.id]) { if (!(x.id === 'vol' ? v > 1 && v <= 50 : v >= 0 && v <= 100)) return bad(x.id === 'vol' ? 'al_eVol' : 'al_e100', V); a.v = v; }
        }
      }
      return { a: a };
    }
    /* ---- what it means right now: the distance, the value, a warning when it would ring at once */
    function paint() {
      var r = build(), a = r.a, p = live(), t = ''; $('.al-sym .pm-num', f).textContent = p != null ? fmtP(sym, p) : '—'; ERR.hidden = true;
      ntf.tg(!!a && botOK(a)); if (a) ntf.read(a); wh.textContent = a ? T(whereKey(a)) + (shut(sym) ? ' ' + T('al_shut') : '') : '';
      if (a && p != null) {
        if (a.k === 'price' && PCT[a.c]) t = T('pctTargets', { p: px(sym, p), t: targets(a).map(function (v) { return px(sym, v); }).join(' / ') });
        else if (a.k === 'price') { var ds = p ? (a.v / p - 1) * 100 : 0; t = Math.abs(ds) < 0.005 ? T('al_same') : T('al_dist', { d: lri((ds >= 0 ? '+' : '−') + Math.abs(ds).toFixed(2) + '%') }); if (a.c === 'up' && p >= a.v) t += ' ' + T('al_isUp'); if (a.c === 'down' && p <= a.v) t += ' ' + T('al_isDn'); }
        else if (a.k === 'move') t = T('al_moveH');
        else if (a.k === 'draw') { var L = levelsAt(a, Date.now() / 1000); t = T('lineNow', { p: L[0] === L[1] ? px(sym, L[0]) : E.span(fmtP(sym, L[0]), fmtP(sym, L[1])) }) + ' ' + T('drawNote'); }
        if (STATE[a.c] && (a.k === 'price' || a.k === 'range' || a.k === 'draw') && hitOf(a, p, p, Date.now() / 1000, Date.now() / 1000) != null) t += ' ' + T('al_isTrue');
      } else if (!a && /^(lineEnded|al_our)/.test(r.err)) t = T(r.err); else if (p == null) t = T('al_eNoPx');
      if (a && a.k === 'ind' && here && a.tf === cell.cfg.tf && bars.length > 50) {
        var B = bars.slice(-1500), s = null; try { s = a.ind.id === 'pubc' ? null : indSeries(a, B); } catch (e) { }
        if (s && P.ind.ok(s.v[B.length - 1]) && a.ind.id !== 'st') t = T('al_valNow', { v: gv(+s.v[B.length - 1].toPrecision(5)) + (s.ref && P.ind.ok(s.ref[B.length - 1]) ? ' / ' + gv(+s.ref[B.length - 1].toPrecision(5)) : '') });
        if (a.rt) t += ' ' + T('al_rtH');
      }
      HT.textContent = t.trim(); HT.hidden = !t;
      E.PV = a && here && (a.k === 'price' || a.k === 'range') ? { c: a.c, id: E0 && E0.id, sym: sym, lv: a.k === 'range' ? [a.v, a.v2] : targets(a), set: function (i, v) { if (PCT[a.c]) { if (a.base > 0) V.value = Math.max(0.01, +(Math.abs(v / a.base - 1) * 100).toFixed(2)); } else if (a.k === 'range' && i) V2.value = boxP(sym, v); else V.value = boxP(sym, v); paint(); } } : null;
      msg.say(); redraw();
    }
    /* ---- the start: what it was opened on */
    if (preset.draw && SRC['d:' + preset.draw.id]) SR.value = 'd:' + preset.draw.id;
    else if (preset.draw && preset.draw.pts && preset.draw.pts[0] && preset.draw.pts[0].p > 0) preset.price = preset.draw.pts[0].p;       /* a shape with no price line of its own: a price alert where it starts */
    if (preset.gen && SRC['g:' + preset.gen]) SR.value = 'g:' + preset.gen;
    var PI = preset.ind; if (PI && SRC['q:' + PI.id]) SR.value = 'q:' + PI.id; else if (preset.kind === 'ind' && SR.value === 'price') SR.value = (Object.keys(SRC).filter(function (k) { return k.indexOf('g:') === 0; })[0]) || 'q:rsi';
    if (E0) SR.value = E0.k === 'draw' ? (SRC['d:' + E0.did] ? 'd:' + E0.did : 'price') : E0.k === 'our' || (E0.k === 'ind' && /^(gen|pubc)$/.test(E0.ind.id)) ? 'e' : E0.k === 'ind' ? 'q:' + E0.ind.id : 'price';
    srcUI(false);
    if (PI && SR.value === 'q:' + PI.id) { if (PI.len) LN.value = PI.len; if (PI.ma) MA.value = PI.ma; }
    if (E0) {
      if (E0.k === 'ind' && E0.ind.id === 'gen') { GK.value = E0.ind.k; plotsTo(); GT.value = E0.ind.k2 || ''; }
      C.value = E0.k === 'ind' && E0.ind.id === 'pubc' ? String(E0.ind.k) : E0.c; if (!C.value) C.selectedIndex = 0;
      if (E0.v != null) V.value = E0.k === 'price' && !PCT[E0.c] || E0.k === 'range' ? boxP(sym, E0.v) : dec(E0.v); if (E0.v2 != null) V2.value = E0.k === 'range' ? boxP(sym, E0.v2) : dec(E0.v2); if (E0.nb) NB.value = E0.nb;
      if (E0.k === 'ind') { if (E0.ind.len) LN.value = E0.ind.len; if (E0.ind.len2) LN2.value = E0.ind.len2; if (E0.ind.ma) MA.value = E0.ind.ma; }
    }
    ui();
    SR.onchange = function () { srcUI(false); }; GK.onchange = function () { plotsTo(); ui(); }; C.onchange = function () { opValues(); ui(); }; [GT, MA, TF, WT].forEach(function (z) { z.addEventListener('change', ui); });
    [V, V2, NB, LN, LN2].forEach(function (z) { z.addEventListener('input', paint); z.addEventListener('keydown', function (e) {      /* arrows move the price by its smallest step, ten with Shift */
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && isFinite(numIn(z.value))) { e.preventDefault(); var v = numIn(z.value), st = z === V || z === V2 ? (cur().t === 'price' && !PCT[C.value] && !/p$/.test(C.value) ? Math.pow(10, -prec(sym, v)) * (Math.abs(v) > 1000 ? 100 : 1) : 1) : 1; v += (e.key === 'ArrowUp' ? 1 : -1) * st * (e.shiftKey ? 10 : 1); z.value = dec(+v.toPrecision(12)); paint(); }
    }); });
    var mb = $('.al-more', f); if (mb) { mb.textContent = '+ ' + T('al_more'); mb.onclick = function () { A.closeModal(); P.smartAlert(cell); }; }
    f._tab = function (k) { if (k === 'msg') msg.say(); if (k === 'ntf') ntf.places(); if (k === 'set') paint(); };
    var go = tabs(f, TABS);
    function err(k, el) { go('set'); ERR.textContent = T(k); ERR.hidden = false; if (el) try { el.focus(); el.select && el.select(); } catch (e) { } }
    f.onsubmit = function (e) {
      e.preventDefault(); var r = build(); if (r.err) return err(r.err, r.el); var a = r.a, x = exp.read(a); if (x) return err(x);
      msg.read(a); ntf.read(a); var tg = ntf.wantsTg(); a.from = Date.now(); A.closeModal();
      E.put(a, E0);
      A.toast(T(E0 ? 'al_saved' : 'alertSet', { c: saying(a) })); ntf.keep(a); if (tg) sendToBot(a);
    };
    if (P.want) P.want('alertdlg', [sym]);
    var tm = setInterval(function () { if (!f.isConnected) return clearInterval(tm); ourLook(); var p = live(); $('.al-sym .pm-num', f).textContent = p != null ? fmtP(sym, p) : '—'; $('.al-sym small', f).textContent = freshText(sym); if (ERR.hidden && (last0 == null) !== (p == null)) { last0 = p; if (!V.value && cur().t === 'price') srcUI(false); else paint(); } }, 1000);
    whole(E0 ? T('al_editT', { s: P.pair(sym) }) : T('al_newT', { s: P.pair(sym) }), f, { onclose: function () { clearInterval(tm); E.PV = null; if (P.want) P.want('alertdlg', []); redraw(); } });
    if (matchMedia('(pointer:fine)').matches && !V.hidden && !$('.al-v', f).hidden) setTimeout(function () { try { V.focus(); V.select(); } catch (e) { } }, 40);
  };

  /* the parts for the smart builder (salert.js), and the saving of what it made */
  P.alertParts = { trig: trigPart, exp: expPart, msg: msgPart, ntf: ntfPart, whole: whole, tabs: tabs, shell: SHELL, TABS: TABS, where: whereKey, fresh: freshText,
    put: E.put, say: saying };

  /* several conditions in one alert (and / or), written by hand as one line of Entekhab Script; fires on the candle where the line turns true */
  E.multi = function (cell, o) {
    var E0 = o && o.edit || null, sym = E0 ? E0.sym : cell.cfg.sym, f = h(SHELL), G = $('[data-p=set]', f), ERR = $('.al-err', f); $('[data-x]', f).textContent = T('cancel'); $('[data-x]', f).onclick = A.closeModal; $('[type=submit]', f).textContent = T(E0 ? 'al_save' : 'create');
    G.innerHTML = '<p class="pm-note"></p><textarea class="pm-in pm-sct pm-mexp" dir="ltr" rows="3" maxlength="600" spellcheck="false"></textarea>' + field('tf', sel('tf')); $('.pm-note', G).textContent = T('multiNote'); var ex = $('.pm-mexp', G), tf = $('[name=tf]', G);
    ex.value = E0 ? E0.expr : o && o.expr || 'ta.rsi(close, 14) < 30 and close > ta.ema(close, 200) and volume > 1.5 * ta.sma(volume, 20)'; var t0 = E0 ? E0.tf : o && o.tf || cell.cfg.tf;
    ['1m', '5m', '15m', '1h', '4h', '1d'].concat([t0]).filter(function (x, i, a) { var t = P.parseTF(x); return a.indexOf(x) === i && t && !t.tick && t.sec >= Math.max(60, minSec(sym)); }).forEach(function (x) { opt(tf, x, A.tfLabel(x)); }); tf.value = t0; if (!tf.value) tf.selectedIndex = 0;
    function draft() { return { id: E0 ? E0.id : P.uid(), sym: sym, k: 'multi', expr: ex.value.replace(/\s+/g, ' ').trim(), tf: tf.value, on: true, at: E0 ? E0.at : Date.now(), msg: '' }; }
    var trig = trigPart({}, E0), exp = expPart({}, E0), ntf = ntfPart({ draft: draft }, E0), msg = msgPart({ draft: draft }, E0); trig.modes(['once', 'close'], 'al_onClose'); G.appendChild(trig.el); G.appendChild(exp.el); $('[data-p=msg]', f).appendChild(msg.el); $('[data-p=ntf]', f).appendChild(ntf.el);
    ex.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') A.closeModal(); }); f._tab = function (k) { if (k === 'msg') msg.say(); if (k === 'ntf') ntf.places(); }; var go = tabs(f, TABS);
    f.onsubmit = function (e) {
      e.preventDefault(); var a = draft(), c = P.script ? P.script.cond(a.expr) : { ok: false, err: '' }; function bad(t) { go('set'); ERR.textContent = t; ERR.hidden = false; }
      if (!c.ok) return bad(c.err || T('saE_script')); trig.read(a); var x = exp.read(a); if (x) return bad(T(x)); msg.read(a); ntf.read(a); A.closeModal(); P.alertParts.put(a, E0); A.toast(T(E0 ? 'al_saved' : 'alertSet', { c: saying(a) })); ntf.keep(a);
    };
    whole(T('multiAl') + ' · ' + P.pair(sym), f);
  };

  /* ================================================================ the lines on the chart: drag, tap, right-click */
  function cellOf(e) { var el = e.target && e.target.closest ? e.target.closest('.pm-cell') : null; return el ? A.cells().filter(function (c) { return c.el === el; })[0] || null : null; }
  function nearLine(c, e) {
    if (!c || !c.main || c.blind || !c.box.contains(e.target) || (c.drawer && c.drawer.tool)) return null;
    var r = c.box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, rw = 0, H = 0, touch = e.pointerType === 'touch', best = null;
    try { rw = c.chart.priceScale('right').width() || 0; H = c.chart.panes()[0].getHeight(); } catch (er) { } if (y < 0 || y > H || x > r.width - rw) return null;
    function look(v, tol, o) { var yy = null; try { yy = c.main.priceToCoordinate(v); } catch (er) { } if (yy == null) return; var g = Math.abs(yy - y); if (g <= tol && (!best || g < best.g)) { o.g = g; best = o; } }
    if (E.PV && E.PV.sym === c.cfg.sym) E.PV.lv.forEach(function (v, i) { look(v, touch ? 16 : 8, { pv: E.PV, i: i, v: v }); });
    if (best || E.PV || c.replay) return best;
    if (!A.look().aLines || (touch && x < r.width - rw - 120)) return null;                  /* a finger takes an alert by its label, so moving the chart never moves an alert */
    E.list().forEach(function (a) { if (a.on && lined(a) && a.sym === c.cfg.sym) (a.k === 'range' ? [a.v, a.v2] : targets(a)).forEach(function (v, i) { look(v, touch ? 14 : 4, { id: a.id, i: i, v: v }); }); });
    if (best && c.drawer && c.drawer.hit) try { if (c.drawer.hit(x, y)) return null; } catch (er) { }
    return best;
  }
  function lineMenu(a, at) {
    A.menu($('#pro') || d.body, [{ head: saying(a) }, { label: T('al_edit'), icon: 'edit', act: function () { edit(a); } }, { label: T('al_stop'), icon: 'pause', act: function () { toggle(a, false); } }, { label: T('al_dup'), icon: 'copy', act: function () { copyOf(a); } }, { label: T('ctxAlDel'), icon: 'trash', act: function () { delOne(a); } }], { at: at });
  }
  function halt(e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
  d.addEventListener('pointerdown', function (e) {
    if (e.button || !e.isPrimary) return; var c = cellOf(e), z = c && nearLine(c, e); if (!z) return;
    halt(e); if (A.setActive) A.setActive(c.i); if (A.closeMenu) A.closeMenu(); var y0 = e.clientY, moved = false, a = z.id && byId(z.id), pid = e.pointerId, off = c.main.priceToCoordinate(z.v) - (e.clientY - c.box.getBoundingClientRect().top);
    E.DRAG = { id: z.id, cell: c, sym: c.cfg.sym, i: z.i, v: z.v, live: false };
    function at(ev) { var v = c.main.coordinateToPrice(ev.clientY - c.box.getBoundingClientRect().top + off); return v == null || (!(v > 0) && (P.inst(E.DRAG.sym) || {}).op !== '-') ? null : +boxP(E.DRAG.sym, v); }
    function mv(ev) { if (ev.pointerId !== pid) return; halt(ev); if (!moved && Math.abs(ev.clientY - y0) < 3) return; moved = true; E.DRAG.live = true; var v = at(ev); if (v == null) return; E.DRAG.v = v; if (z.pv && E.PV) E.PV.set(z.i, v); redraw(); }
    function up(ev) {
      if (ev.pointerId !== pid) return; ['pointermove', 'pointerup', 'pointercancel'].forEach(function (n, i) { window.removeEventListener(n, i ? up : mv, true); });
      var g = E.DRAG, ok = moved && ev.type === 'pointerup'; setTimeout(function () { if (E.DRAG === g) E.DRAG = null; redraw(); }, 0);
      if (z.pv || !a) return; if (!moved) { if (ev.type === 'pointerup') lineMenu(a, { x: ev.clientX, y: ev.clientY }); return; } if (!ok) return;
      moveTo(a.id, z.i, g.v);
    }
    window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
  }, true);
  ['mousedown', 'touchstart', 'click'].forEach(function (n) { d.addEventListener(n, function (e) { if (E.DRAG && e.target.closest && e.target.closest('.pm-chart')) halt(e); }, { capture: true, passive: false }); });   /* the chart must not move with it */
  function moveTo(id, i, v) {
    fresh(); var a = byId(id); if (!a) return; var was = { v: a.v, v2: a.v2 };
    if (a.k === 'range') { var L = [a.v, a.v2]; L[i] = v; if (L[0] === L[1]) return; a.v = Math.min(L[0], L[1]); a.v2 = Math.max(L[0], L[1]); }
    else if (PCT[a.c]) { var pc = +(Math.abs(v / a.base - 1) * 100).toFixed(2); if (!(pc > 0)) return; a.v = pc; }
    else a.v = v;
    E.put(a, a);
    A.toast(T('al_moved', { c: saying(a) }), '', { label: T('undo'), act: function () { fresh(); var z = byId(id); if (!z) return; z = JSON.parse(JSON.stringify(z)); z.v = was.v; if (was.v2 != null) z.v2 = was.v2; E.put(z, z); } });
  }
  var HOV = null;
  d.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || e.buttons || E.DRAG) return; var c = E.list().length || E.PV ? cellOf(e) : null, z = c && nearLine(c, e);
    if (HOV && HOV !== (z && c.el)) { HOV.classList.remove('al-ns-c'); HOV = null; } if (z && !HOV) { HOV = c.el; HOV.classList.add('al-ns-c'); }
  }, { capture: true, passive: true });
  /* the line of the open dialog, or the one being dragged: the line in the chart's own drawing, its price on a tag above the candles */
  (P.ovHooks = P.ovHooks || []).push(function (ctx, W, H, cell) {
    var L = [], tags = cell._alt || (cell._alt = []), n = 0;
    if (E.PV && E.PV.sym === cell.cfg.sym && !cell.replay) E.PV.lv.forEach(function (v, i) { L.push(E.DRAG && E.DRAG.i === i && E.DRAG.live && !PCT[E.PV.c] ? E.DRAG.v : v); });
    else if (E.DRAG && E.DRAG.id && E.DRAG.sym === cell.cfg.sym) { var a = byId(E.DRAG.id); if (a) (a.k === 'range' ? [a.v, a.v2] : targets(a)).forEach(function (v, i) { L.push(i === E.DRAG.i ? E.DRAG.v : v); }); }
    if (!L.length && !tags.length) return;
    var ac = A.look().aCol || '#f7931a', rw = 0; try { rw = cell.chart.priceScale('right').width() || 0; } catch (e) { }
    L.forEach(function (v) {
      var y = cell.main.priceToCoordinate(v); if (y == null || y < 0 || y > H) return;
      ctx.save(); ctx.strokeStyle = ac; ctx.lineWidth = 1.5; ctx.setLineDash([7, 4]); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.restore();
      var t = tags[n] || (tags[n] = cell.el.appendChild(h('<div class="al-tag" dir="ltr"></div>'))), tx = '⇕ ' + cell.fmt(v); n++; if (t.textContent !== tx) t.textContent = tx;
      t.style.top = Math.round(cell.box.offsetTop + y - 11) + 'px'; t.style.right = (rw + 5) + 'px'; t.style.background = ac;
    });
    while (tags.length > n) tags.pop().remove();
  });
  /* ================================================================ the side panel: list and log */
  var BOX = null, TAB = 'list', Q = '', FILT = 'all', SORT = 'new', LONLY = null;
  function gone(a) { return a.k === 'draw' && !drawingOf(a); }
  function status(a) { return a.on ? (gone(a) ? 'gone' : a.exp && Date.now() > a.exp ? 'exp' : 'on') : a.expd ? 'exp' : a.n && (!a.mode || a.mode === 'once') ? 'rang' : 'off'; }
  function away(a) {                                         /* how far the price is from the nearest level, in percent */
    var t = P.tickers.d[a.sym], p = t && t.c, L = a.k === 'range' ? [a.v, a.v2] : a.k === 'price' ? targets(a) : a.k === 'draw' ? levelsAt(a, Date.now() / 1000) || [] : []; if (!p || !L.length) return null;
    return L.map(function (v) { return (v / p - 1) * 100; }).sort(function (x, y) { return Math.abs(x) - Math.abs(y); })[0];
  }
  function awayT(a) { var v = a.on ? away(a) : null; return v == null ? '' : lri((v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%'); }
  function norm(s) { return String(s || '').toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u2066-\u2069]/g, '').replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x6F0; }).replace(/[,\u066C]/g, '').replace(/\u066B/g, '.'); }
  function shown() {
    var q = norm(Q).trim(), me = A.active() ? A.active().cfg.sym : '';
    var L = E.list().filter(function (a) { return (FILT === 'all' || (FILT === 'sym' ? a.sym === me : FILT === 'on' ? a.on : !a.on)) && (!q || norm(a.sym + ' ' + P.pair(a.sym) + ' ' + (a.nm || '') + ' ' + condText(a) + ' ' + (a.msg || '')).indexOf(q) >= 0); });
    if (SORT === 'sym') L.sort(function (x, y) { return x.sym < y.sym ? -1 : x.sym > y.sym ? 1 : 0; });
    if (SORT === 'near') { var D = {}; L.forEach(function (a) { var v = away(a); D[a.id] = v == null || !a.on ? 1e9 : Math.abs(v); }); L.sort(function (x, y) { return D[x.id] - D[y.id]; }); }
    return L;
  }
  function drawAlerts(box) {
    BOX = box;
    box.innerHTML = '<div class="pm-ph al-hd"><b></b><span class="pm-grow"></span><button type="button" class="pm-ib" data-a="bulk">' + ic('more') + '</button></div>' +
      '<div class="al-new"><button type="button" class="pm-btn pri" data-a="new">' + ic('plus') + ' <span></span></button><button type="button" class="pm-btn wide" data-a="smart"><span></span></button></div>' +
      '<div class="pm-seg al-seg" role="tablist"><button type="button" role="tab" data-t="list"></button><button type="button" role="tab" data-t="log"></button></div>' +
      '<div class="al-tools"><input class="pm-in" type="search" name="q" autocomplete="off"><select class="pm-in" name="filt"></select><select class="pm-in" name="sort"></select></div>' +
      '<div class="al-perm"></div><div class="pm-al"></div><div class="pm-alog"></div><p class="pm-note al-foot2"></p>' +
      '<label class="pm-field pm-nal"><span></span><select class="pm-in" name="na"></select><small></small></label>';
    $('.al-hd b', box).textContent = T('alerts'); $('[data-a=new] span', box).textContent = T('newAlert'); var bk = $('[data-a=bulk]', box); bk.title = bk.ariaLabel = T('more'); bk.onclick = function () { bulk(bk); };
    $('[data-a=new]', box).onclick = function () { P.alertDialog(A.active()); }; var sm = $('[data-a=smart]', box); $('span', sm).textContent = T('saTab'); sm.hidden = !P.smartAlert; sm.onclick = function () { P.smartAlert(A.active()); };
    $$('.al-seg button', box).forEach(function (b) { b.onclick = function () { TAB = b.getAttribute('data-t'); LONLY = null; paintViews(); }; });
    var q = $('[name=q]', box); q.value = Q; q.placeholder = q.ariaLabel = T('al_find'); q.oninput = function () { Q = q.value; paintViews(); }; q.addEventListener('keydown', function (e) { e.stopPropagation(); });
    var F = $('[name=filt]', box), O = $('[name=sort]', box); F.ariaLabel = T('al_show'); O.ariaLabel = T('al_sort');
    ['all', 'on', 'off', 'sym'].forEach(function (k) { opt(F, k, T('al_f_' + k)); }); F.value = FILT; F.onchange = function () { FILT = F.value; paintViews(); };
    ['new', 'near', 'sym'].forEach(function (k) { opt(O, k, T('al_o2_' + k)); }); O.value = SORT; O.onchange = function () { SORT = O.value; paintViews(); };
    var N = P.newsAlert, ns = $('[name=na]', box); $('.pm-nal span', box).textContent = '📰 ' + T('newsAl'); $('.pm-nal small', box).textContent = T('newsAlNote');
    ['off', 'watch', 'imp', 'all'].forEach(function (k) { opt(ns, k, T('na_' + k)); }); if (N) { ns.value = N.get(); ns.onchange = function () { N.set(ns.value); }; } else $('.pm-nal', box).hidden = true;
    paintViews(true);
  }
  function bulk(b) {
    var on = E.list().filter(function (a) { return a.on; }), off = E.list().filter(function (a) { return !a.on; });
    A.menu(b, [
      { label: T('al_allOff'), icon: 'pause', hint: String(on.length), disabled: !on.length, act: function () { on.forEach(function (a) { toggle(a, false); }); } },
      { label: T('al_allOn'), icon: 'play', hint: String(off.length), disabled: !off.length, act: function () { off.forEach(function (a) { toggle(a, true); }); } },
      { label: T('al_delOff'), icon: 'trash', hint: String(off.length), disabled: !off.length, act: function () { var g = P.delAlerts(function (a) { return !a.on; }); undoable(g); } },
      { sep: 1 }, { label: T('al_csv'), icon: 'down', disabled: !E.log().length, act: csv }]);
  }
  function undoable(g) { if (g.length) A.toast(T('ctxAlGone', { n: A.loc(g.length) }), '', { label: T('undo'), act: function () { P.putAlerts(g); } }); }
  function csv() {
    var q = function (s) { s = String(s == null ? '' : s).replace(/[\u2066-\u2069]/g, ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    A.download('entekhab-alerts-' + new Date().toISOString().slice(0, 10) + '.csv', '\ufeff' + 'time_utc,symbol,name,message,price,while_closed\n' + E.log().map(function (x) { return [new Date(x.t).toISOString(), x.sym, x.nm, x.msg, x.p, x.ms ? 1 : 0].map(q).join(','); }).join('\n'), 'text/csv;charset=utf-8');
  }
  function paintViews(all) {
    var box = BOX; if (!box || !box.isConnected || !$('.al-seg', box)) return;
    var L = $$('.al-seg button', box); L[0].textContent = T('alerts') + (E.list().length ? ' ' + lri('(' + A.loc(E.list().length) + ')') : ''); L[1].textContent = T('al_log') + (E.log().length ? ' ' + lri('(' + A.loc(E.log().length) + ')') : '');
    L.forEach(function (b) { var on = b.getAttribute('data-t') === TAB; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    var list = TAB === 'list'; $('.pm-al', box).hidden = !list; $('.pm-alog', box).hidden = list; $('[name=filt]', box).hidden = $('[name=sort]', box).hidden = !list; $('.al-tools', box).hidden = list ? !E.list().length : !E.log().length; $('.pm-nal', box).hidden = !list || !P.newsAlert;
    var p = perm(), pr = $('.al-perm', box); if (all || pr._p !== p) { pr._p = p; pr.innerHTML = ''; if (p === 'default') { var b = h('<button type="button" class="pm-btn wide" data-a="perm"></button>'); b.textContent = '🔔 ' + T('allowNotif'); b.onclick = function () { Promise.resolve(Notification.requestPermission()).then(function () { paintViews(true); }, function () { }); }; pr.appendChild(b); } else if (p === 'denied' || p === 'na') { var n = h('<p class="pm-note"></p>'); n.textContent = T('al_np_' + p); pr.appendChild(n); } }
    $('.al-foot2', box).textContent = T(window.ekPush && ekPush.state && ekPush.state().live ? 'al_wPush' : 'al_whereL');
    if (list) paintList($('.pm-al', box)); else paintLog($('.pm-alog', box));
  }
  function empty(host, t, sub) { var e = h('<div class="al-empty">' + ic('bell') + '<b></b><p></p></div>'); $('b', e).textContent = t; $('p', e).textContent = sub || ''; host.appendChild(e); return e; }
  function paintList(host) {
    host.innerHTML = ''; var L = shown(); if (!E.list().length) { empty(host, T('noAlerts'), T('al_empty')); return; } if (!L.length) { empty(host, T('noMatch')); return; }
    L.slice(0, 200).forEach(function (a) {
      var st = status(a), r = h('<div class="pm-ar al-r' + (a.on ? '' : ' off') + '" data-id="' + esc(a.id) + '"><button type="button" class="al-go"><img alt="" width="22" height="22"><span class="pm-arb"><b></b><span class="al-c"></span></span><span class="al-aw" dir="ltr"></span></button><div class="al-r2"><small></small><span class="al-act"></span></div></div>');
      $('img', r).src = P.logo(a.sym); $('b', r).textContent = a.nm || P.pair(a.sym); $('.al-c', r).textContent = (a.nm ? name(a.sym) + ' ' : '') + condText(a); $('.al-aw', r).textContent = awayT(a); $('.al-aw', r).title = T('al_awayT');
      var s = $('small', r), bits = [T('al_st_' + st), modeText(a)]; if (a.n) bits.push(T('fired', { n: A.loc(a.n) })); if (a.exp && !a.expd) bits.push(T('expUntil', { t: A.fmtD(Math.floor(a.exp / 1000)) })); if (a.ms) bits.push(T('al_msS', { t: A.fmtD(Math.floor(a.ms / 1000)) })); if (a.ib) bits.push(T('al_nBoxS')); if (a.em) bits.push(T('al_nMailS')); if (a.msg && !a.tx) bits.push(a.msg);
      s.innerHTML = '<i class="al-dot ' + st + '"></i>'; s.appendChild(d.createTextNode(bits.join(' · ')));
      var go = $('.al-go', r); go.title = T('openChart'); go.onclick = function () { if (A.active().cfg.sym !== a.sym) A.applySym(a.sym); };
      var act = $('.al-act', r); function btn(k, icon, tip, fn, txt) { var b = h('<button type="button" class="pm-ib" data-a="' + k + '">' + (txt || ic(icon)) + '</button>'); b.title = b.ariaLabel = tip; b.onclick = function (e) { e.stopPropagation(); fn(b); }; act.appendChild(b); }
      btn('tog', a.on ? 'pause' : 'play', T(a.on ? 'al_stop' : 'al_start'), function () { toggle(a); }); btn('edit', 'edit', T('al_edit'), function () { edit(a); });
      if (botOK(a)) btn('tg', '', T('tgAlso'), function () { sendToBot(a); }, '✈');
      btn('more', 'more', T('more'), function (b) { A.menu(b, [{ label: T('al_dup'), icon: 'copy', act: function () { copyOf(a); } }, a.n || a.ms ? { label: T('al_hist'), icon: 'replay', act: function () { TAB = 'log'; LONLY = a.id; paintViews(); } } : null, { label: T('openChart'), icon: 'candle', act: function () { A.applySym(a.sym); } }]); }); btn('del', 'trash', T('remove'), function () { delOne(a); });
      host.appendChild(r);
    });
    if (L.length > 200) { var m = h('<p class="pm-note"></p>'); m.textContent = T('al_only', { n: A.loc(200), m: A.loc(L.length) }); host.appendChild(m); }
    if (E.list().length > 1) { var all = h('<button type="button" class="pm-link pm-aldel" data-a="delall">' + ic('trash') + ' <span></span></button>'), tx = T('alDelAll', { n: A.loc(E.list().length) }); $('span', all).textContent = tx; all.onclick = function () { A.confirm(tx, T('alDelAllQ', { n: A.loc(E.list().length) }), function () { undoable(P.delAlerts(function () { return true; })); }, T('remove')); }; host.appendChild(all); }
  }
  function paintLog(host) {
    host.innerHTML = ''; var q = norm(Q).trim(), one = LONLY && byId(LONLY);
    if (LONLY) { var c = h('<button type="button" class="pm-chip on"></button>'); c.textContent = (one ? one.nm || P.pair(one.sym) : T('al_hist')) + '  ✕'; c.onclick = function () { LONLY = null; paintViews(); }; host.appendChild(c); }
    var L = E.log().filter(function (x) { return x && (!LONLY || x.id === LONLY) && (!q || norm(x.sym + ' ' + (P.inst(x.sym) ? P.pair(x.sym) : '') + ' ' + (x.nm || '') + ' ' + x.msg).indexOf(q) >= 0); });
    if (!E.log().length) { empty(host, T('noLog'), T('al_logE')); return; } if (!L.length) { empty(host, T('noMatch')); return; }
    L.slice(0, 100).forEach(function (x) {
      var ok = A.SYM_RE.test(x.sym || '') && P.inst(x.sym) && !/^(news:|ev-)/.test(x.id || ''), r = h('<button type="button" class="pm-lgr al-lg"><small></small><span></span></button>');
      $('small', r).textContent = A.fmtD(Math.floor(x.t / 1000)) + (x.ms ? ' · ' + T('al_msL') : ''); $('span', r).textContent = (x.nm ? x.nm + ': ' : '') + x.msg; if (x.ms) r.classList.add('ms'); if (ok) { r.title = T('openChart'); r.onclick = function () { A.applySym(x.sym); }; } else r.disabled = true; host.appendChild(r);
    });
    var cl = h('<button type="button" class="pm-link" data-a="clr"></button>'); cl.textContent = T('clearLog'); cl.onclick = function () { var was = E.log().slice(); E.setLog([]); A.toast(T('al_logGone'), '', { label: T('undo'), act: function () { E.setLog(E.log().concat(was)); } }); }; host.appendChild(cl);
  }
  /* the distances follow the price without drawing the list again */
  setInterval(function () { if (!BOX || !BOX.isConnected || TAB !== 'list' || d.hidden) return; $$('.pm-ar', BOX).forEach(function (r) { var a = byId(r.getAttribute('data-id')); if (a) { var t = awayT(a), e = $('.al-aw', r); if (e.textContent !== t) e.textContent = t; } }); }, 2000);
  A.on('sym', function () { if (FILT === 'sym') paintViews(); });
  E.panel = drawAlerts; E.paint = paintViews; E.showLog = function () { TAB = 'log'; LONLY = null; A.setSide('alerts'); paintViews(); };
})();
