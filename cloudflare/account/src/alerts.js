/* entekhab.net — the chart's alerts of a signed-in person, delivered to their private inbox in «فضای من» and to their own e-mail.
   Author: Omid Dabbaghchi Mokri.

   Part of the account service (index.js hands it every /v1/alerts call). Nothing arrives here unless the person ticks one of the
   two places on an alert.
     rules     the ticked alerts, sealed (AES-256-GCM, the service's secret). The checking service on Omid's server (server/alerts)
               is given what it has to check and a random name for it: no account, no address, no alert name, no message.
     events    what fired: one row per firing, its name built from the alert, its version and the candle. The page and the server may
               both report the same firing; the second one meets the first one's row and does nothing.
     address   one per account, sealed, used only after the person typed the six digits sent to it. Every mail carries a stop link
               that works without signing in and deletes the address.
   A mail's words are this file's; what comes from the alert is reduced to letters, digits and a few signs (plain), so nothing in it can
   become a link. A mail goes only to the confirmed address of the account the alert belongs to.
   The checking service signs each call with the key it already has for browser notifications (its public half is below). */
import { randId, sha256hex, unb64u, enc, same, maskEmail, SEC } from './util.js';
import { count } from './news.js';

export const LIM = { rules: 50, inbox: 200, dayEvents: 300, dayMail: 20, putDay: 400, ruleBytes: 4096, page: 120, all: 3000 };
const SERVER_KEY = 'BDtusigAVdRG9TtJUaSu5AH6sCxY8O32OU45hI8ackgvtmRbcVHh-ZqS2K5kIuLO4wUohxrJ_drIzru0shSm3Mg';
const FRESH = 30 * 60e3;            // a firing older than this goes to the inbox only: no mail about yesterday's price
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const num = (v, lo = -1e15, hi = 1e15) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined;

/* words that came from the alert, made harmless for a mail: letters, digits, spaces and a few signs; a dot only inside a number.
   No slash, colon, @ or dotted word is left, so no mail program can turn any of it into a link. */
export function plain(s, n) {
  s = String(s == null ? '' : s).normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\r\n\t\u00a0\u202f]+/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N} \u200c.,،٫٬·+\-−–%٪×<>=()↗↘?!؟«»_]/gu, ' ');
  s = s.replace(/\./g, (d, i) => /\p{N}/u.test(s[i - 1] || '') && /\p{N}/u.test(s[i + 1] || '') ? '.' : ' ')
    .replace(/(\p{N}+\.\p{N}+)(\.\p{N}+)+/gu, '$1').replace(/_/g, ' ').replace(/ {2,}/g, ' ').trim();
  return [...s].slice(0, n).join('').trim();
}

const SYM = /^[A-Z0-9][A-Z0-9_]{0,23}$/, TF = /^\d{1,3}[mhdw]$/, AID = /^[A-Za-z0-9_-]{1,40}$/, OP = /^[a-z]{2,6}$/, NAME = /^[A-Za-z0-9_.:-]{1,60}$/;
const MODES = ['once', 'bar', 'close', 'every'], KINDS = ['price', 'range', 'move', 'draw', 'ind', 'multi', 'our'];
/* only the fields the checks need, each one checked */
export function cleanRule(a) {
  if (!isObj(a) || !AID.test(a.id || '') || !SYM.test(a.sym || '') || !KINDS.includes(a.k)) return null;
  const o = { id: a.id, sym: a.sym, k: a.k, mode: MODES.includes(a.mode) ? a.mode : 'once', from: Math.floor(num(a.from, 1.6e12, 4e12) || num(a.at, 1.6e12, 4e12) || Date.now()) };
  if (typeof a.c === 'string' && OP.test(a.c)) o.c = a.c;
  for (const k of ['v', 'v2', 'base', 'px']) if (num(a[k]) !== undefined) o[k] = a[k];
  if (num(a.nb, 1, 500)) o.nb = Math.floor(a.nb);
  if (num(a.exp, 1.6e12, 4e12)) o.exp = Math.floor(a.exp);
  for (const k of ['tf', 'btf']) if (typeof a[k] === 'string' && TF.test(a[k])) o[k] = a[k];
  if (a.rt) o.rt = 1; if (a.lg) o.lg = 1;
  if (o.k === 'multi') { if (typeof a.expr !== 'string' || !a.expr || a.expr.length > 600 || !o.tf) return null; o.expr = a.expr; }
  if (o.k === 'ind' || o.k === 'our') {
    const x = a.ind; if (!isObj(x) || !o.tf) return null; const y = {};
    for (const k of ['id', 'def', 'k', 'k2', 'ma']) { if (typeof x[k] === 'string' && NAME.test(x[k])) y[k] = x[k]; else if (k === 'k' && num(x[k], 0, 999) !== undefined) y[k] = x[k]; }
    for (const k of ['len', 'len2']) if (num(x[k], 1, 500)) y[k] = Math.floor(x[k]);
    if (isObj(x.p)) { const p = {}; for (const k of Object.keys(x.p).slice(0, 60)) { const v = x.p[k]; if (NAME.test(k) && k !== '__proto__' && (typeof v === 'boolean' || num(v) !== undefined || (typeof v === 'string' && v.length <= 60))) p[k] = v; } y.p = p; }
    o.ind = y;
  }
  if (o.k === 'draw') {
    const q = a.d; if (!isObj(q) || !['hline', 'hray', 'trend', 'ray', 'ext', 'channel'].includes(q.k) || !Array.isArray(q.pts)) return null;
    const pts = q.pts.slice(0, 3).map(z => isObj(z) && num(z.t, 0, 1e11) !== undefined && num(z.p) !== undefined ? { t: z.t, p: z.p } : null);
    if (!pts.length || pts.includes(null)) return null;
    o.d = { id: 'd', k: q.k, pts, s: { l: q.s && q.s.l ? 1 : 0, r: q.s && q.s.r ? 1 : 0 } }; o.did = 'd'; o.dk = q.k;
  }
  if (['price', 'range', 'move'].includes(o.k) && o.v === undefined) return null;
  if (o.k === 'range' && o.v2 === undefined) return null;
  return o;
}
const cleanTz = z => { try { if (typeof z === 'string' && z.length < 50) { new Intl.DateTimeFormat('en', { timeZone: z }); return z; } } catch (e) { } return 'UTC'; };
const cleanLang = l => ['fa', 'ckb', 'en'].includes(l) ? l : 'en';

/* ------------------------------------------------------------------------------------------------ the mails */
const W = {
  fa: {
    dir: 'rtl', at: 'زمان', price: 'قیمت', cond: 'شرط', name: 'نام هشدار', note: 'یادداشت تو', open: 'باز کردن چارت', box: 'صندوق هشدارها در «فضای من»',
    sub: s => `هشدار ${s}`, head: s => `هشدارت روی ${s} زده شد`, fine: 'این فقط خبر رسیدن به شرطی است که خودت گذاشته‌ای، نه پیشنهاد خرید یا فروش.',
    why: 'این ایمیل را گرفتی چون برای این هشدار، ایمیل را روشن کرده‌ای.', stop: 'قطع همهٔ ایمیل‌های هشدار',
    cSub: c => `${c} کد تأیید ایمیل هشدارهای انتخاب`, cHead: 'کد تأیید ایمیل', cText: 'این کد را در سایت انتخاب وارد کن تا هشدارهایت به این ایمیل برسد. کد تا ۱۰ دقیقه کار می‌کند.', cIgn: 'اگر تو نخواسته‌ای، کاری نکن و کد را به کسی نده. بدون آن هیچ هشداری به این ایمیل نمی‌آید.',
  },
  ckb: {
    dir: 'rtl', at: 'کات', price: 'نرخ', cond: 'مەرج', name: 'ناوی ئاگاداری', note: 'تێبینیی تۆ', open: 'کردنەوەی چارت', box: 'سندووقی ئاگادارییەکان لە «بۆشاییی من»',
    sub: s => `ئاگاداریی ${s}`, head: s => `ئاگادارییەکەت لەسەر ${s} لێی دا`, fine: 'ئەمە تەنها هەواڵی گەیشتن بەو مەرجەیە کە خۆت داتناوە، نەک پێشنیاری کڕین یان فرۆشتن.',
    why: 'ئەم ئیمەیڵەت پێ گەیشت چونکە بۆ ئەم ئاگادارییە ئیمەیڵت داگیرساندووە.', stop: 'ڕاگرتنی هەموو ئیمەیڵەکانی ئاگاداری',
    cSub: c => `${c} کۆدی پشتڕاستکردنەوەی ئیمەیڵی ئاگادارییەکانی ئینتخاب`, cHead: 'کۆدی پشتڕاستکردنەوەی ئیمەیڵ', cText: 'ئەم کۆدە لە ماڵپەڕی ئینتخاب بنووسە تا ئاگادارییەکانت بگەنە ئەم ئیمەیڵە. کۆدەکە تا ١٠ خولەک کار دەکات.', cIgn: 'ئەگەر تۆ داوات نەکردووە، هیچ مەکە و کۆدەکە بە کەس مەدە. بەبێ ئەوە هیچ ئاگادارییەک بۆ ئەم ئیمەیڵە نایەت.',
  },
  en: {
    dir: 'ltr', at: 'Time', price: 'Price', cond: 'Condition', name: 'Alert name', note: 'Your note', open: 'Open the chart', box: 'Your alert inbox in My space',
    sub: s => `Alert on ${s}`, head: s => `Your alert on ${s} went off`, fine: 'This only says that a condition you set was met. It is not advice to buy or sell.',
    why: 'You get this mail because you turned e-mail on for this alert.', stop: 'Stop all alert e-mails',
    cSub: c => `${c} is your Entekhab alert e-mail code`, cHead: 'Confirm your e-mail', cText: 'Type this code on entekhab.net to get your alerts at this address. It works for 10 minutes.', cIgn: 'If you did not ask for this, do nothing and give the code to nobody. Without it no alert is ever sent here.',
  },
};
const H = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const symName = s => plain(s.replace(/_PERP$/, 'USDT.P').replace('.', ' ').replace(/^IR_/, ''), 30).replace(/ P$/, ' perpetual');
export function priceText(v) {
  if (!(typeof v === 'number' && Number.isFinite(v))) return '';
  const a = Math.abs(v), d = a >= 100 ? 2 : a >= 10 ? 3 : a >= 1 ? 4 : a > 0 ? Math.min(10, Math.ceil(-Math.log10(a)) + 3) : 2;
  return v.toLocaleString('en-US', { maximumFractionDigits: d });
}
function when(t, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} (${tz.replace(/_/g, ' ')})`;
}
function frame(w, lang, title, inner) {
  return `<!doctype html><html lang="${lang}" dir="${w.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#f4f4f2;padding:20px 10px;font-family:Vazirmatn,Tahoma,Segoe UI,Arial,sans-serif;color:#17181b"><div dir="${w.dir}" style="max-width:520px;margin:0 auto;background:#fff;border-radius:14px;border-top:4px solid #f7931a;padding:22px 24px;line-height:1.8;text-align:${w.dir === 'rtl' ? 'right' : 'left'}"><h1 style="font-size:18px;margin:0 0 12px">${H(title)}</h1>${inner}</div></body></html>`;
}
export function alertMail(env, e, lang, tz, stop) {
  const w = W[lang], site = env.SITE_ORIGIN || 'https://entekhab.net', s = e.sn || symName(e.sym);
  const chart = `${site}/market/#chart=${encodeURIComponent(e.sym)}${e.tf ? '&tf=' + e.tf : ''}`, box = `${site}/me/#alerts`, off = `${site}/me/#ek_alstop=${stop}`;
  const rows = [[w.cond, plain(e.ct, 220)], [w.price, priceText(e.p), 1], [w.at, when(e.t, tz), 1], [w.name, plain(e.nm, 60)], [w.note, plain(e.msg, 160)]].filter(r => r[1]);
  const text = `${w.head(s)}\n\n${rows.map(r => r[0] + ': ' + r[1]).join('\n')}\n\n${w.open}: ${chart}\n${w.box}: ${box}\n\n${w.fine}\n${w.why}\n${w.stop}: ${off}\n`;
  const html = frame(w, lang, w.head(s), `<table role="presentation" style="border-collapse:collapse;width:100%;font-size:15px">${rows.map(r => `<tr><td style="padding:4px 0;color:#666;white-space:nowrap;vertical-align:top;padding-inline-end:14px">${H(r[0])}</td><td style="padding:4px 0;font-weight:600"${r[2] ? '><bdi dir="ltr">' + H(r[1]) + '</bdi>' : '>' + H(r[1])}</td></tr>`).join('')}</table>` +
    `<p style="margin:18px 0"><a href="${H(chart)}" style="display:inline-block;background:#f7931a;color:#1b0d00;text-decoration:none;font-weight:700;padding:9px 18px;border-radius:10px">${H(w.open)}</a></p><p style="font-size:13px;margin:0 0 6px"><a href="${H(box)}" style="color:#a85f00">${H(w.box)}</a></p><p style="font-size:12px;color:#777;margin:14px 0 0;border-top:1px solid #eee;padding-top:10px">${H(w.fine)}<br>${H(w.why)} <a href="${H(off)}" style="color:#777">${H(w.stop)}</a></p>`);
  return { subject: w.sub(s), text, html };
}
function codeMail(lang, code) {
  const w = W[lang];
  return { subject: w.cSub(code), text: `${w.cText}\n\n${code}\n\n${w.cIgn}\n`, html: frame(w, lang, w.cHead, `<p>${H(w.cText)}</p><p dir="ltr" style="font-size:30px;letter-spacing:8px;font-weight:700;text-align:center;margin:18px 0">${code}</p><p style="font-size:13px;color:#666">${H(w.cIgn)}</p>`) };
}
/* one way out: Resend's API. Never writes an address, a subject or the provider's answer into the logs. */
async function send(env, to, m, idem, stop) {
  const headers = stop ? { 'List-Unsubscribe': `<${env.API_ORIGIN || 'https://api.entekhab.net'}/v1/alerts/unsub?t=${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click', 'Auto-Submitted': 'auto-generated' } : { 'Auto-Submitted': 'auto-generated' };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_KEY, 'content-type': 'application/json', 'idempotency-key': idem },
    body: JSON.stringify({ from: env.ALERT_FROM, to: [to], subject: m.subject, text: m.text, html: m.html, headers }),
  }).catch(() => null);
  if (!r || !r.ok) console.error('alert mail refused', r ? r.status : 'no answer'); else await count(env, 1).catch(() => null);
  return !!(r && r.ok);
}
export const mailOn = env => !!(env.RESEND_KEY && env.ALERT_FROM);

/* ------------------------------------------------------------------------------------------------ storage */
const box = (S, env, k, o) => S.seal(env, 'alerts', k, JSON.stringify(o));
async function unbox(S, env, k, b) { try { return b == null ? null : JSON.parse(await S.open(env, 'alerts', k, b)); } catch (e) { return null; } }
/* every change of the rules takes the next number and writes it in the same transaction, so the checking service, which asks for what
   came after the last number it saw, can never step over one */
const REV = "(SELECT n FROM al_meta WHERE k='rev')";
const change = (env, list) => env.DB.batch([env.DB.prepare("INSERT INTO al_meta(k,n) VALUES('rev',1) ON CONFLICT(k) DO UPDATE SET n=n+1"), ...list]);
const tomb = (env, uid, aid, fired) => env.DB.prepare(`UPDATE al_rules SET box=NULL, upd=${REV}, t=?3, h=?4 WHERE user_id=?1 AND aid=?2 AND box IS NOT NULL`).bind(uid, aid, Date.now(), fired ? 'fired' : '');

export async function forget(env, uid) {            // the account is deleted: nothing of it stays; the server is told to drop the rules
  await change(env, [
    env.DB.prepare('DELETE FROM al_events WHERE user_id=?1').bind(uid), env.DB.prepare('DELETE FROM al_mail WHERE user_id=?1').bind(uid),
    env.DB.prepare(`UPDATE al_rules SET box=NULL, upd=${REV}, t=?2, h='', aid=ref, user_id='' WHERE user_id=?1`).bind(uid, Date.now()),
  ]);
}
export async function join(env, into, from) {        // two accounts of one person become one
  await env.DB.batch([
    env.DB.prepare('UPDATE OR IGNORE al_rules SET user_id=?1 WHERE user_id=?2').bind(into, from), env.DB.prepare('UPDATE OR IGNORE al_events SET user_id=?1 WHERE user_id=?2').bind(into, from),
    env.DB.prepare('UPDATE OR IGNORE al_mail SET user_id=?1 WHERE user_id=?2').bind(into, from),
  ]);
}
export async function sweep(env) {
  const now = Date.now(); const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM al_rules WHERE box IS NOT NULL AND exp>0 AND exp<?1').bind(now).first();
  if (r && r.n) await change(env, [env.DB.prepare(`UPDATE al_rules SET box=NULL, upd=${REV}, t=?1, h='' WHERE box IS NOT NULL AND exp>0 AND exp<?1`).bind(now)]);
  await env.DB.batch([env.DB.prepare('DELETE FROM al_rules WHERE box IS NULL AND t<?1').bind(now - 7 * 864e5), env.DB.prepare('DELETE FROM al_events WHERE t<?1 OR (box IS NULL AND t<?2)').bind(now - 90 * 864e5, now - 36e5)]);
}

/* one firing: row first, then the mail. row: the rule's row; a: its opened box; e: {s, t, p, late} */
async function ingest(S, env, row, a, e) {
  const uid = row.user_id, now = Date.now(), t = Math.min(num(e.t, 1.6e12, 4e12) || now, now), late = !!e.late || now - t > FRESH, ek = `${row.aid}.${row.gen}.${late ? 'l' : ''}${e.s}`;
  if (a.r.exp && t > a.r.exp) return 'expired';
  const old = await env.DB.prepare('SELECT mail,box FROM al_events WHERE user_id=?1 AND ek=?2').bind(uid, ek).first();
  if (old && old.mail !== 1) return 'known';                      // 1: the mail was to go and nobody knows if it went; it is asked for again under the same name
  if (!old) {
    if (a.r.mode === 'every' && await env.DB.prepare('SELECT 1 FROM al_events WHERE user_id=?1 AND aid=?2 AND t>?3 AND t<?4').bind(uid, row.aid, t - 90e3, t + 90e3).first()) return 'known';
    if (await S.limited(env, 'al-ev', uid, LIM.dayEvents, 86400)) return 'limit';
    const it = { sym: a.r.sym, sn: a.sn, tf: a.r.tf || a.r.btf, ct: a.ct, nm: a.nm, msg: a.msg, p: num(e.p), t };
    const wants = !!(row.dest & 2) && mailOn(env) && !late;
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO al_events(user_id,ek,aid,t,box,seen,hid,late,mail) VALUES(?1,?2,?3,?4,?5,0,?6,?7,?8)')
      .bind(uid, ek, row.aid, t, await box(S, env, 'e:' + ek, it), row.dest & 1 ? 0 : 1, late ? 1 : 0, wants ? 1 : 0).run();
    if (!ins.meta.changes) return 'known';
    await env.DB.prepare('DELETE FROM al_events WHERE user_id=?1 AND ek IN (SELECT ek FROM al_events WHERE user_id=?1 ORDER BY t DESC LIMIT -1 OFFSET ?2)').bind(uid, LIM.inbox).run();
    if (a.r.mode === 'once' && !late) await change(env, [tomb(env, uid, row.aid, true)]);
    if (!wants) return 'kept';
  }
  const it = await unbox(S, env, 'e:' + ek, old ? old.box : (await env.DB.prepare('SELECT box FROM al_events WHERE user_id=?1 AND ek=?2').bind(uid, ek).first() || {}).box);
  let st = 4;                                                       // 2 sent · 3 over today's limit · 4 not sent
  const m = await env.DB.prepare('SELECT box,eh FROM al_mail WHERE user_id=?1').bind(uid).first(), who = m && await unbox(S, env, 'm:' + m.eh, m.box);
  if (it && who && now - t < FRESH) {
    if (!old && (await S.limited(env, 'al-mail', uid, LIM.dayMail, 86400) || await S.limited(env, 'al-mail-all', 'all', +env.ALERT_DAILY || 80, 86400))) st = 3;
    else if (await send(env, who.to, alertMail(env, it, who.lang, who.tz, who.stop), (await sha256hex('al|' + uid + '|' + ek)).slice(0, 40), who.stop)) st = 2;
  }
  await env.DB.prepare('UPDATE al_events SET mail=?3 WHERE user_id=?1 AND ek=?2').bind(uid, ek, st).run();
  return st === 2 ? 'mailed' : 'kept';
}

/* ------------------------------------------------------------------------------------------------ the checking service's calls */
async function signed(req, env, url, text) {
  const ts = +req.headers.get('x-ek-t'), sig = req.headers.get('x-ek-s') || '';
  if (!(Math.abs(Date.now() - ts) < 300e3) || !/^[A-Za-z0-9_-]{86}$/.test(sig)) return false;
  const k = await crypto.subtle.importKey('raw', unb64u(env.ALERT_SERVER_KEY || SERVER_KEY), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, unb64u(sig), enc.encode(`ek-alerts-1\n${url.pathname}\n${ts}\n${await sha256hex(text)}`));
}
async function machine(S, req, env, url, out) {
  const text = await req.text(); if (text.length > 200000 || !await signed(req, env, url, text)) return out({ error: 'bad_signature' }, 403);
  let b; try { b = JSON.parse(text); } catch (e) { return out({ error: 'bad_json' }, 400); }
  if (url.pathname === '/v1/alerts/jobs') {
    const since = num(b.since, 0) || 0, st = isObj(b.st) ? JSON.stringify(b.st).slice(0, 60000) : '{}';
    await env.DB.prepare("INSERT INTO al_meta(k,n,v) VALUES('server',?1,?2) ON CONFLICT(k) DO UPDATE SET n=?1, v=CASE WHEN ?2='{}' THEN v ELSE ?2 END").bind(Date.now(), st).run();
    const r = (await env.DB.prepare(`SELECT ref,gen,box,upd FROM al_rules WHERE upd>?1 ${since ? '' : 'AND box IS NOT NULL'} ORDER BY upd LIMIT ?2`).bind(since, LIM.page).all()).results, rules = [];
    for (const x of r) { const o = await unbox(S, env, 'r:' + x.ref, x.box); if (!o) { rules.push({ r: x.ref }); continue; } const { id, ...a } = o.r; rules.push({ r: x.ref, g: x.gen, a }); }
    for (const x of (Array.isArray(b.no) ? b.no : []).slice(0, 50)) if (typeof x === 'string') await env.DB.prepare('UPDATE al_rules SET no=1 WHERE ref=?1').bind(x).run();      // a condition only the open page can read
    return out({ rules, rev: r.length ? r[r.length - 1].upd : since, more: r.length === LIM.page });
  }
  const res = [];
  for (const e of (Array.isArray(b.ev) ? b.ev : []).slice(0, 20)) {
    if (!isObj(e) || typeof e.r !== 'string' || !/^[a-z]\d{0,12}$/.test(e.s || '')) { res.push('bad'); continue; }
    const row = await env.DB.prepare('SELECT user_id,aid,gen,dest,ref,box FROM al_rules WHERE ref=?1').bind(e.r).first(), a = row && row.gen === e.g ? await unbox(S, env, 'r:' + row.ref, row.box) : null;
    if (!a) { res.push('gone'); continue; }                        // switched off meanwhile, or the page told us first
    res.push(await ingest(S, env, row, a, e));
  }
  return out({ res });
}

/* ------------------------------------------------------------------------------------------------ the person's calls */
export async function alerts(S, req, env, url, h) {      // h: { reply, body, mustWho, ipOf, Fail }
  const path = url.pathname, method = req.method, out = (o, st) => h.reply(req, env, o, st);
  if (method === 'POST' && (path === '/v1/alerts/jobs' || path === '/v1/alerts/fired')) return machine(S, req, env, url, out);

  /* the stop link: from the mail program itself (one click, RFC 8058), or from the page the link opens. Knows only the link's own secret */
  if (path === '/v1/alerts/unsub') {
    const t = url.searchParams.get('t') || '';
    if (method === 'GET') return new Response(null, { status: 302, headers: { location: `${env.SITE_ORIGIN || 'https://entekhab.net'}/me/#ek_alstop=${/^[A-Za-z0-9_-]{32}$/.test(t) ? t : ''}`, ...SEC } });
    if (method === 'POST') { if (await S.limited(env, 'al-stop', h.ipOf(req), 60, 3600)) throw new h.Fail(429, 'slow_down'); await stop(t); return out({ ok: true }); }
  }
  async function stop(t) { if (/^[A-Za-z0-9_-]{32}$/.test(t)) await env.DB.prepare('DELETE FROM al_mail WHERE sh=?1').bind(await sha256hex('stop|' + t)).run(); }

  const origin = req.headers.get('origin');
  if (method === 'POST' && !h.origins.includes(origin)) throw new h.Fail(403, 'bad_origin');
  if (path === '/v1/alerts/stop' && method === 'POST') { if (await S.limited(env, 'al-stop', h.ipOf(req), 60, 3600)) throw new h.Fail(429, 'slow_down'); await stop(String((await h.body(req)).t || '')); return out({ ok: true }); }

  const uid = (await h.mustWho(req, env)).uid;
  if (path === '/v1/alerts' && method === 'GET') {
    const m = await env.DB.prepare('SELECT box,eh FROM al_mail WHERE user_id=?1').bind(uid).first(), w = m && await unbox(S, env, 'm:' + m.eh, m.box);
    const s = await env.DB.prepare("SELECT n,v FROM al_meta WHERE k='server'").first(), r = await env.DB.prepare('SELECT aid,dest,no FROM al_rules WHERE user_id=?1 AND box IS NOT NULL').bind(uid).all();
    const u = await env.DB.prepare('SELECT COUNT(*) AS n FROM al_events WHERE user_id=?1 AND hid=0 AND seen=0').bind(uid).first(); let v = {}; try { v = JSON.parse(s && s.v || '{}'); } catch (e) { }
    return out({ mail: { can: mailOn(env), to: w ? maskEmail(w.to) : null, day: LIM.dayMail }, server: { seen: s ? s.n : 0, now: Date.now(), ...v }, rules: r.results.map(x => [x.aid, x.dest, x.no]), unread: u.n, max: LIM.rules });
  }
  if (path === '/v1/alerts/inbox' && method === 'GET') {
    const r = await env.DB.prepare('SELECT ek,aid,t,box,seen,late,mail FROM al_events WHERE user_id=?1 AND hid=0 ORDER BY t DESC LIMIT ?2').bind(uid, LIM.inbox).all(), list = [];
    for (const x of r.results) { const o = await unbox(S, env, 'e:' + x.ek, x.box); if (o) list.push({ id: x.ek, aid: x.aid, t: x.t, sym: o.sym, sn: o.sn, tf: o.tf, ct: o.ct, nm: o.nm, msg: o.msg, p: o.p, seen: !!x.seen, late: !!x.late, mail: x.mail }); }
    return out({ list });
  }
  if (method !== 'POST') throw new h.Fail(404, 'not_found');
  const b = await h.body(req);
  if (path === '/v1/alerts/rules') {
    const put = (Array.isArray(b.put) ? b.put : []).slice(0, LIM.rules), del = (Array.isArray(b.del) ? b.del : []).filter(x => typeof x === 'string' && AID.test(x)).slice(0, 100), res = {};
    if (await S.limited(env, 'al-put', uid, LIM.putDay, 86400)) throw new h.Fail(429, 'slow_down');
    if (del.length) await change(env, del.map(x => tomb(env, uid, x, false)));
    let n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM al_rules WHERE user_id=?1 AND box IS NOT NULL').bind(uid).first()).n;
    const all = (await env.DB.prepare('SELECT COUNT(*) AS n FROM al_rules WHERE box IS NOT NULL').first()).n;
    for (const x of put) {
      const a = isObj(x) ? cleanRule(x.a) : null, dest = (x && x.d & 1 ? 1 : 0) | (x && x.d & 2 ? 2 : 0); if (!a || !dest) { if (isObj(x) && isObj(x.a) && AID.test(x.a.id || '')) res[x.a.id] = 'bad'; continue; }
      if (a.exp && a.exp < Date.now()) { res[a.id] = 'expired'; continue; }
      const o = { r: a, sn: plain(x.sn, 40), ct: String(x.ct || '').slice(0, 400), nm: String(x.nm || '').slice(0, 60), msg: String(x.msg || '').slice(0, 300) };
      if (JSON.stringify(o).length > LIM.ruleBytes) { res[a.id] = 'too_big'; continue; }
      const h1 = (await sha256hex(JSON.stringify([o, dest]))).slice(0, 24), was = await env.DB.prepare('SELECT ref,h,gen,box IS NULL AS gone FROM al_rules WHERE user_id=?1 AND aid=?2').bind(uid, a.id).first();
      if (was && was.gone && was.h === 'fired' && was.gen === a.from) { res[a.id] = 'done'; continue; }      // rang already; a page that did not hear of it does not bring it back to life
      if (was && was.h === h1) { res[a.id] = 'same'; continue; }
      if (was && a.from < was.gen) { res[a.id] = 'old'; continue; }                              // a device that still has an older version of it
      if (!was || was.gone) { if (n >= LIM.rules || all >= LIM.all) { res[a.id] = 'full'; continue; } n++; }
      const ref = was ? was.ref : randId(12);
      await change(env, [env.DB.prepare(`INSERT INTO al_rules(user_id,aid,ref,h,gen,dest,exp,box,upd,t) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,${REV},?9) ON CONFLICT(user_id,aid) DO UPDATE SET h=excluded.h,gen=excluded.gen,dest=excluded.dest,exp=excluded.exp,box=excluded.box,upd=excluded.upd,t=excluded.t,no=0`)
        .bind(uid, a.id, ref, h1, a.from, dest, a.exp || 0, await box(S, env, 'r:' + ref, o), Date.now())]);
      res[a.id] = 'ok';
    }
    return out({ res });
  }
  if (path === '/v1/alerts/report') {          // the page rang it: same row as the server's report of the same firing
    const res = [];
    for (const e of (Array.isArray(b.ev) ? b.ev : []).slice(0, 20)) {
      if (!isObj(e) || !AID.test(e.aid || '') || !/^[a-z]\d{0,12}$/.test(e.s || '')) { res.push('bad'); continue; }
      const row = await env.DB.prepare('SELECT user_id,aid,gen,dest,ref,box FROM al_rules WHERE user_id=?1 AND aid=?2').bind(uid, e.aid).first(), a = row && row.gen === e.g ? await unbox(S, env, 'r:' + row.ref, row.box) : null;
      res.push(a ? await ingest(S, env, row, a, e) : 'gone');
    }
    return out({ res });
  }
  if (path === '/v1/alerts/inbox') {
    const ids = x => (Array.isArray(x) ? x : []).filter(z => typeof z === 'string' && z.length <= 90).slice(0, 50), Q = [];
    if (b.read === 'all') Q.push(env.DB.prepare('UPDATE al_events SET seen=1 WHERE user_id=?1').bind(uid)); else for (const x of ids(b.read)) Q.push(env.DB.prepare('UPDATE al_events SET seen=1 WHERE user_id=?1 AND ek=?2').bind(uid, x));
    for (const x of ids(b.unread)) Q.push(env.DB.prepare('UPDATE al_events SET seen=0 WHERE user_id=?1 AND ek=?2').bind(uid, x));
    /* deleted: the words and the price go at once. The bare name of a firing of the last hour stays an hour, so that the same firing, told by the other side, does not come back */
    const gone = 'UPDATE al_events SET box=NULL, hid=1 WHERE user_id=?1';
    if (b.del === 'all') Q.push(env.DB.prepare(gone).bind(uid)); else for (const x of ids(b.del)) Q.push(env.DB.prepare(gone + ' AND ek=?2').bind(uid, x));
    if (b.del) Q.push(env.DB.prepare('DELETE FROM al_events WHERE user_id=?1 AND box IS NULL AND t<?2').bind(uid, Date.now() - 36e5));
    if (Q.length) await env.DB.batch(Q); return out({ ok: true });
  }
  if (path === '/v1/alerts/mail/start') {
    if (!mailOn(env)) throw new h.Fail(404, 'off');
    const to = String(b.email || '').trim().toLowerCase();
    if (to.length > 254 || !/^[^\s@<>()",;:\\[\]]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/.test(to)) throw new h.Fail(400, 'bad_email');
    if (await S.limited(env, 'al-c-user', uid, 5, 86400) || await S.limited(env, 'al-c-ip', h.ipOf(req), 8, 86400) || await S.limited(env, 'al-c-to', to, 3, 86400) || await S.limited(env, 'al-c-all', 'all', +env.ALERT_CODES || 25, 86400)) throw new h.Fail(429, 'slow_down');
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'), salt = randId(12), lang = cleanLang(b.lang);
    const flow = await S.newFlow(env, 'al-mail', { uid, salt, ch: await sha256hex(salt + code), to: await S.seal(env, 'alerts', 'c:' + salt, to), lang, tz: cleanTz(b.tz) }, 600);
    if (!await send(env, to, codeMail(lang, code), (await sha256hex('alc|' + flow)).slice(0, 40))) throw new h.Fail(502, 'mail_failed');
    return out({ flow, to: maskEmail(to) });
  }
  if (path === '/v1/alerts/mail/confirm') {
    const id = String(b.flow || ''), code = String(b.code || '').trim();
    if (await S.limited(env, 'al-code', uid, 20, 86400) || await S.limited(env, 'al-code1', id, 5, 700)) { await S.takeFlow(env, id, 'al-mail'); throw new h.Fail(429, 'slow_down'); }
    const r = await env.DB.prepare("SELECT data,expires FROM flows WHERE id=?1 AND kind='al-mail'").bind(id).first(), f = r && r.expires > Date.now() ? JSON.parse(r.data) : null;
    if (!f || f.uid !== uid) throw new h.Fail(410, 'expired');
    if (!/^\d{6}$/.test(code) || !same(await sha256hex(f.salt + code), f.ch)) throw new h.Fail(400, 'bad_code');
    if (!await S.takeFlow(env, id, 'al-mail')) throw new h.Fail(410, 'expired');
    const to = await S.open(env, 'alerts', 'c:' + f.salt, f.to), eh = randId(9), st = randId(24);
    await env.DB.prepare('INSERT INTO al_mail(user_id,eh,sh,box,created) VALUES(?1,?2,?3,?4,?5) ON CONFLICT(user_id) DO UPDATE SET eh=?2,sh=?3,box=?4,created=?5')
      .bind(uid, eh, await sha256hex('stop|' + st), await box(S, env, 'm:' + eh, { to, lang: f.lang, tz: f.tz, stop: st }), Date.now()).run();
    return out({ to: maskEmail(to) });
  }
  if (path === '/v1/alerts/mail/off') { await env.DB.prepare('DELETE FROM al_mail WHERE user_id=?1').bind(uid).run(); return out({ ok: true }); }
  throw new h.Fail(404, 'not_found');
}
