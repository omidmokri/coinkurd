#!/usr/bin/env python3
"""«تلویزیون انتخاب» — the 24-hour market digest for the YouTube live: once a day it reads the site's own news
(entekhab.net/data/news.json: international crypto and world-market sources only, never the Iranian feeds), groups the
last 24 hours by subject and
  1. writes the digest into the live's description, under a marker line (everything above the marker stays as it is)
  2. posts it to the live chat as a few short messages, like a host of the room, with one line on how to behave there.
Only standard Python. The YouTube access is Omid's own approval (OAuth, 'auth' below); it is kept in a root-only file
and never printed.
  yt_digest.py dry      print what would be posted, post nothing
  yt_digest.py auth     approve access once, on a phone: Google shows a code, you confirm it at google.com/device
  yt_digest.py run      post today's digest (cron, once a day)
"""
import json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone

NEWS = os.environ.get('NEWS_URL', 'https://entekhab.net/data/news.json')
CFG = os.environ.get('YT_CFG', '/etc/entekhab/youtube-oauth.json')        # {"client_id", "client_secret", "refresh_token"}
STATE = os.environ.get('YT_STATE', '/var/lib/entekhab/yt-digest.json')
MARK = '━━━━ خلاصهٔ ۲۴ ساعت بازار · تلویزیون انتخاب ━━━━'
SCOPE = 'https://www.googleapis.com/auth/youtube'   # the YouTube scope Google allows for sign-in on limited devices
UA = {'User-Agent': 'entekhab-tv-digest/1'}

# subjects, in the order Omid named them; the site's categories go under them
GROUPS = [   # (icon, subject, the site's categories, words a headline must hold to count; whole words, \w* = any ending)
    ('🏛', 'نهادها و ETFها', ['etf_institutional'], r'etfs?|funds?|institution\w*|blackrock|fidelity|treasur\w*|strategy|saylor|banks?|inflows?|outflows?|grayscale|msci|asset managers?'),
    ('⚖️', 'قانون و دولت', ['regulation'], r'sec|cftc|laws?|bills?|regulat\w*|courts?|congress|senate|government|bans?|banned|tax|taxes|taxation|policy|lawmakers?|sanctions?|legal\w*|licen[cs]\w*|clarity act|genius act|eu|mica|esma|fca|supervisors?|regulators?'),
    ('⛓', 'داده‌های زنجیره', ['onchain'], r'on-?chain|whales?|miners?|mining|hash\w*|wallets?|address\w*|reserves?|supply|holders?|staking|stakers?|validators?|mempool|fees|dormant'),
    ('🛡', 'امنیت و هک', ['security'], r'hack\w*|exploit\w*|breach\w*|scam\w*|phish\w*|stolen|steal\w*|attack\w*|vulnerab\w*|drain\w*|ransom\w*|fraud\w*|seiz\w*|malware|leak\w*'),
    ('🌍', 'اقتصاد کلان و نرخ بهره', ['w_macro', 'w_rates'], r'inflation|fed|federal reserve|rates?|gdp|jobs?|employment|unemployment|econom\w*|tariffs?|central banks?|ecb|yields?|dollar|cpi|pce|recession|treasur\w*|bonds?'),
    ('📈', 'سهام و کالاها', ['w_stocks', 'w_commod', 'w_trade'], r'stocks?|shares?|earnings|nasdaq|s&p|dow|gold|silver|oil|crude|commodit\w*|index|trade|trading'),
    ('🪙', 'کریپتو و تکنیکال', ['news', 'technical'], r'bitcoin|btc|ether\w*|eth|xrp|solana|sol|bnb|crypto\w*|tokens?|tokeni[sz]\w*|altcoins?|price|rally|support|resistance|stablecoins?'),
]
FA_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']


def fa_digits(s): return str(s).translate(str.maketrans('0123456789', '۰۱۲۳۴۵۶۷۸۹'))


def jalali(dt):
    gy, gm, gd = dt.year, dt.month, dt.day
    g = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    gy2 = gy + 1 if gm > 2 else gy
    days = 355666 + 365 * gy + (gy2 + 3) // 4 - (gy2 + 99) // 100 + (gy2 + 399) // 400 + gd + g[gm - 1]
    jy = -1595 + 33 * (days // 12053); days %= 12053
    jy += 4 * (days // 1461); days %= 1461
    if days > 365: jy += (days - 1) // 365; days = (days - 1) % 365
    jm = 1 + days // 31 if days < 186 else 7 + (days - 186) // 30
    jd = 1 + (days % 31 if days < 186 else (days - 186) % 30)
    return fa_digits(jd) + ' ' + FA_MONTHS[jm - 1] + ' ' + fa_digits(jy)


def get(url, data=None, headers=None, method=None):
    req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})}, method=method)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode() or '{}')


def iranian(x):
    host = urllib.parse.urlparse(x.get('url') or '').hostname or ''
    return host.endswith('.ir') or host.endswith('.ir.')


def clean(t):
    return re.sub(r'\s+', ' ', re.sub(r'[<>]', '', t or '')).strip()


def digest(now=None):
    now = now or time.time()
    n = get(NEWS)
    items = (n.get('items') or []) + ((n.get('world') or {}).get('items') or [])   # never n['regional'] (Iranian feeds)
    seen, by = set(), {}
    for x in items:
        try: t = datetime.fromisoformat(x['date'].replace('Z', '+00:00')).timestamp()
        except Exception: continue
        if not (now - 86400 <= t <= now + 300) or iranian(x): continue
        title = clean(x.get('tfa') or '')
        if not title or title in seen: continue
        seen.add(title)
        by.setdefault(x.get('category'), []).append((t, title, clean(x.get('source')), (x.get('title') or '').lower()))
    out, used = [], set()
    for icon, name, cats, kw in GROUPS:
        L = [y for c in cats for y in by.get(c, [])]
        if not L: continue
        # the feeds' own categories are rough: only headlines that really are about the subject, newest first
        L = sorted([y for y in L if re.search(r'\b(?:' + kw + r')\b', y[3])], reverse=True)
        top = []
        for y in L:
            k = ' '.join(re.findall(r'[a-z0-9]+', y[3])[:4])
            if k in used: continue
            used.add(k); top.append(y[:3])
            if len(top) == 4: break
        if top: out.append((icon, name, len(L), top))
    return out


def description_block(groups, now=None):
    d = jalali(datetime.fromtimestamp(now or time.time(), timezone.utc))
    lines = [MARK, '📅 ' + d + ' · همهٔ خبرها از منابع بین‌المللی', '']
    for icon, name, cnt, L in groups:
        lines.append(f'{icon} {name} ({fa_digits(cnt)} خبر)')
        for _, t, src in L[:3]: lines.append(f'• {t} — {src}')
        lines.append('')
    lines += ['🔎 همهٔ خبرها با اثرشان روی بازار: https://entekhab.net/crypto-news/',
              '📊 بازار زنده با اندیکاتورهای کانال: https://entekhab.net/market/',
              '📣 کانال تلگرام: https://t.me/Coin_Kurd',
              'این خلاصه هر ۲۴ ساعت خودکار نو می‌شود؛ هیچ‌کدام توصیهٔ مالی نیست.']
    s = '\n'.join(lines)
    return s[:3800]


def chat_messages(groups, now=None):
    d = jalali(datetime.fromtimestamp(now or time.time(), timezone.utc))
    total = sum(g[2] for g in groups)
    M = [f'📰 سلام به همه! خلاصهٔ ۲۴ ساعت بازار، {d}: {fa_digits(total)} خبر از منابع بین‌المللی، دسته‌بندی‌شده 👇']
    for icon, name, cnt, L in groups:
        m = f'{icon} {name}: {L[0][1]}'
        if len(L) > 1 and len(m) + len(L[1][1]) + 3 <= 195: m += ' | ' + L[1][1]
        M.append(m[:199])
    M.append('🔎 جزئیات هر خبر و اثرش روی بازار در entekhab.net/crypto-news · تلگرام: t.me/Coin_Kurd')
    M.append('🤝 اینجا جای گفت‌وگوی محترمانه دربارهٔ بازار است؛ تبلیغ، لینک ناشناس و وعدهٔ سود تضمینی را جدی نگیرید و به کسی پول یا کلید کیف‌پول ندهید.')
    return [m[:200] for m in M]


# ---------- YouTube ----------
def cfg():
    with open(CFG) as f: return json.load(f)


def token(c):
    r = get('https://oauth2.googleapis.com/token', urllib.parse.urlencode({
        'client_id': c['client_id'], 'client_secret': c['client_secret'], 'refresh_token': c['refresh_token'],
        'grant_type': 'refresh_token'}).encode())
    return r['access_token']


def yt(tok, path, params=None, body=None, method=None):
    u = 'https://www.googleapis.com/youtube/v3/' + path + ('?' + urllib.parse.urlencode(params) if params else '')
    h = {'Authorization': 'Bearer ' + tok}
    if body is not None: h['Content-Type'] = 'application/json'
    return get(u, json.dumps(body).encode() if body is not None else None, h, method)


def run(post=True):
    now = time.time(); groups = digest(now)
    if not groups: print('no news in the last 24 hours; nothing posted'); return
    desc, msgs = description_block(groups, now), chat_messages(groups, now)
    if not post:
        print(desc); print('\n----- chat -----'); [print(f'[{len(m)}] {m}') for m in msgs]; return
    c = cfg(); tok = token(c)
    live = yt(tok, 'liveBroadcasts', {'part': 'id,snippet', 'broadcastStatus': 'active', 'broadcastType': 'all'}).get('items') or []
    if not live: print('no live broadcast is on air now; nothing posted'); return
    b = live[0]; vid, chat = b['id'], b['snippet'].get('liveChatId')
    v = (yt(tok, 'videos', {'part': 'snippet', 'id': vid}).get('items') or [None])[0]
    if v:
        sn = v['snippet']; old = sn.get('description') or ''
        keep = old.split(MARK)[0].rstrip()
        sn2 = {'title': sn['title'], 'categoryId': sn.get('categoryId', '25'), 'description': ((keep + '\n\n') if keep else '') + desc}
        for k in ('tags', 'defaultLanguage', 'defaultAudioLanguage'):
            if sn.get(k): sn2[k] = sn[k]
        sn2['description'] = sn2['description'][:4900]
        yt(tok, 'videos', {'part': 'snippet'}, {'id': vid, 'snippet': sn2}, 'PUT')
        print('description updated on video', vid)
    sent = 0
    if chat:
        for m in msgs:
            yt(tok, 'liveChat/messages', {'part': 'snippet'}, {'snippet': {'liveChatId': chat, 'type': 'textMessageEvent', 'textMessageDetails': {'messageText': m}}})
            sent += 1; time.sleep(20)          # a host, not a flood: one message every 20 seconds
    print(f'chat: {sent} messages posted')
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    with open(STATE, 'w') as f: json.dump({'at': int(now), 'video': vid, 'messages': sent, 'groups': [g[1] for g in groups]}, f, ensure_ascii=False)


def auth():
    """once: Google's sign-in for TVs and other limited devices. You confirm the code on your phone; the password never
    passes through this server."""
    os.umask(0o077)
    cid = input('OAuth client ID (type: TVs and Limited Input devices): ').strip()
    import getpass; sec = getpass.getpass('OAuth client secret (hidden): ').strip()
    r = get('https://oauth2.googleapis.com/device/code', urllib.parse.urlencode({'client_id': cid, 'scope': SCOPE}).encode())
    print(f"\nOn your phone open {r['verification_url']} and enter: {r['user_code']}\n(sign in with the Google account of the Coin_Kurd YouTube channel)")
    end = time.time() + r.get('expires_in', 1800)
    while time.time() < end:
        time.sleep(r.get('interval', 5))
        try:
            t = get('https://oauth2.googleapis.com/token', urllib.parse.urlencode({'client_id': cid, 'client_secret': sec,
                'device_code': r['device_code'], 'grant_type': 'urn:ietf:params:oauth:grant-type:device_code'}).encode())
        except urllib.error.HTTPError as e:
            err = json.loads(e.read().decode() or '{}').get('error')
            if err in ('authorization_pending', 'slow_down'): continue
            sys.exit('not approved: ' + str(err))
        os.makedirs(os.path.dirname(CFG), exist_ok=True)
        with open(CFG, 'w') as f: json.dump({'client_id': cid, 'client_secret': sec, 'refresh_token': t['refresh_token']}, f)
        os.chmod(CFG, 0o600); print('[OK] approved; saved in', CFG); return
    sys.exit('the code expired; run auth again')


if __name__ == '__main__':
    a = sys.argv[1] if len(sys.argv) > 1 else 'dry'
    if a == 'auth': auth()
    elif a == 'run': run(True)
    else: run(False)
