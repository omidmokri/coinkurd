#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# entekhab.net indicators on Omid's own server (Contabo): his main indicators on every market of the site, the day and
# 4 hours of every coin first, then 2 hours, 1 hour and 15 minutes. Replaces only the runner's own three files and starts the runner again; the trade bot, the
# backtest, the web door and the ODM helper are left as they are. Starting it again also reads the vault's list anew, so a
# script saved there since the last start joins in. If the new version does not come up, the old one is put back.
# Indicator code stays in the vault; nothing here reads or stores it.
set -Eeuo pipefail
COMMIT="d3cf47bf006bd2379ed3baa7d21dfb5e012015d9"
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
get runner.mjs da506106c4ff75cc0c2cf3447a35240c64d17c1fc812ddb6c26b66d79f25db05
get markets.mjs 2e75e14cc76575e7c098227d968d5825cd12de25c0fd238a64fddcb768b1c7c6
get corefix.mjs f0aa24e3a2ac27542cb4bcc713d637377085c0b788f8e35da5a7b8fb2eff8479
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
say "Omid's four scripts with trades: a new long run of each on BTC 1h (up to 15 minutes)"
MAIN="kurdistani-mokri-strategy kurdistan-roj kurdistan-omid-d-mokri kurdistan-roj-rsi"
state() { curl -fs -m 15 "$A/state" 2>/dev/null; }
H=""; L="$MAIN"
for _ in $(seq 1 60); do
  K=$(state | jq -r '.deep.boots // {} | keys[]' 2>/dev/null || true); [ -z "$K" ] || H="$K"; L=""
  for id in $MAIN; do grep -qx -- "$id" <<<"$H" || L="$L $id"; done
  [ -z "$L" ] && break; sleep 15
done
for id in $MAIN; do case " $L " in *" $id "*) echo "[!!] $id on BTC 1h: not finished yet; the site keeps its last full result";; *) ok "$id on BTC 1h: finished a new long run";; esac; done
G=$(state | jq -r '.deep.good // {} | length' 2>/dev/null || echo 1); G=${G:-1}
if [ "$G" = 0 ]; then                             # not one long run finished: the version before this one comes back. A slow one that works stays
  state | jq -c '{mem, deep: (.deep | {good, wait, why, crash, last, active: [.page.active[]? | [.k, .left, .run]], slots: .page.slots, ms: .page.ms, notRun: [(.page.errs // [])[] | [.[0], .[1].k]]}), want: .want.r}' || true
  echo "[!!] putting back $OLD"; cp -p "$OLD/runner.mjs" "$OLD/markets.mjs" "$OLD/corefix.mjs" .; up && echo "[!!] the older version is running again" || echo "[!!] the older version did not start"
else
  say "Kurdistani Mokri Strategy on the 9 coins of the group's signals, 15 minutes (up to 12 minutes)"
  F='(.deep.sig["15m"] // [0,9])[0]'
  for _ in $(seq 1 48); do [ "$(curl -fs -m 10 "$A/state" 2>/dev/null | jq -r "$F" 2>/dev/null || echo 0)" -ge 9 ] 2>/dev/null && break; sleep 15; done
  curl -fs -m 10 "$A/state" | jq -r '.deep.sig // {} | to_entries[] | (if .value[0] == .value[1] then "[OK] " else "[..] " end) + .key + ": " + (.value[0]|tostring) + " of " + (.value[1]|tostring) + " are fresh"' || true
  curl -fs -m 10 "$A/state" | jq -r '.deep.look // {} | to_entries[] | "[OK] short looks " + .key + ": " + (.value[0]|tostring) + ", " + (.value[1]|tostring) + " s after the close on average, " + (.value[3]|tostring) + " new trades, " + (.value[4]|tostring) + " differed"' || true
  curl -fs -m 10 "$A/state" | jq -r '.warm.tiers // [] | .[] | "[..] " + .[0] + ": " + (.[1]|tostring) + " of " + (.[2]|tostring) + " results are new"' || true
  for q in IR_GFAYAR IR_GFMESGHAL IR_GFLOTUSS; do n=$(curl -fs -m 15 --compressed "$A/scene/kurdistan-roj?s=$q&tf=1d" 2>/dev/null | jq -r '(.x|length)-1' 2>/dev/null || echo 0); [ "${n:-0}" -ge 900 ] 2>/dev/null && ok "gold fund $q: $n days" || echo "[..] gold fund $q: ${n:-0} days so far; the rest is in the queue"; done
  curl -fs -m 10 "$A/state" | jq -r '.deep.fed // {} | to_entries[] | (if .value[0] == .value[1] then "[OK] " else "[..] " end) + "Kurdistan Eagle 2 " + .key + ": " + (.value[0]|tostring) + " of " + (.value[1]|tostring) + " coins are ready"' || true
fi
curl -fs -m 10 "$A/state" | jq -c '{main: .warm.ids, listed: .listed, memMB: .mem, checked: .deep.checked, strategy: {helpers: .deep.helpers, waiting: .deep.wait, openBar: .deep.open, bars: .deep.min, last: .deep.last[-3:], why: .deep.why, crash: .deep.crash, before: .deep.before, big: .big, peak: .deep.peak, ms: .deep.page.ms, lanes: .deep.page.lanes, notRun: [(.deep.page.errs // [])[] | [.[0], .[1].k]]}}' || true
echo "=== DONE markets ==="
