/* entekhab.net — «نبرد من» · stream view for a 24/7 YouTube live (open /battle/?stream=1).
   Loaded before battle.js. Without ?stream=1 it only puts back the visitor's own settings if a stream view had changed them.
   Options: &q=ultra|high|low|lite (render quality, default auto) · &sym=BTC|ETH|SOL|BNB|XRP|DOGE · &snd=0 (silent) · &music=1 (music on; off by default) · &lang=fa|ckb (default English) · &fx=0 (no smoke, dust or muzzle flashes: lighter on a busy server)
            &reload=6 (hours between fresh reloads, 0 = never) */
(() => {
  'use strict';
  const BAK = 'ek_bf_pref_nostream', PREF = 'ek_bf_pref', SND = 'ek_bf_snd', SYM = 'ek_bf_sym', LNG = 'ck_lang';
  /* only «نبرد من» itself: the TV channel (/tv/) and its other pages are left alone, the battle inside the TV still gets it */
  if (!/^\/battle\//.test(location.pathname)) return;
  let q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  const LS = window.localStorage;
  if (q.get('stream') !== '1') {
    /* a normal visit: if this browser was used for the stream view, give the visitor their own settings back */
    try { const b = LS.getItem(BAK); if (b) { const o = JSON.parse(b); for (const k of [PREF, SND, SYM, LNG]) { if (o[k] == null) LS.removeItem(k); else LS.setItem(k, o[k]); } LS.removeItem(BAK); } } catch (e) {}
    return;
  }
  /* the stream view's own settings: cinematic camera, full motion, sound, every layer on */
  try {
    if (!LS.getItem(BAK)) LS.setItem(BAK, JSON.stringify({ [PREF]: LS.getItem(PREF), [SND]: LS.getItem(SND), [SYM]: LS.getItem(SYM), [LNG]: LS.getItem(LNG) }));
    let p = {}; try { p = JSON.parse(LS.getItem(PREF) || '{}') || {}; } catch (e) {}
    const qq = q.get('q');
    Object.assign(p, { cam: 'cine', motion: 'full', sky: 'auto', music: q.get('music') === '1', snd: q.get('snd') !== '0',
      quality: /^(ultra|high|low|lite|auto)$/.test(qq || '') ? qq : 'auto', layers: { units: 1, fx: q.get('fx') === '0' ? 0 : 1, depth: 1, feed: 1 } });
    p.vol = { master: .8, music: p.music ? .55 : 0, sfx: .8, amb: .45, voice: .8 };   /* sound effects on, music off unless &music=1 (Omid, Dec 13) */
    LS.setItem(PREF, JSON.stringify(p)); LS.setItem(SND, JSON.stringify(p.snd)); LS.setItem('ek_bf_gpu', '1');
    /* the stream speaks English (Omid, Dec 13): &lang=fa|ckb keeps another of the site's own languages */
    const lg = q.get('lang'); LS.setItem(LNG, /^(fa|ckb|en)$/.test(lg || '') ? lg : 'en'); LS.removeItem('ek_l'); LS.removeItem('ek_ar');
    const s = (q.get('sym') || '').toUpperCase(); if (/^(BTC|ETH|SOL|BNB|XRP|DOGE)$/.test(s)) LS.setItem(SYM, JSON.stringify(s));
  } catch (e) {}

  const css = `
html.bf-stream,html.bf-stream body{overflow:hidden!important;cursor:none!important;background:#000!important}
html.bf-stream body>*:not(#bf):not(.bfs-ov):not(script){display:none!important}
html.bf-stream #bf{position:fixed!important;inset:0!important;--bfh:100vh!important;height:100vh!important;min-height:0!important;z-index:1}
html.bf-stream #bf.lbx::before,html.bf-stream #bf.lbx::after{height:0!important}
html.bf-stream #cams,html.bf-stream #bf .ctl,html.bf-stream #intro,html.bf-stream #tip,html.bf-stream #gpuN,html.bf-stream #settings,
html.bf-stream #replayBar,html.bf-stream #auxPan,html.bf-stream #nogl,html.bf-stream #ask-fab,html.bf-stream #ask-panel{display:none!important}
html.bf-stream *{cursor:none!important}
/* no see-through blur on the stream: on a server without a graphics card every blurred panel is redrawn by the processor
   each frame and halves the scene's frame rate; the panels get a slightly darker plain background instead */
html.bf-stream *,html.bf-stream *::before,html.bf-stream *::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
.bfs-ov{position:fixed;z-index:50;pointer-events:none;font-family:'Space Grotesk',Inter,system-ui,sans-serif;color:#f4f4f5;direction:ltr}
.bfs-brand{top:18px;right:22px;display:flex;align-items:center;gap:12px;padding:8px 16px 8px 18px;border-radius:14px;
  background:rgba(10,12,16,.78);border:1px solid rgba(255,255,255,.10);backdrop-filter:blur(8px);box-shadow:0 8px 28px rgba(0,0,0,.45)}
.bfs-brand img{height:40px;width:auto;display:block}
.bfs-brand b{display:block;font-size:21px;font-weight:800;letter-spacing:.2px}
.bfs-brand span{display:block;font-size:14px;color:#c9a35b;direction:ltr;text-align:left;font-weight:600}
.bfs-live{top:24px;left:24px;display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:12px;direction:ltr;
  background:rgba(10,12,16,.78);border:1px solid rgba(255,255,255,.10);backdrop-filter:blur(8px);font:700 17px/1 ui-monospace,Menlo,Consolas,monospace}
.bfs-live i{width:12px;height:12px;border-radius:50%;background:#ef4444;box-shadow:0 0 0 0 rgba(239,68,68,.7);animation:bfsP 1.6s infinite}
.bfs-live em{font-style:normal;color:#ef4444;letter-spacing:1px}
.bfs-live small{font-size:15px;color:#d4d4d8;font-weight:600}
@keyframes bfsP{0%{box-shadow:0 0 0 0 rgba(239,68,68,.7)}70%{box-shadow:0 0 0 10px rgba(239,68,68,0)}100%{box-shadow:0 0 0 0 rgba(239,68,68,0)}}
.bfs-foot{bottom:16px;left:50%;transform:translateX(-50%);padding:9px 20px;border-radius:12px;white-space:nowrap;font-size:14px;font-weight:600;
  background:rgba(10,12,16,.78);border:1px solid rgba(255,255,255,.10);backdrop-filter:blur(8px)}
.bfs-foot bdi{color:#c9a35b;font-weight:700}`;
  /* a script injected before the page loads runs before <html> exists, so the look is put on as soon as it does,
     and put back if the site's own scripts rewrite the <html> classes */
  const dom = () => {
    const H = document.documentElement; if (!H) return false;
    H.classList.add('bf-stream');
    if (!document.getElementById('bfs-css')) { const st = document.createElement('style'); st.id = 'bfs-css'; st.textContent = css; (document.head || H).appendChild(st); }
    return true;
  };
  if (!dom()) { const mo = new MutationObserver(() => { if (dom()) mo.disconnect(); }); mo.observe(document, { childList: true }); }

  const ov = () => {
    if (document.querySelector('.bfs-brand')) return;
    const mk = (cls, html) => { const d = document.createElement('div'); d.className = 'bfs-ov ' + cls; d.innerHTML = html; document.body.appendChild(d); return d; };
    mk('bfs-brand', '<img src="/assets/logo-h.webp" alt=""><div><b>My Battle · Bitcoin live</b><span>entekhab.net/battle</span></div>');
    const lv = mk('bfs-live', '<i></i><em>LIVE</em><small></small>');
    mk('bfs-foot', 'Live price, order book and liquidations from the exchanges · Telegram <bdi>@Coin_Kurd</bdi>');
    const clk = lv.querySelector('small'), pad = n => String(n).padStart(2, '0');
    const tick = () => { const d = new Date(); clk.textContent = pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + ' UTC'; };
    tick(); setInterval(tick, 1000);
    setTimeout(() => { try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, 400);
  };
  const ready = () => { dom(); ov(); new MutationObserver(() => { if (!document.documentElement.classList.contains('bf-stream') || !document.getElementById('bfs-css')) dom(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['class'], childList: true, subtree: false }); if (document.head) new MutationObserver(() => dom()).observe(document.head, { childList: true }); };
  if (document.readyState !== 'loading') ready(); else document.addEventListener('DOMContentLoaded', ready);

  /* 24/7: start fresh every few hours, and at once if the live price stops moving for 3 minutes */
  const hrs = Math.max(0, Math.min(48, parseFloat(q.get('reload') || '6') || 0));
  if (hrs) setTimeout(() => location.reload(), hrs * 3600e3);
  let last = '', same = 0;
  setInterval(() => {
    const e = document.getElementById('px'); const v = e ? e.textContent : '';
    if (v && v !== '—' && v !== last) { last = v; same = 0; return; }
    if (++same >= 18 && navigator.onLine !== false) location.reload();   // 18 × 10 s
  }, 10000);
})();
