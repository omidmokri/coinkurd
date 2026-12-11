#!/usr/bin/env bash
# Entekhab setup stage 2: Omid's indicators run on this server, day and night.
# Needs stage 1 (Docker) and the server key in /etc/entekhab/runner-key.pem.
# What it does: checks the key with the vault, builds a small locked-down container with a headless browser,
# and opens the vault's runner page in it. Indicator code stays in the vault; nothing here stores it.
set -Eeuo pipefail
COMMIT="4fe257896ad73ffd0fd9b48d5f6ece27ab8baf5e"
VAULT_URL="https://entekhab-vault.omid-mokri.workers.dev"
KEY=/etc/entekhab/runner-key.pem
DIR=/opt/entekhab/indicators
RUID=10900
LOG=/var/log/entekhab-indicators-setup.log
exec > >(tee -a "$LOG") 2>&1
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO: $BASH_COMMAND"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
echo "=== Entekhab setup stage 2 (indicators) — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/4 server key"
[ -s "$KEY" ] || die "no server key at $KEY (make it first)"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
getent passwd "$RUID" >/dev/null || useradd -r -u "$RUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-runner
chown "$RUID:$RUID" "$KEY"; chmod 600 "$KEY"; chmod 711 /etc/entekhab
ok "key readable only by the runner account"

say "2/4 does the vault accept this key?"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
TS=$(( $(date +%s%N) / 1000000 ))
printf 'entekhab-runner-login|%s' "$TS" > "$TMP/m"
openssl pkeyutl -sign -rawin -inkey "$KEY" -in "$TMP/m" -out "$TMP/s" 2>/dev/null || die "could not sign with the key"
SIG=$(base64 -w0 < "$TMP/s")
CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -X POST -H 'Content-Type: application/json' \
  --data "{\"ts\":$TS,\"sig\":\"$SIG\"}" "$VAULT_URL/auth/machine" || true)
[ "$CODE" = 200 ] || die "the vault refused the key (answer $CODE). The vault needs the new version and RUNNER_PUBKEY first."
ok "the vault let the server in (read-only runner sign-in)"

say "3/4 runner files"
mkdir -p "$DIR"; cd "$DIR"
get() { curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/indicators/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get runner.mjs d26bc1ed469f33556ab2c6530bbac1c072b43f6a308ca4f6aca979193ef3cf7b
get Dockerfile e78ac8ff58cb93b09e15335f4832e5b24360c5a4a0b10162d67d59e56751b256
get docker-compose.yml b96ff8064a40b1a5abf51798655ef1a70dc0f737c4cb3201746f473bd08bbd66
MEM_MB=$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)
LIM=$(( MEM_MB * 55 / 100 )); [ "$LIM" -lt 1500 ] && LIM=1500
printf 'VAULT_URL=%s\nRUNNER_MEM=%sm\n' "$VAULT_URL" "$LIM" > .env; chmod 600 .env
ok "files checked; browser may use up to ${LIM} MB of ${MEM_MB} MB"

say "4/4 build and start (the first build downloads about 1 GB, a few minutes)"
docker compose build -q >"$TMP/build" 2>&1 || { tail -20 "$TMP/build"; die "build failed"; }
docker compose up -d --force-recreate >/dev/null 2>&1 || die "start failed"
for _ in $(seq 1 40); do docker logs entekhab-indicators 2>&1 | grep -q 'runner page open' && break; sleep 5; done
docker logs entekhab-indicators 2>&1 | grep -q 'runner page open' || { docker logs --tail 20 entekhab-indicators; die "runner page did not open"; }
ok "runner page open in the server's browser"
echo "=== DONE stage 2 ==="
docker logs --tail 3 entekhab-indicators 2>&1
echo "watch it:  docker logs -f --tail 20 entekhab-indicators"
