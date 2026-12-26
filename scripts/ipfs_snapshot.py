# Author: Omid Dabbaghchi Mokri
# entekhab.net — web3 backup, step 1: take the site exactly as GitHub Pages last built it and trim it for IPFS.
#
# The site that goes on IPFS is the very artifact the Pages build uploaded (it has already passed
# scripts/leak_guard.py, which runs before every upload), so nothing private can reach IPFS.
# The free pinning plan is small, so build caches and very large files that the pages never load are left out
# (scripts/ipfs_exclude.txt). Every rule is read for the page itself and for its twin under /lite/, and a post
# whose page is not in the copy takes its picture with it: nothing is kept that no page can show.
#
# Usage: python -I scripts/ipfs_snapshot.py OUT_DIR
# Needs GITHUB_TOKEN (actions: read) and GITHUB_REPOSITORY in the environment.
import datetime
import fnmatch
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import urllib.request
import zipfile

API = "https://api.github.com"
HERE = os.path.dirname(os.path.abspath(__file__))
TEXT_EXT = (".html", ".js", ".mjs", ".css", ".json", ".webmanifest", ".xml", ".txt")


def gh(path):
    req = urllib.request.Request(API + path, headers={
        "Authorization": "Bearer " + os.environ["GITHUB_TOKEN"],
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "entekhab-web3-backup",
    })
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def latest_pages_artifact(repo):
    """Newest unexpired github-pages artifact built from main."""
    arts = gh("/repos/%s/actions/artifacts?name=github-pages&per_page=30" % repo)["artifacts"]
    arts = [a for a in arts if not a["expired"] and (a.get("workflow_run") or {}).get("head_branch") == "main"]
    if not arts:
        sys.exit("No unexpired github-pages artifact from main; nothing to back up.")
    arts.sort(key=lambda a: a["created_at"], reverse=True)
    return arts[0]


def load_excludes():
    pats = []
    with open(os.path.join(HERE, "ipfs_exclude.txt"), encoding="utf-8") as f:
        for line in f:
            line = line.split("#", 1)[0].strip()
            if line:
                pats.append(line)
    return pats


POST_RE = re.compile(r"(?:^|/)p/(\d+)/")
# a channel post's own picture, saved under its id (scripts/postimg.py)
POSTIMG_RE = re.compile(r"^data/postimg/(\d+)\.[A-Za-z0-9]+$")
# /lite/ is a twin of every built page (scripts/build_lite.py), so a rule written for the site applies to it too
LITE = "lite/"


def old_post_ids(t, days):
    """Ids of channel posts older than `days` (their pages, in every language, stay on GitHub Pages only)."""
    try:
        m = t.getmember("./data/posts.json")
    except KeyError:
        try:
            m = t.getmember("data/posts.json")
        except KeyError:
            return set()
    posts = json.load(t.extractfile(m))
    cut = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days)
    old = set()
    for p in posts:
        try:
            if datetime.datetime.fromisoformat(str(p["date"])) < cut:
                old.add(str(p["id"]))
        except (KeyError, ValueError, TypeError):
            pass
    return old


def excluded(rel, size, pats, max_mb, old_posts=()):
    if size > max_mb * 1024 * 1024:
        return "over %d MB" % max_mb
    # every rule is read twice: once for the page itself and once for its twin under /lite/
    names = [rel] + ([rel[len(LITE):]] if rel.startswith(LITE) else [])
    for p in pats:
        if p.startswith("!") and any(n.startswith(p[1:]) if p.endswith("/") else fnmatch.fnmatch(n, p[1:]) for n in names):
            return None  # kept on purpose
    if old_posts:
        m = POST_RE.search(rel)
        if m and m.group(1) in old_posts:
            return "posts older than the kept days"
        # the picture of a post whose page is not in the copy: nothing left to show it
        m = POSTIMG_RE.match(rel)
        if m and m.group(1) in old_posts:
            return "pictures of those posts"
    for p in pats:
        if p.startswith("!"):
            continue
        hit = p.endswith("/") and any(n.startswith(p) for n in names)
        hit = hit or (not p.endswith("/") and any(fnmatch.fnmatch(n, p) for n in names))
        if hit:
            return ("lite twin of " + p) if rel.startswith(LITE) else p
    return None


def du(root):
    tot = {}
    for dp, _, fs in os.walk(root):
        for f in fs:
            fp = os.path.join(dp, f)
            rel = os.path.relpath(fp, root)
            parts = rel.split(os.sep)
            key = parts[0] if parts[0] != "data" or len(parts) < 3 else "data/" + parts[1]
            tot[key] = tot.get(key, 0) + os.path.getsize(fp)
    return tot


def main():
    out = os.path.abspath(sys.argv[1])
    repo = os.environ["GITHUB_REPOSITORY"]
    max_mb = int(os.environ.get("IPFS_MAX_FILE_MB", "25"))
    art = latest_pages_artifact(repo)
    print("Pages artifact %s, built %s, run %s, %.0f MB zipped" % (
        art["id"], art["created_at"], art["workflow_run"]["id"], art["size_in_bytes"] / 1e6))

    work = os.path.abspath("ipfs-work")
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work)
    zpath = os.path.join(work, "pages.zip")
    # curl follows the redirect to the blob store and streams to disk (the zip is ~1 GB)
    subprocess.run(["curl", "-fsSL", "--retry", "4", "-o", zpath,
                    "-H", "Authorization: Bearer " + os.environ["GITHUB_TOKEN"],
                    API + "/repos/%s/actions/artifacts/%s/zip" % (repo, art["id"])], check=True)
    with zipfile.ZipFile(zpath) as z:
        z.extract("artifact.tar", work)
    os.remove(zpath)

    pats = load_excludes()
    shutil.rmtree(out, ignore_errors=True)
    os.makedirs(out)
    kept = dropped = 0
    drop_by = {}
    days = int(os.environ.get("IPFS_POST_DAYS", "14"))
    with tarfile.open(os.path.join(work, "artifact.tar")) as t:
        old = old_post_ids(t, days)
        print("Posts older than %d days left out: %d" % (days, len(old)))
        for m in t.getmembers():
            name = m.name[2:] if m.name.startswith("./") else m.name
            if not name or name == ".":
                continue
            if m.issym() or m.islnk() or name.startswith("/") or ".." in name.split("/"):
                continue  # nothing that could point outside the snapshot
            if m.isdir():
                continue  # folders come with their files, so a left-out folder leaves no empty listing behind
            if not m.isfile():
                continue
            why = excluded(name, m.size, pats, max_mb, old)
            if why:
                dropped += m.size
                drop_by[why] = drop_by.get(why, 0) + m.size
                continue
            m.name = name
            t.extract(m, out, set_attrs=False, filter="data")
            kept += m.size
    shutil.rmtree(work, ignore_errors=True)

    print("\nKept %.1f MB, left out %.1f MB" % (kept / 1e6, dropped / 1e6))
    for k, v in sorted(drop_by.items(), key=lambda kv: -kv[1]):
        print("  left out  %8.1f MB  %s" % (v / 1e6, k))
    print("\nLargest parts kept:")
    for k, v in sorted(du(out).items(), key=lambda kv: -kv[1])[:30]:
        print("  %8.1f MB  %s" % (v / 1e6, k))

    if os.environ.get("IPFS_REPORT"):
        sub, ext = {}, {}
        for dp, _, fs in os.walk(out):
            for f in fs:
                fp = os.path.join(dp, f)
                sz = os.path.getsize(fp)
                parts = os.path.relpath(fp, out).split(os.sep)
                k = "/".join(parts[:2]) if len(parts) > 2 else parts[0]
                sub[k] = sub.get(k, 0) + sz
                e = os.path.splitext(f)[1].lower()
                ext[e] = ext.get(e, 0) + sz
        print("\nLargest second-level parts:")
        for k, v in sorted(sub.items(), key=lambda kv: -kv[1])[:60]:
            print("  %8.1f MB  %s" % (v / 1e6, k))
        print("\nBy file type:")
        for k, v in sorted(ext.items(), key=lambda kv: -kv[1])[:20]:
            print("  %8.1f MB  %s" % (v / 1e6, k))

    # Warn when a page still asks for something that was left out (so the trim never breaks a page silently).
    # (the extra languages are left out on purpose, so their switcher links are not reported)
    dir_pats = [p for p in pats if p.endswith("/") and not p.startswith("!")
                and not re.fullmatch(r"[a-z]{2,3}/|i18n/", p)]
    hits = {}
    for dp, _, fs in os.walk(out):
        for f in fs:
            if not f.endswith(TEXT_EXT) or os.path.getsize(os.path.join(dp, f)) > 3_000_000:
                continue
            try:
                s = open(os.path.join(dp, f), encoding="utf-8", errors="ignore").read()
            except OSError:
                continue
            for p in dir_pats:
                if ("/" + p) in s:
                    hits.setdefault(p, []).append(os.path.relpath(os.path.join(dp, f), out))
    for p, files in hits.items():
        print("::warning::%d kept files mention left-out /%s, e.g. %s" % (len(files), p, ", ".join(files[:4])))

    # Filebase's free plan holds 5 GB and keeps the last two copies (scripts/ipfs_publish.py KEEP_FILEBASE), so a copy
    # has 2.5 GB; the limit stays well under it to catch runaway growth, not to fit a plan. Pinata is off (PINATA_ON):
    # if it is ever switched on, its free 1 GB needs a copy under about 950 MB.
    limit = int(os.environ.get("IPFS_MAX_SITE_MB", "1400"))
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as o:
        o.write("artifact_id=%s\nbuilt_at=%s\nsize_mb=%.0f\n" % (art["id"], art["created_at"], kept / 1e6))
    if kept > limit * 1_000_000:
        sys.exit("Snapshot is %.0f MB, over the %d MB a copy may take on Filebase's free 5 GB with two copies kept; "
                 "trim scripts/ipfs_exclude.txt." % (kept / 1e6, limit))


if __name__ == "__main__":
    main()
