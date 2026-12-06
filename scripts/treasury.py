#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
The bitcoin held by public companies, for /charts/treasuries/.

One free, keyless source: CoinGecko's public treasury list (/companies/public_treasury/bitcoin), which gives every
listed company's holding, what it paid and what the holding is worth now. The price itself comes from the site's own
data/market.json, so the page and the rest of the site never disagree about the price of bitcoin.

Nothing is copied from anyone's dashboard: the figures are the public filings CoinGecko collects, and the history is
the site's own — one reading a day, kept here for good, so the page can draw how each treasury grew.

  data/obs/treasury.json
    {updated_at, btc_price, total:{btc, value, pct}, companies:[{sym, name, country, btc, cost, value, pct}],
     hist: {<sym>: [[day, btc], ...], "_total": [...]}}
"""
import json
import os
from datetime import datetime, timezone

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "obs", "treasury.json")
URL = "https://api.coingecko.com/api/v3/companies/public_treasury/bitcoin"
KEEP = 2000                                              # days of history kept per company
UA = {"User-Agent": "entekhab.net market data (+https://entekhab.net)", "Accept": "application/json"}


def load(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


def price():
    """bitcoin's price from the site's own market file; None when it is not there"""
    m = load(os.path.join(ROOT, "data", "market.json"), {}) or {}
    for c in m.get("coins") or []:
        if c.get("coin") == "BTC" and isinstance(c.get("price"), (int, float)) and c["price"] > 0:
            return float(c["price"])
    return None


def sym_of(c):
    """NASDAQ:MSTR -> MSTR, MSTR.US -> MSTR;  a company without a ticker keeps its name"""
    s = str(c.get("symbol") or "").strip()
    s = s.split(":")[-1].strip().upper()
    if "." in s:                                   # CoinGecko also sends MSTR.US / 3350.JP
        head, tail = s.rsplit(".", 1)
        if head and tail.isalpha() and len(tail) <= 3:
            s = head
    return s or str(c.get("name") or "")[:12].upper()


def main():
    old = load(OUT, {}) or {}
    try:
        j = requests.get(URL, timeout=30, headers=UA).json()
    except Exception as e:  # noqa: BLE001  a source that cannot be reached leaves the file exactly as it was
        print("treasury: source not reached: %s" % str(e)[:140])
        return 0
    rows = j.get("companies")
    if not isinstance(rows, list) or not rows:
        print("treasury: no companies in the answer, nothing changed")
        return 0

    px = price()
    out, seen = [], {}
    for c in rows:
        try:
            btc = float(c.get("total_holdings") or 0)
        except (TypeError, ValueError):
            continue
        if btc <= 0:
            continue
        sym = sym_of(c)
        if sym in seen:                                  # one line per company
            continue
        seen[sym] = 1
        cost = float(c.get("total_entry_value_usd") or 0)
        val = btc * px if px else float(c.get("total_current_value_usd") or 0)
        out.append({"sym": sym, "name": str(c.get("name") or sym)[:60], "country": str(c.get("country") or "")[:4],
                    "btc": round(btc, 2), "cost": round(cost), "value": round(val),
                    "pct": round(float(c.get("percentage_of_total_supply") or 0), 6)})
    out.sort(key=lambda x: -x["btc"])

    tot_btc = round(sum(x["btc"] for x in out), 2)
    total = {"btc": tot_btc, "value": round(tot_btc * px) if px else round(sum(x["value"] for x in out)),
             "cost": round(sum(x["cost"] for x in out)), "pct": round(sum(x["pct"] for x in out), 6),
             "n": len(out)}

    # one reading a day, kept for good: the day's last reading wins
    now = datetime.now(timezone.utc)
    day = int(now.timestamp()) // 86400 * 86400
    hist = old.get("hist") if isinstance(old.get("hist"), dict) else {}
    keep = set(x["sym"] for x in out[:40]) | {"_total"}
    tidy = {}                                            # carry a renamed ticker's history over, drop the rest
    for k, v in hist.items():
        nk = k if k == "_total" else sym_of({"symbol": k})
        if nk in keep and nk not in tidy:
            tidy[nk] = v
    hist = tidy
    for x in out[:40]:                                   # the forty largest keep a history of their own
        h = [r for r in (hist.get(x["sym"]) or []) if isinstance(r, list) and len(r) == 2 and r[0] != day]
        h.append([day, x["btc"]])
        hist[x["sym"]] = sorted(h)[-KEEP:]
    h = [r for r in (hist.get("_total") or []) if isinstance(r, list) and len(r) == 2 and r[0] != day]
    h.append([day, tot_btc])
    hist["_total"] = sorted(h)[-KEEP:]

    doc = {"updated_at": now.isoformat(timespec="seconds"), "btc_price": px, "src": "CoinGecko public treasuries",
           "total": total, "companies": out[:120], "hist": hist}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print("treasury: %d companies, %.0f BTC, history for %d" % (len(out), tot_btc, len(hist) - 1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
