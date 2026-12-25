#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
نگهبان سلامت (Watchdog) — بعد از هر اجرای ورک‌فلو

بررسی‌ها: تازگی پست‌های تلگرام، تازگی داده‌های بازار، سالم‌بودن فایل‌های JSON،
افت ناگهانی تعداد پست‌ها، نتیجهٔ هر مرحلهٔ ورک‌فلو (از متغیرهای STEP_*).

خروجی: data/health.json
هشدار تلگرام: اگر TG_BOT_TOKEN و TG_ALERT_CHAT تنظیم شده باشند و وضعیت عوض شود
(سالم → خطا یا خطا → سالم) پیام می‌فرستد؛ پیام تکراری نمی‌فرستد.
"""
import json
import os
import subprocess
from datetime import datetime, timedelta, timezone

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
OUT = os.path.join(D, "health.json")


def load(name):
    try:
        return json.load(open(os.path.join(D, name), encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        return e


def age_h(iso):
    return (datetime.now(timezone.utc) - datetime.fromisoformat(iso)).total_seconds() / 3600


def saved_age_h():
    """how old the market data in the repository is, before this run saves its own. The bot, the reports and the channel
    read that copy; a run that builds the site and cannot save its data leaves it standing (2026-12-25, 16 hours)"""
    # main as it is now, not the commit this run was started for: that one can be older than the last save
    ref = "HEAD"
    if subprocess.run(["git", "fetch", "-q", "--depth", "1", "origin", "main"], cwd=ROOT, capture_output=True, timeout=120).returncode == 0:
        ref = "FETCH_HEAD"
    r = subprocess.run(["git", "show", ref + ":data/market.json"], cwd=ROOT, capture_output=True, timeout=60, check=True)
    return age_h(json.loads(r.stdout)["updated_at"])


def forex_open(t):
    """is the currency market open at a moment: Sunday 22:00 to Friday 22:00 UTC, without Christmas and New Year"""
    w, h = t.weekday(), t.hour
    if (t.month, t.day) in ((12, 25), (1, 1)) or w == 5:
        return False
    return h < 21 if w == 4 else h >= 23 if w == 6 else True


def markets(add):
    last = load("last.json")
    p, now = last["p"], datetime.now(timezone.utc)
    want = ["FX_" + x for x in load("fxo/index.json")["s"]] + ["FX_USDCNY", "FX_USDINR", "FX_USDBRL", "FX_USDKRW", "FX_USDRUB"] + list(load("ohlc/index.json")["s"]) + ["IR_USD", "IR_USDT"]
    none = [s for s in want if s not in p]
    add("markets_price", not none, f"{len(p)} بازار آخرین قیمت دارند" + (f"؛ بی‌قیمت: {', '.join(none[:6])}" if none else ""), "warn")

    def age(f):
        a = [now.timestamp() - v[0] for s, v in p.items() if f(s)]
        return min(a) / 3600 if a else 1e9
    fx, co = age(lambda s: s.startswith("FX_") and s[3:] in load("fxo/index.json")["s"]), age(lambda s: "_" not in s or s.endswith("_PERP"))
    long_open = all(forex_open(now - timedelta(hours=h)) for h in range(0, 11))
    add("markets_forex", fx < 10 or not long_open, f"تازه‌ترین کندل فارکس {fx:.1f} ساعت پیش", "warn")
    add("markets_store", co < 14, f"تازه‌ترین کندل انبار کوین‌ها {co:.1f} ساعت پیش", "warn")
    k = load("keep.json")
    rec = [x for x in (k.get("log", []) if isinstance(k, dict) else []) if age_h(x["t"].replace("Z", "+00:00")) < 6]
    add("data_keep", not rec, "؛ ".join(f"{x['f']}: {x['why']}" for x in rec[:3]) or "هیچ فایل خرابی کنار گذاشته نشده", "warn")


def main():
    prev = load("health.json")
    prev = prev if isinstance(prev, dict) else {}
    checks = []

    def add(name, ok, msg, level="error"):
        checks.append({"name": name, "ok": bool(ok), "level": "ok" if ok else level, "msg": msg})

    posts = load("posts.json")
    if isinstance(posts, Exception):
        add("posts_json", False, f"posts.json خراب است: {posts}")
    else:
        add("posts_json", True, f"{len(posts)} پست")
        newest = max((p["date"] for p in posts if p.get("date")), default=None)
        if newest:
            h = age_h(newest)
            add("telegram_fresh", h < 36, f"آخرین پست {h:.1f} ساعت پیش", "warn")
        pc = prev.get("post_count")
        add("no_data_loss", not pc or len(posts) >= pc * 0.9, f"قبلی {pc}، فعلی {len(posts)}")
        tr = sum(1 for p in posts if p.get("tr"))
        add("translations", True, f"{tr} پست ترجمه‌شده")
    m = load("market.json")
    if isinstance(m, Exception):
        add("market_json", False, f"market.json: {m}", "warn")
    else:
        h = age_h(m["updated_at"])
        add("market_fresh", h < 1.5 and not m.get("stale"), f"بازار {h*60:.0f} دقیقه پیش، {len(m.get('coins', []))} کوین", "warn")
        add("market_sources", len(m.get("errors", [])) <= max(2, len(m.get("coins", [])) // 10), "; ".join(m.get("errors", [])[:3]) or "همهٔ منابع پاسخ دادند", "warn")
    try:
        hs = saved_age_h()
        add("market_saved", hs < 2, f"دادهٔ بازار ذخیره‌شده در مخزن {hs:.1f} ساعت پیش")
    except Exception as e:  # noqa: BLE001
        add("market_saved", False, f"دادهٔ ذخیره‌شده خوانده نشد: {type(e).__name__}", "warn")
    nw = load("news.json")
    if isinstance(nw, dict):
        okf = sum(1 for f in nw.get("feeds", {}).values() if f.get("ok"))
        add("news_feeds", okf >= 2, f"{okf}/{len(nw.get('feeds', {}))} منبع خبری پاسخ دادند", "warn")
    kd = load("kind.json")
    if isinstance(kd, dict) and kd.get("updated_at"):
        hk = age_h(kd["updated_at"])
        add("indicators_engine", hk < 8, f"موتور اندیکاتورها {hk:.1f} ساعت پیش", "warn")
    sgn = load("signals.json")
    if isinstance(sgn, dict):
        add("signals", True, f"{len(sgn.get('signals', []))} سیگنال؛ رله: {(sgn.get('relay') or {}).get('channel') or 'خاموش'}")
    # the markets of /market/ (owner, 2026-12-25): every one has a last price, none has stood still, nothing was thrown away
    try:
        markets(add)
    except Exception as e:  # noqa: BLE001
        add("markets_price", False, f"قیمت‌های آخر بازارها خوانده نشد: {type(e).__name__}", "warn")
    for k, v in os.environ.items():
        if k.startswith("STEP_") and v:
            add(k[5:].lower(), v in ("success", "skipped"), f"مرحلهٔ {k[5:].lower()}: {v}")

    errors = [c for c in checks if c["level"] == "error"]
    warns = [c for c in checks if c["level"] == "warn"]
    status = "error" if errors else "warn" if warns else "ok"
    out = {"checked_at": datetime.now(timezone.utc).isoformat(), "status": status, "checks": checks,
           "post_count": len(posts) if isinstance(posts, list) else prev.get("post_count"),
           "last_alert_status": prev.get("last_alert_status", "ok")}
    # freshness of every dataset for the public /status/ page (time of the last successful update + size)
    files = {}
    for fn in sorted(os.listdir(D)):
        if not fn.endswith(".json"):
            continue
        d = load(fn)
        ts = None
        if isinstance(d, dict):
            ts = d.get("updated_at") or d.get("generated_at") or d.get("checked_at") or d.get("at")
        elif isinstance(d, list) and d and isinstance(d[0], dict):
            ts = max((x.get("date") or x.get("at") or "" for x in d[:50]), default=None) or None
        files[fn[:-5]] = {"at": ts, "kb": round(os.path.getsize(os.path.join(D, fn)) / 1024)}
    hi = load("history/index.json")
    if isinstance(hi, dict):
        files["history"] = {"at": hi.get("updated_at"), "kb": round(os.path.getsize(os.path.join(D, "history", "index.json")) / 1024)}
    out["files"] = files

    tok, chat = os.environ.get("TG_BOT_TOKEN"), os.environ.get("TG_ALERT_CHAT")
    changed = status != out["last_alert_status"]
    if changed:
        import notify
        icon = {"ok": "✅", "warn": "⚠️", "error": "🚨"}[status]
        rows = [f"{c['name']}: {c['msg']}" for c in errors + warns]
        lines = [f"{icon} entekhab.net — وضعیت: {status}"] + [f"• {r}" for r in rows]
        if tok and chat:
            try:
                requests.post(f"https://api.telegram.org/bot{tok}/sendMessage",
                              json={"chat_id": chat, "text": "\n".join(lines)}, timeout=20).raise_for_status()
                out["last_alert_status"] = status
            except Exception as e:  # noqa: BLE001
                print(f"alert failed: {e}")
        if notify.send(embeds=[notify.health_embed(status, rows)]):
            out["last_alert_status"] = status
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(status, [c["name"] for c in errors + warns])


if __name__ == "__main__":
    main()
