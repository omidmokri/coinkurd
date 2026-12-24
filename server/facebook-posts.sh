#!/usr/bin/env bash
# The scheduled posts of the Facebook Page Entekhab.net, handed over from server KO.
# Author: Omid Dabbaghchi Mokri
# What it does: 1) fetches the program, the plan and 56 pictures, all checked by checksum  2) puts them in place with an
# hourly timer that is OFF. Nothing goes to Facebook until `entekhab-posts on`, which needs the Page key that
# `entekhab-facebook setup` saves. The lives are not touched. Run again any time: it only replaces its own files.
set -Eeuo pipefail
COMMIT="500ab0724fe65c0c85a7faa3cddd11d2e6d32c11"
DIR=/opt/entekhab/facebook-posts; CFG=/etc/entekhab/facebook-posts
RAW="https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/facebook-posts"
ok()  { echo "[OK] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
echo "=== Facebook posts, $(date -u '+%F %H:%M UTC'), $(hostname) ==="
for c in python3 curl systemctl sha256sum; do command -v $c >/dev/null || die "$c is missing"; done
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; mkdir "$T/pictures"
get() { curl -fsSL --retry 3 "$RAW/$1" -o "$T/$1"; echo "$2  $T/$1" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get posts.py 94bd83c7a9ba110ca244671e1cb48d3631e1d7a4774e51dcec3fb0b2a62b71c5
get plan.json b3c84934d13f3008401d69786e4cace9d15107abc3a4d81faec7b09985f62be0
get entekhab-posts 59e0d9483b8195403bd6c14a1dc3ae45c3e32a5df594c3e7819110562f3efc0a
get entekhab-posts.service 10f1111e778e8f9c1cd1795dea897621d2e14d6d35feef9be07fa58008d6950a
get entekhab-posts.timer 9589e46551de80a95a2e3d0416f122b75d30eab40bdc37bc3c6c09b6061c482f
python3 -I - "$T/plan.json" > "$T/list" <<'PY'
import json, re, sys
for p in json.load(open(sys.argv[1], encoding='utf-8')):
    if not p.get('suite'):
        assert re.fullmatch(r'[\w-]+\.jpg', p['img'])
        print(p['sha'], p['img'])
PY
while read -r sum name; do get "pictures/$name" "$sum"; done < "$T/list"
ok "files checked: $(wc -l < "$T/list") pictures"
[ -d /etc/entekhab ] || install -d -m 711 /etc/entekhab
install -d -m 755 /opt/entekhab "$DIR" "$DIR/pictures"; install -d -m 700 "$CFG"
rm -f "$DIR"/pictures/*.jpg; install -m 644 "$T"/pictures/*.jpg "$DIR/pictures/"
install -m 644 "$T/posts.py" "$T/plan.json" "$DIR/"
install -m 755 "$T/entekhab-posts" /usr/local/bin/entekhab-posts
install -m 644 "$T/entekhab-posts.service" "$T/entekhab-posts.timer" /etc/systemd/system/
systemctl daemon-reload
entekhab-posts check
entekhab-posts status
ok "installed. Switch it on: entekhab-posts on"
