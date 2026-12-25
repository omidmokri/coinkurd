#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""The whole daily history of Iran's gold and silver funds -> data/funds/<KEY>.json (toman, rows [day, o, h, l, c]).

tgju's page of a fund (ime_fund_<name>) starts on 2026-02-22, so /market/ had about 180 candles of it, too few for the
indicators. The same source keeps the fund under its exchange name too, with every trading day since the fund was listed.
A candle here is always one tgju sent:
  * open, high and low of the exchange series, as they are; a day without them is left out;
  * the close is the series' own close where it lies inside the day's range. From mid 2025 tgju repeats one old number
    there; those days take the close of the same day from tgju's page of the fund, or the last trade in tgju's table of
    it (not where the table rounds to millions), and only if it lies inside the day's range. A day with none is left out.
  * two funds split their units (SPLIT): the days before are divided by the ratio, as TradingView does for a split.
A series is written only when it is the same fund: its days must hold the closes of ime_fund_<name>, or, where the two
have no day in common, its price must keep its ratio to the Ayar fund (every one of them holds gold) before and after.
"""
import json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'funds')
TV = 'https://dashboard-api.tgju.org/v1/tv2/history?symbol=%s&resolution=1D&from=0&to=%d'
TB = 'https://api.tgju.org/v1/stocks/instrument/history-data/%s?lang=fa&start=0&length=4000'
# site key: (tgju's page, names on the exchange)
FUNDS = {
    'GFAYAR': ('ayar', ['عیار']), 'GFMESGHAL': ('mesghal', ['مثقال']), 'GFLOTUSS': ('lotuss', ['طلا']),
    'GFATASH': ('atash', ['آتش']), 'GFALTON': ('alton', ['آلتون']), 'GFEMERALD': ('emerald', ['امرالد']),
    'GFTABESH': ('tabesh', ['تابش']), 'GFJAAMTALA': ('jaam_tala', ['جام طلا', 'جامطلا']), 'GFJAVAHER': ('javaher', ['جواهر']),
    'GFDERAKHSHAN': ('derakhshan', ['درخشان']), 'GFDORNA': ('dorna', ['درنا']), 'GFROZTORANJ': ('roz_toranj', ['ترنج', 'رزترنج']),
    'GFROSGOLD': ('rosgold', ['رزگلد']), 'GFRITON': ('riton', ['ریتون']), 'GFZAR': ('zar', ['زر']), 'GFZARFAM': ('zarfam', ['زرفام']),
    'GFZARGAR': ('zargar', ['زرگر']), 'GFZARVAN': ('zarvan', ['زروان']), 'GFZOMOROD': ('zomorod', ['زمرد']),
    'GFGHYRAT': ('ghyrat', ['قیراط']), 'GFKAHROBA': ('kahroba', ['کهربا']), 'GFGOLDA': ('golda', ['گلدا']), 'GFGOLDIS': ('goldis', ['گلدیس']),
    'GFGANJ': ('ganj', ['گنج']), 'GFGOHAR': ('gohar', ['گوهر']), 'GFLIYAN': ('liyan', ['لیان']), 'GFNAAB': ('naab', ['ناب']),
    'GFNAFIS': ('nafis', ['نفیس']), 'GFNEGINFARS': ('negin_fars', ['نگین']), 'GFHAMIYAN': ('hamiyan', ['همیان']),
    'GFMIRAS': ('miras', ['میراث']), 'GFNAHAL': ('nahal', ['نهال']), 'GFSAFRON': ('safron', ['سافرون']),
    'SFSILVER': ('silver', ['سیلور']), 'SFSIMIN': ('simin', ['سیمین']), 'SFNOGHRABI': ('noghrabi', ['نقرابی']),
    'SFNOGHRAN': ('noghran', ['نقران']), 'SFNOGHRIN': ('noghrin', ['نقرین']),
}
MORE = {'GFLOTUSS': ['lotus']}                          # an older page of the same fund (2019 to April 2026)
STOP = {'GFLOTUSS': '2026-11-01'}                       # from here the page carries another number (1,328,000, then about 4,900)
# units split: day it starts, ratio. Seen in the prices themselves: the fund's price over Ayar's was 1.715 on 2026-09-23
# and 0.02132 on 09-28 (Gohar, 80.4), 2.564 on 10-31 and 0.2566 on 11-02 (Lotus Parsian, 9.99)
SPLIT = {'GFGOHAR': ('2026-09-24', 80), 'GFLOTUSS': ('2026-11-01', 10)}
DAY = 86400


def get(u):
    for i in range(4):
        try:
            rq = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'})
            with urllib.request.urlopen(rq, timeout=40) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as e:
            err = e; time.sleep(2 + 3 * i)
    print('   no answer', type(err).__name__, str(err)[:80])
    return None


def hist(sym):
    j = get(TV % (urllib.parse.quote(sym), int(time.time())))
    if not j or j.get('s') != 'ok' or not j.get('t'):
        return {}
    out = {}
    for i, t in enumerate(j['t']):
        d = (int(t) + 12600) // DAY                      # the day in Tehran
        try:
            r = [float(j[k][i]) for k in 'ohlc']
        except (TypeError, ValueError):
            continue
        out[d] = r
    return out


def jd(y, m, d):
    """A day of Iran's calendar as days since 1970-01-01 (the 33-year rule, right for 1343 to 1472)."""
    y0 = y - 979
    n = 365 * y0 + (y0 // 33) * 8 + (y0 % 33 + 3) // 4
    n += (m - 1) * 31 if m <= 7 else (m - 7) * 30 + 186
    return n + d - 1 + (datetime(1600, 3, 20, tzinfo=timezone.utc) - datetime(1970, 1, 1, tzinfo=timezone.utc)).days


def table(sym):
    """day -> last trade, from tgju's own table of the fund"""
    j = get(TB % urllib.parse.quote(sym))
    out = {}
    for r in (j or {}).get('data') or []:
        t = [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', str(x))) for x in r]
        m = re.match(r'\s*(\d{4})/(\d\d)/(\d\d)', t[0]); p = re.search(r'قیمت:\s*([\d,.]+)(\s*میلیو)?', t[3]) if len(t) > 3 else None
        if m and p and not p.group(2):
            out[jd(*map(int, m.groups()))] = float(p.group(1).replace(',', ''))
    return out


def iso(s):
    return int(datetime.fromisoformat(s + 'T00:00:00+00:00').timestamp()) // DAY


def ratio(a, b, lo, hi):
    """price of a over price of b on the days both have"""
    return [a[d] / b[d] for d in sorted(a) if d in b and lo <= d < hi]


def build(key, page, names, ayar):
    ime = hist('ime_fund_' + page)
    vals = [v[3] for v in ime.values()]; op = [v[0] for v in ime.values()]
    fill = max(set(op), key=op.count) if op else None    # tgju's fill-in number: no real close
    ime = {d: v[3] for d, v in ime.items() if v[3] != fill or op.count(fill) < len(op) * .5}
    if key in STOP:
        ime = {d: c for d, c in ime.items() if d < iso(STOP[key])}
    first = min(ime) if ime else 0
    page_c = dict(ime)
    for m in MORE.get(key, []):
        for d, v in hist('ime_fund_' + m).items():
            page_c.setdefault(d, v[3])
    for name in names:
        raw = hist(name)
        if len([d for d in raw if d < first]) < 20:
            continue
        cs = [v[3] for v in raw.values()]; bad = [d for d, (o, h, l, c) in raw.items() if not l <= c <= h]
        last = table(name) if bad else {}
        rows, dropped, took = [], 0, 0
        for d in sorted(raw):
            o, h, l, c = raw[d]
            if not (o > 0 and h > 0 and l > 0 and l <= h and l <= o <= h):
                dropped += 1; continue
            if not l <= c <= h or (cs.count(c) > 60):
                c = page_c.get(d, 0)
                if not l <= c <= h:
                    c = last.get(d, 0)
                if not l <= c <= h:
                    dropped += 1; continue
                took += 1
            rows.append([d, o, h, l, c])
        both = [(r, ime[r[0]]) for r in rows if r[0] in ime]
        hit = sum(1 for r, c in both if r[3] * .99 <= c <= r[2] * 1.01)
        same = True
        if not both and rows:
            e = rows[-1][0]; q = ratio({x[0]: x[4] for x in rows}, ayar, e - 150, e + 1); w = ratio(ime, ayar, first, first + 130)
            same = len(q) > 15 and len(w) > 2 and max(q) / min(q) < 1.25 and abs(sorted(w)[len(w) // 2] / sorted(q[-20:])[len(q[-20:]) // 2] - 1) < .08
            print(f'   {key} against Ayar: {len(q)} days {min(q or [0]):.4f}..{max(q or [0]):.4f}, last {q and q[-1]:.4f}, page {w and sorted(w)[len(w) // 2]:.4f} -> {same}')
        if both and hit < .9 * len(both) or not same or len(rows) < 20:
            nx = min((d for d in ime if d > rows[-1][0]), default=None) if rows else None
            print(f'{key} {name}: left out, not shown to be the same fund ({hit}/{len(both)}, {len(rows)} rows, ends {rows and (rows[-1][0], rows[-1][4])}, page goes on {nx and (nx, ime[nx])})'); continue
        if key in SPLIT:
            d0, by = iso(SPLIT[key][0]), SPLIT[key][1]
            a = [x for x in rows if x[0] < d0][-1]; b = [x for x in rows if x[0] >= d0][0]
            assert abs(a[4] / by / b[1] - 1) < .1, (key, 'split', a, b)
            rows = [[x[0]] + [v / by for v in x[1:]] if x[0] < d0 else x for x in rows]
        step = max((abs(b[4] / a[4] - 1), b[0]) for a, b in zip(rows, rows[1:]))
        gap = max((b[0] - a[0], b[0]) for a, b in zip(rows, rows[1:]))
        nx = min((d for d in ime if d > rows[-1][0]), default=None)
        dd = lambda d: datetime.fromtimestamp(d * DAY, timezone.utc).strftime('%Y-%m-%d')
        num = lambda v: int(v / 10) if v % 10 == 0 else round(v / 10, 1 if v > 20000 else 3)
        os.makedirs(OUT, exist_ok=True)
        with open(os.path.join(OUT, key + '.json'), 'w', encoding='utf-8') as f:
            f.write(json.dumps({'by': 'Omid Dabbaghchi Mokri', 'src': 'tgju', 'sym': name, 'from': dd(rows[0][0]), 'to': dd(rows[-1][0]),
                                'bars': [[r[0]] + [num(v) for v in r[1:]] for r in rows]}, ensure_ascii=False, separators=(',', ':')))
        print(f'{key} {name}: {len(rows)} rows {dd(rows[0][0])}..{dd(rows[-1][0])}, last trade used {took}, dropped {dropped}, same fund {hit}/{len(both)}, '
              f'biggest step {step[0]:.1%} on {dd(step[1])}, longest gap {gap[0]} d to {dd(gap[1])}, last {rows[-1][4]}, next on the page {nx and (dd(nx), ime[nx])}')
        return True
    print(f'{key}: nothing older than its page ({len(ime)} real days)')


if __name__ == '__main__':
    assert datetime.fromtimestamp(jd(1405, 10, 3) * DAY, timezone.utc).strftime('%Y-%m-%d') == '2026-12-24' and datetime.fromtimestamp(jd(1397, 3, 12) * DAY, timezone.utc).strftime('%Y-%m-%d') == '2018-06-02', 'calendar'
    if len(sys.argv) > 1 and sys.argv[1] == '--cal':
        sys.exit(0)
    ay = {d: (v[1] + v[2]) / 2 for d, v in hist('عیار').items() if v[1] > 0 and v[2] > 0}
    for k, (p, n) in FUNDS.items():
        build(k, p, n, ay); time.sleep(.4)
