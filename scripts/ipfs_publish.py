# Author: Omid Dabbaghchi Mokri
# entekhab.net — web3 backup, step 2: pin the day's CAR on Filebase and Pinata (free plans), point the
# IPNS name at it and record the result in data/ipfs.json.
#
# Usage: python -I scripts/ipfs_publish.py SITE.car ROOT_CID
# Secrets (repo Actions secrets, read from the environment; a missing pair just skips that service):
#   FILEBASE_KEY, FILEBASE_SECRET   Filebase access key pair (S3 API + IPNS names API)
#   PINATA_JWT                      Pinata API key (JWT) with file write and delete rights
# Free-plan limits (checked Dec 22, 2026 on filebase.com/docs/account/pricing and pinata.cloud):
#   Filebase 5 GB storage, 10 GB traffic a month, 1 bucket, 1 IPNS name; Pinata 1 GB storage.
#   So Filebase keeps the last 2 copies and Pinata only the newest (the copy is kept under 850 MB).
import base64
import datetime
import json
import os
import sys
import time
import urllib.error
import urllib.request

KEEP_FILEBASE = 2
PREFIX = "entekhab-web3-"
IPNS_LABEL = "entekhab"
UA = "entekhab-web3-backup"


def http(method, url, headers=None, body=None, timeout=120):
    h = {"User-Agent": UA}
    h.update(headers or {})
    req = urllib.request.Request(url, data=body, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


# ---------------------------------------------------------------- Filebase
def filebase(car, cid, stamp):
    import boto3
    from botocore.config import Config
    key, secret = os.environ.get("FILEBASE_KEY"), os.environ.get("FILEBASE_SECRET")
    if not key or not secret:
        print("::warning::Filebase keys are not set (FILEBASE_KEY, FILEBASE_SECRET); Filebase skipped.")
        return None
    s3 = boto3.client("s3", endpoint_url="https://s3.filebase.io", region_name="auto",
                      aws_access_key_id=key.strip(), aws_secret_access_key=secret.strip(),
                      config=Config(signature_version="s3v4", retries={"max_attempts": 5}))
    # The free plan has one bucket: use the one there is, or make it.
    buckets = [b["Name"] for b in s3.list_buckets().get("Buckets", [])]
    bucket = os.environ.get("FILEBASE_BUCKET") or (buckets[0] if buckets else "entekhab-net-web3")
    if bucket not in buckets:
        s3.create_bucket(Bucket=bucket)
        print("Filebase: made bucket", bucket)
    obj = PREFIX + stamp + ".car"
    # One plain PUT (up to 5 GB): Filebase unpacks the CAR and answers with its root CID in x-amz-meta-cid.
    with open(car, "rb") as f:
        r = s3.put_object(Bucket=bucket, Key=obj, Body=f, Metadata={"import": "car"},
                          ContentType="application/vnd.ipld.car")
    got = (r.get("ResponseMetadata", {}).get("HTTPHeaders") or {}).get("x-amz-meta-cid")
    for _ in range(30):
        if got:
            break
        time.sleep(10)
        got = s3.head_object(Bucket=bucket, Key=obj).get("Metadata", {}).get("cid")
    if got != cid:
        s3.delete_object(Bucket=bucket, Key=obj)  # never leave a copy we could not check
        sys.exit("Filebase pinned %s, expected %s" % (got, cid))
    print("Filebase: pinned", cid, "as", bucket + "/" + obj)

    old = sorted(o["Key"] for o in s3.list_objects_v2(Bucket=bucket, Prefix=PREFIX).get("Contents", []))
    for k in old[:-KEEP_FILEBASE]:
        s3.delete_object(Bucket=bucket, Key=k)
        print("Filebase: removed old copy", k)

    # IPNS name: a fixed address (k51…) that always opens the newest copy; DNSLink points at it once.
    tok = base64.b64encode(("%s:%s" % (key.strip(), secret.strip())).encode()).decode()
    hdr = {"Authorization": "Bearer " + tok, "Content-Type": "application/json"}
    st, _, b = http("PUT", "https://api.filebase.io/v1/names/" + IPNS_LABEL, hdr, json.dumps({"cid": cid}).encode())
    if st == 404:
        st, _, b = http("POST", "https://api.filebase.io/v1/names", hdr,
                        json.dumps({"label": IPNS_LABEL, "cid": cid}).encode())
    if st >= 300:
        print("::warning::Filebase IPNS name not updated (HTTP %s): %s" % (st, b[:300].decode("utf-8", "replace")))
        return {"bucket": bucket, "object": obj, "ipns": None}
    st, _, b = http("GET", "https://api.filebase.io/v1/names/" + IPNS_LABEL, hdr)
    info = json.loads(b or b"{}") if st < 300 else {}
    ipns = info.get("network_key")
    print("Filebase: IPNS name", IPNS_LABEL, "->", ipns, "->", info.get("cid"))
    return {"bucket": bucket, "object": obj, "ipns": ipns}


# ---------------------------------------------------------------- Pinata
def pinata(car, cid, stamp):
    jwt = os.environ.get("PINATA_JWT")
    if not jwt:
        print("::warning::Pinata key is not set (PINATA_JWT); Pinata skipped.")
        return None
    auth = {"Authorization": "Bearer " + jwt}
    # Pinata's free 1 GB holds one copy, so the old one goes first (Filebase still holds the last two meanwhile).
    st, _, b = http("GET", "https://api.pinata.cloud/v3/files/public?limit=100", auth)
    if st >= 300:
        sys.exit("Pinata key refused (HTTP %s): %s" % (st, b[:300].decode("utf-8", "replace")))
    for x in ((json.loads(b or b"{}").get("data") or {}).get("files") or []):
        if (x.get("name") or "").startswith(PREFIX) and x.get("cid") != cid:
            st, _, _ = http("DELETE", "https://api.pinata.cloud/v3/files/public/" + x["id"], auth)
            print("Pinata: removed old copy", x.get("name"), "HTTP", st)
    size = os.path.getsize(car)
    name = PREFIX + stamp + ".car"
    meta = {"filename": name, "name": name, "filetype": "application/vnd.ipld.car", "network": "public", "car": "true"}
    meta_h = ",".join("%s %s" % (k, base64.b64encode(v.encode()).decode()) for k, v in meta.items())
    # Resumable (tus) upload: Pinata wants it for anything over 100 MB; chunks of at most 50 MiB.
    st, h, b = http("POST", "https://uploads.pinata.cloud/v3/files", dict(auth, **{
        "Tus-Resumable": "1.0.0", "Upload-Length": str(size), "Upload-Metadata": meta_h, "Content-Length": "0"}))
    loc = h.get("Location") or h.get("location")
    if st not in (200, 201) or not loc:
        sys.exit("Pinata upload not started (HTTP %s): %s" % (st, b[:300].decode("utf-8", "replace")))
    if loc.startswith("/"):
        loc = "https://uploads.pinata.cloud" + loc
    chunk = 45 * 1024 * 1024  # Pinata: every chunk under 50 MB
    off, last, final_failed = 0, {}, False
    with open(car, "rb") as f:
        while off < size:
            data = f.read(chunk)
            is_last = off + len(data) >= size
            for attempt in range(5):
                try:
                    st, h, b = http("PATCH", loc, dict(auth, **{
                        "Tus-Resumable": "1.0.0", "Upload-Offset": str(off),
                        "Content-Type": "application/offset+octet-stream"}), data, timeout=900)
                except OSError as e:  # timeout or dropped connection
                    st, h, b = 0, {}, str(e).encode()
                if st in (200, 204):
                    break
                print("Pinata: chunk at %d answered HTTP %s (try %d): %s"
                      % (off, st, attempt + 1, b[:200].decode("utf-8", "replace")))
                if is_last and attempt > 0 and st == 404:
                    break  # the upload is already finished on Pinata's side; look it up below
                # ask the server where it stands before sending again
                hs, hh, _ = http("HEAD", loc, dict(auth, **{"Tus-Resumable": "1.0.0"}))
                srv = hh.get("Upload-Offset") or hh.get("upload-offset")
                if hs < 300 and srv and int(srv) >= off + len(data):
                    st, h = 204, hh
                    break
                time.sleep(10 * (attempt + 1))
            if st not in (200, 204):
                if is_last:
                    final_failed = True
                    break
                sys.exit("Pinata chunk at %d failed (HTTP %s): %s" % (off, st, b[:300].decode("utf-8", "replace")))
            off += len(data)
            last = h
    got = last.get("Upload-Cid") or last.get("upload-cid")
    # The last chunk makes Pinata unpack the whole CAR, which can outlast the request: look the file up by name.
    for _ in range(60):
        if got:
            break
        st, _, b = http("GET", "https://api.pinata.cloud/v3/files/public?name=" + name, auth)
        files = (json.loads(b or b"{}").get("data") or {}).get("files") or [] if st < 300 else []
        got = files[0].get("cid") if files else None
        if not got:
            time.sleep(15)
    if got != cid:
        sys.exit("Pinata pinned %s, expected %s" % (got, cid))
    print("Pinata: pinned", cid, "as", name)

    return {"name": name}


def check():
    """Say whether each key works, touching nothing (no upload, no delete). Keys are never printed."""
    ok = True
    key, secret = os.environ.get("FILEBASE_KEY", ""), os.environ.get("FILEBASE_SECRET", "")
    print("FILEBASE_KEY:", "set (%d chars)" % len(key) if key else "MISSING")
    print("FILEBASE_SECRET:", "set (%d chars)" % len(secret) if secret else "MISSING")
    print("PINATA_JWT:", "set (%d chars)" % len(os.environ.get("PINATA_JWT", "")) if os.environ.get("PINATA_JWT") else "MISSING")
    for name, v in (("FILEBASE_KEY", key), ("FILEBASE_SECRET", secret), ("PINATA_JWT", os.environ.get("PINATA_JWT", ""))):
        if v and v != v.strip():
            print("::warning::%s has a space or a line break at its start or end" % name)
    if key and secret:
        import boto3
        from botocore.config import Config
        s3ok = False
        for ep, region in (("https://s3.filebase.io", "auto"), ("https://s3.filebase.com", "us-east-1")):
            try:
                s3 = boto3.client("s3", endpoint_url=ep, region_name=region, config=Config(signature_version="s3v4"),
                                  aws_access_key_id=key.strip(), aws_secret_access_key=secret.strip())
                b = [x["Name"] for x in s3.list_buckets().get("Buckets", [])]
                print("Filebase S3 (%s): OK, buckets: %d" % (ep, len(b)))
                s3ok = True
            except Exception as e:
                print("Filebase S3 (%s) refused:" % ep, type(e).__name__, str(e)[:200])
        if not s3ok:
            ok = False
            print("::error::Filebase refused the key pair on both S3 endpoints")
        tok = base64.b64encode(("%s:%s" % (key.strip(), secret.strip())).encode()).decode()
        st, _, b = http("GET", "https://api.filebase.io/v1/names", {"Authorization": "Bearer " + tok})
        print("Filebase names API: HTTP", st)
        if st >= 300:
            ok = False
    else:
        ok = False
    jwt = os.environ.get("PINATA_JWT", "").strip()
    if jwt:
        st, _, b = http("GET", "https://api.pinata.cloud/v3/files/public?limit=1", {"Authorization": "Bearer " + jwt})
        print("Pinata: HTTP", st)
        if st >= 300:
            ok = False
    if not ok:
        sys.exit(1)


def main():
    if sys.argv[1:] == ["--check"]:
        return check()
    car, cid = sys.argv[1], sys.argv[2]
    if not (os.environ.get("FILEBASE_KEY") or os.environ.get("PINATA_JWT")):
        print("::warning::No pinning keys yet (FILEBASE_KEY + FILEBASE_SECRET, PINATA_JWT): the copy was built "
              "and checked but not pinned. The CAR still goes to GitHub Releases.")
        return
    now = datetime.datetime.now(datetime.timezone.utc)
    stamp = now.strftime("%Y%m%d-%H%M")
    fb = pn = None
    errors = []
    try:
        fb = filebase(car, cid, stamp)
    except SystemExit as e:
        errors.append(str(e))
    except Exception as e:  # keep going so the other service still gets its copy
        errors.append("Filebase: %s" % e)
    try:
        pn = pinata(car, cid, stamp)
    except SystemExit as e:
        errors.append(str(e))
    except Exception as e:
        errors.append("Pinata: %s" % e)

    pinned = [n for n, r in (("filebase", fb), ("pinata", pn)) if r]
    if pinned:
        prev = {}
        try:
            prev = json.load(open("data/ipfs.json", encoding="utf-8"))
        except (OSError, ValueError):
            pass
        ipns = (fb or {}).get("ipns") or prev.get("ipns")
        rec = {
            "about": "Daily web3 (IPFS) copy of entekhab.net. Author: Omid Dabbaghchi Mokri",
            "cid": cid,
            "ipns": ipns,
            "updated": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "built_at": os.environ.get("BUILT_AT", ""),
            "size_mb": int(os.path.getsize(car) / 1e6),
            "pinned_on": pinned,
            "open": ["https://%s.ipfs.dweb.link/" % cid, "https://%s.ipfs.inbrowser.link/" % cid]
                    + (["https://%s.ipns.dweb.link/" % ipns] if ipns else []),
            "previous": ([prev["cid"]] + prev.get("previous", []))[:3] if prev.get("cid") and prev.get("cid") != cid
                        else prev.get("previous", []),
        }
        os.makedirs("data", exist_ok=True)
        with open("data/ipfs.json", "w", encoding="utf-8") as f:
            json.dump(rec, f, ensure_ascii=False, indent=1)
        print(json.dumps(rec, indent=1))
        with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as o:
            o.write("pinned=true\n")
    for e in errors:
        print("::error::" + e)
    if errors or not pinned:
        sys.exit(1)


if __name__ == "__main__":
    main()
