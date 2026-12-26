#!/usr/bin/env bash
# entekhab.net alerts while the site is closed, on Omid's own server (Contabo) — Author: Omid Dabbaghchi Mokri.
# Installs server/alerts (one small Node service, no packages, no port, no web name). Every minute it checks the chart alerts
# that visitors ticked «فضای من» or e-mail on, and tells the account service which one rang. It signs its calls with the key the
# notification service already has. Limits: half a processor core at most, 256 MB. Run again any time: it only replaces its own files.
set -euo pipefail
COMMIT="d3b1b06de25271b3567e231e4365a5653a14f260"
DIR=/opt/entekhab/alerts; DATA=/var/lib/entekhab/alerts; KEY=/var/lib/entekhab/push/vapid.json; RUID=10900
PUB="BDtusigAVdRG9TtJUaSu5AH6sCxY8O32OU45hI8ackgvtmRbcVHh-ZqS2K5kIuLO4wUohxrJ_drIzru0shSm3Mg"
say(){ echo; echo "== $*"; }; ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
exec 9>/run/entekhab-alerts.lock; flock -n 9 || { echo "[..] another install is running; waiting"; flock 9; }
echo "=== Entekhab alerts with the site closed — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/4 what this needs"
command -v docker >/dev/null || die "Docker is missing"
docker network inspect entekhab >/dev/null 2>&1 || die "network 'entekhab' is missing (the indicators stack is not running)"
[ -s "$KEY" ] || die "$KEY is missing (run server/push.sh first)"
echo "before: load $(cut -d' ' -f1-3 /proc/loadavg) on $(nproc) cores, $(free -m | awk '/^Mem/{print $7}') MB memory free, $(df -Pm / | awk 'NR==2{print $4}') MB disk free"
[ "$(free -m | awk '/^Mem/{print $7}')" -ge 400 ] || die "less than 400 MB memory is free: nothing was changed"
[ "$(df -Pm / | awk 'NR==2{print $4}')" -ge 500 ] || die "less than 500 MB disk is free: nothing was changed"

say "2/4 files"
mkdir -p "$DIR/site" "$DATA"; chown "$RUID:$RUID" "$DATA"; chmod 700 "$DATA"; cd "$DIR"; NEW=$(mktemp -d); trap 'rm -rf "$NEW"' EXIT
get(){ curl -fsSL --retry 3 "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/$1" -o "$NEW/$2"; echo "$3  $NEW/$2" | sha256sum -c --quiet || die "$1 did not match its checksum: nothing was changed"; }
get server/alerts/alerts.mjs alerts.mjs a6ff7011764b6e0ad8dbd182a64c8c85692c92c9e34e9450440f9cede011a710
get server/alerts/docker-compose.yml docker-compose.yml fae5d23af5ada72f844dbb957f547d5529e52dfd9ab5f3dbcd5c47bc9c734551
get assets/pro/ind.js s_ind.js ab854bd5d2b9767f3c24d97cd2a56bfe57cf6b259ff375c7b0b3578938cae747
get assets/pro/ind2.js s_ind2.js b67afeb9945ce92a63941285edc1661509cb85f6c4bc2128f39f1425434b1ef0
get assets/pro/script.js s_script.js d4d9aa68499b7f1615d99fab6f5115541024d0caf57ad4b9f926306f40c498c6
get assets/pro/data.js s_data.js 5e7830cfa7a1a894c0381df3b52cb0a7c5e22975aa4a4cc4a61dd3995369a6e1
get assets/pro/fx.js s_fx.js d806dc1ea31dd50a319bbec8dbe618fc8947e1c3e7f716dd4126294ecbacd377
get assets/pro/markets.js s_markets.js ed5f76ff0e5a80576f872b5f12d3d7525c51fca5f7584ba438589aad5488ef6e
get assets/pro/perp.js s_perp.js 454f80d0341034b8b43c47b92f854d87681fd3358a8d959f98fe9923d8abb6f7
get assets/pro/bits.js s_bits.js 1ac1d2baba36d3445f6239e6969409ef5c48d2950ab43b43a71cd050c7e429bd
get assets/pro/alert.js s_alert.js 79c426bd977d7ef8770111314c8e49881fa21863435b5a5e4fde5a00f10be4af
install -m 644 "$NEW/alerts.mjs" "$NEW/docker-compose.yml" "$DIR/"; for f in "$NEW"/s_*.js; do n=$(basename "$f"); install -m 644 "$f" "$DIR/site/${n#s_}"; done
ok "files checked"

say "3/4 start the service"
rm -f "$DATA/health.json"; docker compose up -d --force-recreate >/tmp/alerts-up.log 2>&1 || { tail -20 /tmp/alerts-up.log; die "start failed"; }
P=$(docker exec entekhab-alerts node -e "const k=JSON.parse(require('fs').readFileSync('/vapid/vapid.json')).jwk;console.log(Buffer.concat([Buffer.from([4]),Buffer.from(k.x,'base64url'),Buffer.from(k.y,'base64url')]).toString('base64url'))")
[ "$P" = "$PUB" ] && ok "the key is the one the account service knows" || echo "[!!] the key differs from the one the account service knows. Its public half: $P"

say "4/4 first two minutes"
for _ in $(seq 1 30); do [ -s "$DATA/health.json" ] && break; sleep 5; done
[ -s "$DATA/health.json" ] || { docker logs --tail 15 entekhab-alerts; die "the service did not finish its first look"; }
sleep 70; echo "health: $(cat "$DATA/health.json")"; docker logs --tail 6 entekhab-alerts 2>&1
grep -q '"api":0' "$DATA/health.json" && echo "[..] the account service does not know this part yet; it is asked again every 20 seconds, nothing else to do here" || ok "the account service answers it"
echo "cost: $(docker stats --no-stream --format 'processor {{.CPUPerc}} of one core, memory {{.MemUsage}}' entekhab-alerts); since the start $(docker exec entekhab-alerts cat /sys/fs/cgroup/cpu.stat 2>/dev/null | awk '/^usage_usec/{printf "%.1f s of processor time", $2/1e6}')"
echo "after: load $(cut -d' ' -f1-3 /proc/loadavg), $(free -m | awk '/^Mem/{print $7}') MB memory free"
cat > /usr/local/bin/entekhab-alerts <<'HLP'
#!/usr/bin/env bash
# entekhab-alerts: status | logs | restart | stop  (Omid Dabbaghchi Mokri)
case "${1:-status}" in
  status) docker ps --filter name=entekhab-alerts --format '{{.Names}}: {{.Status}}'; cat /var/lib/entekhab/alerts/health.json; echo ;;
  logs) docker logs --tail 40 entekhab-alerts ;;
  restart) docker restart entekhab-alerts >/dev/null; echo restarted ;;
  stop) docker stop entekhab-alerts >/dev/null; echo stopped ;;
  *) echo "entekhab-alerts status | logs | restart | stop" ;;
esac
HLP
chmod 755 /usr/local/bin/entekhab-alerts
echo; echo "=== done ==="
