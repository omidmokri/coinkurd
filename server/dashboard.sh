#!/usr/bin/env bash
# Entekhab: a web dashboard for the trade bot «انتخاب» (FreqUI) on Omid's own server.
#   - HTTPS on the server's own sslip.io name (bot.<ip>.sslip.io), through the existing front door on port 443.
#     No new port is opened; the bot's own port stays on 127.0.0.1 only.
#   - Sign-in with user name and password. The password is typed by Omid here (hidden) or made here and kept
#     in /root/entekhab-dashboard.txt (root only). It is never printed, logged or sent anywhere.
#   - Read-only at the front door: start, stop, buy, sell, delete and settings are refused (403).
#   - 5 wrong sign-ins in 10 minutes block that address for 1 hour (fail2ban).
#   - Paper money only: stops if dry_run is not true.
# Run again any time: Enter keeps the current password; typing a new one replaces it.
set -Eeuo pipefail
COMMIT="be6b4a758e9d5d36be7445ffc473f31c95803eb7"
RAW="https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server"
DIR=/opt/entekhab/indicators
BOT=/opt/entekhab/trade-bot
LOGDIR=/var/log/entekhab-caddy
KEEP=/root/entekhab-dashboard.txt
LOG=/var/log/entekhab-dashboard-setup.log
USERNAME=omid
exec > >(tee -a "$LOG") 2>&1
ok()  { echo "[OK] $*"; }
say() { echo "[..] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
echo "=== Entekhab trade bot dashboard — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

say "1/6 checks"
command -v docker >/dev/null || die "Docker is missing (run stage 1 first)"
command -v jq >/dev/null || die "jq is missing (run stage 1 first)"
command -v fail2ban-client >/dev/null || die "fail2ban is missing (run stage 1 first)"
[ -f "$BOT/docker-compose.yml" ] || die "no trade bot at $BOT (run stage 1 first)"
[ -f "$DIR/docker-compose.yml" ] && [ -f "$DIR/.env" ] || die "no HTTPS front door at $DIR (run stage 3 first)"
DRY=$(jq -r '.dry_run' "$BOT/config/config.entekhab.json")
[ "$DRY" = "true" ] || die "dry_run is not true in the bot's config — stopping; live trading is Omid's decision"
if grep -qiE '^FREQTRADE__DRY_RUN=' "$BOT/.env" 2>/dev/null && ! grep -qiE '^FREQTRADE__DRY_RUN=["'"'"']?true' "$BOT/.env"; then
  die "the bot's .env turns paper mode off — stopping; live trading is Omid's decision"
fi
SITE_HOST=$(grep -oP '^SITE_HOST=\K.*' "$DIR/.env" || true)
[ -n "$SITE_HOST" ] || die "SITE_HOST missing in $DIR/.env (run stage 3 again)"
BOT_HOST="bot.$SITE_HOST"
IP=$( (ip -4 route get 1.1.1.1 2>/dev/null || true) | awk '{for(i=1;i<NF;i++) if($i=="src") print $(i+1)}')
ok "paper mode on; dashboard address will be https://$BOT_HOST"

say "2/6 files (checked by checksum)"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
get() { curl -fsSL "$RAW/$1" -o "$TMP/$2"; echo "$3  $TMP/$2" | sha256sum -c --quiet || die "$1 did not match its checksum"; }
get indicators/Caddyfile            Caddyfile        9786466d6461d8c07f52ccea348969d06d203a44a2fec3b88a5fb0e9466ce3ad
get indicators/docker-compose.yml   compose.yml      127d564d960f99535c34bd9ecf96eb054e96d1cebc2b1c2a904339c64fd821a9
get dashboard/bot.caddy             bot.caddy        c8ba042d0f8e384aa6406416e2c72d2ed051f00f62d84afb88a130de243984e7
get dashboard/fail2ban-filter.conf  filter.conf      eaacb68bc8b760d3f328563b046f7b10f7be83320d1ffb7e39de963accf8727b
get dashboard/fail2ban-jail.conf    jail.conf        1d46ea3c77f5c4051f5a1fcbaf6724413b217b1d046dc21d56c006fe27505572
ok "files checked"

say "3/6 password"
ENVF="$BOT/.env"; touch "$ENVF"; chmod 600 "$ENVF"
CUR=$(grep -oP "^FREQTRADE__API_SERVER__PASSWORD='\K[^']*" "$ENVF" || true)
NEWPW=""
if { : </dev/tty >/dev/tty; } 2>/dev/null; then
  if [ -n "$CUR" ]; then
    printf '\n  رمز داشبورد: برای نگه داشتن رمز فعلی فقط Enter بزنید، یا رمز تازه را تایپ کنید (دیده نمی‌شود).\n  Dashboard password: press Enter to keep the current one, or type a new one (hidden).\n' >/dev/tty
  else
    printf '\n  رمز داشبورد را تایپ کنید (دست‌کم ۱۲ نویسه، دیده نمی‌شود)، یا فقط Enter بزنید تا یک رمز قوی ساخته شود.\n  Type a dashboard password (12+ characters, hidden), or press Enter to have a strong one made for you.\n' >/dev/tty
  fi
  for _ in 1 2 3; do
    printf '  password: ' >/dev/tty; IFS= read -rs P1 </dev/tty; printf '\n' >/dev/tty
    [ -z "$P1" ] && break
    if [ "${#P1}" -lt 12 ]; then printf '  کوتاه است (کمتر از ۱۲) — too short\n' >/dev/tty; continue; fi
    case "$P1" in *"'"*|*'"'*|*'\'*) printf "  نویسه‌های ' \" \\ مجاز نیست — not allowed: ' \" \\\\\n" >/dev/tty; continue ;; esac
    printf '  again:    ' >/dev/tty; IFS= read -rs P2 </dev/tty; printf '\n' >/dev/tty
    if [ "$P1" = "$P2" ]; then NEWPW="$P1"; break; fi
    printf '  یکی نبودند — they did not match\n' >/dev/tty
  done
  unset P1 P2
fi
MADE=0
if [ -n "$NEWPW" ]; then PW="$NEWPW"; ok "your own password will be used"
elif [ -n "$CUR" ]; then PW="$CUR"; ok "current password kept"
else
  PW=""
  while ! [[ "$PW" =~ [a-z] && "$PW" =~ [A-Z] && "$PW" =~ [0-9] ]]; do PW=$(openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c 24); done
  MADE=1; ok "a strong password was made (24 characters)"
fi
unset NEWPW CUR
JWT=$(grep -oP '^FREQTRADE__API_SERVER__JWT_SECRET_KEY=\K.*' "$ENVF" || true)
WST=$(grep -oP '^FREQTRADE__API_SERVER__WS_TOKEN=\K.*' "$ENVF" || true)
[ -n "$JWT" ] || JWT="j$(openssl rand -hex 32)"
[ -n "$WST" ] || WST="w$(openssl rand -hex 24)"
sed -i '/^COMPOSE_FILE=/d;/^FREQTRADE__API_SERVER__/d' "$ENVF"
{
  echo "COMPOSE_FILE=docker-compose.yml:docker-compose.override.yml:docker-compose.dashboard.yml"
  echo "FREQTRADE__API_SERVER__ENABLED=true"
  echo "FREQTRADE__API_SERVER__LISTEN_IP_ADDRESS=0.0.0.0"
  echo "FREQTRADE__API_SERVER__USERNAME=$USERNAME"
  printf "FREQTRADE__API_SERVER__PASSWORD='%s'\n" "$PW"
  echo "FREQTRADE__API_SERVER__JWT_SECRET_KEY=$JWT"
  echo "FREQTRADE__API_SERVER__WS_TOKEN=$WST"
} >> "$ENVF"
umask 077
printf 'Entekhab trade bot dashboard\naddress:   https://%s\nuser name: %s\npassword:  %s\n' "$BOT_HOST" "$USERNAME" "$PW" > "$KEEP"
chmod 600 "$KEEP"
umask 022
ok "sign-in saved (root only): $KEEP"

say "4/6 bot: dashboard on, reachable only through the front door"
cat > "$BOT/docker-compose.dashboard.yml" <<'EOF'
# Written by dashboard.sh: the bot joins the front door's private network so the HTTPS dashboard can reach it.
services:
  entekhab-bot:
    networks: [default, entekhab]
networks:
  entekhab:
    external: true
EOF
cd "$BOT"
docker compose config -q || die "the bot's settings did not read correctly"
docker compose up -d --force-recreate >/dev/null 2>&1 || die "bot restart failed"
UP=""
for _ in $(seq 1 60); do sleep 3; UP=$(curl -fs -m 5 http://127.0.0.1:8080/api/v1/ping || true); [ -n "$UP" ] && break; done
[ -n "$UP" ] || { docker compose logs --no-color --tail 25 entekhab-bot | grep -v -E 'FutureWarning|qtpylib' || true; die "the bot's dashboard did not start"; }
ok "bot running with its dashboard ($UP)"

say "5/6 front door: HTTPS for $BOT_HOST, read-only"
mkdir -p "$LOGDIR"; chmod 700 "$LOGDIR"; touch "$LOGDIR/bot-access.log"; chmod 600 "$LOGDIR/bot-access.log"
mkdir -p "$TMP/new/sites"
cp "$TMP/Caddyfile" "$TMP/new/Caddyfile"
sed "s/BOT_HOST_HERE/$BOT_HOST/" "$TMP/bot.caddy" > "$TMP/new/sites/bot.caddy"
docker run --rm -e SITE_HOST="$SITE_HOST" -v "$TMP/new/Caddyfile:/etc/caddy/Caddyfile:ro" -v "$TMP/new/sites:/etc/caddy/sites:ro" \
  caddy:2-alpine caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >"$TMP/validate" 2>&1 \
  || { tail -5 "$TMP/validate"; die "the new front door settings are not valid; nothing was changed there"; }
cd "$DIR"
cp -p Caddyfile Caddyfile.bak 2>/dev/null || true; cp -p docker-compose.yml docker-compose.yml.bak
mkdir -p sites
install -m 644 "$TMP/new/Caddyfile" Caddyfile
install -m 644 "$TMP/compose.yml" docker-compose.yml
install -m 644 "$TMP/new/sites/bot.caddy" sites/bot.caddy
docker compose up -d --no-deps --force-recreate web >/dev/null 2>&1 || die "front door restart failed"
H=""
for _ in $(seq 1 24); do H=$(curl -fs -m 10 "https://$SITE_HOST/v1/health" || true); [ -n "$H" ] && break; sleep 5; done
[ -n "$H" ] || { docker logs --tail 15 entekhab-indicators-web; die "the indicators address https://$SITE_HOST stopped answering"; }
ok "indicators address still answers: https://$SITE_HOST/v1/health"
P=""
for _ in $(seq 1 36); do P=$(curl -fs -m 10 "https://$BOT_HOST/api/v1/ping" || true); [ -n "$P" ] && break; sleep 5; done
[ -n "$P" ] || { docker logs --tail 15 entekhab-indicators-web; die "https://$BOT_HOST does not answer yet (certificate); run this again in a few minutes"; }
ok "dashboard answers over HTTPS with its own certificate"

say "6/6 protection and final checks"
install -m 644 "$TMP/filter.conf" /etc/fail2ban/filter.d/entekhab-dashboard.conf
sed "s/SERVER_IP_HERE/${IP:-127.0.0.1}/" "$TMP/jail.conf" > /etc/fail2ban/jail.d/entekhab-dashboard.local
chmod 644 /etc/fail2ban/jail.d/entekhab-dashboard.local
fail2ban-client -t >/dev/null 2>&1 || { rm -f /etc/fail2ban/jail.d/entekhab-dashboard.local; die "fail2ban did not accept the new rule; removed it"; }
fail2ban-client reload >/dev/null 2>&1 || systemctl restart fail2ban
for _ in $(seq 1 10); do fail2ban-client status entekhab-dashboard >/dev/null 2>&1 && break; sleep 2; done
fail2ban-client status entekhab-dashboard >/dev/null 2>&1 || die "the sign-in guard (fail2ban) did not start"
ok "sign-in guard on: 5 wrong sign-ins in 10 minutes block that address for 1 hour"
code() { curl -s -o /dev/null -w '%{http_code}' -m 15 "$@" || true; }
for ep in forceexit forceenter stop start reload_config; do
  c=$(code -X POST "https://$BOT_HOST/api/v1/$ep"); [ "$c" = 403 ] || die "front door let POST /$ep through (answer $c)"
done
c=$(code -X DELETE "https://$BOT_HOST/api/v1/trades/1"); [ "$c" = 403 ] || die "front door let DELETE through (answer $c)"
ok "buy, sell, start, stop, delete and settings are refused (403)"
c=$(code "https://$BOT_HOST/api/v1/status"); [ "$c" = 401 ] || die "the trade list opened without sign-in (answer $c)"
ok "nothing opens without signing in"
TOK=$(curl -s -m 15 -K - -X POST "https://$BOT_HOST/api/v1/token/login" <<<"user = \"$USERNAME:$PW\"" | jq -r '.access_token // empty' || true)
[ -n "$TOK" ] || die "signing in with the saved password did not work"
D=$(curl -s -m 15 -K - "https://$BOT_HOST/api/v1/show_config" <<<"header = \"Authorization: Bearer $TOK\"" | jq -r '.dry_run' || true)
unset TOK
[ "$D" = "true" ] || { cd "$BOT"; docker compose stop entekhab-bot >/dev/null 2>&1 || true; die "the bot does not report paper mode — stopped it; live trading is Omid's decision"; }
ok "signing in works; the bot reports paper money (dry_run=true)"
UI=$(curl -fs -m 15 "https://$BOT_HOST/" | grep -o '<title>[^<]*' | cut -c8- || true)
[ -n "$UI" ] && ok "dashboard page loads ($UI)"
unset PW

echo "=== DONE dashboard ==="
echo "address:   https://$BOT_HOST"
echo "user name: $USERNAME"
if [ "$MADE" = 1 ]; then
  echo "password:  made here, not shown. To see it on this server only:  cat $KEEP"
else
  echo "password:  the one you typed (also kept in $KEEP, root only)"
fi
echo "do not paste the password into any chat."
