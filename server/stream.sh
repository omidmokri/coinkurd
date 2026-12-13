#!/usr/bin/env bash
# Entekhab: «نبرد من» (entekhab.net/battle) as a 24/7 live on the Coin_Kurd YouTube channel, sent from this server.
# What it does:
#   1. asks for the YouTube stream key (hidden while you paste it) and keeps it in a root-only file
#   2. fetches the stream files (checked by checksum) and builds the stream container
#   3. measures what this server can hold (picture size, smoothness, encoding) and picks the highest quality that holds
#   4. starts the live, checks it, and adds the helper command: entekhab-stream status|logs|restart|stop|start|key|bench
# The key is never printed. Nothing else on the server is changed.
set -Eeuo pipefail
COMMIT="5c2f99373027ce05c4a374badafc7c00e37ec4db"
DIR=/opt/entekhab/stream
KEYF=/etc/entekhab/youtube-key
SUID=10902
LOG=/var/log/entekhab-stream-setup.log
exec > >(tee -a "$LOG") 2>&1
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
command -v jq >/dev/null || die "jq is missing (run stage 1 first)"
echo "=== Entekhab 24/7 YouTube live of the battle page — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
CORES=$(nproc); MEM_MB=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)
echo "this server: ${CORES} cores, ${MEM_MB} MB memory free now"
[ "$MEM_MB" -ge 1500 ] || die "less than 1.5 GB memory free; the stream needs about 2 GB"

say "1/5 YouTube stream key"
getent passwd "$SUID" >/dev/null || useradd -r -u "$SUID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-stream
mkdir -p /etc/entekhab; chmod 711 /etc/entekhab
if [ -s "$KEYF" ] && [ "${1:-}" != "--new-key" ]; then
  ok "a stream key is already saved (run with --new-key to replace it)"
else
  K=""
  for t in 1 2 3; do
    read -rsp "Paste the YouTube stream key and press Enter (it stays hidden): " K </dev/tty; echo
    K=$(printf '%s' "$K" | tr -d '[:space:]')
    [[ "$K" =~ ^[A-Za-z0-9_-]{8,64}$ ]] && break
    echo "[..] that does not look like a stream key (letters, digits and dashes only); try again"; K=""
  done
  [ -n "$K" ] || die "no stream key"
  umask 077; printf '%s' "$K" > "$KEYF.new"; unset K
  chown root:"$SUID" "$KEYF.new"; chmod 640 "$KEYF.new"; mv "$KEYF.new" "$KEYF"; umask 022
  ok "stream key saved in $KEYF (root and the stream only)"
fi

say "2/5 stream files"
mkdir -p "$DIR"; cd "$DIR"
get() { curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/stream/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get stream.mjs 2a58821aba55931c1ae00323750cbee387c274e9f745480726c09ad3dcc630d0
get overlay.js 35cccfee4b7601b5757ec0f999609f8085e61a92e146b4bce3167f24453b0143
get Dockerfile 6a6415eee0afffc964a6b86a5617ddfc12735996d55421ff294c32ab1e48931f
get docker-compose.yml 1c20f4e60092994385cad614b450b86994b26113baebf52df04155b735aab330
ok "files checked"
[ -f .env ] || : > .env
say "building the stream container (first time takes a few minutes)"
docker compose build -q stream >/dev/null || die "build failed"
ok "built"

say "3/5 measuring what this server can hold (about 1 minute per try)"
bench() {  # $1 width $2 height $3 kbps $4 preset
  docker run --rm --shm-size 1g --read-only --tmpfs /tmp:size=2g,mode=1777 --user "$SUID:$SUID" --cap-drop ALL \
    --security-opt no-new-privileges:true -e MODE=bench -e GL=llvmpipe -e WIDTH="$1" -e HEIGHT="$2" -e VBITRATE="$3" -e PRESET="$4" \
    -e 'PAGE_URL=https://entekhab.net/battle/?stream=1&reload=0' entekhab-stream:1 2>/dev/null | sed -n 's/^#bench //p' | tail -1
}
pick() {  # prints: width height kbps preset pagefps
  local W=$1 H=$2 B=$3 P=$4 r pf ef
  r=$(bench "$W" "$H" "$B" "$P"); [ -n "$r" ] || { echo "0 0 0 x 0"; return; }
  pf=$(jq -r '.pageFpsEncoding' <<<"$r"); ef=$(jq -r '.encodeFps' <<<"$r")
  echo "     ${W}x${H} ${B}k ${P}: page ${pf} fps while sending, encoder ${ef} fps, price: $(jq -r '.price' <<<"$r")" >&2
  if awk "BEGIN{exit !($ef < 28)}"; then
    [ "$P" = veryfast ] && { pick "$W" "$H" "$B" superfast; return; }
    [ "$P" = superfast ] && { pick "$W" "$H" "$B" ultrafast; return; }
  fi
  echo "$W $H $B $P $pf $ef"
}
read -r W H B P PF EF < <(pick 1920 1080 8000 veryfast)
[ "$W" != 0 ] || die "the test run did not start; see: docker logs (or run again)"
if awk "BEGIN{exit !($PF >= 26 && $CORES >= 8)}"; then
  read -r W2 H2 B2 P2 PF2 EF2 < <(pick 2560 1440 16000 veryfast)
  if awk "BEGIN{exit !($PF2 >= 24 && $EF2 >= 28)}"; then W=$W2; H=$H2; B=$B2; P=$P2; PF=$PF2; EF=$EF2; fi
elif awk "BEGIN{exit !($PF < 12)}"; then
  read -r W2 H2 B2 P2 PF2 EF2 < <(pick 1280 720 4500 veryfast)
  if awk "BEGIN{exit !($PF2 >= $PF * 1.3 && $EF2 >= 28)}"; then W=$W2; H=$H2; B=$B2; P=$P2; PF=$PF2; EF=$EF2; fi
fi
awk "BEGIN{exit !($EF >= 27)}" || die "this server can't encode the picture fast enough (encoder ${EF} fps)"
ok "chosen: ${W}x${H}, 30 fps sent, ${B} kbps, preset ${P}; the 3D scene itself moves at about ${PF} fps on this server"
SMEM=3g; [ "$MEM_MB" -lt 4000 ] && SMEM=2g
cat > .env <<EOF
WIDTH=$W
HEIGHT=$H
FPS=30
VBITRATE=$B
PRESET=$P
GL=llvmpipe
PAGE_URL=https://entekhab.net/battle/?stream=1
STREAM_MEM=$SMEM
EOF
chmod 644 .env

say "4/5 going live"
docker compose up -d --force-recreate stream >/dev/null
for i in $(seq 1 24); do
  sleep 5
  st=$(docker inspect -f '{{.State.Status}}' entekhab-stream 2>/dev/null || echo none)
  [ "$st" = running ] || { docker logs --tail 20 entekhab-stream 2>&1; die "the stream container stopped"; }
  docker logs entekhab-stream 2>&1 | grep -q '#state' && break
done
docker logs --tail 6 entekhab-stream 2>&1 | sed 's/^/     /'
docker logs entekhab-stream 2>&1 | grep -q '#state page' || die "no report from the stream after 2 minutes; check: entekhab-stream logs"
docker logs entekhab-stream 2>&1 | grep -q 'sending stopped' && echo "[..] YouTube refused the first try; check the key with: entekhab-stream key"
ok "sending to YouTube"

say "5/5 helper command"
cat > /usr/local/bin/entekhab-stream <<'EOF'
#!/usr/bin/env bash
cd /opt/entekhab/stream || exit 1
case "${1:-status}" in
  status)  docker ps --filter name=entekhab-stream --format '{{.Names}}  {{.Status}}'; docker logs entekhab-stream 2>&1 | grep -E '#start|#state|#warn|#fatal' | tail -5 ;;
  logs)    docker logs --tail 60 entekhab-stream 2>&1 ;;
  restart) docker compose restart stream ;;
  stop)    docker compose stop stream ;;
  start)   docker compose up -d stream ;;
  key)     [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }; read -rsp "Paste the new YouTube stream key (hidden): " K </dev/tty; echo
           K=$(printf '%s' "$K" | tr -d '[:space:]'); [[ "$K" =~ ^[A-Za-z0-9_-]{8,64}$ ]] || { echo "not a stream key"; exit 1; }
           umask 077; printf '%s' "$K" > /etc/entekhab/youtube-key.new; unset K; chown root:10902 /etc/entekhab/youtube-key.new
           chmod 640 /etc/entekhab/youtube-key.new; mv /etc/entekhab/youtube-key.new /etc/entekhab/youtube-key; docker compose restart stream ;;
  *)       echo "use: entekhab-stream status|logs|restart|stop|start|key" ;;
esac
EOF
chmod 755 /usr/local/bin/entekhab-stream
ok "done. In YouTube Studio > Go live the picture shows in a few seconds. Check any time: entekhab-stream status"
