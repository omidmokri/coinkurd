"""Author: Omid Dabbaghchi Mokri. Sends one @bitcoin video post to @Coin_Kurd now (clip-now.yml), the same way the
channel-ai job does it: Persian caption, then the video copied from the source post, or uploaded when copying fails."""
import logging
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
import refbot as R  # noqa: E402

src, pid = os.environ.get("CLIP_SRC", "bitcoin"), int(os.environ["CLIP_ID"])
posts = {p["id"]: p for p in R.CL.read(src)}
p = posts.get(pid)
if not p:
    print(f"post {src}/{pid} is not among the channel's latest video posts: {sorted(posts)}")
    sys.exit(1)
print("post:", pid, p["iso"], "preview file:" , bool(p["video"]), "source:", p["source"])
out = R.CL.post_one(p, src, R.group_send, R.CHANNEL)
print("RESULT:", out)
sys.exit(0 if out == "posted" else 1)
