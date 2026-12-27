/* entekhab.net/me — the inbox of the chart's alerts: what fired for the alerts the visitor ticked «فضای من» on, and the e-mail
   address they are also sent to. Private: read from the visitor's own account, shown to nobody else. Author: Omid Dabbaghchi Mokri.
   Built with DOM calls and textContent only: whatever an alert's name or message holds is text here, never page code. */
(function () {
  'use strict';
  var X = self.ekAlerts, host = document.getElementById('ekInbox'), d = document; if (!X || !host) return;
  var W = {
    fa: { t: 'صندوق هشدارهای چارت', l: 'هشدارهایی که در «بازار زنده» برای فضای من تیک زده‌ای، اینجا می‌رسند. فقط خودت می‌بینی.', l1: 'هشدارهایی که در «بازار زنده» برای فضای من تیک زده‌ای، با سایت بسته هم اینجا می‌رسند. فقط خودت می‌بینی.', l0: 'هشدارهایی که در «بازار زنده» برای فضای من تیک زده‌ای، اینجا می‌رسند. فعلاً فقط وقتی صفحهٔ بازار باز باشد. فقط خودت می‌بینی.', out: 'برای دیدن صندوق، بالای همین صفحه وارد حسابت شو.', load: 'در حال خواندن…', err: 'صندوق خوانده نشد. اینترنت را ببین و دوباره بزن.', again: 'دوباره', none: 'هنوز هشداری نرسیده.', how: 'در «بازار زنده» هشدار بساز و در زبانهٔ «خبر دادن»، «صندوق فضای من» را تیک بزن.', go: 'رفتن به بازار', all: 'همه را خوانده کن', wipe: 'پاک کردن همه', sure: 'همهٔ {n} مورد برای همیشه پاک شود؟', yes: 'پاک شود', no: 'نه', read: 'خوانده شد', unread: 'نخوانده کن', del: 'پاک کردن', open: 'چارت', price: 'قیمت', late: 'دیر دیده شد: آن لحظه بررسی نمی‌شد', m2: 'ایمیل شد', m3: 'ایمیل نرفت: سقف امروز پر بود', m4: 'ایمیل نرفت', nw: 'تازه',
      mt: 'ایمیل هشدارها', mno: 'فرستادن ایمیل از سایت هنوز روشن نشده.', mto: 'هشدارهای تیک‌خورده به {m} می‌رود، تا {n} ایمیل در روز.', moff: 'برداشتن ایمیل', mgone: 'ایمیلت پاک شد. دیگر هیچ هشداری به آن نمی‌رود.', mask: 'ایمیلت را بده؛ یک کد شش رقمی به آن می‌فرستیم.', mp: 'ایمیل تو', ms: 'کد را بفرست', mc: 'کد شش رقمی', mk: 'تأیید', msent: 'کد دارد به {m} می‌رسد. پوشهٔ اسپم را هم ببین.', mok: 'ایمیلت تأیید شد. حالا در هر هشدار می‌توانی ایمیل را تیک بزنی.',
      bad_email: 'این شبیه نشانی ایمیل نیست.', bad_code: 'کد درست نیست.', expired: 'این کد دیگر کار نمی‌کند. یک کد تازه بگیر.', slow_down: 'برای امروز زیاد امتحان شد. فردا دوباره بزن.', fail: 'جواب نیامد. دوباره بزن.',
      st: 'ایمیل هشدارها قطع شود؟', sl: 'نشانی ایمیلت از سایت انتخاب پاک می‌شود و دیگر هیچ هشداری به آن نمی‌رود.', sy: 'قطع شود', sd: 'قطع شد. نشانی ایمیل پاک شد.' },
    ckb: { t: 'سندووقی ئاگادارییەکانی چارت', l: 'ئەو ئاگادارییانەی لە «بازاڕی زیندوو» بۆ بۆشاییی من هەڵتبژاردوون، دەگەنە ئێرە. تەنها خۆت دەیانبینیت.', l1: 'ئەو ئاگادارییانەی لە «بازاڕی زیندوو» بۆ بۆشاییی من هەڵتبژاردوون، بە داخراویی ماڵپەڕیش دەگەنە ئێرە. تەنها خۆت دەیانبینیت.', l0: 'ئەو ئاگادارییانەی لە «بازاڕی زیندوو» بۆ بۆشاییی من هەڵتبژاردوون، دەگەنە ئێرە. ئێستا تەنها کاتێک پەڕەی بازاڕ کراوە بێت. تەنها خۆت دەیانبینیت.', out: 'بۆ بینینی سندووقەکە، لە سەرەوەی هەمان پەڕە بچۆ ژوورەوە.', load: 'دەخوێنرێتەوە…', err: 'سندووقەکە نەخوێنرایەوە. ئینتەرنێتەکەت ببینە و دووبارە لێی بدە.', again: 'دووبارە', none: 'هێشتا هیچ ئاگادارییەک نەگەیشتووە.', how: 'لە «بازاڕی زیندوو» ئاگاداری دروست بکە و لە بەشی «ئاگادارکردن»، «سندووقی بۆشاییی من» هەڵبژێرە.', go: 'چوون بۆ بازاڕ', all: 'هەموو وەک خوێندراوە', wipe: 'سڕینەوەی هەموو', sure: 'هەر {n} دانەکە بۆ هەمیشە بسڕدرێنەوە؟', yes: 'بسڕەوە', no: 'نەخێر', read: 'خوێندرایەوە', unread: 'وەک نەخوێندراو', del: 'سڕینەوە', open: 'چارت', price: 'نرخ', late: 'درەنگ بینرا: ئەو ساتە نەدەپشکنرا', m2: 'ئیمەیڵ کرا', m3: 'ئیمەیڵ نەچوو: سنووری ئەمڕۆ پڕ بوو', m4: 'ئیمەیڵ نەچوو', nw: 'نوێ',
      mt: 'ئیمەیڵی ئاگادارییەکان', mno: 'ناردنی ئیمەیڵ لە ماڵپەڕەوە هێشتا دانەگیرساوە.', mto: 'ئاگادارییە هەڵبژێردراوەکان بۆ {m} دەچن، تا {n} ئیمەیڵ لە ڕۆژێکدا.', moff: 'لابردنی ئیمەیڵ', mgone: 'ئیمەیڵەکەت سڕایەوە. چیتر هیچ ئاگادارییەکی بۆ ناچێت.', mask: 'ئیمەیڵەکەت بدە؛ کۆدێکی شەش ژمارەیی بۆ دەنێرین.', mp: 'ئیمەیڵی تۆ', ms: 'کۆدەکە بنێرە', mc: 'کۆدی شەش ژمارەیی', mk: 'پشتڕاستکردنەوە', msent: 'کۆدەکە بۆ {m} دەچێت. فۆڵدەری سپامیش ببینە.', mok: 'ئیمەیڵەکەت پشتڕاست کرایەوە. ئێستا لە هەر ئاگادارییەکدا دەتوانیت ئیمەیڵ هەڵبژێریت.',
      bad_email: 'ئەمە لە ناونیشانی ئیمەیڵ ناچێت.', bad_code: 'کۆدەکە دروست نییە.', expired: 'ئەم کۆدە چیتر کار ناکات. کۆدێکی نوێ وەربگرە.', slow_down: 'بۆ ئەمڕۆ زۆر تاقی کرایەوە. سبەی دووبارە هەوڵ بدە.', fail: 'وەڵام نەهات. دووبارە لێی بدە.',
      st: 'ئیمەیڵی ئاگادارییەکان ڕابگیرێت؟', sl: 'ناونیشانی ئیمەیڵەکەت لە ماڵپەڕی ئینتخاب دەسڕدرێتەوە و چیتر هیچ ئاگادارییەکی بۆ ناچێت.', sy: 'ڕابگیرێت', sd: 'ڕاگیرا. ناونیشانی ئیمەیڵەکە سڕایەوە.' },
    en: { t: 'Chart alert inbox', l: 'Alerts you ticked «My space» for on the live market arrive here. Only you see them.', l1: 'Alerts you ticked «My space» for on the live market arrive here, with the site closed too. Only you see them.', l0: 'Alerts you ticked «My space» for on the live market arrive here, for now only while the market page is open. Only you see them.', out: 'Sign in at the top of this page to see your inbox.', load: 'Reading…', err: 'The inbox could not be read. Check the connection and press again.', again: 'Try again', none: 'No alert has arrived yet.', how: 'Make an alert on the live market and tick «Inbox in My space» under Notifications.', go: 'Open the market', all: 'Mark all as read', wipe: 'Delete all', sure: 'Delete all {n} for good?', yes: 'Delete', no: 'No', read: 'Mark as read', unread: 'Mark as unread', del: 'Delete', open: 'Chart', price: 'Price', late: 'Seen late: nothing was checking at that moment', m2: 'e-mailed', m3: 'no e-mail: today’s limit was reached', m4: 'the e-mail did not go', nw: 'new',
      mt: 'Alert e-mail', mno: 'E-mail from this site is not switched on yet.', mto: 'Alerts with e-mail ticked go to {m}, up to {n} mails a day.', moff: 'Remove the address', mgone: 'Your address was deleted. No alert goes there any more.', mask: 'Give your address; we send a six-digit code to it.', mp: 'Your e-mail', ms: 'Send the code', mc: 'Six-digit code', mk: 'Confirm', msent: 'The code is on its way to {m}. Look in the spam folder too.', mok: 'Your address is confirmed. You can now tick e-mail on any alert.',
      bad_email: 'This does not look like an e-mail address.', bad_code: 'The code is not right.', expired: 'That code is no longer valid. Ask for a new one.', slow_down: 'Too many tries for today. Try again tomorrow.', fail: 'No answer. Press again.',
      st: 'Stop the alert e-mails?', sl: 'Your address is deleted from entekhab.net and no alert goes there any more.', sy: 'Stop them', sd: 'Stopped. The address was deleted.' }
  };
  var LIST = null, ERR = false, WIPE = false, NOTE = '', FLOW = null, SENT = '', STOP = null, STOPPED = false, BUSY = false, MSG = '', shown = '';
  function t() { return W[X.lang()] || W.en; }
  function fill(s, v) { return s.replace(/\{(\w)\}/g, function (a, k) { return v[k]; }); }
  function el(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function btn(text, fn, cls) { var b = el('button', cls || 'btn', text); b.type = 'button'; b.onclick = fn; return b; }
  function dig(s) { return X.lang() === 'en' ? String(s) : String(s).replace(/\d/g, function (c) { return (X.lang() === 'fa' ? '۰۱۲۳۴۵۶۷۸۹' : '٠١٢٣٤٥٦٧٨٩')[+c]; }); }
  function when(ms) { if (X.lang() === 'ckb') { var z = new Date(ms), q = function (n) { return ('0' + n).slice(-2); }; return dig(z.getDate() + '/' + (z.getMonth() + 1) + '، ' + q(z.getHours()) + ':' + q(z.getMinutes())); } try { return new Date(ms).toLocaleString(X.lang() === 'fa' ? 'fa-IR' : X.lang() === 'ckb' ? 'ckb-IQ' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return new Date(ms).toISOString().slice(0, 16).replace('T', ' '); } }
  function money(v) { if (typeof v !== 'number' || !isFinite(v)) return ''; var a = Math.abs(v); return v.toLocaleString('en-US', { maximumFractionDigits: a >= 100 ? 2 : a >= 1 ? 4 : 10 }); }
  function load(quiet) {
    if (!X.signed()) { LIST = null; render(); return Promise.resolve(); } if (!quiet) { ERR = false; render(); }
    return Promise.all([X.inbox(), X.info(true)]).then(function (r) { LIST = r[0]; ERR = false; render(); }, function (e) { if (!LIST) ERR = true; if (e && e.code === 'signed_out') LIST = null; render(); });
  }
  function act(b, change) { var was = LIST; LIST = change(LIST.slice()); render(); X.mark(b).catch(function () { LIST = was; NOTE = t().fail; render(); }); }
  function item(x) {
    var T = t(), li = el('li', 'ib-i' + (x.seen ? '' : ' nw')), im = el('img'); im.alt = ''; im.width = im.height = 26; im.loading = 'lazy'; im.onerror = function () { im.style.visibility = 'hidden'; }; im.src = '/data/logos/' + encodeURIComponent(String(x.sym).replace(/_.*$/, '')) + '.png';
    var b = el('div', 'ib-b'), h = el('div', 'ib-h'), nm = el('b', '', x.nm || x.sn || x.sym); nm.dir = 'auto'; h.appendChild(nm); if (!x.seen) h.appendChild(el('span', 'mn-tag src-market', T.nw)); h.appendChild(el('small', '', when(x.t))); b.appendChild(h);
    var p = el('p'); p.dir = /[\u0600-\u06ff]/.test(x.ct || '') ? 'rtl' : 'ltr'; p.style.textAlign = X.lang() === 'en' ? 'left' : 'right'; if (x.nm) { p.appendChild(el('bdi', '', x.sn || x.sym)); p.appendChild(d.createTextNode(' ')); } p.appendChild(d.createTextNode(x.ct || '')); b.appendChild(p); if (x.msg) { var m = el('p', 'ib-m', x.msg); m.dir = 'auto'; b.appendChild(m); }
    var f = el('small', 'ib-f'); if (x.p != null) { f.appendChild(d.createTextNode(T.price + ': ')); var v = el('bdi', '', money(x.p)); v.dir = 'ltr'; f.appendChild(v); } var bits = []; if (x.late) bits.push(T.late); if (x.mail > 1) bits.push(T['m' + x.mail]); if (bits.length) f.appendChild(d.createTextNode((f.firstChild ? ' · ' : '') + bits.join(' · '))); b.appendChild(f);
    var a = el('div', 'ib-a'), go = el('a', 'mn-lk', T.open); go.href = '/market/#chart=' + encodeURIComponent(x.sym) + (x.tf ? '&tf=' + encodeURIComponent(x.tf) : ''); go.onclick = function () { if (!x.seen) X.mark({ read: [x.id] }).catch(function () { }); }; a.appendChild(go);
    var r = btn(x.seen ? '○' : '✓', function () { var on = !x.seen; act(on ? { read: [x.id] } : { unread: [x.id] }, function (L) { return L.map(function (z) { return z.id === x.id ? Object.assign({}, z, { seen: on }) : z; }); }); }, 'mn-ib'); r.title = x.seen ? T.unread : T.read; r.setAttribute('aria-label', r.title); a.appendChild(r);
    var del = btn('✕', function () { act({ del: [x.id] }, function (L) { return L.filter(function (z) { return z.id !== x.id; }); }); }, 'mn-ib'); del.title = T.del; del.setAttribute('aria-label', T.del); a.appendChild(del); li.appendChild(im); li.appendChild(b); li.appendChild(a); return li;
  }
  function mail(card) {
    var T = t(), I = X.now(), M = I && I.mail; if (!M || (!M.can && !M.to)) return; var s = el('div', 'ib-mail'), h = el('h4', 'mn-h4', T.mt); s.appendChild(h);
    if (!M.can) { s.appendChild(el('p', 'disc', T.mno)); }
    else if (M.to) {
      var p = el('p', 'disc'), k = fill(T.mto, { m: '\u2066' + M.to + '\u2069', n: dig(M.day) }); p.textContent = k; s.appendChild(p);
      s.appendChild(btn(T.moff, function () { BUSY = true; X.mailOff().then(function () { MSG = T.mgone; }, function () { MSG = T.fail; }).then(function () { BUSY = false; render(); }); }));
    } else {
      s.appendChild(el('p', 'disc', FLOW ? fill(T.msent, { m: '\u2066' + SENT + '\u2069' }) : T.mask)); var f = el('form', 'ib-mf'), i = el('input'); i.dir = 'ltr'; i.required = true;
      if (FLOW) { i.inputMode = 'numeric'; i.autocomplete = 'one-time-code'; i.maxLength = 12; i.placeholder = T.mc; } else { i.type = 'email'; i.autocomplete = 'email'; i.maxLength = 254; i.placeholder = T.mp; } i.setAttribute('aria-label', i.placeholder);
      var b = el('button', 'btn p', FLOW ? T.mk : T.ms); b.type = 'submit'; f.appendChild(i); f.appendChild(b); s.appendChild(f);
      f.onsubmit = function (ev) {
        ev.preventDefault(); if (BUSY) return; BUSY = true; b.disabled = true; MSG = '';
        var num = i.value.replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 0x6F0; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/\D/g, '');
        (FLOW ? X.mailConfirm(FLOW, num).then(function () { FLOW = null; MSG = T.mok; }) : X.mailStart(i.value).then(function (r) { FLOW = r.flow; SENT = r.to; })).catch(function (e) { var c = e && e.code; MSG = T[c] && /^(bad_email|bad_code|expired|slow_down)$/.test(c) ? T[c] : T.fail; if (c === 'expired' || c === 'slow_down') FLOW = null; }).then(function () { BUSY = false; render(); var n = host.querySelector('.ib-mf input'); if (n && FLOW) n.focus(); });
      };
    }
    if (MSG) { var m = el('p', 'mn-ins', MSG); m.setAttribute('role', 'status'); s.appendChild(m); } card.appendChild(s);
  }
  function render() {
    var ty = host.querySelector('.ib-mf input'); if (ty && ty === d.activeElement && ty.value && !BUSY && !MSG) { later(); return; }          /* never take away what is being typed */
    var T = t(), rtl = X.lang() !== 'en'; host.textContent = ''; host.dir = rtl ? 'rtl' : 'ltr';
    if (STOP) {
      var q = el('div', 'card mn-c ib-stop'); if (STOPPED) q.appendChild(el('p', 'mn-ins', T.sd)); else { q.appendChild(el('h3', '', T.st)); q.appendChild(el('p', 'disc', T.sl)); var r1 = el('div', 'mn-row'); r1.appendChild(btn(T.sy, function () { this.disabled = true; X.stop(STOP).then(function () { STOPPED = true; load(true); }, function () { NOTE = T.fail; }).then(render); }, 'btn p')); r1.appendChild(btn(T.no, function () { STOP = null; render(); })); q.appendChild(r1); } host.appendChild(q);
    }
    var c = el('div', 'card mn-c'), h = el('div', 'mn-h'), n = LIST ? LIST.filter(function (x) { return !x.seen; }).length : 0, h3 = el('h3', '', '📥 ' + T.t); h.appendChild(h3); if (n) h.appendChild(el('span', 'ib-n', dig(n))); c.appendChild(h); var sv = (X.now() || {}).server; c.appendChild(el('p', 'lead mn-sub', !X.signed() ? T.l : sv && sv.now - sv.seen < 9e5 ? T.l1 : T.l0));
    if (!X.signed()) c.appendChild(el('p', 'disc', T.out));
    else if (ERR) { c.appendChild(el('p', 'disc', T.err)); c.appendChild(btn(T.again, function () { load(); })); }
    else if (!LIST) c.appendChild(el('p', 'disc', T.load));
    else {
      if (!LIST.length) { c.appendChild(el('p', 'disc', T.none + ' ' + T.how)); var g = el('a', 'btn', T.go); g.href = '/market/'; c.appendChild(g); }
      else {
        var bar = el('div', 'mn-row ib-bar'); if (WIPE) { bar.appendChild(el('span', '', fill(T.sure, { n: dig(LIST.length) }))); bar.appendChild(btn(T.yes, function () { WIPE = false; act({ del: 'all' }, function () { return []; }); }, 'btn p')); bar.appendChild(btn(T.no, function () { WIPE = false; render(); })); }
        else { var ra = btn(T.all, function () { act({ read: 'all' }, function (L) { return L.map(function (z) { return Object.assign({}, z, { seen: true }); }); }); }); ra.disabled = !n; bar.appendChild(ra); bar.appendChild(btn(T.wipe, function () { WIPE = true; render(); })); } c.appendChild(bar);
        var ul = el('ul', 'ib-l'); LIST.forEach(function (x) { ul.appendChild(item(x)); }); c.appendChild(ul);
      }
      if (NOTE) { c.appendChild(el('p', 'mn-ins', NOTE)); NOTE = ''; } mail(c);
    }
    host.appendChild(c); badge(n);
  }
  var lt = 0; function later() { clearTimeout(lt); lt = setTimeout(render, 4000); }
  function badge(n) { var b = d.querySelector('#mxTabs [data-tab="alerts"]'); if (!b) return; var s = b.querySelector('.ib-n'); if (!n) { if (s) s.remove(); return; } if (!s) { s = el('span', 'ib-n'); b.appendChild(s); } if (s.textContent !== dig(n)) s.textContent = dig(n); }
  /* an alert switched on again on this page: how it reads was written on /market/; here only what this page can say itself */
  X.words = function (a) { if (a.k !== 'price' && a.k !== 'ind') return undefined; var w = self.ekCondText ? ekCondText(a) : ''; return w ? { a: a, ct: w, sn: a.sym + '/USDT' } : undefined; };
  function stopLink() { var m = /[#&]ek_alstop=([A-Za-z0-9_-]{32})/.exec(location.hash); if (!m) return; STOP = m[1]; STOPPED = false; history.replaceState(null, '', location.pathname + location.search + '#alerts'); try { dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) { } }
  function toStop() { if (STOP) setTimeout(function () { var q = host.querySelector('.ib-stop'); if (q) q.scrollIntoView({ block: 'center' }); }, 400); }
  stopLink(); render(); load(); toStop(); addEventListener('load', toStop);
  addEventListener('hashchange', function () { stopLink(); if (STOP) { render(); toStop(); } }); addEventListener('ek:sync', function () { var s = String(X.signed()); if (s !== shown) { shown = s; load(); } }); addEventListener('ek:signedout', function () { LIST = null; render(); });
  X.on(function (w) { if (w === 'fired') load(true); }); new MutationObserver(function () { render(); }).observe(d.documentElement, { attributes: true, attributeFilter: ['lang'] });
  /* the tabs draw themselves again when the language changes: the number is put back */
  var tb = d.getElementById('mxTabs'); if (tb) new MutationObserver(function () { if (LIST) badge(LIST.filter(function (x) { return !x.seen; }).length); }).observe(tb, { childList: true });
  setInterval(function () { if (!d.hidden && X.signed()) load(true); }, 90000); d.addEventListener('visibilitychange', function () { if (!d.hidden && X.signed()) load(true); });
})();
