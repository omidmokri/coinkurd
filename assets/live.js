/* entekhab.net — live prices. One Binance market-data WebSocket feeds every element marked
   data-live="BTC" (price, in the visitor's USD/USDT unit) or data-livechg="BTC" (24h change). Falls back silently to the page's own numbers. */
(function () {
  const STABLE = ['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE'];
  let ws = null, syms = '', retry = 0, timer = null;
  /* prices arrive in tether (USDT); shown in the visitor's unit, the US dollar by default (window.ekUnit, assets/chrome.js).
     dataset.v keeps the raw tether price: other scripts read it */
  const U = () => window.ekUnit;
  const fmt = p => { const v = U() ? U().px(p) : p; return (U() && U().get() === 'USDT' ? '₮' : '$') + v.toLocaleString('en-US', { maximumFractionDigits: v >= 1000 ? 0 : v >= 1 ? 3 : v >= 0.01 ? 5 : 8 }); };
  document.addEventListener('ek-unit', () => document.querySelectorAll('[data-live]').forEach(e => { const p = +e.dataset.v; if (p > 0) e.textContent = fmt(p); }));
  const want = () => [...new Set([...document.querySelectorAll('[data-live],[data-livechg]')].map(e => String(e.dataset.live || e.dataset.livechg).toUpperCase()))]
    .filter(x => /^[A-Z0-9]{2,12}$/.test(x) && !STABLE.includes(x)).slice(0, 60);
  /* the prices that came since the last picture are written together, just before the next one: the newest of each coin, only
     where the words change, and the flash of all of them restarts with one look at the page instead of one look for every
     number (Omid Dabbaghchi Mokri, 2026-12-26) */
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  let news = new Map(), raf = 0;
  function onMsg(ev) {
    let d; try { d = JSON.parse(ev.data).data; } catch (e) { return; }
    if (!d || !d.s) return;
    news.set(d.s.replace(/USDT$/, ''), [+d.c, +d.o]); if (!raf) raf = requestAnimationFrame(draw);
  }
  function draw() {
    const L = news, hot = []; news = new Map(); raf = 0;
    const at = (k) => { const m = new Map(); document.querySelectorAll(`[data-${k}]`).forEach(e => { const c = String(e.getAttribute('data-' + k)); if (L.has(c)) m.set(c, (m.get(c) || []).concat(e)); }); return m; };
    const P = at('live'), C = at('livechg');
    L.forEach(([p, o], c) => {
      const ch = o ? (p / o - 1) * 100 : null;
      (P.get(c) || []).forEach(e => { const old = +e.dataset.v || 0; if (old !== p) e.dataset.v = p; put(e, fmt(p)); if (old && old !== p) hot.push([e, p > old ? 'lv-up' : 'lv-dn']); });
      if (ch != null) (C.get(c) || []).forEach(e => {
        put(e, '\u200e' + (ch >= 0 ? '+' : '') + ch.toFixed(2) + '%');   /* the mark keeps the sign on the left of its number in a right-to-left line */
        ['up', 'pos'].forEach(k => { if (e.classList.contains(k) !== ch >= 0) e.classList.toggle(k); }); ['down', 'neg'].forEach(k => { if (e.classList.contains(k) !== ch < 0) e.classList.toggle(k); });
      });
    });
    if (hot.length) { hot.forEach(([e]) => e.classList.remove('lv-up', 'lv-dn')); void hot[0][0].offsetWidth; hot.forEach(([e, k]) => e.classList.add(k)); }
    const de = document.documentElement; if (!de.classList.contains('live-on')) de.classList.add('live-on');
  }
  /* a page that keeps every connection to itself (/time/, /swap/, /dex/: a policy of their own) shows the site's saved price; asking
     the exchange there only filled the console with refusals, seven times on every visit */
  const POL = (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '';
  const shut = /connect-src/.test(POL) && !/data-stream\.binance\.vision/.test(POL);
  function connect() {
    const s = want(); if (shut || !s.length || !('WebSocket' in window)) return;
    if (ws && s.join() === syms) return;
    if (ws) { try { ws.onclose = null; ws.close(); } catch (e) { } }
    syms = s.join();
    try { ws = new WebSocket('wss://data-stream.binance.vision/stream?streams=' + s.map(x => x.toLowerCase() + 'usdt@miniTicker').join('/')); } catch (e) { return; }
    ws.onmessage = onMsg; ws.onopen = () => { retry = 0; };
    ws.onclose = () => { document.documentElement.classList.remove('live-on'); ws = null; syms = ''; if (!document.hidden && retry < 6) { clearTimeout(timer); timer = setTimeout(connect, 2500 * ++retry); } };
  }
  window.liveRefresh = connect;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ws) { try { ws.close(); } catch (e) { } } } else { retry = 0; connect(); } });
  if (document.readyState !== 'loading') connect(); else addEventListener('DOMContentLoaded', connect);
})();
