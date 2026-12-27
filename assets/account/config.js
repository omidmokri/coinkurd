/* entekhab.net — where the optional account service lives (switched on 2026-11-26). Empty = switched off: no sign-in is shown, nothing is
   sent anywhere, and the site works from the browser's own storage exactly as before.
   Switch on (after the Worker in cloudflare/account is deployed): api: 'https://api.entekhab.net' */
self.EK_ACCT = { api: 'https://api.entekhab.net', v: 1,
  alerts: true,      /* the chart's alerts to «فضای من» (alerts.js), on since 2026-12-27. Omid Dabbaghchi Mokri */
  mail: true };      /* the same alerts by e-mail, to an address confirmed with a code (Resend, mail.entekhab.net), on since 2026-12-27 */
