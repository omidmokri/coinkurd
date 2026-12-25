# Omid Dabbaghchi Mokri: what the engine says of HYPE's week (nothing is sent)
import sys, os, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True)
for s, tf in (("HYPE", "1w"), ("HYPE", "1d"), ("ZEC", "1w")):
    for i in (B.EAGLE, B.MOKRI):
        r = requests.get(B.ENGINES[0] + "scene/" + i, params={"s": s, "tf": tf}, timeout=25, headers=dict(B.UA, origin=B.SITE))
        try: d = r.json(); print(s, tf, i, r.status_code, list(d)[:12], len(d.get("x") or []), str(d)[:160] if "x" not in d else B.times(d["x"])[0])
        except Exception as e: print(s, tf, i, r.status_code, r.text[:200])
