"""The Instagram and Facebook copy of the picture report, against a stand-in for Buffer: nothing leaves this machine.
Every question the poster asks is also checked against Buffer's published types (needs graphql-core; skipped without it).
Author: Omid Dabbaghchi Mokri.   Run:  python tests/test_instagram.py"""
import base64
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
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
TOKEN = "buf_test" + "x" * 50
SHA = "a" * 40
G = {}                                            # the stand-in's memory
PICS = [b"\xff\xd8\xff" + bytes([i]) * 500 for i in range(10)]
# the part of Buffer's schema the poster uses, from developers.buffer.com/reference.html (24 Dec 2026)
SDL = """
scalar DateTime
enum Service { instagram facebook linkedin twitter }
enum ShareMode { addToQueue customScheduled shareNext shareNow }
enum SchedulingType { automatic notification }
enum PostStatus { draft error needs_approval scheduled sending sent }
enum PostType { post story reel carousel thread }
enum PostTypeFacebook { post story reel }
enum AssetStatus { ready processing failed }
type Organization { id: ID! name: String! }
type Account { organizations: [Organization!]! }
type Channel { id: ID! name: String! displayName: String service: Service! isDisconnected: Boolean! isLocked: Boolean! }
type PostPublishingError { message: String! }
type Asset { id: ID }
type Post { id: ID! status: PostStatus! text: String! externalLink: String channelId: ID! error: PostPublishingError assets: [Asset!]! createdAt: DateTime! }
type PostsEdge { node: Post! }
type PostsResults { edges: [PostsEdge!] }
type AssetNode { id: ID! status: AssetStatus! }
type AssetEdge { node: AssetNode! }
type AssetsResults { edges: [AssetEdge!] }
input ChannelsInput { organizationId: ID! }
input PostInput { id: ID! }
input DeletePostInput { id: ID! }
input AssetsInput { organizationId: ID! ids: [ID!] }
input PostsFiltersInput { channelIds: [ID!] startDate: DateTime endDate: DateTime status: [PostStatus!] }
input PostsInput { organizationId: ID! filter: PostsFiltersInput }
input ImageAssetInput { id: ID }
input VideoAssetInput { id: ID }
input AssetInput { image: ImageAssetInput video: VideoAssetInput }
input ThreadedPostInput { assets: [AssetInput!]! = [] text: String }
input TwitterPostMetadataInput { isAiGenerated: Boolean thread: [ThreadedPostInput!] }
input InstagramPostMetadataInput { type: PostType! shouldShareToFeed: Boolean! firstComment: String }
input FacebookPostMetadataInput { type: PostTypeFacebook! firstComment: String }
input PostInputMetaData { instagram: InstagramPostMetadataInput facebook: FacebookPostMetadataInput twitter: TwitterPostMetadataInput }
input CreatePostInput { assets: [AssetInput!]! channelId: ID! dueAt: DateTime metadata: PostInputMetaData mode: ShareMode!
  needsApproval: Boolean! saveToDraft: Boolean schedulingType: SchedulingType! text: String }
interface MutationError { message: String! }
type PostActionSuccess { post: Post! }
type InvalidInputError implements MutationError { message: String! }
type LimitReachedError implements MutationError { message: String! }
type UnexpectedError implements MutationError { message: String! }
type VoidMutationError implements MutationError { message: String! }
type DeletePostSuccess { id: ID! }
union PostActionPayload = PostActionSuccess | InvalidInputError | LimitReachedError | UnexpectedError
union DeletePostPayload = DeletePostSuccess | VoidMutationError
type Query { account: Account! channels(input: ChannelsInput!): [Channel!]! post(input: PostInput!): Post!
  posts(first: Int, after: String, input: PostsInput!): PostsResults! assets(input: AssetsInput!): AssetsResults! }
type Mutation { createPost(input: CreatePostInput!): PostActionPayload! deletePost(input: DeletePostInput!): DeletePostPayload! }
"""
try:
    import graphql
    SCHEMA = graphql.build_schema(SDL)
except ImportError:
    graphql = None


def ch(i, service, name, **kw):
    return {"id": i, "name": name, "displayName": name, "service": service, "isDisconnected": False, "isLocked": False, **kw}


FILES = {"v.mp4": b"video" * 400, "p.jpg": b"\xff\xd8\xffpic" * 90}
TW = ch("ch-tw", "twitter", "omid_mokri")
IG, FB = ch("ch-ig", "instagram", "coin_kurd"), ch("ch-fb", "facebook", "انتخاب")


def reset(**kw):
    G.clear()
    G.update(channels=[ch("ch-x", "linkedin", "someone"), dict(IG), dict(FB)], posts=[], created=[], uploads=[], asked=0, lose=None, http=None,
             typed={}, end={}, slow=0, tamper=False, processing=False, up_fail=None, gone=False)
    G.update(kw)


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def out(self, code, doc=None, raw=None, kind="application/json", **head):
        b = raw if raw is not None else json.dumps(doc).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(b)))
        for k, v in head.items():
            self.send_header(k.replace("_", "-"), v)
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        assert "Authorization" not in self.headers, "the key was sent to the picture address"
        n = self.path.rsplit("/", 1)[1]
        if n == "edition.json":
            return self.out(200, G["sample"])
        if n == "x-plan.json":
            assert self.path.endswith("/raw/x-outbox/x-plan.json")
            return self.out(200, G["plan"]) if G.get("plan") else self.out(404, {})
        if n in FILES:
            return self.out(200, raw=FILES[n] + (b"!" if G["tamper"] else b""), kind="application/octet-stream")
        b = PICS[int(n[:2]) - 1]
        return self.out(200, raw=b + b"!" if G["tamper"] else b, kind="image/jpeg")

    def do_POST(self):
        assert self.headers["Authorization"] == "Bearer " + TOKEN
        body = self.rfile.read(int(self.headers["Content-Length"]))
        G["asked"] += 1
        if G["http"]:
            return self.out(G["http"], {"message": "no " + TOKEN}, Retry_After="7")
        if self.path == "/uploads":
            meta = dict(x.split(" ") for x in self.headers["Upload-Metadata"].split(","))
            name = base64.b64decode(meta["filename"]).decode()
            assert base64.b64decode(meta["organizationId"]).decode() == "org1" and int(self.headers["Upload-Length"]) == len(body)
            assert self.headers["Tus-Resumable"] == "1.0.0" and body == (FILES.get(name) or PICS[int(name[:2]) - 1])
            if G["up_fail"] == len(G["uploads"]) + 1:
                G["up_fail"] = None
                return self.out(503, {})
            G["uploads"].append(name)
            return self.out(201, {"id": f"as{len(G['uploads'])}", "type": "image", "status": "processing" if G["processing"] else "ready"})
        q = json.loads(body)
        i = q["variables"].get("i") or {}
        if graphql:
            r = graphql.graphql_sync(SCHEMA, q["query"], variable_values=q["variables"], root_value=None)
            bad = graphql.validate(SCHEMA, graphql.parse(q["query"])) or [e for e in r.errors or [] if "$i" in e.message]
            assert not bad, bad
        self.answer(q["query"], i)

    def answer(self, q, i):
        data = lambda **d: self.out(200, {"data": d})
        if "organizations" in q:
            return data(account={"organizations": [{"id": "org0", "name": "empty"}, {"id": "org1", "name": "Omid"}]})
        if "channels(" in q:
            return data(channels=G["channels"] if i["organizationId"] == "org1" else [])
        if "assets(input" in q:
            return data(assets={"edges": [{"node": {"id": i["ids"][0], "status": "ready"}}]})
        if "createPost" in q:
            G["created"].append(i)
            kind = {"ch-ig": "instagram", "ch-fb": "facebook", "ch-tw": "twitter"}[i["channelId"]]
            assert list(i.get("metadata") or {"twitter": 0}) == [kind], "a post for another page"
            if G["lose"] == "before":
                G["lose"] = None
                return self.connection.close()
            t = G["typed"].pop(kind, None)
            if t:
                return data(createPost={"__typename": t, "message": "no"})
            p = {"id": f"p{len(G['posts']) + 1}", "status": "draft" if i["saveToDraft"] else "sending", "text": i["text"], "channelId": i["channelId"],
                 "assets": [{"id": next(iter(a.values()))["id"]} for a in i["assets"]], "externalLink": None, "error": None, "looks": 0,
                 "createdAt": datetime.now(timezone.utc).isoformat()}
            G["posts"].append(p)
            if G["lose"] == "after":
                G["lose"] = None
                return self.connection.close()
            return data(createPost={"__typename": "PostActionSuccess", "post": {"id": p["id"], "status": p["status"]}})
        if "deletePost" in q:
            G["posts"] = [p for p in G["posts"] if p["id"] != i["id"]]
            return data(deletePost={"__typename": "DeletePostSuccess"})
        if "posts(" in q:
            f = i["filter"]
            assert f["startDate"].endswith("Z")
            return data(posts={"edges": [{"node": p} for p in G["posts"] if p["channelId"] in f["channelIds"] and p["status"] in f["status"]]})
        p = next(p for p in G["posts"] if p["id"] == i["id"])
        p["looks"] += 1
        if p["status"] == "sending" and p["looks"] > G["slow"]:
            p["status"] = G["end"].get(p["channelId"], "sent")
            p["error"] = {"message": "Instagram said no"} if p["status"] == "error" else None
            p["externalLink"] = "https://example.org/" + p["id"]
        return data(post=p)


srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
srv.handle_error = lambda *a: G.setdefault("crash", []).append(repr(sys.exc_info()[1]))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}"
T = tempfile.mkdtemp()
os.environ.update(IG_API=URL + "/", IG_UPLOADS=URL + "/uploads", IG_RAW=URL + "/raw/", IG_CONFIG=T + "/config", IG_SHARED=T + "/ig",
                  IG_RETRY="0", IG_X_LOAD="0", IG_POLL="0.01", IG_SAMPLE=SHA)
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
    assert not G.get("crash"), G.get("crash")
    assert cond, what
    n_ok += 1
    print("  ok ", what)


def edition(age=0, saved=0, key="2026-12-24:m", cap="متن گزارش\n\n#بیت_کوین", n=10):
    t = datetime.now(timezone.utc)
    return {"key": key, "slot": (t - timedelta(minutes=age)).isoformat(), "saved_at": (t + timedelta(seconds=saved)).isoformat(),
            "caption": cap, "approved": True, "base": URL + "/raw/" + SHA + "/",
            "files": [{"name": f"{i:02d}.jpg", "sha256": hashlib.sha256(b).hexdigest()} for i, b in enumerate(PICS[:n], 1)]}


BOTH = {"org": "org1", "instagram": {"id": "ch-ig", "name": "coin_kurd"}, "facebook": {"id": "ch-fb", "name": "انتخاب"}}


def fresh(on=True, ed=None, day=None, pages=BOTH, **kw):
    """ed: the morning/evening note (Facebook); day: the note of the one daily report (Instagram), by default ed with its key"""
    reset(**kw)
    for f in ("ig/poster/state.json", "ig/poster/notice.json", "ig/poster/pages.json", "config/on", "ig/bot/edition.json", "ig/bot/daily.json", "ig/poster/x-plan.json"):
        with contextlib.suppress(FileNotFoundError):
            os.remove(os.path.join(T, f))
    if on:
        open(T + "/config/on", "w").close()
        os.utime(T + "/config/on", (time.time() - 60,) * 2)
    if pages:
        P.write(T + "/ig/poster/pages.json", pages)
    if ed is not False:
        ed = ed or edition()
        P.write(T + "/ig/bot/edition.json", ed)
        if day is not False:
            P.write(T + "/ig/bot/daily.json", day or dict(ed, key=ed["key"].replace(":m", ":d")))


def tick(n=1):
    with contextlib.redirect_stdout(LOG):
        for _ in range(n):
            P.tick()


def rec(kind="instagram"):
    return (P.state()["done"].get("2026-12-24:" + ("d" if kind == "instagram" else "m")) or {}).get(kind) or {}


def notes():
    return [x["text"] for x in (P.read(T + "/ig/poster/notice.json") or {}).get("items", [])]


on = lambda c: [p for p in G["posts"] if p["channelId"] == c and p["status"] == "sent"]
made = lambda c: [i for i in G["created"] if i["channelId"] == c]

print("poster" + ("" if graphql else "  (graphql-core is not installed: the questions are not checked against Buffer's types)"))
fresh(); tick(5)
ok(len(on("ch-ig")) == len(on("ch-fb")) == 1 and len(G["created"]) == 2, "a report is posted once on each page, also after more ticks")
ok(rec()["state"] == rec("facebook")["state"] == "ok" and rec()["link"], "both are written down with their link")
ok(all(i["mode"] == "shareNow" and i["schedulingType"] == "automatic" and not i["saveToDraft"] for i in G["created"]), "published at once, by Buffer itself")
ok(all(p["text"] == edition()["caption"] and len(p["assets"]) == 10 for p in G["posts"]), "the text letter for letter, ten pictures")
ok(G["uploads"] == [f"{i:02d}.jpg" for i in range(1, 11)] * 2, "the pictures in order")
ok(not notes(), "a post that went well sends no message")
ok(G["asked"] - 20 <= 14, f"few questions to Buffer: {G['asked'] - 20} for two pages")
fresh(day=False); tick(4); ok(not made("ch-ig") and len(on("ch-fb")) == 1, "the morning/evening report never goes to Instagram")
fresh(day=edition()); tick(4); ok(not made("ch-ig"), "not even when its note lies in Instagram's place")
fresh(ed=edition(key="2026-12-24:d")); tick(4); ok(len(on("ch-ig")) == 1 and not made("ch-fb"), "and Instagram's report never goes to Facebook")
fresh(day=edition(key="2026-12-24:d", n=3)); tick(4); ok(len(on("ch-ig")[0]["assets"]) == 3 and len(on("ch-fb")[0]["assets"]) == 10, "a compact report of three pictures on Instagram, the ten on Facebook")
fresh(ed=edition(n=8), day=False); tick(4); ok(len(on("ch-fb")[0]["assets"]) == 8, "the eight pages of the new report on Facebook")
fresh(ed=edition(n=6), day=False); tick(4); ok(not made("ch-fb") and rec("facebook")["state"] == "failed", "a report with pages missing is not sent")
fresh(day=edition(key="2026-12-24:d", n=1, age=-30)); tick(3); ok(not made("ch-ig") and len(on("ch-fb")) == 1, "before its hour the daily report waits")
fresh(day=edition(key="2026-12-24:d", n=0)); tick(3); ok(not made("ch-ig") and rec()["state"] == "failed", "a report without pictures is not sent")
fresh(on=False); tick(3); ok(not G["asked"], "switch off: Buffer is not even asked")
fresh(pages=None); tick(3); ok(not G["asked"], "before the test has written the pages down: nothing")
fresh(pages={k: BOTH[k] for k in ("org", "instagram")}); tick(4); ok(len(on("ch-ig")) == 1 and not made("ch-fb"), "no Facebook Page yet: Instagram alone")
fresh(ed=edition(saved=-600)); tick(2); ok(not G["asked"], "a report made before the switch was turned on is not posted")
fresh(ed=edition(key="2026-12-24:xadmin1")); tick(); ok(not G["asked"], "an extra edition is not posted")
fresh(ed=edition(age=200)); tick(2); ok(not G["created"] and rec()["state"] == "failed" and len(notes()) == 2, "a report older than three hours is dropped, the admins hear why")
fresh(lose="after"); tick(6)
ok(len(made("ch-ig")) == 1 and len(on("ch-ig")) == 1 and len(on("ch-fb")) == 1, "answer lost after sending: looked up, not posted twice")
fresh(lose="before"); tick(6)
ok(len(on("ch-ig")) == 1 and len(on("ch-fb")) == 1 and len(G["uploads"]) == 20, "request lost before Buffer had it: sent on the next try, once, with the same pictures")
fresh(typed={"instagram": "UnexpectedError"}); tick(6); ok(len(on("ch-ig")) == 1, "an unexpected error at Buffer: looked up, then sent")
fresh(end={"ch-ig": "error"}); tick(6)
ok(len(made("ch-ig")) == 1 and rec()["state"] == "failed" and len(on("ch-fb")) == 1 and len(notes()) == 1 and "اینستاگرام" in notes()[0], "Instagram refuses: told once, not repeated, Facebook unharmed")
fresh(typed={"facebook": "InvalidInputError"}); tick(6)
ok(rec("facebook")["state"] == "failed" and len(made("ch-fb")) == 1 and rec()["state"] == "ok" and "فیسبوک" in notes()[0], "Facebook refuses: Instagram unharmed")
fresh(typed={"instagram": "LimitReachedError"}); tick(6); ok(len(on("ch-ig")) == 1, "a full queue: tried again")
fresh(); G["channels"][1]["isDisconnected"] = True; tick(4)
ok(not made("ch-ig") and rec()["state"] == "failed" and "دوباره وصل" in notes()[0] and len(on("ch-fb")) == 1, "Instagram's connection ended: said so, Facebook goes on")
fresh(); G["channels"].pop(1); tick(3); ok(not made("ch-ig") and rec()["state"] == "failed", "the page is no longer at Buffer: nothing goes anywhere else")
fresh(up_fail=4); tick(6); ok(len(on("ch-ig")) == 1 and len(G["uploads"]) == 20, "an upload that broke goes on where it stopped")
fresh(processing=True); tick(4); ok(len(on("ch-ig")) == 1, "waits until Buffer has taken a picture in")
fresh(slow=30); tick(3); ok(rec()["state"] == "pending" and rec()["looks"] and len(G["created"]) == 2, "still on its way: only looked at"); tick(40); ok(rec()["state"] == "ok" and len(G["created"]) == 2, "and written down when it is there")
fresh(tamper=True); tick(2); ok(not G["uploads"] and rec()["state"] == "failed", "a changed picture never reaches Buffer")
fresh(ed=edition(cap="a #b #c #d #e #f #g")); tick(); ok(not G["uploads"] and rec()["state"] == "failed", "a text Instagram would refuse is not sent")
fresh(http=401); tick(3); ok(rec()["state"] == "failed" and rec()["tries"] == 1 and "تلگرام سر جایش" in notes()[0], "a dead key stops at once and says so")
fresh(http=503); tick(20); ok(rec()["state"] == "failed" and rec()["tries"] == 8 and len(notes()) == 2, "Buffer down: eight tries, then one message for each page")
fresh(http=429); tick(5); ok(rec()["tries"] == 1 and rec()["next"] > time.time() + 5, "too many requests: waits as long as Buffer says")
e = edition(); e["base"] = "http://evil.example/" + SHA + "/"; fresh(ed=e); tick(); ok(not G["uploads"] and rec()["state"] == "failed", "pictures from any other address are refused")
fresh(); G["channels"][2]["isLocked"] = True; P.watch(P.state()); P.watch(P.state()); ok(len(notes()) == 1 and "فیسبوک" in notes()[0], "a lost connection is reported once a day")
buf = io.StringIO()


def check():
    with contextlib.redirect_stdout(buf):
        P.check()


fresh(on=False, ed=False, pages=None, sample=edition()); check()
ok(not G["posts"] and len(G["created"]) == 2 and all(i["saveToDraft"] and i["mode"] == "addToQueue" for i in G["created"]), "check makes a draft on each page, deletes it and publishes nothing")
ok(P.pages() == BOTH, "and writes the two pages down")
fresh(on=False, pages=None); G["channels"].pop(2); check(); ok("facebook" not in P.pages() and P.pages()["instagram"]["id"] == "ch-ig", "check without a Facebook Page: Instagram alone")
for what, chans in (("another Instagram account", [ch("ch-z", "instagram", "other_page"), FB]), ("two Facebook Pages", [IG, FB, ch("ch-f2", "facebook", "b")]),
                    ("a connection that ended", [dict(IG, isDisconnected=True)])):
    fresh(on=False, pages=None, channels=chans)
    try:
        check(); bad = True
    except P.Refused:
        bad = False
    ok(not bad and not G["uploads"] and not P.pages(), "check refuses " + what)
allout = LOG.getvalue() + buf.getvalue() + json.dumps(P.state()) + "".join(notes())
for root, _, fs in os.walk(T + "/ig"):
    allout += "".join(open(os.path.join(root, f), encoding="utf-8").read() for f in fs)
ok(TOKEN not in allout, "the key is in no log, message or saved file")

fresh(day=dict(edition(key="2026-12-24:d", n=1), approved="yes"), ed={k: v for k, v in edition().items() if k != "approved"}); tick(3)
ok(not G["created"] and not G["uploads"] and not P.state()["done"], "a report without Omid's yes is left alone, on both pages")
fresh(on=False, ed=False, pages=None)
with contextlib.redirect_stdout(buf):
    P.link()
ok(P.pages() == BOTH and not G["created"] and not G["uploads"] and not G["posts"], "link only reads, and writes the two pages down")
fresh(on=False, pages=None); G["channels"].pop(2)
try:
    P.link(); bad = True
except P.Refused:
    bad = False
ok(not bad and not P.pages(), "link without the Facebook Page says so")
ok(TOKEN not in buf.getvalue(), "and shows no key")

print("X")
XP = {**BOTH, "twitter": {"id": "ch-tw", "name": "omid_mokri"}}


def xp(k, age=1, texts=("متن یک",), media=None, approved=True):
    return {"k": k, "at": (datetime.now(timezone.utc) - timedelta(minutes=age)).strftime("%Y-%m-%dT%H:%M:%SZ"), "texts": list(texts), "approved": approved,
            "media": media and {"name": media, "sha256": hashlib.sha256(FILES[media]).hexdigest()}}


def xs(*posts, pages=XP, chans=(IG, FB, TW), **kw):
    fresh(ed=False, pages=pages, channels=[dict(c) for c in chans], plan={"posts": list(posts)}, **kw)
    P.XQ.update(at=0.0, posts=[])


def xt(n=1):
    with contextlib.redirect_stdout(LOG):
        for _ in range(n):
            P.x_tick()


xr = lambda k="a": P.state().get("x", {}).get(k) or {}
xs(xp("a", media="v.mp4"), xp("b", age=-30), xp("c", approved=False), xp("d", age=400)); xt(5)
ok(len(on("ch-tw")) == 1 == len(G["created"]) and G["created"][0]["assets"] == [{"video": {"id": "as1"}}] and xr()["state"] == "ok" and not xr("b") and not xr("c") and not xr("d"),
   "a due post goes once with its video; a later one, one without Omid's yes and one long past stay")
ok(G["created"][0]["mode"] == "shareNow" and not G["created"][0].get("metadata") and not notes(), "at once, as one post")
xs(xp("a", media="p.jpg", texts=["یک", "دو", "سه"])); xt(4)
ok(G["created"][0]["metadata"]["twitter"]["thread"] == [{"text": "یک", "assets": [{"image": {"id": "as1"}}]}, {"text": "دو", "assets": []}, {"text": "سه", "assets": []}] and G["created"][0]["text"] == "یک", "a thread in order, the picture on the first")
xs(xp("a")); G["posts"].append({"id": "p9", "status": "scheduled", "text": "متن  یک", "channelId": "ch-tw", "looks": 0}); xt(4); ok(not G["created"] and xr()["post"] == "p9", "a post Buffer already has is not sent again")
xs(xp("a"), lose="after"); xt(6); ok(len(on("ch-tw")) == 1 == len(G["created"]), "answer lost after sending: looked up, not posted twice")
xs(xp("a", media="v.mp4"), lose="before"); xt(6); ok(len(on("ch-tw")) == 1 and len(G["uploads"]) == 1, "request lost before Buffer had it: sent once, the video not uploaded again")
xs(xp("a", media="v.mp4"), tamper=True); xt(3); ok(not G["uploads"] and xr()["state"] == "failed" and "ایکس" in notes()[0], "a changed video never reaches Buffer, the admins hear it")
xs(xp("a", texts=["ا" * 281])); xt(2); ok(not G["created"] and xr()["state"] == "failed", "a text X would refuse is not sent")
xs(xp("a"), typed={"twitter": "LimitReachedError"}); xt(5); ok(len(on("ch-tw")) == 1, "Buffer's limit: tried again")
xs(xp("a"), typed={"twitter": "InvalidInputError"}); xt(5); ok(len(G["created"]) == 1 and xr()["state"] == "failed" and len(notes()) == 1, "a refusal is told once, not repeated")
xs(xp("a"), pages=BOTH); xt(3); ok(not G["asked"], "X not connected: nothing")
xs(xp("a"), on=False); xt(3); ok(not G["asked"] or not G["created"], "switch off: nothing is posted")
xs(xp("a", age=-1)); xt(); G["plan"] = None; P.XQ["posts"][0]["at"] = xp("a")["at"]; P.write(T + "/ig/poster/x-plan.json", {"posts": [xp("a")]}); xt(4); ok(len(on("ch-tw")) == 1, "GitHub away: the last list is used")
fresh(day=False, channels=[dict(c) for c in (IG, FB, TW)], pages=XP); tick(4); ok(len(on("ch-fb")) == 1 and not made("ch-tw"), "a report never goes to X")
xs(xp("b", age=-30, media="v.mp4"), pages=None)
with contextlib.redirect_stdout(buf):
    P.link(); P.x_check()
ok(P.pages() == XP and not G["created"] and not G["uploads"] and "1 approved posts wait" in buf.getvalue(), "link finds X and the check only reads")
ok(P.x_len("entekhab.net/academy/lab/ سلام 🙂") == 23 + 1 + 4 + 1 + 2, "X's own way of counting")
ok(TOKEN not in LOG.getvalue() + buf.getvalue(), "no key in the log")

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
B.push = lambda folder, branch: real(folder, branch, bare)
for i in range(2):
    ok(B.hand_over("2026-12-25:m", datetime.now(timezone.utc).isoformat(), PICS, cap, SIG), "handed over") if not i else B.hand_over("2026-12-25:e", datetime.now(timezone.utc).isoformat(), PICS, cap, SIG)
    ok(B.deliver(T + "/ig"), "pushed")
ed = P.read(T + "/ig/bot/edition.json")
g = lambda *a: subprocess.run(["git", "-C", bare, *a], capture_output=True, text=True, check=True).stdout
ok(ed["approved"] is B.PAGE_APPROVED, "the ten pictures carry the Page's switch")
B.PAGE_APPROVED = False
B.save(T + "/off", "2026-12-25:e", "s", PICS, "x", B.PAGE_APPROVED); ok(P.read(T + "/off/edition.json")["approved"] is False, "switched off: not marked")
ok(g("rev-list", "--count", B.BRANCH).strip() == "1" and ed["base"].split("/")[-2] == g("rev-parse", B.BRANCH).strip(), "one commit on the outbox, its id in the note")
ok(g("ls-tree", "--name-only", B.BRANCH).split() == [f"{i:02d}.jpg" for i in range(1, 11)] + ["edition.json"], "only the ten pictures and the note are public")
ok(not B.deliver(T + "/ig"), "nothing left to push")
day = lambda h, m: datetime(2026, 12, 25, h, m, tzinfo=timezone.utc)
made_at = []
ok(not B.daily(T + "/ig", day(5, 30)), "no daily report before its design is there")
B.CFG["daily"] = lambda t, seen: (made_at.append(t), (PICS[:2], "متن روز\n\n#بیت_کوین", {"id": "twins", "day": f"{t:%Y-%m-%d}"}))[1]
ok(not B.daily(T + "/ig", day(5, 19)) and not B.daily(T + "/ig", day(6, 31)) and not made_at, "outside its hour nothing is made")
ok(B.daily(T + "/ig", day(5, 21)) and not B.daily(T + "/ig", day(5, 40)) and len(made_at) == 1, "once a day")
ok(B.deliver(T + "/ig", "daily"), "pushed")
dd, ee = P.read(T + "/ig/bot/daily.json"), P.read(T + "/ig/bot/edition.json")
ok(dd["approved"] is True and dd["key"] == "2026-12-25:d" and dd["slot"] == day(5, 30).isoformat() and len(dd["files"]) == 2 and ee["key"] == "2026-12-25:e", "a note of its own, due at 05:30 UTC; Facebook's note untouched")
ok(g("rev-list", "--count", "instagram-daily").strip() == "1" and ee["base"].split("/")[-2] == g("rev-parse", B.BRANCH).strip(), "a branch of its own")
said.clear(); real_time = B.time.time
B.CFG["daily"] = lambda t, seen: 1 / 0
for i in range(7):
    B.time.time = lambda i=i: real_time() + i * 700
    B.daily(T + "/ig", datetime(2026, 12, 26, 5, 25, tzinfo=timezone.utc))
B.time.time = real_time
ok(len(said) == 1 and "2026-12-26" in said[0], "a daily report that cannot be made: tried again, told once")
told = []
B.CFG["daily"] = lambda t, seen: told.append(list(seen))
ok(not B.daily(T + "/ig", datetime(2026, 12, 27, 5, 25, tzinfo=timezone.utc)) and not B.daily(T + "/ig", datetime(2026, 12, 27, 5, 45, tzinfo=timezone.utc))
   and len(told) == 1 and told[0][0]["id"] == "twins" and not os.path.exists(T + "/ig/bot/pending-daily"), "a day without a finding: nothing goes out, asked once, and the days before are remembered")
B.CFG["daily"] = None
B.push = lambda folder, branch: (_ for _ in ()).throw(RuntimeError("no GitHub"))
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
order, deck = [], {"etf_day": None}
AL.make = lambda ed, t, st: ({"pics": PICS, "caption": cap, "f": {"btc": {"price": 1.0}}, "tx": {"headline": "h", "ai": []}, "deck": dict(deck)}, [])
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
alb0 = AL.make
AL.make = lambda ed, t, st: ({k: v for k, v in alb0(ed, t, st)[0].items() if k != "deck"}, [])
order.clear(); AL.run_slot({}, "2026-12-24:m", "m", t0); AL.make = alb0
ok("telegram" in order and not any("instagram" in o for o in order), "the old pictures (the new pages failed) stay on Telegram, Facebook gets nothing")
order.clear(); AL.run_slot(s, "2026-12-24:xadmin", "m", t0, extra=True)
ok(not any("instagram" in o for o in order), "an extra edition stays on Telegram")
AL.report_fail = lambda *a, **k: None
for bad in (("error", "x", None), ("unknown", "x")):
    sent["r"] = bad; order.clear(); AL.run_slot({}, "2026-12-24:e", "e", t0)
    ok(not any("instagram" in o for o in order), f"Telegram {bad[0]}: nothing goes to Instagram")
print(n_ok, "checks passed")
