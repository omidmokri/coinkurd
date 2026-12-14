#!/usr/bin/env bash
# Entekhab: switch the 24/7 YouTube live on this server from «نبرد من» to «تلویزیون انتخاب» (entekhab.net/tv/).
# The stream key, the picture size and the encoder settings stay as stream.sh chose them; nothing of the battle is deleted.
# Back to the battle any time:  entekhab-stream program battle     · to the TV again:  entekhab-stream program tv
set -Eeuo pipefail
COMMIT="683b0ecb1edf831fd8964efb9a2005e8635085e5"
DIR=/opt/entekhab/stream
TV_URL='https://entekhab.net/tv/?stream=1'
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -s /etc/entekhab/youtube-key ] || die "no saved stream key on this server (run stream.sh first)"
[ -f "$DIR/.env" ] || die "the stream is not installed here (run stream.sh first)"
echo "=== Entekhab TV on YouTube — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
cd "$DIR"

say "1/4 new stream files"
get() { curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/stream/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; }
get stream.mjs 47c40bb3ec72104886ee88d40bb55bf7763db174bc4382dfd6d17af5125bb330
get overlay.js c5f8b2db7597582041daebd938d2178ce998296baea24493cf22a86b9b69ae02
ok "files checked"
docker compose build -q stream >/dev/null || die "build failed"
ok "built"

say "2/4 settings (the battle's own address is kept for 'program battle')"
grep -q '^BATTLE_URL=' .env || { B=$(sed -n 's/^PAGE_URL=//p' .env | tail -1); case "$B" in *"/battle/"*) ;; *) B='https://entekhab.net/battle/?stream=1';; esac; echo "BATTLE_URL=$B" >> .env; }
sed -i '/^PAGE_URL=/d' .env; echo "PAGE_URL=$TV_URL" >> .env
ok "the live now shows $TV_URL"

say "3/4 going live"
docker compose up -d --force-recreate stream >/dev/null
for i in $(seq 1 30); do
  sleep 5
  st=$(docker inspect -f '{{.State.Status}}' entekhab-stream 2>/dev/null || echo none)
  [ "$st" = running ] || { docker logs --tail 20 entekhab-stream 2>&1; die "the stream container stopped"; }
  docker logs --since 3m entekhab-stream 2>&1 | grep -q '#state' && break
done
docker logs --tail 4 entekhab-stream 2>&1 | sed 's/^/     /'
docker logs --since 3m entekhab-stream 2>&1 | grep -q '#state page' || die "no report from the stream after 2.5 minutes; check: entekhab-stream logs"
ok "sending to YouTube"

say "4/4 helper command"
cat > /usr/local/bin/entekhab-stream <<'EOF'
#!/usr/bin/env bash
cd /opt/entekhab/stream || exit 1
case "${1:-status}" in
  status)  docker ps --filter name=entekhab-stream --format '{{.Names}}  {{.Status}}'; echo "page: $(sed -n 's/^PAGE_URL=//p' .env | tail -1)"
           docker logs entekhab-stream 2>&1 | grep -E '#start|#state|#warn|#fatal' | tail -5
           echo "processor: $(nproc) cores · load $(cut -d' ' -f1-3 /proc/loadavg)"; docker stats --no-stream --format '{{.CPUPerc}} {{.Name}}' | sort -rn | head -5 ;;
  logs)    docker logs --tail 60 entekhab-stream 2>&1 ;;
  restart) docker compose restart stream ;;
  stop)    docker compose stop stream ;;
  start)   docker compose up -d stream ;;
  program) [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
           case "${2:-}" in
             tv)     U='https://entekhab.net/tv/?stream=1' ;;
             battle) U=$(sed -n 's/^BATTLE_URL=//p' .env | tail -1); [ -n "$U" ] || U='https://entekhab.net/battle/?stream=1' ;;
             *)      echo "use: entekhab-stream program tv|battle"; exit 1 ;;
           esac
           sed -i '/^PAGE_URL=/d' .env; echo "PAGE_URL=$U" >> .env; docker compose up -d --force-recreate stream >/dev/null && echo "live now shows: $U" ;;
  key)     [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }; read -rsp "Paste the new YouTube stream key (hidden): " K </dev/tty; echo
           K=$(printf '%s' "$K" | tr -d '[:space:]'); [[ "$K" =~ ^[A-Za-z0-9_-]{8,64}$ ]] || { echo "not a stream key"; exit 1; }
           umask 077; printf '%s' "$K" > /etc/entekhab/youtube-key.new; unset K; chown root:10902 /etc/entekhab/youtube-key.new
           chmod 640 /etc/entekhab/youtube-key.new; mv /etc/entekhab/youtube-key.new /etc/entekhab/youtube-key; docker compose restart stream ;;
  *)       echo "use: entekhab-stream status|logs|restart|stop|start|program tv|battle|key" ;;
esac
EOF
chmod 755 /usr/local/bin/entekhab-stream
ok "done. Check any time: entekhab-stream status"
