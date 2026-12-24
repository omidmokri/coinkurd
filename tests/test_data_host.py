#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""scripts/data_host.py and P.storeFile in assets/pro/data.js: what leaves the upload, and that the page still finds it.
Run: python3 tests/test_data_host.py      (needs node)"""
import datetime
import hashlib
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import data_host as H  # noqa: E402

bad = 0


def ok(c, what, x=""):
    global bad
    print(("ok   " if c else "FAIL ") + what, "" if c else x)
    bad += not c


UTC = datetime.timezone.utc
now = datetime.datetime(2026, 12, 24, 5, tzinfo=UTC)
F = lambda p: H.far("data/" + p, now)  # noqa: E731
ok(not F("ohlc/BTC/1h/2026-12.json") and not F("ohlc/BTC/1h/2026-09.json") and F("ohlc/BTC/1h/2026-08.json"), "1h: the running month and three before it stay")
ok(not F("ohlc/BTC/4h/2025.json") and F("ohlc/BTC/4h/2024.json"), "4h: this year and last year stay")
ok(not F("ohlc/BTC/1d/2017.json") and not F("ohlc/BTC/1w/2017.json") and not F("fxo/XAUUSD/1d/2019.json"), "daily and weekly candles always stay")
ok(not F("ohlc/index.json") and not F("fxo/index.json") and not F("ohlc/../x/1h/2020-01.json"), "the index files stay, odd paths are never touched")
ok(F("fxo/XAUUSD/15m/2026-09-07.json") and not F("fxo/XAUUSD/15m/2026-09-21.json"), "15m: the last hundred days stay")
ok(H.far("data/ohlc/BTC/1h/2026-09.json", datetime.datetime(2027, 1, 1, tzinfo=UTC)), "the month moves on over a new year")

with tempfile.TemporaryDirectory() as tmp:
    root, keep = os.path.join(tmp, "r"), os.path.join(tmp, "k")
    files = {"data/ohlc/BTC/1h/2020-01.json": "[[1]]", "data/ohlc/BTC/1h/2020-02.json": "[[2]]", "data/ohlc/BTC/1h/2020-03.json": "[[3]]",
             "data/ohlc/BTC/1h/2026-12.json": "[[4]]", "data/ohlc/BTC/1d/2020.json": "[[5]]", "data/ohlc/index.json": "{}"}
    for p, s in files.items():
        os.makedirs(os.path.dirname(os.path.join(root, p)), exist_ok=True)
        open(os.path.join(root, p), "w").write(s)
    sha = lambda s: hashlib.sha256(s.encode()).hexdigest()[:16]  # noqa: E731
    there = {p: sha(s) for p, s in files.items()}
    there["data/ohlc/BTC/1h/2020-02.json"] = "other"
    del there["data/ohlc/BTC/1h/2020-03.json"]
    out, size, kept = H.plan(root, there, now)
    ok(out == ["data/ohlc/BTC/1h/2020-01.json"] and kept == 2, "only a file the second host has unchanged is left out", (out, kept))
    ok(H.plan(root, {}, now)[0] == [], "no manifest: nothing is left out")
    H.move(out, root, keep)
    ok(not os.path.exists(os.path.join(root, out[0])), "held")
    ok(H.restore(root, keep) == 1 and all(open(os.path.join(root, p)).read() == s for p, s in files.items()), "restored exactly")
    mf = os.path.join(tmp, "m.json")
    json.dump({"t": "2026-12-24T01:00:00Z", "f": there}, open(mf, "w"))
    ok(len(H.manifest(mf, now)) == len(there), "a fresh manifest is read")
    ok(H.manifest(mf, now + datetime.timedelta(days=5)) == {}, "a manifest that stopped five days ago is not trusted")
    open(mf, "w").write("<html>")
    ok(H.manifest(mf, now) == {}, "a page in place of the manifest is not trusted")

# the pictures: old full-size JPEGs move, their WebP copies stay, and the built pages name the moved ones on the second host
with tempfile.TemporaryDirectory() as tmp:
    root = os.path.join(tmp, "r")
    old, new, bare = "20261101120000-1.jpg", "20261220120000-2.jpg", "20261102120000-3.jpg"
    pg = ('<meta property="og:image" content="https://entekhab.net/data/deepimg/%s"><picture><source srcset="/data/deepimg/%s.webp">'
          '<img src="/data/deepimg/%s"></picture><img src="/data/deepimg/%s"><a href="https://raw.githubusercontent.com/o/c/main/data/deepimg/%s">')
    files = {"data/deepimg/" + old: "J1", "data/deepimg/" + old[:-4] + ".webp": "W", "data/deepimg/" + old[:-4] + "-540.webp": "w",
             "data/deepimg/" + new: "J2", "data/deepimg/" + new[:-4] + ".webp": "W", "data/deepimg/" + new[:-4] + "-540.webp": "w",
             "data/deepimg/" + bare: "J3", "p/1/index.html": pg % (old, old[:-4], old, new, old), "p/2/index.html": "<p>x</p>",
             "rss.xml": "<url>https://entekhab.net/data/deepimg/%s</url>" % old, "offline/mesh/a.html": "/data/deepimg/" + old, "data/posts.json": '"/data/deepimg/%s"' % old}
    for p, s in files.items():
        os.makedirs(os.path.dirname(os.path.join(root, p)), exist_ok=True)
        open(os.path.join(root, p), "w").write(s)
    there = {p: sha(s) for p, s in files.items()}
    pics, size = H.pictures(root, there, now)
    ok(pics == ["data/deepimg/" + old], "only an old JPEG with both WebP copies moves", pics)
    ok(H.pictures(root, {}, now)[0] == [], "no manifest: no picture moves")
    n, rd = H.readdress(root, pics), lambda p: open(os.path.join(root, p)).read()
    D = H.HOST + "/data/deepimg/"
    ok(n == 2 and rd("p/1/index.html") == ('<meta property="og:image" content="' + D + old + '"><picture><source srcset="/data/deepimg/' + old[:-4] + '.webp"><img src="' + D + old +
       '"></picture><img src="/data/deepimg/' + new + '"><a href="https://raw.githubusercontent.com/o/c/main/data/deepimg/' + old + '">') and rd("rss.xml") == "<url>" + D + old + "</url>",
       "previews and fallbacks name the second host; WebP, recent pictures and other sites' links do not change", (n, rd("p/1/index.html"), rd("rss.xml")))
    ok(all(rd(p) == files[p] for p in ("offline/mesh/a.html", "data/posts.json", "p/2/index.html")), "the signed offline copy and the data files are not touched")
    ok(H.readdress(root, pics) == 0, "a second pass changes nothing")

# the page's own rule, run from the real file, against the same paths and days
JS = r"""
const fs=require('fs'),src=fs.readFileSync(process.argv[2],'utf8');
const a=src.indexOf("  var DHOST = 'https://data.entekhab.net'"),b=src.indexOf('  P.storeFile = storeFile;');
if(a<0||b<a) throw new Error('storeFile not found');
const RealDate=Date;let NOW=0;
class D2 extends RealDate{constructor(...x){x.length?super(...x):super(NOW)} static now(){return NOW}}
const make=(getJSON)=>new Function('getJSON','Date',src.slice(a,b)+';return {far:far,storeFile:storeFile};')(getJSON,D2);
const {days,paths}=JSON.parse(fs.readFileSync(0,'utf8'));
const out=days.map(d=>{NOW=d*1000;const m=make();return paths.map(p=>m.far('/'+p))});
(async()=>{
  const R={},E=s=>Object.assign(new Error('x'),s?{status:s}:{});NOW=days[0]*1000;
  const run=async(up,path,n)=>{const log=[],m=make(u=>{log.push(u);const h=u.startsWith('https://data.')?'far':'here';return up[h]===200?Promise.resolve(h):Promise.reject(E(up[h]))});
    let r;for(let i=0;i<(n||1);i++){try{r=await m.storeFile(path,'?v=1',9)}catch(e){r='err'+(e.status||'')}}return {r,log}};
  const OLD='/data/ohlc/BTC/1h/2020-01.json',NEW='/data/ohlc/BTC/1h/2026-12.json';
  R.old=await run({far:200,here:404},OLD);R.oldDown=await run({far:0,here:200},OLD,2);R.old404=await run({far:404,here:200},OLD);
  R.new=await run({far:200,here:200},NEW);R.new404=await run({far:200,here:404},NEW);R.newDown=await run({far:200,here:0},NEW);R.none=await run({far:404,here:404},OLD);
  console.log(JSON.stringify({out,R}));
})();
"""
paths = [f"data/{b}/{s}/{tf}/{k}.json" for b, s in (("ohlc", "BTC"), ("ohlc", "AAPL_PERP"), ("fxo", "XAUUSD")) for tf, ks in (
    ("1h", [f"{y}-{m:02d}" for y in (2019, 2025, 2026, 2027) for m in range(1, 13)]), ("4h", ["2017", "2024", "2025", "2026", "2027"]),
    ("1d", ["2017", "2026"]), ("1w", ["2017"]), ("15m", ["2025-01-06", "2026-08-31", "2026-09-14", "2026-09-21", "2026-12-21"])) for k in ks]
paths += ["data/ohlc/index.json", "data/fxo/index.json"]
days = [now, datetime.datetime(2026, 12, 31, 23, 59, tzinfo=UTC), datetime.datetime(2027, 1, 1, tzinfo=UTC), datetime.datetime(2027, 3, 31, 12, tzinfo=UTC)]
with tempfile.TemporaryDirectory() as tmp:
    js = os.path.join(tmp, "t.js")
    open(js, "w").write(JS)
    r = subprocess.run(["node", js, os.path.join(ROOT, "assets/pro/data.js")], input=json.dumps({"days": [d.timestamp() for d in days], "paths": paths}), capture_output=True, text=True)
if r.returncode:
    sys.exit(r.stderr)
j = json.loads(r.stdout)
diff = [(str(d), p) for d, row in zip(days, j["out"]) for p, v in zip(paths, row) if v != H.far(p, d)]
ok(not diff, f"the page and the build agree on {len(paths)} paths on {len(days)} days", diff[:5])
R = j["R"]
OLD, NEW = "/data/ohlc/BTC/1h/2020-01.json", "/data/ohlc/BTC/1h/2026-12.json"
ok(R["old"] == {"r": "far", "log": [H.HOST + OLD]}, "an old file is read from the second host", R["old"])
ok(R["oldDown"]["r"] == "here" and R["oldDown"]["log"] == [H.HOST + OLD, OLD + "?v=1", OLD + "?v=1"], "second host silent: read here, and it is not waited on again", R["oldDown"])
ok(R["old404"]["r"] == "here", "not on the second host: read here")
ok(R["new"] == {"r": "here", "log": [NEW + "?v=1"]}, "a recent file is read here, with its version", R["new"])
ok(R["new404"]["r"] == "far", "a recent file missing here is read from the second host")
ok(R["newDown"]["r"] == "err" and len(R["newDown"]["log"]) == 1, "this site not answering: the error comes back at once", R["newDown"])
ok(R["none"]["r"] == "err404", "on neither: a plain 404", R["none"])

chrome = open(os.path.join(ROOT, "scripts", "chrome.py"), encoding="utf-8").read()
ok(H.HOST in chrome and H.HOST in open(os.path.join(ROOT, "market", "index.html"), encoding="utf-8").read() and H.HOST in open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read(),
   "the pages' policy and the offline worker know the second host")
print("FAILED" if bad else "all good")
sys.exit(bool(bad))
