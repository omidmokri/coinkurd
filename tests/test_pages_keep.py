#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""scripts/pages_keep.py against a small live site on this machine."""
import functools, http.server, os, sys, tempfile, threading
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import pages_keep as K
K.time.sleep = lambda s: None
ok = bad = 0


def t(name, cond):
    global ok, bad
    ok, bad = ok + bool(cond), bad + (not cond)
    if not cond:
        print("FAIL", name)


def put(root, page, text=None):
    os.makedirs(os.path.join(root, page), exist_ok=True)
    open(os.path.join(root, page, "index.html"), "w").write(text or f"<html><title>{page}</title>{'x' * 300}</html>\n")


class H(http.server.SimpleHTTPRequestHandler):
    broken = set()

    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.split("?")[0].strip("/") in self.broken:
            self.send_error(503)
            return
        super().do_GET()


MAIN = ["heatmap", "journal", "floor", "map", "about", "games", "old"]
DEEP = [f"academy/s1/l{i}" for i in range(20)] + [f"games/g{i}" for i in range(8)] + [f"p/{i}" for i in range(40)]
ALL = MAIN + [f"{l}/{m}" for l in ("de", "krd") for m in MAIN] + [f"krd/kmr/{m}" for m in MAIN] + DEEP
live = tempfile.mkdtemp()
for p in ALL:
    put(live, p)
open(os.path.join(live, K.LIST), "w").write("\n".join(ALL) + "\n../../etc\nscripts/x\nlite/map\n")
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=live))
threading.Thread(target=srv.serve_forever, daemon=True).start()
site = f"http://127.0.0.1:{srv.server_port}"
none, rem, core = (os.path.join(tempfile.mkdtemp(), n) for n in ("none.txt", "rem.txt", "core.txt"))
open(rem, "w").write("/old/  # on purpose\n/krd/old\nde/old\nkrd/kmr/old\n")
open(core, "w").write("journal\nmap\nneverthere\n")


def build(without=()):
    r = tempfile.mkdtemp()
    for p in ALL:
        if p not in without:
            put(r, p, "<html>new</html>")
    return r


has = lambda r, p: os.path.exists(os.path.join(r, p, "index.html"))
r = build()
t("whole build", K.run(r, site, none, core) == 0 and len(open(os.path.join(r, K.LIST)).read().split()) == len(ALL))
t("nothing touched", open(os.path.join(r, "map/index.html")).read() == "<html>new</html>")
r = build({"journal", "de/journal", "krd/journal", "krd/kmr/journal", "floor"})
t("main pages come back", K.run(r, site, none, core) == 0 and all(has(r, p) for p in ("journal", "de/journal", "krd/kmr/journal", "floor")))
t("they are the live copy", "<title>journal" in open(os.path.join(r, "journal/index.html")).read())
t("and stay on the list", "krd/kmr/journal" in open(os.path.join(r, K.LIST)).read().split())
r = build({"p/3", "p/4", "academy/s1/l2"})
t("a few deeper pages may go", K.run(r, site, none, core) == 0 and not has(r, "p/3") and "p/3" not in open(os.path.join(r, K.LIST)).read().split())
r = build({f"games/g{i}" for i in range(8)})
t("a whole part comes back", K.run(r, site, none, core) == 0 and has(r, "games/g7"))
r = build({"old", "de/old", "krd/old", "krd/kmr/old"})
t("taken off on purpose", K.run(r, site, rem, core) == 0 and not has(r, "old") and not has(r, "krd/kmr/old"))
H.broken = {"journal"}
r = build({"journal"})
t("no copy to be had: no deploy", K.run(r, site, none, core) == 1)
t("a whole build still goes", K.run(build(), site, none, core) == 0)
H.broken = {K.LIST}
r = build({"journal"})
t("no list: the main pages are checked", K.run(r, site, none, core) == 0 and has(r, "journal") and not has(r, "neverthere"))
H.broken = set()
K.MOST = 3
t("far too many missing: no deploy", K.run(build(set(MAIN)), site, none, core) == 1)
t("bad paths are left out", K.clean(["../a", "a//b", "a/../b", "x?y", "lite/a", "a/b"]) == {"a/b"})
print(f"pages_keep: {ok} ok, {bad} failed")
sys.exit(bad > 0)
