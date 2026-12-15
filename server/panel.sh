#!/usr/bin/env bash
# Entekhab: installs the upright 9:16 phone panel (off) and the 'entekhab-stream bench' measurement on the YouTube live server.
# Nothing changes on air: the live keeps running as it is. Then:  entekhab-stream bench  (YouTube pauses ~3 minutes, then starts again)
set -Eeuo pipefail
COMMIT="00fcef27cd30ffbd9832c4070e0fc718624e575e"
DIR=/opt/entekhab/stream
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -s /etc/entekhab/youtube-key ] || die "no saved stream key on this server (this is not the YouTube live server)"
[ -f "$DIR/.env" ] || die "the stream is not installed here (this is not the YouTube live server)"
echo "=== Entekhab phone panel — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
cd "$DIR"

say "1/2 new stream file and helper"
get() { curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/stream/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get stream.mjs 7f738960511a9f96cfeffa4014bcb0e7097dffba1439b76d926b45c274dbff46
get entekhab-stream.sh 9dc73bbb0dbf22368dabe21ff4761f7a7c71eedaed03bad362b827bb2e1289ea
mv stream.mjs.new stream.mjs
ok "files checked"
docker compose build -q stream >/dev/null 2>&1 || die "build failed"
ok "built (the live on air is untouched)"

say "2/2 helper command"
install -m 755 entekhab-stream.sh.new /usr/local/bin/entekhab-stream; rm -f entekhab-stream.sh.new
ok "done. Measure the cost: entekhab-stream bench"
