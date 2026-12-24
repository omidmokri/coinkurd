#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# entekhab.net indicators on Omid's own server (Contabo): his main indicators on every market of the site, on 15 minutes,
# 1 hour, 4 hours and the day. Replaces only the runner's own three files and starts the runner again; the trade bot, the
# backtest, the web door and the ODM helper are left as they are. Starting it again also reads the vault's list anew, so a
# script saved there since the last start joins in. If the new version does not come up, the old one is put back.
# Indicator code stays in the vault; nothing here reads or stores it.
set -Eeuo pipefail
COMMIT="888d52125afc565f1f8eedf5172c7b906d82b3af"
DIR=/opt/entekhab/indicators
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-indicators-setup.lock
flock -n 9 || { echo "[..] another install is running; waiting for it to finish"; flock 9; }
echo "=== Entekhab: main indicators on every market — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
[ -s "$DIR/runner.mjs" ] && [ -s "$DIR/docker-compose.yml" ] && [ -s "$DIR/.env" ] || die "the indicators are not installed in $DIR"
cd "$DIR"

say "1/3 files"
OLD="$DIR/old-$(date -u +%Y%m%d-%H%M%S)"; mkdir -p "$OLD"; cp -p runner.mjs markets.mjs corefix.mjs "$OLD/"
get() { curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/indicators/$1" -o "$1.new" || die "$1 did not download"; echo "$2  $1.new" | sha256sum -c --quiet || { rm -f "$1.new"; die "$1 did not match its checksum"; }; }
get runner.mjs d37f271f2fc37a0047da936d2e830a50d9703d7225a78757422d11d757ed1f57
get markets.mjs 1f74a7a7aa50139a84f1fec0294767b256f4be6ff0d945bb9282efa8f6fe5c67
get corefix.mjs c28aa94464a581ec2f3a2e44a37800e889833b0fbf93f1840f6e6618a07c3be2
mv runner.mjs.new runner.mjs; mv markets.mjs.new markets.mjs; mv corefix.mjs.new corefix.mjs
ok "files checked (the old ones are in $OLD)"

SITE_HOST=$(grep -oP '^SITE_HOST=\K.*' .env)
up() {                                             # build, start, and wait until the runner's page is open
  docker compose build -q runner >/tmp/entekhab-markets.log 2>&1 || { tail -5 /tmp/entekhab-markets.log; return 1; }
  docker compose up -d --no-deps --force-recreate runner >>/tmp/entekhab-markets.log 2>&1 || { tail -5 /tmp/entekhab-markets.log; return 1; }
  for _ in $(seq 1 36); do [ -n "$(docker logs entekhab-indicators 2>&1 | grep 'runner page open' || true)" ] && return 0; sleep 5; done
  docker logs --tail 15 entekhab-indicators 2>&1; return 1
}
say "2/3 start (about a minute; the site shows the last results meanwhile)"
if up; then ok "$(docker logs entekhab-indicators 2>&1 | grep 'runner page open' | tail -1 | cut -c21-)"
else
  echo "[!!] the new version did not start; putting the old one back"
  cp -p "$OLD/runner.mjs" "$OLD/markets.mjs" "$OLD/corefix.mjs" .; up && die "the old version is running again; nothing changed" || die "the old version did not start either: send this output to Claude"
fi

say "3/3 check (up to 3 minutes)"
A="https://$SITE_HOST/v1"
for q in FX_EURUSD:1h FX_EURUSD:4h BTC_F1:1h IR_SFSIMIN:1d; do curl -fs -m 10 "$A/ind/kurdistan-roj?s=${q%%:*}&tf=${q##*:}" >/dev/null 2>&1 || true; done
for _ in $(seq 1 18); do
  N=0; for q in FX_EURUSD:1h FX_EURUSD:4h BTC_F1:1h IR_SFSIMIN:1d; do curl -fs -m 10 "$A/ind/kurdistan-roj?s=${q%%:*}&tf=${q##*:}" >/dev/null 2>&1 && N=$((N+1)); done
  [ "$N" = 4 ] && break; sleep 10
done
[ "$N" = 4 ] && ok "EURUSD 1h and 4h, the bitcoin future 1h and a silver fund 1d answer" || echo "[!!] $N of 4 checks answered so far; the rest may still be in the queue"
say "Kurdistani Mokri Strategy on its long history (up to 4 minutes)"
for _ in $(seq 1 24); do
  [ "$(curl -fs -m 10 "$A/state" 2>/dev/null | jq -r '(.deep.last // []) | length' 2>/dev/null || echo 0)" -gt 0 ] 2>/dev/null && break; sleep 10
done
curl -fs -m 10 "$A/state" | jq -c '{main: .warm.ids, listed: .listed, memMB: .mem, strategy: {bars: .deep.min, last: .deep.last, why: .deep.why, ms: .deep.page.ms}}' || true
say "Kurdistan Roj on the long history (up to 6 minutes)"
for _ in $(seq 1 36); do
  R=$(curl -fs --compressed -m 10 "$A/scene/kurdistan-roj?s=BTC&tf=1h" 2>/dev/null | jq -r '[.T[]?.cells[]?.tx // empty] | map(select(test("PF|سود خالص"))) | join(" | ")' 2>/dev/null || true)
  case "$R" in *"PF —"*|"") sleep 10 ;; *) break ;; esac
done
echo "[..] Kurdistan Roj, BTCUSDT 1h: ${R:-no answer yet}"
echo "=== DONE markets ==="
