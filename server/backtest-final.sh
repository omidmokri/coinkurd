#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab: the final results of the backtest. The runs that got no candles are asked again first, and a result that still
# misses some is marked GAP. Everything already worked out is kept. The trade bot and the live indicators are not touched.
# With the word strategy after it, Kurdistani Mokri Strategy is tested too, on its own trades.
set -Eeuo pipefail
STRAT=""; WHAT=all; [ "${1:-}" = strategy ] && { STRAT=kurdistani-mokri-strategy; WHAT=strategy; }
RAW="https://raw.githubusercontent.com/omidmokri/coinkurd/8aa63a7745717070ab6e4f3eb0b2b4eb8dcb8432/server"
IND=/opt/entekhab/indicators; DIR=/opt/entekhab/backtest; KEY=/etc/entekhab/runner-key.pem; RUID=10900; IMG=entekhab-indicator-runner:2
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -s "$DIR/out/plan.json" ] || die "no backtest at $DIR"
exec 9>/run/entekhab-backtest-setup.lock
flock -n 9 || die "another copy of this is running; wait for it to finish"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
get() { curl -fsSL --retry 3 "$RAW/backtest/$1" -o "$T/$1"; echo "$2  $T/$1" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get replay.mjs c17a423968c96842dcef74d1f5923ab6443a83f009e31fbb5eb68d93d51c1dd9
get report.mjs 87b9e3b43af1b313846f898a6b851589b213b17acd1cd5ff2beb94fe2f376a20
get sim.mjs 4cdb682e170058ff7b86717e2ff5108799d639e85d7d78a5ea22e79bc2611422
get strategy.mjs c27438a4e5f4886e823dd1bd5a22d150be4877d1fb1ced23691f062babe0cfb6
echo "[OK] files checked"
O=$DIR/out
echo "progress: $(cat $O/progress.json 2>/dev/null || echo none)"
READY=no; [ -f "$O/all.txt" ] && READY=yes
VAULT_URL=$(grep -oP '^VAULT_URL=\K.*' "$IND/.env"); [ -n "$VAULT_URL" ] || die "VAULT_URL missing in $IND/.env"
docker stop -t 10 entekhab-backtest >/dev/null 2>&1 || true
docker rm -f entekhab-backtest >/dev/null 2>&1 || true
FREE=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
if   [ "$FREE" -ge 3600 ]; then H=3; M=2800
elif [ "$FREE" -ge 2200 ]; then H=2; M=1900
else die "only $FREE MB of memory is free; the backtest needs 2200"; fi
B="$O/before-$(date -u +%H%M%S)"; mkdir -p "$B"
for f in main all strategy; do for x in txt json; do [ -f "$O/$f.$x" ] && mv "$O/$f.$x" "$B/"; done; done
install -m 644 "$T"/{replay,report,sim,strategy}.mjs "$DIR/app/"
cat > /usr/local/bin/entekhab-backtest <<'EOS'
#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
O=/opt/entekhab/backtest/out
[ "${1:-}" = stop ] && { docker stop -t 10 entekhab-backtest >/dev/null && echo stopped; exit; }
echo "container: $(docker inspect -f '{{.State.Status}} restarts={{.RestartCount}}' entekhab-backtest 2>/dev/null || echo none)  progress: $(cat $O/progress.json 2>/dev/null || echo none)"
[ -f "$O/strategy.txt" ] && cat "$O/strategy.txt"
if [ -f "$O/all.txt" ]; then cat "$O/all.txt"; elif [ -f "$O/main.txt" ]; then cat "$O/main.txt"; else echo "results are not ready yet"; docker logs --tail 5 entekhab-backtest 2>&1; fi
EOS
chmod 755 /usr/local/bin/entekhab-backtest
docker run -d --name entekhab-backtest --restart on-failure:5 --user "$RUID:$RUID" --init \
  --cpus 3 --cpu-shares 700 --memory ${M}m --memory-swap ${M}m --oom-score-adj 800 --pids-limit 1024 \
  --read-only --tmpfs /tmp:size=1g,mode=1777 --shm-size 512m --cap-drop ALL --security-opt no-new-privileges:true \
  --log-driver json-file --log-opt max-size=5m --log-opt max-file=2 \
  -e VAULT_URL="$VAULT_URL" -e HELPERS=$H -e HOME=/tmp -e PROFILE_DIR=/tmp/profile -e EXTRA_IDS="$STRAT" \
  -v "$KEY:/run/secrets/runner.key:ro" -v "$DIR/app:/bt:ro" -v "$O:/out" -v "$IND/data/res:/live:ro" \
  "$IMG" node /bt/replay.mjs >/dev/null
if [ "$READY$STRAT" = no ]; then sleep 60; echo "progress: $(cat $O/progress.json 2>/dev/null || echo none)"; echo "=== NOT FINISHED YET: it goes on by itself; run this same line again later ==="; exit 0; fi
echo "[OK] started; please wait a few minutes (at most 25)"
for _ in $(seq 1 300); do
  sleep 5; [ -s "$O/$WHAT.txt" ] && break
  [ "$(docker inspect -f '{{.State.Status}}' entekhab-backtest)" = running ] || break
done
docker logs --tail 8 entekhab-backtest 2>&1
if [ -s "$O/$WHAT.txt" ]; then cat "$O/$WHAT.txt"; echo "=== DONE ==="
else echo "progress: $(cat $O/progress.json 2>/dev/null || echo none)"; echo "=== NOT READY: send these lines ==="; fi
