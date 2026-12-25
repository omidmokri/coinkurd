/* entekhab.net: The Trading Game (MIT, Michael Schwartz). Author of this file: Omid Dabbaghchi Mokri
   Inside the /games/ page it tells the parent its height and hides the bar back to the site (ek.css); it runs in the head, so
   the game is drawn once, in its place. Opened on its own the bar of index.html shows. */
(function () {
  var inFrame = false;
  try { inFrame = window.self !== window.top && window.parent.location.origin === location.origin; } catch (e) { inFrame = false; }
  if (!inFrame) return;
  document.documentElement.classList.add('ek-in');
  var send = function () {
    try { window.parent.postMessage({ ek: 'ttg-h', h: document.documentElement.scrollHeight }, location.origin); } catch (e) {}
  };
  new ResizeObserver(send).observe(document.documentElement);
  window.addEventListener('load', send);
  send();
})();
