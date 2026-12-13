# NAS telepítés és hangvalidáció (ZimaOS)

Rövid útmutató a `music.bnetwork.hu` stackhez. **Ne módosíts** más Portainer stackeket / NPM hostokat.

## Célkörnyezet

| Elem | Érték |
|------|-------|
| NAS | ZimaOS (LAN IP a helyi `.env` / NPM szerint) |
| Domain | pl. music.example.com (Nginx Proxy Manager) |
| Adatok | `/DATA/AppData/bnetwork-music` |
| Hang | `plughw:CARD=PCH,DEV=0` · device `/dev/snd` |

## 1) Fájlok és `.env`

```bash
mkdir -p /DATA/AppData/bnetwork-music
# másold ide a repo tartalmát
cd /DATA/AppData/bnetwork-music
cp .env.example .env
```

Kötelező `.env` mezők (példa):

```env
DATA_ROOT=/DATA/AppData/bnetwork-music
ALSA_DEVICE=plughw:CARD=PCH,DEV=0
APP_URL=https://music.bnetwork.hu
PUBLIC_BASE_URL=https://music.bnetwork.hu
PLAYER_PUBLIC_URL=https://music.bnetwork.hu   # vagy külön player host, ha NPM úgy van
BN_INTERNAL_TOKEN=<hosszú-véletlen>
LARAVEL_INTERNAL_URL=http://backend:8000
LARAVEL_PUBLIC_URL=https://music.bnetwork.hu
LARAVEL_QUEUE_SOT=true
LARAVEL_QUEUE_FALLBACK=false
YOUTUBE_API_KEY=...
```

**Kötelező:** `BN_INTERNAL_TOKEN` nem lehet üres productionben — a player control / sync csak ezzel fogad el hívást.

NPM: proxy `music.bnetwork.hu` → `web:80` (vagy backend). A player `3080`-at **ne** tedd ki WAN-ra.

## 2) Indítás

```bash
# Ellenőrizd: BN_INTERNAL_TOKEN, LARAVEL_QUEUE_SOT=true, LARAVEL_QUEUE_FALLBACK=false
docker compose config >/dev/null
docker compose up -d --build
docker compose exec backend php artisan migrate --force
docker compose exec backend php artisan bn:create-admin
```

Control / Party / queue a böngészőből **ne** a `:3080` playerre menjen közvetlenül — Laravel session + `/player-api/*`.

### Meglévő player fájl-várólista átvitele

A player konténerben / volume-on lévő `player-state.json`:

```bash
docker compose exec backend php artisan bn:import-player-state /data/player/player-state.json --push
# ha a path a backend konténerben más, mountold vagy másold be
```

`--force` csak ha a Laravel várólista már nem üres és cserélni akarod.

## 3) Hang ellenőrzés (NAS shell)

```bash
aplay -l
# várt: HDA Intel PCH / card PCH

speaker-test -D plughw:CARD=PCH,DEV=0 -c 2 -t wav
```

Konténer:

```bash
docker compose exec player ls -la /dev/snd
docker compose exec player curl -fsS http://127.0.0.1:3080/health
```

UI: jelentkezz be → keress YouTube számot → **Lejátszás most** → hallgasd a 3,5 mm kimenetet.

## 4) Party / várólista SoT

- Várólista és Party: **Laravel / MariaDB**
- Player: lejátszás + Socket.IO + Laravel sync (`LARAVEL_INTERNAL_URL` + `BN_INTERNAL_TOKEN`)
- Vendég link: `https://music.bnetwork.hu/party/{CODE}`

## 5) Gyors hibakeresés

| Tünet | Ellenőrzés |
|-------|------------|
| Nincs hang | host `aplay -l`, `ALSA_DEVICE`, `/dev/snd` a playerben |
| Queue nem indul | `BN_INTERNAL_TOKEN` egyezik backend↔player; Laravel `pushPlaybackSync` log |
| Party QR rossz host | `APP_URL` / NPM |
| Player 503 | Chromium / health; `BROWSER_HEADLESS=false` ajánlott |

## 6) Explicit nem ebben a körben

AirPlay / Spotify Connect / Bluetooth hangvalidáció külön profile; lásd `docs/SPOTIFY-PREP.md` és AirPlay compose profile.
