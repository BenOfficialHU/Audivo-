<p align="center">
  <img src="brand/logo-dark.png" alt="Audivo" height="64">
</p>

<h1 align="center">Audivo</h1>

<p align="center"><strong>Your server. Everyone's music.</strong></p>

<p align="center">Developed by <strong>bendev</strong></p>

Self-hosted music server for home, family, and events. Playback happens on the server’s audio output; phones and browsers are remotes. Primary provider: YouTube (IFrame Player API). Optional Party mode for guests on the LAN.

## Features

- Central YouTube playback (Chromium + IFrame) with ALSA/PulseAudio
- Laravel app shell (auth, library, queue/party source of truth)
- Setup Wizard (one-time, `BN_SETUP_TOKEN`) — no baked-in admin password
- Portainer / Docker Compose deploy with prebuilt GHCR images
- Themes: `audivo-dark` / `audivo-light`

## Quick deploy (Portainer)

1. Publish images (or use release `v0.1.0`):
   - `ghcr.io/benofficialhu/audivo-backend`
   - `ghcr.io/benofficialhu/audivo-player`
   - `ghcr.io/benofficialhu/audivo-web`
2. Paste [`docker-compose.portainer.yml`](docker-compose.portainer.yml) into a Portainer stack.
3. Set env: `APP_URL`, `BN_SETUP_TOKEN`, `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `IMAGE_TAG=v0.1.0`.
4. Map NPM to host port **8188** (default `WEB_PORT`).
5. Open `https://your-domain/setup` and complete the wizard.

## Local development

```bash
cp .env.example .env
# Player
cd services/player && npm install && npm run dev:local
# Backend
cd services/backend && composer install
php artisan migrate
php artisan bn:create-admin
php artisan serve
```

## Security

- Never commit `.env`, SQLite DBs, or Chromium profiles (`data/`, `services/player/data/`)
- Secrets (`APP_KEY`, `BN_INTERNAL_TOKEN`) are generated into a Docker volume on first boot
- Font Awesome Free CDN is used by default (optional Kit via `AUDIVO_FA_KIT`)

## License notes

Application code: see repository license (if present). Third-party: Laravel (MIT), daisyUI (MIT), Tailwind CSS (MIT), Font Awesome Free (icons: CC BY 4.0 / fonts: SIL OFL / code: MIT), Playwright/Chromium (respective licenses), Node Express/Socket.IO (MIT).

## Docs

- [Portainer](docs/PORTAINER.md) · [Security](docs/SECURITY.md) · [Architecture](docs/ARCHITECTURE.md)
