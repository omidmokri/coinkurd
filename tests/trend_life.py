#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Trend Life («جان روند»): the whole rule and its accuracy check in one file. The same numbers as life.js on the market page.

  python3 trend_life.py candles.csv                  what the newest candle says, and how right the number has been on this market
  python3 trend_life.py candles.csv --out all.csv    also writes the numbers of every candle
  python3 trend_life.py candles.csv --big 86400      also reads a bigger timeframe (seconds: 86400 a day, 604800 a week)
  python3 trend_life.py --self-test                  checks the file itself on made-up prices

candles.csv holds one candle per line, oldest first: time, open, high, low, close. A header line may name the columns in any
order; a Binance kline file (.csv or .zip, no header) is read as it is. Needs numpy. With numba installed, a hundred times faster.

The rule (one rule for every market and every timeframe, none of them tuned on its own), all prices in logs:
  usual range   the mean of the last 100 true ranges, without those above 6 medians (listing spikes, bad ticks)
  leg           runs from one extreme to the next and ends when the price comes back from its extreme by SIZE = 4 usual ranges.
                That distance T is measured again at every candle that sets a new extreme, and stays as it is until the next one
  two prices    the leg's extreme, and the price that ends the leg. One of them is the upper price, the other the lower one
  the number    where the close stands between the lower price (0) and the upper one (1). In a fair game that place is exactly the
                chance that the upper price is met first
A closed candle never changes: its number uses that candle and the ones before it, nothing later.
The number is a chance, not a promise of profit: at 90 % the prize is one ninth of the risk.
"""
import csv
import io
import math
import sys
import zipfile
from bisect import bisect_left, bisect_right, insort
from collections import namedtuple

import numpy as np

try:
    from numba import njit
except ImportError:                                  # works without it, only slower
    def njit(*a, **k):
        return a[0] if a and callable(a[0]) else (lambda f: f)

SIZE = 4.0        # a leg ends this many usual ranges away from its extreme
SPAN = 100        # candles in the usual range
FREAK = 6.0       # true ranges above this many medians are left out
START = 20        # candles before the first leg may begin
WARM = 180        # candles before a number is shown (40 when the history is read from its first day)
FULL, CLEAR = .80, .65                               # strong colour from 80 %, clear colour from 65 %

# d: 1 up leg, -1 down leg, 0 not known yet · p: chance of the upper price · fresh: 1 a new extreme, 2 a new leg
State = namedtuple('State', 'd p upper lower half extreme end fresh')


# ---------------------------------------------------------------- the rule, one candle after the other (live prices, reading along)
class Rule:
    """step(high, low, close) closes a candle. keep=False only looks at a running one and leaves everything as it was."""

    def __init__(self, size=SIZE):
        self.size, self.m, self.pc = size, 0, None
        self.queue, self.ranked = [], []             # the last SPAN-1 true ranges: in time order, and by size
        self.d, self.ex, self.T, self.hi, self.lo = 0, 0.0, 0.0, -math.inf, math.inf

    def usual(self, tr):
        w = self.ranked[:]
        insort(w, tr)
        n = len(w)
        md = w[n // 2] if n % 2 else (w[n // 2 - 1] + w[n // 2]) / 2
        if md > 0:
            w = w[:bisect_right(w, FREAK * md)]
        return sum(w) / len(w)

    def step(self, high, low, close, keep=True):
        h, l, c = math.log(high), math.log(low), math.log(close)
        tr = h - l if self.pc is None else max(h, self.pc) - min(l, self.pc)
        t, d, ex, T, hi, lo, fresh = self.size * self.usual(tr), self.d, self.ex, self.T, self.hi, self.lo, 0
        if d == 0:                                   # the start: wait for a first move of one full size
            hi, lo = max(hi, h), min(lo, l)
            up, down = h - lo >= t, hi - l >= t
            if self.m >= START and t > 0 and (up or down):
                d, ex = (1, h) if up and (not down or c >= (h + l) / 2) else (-1, l)
                T, fresh = t, 1
        elif d > 0:
            if h >= ex:                              # 1. a new high: the leg goes on, its size is measured again
                ex, T, fresh = h, t, 1
            elif l <= ex - T:                        # 2. the lower price is met: the leg ends here and a down leg begins
                d, ex, T, fresh = -1, l, t, 2
        else:
            if l <= ex:
                ex, T, fresh = l, t, 1
            elif h >= ex + T:
                d, ex, T, fresh = 1, h, t, 2
        if keep:
            self.m, self.pc, self.d, self.ex, self.T, self.hi, self.lo = self.m + 1, c, d, ex, T, hi, lo
            self.queue.append(tr)
            insort(self.ranked, tr)
            if len(self.queue) > SPAN - 1:
                self.ranked.pop(bisect_left(self.ranked, self.queue.pop(0)))
        return state(d, ex, T, c, fresh)


def state(d, ex, T, c, fresh):
    if d == 0 or not T > 0:
        return State(0, .5, None, None, None, None, None, fresh)
    up, low = (ex, ex - T) if d > 0 else (ex + T, ex)
    p = min(1.0, max(0.0, (c - low) / T))
    return State(d, p, math.exp(up), math.exp(low), math.exp(low + T / 2), math.exp(ex), math.exp(ex - d * T), fresh)


def words(p):
    """The decision in words: side, strength and the chance of that side. The colour of the candle is drawn from the same number."""
    q = max(p, 1 - p)
    return ('up' if p >= .5 else 'down'), ('strong' if q >= FULL else 'clear' if q >= CLEAR else 'undecided'), q


def tone(p):
    """How much colour the body gets: 0 grey, 1 the full green or red."""
    q = min(1.0, max(0.0, (abs(2 * p - 1) - .12) / .5))
    return q * q * (3 - 2 * q)


def bigger(t, high, low, close, sec, first=0, history=()):
    """A bigger timeframe read at every candle of the chart: its closed candles, then the running one as far as it had come by then.
    first: seconds from 1970 to a candle's start (345600 for weeks that begin on Monday). history: closed (high, low, close) before the chart."""
    rule, now, part, p, ok = Rule(), None, None, np.full(len(t), .5), np.zeros(len(t), bool)
    for x in history:
        rule.step(*x)
    for i in range(len(t)):
        k = (int(t[i]) - first) // sec
        if k != now:
            if part:
                rule.step(*part)
            now, part = k, (high[i], low[i], close[i])
        else:
            part = (max(part[0], high[i]), min(part[1], low[i]), close[i])
        s = rule.step(*part, keep=False)
        p[i], ok[i] = s.p, s.d != 0 and rule.m >= 60
    return p, ok


# ---------------------------------------------------------------- the same rule on whole histories at once (logs in, arrays out)
@njit(cache=True)
def usual_range(h, l, c):
    n = len(c)
    a, tr, w = np.empty(n), np.empty(n), np.empty(SPAN)
    for i in range(n):
        tr[i] = h[i] - l[i] if i == 0 else max(h[i], c[i - 1]) - min(l[i], c[i - 1])
        k = min(i + 1, SPAN)
        for j in range(k):
            w[j] = tr[i - j]
        s = np.sort(w[:k])
        md = s[k // 2] if k % 2 else .5 * (s[k // 2 - 1] + s[k // 2])
        q, z = 0.0, 0
        for j in range(k):
            if s[j] <= FREAK * md or md == 0:
                q += s[j]
                z += 1
        a[i] = q / z
    return a


@njit(cache=True)
def legs(h, l, c, usual, size):
    """d the leg, ex its extreme, T its size, p the number, fresh 1 a new extreme or 2 a new leg"""
    n = len(c)
    D, E, TT, P, F = np.zeros(n, np.int8), np.empty(n), np.empty(n), np.empty(n), np.zeros(n, np.int8)
    d, hi, lo, ex, T = 0, h[0], l[0], c[0], 0.0
    for i in range(n):
        t = size * usual[i]
        if d == 0:
            hi, lo = max(hi, h[i]), min(lo, l[i])
            up, down = h[i] - lo >= t, hi - l[i] >= t
            if i >= START and t > 0 and (up or down):
                if up and (not down or c[i] >= (h[i] + l[i]) / 2):
                    d, ex = 1, h[i]
                else:
                    d, ex = -1, l[i]
                T, F[i] = t, 1
        elif d > 0:
            if h[i] >= ex:
                ex, T, F[i] = h[i], t, 1
            elif l[i] <= ex - T:
                d, ex, T, F[i] = -1, l[i], t, 2
        else:
            if l[i] <= ex:
                ex, T, F[i] = l[i], t, 1
            elif h[i] >= ex + T:
                d, ex, T, F[i] = 1, h[i], t, 2
        D[i], E[i], TT[i] = d, ex, T
        P[i] = .5 if d == 0 or not T > 0 else min(1.0, max(0.0, 1 - (ex - c[i]) / T if d > 0 else (c[i] - ex) / T))
    return D, E, TT, P, F


# ---------------------------------------------------------------- how right it has been
@njit(cache=True)
def met_first(h, l, D, E, T):
    """What came after each close: 1 the upper price was met first, 0 the lower one, -1 neither yet, 2 both in one candle; and after how many candles"""
    n = len(h)
    y, k = np.full(n, -1, np.int8), np.zeros(n, np.int64)
    for i in range(n):
        if D[i] == 0:
            continue
        up = E[i] if D[i] > 0 else E[i] + T[i]
        low = E[i] - T[i] if D[i] > 0 else E[i]
        for j in range(i + 1, n):
            a, b = h[j] >= up, l[j] <= low
            if a or b:
                y[i], k[i] = 2 if a and b else 1 if a else 0, j - i
                break
    return y, k


@njit(cache=True)
def true_swings(h, l, size, start):
    """The swings as they are known afterwards: from low to high and back, each at least one size long. 1 up, -1 down, 0 not known"""
    n = len(h)
    lab, turn = np.zeros(n, np.int8), np.zeros(n, np.int8)
    d, hi, lo, ih, il, last = 0, h[start], l[start], start, start, start
    for i in range(start + 1, n):
        if d >= 0 and h[i] >= hi:
            hi, ih = h[i], i
        if d <= 0 and l[i] <= lo:
            lo, il = l[i], i
        if d >= 0 and i > ih and hi - l[i] >= size[ih]:
            if d > 0 or ih > start:
                lab[last:ih + 1] = 1
            turn[ih], last, d, lo, il = -1, ih + 1, -1, l[i], i
            for j in range(ih + 1, i + 1):
                if l[j] <= lo:
                    lo, il = l[j], j
        elif d <= 0 and i > il and h[i] - lo >= size[il]:
            if d < 0 or il > start:
                lab[last:il + 1] = -1
            turn[il], last, d, hi, ih = 1, il + 1, 1, h[i], i
            for j in range(il + 1, i + 1):
                if h[j] >= hi:
                    hi, ih = h[j], j
    return lab, turn


@njit(cache=True)
def delays(p, turn, start):
    """Candles from each true turn to the candle whose colour changed side, and to the one whose colour was strong (-1: not before the next turn)"""
    at = np.nonzero(turn)[0]
    a, b = np.full(max(len(at) - 1, 0), -1), np.full(max(len(at) - 1, 0), -1)
    for k in range(len(at) - 1):
        if at[k] < start:
            a[k] = b[k] = -2
            continue
        for i in range(at[k], at[k + 1] + 1):
            q = p[i] if turn[at[k]] > 0 else 1 - p[i]
            if a[k] < 0 and q > .5:
                a[k] = i - at[k]
            if q >= FULL:
                b[k] = i - at[k]
                break
    return a, b


GROUPS = ('strong', 'clear', 'undecided')


class Score:
    """The marks of one market, or of many added together. Candles near each other share their fate, and so do markets that move together:
    the margins count whole blocks of time as one."""

    def __init__(self):
        self.said, self.was, self.n = np.zeros(10), np.zeros(10), np.zeros(10)                       # by tenths of the number
        self.g = {k: [0, 0.0, 0.0] for k in GROUPS}                                                  # how many, said, was
        self.e = {k: {} for k in GROUPS}                                                             # was minus said, block by block
        self.s = {k: [0, 0.0] for k in GROUPS}                                                       # against the true swings
        self.wait, self.turn, self.strong, self.markets = [], [], [], 0

    def add(self, o):
        for k in ('said', 'was', 'n'):
            setattr(self, k, getattr(self, k) + getattr(o, k))
        for k in GROUPS:
            self.g[k] = [a + b for a, b in zip(self.g[k], o.g[k])]
            self.s[k] = [a + b for a, b in zip(self.s[k], o.s[k])]
            for b, x in o.e[k].items():
                self.e[k][b] = self.e[k].get(b, 0.0) + x
        self.wait, self.turn, self.strong = self.wait + o.wait, self.turn + o.turn, self.strong + o.strong
        self.markets += o.markets
        return self

    def numbers(self):
        n = max(self.n.sum(), 1)
        ok = self.n > 0
        r = {'markets': self.markets, 'candles': int(self.n.sum()), 'error': float((np.abs(self.said[ok] - self.was[ok])).sum() / n * 100),
             'tenths': [[round(100 * a / k, 1), round(100 * b / k, 1), int(k)] if k else None for a, b, k in zip(self.said, self.was, self.n)]}
        for k in GROUPS:
            m, a, b = self.g[k]
            if m:
                r[k] = {'share': 100 * m / n, 'said': 100 * a / m, 'was': 100 * b / m, 'margin': 200 * math.sqrt(sum(x * x for x in self.e[k].values())) / m}
            if self.s[k][0]:
                r.setdefault(k, {})['swing'] = 100 * self.s[k][1] / self.s[k][0]
        z = sum(v[0] for v in self.s.values())
        r['swing'] = 100 * sum(v[1] for v in self.s.values()) / z if z else None
        for k, v in (('wait', self.wait), ('turn', self.turn), ('strong_after', self.strong)):
            v = np.concatenate(v) if v else np.zeros(0)
            r[k] = float(np.median(v[v >= 0])) if (v >= 0).any() else None
        return r


def check(high, low, close, t=None, size=SIZE, warm=WARM, block=168):
    """How right the number and the colour have been on this history. t: the candles' times in seconds, wanted when markets are added together"""
    h, l, c = (np.log(np.asarray(x, float)) for x in (high, low, close))
    n, s, ix = len(c), Score(), np.arange(len(c))
    if n < warm + 60:
        return s
    at = ix // block if t is None else (np.asarray(t) // (block * np.median(np.diff(t)))).astype(int)
    u = usual_range(h, l, c)
    D, E, T, P, F = legs(h, l, c, u, float(size))
    y, k = met_first(h, l, D, E, T)
    q, m = np.maximum(P, 1 - P), ((y == 0) | (y == 1)) & (ix >= warm)
    hit = ((P >= .5) == (y == 1)).astype(float)
    ten = np.clip((P * 10).astype(int), 0, 9)
    kind = np.where(q >= FULL, 0, np.where(q >= CLEAR, 1, 2))
    s.n = np.bincount(ten[m], minlength=10).astype(float)
    s.said, s.was = np.bincount(ten[m], P[m], 10), np.bincount(ten[m], (y[m] == 1).astype(float), 10)
    lab, turn = true_swings(h, l, size * u, SPAN)
    right = (np.where(P >= .5, 1, -1) == lab).astype(float)
    for j, name in enumerate(GROUPS):
        z = m & (kind == j)
        ids, back = np.unique(at[z], return_inverse=True)
        s.e[name] = dict(zip(ids.tolist(), np.bincount(back, hit[z] - q[z]).tolist())) if z.any() else {}
        s.g[name] = [int(z.sum()), float(q[z].sum()), float(hit[z].sum())]
        z = (ix >= warm) & (lab != 0) & (kind == j)
        s.s[name] = [int(z.sum()), float(right[z].sum())]
    a, b = delays(P, turn, warm)
    s.wait, s.turn, s.strong, s.markets = [k[m]], [a[a > -2]], [b[b > -2]], 1
    return s


# ---------------------------------------------------------------- files and the command line
def read_candles(path):
    raw = zipfile.ZipFile(path).read(zipfile.ZipFile(path).namelist()[0]) if path.endswith('.zip') else open(path, 'rb').read()
    rows = [r for r in csv.reader(io.StringIO(raw.decode('utf-8-sig'))) if len(r) >= 5]
    names, at = [x.strip().lower() for x in rows[0]], [0, 1, 2, 3, 4]
    try:
        float(rows[0][1])
    except ValueError:                               # a header line: look the columns up by name
        rows = rows[1:]
        find = lambda *w: next(i for i, x in enumerate(names) if x in w or x.replace('_', ' ') in w)
        at = [find('time', 'timestamp', 'date', 'open time', 'opentime', 't'), find('open', 'o'), find('high', 'h'), find('low', 'l'), find('close', 'c')]

    def when(x):
        try:
            v = float(x)
            return v / 1e6 if v > 1e14 else v / 1e3 if v > 1e11 else v
        except ValueError:
            return float(np.datetime64(x.strip().rstrip('Z').replace(' ', 'T'), 's').astype(int))
    a = np.array([[when(r[at[0]])] + [float(r[i]) for i in at[1:]] for r in rows])
    a = a[(a[:, 3] > 0) & np.isfinite(a).all(1)]
    return a[np.argsort(a[:, 0], kind='stable')]


def report(a, big=0):
    t, o, h, l, c = a.T
    day = lambda x: str(np.datetime64(int(x), 's'))[:16].replace('T', ' ')
    rule = Rule()
    for i in range(len(c)):
        s = rule.step(h[i], l[i], c[i])
    side, how, q = words(s.p)
    f = lambda x: f'{x:,.2f}' if x >= 100 else f'{x:.6g}'
    print(f'{len(c):,} candles, {day(t[0])} to {day(t[-1])} UTC\n')
    if s.d:
        print(f'newest candle   {"up" if s.d > 0 else "down"} leg · chance of the upper price first {100 * s.p:.0f} % · {how} {side}')
        print(f'the two prices  upper {f(s.upper)} · lower {f(s.lower)} · half way {f(s.half)} · close {f(c[-1])}')
    if big:
        p, ok = bigger(t, h, l, c, big, 345600 if big == 604800 else 0)
        print(f'bigger one      {100 * p[-1]:.0f} % · {" ".join(words(p[-1])[:2][::-1])}' if ok[-1] else 'bigger one      not enough candles yet')
    r = check(h, l, c, t).numbers()
    if not r['candles']:
        return print('\ntoo few candles for an accuracy check')
    print(f'\nhow right the number was, on {r["candles"]:,} candles (mean error {r["error"]:.1f} points' + ('; with so few candles most of that is chance)' if r['candles'] < 20000 else ')'))
    print('colour        share    said     was               same side as the true swing')
    for k in GROUPS:
        if k in r and 'said' in r[k]:
            g = r[k]
            print(f'{k:12s} {g["share"]:5.0f} %  {g["said"]:5.1f} %  {g["was"]:5.1f} % ±{g["margin"]:.1f}      {g.get("swing", float("nan")):5.1f} %')
    if r['swing']:
        print(f'all candles                                        {r["swing"]:5.1f} %')
    if r['turn'] is not None:
        print(f'\none of the two prices is met after {r["wait"]:.0f} candles (median). After a true turn the colour changes side in {r["turn"]:.0f} candles' + (f' and is strong in {r["strong_after"]:.0f}' if r['strong_after'] is not None else ''))


def self_test():
    g = np.random.default_rng(7)
    x = np.cumsum(g.normal(0, .002, (4000, 24)) * np.repeat(np.exp(g.normal(0, .5, 40)), 100)[:, None], 1)
    x = x + np.r_[0, np.cumsum(x[:-1, -1])][:, None] + 5                         # 24 steps inside every candle: a fair game with calm and wild times
    x = np.c_[np.r_[5, x[:-1, -1]], x]
    h, l, c = np.exp(x.max(1)), np.exp(x.min(1)), np.exp(x[:, -1])
    r, fast = Rule(), legs(np.log(h), np.log(l), np.log(c), usual_range(np.log(h), np.log(l), np.log(c)), SIZE)
    worst = 0.0
    for i in range(len(c)):
        look, s = r.step(h[i], l[i], c[i], keep=False), r.step(h[i], l[i], c[i])
        assert look == s, 'a running candle and the same candle closed must give the same number'
        assert s.d == fast[0][i] and s.fresh == fast[4][i]
        worst = max(worst, abs(s.p - fast[3][i]))
    assert worst < 1e-9, worst
    for cut in (500, 1777, 3999):                    # nothing later may change a closed candle
        part = legs(np.log(h[:cut]), np.log(l[:cut]), np.log(c[:cut]), usual_range(np.log(h[:cut]), np.log(l[:cut]), np.log(c[:cut])), SIZE)
        assert np.array_equal(part[3], fast[3][:cut])
    k = check(h, l, c).numbers()
    assert abs(k['strong']['was'] - k['strong']['said']) < 4, k
    print(f'all right: both versions agree to {worst:.0e}, closed candles never change, a fair game gives said {k["strong"]["said"]:.1f} and was {k["strong"]["was"]:.1f}')


def main(argv):
    if '--self-test' in argv:
        return self_test()
    if not argv or argv[0].startswith('-'):
        return print(__doc__.strip())
    opt = lambda k: argv[argv.index(k) + 1] if k in argv else None
    a = read_candles(argv[0])
    report(a, int(opt('--big') or 0))
    if opt('--out'):
        rule = Rule()
        with open(opt('--out'), 'w', newline='') as f:
            w = csv.writer(f)
            w.writerow('time open high low close leg chance_of_upper upper lower half new_extreme'.split())
            for i, (t, o, h, l, c) in enumerate(a):
                s = rule.step(h, l, c)
                w.writerow([int(t), o, h, l, c] + ([s.d, round(100 * s.p, 2)] + [float(f'{x:.8g}') for x in (s.upper, s.lower, s.half)] + [s.fresh] if s.d else ['', '', '', '', '', '']))
        print(f'\nwritten: {opt("--out")}')


if __name__ == '__main__':
    main(sys.argv[1:])
