#!/usr/bin/env bash
# Entekhab: the 24-hour market digest for the YouTube live (description + live chat), once a day from this server.
# Installs the script (checked by checksum), a daily timer at 17:30 UTC (21:00 Tehran) and the command:
#   entekhab-digest dry     shows today's digest, posts nothing
#   entekhab-digest auth    one-time approval on your phone (Google sign-in for limited devices); then posting starts
#   entekhab-digest run     posts now
set -Eeuo pipefail
COMMIT="870933358b85ead947eb101838e1966b54adeb2d"
SHA=1e3d57a0bd4d8f3308a0afe959de419add9a64799b7a8f874d858f3af20f25cf
die() { echo "[FAIL] $*"; exit 1; }
[ "$(id -u)" = 0 ] || die "run as root"
command -v python3 >/dev/null || die "python3 is missing"
mkdir -p /opt/entekhab/digest /var/lib/entekhab; cd /opt/entekhab/digest
curl -fsSL "https://raw.githubusercontent.com/omidmokri/coinkurd/$COMMIT/server/digest/yt_digest.py" -o yt_digest.py.new
echo "$SHA  yt_digest.py.new" | sha256sum -c --quiet || die "the script did not match its checksum"
mv yt_digest.py.new yt_digest.py; chmod 755 yt_digest.py
cat > /usr/local/bin/entekhab-digest <<'EOF'
#!/usr/bin/env bash
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
case "${1:-dry}" in
  dry|auth|run) exec python3 /opt/entekhab/digest/yt_digest.py "$1" ;;
  status) [ -s /etc/entekhab/youtube-oauth.json ] && echo "approved: yes" || echo "approved: not yet (run: entekhab-digest auth)"
          [ -s /var/lib/entekhab/yt-digest.json ] && cat /var/lib/entekhab/yt-digest.json && echo; systemctl list-timers entekhab-digest.timer --no-pager | head -3 ;;
  *) echo "use: entekhab-digest dry|auth|run|status" ;;
esac
EOF
chmod 755 /usr/local/bin/entekhab-digest
cat > /etc/systemd/system/entekhab-digest.service <<'EOF'
[Unit]
Description=Entekhab TV: 24-hour digest to the YouTube live
ConditionPathExists=/etc/entekhab/youtube-oauth.json
After=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/bin/python3 /opt/entekhab/digest/yt_digest.py run
TimeoutStartSec=900
EOF
cat > /etc/systemd/system/entekhab-digest.timer <<'EOF'
[Unit]
Description=Entekhab TV digest, daily
[Timer]
OnCalendar=*-*-* 17:30:00 UTC
Persistent=true
[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload; systemctl enable --now entekhab-digest.timer >/dev/null
echo "[OK] installed. Today's digest, as it will be posted:"; echo
python3 /opt/entekhab/digest/yt_digest.py dry | head -40
