#!/usr/bin/env python3
"""
Posts the twice-daily picture report of @Coin_Kurd on instagram.com/coin_kurd — Author: Omid Dabbaghchi Mokri.

Instagram's own free publishing API (graph.facebook.com), Python's standard library only, no open port.
The Telegram bot leaves a note (/shared/bot/edition.json) after a report is in the channel; this service, the only place
that holds the Instagram key, then makes one carousel of the ten pictures with the text and publishes it.

What it guarantees
  • it posts only while the switch /config/on exists, only morning/evening reports made after the switch was turned on,
    each report once, and only on the account named in ACCOUNT
  • before Instagram gets an address, the ten pictures are fetched from it and compared with the bot's checksums
  • publishing works on a container, and Instagram publishes a container once: when an answer is lost, the container and
    the page's newest posts are read first, so a report is never posted twice
  • a report older than MAX_AGE is dropped, never posted late with old prices
  • the key goes to Instagram's own API only, over HTTPS, and is cut out of every message and log line

instagram.py run | check (everything except publishing) | status
"""
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

API = os.environ.get("IG_API", "https://graph.facebook.com/v26.0")
ACCOUNT = os.environ.get("IG_ACCOUNT", "coin_kurd")
CONFIG = os.environ.get("IG_CONFIG", "/config")
SHARED = os.environ.get("IG_SHARED", "/shared")
RAW = os.environ.get("IG_RAW", "https://raw.githubusercontent.com/omidmokri/coinkurd/")
SAMPLE = os.environ.get("IG_SAMPLE", "")      # commit of the edition «check» uses until the bot has left one
TICK = float(os.environ.get("IG_TICK", "20"))
POLL = float(os.environ.get("IG_POLL", "10"))
MAX_AGE = timedelta(hours=3)
RETRY = float(os.environ.get("IG_RETRY", "300"))
MAX_TRIES = 8
KEEP = 60
NEED = ("instagram_basic", "instagram_content_publish")
KEY_RE = re.compile(r"^\d{4}-\d{2}-\d{2}:[me]$")


class Refused(Exception):
    """an answer from Instagram that says no; .final when trying again cannot help"""
    def __init__(self, msg, final=False, code=None):
        super().__init__(msg)
        self.final, self.code = final, code


class Lost(Exception):
    """no usable answer: the request may or may not have been carried out"""


def now():
    return datetime.now(timezone.utc)


def token():
    with open(os.path.join(CONFIG, "token")) as f:
        return f.read().strip()


def clean(s):
    s = str(s)
    try:
        t = token()
        if t:
            s = s.replace(t, "***").replace(urllib.parse.quote(t, safe=""), "***")
    except OSError:
        pass
    return re.sub(r"(access_token|input_token)=[^&\s\"']+", r"\1=***", s)[:400]


def log(*a):
    print(now().strftime("%F %T"), clean(" ".join(map(str, a))), flush=True)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):          # the key must never follow a redirect to another address
        return None


OPEN = urllib.request.build_opener(NoRedirect)


def call(method, path, **params):
    data = urllib.parse.urlencode(params)
    url = f"{API}/{path}" + (f"?{data}" if method == "GET" and data else "")
    rq = urllib.request.Request(url, method=method, data=data.encode() if method == "POST" else None,
                                headers={"Authorization": "Bearer " + token(), "User-Agent": "entekhab-instagram/1"})
    try:
        with OPEN.open(rq, timeout=90) as r:
            body = r.read(2_000_000)
    except urllib.error.HTTPError as ex:
        body = ex.read(200_000)
        try:
            e = json.loads(body)["error"]
        except Exception:
            raise (Lost if ex.code >= 500 else Refused)(f"HTTP {ex.code}")
        code = e.get("code")
        msg = f"{e.get('error_user_msg') or e.get('message')} (code {code}/{e.get('error_subcode')})"
        # 10, 190, 200-299: the key or its permissions; nothing changes until a person acts
        raise Refused(clean(msg), final=code in (10, 190) or (isinstance(code, int) and 200 <= code < 300), code=code)
    except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as ex:
        raise Lost(clean(ex))
    try:
        return json.loads(body)
    except ValueError:
        raise Lost("an answer that is not JSON")


def account():
    """the id of ACCOUNT, and of no other account the key may also open"""
    rows = call("GET", "me/assigned_instagram_accounts", fields="id,username").get("data") or []
    for r in rows:
        if str(r.get("username", "")).lower() == ACCOUNT.lower():
            return str(r["id"])
    names = ", ".join(str(r.get("username")) for r in rows) or "none"
    raise Refused(f"this key does not open @{ACCOUNT} (it opens: {names})", final=True)


def key_info():
    """→ (expiry: a datetime, None for never, "unknown" when Instagram does not say; missing permissions)"""
    try:
        d = call("GET", "debug_token", input_token=token()).get("data")
    except Refused as ex:
        if ex.code == 190:
            raise
        d = None                                   # some keys may not ask about themselves; the posting test decides
    if not d:
        return "unknown", []
    if d.get("is_valid") is False:
        raise Refused("the key is not valid any more", final=True)
    have = set(d.get("scopes") or [])
    ends = [int(d[k]) for k in ("expires_at", "data_access_expires_at") if d.get(k)]
    return (datetime.fromtimestamp(min(ends), timezone.utc) if ends else None), [s for s in NEED if have and s not in have]


# ------------------------------------------------------------------ files
def read(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return None


def write(path, doc):
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    os.replace(path + ".tmp", path)


def state():
    return read(os.path.join(SHARED, "poster", "state.json")) or {"done": {}}


def save(st):
    for k in sorted(st["done"])[:-KEEP]:
        del st["done"][k]
    write(os.path.join(SHARED, "poster", "state.json"), st)


def notice(nid, text):
    """one line for the admins; the bot passes it on in Telegram, once per id"""
    p = os.path.join(SHARED, "poster", "notice.json")
    items = [x for x in (read(p) or {}).get("items", []) if x.get("id") != nid][-9:]
    write(p, {"items": items + [{"id": nid, "text": clean(text), "at": now().isoformat()}]})


def fetch(url, limit=8_000_000):
    rq = urllib.request.Request(url, headers={"User-Agent": "entekhab-instagram/1"})
    with OPEN.open(rq, timeout=60) as r:
        return r.read(limit + 1), r.headers.get_content_type()


def verify(ed):
    """→ the ten addresses, after fetching each one the way Instagram will and comparing it with the bot's checksum"""
    base = str(ed.get("base") or "")
    if not re.fullmatch(re.escape(RAW) + r"[0-9a-f]{40}/", base):
        raise Refused("the pictures' address is not the outbox", final=True)
    files = ed.get("files") or []
    if len(files) != 10:
        raise Refused(f"{len(files)} pictures instead of 10", final=True)
    cap = ed.get("caption") or ""
    if not cap.strip() or len(cap.encode("utf-16-le")) // 2 > 2200 or cap.count("#") > 30:
        raise Refused("the text does not fit Instagram", final=True)
    urls = []
    for i, f in enumerate(files, 1):
        if f.get("name") != f"{i:02d}.jpg":
            raise Refused("unexpected picture name", final=True)
        url = base + f["name"]
        try:
            b, kind = fetch(url)
        except Exception as ex:
            raise Lost(f"picture {i} is not reachable yet: {clean(ex)}")
        if kind != "image/jpeg" or b[:3] != b"\xff\xd8\xff" or hashlib.sha256(b).hexdigest() != f.get("sha256"):
            raise Refused(f"picture {i} is not the one the bot made", final=True)
        urls.append(url)
    return urls


# ------------------------------------------------------------------ Instagram
def finished(cid, limit=300):
    """waits until Instagram has taken the container in"""
    t = time.time()
    while True:
        r = call("GET", cid, fields="status_code,status")
        s = r.get("status_code")
        if s in ("FINISHED", "PUBLISHED"):
            return s
        if s in ("ERROR", "EXPIRED"):
            raise Refused(f"Instagram could not use it: {r.get('status') or s}")
        if time.time() - t > limit:
            raise Refused("Instagram is still working on the pictures after five minutes")
        time.sleep(POLL)


def carousel(ig, urls, cap):
    """ten picture containers and the carousel around them, ready to publish; nothing is on the page yet"""
    kids = [call("POST", f"{ig}/media", image_url=u, is_carousel_item="true")["id"] for u in urls]
    for k in kids:
        finished(k)
    cid = call("POST", f"{ig}/media", media_type="CAROUSEL", children=",".join(kids), caption=cap)["id"]
    finished(cid)
    return cid


def on_page(ig, cap, since):
    """the page's own newest posts: is this text there already?"""
    for m in call("GET", f"{ig}/media", fields="id,caption,permalink,timestamp", limit="10").get("data") or []:
        at = datetime.strptime(m["timestamp"], "%Y-%m-%dT%H:%M:%S%z")
        if at >= since and " ".join((m.get("caption") or "").split()) == " ".join(cap.split()):
            return m
    return None


def publish(ed, rec, persist):
    """→ permalink. rec keeps the container between tries, so a lost answer is looked up and never repeated blindly"""
    ig = account()
    since = datetime.fromisoformat(ed["saved_at"]) - timedelta(minutes=5)
    if rec.get("container"):
        if finished(rec["container"]) == "PUBLISHED":
            m = on_page(ig, ed["caption"], since)
            return (m or {}).get("permalink") or f"https://www.instagram.com/{ACCOUNT}/"
    else:
        cid = carousel(ig, verify(ed), ed["caption"])
        rec["container"] = cid
        persist()                                  # before publishing: a restart from here on knows the container
    m = on_page(ig, ed["caption"], since)
    if m:
        return m["permalink"]
    if datetime.now(timezone.utc) - datetime.fromisoformat(ed["slot"]) > MAX_AGE or not switched_on(ed):
        raise Refused("no longer due", final=True)
    r = call("POST", f"{ig}/media_publish", creation_id=rec["container"])
    if r.get("config_issue"):
        log("Instagram published with a remark:", r["config_issue"])
        notice(ed["key"] + ":remark", f"گزارش {ed['key']} روی اینستاگرام رفت، ولی اینستاگرام نوشته: {r['config_issue']}. یه نگاه به پست بنداز.")
    try:
        return call("GET", r["id"], fields="permalink")["permalink"]
    except (Refused, Lost, KeyError):              # it is on the page; only its link is missing
        return f"https://www.instagram.com/{ACCOUNT}/"


def switched_on(ed=None):
    try:
        t = datetime.fromtimestamp(os.stat(os.path.join(CONFIG, "on")).st_mtime, timezone.utc)
    except OSError:
        return False
    return ed is None or datetime.fromisoformat(ed["saved_at"]) >= t


def tick():
    ed = read(os.path.join(SHARED, "bot", "edition.json"))
    if not ed or not KEY_RE.match(str(ed.get("key"))) or not switched_on(ed):
        return
    st = state()
    rec = st["done"].setdefault(ed["key"], {"state": "pending", "tries": 0})
    if rec["state"] != "pending" or time.time() < rec.get("next", 0):
        return
    persist = lambda: save(st)
    late = now() - datetime.fromisoformat(ed["slot"]) > MAX_AGE
    if (late or rec["tries"] >= MAX_TRIES) and rec.get("container"):
        try:                                       # the last answer may have been lost after a post that did appear
            if call("GET", rec["container"], fields="status_code").get("status_code") == "PUBLISHED":
                rec.update(state="ok", link=f"https://www.instagram.com/{ACCOUNT}/", at=now().isoformat())
                persist()
                return
        except (Refused, Lost):
            pass
    if late or rec["tries"] >= MAX_TRIES:
        rec.update(state="failed", at=now().isoformat())
        persist()
        log("report", ed["key"], "given up:", rec.get("why"))
        notice(ed["key"], f"گزارش {ed['key']} روی اینستاگرام نرفت (تلگرام سر جایش است). علت: {rec.get('why') or 'وقتش گذشت'}")
        return
    rec["tries"] += 1
    rec["next"] = time.time() + RETRY
    persist()
    try:
        link = publish(ed, rec, persist)
        rec.update(state="ok", link=link, at=now().isoformat())
        rec.pop("why", None)
        log("report", ed["key"], "is on Instagram:", link)
    except Lost as ex:
        rec["why"] = clean(ex)
        log("report", ed["key"], "no answer, trying again:", ex)
    except Refused as ex:
        rec["why"] = clean(ex)
        log("report", ed["key"], "refused:", ex)
        if ex.final:
            rec.update(state="failed", at=now().isoformat())
            notice(ed["key"], f"گزارش {ed['key']} روی اینستاگرام نرفت (تلگرام سر جایش است). علت: {ex}")
        elif rec.get("container"):
            try:                                   # a container Instagram spoiled is replaced; a published one never is
                if call("GET", rec["container"], fields="status_code").get("status_code") in ("ERROR", "EXPIRED"):
                    rec.pop("container")
            except (Refused, Lost):
                pass
    persist()


def watch_key(st):
    """once a day: tell the admins in good time when the key is about to end or has stopped working"""
    if time.time() - st.get("key_checked", 0) < 86400:
        return
    st["key_checked"] = time.time()
    save(st)
    try:
        ends, missing = key_info()
        account()
        if missing:
            notice(f"key-scope-{now():%F}", "کلید اینستاگرام اجازه‌ی انتشار ندارد؛ باید دوباره ساخته شود.")
        elif isinstance(ends, datetime) and ends - now() < timedelta(days=10):
            notice(f"key-ends-{now():%F}", f"کلید اینستاگرام {max(0, (ends - now()).days)} روز دیگر تمام می‌شود و باید یک کلید تازه ساخته شود.")
    except Refused as ex:
        if ex.final:
            notice(f"key-dead-{now():%F}", f"کلید اینستاگرام دیگر کار نمی‌کند و باید دوباره ساخته شود: {ex}")
    except Lost:
        st["key_checked"] = time.time() - 86400 + 3600


def run():
    log("poster started; switch is", "ON" if switched_on() else "OFF")
    while True:
        try:
            if switched_on():
                tick()
                watch_key(state())
        except Exception as ex:
            log("error:", type(ex).__name__, ex)
        time.sleep(TICK)


def check():
    """the whole way up to the last step, with a real report: nothing appears on the page"""
    ends, missing = key_info()
    if missing:
        raise Refused("the key lacks the permission " + " and ".join(missing), final=True)
    ig = account()
    print(f"[OK] the key opens @{ACCOUNT} and may publish; it ends: {ends.strftime('%F') if isinstance(ends, datetime) else ends or 'never'}")
    ed = read(os.path.join(SHARED, "bot", "edition.json"))
    if not ed:
        ref = SAMPLE if re.fullmatch(r"[0-9a-f]{40}", SAMPLE) else None
        if not ref:
            raise Refused("no report to test with yet", final=True)
        ed = json.loads(fetch(RAW + ref + "/edition.json")[0])
        ed["base"] = RAW + ref + "/"
    urls = verify(ed)
    print("[OK] ten pictures are reachable and are the ones the bot made")
    cid = carousel(ig, urls, ed["caption"])
    q = (call("GET", f"{ig}/content_publishing_limit", fields="quota_usage,config").get("data") or [{}])[0]
    print(f"[OK] Instagram accepted all ten pictures and the text as one post (report {ed['key']}); it was NOT published")
    print(f"[OK] posts through this way in the last 24 hours: {q.get('quota_usage', '?')} of {(q.get('config') or {}).get('quota_total', '?')}")
    return cid


def status():
    st = state()
    print("automatic posting:", "ON" if switched_on() else "OFF")
    for k in sorted(st["done"], reverse=True)[:6]:
        r = st["done"][k]
        print(f"  {k}  {r['state']}  {r.get('link') or clean(r.get('why') or '')}")


if __name__ == "__main__":
    try:
        {"run": run, "check": check, "status": status}[sys.argv[1] if len(sys.argv) > 1 else "run"]()
    except (Refused, Lost) as ex:
        print("[FAIL]", clean(ex))
        sys.exit(1)
