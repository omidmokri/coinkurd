#!/usr/bin/env bash
# Entekhab server — stage 1: base security, Docker, and the Entekhab trade bot in PAPER mode.
# Run as root on Ubuntu 24.04. Safe to run again: every step checks before it changes anything.
# No exchange key, token or password is asked for or stored by this script.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
LOG=/var/log/entekhab-setup.log
exec > >(tee -a "$LOG") 2>&1
trap 'printf "\033[1;31m[FAIL]\033[0m stopped at line %s — send the lines above\n" "$LINENO"' ERR

ok()   { printf '\033[1;32m[OK]\033[0m %s\n' "$*"; }
info() { printf '\033[1;33m[..]\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31m[FAIL]\033[0m %s\n' "$*"; exit 1; }

[ "$(id -u)" = 0 ] || die "run as root"
. /etc/os-release
[ "${ID:-}" = ubuntu ] || die "this script is for Ubuntu (found ${ID:-unknown})"
echo "=== Entekhab setup stage 1 — $(date -u '+%Y-%m-%d %H:%M UTC') — $(hostname) ==="

info "1/6 system packages"
apt-get update -q >/dev/null
apt-get install -y -q ca-certificates curl git ufw fail2ban unattended-upgrades unzip jq python3 >/dev/null
ok "packages installed"

info "2/6 automatic security updates"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF
systemctl enable --now unattended-upgrades >/dev/null 2>&1 || true
ok "security updates install themselves every day"

info "3/6 firewall + login protection"
SSH_PORTS=$( (sshd -T 2>/dev/null || true) | awk '/^port /{print $2}' | sort -u)
[ -n "$SSH_PORTS" ] || SSH_PORTS=22
for p in $SSH_PORTS; do ufw allow "$p/tcp" >/dev/null; done
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw --force enable >/dev/null
ok "firewall on: only SSH (port $(echo $SSH_PORTS | tr ' ' ',')) is open from outside"
cat > /etc/fail2ban/jail.d/entekhab.local <<'EOF'
[sshd]
enabled  = true
maxretry = 6
findtime = 10m
bantime  = 30m
EOF
systemctl enable fail2ban >/dev/null 2>&1
systemctl restart fail2ban
ok "fail2ban on: an address with 6 wrong SSH passwords in 10 min is blocked for 30 min"

MEM_MB=$(awk '/MemTotal/{print int($2/1024)}' /proc/meminfo)
if [ "$MEM_MB" -lt 3500 ] && ! swapon --show | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ok "2 GB swap added (RAM ${MEM_MB} MB)"
fi

info "4/6 Docker"
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${UBUNTU_CODENAME:-$VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -q >/dev/null
  apt-get install -y -q docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
fi
systemctl enable --now docker >/dev/null 2>&1
docker compose version >/dev/null || die "docker compose missing"
ok "$(docker --version | cut -d, -f1), compose $(docker compose version --short)"

info "5/6 trade bot files"
BASE=/opt/entekhab
BOT=$BASE/trade-bot
mkdir -p "$BASE"; chmod 700 "$BASE"
if [ ! -d "$BASE/src/.git" ]; then
  git clone -q --depth 1 --filter=blob:none --sparse https://github.com/omidmokri/coinkurd.git "$BASE/src"
  git -C "$BASE/src" sparse-checkout set entekhab-bot server
else
  git -C "$BASE/src" pull -q --ff-only || info "could not update source copy; using the one on disk"
fi
if [ ! -d "$BOT" ]; then
  cp -r "$BASE/src/entekhab-bot" "$BOT"
  ok "bot copied to $BOT"
else
  ok "bot folder already exists, its settings are kept"
fi
cd "$BOT"
[ -f .env ] || cp .env.example .env
chmod 600 .env
# Server-only extras: settings from .env reach the bot, and logs cannot fill the disk.
cat > docker-compose.override.yml <<'EOF'
services:
  entekhab-bot:
    env_file: .env
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "3" }
EOF

# Paper mode must stay on: refuse to continue if someone turned it off.
DRY=$(jq -r '.dry_run' config/config.entekhab.json)
[ "$DRY" = "true" ] || die "dry_run is not true in config.entekhab.json — stopping; live trading is the owner's decision"

# Pick an exchange this server can reach for market data (paper mode needs no key).
EX=""
reach() { curl -fs -m 10 -o /dev/null "$1"; }
if   reach https://api.binance.com/api/v3/ping;            then EX=binance
elif reach https://api.bybit.com/v5/market/time;           then EX=bybit
elif reach https://www.okx.com/api/v5/public/time;         then EX=okx
else die "this server reaches none of Binance, Bybit, OKX"; fi
CUR=$(jq -r '.exchange.name' config/config.entekhab.json)
if [ "$CUR" != "$EX" ]; then
  tmp=$(mktemp); jq --arg ex "$EX" '.exchange.name=$ex' config/config.entekhab.json > "$tmp" && mv "$tmp" config/config.entekhab.json
fi
ok "market data from: $EX"

bash ./install.sh >/var/log/entekhab-install.log 2>&1 || { tail -20 /var/log/entekhab-install.log; die "bot install failed"; }
ok "bot image pulled and settings checked"

info "6/6 start the bot (paper money, 1000 USDT test wallet)"
docker compose up -d >/dev/null
for _ in $(seq 1 50); do
  sleep 6
  if docker compose logs --no-color entekhab-bot 2>/dev/null | grep -q "Bot heartbeat"; then break; fi
done
STATE=$(docker inspect -f '{{.State.Status}} restarts={{.RestartCount}}' entekhab-bot 2>/dev/null || echo missing)
if docker compose logs --no-color entekhab-bot 2>/dev/null | grep -q "Bot heartbeat"; then
  ok "trade bot is running ($STATE), paper mode, starts again by itself after a reboot"
else
  docker compose logs --no-color --tail 25 entekhab-bot | grep -v -E 'FutureWarning|qtpylib' || true
  die "trade bot did not report running ($STATE) — send the lines above"
fi

# Small helper command: entekhab status | logs | restart | update
cat > /usr/local/bin/entekhab <<'EOF'
#!/usr/bin/env bash
cd /opt/entekhab/trade-bot || exit 1
case "${1:-status}" in
  status)  docker inspect -f 'trade bot: {{.State.Status}} since {{.State.StartedAt}}' entekhab-bot
           docker compose logs --no-color --tail 200 entekhab-bot | grep -E "heartbeat|Exit|Entry|ERROR" | tail -5 ;;
  logs)    docker compose logs --no-color --tail 60 -f entekhab-bot ;;
  restart) docker compose restart entekhab-bot ;;
  update)  docker compose pull -q && docker compose up -d && echo updated ;;
  *) echo "usage: entekhab status|logs|restart|update" ;;
esac
EOF
chmod 755 /usr/local/bin/entekhab

echo "=== DONE stage 1 ==="
echo "firewall: $(ufw status | head -1)   fail2ban: $(systemctl is-active fail2ban)   docker: $(systemctl is-active docker)"
echo "trade bot: $STATE  exchange=$EX  dry_run=$DRY  strategy=$(grep -oP '^ENTEKHAB_STRATEGY=\K.*' .env)"
