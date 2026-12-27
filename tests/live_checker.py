# Author: Omid Dabbaghchi Mokri
"""The scam checker as people meet it, on the live site and in the published extension (.github/workflows/checker-live.yml).

Nothing dangerous is opened: a listed name is only typed into the checker, and in the extension's part it leads to this machine
itself. The bad file is EICAR, the harmless text every antivirus knows. Run: python tests/live_checker.py <folder for pictures>"""
import hashlib, http.server, io, json, os, re, socketserver, sys, tempfile, threading, time, urllib.request, zipfile
from playwright.sync_api import sync_playwright

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
SITE, GUARD = "https://entekhab.net/", "https://guard.77-216-236-152.sslip.io/guard/"
bad = []


def ok(c, what, got=""):
    print(("ok   " if c else "FAIL ") + what + (f"  [{got}]" if got != "" else ""), flush=True)
    if not c:
        bad.append(what)


def get(u):
    for i in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 entekhab-ci"}), timeout=60).read()
        except OSError:                                      # a busy server elsewhere: once more, a little later
            if i == 3:
                raise
            time.sleep(8)


def names(u, key=None):
    d = json.loads(get(u))
    return d[key] if key else d


h = json.loads(get(GUARD + "health"))
ok(h.get("v") == 8 and h["lists"].get("domains", 0) > 100000, "the service runs version 8 with its lists", json.dumps(h)[:600])
meta = names("https://raw.githubusercontent.com/MetaMask/eth-phishing-detect/main/src/config.json", "blacklist")
listed = next(d for d in meta[2000:] if re.fullmatch(r"[a-z0-9-]{6,30}\.(com|net|org|xyz)", d))
addr = names("https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/address.json")[5]

with sync_playwright() as pw:
    print("— the page /safety/")
    b = pw.chromium.launch()
    p = b.new_page(viewport={"width": 1100, "height": 1000})

    def ask(tab, do, name):
        p.goto(SITE + "safety/?tab=" + tab, wait_until="domcontentloaded")
        p.wait_for_selector(".gd-tabs button.on", timeout=30000)
        do()
        res = f".gd-pane[data-k={tab}] .gd-out"
        p.wait_for_selector(f"{res} .gd-res, {res} .err", timeout=90000)
        p.screenshot(path=f"{OUT}/{name}.png")
        c = p.get_attribute(f"{res} .gd-res", "class") if p.query_selector(f"{res} .gd-res") else "no answer"
        return c.replace("gd-res", "").strip(), re.sub(r"\s+", " ", p.inner_text(res))[:420]

    def typed(sel, v):
        return lambda: (p.fill(sel, v), p.press(sel, "Enter"))

    lv, t = ask("url", typed("#gdU", listed), "site-bad-link")
    ok(lv == "bad" and re.search("MetaMask|ScamSniffer|Phishing", t), "a listed site is called dangerous", t)
    lv, t = ask("url", typed("#gdU", "https://www.wikipedia.org/"), "site-clean-link")
    ok(lv == "ok", "a clean site is not", f"{lv}: {t}")
    lv, t = ask("addr", typed("#gdA", addr), "site-bad-address")
    ok(lv == "bad", "a listed wallet address is called dangerous", t)
    lv, t = ask("addr", typed("#gdA", "0x00000000219ab540356cBB839Cbe05303d7705Fa"), "site-clean-address")
    ok(lv in ("ok", "warn"), "a known clean address (Ethereum's deposit contract) is not", f"{lv}: {t}")
    eicar = ("X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + "EICAR-STANDARD-ANTIVIRUS" + "-TEST-FILE!$H+H*").encode()
    lv, t = ask("file", lambda: p.set_input_files("#gdF", {"name": "test.com", "mimeType": "application/octet-stream", "buffer": eicar}), "site-bad-file")
    ok(lv == "bad", "the test virus is called dangerous", t)
    lv, t = ask("file", lambda: p.set_input_files("#gdF", {"name": "note.txt", "mimeType": "text/plain", "buffer": b"just a note " + os.urandom(6).hex().encode()}), "site-clean-file")
    ok(lv == "ok", "a plain note is not", f"{lv}: {t}")
    b.close()

    print("— the extension as published")
    new = json.loads(get(SITE + "extension/latest.json"))
    z = get(new["chrome"]["file"])
    ok(hashlib.sha256(z).hexdigest() == new["chrome"]["sha256"], "the download is the file the site names", new["version"])
    d = tempfile.mkdtemp()
    zipfile.ZipFile(io.BytesIO(z)).extractall(d)
    d = next(r for r, _, f in os.walk(d) if "manifest.json" in f)
    m = json.load(open(d + "/manifest.json"))                # a machine cannot press the browser's own permission window: given beforehand
    m["permissions"] += [x for x in m.pop("optional_permissions", []) if x not in m["permissions"]]
    m["permissions"].append("tabs")                          # only so that this test can read where the tab ended up
    json.dump(m, open(d + "/manifest.json", "w"))

    class S(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a): pass

        def do_GET(self):
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"<h1>harmless page</h1>")

    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), S)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_address[1]
    cx = pw.chromium.launch_persistent_context(tempfile.mkdtemp(), headless=False, channel="chromium", args=[f"--disable-extensions-except={d}", f"--load-extension={d}", "--no-sandbox",
                                                                                                             f"--host-resolver-rules=MAP {listed} 127.0.0.1, MAP plain-page.example 127.0.0.1"])
    sw = cx.service_workers[0] if cx.service_workers else cx.wait_for_event("serviceworker", timeout=20000)
    ui = cx.new_page()
    ui.goto(f"chrome-extension://{sw.url.split('/')[2]}/popup.html")
    ui.evaluate("() => chrome.storage.local.set({ secWant: { guardOn: Date.now() } })")
    ui.evaluate("() => new Promise(r => chrome.runtime.sendMessage({ sec: 'apply' }, r))")
    n = 0
    for _ in range(45):
        n = ui.evaluate("() => chrome.storage.local.get('gN').then(s => s.gN || 0)")
        if n:
            break
        time.sleep(1)
    ok(n > 100000, "the extension got its list from the server", n)
    q = cx.new_page()

    def go(host):
        try:
            q.goto(f"http://{host}:{port}/", timeout=15000)
        except Exception:
            pass
        time.sleep(4)
        t = ui.evaluate("() => chrome.tabs.query({}).then(a => a.map(t => t.url || t.pendingUrl || String()))")
        return any("guard.html" in (x or "") for x in t), t

    stop, t = go("plain-page.example")
    ok(not stop, "an ordinary site opens")
    stop, t = go(listed)
    ok(stop, "a listed site is stopped before it opens", [x.split("?")[0] for x in t])
    cx.close()
print(f"\n{len(bad)} failures")
sys.exit(1 if bad else 0)
