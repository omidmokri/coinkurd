#!/usr/bin/env bash
# entekhab.net scam checker on Omid's own server (Contabo) — Author: Omid Dabbaghchi Mokri.
# Installs server/guard (one small Node service, no packages) next to the indicators stack, gives it its own HTTPS
# name guard.<server>.sslip.io through the indicators' Caddy, and connects it to ClamAV on this server.
# Run again any time: it only replaces what changed. Keys (Gemini, VirusTotal) are optional and typed later with
#   entekhab-guard key gemini      /   entekhab-guard key virustotal
set -euo pipefail
COMMIT="a3087ca5369aebd3325dbb283a3ec0cc18a43a69"
DIR=/opt/entekhab/guard; IND=/opt/entekhab/indicators; SEC=/etc/entekhab/guard; RUID=10900
say(){ echo; echo "== $*"; }; ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
exec 9>/run/entekhab-guard.lock; flock -n 9 || { echo "[..] another install is running; waiting"; flock 9; }
echo "=== Entekhab scam checker — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/5 what this needs"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
docker network inspect entekhab >/dev/null 2>&1 || die "the indicators stack is not running (network 'entekhab' is missing)"
[ -d "$IND/sites" ] || die "$IND/sites is missing (run the indicators installer first)"
SITE_HOST=$(grep -oP '^SITE_HOST=\K.*' "$IND/.env" || true); [ -n "$SITE_HOST" ] || die "SITE_HOST not found in $IND/.env"
systemctl is-active --quiet clamav-daemon || systemctl restart clamav-daemon || true
if [ -f /etc/clamav/clamd.conf ] && ! grep -q '^ConcurrentDatabaseReload no' /etc/clamav/clamd.conf; then
  sed -i '/^ConcurrentDatabaseReload/d' /etc/clamav/clamd.conf; echo 'ConcurrentDatabaseReload no' >> /etc/clamav/clamd.conf   # no second copy of the virus database in memory while it updates
  systemctl restart clamav-daemon || true
fi
for _ in $(seq 1 36); do [ -S /var/run/clamav/clamd.ctl ] && break; sleep 5; done
[ -S /var/run/clamav/clamd.ctl ] && ok "ClamAV is listening" || echo "[!!] ClamAV is not ready yet (its virus database may still be downloading); file checks start working once it is"
echo "memory: $(free -m | awk '/Mem:/{print $7}') MB free"

say "2/5 files"
getent passwd "$RUID" >/dev/null || useradd -r -u "$RUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-runner
mkdir -p "$DIR" "$SEC"; chown "$RUID:$RUID" "$SEC"; chmod 700 "$SEC"; cd "$DIR"
get(){ curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/guard/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get guard.mjs c6758d24934f45086010e84f57260f9bacaac1fe75704709102b16c5d39ce09e
get docker-compose.yml 08c9bf580d793b9f951aa9d403b781dc19a2e261c59fe25f79d5a410a2c7275d
get guard.caddy 45ae8592351ab83fdef90baae1f3aef3ad0341b04593e1e79f049d36a21beaa4
chmod 644 guard.mjs docker-compose.yml guard.caddy
ok "files checked"

say "3/5 start the service"
docker rm -f entekhab-guard >/dev/null 2>&1 || true
docker compose up -d --force-recreate --remove-orphans >/tmp/guard-up.log 2>&1 || { tail -20 /tmp/guard-up.log; die "start failed"; }
ok "service started"

say "4/5 HTTPS name guard.$SITE_HOST"
cp guard.caddy "$IND/sites/guard.caddy"
docker exec entekhab-indicators-web caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/tmp/guard-caddy.log 2>&1 || { tail -10 /tmp/guard-caddy.log; die "Caddy did not take the new name"; }
ok "Caddy reloaded"

say "5/5 helper"
cat > /usr/local/bin/entekhab-guard <<'HLP'
#!/usr/bin/env bash
# entekhab-guard: status | key gemini | key virustotal | key-remove gemini|virustotal | logs | restart  (Omid Dabbaghchi Mokri)
set -eu; SEC=/etc/entekhab/guard; H=$(grep -oP '^SITE_HOST=\K.*' /opt/entekhab/indicators/.env)
case "${1:-status}" in
  status) docker ps --filter name=entekhab-guard --format '{{.Names}}: {{.Status}}'; systemctl is-active clamav-daemon | sed 's/^/clamav: /'; curl -fs -m 15 "https://guard.$H/guard/health"; echo ;;
  key) case "${2:-}" in gemini|virustotal) ;; *) echo "use: entekhab-guard key gemini|virustotal"; exit 1;; esac
       read -rsp "paste the $2 key (hidden), then Enter: " K; echo; [ -n "$K" ] || { echo "nothing typed"; exit 1; }
       umask 077; printf '%s' "$K" > "$SEC/$2.key"; chown 10900:10900 "$SEC/$2.key"; chmod 400 "$SEC/$2.key"; unset K
       docker restart entekhab-guard >/dev/null; sleep 4; echo "saved; service restarted"; curl -fs -m 15 "https://guard.$H/guard/health"; echo ;;
  key-remove) rm -f "$SEC/${2:-none}.key"; docker restart entekhab-guard >/dev/null; echo "removed" ;;
  logs) docker logs --tail 40 entekhab-guard ;;
  restart) docker restart entekhab-guard >/dev/null; echo restarted ;;
  *) echo "entekhab-guard status | key gemini | key virustotal | key-remove NAME | logs | restart" ;;
esac
HLP
chmod 755 /usr/local/bin/entekhab-guard
O=""; for _ in $(seq 1 24); do O=$(curl -fs -m 10 "https://guard.$SITE_HOST/guard/health" || true); [ -n "$O" ] && break; sleep 5; done
[ -n "$O" ] || { docker logs --tail 15 entekhab-guard; die "https://guard.$SITE_HOST/guard/health does not answer yet"; }
ok "scam checker answers"
# the lists of scam sites arrive after the start; the older service ran out of memory right here and started over and over
N=0; for _ in $(seq 1 48); do O=$(curl -fs -m 10 "https://guard.$SITE_HOST/guard/health" || true); N=$(grep -oP '"lists":\{\K[^}]*' <<<"$O" | grep -oP ':\K[0-9]+' | awk '{n+=$1} END {print n+0}' || echo 0); [ "${N:-0}" -gt 100000 ] && break; sleep 5; done
R=$(docker inspect -f '{{.RestartCount}}' entekhab-guard)
[ "${N:-0}" -gt 100000 ] && [ "$R" = 0 ] || { echo "$O"; docker logs --tail 15 entekhab-guard; die "the lists did not load (names: ${N:-0}, restarts: $R)"; }
ok "lists loaded: $N names, memory $(docker stats --no-stream --format '{{.MemUsage}}' entekhab-guard), restarts $R"
echo; echo "=== done. Optional keys (hidden typing): ssh -t root@<server> 'entekhab-guard key gemini'  and  'entekhab-guard key virustotal' ==="
