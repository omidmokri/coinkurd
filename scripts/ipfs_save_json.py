# Author: Omid Dabbaghchi Mokri
# entekhab.net — web3 backup: write data/ipfs.json (the day's IPFS address) to main through the contents API,
# so the next Pages build serves it at /data/ipfs.json. Needs GH_TOKEN and GITHUB_REPOSITORY.
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request

API = "https://api.github.com/repos/%s/contents/data/ipfs.json" % os.environ["GITHUB_REPOSITORY"]
HDR = {"Authorization": "Bearer " + os.environ["GH_TOKEN"], "Accept": "application/vnd.github+json",
       "User-Agent": "entekhab-web3-backup"}


def call(method, url, body=None):
    req = urllib.request.Request(url, method=method, headers=HDR,
                                 data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, {}


rec = open("data/ipfs.json", "rb").read()
cid = json.loads(rec)["cid"]
for attempt in range(5):
    st, cur = call("GET", API + "?ref=main")
    body = {"message": "web3: IPFS copy " + cid, "branch": "main", "content": base64.b64encode(rec).decode()}
    if st == 200 and cur.get("sha"):
        body["sha"] = cur["sha"]
    st, _ = call("PUT", API, body)
    if st in (200, 201):
        print("saved data/ipfs.json on main")
        sys.exit(0)
    print("save answered HTTP %s, trying again" % st)
    time.sleep(10 * (attempt + 1))
sys.exit("could not save data/ipfs.json")
