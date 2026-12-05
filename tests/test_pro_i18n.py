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


def strings():
    code = ("global.window=globalThis;require(process.argv[1]);require(process.argv[2]);require(process.argv[3]);require(process.argv[4]);require(process.argv[5]);"
            "process.stdout.write(JSON.stringify({S:PRO.STR,DEF:Object.keys(PRO.ind.DEF),P:[...new Set(Object.values(PRO.ind.DEF).filter(d=>!d.ui).flatMap(d=>Object.keys(d.p)))],U:[...new Set(Object.values(PRO.ind.DEF).filter(d=>d.ui).flatMap(d=>Object.keys(d.p)))]}))")
    js = "global.document={addEventListener(){}};global.navigator={};"
    p = subprocess.run(["node", "-e", js + code, os.path.join(PRO, "i18n.js"), os.path.join(PRO, "ind.js"), os.path.join(PRO, "draw.js"),
                        os.path.join(PRO, "ind2s.js"), os.path.join(PRO, "ind2.js")],
                       capture_output=True, text=True, check=True)
    return json.loads(p.stdout)


def used_keys(defs, params):
    src = "".join(open(os.path.join(PRO, f), encoding="utf-8").read() for f in ("app.js", "panels.js", "replay.js", "draw.js", "backtest.js"))
    keys = set()
    keys |= {k for k in re.findall(r"\bT\('([A-Za-z][A-Za-z0-9_]*)'", src) if not k.endswith('_')}            # T('key' …
    for m in re.finditer(r"\bT\(([^()]*(?:\([^()]*\)[^()]*)*)\)", src):         # T(cond ? 'a' : 'b')
        arg = m.group(1)
        if re.match(r"\s*'[A-Za-z]+_'\s*\+", arg):                                # a family prefix: listed below
            continue
        for lit in re.findall(r"'([A-Za-z][A-Za-z0-9_]*)'", arg):
            if not lit.endswith("_"):
                keys.add(lit)
    keys |= set(re.findall(r"data-t=\"([A-Za-z]+)\"", src))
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
        for k in sorted(extra):
            print(f"EXTRA {lg}.{k} (not in English: a typo?)")
            fails += 1
    unused = set(S["en"]) - keys
    print(f"{len(keys)} keys used × {len(LANGS)} languages checked; {len(unused)} defined but not referenced statically: {sorted(unused)[:12]}")
    print("OK" if not fails else f"{fails} problems")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
