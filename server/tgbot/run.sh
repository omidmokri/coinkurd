#!/usr/bin/env bash
# The bot's loop on the server, as on GitHub: fresh code from main, about 55 minutes of the bot, save its state, again.
set -uo pipefail
REPO=https://github.com/omidmokri/coinkurd.git
D=/data
log() { echo "$(date -u '+%F %T') $*"; }
# the bot's tokens and keys: a file only root and this account can read, loaded into this process alone
SECRETS=/run/secrets/tgbot.json
while IFS= read -r -d '' kv; do export "$kv"; done < <(python3 -c '
import json, sys
ok = {"REF_BOT_TOKEN", "TG_BOT_TOKEN", "COIN_KURD_API_KEY", "GEMINI_API_KEY", "GH_TOKEN",
      "ADMIN_IDS", "REWARD_AT", "REWARD_TEXT", "BRIEF_HOUR_UTC"}
for k, v in json.load(open(sys.argv[1])).items():
    if k in ok and isinstance(v, str) and v and "\0" not in v:
        sys.stdout.write(k + "=" + v + "\0")' "$SECRETS")
[ -n "${REF_BOT_TOKEN:-}${TG_BOT_TOKEN:-}" ] || { log "no bot token in $SECRETS"; exit 1; }
[ -n "${GH_TOKEN:-}" ] || { log "no GitHub token in $SECRETS"; exit 1; }
CHROME=$(ls -d /ms-playwright/chromium-*/chrome-linux*/chrome 2>/dev/null | head -1); export CHROME
cd "$D" || exit 1
fresh() {   # $1 dir, $2 branch: a clean, shallow copy of that branch (the repository's history is many GB)
  if [ -d "$1/.git" ] || [ -f "$1/.git" ]; then
    git -C "$1" fetch -q --depth 1 origin "$2" && git -C "$1" reset -q --hard FETCH_HEAD && git -C "$1" clean -qfdx -e __pycache__
  else rm -rf "$1"; git clone -q --depth 1 --branch "$2" --single-branch "$REPO" "$1"; fi
}
worktree() {   # the copy of main the bot publishes from shares the code's .git, as on GitHub
  [ -f mainwt/.git ] || { rm -rf mainwt; git -C code worktree prune; git -C code worktree add -q --detach ../mainwt HEAD; }
}
save_state() {
  git -C state add -A
  git -C state diff --cached --quiet && return 0
  git -C state commit -q -m "refbot state $(date -u +'%Y-%m-%d %H:%M UTC')"
  for i in 1 2 3 4 5; do git -C state push -q origin HEAD:refbot-state && return 0; log "state push failed ($i)"; sleep $((i * 20)); done
  log "state could not be pushed; the next round starts from the last saved state"
}
trap 'log "stopping"; [ -n "${PID:-}" ] && kill -TERM "$PID" 2>/dev/null; wait "${PID:-}" 2>/dev/null; save_state; exit 0' TERM INT
while true; do
  t0=$(date +%s)
  if fresh code main && worktree && fresh state refbot-state; then
    if [ -f state/referrals.json.enc ] && ! python3 - state/referrals.json.enc <<'PY'
import base64, hashlib, hmac, os, sys
root = (os.environ.get("STATE_KEY") or os.environ.get("REF_BOT_TOKEN") or os.environ.get("TG_BOT_TOKEN")).encode()
p = hmac.new(b"entekhab-refbot-state-v1", root, hashlib.sha256).digest()
mk = hmac.new(p, b"mac", hashlib.sha256).digest()
b = base64.b64decode(open(sys.argv[1]).read())
sys.exit(0 if b[:2] == b"v1" and hmac.compare_digest(b[-32:], hmac.new(mk, b[:-32], hashlib.sha256).digest()) else 1)
PY
    then log "the saved users do not open with this token; not starting, so they are not replaced"; sleep 600; continue; fi
    log "bot starting (code $(git -C code rev-parse --short HEAD))"
    ( cd code && exec env STATE_PATH="$D/state/referrals.json" PUBLIC_PATH="$D/state/leaderboard.json" \
        STATE_GIT="$D/state" MAIN_WORKTREE="$D/mainwt" python scripts/refbot.py ) &
    PID=$!; wait "$PID"; rc=$?; PID=
    log "bot round ended (exit $rc)"
    save_state
  else
    log "could not get the code or the state from GitHub"
  fi
  ran=$(( $(date +%s) - t0 )); [ "$ran" -lt 300 ] && sleep $(( 300 - ran ))   # a broken round never loops hot
done
