# Összefoglaló – Stabilizáció, hangkimenetek, AirPlay / HITSTER / Spotify előkészítés

**Dátum:** 2026-05-12

## Elkészült ebben a körben

### Audit
- `docs/STABILIZATION-AUDIT.md` – működő / részleges / hiányzó funkciók

### Font Awesome
- Kit 403 domain-korlátozás azonosítva (szerver oldali fetch)
- `fa-loader.js`: Kit + Free CDN fallback
- `docs/FONT-AWESOME.md` – felhasználói domain teendők (`music.bnetwork.hu`, localhost, 127.0.0.1)
- `fa-regular` → solid + opacity (kit-független kedvenc ikon)

### UI
- Shell scroll: rögzített sidebar/player, görgethető tartalom
- Topbar: vissza/előre, nagyobb kereső, téma váltó, hangkimenet badge
- Player bar: idle állapot, nincs hamis YouTube badge üresen
- Home: gyorsműveletek, Auto-DJ badge, következő számok
- Iframe magasság a lejátszóhoz igazítva

### YouTube / history
- Player → Laravel `POST /internal/play-history` (tokenes)
- Metrics: `/api/metrics` (keresés / track start minták)

### Hangkimenet
- Admin `/admin/audio` – BNetwork – Konyha konfiguráció
- Biztonságos hangerőpróba (max 25%, visszaállítás)

### AirPlay
- Compose `airplay` profile + `docker/airplay/shairport-sync.conf`
- **Nem validált** Windows-on / NAS-on még

### HITSTER
- `/hitster` mód: pause + Auto-DJ off + meta elrejtés
- Nincs HITSTER API

### Spotify
- `docs/SPOTIFY-PREP.md` (ADR) – kód nélkül

### Tesztek
- `docs/TEST-PLAN-STABILITY.md` – manuális NAS terv
- Player unit tesztek: futtatandó a kör végén

## Ismert korlátok

- Search/Queue/Party továbbra is iframe
- AirPlay / JACK / Premium / 24h / 5 vendég: manuális NAS
- Hangforrás-arbitráció (YouTube vs AirPlay) még szabálymotor nélkül – dokumentált irány
- Spotify nincs implementálva (szándékos)

## Felhasználói teendő most

1. Font Awesome Kit domainek hozzáadása  
2. `.env`: `BN_INTERNAL_TOKEN` + `LARAVEL_INTERNAL_URL` history sync-hez  
3. NAS: AirPlay profile + JACK próba  
