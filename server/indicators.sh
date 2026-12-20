#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab setup stage 3: Omid's indicators run on this server for every market and every timeframe, by themselves,
# and the trade bot «انتخاب» trades on them in paper mode.
# Needs stage 1 (Docker, trade bot) and stage 2 (the server key in /etc/entekhab/runner-key.pem).
# What it does:
#   1. checks the key with the vault
#   2. fetches the runner files (checked by checksum) and sizes the work to this server's cores, memory and disk
#   3. starts the runner (headless browser on the vault's runner page, server mode), the ODM helper for /market and a
#      small HTTPS front door that serves finished results read-only to entekhab.net
#   4. gives the trade bot the EntekhabSignals strategy (paper money only; dry_run must stay true)
# Indicator code stays in the vault; nothing here stores it. Real-money trading stays Omid's own decision.
set -Eeuo pipefail
COMMIT="47053718222d360ae3bb98edb3137d2ee7e182a4"
VAULT_URL="https://entekhab-vault.omid-mokri.workers.dev"
KEY=/etc/entekhab/runner-key.pem
DIR=/opt/entekhab/indicators
BOT=/opt/entekhab/trade-bot
RUID=10900
LOG=/var/log/entekhab-indicators-setup.log
exec > >(tee -a "$LOG") 2>&1
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO: $BASH_COMMAND"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
# one install at a time: a second copy started while the first runs waits for it instead of breaking both
exec 9>/run/entekhab-indicators-setup.lock
flock -n 9 || { echo "[..] another install is running; waiting for it to finish"; flock 9; }
echo "=== Entekhab setup stage 3 (indicators everywhere + trade bot) — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

CORES=$(nproc)
MEM_MB=$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)
DISK_GB=$(df -BG --output=avail /opt | tail -1 | tr -dc 0-9)
echo "this server: ${CORES} cores, ${MEM_MB} MB memory, ${DISK_GB} GB free disk"

say "1/5 server key"
[ -s "$KEY" ] || die "no server key at $KEY (run stage 2 first)"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
command -v jq >/dev/null || die "jq is missing (run stage 1 first)"
getent passwd "$RUID" >/dev/null || useradd -r -u "$RUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-runner
chown "$RUID:$RUID" "$KEY"; chmod 600 "$KEY"; chmod 711 /etc/entekhab
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
TS=$(( $(date +%s%N) / 1000000 ))
printf 'entekhab-runner-login|%s' "$TS" > "$TMP/m"
openssl pkeyutl -sign -rawin -inkey "$KEY" -in "$TMP/m" -out "$TMP/s" 2>/dev/null || die "could not sign with the key"
SIG=$(base64 -w0 < "$TMP/s")
CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -X POST -H 'Content-Type: application/json' \
  --data "{\"ts\":$TS,\"sig\":\"$SIG\"}" "$VAULT_URL/auth/machine" || true)
[ "$CODE" = 200 ] || die "the vault refused the key (answer $CODE)"
ok "the vault let the server in (read-only runner sign-in)"

say "2/5 runner files"
mkdir -p "$DIR"; cd "$DIR"
get() { curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/indicators/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get runner.mjs ec3f7d1a70c07ebe060371a46bb5119d2d730623373aba14f07a0ff4cb8b6324
get markets.mjs 0eb73ec88b7e7080c196e081de2b684fd1e952f221949aef161b470e8ca69af2
get corefix.mjs be0a9fe28244b5f6d7da0fd108b26d452ece1755bb19910f93bfdb656078b6ec
get Dockerfile 1aa8853a5334451558f5b360777ad72f9cd4c868ccbf27c9c8a67e72acfac3ec
get docker-compose.yml 22ca8625d1835be2ce4fef6f33b016e28c145950b373c940f2eff14c43f1f34d
get Caddyfile 530bff4081875af1ff8e8e5fbe11c681249c1d4a01fbe7b1243d59429e4ab941
get EntekhabSignals.py fbe3ab489c2083b83e79dcc9c6332dbaa6f952bc0f24f13754ed4ec66b0415aa
get odm.mjs e10c6ebfe58480d9c9c4d8b15cbd8314fe99c699c9cd921da40223e135b3393c
mkdir -p sites /var/log/entekhab-caddy; chmod 700 /var/log/entekhab-caddy
IP=$(ip -4 route get 1.1.1.1 | awk '{for(i=1;i<NF;i++) if($i=="src") print $(i+1)}')
[ -n "$IP" ] || die "could not find this server's public address"
SITE_HOST="${IP//./-}.sslip.io"
[ "$IP" = "77.216.236.152" ] || echo "[!!] this server's address is $IP, not 77.216.236.152: the site looks for 77-216-236-152.sslip.io, so tell Claude the new address"
LIM=$(( MEM_MB * 70 / 100 )); [ "$LIM" -lt 1500 ] && LIM=1500
SCN=$(( DISK_GB * 40 / 100 )); [ "$SCN" -lt 2 ] && SCN=2; [ "$SCN" -gt 200 ] && SCN=200
printf 'VAULT_URL=%s\nRUNNER_MEM=%sm\nSITE_HOST=%s\nSCN_GB=%s\nTFS=1m,5m,15m,1h,2h,4h,1d,1w\n' "$VAULT_URL" "$LIM" "$SITE_HOST" "$SCN" > .env; chmod 600 .env
mkdir -p data; chown -R "$RUID:$RUID" data; chmod 700 data
ok "files checked; browser may use ${LIM} MB, pictures up to ${SCN} GB; address https://${SITE_HOST}"

say "3/5 open web ports 80 and 443 for the HTTPS front door (read-only)"
if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; fi
ok "ports open"

say "4/5 build and start (the first build downloads about 1 GB)"
docker compose build -q >"$TMP/build" 2>&1 || { tail -20 "$TMP/build"; die "build failed"; }
# a container left half-made by an earlier stopped run (state "created") is removed first, so the start always takes
docker rm -f entekhab-indicators entekhab-odm entekhab-indicators-web >/dev/null 2>&1 || true
docker compose up -d --force-recreate --remove-orphans >"$TMP/up" 2>&1 || { tail -20 "$TMP/up"; die "start failed"; }
for _ in $(seq 1 40); do docker logs entekhab-indicators 2>&1 | grep -q 'runner page open' && break; sleep 5; done
docker logs entekhab-indicators 2>&1 | grep -q 'runner page open' || { docker logs --tail 20 entekhab-indicators; die "runner page did not open"; }
ok "$(docker logs entekhab-indicators 2>&1 | grep 'server mode' | tail -1 | cut -c21-)"
H=""
for _ in $(seq 1 36); do H=$(curl -fs -m 10 "https://$SITE_HOST/v1/health" || true); [ -n "$H" ] && break; sleep 5; done
[ -n "$H" ] || { docker logs --tail 15 entekhab-indicators-web; die "the HTTPS address https://$SITE_HOST does not answer yet"; }
ok "HTTPS front door answers: https://$SITE_HOST/v1/health"
O=""
for _ in $(seq 1 12); do O=$(curl -fs -m 10 "https://$SITE_HOST/odm/health" || true); [ -n "$O" ] && break; sleep 5; done
[ -n "$O" ] || { docker logs --tail 15 entekhab-odm; die "the ODM helper https://$SITE_HOST/odm/health does not answer"; }
ok "ODM helper for /market answers on this server (Cloudflare's entekhab-odm is no longer needed)"

say "5/5 trade bot «انتخاب»: indicators strategy, paper money"
if [ -d "$BOT" ]; then
  cd "$BOT"
  DRY=$(jq -r '.dry_run' config/config.entekhab.json)
  [ "$DRY" = "true" ] || die "dry_run is not true in the bot's config — stopping; live trading is Omid's decision"
  install -m 644 "$DIR/EntekhabSignals.py" user_data/strategies/EntekhabSignals.py
  touch .env; chmod 600 .env
  PREV=$(grep -oP '^ENTEKHAB_STRATEGY=\K.*' .env || true)
  [ -n "$PREV" ] && [ "$PREV" != EntekhabSignals ] && { grep -q '^ENTEKHAB_STRATEGY_PREV=' .env || echo "ENTEKHAB_STRATEGY_PREV=$PREV" >> .env; }
  PREV=$(grep -oP '^ENTEKHAB_STRATEGY_PREV=\K.*' .env || true)
  sed -i '/^ENTEKHAB_STRATEGY=/d;/^ENTEKHAB_SIG_API=/d' .env
  printf 'ENTEKHAB_STRATEGY=EntekhabSignals\nENTEKHAB_SIG_API=https://%s/v1\n' "$SITE_HOST" >> .env
  grep -q '^ENTEKHAB_SIG_TF=' .env  || echo 'ENTEKHAB_SIG_TF=1h' >> .env
  grep -q '^ENTEKHAB_SIG_MIN=' .env || echo 'ENTEKHAB_SIG_MIN=2' >> .env
  docker compose up -d --force-recreate >/dev/null 2>&1 || die "bot restart failed"
  for _ in $(seq 1 50); do sleep 6; docker compose logs --no-color entekhab-bot 2>/dev/null | grep -q "Bot heartbeat" && break; done
  if docker compose logs --no-color entekhab-bot 2>/dev/null | grep -q "Bot heartbeat"; then
    ok "trade bot running on Omid's indicators, paper money (dry_run=true)"
  else
    docker compose logs --no-color --tail 20 entekhab-bot | grep -v -E 'FutureWarning|qtpylib' || true
    echo "[!!] the bot did not report running; to go back: sed -i 's/^ENTEKHAB_STRATEGY=.*/ENTEKHAB_STRATEGY=${PREV:-NotAnotherSMAOffsetStrategyHO}/' $BOT/.env && cd $BOT && docker compose up -d --force-recreate"
  fi
else
  echo "[!!] no trade bot at $BOT (stage 1 not run); indicators still run"
fi

echo "=== DONE stage 3 ==="
echo "$H"
echo "results so far (a full first round takes a while):  curl -s https://$SITE_HOST/v1/health"
echo "watch it:  docker logs -f --tail 20 entekhab-indicators"
echo "bot back to its old strategy:  sed -i 's/^ENTEKHAB_STRATEGY=.*/ENTEKHAB_STRATEGY=${PREV:-NotAnotherSMAOffsetStrategyHO}/' $BOT/.env && cd $BOT && docker compose up -d --force-recreate"
