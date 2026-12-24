#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab server: sign-in with the laptop alone. The SSH key and its passphrase stay as they are; the 6-digit phone code is
# no longer asked. Passwords stay off. Nothing is asked here: the new way is tried with a real sign-in from the server to
# itself (a key made for this minute and removed) before it stays, and anything unexpected puts the old settings back.
set -Eeuo pipefail
export LC_ALL=C
C=/etc/ssh/sshd_config.d/10-entekhab.conf; P=/etc/pam.d/sshd; B=/var/lib/entekhab/ssh-before; U=entekhab-ssh-undo; K=/root/.ssh/authorized_keys
ok()  { echo "[OK] $*"; }
die() { echo "[FAIL] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
exec 9>/run/entekhab-ssh.lock; flock -n 9 || die "another copy is running"
echo "=== Entekhab: sign-in with the laptop alone — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
eff() { sshd -T -C user=root,host=x,addr="${1:-192.0.2.1}",laddr=192.0.2.2,lport=22; }

command -v entekhab-ssh >/dev/null || die "the sign-in lock is not on this server; nothing was changed"
[ ! -d "$B" ] || die "an earlier change is not confirmed yet: run  entekhab-ssh keep  or  entekhab-ssh undo ; nothing was changed"
E=$(eff)
grep -qx 'passwordauthentication no' <<<"$E" || die "password sign-in is open; nothing was changed"
if grep -qx 'authenticationmethods publickey' <<<"$E"; then ok "already so: the key and its passphrase are enough"; exit 0; fi
grep -qx 'authenticationmethods publickey,keyboard-interactive:pam' <<<"$E" || die "the sign-in settings are not as expected; nothing was changed"
[ "$(grep -cx '#entekhab @include common-auth' "$P")" = 1 ] && [ "$(grep -cE '^auth required pam_google_authenticator\.so' "$P")" = 1 ] || die "the sign-in file is not as expected; nothing was changed"
N=$(grep -cE '^[^#]*(ssh-ed25519|ssh-rsa|ecdsa-sha2-[a-z0-9]+|sk-[a-z0-9@.-]+) AAAA' "$K" || true)
[ "$N" = 1 ] || die "this server has $N sign-in keys; it should have exactly one, yours. Nothing was changed"

T=$(mktemp -d /root/.laptop.XXXXXX); ON=0; TAG="entekhab-try-$RANDOM$RANDOM"
unkey() { grep -q "$TAG" "$K" 2>/dev/null || return 0; grep -v "$TAG" "$K" > "$T/k" || true; [ -s "$T/k" ] && cat "$T/k" > "$K"; }
end() { local r=$?; trap - EXIT; set +e; unkey; [ "$ON" = 0 ] || entekhab-ssh undo; rm -rf "$T"; exit "$r"; }
trap end EXIT; trap 'echo "[FAIL] line $LINENO"' ERR; trap 'exit 1' INT TERM HUP
trial() { ssh -F none -i "$T/id" -o IdentitiesOnly=yes -o IdentityAgent=none -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR "$@" root@127.0.0.1 'echo came-in' 2>&1 </dev/null || true; }

# the trial key opens the door only from this server itself, and only while this runs
ssh-keygen -q -t ed25519 -N '' -C "$TAG" -f "$T/id"
[ -z "$(tail -c1 "$K")" ] || echo >> "$K"
printf 'from="127.0.0.1,::1",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding %s\n' "$(cat "$T/id.pub")" >> "$K"

mkdir -p "$B"; chmod 700 "$B"; cp -p "$C" "$B/conf"; cp -p "$P" "$B/pam"; echo publickey > "$B/want"; echo 0 > "$B/port"; ON=1
systemctl stop "$U.timer" >/dev/null 2>&1 || true; systemctl reset-failed "$U.service" >/dev/null 2>&1 || true
systemd-run --quiet --collect --unit="$U" --on-active=5min /usr/local/bin/entekhab-ssh undo || die "could not set the automatic way back"
sed -i -E 's/^KbdInteractiveAuthentication .*/KbdInteractiveAuthentication no/; s/^PermitRootLogin .*/PermitRootLogin prohibit-password/; /^(AuthenticationMethods|LoginGraceTime) /d' "$C"
printf 'LoginGraceTime 120\nAuthenticationMethods publickey\n' >> "$C"
sed -i -E '/^auth required pam_google_authenticator\.so/d; s/^#entekhab (@include common-auth)$/\1/' "$P"
sshd -t || die "sshd did not accept the settings"
A1=$(awk '{print $1}' <<<"${SSH_CONNECTION:-}")
for a in 192.0.2.1 127.0.0.1 ${A1:+"$A1"}; do E=$(eff "$a")
  for w in 'passwordauthentication no' 'kbdinteractiveauthentication no' 'pubkeyauthentication yes' 'permitrootlogin without-password' 'authenticationmethods publickey'; do grep -qx "$w" <<<"$E" || die "another file overrides: $w"; done; done
systemctl reload ssh || die "sshd did not reload"

IN=""; for _ in 1 2 3 4 5; do sleep 1; IN=$(trial); [ "$IN" = came-in ] && break; done
[ "$IN" = came-in ] || die "the trial sign-in did not come in: ${IN:0:120}"
ok "tried: a key alone signs in, no code is asked"
unkey
OUT=$(trial); grep -q 'Permission denied (publickey)' <<<"$OUT" || die "the removed trial key still answers: ${OUT:0:120}"
OUT=$(trial -o PubkeyAuthentication=no); grep -q 'Permission denied (publickey)' <<<"$OUT" || die "something other than a key is accepted: ${OUT:0:120}"
[ "$(grep -cE '^[^#]*(ssh-|ecdsa-|sk-)[a-z0-9@.-]+ AAAA' "$K")" = 1 ] || die "the key list is not as before"
ok "nothing but your own key gets in; passwords stay off"
systemctl stop "$U.timer" >/dev/null 2>&1 || true; rm -rf "$B"; ON=0
echo "=== DONE: from now on your key and its passphrase are enough, no phone code ==="
