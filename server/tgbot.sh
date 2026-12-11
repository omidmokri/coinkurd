#!/usr/bin/env bash
# Entekhab setup stage 3: the Coin_Kurd Telegram bot (@Kurd_kurdistan_bot) moves from GitHub to this server.
# You type three things here; nothing you type is shown or saved anywhere but /etc/entekhab/tgbot.json (root only
# and the bot's own account). The bot keeps its users and settings: it reads the same saved state from GitHub.
# Order: check what you typed, build the bot, switch the GitHub copy off, start the bot here.
# If anything fails after the GitHub copy is off, it is switched back on, so the bot is never left off the air.
set -Eeuo pipefail
COMMIT="d0c57efd2d3ebb676bb1549c55664d3fa54edff1"
REPO=omidmokri/coinkurd
DIR=/opt/entekhab/tgbot
SEC=/etc/entekhab/tgbot.json
BUID=10901
API=https://api.github.com/repos/$REPO
LOG=/var/log/entekhab-tgbot-setup.log
exec > >(tee -a "$LOG") 2>&1
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
GH_OFF=0
die() {
  echo "[FAIL] $*"
  if [ "$GH_OFF" = 1 ]; then
    docker compose -f "$DIR/docker-compose.yml" stop tgbot >/dev/null 2>&1 || true
    gh_api PUT "$API/actions/workflows/refbot.yml/enable" >/dev/null && gh_api POST "$API/actions/workflows/refbot.yml/dispatches" '{"ref":"main"}' >/dev/null \
      && echo "[OK] the bot is back on GitHub, as before" || echo "[!!] could not switch the GitHub copy back on: run  entekhab-tgbot github"
  fi
  exit 1
}
trap 'die "line $LINENO: $BASH_COMMAND"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
TMP=$(mktemp -d); chmod 700 "$TMP"; trap 'rm -rf "$TMP"' EXIT
# GitHub calls: the token goes in a header file, never on a command line
gh_api() { curl -sS --max-time 60 -o "$TMP/out" -w '%{http_code}' -X "$1" -H @"$TMP/hdr" -H 'Accept: application/vnd.github+json' \
           -H 'X-GitHub-Api-Version: 2022-11-28' ${3:+--data "$3"} "$2"; }
echo "=== Entekhab setup stage 3 (Telegram bot) — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/6 what you type (nothing shows while you type or paste; press Enter after each)"
ask() { local v; read -rs -p "$1: " v </dev/tty; echo >&2; printf '%s' "$v" | tr -d '[:space:]'; }
BOT=$(ask "the bot's token (BotFather > Kurd_kurdistan_bot > API Token)")
[[ "$BOT" =~ ^[0-9]{6,12}:[A-Za-z0-9_-]{30,50}$ ]] || die "that is not a bot token"
NAME=$(curl -s --max-time 30 -K - <<<"url = \"https://api.telegram.org/bot$BOT/getMe\"" | python3 -c 'import json,sys; j=json.load(sys.stdin); print(j["result"]["username"] if j.get("ok") else "")' 2>/dev/null || true)
[ "${NAME,,}" = "kurd_kurdistan_bot" ] || die "Telegram did not accept that token as @Kurd_kurdistan_bot"
ok "Telegram knows the token: @$NAME"
AI=$(ask "a Gemini key (aistudio.google.com > API keys; Enter to skip)")
[ -z "$AI" ] || [[ "$AI" =~ ^(AIza[0-9A-Za-z_-]{30,40}|AQ\.[0-9A-Za-z_.-]{20,200})$ ]] || die "that is not a Gemini key"
GHT=$(ask "the GitHub token you just made")
[[ "$GHT" =~ ^(github_pat_|ghp_)[0-9A-Za-z_]{30,255}$ ]] || die "that is not a GitHub token"
printf 'Authorization: Bearer %s\n' "$GHT" > "$TMP/hdr"

say "2/6 does the GitHub token have what the bot needs?"
[ "$(gh_api GET "$API")" = 200 ] || die "the token cannot see $REPO (pick that repository when you make it)"
[ "$(gh_api GET "$API/actions/workflows/refbot.yml")" = 200 ] || die "the token needs Actions: Read and write"
[ "$(gh_api GET "$API/actions/variables?per_page=30")" = 200 ] || die "the token needs Variables: Read-only"
cp "$TMP/out" "$TMP/vars.json"
W=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -K - <<<"user = \"x-access-token:$GHT\"
url = \"https://github.com/$REPO.git/info/refs?service=git-receive-pack\"" || true)
[ "$W" = 200 ] || die "the token cannot push to $REPO (it needs Contents: Read and write)"
ok "the token can read the settings, run Actions and save to the repository"

say "3/6 does the bot's saved state open with this token?"
curl -fsS --max-time 60 "https://raw.githubusercontent.com/$REPO/refbot-state/referrals.json.enc" -o "$TMP/state.enc" || die "could not read the bot's saved state"
BOT="$BOT" python3 - "$TMP/state.enc" <<'PY' || die "this token does not open the bot's saved users: it is not the token the bot uses on GitHub"
import base64, hashlib, hmac, json, os, sys
p = hmac.new(b"entekhab-refbot-state-v1", os.environ["BOT"].encode(), hashlib.sha256).digest()
ek, mk = hmac.new(p, b"enc", hashlib.sha256).digest(), hmac.new(p, b"mac", hashlib.sha256).digest()
b = base64.b64decode(open(sys.argv[1]).read())
n, ct, tag = b[2:18], b[18:-32], b[-32:]
assert b[:2] == b"v1" and hmac.compare_digest(tag, hmac.new(mk, b"v1" + n + ct, hashlib.sha256).digest())
ks = b"".join(hmac.new(ek, n + i.to_bytes(8, "big"), hashlib.sha256).digest() for i in range((len(ct) + 31) // 32))[:len(ct)]
s = json.loads(bytes(a ^ c for a, c in zip(ct, ks)))
print("[OK] saved state opens: %d users" % len(s.get("users", {})))
PY

say "4/6 secrets file and bot files"
getent passwd "$BUID" >/dev/null || useradd -r -u "$BUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-tgbot
install -d -m 711 /etc/entekhab
BOT="$BOT" AI="$AI" GHT="$GHT" python3 - "$TMP/vars.json" "$SEC.new" <<'PY'
import json, os, sys
v = {x["name"]: x["value"] for x in json.load(open(sys.argv[1])).get("variables", [])}
d = {"REF_BOT_TOKEN": os.environ["BOT"], "GH_TOKEN": os.environ["GHT"]}
if os.environ["AI"]:
    d["COIN_KURD_API_KEY"] = os.environ["AI"]
for k in ("ADMIN_IDS", "REWARD_AT", "REWARD_TEXT", "BRIEF_HOUR_UTC"):
    if v.get(k):
        d[k] = v[k]
fd = os.open(sys.argv[2], os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
with os.fdopen(fd, "w") as f:
    json.dump(d, f, ensure_ascii=False)
print("[OK] saved: " + ", ".join(sorted(d)))
PY
chown "root:$BUID" "$SEC.new"; chmod 640 "$SEC.new"; mv "$SEC.new" "$SEC"
unset BOT AI GHT
mkdir -p "$DIR/data"; chown "$BUID:$BUID" "$DIR/data"; chmod 700 "$DIR/data"; cd "$DIR"
get() { curl -fsSL "https://raw.githubusercontent.com/$REPO/$COMMIT/server/tgbot/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get Dockerfile e72fc078cf85d5a58ae285fcf5b12c4ef7b4861b06eac3481b8ac0b7df9c4040
get run.sh fda3938d3ae9612088a18b37cc47b632da031fe0a0221289fc3956a5974eb9b4
get docker-compose.yml 8037ff163e5bdca191c39bab88d81bcf36fe6c8c88e102b1f5c0e7746321887f
cat > /usr/local/bin/entekhab-tgbot <<'HELP'
#!/usr/bin/env bash
# the Telegram bot on this server: status | logs | restart | update | github (hand it back to GitHub)
cd /opt/entekhab/tgbot || exit 1
H=(-H "Accept: application/vnd.github+json" -H "Authorization: Bearer $(python3 -c 'import json;print(json.load(open("/etc/entekhab/tgbot.json"))["GH_TOKEN"])')")
case "${1:-status}" in
  status)  docker inspect -f 'telegram bot: {{.State.Status}} since {{.State.StartedAt}}' entekhab-tgbot; docker logs --tail 5 entekhab-tgbot 2>&1 | cut -c1-160 ;;
  logs)    docker logs -f --tail 50 entekhab-tgbot ;;
  restart) docker compose restart tgbot ;;
  update)  docker compose build -q --pull && docker compose up -d && echo updated ;;
  github)  docker compose stop tgbot && curl -fsS -X PUT "${H[@]}" https://api.github.com/repos/omidmokri/coinkurd/actions/workflows/refbot.yml/enable \
             && curl -fsS -X POST "${H[@]}" https://api.github.com/repos/omidmokri/coinkurd/actions/workflows/refbot.yml/dispatches -d '{"ref":"main"}' \
             && echo "the bot runs on GitHub again" ;;
  *) echo "usage: entekhab-tgbot status|logs|restart|update|github" ;;
esac
HELP
chmod 755 /usr/local/bin/entekhab-tgbot
ok "files checked"

say "5/6 build (the first build downloads about 2 GB, a few minutes)"
docker compose build -q >"$TMP/build" 2>&1 || { tail -20 "$TMP/build"; die "build failed"; }
ok "bot image built"

say "6/6 switch the GitHub copy off, then start the bot here"
[ "$(gh_api PUT "$API/actions/workflows/refbot.yml/disable")" = 204 ] || die "could not switch the GitHub copy off"
GH_OFF=1
for _ in $(seq 1 60); do
  gh_api GET "$API/actions/workflows/refbot.yml/runs?per_page=20" >/dev/null
  LIVE=$(python3 -c 'import json; print(" ".join(str(r["id"]) for r in json.load(open("'"$TMP/out"'"))["workflow_runs"] if r["status"] != "completed"))')
  [ -z "$LIVE" ] && break
  for id in $LIVE; do gh_api POST "$API/actions/runs/$id/cancel" >/dev/null || true; done
  sleep 10
done
[ -z "$LIVE" ] || die "the GitHub copy did not stop in 10 minutes"
ok "GitHub copy off; its last state was saved"
docker compose up -d --force-recreate >/dev/null 2>&1 || die "start failed"
say "the first start copies the site's code from GitHub (about 1 GB), up to 10 minutes"
for _ in $(seq 1 120); do docker logs entekhab-tgbot 2>&1 | grep -q 'bot starting' && break; sleep 5; done
sleep 40
docker inspect -f '{{.State.Running}}' entekhab-tgbot | grep -q true || { docker logs --tail 20 entekhab-tgbot 2>&1 | cut -c1-200; die "the bot stopped right after starting"; }
docker logs entekhab-tgbot 2>&1 | grep -q 'bot starting' || { docker logs --tail 20 entekhab-tgbot 2>&1 | cut -c1-200; die "the bot did not start"; }
GH_OFF=0
ok "the bot runs here; GitHub's copy stays off"
echo "=== DONE stage 3 ==="
docker logs --tail 4 entekhab-tgbot 2>&1 | cut -c1-160
echo "check it: send /start to @Kurd_kurdistan_bot   ·   status: entekhab-tgbot   ·   back to GitHub: entekhab-tgbot github"
