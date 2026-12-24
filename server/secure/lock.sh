#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab server: password sign-in off, SSH key only. It runs only from a window that itself came in with the key, and it
# takes itself back after 15 minutes unless  entekhab-ssh keep  is run from a new window. No service is restarted.
set -Eeuo pipefail
export LC_ALL=C
COMMIT="2edabb05c76053afc560c58d6168c328c666bfe0"; HSHA="8b28cffa86a087cfb180e26d70ab9a2ee67145ae587b1401e140f0c42e83c6b4"
C=/etc/ssh/sshd_config.d/10-entekhab.conf; B=/var/lib/entekhab/ssh-before; U=entekhab-ssh-undo; F=/etc/fail2ban/jail.d/entekhab.local
ok()  { echo "[OK] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-ssh.lock; flock -n 9 || die "another copy is running"
echo "=== Entekhab: key only — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

T=$(mktemp); trap 'rm -f "$T"' EXIT
curl -fsSL --retry 3 "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/secure/entekhab-ssh" -o "$T"
echo "$HSHA  $T" | sha256sum -c --quiet || die "the helper did not match its checksum; nothing was changed"
install -m 755 "$T" /usr/local/bin/entekhab-ssh

[ ! -d "$B" ] || die "the last change is not confirmed yet: run  entekhab-ssh keep  from a new window"
H=$(entekhab-ssh how || true)
if [ "$H" = keyboard-interactive/pam ]; then echo "[OK] the phone code is already on; nothing to do"; exit 0; fi
[ "$H" = publickey ] || die "this window came in with '${H:-unknown}', not with the key; nothing was changed"
N=$(ssh-keygen -lf /root/.ssh/authorized_keys 2>/dev/null | wc -l); [ "$N" -ge 1 ] || die "no key is saved for root; nothing was changed"
grep -qE '^[[:space:]]*Include[[:space:]]+/etc/ssh/sshd_config.d/' /etc/ssh/sshd_config || die "sshd does not read sshd_config.d; nothing was changed"
ok "you came in with the key ($N saved)"

mkdir -p "$B"; chmod 700 "$B"; [ ! -f "$C" ] || cp -p "$C" "$B/conf"
echo publickey > "$B/want"; awk '{print $2}' <<<"$SSH_CONNECTION" > "$B/port"
cat > "$C" <<'EOC'
# Author: Omid Dabbaghchi Mokri. Read before the other files here, so these lines win.
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitEmptyPasswords no
PermitRootLogin prohibit-password
MaxAuthTries 4
X11Forwarding no
AllowAgentForwarding no
EOC
chmod 644 "$C"
back() { entekhab-ssh undo || true; die "$*"; }
sshd -t || back "sshd did not accept the settings"
E=$(sshd -T -C user=root,host=x,addr=192.0.2.1,laddr=192.0.2.2,lport=22)
for w in 'passwordauthentication no' 'kbdinteractiveauthentication no' 'pubkeyauthentication yes' 'permitrootlogin without-password'; do grep -qx "$w" <<<"$E" || back "another file overrides: $w"; done
systemctl stop "$U.timer" >/dev/null 2>&1 || true; systemctl reset-failed "$U.service" >/dev/null 2>&1 || true
systemd-run --quiet --collect --unit="$U" --on-active=15min /usr/local/bin/entekhab-ssh undo || back "could not set the automatic way back"
systemctl reload ssh || back "sshd did not reload"
A=""; for _ in 1 2 3 4 5; do
  sleep 1
  A=$(ssh -F none -o BatchMode=yes -o PreferredAuthentications=password,keyboard-interactive -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR root@127.0.0.1 true 2>&1 || true)
  if grep -q 'Permission denied (publickey)' <<<"$A"; then break; fi
done
grep -q 'Permission denied (publickey)' <<<"$A" || back "the server still offers something else: $A"
ok "password sign-in is off; the server now takes only the key"

if [ -d /etc/fail2ban/jail.d ]; then
  [ ! -f "$F" ] || cp -p "$F" /root/fail2ban-entekhab.before
  cat > "$F" <<'EOC'
# Author: Omid Dabbaghchi Mokri
[sshd]
enabled  = true
maxretry = 6
findtime = 10m
bantime  = 1h
bantime.increment = true
bantime.maxtime = 24h
EOC
  if fail2ban-client -t >/dev/null 2>&1 && fail2ban-client reload >/dev/null 2>&1; then ok "whoever keeps knocking is shut out for 1 hour, then longer each time, up to a day"
  else [ ! -f /root/fail2ban-entekhab.before ] || cp -p /root/fail2ban-entekhab.before "$F"; fail2ban-client reload >/dev/null 2>&1 || true; echo "[!!] fail2ban kept its old rule"; fi
fi
[ ! -f /opt/entekhab/stream/.env ] || chmod 600 /opt/entekhab/stream/.env
K=""; for p in 'github_pat_|ghp_=GitHub token' 'AIza[0-9A-Za-z_-]{30}=Gemini key' '[0-9]{8,12}:[A-Za-z0-9_-]{35}=Telegram bot token' 'BEGIN [A-Z ]*PRIVATE=private key'; do
  n=$(grep -cE "${p%=*}" /root/.bash_history 2>/dev/null || true); [ "${n:-0}" = 0 ] || K="$K ${p##*=} x$n;"; done
echo "typed once in this server's command history (values not shown):${K:- none}"
echo "=== NOW run:  ssh root@$(awk '{print $3}' <<<"$SSH_CONNECTION") entekhab-ssh keep"
echo "=== if it does not come, everything goes back by itself at $(date -u -d '+15 min' '+%H:%M UTC') ==="
