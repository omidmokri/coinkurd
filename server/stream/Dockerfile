# The «نبرد من» page as a 24/7 YouTube live: a real browser on a virtual screen, its picture and sound sent by ffmpeg.
FROM mcr.microsoft.com/playwright:v1.66.0-noble
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ffmpeg pulseaudio fonts-noto-core \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund playwright-core@1.66.0 && npm cache clean --force
COPY stream.mjs overlay.js /app/
ENV NODE_ENV=production HOME=/tmp XDG_RUNTIME_DIR=/tmp/xdg PULSE_SERVER=unix:/tmp/xdg/pulse/native
CMD ["node", "/app/stream.mjs"]
