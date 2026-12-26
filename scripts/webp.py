#!/usr/bin/env python3
"""Makes the WebP copies the site serves.

Nothing is deleted: every original stays where it is, so an old browser that cannot read WebP
still gets its JPEG or PNG. The site asks for the WebP only when the browser says it can decode it.

Three sets:
  data/deepimg/*.jpg and data/analysis/*.jpg (the pictures of /onchain/)
                       -> name.webp (full size) and name-540.webp (half width, for phones)
  assets/ic3d/*.png    -> name.webp (the category icons)
  assets/coin-*.png    -> name.webp at 512 px (the textures of the 3D coin)

Run from the repository root, before build_pages.py (a page names a copy only when it is there):  python3 -I scripts/webp.py
It only rebuilds a file whose source is newer. A fresh checkout gives every file the same age, though, so on the
build server that saves nothing. With WEBP_CACHE=<folder> each copy is also kept there under the SHA-256 of its
source, and a picture that has not changed is copied back instead of being compressed again (update.yml keeps that
folder between runs). Without WEBP_CACHE nothing is different.
"""
import glob
import hashlib
import os
import shutil
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


CACHE = os.environ.get("WEBP_CACHE", "")
USED = set()


def cached(src, *jobs):
    """jobs: (dst, tag); the tag names the size and quality. Copies every dst back from the cache, or says False."""
    if not CACHE:
        return False
    with open(src, "rb") as fh:
        h = hashlib.sha256(fh.read()).hexdigest()
    names = [f"{h}-{tag}.webp" for _, tag in jobs]
    USED.update(names)
    paths = [os.path.join(CACHE, n) for n in names]
    if not all(os.path.isfile(p) and os.path.getsize(p) for p in paths):
        return False
    for (dst, _), p in zip(jobs, paths):
        shutil.copyfile(p, dst)
    return True


def keep(src, *jobs):
    """puts the copies just made into the cache"""
    if not CACHE:
        return
    os.makedirs(CACHE, exist_ok=True)
    with open(src, "rb") as fh:
        h = hashlib.sha256(fh.read()).hexdigest()
    for dst, tag in jobs:
        shutil.copyfile(dst, os.path.join(CACHE, f"{h}-{tag}.webp"))


def prune():
    """drops the copies of pictures that are gone, so the cache never grows past what the site holds"""
    if CACHE and os.path.isdir(CACHE) and USED:
        for n in os.listdir(CACHE):
            if n.endswith(".webp") and n not in USED:
                os.remove(os.path.join(CACHE, n))


def fresh(src, dst):
    return os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src)


def save(im, dst, **kw):
    tmp = dst + ".tmp"
    im.save(tmp, "WEBP", method=6, **kw)
    os.replace(tmp, dst)
    return os.path.getsize(dst)


def main():
    os.chdir(ROOT)
    made = skipped = back = 0
    before = after = 0

    # ---- the analysis pictures: the heaviest thing the site serves
    for f in sorted(glob.glob("data/deepimg/*.jpg")) + sorted(glob.glob("data/analysis/*.jpg")):
        base = f[:-4]
        full, half = base + ".webp", base + "-540.webp"
        if fresh(f, full) and fresh(f, half):
            skipped += 1
            continue
        jobs = ((full, "full-q78"), (half, "half-q78"))
        if cached(f, *jobs):
            back += 1
            continue
        im = Image.open(f).convert("RGB")
        before += os.path.getsize(f)
        after += save(im, full, quality=78)
        after += save(im.resize((im.width // 2, im.height // 2), Image.LANCZOS), half, quality=78)
        keep(f, *jobs)
        made += 1

    # ---- the category icons: small, with transparency
    for f in sorted(glob.glob("assets/ic3d/*.png")):
        dst = f[:-4] + ".webp"
        if fresh(f, dst):
            skipped += 1
            continue
        if cached(f, (dst, "icon-q85")):
            back += 1
            continue
        before += os.path.getsize(f)
        after += save(Image.open(f).convert("RGBA"), dst, quality=85)
        keep(f, (dst, "icon-q85"))
        made += 1

    # ---- the coin's textures: a 512 px texture is as much as a coin this size can show
    for f in sorted(glob.glob("assets/coin-*.png")):
        dst = f[:-4] + ".webp"
        if fresh(f, dst):
            skipped += 1
            continue
        # a bump map carries no colour, so it takes a lower quality without showing it
        q = 80 if "bump" in f else 88
        if cached(f, (dst, f"coin-q{q}")):
            back += 1
            continue
        im = Image.open(f)
        im = im.convert("RGBA") if im.mode in ("RGBA", "P") else im.convert("RGB")
        before += os.path.getsize(f)
        after += save(im.resize((512, 512), Image.LANCZOS), dst, quality=q)
        keep(f, (dst, f"coin-q{q}"))
        made += 1

    prune()
    if before:
        print(f"webp: {made} sources converted, {back} from the cache, {skipped} already current · "
              f"{before/1024/1024:.1f} MB -> {after/1024/1024:.1f} MB "
              f"({100 - 100*after/before:.0f}% smaller)")
    else:
        print(f"webp: nothing to do, {back} from the cache, {skipped} already current")
    return 0


if __name__ == "__main__":
    sys.exit(main())
