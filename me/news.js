/* entekhab.net/me — joining the weekly newsletter: address, six-digit code, done. Needs no account. The link in every mail opens
   this page with #ek_nlstop=… to leave. Drawn only while the newsletter is switched on. Author: Omid Dabbaghchi Mokri.
   Built with DOM calls and textContent only. */
(function () {
  'use strict';
  var d = document, host = d.getElementById('ekNews'), API = (self.EK_ACCT || {}).api; if (!host || !API) return;
  var W = {
    fa: { t: 'خبرنامهٔ هفتگی', l: 'هفته‌ای یک ایمیل: مقاله‌های تازهٔ سایت، یک ابزار و یک جملهٔ کوتاه. هر وقت خواستی با یک کلیک خارج می‌شوی.', p: 'ایمیل تو', s: 'عضو می‌شوم', c: 'کد شش رقمی', k: 'تأیید', sent: 'کد دارد به {m} می‌رسد. پوشهٔ اسپم را هم ببین.', ok: 'عضو شدی. شمارهٔ بعدی به {m} می‌آید.', lg: 'زبان خبرنامه', priv: 'ایمیلت رمزشده می‌ماند، فقط برای همین خبرنامه است و با خروج پاک می‌شود.', full: 'فعلاً جای خبرنامه پر است. چند روز دیگر سر بزن.',
      bad_email: 'این شبیه نشانی ایمیل نیست.', bad_code: 'کد درست نیست.', expired: 'این کد دیگر کار نمی‌کند. دوباره ایمیلت را بده.', slow_down: 'برای امروز زیاد امتحان شد. فردا دوباره بزن.', fail: 'جواب نیامد. دوباره بزن.', q: 'از خبرنامه خارج می‌شوی؟', ql: 'ایمیلت پاک می‌شود و دیگر خبرنامه‌ای نمی‌آید.', y: 'خارج می‌شوم', n: 'نه', out: 'خارج شدی و ایمیلت پاک شد.' },
    ckb: { t: 'هەواڵنامەی هەفتانە', l: 'هەفتەی یەک ئیمەیڵ: وتارە نوێیەکانی ماڵپەڕ، ئامرازێک و ڕستەیەکی کورت. هەر کاتێک ویستت بە یەک کرتە دەچیتە دەرەوە.', p: 'ئیمەیڵی تۆ', s: 'دەبمە ئەندام', c: 'کۆدی شەش ژمارەیی', k: 'پشتڕاستکردنەوە', sent: 'کۆدەکە بۆ {m} دەچێت. فۆڵدەری سپامیش ببینە.', ok: 'بوویتە ئەندام. ژمارەی داهاتوو بۆ {m} دێت.', lg: 'زمانی هەواڵنامە', priv: 'ئیمەیڵەکەت بە نهێنیکراوی دەمێنێتەوە، تەنها بۆ ئەم هەواڵنامەیەیە و بە چوونەدەرەوە دەسڕدرێتەوە.', full: 'ئێستا شوێنی هەواڵنامە پڕە. چەند ڕۆژی تر سەردان بکەوە.',
      bad_email: 'ئەمە لە ناونیشانی ئیمەیڵ ناچێت.', bad_code: 'کۆدەکە دروست نییە.', expired: 'ئەم کۆدە چیتر کار ناکات. دووبارە ئیمەیڵەکەت بدە.', slow_down: 'بۆ ئەمڕۆ زۆر تاقی کرایەوە. سبەی دووبارە هەوڵ بدە.', fail: 'وەڵام نەهات. دووبارە لێی بدە.', q: 'لە هەواڵنامە دەچیتە دەرەوە؟', ql: 'ئیمەیڵەکەت دەسڕدرێتەوە و چیتر هەواڵنامە نایەت.', y: 'دەچمە دەرەوە', n: 'نەخێر', out: 'چوویتە دەرەوە و ئیمەیڵەکەت سڕایەوە.' },
    en: { t: 'Weekly newsletter', l: 'One mail a week, in Persian or Kurdish: the site’s new articles, one tool and one short line. Leave with one click whenever you like.', p: 'Your e-mail', s: 'Join', c: 'Six-digit code', k: 'Confirm', sent: 'The code is on its way to {m}. Look in the spam folder too.', ok: 'You are in. The next issue comes to {m}.', lg: 'Newsletter language', priv: 'Your address is kept encrypted, is used for this newsletter only and is deleted when you leave.', full: 'The newsletter is full for now. Try again in a few days.',
      bad_email: 'This does not look like an e-mail address.', bad_code: 'The code is not right.', expired: 'This code no longer works. Enter your e-mail again.', slow_down: 'Too many tries for today. Try again tomorrow.', fail: 'No answer came. Press again.', q: 'Leave the newsletter?', ql: 'Your address is deleted and no more issues come.', y: 'Leave', n: 'No', out: 'You left, and your address was deleted.' }
  };
  var ST = null, FLOW = null, TO = '', MSG = '', DONE = false, BUSY = false, STOP = null, OUT = false, LG = null;
  function lang() { var l = (d.documentElement.lang || 'fa').toLowerCase(); return l === 'ku' || l === 'krd' || l.indexOf('ckb') === 0 ? 'ckb' : l === 'fa' ? 'fa' : 'en'; }
  function el(t, c, x) { var e = d.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function btn(x, f, c) { var b = el('button', c || 'btn', x); b.type = 'button'; b.onclick = f; return b; }
  function lri(s) { return '\u2066' + s + '\u2069'; }
  function call(p, b) { return fetch(API + '/v1/news' + p, { method: b ? 'POST' : 'GET', cache: 'no-store', headers: b ? { 'content-type': 'application/json' } : undefined, body: b ? JSON.stringify(b) : undefined }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.ok) return j; throw Object.assign(new Error('x'), { code: j.error }); }); }); }
  function render() {
    var a = host.querySelector('.ib-mf input'); if (a && a === d.activeElement && a.value && !BUSY && !MSG) return;            /* never take away what is being typed */
    var T = W[lang()]; host.textContent = ''; host.dir = lang() === 'en' ? 'ltr' : 'rtl';
    if (STOP) {
      var q = el('div', 'card mn-c ib-stop'); if (OUT) q.appendChild(el('p', 'mn-ins', T.out)); else { q.appendChild(el('h3', '', T.q)); q.appendChild(el('p', 'disc', T.ql)); if (MSG) q.appendChild(el('p', 'mn-ins', T[MSG] || T.fail)); var r = el('div', 'mn-row'); r.appendChild(btn(T.y, function () { this.disabled = true; MSG = ''; call('/stop', { t: STOP }).then(function () { OUT = true; }, function (e) { MSG = e.code === 'slow_down' ? 'slow_down' : 'fail'; }).then(render); }, 'btn p')); r.appendChild(btn(T.n, function () { STOP = null; render(); })); q.appendChild(r); }
      host.appendChild(q);
    }
    if (!ST || !ST.on) return;
    var c = el('div', 'card mn-c'), h = el('div', 'mn-h'); h.appendChild(el('h3', '', '✉️ ' + T.t)); c.appendChild(h); c.appendChild(el('p', 'lead mn-sub', T.l));
    if (DONE) c.appendChild(el('p', 'mn-ins', T.ok.replace('{m}', lri(TO))));
    else if (ST.full && !FLOW) c.appendChild(el('p', 'disc', T.full));
    else {
      if (FLOW) c.appendChild(el('p', 'disc', T.sent.replace('{m}', lri(TO))));
      var f = el('form', 'ib-mf'), i = el('input'); i.dir = 'ltr'; i.required = true;
      if (FLOW) { i.inputMode = 'numeric'; i.autocomplete = 'one-time-code'; i.maxLength = 12; i.placeholder = T.c; } else { i.type = 'email'; i.autocomplete = 'email'; i.maxLength = 254; i.placeholder = T.p; }
      i.setAttribute('aria-label', i.placeholder); f.appendChild(i); var s = null;
      if (!FLOW) { s = el('select'); s.setAttribute('aria-label', T.lg); [['fa', 'فارسی'], ['ckb', 'کوردی']].forEach(function (o) { var x = el('option', '', o[1]); x.value = o[0]; s.appendChild(x); }); s.value = LG || (lang() === 'ckb' ? 'ckb' : 'fa'); s.onchange = function () { LG = s.value; }; f.appendChild(s); }
      var b = el('button', 'btn p', FLOW ? T.k : T.s); b.type = 'submit'; f.appendChild(b); c.appendChild(f); if (MSG) { var m = el('p', 'mn-ins', T[MSG] || T.fail); m.setAttribute('role', 'status'); m.style.marginTop = '10px'; c.appendChild(m); } c.appendChild(el('p', 'disc', T.priv));
      f.onsubmit = function (ev) {
        ev.preventDefault(); if (BUSY) return; BUSY = true; b.disabled = true; MSG = '';
        var num = i.value.replace(/[۰-۹]/g, function (z) { return z.charCodeAt(0) - 0x6F0; }).replace(/[٠-٩]/g, function (z) { return z.charCodeAt(0) - 0x660; }).replace(/\D/g, '');
        (FLOW ? call('/confirm', { flow: FLOW, code: num }).then(function () { FLOW = null; DONE = true; }) : call('/start', { email: i.value, lang: s.value }).then(function (r) { FLOW = r.flow; TO = r.to; }))
          .catch(function (e) { if (e.code === 'full') ST.full = true; else MSG = /^(bad_email|bad_code|expired|slow_down)$/.test(e.code || '') ? e.code : 'fail'; if (FLOW && (e.code === 'expired' || e.code === 'slow_down')) FLOW = null; })
          .then(function () { BUSY = false; i.blur(); render(); var n = host.querySelector('.ib-mf input'); if (n && FLOW) n.focus(); });
      };
    }
    host.appendChild(c);
  }
  function go() { if (STOP || location.hash === '#news') setTimeout(function () { host.scrollIntoView({ block: 'center' }); }, 500); }
  function stopLink() { var m = /[#&]ek_nlstop=([A-Za-z0-9_-]{32})/.exec(location.hash); if (!m) return; STOP = m[1]; OUT = false; history.replaceState(null, '', location.pathname + location.search); }
  stopLink(); render(); go(); addEventListener('load', go); addEventListener('hashchange', function () { stopLink(); render(); go(); });
  call('').then(function (j) { ST = j; render(); go(); }, function () { });
  new MutationObserver(function () { render(); }).observe(d.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
