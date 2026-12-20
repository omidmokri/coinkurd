"""Author: Omid Dabbaghchi Mokri. Sends @bitcoin video posts to @Coin_Kurd now (clip-now.yml), the same way the
channel-ai job does it: Persian caption, then the video (preview file, or the post's X source). CLIP_ID may be a
comma list (oldest first), with CLIP_GAP seconds between posts so the channel is not flooded."""
import logging
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
import refbot as R  # noqa: E402
import bot_clips as CL  # noqa: E402

src = os.environ.get("CLIP_SRC", "bitcoin")
ids = sorted(int(x) for x in os.environ["CLIP_ID"].replace(" ", "").split(",") if x)
gap = int(os.environ.get("CLIP_GAP", "0") or 0)

# the web preview shows ~20 posts a page; older pages come with ?before=<id>
posts, before = {}, None
for _ in range(15):
    url = f"https://t.me/s/{src}" + (f"?before={before}" if before else "")
    posts.update({p["id"]: p for p in CL.read(src, before)})
    if all(i in posts for i in ids):
        break
    page_ids = [int(x) for x in re.findall(rf'data-post="{src}/(\d+)"', CL.requests.get(url, headers=CL.UA, timeout=30).text)]
    if not page_ids or min(page_ids) <= min(ids):
        break
    before = min(page_ids)

failed = []
for n, pid in enumerate(ids):
    p = posts.get(pid)
    if not p:
        print(f"post {src}/{pid}: not a video post in the preview")
        failed.append(pid)
        continue
    print("post:", pid, p["iso"], "preview file:", bool(p["video"]), "source:", p["source"])
    out = CL.post_one(p, src, R.group_send, R.CHANNEL)
    print("RESULT:", pid, out)
    if out != "posted":
        failed.append(pid)
    elif gap and n < len(ids) - 1:
        time.sleep(gap)
print("FAILED:", failed)
sys.exit(1 if failed else 0)
