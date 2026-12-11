# Coin_Kurd Telegram bot (scripts/refbot.py) on Omid's server: the same tools the GitHub runner gave it.
FROM mcr.microsoft.com/playwright/python:v1.66.0-noble
ENV DEBIAN_FRONTEND=noninteractive PIP_NO_CACHE_DIR=1 PYTHONUNBUFFERED=1
RUN apt-get update -q && apt-get install -y -q --no-install-recommends git ffmpeg gh ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN pip install --break-system-packages -q requests beautifulsoup4 pillow arabic-reshaper python-bidi fonttools yt-dlp playwright==1.66.0
# git asks this helper for the GitHub token, which lives only in the container's environment (never on disk)
RUN git config --system credential.helper '!f() { echo username=x-access-token; echo "password=$GH_TOKEN"; }; f' \
 && git config --system user.name "Omid Dabbaghchi Mokri" \
 && git config --system user.email "omidmokri@users.noreply.github.com" \
 && git config --system --add safe.directory '*'
COPY run.sh /usr/local/bin/tgbot-run
RUN chmod 755 /usr/local/bin/tgbot-run
ENV HOME=/tmp
ENTRYPOINT ["/usr/local/bin/tgbot-run"]
