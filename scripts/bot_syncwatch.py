#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Is the site's data still being saved? The bot looks every ten minutes and tells the owner once when it stops.
Author: Omid Dabbaghchi Mokri.

On 2026-12-25 the long run of the site (posts, market data) could not save anything for 17 hours and nobody was told,
because its own health check runs inside it. The bot lives elsewhere, so it can see from outside: data/market.json in the
repository older than two hours = one message; a second one when the data moves again. No repeats in between.
"""
import logging
import threading
import time
from datetime import datetime, timezone

import requests

import fresh as FR

log = logging.getLogger("syncwatch")
URL = "https://raw.githubusercontent.com/omidmokri/coinkurd/main/data/market.json"
HOURS, EVERY = 2.0, 600


def age():
    """hours since the saved market data was made; None when GitHub does not answer (that is no news about the data)"""
    try:
        r = requests.get(URL, timeout=30)
        r.raise_for_status()
        t = FR.when(r.json())
    except (requests.RequestException, ValueError):
        return None
    return (datetime.now(timezone.utc) - t).total_seconds() / 3600 if t else None


def look(s, tell, get=age):
    """one look: tells about a change only. Two looks in a row must agree before anyone is told."""
    h, st = get(), s.setdefault("syncwatch", {"late": False, "seen": 0})
    if h is None:
        return
    late = h > HOURS
    st["seen"] = st["seen"] + 1 if late != st["late"] else 0
    if st["seen"] < 2:
        return
    st.update(late=late, seen=0)
    if late:
        tell(f"⚠️ دادهٔ سایت بیش از {h:.0f} ساعت است ذخیره نشده: پست‌های کانال و عددهای بازار روی سایت تازه نمی‌شوند. "
             "گزارش‌ها تا درست شدنش عدد کهنه چاپ نمی‌کنند.")
    else:
        tell("✅ دادهٔ سایت دوباره ذخیره می‌شود؛ پست‌ها و عددهای بازار تازه‌اند.")


def start(s, tell):
    def loop():
        time.sleep(180)
        while True:
            try:
                look(s, tell)
            except Exception:  # noqa: BLE001
                log.exception("syncwatch")
            time.sleep(EVERY)
    th = threading.Thread(target=loop, name="syncwatch", daemon=True)
    th.start()
    return th
