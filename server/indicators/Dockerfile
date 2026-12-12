FROM mcr.microsoft.com/playwright:v1.66.0-noble
WORKDIR /app
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund playwright-core@1.66.0 && npm cache clean --force
COPY runner.mjs markets.mjs corefix.mjs /app/
ENV NODE_ENV=production HOME=/tmp
CMD ["node", "/app/runner.mjs"]
