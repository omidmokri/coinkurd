#!/usr/bin/env bash
cd /opt/entekhab/stream || exit 1
C=entekhab-stream
hide() { grep -vE 'PPS|decode_slice|no frame|Last message' | sed -E 's#rtmps?://[^ ]*#rtmps://***#g'; }
ig_on() { docker exec "$C" sh -c 'p=$(cat /tmp/ig.pid 2>/dev/null) && kill -0 "$p" 2>/dev/null' 2>/dev/null; }
case "${1:-status}" in
  status)  docker ps --filter name=entekhab-stream --format '{{.Names}}  {{.Status}}'; echo "page: $(sed -n 's/^PAGE_URL=//p' .env | tail -1)"
           docker logs entekhab-stream 2>&1 | grep -E '#start|#state|#warn|#fatal' | tail -5
           if ig_on; then echo "instagram: sending since $(docker exec "$C" cat /tmp/ig.start 2>/dev/null)"; else echo "instagram: off"; fi
           echo "processor: $(nproc) cores · load $(cut -d' ' -f1-3 /proc/loadavg)"; docker stats --no-stream --format '{{.CPUPerc}} {{.Name}}' | sort -rn | head -5 ;;
  logs)    docker logs --tail 60 entekhab-stream 2>&1 ;;
  restart) docker compose restart stream ;;
  stop)    docker compose stop stream ;;
  start)   docker compose up -d stream ;;
  program) [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
           case "${2:-}" in
             tv)     U='https://entekhab.net/tv/?stream=1' ;;
             battle) U=$(sed -n 's/^BATTLE_URL=//p' .env | tail -1); [ -n "$U" ] || U='https://entekhab.net/battle/?stream=1' ;;
             *)      echo "use: entekhab-stream program tv|battle"; exit 1 ;;
           esac
           sed -i '/^PAGE_URL=/d' .env; echo "PAGE_URL=$U" >> .env; docker compose up -d --force-recreate stream >/dev/null && echo "live now shows: $U" ;;
  instagram)
           # Instagram Live gets the upright 9:16 phone panel itself (entekhab-stream panel on), cut from the same screen and
           # encoded at the lowest-cost setting below the YouTube live's priority. Never the small 16:9 picture with bars.
           # 'setup' saves the Stream URL and key once on this server (root only), turns the panel on and starts a watcher that
           # reconnects Instagram every 5 minutes whenever it is not sending (after the ~4 hour end, a restart or a drop), so
           # the only thing left by hand is 'Go live' in Instagram. YouTube is never touched by any of this.
           [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
           IGU=/etc/entekhab/instagram-url; IGK=/etc/entekhab/instagram-key
           running() { [ "$(docker inspect -f '{{.State.Status}}' "$C" 2>/dev/null)" = running ]; }
           geo() { docker exec "$C" cat /tmp/panel.geo 2>/dev/null | grep -Eq '^[0-9]+x[0-9]+\+[0-9]+\+[0-9]+$'; }
           ig_stop() { docker exec "$C" sh -c 'p=$(cat /tmp/ig.pid 2>/dev/null) && kill -INT "$p" 2>/dev/null; rm -f /tmp/ig.pid /tmp/ig.url' 2>/dev/null; }
           ig_go() {   # reads the saved URL and key here and hands them to the container on stdin only (never on a command line)
             [ -s "$IGU" ] && [ -s "$IGK" ] || { echo "no saved Instagram key here; run: entekhab-stream instagram setup"; return 2; }
             geo || { echo "the phone panel is off, so Instagram would get the small picture; run: entekhab-stream panel on"; return 2; }
             printf '%s/%s' "$(tr -d '[:space:]' < "$IGU" | sed 's#/*$##')" "$(tr -d '[:space:]' < "$IGK")" | docker exec -i "$C" sh -c 'umask 077; cat > /tmp/ig.url'
             docker exec -d "$C" sh -c 'U=$(cat /tmp/ig.url); rm -f /tmp/ig.url; date -u "+%H:%M UTC" > /tmp/ig.start; echo $$ > /tmp/ig.pid
               G=$(cat /tmp/panel.geo); S=${G%%+*}; P=${G#*+}; X=${P%%+*}; Y=${P#*+}
               A="-f lavfi -i anullsrc=r=44100:cl=stereo"; [ -S /tmp/xdg/pulse/native ] && A="-thread_queue_size 512 -f pulse -i s.monitor"
               exec nice -n 10 ffmpeg -hide_banner -loglevel error -nostats -thread_queue_size 512 -f x11grab -draw_mouse 0 -framerate 30 -video_size "$S" -i ":99.0+$X,$Y" \
                 $A -vf "scale=720:1280:flags=bicubic" -c:v libx264 -preset ultrafast -tune zerolatency -threads 2 \
                 -pix_fmt yuv420p -b:v 2500k -maxrate 2500k -bufsize 5000k -g 60 -keyint_min 60 -sc_threshold 0 -c:a aac -b:a 128k -ar 44100 -ac 2 \
                 -rw_timeout 20000000 -f flv -flvflags no_duration_filesize "$U" > /tmp/ig.log 2>&1'
             sleep 15; ig_on; }
           case "${2:-start}" in
             setup)  running || { echo "the YouTube live is not running here; start it first: entekhab-stream start"; exit 1; }
                     echo "Instagram Live Producer > Persistent stream key: copy the two values and type them here (they stay on this server only)."
                     read -rp "Instagram Stream URL: " U </dev/tty; U=$(printf '%s' "$U" | tr -d '[:space:]')
                     [[ "$U" =~ ^rtmps?://[A-Za-z0-9.-]+(:[0-9]{2,5})?(/[A-Za-z0-9._~-]*)*/?$ ]] || { echo "that is not the Stream URL (it starts with rtmps://)"; exit 1; }
                     read -rsp "Instagram Stream key (hidden): " K </dev/tty; echo; K=$(printf '%s' "$K" | tr -d '[:space:]')
                     [[ "$K" =~ ^[A-Za-z0-9._~?=\&%:+-]{8,600}$ ]] || { unset K; echo "that does not look like the Stream key"; exit 1; }
                     install -d -m 700 /etc/entekhab 2>/dev/null || true
                     ( umask 077; printf '%s' "$U" > "$IGU.new"; printf '%s' "$K" > "$IGK.new" ); unset K U
                     chown root:root "$IGU.new" "$IGK.new"; chmod 600 "$IGU.new" "$IGK.new"; mv "$IGU.new" "$IGU"; mv "$IGK.new" "$IGK"
                     echo "[OK] key saved (root only)"
                     if ! grep -q '^PANEL=1$' .env || ! geo; then
                       sed -i '/^PANEL=/d' .env; echo "PANEL=1" >> .env
                       echo "[..] turning the phone panel on: YouTube drops for about a minute and comes back by itself"
                       docker compose up -d --force-recreate stream >/dev/null
                       for i in $(seq 60); do geo && break; sleep 3; done
                       geo || { echo "[FAIL] the phone panel did not start; send me: entekhab-stream logs"; exit 1; }
                       sleep 20
                     fi
                     echo "[OK] phone panel on"
                     cat > /etc/systemd/system/entekhab-ig.service <<'U'
[Unit]
Description=Entekhab: reconnect Instagram Live when it is not sending
[Service]
Type=oneshot
ExecStart=/usr/local/bin/entekhab-stream instagram ensure
U
                     cat > /etc/systemd/system/entekhab-ig.timer <<'U'
[Unit]
Description=Entekhab: check Instagram Live every 5 minutes
[Timer]
OnBootSec=3min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
U
                     rm -f /etc/cron.d/entekhab-ig; systemctl daemon-reload; systemctl enable --now entekhab-ig.timer >/dev/null 2>&1
                     echo "[OK] watcher on: reconnects Instagram every 5 minutes when needed (log: journalctl -u entekhab-ig)"
                     ig_stop; sleep 2; echo "[..] connecting to Instagram ..."
                     if ig_go; then echo "[OK] instagram: sending the phone panel. Press 'Go live' in Instagram Live Producer. After Instagram ends a live (~4 hours) the watcher reconnects by itself; just press 'Go live' again."
                     else echo "[FAIL] instagram did not take the picture:"; docker exec "$C" sh -c 'tail -n 5 /tmp/ig.log 2>/dev/null' | hide; exit 1; fi
                     echo "--- YouTube now:"; docker logs entekhab-stream 2>&1 | grep -E '#state|#warn|#fatal' | tail -2 | hide
                     echo "processor: load $(cut -d' ' -f1-3 /proc/loadavg) on $(nproc) cores" ;;
             ensure) [ -s "$IGU" ] && [ -s "$IGK" ] || exit 0; running || exit 0; geo || exit 0; ig_on && exit 0
                     ig_stop; if ig_go; then echo "instagram: reconnected"; else echo "instagram: reconnect failed"; docker exec "$C" sh -c 'tail -n 3 /tmp/ig.log 2>/dev/null' | hide; fi ;;
             stop)   ig_stop; sleep 2; echo "instagram: stopped (YouTube keeps going; the watcher reconnects it within 5 minutes unless: entekhab-stream instagram auto off)" ;;
             auto)   case "${3:-}" in
                       off) systemctl disable --now entekhab-ig.timer >/dev/null 2>&1; ig_stop; echo "instagram: watcher off and stopped" ;;
                       on)  systemctl enable --now entekhab-ig.timer >/dev/null 2>&1 && echo "instagram: watcher on" ;;
                       *)   echo "use: entekhab-stream instagram auto on|off"; exit 1 ;;
                     esac ;;
             status) if ig_on; then echo "instagram: sending since $(docker exec "$C" cat /tmp/ig.start 2>/dev/null)"; else echo "instagram: off"; fi
                     echo "watcher: $(systemctl is-active entekhab-ig.timer 2>/dev/null)"; docker exec "$C" sh -c 'tail -n 5 /tmp/ig.log 2>/dev/null' | hide ;;
             start)  running || { echo "the YouTube live is not running here; start it first: entekhab-stream start"; exit 1; }
                     ig_on && { echo "instagram is already sending"; exit 0; }
                     ig_go; R=$?; if [ $R = 0 ]; then echo "instagram: sending. Press 'Go live' in Instagram Live Producer."
                     elif [ $R = 2 ]; then exit 1; else echo "instagram did not take the picture:"; docker exec "$C" sh -c 'tail -n 5 /tmp/ig.log 2>/dev/null' | hide; exit 1; fi ;;
             *)      echo "use: entekhab-stream instagram setup|start|stop|status|auto on|off"; exit 1 ;;
           esac ;;
  panel)   # the upright 9:16 phone panel beside the TV picture (one browser draws both); on/off recreates the live (~1 min)
           [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
           case "${2:-}" in
             on)  sed -i '/^PANEL=/d' .env; echo "PANEL=1" >> .env ;;
             off) sed -i '/^PANEL=/d' .env ;;
             *)   echo "use: entekhab-stream panel on|off"; exit 1 ;;
           esac
           docker compose up -d --force-recreate stream >/dev/null && echo "phone panel: $2 (YouTube is back in about a minute; Instagram reconnects by itself within 5 minutes)" ;;
  bench)   # measures the page's frame rate and the processor with and without the phone panel; YouTube pauses ~3 minutes
           [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
           echo "measuring: the YouTube live pauses for about 3 minutes and then starts again by itself"
           docker compose stop stream >/dev/null 2>&1
           for P in 0 1; do echo "--- phone panel $([ $P = 1 ] && echo on || echo off)"
             docker compose run --rm -T --no-deps -e MODE=bench -e PANEL=$P -e BENCH_SECONDS=40 stream 2>&1 | grep -E '#bench|#fatal' | hide; done
           docker compose up -d stream >/dev/null 2>&1 && echo "YouTube live: started again" ;;
  key)     [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }; read -rsp "Paste the new YouTube stream key (hidden): " K </dev/tty; echo
           K=$(printf '%s' "$K" | tr -d '[:space:]'); [[ "$K" =~ ^[A-Za-z0-9_-]{8,64}$ ]] || { echo "not a stream key"; exit 1; }
           umask 077; printf '%s' "$K" > /etc/entekhab/youtube-key.new; unset K; chown root:10902 /etc/entekhab/youtube-key.new
           chmod 640 /etc/entekhab/youtube-key.new; mv /etc/entekhab/youtube-key.new /etc/entekhab/youtube-key; docker compose restart stream ;;
  *)       echo "use: entekhab-stream status|logs|restart|stop|start|program tv|battle|instagram setup|start|stop|status|auto on|off|panel on|off|bench|key" ;;
esac
