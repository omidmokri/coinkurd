#!/usr/bin/env bash
# Entekhab: lets the 24/7 live on this server also go to Instagram Live, from the very same encoded picture
# (no second drawing or encoding, so no extra processor). YouTube keeps its key and settings; Instagram never touches it.
# After this:  entekhab-stream instagram  (asks for Instagram's Stream URL and Stream key, hidden)  ·  entekhab-stream instagram stop
set -Eeuo pipefail
COMMIT="28f230e86c8170c533a6bfbb818348e286a58784"
DIR=/opt/entekhab/stream
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -s /etc/entekhab/youtube-key ] || die "no saved stream key on this server (this is not the YouTube live server)"
[ -f "$DIR/.env" ] || die "the stream is not installed here (this is not the YouTube live server)"
echo "=== Entekhab live to Instagram — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
cd "$DIR"

say "1/3 new stream file and helper"
get() { curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/stream/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get stream.mjs ad0c74d32667959404ca83f5fb114a41cc41d9823cda970444385b4772b2c8fa
get entekhab-stream.sh 8b2b847c8bcb3ad9690d79c4ed39f732101ec459c72c6d0abe7eb590a7c13bea
mv stream.mjs.new stream.mjs
ok "files checked"
docker compose build -q stream >/dev/null 2>&1 || die "build failed"
ok "built"

say "2/3 restarting the YouTube live once (about a minute)"
docker compose up -d --force-recreate stream >/dev/null
for i in $(seq 1 30); do
  sleep 5
  st=$(docker inspect -f '{{.State.Status}}' entekhab-stream 2>/dev/null || echo none)
  [ "$st" = running ] || { docker logs --tail 20 entekhab-stream 2>&1; die "the stream container stopped"; }
  docker logs --since 3m entekhab-stream 2>&1 | grep -q '#state' && break
done
docker logs --tail 3 entekhab-stream 2>&1 | grep -E '#start|#state|#warn|#fatal' | sed 's/^/     /' || true
docker logs --since 3m entekhab-stream 2>&1 | grep -q '#state page' || die "no report from the stream after 2.5 minutes; check: entekhab-stream logs"
ok "YouTube live is back"

say "3/3 helper command"
install -m 755 entekhab-stream.sh.new /usr/local/bin/entekhab-stream; rm -f entekhab-stream.sh.new
ok "done. Instagram: entekhab-stream instagram   ·   stop it: entekhab-stream instagram stop"
