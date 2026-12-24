#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab: 1) shows the backtest results of the indicators, 2) starts the backtest of Kurdistani Mokri Strategy in a
# container of its own: its own trades over TradingView's history length, on 1 hour, 4 hours and the day.
# The trade bot, the live indicators and the indicators' own backtest are not touched. Code stays in the vault.
set -Eeuo pipefail
RAW="https://raw.githubusercontent.com/omidmokri/coinkurd/92bdae3a9d8e5322e09f0aa7e5ad216cbb7bb638/server"
IND=/opt/entekhab/indicators; DIR=/opt/entekhab/backtest; KEY=/etc/entekhab/runner-key.pem; RUID=10900; IMG=entekhab-indicator-runner:2; NAME=entekhab-backtest-strategy
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -d "$DIR/out" ] || die "no backtest at $DIR"
exec 9>/run/entekhab-backtest-setup.lock
flock -n 9 || { echo "[..] an earlier backtest command is still at work; waiting for it (at most 25 minutes)"; flock -w 1600 9 || die "it did not finish; run this same line again later"; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
get() { curl -fsSL --retry 3 "$RAW/backtest/$1" -o "$T/$1"; echo "$2  $T/$1" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get replay.mjs 0a13f927095f930407d38f69eb6da470ccf1239963372e38ff85f2878632f957
get report.mjs 87b9e3b43af1b313846f898a6b851589b213b17acd1cd5ff2beb94fe2f376a20
get sim.mjs 4cdb682e170058ff7b86717e2ff5108799d639e85d7d78a5ea22e79bc2611422
get strategy.mjs 1664dfecd4a7e314523a987e58a387cd10f585e1adc2ac7e8699d587fe713ffc
echo "[OK] files checked"
cat > /usr/local/bin/entekhab-backtest <<'EOS'
#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
O=/opt/entekhab/backtest/out; S=/opt/entekhab/backtest/out-strategy
[ "${1:-}" = stop ] && { docker stop -t 10 entekhab-backtest entekhab-backtest-strategy 2>/dev/null; echo stopped; exit; }
st() { docker inspect -f '{{.State.Status}} restarts={{.RestartCount}}' "$1" 2>/dev/null || echo none; }
echo "indicators: $(st entekhab-backtest) $(cat $O/progress.json 2>/dev/null || echo none)"
if [ -f "$O/all.txt" ]; then cat "$O/all.txt"; else echo "the table of all indicators is not ready yet"; docker logs --tail 4 entekhab-backtest 2>&1; fi
[ -d "$S" ] || exit 0
echo "strategy: $(st entekhab-backtest-strategy) $(cat $S/progress.json 2>/dev/null || echo none)"
if [ -f "$S/strategy.txt" ]; then cat "$S/strategy.txt"; else docker logs --tail 6 entekhab-backtest-strategy 2>&1; fi
EOS
chmod 755 /usr/local/bin/entekhab-backtest
/usr/local/bin/entekhab-backtest
VER=3   # another version works the strategy out differently: what an older one made is set aside
if [ "$(cat "$DIR/out-strategy.ver" 2>/dev/null || true)" != "$VER" ]; then docker rm -f $NAME >/dev/null 2>&1 || true; [ -d "$DIR/out-strategy" ] && mv "$DIR/out-strategy" "$DIR/out-strategy-old-$(date -u +%H%M%S)"; echo "$VER" > "$DIR/out-strategy.ver"; fi
if [ -s "$DIR/out-strategy/strategy.txt" ] || [ "$(docker inspect -f '{{.State.Status}}' $NAME 2>/dev/null || true)" = running ]; then echo "=== DONE: the strategy's backtest was already started ==="; exit 0; fi
docker run --rm --network none --entrypoint grep "$IMG" -q "htfBack" /app/corefix.mjs || die "the indicator server is an older version; run the markets.sh line first, then this one again"
VAULT_URL=$(grep -oP '^VAULT_URL=\K.*' "$IND/.env"); [ -n "$VAULT_URL" ] || die "VAULT_URL missing in $IND/.env"
FREE=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
if   [ "$FREE" -ge 5000 ]; then M=4000
elif [ "$FREE" -ge 3800 ]; then M=3000
else echo "=== WAIT: $FREE MB of memory is free and the strategy needs 3800; run this same line again when the indicators are finished ==="; exit 0; fi
docker rm -f $NAME >/dev/null 2>&1 || true
mkdir -p "$DIR/out-strategy" "$DIR/app-strategy"; chown "$RUID:$RUID" "$DIR/out-strategy"; chmod 700 "$DIR/out-strategy"
install -m 644 "$T"/{replay,report,sim,strategy}.mjs "$DIR/app-strategy/"
docker run -d --name $NAME --restart on-failure:5 --user "$RUID:$RUID" --init \
  --cpus 2 --cpu-shares 600 --memory ${M}m --memory-swap ${M}m --oom-score-adj 850 --pids-limit 1024 \
  --read-only --tmpfs /tmp:size=1g,mode=1777 --shm-size 512m --cap-drop ALL --security-opt no-new-privileges:true \
  --log-driver json-file --log-opt max-size=5m --log-opt max-file=2 \
  -e VAULT_URL="$VAULT_URL" -e DEEP=1 -e HELPERS=1 -e MAIN_IDS=kurdistani-mokri-strategy -e HOME=/tmp -e PROFILE_DIR=/tmp/profile \
  -v "$KEY:/run/secrets/runner.key:ro" -v "$DIR/app-strategy:/bt:ro" -v "$DIR/out-strategy:/out" -v "$IND/data/res:/live:ro" \
  "$IMG" node /bt/replay.mjs >/dev/null
sleep 90; docker logs --tail 6 $NAME 2>&1
echo "strategy: $(docker inspect -f '{{.State.Status}}' $NAME) $(cat "$DIR/out-strategy/progress.json" 2>/dev/null || echo none)"
echo "=== DONE: Kurdistani Mokri Strategy is being tested; it goes on by itself; results later with: entekhab-backtest ==="
