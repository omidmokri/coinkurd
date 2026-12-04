/* entekhab.net: The Trading Game (MIT, Michael Schwartz).
   Inside the /games/ page it tells the parent its height; opened on its own it shows a bar back to the site. */
(function () {
  var inFrame = false;
  try { inFrame = window.self !== window.top && window.parent.location.origin === location.origin; } catch (e) { inFrame = false; }
  if (inFrame) {
    document.documentElement.classList.add('ek-in');
    var send = function () {
      try { window.parent.postMessage({ ek: 'ttg-h', h: document.documentElement.scrollHeight }, location.origin); } catch (e) {}
    };
    new ResizeObserver(send).observe(document.documentElement);
    window.addEventListener('load', send);
    send();
    return;
  }
  var bar = document.createElement('div');
  bar.className = 'ek-bar';
  var a = document.createElement('a');
  a.href = '/games/';
  a.textContent = '← entekhab.net';
  var s = document.createElement('small');
  s.textContent = 'The Trading Game · MIT · Michael Schwartz';
  bar.appendChild(a);
  bar.appendChild(s);
  document.body.insertBefore(bar, document.body.firstChild);
})();
