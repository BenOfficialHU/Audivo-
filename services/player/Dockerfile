# BNetwork Music – Phase 0 player + Chromium + PulseAudio
FROM node:20-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    TZ=Europe/Budapest \
    PORT=3080 \
    DATA_DIR=/data/player \
    CHROMIUM_USER_DATA=/data/chromium \
    PERSIST_PATH=/data/player/player-state.json \
    BROWSER_HEADLESS=false \
    ALSA_DEVICE=plughw:CARD=PCH,DEV=0 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PULSE_RUNTIME_PATH=/tmp/pulse \
    XDG_RUNTIME_DIR=/tmp/runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libglib2.0-0 \
    libgtk-3-0 \
    libnss3 \
    libpango-1.0-0 \
    libx11-xcb1 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxkbcommon0 \
    libxrandr2 \
    pulseaudio \
    pulseaudio-utils \
    alsa-utils \
    procps \
    xvfb \
    xauth \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install \
    && npx playwright install --with-deps chromium

COPY tsconfig.json ./
COPY src ./src
COPY public ./public
COPY docker/entrypoint.sh /entrypoint.sh
COPY docker/pulse-client.conf /etc/pulse/client.conf
COPY docker/pulse-daemon.conf /etc/pulse/daemon.conf
COPY docker/default.pa /etc/pulse/default.pa

RUN npm run build \
    && npm prune --omit=dev \
    && chmod +x /entrypoint.sh \
    && mkdir -p /data/player /data/chromium /tmp/pulse /tmp/runtime \
    && adduser --disabled-password --gecos "" --uid 10001 appuser \
    && usermod -aG audio appuser \
    && chown -R appuser:appuser /app /data /tmp/pulse /tmp/runtime /ms-playwright

USER appuser

EXPOSE 3080

HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=5 \
  CMD curl -fsS "http://127.0.0.1:${PORT}/health" || exit 1

ENTRYPOINT ["/entrypoint.sh"]
CMD ["node", "dist/index.js"]
