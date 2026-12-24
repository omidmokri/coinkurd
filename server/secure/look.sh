#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab server: a look at its locks. It only reads: nothing is installed, changed, started or stopped.
# No password, key, token or indicator code is printed; addresses of people who signed in are shortened.
set -uo pipefail
export LC_ALL=C
[ "$(id -u)" = 0 ] || { echo "[FAIL] run as root"; exit 1; }
renice -n 15 $$ >/dev/null 2>&1; ionice -c3 -p $$ 2>/dev/null
h()   { echo; echo "-- $*"; }
mask(){ sed -E 's/\b([0-9]{1,3}\.[0-9]{1,3})\.[0-9]{1,3}\.[0-9]{1,3}\b/\1.x.x/g; s/\b([0-9a-f]{1,4}:[0-9a-f]{1,4}):[0-9a-f:]*:[0-9a-f:]*/\1:x/g'; }
. /etc/os-release
echo "=== Entekhab security look — $(date -u '+%F %H:%M UTC') — $(hostname) ==="
echo "$PRETTY_NAME · kernel $(uname -r) · $(uptime -p) · restart needed: $([ -e /run/reboot-required ] && echo yes || echo no) · clock synced: $(timedatectl show -p NTPSynchronized --value 2>/dev/null)"

h "ssh"
S=$(sshd -T -C user=root,host=x,addr=192.0.2.1,laddr=192.0.2.2,lport=22 2>&1)
echo "$S" | grep -E '^(port|permitrootlogin|passwordauthentication|kbdinteractiveauthentication|pubkeyauthentication|authenticationmethods|usepam|maxauthtries|x11forwarding|allowtcpforwarding|allowusers|authorizedkeysfile|usedns) ' | paste -sd';' | sed 's/;/ · /g'
echo "$S" | grep -q '^port ' || echo "$S" | head -3
echo "version: $(sshd -V 2>&1 | head -1) · ssh.socket: $(systemctl is-active ssh.socket) · ssh.service: $(systemctl is-active ssh.service)"
grep -HiE '^[[:space:]]*(PasswordAuthentication|PermitRootLogin|KbdInteractiveAuthentication|AuthenticationMethods|Port|Match|Include)\b' /etc/ssh/sshd_config /etc/ssh/sshd_config.d/* 2>/dev/null

h "who can sign in"
while IFS=: read -r u _ id _ _ home sh; do
  case "$sh" in */nologin|*/false|*/sync|"") continue;; esac
  n=0; k=""
  for f in "$home/.ssh/authorized_keys" "$home/.ssh/authorized_keys2"; do
    [ -s "$f" ] || continue
    while read -r l; do n=$((n+1)); k="$k
     key: $l"; done < <(ssh-keygen -lf "$f" 2>/dev/null)
  done
  echo "$u (id $id) · password: $(passwd -S "$u" 2>/dev/null | awk '{print ($2=="P"?"set":$2=="NP"?"EMPTY":"none")}') · keys: $n · phone code: $([ -e "$home/.google_authenticator" ] && echo yes || echo no)$k"
done < /etc/passwd
echo "sudo group: $(getent group sudo | cut -d: -f4) · docker group: $(getent group docker | cut -d: -f4)"

h "sign-ins, last 7 days"
J=$(timeout 40 journalctl -q --since '7 days ago' -t sshd -t sshd-session -o cat --no-pager 2>/dev/null)
echo "wrong passwords: $(grep -c '^Failed password' <<<"$J") from $(grep '^Failed password' <<<"$J" | grep -oP 'from \K\S+' | sort -u | wc -l) addresses · for root: $(grep -c '^Failed password for root' <<<"$J") · oldest record: $(timeout 20 journalctl -q -t sshd -t sshd-session -o short-iso --no-pager 2>/dev/null | head -1 | cut -c1-10)"
echo "accepted (count, how, user, address):"
grep '^Accepted' <<<"$J" | awk '{print $2,$4,$6}' | mask | sort | uniq -c | sort -rn | head -12

h "open to the internet"
ss -tulnpH 2>/dev/null | awk '$5 !~ /^(127\.|\[::1\])/ {split($7,a,"\""); print $1, $5, a[2]}' | sort -u
echo "docker published: $(docker ps --format '{{.Names}} {{.Ports}}' 2>/dev/null | grep -- '->' | tr '\n' ';')"

h "firewall and guards"
ufw status verbose 2>/dev/null | grep -vE '^(To|--|$|Logging|New profiles)' | mask
echo "docker rules (DOCKER-USER): $(iptables -S DOCKER-USER 2>/dev/null | grep -c '^-A')"
for j in $(fail2ban-client status 2>/dev/null | sed -n 's/.*Jail list:[[:space:]]*//p' | tr -d ','); do
  echo "fail2ban $j: $(fail2ban-client status "$j" 2>/dev/null | grep -E 'Currently banned|Total banned' | sed -E 's/.*(Currently|Total) banned:[[:space:]]*/\1 /' | paste -sd' ') · try $(fail2ban-client get "$j" maxretry) in $(fail2ban-client get "$j" findtime)s, ban $(fail2ban-client get "$j" bantime)s"
done
echo "fail2ban: $(systemctl is-active fail2ban)"

h "updates"
U=$(timeout 40 apt-get -s -o Debug::NoLocking=true dist-upgrade 2>/dev/null | grep '^Inst')
echo "waiting: $(grep -c . <<<"$U") · security: $(grep -c -i security <<<"$U") · held: $(apt-mark showhold 2>/dev/null | paste -sd' ')"
echo "automatic: $(systemctl is-active unattended-upgrades) · $(apt-config dump 2>/dev/null | grep -E '^APT::Periodic::(Unattended-Upgrade|Update-Package-Lists) ' | paste -sd' ') · last run: $(date -u -r /var/log/unattended-upgrades/unattended-upgrades.log '+%F %H:%M' 2>/dev/null || echo never)"
echo "restarts by itself when needed: $(apt-config dump 2>/dev/null | grep -E '^Unattended-Upgrade::Automatic-Reboot ' | cut -d'"' -f2)"

h "containers"
for c in $(docker ps -q 2>/dev/null); do
  docker inspect -f '{{.Name}} · user={{if .Config.User}}{{.Config.User}}{{else}}root{{end}} readonly={{.HostConfig.ReadonlyRootfs}} privileged={{.HostConfig.Privileged}} caps-dropped={{.HostConfig.CapDrop}} added={{.HostConfig.CapAdd}} net={{.HostConfig.NetworkMode}} · mounts:{{range .Mounts}} {{.Source}}{{if .RW}}(w){{end}}{{end}}' "$c" | sed 's#^/##; s#/var/lib/docker/volumes/#vol:#g'
  E=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$c" | grep -iE '^[^=]*(KEY|TOKEN|SECRET|PASS)[^=]*=.' | cut -d= -f1 | paste -sd' '); [ -n "$E" ] && echo "     names of secrets in its settings (no values): $E"
done
echo "docker remote door: $(ss -tlnH 2>/dev/null | grep -cE ':237[56]\b') · docker.sock: $(stat -c '%A %U:%G' /var/run/docker.sock 2>/dev/null)"

h "files that hold keys (rights only)"
stat -c '%A %U:%G %n' /opt/entekhab /etc/entekhab /etc/entekhab/* /etc/entekhab/*/* /opt/entekhab/*/.env /root/*.txt 2>/dev/null
echo "readable by everyone on the server: $(find /etc/entekhab /opt/entekhab -maxdepth 3 -type f \( -name '*.key' -o -name '*.pem' -o -name '.env*' -o -name '*token*' -o -name '*tgbot.json' \) -perm -o=r 2>/dev/null | paste -sd' ')"
echo "command history lines that look like a token: $(cat /root/.bash_history /home/*/.bash_history 2>/dev/null | grep -cE 'github_pat_|ghp_|AIza[0-9A-Za-z_-]{30}|[0-9]{8,12}:[A-Za-z0-9_-]{35}|BEGIN [A-Z ]*PRIVATE')"

h "could indicator code be lying on this disk?"
F=$(timeout 60 find /opt/entekhab /root /home /tmp /var/tmp /var/log /var/lib/docker/volumes -xdev -type f -size -900k -not -name '*.b64' -not -path '*/res/*' -not -path '*/scn/*' -not -path '*/.git/*' -print0 2>/dev/null | timeout 60 xargs -0 -r grep -lIE '^[[:space:]]*//[[:space:]]?@version[[:space:]]*=[[:space:]]*[0-9]' 2>/dev/null)
echo "files with Pine code: $(grep -c . <<<"$F")"; [ -n "$F" ] && sed -E 's#(/[^/]+/[^/]+/[^/]+(/[^/]+)?).*#\1#' <<<"$F" | sort | uniq -c | sort -rn | head -8
L=0; for f in $(docker ps -aq 2>/dev/null | xargs -r docker inspect -f '{{.LogPath}}' 2>/dev/null); do L=$((L + $(tail -c 20000000 "$f" 2>/dev/null | grep -c '@version *= *[0-9]'))); done
echo "in container logs: $L"
echo "swap: $(swapon --show=NAME,SIZE,USED --noheadings 2>/dev/null | paste -sd';' | tr -s ' ') · crash files: $(ls -A /var/crash /var/lib/systemd/coredump 2>/dev/null | grep -vcE '^$|:$|^\.lock$') · core goes to: $(cut -c1-40 /proc/sys/kernel/core_pattern) · ptrace guard: $(cat /proc/sys/kernel/yama/ptrace_scope 2>/dev/null)"

h "things that start by themselves"
echo "cron: $(ls /etc/cron.d 2>/dev/null | paste -sd' ') · root's own lines: $(crontab -l 2>/dev/null | grep -vcE '^#|^$')"
echo "services added by hand: $(find /etc/systemd/system -maxdepth 1 -type f \( -name '*.service' -o -name '*.timer' \) -printf '%f ' 2>/dev/null)"
echo; echo "=== END (nothing was changed) ==="
