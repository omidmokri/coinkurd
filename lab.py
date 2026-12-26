# Omid Dabbaghchi Mokri: the added markets on 4 hours and the day, and the queue (nothing is sent)
import sys, os, time, requests
sys.path.insert(0, "scripts"); import bot_signals as B
os.makedirs("out", exist_ok=True); U = B.ENGINES[0]; f = lambda t: t and time.strftime("%m-%d %H:%M", time.gmtime(t)); now = time.time(); print(f(now))
D = type("D", (), {"d": {"new": [], "sent": {}, "on": {}}})()
S = B.Scan(D); more = [k for k in S.keys if k[1] in B.MORE and k[2] not in B.FAST]
old = []
for k in more:
    sc = B.scene(*k); a = sc and B.times(sc["x"])[-1]; want = B.start_of(now, k[2]) - (B.SEC[k[2]] if k[0] == B.MOKRI else 0)
    if not sc: old.append((*k, None)); continue
    if a < want: old.append((*k, f(a)))
    for x in B.events(*k, sc, now):
        if now - x["at"] < 86400: print("event of the last day:", k, x["kind"], x["dir"], f(x["at"]), x["price"])
print(len(more), "watched, fresh", len(more) - len(old), "| not fresh:", old)
d = requests.get(U + "state", headers=B.UA, timeout=20).json()["deep"]; print(d["look"], d["wait"], d["sig"], d["sigLate"], d["checked"], [(time.strftime("%H:%M", time.gmtime(x[0])), *x[1:3]) for x in d["last"]])
