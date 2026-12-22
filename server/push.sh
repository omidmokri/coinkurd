#!/usr/bin/env bash
# entekhab.net alert notifications on Omid's own server (Contabo) — Author: Omid Dabbaghchi Mokri.
# Installs server/push (one small Node service, no packages) next to the indicators stack and gives it its own HTTPS
# name push.<server>.sslip.io through the indicators' Caddy. It checks the alerts visitors switched on for notifications
# and wakes their browser through its free push service. Run again any time: it only replaces what changed.
set -euo pipefail
COMMIT="c5499ca7742a7e4882217262de4d43ff076a43c8"
DIR=/opt/entekhab/push; IND=/opt/entekhab/indicators; DATA=/var/lib/entekhab/push; RUID=10900
say(){ echo; echo "== $*"; }; ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
exec 9>/run/entekhab-push.lock; flock -n 9 || { echo "[..] another install is running; waiting"; flock 9; }
echo "=== Entekhab alert notifications — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/4 what this needs"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
docker network inspect entekhab >/dev/null 2>&1 || die "the indicators stack is not running (network 'entekhab' is missing)"
[ -d "$IND/sites" ] || die "$IND/sites is missing (run the indicators installer first)"
SITE_HOST=$(grep -oP '^SITE_HOST=\K.*' "$IND/.env" || true); [ -n "$SITE_HOST" ] || die "SITE_HOST not found in $IND/.env"
ok "server name $SITE_HOST"

say "2/4 files"
getent passwd "$RUID" >/dev/null || useradd -r -u "$RUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-runner
mkdir -p "$DIR" "$DATA"; chown "$RUID:$RUID" "$DATA"; chmod 700 "$DATA"; cd "$DIR"
get(){ curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/push/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get push.mjs 6c7fdeeeab89654f5e77b3406ef7add367e65cd2159f1e43b6373d0df4abe3fa
get docker-compose.yml 336f3ee301ef50b7582d33778609e196208835a720ef29b0ea7bc47fb9e5141d
get push.caddy b84b54f1e6e44aac7c1da2ac6b9f4b51c5a2361c39c3d3a6a3ed1d03035dd32a
chmod 644 push.mjs docker-compose.yml push.caddy
ok "files checked"

say "3/4 start the service"
docker rm -f entekhab-push >/dev/null 2>&1 || true
docker compose up -d --force-recreate --remove-orphans >/tmp/push-up.log 2>&1 || { tail -20 /tmp/push-up.log; die "start failed"; }
ok "service started"
cp push.caddy "$IND/sites/push.caddy"
docker exec entekhab-indicators-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/tmp/push-caddy.log 2>&1 || { tail -10 /tmp/push-caddy.log; die "Caddy did not take the new name"; }
ok "Caddy reloaded"

say "4/4 helper and check"
cat > /usr/local/bin/entekhab-push <<'HLP'
#!/usr/bin/env bash
# entekhab-push: status | logs | restart  (Omid Dabbaghchi Mokri)
set -eu; H=$(grep -oP '^SITE_HOST=\K.*' /opt/entekhab/indicators/.env)
case "${1:-status}" in
  status) docker ps --filter name=entekhab-push --format '{{.Names}}: {{.Status}}'; curl -fs -m 15 "https://push.$H/push/health"; echo ;;
  logs) docker logs --tail 40 entekhab-push ;;
  restart) docker restart entekhab-push >/dev/null; echo restarted ;;
  *) echo "entekhab-push status | logs | restart" ;;
esac
HLP
chmod 755 /usr/local/bin/entekhab-push
O=""; for _ in $(seq 1 24); do O=$(curl -fs -m 10 "https://push.$SITE_HOST/push/health" || true); [ -n "$O" ] && break; sleep 5; done
[ -n "$O" ] || { docker logs --tail 15 entekhab-push; die "https://push.$SITE_HOST/push/health does not answer yet"; }
ok "notifications service answers: $O"
echo; echo "=== done ==="
