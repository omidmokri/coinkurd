# Omid Dabbaghchi Mokri: one real post of each kind, picture and words, as Telegram lays the lines out (nothing is sent)
import sys, time, os, json, re, base64
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); now = time.time(); caps = {}
def newest(ind, coins, tfs, want):
    best = None
    for s in coins:
        for tf in tfs:
            sc = B.scene(ind, s, tf)
            if not sc: continue
            for t in sc.get("TR") or []:
                for x in B.events(ind, s, tf, dict(sc, TR=[t]), now):
                    if want(x, t) and (not best or x["at"] / B.SEC[tf] - now / B.SEC[tf] > best[0]): best = (x["at"] / B.SEC[tf] - now / B.SEC[tf], x, sc)
    return best and best[1:]
def eagle(tf, side):
    best = None
    for s in B.FIFTEEN:
        sc = B.scene(B.EAGLE, s, tf)
        if not sc: continue
        t = B.times(sc["x"])
        for k in range(1, 25):                              # as if the run had ended k candles ago
            n = len(t) - k
            cut = dict(sc, x=sc["x"][:n + 1], p=[dict(p, v=(p.get("v") or [])[:n]) for p in sc["p"]])
            ev = [x for x in B.marks(s, tf, cut, now) if x["side"] == side and x["bar"] == t[n - 2]] if n > 60 else []
            if ev and (not best or ev[0]["at"] > best[0]["at"]): best = (ev[0], sc)
    return best
coins = ("BTC", "ETH", "SOL", "XRP", "LINK", "AVAX", "ADA", "DOGE", "BNB"); K = {
 "1-roj-buy": lambda: newest(B.ROJ, coins, ("1h", "4h", "15m"), lambda x, t: x["kind"] == "entry" and x["dir"] == "long"),
 "2-roj-sell-exit": lambda: newest(B.ROJ, coins, ("1h", "4h", "15m"), lambda x, t: x["kind"] == "exit"),
 "3-rsi-sell": lambda: newest(B.RSI, ("ADA", "BTC"), ("15m",), lambda x, t: x["kind"] == "entry" and x["dir"] == "short"),
 "4-mokri-sell": lambda: newest(B.MOKRI, ("XRP", "AVAX", "BTC"), ("1d", "4h"), lambda x, t: x["kind"] == "entry" and x["dir"] == "short"),
 "5-mokri-exit": lambda: newest(B.MOKRI, ("XRP", "AVAX", "BTC"), ("1d", "4h"), lambda x, t: x["kind"] == "exit"),
 "6-mokri-step": lambda: newest(B.MOKRI, ("BTC", "LINK", "ADA"), ("1d",), lambda x, t: x["kind"] == "entry" and t["ei"][0] == "T"),
 "7-eagle-day-buy": lambda: eagle("1d", "buy"), "8-eagle-day-sell": lambda: eagle("1d", "sell"), "9-eagle-week": lambda: eagle("1w", "buy")}
def one(n):
    try:
        got = K[n]()
        if not got: print(n, "nothing found"); return
        x, sc = got
        if x["ind"] == B.EAGLE:
            print(n, "candle", B.fits_candle(x)); tr = {"et": x["bar"], "ei": x["marks"], "ep": x["price"], "q": 1}
        else: tr = B.match(x, sc)
        lv = B.levels(x, tr, sc); caps[n] = B.words(x, tr, lv); print(n, x["sym"], x["tf"], x["kind"], x["dir"], time.strftime("%m-%d %H:%M", time.gmtime(x["at"])), x["price"], x.get("marks"), {k: lv.get(k) for k in ("stop", "tps", "now", "share", "left")}, len(re.sub("<[^>]+>", "", caps[n])))
        open(f"out/{n}.jpg", "wb").write(B.picture(x, tr, sc, lv))
    except Exception as e: print(n, "ERR", type(e).__name__, str(e)[:400])
with ThreadPoolExecutor(3) as ex: list(ex.map(one, ["3-rsi-sell", "4-mokri-sell", "7-eagle-day-buy"]))
from playwright.sync_api import sync_playwright
F = B.b64("assets/fonts/Vazirmatn-Regular.ttf")
card = lambda n, t: f"<div class=c><i>{n}</i>" + "".join(f"<p>{q or '&nbsp;'}</p>" for q in t.split("\n")) + "</div>"
old = lambda t: t.replace("\u200f", "")
H = f"<meta charset=utf-8><style>@font-face{{font-family:V;src:url(data:font/ttf;base64,{F})}}body{{margin:0;background:#0e1621;color:#fff;font:15px V;display:flex;flex-wrap:wrap;gap:12px;width:1330px}}.c{{width:420px;background:#182533;padding:10px;border-radius:10px}}p{{margin:0;line-height:23px;unicode-bidi:plaintext;text-align:start}}a{{color:#6ab3f3}}code{{color:#e8a35c}}i{{color:#888}}</style>"
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ["CHROME"], args=["--no-sandbox"]); pg = br.new_page(viewport={"width": 1330, "height": 420}, device_scale_factor=1.4)
    pg.set_content(H + "".join(card(m, caps.get(n, "")) for n, m in (("3-rsi-sell", "Kurdistan Roj RSI"), ("4-mokri-sell", "Kurdistani Mokri Strategy"), ("7-eagle-day-buy", "Kurdistan Eagle v2")))); pg.wait_for_timeout(800); pg.screenshot(path="out/words.png", full_page=True); br.close()
