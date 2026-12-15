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
           # Instagram Live from the same picture YouTube gets (no second drawing): the whole 16:9 frame is placed in Instagram's
           # upright 720x1280 frame with the channel's dark colour above and below, encoded at the lowest-cost setting and at
           # lower priority than the YouTube live. Instagram ends each live after about 4 hours; then run this again with the
           # new key. YouTube is never touched by any of this.
           [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
           [ "$(docker inspect -f '{{.State.Status}}' "$C" 2>/dev/null)" = running ] || { echo "the YouTube live is not running here; start it first: entekhab-stream start"; exit 1; }
           case "${2:-start}" in
             stop)   docker exec "$C" sh -c 'p=$(cat /tmp/ig.pid 2>/dev/null) && kill -INT "$p" 2>/dev/null; rm -f /tmp/ig.pid /tmp/ig.url' 2>/dev/null
                     sleep 2; echo "instagram: stopped (YouTube keeps going)" ;;
             status) if ig_on; then echo "instagram: sending since $(docker exec "$C" cat /tmp/ig.start 2>/dev/null)"; else echo "instagram: off"; fi
                     docker exec "$C" sh -c 'tail -n 5 /tmp/ig.log 2>/dev/null' | hide ;;
             start)  if ig_on; then echo "instagram is already sending; to use a new key first run: entekhab-stream instagram stop"; exit 1; fi
                     read -rp "Instagram Stream URL: " U </dev/tty; U=$(printf '%s' "$U" | tr -d '[:space:]')
                     [[ "$U" =~ ^rtmps?://[A-Za-z0-9.-]+(:[0-9]{2,5})?(/[A-Za-z0-9._~-]*)*/?$ ]] || { echo "that is not the Stream URL (it starts with rtmps://)"; exit 1; }
                     read -rsp "Instagram Stream key (hidden): " K </dev/tty; echo; K=$(printf '%s' "$K" | tr -d '[:space:]')
                     [[ "$K" =~ ^[A-Za-z0-9._~?=\&%:+-]{8,600}$ ]] || { unset K; echo "that does not look like the Stream key"; exit 1; }
                     printf '%s/%s' "${U%/}" "$K" | docker exec -i "$C" sh -c 'umask 077; cat > /tmp/ig.url'; unset K U
                     # with the phone panel on (entekhab-stream panel on), Instagram gets the panel itself, cut from the same screen;
                     # otherwise the whole 16:9 picture in the upright frame, as before
                     docker exec -d "$C" sh -c 'U=$(cat /tmp/ig.url); rm -f /tmp/ig.url; date -u "+%H:%M UTC" > /tmp/ig.start; echo $$ > /tmp/ig.pid
                       G=$(cat /tmp/panel.geo 2>/dev/null)
                       if printf "%s" "$G" | grep -Eq "^[0-9]+x[0-9]+\+[0-9]+\+[0-9]+$"; then
                         S=${G%%+*}; P=${G#*+}; X=${P%%+*}; Y=${P#*+}
                         exec nice -n 10 ffmpeg -hide_banner -loglevel error -nostats -thread_queue_size 512 -f x11grab -draw_mouse 0 -framerate 30 -video_size "$S" -i ":99.0+$X,$Y" \
                           -thread_queue_size 512 -f pulse -i s.monitor -vf "scale=720:1280:flags=bicubic" -c:v libx264 -preset ultrafast -tune zerolatency -threads 2 \
                           -pix_fmt yuv420p -b:v 2500k -maxrate 2500k -bufsize 5000k -g 60 -keyint_min 60 -sc_threshold 0 -c:a aac -b:a 128k -ar 44100 -ac 2 \
                           -f flv -flvflags no_duration_filesize "$U" > /tmp/ig.log 2>&1
                       fi
                       exec nice -n 10 ffmpeg -hide_banner -loglevel error -nostats -threads 1 -fflags +genpts -i "udp://127.0.0.1:5010?fifo_size=1000000&overrun_nonfatal=1&timeout=60000000" -map 0:v -map 0:a \
                         -vf "scale=720:-2:flags=bilinear,pad=720:1280:0:(oh-ih)/2:color=0x0b0a1f" -c:v libx264 -preset ultrafast -tune zerolatency -threads 2 \
                         -pix_fmt yuv420p -b:v 2500k -maxrate 2500k -bufsize 5000k -g 60 -keyint_min 60 -sc_threshold 0 -c:a copy -bsf:a aac_adtstoasc \
                         -f flv -flvflags no_duration_filesize "$U" > /tmp/ig.log 2>&1'
                     echo "connecting to Instagram ..."; sleep 15
                     if ig_on; then echo "instagram: sending. Now press 'Go live' in Instagram Live Producer. It ends by itself after about 4 hours."
                     else echo "instagram did not take the picture:"; docker exec "$C" sh -c 'tail -n 5 /tmp/ig.log 2>/dev/null' | hide; exit 1; fi ;;
             *)      echo "use: entekhab-stream instagram [start|stop|status]"; exit 1 ;;
           esac ;;
  panel)   # the upright 9:16 phone panel beside the TV picture (one browser draws both); on/off recreates the live (~1 min)
           [ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }
           case "${2:-}" in
             on)  sed -i '/^PANEL=/d' .env; echo "PANEL=1" >> .env ;;
             off) sed -i '/^PANEL=/d' .env ;;
             *)   echo "use: entekhab-stream panel on|off"; exit 1 ;;
           esac
           docker compose up -d --force-recreate stream >/dev/null && echo "phone panel: $2 (YouTube is back in about a minute; start Instagram again: entekhab-stream instagram)" ;;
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
  *)       echo "use: entekhab-stream status|logs|restart|stop|start|program tv|battle|instagram [stop|status]|panel on|off|bench|key" ;;
esac
