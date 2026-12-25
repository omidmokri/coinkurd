#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Warp and Weft on /market/: the chance of up or down for the running 4-hour period of 20 coins.

What it is: two plain statistical models (ridge and gradient boosting) read the weave's marks over several window
lengths together with buying and selling pressure, sequences and the whole market's state, and say a probability.
Tested walk-forward, rules written first: 54.3 % right of 15,287 views in 2025-2026 (best simple rule 51.1 %), a view in
about 18 % of the cases, no proven profit after fees, nothing at all on Bitcoin itself. So it is shown with its record
and is never a signal. 12 hours did not pass with the data the site has at that moment, so it is not here.

  data/weave_dir.json            what the page reads: the newest forecast, the last 120 periods, the test's record, the live record
  data/weave_dir/<year>.csv      the ledger: every forecast since it went live, written before its outcome; rows are only
                                 completed with the outcome, never changed
  scripts/weave_dir/model.json.gz   the fitted model of the running half-year (never fitted on what it later forecasts)

Run: python3 scripts/weave_dir.py            forecast for the last 4-hour close, if it isn't there yet
     python3 scripts/weave_dir.py --due      prints run / wait <seconds> / no
     python3 scripts/weave_dir.py --fit      fits the running half-year's model from the whole price store
"""
import csv
import glob
import gzip
import json
import os
import sys
import time
import warnings

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.environ.get("WDIR_DATA", os.path.join(ROOT, "data"))
MODEL = os.path.join(ROOT, "scripts", "weave_dir", "model.json.gz")
OUT, LED = os.path.join(DATA, "weave_dir.json"), os.path.join(DATA, "weave_dir")
SYMS = "ADA APT ARB AVAX BNB BTC DOGE DOT ETH LINK LTC NEAR OP PEPE SHIB SOL SUI TRX UNI XRP".split()
H, SEC, NEED, KEEP = 4, 14400, 1500, 120
WW, RW = (4, 12, 24, 72, 168), (1, 4, 12, 24, 72, 168, 720)


# --------------------------------------------------------------------------------------------- features (closed hours only)
def _weave(O, Hi, Lo, C, V, B, n, rows):
    """the thread over the last n closed hours: order, times since high and low, path efficiency, busiest price, vwap, taker imbalance in the upper and lower third"""
    BN = 24
    out = np.full((len(C), 8), np.nan)
    for i in rows:
        if i < n - 1:
            continue
        a = i - n + 1
        hi, lo, ih, il = -1e300, 1e300, a, a
        for j in range(a, i + 1):
            if Hi[j] > hi:
                hi, ih = Hi[j], j
            if Lo[j] <= lo:
                lo, il = Lo[j], j
        rg = hi - lo
        if rg <= 0:
            continue
        pl = abs(C[a] - O[a])
        for j in range(a + 1, i + 1):
            pl += abs(C[j] - C[j - 1])
        va, ba, w = np.zeros(BN), np.zeros(BN), rg / BN
        for j in range(a, i + 1):
            h, l, v = Hi[j], Lo[j], V[j]
            k0, k1 = min(BN - 1, int((l - lo) / w)), min(BN - 1, int((h - lo) / w))
            if h - l <= 0 or k0 == k1:
                va[k0] += v
                ba[k0] += B[j]
            else:
                for k in range(k0, k1 + 1):
                    f = (min(h, lo + (k + 1) * w) - max(l, lo + k * w)) / (h - l)
                    if f > 0:
                        va[k] += v * f
                        ba[k] += B[j] * f
        tv, pc = va.sum(), (C[i] - lo) / rg
        out[i, 0] = 1.0 if ih > il else (-1.0 if ih < il else 0.0)
        out[i, 1], out[i, 2] = (i - ih) / n, (i - il) / n
        out[i, 3] = (C[i] - O[a]) / pl if pl > 0 else 0.0
        if tv > 0:
            out[i, 4] = (va.argmax() + 0.5) / BN - pc
            s = 0.0
            for k in range(BN):
                s += va[k] * (k + 0.5) / BN
            out[i, 5] = s / tv - pc
            u, d = va[16:].sum(), va[:8].sum()
            out[i, 6] = 2 * ba[16:].sum() / u - 1 if u > 0 else 0.0
            out[i, 7] = 2 * ba[:8].sum() / d - 1 if d > 0 else 0.0
    return out


try:                                                        # the fit reads millions of hours and wants numba; a forecast is one row a coin
    from numba import njit
    weave = njit(_weave)
except ImportError:
    weave = _weave


def feats(a, rows):
    """one coin's own features; a = [[t, o, h, l, c, v, taker buy v]], rows = the bars wanted"""
    import pandas as pd
    t, O, Hi, Lo, C, V, B = (np.ascontiguousarray(x) for x in a.T)
    T = t + 3600
    s = lambda x: pd.Series(np.asarray(x, float))
    c = s(C)
    lc = np.log(c)
    r = lc.diff()
    F = {}
    sd = r.rolling(720, min_periods=400).std()
    F["volr"] = np.log(r.rolling(24).std() / sd + 1e-9)
    F["volr7"] = np.log(r.rolling(168, min_periods=100).std() / sd + 1e-9)
    hr = pd.to_datetime(T, unit="s")
    F["hs"], F["hc"] = s(np.sin(hr.hour * np.pi / 12)), s(np.cos(hr.hour * np.pi / 12))
    F["dow"], F["wkend"] = s(hr.dayofweek), s(hr.dayofweek >= 5)
    for n in RW:
        F[f"r{n}"] = (lc - lc.shift(n)) / (sd * np.sqrt(n))
    for n in (24, 72, 168, 720):
        h, l = s(Hi).rolling(n).max(), s(Lo).rolling(n).min()
        F[f"pos{n}"] = (c - l) / (h - l)
    v = s(V)
    for n in (4, 24, 168):
        h, l, o = s(Hi).rolling(n).max(), s(Lo).rolling(n).min(), s(O).shift(n - 1)
        k = sd * np.sqrt(n) * c
        F[f"uw{n}"], F[f"lw{n}"] = (h - np.maximum(o, c)) / k, (np.minimum(o, c) - l) / k
        F[f"rg{n}"] = np.log((h - l) / k + 1e-6)
        F[f"vr{n}"] = np.log((v.rolling(n).mean() + 1e-12) / (v.rolling(max(720, 4 * n), min_periods=400).mean() + 1e-12)).clip(-4, 4)
    Q = (1, 4, 12, 24, 72, 168)
    for q in Q:
        for j in range(1, 6):
            F[f"q{q}_r{j}"] = (lc.shift(q * j) - lc.shift(q * (j + 1))) / (sd * np.sqrt(q))
    for n in WW:
        w = weave(O, Hi, Lo, C, V, B, n, np.asarray(rows))
        for j, nm in enumerate(("ord", "th", "tl", "eff", "poc", "vw", "iu", "id")):
            F[f"w{n}_{nm}"] = s(w[:, j])
    x, im = 2 * s(B) - v, {}
    for n in Q:
        i = im[n] = x.rolling(n).sum() / (v.rolling(n).sum() + 1e-12)
        z = (i - i.rolling(720, min_periods=400).mean()) / (i.rolling(720, min_periods=400).std() + 1e-9)
        F[f"im{n}"], F[f"iz{n}"] = i * 10, z.clip(-5, 5)
        F[f"ia{n}"] = (z - F[f"r{n}"]).clip(-6, 6)
    for q in Q:
        for j in range(1, 6):
            F[f"q{q}_i{j}"] = im[q].shift(q * j) * 10
    D = pd.DataFrame(F).astype("float32")
    D.insert(0, "T", T.astype("int64"))
    D["sd"], D["C"], D["O"] = sd, C, O
    return D.iloc[rows]


def market(D):
    """adds the whole market's state (these 20 coins) and each coin against it; D = {coin: features}"""
    import pandas as pd
    B = D["BTC"].set_index("T")
    M = {f"m_btc_{k}": B[k] for k in ("r1", "r4", "r24", "r168", "r720", "iz1", "iz4", "iz24", "iz168", "volr", "volr7", "w24_ord", "w24_poc", "w168_poc", "pos168", "pos720")}
    P = {k: pd.concat([D[s].set_index("T")[k].rename(s) for s in SYMS], axis=1) for k in ("r1", "r4", "r24", "r168", "iz24")}
    M.update({f"m_mean_{k}": v.mean(axis=1) for k, v in P.items()})
    M.update({f"m_up_{k}": (v > 0).sum(axis=1) / v.notna().sum(axis=1) for k, v in P.items() if k != "iz24"})
    M["m_disp24"] = P["r24"].std(axis=1)
    M = pd.DataFrame(M).astype("float32")
    for s in SYMS:
        d = D[s].join(M, on="T")
        for k in ("r1", "r4", "r24", "r168"):
            d[f"rel_{k}"], d[f"relb_{k}"] = d[k] - d[f"m_mean_{k}"], d[k] - d[f"m_btc_{k}"]
        D[s] = d
    return D


# --------------------------------------------------------------------------------------------- model
def ridge(X, y):
    mu, s = np.nanmean(X, 0), np.nanstd(X, 0) + 1e-6
    A = np.nan_to_num(np.clip((X - mu) / s, -4, 4)).astype("float64")
    b = np.linalg.solve(A.T @ A + 1000 * np.eye(A.shape[1]), A.T @ (y - y.mean()))
    return mu, s, b, float(y.mean())


def rpred(m, X):
    return np.nan_to_num(np.clip((X - m[0]) / m[1], -4, 4)).astype("float64") @ m[2] + m[3]


def gbm(X, y):
    import lightgbm as lgb
    p = dict(objective="l2", num_leaves=15, learning_rate=.03, min_data_in_leaf=int(min(1000, max(20, .01 * len(y)))), feature_fraction=.5,
             lambda_l2=50, max_bin=63, num_threads=int(os.environ.get("TH", 1)), seed=3, verbose=-1)
    return lgb.train(p, lgb.Dataset(X, y), 300)


def logit(f, u):
    s = f.std() + 1e-12
    x, b = np.c_[np.ones(len(f)), f / s], np.zeros(2)
    for _ in range(25):
        p = 1 / (1 + np.exp(-x @ b))
        b += np.linalg.solve(x.T @ (x * (p * (1 - p))[:, None]) + 1e-6 * np.eye(2), x.T @ (u - p))
    return float(b[0]), float(b[1] / s)


def half(t):
    g = time.gmtime(t)
    return int(__import__("calendar").timegm((g.tm_year, 1 if g.tm_mon < 7 else 7, 1, 0, 0, 0)))


def forecast(m, X):
    """probability of up and strength (0 no view, 1 view, 2 strongest) for rows of features"""
    import lightgbm as lgb
    f = rpred(m["ridge"], X) / m["sr"] + lgb.Booster(model_str=m["gbm"]).predict(X, num_threads=1) / m["sg"]
    p = 1 / (1 + np.exp(-(m["b0"] + m["b1"] * f)))
    v = ((np.abs(f) >= m["q"]) * 1 + (np.abs(f) >= m["q5"])) * (m["b1"] > 0)
    return p, v


def fit(per=None):
    """the running half-year's model: rows whose outcome was known a week before it starts; the year before it is held out
    first for the probability and for the view's threshold (protocol: the strongest 20 % of that year)"""
    import pandas as pd
    per = per or half(time.time())
    D = {}
    for s in SYMS:
        a = store(s)
        D[s] = feats(a, [i for i in range(len(a)) if (a[i, 0] + 3600) % SEC == 0]).assign(i=[i for i in range(len(a)) if (a[i, 0] + 3600) % SEC == 0])
        i = D[s].i.values
        x, ok = i + H, i + H < len(a)
        y = np.full(len(i), np.nan)
        y[ok] = np.log(a[x[ok], 4] / a[i[ok] + 1, 1])
        gap = np.full(len(i), np.inf)
        gap[ok] = a[x[ok], 0] - a[i[ok], 0]
        y[gap > H * 3600] = np.nan
        D[s]["y"], D[s]["end"] = y, D[s]["T"].values + SEC
        print("features", s, len(i), flush=True)
    Z = pd.concat(market(D).values(), ignore_index=True)
    Z = Z[Z.y.notna() & Z.r720.notna() & Z.volr7.notna() & (Z.end < per - 604800)].reset_index(drop=True)
    names = [c for c in Z.columns if c not in ("T", "sd", "C", "O", "i", "y", "end")]
    ty = (Z.y / (Z.sd.astype("float32") * np.sqrt(H))).clip(-4, 4).values
    X = Z[names].values.astype("float32")
    cal, t0 = (Z["T"] >= per - 365 * 86400).values, (Z.end < per - 366 * 86400).values
    r0, g0, r1, g1 = ridge(X[t0], ty[t0]), gbm(X[t0], ty[t0]), ridge(X, ty), gbm(X, ty)
    cr, cg = rpred(r0, X[cal]), g0.predict(X[cal])
    c = cr / cr.std() + cg / cg.std()
    b0, b1 = logit(c, (ty[cal] > 0) * 1.0)
    m = {"per": per, "rows": int(len(Z)), "names": names, "ridge": [list(map(float, r1[0])), list(map(float, r1[1])), list(map(float, r1[2])), r1[3]], "gbm": g1.model_to_string(),
         "sr": float(cr.std()), "sg": float(cg.std()), "b0": b0, "b1": b1, "q": float(np.quantile(np.abs(c), .8)), "q5": float(np.quantile(np.abs(c), .95)), "author": "Omid Dabbaghchi Mokri"}
    os.makedirs(os.path.dirname(MODEL), exist_ok=True)
    with gzip.GzipFile(MODEL, "wb", mtime=0) as f:
        f.write(json.dumps(m).encode())
    print("model", time.strftime("%Y-%m-%d", time.gmtime(per)), len(Z), "rows", os.path.getsize(MODEL) // 1024, "KB")


def model():
    m = json.loads(gzip.open(MODEL).read())
    m["ridge"] = [np.array(m["ridge"][0]), np.array(m["ridge"][1]), np.array(m["ridge"][2]), m["ridge"][3]]
    return m


# --------------------------------------------------------------------------------------------- candles
def store(sym, last=None):
    fs = sorted(glob.glob(os.path.join(DATA, "ohlc", sym, "1h", "*.json")))
    m = {}
    for f in fs[-last:] if last else fs:
        for r in json.load(open(f, encoding="utf-8")):
            m[int(r[0])] = r[:7]
    a = np.array([m[k] for k in sorted(m)], float)
    return a[(a[:, 2] >= a[:, 3]) & (a[:, 3] > 0)]


def candles(sym, T):
    """the closed hours up to T: the site's own store, and Binance for what the store doesn't have yet"""
    a = store(sym, 4)
    if a[-1, 0] + 3600 < T:
        import market as M
        k = M.binance("/api/v3/klines", {"symbol": f"{sym}USDT", "interval": "1h", "startTime": int(a[-1, 0] + 3600) * 1000, "limit": 1000})
        b = [[r[0] / 1000, *map(float, r[1:6]), float(r[9])] for r in k if r[0] / 1000 + 3600 <= T]
        if b:
            a = np.vstack([a, np.array(b)])
    a = a[a[:, 0] + 3600 <= T][-NEED:]
    if a[-1, 0] + 3600 != T or len(a) < 1200:
        raise RuntimeError(f"{sym}: the hour before {T} is not there")
    return a


# --------------------------------------------------------------------------------------------- the page's file and the ledger
def load():
    try:
        return json.load(open(OUT, encoding="utf-8"))
    except Exception:  # noqa: BLE001
        return {}


def ledger(T, now, P, A):
    """adds the new forecasts and completes earlier rows whose period is over; returns the live record"""
    os.makedirs(LED, exist_ok=True)
    head = ["period_start", "written_at", "coin", "p_up", "view", "open", "close", "right"]
    n = hit = 0
    for f in sorted({*glob.glob(os.path.join(LED, "*.csv")), os.path.join(LED, time.strftime("%Y", time.gmtime(T)) + ".csv")}):
        rows = list(csv.reader(open(f, encoding="utf-8")))[1:] if os.path.exists(f) else []
        for r in rows:
            t, s = int(r[0]), r[2]
            if not r[6] and s in A and t + SEC <= A[s][-1, 0] + 3600:
                w = A[s][(A[s][:, 0] >= t) & (A[s][:, 0] < t + SEC)]
                if len(w) == H:
                    o, c = w[0, 1], w[-1, 4]
                    r[5], r[6] = repr(float(o)), repr(float(c))
                    r[7] = "" if o == c else str(int((c > o) == (float(r[3]) >= .5)))
            if int(r[4]) and r[7]:
                n, hit = n + 1, hit + int(r[7])
        if os.path.basename(f)[:4] == time.strftime("%Y", time.gmtime(T)) and not any(int(r[0]) == T for r in rows):
            rows += [[str(T), str(now), s, f"{P[s][0]:.4f}", str(P[s][1]), "", "", ""] for s in SYMS]
        with open(f, "w", encoding="utf-8", newline="") as o:
            w = csv.writer(o, lineterminator="\n")
            w.writerow(head)
            w.writerows(rows)
    return n, hit


def last_close(now=None):
    return int((now or time.time()) // SEC * SEC)


def due(now=None):
    now = now or time.time()
    T, d = last_close(now), load()
    if d.get("T", 0) < T:
        return "run"
    w = T + SEC - now
    return f"wait {int(w) + 12}" if w <= 1500 else "no"


def predict(T, get=candles):
    import pandas as pd
    m = model()
    if m["per"] != half(T):
        raise RuntimeError("the model of this half-year is not fitted yet")
    A = {s: get(s, T) for s in SYMS}
    D = market({s: feats(A[s], [len(A[s]) - 1]) for s in SYMS})
    Z = pd.concat([D[s] for s in SYMS], ignore_index=True)
    assert (Z["T"] == T).all()
    p, v = forecast(m, Z[m["names"]].values.astype("float32"))
    return {s: (float(p[i]), int(v[i])) for i, s in enumerate(SYMS)}, A, m


def main():
    T, now, d = last_close(), int(time.time()), load()
    if d.get("T", 0) >= T:
        print("already there")
        return
    P, A, m = predict(T)
    n, hit = ledger(T, now, P, A)
    d["since"] = d.get("since") or T
    log = [x for x in d.get("log", []) if x[0] < T] + [[T, [[round(P[s][0], 3), P[s][1]] for s in SYMS]]]
    d.update(v=1, T=T, made=now, sec=SEC, syms=SYMS, live=[n, hit], log=log[-KEEP:], model=m["per"])
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(d, f, separators=(",", ":"))
    print("forecast", time.strftime("%Y-%m-%d %H:%M", time.gmtime(T)), "written", now - T, "s after the close; views:", {s: round(P[s][0], 3) for s in SYMS if P[s][1]}, "live record", n, hit)


if __name__ == "__main__":
    warnings.filterwarnings("ignore")
    sys.path.insert(0, os.path.join(ROOT, "scripts"))
    if "--due" in sys.argv:
        print(due())
    elif "--fit" in sys.argv:
        fit()
    elif "--model-due" in sys.argv:
        print("fit" if not os.path.exists(MODEL) or json.loads(gzip.open(MODEL).read())["per"] != half(last_close()) else "no")
    else:
        main()
