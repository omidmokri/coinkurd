/* entekhab.net: a page that carries the reader's language in itself (three copies of a text, or the words in its own script) is
   turned to that language before its first line is painted. Until 2026-12-26 it turned only when its script ran: a reader of
   English saw the page laid out from the right, in Persian, and then thrown over to the left, on 79 of the 223 pages looked at.
   Each copy is shown or put away as it arrives, the menu's words with it, and the words the page's script is about to write
   wait for it, never longer than a second and a half (html.ek-lg, scripts/i18n_site.py). A Persian reader, a page born in another
   language and the languages of assets/i18n.js are not touched. scripts/i18n_site.py writes these lines into each page that
   needs them; /dex/ and /time/, which allow no script inside themselves, load this file. Author: Omid Dabbaghchi Mokri */
try {
  (function () {
    var D = document, h = D.documentElement, s = localStorage, l = s.getItem('ck_lang');
    /* loaded as a file: the wait of Arabic and of the world's languages begins here too, the lines that begin it elsewhere stand in the page */
    var a = s.getItem('ek_ar') === '1', w = D.currentScript && D.currentScript.src ? a ? 'ek-ar-wait' : s.getItem('ek_l') ? 'ek-tr-wait' : '' : '';
    if (w) { h.classList.add(w); if (a) { h.classList.add('ek-ar'); h.dir = 'rtl'; } setTimeout(function () { h.classList.remove(w); }, 2600); return; }
    if (h.lang !== 'fa' || l !== 'en' && l !== 'ckb' || s.getItem('ek_l') || s.getItem('ek_ar') === '1') return;
    h.lang = l; h.dir = l === 'en' ? 'ltr' : 'rtl'; h.classList.add('ek-lg');
    function f() {
      D.querySelectorAll('[data-rl],[data-lang]:not(#ekh):not(#ekf):not(#ekb)').forEach(function (e) { var x = (e.getAttribute('data-rl') || e.getAttribute('data-lang')) !== l; if (e.hidden !== x) e.hidden = x; });
      D.querySelectorAll('#ekh .ek-i[data-' + l + ']').forEach(function (e) { var t = e.getAttribute('data-' + l); if (e.textContent !== t) e.textContent = t; });
    }
    var o = new MutationObserver(f), k = function () { h.classList.remove('ek-lg'); };
    o.observe(h, { childList: true, subtree: true });
    D.addEventListener('DOMContentLoaded', function () { f(); o.disconnect(); k(); }); setTimeout(k, 1500);
  })();
} catch (e) { }
