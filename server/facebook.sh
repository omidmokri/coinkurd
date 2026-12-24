#!/usr/bin/env bash
# Entekhab TV on the Facebook Page Entekhab.net, next to the YouTube live, on server KO.
# Author: Omid Dabbaghchi Mokri
# What it does: 1) checks that the YouTube live is running and offers its copy  2) fetches three files, checked by checksum
# 3) measures the copy for 20 seconds, sending nothing anywhere  4) starts the service, switched OFF.
# Nothing goes to Facebook until `entekhab-facebook setup` has saved the Page key and the Page has 100 followers.
# The YouTube and Instagram lives are not restarted and none of their files is changed.
set -Eeuo pipefail
COMMIT="d4aaf369dd80a68192068e4fa3b715f221215353"
DIR=/opt/entekhab/facebook
ok()  { echo "[OK] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
echo "=== Entekhab TV on Facebook, $(date -u '+%F %H:%M UTC'), $(hostname) ==="
for c in docker python3 curl systemctl; do command -v $c >/dev/null || die "$c is missing"; done
[ "$(docker inspect -f '{{.State.Running}}' entekhab-stream 2>/dev/null)" = true ] || die "the YouTube live is not running on this server; is this KO?"
docker exec entekhab-stream grep -q RELAY_PORT /app/stream.mjs || die "the YouTube container is an older one without the copy; tell Claude"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
get() { curl -fsSL --retry 3 "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/facebook/$1" -o "$T/$1"; echo "$2  $T/$1" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get live.py aaedad05ea27047be00a0334593827b3ea89cf71f25523871b9b533833116c08
get entekhab-facebook 787367b7e071c500323d891b796cb93cd23e219876861aebe24c9e68dee6a4d5
get entekhab-facebook.service 4e9b9eaae705fc7e29f6c9e6f536263f5fbad7592012aaaa0f665fd202e3bb5a
ok "files checked"
install -d -m 755 /opt/entekhab "$DIR"; [ -d /etc/entekhab ] || install -d -m 711 /etc/entekhab; install -d -m 700 /etc/entekhab/facebook
install -m 644 "$T/live.py" "$DIR/live.py"
install -m 755 "$T/entekhab-facebook" /usr/local/bin/entekhab-facebook
install -m 644 "$T/entekhab-facebook.service" /etc/systemd/system/entekhab-facebook.service
systemctl daemon-reload
systemctl is-active --quiet entekhab-facebook && systemctl restart entekhab-facebook
entekhab-facebook check || die "the copy could not be read; nothing was started"
systemctl enable --now entekhab-facebook >/dev/null 2>&1
sleep 3; systemctl is-active --quiet entekhab-facebook || { journalctl -u entekhab-facebook -n 10 --no-pager -o cat; die "the service did not start"; }
entekhab-facebook status
ok "installed. YouTube was not touched. Next, once: entekhab-facebook setup"
