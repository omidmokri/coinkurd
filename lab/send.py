# Author: Omid Dabbaghchi Mokri
"""Sends lab/text.txt once to @Coin_Kurd, as an answer to the report it corrects. No second try: a lost answer is looked at by hand."""
import json, os, sys, urllib.request
text = open("lab/text.txt", encoding="utf-8").read().strip()
seen = urllib.request.urlopen(urllib.request.Request("https://t.me/s/Coin_Kurd", headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode()
if "اصلاح یک عدد در گزارش عصرگاهی شنبه ۵ دی" in seen:
    sys.exit("already in the channel; nothing sent")
body = json.dumps({"chat_id": "@Coin_Kurd", "text": text, "reply_parameters": {"message_id": 52524, "allow_sending_without_reply": True},
                   "link_preview_options": {"is_disabled": True}}).encode()
req = urllib.request.Request("https://api.telegram.org/bot" + os.environ["REF_BOT_TOKEN"].strip() + "/sendMessage", body, {"Content-Type": "application/json"})
try:
    r = json.load(urllib.request.urlopen(req, timeout=40))
except urllib.error.HTTPError as e:
    sys.exit("refused: " + json.loads(e.read()).get("description", str(e.code)))
except Exception as e:
    sys.exit("no answer: " + type(e).__name__)
print("sent", r["ok"], r["result"]["message_id"], r["result"]["date"], "same text:", r["result"]["text"] == text)
