#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab server: a second step at sign-in. After the key, a 6-digit code from the phone, asked once per place in 12 hours.
# The picture to scan and the emergency codes show on a separate screen that is wiped afterwards; they are never printed
# into the window's text. If the phone already holds this server's entry, it is used again: nothing new to scan
# (phone.sh new  makes a new one). It takes itself back after 15 minutes unless  entekhab-ssh keep  comes from a new sign-in.
set -Eeuo pipefail
export LC_ALL=C.UTF-8
C=/etc/ssh/sshd_config.d/10-entekhab.conf; P=/etc/pam.d/sshd; B=/var/lib/entekhab/ssh-before; U=entekhab-ssh-undo
S=/root/.google_authenticator; HIST=/root/.bash_history
ok()  { echo "[OK] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
trap 'echo "[FAIL] line $LINENO"' ERR
[ "$(id -u)" = 0 ] || die "run as root"
[ -t 0 ] && [ -t 1 ] || die "this one needs  ssh -t"
exec 9>/run/entekhab-ssh.lock; flock -n 9 || die "another copy is running"
echo "=== Entekhab: phone code — $(date -u '+%F %H:%M UTC') — $(hostname) ==="

R='github_pat_[0-9A-Za-z_]{30,}|ghp_[0-9A-Za-z]{30,}'
N=$(grep -cE "$R" "$HIST" 2>/dev/null || true); N=${N:-0}
if [ "$N" = 0 ]; then ok "command history: no real GitHub token in it (the 3 lines were only the text of a command)"
else sed -i -E "s/$R/REMOVED/g" "$HIST"; ok "command history: $N real GitHub token lines wiped; tell Claude, so the token is renewed"; fi

command -v entekhab-ssh >/dev/null || die "run the key step first"
[ ! -d "$B" ] || die "the last change is not confirmed yet: run  entekhab-ssh keep"
H=$(entekhab-ssh how || true)
case "$H" in publickey|keyboard-interactive/pam) ;; *) die "this window came in with '${H:-unknown}', not with the key; nothing was changed" ;; esac
grep -qx 'PasswordAuthentication no' "$C" 2>/dev/null || die "password sign-in is still open: run the key step first"
grep -qE '^@include common-auth$|pam_google_authenticator\.so' "$P" || die "the sign-in file is not as expected; nothing was changed"
[ "$(timedatectl show -p NTPSynchronized --value 2>/dev/null)" = yes ] || die "the server's clock is not in step, so codes would not match; nothing was changed"
if ! command -v google-authenticator >/dev/null || ! command -v qrencode >/dev/null; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q >/dev/null 2>&1 || true
  NEEDRESTART_MODE=l apt-get install -y -q --no-install-recommends libpam-google-authenticator qrencode >/tmp/entekhab-phone.log 2>&1 || { tail -5 /tmp/entekhab-phone.log; die "could not install the two packages; nothing was changed"; }
fi
ok "ready"

T=$(mktemp -d /root/.phone.XXXXXX); alt=0
end() { [ "$alt" = 0 ] || printf '\033[2J\033[3J\033[H\033[?1049l'; rm -rf "$T"; }
trap end EXIT; trap 'exit 1' INT TERM HUP
OLD=0
if [ "${1:-}" != new ] && [ -s "$S" ] && head -1 "$S" | grep -qE '^[A-Z2-7]{16,}$' && [ "$(grep -cE '^[0-9]{8}$' "$S")" -ge 1 ]; then OLD=1; cat "$S" > "$T/s"; else
google-authenticator -t -d -f -C -q -r 6 -R 60 -w 3 -e 6 -s "$T/s" >/dev/null 2>&1 || die "could not make the code"
fi
KEY=$(head -1 "$T/s")
right() { python3 -I -c '
import base64, hashlib, hmac, struct, sys, time
f = open(sys.argv[1]).readline().strip(); c = sys.stdin.read().strip()
k = base64.b32decode(f + "=" * (-len(f) % 8)); n = int(time.time() // 30)
def code(i):
    h = hmac.new(k, struct.pack(">Q", i), hashlib.sha1).digest(); o = h[-1] & 15
    return "%06d" % ((struct.unpack(">I", h[o:o + 4])[0] & 0x7fffffff) % 1000000)
sys.exit(0 if c in [code(n + d) for d in (-1, 0, 1)] else 1)' "$T/s"; }

GOOD=0
if [ "$OLD" = 1 ]; then
  echo "your phone already has this server's entry (Entekhab). Its code changes every 30 seconds; typing it shows here."
  for _ in 1 2 3 4 5; do printf 'the 6 digits on your phone, in English digits: '; read -r X || break; if printf '%s' "$X" | right; then GOOD=1; break; fi; echo "not right; wait for the next number"; done
else
printf '\033[?1049h\033[2J\033[H'; alt=1
printf 'otpauth://totp/Contabo:root?secret=%s&issuer=Entekhab' "$KEY" | qrencode -t UTF8 -m 1 -o - 
printf '\nIn Google Authenticator:  +  >  Scan a QR code.   Or type this key by hand:\n%s\n\nDo NOT photograph or paste this screen. It wipes itself.\n' "$(sed 's/..../& /g' <<<"$KEY")"
for _ in 1 2 3 4 5; do printf 'the 6 digits on your phone: '; read -r X || break; if printf '%s' "$X" | right; then GOOD=1; break; fi; echo "not right; wait for the next number"; done
if [ "$GOOD" = 1 ]; then
  printf '\033[2J\033[3J\033[H'
  printf 'EMERGENCY CODES. If the phone is lost, each of these works once instead of it.\nWrite them on PAPER now:\n\n'
  grep -E '^[0-9]{8}$' "$T/s" | sed 's/^/      /'
  printf '\nwhen they are on paper, type  done : '
  while read -r X; do [ "$X" = "done" ] && break; printf 'type  done : '; done
  [ "${X:-}" = "done" ] || GOOD=0
fi
printf '\033[2J\033[3J\033[H\033[?1049l'; alt=0
fi
[ "$GOOD" = 1 ] || die "not finished; nothing was changed"
ok "your phone gives the right code"

mkdir -p "$B"; chmod 700 "$B"; cp -p "$C" "$B/conf"; cp -p "$P" "$B/pam"
echo keyboard-interactive/pam > "$B/want"; awk '{print $2}' <<<"$SSH_CONNECTION" > "$B/port"
back() { entekhab-ssh undo || true; die "$*"; }
install -m 400 "$T/s" "$S"
sed -i -E 's/^KbdInteractiveAuthentication .*/KbdInteractiveAuthentication yes/; s/^PermitRootLogin .*/PermitRootLogin yes/; /^(AuthenticationMethods|UsePAM|LoginGraceTime) /d' "$C"
printf 'LoginGraceTime 240\nUsePAM yes\nAuthenticationMethods publickey,keyboard-interactive:pam\n' >> "$C"
sed -i -E 's/^(@include common-auth)$/#entekhab \1\nauth required pam_google_authenticator.so grace_period=43200 [authtok_prompt=The 6 digits on your phone (they do not show here), then Enter: ]/' "$P"
[ "$(grep -cE '^auth required pam_google_authenticator\.so' "$P")" = 1 ] && ! grep -qE '^@include common-auth' "$P" || back "the sign-in file did not change as expected"
sshd -t || back "sshd did not accept the settings"
E=$(sshd -T -C user=root,host=x,addr=192.0.2.1,laddr=192.0.2.2,lport=22)
for w in 'passwordauthentication no' 'kbdinteractiveauthentication yes' 'authenticationmethods publickey,keyboard-interactive:pam' 'usepam yes'; do grep -qx "$w" <<<"$E" || back "another file overrides: $w"; done
systemctl stop "$U.timer" >/dev/null 2>&1 || true; systemctl reset-failed "$U.service" >/dev/null 2>&1 || true
systemd-run --quiet --collect --unit="$U" --on-active=15min /usr/local/bin/entekhab-ssh undo || back "could not set the automatic way back"
systemctl reload ssh || back "sshd did not reload"
A=""; for _ in 1 2 3 4 5; do
  sleep 1
  A=$(ssh -F none -o BatchMode=yes -o PubkeyAuthentication=no -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR root@127.0.0.1 true 2>&1 || true)
  if grep -q 'Permission denied (publickey)' <<<"$A"; then break; fi
done
grep -q 'Permission denied (publickey)' <<<"$A" || back "the server answers in an unexpected way: $A"
ok "the server now wants the key first, then the code"
echo "=== wait until the number on the phone changes, then"
echo "=== NOW run:  ssh root@$(awk '{print $3}' <<<"$SSH_CONNECTION") entekhab-ssh keep      (the key's passphrase, then the 6 digits)"
echo "=== if it does not come, everything goes back by itself at $(date -u -d '+15 min' '+%H:%M UTC') ==="
