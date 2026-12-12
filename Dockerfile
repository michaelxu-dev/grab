# syntax=docker/dockerfile:1

# --- build: compile the React app, keep only runtime deps -------------------
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# --- runtime: Node + yt-dlp + ffmpeg ----------------------------------------
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv ffmpeg ca-certificates tini \
 && rm -rf /var/lib/apt/lists/*

# yt-dlp lives in a venv owned by the app user, so the entrypoint can upgrade it
# on start without root. Site extractors break often; a stale yt-dlp is the
# most common reason downloads fail.
RUN python3 -m venv /opt/yt-dlp \
 && /opt/yt-dlp/bin/pip install --no-cache-dir -U "yt-dlp[default]" \
 && chown -R node:node /opt/yt-dlp

ENV PATH=/opt/yt-dlp/bin:$PATH \
    NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3002 \
    WORK_DIR=/tmp/grab \
    DATA_DIR=/app/data \
    YTDLP_UPDATE_ON_START=1

WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/shared ./shared
COPY --chown=node:node --chmod=755 docker-entrypoint.sh /usr/local/bin/
# Lifetime counters. Owned by node so a fresh named volume mounted here is writable.
RUN mkdir -p /app/data && chown node:node /app/data
VOLUME /app/data

USER node
EXPOSE 3002
HEALTHCHECK --interval=60s --timeout=10s --start-period=60s \
  CMD node -e "fetch('http://127.0.0.1:3002/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

ENTRYPOINT ["tini", "--", "docker-entrypoint.sh"]
CMD ["node", "node_modules/tsx/dist/cli.mjs", "server/index.ts"]
