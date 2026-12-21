#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Author: Omid Dabbaghchi Mokri
"""
Entekhab Chat: the list of public relays the location channels use (data/chat/relays.json).

Reads a CSV of "host,latitude,longitude" rows (a header row is allowed), keeps only rows that are a plain public
host name with sane coordinates, and writes the JSON the page reads: {"geo": [[host, lat, lon], ...], "dm": [...]}.
A list that is too short, or a row that is not a host, never replaces the good list already there.

Run: python3 scripts/chat_relays.py <file.csv> [--drop WORD]      (also run by the scheduled relay update)
Test: python3 scripts/chat_relays.py --check
"""
import csv
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "chat", "relays.json")
HOST = re.compile(r"^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")
# private messages go to these well-known free relays (and are read from them)
DM = ["relay.damus.io", "nos.lol", "relay.primal.net", "offchain.pub"]
MIN, MAX = 20, 3000


def parse(text, drop=()):
    rows, seen = [], set()
    for r in csv.reader(text.splitlines()):
        if len(r) != 3:
            continue
        host = r[0].strip().lower()
        if host.startswith("wss://"):
            host = host[6:]
        host = host.rstrip("/")
        port = ""
        if ":" in host:
            host, port = host.rsplit(":", 1)
            if not port.isdigit() or not 0 < int(port) < 65536:
                continue
            port = "" if port == "443" else ":" + port
        if not HOST.match(host) or host.endswith((".local", ".internal", ".lan", ".onion")):
            continue
        try:
            lat, lon = float(r[1]), float(r[2])
        except ValueError:
            continue
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            continue
        if host + port in seen or any(w in host for w in drop):
            continue
        seen.add(host + port)
        rows.append([host + port, round(lat, 4), round(lon, 4)])
    return rows


def write(rows):
    if not MIN <= len(rows) <= MAX:
        raise SystemExit(f"chat_relays: {len(rows)} relays, refused (expected {MIN}-{MAX})")
    rows.sort()
    doc = json.dumps({"geo": rows, "dm": DM}, separators=(",", ":"))
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
    if doc != old:
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        with open(OUT, "w", encoding="utf-8") as f:
            f.write(doc)
        print(f"chat_relays: {len(rows)} relays written")
    else:
        print("chat_relays: unchanged")


def check():
    t = "Relay URL,Latitude,Longitude\nrelay.a.com,1,2\nwss://B.org/,3,4\nbad host,1,1\nlocalhost,1,1\nx.local,1,1\nc.net,91,0\nrelay.a.com,5,5\nd.io:443,1,1\ne.io:8443,1,1\nf.io:99999,1,1\n"
    got = parse(t)
    assert got == [["relay.a.com", 1.0, 2.0], ["b.org", 3.0, 4.0], ["d.io", 1.0, 1.0], ["e.io:8443", 1.0, 1.0]], got
    print("chat_relays: check ok")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--check":
        check()
    elif len(sys.argv) > 1:
        # --drop WORD (repeatable): leave out hosts whose name contains WORD
        a, drop = sys.argv[1:], []
        while "--drop" in a:
            i = a.index("--drop")
            drop.append(a[i + 1].lower())
            del a[i:i + 2]
        write(parse(open(a[0], encoding="utf-8").read(), drop))
    else:
        print(__doc__)
