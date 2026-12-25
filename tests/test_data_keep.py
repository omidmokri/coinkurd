# Author: Omid Dabbaghchi Mokri
"""scripts/data_keep.py on a small repository made here: every kind of bad file goes back to its last good copy, a good one stays."""
import http.server, json, os, shutil, subprocess, sys, tempfile, threading

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); R = tempfile.mkdtemp(); bad = 0
sys.path.insert(0, os.path.join(HERE, "scripts"))


def ok(name, cond, extra=""):
    global bad
    print("PASS" if cond else "FAIL", name, extra); bad += not cond


def put(p, v):
    p = os.path.join(R, p); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f: f.write(v if isinstance(v, str) else json.dumps(v))


def get(p):
    try: return json.load(open(os.path.join(R, p)))
    except (OSError, ValueError): return None


def git(*a): return subprocess.run(["git", "-C", R, "-c", "user.name=t", "-c", "user.email=t@t", *a], capture_output=True, text=True)


def run(mode, site="http://127.0.0.1:9"):
    r = subprocess.run([sys.executable, os.path.join(HERE, "scripts", "data_keep.py"), mode], env=dict(os.environ, EK_ROOT=R, EK_SITE=site), capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def k(a, b): return [[t * 3600, 1, 2, 1, 2, 5] for t in range(a, b)]


T0, T1 = "2026-12-25T10:00:00Z", "2026-12-25T11:00:00Z"
GOOD = {
    "data/logos/index.json": ["C%d" % i for i in range(100)], "data/market.json": {"updated_at": T0, "coins": [{"coin": "BTC"}] * 50},
    "data/mm.json": {"t": T0, "c": [1] * 50}, "data/markets/index.json": {"updated_at": T0, "items": [1] * 60}, "data/fx/latest.json": {"at": T0, "r": {"A": 1, "B": 2}},
    "data/fx/USDT.json": {"to": "2026-12-25", "v": [1] * 9}, "data/iran_daily.json": {"updated_at": T0, "series": {"USD": {}, "X": {}}}, "data/quotes.json": {"t": T0, "q": {"G": 1}},
    "data/ohlc/index.json": {"t": T0, "s": {"BTC": {"1h": [0, 3600, 2]}, "ETH": {"1h": [0, 3600, 2]}}}, "data/fxo/index.json": {"t": T0, "s": {"XAUUSD": {"1h": [0, 32400, 10]}}, "f": {"XAUUSD": {"tk": 5}}},
    "data/ohlc/BTC/1h/2026-12.json": k(0, 10), "data/fxo/XAUUSD/1h/2026-12.json": k(0, 10), "data/news.json": {"items": [1, 2]}, "data/markets/X.json": {"bars": [1]}, "data/old.json": [1]}
for p, v in GOOD.items(): put(p, v)
put("market/index.html", '<script src="/assets/pro/a.js?v=1" defer></script>'); put("assets/pro/a.js", "var a = 1; /* long enough */")
git("init", "-q"); git("add", "-A"); git("commit", "-qm", "x")

ok("nothing changed: nothing done", run("--commit")[0] == 0 and not git("status", "--porcelain").stdout)
put("data/logos/index.json", ["C1"] * 20)                                  # lost most of its coins (what emptied the search)
put("data/market.json", '{"updated_at": "2026-12-25T11:00:00Z", "coins": [{"coin": "BT')      # half a file
put("data/mm.json", "")                                                     # nothing
put("data/markets/index.json", {"updated_at": T1, "items": []})             # empty
put("data/quotes.json", {"t": "2026-12-24T10:00:00Z", "q": {"G": 9}})       # an old one
put("data/fx/latest.json", {"at": T1, "r": {"A": 3, "B": 4}})               # a good one
put("data/fxo/XAUUSD/1h/2026-12.json", k(0, 4)); put("data/fxo/index.json", {"t": T1, "s": {"XAUUSD": {"1h": [0, 99999, 4]}}, "f": {"XAUUSD": {"tk": 9}}})
put("data/ohlc/BTC/1h/2026-12.json", k(0, 12))                              # grew: good
put("data/markets/X.json", {}); put("data/news.json", {}); put("data/new.json", "{half"); os.remove(os.path.join(R, "data/old.json")); os.remove(os.path.join(R, "data/iran_daily.json"))
c, o = run("--commit")
same = lambda p: get(p) == GOOD[p]
ok("a list that lost most of its coins goes back", same("data/logos/index.json")); ok("half a file goes back", same("data/market.json")); ok("a file of no bytes goes back", same("data/mm.json"))
ok("an empty list goes back", same("data/markets/index.json")); ok("an older file goes back", same("data/quotes.json")); ok("a good new file stays", get("data/fx/latest.json")["r"]["A"] == 3)
ok("a candle file that shrank goes back, and the store's index with it", same("data/fxo/XAUUSD/1h/2026-12.json") and get("data/fxo/index.json")["s"]["XAUUSD"]["1h"] == [0, 32400, 10] and get("data/fxo/index.json")["f"]["XAUUSD"]["tk"] == 5)
ok("a candle file that grew stays", len(get("data/ohlc/BTC/1h/2026-12.json")) == 12); ok("a market file that turned empty goes back, a worked-off queue stays empty", same("data/markets/X.json") and get("data/news.json") == {})
ok("a new file that is broken from its first day is not kept", not os.path.exists(os.path.join(R, "data/new.json"))); ok("a file removed on purpose stays removed, a core file comes back", not os.path.exists(os.path.join(R, "data/old.json")) and same("data/iran_daily.json"))
log = get("data/keep.json"); ok("what was put back is written down", len(log["log"]) == 9 and all(x["why"] for x in log["log"]), len(log["log"]))

L = tempfile.mkdtemp(); os.makedirs(L + "/data"); json.dump({"t": T0, "p": {"BTC": [1, 2, 3, 4, 5]}}, open(L + "/data/last.json", "w"))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw): super().__init__(*a, directory=L, **kw)
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=s.serve_forever, daemon=True).start(); U = "http://127.0.0.1:%d" % s.server_port
c, o = run("--publish"); ok("publish: a core file is missing and no good copy can be read: nothing is deployed", c == 1 and "last.json" in o)
c, o = run("--publish", U); ok("publish: the live site's copy takes its place", c == 0 and get("data/last.json")["p"]["BTC"][1] == 2, o.strip().splitlines()[-1])
put("assets/pro/a.js", "var a = (1; /* does not parse */"); c, o = run("--publish", U); ok("publish: a script that does not parse stops the deploy", c == 1 and "a.js" in o)
os.remove(os.path.join(R, "assets/pro/a.js")); c, o = run("--publish", U); ok("publish: a missing script stops the deploy", c == 1)
s.shutdown(); shutil.rmtree(R); shutil.rmtree(L); sys.exit(1 if bad else 0)
