#!/usr/bin/env bash
# Entekhab: «نبرد من» (entekhab.net/battle) as a 24/7 live on the Coin_Kurd YouTube channel, sent from this server.
# What it does:
#   1. asks for the YouTube stream key (hidden while you paste it) and keeps it in a root-only file
#   2. fetches the stream files (checked by checksum) and builds the stream container
#   3. measures what this server can hold (picture size, smoothness, encoding) and picks the highest quality that holds
#   4. starts the live, checks it, and adds the helper command: entekhab-stream status|logs|restart|stop|start|key|bench
# The key is never printed. Nothing else on the server is changed.
set -Eeuo pipefail
COMMIT="15cb4f2d030b8b67aca3e957ac8d0d82509f62bd"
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
get stream.mjs 857a13789a3805c26baf4dae5bb553fb114f3ee0bccab3d01a6743015246f767
get overlay.js 8681ed9347d72d938433ab4a838114904e5d3400e04ef8ff6601aa1d22fa126a
get Dockerfile 6a6415eee0afffc964a6b86a5617ddfc12735996d55421ff294c32ab1e48931f
get docker-compose.yml 77c6f5899e9e98c569d70d3a8856d55902dcf26db2d1483c69b80a0452a77966
ok "files checked"
[ -f .env ] || : > .env
say "building the stream container (first time takes a few minutes)"
docker compose build -q stream >/dev/null || die "build failed"
ok "built"

say "3/5 measuring what this server can hold (about 1 minute per try)"
diag() {
  echo "     processor: $(nproc) cores · $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2- | sed 's/^ *//') · load $(cut -d' ' -f1-3 /proc/loadavg)"
  read -r _ u n s i w q sq st _ < /proc/stat; sleep 2; read -r _ u2 n2 s2 i2 w2 q2 sq2 st2 _ < /proc/stat
  T=$(( (u2+n2+s2+i2+w2+q2+sq2+st2) - (u+n+s+i+w+q+sq+st) )); [ "$T" -gt 0 ] && echo "     busy $(( 100*((u2+n2+s2+q2+sq2)-(u+n+s+q+sq))/T ))% · stolen by the host $(( 100*(st2-st)/T ))%"
  docker stats --no-stream --format '{{.CPUPerc}} {{.Name}}' 2>/dev/null | sort -rn | head -5 | sed 's/^/     /' || true
}
diag
docker compose stop stream >/dev/null 2>&1 || true   # the old stream would share the processor with the measurement
bench() {  # $1 width $2 height $3 kbps $4 preset $5 extra page options $6 render scale
  docker run --rm --cpu-shares 8192 --shm-size 1g --read-only --tmpfs /tmp:size=2g,mode=1777 --user "$SUID:$SUID" --cap-drop ALL \
    --security-opt no-new-privileges:true -e MODE=bench -e GL=llvmpipe -e WIDTH="$1" -e HEIGHT="$2" -e VBITRATE="$3" -e PRESET="$4" \
    -e RENDER_SCALE="$6" -e "PAGE_URL=https://entekhab.net/battle/?stream=1&reload=0$5" entekhab-stream:1 2>/dev/null | sed -n 's/^#bench //p' | tail -1
}
pick() {  # $1-$4 as bench, $5 extra page options, $6 render scale; prints: width height kbps preset scenefps encoderfps extra scale
  local W=$1 H=$2 B=$3 P=$4 X=${5:-} S=${6:-1} r pf ef
  r=$(bench "$W" "$H" "$B" "$P" "$X" "$S"); [ -n "$r" ] || { echo "0 0 0 x 0 0 - 1"; return; }
  pf=$(jq -r '.pageFpsEncoding' <<<"$r"); ef=$(jq -r '.encodeFps' <<<"$r")
  echo "     ${W}x${H} ${B}k ${P}${X:+, light view (drawn at ${S}x)}: scene ${pf} fps while sending, encoder ${ef} fps, price: $(jq -r '.price' <<<"$r")" >&2
  if awk "BEGIN{exit !($ef < 28)}"; then
    [ "$P" = veryfast ] && { pick "$W" "$H" "$B" superfast "$X" "$S"; return; }
    [ "$P" = superfast ] && { pick "$W" "$H" "$B" ultrafast "$X" "$S"; return; }
  fi
  echo "$W $H $B $P $pf $ef ${X:--} $S"
}
# 720p (Omid's choice, Dec 13). The encoder starts on superfast to leave the processor to the scene. When the scene is slow,
# a light view is measured too: drawn smaller and enlarged to 720p, without smoke, dust and muzzle flashes. It is kept
# only when it is clearly smoother.
read -r W H B P PF EF X S < <(pick 1280 720 4500 superfast)
[ "$W" != 0 ] || die "the test run did not start; see: docker logs (or run again)"
if awk "BEGIN{exit !($PF < 20)}"; then
  read -r W2 H2 B2 P2 PF2 EF2 X2 S2 < <(pick 1280 720 4500 superfast '&fx=0' 0.6)
  if [ "$W2" != 0 ] && awk "BEGIN{exit !($PF2 >= $PF * 1.15 && $EF2 >= 27)}"; then W=$W2; H=$H2; B=$B2; P=$P2; PF=$PF2; EF=$EF2; X=$X2; S=$S2; fi
fi
[ "$X" = - ] && X=""
awk "BEGIN{exit !($EF >= 27)}" || die "this server can't encode the picture fast enough (encoder ${EF} fps)"
ok "chosen: ${W}x${H}, 30 fps sent, ${B} kbps, preset ${P}${X:+, light view}; the 3D scene itself moves at about ${PF} fps on this server"
SMEM=3g; [ "$MEM_MB" -lt 4000 ] && SMEM=2g
cat > .env <<EOF
WIDTH=$W
HEIGHT=$H
FPS=30
VBITRATE=$B
PRESET=$P
GL=llvmpipe
PAGE_URL=https://entekhab.net/battle/?stream=1$X
RENDER_SCALE=$S
STREAM_MEM=$SMEM
STREAM_CPU_SHARES=8192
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
  status)  docker ps --filter name=entekhab-stream --format '{{.Names}}  {{.Status}}'; docker logs entekhab-stream 2>&1 | grep -E '#start|#state|#warn|#fatal' | tail -5
           echo "processor: $(nproc) cores · load $(cut -d' ' -f1-3 /proc/loadavg)"; docker stats --no-stream --format '{{.CPUPerc}} {{.Name}}' | sort -rn | head -5 ;;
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
