#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""How right «جان روند» (Trend Life) is on minute candles of crypto. The site's own store begins at one hour, so the closed months come from
Binance's public archive. Runs on GitHub (branch check-life), prints the marks into the log and publishes nothing.

  python tests/life_minutes.py [--coins BTC,ETH] [--tfs 15m,5m,1m]
"""
import concurrent.futures as cf
import io
import json
import sys
import time
import urllib.error
import urllib.request
import zipfile

import numpy as np

sys.path.insert(0, __file__.rsplit('/', 1)[0])
import trend_life as T
from numba import njit

BASE = 'https://data.binance.vision/data/spot/monthly/klines'
COINS = 'BTC ETH BNB SOL XRP DOGE ADA AVAX LINK LTC TRX DOT UNI NEAR ARB OP APT SUI SHIB PEPE 1000SATS'.split()
FROM = {'15m': (2019, 1), '5m': (2022, 1), '1m': (2025, 7)}
CUT = 1735689600                                     # 2025-01-01: the years after it were not looked at when the rule was chosen


def months(a, b=(2026, 11)):
    y, m = a
    while (y, m) <= b:
        yield f'{y}-{m:02d}'
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)


def fetch(url):
    for i in range(4):
        try:
            return urllib.request.urlopen(url, timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None                          # the coin was not listed yet
        except OSError:
            pass
        time.sleep(1 + 2 * i)
    raise SystemExit('cannot read ' + url)


def candles(coin, tf):
    s = coin + 'USDT'
    with cf.ThreadPoolExecutor(8) as ex:
        raw = list(ex.map(fetch, [f'{BASE}/{s}/{tf}/{s}-{tf}-{m}.zip' for m in months(FROM[tf])]))
    out = []
    for r in raw:
        if r:
            z = zipfile.ZipFile(io.BytesIO(r))
            a = np.loadtxt(io.StringIO(z.read(z.namelist()[0]).decode()), delimiter=',', usecols=(0, 1, 2, 3, 4), ndmin=2)
            a[:, 0] = np.where(a[:, 0] > 1e14, a[:, 0] / 1e6, a[:, 0] / 1e3)            # microseconds since 2025
            out.append(a)
    a = np.concatenate(out)
    a = a[a[:, 3] > 0]
    return a[np.unique(a[:, 0], return_index=True)[1]]


def group(a, sec):
    k = a[:, 0] // sec
    i = np.r_[0, np.nonzero(np.diff(k))[0] + 1]
    return np.c_[k[i] * sec, a[i, 1], np.maximum.reduceat(a[:, 2], i), np.minimum.reduceat(a[:, 3], i), a[np.r_[i[1:], len(a)] - 1, 4]]


@njit(cache=True)
def trades(h, l, c, D, E, TT, P, skip):
    """In at the close of a strong candle towards the likelier price, out at whichever of the two comes first; one at a time; percent in logs, before costs"""
    out, i, n = [], skip, len(c)
    while i < n - 1:
        p = P[i]
        if D[i] == 0 or .2 < p < .8:
            i += 1
            continue
        up = E[i] if D[i] > 0 else E[i] + TT[i]
        low, side, j = up - TT[i], 1 if p >= .5 else -1, i + 1
        while j < n and h[j] < up and l[j] > low:
            j += 1
        if j >= n:
            break
        good = (h[j] >= up and l[j] > low) if side > 0 else (l[j] <= low and h[j] < up)
        out.append(side * ((up if side > 0 else low) - c[i]) if good else side * ((low if side > 0 else up) - c[i]))
        i = j
    return np.array(out)


def one(job):
    coin, tf = job
    a = candles(coin, tf)
    out = []
    for name, x in ([(tf, a)] + ([('30m', group(a, 1800))] if tf == '15m' else [])):
        t, o, h, l, c = x.T
        H, L, C = np.log(h), np.log(l), np.log(c)
        u = T.usual_range(H, L, C)
        D, E, TT, P, F = T.legs(H, L, C, u, 4.0)
        q, side = np.maximum(P, 1 - P), np.where(P >= .5, 1, -1)
        nx = np.r_[np.sign(np.diff(C)), 0] * side
        z = (q >= .8) & (nx != 0)
        z[:180] = False
        r = trades(H, L, C, D, E, TT, P, 180)
        new = t >= CUT
        out.append((name, coin, T.check(h, l, c, t), T.check(h[new], l[new], c[new], t[new]) if new.sum() > 400 else None,
                    dict(n=len(t), a=float(t[0]), b=float(t[-1]), gaps=int((np.diff(t) > 1.5 * np.median(np.diff(t))).sum()), T=float(np.median(TT[180:]) * 100), usual=float(np.median(u[180:]) * 100),
                         flips=float(np.mean(np.diff(side[180:]) != 0) * 100), next=float((nx[z] > 0).mean() * 100), trades=len(r), trade=float(r.mean() * 100), tradese=float(r.std() / np.sqrt(len(r)) * 100), wins=float((r > 0).mean() * 100))))
    return out


def main(argv):
    opt = lambda k, d: argv[argv.index(k) + 1].split(',') if k in argv else d
    T.self_test()
    jobs = [(c, tf) for tf in opt('--tfs', ['15m', '5m', '1m']) for c in opt('--coins', COINS)]
    got = {}
    with cf.ProcessPoolExecutor(4) as ex:
        for rows in ex.map(one, jobs):
            for name, coin, s, new, x in rows:
                got.setdefault(name, []).append((coin, s, new, x))
                r = s.numbers()
                print(f"{name:4s}{coin:9s}{r['candles']:9,d} {np.datetime64(int(x['a']), 's').astype('datetime64[D]')} error {r['error']:.1f} strong {r['strong']['said']:.1f}>{r['strong']['was']:.1f}±{r['strong']['margin']:.1f} same side {r['swing']:.1f}/{r['strong']['swing']:.1f} leg {x['T']:.2f}% trade {x['trade']:+.3f}±{2 * x['tradese']:.3f}% gaps {x['gaps']}", flush=True)
    res = {}
    for name, L in got.items():
        a, b = T.Score(), T.Score()
        for _, s, new, _ in L:
            a.add(s)
            if new:
                b.add(new)
        x = [z[3] for z in L]
        res[name] = dict(all=a.numbers(), new=b.numbers(), coins={z[0]: dict(z[3], **{k: v for k, v in z[1].numbers().items() if k in ('error', 'swing', 'strong', 'candles')}) for z in L}, T=float(np.median([y['T'] for y in x])), usual=float(np.median([y['usual'] for y in x])),
                         next=float(np.mean([y['next'] for y in x])), trade=float(np.average([y['trade'] for y in x], weights=[y['trades'] for y in x])), trades=sum(y['trades'] for y in x))
        print(name, json.dumps({k: v for k, v in res[name].items() if k != 'coins'}), flush=True)
    print('RESULT ' + json.dumps(res))


if __name__ == '__main__':
    main(sys.argv[1:])
