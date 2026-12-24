#!/usr/bin/env bash
# entekhab.net drawing board on Omid's own server (Contabo). Author: Omid Dabbaghchi Mokri.
# Installs server/board (one small Node service, no packages) next to the indicators stack and gives it its own HTTPS
# name board.<server>.sslip.io through the indicators' Caddy: classes drawing together (kept in memory only) and the encrypted
# boards visitors keep for their other computers. Run again any time: it only replaces what changed.
set -euo pipefail
COMMIT="128e9bcec16cdb255944ddb3c2f476ee8ea2c607"
DIR=/opt/entekhab/board; IND=/opt/entekhab/indicators; DATA=/var/lib/entekhab/board; RUID=10900
say(){ echo; echo "== $*"; }; ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
exec 9>/run/entekhab-board.lock; flock -n 9 || { echo "[..] another install is running; waiting"; flock 9; }
echo "=== Entekhab drawing board: $(date -u '+%F %H:%M UTC'), $(hostname) ==="

say "1/4 what this needs"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
docker network inspect entekhab >/dev/null 2>&1 || die "the indicators stack is not running (network 'entekhab' is missing)"
[ -d "$IND/sites" ] || die "$IND/sites is missing (run the indicators installer first)"
SITE_HOST=$(grep -oP '^SITE_HOST=\K.*' "$IND/.env" || true); [ -n "$SITE_HOST" ] || die "SITE_HOST not found in $IND/.env"
ok "server name $SITE_HOST"

say "2/4 files"
getent passwd "$RUID" >/dev/null || useradd -r -u "$RUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-runner
mkdir -p "$DIR" "$DATA"; chown "$RUID:$RUID" "$DATA"; chmod 700 "$DATA"; cd "$DIR"
get(){ curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/board/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get board.mjs 745701f1ac9dcdac9e3cd1b6e1fb9d84364ca27c25ee30ee017db9902fb0d352
get docker-compose.yml 8f6a0995d41b47021e9f448180848cf71a581ffb3e949a51df357b8fa69f9b67
get board.caddy 1ede44a02ecad4c49daaa4b00fbef991a0dd5da5b744013eb94459ceecbc8cb6
chmod 644 board.mjs docker-compose.yml board.caddy
ok "files checked"

say "3/4 start the service"
docker rm -f entekhab-board >/dev/null 2>&1 || true
docker compose up -d --force-recreate --remove-orphans >/tmp/board-up.log 2>&1 || { tail -20 /tmp/board-up.log; die "start failed"; }
ok "service started"
cp board.caddy "$IND/sites/board.caddy"
docker exec entekhab-indicators-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/tmp/board-caddy.log 2>&1 || { tail -10 /tmp/board-caddy.log; rm -f "$IND/sites/board.caddy"; docker exec entekhab-indicators-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || true; die "Caddy did not take the new name; everything else stays as it was"; }
ok "Caddy reloaded"

say "4/4 helper and check"
cat > /usr/local/bin/entekhab-board <<'HLP'
#!/usr/bin/env bash
# entekhab-board: status | logs | restart  (Omid Dabbaghchi Mokri)
set -eu; H=$(grep -oP '^SITE_HOST=\K.*' /opt/entekhab/indicators/.env)
case "${1:-status}" in
  status) docker ps --filter name=entekhab-board --format '{{.Names}}: {{.Status}}'; curl -fs -m 15 "https://board.$H/health"; echo ;;
  logs) docker logs --tail 40 entekhab-board ;;
  restart) docker restart entekhab-board >/dev/null; echo restarted ;;
  *) echo "entekhab-board status | logs | restart" ;;
esac
HLP
chmod 755 /usr/local/bin/entekhab-board
O=""; for _ in $(seq 1 24); do O=$(curl -fs -m 10 "https://board.$SITE_HOST/health" || true); [ -n "$O" ] && break; sleep 5; done
[ -n "$O" ] || { docker logs --tail 15 entekhab-board; die "https://board.$SITE_HOST/health does not answer yet"; }
ok "drawing board service answers: $O"
echo; echo "=== done ==="
