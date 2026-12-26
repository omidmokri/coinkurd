#!/usr/bin/env python3
"""/market/ strings: every key the code asks for exists in all four languages (ckb, fa, ar, en), none is empty,
and each translation keeps exactly the {placeholders} of the English string. Run: python3 tests/test_pro_i18n.py"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRO = os.path.join(ROOT, "assets", "pro")
LANGS = ("ckb", "fa", "ar", "en")


# the files that bring words of their own, in the order /market/ loads them; a stand-in for the page is enough for the tables
WORDS = ("i18n.js", "ind2s.js", "langs.js", "ind.js", "ind2.js", "script.js", "keys.js", "draw.js", "ours.js", "pubpine.js", "lworders.js", "lwgex.js", "levels-core.js", "levels.js")
WORDS += tuple(sorted(f for f in os.listdir(PRO) if re.match(r"w_[a-z0-9]+\.js$", f)))       # the words of the Tools menu, one file per tool (Omid Dabbaghchi Mokri)
PAGE = """
const any=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k==='length'?0:k==='then'?undefined:any(),apply:()=>any(),construct:()=>any(),set:()=>true});
const put=(k,v)=>Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
put('window',globalThis);put('document',new Proxy({},{get:(t,k)=>k==='addEventListener'?()=>{}:any()}));put('navigator',{});put('addEventListener',()=>{});
put('localStorage',{getItem:()=>null,setItem(){},removeItem(){}});put('location',{search:'',hash:'',pathname:'/market/',href:''});put('matchMedia',()=>({matches:false,addEventListener(){}}));
for(const f of process.argv.slice(1)){try{require(f)}catch(e){console.error(f+': '+e)}}
const own=Object.values(PRO.ind.DEF).filter(d=>!d.ui&&!d.tv);
process.stdout.write(JSON.stringify({S:PRO.STR,DEF:Object.keys(PRO.ind.DEF),P:[...new Set(own.flatMap(d=>Object.keys(d.p||{})))],
  U:[...new Set(Object.values(PRO.ind.DEF).filter(d=>d.ui).flatMap(d=>Object.keys(d.p||{})))]}),()=>process.exit(0));
"""


def strings():
    p = subprocess.run(["node", "-e", PAGE] + [os.path.join(PRO, f) for f in WORDS], capture_output=True, text=True, check=True, timeout=60)
    return json.loads(p.stdout)


def used_keys(defs, params):
    src = "".join(open(os.path.join(PRO, f), encoding="utf-8").read() for f in ("app.js", "panels.js", "replay.js", "draw.js", "backtest.js"))
    keys = set()
    keys |= {k for k in re.findall(r"\bT\('([A-Za-z][A-Za-z0-9_]*)'", src) if not k.endswith('_')}            # T('key' …
    for m in re.finditer(r"\bT\(([^()]*(?:\([^()]*\)[^()]*)*)\)", src):         # T(cond ? 'a' : 'b')
        arg = m.group(1)
        if re.match(r"\s*'[A-Za-z]+_'\s*\+", arg):                                # a family prefix: listed below
            continue
        arg = re.sub(r"[!=]==?\s*'[^']*'|\?\s*'[A-Z][a-z]+'\s*:\s*P\.", "", arg)            # a value that is compared, or a name passed on, is not a key
        for lit in re.findall(r"'([A-Za-z][A-Za-z0-9_]*)'", arg):
            if not lit.endswith("_"):
                keys.add(lit)
    keys |= set(re.findall(r"data-t=\"([A-Za-z]+)\"", src)) - {"tree"}                      # "tree" names a tab, not a word
    keys |= set(re.findall(r"\bcard\('([A-Za-z][A-Za-z0-9_]*)'", src))                  # report cards in backtest.js
    tools = set(re.findall(r"^\s+(\w+): \{ n: -?\d \}", open(os.path.join(PRO, "draw.js"), encoding="utf-8").read(), re.M))
    tools |= set(re.findall(r"(\w+): \{ n: -?\d \}", open(os.path.join(PRO, "draw.js"), encoding="utf-8").read()))
    fam = {
        "st_": "live poll snap err load rep", "u_": "s m h d w mo", "tfg_": "s m h d",
        "ty_": "candle hollow heikin bars line linemk step area baseline columns", "sync_": "sym tf cross time",
        "cat_": "all watch gold over pane ek fut usdt irt fx loc", "ly_": "posts sigs live news", "tpl_": "trend mom vola ichi scalp ek",
        "flag_": "r o y g b p", "c_": "cross up down gt lt pup pdn pmv", "ai_": "rsi ma macd bb xma st stoch vol", "imp_": "H M L X",
        "ac_": "rsi_up rsi_down rsi_gt rsi_lt ma_up ma_down macd_up macd_down bb_gt bb_lt xma_up xma_down st_up st_down stoch_up stoch_down vol_gt",
        "dc_": "cross up down out cup cdown", "exp_": "0 h d w m",
        "nc_": "news regulation security etf_institutional onchain technical", "na_": "off watch imp all",
        "sf_": "all up down vol os ob hi lo", "sc_": "s c p q r rsi tr", "tr_": "up down range",
        "ht_": "chart draw ind alert news rep bt scr lay data toman cur lang", "h_": "chart draw ind alert news rep bt scr lay data toman cur lang",
        "why_": "sl tp trail liq manual rev sig", "bt_": "bal size lev fee slip sl tp trail dir", "dir_": "both long short",
        "ot_": "market limit stop", "of_": "price sl tp", "rk_": "net pf sharpe win dd", "rg_": "from to step", "p_": "lo hi exit",
        "sg_": "macross smacross macd rsi bb st psar donch ek", "sgd_": "macross smacross macd rsi bb st psar donch ek",
    }
    for pre, rest in fam.items():
        keys |= {pre + x for x in rest.split()}
    keys |= {"in_" + d for d in defs} | {"ind_" + d for d in defs + ["posts", "sigs", "live", "news"]} | {"p_" + p for p in params}
    keys |= {"t_" + t for t in tools} | {"t_cursor"}
    keys |= {"watchlist", "alerts", "ecoCal", "objects"}
    return keys


# a word given twice with different texts: the later one wins everywhere, so a tool shows another tool's title (the portfolio did,
# until Dec 26, 2026). These few older ones say the same thing in newer words. Omid Dabbaghchi Mokri
TWICE_OK = {"odShown", "odDragHint", "m3_keys", "m3t_left", "m3t_howF", "m3t_howP", "m3w_lThread"}
TOK = re.compile(r"""S\.(\w+) = \{|Object\.assign\(S\.(\w+),|(?:^\s*|[{,]\s*|(?<=\{))"?([A-Za-z_]\w*)"?\s*:\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")""")


def once():
    seen, bad = {}, set()
    for f in (f for f in WORDS if f == "i18n.js" or f.startswith("w_")):
        lang = None
        for line in open(os.path.join(PRO, f), encoding="utf-8"):
            for m in TOK.finditer(line):                    # one line can hold the words of several languages
                if m.group(1) or m.group(2):
                    lang = m.group(1) or m.group(2)
                    continue
                k, v = m.group(3), m.group(4)[1:-1].replace("\\'", "'").replace('\\"', '"')
                if lang in LANGS and seen.setdefault((lang, k), v) != v and k not in TWICE_OK:
                    bad.add(f"{lang}.{k}")
    for k in sorted(bad):
        print(f"TWICE {k}: given twice with different words, the later one wins everywhere")
    return len(bad)


def own(S, ph):
    """a tool's own words file (w_*.js): every key in all four languages with the English placeholders"""
    bad = 0
    for f in (f for f in WORDS if f.startswith("w_")):
        src = open(os.path.join(PRO, f), encoding="utf-8").read()
        p = subprocess.run(["node", "-e", "global.window=globalThis;window.PRO={STR:{ckb:{},fa:{},ar:{},en:{}}};require(process.argv[1]);process.stdout.write(JSON.stringify(PRO.STR))", os.path.join(PRO, f)], capture_output=True, text=True, check=True)
        W = json.loads(p.stdout)
        if "Omid Dabbaghchi Mokri" not in src:
            print(f"AUTHOR {f}: no author line")
            bad += 1
        for k in sorted(set().union(*[set(W[lg]) for lg in LANGS])):
            for lg in LANGS:
                v = W[lg].get(k)
                if v is None or not str(v).strip() or ph(v) != ph(W["en"].get(k, "")):
                    print(f"WORDS {f} {lg}.{k}: {v!r}")
                    bad += 1
    return bad


def main():
    data = strings()
    S, fails = data["S"], 0
    keys = used_keys(data["DEF"], data["P"]) | {"kv_" + k for k in data.get("U", [])}
    ph = lambda s: sorted(re.findall(r"\{(\w+)\}", s))  # noqa: E731
    for k in sorted(keys):
        for lg in LANGS:
            v = S.get(lg, {}).get(k)
            if v is None or not str(v).strip():
                print(f"MISSING {lg}.{k}")
                fails += 1
            elif ph(v) != ph(S["en"].get(k, "")):
                print(f"PLACEHOLDERS {lg}.{k}: {ph(v)} vs en {ph(S['en'].get(k, ''))}")
                fails += 1
    for lg in LANGS:
        extra = set(S[lg]) - set(S["en"])
        for k in sorted(k for k in extra if not k.startswith("tv_")):      # tv_…: TradingView's own label is the English
            print(f"EXTRA {lg}.{k} (not in English: a typo?)")
            fails += 1
    fails += once() + own(S, ph)
    unused = set(S["en"]) - keys
    print(f"{len(keys)} keys used × {len(LANGS)} languages checked; {len(unused)} defined but not referenced statically: {sorted(unused)[:12]}")
    print("OK" if not fails else f"{fails} problems")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
