/* entekhab.net — the weekly newsletter. Author: Omid Dabbaghchi Mokri.

   Who gets it: only a person who typed their own address on the site and then the six digits sent to it. No list, no account and no
   alert address is ever added. What is kept: the address, sealed (AES-256-GCM, the service's secret), the language, the day of joining
   and the last issue sent. Leaving (one click in the mail program, or the link in every mail) deletes the row.
   What goes out: one issue a week, written by scripts/newsletter.py into /data/newsletter.json with each site build. No new article in
   the week: no issue. The words around it are this file's, everything from the issue is escaped, and every link starts with the site's address.
   How much: the free mail quota (100 a day, 3,000 a month) belongs to the alerts first. The newsletter goes at the end of the UTC day
   from what is left, at most 60 a day, and keeps room for 80 alert mails on each day the month still has.
   Off unless RESEND_KEY and NEWS_FROM are both set. The clock (cron) calls run(). */
import { randId, sha256hex, same, maskEmail, SEC } from './util.js';

export const NL = { max: 300, run: 20, day: 60, codes: 15, quotaDay: 100, quotaMonth: 3000, alertsDay: 80, spare: 15 };
export const newsOn = env => !!(env.RESEND_KEY && env.NEWS_FROM);
const TOK = /^[A-Za-z0-9_-]{32}$/, H = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const W = {
  fa: { t: 'خبرنامهٔ هفتگی انتخاب', hi: 'سلام. این هفته این‌ها در سایت انتخاب تازه بود:', min: n => `${n} دقیقه خواندن`, read: 'خواندن مقاله', all: 'همهٔ مقاله‌ها', tool: 'ابزار این هفته', open: 'باز کردن ابزار', quote: 'یک جمله برای فکر کردن', by: 'امید دباغچی مکری',
    fine: 'این نوشته‌ها آموزشی است، نه پیشنهاد خرید یا فروش.', why: 'این ایمیل را گرفتی چون خودت در سایت انتخاب عضو خبرنامه شدی.', stop: 'لغو عضویت و پاک شدن ایمیل',
    cs: c => `${c} کد عضویت در خبرنامهٔ انتخاب`, ch: 'عضویت در خبرنامهٔ هفتگی', ct: 'برای عضویت، این کد را در سایت انتخاب وارد کن. کد تا ۱۰ دقیقه کار می‌کند.', ci: 'اگر تو نخواسته‌ای، کاری نکن. بدون این کد هیچ خبرنامه‌ای به این ایمیل نمی‌آید.' },
  ckb: { t: 'هەواڵنامەی هەفتانەی ئینتخاب', hi: 'سڵاو. ئەم هەفتەیە ئەمانە لە ماڵپەڕی ئینتخاب نوێ بوون:', min: n => `${n} خولەک خوێندنەوە`, read: 'خوێندنەوەی وتار', all: 'هەموو وتارەکان', tool: 'ئامرازی ئەم هەفتەیە', open: 'کردنەوەی ئامراز', quote: 'ڕستەیەک بۆ بیرکردنەوە', by: 'ئومێد دەباغچی مکری',
    fine: 'ئەم نووسینانە فێرکارین، نەک پێشنیاری کڕین یان فرۆشتن.', why: 'ئەم ئیمەیڵەت پێ گەیشت چونکە خۆت لە ماڵپەڕی ئینتخاب بوویتە ئەندامی هەواڵنامە.', stop: 'هەڵوەشاندنەوەی ئەندامێتی و سڕینەوەی ئیمەیڵ',
    cs: c => `${c} کۆدی ئەندامێتی لە هەواڵنامەی ئینتخاب`, ch: 'ئەندامێتی لە هەواڵنامەی هەفتانە', ct: 'بۆ ئەندامێتی، ئەم کۆدە لە ماڵپەڕی ئینتخاب بنووسە. کۆدەکە تا ١٠ خولەک کار دەکات.', ci: 'ئەگەر تۆ داوات نەکردووە، هیچ مەکە. بەبێ ئەم کۆدە هیچ هەواڵنامەیەک بۆ ئەم ئیمەیڵە نایەت.' },
};
const dig = (n, l) => String(n).replace(/\d/g, c => (l === 'fa' ? '۰۱۲۳۴۵۶۷۸۹' : '٠١٢٣٤٥٦٧٨٩')[+c]);
const page = (l, title, inner) => `<!doctype html><html lang="${l}" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f4f4f2;padding:20px 10px;font-family:Vazirmatn,Tahoma,Segoe UI,Arial,sans-serif;color:#17181b"><div dir="rtl" style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;border-top:4px solid #f7931a;padding:22px 24px;line-height:1.9;text-align:right"><h1 style="font-size:20px;margin:0 0 10px">${H(title)}</h1>${inner}</div></body></html>`;

/* an issue is used only if it is whole; a link in it can only be a page of the site */
export function readIssue(j, now = Date.now()) {
  if (!j || typeof j !== 'object' || !/^\d{4}-\d\d-\d\d$/.test(j.id || '')) return null;
  const age = now - Date.parse(j.id + 'T12:00:00Z'); if (!(age >= 0 && age < 6.5 * 864e5)) return null;
  const two = x => x && typeof x.fa === 'string' && x.fa && typeof x.ckb === 'string' && x.ckb, path = u => typeof u === 'string' && /^\/[a-z0-9][a-z0-9\/_-]{0,150}\/$/.test(u) && !u.includes('//');
  const items = (Array.isArray(j.items) ? j.items : []).filter(x => x && path(x.u) && two(x.t) && two(x.d) && (x.k === undefined || path(x.k))).slice(0, 6); if (!items.length) return null;
  return { id: j.id, items, tool: j.tool && path(j.tool.u) && two(j.tool.t) && two(j.tool.d) && (j.tool.k === undefined || path(j.tool.k)) ? j.tool : null, hub: j.hub && path(j.hub.k) ? j.hub.k : null, quote: two(j.quote) ? j.quote : null };
}
export function issueMail(env, is, l, stop) {
  const w = W[l], site = env.SITE_ORIGIN || 'https://entekhab.net', at = x => site + (l === 'ckb' && x.k || x.u), off = `${site}/me/#ek_nlstop=${stop}`;
  const A = 'color:#17181b;text-decoration:none', B = 'color:#a85f00;font-size:14px;font-weight:700', it = is.items;
  const html = page(l, w.t, `<p style="margin:0 0 6px">${H(w.hi)}</p>` +
    it.map(x => `<div style="border-top:1px solid #eee;padding:14px 0 12px"><h2 style="font-size:16px;margin:0 0 4px;line-height:1.7"><a href="${H(at(x))}" style="${A}">${H(x.t[l])}</a></h2><p style="margin:0 0 6px;font-size:14px;color:#444">${H(x.d[l])}</p><a href="${H(at(x))}" style="${B}">${H(w.read)}</a>${x.m ? `<span style="font-size:12px;color:#777"> · ${H(w.min(dig(x.m, l)))}</span>` : ''}</div>`).join('') +
    `<p style="margin:4px 0 18px"><a href="${H(at({ u: '/learn/articles/', k: is.hub }))}" style="display:inline-block;background:#f7931a;color:#1b0d00;text-decoration:none;font-weight:700;padding:9px 18px;border-radius:10px">${H(w.all)}</a></p>` +
    (is.tool ? `<div style="background:#fff7ec;border-radius:12px;padding:14px 16px;margin:0 0 14px"><div style="font-size:12px;color:#a85f00;font-weight:700">${H(w.tool)}</div><div style="font-size:16px;font-weight:700">${H(is.tool.t[l])}</div><p style="margin:2px 0 6px;font-size:14px;color:#444">${H(is.tool.d[l])}</p><a href="${H(at(is.tool))}" style="${B}">${H(w.open)}</a></div>` : '') +
    (is.quote ? `<div style="border-right:3px solid #f7931a;padding:2px 14px;margin:0 0 14px"><div style="font-size:12px;color:#777">${H(w.quote)}</div><p style="margin:2px 0;font-size:15px">${H(is.quote[l])}</p><div style="font-size:12px;color:#777">${H(w.by)}</div></div>` : '') +
    `<p style="font-size:12px;color:#777;margin:14px 0 0;border-top:1px solid #eee;padding-top:10px">${H(w.fine)}<br>${H(w.why)} <a href="${H(off)}" style="color:#777">${H(w.stop)}</a></p>`);
  const text = [w.t, '', w.hi, '', ...it.flatMap(x => [x.t[l], x.d[l], at(x), '']), ...(is.tool ? [w.tool + ': ' + is.tool.t[l], is.tool.d[l], at(is.tool), ''] : []), ...(is.quote ? [is.quote[l], w.by, ''] : []), w.fine, w.why, w.stop + ': ' + off, ''].join('\n');
  return { subject: `${w.t}: ${it[0].t[l]}`, html, text };
}
const codeMail = (l, c) => ({ subject: W[l].cs(c), text: `${W[l].ct}\n\n${c}\n\n${W[l].ci}\n`, html: page(l, W[l].ch, `<p>${H(W[l].ct)}</p><p dir="ltr" style="font-size:30px;letter-spacing:8px;font-weight:700;text-align:center;margin:18px 0">${c}</p><p style="font-size:13px;color:#666">${H(W[l].ci)}</p>`) });

/* every mail of the service is counted, whoever sends it: the newsletter reads the day's and the month's number before it takes its share */
const dayOf = t => new Date(t).toISOString().slice(0, 10);
export const count = (env, n, nl) => env.DB.batch([['mail:' + dayOf(Date.now())], ['mail:' + dayOf(Date.now()).slice(0, 7)], ...(nl ? [['news:' + dayOf(Date.now())]] : [])].map(([k]) => env.DB.prepare('INSERT INTO al_meta(k,n) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET n=n+?2').bind(k, n)));
const read = async (env, k) => ((await env.DB.prepare('SELECT n FROM al_meta WHERE k=?1').bind(k).first()) || { n: 0 }).n;
export async function room(env, now = Date.now()) {
  const d = dayOf(now), x = new Date(now), left = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate() - x.getUTCDate();
  const day = await read(env, 'mail:' + d), month = await read(env, 'mail:' + d.slice(0, 7)), mine = await read(env, 'news:' + d);
  return Math.max(0, Math.min(NL.run, NL.day - mine, NL.quotaDay - NL.spare - day, NL.quotaMonth - month - NL.alertsDay * left));
}
const post = (env, path, body, idem) => fetch('https://api.resend.com/' + path, { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_KEY, 'content-type': 'application/json', 'idempotency-key': idem }, body: JSON.stringify(body) }).catch(() => null);

export async function run(S, env) {                  // called by the clock: one share of this week's issue
  if (!newsOn(env)) return 'off';
  await env.DB.prepare("DELETE FROM al_meta WHERE (k LIKE 'mail:%' OR k LIKE 'news:%') AND substr(k,6) < ?1").bind(dayOf(Date.now() - 62 * 864e5).slice(0, 7)).run();
  const n = await room(env); if (!n) return 'no room';
  const site = env.SITE_ORIGIN || 'https://entekhab.net', r = await fetch(site + '/data/newsletter.json?t=' + dayOf(Date.now()), { cf: { cacheTtl: 300 } }).catch(() => null), is = r && r.ok ? readIssue(await r.json().catch(() => null)) : null;
  if (!is) return 'no issue ' + (r ? r.status : 'no answer');
  const rows = (await env.DB.prepare('SELECT id,box,lang,last FROM nl_subs WHERE last<?1 ORDER BY last,created LIMIT ?2').bind(is.id, n).all()).results, go = [];
  for (const x of rows) { const o = await S.open(env, 'news', x.id, x.box).then(JSON.parse).catch(() => null); if (o) go.push([x, o]); }
  if (!go.length) return 'all sent';
  const mark = (x, v) => env.DB.prepare('UPDATE nl_subs SET last=?2 WHERE id=?1').bind(x.id, v), api = env.API_ORIGIN || 'https://api.entekhab.net';
  await env.DB.batch(go.map(([x]) => mark(x, is.id)));                              // marked first: whatever breaks after this, nobody gets an issue twice
  const a = await post(env, 'emails/batch', go.map(([x, o]) => { const m = issueMail(env, is, W[x.lang] ? x.lang : 'fa', o.stop); return { from: env.NEWS_FROM, to: [o.to], subject: m.subject, html: m.html, text: m.text, headers: { 'List-Unsubscribe': `<${api}/v1/news/unsub?t=${o.stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }; }), (await sha256hex('nl|' + is.id + '|' + go.map(([x]) => x.id).join())).slice(0, 40));
  if (a && !a.ok) { console.error('newsletter refused', a.status); await env.DB.batch(go.map(([x]) => mark(x, x.last))); return 'refused'; }
  await count(env, go.length, true); return go.length;
}

export async function news(S, req, env, url, h) {
  const path = url.pathname, method = req.method, out = (o, st) => h.reply(req, env, o, st);
  const leave = async t => { if (await S.limited(env, 'nl-stop', h.ipOf(req), 60, 3600)) throw new h.Fail(429, 'slow_down'); if (TOK.test(t)) await env.DB.prepare('DELETE FROM nl_subs WHERE sh=?1').bind(await sha256hex('nlstop|' + t)).run(); return out({ ok: true }); };
  if (path === '/v1/news/unsub') {
    const t = url.searchParams.get('t') || '';
    if (method === 'GET') return new Response(null, { status: 302, headers: { location: `${env.SITE_ORIGIN || 'https://entekhab.net'}/me/#ek_nlstop=${TOK.test(t) ? t : ''}`, ...SEC } });
    if (method === 'POST') return leave(t);
  }
  const full = async () => (await env.DB.prepare('SELECT COUNT(*) AS n FROM nl_subs').first()).n >= NL.max;
  if (path === '/v1/news' && method === 'GET') return out({ on: newsOn(env), full: newsOn(env) && await full() });
  if (method !== 'POST') throw new h.Fail(404, 'not_found');
  if (!h.origins.includes(req.headers.get('origin'))) throw new h.Fail(403, 'bad_origin');
  const b = await h.body(req);
  if (path === '/v1/news/stop') return leave(String(b.t || ''));
  if (path === '/v1/news/start') {
    if (!newsOn(env)) throw new h.Fail(404, 'off');
    const to = String(b.email || '').trim().toLowerCase(), lang = b.lang === 'ckb' ? 'ckb' : 'fa';
    if (to.length > 254 || !/^[^\s@<>()",;:\\[\]]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/.test(to)) throw new h.Fail(400, 'bad_email');
    if (await full()) throw new h.Fail(409, 'full');
    if (await S.limited(env, 'nl-ip', h.ipOf(req), 5, 86400) || await S.limited(env, 'nl-to', to, 3, 86400) || await S.limited(env, 'nl-all', 'all', NL.codes, 86400)) throw new h.Fail(429, 'slow_down');
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'), salt = randId(12), m = codeMail(lang, code);
    const flow = await S.newFlow(env, 'news', { salt, ch: await sha256hex(salt + code), to: await S.seal(env, 'news', 'c:' + salt, to), lang }, 600);
    const r = await post(env, 'emails', { from: env.NEWS_FROM, to: [to], ...m, headers: { 'Auto-Submitted': 'auto-generated' } }, (await sha256hex('nlc|' + flow)).slice(0, 40));
    if (!r || !r.ok) { console.error('newsletter code refused', r ? r.status : 'no answer'); throw new h.Fail(502, 'mail_failed'); }
    await count(env, 1); return out({ flow, to: maskEmail(to) });
  }
  if (path === '/v1/news/confirm') {
    const id = String(b.flow || ''), code = String(b.code || '').trim();
    if (await S.limited(env, 'nl-code-ip', h.ipOf(req), 30, 86400) || await S.limited(env, 'nl-code', id, 5, 700)) { await S.takeFlow(env, id, 'news'); throw new h.Fail(429, 'slow_down'); }
    const r = await env.DB.prepare("SELECT data,expires FROM flows WHERE id=?1 AND kind='news'").bind(id).first(), f = r && r.expires > Date.now() ? JSON.parse(r.data) : null;
    if (!f) throw new h.Fail(410, 'expired');
    if (!/^\d{6}$/.test(code) || !same(await sha256hex(f.salt + code), f.ch)) throw new h.Fail(400, 'bad_code');
    if (!await S.takeFlow(env, id, 'news')) throw new h.Fail(410, 'expired');
    const to = await S.open(env, 'news', 'c:' + f.salt, f.to), nid = randId(12), st = randId(24);
    await env.DB.prepare("INSERT INTO nl_subs(id,kh,sh,box,lang,created,last) VALUES(?1,?2,?3,?4,?5,?6,'') ON CONFLICT(kh) DO UPDATE SET lang=excluded.lang")
      .bind(nid, await sha256hex((env.DATA_KEY || '') + '|nl|' + to), await sha256hex('nlstop|' + st), await S.seal(env, 'news', nid, JSON.stringify({ to, stop: st })), f.lang, Date.now()).run();
    return out({ ok: true, to: maskEmail(to) });
  }
  throw new h.Fail(404, 'not_found');
}
