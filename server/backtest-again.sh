#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab: starts the backtest again with candles in the form the indicators read (the first run gave them wrong times
# and is set aside). It first compares the newest signals with the live ones and goes on only when they match.
# The trade bot and the live indicators are not touched.
set -Eeuo pipefail
RAW="https://raw.githubusercontent.com/omidmokri/coinkurd/d88052ceb4ea93608ae0360911ee85ab3c49e80f/server"
IND=/opt/entekhab/indicators; DIR=/opt/entekhab/backtest; KEY=/etc/entekhab/runner-key.pem; RUID=10900; IMG=entekhab-indicator-runner:2
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -d "$DIR/app" ] || die "no backtest at $DIR"
exec 9>/run/entekhab-backtest-setup.lock
flock -n 9 || die "another copy of this is running; wait for it to finish"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
get() { curl -fsSL --retry 3 "$RAW/backtest/$1" -o "$T/$1"; echo "$2  $T/$1" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get replay.mjs 8621775308414f700afd163d53a19750e8a79c48c3c365d5dcdd661da50dd067
get report.mjs ddefc8dcc08d857bbea717eb57868f09e9c8369c5229daeed265a84aab825a5b
get sim.mjs 4cdb682e170058ff7b86717e2ff5108799d639e85d7d78a5ea22e79bc2611422
echo "[OK] files checked"
docker rm -f entekhab-backtest >/dev/null 2>&1 || true
if [ -d "$DIR/out" ]; then mv "$DIR/out" "$DIR/out-set-aside-$(date -u +%H%M%S)"; fi
mkdir -p "$DIR/out"; chown "$RUID:$RUID" "$DIR/out"; chmod 700 "$DIR/out"
install -m 644 "$T"/{replay,report,sim}.mjs "$DIR/app/"
cat > /usr/local/bin/entekhab-backtest <<'EOF'
#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
O=/opt/entekhab/backtest/out
[ "${1:-}" = stop ] && { docker stop -t 10 entekhab-backtest >/dev/null && echo stopped; exit; }
echo "container: $(docker inspect -f '{{.State.Status}} restarts={{.RestartCount}}' entekhab-backtest 2>/dev/null || echo none)  progress: $(cat $O/progress.json 2>/dev/null || echo none)"
[ -f "$O/compare.txt" ] && { echo "--- newest signals against the live ones"; cat "$O/compare.txt"; }
if [ -f "$O/all.txt" ]; then cat "$O/all.txt"; elif [ -f "$O/main.txt" ]; then cat "$O/main.txt"; else echo "results are not ready yet"; docker logs --tail 5 entekhab-backtest 2>&1; fi
EOF
chmod 755 /usr/local/bin/entekhab-backtest
VAULT_URL=$(grep -oP '^VAULT_URL=\K.*' "$IND/.env"); [ -n "$VAULT_URL" ] || die "VAULT_URL missing in $IND/.env"
FREE=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
if   [ "$FREE" -ge 3600 ]; then H=3; M=2800
elif [ "$FREE" -ge 2200 ]; then H=2; M=1900
else die "only $FREE MB of memory is free; the backtest needs 2200"; fi
docker run -d --name entekhab-backtest --restart on-failure:5 --user "$RUID:$RUID" --init \
  --cpus 3 --cpu-shares 700 --memory ${M}m --memory-swap ${M}m --oom-score-adj 800 --pids-limit 1024 \
  --read-only --tmpfs /tmp:size=1g,mode=1777 --shm-size 512m --cap-drop ALL --security-opt no-new-privileges:true \
  --log-driver json-file --log-opt max-size=5m --log-opt max-file=2 \
  -e VAULT_URL="$VAULT_URL" -e HELPERS=$H -e HOME=/tmp -e PROFILE_DIR=/tmp/profile \
  -v "$KEY:/run/secrets/runner.key:ro" -v "$DIR/app:/bt:ro" -v "$DIR/out:/out" -v "$IND/data/res:/live:ro" \
  "$IMG" node /bt/replay.mjs >/dev/null
echo "[OK] started again; comparing the newest signals with the live ones, please wait"
for _ in $(seq 1 180); do
  sleep 5; [ -s "$DIR/out/compare.txt" ] && break
  [ "$(docker inspect -f '{{.State.Status}}' entekhab-backtest)" = exited ] && break
done
sleep 5
docker logs --tail 12 entekhab-backtest 2>&1
if [ -s "$DIR/out/compare.txt" ]; then cat "$DIR/out/compare.txt"; else echo "no comparison yet"; fi
if grep -q '"stage":"differs"' "$DIR/out/progress.json" 2>/dev/null; then echo "=== STOPPED: the signals do not match the live ones; nothing runs now ==="
elif [ -s "$DIR/out/compare.txt" ]; then echo "=== DONE: the signals match, the backtest goes on by itself; results later with: entekhab-backtest ==="
else echo "=== NOT READY: send these lines ==="; fi
