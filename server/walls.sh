#!/usr/bin/env bash
# entekhab.net vanishing walls on Omid's own server (Contabo). Author: Omid Dabbaghchi Mokri.
# Installs server/walls (one small Node service, no packages) next to the indicators stack and gives it its own HTTPS
# name walls.<server>.sslip.io through the indicators' Caddy: the last day of big orders in Binance's public book, for the 3D chart.
# If the new service does not come up, the one that ran before (or nothing) is put back. Run again any time.
set -euo pipefail
COMMIT="ddadd3c530e1320feb68f6d995ee96f2a27f68b5"
DIR=/opt/entekhab/walls; IND=/opt/entekhab/indicators; DATA=/var/lib/entekhab/walls; RUID=10900
say(){ echo; echo "== $*"; }; ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
exec 9>/run/entekhab-walls.lock; flock -n 9 || { echo "[..] another install is running; waiting"; flock 9; }
echo "=== Entekhab vanishing walls: $(date -u '+%F %H:%M UTC'), $(hostname) ==="

say "1/4 what this needs"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
docker network inspect entekhab >/dev/null 2>&1 || die "the indicators stack is not running (network 'entekhab' is missing)"
[ -d "$IND/sites" ] || die "$IND/sites is missing (run the indicators installer first)"
SITE_HOST=$(grep -oP '^SITE_HOST=\K.*' "$IND/.env" || true); [ -n "$SITE_HOST" ] || die "SITE_HOST not found in $IND/.env"
ok "server name $SITE_HOST"

say "2/4 files"
getent passwd "$RUID" >/dev/null || useradd -r -u "$RUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-runner
mkdir -p "$DIR" "$DATA"; chown "$RUID:$RUID" "$DATA"; chmod 700 "$DATA"; cd "$DIR"
get(){ curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/$1" -o "$2.new"; echo "$3  $2.new" | sha256sum -c --quiet || die "$2 did not match its checksum; nothing was changed"; }
get server/walls/walls.mjs walls.mjs 40b3f21d1e4cca7585ae0f610e9f0a6a8a74560c79a334eaf8e0b66c7702d821
get server/walls/docker-compose.yml docker-compose.yml 9e85cafe1695f1565de182f2e35fdeb39712aa06251aa7c9b502bd8ca9825055
get server/walls/walls.caddy walls.caddy 5ccba188bffb1b01dca694b8bb7a3cd085c85a11522988b6126ca4a0b6d9074b
get assets/pro/m3v.js m3v.js 9f2caee7da6b853e383f78b4e185f0c4682b1ccdf60c56a5d7e1246c46b73098
rm -rf old; mkdir old; for f in walls.mjs docker-compose.yml walls.caddy m3v.js; do [ -f "$f" ] && cp -p "$f" old/; mv "$f.new" "$f"; done
back(){
  echo "[!!] $*"; docker logs --tail 15 entekhab-walls 2>/dev/null || true
  docker rm -f entekhab-walls >/dev/null 2>&1 || true
  if [ -f old/walls.mjs ]; then cp -p old/* .; docker compose up -d --force-recreate >/dev/null 2>&1 || true; cp walls.caddy "$IND/sites/walls.caddy"; echo "[..] the version from before runs again"; else rm -f "$IND/sites/walls.caddy"; echo "[..] taken out again; everything else on the server is as it was"; fi
  docker exec entekhab-indicators-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || true; exit 1
}
chmod 644 walls.mjs docker-compose.yml walls.caddy m3v.js
ok "files checked"

say "3/4 start the service"
docker rm -f entekhab-walls >/dev/null 2>&1 || true
docker compose up -d --force-recreate --remove-orphans >/tmp/walls-up.log 2>&1 || { tail -20 /tmp/walls-up.log; back "start failed"; }
ok "service started"
cp walls.caddy "$IND/sites/walls.caddy"
docker exec entekhab-indicators-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/tmp/walls-caddy.log 2>&1 || { tail -10 /tmp/walls-caddy.log; back "Caddy did not take the new name"; }
ok "Caddy reloaded"

say "4/4 helper and check"
cat > /usr/local/bin/entekhab-walls <<'HLP'
#!/usr/bin/env bash
# entekhab-walls: status | logs | restart  (Omid Dabbaghchi Mokri)
set -eu; H=$(grep -oP '^SITE_HOST=\K.*' /opt/entekhab/indicators/.env)
case "${1:-status}" in
  status) docker ps --filter name=entekhab-walls --format '{{.Names}}: {{.Status}}'; curl -fs -m 15 "https://walls.$H/health"; echo ;;
  logs) docker logs --tail 40 entekhab-walls ;;
  restart) docker restart entekhab-walls >/dev/null; echo restarted ;;
  *) echo "entekhab-walls status | logs | restart" ;;
esac
HLP
chmod 755 /usr/local/bin/entekhab-walls
O=""; for _ in $(seq 1 24); do O=$(curl -fs -m 10 "https://walls.$SITE_HOST/health" || true); [ -n "$O" ] && break; sleep 5; done
[ -n "$O" ] || back "https://walls.$SITE_HOST/health does not answer"
ok "vanishing walls service answers: $O"
echo; echo "=== done ==="
