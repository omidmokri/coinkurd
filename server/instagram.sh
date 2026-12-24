#!/usr/bin/env bash
# The market report on instagram.com/coin_kurd (once a day) and Entekhab's Facebook Page (morning and evening), from Omid's own server (Contabo),
# through his free Buffer account — Author: Omid Dabbaghchi Mokri.
# Installs server/instagram: one small Python service with no open port. It asks for one thing, the Buffer key; the key
# is not shown while you paste it and is kept only in /etc/entekhab/instagram/token (root and this service).
# Then it tries everything with a real report except the last step: nothing appears on Instagram or Facebook.
#   bash instagram.sh        install and test; automatic posting stays off
#   bash instagram.sh on     the same, and turn automatic posting on if every test passed
# Run again any time: Enter keeps the saved key. A Facebook Page connected later is added by:  entekhab-instagram check
set -euo pipefail
COMMIT="94eb69c08f1c0b9ea3d1bc6fb994836c4cb28544"; SAMPLE="24b41b644211733ebe414303fb668e05380f0295"
DIR=/opt/entekhab/instagram; BOT=/opt/entekhab/tgbot/data; CFG=/etc/entekhab/instagram; IGID=10902; BUID=10901
say(){ echo; echo "== $*"; }; ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-instagram.lock; flock -n 9 || die "another install is running"
echo "=== Entekhab picture report → Instagram and Facebook — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/5 what this needs"
command -v docker >/dev/null || die "Docker is missing"
[ -d "$BOT" ] || die "the Telegram bot is not on this server ($BOT is missing)"
docker inspect -f '{{.State.Running}}' entekhab-tgbot 2>/dev/null | grep -q true || die "the Telegram bot is not running (entekhab-tgbot status)"
ok "the Telegram bot runs here"

say "2/5 the Buffer key"
install -d -m 711 /etc/entekhab
getent passwd "$IGID" >/dev/null || useradd -r -u "$IGID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-instagram
install -d -m 750 -o root -g "$IGID" "$CFG"
[ -r /dev/tty ] && { exec 3</dev/tty; } 2>/dev/null || exec 3<&0
echo "paste the key and press Enter (nothing shows while you paste)$([ -s "$CFG/token" ] && echo '; only Enter keeps the saved one')"
KEY=""; read -rs KEY <&3 || true; KEY=$(printf '%s' "$KEY" | tr -d '[:space:]')
if [ -n "$KEY" ]; then
  [[ "$KEY" =~ ^[A-Za-z0-9._~+/=-]{20,600}$ ]] || die "that is not a Buffer key"
  (umask 077; printf '%s' "$KEY" > "$CFG/token.new"); chown "root:$IGID" "$CFG/token.new"; chmod 640 "$CFG/token.new"; mv "$CFG/token.new" "$CFG/token"
fi
unset KEY; [ -s "$CFG/token" ] || die "no key yet"
ok "key saved"

say "3/5 files"
install -d -m 755 -o "$BUID" -g "$BUID" "$BOT/instagram" "$BOT/instagram/bot"
install -d -m 755 -o "$IGID" -g "$IGID" "$BOT/instagram/poster"
mkdir -p "$DIR"; cd "$DIR"
get(){ curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/instagram/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; chmod 644 "$1"; }
get instagram.py b992c9ebbf4ca541f1cc86e1aea43c25f1b17df6bb82fb24df3802e647154b0c
get docker-compose.yml 338f0a340d73c3d63538861079ecc4e7c341fa87d05ccf509e7714d9093bf8b3
echo "IG_SAMPLE=$SAMPLE" > .env
cat > /usr/local/bin/entekhab-instagram <<'HLP'
#!/usr/bin/env bash
# entekhab-instagram: status | on | off | check | logs   (Omid Dabbaghchi Mokri)
S=/etc/entekhab/instagram/on; P=(docker exec entekhab-instagram python -I /app/instagram.py)
case "${1:-status}" in
  status) docker ps --filter name=entekhab-instagram --format '{{.Names}}: {{.Status}}'; "${P[@]}" status ;;
  on)     [ -e "$S" ] || install -m 640 -g 10902 /dev/null "$S"; echo "automatic posting is ON, from the next report" ;;
  off)    rm -f "$S"; echo "automatic posting is OFF" ;;
  check)  "${P[@]}" check ;;
  logs)   docker logs --tail 40 entekhab-instagram ;;
  *)      echo "entekhab-instagram status | on | off | check | logs" ;;
esac
HLP
chmod 755 /usr/local/bin/entekhab-instagram
ok "files checked"

say "4/5 start"
docker compose up -d --force-recreate --remove-orphans >/tmp/instagram-up.log 2>&1 || { tail -20 /tmp/instagram-up.log; die "start failed"; }
sleep 3; docker inspect -f '{{.State.Running}}' entekhab-instagram | grep -q true || { docker logs --tail 15 entekhab-instagram; die "the service stopped"; }
ok "service started"

say "5/5 test with a real report, without publishing (up to a few minutes)"
entekhab-instagram check || { entekhab-instagram off; die "the test did not pass, so nothing will be posted"; }
if [ "${1:-}" = on ]; then entekhab-instagram on; else echo "automatic posting stays as it was; to turn it on:  entekhab-instagram on"; fi
echo; echo "=== DONE ==="; entekhab-instagram status
