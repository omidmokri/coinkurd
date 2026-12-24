#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab: 1) shows how the trade bot «انتخاب» is doing, 2) gives it the strategy that acts on a signal when it arrives
# (paper money only; dry_run must stay true), 3) starts the backtest of Omid's indicators in its own container.
# Indicator code stays in the vault and in the browser's memory; only marks and results are kept, readable by root only.
# Later:  entekhab-backtest          shows the results so far
#         entekhab-backtest stop     stops it (running this file again goes on where it was)
set -Eeuo pipefail
COMMIT="8671205e16890b5fec04f1abf74a29e2c3789ba6"
RAW="https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server"
IND=/opt/entekhab/indicators; BOT=/opt/entekhab/trade-bot; DIR=/opt/entekhab/backtest; KEY=/etc/entekhab/runner-key.pem
RUID=10900; IMG=entekhab-indicator-runner:2; LOG=/var/log/entekhab-backtest-setup.log
exec > >(tee -a "$LOG") 2>&1
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-backtest-setup.lock
flock -n 9 || die "another copy of this is running; wait for it to finish"
echo "=== Entekhab bot + backtest — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
for c in docker jq curl python3; do command -v $c >/dev/null || die "$c is missing"; done
[ -s "$KEY" ] || die "no server key at $KEY"
docker image inspect "$IMG" >/dev/null 2>&1 || die "the indicator runner's image is missing (run the indicators install first)"
[ -f "$BOT/docker-compose.yml" ] || die "no trade bot at $BOT"

bot_state() {
  docker inspect -f 'bot: {{.State.Status}} since {{.State.StartedAt}} restarts={{.RestartCount}}' entekhab-bot 2>/dev/null || echo "bot: no container"
  python3 - "$BOT/user_data/entekhab-bot.sqlite" <<'PY' || echo "trades: could not read the bot's trade list"
import sqlite3, sys, os
p = sys.argv[1]
if not os.path.exists(p): print("trades: none yet"); raise SystemExit
c = sqlite3.connect("file:%s?mode=ro" % p, uri=True)
for s, n, o, pr, a, z in c.execute("select strategy, count(*), sum(is_open), round(sum(case when is_open=0 then close_profit_abs else 0 end),2), min(open_date), max(open_date) from trades group by strategy"):
    print("trades: %s: %d, open now %d, closed result %s USDT (paper), first %s, last %s" % (s, n, o or 0, pr, str(a)[:16], str(z)[:16]))
if not c.execute("select count(*) from trades").fetchone()[0]: print("trades: none yet")
PY
}

say "1/4 the trade bot now"
DRY=$(jq -r '.dry_run' "$BOT/config/config.entekhab.json")
[ "$DRY" = "true" ] || die "dry_run is not true in the bot's config — stopping; live trading is Omid's decision"
if grep -qiE '^FREQTRADE__DRY_RUN=' "$BOT/.env" && ! grep -qiE "^FREQTRADE__DRY_RUN=[\"']?true" "$BOT/.env"; then die "the bot's .env turns paper mode off — stopping"; fi
echo "paper money: yes · strategy: $(grep -oP '^ENTEKHAB_STRATEGY=\K.*' "$BOT/.env" || echo default) · timeframe: $(grep -oP '^ENTEKHAB_SIG_TF=\K.*' "$BOT/.env" || echo -) · agree: $(grep -oP '^ENTEKHAB_SIG_MIN=\K.*' "$BOT/.env" || echo -)"
bot_state

say "2/4 files (checked by checksum)"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
get() { curl -fsSL --retry 3 "$RAW/$1" -o "$TMP/$2"; echo "$3  $TMP/$2" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get indicators/EntekhabSignals.py EntekhabSignals.py 52dafd5a68028830026c7154997f98a0cbbc28be45f38f0a21354e80bb4cb4dc
get backtest/replay.mjs replay.mjs 031fa03445799aaeffe3d4096694b8cf681f6448f28580ce1e287e3b6b1c8fb9
get backtest/report.mjs report.mjs 0a4d6bfa51e448221bad4c0668a1d0f3e47b1b5b62d11c7c7fe5ceb8872b68e9
get backtest/sim.mjs sim.mjs 4cdb682e170058ff7b86717e2ff5108799d639e85d7d78a5ea22e79bc2611422
ok "files checked"

say "3/4 the bot's strategy: a signal is acted on when it arrives"
if [ "$(grep -oP '^ENTEKHAB_STRATEGY=\K.*' "$BOT/.env" || true)" = EntekhabSignals ]; then
  F="$BOT/user_data/strategies/EntekhabSignals.py"
  if ! cmp -s "$TMP/EntekhabSignals.py" "$F" || [ "$(docker inspect -f '{{.State.Running}}' entekhab-bot 2>/dev/null)" != true ]; then
    [ -f "$F" ] && cp -p "$F" "$DIR.old-strategy.py" 2>/dev/null || true
    install -m 644 "$TMP/EntekhabSignals.py" "$F"
    install -m 644 "$TMP/EntekhabSignals.py" "$IND/EntekhabSignals.py"
    T0=$(date -u +%FT%TZ)
    (cd "$BOT" && docker compose up -d --force-recreate >/dev/null 2>&1) || die "bot restart failed"
    for _ in $(seq 1 50); do sleep 6; docker logs --since "$T0" entekhab-bot 2>&1 | grep -q "Bot heartbeat" && break; done
    docker logs --since "$T0" entekhab-bot 2>&1 | grep -q "Bot heartbeat" || { docker logs --tail 15 entekhab-bot 2>&1; die "the bot did not report running"; }
    E=$(docker logs --since "$T0" entekhab-bot 2>&1 | grep -c ' ERROR ' || true)
    ok "bot running with the new strategy, paper money (errors in its log since the start: $E)"
  else ok "the bot already has the new strategy and is running"; fi
else echo "[!!] the bot runs another strategy, left as it is"; fi

say "4/4 the backtest"
mkdir -p "$DIR/app" "$DIR/out"; chmod 700 "$DIR"
install -m 644 "$TMP"/{replay,report,sim}.mjs "$DIR/app/"
chown -R "$RUID:$RUID" "$DIR/out"; chmod 711 "$DIR"; chmod 700 "$DIR/out"
cat > /usr/local/bin/entekhab-backtest <<'EOF'
#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
O=/opt/entekhab/backtest/out
[ "${1:-}" = stop ] && { docker stop -t 10 entekhab-backtest >/dev/null && echo stopped; exit; }
[ -f "$O/progress.json" ] && echo "progress: $(cat $O/progress.json)  container: $(docker inspect -f '{{.State.Status}}' entekhab-backtest 2>/dev/null || echo none)"
if [ -f "$O/all.txt" ]; then cat "$O/all.txt"; elif [ -f "$O/main.txt" ]; then cat "$O/main.txt"; else echo "no results yet"; docker logs --tail 5 entekhab-backtest 2>&1; fi
EOF
chmod 755 /usr/local/bin/entekhab-backtest
VAULT_URL=$(grep -oP '^VAULT_URL=\K.*' "$IND/.env"); [ -n "$VAULT_URL" ] || die "VAULT_URL missing in $IND/.env"
FREE=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
if   [ "$FREE" -ge 3600 ]; then H=3; M=2800
elif [ "$FREE" -ge 2200 ]; then H=2; M=1900
else die "only $FREE MB of memory is free; the backtest needs 2200"; fi
docker rm -f entekhab-backtest >/dev/null 2>&1 || true
# it takes at most 3 of the 6 cores and gives way to the live indicators, the bot and the site; if memory runs short it is the first to go
docker run -d --name entekhab-backtest --restart on-failure:5 --user "$RUID:$RUID" --init \
  --cpus 3 --cpu-shares 700 --memory ${M}m --memory-swap ${M}m --oom-score-adj 800 --pids-limit 1024 \
  --read-only --tmpfs /tmp:size=1g,mode=1777 --shm-size 512m --cap-drop ALL --security-opt no-new-privileges:true \
  --log-driver json-file --log-opt max-size=5m --log-opt max-file=2 \
  -e VAULT_URL="$VAULT_URL" -e HELPERS=$H -e HOME=/tmp -e PROFILE_DIR=/tmp/profile \
  -v "$KEY:/run/secrets/runner.key:ro" -v "$DIR/app:/bt:ro" -v "$DIR/out:/out" -v "$IND/data/res:/live:ro" \
  "$IMG" node /bt/replay.mjs >/dev/null
ok "started ($H helpers, $FREE MB of memory was free)"
for _ in $(seq 1 48); do
  sleep 5; N=$(wc -l < "$DIR/out/runs.jsonl" 2>/dev/null || echo 0); [ "$N" -ge 21 ] && break
  [ "$(docker inspect -f '{{.State.Status}}' entekhab-backtest)" = running ] || break
done
docker logs --tail 8 entekhab-backtest 2>&1
N=$(wc -l < "$DIR/out/runs.jsonl" 2>/dev/null || echo 0)
python3 - "$DIR/out/runs.jsonl" <<'PY' || true
import json, sys, collections
r = [json.loads(l) for l in open(sys.argv[1])]
e = collections.Counter(x["e"] or "ok" for x in r); m = [x["ms"] for x in r if not x["e"]]
print("runs so far %d %s · candles %s · average %.1f s · with marks %d" % (len(r), dict(e), sorted({x["n"] for x in r})[-3:], sum(m) / max(1, len(m)) / 1000, sum(1 for x in r if x["s"])))
PY
echo "live indicators: $(curl -fs -m 15 "https://$(grep -oP '^SITE_HOST=\K.*' "$IND/.env")/v1/health" | jq -c '{ok,load,perMin10}' || echo 'no answer')"
[ "$N" -ge 1 ] && echo "=== DONE: the backtest goes on by itself; results later with: entekhab-backtest ===" || echo "=== the backtest has no run yet; send these lines ==="
