/* Entekhab for Windows: the security window. Author: Omid Dabbaghchi Mokri.
   Shows what Windows says and asks the app (SecurityForm.cs) for one of a few named commands. Everything that comes from the
   computer (names, paths, signers) is written as text, never as HTML: a file may be called anything. */
'use strict';
(() => {
  const $ = s => document.querySelector(s), W = window.EKW, port = window.chrome && chrome.webview; let L = 'fa', at = 'home', scan = null, seq = 0; const wait = new Map(), mark = {};
  const LI = { ckb: 0, fa: 1, ar: 2, en: 3, kmr: 4 };
  const t = (k, ...a) => { const v = W[k]; let s = v ? v[LI[L]] : k; a.forEach((x, i) => { s = s.split('{' + i + '}').join(x); }); return s; };
  const dig = s => L === 'fa' ? String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]) : L === 'ckb' ? String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : String(s);
  const rtl = () => L !== 'en' && L !== 'kmr';
  const when = ms => { if (!ms) return t('never'); const d = new Date(ms), m = Math.round((Date.now() - ms) / 60000); if (m < 2) return t('justnow'); if (m < 60) return dig(t('minago', m)); if (m < 1440) return dig(t('hago', Math.round(m / 60)));
    if (L === 'fa') return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); const p = n => String(n).padStart(2, '0'); return dig(d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate())); };

  /* the smallest way to build a page without HTML strings */
  function h(tag, a, ...kids) { const e = document.createElement(tag); for (const k in a || {}) { const v = a[k]; if (v == null || v === false) continue; if (k === 'on') e.addEventListener('click', v); else if (k === 'cls') e.className = v; else e.setAttribute(k, v === true ? '' : v); } kids.flat(3).forEach(c => { if (c != null && c !== false) e.append(c); }); return e; }
  const I = { home: 'M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6zM9 12l2 2 4-4', av: 'M12 8a4 4 0 0 1 4 4v3a4 4 0 0 1-8 0v-3a4 4 0 0 1 4-4zM9 5l1.5 3M15 5l-1.5 3M4 13h4M16 13h4M5 19l3.2-2M19 19l-3.2-2M5 8l3.2 2M19 8l-3.2 2', fw: 'M3 5h18v14H3zM3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19',
    start: 'M12 3v9M6.3 7a8 8 0 1 0 11.4 0', net: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.6 2.6 3.6 5.6 3.6 9s-1 6.4-3.6 9c-2.6-2.6-3.6-5.6-3.6-9S9.400 5.600 12 3z', files: 'M13 3H6v18h12V8zM13 3v5h5M9 14l2 2 4-4', log: 'M4 6v5h5M4.600 11A8 8 0 1 1 5 15.500M12 8v4.500l3 1.800',
    ok: 'm5 12.500 4.500 4.500L19 7.500', warn: 'M12 7v6M12 16.800v.1', bad: 'M7 7l10 10M17 7 7 17', na: 'M7 12h10' };
  function ico(k) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', I[k]); s.append(p); return s; }
  const dot = st => h('i', { cls: 'dot ' + st }, ico(st === 'ok' || st === 'warn' || st === 'bad' ? st : 'na')), bdi = x => h('bdi', {}, x), tag = (x, c) => h('span', { cls: 'tag ' + (c || ''), style: null }, x);
  const btn = (k, f, p) => h('button', { cls: 'b' + (p ? ' p' : ''), type: 'button', on: f }, t(k)), open = p => ask('open', { p }).catch(() => { });
  let tt; function toast(x, c) { const e = $('#toast'); e.textContent = x; e.className = 'on ' + (c || ''); clearTimeout(tt); tt = setTimeout(() => { e.className = ''; }, 5200); }

  /* talking to the app */
  function ask(c, a) { return new Promise((ok, no) => { const id = ++seq; wait.set(id, [ok, no]); port.postMessage(JSON.stringify({ id, c, ...a })); }); }
  port.addEventListener('message', e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.id) { const w = wait.get(m.id); wait.delete(m.id); if (w) m.err ? w[1](m.err) : w[0](m.d); return; }
    if (m.ev === 'scan') { const was = scan; scan = m.d; if (at === 'av') go('av'); else if (was && was.st === 'run' && scan.st !== 'run') toast(scanLine(), scan.st === 'found' || scan.st === 'failed' ? 'bad' : scan.st === 'skipped' ? '' : 'ok'); }
    if (m.ev === 'lang') speak(m.d); if (m.ev === 'prog') { const p = $('#prog'); if (p) p.textContent = dig(t('hashing', m.d[0], m.d[1])); } });
  const why = e => t({ cancelled: 'e_cancel', path: 'e_path', guard: 'e_guard', bent: 'e_bent', gone: 'e_gone', read: 'noread', self: 'e_self', busy: 'e_busy', notool: 'e_notool', needadmin: 'e_admin' }[e] || 'e_fail');
  /* one change: the button rests while Windows asks, then the page is read again from Windows, never assumed */
  async function change(b, c, a, done) { b.disabled = true; try { const r = await ask(c, a); r && r.saved === false ? toast(t('nosave'), 'bad') : toast(done || t('done'), 'ok'); } catch (e) { if (e !== 'no') toast(why(e), e === 'cancelled' ? '' : 'bad'); } if (b.isConnected) b.disabled = false; go(at, true); }

  // ───────────────────────────────────────── the sections
  const S = {
    async home() {
      const d = await ask('health'), bad = d.checks.filter(c => c.st === 'bad'), wn = d.checks.filter(c => c.st === 'warn'), blind = d.score == null, lv = bad.length ? 'bad' : blind ? 'na' : wn.length ? 'warn' : 'ok', R = 54, C = 2 * Math.PI * R;
      mark.av = d.checks.find(c => c.id === 'av').st; mark.fw = d.checks.find(c => c.id === 'fw').st; if (d.checks.some(c => c.id === 'threats' && c.st === 'bad')) mark.av = 'bad'; const wf = d.checks.find(c => c.id === 'wifi'); mark.net = wf ? wf.st : ''; dots();
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('aria-hidden', 'true'); ['b', 'f'].forEach(k => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('class', k); c.setAttribute('cx', 60); c.setAttribute('cy', 60); c.setAttribute('r', R); if (k === 'f') { c.setAttribute('stroke-dasharray', '0 ' + C); requestAnimationFrame(() => requestAnimationFrame(() => c.setAttribute('stroke-dasharray', C * (d.score || 0) / 100 + ' ' + C))); } svg.append(c); });
      const FIX = { av: 'av', fresh: '@av', threats: '@av', fw: '@fw', uac: 'uac', smart: 'smart', updates: 'update', proxy: 'proxy', rdp: 'rdp', disk: 'disk', wifi: 'wifi', boot: 'boot' };
      const row = c => { const f = c.st === 'ok' || c.st === 'na' ? null : FIX[c.id]; return h('div', { cls: 'row', 'data-id': c.id, 'data-st': c.st }, dot(c.st), h('div', { cls: 't' }, h('b', {}, t('c_' + c.id)), h('span', {}, line(c))), f && (f[0] === '@' ? btn('goto', () => go(f.slice(1))) : btn('fix', () => open(f)))); };
      const line = c => { const s = dig(t('c_' + c.id + '_' + c.st, '\u0001')).split('\u0001'); return s.length > 1 ? [s[0], bdi(c.id === 'fresh' || c.id === 'updates' || c.id === 'threats' ? dig(c.v) : c.v), s[1]] : s; };
      const o = { bad: 0, warn: 1, ok: 2, na: 3 };
      return [h('h1', {}, t('home')), h('p', { cls: 'lead' }, t('homeL')),
        h('section', { cls: 'card hero ' + lv }, h('div', { cls: 'ring' }, svg, h('b', { id: 'score' }, blind ? '–' : dig(d.score), h('small', {}, blind ? '' : t('of100')))), h('div', {}, h('h2', {}, t('h_' + lv)), h('p', {}, lv === 'ok' ? t('h_okL') : lv === 'na' ? t('h_naL') : dig(t('h_nL', bad.length + wn.length))))),
        h('h2', {}, t('checks')), h('section', { cls: 'card rows' }, d.checks.slice().sort((a, b) => o[a.st] - o[b.st]).map(row)), h('p', { cls: 'note' }, t('scoreN'))];
    },
    async av() {
      const d = await ask('av'), run = scan && scan.st === 'run', on = d.state === true; mark.av = d.state === false ? 'bad' : d.threats && d.threats.some(x => x.open) ? 'bad' : ''; dots();
      const known = d.state != null, out = [h('h1', {}, t('av')), h('p', { cls: 'lead' }, t('avL'))];
      const st = d.other ? ['ok', t('avOther', '\u0001').split('\u0001'), t('avOtherL')] : !known ? ['na', [t('avNone')], t('avNoneL')] : on ? ['ok', [t('avOn')], t('avOnL')] : ['bad', [t('avOff')], t('avOffL')];
      out.push(h('section', { cls: 'card' }, h('div', { cls: 'res' }, dot(st[0]), h('div', { cls: 't' }, h('b', { id: 'avst' }, st[1].length > 1 ? [st[1][0], bdi(d.other), st[1][1]] : st[1]), h('p', {}, st[2])), !on && known ? btn('turnon', () => open('avset'), 1) : btn('winsec', () => open('av'))),
        d.svc && !d.other && h('div', { cls: 'kv' }, kv('defs', when(d.upd)), kv('lastq', when(d.quick)), kv('lastf', when(d.full)), kv('tamper', t(d.tamper ? 'yes' : 'no')))));
      d.products.filter(p => p.n !== d.other).length && d.products.length > 1 && out.push(h('p', { cls: 'note' }, t('avAll') + ' ', d.products.map((p, i) => [i ? '، ' : '', bdi(p.n), ' (' + t(p.on ? 'on' : 'off') + ')'])));
      if (d.tool && !d.other) {
        out.push(h('h2', {}, t('scan')));
        if (run) out.push(h('section', { cls: 'card busy' }, h('i', { cls: 'spin' }), h('div', {}, h('b', {}, t('s_' + scan.k)), h('p', { cls: 'note', style: null }, t('running'))))); else if (scan && scan.st) out.push(h('section', { cls: 'card res', id: 'scanres', 'data-st': scan.st }, dot(scan.st === 'clean' || scan.st === 'done' ? 'ok' : scan.st === 'found' ? 'bad' : 'warn'), h('div', { cls: 't' }, h('b', {}, scanLine()), h('p', {}, t('s_' + scan.k) + ' · ' + when(scan.to))), scan.st !== 'clean' && btn('history', () => open('history'), scan.st === 'found' ? 1 : 0)));
        const go1 = k => async e => { const b = e.currentTarget; b.disabled = true; try { scan = await ask('scan', { k }); } catch (x) { if (x !== 'no') toast(why(x), 'bad'); } go('av', true); };
        out.push(h('section', { cls: 'card rows' }, [['quick', 1], ['full'], ['folder']].map(([k, p]) => h('div', { cls: 'row' }, h('div', { cls: 't' }, h('b', {}, t('s_' + k)), h('span', {}, t('s_' + k + 'L'))), h('button', { cls: 'b' + (p ? ' p' : ''), type: 'button', disabled: run, on: go1(k), id: 'b_' + k }, t(k === 'folder' ? 'pick' : 'startscan')))),
          h('div', { cls: 'row' }, h('div', { cls: 't' }, h('b', {}, t('updefs')), h('span', {}, t('updefsL'))), h('button', { cls: 'b', type: 'button', id: 'b_defs', on: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = t('working'); try { await ask('defs', {}); toast(t('updone'), 'ok'); } catch (x) { if (x === 'needadmin') { try { await ask('defs', { admin: true }); toast(t('updone'), 'ok'); } catch (y) { toast(why(y), y === 'cancelled' ? '' : 'bad'); } } else toast(why(x), 'bad'); } go('av', true); } }, t('updnow')))));
      } else if (d.other) out.push(h('p', { cls: 'note' }, t('avOtherScan')));
      if (!d.other) { out.push(h('h2', {}, t('threats')));
        out.push(d.threats == null ? h('section', { cls: 'card res' }, dot('na'), h('div', { cls: 't' }, h('b', {}, t('thHidden')), h('p', {}, t('thHiddenL'))), btn('history', () => open('history')))
          : d.threats.length ? h('section', { cls: 'card rows', id: 'threats' }, d.threats.map(x => h('div', { cls: 'row' }, dot(x.open ? 'bad' : 'ok'), h('div', { cls: 't' }, h('b', {}, bdi(x.n)), h('span', { cls: 'path' }, x.w), h('span', {}, t('ts_' + ([1, 2, 3, 4, 5, 6, 102, 103].includes(x.st) ? x.st : 0)) + ' · ' + when(x.at))))), h('div', { cls: 'row' }, h('div', { cls: 't' }, h('span', {}, t('thWhere'))), btn('history', () => open('history'))))
            : h('section', { cls: 'card res' }, dot('ok'), h('div', { cls: 't' }, h('b', {}, t('thNone')), h('p', {}, t('thNoneL'))))); }
      out.push(h('p', { cls: 'note' }, t('avN'))); return out;
    },
    async fw() {
      const d = await ask('fw'), out = [h('h1', {}, t('fw')), h('p', { cls: 'lead' }, t('fwL'))]; mark.fw = d.on.some((x, i) => x === false && (d.cur & (1 << i))) ? 'bad' : d.on.some(x => x === false) ? 'warn' : ''; dots();
      out.push(h('div', { cls: 'nets' }, [1, 2, 0].map(i => h('section', { cls: 'card net' + (d.cur & (1 << i) ? ' now' : ''), 'data-net': i, 'data-on': String(d.on[i]) }, h('b', {}, dot(d.on[i] == null ? 'na' : d.on[i] ? 'ok' : 'bad'), t('net' + i)), h('span', {}, t(d.on[i] == null ? 'unknown' : d.on[i] ? 'fwIsOn' : 'fwIsOff') + (d.cur & (1 << i) ? ' · ' + t('nownet') : '')), d.on[i] === false && h('button', { cls: 'b p', type: 'button', on: e => change(e.currentTarget, 'fwon', { n: String(i) }) }, t('turnon'))))));
      out.push(h('h2', {}, t('cutH'), h('small', {}, d.cut.length ? dig(d.cut.length) : '')), h('section', { cls: 'card rows', id: 'cuts' }, d.cut.length ? d.cut.map(x => h('div', { cls: 'row' }, dot('bad'), h('div', { cls: 't' }, h('b', {}, bdi(x.n)), h('span', { cls: 'path' }, x.p)), h('button', { cls: 'b', type: 'button', on: e => change(e.currentTarget, 'allow', { r: x.rule }) }, t('giveback')))) : d.unread ? noread() : h('div', { cls: 'row' }, h('div', { cls: 't' }, h('span', {}, t('cutNone'))))),
        h('div', { cls: 'bar' }, h('button', { cls: 'b p', type: 'button', id: 'b_cut', on: e => change(e.currentTarget, 'cut', { pick: true }) }, t('cutPick'))));
      const mine = d.apps.filter(a => !a.win), win = d.apps.filter(a => a.win), row = a => a.any ? h('div', { cls: 'row' }, dot('warn'), h('div', { cls: 't' }, h('b', {}, bdi(a.n)), h('span', {}, tag(t('anyprog'), 'warn'), a.ports && [' ', t('ports') + ' ', chips([a.ports])], a.pub && [' ', tag(t('onpub'), 'warn')])), btn('fix', () => open('fw'))) : h('div', { cls: 'row' }, h('div', { cls: 't' }, h('b', {}, bdi(a.n)), h('span', { cls: 'path' }, a.p), h('span', {}, a.gone && tag(t('gone')), !a.gone && !a.win && (a.by ? [t('by') + ' ', bdi(a.by)] : tag(t('unsigned'), 'warn')), a.pub && [' ', tag(t('onpub'), 'warn')])), !a.gone && (a.cut ? tag(t('isCut'), 'bad') : h('button', { cls: 'b', type: 'button', disabled: !a.ok, on: e => change(e.currentTarget, 'cut', { p: a.p }) }, t('cut'))));
      out.push(h('h2', {}, t('inH'), h('small', {}, dig(mine.length))), h('p', { cls: 'note', style: null }, t('inL')), h('div', { style: null }, h('section', { cls: 'card rows' }, mine.length ? mine.map(row) : d.unread ? noread() : h('div', { cls: 'row' }, h('div', { cls: 't' }, h('span', {}, t('inNone')))))), win.length && h('details', {}, h('summary', {}, dig(t('winprogs', win.length))), h('section', { cls: 'card rows' }, win.map(row))));
      return out;
    },
    async start() {
      const all = await ask('start'), d = all.list, out = [h('h1', {}, t('start')), h('p', { cls: 'lead' }, t('startL'))], act = d.filter(x => !x.task), tasks = d.filter(x => x.task);
      const row = x => h('div', { cls: 'row', 'data-e': x.e }, h('div', { cls: 't' }, h('b', {}, bdi(x.n)), h('span', { cls: 'path' }, x.p), h('span', {}, x.note && [tag(t('sn_' + x.note), x.note === 'unsigned' ? '' : 'warn'), ' '], x.by ? [t('by') + ' ', bdi(x.by)] : x.win ? t('partwin') : '', x.all && [' ', tag(t('everyone'))])), x.ro ? tag(t(x.on ? 'on' : 'off'), x.on ? 'ok' : '') : h('button', { cls: 'sw', type: 'button', role: 'switch', 'aria-checked': String(x.on), 'aria-label': x.n, on: e => change(e.currentTarget, 'startset', { k: x.k, on: !x.on }) }));
      out.push(h('section', { cls: 'card rows', id: 'starts' }, act.length ? act.map(row) : !all.whole ? noread() : h('div', { cls: 'row' }, h('div', { cls: 't' }, h('span', {}, t('startNone'))))), h('p', { cls: 'note' }, t('startN')));
      if (!all.whole) out.push(h('p', { cls: 'note' }, t('partread')));
      if (tasks.length) out.push(h('h2', {}, t('tasks'), h('small', {}, dig(tasks.length))), h('section', { cls: 'card rows' }, tasks.map(row)), h('p', { cls: 'note' }, t('tasksN')));
      return out;
    },
    async net() {
      const [w, d] = await Promise.all([ask('wifi'), ask('net')]), out = [h('h1', {}, t('net')), h('p', { cls: 'lead' }, t('netL'))];
      out.push(h('section', { cls: 'card res', id: 'wifi' }, dot(w.on ? w.lv || 'na' : 'na'), h('div', { cls: 't' }, h('b', {}, w.on ? [t('wifiOn') + ' ', bdi(w.n)] : t(w.bad ? 'e_read' : 'wifiNo')), h('p', {}, w.bad ? '' : w.on ? t('w_' + (w.lv || 'na'), w.auth === 'open' ? t('w_open') : w.auth) : t('wifiNoL')), w.on && (w.kind & 4) ? h('p', {}, t('w_pub')) : null), w.on && w.lv && w.lv !== 'ok' && btn('fix', () => open('wifi'))));
      const mine = d.filter(a => !a.win), win = d.filter(a => a.win), row = a => h('div', { cls: 'row' }, h('div', { cls: 't' }, h('b', {}, bdi(a.n)), a.p && h('span', { cls: 'path' }, a.p), h('span', {}, a.hid ? tag(t('hidprog')) : !a.win && (a.by ? [t('by') + ' ', bdi(a.by)] : tag(t('unsigned'), 'warn'))), a.open.length > 0 && h('span', {}, t('ports') + ' ', chips(a.open)), a.local.length > 0 && h('span', {}, t('portsLocal') + ' ', chips(a.local)), a.to.length > 0 && h('details', {}, h('summary', {}, dig(t('conns', a.to.length))), chips(a.to))), !a.win && h('button', { cls: 'b', type: 'button', disabled: !a.ok, on: e => change(e.currentTarget, 'cut', { p: a.p }) }, t('cut')));
      out.push(h('h2', {}, t('connH'), h('small', {}, dig(mine.length))), h('section', { cls: 'card rows', id: 'conns' }, mine.length ? mine.map(row) : h('div', { cls: 'row' }, h('div', { cls: 't' }, h('span', {}, t('connNone'))))), win.length && h('details', {}, h('summary', {}, dig(t('winprogs', win.length))), h('section', { cls: 'card rows' }, win.map(row))), h('div', { cls: 'bar' }, btn('again', () => go('net'))), h('p', { cls: 'note' }, t('netN')));
      return out;
    },
    async files() {
      const res = h('div', { id: 'fileres' }), pr = h('div', { id: 'progres' }), inp = h('input', { id: 'link', type: 'text', autocomplete: 'off', spellcheck: 'false', maxlength: 2000, placeholder: 'https://…', 'aria-label': t('linkH') });
      const busy = k => h('section', { cls: 'card busy' }, h('i', { cls: 'spin' }), h('span', { id: k === 'prog' ? 'prog' : null }, t(k === 'prog' ? 'gathering' : 'checking')));
      const one = async e => { const b = e.currentTarget; b.disabled = true; res.replaceChildren(busy('one')); try { res.replaceChildren(fileCard(await ask('file'))); } catch (x) { res.replaceChildren(); if (x !== 'no') toast(why(x), 'bad'); } b.disabled = false; };
      const many = async e => { const b = e.currentTarget; b.disabled = true; pr.replaceChildren(busy('prog')); try { const d = await ask('programs'); pr.replaceChildren(manyCard(d)); } catch (x) { pr.replaceChildren(); toast(why(x), 'bad'); } b.disabled = false; };
      const link = () => { const v = inp.value.trim(); if (v.length > 3) ask('link', { u: v }).catch(x => toast(why(x), 'bad')); }; inp.addEventListener('keydown', e => { if (e.key === 'Enter') link(); });
      return [h('h1', {}, t('files')), h('p', { cls: 'lead' }, t('filesL')),
        h('section', { cls: 'card' }, h('div', { cls: 'res' }, h('div', { cls: 't' }, h('b', {}, t('oneH')), h('p', {}, t('oneL'))), h('button', { cls: 'b p', type: 'button', id: 'b_file', on: one }, t('pickfile')))), res,
        h('section', { cls: 'card' }, h('div', { cls: 'res' }, h('div', { cls: 't' }, h('b', {}, t('progH')), h('p', {}, t('progL'))), h('button', { cls: 'b', type: 'button', id: 'b_prog', on: many }, t('checknow')))), pr,
        h('section', { cls: 'card' }, h('b', {}, t('linkH')), h('p', { cls: 'note', style: null }, t('linkL')), h('div', { cls: 'in' }, inp, btn('opensite', link)))];
    },
    async log() {
      const all = await ask('log'), d = all.list, out = [h('h1', {}, t('log')), h('p', { cls: 'lead' }, t('logL'))];
      out.push(h('section', { cls: 'card rows', id: 'log' }, d.length ? d.map(x => { const k = x.k === 'start' ? (x.on ? 'startOn' : 'startOff') : x.k, s = t('l_' + k, '\u0001').split('\u0001'), n = x.k[0] === 'f' ? t('net' + x.net) : x.n; return h('div', { cls: 'row' }, h('div', { cls: 't' }, h('b', {}, s[0], bdi(n), s[1] || ''), x.p && h('span', { cls: 'path' }, x.p), h('span', {}, when(x.at))), x.u ? tag(t('undone')) : !x.back ? tag(t('fwback')) : h('button', { cls: 'b', type: 'button', on: e => change(e.currentTarget, 'undo', { i: x.id }) }, t('undo'))); }) : !all.whole ? noread() : h('div', { cls: 'row' }, h('div', { cls: 't' }, h('span', {}, t('logNone')))))); return out;
    }
  };
  const noread = () => h('div', { cls: 'row' }, dot('na'), h('div', { cls: 't' }, h('span', {}, t('noread'))));
  const kv = (k, v) => h('div', {}, h('small', {}, t(k)), h('b', {}, v)), chips = a => h('span', { cls: 'chips' }, a.map(x => h('code', {}, String(x))));
  function scanLine() { return scan.st === 'clean' ? t('sr_clean') : scan.st === 'done' ? t('sr_done') : scan.st === 'skipped' ? t('sr_skipped') : scan.st === 'found' ? dig(t('sr_found', Math.max(1, scan.n))) : t('sr_failed') + (scan.why ? ' (\u2068' + scan.why + '\u2069)' : ''); }
  function fileCard(d) {
    const bad = d.st === 'bad' || d.def === 'found', sus = d.st === 'sus' || d.two, lv = d.st === 'unread' ? 'na' : bad ? 'bad' : sus ? 'warn' : d.st === 'ok' && (d.def === 'clean' || d.def === 'none') ? 'ok' : 'na';
    const li = [d.st === 'unread' ? t('f_unread') : null, d.two && t('f_two'), d.def === 'found' ? t('f_deffound') : d.def === 'clean' ? t('f_defclean') : d.def === 'skipped' ? t('sr_skipped') : d.st !== 'unread' ? t('f_defnone') : null, d.st === 'bad' || d.st === 'sus' ? dig(t('f_' + d.st, d.c, d.src)) : ['ok', 'unknown', 'pending', 'nocheck', 'net'].includes(d.st) ? t('f_' + d.st) : null].filter(Boolean);
    return h('section', { cls: 'card', 'data-lv': lv, 'data-st': d.st, 'data-def': d.def || '' }, h('div', { cls: 'res' }, dot(lv), h('div', { cls: 't' }, h('b', {}, bdi(d.n)), h('p', {}, t('fv_' + lv)), li.map(x => h('p', {}, '• ' + x)), d.st !== 'unread' && h('p', {}, '• ', d.by ? [t('by') + ' ', bdi(d.by)] : t('f_nosign')), d.sha && h('p', {}, h('code', { cls: 'path' }, d.sha))), d.def === 'found' && btn('history', () => open('history'), 1)));
  }
  function manyCard(d) {
    const open = d.wait > 0 || d.left > 0 || !d.whole || !d.total, lv = d.hits.length ? 'bad' : !d.net || open ? 'na' : 'ok';
    return h('section', { cls: 'card', 'data-lv': lv, 'data-total': d.total }, h('div', { cls: 'res' }, dot(lv), h('div', { cls: 't' }, h('b', {}, d.hits.length ? dig(t('m_found', d.hits.length)) : !d.net ? t('f_net') : d.total ? dig(t('m_clean', d.total)) : t('m_zero')), d.net && d.unk > 0 && h('p', {}, dig(t('m_unk', d.unk))), d.left > 0 && h('p', {}, dig(t('m_left', d.left))), !d.whole && h('p', {}, t('m_part')), d.wait > 0 && h('p', {}, dig(t('m_wait', d.wait))), d.hits.length > 0 && h('p', {}, t('m_do')))), d.hits.map(x => h('div', { cls: 'row' }, dot(x.st === 'bad' ? 'bad' : 'warn'), h('div', { cls: 't' }, h('b', {}, bdi(x.n)), h('span', { cls: 'path' }, x.p), h('span', {}, dig(t('f_' + x.st, x.c, x.src)))))));
  }

  // ───────────────────────────────────────── moving around
  const NAV = ['home', 'av', 'fw', 'start', 'net', 'files', 'log'];
  function dots() { NAV.forEach(k => { const i = $('#nav [data-k=' + k + '] i'); if (i) i.className = mark[k] === 'bad' || mark[k] === 'warn' ? mark[k] : ''; }); }
  let turn = 0;
  async function go(k, quiet) {
    at = k; const n = ++turn, m = $('#main'), y = quiet ? m.scrollTop : 0; document.querySelectorAll('#nav button').forEach(b => { b.classList.toggle('on', b.dataset.k === k); b.setAttribute('aria-current', b.dataset.k === k ? 'page' : 'false'); });
    if (!quiet) m.replaceChildren(h('div', { cls: 'wait' }, h('i', { cls: 'spin' }), t('reading')));
    let v; try { v = await S[k](); } catch (e) { v = [h('section', { cls: 'card res' }, dot('na'), h('div', { cls: 't' }, h('b', {}, t('e_read'))), btn('again', () => go(k)))]; }
    if (n !== turn) return; m.replaceChildren(...v.flat(3).filter(Boolean)); m.scrollTop = y; m.dataset.at = k;
  }
  function speak(l) { L = LI[l] == null ? 'en' : l; document.documentElement.lang = L; document.documentElement.dir = rtl() ? 'rtl' : 'ltr'; document.querySelectorAll('[data-w]').forEach(e => { e.textContent = t(e.dataset.w); }); $('#nav').replaceChildren(...NAV.map(k => h('button', { type: 'button', 'data-k': k, on: () => go(k) }, ico(k), t('n_' + k), h('i')))); dots(); go(at); }
  window.ekGo = k => { if (S[k]) go(k); };
  ask('hello').then(d => { scan = d.scan; speak(d.lang); });
})();
