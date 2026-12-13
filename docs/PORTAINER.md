# Audivo – Portainer deploy

Stack file: [`docker-compose.portainer.yml`](../docker-compose.portainer.yml)

## Images (`v0.1.0`)

- `ghcr.io/benofficialhu/audivo-backend:v0.1.0`
- `ghcr.io/benofficialhu/audivo-player:v0.1.0`
- `ghcr.io/benofficialhu/audivo-web:v0.1.0`

## Required env

| Variable | Notes |
|----------|--------|
| `APP_URL` | Public HTTPS URL |
| `BN_SETUP_TOKEN` | One-time setup gate |
| `DB_PASSWORD` / `DB_ROOT_PASSWORD` | Strong secrets |
| `IMAGE_TAG` | `v0.1.0` |

Optional: `WEB_PORT` (default **8188**), `ALSA_DEVICE`, `YOUTUBE_API_KEY`, `TRUSTED_PROXIES`.

## First boot

1. Deploy stack  
2. Open `/setup`  
3. Enter `BN_SETUP_TOKEN` → wizard → SuperAdmin  

Restart does **not** reopen the wizard after `setup_completed`.
