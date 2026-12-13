"""Which Gemini key secrets are set, whether each is a real, distinct key, and whether Google accepts it.

Run by .github/workflows/keycheck.yml on demand. It prints names, 6-character fingerprints and HTTP
statuses only -- never a key. Listing models costs no quota. With --probe NAME it also sends one tiny
request on that one key, to see whether its day's quota is still open.
"""
import argparse
import hashlib
import os
import re
import sys

import requests

GKEY = re.compile(r"^(?:AIza[\w-]{30,}|AQ\.[\w.-]{20,})$")
BASE = "https://generativelanguage.googleapis.com/v1beta"


def fp(v):
    return hashlib.sha1(v.encode("utf-8")).hexdigest()[:6]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--probe", default="", help="one secret name to send one tiny request on")
    ap.add_argument("--model", default="gemini-3.1-flash-lite")
    a = ap.parse_args()
    seen = {}
    for name in sorted(n for n in os.environ if n.endswith("_KEY")):
        v = (os.environ.get(name) or "").strip()
        if not v:
            continue
        if not GKEY.match(v):
            print(f"{name:<20} set, but not shaped like a Gemini key (length {len(v)}); left out of the pool")
            continue
        f = fp(v)
        if f in seen:
            print(f"{name:<20} {f}  the SAME key as {seen[f]}; counted once")
            continue
        seen[f] = name
        try:
            r = requests.get(f"{BASE}/models", params={"pageSize": 1}, headers={"x-goog-api-key": v}, timeout=30)
            st = "accepted by Google" if r.ok else f"refused by Google (HTTP {r.status_code})"
        except Exception as e:  # noqa: BLE001
            st = f"could not reach Google ({type(e).__name__})"
        print(f"{name:<20} {f}  {st}")
    print(f"{len(seen)} distinct Gemini keys")
    if a.probe:
        v = (os.environ.get(a.probe) or "").strip()
        if not GKEY.match(v):
            print(f"probe: {a.probe} is not a usable key")
            return
        body = {"contents": [{"parts": [{"text": "Reply with the single word: ok"}]}],
                "generationConfig": {"maxOutputTokens": 8}}
        r = requests.post(f"{BASE}/models/{a.model}:generateContent", json=body,
                          headers={"x-goog-api-key": v}, timeout=60)
        msg = ""
        if not r.ok:
            try:
                err = r.json().get("error", {})
                msg = err.get("status", "")
                for d in err.get("details", []):
                    for vi in d.get("violations", []) or []:
                        msg += f" {vi.get('quotaId', '')}"
            except ValueError:
                pass
        print(f"probe: {a.probe} ({fp(v)}) on {a.model}: HTTP {r.status_code} {msg}".rstrip())


if __name__ == "__main__":
    sys.exit(main())
