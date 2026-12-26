# Omid Dabbaghchi Mokri: real posts of the added markets, picture and words (nothing is sent)
import sys, time, os, re
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time(); caps = {}
W = {"1-gold-roj-15m": (B.ROJ, B.GOLD, "15m", "entry"), "2-gold-rsi-15m": (B.RSI, B.GOLD, "15m", "exit"), "3-uni-mokri-4h": (B.MOKRI, "UNI", "4h", "entry"), "4-gold-roj-4h": (B.ROJ, B.GOLD, "4h", "entry"), "5-inj-rsi-4h": (B.RSI, "INJ", "4h", "entry"), "6-ordi-roj-4h": (B.ROJ, "ORDI", "4h", "entry"), "7-hbar-roj-4h": (B.ROJ, "HBAR", "4h", "entry")}
def one(n):
    ind, s, tf, kind = W[n]
    try:
        sc = B.scene(ind, s, tf); ev = [x for x in B.events(ind, s, tf, sc, now) if x["kind"] == kind]; x = ev[-1]; tr = B.match(x, sc); lv = B.levels(x, tr, sc)
        caps[n] = B.words(x, tr, lv); print(n, time.strftime("%m-%d %H:%M", time.gmtime(x["at"])), x["price"], x["code"], "on its candle:", B.fits_candle(x), {k: lv.get(k) for k in ("stop", "tps", "now")}, len(re.sub("<[^>]+>", "", caps[n])))
        open(f"out/{n}.jpg", "wb").write(B.picture(x, tr, sc, lv))
    except Exception as e: print(n, "ERR", type(e).__name__, str(e)[:300])
with ThreadPoolExecutor(3) as ex: list(ex.map(one, W))
from playwright.sync_api import sync_playwright
F = B.b64("assets/fonts/Vazirmatn-Regular.ttf")
card = lambda t: "<div class=c>" + "".join(f"<p>{q or '&nbsp;'}</p>" for q in t.split("\n")) + "</div>"
H = f"<meta charset=utf-8><style>@font-face{{font-family:V;src:url(data:font/ttf;base64,{F})}}body{{margin:0;background:#0e1621;color:#fff;font:15px V;display:flex;flex-wrap:wrap;gap:12px;width:1330px}}.c{{width:420px;background:#182533;padding:10px;border-radius:10px}}p{{margin:0;line-height:23px;unicode-bidi:plaintext;text-align:start}}a{{color:#6ab3f3}}code{{color:#e8a35c}}</style>"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ["CHROME"], args=["--no-sandbox"]); pg = br.new_page(viewport={"width": 1330, "height": 420})
    pg.set_content(H + "".join(card(t) for n, t in sorted(caps.items()))); pg.wait_for_timeout(800); pg.screenshot(path="out/words.png", full_page=True); br.close()
