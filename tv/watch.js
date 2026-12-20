/* Author: Omid Dabbaghchi Mokri
   entekhab.net/tv — if the channel script ever fails to start, the page tries again every two minutes,
   so a fix on the site reaches the stream by itself */
setTimeout(function () { if (!window.TVDBG) location.reload(); }, 120000);
