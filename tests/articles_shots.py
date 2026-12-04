#!/usr/bin/env python3
"""Screenshots of /learn/articles/ and its first article (fa, ckb, en; desktop 1280 and phone 390), with a tap on a cited
paragraph so its source cards show. Fails on any page error. Serves the repo root, so build_articles.py must have run.

  python3 tests/articles_shots.py OUTDIR
"""
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "tests", "out", "articles")
os.makedirs(OUT, exist_ok=True)
PORT = 8765


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    h.log_message = lambda *a, **k: None
    socketserver.TCPServer.allow_reuse_address = True
    srv = socketserver.TCPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    idx = json.load(open(os.path.join(ROOT, "data", "articles", "index.json"), encoding="utf-8"))
    slugs = [x["slug"] for x in idx["items"]]
    srv = serve()
    errors = []
    exe = "/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=exe, args=["--no-sandbox"])
        for lg in ("fa", "ckb", "en"):
            for w, h, tag in ((1280, 900, "desk"), (390, 844, "phone")):
                ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 500 else 1,
                                    is_mobile=w < 500, has_touch=w < 500)
                ctx.add_init_script(f"try{{localStorage.setItem('ck_lang','{lg}')}}catch(e){{}}")
                pg = ctx.new_page()
                pg.on("pageerror", lambda ex, lg=lg, tag=tag: errors.append(f"{lg}/{tag}: {ex}"))
                pg.goto(f"http://127.0.0.1:{PORT}/learn/articles/", wait_until="networkidle")
                pg.wait_for_timeout(700)
                pg.screenshot(path=f"{OUT}/hub_{lg}_{tag}.png", full_page=(tag == "desk"))
                for k, slug in enumerate(slugs[:2]):
                    pg.goto(f"http://127.0.0.1:{PORT}/learn/articles/{slug}/", wait_until="networkidle")
                    pg.wait_for_timeout(700)
                    pg.screenshot(path=f"{OUT}/a{k}_{lg}_{tag}_top.png")
                    if tag == "desk" or lg == "fa":
                        pg.screenshot(path=f"{OUT}/a{k}_{lg}_{tag}_full.png", full_page=True)
                    # tap the second cited paragraph of the visible language and show its source cards
                    blk = pg.locator(f"[data-rl='{lg}'] .ar-sec p.ar-b[data-r]:not([data-r=''])").nth(1)
                    if blk.count():
                        try:
                            # a real tap lands in the middle of the screen, clear of the fixed header and tab bar
                            blk.evaluate("e=>e.scrollIntoView({block:'center'})")
                            pg.wait_for_timeout(300)
                            blk.click(timeout=8000)
                            pg.wait_for_timeout(700)
                            n = pg.locator(f"[data-rl='{lg}'] .ar-pop .ar-pi").count()
                            if not n:
                                errors.append(f"{lg}/{tag}/{slug}: tapping a cited paragraph showed no source")
                            pg.screenshot(path=f"{OUT}/a{k}_{lg}_{tag}_cite.png")
                            # the reference list link inside the card scrolls to and lights the reference
                            lnk = pg.locator(f"[data-rl='{lg}'] .ar-pop .ar-go a[href^='#rf-']").first
                            lnk.evaluate("e=>e.scrollIntoView({block:'center'})")
                            pg.wait_for_timeout(300)
                            lnk.click(timeout=8000)
                            pg.wait_for_timeout(700)
                            hit = pg.locator(f"[data-rl='{lg}'] .ar-refs li.hit").count()
                            if not hit:
                                errors.append(f"{lg}/{tag}/{slug}: the reference-list link did not mark the reference")
                            pg.screenshot(path=f"{OUT}/a{k}_{lg}_{tag}_ref.png")
                        except Exception as ex:  # noqa: BLE001
                            errors.append(f"{lg}/{tag}/{slug}: tap failed: {str(ex).splitlines()[0][:160]}")
                    # every source link is a real https address
                    bad = pg.evaluate(f"""Array.from(document.querySelectorAll("[data-rl='{lg}'] .ar-refs a.ar-rt"))
                        .map(a=>a.href).filter(h=>!/^https?:\\/\\//.test(h))""")
                    if bad:
                        errors.append(f"{lg}/{slug}: bad source links {bad[:3]}")
                ctx.close()
        b.close()
    srv.shutdown()
    with open(f"{OUT}/errors.txt", "w") as fh:
        fh.write("\n".join(errors) or "none")
    print("screenshots in", OUT, "| errors:", errors or "none")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
