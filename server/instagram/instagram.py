#!/usr/bin/env python3
"""
Posts the market report of @Coin_Kurd: one compact post a day on instagram.com/coin_kurd, and the pictures of the
morning and the evening on Entekhab's Facebook Page, and the planned posts of x.com/omid_mokri, each at its hour —
Author: Omid Dabbaghchi Mokri.

Through Buffer's free plan and its own API (api.buffer.com), Python's standard library only, no open port.
The Telegram bot leaves a note for each page (FEEDS); this service, the only place that holds the Buffer key, then makes
one post of its pictures and text on that page.

What it guarantees
  • it posts only while the switch /config/on exists, only reports made after the switch was turned on, never before
    their hour, and only on the pages «link» or «check» has written down: the Instagram account ACCOUNT and the one
    Facebook Page
  • it posts only a report the bot has marked as approved, which the bot does for a page only after Omid's own yes to it;
    a note without that mark is left alone
  • Instagram never gets the morning/evening report, and Facebook never gets Instagram's
  • each page has its own record: one that fails neither stops nor repeats the other
  • the pictures are compared with the bot's checksums before Buffer gets them
  • a report is never posted twice: when an answer is lost, the page's posts at Buffer are read before anything is sent
    again, and a post Buffer could not publish is reported, not repeated
  • a report older than MAX_AGE is dropped, never posted late with old prices
  • the key goes to Buffer only, over HTTPS, and is cut out of every message and log line

X (omid_mokri): the list x-plan.json on the branch «x-outbox» holds each post with its hour, its text and the checksum of its
picture or video. Only a post marked approved goes, once, at its hour, through Buffer's own API; one more than X_LATE late is
dropped; one with the same text that Buffer already has on X (put there by hand, or sent before an answer was lost) is not sent.

instagram.py run | link (reads only: the key and the pages) | check (everything except publishing) | status
"""
import base64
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

API = os.environ.get("IG_API", "https://api.buffer.com")
UPLOADS = os.environ.get("IG_UPLOADS", "https://uploads.buffer.com/uploads")
ACCOUNT = os.environ.get("IG_ACCOUNT", "coin_kurd")
CONFIG = os.environ.get("IG_CONFIG", "/config")
SHARED = os.environ.get("IG_SHARED", "/shared")
RAW = os.environ.get("IG_RAW", "https://raw.githubusercontent.com/omidmokri/coinkurd/")
SAMPLE = os.environ.get("IG_SAMPLE", "")      # commit of the edition «check» uses until the bot has left one
TICK = float(os.environ.get("IG_TICK", "20"))
POLL = float(os.environ.get("IG_POLL", "6"))
MAX_AGE = timedelta(hours=3)
RETRY = float(os.environ.get("IG_RETRY", "300"))
MAX_TRIES = 8
KEEP = 60
MAX_TAGS = 5                                  # what Buffer lets through on Instagram
X_ACCOUNT = os.environ.get("IG_X", "omid_mokri")
X_PLAN = os.environ.get("IG_X_PLAN", "x-outbox")          # the branch
X_LATE = timedelta(hours=6)
X_LOAD = float(os.environ.get("IG_X_LOAD", "900"))
PAGES = {"instagram": "اینستاگرام", "facebook": "فیسبوک"}
# page → the bot's note for it, the reports it takes (d: the one of the day, m/e: morning and evening), how many pictures
FEEDS = {"instagram": ("daily.json", re.compile(r"^\d{4}-\d{2}-\d{2}:d$"), range(1, 11)),
         "facebook": ("edition.json", re.compile(r"^\d{4}-\d{2}-\d{2}:[me]$"), range(7, 11))}


class Refused(Exception):
    """an answer from Buffer that says no; .final when trying again cannot help, .wait seconds when it says how long"""
    def __init__(self, msg, final=False, wait=0):
        super().__init__(msg)
        self.final, self.wait = final, wait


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
    return re.sub(r"(?i)(bearer)\s+\S+", r"\1 ***", s)[:400]


def log(*a):
    print(now().strftime("%F %T"), clean(" ".join(map(str, a))), flush=True)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):          # the key must never follow a redirect to another address
        return None


OPEN = urllib.request.build_opener(NoRedirect)


def send(url, body, headers):
    """one POST to Buffer with the key → the JSON answer"""
    rq = urllib.request.Request(url, method="POST", data=body, headers={
        "Authorization": "Bearer " + token(), "User-Agent": "entekhab-instagram/2", **headers})
    try:
        with OPEN.open(rq, timeout=90) as r:
            raw = r.read(2_000_000)
    except urllib.error.HTTPError as ex:
        text = clean(ex.read(20_000).decode("utf-8", "replace"))
        if ex.code == 429:
            w = ex.headers.get("Retry-After") or ""
            raise Refused("Buffer asks to wait (too many requests)", wait=min(int(w), 86400) if w.isdigit() else 900)
        if ex.code >= 500:
            raise Lost(f"HTTP {ex.code}")
        raise Refused(f"HTTP {ex.code} {text}", final=ex.code in (401, 403))
    except (urllib.error.URLError, TimeoutError, ConnectionError, OSError) as ex:
        raise Lost(clean(ex))
    try:
        return json.loads(raw)
    except ValueError:
        raise Lost("an answer that is not JSON")


def ask(query, **variables):
    """a GraphQL question → its data"""
    r = send(API, json.dumps({"query": query, "variables": variables}).encode(), {"Content-Type": "application/json"})
    if r.get("errors"):
        e = r["errors"][0]
        code = (e.get("extensions") or {}).get("code")
        msg = f"{e.get('message')} ({code})"
        if code == "UNEXPECTED":
            raise Lost(clean(msg))
        raise Refused(clean(msg), final=code in ("UNAUTHORIZED", "FORBIDDEN", "GRAPHQL_VALIDATION_FAILED", "BAD_USER_INPUT"),
                      wait=900 if code == "RATE_LIMIT_EXCEEDED" else 0)
    if not isinstance(r.get("data"), dict):
        raise Lost("an answer without data")
    return r["data"]


Q_ORGS = "query { account { organizations { id name } } }"
Q_CHANNELS = """query($i: ChannelsInput!) { channels(input: $i) { id name displayName service isDisconnected isLocked } }"""
Q_POST = """query($i: PostInput!) { post(input: $i) { id status text externalLink channelId error { message } assets { id } } }"""
Q_POSTS = """query($i: PostsInput!) { posts(first: 50, input: $i) { edges { node { id status text channelId createdAt } } } }"""
Q_ASSETS = """query($i: AssetsInput!) { assets(input: $i) { edges { node { id status } } } }"""
M_CREATE = """mutation($i: CreatePostInput!) { createPost(input: $i) { __typename ... on PostActionSuccess { post { id status } }
  ... on MutationError { message } } }"""
M_DELETE = """mutation($i: DeletePostInput!) { deletePost(input: $i) { __typename ... on MutationError { message } } }"""


# ------------------------------------------------------------------ the pages
def channels(org):
    return ask(Q_CHANNELS, i={"organizationId": org})["channels"]


def named(ch):
    return str(ch.get("name") or "").lstrip("@")


def find_pages():
    """→ {"org", "instagram", "facebook" or no key}: ACCOUNT on Instagram and the one Facebook Page of the same Buffer
    organization; nothing else that may be connected there"""
    seen = []
    for o in ask(Q_ORGS)["account"]["organizations"]:
        rows = channels(o["id"])
        seen += [f"{c['service']} {named(c)}" for c in rows]
        ig = [c for c in rows if c["service"] == "instagram" and ACCOUNT.lower() in (named(c).lower(), str(c.get("displayName") or "").lstrip("@").lower())]
        if len(ig) != 1:
            continue
        fb = [c for c in rows if c["service"] == "facebook"]
        if len(fb) > 1:
            raise Refused("more than one Facebook Page is connected to Buffer; leave only the one for the reports: " + ", ".join(map(named, fb)), final=True)
        out = {"org": o["id"]}
        tw = [c for c in rows if c["service"] == "twitter" and X_ACCOUNT.lower() in (named(c).lower(), str(c.get("displayName") or "").lstrip("@").lower())]
        for kind, c in [("instagram", ig[0])] + [("facebook", c) for c in fb] + [("twitter", c) for c in tw[:1]]:
            usable(c)
            out[kind] = {"id": c["id"], "name": str(c.get("displayName") or named(c))}
        return out
    raise Refused(f"@{ACCOUNT} is not connected to this Buffer account (connected: {', '.join(seen) or 'nothing'})", final=True)


def usable(c):
    if c.get("isDisconnected") or c.get("isLocked"):
        raise Refused(f"{ {**PAGES, 'twitter': 'ایکس'}.get(c['service'], c['service'])} در Buffer قطع شده و باید همان‌جا دوباره وصل شود", final=True)
    return c


def pages():
    """what «link» or «check» wrote down; the service posts nowhere else"""
    return read(os.path.join(SHARED, "poster", "pages.json")) or {}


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
    rq = urllib.request.Request(url, headers={"User-Agent": "entekhab-instagram/2"})
    with OPEN.open(rq, timeout=60) as r:
        return r.read(limit + 1), r.headers.get_content_type()


def verify(ed, count=range(7, 11)):
    """→ the pictures, each one compared with the bot's checksum"""
    base = str(ed.get("base") or "")
    if not re.fullmatch(re.escape(RAW) + r"[0-9a-f]{40}/", base):
        raise Refused("the pictures' address is not the outbox", final=True)
    files = ed.get("files") or []
    if len(files) not in count:
        raise Refused(f"{len(files)} pictures", final=True)
    cap = ed.get("caption") or ""
    if not cap.strip() or len(cap.encode("utf-16-le")) // 2 > 2200 or len(re.findall(r"#\w", cap)) > MAX_TAGS:
        raise Refused("the text does not fit Instagram", final=True)
    pics = []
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
        pics.append(b)
    return pics


# ------------------------------------------------------------------ Buffer
def upload(org, name, b, looks=10):
    """one picture or video into Buffer's storage → its id"""
    enc = lambda v: base64.b64encode(v.encode()).decode()
    r = send(UPLOADS, b, {"Tus-Resumable": "1.0.0", "Content-Type": "application/offset+octet-stream", "Upload-Length": str(len(b)),
                          "Upload-Metadata": f"filename {enc(name)},organizationId {enc(org)}"})
    if not r.get("id") or r.get("status") == "failed":
        raise Refused(f"Buffer could not take picture {name}")
    for _ in range(looks):
        if r.get("status") in (None, "ready"):
            return str(r["id"])
        time.sleep(POLL)
        e = ask(Q_ASSETS, i={"organizationId": org, "ids": [r["id"]]})["assets"]["edges"]
        r = e[0]["node"] if e else r
        if r.get("status") == "failed":
            raise Refused(f"Buffer could not take picture {name}")
    raise Refused(f"Buffer is still working on picture {name}")


def post_input(kind, channel, text, assets, draft):
    meta = {"instagram": {"type": "post", "shouldShareToFeed": True}} if kind == "instagram" else {"facebook": {"type": "post"}}
    return {"channelId": channel, "text": text, "schedulingType": "automatic", "mode": "addToQueue" if draft else "shareNow",
            "saveToDraft": draft, "needsApproval": False, "assets": [{"image": {"id": a}} for a in assets], "metadata": meta}


def create(kind, channel, text, assets, draft):
    r = ask(M_CREATE, i=post_input(kind, channel, text, assets, draft))["createPost"]
    if r.get("__typename") != "PostActionSuccess":
        t = r.get("__typename")
        if t in ("UnexpectedError", "RestProxyError"):           # it may have gone through all the same
            raise Lost(f"{t}: {r.get('message')}")
        raise Refused(f"{t}: {r.get('message')}", final=t in ("InvalidInputError", "UnauthorizedError", "NotFoundError"))
    return str(r["post"]["id"])


def same(a, b):
    return " ".join(str(a or "").split()) == " ".join(str(b or "").split())


def already(org, channel, text, since):
    """a post with this text on this page at Buffer since the report was made (a draft is not one)"""
    r = ask(Q_POSTS, i={"organizationId": org, "filter": {"channelIds": [channel], "startDate": since.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
                                                          "status": ["scheduled", "sending", "sent", "error", "needs_approval"]}})
    for e in r["posts"]["edges"]:
        n = e["node"]
        if n.get("channelId") == channel and same(n.get("text"), text):
            return str(n["id"])
    return None


def switched_on(ed=None):
    try:
        t = datetime.fromtimestamp(os.stat(os.path.join(CONFIG, "on")).st_mtime, timezone.utc)
    except OSError:
        return False
    return ed is None or datetime.fromisoformat(ed["saved_at"]) >= t


def late(ed):
    return now() - datetime.fromisoformat(ed["slot"]) > MAX_AGE


def step(kind, pg, ed, rec, persist):
    """one step for one page: look, send, or read how the post is doing. Never waits, so no page holds up the other"""
    ch, org = pg[kind]["id"], pg["org"]
    if not rec.get("post"):
        usable(next((c for c in channels(org) if c["id"] == ch), None) or {"service": kind, "isDisconnected": True})
        since = datetime.fromisoformat(ed["saved_at"]) - timedelta(minutes=5)
        rec["post"] = already(org, ch, ed["caption"], since)
        if not rec["post"]:
            n = len(ed.get("files") or [])
            pics = None if n and len(rec.get("assets") or []) == n else verify(ed, FEEDS[kind][2])
            for i in range(len(rec.setdefault("assets", [])), n):
                rec["assets"].append(upload(org, f"{i + 1:02d}.jpg", pics[i]))
                persist()
            if late(ed) or not switched_on(ed):
                raise Refused("no longer due", final=True)
            rec["post"] = create(kind, ch, ed["caption"], rec["assets"], draft=False)
        rec["looks"] = 0
        persist()                                  # from here on nothing is ever sent again for this page
        return
    p = ask(Q_POST, i={"id": rec["post"]})["post"]
    s = p.get("status")
    if s == "sent":
        rec.update(state="ok", link=p.get("externalLink") or "", at=now().isoformat())
        rec.pop("why", None)
        log("report", ed["key"], "is on", kind, rec["link"])
    elif s in ("error", "needs_approval", "draft"):
        raise Refused(f"Buffer: {(p.get('error') or {}).get('message') or s}", final=True)
    else:
        rec["looks"] = rec.get("looks", 0) + 1


def failed(ed, kind, rec, why):
    rec.update(state="failed", why=clean(why), at=now().isoformat())
    log("report", ed["key"], "given up on", kind + ":", rec["why"])
    notice(f"{ed['key']}:{kind}", f"گزارش {ed['key']} روی {PAGES[kind]} نرفت (تلگرام سر جایش است). علت: {rec['why']}")


def tick():
    st, pg = state(), pages()
    persist = lambda: save(st)
    for kind, (note, keys, _) in FEEDS.items():
        ed = read(os.path.join(SHARED, "bot", note)) if kind in pg else None
        if not ed or ed.get("approved") is not True or not keys.match(str(ed.get("key"))) or not switched_on(ed) or now() < datetime.fromisoformat(ed["slot"]):
            continue
        rec = st["done"].setdefault(ed["key"], {}).setdefault(kind, {"state": "pending", "tries": 0})
        if rec["state"] != "pending" or time.time() < rec.get("next", 0):
            continue
        sending = bool(rec.get("post"))
        if late(ed) or (rec["tries"] >= MAX_TRIES and not sending):
            failed(ed, kind, rec, rec.get("why") or ("Buffer هنوز نتیجه را نگفته؛ یک نگاه به صفحه بینداز" if sending else "وقتش گذشت"))
            persist()
            continue
        if not sending:
            rec["tries"] += 1
            rec["next"] = time.time() + RETRY      # a restart in the middle waits, then looks before it sends
        persist()
        try:
            step(kind, pg, ed, rec, persist)
            rec["next"] = 0 if rec.get("looks", 0) < 12 else time.time() + RETRY
        except Lost as ex:
            rec["why"], rec["next"] = clean(ex), time.time() + RETRY
            log("report", ed["key"], kind, "no answer, looking again:", ex)
        except Refused as ex:
            if ex.final:
                failed(ed, kind, rec, ex)
            else:
                rec["why"], rec["next"] = clean(ex), time.time() + (ex.wait or RETRY)
                log("report", ed["key"], kind, "refused:", ex)
        except Exception as ex:                    # an answer of another shape: this page waits, the other goes on
            rec["why"], rec["next"] = clean(f"{type(ex).__name__} {ex}"), time.time() + RETRY
            log("report", ed["key"], kind, "error:", type(ex).__name__, ex)
        persist()


# ------------------------------------------------------------------ X
XQ = {"at": 0.0, "posts": []}


def x_len(t):
    """X's own count: links 23, letters up to U+10FF and general punctuation 1, everything else 2"""
    t = re.sub(r"(?i)(?:https?://)?(?:[a-z0-9-]+\.)+(?:net|com|org|me|gg|io)(?:/[^\s]*)?", "x" * 23, t)
    return sum(1 if (o := ord(c)) <= 4351 or 8192 <= o <= 8205 or 8208 <= o <= 8223 or 8242 <= o <= 8247 else 2 for c in t)


def x_plan():
    """the list, read again every X_LOAD seconds; GitHub away = the last one that was read, also after a restart"""
    keep = os.path.join(SHARED, "poster", "x-plan.json")
    if time.time() - XQ["at"] >= X_LOAD:
        XQ["at"] = time.time()
        try:
            doc = json.loads(fetch(RAW + X_PLAN + "/x-plan.json")[0])
            if isinstance(doc.get("posts"), list):
                write(keep, doc)
        except Exception as ex:
            log("the X list cannot be read now, the last one stays:", type(ex).__name__, ex)
        XQ["posts"] = (read(keep) or {}).get("posts") or []
    return XQ["posts"]


def x_step(pg, p, rec, persist):
    ch, org, texts = pg["twitter"]["id"], pg["org"], p["texts"]
    at = datetime.fromisoformat(p["at"].replace("Z", "+00:00"))
    if not rec.get("post"):
        if not texts or any(not t.strip() or x_len(t) > 280 for t in texts):
            raise Refused("the text does not fit X", final=True)
        usable(next((c for c in channels(org) if c["id"] == ch), None) or {"service": "twitter", "isDisconnected": True})
        rec["post"] = already(org, ch, texts[0], at - timedelta(days=3))
        if not rec["post"]:
            m = p.get("media")
            if m and not rec.get("asset"):
                if not re.fullmatch(r"[\w.-]+\.(mp4|jpg)", m["name"]):
                    raise Refused("unexpected file name", final=True)
                try:
                    b, _ = fetch(RAW + X_PLAN + "/" + m["name"], 45_000_000)
                except Exception as ex:
                    raise Lost(f"{m['name']} is not reachable yet: {clean(ex)}")
                if hashlib.sha256(b).hexdigest() != m["sha256"]:
                    raise Refused(f"{m['name']} is not the approved file", final=True)
                rec["asset"] = upload(org, m["name"], b, looks=30)
                persist()
            if now() - at > X_LATE or not switched_on():
                raise Refused("no longer due", final=True)
            kind = "video" if m and m["name"].endswith(".mp4") else "image"
            i = {"channelId": ch, "text": texts[0], "schedulingType": "automatic", "mode": "shareNow", "saveToDraft": False, "needsApproval": False,
                 "assets": [{kind: {"id": rec["asset"]}}] if m else []}
            if len(texts) > 1:                      # a thread: the first text again, each next one answers the one before
                i["metadata"] = {"twitter": {"thread": [{"text": t, "assets": i["assets"] if not n else []} for n, t in enumerate(texts)]}}
            r = ask(M_CREATE, i=i)["createPost"]
            t = r.get("__typename")
            if t in ("UnexpectedError", "RestProxyError"):
                raise Lost(f"{t}: {r.get('message')}")
            if t != "PostActionSuccess":
                raise Refused(f"{t}: {r.get('message')}", final=t in ("InvalidInputError", "UnauthorizedError", "NotFoundError"))
            rec["post"] = str(r["post"]["id"])
        rec["looks"] = 0
        persist()                                  # from here on nothing is ever sent again for this post
        return
    q = ask(Q_POST, i={"id": rec["post"]})["post"]
    if q.get("status") == "sent":
        rec.update(state="ok", link=q.get("externalLink") or "", at=now().isoformat())
        rec.pop("why", None)
        log("X post", p["k"], "is on", rec["link"])
    elif q.get("status") in ("error", "needs_approval", "draft"):
        raise Refused(f"Buffer: {(q.get('error') or {}).get('message') or q['status']}", final=True)
    else:
        rec["looks"] = rec.get("looks", 0) + 1


def x_failed(p, rec, why):
    rec.update(state="failed", why=clean(why), at=now().isoformat())
    log("X post", p["k"], "given up on:", rec["why"])
    notice(f"x:{p['k']}", f"پست {p['k']} روی ایکس نرفت. علت: {rec['why']}")


def x_tick():
    pg = pages()
    if "twitter" not in pg or not switched_on():
        return
    st = state()
    done = st.setdefault("x", {})
    persist = lambda: save(st)
    for p in x_plan():
        try:
            k, at = str(p["k"]), datetime.fromisoformat(p["at"].replace("Z", "+00:00"))
        except (KeyError, ValueError, AttributeError, TypeError):
            continue
        rec = done.get(k)
        if p.get("approved") is not True or now() < at or (rec or {}).get("state", "pending") != "pending" or time.time() < (rec or {}).get("next", 0):
            continue
        if rec is None:
            if now() - at > X_LATE:                 # was due before this service knew it
                continue
            rec = done[k] = {"state": "pending", "tries": 0}
        sending = bool(rec.get("post"))
        if (now() - at > X_LATE and (not sending or rec.get("looks", 0) > 24)) or (rec["tries"] >= MAX_TRIES and not sending):
            x_failed(p, rec, rec.get("why") or ("Buffer هنوز نتیجه را نگفته؛ یک نگاه به صفحه بینداز" if sending else "وقتش گذشت"))
            persist()
            continue
        if not sending:
            rec["tries"] += 1
            rec["next"] = time.time() + RETRY
        persist()
        try:
            x_step(pg, p, rec, persist)
            rec["next"] = 0 if rec.get("looks", 0) < 12 else time.time() + RETRY
        except Lost as ex:
            rec["why"], rec["next"] = clean(ex), time.time() + RETRY
            log("X post", k, "no answer, looking again:", ex)
        except Refused as ex:
            if ex.final:
                x_failed(p, rec, ex)
            else:
                rec["why"], rec["next"] = clean(ex), time.time() + (ex.wait or RETRY)
                log("X post", k, "refused:", ex)
        except Exception as ex:
            rec["why"], rec["next"] = clean(f"{type(ex).__name__} {ex}"), time.time() + RETRY
            log("X post", k, "error:", type(ex).__name__, ex)
        persist()


def x_check():
    """reads only: X's place at Buffer, the list, and every picture and video in it against its checksum"""
    pg, left = pages(), 0
    if "twitter" not in pg:
        raise Refused(f"@{X_ACCOUNT} is not connected to this Buffer account", final=True)
    XQ["at"] = 0
    for p in x_plan():
        if any(x_len(t) > 280 for t in p["texts"]):
            raise Refused(f"{p['k']}: the text is too long for X", final=True)
        if datetime.fromisoformat(p["at"].replace("Z", "+00:00")) < now():
            continue
        m = p.get("media")
        if m and hashlib.sha256(fetch(RAW + X_PLAN + "/" + m["name"], 45_000_000)[0]).hexdigest() != m["sha256"]:
            raise Refused(f"{m['name']} is not the approved file", final=True)
        left += p.get("approved") is True
    if not left:
        raise Refused("no approved X post is waiting in the list", final=True)
    nxt = min((p for p in x_plan() if p.get("approved") is True and p["at"] > now().strftime("%Y-%m-%dT%H:%M:%SZ")), key=lambda p: p["at"])
    print(f"[OK] X «{pg['twitter']['name']}»: {left} approved posts wait, all files are right; the next one: {nxt['at']}")


def watch(st):
    """once a day: tell the admins when the key or a page's connection has stopped working"""
    if time.time() - st.get("checked", 0) < 86400:
        return
    pg = pages()
    if not pg:
        return
    st["checked"] = time.time()
    save(st)
    try:
        rows = {c["id"]: c for c in channels(pg["org"])}
        for kind in [*PAGES, "twitter"]:
            if kind in pg:
                try:
                    usable(rows.get(pg[kind]["id"]) or {"service": kind, "isDisconnected": True})
                except Refused as ex:
                    notice(f"page-{kind}-{now():%F}", str(ex))
    except Refused as ex:
        if ex.final:
            notice(f"key-dead-{now():%F}", f"کلید Buffer دیگر کار نمی‌کند و باید دوباره ساخته شود: {ex}")
    except Lost:
        st["checked"] = time.time() - 86400 + 3600
        save(st)


def run():
    log("poster started; switch is", "ON" if switched_on() else "OFF")
    while True:
        try:
            if switched_on():
                tick()
                x_tick()
                watch(state())
        except Exception as ex:
            log("error:", type(ex).__name__, ex)
        time.sleep(TICK)


def link():
    """does the key work, and which pages are connected? Only reads; what it finds is written down for the service"""
    for o in ask(Q_ORGS)["account"]["organizations"]:
        for c in channels(o["id"]):
            print(f"[OK] connected to Buffer: {c['service']} «{c.get('displayName') or named(c)}»" + (" (connection lost)" if c.get("isDisconnected") else ""))
    pg = find_pages()
    if "facebook" not in pg:
        raise Refused("no Facebook Page is connected to this Buffer account", final=True)
    for kind in [*PAGES, *(["twitter"] if "twitter" in pg else [])]:
        already(pg["org"], pg[kind]["id"], "-", now() - timedelta(days=1))          # may the key read a page's posts?
    write(os.path.join(SHARED, "poster", "pages.json"), pg)
    print("[OK] the key works; the reports will go to: " + ", ".join(f"{k} «{pg[k]['name']}»" for k in PAGES))
    print(f"[OK] X: «{pg['twitter']['name']}»" if "twitter" in pg else f"[--] X @{X_ACCOUNT} is not connected to Buffer")


def check():
    """the whole way up to the last step, with a real report: a draft on each page's Buffer desk, read back and deleted.
    Nothing appears on Instagram or Facebook"""
    pg = find_pages()
    print(f"[OK] the key works; the reports go to: " + ", ".join(f"{k} «{pg[k]['name']}»" for k in PAGES if k in pg))
    if "facebook" not in pg:
        print("[--] no Facebook Page is connected to Buffer yet; connect it there and run this test again to add it")
    ed = read(os.path.join(SHARED, "bot", "edition.json"))
    if not ed:
        ref = SAMPLE if re.fullmatch(r"[0-9a-f]{40}", SAMPLE) else None
        if not ref:
            raise Refused("no report to test with yet", final=True)
        ed = json.loads(fetch(RAW + ref + "/edition.json")[0])
        ed["base"] = RAW + ref + "/"
    pics = verify(ed)
    print(f"[OK] the {len(pics)} pictures of a real report are reachable and are the ones the bot made")
    for kind in PAGES:
        if kind not in pg:
            continue
        ids = [upload(pg["org"], f"{i:02d}.jpg", b) for i, b in enumerate(pics, 1)]
        pid = create(kind, pg[kind]["id"], ed["caption"], ids, draft=True)
        try:
            p = ask(Q_POST, i={"id": pid})["post"]
        finally:
            r = ask(M_DELETE, i={"id": pid})["deletePost"]
        if r.get("__typename") != "DeletePostSuccess":
            raise Refused(f"the test draft on {kind} could not be deleted; delete it in Buffer by hand ({r.get('message')})", final=True)
        if p.get("status") != "draft" or len(p.get("assets") or []) != len(pics) or not same(p.get("text"), ed["caption"]):
            raise Refused(f"Buffer kept the {kind} post differently: {p.get('status')}, {len(p.get('assets') or [])} pictures", final=True)
        print(f"[OK] Buffer took all {len(pics)} pictures and the text for {kind} as one draft (report {ed['key']}); the draft is deleted, nothing was published")
    write(os.path.join(SHARED, "poster", "pages.json"), pg)


def status():
    st, pg = state(), pages()
    print("service:", "ready; it posts only the reports Omid has approved" if switched_on() else "OFF")
    print("pages:", ", ".join(f"{k} «{pg[k]['name']}»" for k in PAGES if k in pg) or "none yet")
    for k in sorted(st["done"], reverse=True)[:6]:
        for kind, r in st["done"][k].items():
            print(f"  {k}  {kind:9}  {r['state']}  {r.get('link') or clean(r.get('why') or '')}")
    for k, r in sorted(st.get("x", {}).items(), reverse=True)[:6]:
        print(f"  X {k}  {r['state']}  {r.get('link') or clean(r.get('why') or '')}")


if __name__ == "__main__":
    try:
        {"run": run, "link": link, "check": check, "status": status, "x": x_check}[sys.argv[1] if len(sys.argv) > 1 else "run"]()
    except (Refused, Lost) as ex:
        print("[FAIL]", clean(ex))
        sys.exit(1)
