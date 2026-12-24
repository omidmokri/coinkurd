#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab server: why was the phone code not taken? It only reads. No code, key or password is in these records; addresses are shortened.
set -uo pipefail
export LC_ALL=C
[ "$(id -u)" = 0 ] || { echo "[FAIL] run as root"; exit 1; }
SINCE=${1:--90min}; DAY=${2:-$(date '+%F')}   # from when, and from which day in the guard's own record
mask(){ sed -E 's/\b([0-9]{1,3}\.[0-9]{1,3})\.[0-9]{1,3}\.[0-9]{1,3}\b/\1.x.x/g'; }
echo "=== Entekhab: phone code, what happened — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
echo "now: $(entekhab-ssh status 2>&1 | paste -sd'|')"
echo "sign-in file: $(grep -c '^auth required pam_google_authenticator' /etc/pam.d/sshd) code line, $(grep -c '^@include common-auth' /etc/pam.d/sshd) usual line · key file: $(stat -c '%A %U %s bytes' /root/.google_authenticator 2>/dev/null || echo none) · clock in step: $(timedatectl show -p NTPSynchronized --value) · time to sign in: $(sshd -T -C user=root,host=x,addr=192.0.2.1,laddr=192.0.2.2,lport=22 2>/dev/null | awk '/^logingracetime/{print $2}') s"
L=$(TZ=UTC journalctl -q --since "$SINCE" -o short-iso --no-pager 2>/dev/null | grep -E ' (sshd|sshd-session|sshd\(pam_google_authenticator\)|systemd)(\[[0-9]+\])?: ')
P=$(grep -E 'Partial publickey|Accepted |Postponed keyboard|PAM: ' <<<"$L" | grep -oP 'sshd(-session)?\[\K[0-9]+' | sort -u | paste -sd'|')
IPS=$(grep -E 'Partial publickey|Accepted ' <<<"$L" | grep -oP 'from \K\S+' | sort -u)
M=$(grep -E "sshd(-session)?\[(${P:-0})\]|pam_google_authenticator|Timeout before authentication|entekhab-ssh-undo" <<<"$L" | grep -vE 'session (opened|closed)|pam_unix|Disconnected|Received disconnect')
echo; echo "-- the records"
sed -E 's/^[^T]*T([0-9:]{8})\S* \S+ /\1 /' <<<"$M" | mask | tail -45
echo; echo "-- shut out by the guard? (server clock, one hour ahead of UTC)"
B=""; for i in $IPS; do B="$B$(grep -hF " $i" /var/log/fail2ban.log 2>/dev/null | grep -E 'Ban|Unban|Found' | awk -v d="$DAY" '$1>=d' | tail -8)
"; done; B=$(grep . <<<"$B" || true)
[ -n "$B" ] && sed -E 's/^\S+ ([0-9:]+),[0-9]+ .*(Found|Ban|Unban)/\1 \2/' <<<"$B" | mask || echo "no"
n(){ grep -cE "$1" <<<"$2" || true; }
echo; echo "-- in short: code refused $(n 'Invalid verification code' "$M") · nothing typed $(n 'Did not receive' "$M") · used twice $(n 'reuse' "$M") · too many tries $(n 'Too many|rate.?limit' "$M") · time ran out $(n 'Timeout before' "$M") · could not write/read its file $(n 'pam_google_authenticator.*(Failed to|ermission|Could not|Error)' "$M") · guard bans $(n '(^| )Ban' "$B") · code accepted $(n 'Accepted keyboard-interactive' "$M")"
echo "=== END (nothing was changed) ==="
