/* entekhab.net — where the optional account service lives (switched on 2026-11-26). Empty = switched off: no sign-in is shown, nothing is
   sent anywhere, and the site works from the browser's own storage exactly as before.
   Switch on (after the Worker in cloudflare/account is deployed): api: 'https://api.entekhab.net' */
self.EK_ACCT = { api: 'https://api.entekhab.net', v: 1,
  alerts: false };   /* the chart's alerts to «فضای من» and e-mail (alerts.js): true once the account service on the server knows /v1/alerts. Omid Dabbaghchi Mokri */
