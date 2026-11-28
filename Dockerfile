FROM node:24-bookworm-slim AS frontend-build

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN mkdir -p /app/public && npm run build

FROM node:24-bookworm-slim AS runtime

ENV NODE_ENV=production \
    HOME=/home/skyon \
    PUPPETEER_CACHE_DIR=/home/skyon/.cache/puppeteer

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates \
      fonts-liberation \
      libasound2 \
      libatk-bridge2.0-0 \
      libatk1.0-0 \
      libc6 \
      libcairo2 \
      libcups2 \
      libdbus-1-3 \
      libdrm2 \
      libexpat1 \
      libfontconfig1 \
      libgbm1 \
      libgcc-s1 \
      libglib2.0-0 \
      libgtk-3-0 \
      libnspr4 \
      libnss3 \
      libpango-1.0-0 \
      libstdc++6 \
      libx11-6 \
      libx11-xcb1 \
      libxcb1 \
      libxcomposite1 \
      libxdamage1 \
      libxext6 \
      libxfixes3 \
      libxrandr2 \
      libxrender1 \
      libxshmfence1 \
      libxss1 \
      libxtst6 \
      xdg-utils \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 skyon \
    && useradd --system --uid 10001 --gid skyon --home-dir /home/skyon --create-home skyon \
    && mkdir -p /app/data/uploads /app/.wwebjs_auth /home/skyon/.cache/puppeteer \
    && chown -R skyon:skyon /app /home/skyon

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --chown=skyon:skyon server.js bot.js ./
COPY --chown=skyon:skyon src ./src
COPY --chown=skyon:skyon data/knowledge ./seed-knowledge
COPY --from=frontend-build --chown=skyon:skyon /app/public ./public
COPY --chown=skyon:skyon docker/entrypoint.sh ./docker/entrypoint.sh
RUN chmod 755 ./docker/entrypoint.sh

USER skyon
EXPOSE 3000
ENTRYPOINT ["/app/docker/entrypoint.sh"]
