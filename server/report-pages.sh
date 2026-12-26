#!/usr/bin/env bash
# The new market report (eight pages, 26 Dec 2026) on Entekhab's Facebook Page, from Omid's own server (Contabo)
# — Author: Omid Dabbaghchi Mokri.
# Renews one file of the report poster that already runs here, so that it takes seven to ten pictures instead of exactly
# ten, and starts it again. It asks for nothing and posts nothing: the Buffer key stays where it is. Then it only reads:
# are the pages still connected? If anything is wrong the old file goes back and everything goes on as before.
set -euo pipefail
COMMIT="9bb5a3419bf0954a35599b387b65c6100b365253"; SUM="fe0b4320fca50ebed16c6299b21d6159e8614915208c38a6968d50a18aba0565"
DIR=/opt/entekhab/instagram; CFG=/etc/entekhab/instagram
ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-instagram.lock; flock -n 9 || die "another install is running"
echo "=== Entekhab report pages — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
[ -s "$DIR/instagram.py" ] && [ -s "$CFG/token" ] || die "the report poster is not installed here"
[ -e "$CFG/on" ] || die "the poster is switched off (entekhab-instagram on)"
cd "$DIR"
curl -fsSL --retry 3 "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/instagram/instagram.py" -o instagram.py.new
echo "$SUM  instagram.py.new" | sha256sum -c --quiet || { rm -f instagram.py.new; die "the file did not match its checksum; nothing changed"; }
cp -p instagram.py instagram.py.before
cp -p /opt/entekhab/tgbot/data/instagram/poster/pages.json /root/entekhab-pages.before 2>/dev/null || true
up(){ docker compose up -d --force-recreate >/tmp/report-pages-up.log 2>&1 && sleep 4 && [ "$(docker inspect -f '{{.State.Running}}' entekhab-instagram)" = true ]; }
back(){ echo "[--] $1; the old file goes back"; mv instagram.py.before instagram.py
  [ -s /root/entekhab-pages.before ] && cp -p /root/entekhab-pages.before /opt/entekhab/tgbot/data/instagram/poster/pages.json
  up && ok "the reports go on as before" || echo "[!!] the poster did not start: docker logs entekhab-instagram"; exit 1; }
chmod 644 instagram.py.new; mv instagram.py.new instagram.py
up || back "the new file did not start"
P=(docker exec entekhab-instagram python -I /app/instagram.py)
"${P[@]}" link || back "Buffer could not be read"
rm -f instagram.py.before /root/entekhab-pages.before
echo; echo "=== DONE report-pages ==="
entekhab-instagram status
