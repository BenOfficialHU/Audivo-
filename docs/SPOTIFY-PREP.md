# ADR-011: Spotify integráció

**Státusz:** Keresés folyamatban · Connect lejátszás váz (nem validált)  
**Dátum:** 2026-05-12 · frissítve 2026-12-13  

## Kontextus

YouTube + Party elsőbbséget élvez. Spotify opcionális; látszat-integráció tilos.

## Két külön út

| Réteg | Technológia | Státusz |
|-------|-------------|--------|
| **Keresés / metaadat / borító** | Spotify Web API (Client Credentials) | Player `providers/spotify` + duális `/api/search` merge |
| **Központi lejátszás** | Spotify Connect (librespot / spotifyd) | Compose profile `spotify` váz – NAS hang nélkül **nem** „működik” |

Web Playback SDK a Chromiumban **nem** cél most (Premium + OAuth + klienshang, nem központi ALSA).

## Keresés (éles API)

- Env / admin: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` (titkosítva Laravel `app_settings`-ben is).
- Token cache a playerben; csak `search` + album image.
- Duális keresés: YouTube Data API + Spotify `Promise.allSettled`; badge `YouTube` / `Spotify` / mindkettő.
- Preferált szolgáltató: `PREFERRED_PROVIDER` / admin `preferred_provider`.
- Csak-Spotify találat: UI toast „Connect után”; queue API `501 spotify_connect_pending` – **nincs** mock play.

## Connect (később / váz)

```bash
docker compose --profile spotify up -d
```

- Image: `ghcr.io/librespot-org/librespot` (váz; image/tag változhat).
- Ugyanaz az ALSA sink, mint YouTube / AirPlay (`ALSA_DEVICE`).
- Felhasználó a telefon Spotify appjából csatlakozik a „BNetwork – Konyha” eszközhöz.
- Premium tipikusan szükséges; ToS / üzemeltetés külön ellenőrzés.

## Hangforrás (terv)

Connect után: `audioSource=spotify` a központi hangforrás-váltóban; YouTube pause + queue megőrzés (HITSTER/AirPlay mintájára). Közös YT+SP queue auto-failover Connect nélkül **nincs**.

## Hitelesítés

- Connect: telefon app → eszköz (nincs app-kulcs a lejátszáshoz).
- Web API keresés: Developer Dashboard + Client Credentials; kulcsok env/DB titkosítva, soha forráskódban.

## Explicit nem most

- Több párhuzamos Party szoba (`party_max_concurrent` > 1 valódi multi-room).
- Spotify Web Playback SDK.
- „Működik” állítás NAS/Windows hangvalidáció nélkül.
