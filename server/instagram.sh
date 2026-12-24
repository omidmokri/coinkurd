#!/usr/bin/env bash
# The market report on instagram.com/coin_kurd (once a day) and Entekhab's Facebook Page (morning and evening), from Omid's own server (Contabo),
# through his free Buffer account — Author: Omid Dabbaghchi Mokri.
# Installs server/instagram: one small Python service with no open port. It asks for one thing, the Buffer key; the key
# is not shown while you paste it and is kept only in /etc/entekhab/instagram/token (root and this service).
# Then it only reads: does the key work, and are coin_kurd and the Facebook Page connected? Nothing is sent or published.
# The service is left ready, and still posts nothing: it takes only reports the bot marks as approved, and the bot marks
# none before Omid's own yes (PAGE_APPROVED and DAILY_APPROVED in scripts/bot_instagram.py).
# Run it in a terminal (ssh … -t). Run again any time: Enter keeps the saved key.
set -euo pipefail
COMMIT="1e4232d811153811e3efa1e65656b02c83e11153"; SAMPLE="24b41b644211733ebe414303fb668e05380f0295"
DIR=/opt/entekhab/instagram; BOT=/opt/entekhab/tgbot/data; CFG=/etc/entekhab/instagram; IGID=10902; BUID=10901
say(){ echo; echo "== $*"; }; ok(){ echo "[ok] $*"; }; die(){ echo "[!!] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-instagram.lock; flock -n 9 || die "another install is running"
echo "=== Entekhab market report for Instagram and Facebook — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/5 what this needs"
command -v docker >/dev/null || die "Docker is missing"
[ -d "$BOT" ] || die "the Telegram bot is not on this server ($BOT is missing)"
docker inspect -f '{{.State.Running}}' entekhab-tgbot 2>/dev/null | grep -q true || die "the Telegram bot is not running (entekhab-tgbot status)"
ok "the Telegram bot runs here"

say "2/5 a place for the key"
[ -t 0 ] && { exec 3</dev/tty; } 2>/dev/null || die "this needs a terminal so that the key stays hidden: run the ssh line with -t"
install -d -m 711 /etc/entekhab
getent passwd "$IGID" >/dev/null || useradd -r -u "$IGID" -U -M -d /nonexistent -s /usr/sbin/nologin entekhab-instagram
install -d -m 750 -o root -g "$IGID" "$CFG"
ok "/etc/entekhab/instagram: root and this service only"

say "3/5 files"
install -d -m 755 -o "$BUID" -g "$BUID" "$BOT/instagram" "$BOT/instagram/bot"
install -d -m 755 -o "$IGID" -g "$IGID" "$BOT/instagram/poster"
mkdir -p "$DIR"; cd "$DIR"
get(){ curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/instagram/$1" -o "$1.new"; echo "$2  $1.new" | sha256sum -c --quiet || die "$1 did not match its checksum"; mv "$1.new" "$1"; chmod 644 "$1"; }
get instagram.py a00b538cf5fd08428bb075e7b04cab3c2de0c16da51c9dddc5f26993a0bf8b2f
get docker-compose.yml 338f0a340d73c3d63538861079ecc4e7c341fa87d05ccf509e7714d9093bf8b3
echo "IG_SAMPLE=$SAMPLE" > .env
cat > /usr/local/bin/entekhab-instagram <<'HLP'
#!/usr/bin/env bash
# entekhab-instagram: status | on | off | link | check | logs   (Omid Dabbaghchi Mokri)
S=/etc/entekhab/instagram/on; P=(docker exec entekhab-instagram python -I /app/instagram.py)
case "${1:-status}" in
  status) docker ps --filter name=entekhab-instagram --format '{{.Names}}: {{.Status}}'; "${P[@]}" status ;;
  on)     [ -e "$S" ] || install -m 640 -g 10902 /dev/null "$S"; echo "automatic posting is ON, from the next report" ;;
  off)    rm -f "$S"; echo "automatic posting is OFF" ;;
  link)   "${P[@]}" link ;;
  check)  "${P[@]}" check ;;
  logs)   docker logs --tail 40 entekhab-instagram ;;
  *)      echo "entekhab-instagram status | on | off | link | check | logs" ;;
esac
HLP
chmod 755 /usr/local/bin/entekhab-instagram
ok "files checked"

say "4/5 start"
docker compose up -d --force-recreate --remove-orphans >/tmp/instagram-up.log 2>&1 || { tail -20 /tmp/instagram-up.log; die "start failed"; }
sleep 3; docker inspect -f '{{.State.Running}}' entekhab-instagram | grep -q true || { docker logs --tail 15 entekhab-instagram; die "the service stopped"; }
ok "service started"

say "5/5 the Buffer key"
put(){ (umask 077; printf '%s' "$1" > "$CFG/token.new"); chown "root:$IGID" "$CFG/token.new"; chmod 640 "$CFG/token.new"; mv "$CFG/token.new" "$CFG/token"; }
OLD=""; [ -s "$CFG/token" ] && OLD=$(cat "$CFG/token")
DONE=""
for n in 1 2 3; do
  echo "paste the Buffer key and press Enter (nothing shows while you paste)$([ -n "$OLD" ] && echo '; only Enter keeps the saved one')"
  KEY=""; read -rs KEY <&3 || true; KEY=$(printf '%s' "$KEY" | tr -d '[:space:]')
  [ -n "$KEY" ] || KEY="$OLD"
  if ! [[ "$KEY" =~ ^[A-Za-z0-9._~+/=-]{20,600}$ ]]; then echo "[--] that is not a Buffer key"; continue; fi
  put "$KEY"
  if entekhab-instagram link; then DONE=1; break; fi
  if [ -n "$OLD" ]; then put "$OLD"; else rm -f "$CFG/token"; fi
  echo "[--] not kept"
done
unset KEY OLD; exec 3<&-
[ -n "$DONE" ] || die "no working key; nothing was changed on Instagram or Facebook. Run the same line again when you have one"
entekhab-instagram on >/dev/null
echo; echo "=== DONE instagram ==="
echo "The key is saved and the service is ready. Nothing was published, and nothing will be before Omid says yes in the chat."
entekhab-instagram status
