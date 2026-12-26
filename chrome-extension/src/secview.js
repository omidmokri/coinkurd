/* Entekhab browser extension: draws the result of a check, in the popup and on check.html. Author: Omid Dabbaghchi Mokri.
   Every value may come from a hostile page or message, so everything is put in with textContent; no HTML is ever built from it. */
'use strict';
const EKV = (() => {
  const mk = (n, c, txt) => { const e = document.createElement(n); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const MARK = { r: '✕', a: '!', g: '✓' };
  const row = (w, y) => { const r = mk('div', 'sv-r ' + y.lv); r.append(mk('i', '', MARK[y.lv] || '•'), mk('span', '', y.txt || w(y.k, y.v))); return r; };
  const head = (w, lv, sub) => { const d = mk('div', 'sv-h ' + lv); d.append(mk('b', '', w('v' + lv))); if (sub) { const s = mk('bdi', '', sub); s.dir = 'ltr'; d.append(s); } return d; };
  const nice = h => h.split('.').map(EKS.puny).join('.');
  const link = (w, l, small) => { const d = mk('div', 'sv' + (small ? ' sm' : '')); d.append(head(w, l.lv, nice(l.host))); l.why.forEach(y => d.append(row(w, y))); if (l.lv === 'ok' && !l.official && !small) d.append(mk('p', 'sv-n', w('vokN'))); return d; };
  const addr = (w, a, k, small) => { const d = mk('div', 'sv' + (small ? ' sm' : '')), b = mk('bdi', 'sv-a', a); b.dir = 'ltr'; d.append(mk('b', '', w('aKind', EKS.HEAD[k])), b); if (!small) d.append(mk('p', 'sv-n', w('aNote')), mk('p', 'sv-n', w('aEnds'))); return d; };
  /* what background.js check() answered */
  function draw(box, lang, q) {
    const w = EKW.w(lang); box.textContent = '';
    if (q.t === 'link') box.append(link(w, q.l));
    else if (q.t === 'addr') box.append(addr(w, q.a, q.k));
    else if (q.t === 'text') {
      const m = q.m; if (m.empty) { box.append(mk('p', 'sv-n', w('mNone'))); return; }
      const d = mk('div', 'sv'); d.append(head(w, m.lv)); m.rules.forEach(y => d.append(row(w, y))); box.append(d);
      if (m.links.length) { box.append(mk('h4', '', w('mLinks'))); m.links.forEach(l => box.append(link(w, l, true))); }
      if (m.addrs.length) { box.append(mk('h4', '', w('mAddr'))); m.addrs.forEach(a => box.append(addr(w, a, EKS.kind(a), true))); box.append(mk('p', 'sv-n', w('aEnds'))); }
    }
  }
  /* the site's own checker, with the question filled in and not sent: the part after # never travels to a server */
  const full = q => { const h = q.t === 'link' ? '#u=' + encodeURIComponent(q.l.url) : q.t === 'addr' ? '#a=' + encodeURIComponent(q.a) : ''; return 'https://entekhab.net/safety/' + h; };
  return { mk, row, head, draw, full, link };
})();
