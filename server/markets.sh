#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# entekhab.net indicators on Omid's own server (Contabo): his main indicators on every market of the site, on 15 minutes,
# 1 hour, 4 hours and the day. Replaces only the runner's own three files and starts the runner again; the trade bot, the
# backtest, the web door and the ODM helper are left as they are. Starting it again also reads the vault's list anew, so a
# script saved there since the last start joins in. If the new version does not come up, the old one is put back.
# Indicator code stays in the vault; nothing here reads or stores it.
set -Eeuo pipefail
COMMIT="4e99850b4d51c33bb366395ce375d5dde8acbdd6"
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
get runner.mjs 0ce13e6452b7c00447adcbb4ef599c5d53c350fe1d627ef40d0c9f49fced3ad7
get markets.mjs 1f74a7a7aa50139a84f1fec0294767b256f4be6ff0d945bb9282efa8f6fe5c67
get corefix.mjs 207c094e14ab36b6bf2b7e23fa7eebfae265239e98346b0438c7c24df4cf3de1
mv runner.mjs.new runner.mjs; mv markets.mjs.new markets.mjs; mv corefix.mjs.new corefix.mjs
ok "files checked (the old ones are in $OLD)"

SITE_HOST=$(grep -oP '^SITE_HOST=\K.*' .env)
up() {                                             # build, start, and wait until the runner's page is open
  docker compose build -q runner >/tmp/entekhab-markets.log 2>&1 || { tail -5 /tmp/entekhab-markets.log; return 1; }
  docker compose up -d --no-deps --force-recreate runner >>/tmp/entekhab-markets.log 2>&1 || { tail -5 /tmp/entekhab-markets.log; return 1; }
  for _ in $(seq 1 36); do [ -n "$(docker logs entekhab-indicators 2>&1 | grep 'runner page open' || true)" ] && return 0; sleep 5; done
  docker logs --tail 15 entekhab-indicators 2>&1; return 1
}
T0=$(date +%s)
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
say "Omid's four scripts with trades: a new result of each on BTC 1h (up to 12 minutes)"
MAIN="kurdistani-mokri-strategy kurdistan-roj kurdistan-omid-d-mokri kurdistan-roj-rsi"
ran() { curl -fs -m 10 "$A/ind/$1?s=BTC&tf=1h" 2>/dev/null | jq -r '.ran // 0' 2>/dev/null || echo 0; }
for _ in $(seq 1 48); do
  L=""; for id in $MAIN; do r=$(ran "$id"); [ "${r:-0}" -gt "$T0" ] 2>/dev/null || L="$L $id"; done
  [ -z "$L" ] && break; sleep 15
done
for id in $MAIN; do case " $L " in *" $id "*) echo "[!!] $id: no new result yet";; *) ok "$id: new result";; esac; done
if [ "$(wc -w <<<"$L")" -ge 3 ]; then             # it does not work out his scripts: the version before this one comes back
  echo "[!!] putting back $OLD"; cp -p "$OLD/runner.mjs" "$OLD/markets.mjs" "$OLD/corefix.mjs" .; up && echo "[!!] the older version is running again" || echo "[!!] the older version did not start"
else
  say "Kurdistani Mokri Strategy on the 9 coins of the group's signals, 15 minutes and 1 hour (up to 12 minutes)"
  F='[(.deep.sig["15m"] // [0,9])[0], (.deep.sig["1h"] // [0,9])[0]] | add'
  for _ in $(seq 1 48); do [ "$(curl -fs -m 10 "$A/state" 2>/dev/null | jq -r "$F" 2>/dev/null || echo 0)" -ge 18 ] 2>/dev/null && break; sleep 15; done
  curl -fs -m 10 "$A/state" | jq -r '.deep.sig // {} | to_entries[] | (if .value[0] == .value[1] then "[OK] " else "[..] " end) + .key + ": " + (.value[0]|tostring) + " of " + (.value[1]|tostring) + " are fresh"' || true
fi
curl -fs -m 10 "$A/state" | jq -c '{main: .warm.ids, listed: .listed, memMB: .mem, strategy: {helpers: .deep.helpers, waiting: .deep.wait, openBar: .deep.open, bars: .deep.min, last: .deep.last[-3:], why: .deep.why, ms: .deep.page.ms, notRun: [(.deep.page.errs // [])[] | [.[0], .[1].k]]}}' || true
echo "=== DONE markets ==="
