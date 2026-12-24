#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
# Entekhab: looks over the running backtest (reads only), and makes `entekhab-backtest` show that check with the results.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
D=/opt/entekhab/backtest; T=$(mktemp); trap 'rm -f "$T"' EXIT
curl -fsSL --retry 3 "https://raw.githubusercontent.com/omidmokri/coinkurd/46032ac89211fda2f0fb3527deac52b6d7b0ebff/server/backtest/check.py" -o "$T"
echo "8e790006bcb12c29ab3743e950b863198f71f9c139ee1c735c02d7951944e6d8  $T" | sha256sum -c --quiet
install -m 755 "$T" "$D/check.py"
cat > /usr/local/bin/entekhab-backtest <<'EOF'
#!/usr/bin/env bash
# Author: Omid Dabbaghchi Mokri
D=/opt/entekhab/backtest; O=$D/out
[ "${1:-}" = stop ] && { docker stop -t 10 entekhab-backtest >/dev/null && echo stopped; exit; }
echo "container: $(docker inspect -f '{{.State.Status}} restarts={{.RestartCount}}' entekhab-backtest 2>/dev/null || echo none)"
if [ -f "$O/all.txt" ]; then cat "$O/all.txt"; elif [ -f "$O/main.txt" ]; then cat "$O/main.txt"; else echo "results are not ready yet"; docker logs --tail 5 entekhab-backtest 2>&1; fi
python3 "$D/check.py"
EOF
chmod 755 /usr/local/bin/entekhab-backtest
echo "container: $(docker inspect -f '{{.State.Status}} restarts={{.RestartCount}}' entekhab-backtest 2>/dev/null || echo none)"
docker logs --tail 6 entekhab-backtest 2>&1
python3 "$D/check.py" 25
