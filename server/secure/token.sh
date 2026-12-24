#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab server: gives the Telegram bot a new GitHub token (the only service here that uses one). You paste it once; it is
# not shown, not logged and not put on any command line. It is tried on GitHub first; if anything fails, the old one stays.
set -Eeuo pipefail
export LC_ALL=C
REPO=omidmokri/coinkurd; SEC=/etc/entekhab/tgbot.json; CT=entekhab-tgbot
API=${TEST_API:-https://api.github.com}; WEB=${TEST_WEB:-https://github.com}
ok()  { echo "[OK] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -s "$SEC" ] || die "the bot's settings are not on this server"
{ : </dev/tty; } 2>/dev/null || die "this one needs  ssh -t"
exec 9>/run/entekhab-token.lock; flock -n 9 || die "another copy is running"
T=$(mktemp -d /root/.tok.XXXXXX); chmod 700 "$T"; trap 'rm -rf "$T"' EXIT
echo "=== Entekhab: new GitHub token for the bot — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
docker inspect -f '{{.State.Running}}' "$CT" 2>/dev/null | grep -q true || die "the bot is not running; nothing was changed"
printf 'paste the NEW GitHub token (nothing shows), then Enter: '
IFS= read -rs N </dev/tty; echo; N=$(printf '%s' "$N" | tr -d '[:space:]')
case "$N" in ghp_*) die "that is an old-style token that opens all your repositories; make a fine-grained one (github_pat_...)" ;; esac
[[ "$N" =~ ^github_pat_[0-9A-Za-z_]{30,255}$ ]] || die "that is not a GitHub token; nothing was changed"
umask 077; printf 'Authorization: Bearer %s\n' "$N" > "$T/h"; printf 'user = "x-access-token:%s"\n' "$N" > "$T/c"
python3 -I - "$SEC" "$T/h" <<'PY' && die "that is the token the bot already has; paste the new one"
import json, sys
sys.exit(0 if open(sys.argv[2]).read().split()[-1] == json.load(open(sys.argv[1])).get("GH_TOKEN") else 1)
PY
code() { curl -sS -m 30 -o "$T/o" -D "$T/d" -w '%{http_code}' -H @"$T/h" -H 'Accept: application/vnd.github+json' "$API/$1" || true; }
[ "$(code "repos/$REPO")" = 200 ] || die "the new token does not open $REPO; nothing was changed"
EXP=$(tr -d '\r' < "$T/d" | grep -i '^github-authentication-token-expiration:' | cut -d' ' -f2 || true)
[ "$(code "repos/$REPO/actions/workflows/refbot.yml")" = 200 ] || die "the new token needs Actions: Read and write; nothing was changed"
W=$(curl -sS -m 30 -o /dev/null -w '%{http_code}' -K "$T/c" "$WEB/$REPO.git/info/refs?service=git-receive-pack" || true)
[ "$W" = 200 ] || die "the new token needs Contents: Read and write; nothing was changed"
# real writes that change nothing on the site: a loose text no branch holds, and "enable" on a workflow that is already on
X=$(curl -sS -m 30 -o /dev/null -w '%{http_code}' -H @"$T/h" -H 'Accept: application/vnd.github+json' -d '{"content":"entekhab token check","encoding":"utf-8"}' "$API/repos/$REPO/git/blobs" || true)
[ "$X" = 201 ] || die "GitHub did not let the new token save (answer $X): it needs Contents: Read and write; nothing was changed"
X=$(curl -sS -m 30 -o /dev/null -w '%{http_code}' -X PUT -H @"$T/h" -H 'Accept: application/vnd.github+json' "$API/repos/$REPO/actions/workflows/pages.yml/enable" || true)
[ "$X" = 204 ] || die "GitHub did not let the new token start the site's build (answer $X): it needs Actions: Read and write; nothing was changed"
ok "GitHub accepts it: it can open and save to $REPO${EXP:+; valid until $EXP}"

put() { # $1 file that holds the token's header line; written in place, so the bot's container sees the same file
  python3 -I - "$SEC" "$1" <<'PY'
import json, os, sys
d = json.load(open(sys.argv[1])); d["GH_TOKEN"] = open(sys.argv[2]).read().split()[-1]
b = json.dumps(d, ensure_ascii=False).encode()
with open(sys.argv[1], "r+b") as f:
    f.write(b); f.truncate(); f.flush(); os.fsync(f.fileno())
PY
}
python3 -I -c 'import json,sys; print("x", json.load(open(sys.argv[1]))["GH_TOKEN"])' "$SEC" > "$T/old"
start() { local s; s=$(date -u +%Y-%m-%dT%H:%M:%SZ); docker restart "$CT" >/dev/null || return 1
  for _ in $(seq 1 60); do docker logs --since "$s" "$CT" 2>&1 | grep -q 'bot starting' && return 0; sleep 3; done; return 1; }
saves() { # the bot's own git, inside its container, with the token now in its file; --dry-run sends nothing
  docker exec "$CT" bash -c 'export GH_TOKEN=$(python3 -c "import json;print(json.load(open(\"/run/secrets/tgbot.json\"))[\"GH_TOKEN\"])"); cd /data/state && GIT_TERMINAL_PROMPT=0 timeout 60 git push -q --dry-run origin HEAD:refs/heads/token-check' >/dev/null 2>&1
}
put "$T/h"; ok "saved; the bot saves its users and starts again (up to 4 minutes, please wait)"
if ! start; then put "$T/old"; start || true; die "the bot did not start with the new token; the old one is back"; fi
ok "the bot runs with the new token"
OKS=0; for _ in 1 2 3; do if saves; then OKS=1; break; fi; sleep 10; done
[ "$OKS" = 1 ] || { put "$T/old"; start || true; die "the bot could not save to GitHub with the new token; the old one is back"; }
ok "the bot can save to GitHub with it"
echo "=== DONE. Now ONE token can be deleted on GitHub (Settings > Developer settings > Fine-grained tokens):"
echo "===   entekhab-server-telegram-bot   . Leave every other token there as it is ==="
