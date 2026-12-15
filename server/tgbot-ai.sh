#!/usr/bin/env bash
# Coin_Kurd bot on this server: can it write its news summaries (Gemini)? If not, add a key and restart it.
# The news summaries feed the group topics, the site's news and the 20 daily posts of the private channel Coin_Kurd_VIP;
# without a working Gemini key none of them is made. Nothing here prints a key: only yes/no and short log lines.
set -uo pipefail
SEC=/etc/entekhab/tgbot.json
DIR=/opt/entekhab/tgbot
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
[ -f "$SEC" ] || die "$SEC is missing: the Telegram bot was not set up on this server"
TMP=$(mktemp -d); chmod 700 "$TMP"; trap 'rm -rf "$TMP"' EXIT
echo "=== Coin_Kurd bot: news summaries — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
docker inspect -f '[..] bot: {{.State.Status}} since {{.State.StartedAt}}' entekhab-tgbot 2>/dev/null || say "bot container not found"

logs() {   # $1 = how far back
  docker logs --since "$1" entekhab-tgbot 2>&1 \
    | grep -E "feed |ai failed|summar|draft|no gemini|quota|exhausted|RESOURCE|PERMISSION|location" | tail -8 | cut -c1-170
}
say "the bot's last news lines (3 days):"
logs 72h

MODEL=$(curl -fsS --max-time 30 https://raw.githubusercontent.com/omidmokri/coinkurd/main/data/ai_model.json 2>/dev/null \
        | python3 -c 'import json,sys; print(json.load(sys.stdin).get("model") or "")' 2>/dev/null || true)
MODEL=${MODEL:-gemini-flash-latest}

test_key() {   # $1 = key -> OK | QUOTA | Google's reason; the key goes in a file, never on a command line
  printf 'header = "x-goog-api-key: %s"\n' "$1" > "$TMP/k"
  local code
  code=$(curl -sS --max-time 60 -o "$TMP/r" -w '%{http_code}' -K "$TMP/k" -H 'Content-Type: application/json' \
         -d '{"contents":[{"parts":[{"text":"Say OK"}]}]}' \
         "https://generativelanguage.googleapis.com/v1beta/models/$MODEL:generateContent" 2>/dev/null || echo 000)
  rm -f "$TMP/k"
  case "$code" in
    200) echo OK ;;
    429) echo QUOTA ;;
    *)   python3 - "$TMP/r" "$code" <<'PY' 2>/dev/null || echo "HTTP $code"
import json, sys
try:
    e = json.load(open(sys.argv[1])).get("error", {})
    print("HTTP %s %s: %s" % (sys.argv[2], e.get("status", ""), (e.get("message") or "")[:150]))
except Exception:
    print("HTTP " + sys.argv[2])
PY
    ;;
  esac
}

KEY=$(python3 -c '
import json, sys
d = json.load(open(sys.argv[1]))
print(d.get("COIN_KURD_API_KEY") or d.get("GEMINI_API_KEY") or "")' "$SEC")
if [ -n "$KEY" ]; then
  R=$(test_key "$KEY")
  case "$R" in
    OK)    ok "a Gemini key is saved and it works ($MODEL)"; unset KEY
           echo "Nothing to change here. Send the lines above to Claude."; exit 0 ;;
    QUOTA) ok "a Gemini key is saved; it works, but today's free quota is used up"; unset KEY
           echo "Nothing to change here. Send the lines above to Claude."; exit 0 ;;
    *)     say "a Gemini key is saved, but Google refuses it: $R" ;;
  esac
else
  say "no Gemini key is saved for the bot: this is why no summaries are made"
fi
unset KEY

say "paste a Gemini key (aistudio.google.com > Get API key, in the Ali account). Nothing shows while you paste; then press Enter"
read -rs -p "Gemini key: " NEW </dev/tty; echo
NEW=$(printf '%s' "$NEW" | tr -d '[:space:]')
[[ "$NEW" =~ ^(AIza[0-9A-Za-z_-]{30,40}|AQ\.[0-9A-Za-z_.-]{20,200})$ ]] || die "that is not a Gemini key; nothing was changed"
R=$(test_key "$NEW")
case "$R" in
  OK)       ok "Google accepts this key" ;;
  QUOTA)    ok "Google accepts this key (its free quota for today is used up; it refills tomorrow)" ;;
  *)        unset NEW; die "Google refuses this key from this server: $R. Nothing was changed" ;;
esac
NEW="$NEW" python3 - "$SEC" <<'PY' || die "could not save the key"
import json, os, sys
p = sys.argv[1]
d = json.load(open(p))
d["COIN_KURD_API_KEY"] = os.environ["NEW"]
tmp = p + ".new"
fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w") as f:
    json.dump(d, f, ensure_ascii=False)
st = os.stat(p)
os.chown(tmp, st.st_uid, st.st_gid)
os.chmod(tmp, 0o640)
os.replace(tmp, p)
PY
unset NEW
ok "key saved for the bot (same file, same permissions)"
say "restarting the bot so it reads the key (it saves its users first; about 2 minutes)"
cd "$DIR" && docker compose restart tgbot >/dev/null 2>&1 || die "restart failed: run  entekhab-tgbot restart"
ok "bot restarted"
say "waiting 4 minutes for its first news summaries…"
sleep 240
logs 5m
echo "Done. Send these lines to Claude."
