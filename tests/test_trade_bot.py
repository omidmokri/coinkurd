"""The trade bot's page, package and guides say one thing, and what they say runs. python3 tests/test_trade_bot.py
Until 2026-12-26 the page's own file was saved where the bot never read it, the strategy that was picked was not the one that ran, every
test command stopped at once (no settings given), and all strategies were forced onto five minutes. Author: Omid Dabbaghchi Mokri"""
import json
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
BOT = os.path.join(ROOT, "entekhab-bot")
bad = 0


def ok(c, name, x=""):
    global bad
    print(("  ok  " if c else "FAIL  ") + name + ("" if c else f"  -> {x}"))
    bad += not c


def read(*p):
    with open(os.path.join(ROOT, *p), encoding="utf-8") as f:
        return f.read()


page, compose = read("trade-bot", "index.html"), read("entekhab-bot", "docker-compose.yml")
conf, test = json.loads(read("entekhab-bot", "config", "config.entekhab.json")), json.loads(read("entekhab-bot", "config", "backtest.json"))

# --- the settings
cfg = re.search(r"--config /freqtrade/(config/\S+)", compose).group(1)
ok(cfg == "config/config.entekhab.json", "the container reads config/config.entekhab.json", cfg)
ok(f"cp ~/Downloads/{os.path.basename(cfg)} {cfg}" in page and "'config.entekhab.json' : TAB" in page, "the page saves its file under that name and puts it there")
ok("ENTEKHAB_STRATEGY" in compose and "ENTEKHAB_STRATEGY=\" + st" in page, "the strategy picked on the page is the one the bot runs")
ok("timeframe" not in conf and "timeframe: tf" not in page, "no timeframe is forced on a strategy")
ok(conf["dry_run"] is True and conf["pairlists"][0]["method"] == "VolumePairList", "the bot starts on paper, with the live list by volume")
ok(test["pairlists"] == [{"method": "StaticPairList"}] and len(conf["exchange"]["pair_whitelist"]) >= 5, "tests run on a fixed list of pairs")
ok("127.0.0.1:8080:8080" in compose, "the web panel is opened on this machine only")
ok("crypto.getRandomValues" in page and "secret('jwt', 32)" in page, "the panel's secrets are made at random, in the browser")

# --- every command that is shown
C1, C2 = " -c config/config.entekhab.json", " -c config/config.entekhab.json -c config/backtest.json"
texts = {"trade-bot/index.html": page}
for d, _, fs in os.walk(BOT):
    for f in fs:
        if f.endswith((".md", ".sh")):
            p = os.path.join(d, f)
            texts[os.path.relpath(p, ROOT)] = open(p, encoding="utf-8").read()
n = 0
for f, t in texts.items():
    t = re.sub(r"\\\n\s*", "", t)
    for m in re.finditer(r"docker compose run --rm entekhab-bot (download-data|strategy-updater|lookahead-analysis|backtesting)\b([^\n`<]*)", t):
        n += 1
        a = " " + re.sub(r"\s+", " ", m.group(2)).strip() + " "
        need = C1 if m.group(1) == "strategy-updater" else C2
        ok(need + " " in a, f"{f}: {m.group(1)} is given the settings", a[:120])
        if m.group(1) == "lookahead-analysis":
            ok("--timerange 2" in a, f"{f}: the look-ahead test is given a period", a[:160])
ok(n >= 18, f"{n} commands looked at")
ok(not re.search(r"git clone https://github\.com/omidmokri/coinkurd|archive/refs/heads/main\.zip", "\n".join(texts.values())), "nobody is sent to download the whole site for a folder of 2 MB")
ok("strategies_orig_updater/community" in texts["entekhab-bot/install.sh"], "the folder the converter needs is made")

# --- three languages in what the page writes
js = page[page.index("function commands()"):page.index("function text()")]
bare = [ln.strip()[:90] for ln in js.split("\n") if re.search(r"L\.push\('[^']*[؀-ۿ]|out\.push\('[^']*[؀-ۿ]", ln)]
ok(not bare, "no line of the commands, the checklist or the warnings is in one language only", bare)

# --- the package
import bot_zip  # noqa: E402
fs = bot_zip.files()
ok({"entekhab-bot/config/backtest.json", "entekhab-bot/config/config.entekhab.json", "entekhab-bot/install.sh", "entekhab-bot/LICENSE"} <= set(fs), "the package holds the settings, the installer and the licence", fs)
ok(not any(re.search(r"(^|/)\.env$|\.sqlite|\.zip$", f) and not f.endswith("community-strategies.zip") for f in fs), "and no key file, record or package in the package", fs)
bot_zip.main()
with zipfile.ZipFile(bot_zip.OUT) as z:
    ok(z.testzip() is None and sorted(z.namelist()) == fs, "it opens and is whole")
    ok(z.getinfo("entekhab-bot/install.sh").external_attr >> 16 & 0o111, "install.sh can be run")

# --- the guides as a page
import build_bot_docs as D  # noqa: E402
for lg, parts in D.PARTS.items():
    for k, f in parts:
        h = D.render(read("entekhab-bot", "docs", f), k)
        words = re.sub(r"<pre>.*?</pre>|<code>.*?</code>", "", h, flags=re.S)
        ok("**" not in words and "`" not in words and "](" not in words and "\x00" not in h and not re.search(r">\s*#+ ", words), f"{f}: no mark of the text file is left in sight", re.findall(r".{20}(?:\*\*|`|\]\().{20}", words)[:2])
        ok(h.count("<pre>") == read("entekhab-bot", "docs", f).count("```") // 2, f"{f}: every block of code is there")
allh = "".join(D.render(read("entekhab-bot", "docs", f), k) for v in D.PARTS.values() for k, f in v)
ids, links = set(re.findall(r'<h\d id="([^"]+)"', allh)), set(re.findall(r'href="#([^"]+)"', allh)) | set(re.findall(r'/trade-bot/guide/#([\w-]+)', page))
ok(links <= ids, "every link to a part of the guide finds it", links - ids)
print("\n" + (f"{bad} FAILED" if bad else "ALL PASS"))
sys.exit(1 if bad else 0)
