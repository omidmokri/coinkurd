/* Entekhab browser extension: the page of a result. Author: Omid Dabbaghchi Mokri.
   The address of this page holds only a random name; what was checked waits in the browser's memory. */
'use strict';
(async () => {
  const $ = id => document.getElementById(id), { lang = 'fa' } = await chrome.storage.local.get('lang'), w = EKW.w(lang), { mk } = EKV;
  document.documentElement.lang = lang; document.documentElement.dir = EKW.rtl(lang) ? 'rtl' : 'ltr';
  const q = await chrome.runtime.sendMessage({ sec: 'chk', id: location.hash.slice(1) }).catch(() => null), out = $('out'), act = $('act');
  const btn = (txt, f, quiet) => { const b = mk('button', quiet ? 'q' : '', txt); b.type = 'button'; b.onclick = f; act.append(b); return b; };
  $('h').textContent = w('cT'); document.title = w('cT') + ' · Entekhab';
  if (!q) { out.append(mk('p', '', w('cGone'))); return; }
  if (q.t === 'dl') {
    $('h').textContent = w('dH'); document.title = w('dH') + ' · Entekhab'; const d = mk('div', 'sv'), n = mk('div', 'sv-h bad'); n.append(mk('b', '', w('vbad'))); const f = mk('bdi', '', q.name || q.host); f.dir = 'auto'; n.append(f); d.append(n);
    q.why.forEach(y => d.append(EKV.row(w, y))); if (q.host) { const s = mk('p', 'sv-n', w('dFrom') + ': '), b = mk('bdi', '', q.host.split('.').map(EKS.puny).join('.')); b.dir = 'ltr'; s.append(b); d.append(s); } out.append(d);
    if (!q.held) { out.append(mk('p', '', w('dDone'))); return; }
    const done = k => { act.textContent = ''; out.append(mk('p', '', w(k))); };
    btn(w('dStop'), async () => { await chrome.runtime.sendMessage({ sec: 'dl', id: q.id, go: false }); done('dStopped'); }); btn(w('dGo'), async () => { await chrome.runtime.sendMessage({ sec: 'dl', id: q.id, go: true }); done('dWent'); }, true); return;
  }
  EKV.draw(out, lang, q); btn(w('cFull'), () => { location.href = EKV.full(q); }); $('s').textContent = q.t === 'text' ? '' : w('cFullN');
})();
