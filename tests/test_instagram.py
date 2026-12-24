"""The Instagram copy of the picture report, against a stand-in for Instagram: nothing leaves this machine.
Author: Omid Dabbaghchi Mokri.   Run:  python tests/test_instagram.py"""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
TOKEN = "EAAtest" + "x" * 90
SHA = "a" * 40
G = {}                                            # the stand-in's memory
PICS = [b"\xff\xd8\xff" + bytes([i]) * 500 for i in range(10)]


def reset(**kw):
    G.clear()
    G.update(containers={}, posts=[], calls=[], lose=None, bad=None, err=None, user="coin_kurd", slow=0, tamper=False, noself=False)
    G.update(kw)


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def out(self, code, doc=None, raw=None, kind="application/json"):
        b = raw if raw is not None else json.dumps(doc).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def fail(self, code, msg="no", http=400):
        self.out(http, {"error": {"message": msg + " " + TOKEN, "code": code}})

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = dict(urllib.parse.parse_qsl(u.query))
        p = u.path
        if p.startswith("/raw/"):
            n = p.rsplit("/", 1)[1]
            if n == "edition.json":
                return self.out(200, G["sample"])
            b = PICS[int(n[:2]) - 1]
            return self.out(200, raw=b + b"!" if G["tamper"] else b, kind="image/jpeg")
        assert self.headers["Authorization"] == "Bearer " + TOKEN
        p = p[len("/api/"):]
        if G["err"]:
            return self.fail(G["err"])
        if p == "me/assigned_instagram_accounts":
            return self.out(200, {"data": [{"id": "1", "username": "someone_else"}, {"id": "17", "username": G["user"]}]})
        if p == "debug_token":
            if G["noself"]:
                return self.fail(100)
            return self.out(200, {"data": {"is_valid": True, "expires_at": G.get("ends", 0), "scopes": G.get("scopes", ["instagram_basic", "instagram_content_publish"])}})
        if p == "17/media":
            return self.out(200, {"data": G["posts"]})
        if p == "17/content_publishing_limit":
            return self.out(200, {"data": [{"quota_usage": 1, "config": {"quota_total": 100}}]})
        if p.startswith("post"):
            return self.out(200, {"permalink": "https://www.instagram.com/p/" + p + "/"})
        c = G["containers"][p]
        c["seen"] = c.get("seen", 0) + 1
        s = "IN_PROGRESS" if c["seen"] <= G["slow"] and c["s"] == "FINISHED" else c["s"]
        return self.out(200, {"status_code": s, "status": s})

    def do_POST(self):
        assert "access_token" not in self.path
        f = dict(urllib.parse.parse_qsl(self.rfile.read(int(self.headers["Content-Length"])).decode()))
        p = self.path[len("/api/"):]
        G["calls"].append((p, f))
        assert p.startswith("17/"), "a call on another account"
        if p == "17/media":
            cid = "c%d" % (len(G["containers"]) + 1)
            G["containers"][cid] = {"s": "ERROR" if G["bad"] == len(G["containers"]) + 1 else "FINISHED", **f}
            return self.out(200, {"id": cid})
        if p == "17/media_publish":
            c = G["containers"][f["creation_id"]]
            if G["lose"] == "before":
                G["lose"] = None
                return self.connection.close()
            if c["s"] == "PUBLISHED":
                return self.fail(9007, "already published")
            assert c["media_type"] == "CAROUSEL" and len(c["children"].split(",")) == 10
            c["s"] = "PUBLISHED"
            G["posts"].insert(0, {"id": "post%d" % (len(G["posts"]) + 1), "caption": c["caption"], "permalink": "https://www.instagram.com/p/x/",
                                  "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S+0000")})
            if G["lose"] == "after":
                G["lose"] = None
                return self.connection.close()
            return self.out(200, {"id": G["posts"][0]["id"]})


srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}"
T = tempfile.mkdtemp()
os.environ.update(IG_API=URL + "/api", IG_RAW=URL + "/raw/", IG_CONFIG=T + "/config", IG_SHARED=T + "/ig", IG_POLL="0.01", IG_RETRY="0", IG_SAMPLE=SHA)
for d in ("config", "ig/bot", "ig/poster"):
    os.makedirs(os.path.join(T, d))
open(T + "/config/token", "w").write(TOKEN + "\n")
spec = importlib.util.spec_from_file_location("poster", ROOT + "/server/instagram/instagram.py")
P = importlib.util.module_from_spec(spec)
spec.loader.exec_module(P)
import bot_instagram as B  # noqa: E402

LOG = io.StringIO()
n_ok = 0


def ok(cond, what):
    global n_ok
    assert cond, what
    n_ok += 1
    print("  ok ", what)


def edition(age=0, saved=0, key="2026-12-24:m", cap="متن گزارش\n\n#بیت_کوین"):
    t = datetime.now(timezone.utc)
    return {"key": key, "slot": (t - timedelta(minutes=age)).isoformat(), "saved_at": (t + timedelta(seconds=saved)).isoformat(),
            "caption": cap, "base": URL + "/raw/" + SHA + "/",
            "files": [{"name": f"{i:02d}.jpg", "sha256": hashlib.sha256(b).hexdigest()} for i, b in enumerate(PICS, 1)]}


def fresh(on=True, ed=None, **kw):
    reset(**kw)
    for f in ("ig/poster/state.json", "ig/poster/notice.json", "config/on", "ig/bot/edition.json"):
        with contextlib.suppress(FileNotFoundError):
            os.remove(os.path.join(T, f))
    if on:
        open(T + "/config/on", "w").close()
        os.utime(T + "/config/on", (time.time() - 60,) * 2)
    if ed is not False:
        P.write(T + "/ig/bot/edition.json", ed or edition())


def tick(n=1):
    with contextlib.redirect_stdout(LOG):
        for _ in range(n):
            P.tick()


def rec(key="2026-12-24:m"):
    return P.state()["done"].get(key) or {}


def notes():
    return [x["text"] for x in (P.read(T + "/ig/poster/notice.json") or {}).get("items", [])]


published = lambda: [c for c in G["calls"] if c[0].endswith("media_publish")]

print("poster")
fresh(); tick(3)
ok(len(G["posts"]) == 1 and rec()["state"] == "ok" and len(published()) == 1, "a report is posted once, also after more ticks")
ok(G["posts"][0]["caption"] == edition()["caption"], "the text arrives letter for letter")
kids = [f for p, f in G["calls"] if f.get("image_url")]
ok([k["image_url"][-6:] for k in kids] == [f"{i:02d}.jpg" for i in range(1, 11)], "ten pictures in order")
ok(not notes(), "a post that went well sends no message")
fresh(on=False); tick(2); ok(not G["calls"], "switch off: Instagram is not even asked")
fresh(ed=edition(saved=-600)); tick(2); ok(not G["calls"], "a report made before the switch was turned on is not posted")
fresh(ed=edition(key="2026-12-24:xadmin1")); tick(); ok(not G["calls"], "an extra edition is not posted")
fresh(ed=edition(age=200)); tick(2); ok(not published() and rec()["state"] == "failed" and notes(), "a report older than three hours is dropped, the admins hear why")
fresh(); G["lose"] = "after"; tick(4)
ok(len(G["posts"]) == 1 and len(published()) == 1 and rec()["state"] == "ok", "answer lost after publishing: looked up, not posted twice")
fresh(); G["lose"] = "before"; tick(4)
ok(len(G["posts"]) == 1 and rec()["state"] == "ok", "request lost before publishing: published on the next try, once")
fresh(); G["posts"].append({"id": "post1", "caption": edition()["caption"], "permalink": "https://www.instagram.com/p/hand/", "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S+0000")}); tick(2)
ok(not published() and rec()["link"].endswith("/hand/"), "already on the page: not posted again")
fresh(); G["bad"] = 4; tick(1); G["bad"] = None; tick(2)
ok(len(G["posts"]) == 1, "one picture refused by Instagram: made again, then posted")
fresh(); G["bad"] = 11; tick(1); tick(2)
ok(len(G["posts"]) == 1, "a spoiled carousel is replaced")
fresh(); G["slow"] = 3; tick(); ok(len(G["posts"]) == 1, "waits until Instagram has taken the pictures in")
fresh(); G["tamper"] = True; tick(2); ok(not any(f.get("image_url") for _, f in G["calls"]) and rec()["state"] == "failed", "a changed picture never reaches Instagram")
fresh(user="other_page"); tick(2); ok(not G["calls"] and rec()["state"] == "failed", "a key for another page posts nothing")
fresh(); G["err"] = 190; tick(3); ok(rec()["state"] == "failed" and rec()["tries"] == 1 and "تلگرام سر جایش" in notes()[0], "a dead key stops at once and says so")
fresh(); G["err"] = 4; tick(20); ok(rec()["state"] == "failed" and rec()["tries"] == 8 and len(notes()) == 1, "a busy Instagram: eight tries, then one message")
e = edition(); e["base"] = "http://evil.example/" + SHA + "/"; fresh(ed=e); tick(); ok(not G["calls"] and rec()["state"] == "failed", "pictures from any other address are refused")
fresh(ends=int(time.time()) + 5 * 86400); P.watch_key(P.state()); P.watch_key(P.state()); ok(len(notes()) == 1 and "کلید" in notes()[0], "a key about to end is reported once a day")
buf = io.StringIO()
for noself in (False, True):
    fresh(on=False, ed=False, sample=edition()); G["noself"] = noself
    with contextlib.redirect_stdout(buf):
        P.check()
    ok(not published() and not G["posts"] and len(G["containers"]) == 11, "check goes up to the last step and publishes nothing" + (" (key that cannot ask about itself)" if noself else ""))
fresh(on=False, scopes=["instagram_basic"])
try:
    P.check(); bad = True
except P.Refused:
    bad = False
ok(not bad and not G["calls"], "check refuses a key without the publishing permission")
allout = LOG.getvalue() + buf.getvalue() + json.dumps(P.state()) + "".join(notes())
for root, _, fs in os.walk(T + "/ig"):
    allout += "".join(open(os.path.join(root, f), encoding="utf-8").read() for f in fs)
ok(TOKEN not in allout, "the key is in no log, message or saved file")

print("bot")
SIG = '<a href="https://t.me/x">CK</a> 📸<a href="https://www.instagram.com/coin_kurd">Instagram</a>'
cap = '<b>📊 گزارش &amp; بازار</b>\n\n🌐 <a href="https://entekhab.net/">سایت انتخاب؛ داده‌های زنده</a>\n\n#الف #ب\n\n' + SIG
ok(B.caption_for(cap, SIG) == "📊 گزارش & بازار\n\n🌐 سایت انتخاب؛ داده‌های زنده: entekhab.net\n\n#الف #ب", "the text: same words, the address written out, no signature")
try:
    B.caption_for('<a href="https://x.y/">z</a> http://a'); bad = True
except ValueError:
    bad = False
ok(not bad, "a leftover link stops the hand-over")
ok(B.home() is None and B.hand_over("k", "s", PICS, cap, SIG) is False, "not set up: the bot does nothing")
said = []
B.CFG.update(home=T + "/ig", tell=said.append)
bare = T + "/remote.git"
subprocess.run(["git", "init", "-q", "--bare", bare], check=True)
real = B.push
B.push = lambda folder: real(folder, bare)
for i in range(2):
    ok(B.hand_over("2026-12-25:m", datetime.now(timezone.utc).isoformat(), PICS, cap, SIG), "handed over") if not i else B.hand_over("2026-12-25:e", datetime.now(timezone.utc).isoformat(), PICS, cap, SIG)
    ok(B.deliver(T + "/ig"), "pushed")
ed = P.read(T + "/ig/bot/edition.json")
g = lambda *a: subprocess.run(["git", "-C", bare, *a], capture_output=True, text=True, check=True).stdout
ok(g("rev-list", "--count", B.BRANCH).strip() == "1" and ed["base"].split("/")[-2] == g("rev-parse", B.BRANCH).strip(), "one commit on the outbox, its id in the note")
ok(g("ls-tree", "--name-only", B.BRANCH).split() == [f"{i:02d}.jpg" for i in range(1, 11)] + ["edition.json"], "only the ten pictures and the note are public")
ok(not B.deliver(T + "/ig"), "nothing left to push")
B.push = lambda folder: (_ for _ in ()).throw(RuntimeError("no GitHub"))
B.hand_over("2026-12-26:m", "s", PICS, cap, SIG)
try:
    B.deliver(T + "/ig")
except RuntimeError:
    pass
ok(os.path.exists(T + "/ig/bot/pending/edition.json") and P.read(T + "/ig/bot/edition.json")["key"] == "2026-12-25:e", "GitHub down: kept for the next try")
P.write(T + "/ig/poster/notice.json", {"items": [{"id": "a", "text": "<x>"}, {"id": "b", "text": "y"}]})
said.clear()
ok(B.relay_notice(T + "/ig") == 2 and B.relay_notice(T + "/ig") == 0 and said == ["📸 &lt;x&gt;", "📸 y"], "messages for the admins are passed on once, as plain text")
B.caption_for = lambda *a: 1 / 0
ok(B.hand_over("k", "s", PICS, cap) is False, "an error here never reaches the Telegram report")

print("the Telegram report comes first")
import bot_album as AL  # noqa: E402
order = []
AL.make = lambda ed, t, st: ({"pics": PICS, "caption": cap, "f": {"btc": {"price": 1.0}}, "tx": {"headline": "h", "ai": []}}, [])
AL.A.tickers = lambda: {"BTC": {"price": 1.0}}
AL.A.snapshot = lambda *a: {}
AL.report_ok = lambda *a: order.append("report")
AL.site_record = lambda st: order.append("site")
AL.CFG.update(channel="@Coin_Kurd", persist=lambda: None, sig=SIG)
sent = {"r": ("ok", [{"message_id": i, "chat": {"username": "Coin_Kurd", "id": 1}, "media_group_id": 7} for i in range(10)])}
AL.send_album = lambda *a: (order.append("telegram"), sent["r"])[1]
AL.IG.hand_over = lambda key, slot, pics, c, sig: order.append("instagram " + key)
t0 = datetime.now(timezone.utc)
s = {}
AL.run_slot(s, "2026-12-24:m", "m", t0)
ok(order == ["telegram", "report", "site", "instagram 2026-12-24:m"], "Instagram gets the report only after Telegram has it")
order.clear(); AL.run_slot(s, "2026-12-24:xadmin", "m", t0, extra=True)
ok(not any("instagram" in o for o in order), "an extra edition stays on Telegram")
AL.report_fail = lambda *a, **k: None
for bad in (("error", "x", None), ("unknown", "x")):
    sent["r"] = bad; order.clear(); AL.run_slot({}, "2026-12-24:e", "e", t0)
    ok(not any("instagram" in o for o in order), f"Telegram {bad[0]}: nothing goes to Instagram")
print(n_ok, "checks passed")
