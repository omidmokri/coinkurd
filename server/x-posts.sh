#!/usr/bin/env bash
# The planned posts of x.com/omid_mokri from Omid's own server (Contabo), each at its hour, through his Buffer account
# — Author: Omid Dabbaghchi Mokri.
# Renews one file of the report poster that already runs here (server/instagram.sh installed it) and starts it again.
# It asks for nothing: the Buffer key stays where it is. Then it only reads: is X connected, is every picture and video of
# the list right? If anything is wrong the old file goes back and the reports go on as before.
set -euo pipefail
COMMIT="d3d46c5666455890124b5cfe4553694f55a05ae5"; SUM="815bd81edc76c3aac065cabb431917baba5da439f6957d9a93277ae7c983088f"
DIR=/opt/entekhab/instagram; CFG=/etc/entekhab/instagram
ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-instagram.lock; flock -n 9 || die "another install is running"
echo "=== Entekhab posts for X — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
[ -s "$DIR/instagram.py" ] && [ -s "$CFG/token" ] || die "the report poster is not installed here"
[ -e "$CFG/on" ] || die "the poster is switched off (entekhab-instagram on)"
cd "$DIR"
curl -fsSL --retry 3 "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/instagram/instagram.py" -o instagram.py.new
echo "$SUM  instagram.py.new" | sha256sum -c --quiet || { rm -f instagram.py.new; die "the file did not match its checksum; nothing changed"; }
cp -p instagram.py instagram.py.before
cp -p /opt/entekhab/tgbot/data/instagram/poster/pages.json /root/entekhab-pages.before 2>/dev/null || true
up(){ docker compose up -d --force-recreate >/tmp/x-posts-up.log 2>&1 && sleep 4 && [ "$(docker inspect -f '{{.State.Running}}' entekhab-instagram)" = true ]; }
back(){ echo "[--] $1; the old file goes back"; mv instagram.py.before instagram.py
  [ -s /root/entekhab-pages.before ] && cp -p /root/entekhab-pages.before /opt/entekhab/tgbot/data/instagram/poster/pages.json
  up && ok "the reports go on as before" || echo "[!!] the poster did not start: docker logs entekhab-instagram"; exit 1; }
chmod 644 instagram.py.new; mv instagram.py.new instagram.py
up || back "the new file did not start"
P=(docker exec entekhab-instagram python -I /app/instagram.py)
"${P[@]}" link || back "Buffer could not be read"
"${P[@]}" x || back "the list for X is not ready"
rm -f instagram.py.before /root/entekhab-pages.before
echo; echo "=== DONE x-posts ==="
entekhab-instagram status
