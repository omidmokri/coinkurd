// Run inside YouTube Studio (a video's Languages page) to upload data/yt-subs/<id>/{fa,ckb,en}.srt as published manual subtitles.
// YTU.video(id, ["fa","ckb","en"]) -> log lines. The file picker is fed from raw.githubusercontent.com; nothing else is sent anywhere.
window.YTU = (() => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const vis = e => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const txt = e => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
  const all = (root = document) => {
    const out = []; const walk = n => { for (const c of n.children || []) { out.push(c); if (c.shadowRoot) walk(c.shadowRoot); walk(c); } };
    walk(root); return out;
  };
  const byText = (t, sel) => all().filter(e => vis(e) && (!sel || e.matches(sel)) && txt(e) === t);
  const clickable = e => e.closest('button, [role=button], [role=option], [role=menuitem], ytcp-button, tp-yt-paper-item, ytcp-ve, a') || e;
  async function waitFor(fn, ms = 15000, step = 250) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(step); } return null; }
  function clickEl(e) { e = clickable(e); e.scrollIntoView({ block: 'center' }); e.click(); return true; }
  async function clickText(t, sel, ms = 15000) { const e = await waitFor(() => byText(t, sel).pop(), ms); if (!e) throw new Error('not found: ' + t); clickEl(e); await sleep(400); return e; }
    const publishBtn = () => all().filter(e => vis(e) && e.id === 'publish-button').pop() || byText('Publish', 'ytcp-button, button').pop();
  function armFile(url, name) { window.__nextFile = { url, name }; window.__fileDone = null; }
  async function editorUpload(url, name) {
    armFile(url, name);
    // empty editor offers "Upload file"; a filled one hides it behind the options menu
    let up = await waitFor(() => byText('Upload file').pop(), 8000);
    if (!up) {
      const more = await waitFor(() => all().filter(e => vis(e) && e.id === 'more-actions-menu').pop(), 5000);
      if (!more) throw new Error('no options menu');
      clickEl(more); await sleep(500);
      up = await waitFor(() => byText('Upload file').pop(), 5000);
      if (!up) throw new Error('no Upload file item');
    }
    clickEl(up); await sleep(700);
    const withTiming = byText('With timing').pop(); if (withTiming) { clickEl(withTiming); await sleep(200); }
    await clickText('Continue', 'ytcp-button, button');
    const ok = await waitFor(() => window.__fileDone === name, 15000); if (!ok) throw new Error('file not taken');
    await sleep(2500);
    const pb = await waitFor(() => { const b = publishBtn(); return b && !b.hasAttribute('disabled') && b.getAttribute('aria-disabled') !== 'true' ? b : null }, 15000);
    if (!pb) throw new Error('publish disabled');
    clickEl(pb);
    await waitFor(() => !publishBtn(), 20000);
    await sleep(1500);
  }
  async function langRow(display) {
    const btn = all().filter(e => vis(e) && e.matches && e.matches('button.language-display-name') && txt(e) === display).pop();
    if (btn) { clickEl(btn); return 'row'; }
    await clickText('Add language', 'ytcp-button, button');
    const opt = await waitFor(() => all().filter(e => e.matches && e.matches('tp-yt-paper-item, [role=option]') && txt(e) === display).pop(), 8000);
    if (!opt) throw new Error('no option ' + display);
    opt.scrollIntoView({ block: 'center' }); await sleep(200); clickEl(opt); return 'added';
  }
  async function manualSubs() {
    const lab = await waitFor(() => byText('Manual subtitles').pop(), 10000);
    if (!lab) throw new Error('no Manual subtitles row');
    let row = lab; for (let i = 0; i < 6 && row; i++) { row = row.parentElement; const b = row && [...row.querySelectorAll('ytcp-button, button')].filter(vis); if (b && b.length) { const add = b.find(x => /^(Add|Edit)$/.test(txt(x))); if (add) { clickEl(add); return 'add'; } const opt = b.find(x => /subtitle options/i.test(x.getAttribute('aria-label') || '')) || b[b.length - 1]; clickEl(opt); await sleep(600); await clickText('Edit'); return 'edit'; } }
    throw new Error('no Add/Edit for manual subtitles');
  }
  function videoLang() { const e = all().filter(e => vis(e) && /^Video language: /.test(txt(e))).pop(); return e ? txt(e).replace('Video language: ', '').trim() : ''; }
  const closeX = () => { const c = all().filter(e => vis(e) && /^Close$/i.test(e.getAttribute && (e.getAttribute('aria-label') || ''))).pop(); if (c) clickEl(c); return !!c; };
  async function track(display, url, name) {
    const vl = videoLang();
    if (vl === display) { await clickText('Edit subtitles', 'ytcp-button, button'); }
    else { await langRow(display); await sleep(800); await manualSubs(); }
    await sleep(1500);
    await editorUpload(url, name);
    if (closeX()) await sleep(600);
    return display + ' ok (' + (vl === display ? 'video language' : 'translation') + ')';
  }
  async function video(vid, langs) {
    const base = 'https://raw.githubusercontent.com/omidmokri/coinkurd/main/data/yt-subs/' + vid + '/';
    const names = { fa: 'Persian', ckb: 'Kurdish', en: 'English' };
    const log = [];
    for (const l of langs) { try { log.push(await track(names[l], base + l + '.srt', vid + '.' + l + '.srt')); } catch (e) { log.push(l + ' FAIL ' + e.message); closeX(); await sleep(800); closeX(); await sleep(800); } }
    return log;
  }
  return { sleep, all, byText, clickText, waitFor, video, track, videoLang, txt, vis, closeX };
})();
if (!window.__fileHook) { window.__fileHook = 1; const oc = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type === 'file' && window.__nextFile) { const inp = this, nf = window.__nextFile; window.__nextFile = null; fetch(nf.url).then(r => r.text()).then(txt => { const dt = new DataTransfer(); dt.items.add(new File([txt], nf.name, { type: 'application/x-subrip' })); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); window.__fileDone = nf.name; }); return; } return oc.apply(this, arguments) }; }
'YTU ready';
