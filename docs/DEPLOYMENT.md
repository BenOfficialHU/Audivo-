# Telepítés – BNetwork Music

## Célkörnyezet

| Elem | Érték |
|------|-------|
| Host | ZimaOS NAS, x86_64 |
| IP | a NAS LAN címe (helyi `.env` / NPM) |
| Domain | pl. `music.example.com` (NPM) |
| Időzóna | Europe/Budapest |
| Hang | `/dev/snd`, `plughw:CARD=PCH,DEV=0` |
| Adatok | pl. `/DATA/AppData/bnetwork-music` |

**Fontos:** Ne módosíts meglévő konténereket / stackeket. Ez külön compose projekt.

## Előfeltételek

- Docker + Docker Compose (vagy Portainer)
- A Docker felhasználó / konténer eléri a `/dev/snd` eszközt
- Portok szabadok (alap: `8188` web, `3080` player)

Host oldali gyors ALSA ellenőrzés (NAS shell):

```bash
aplay -l
# várható: kártya PCH / HDA Intel
speaker-test -D plughw:CARD=PCH,DEV=0 -c 2 -t wav
```

## Gyors telepítés (CLI)

```bash
# 1) Projekt másolása
mkdir -p /DATA/AppData/bnetwork-music
# másold ide a repo tartalmát, vagy git clone

cd /DATA/AppData/bnetwork-music

# 2) Környezet
cp .env.example .env
# szerkeszd: ALSA_DEVICE, TZ, PORT, stb.

# 3) Volume könyvtárak
mkdir -p data/player data/chromium data/mariadb data/laravel-storage data/logs

# 4) Indítás
docker compose up -d --build

# 5) Laravel migráció + első admin (backend konténerben)
docker compose exec backend php artisan migrate --force
docker compose exec backend php artisan bn:create-admin

# 6) Logok
docker compose logs -f web backend player
```

Web UI: `http://<NAS_LAN_IP>:8188`  
Player (belső/LAN debug): `http://<NAS_LAN_IP>:3080`

## Portainer

1. Stacks → Add stack  
2. Nevezd el: `bnetwork-music`  
3. Prod: illeszd be a `docker-compose.portainer.yml` tartalmát (GHCR image-ek, `IMAGE_TAG=v0.1.0`)  
4. Environment variables: `IMAGE_PREFIX`, `IMAGE_TAG`, `BN_SETUP_TOKEN`, `DB_*`, `APP_URL` (lásd `docs/PORTAINER.md`)  
5. Deploy  
6. A stack **ne** csatlakozzon idegen projektek hálózatához, hacsak nem szükséges  

Device mapping Portainerben: a compose `devices: /dev/snd:/dev/snd` sorát tartsd meg. Ha a UI felülírja, ellenőrizd a konténer Host Config → Devices listáját.

## Nginx Proxy Manager

1. Proxy Host: `music.example.com` → `http://<NAS_LAN_IP>:8188` (Nginx `web`)  
2. Websocket támogatás: **engedélyezve** (Socket.IO a player felé – NPM / külön location a player portra, vagy reverse proxy a playerhez)  
3. SSL: belső CA / Let’s Encrypt  
4. A player `3080` portját ne tedd ki a WAN-ra közvetlenül  

## AirPlay (opcionális)

```bash
docker compose --profile airplay up -d
```

Eszköznév: `BNetwork – Konyha` (`docker/airplay/shairport-sync.conf`).  
Host network + `/dev/snd`. **Ne** publikáld WAN-ra. MikroTik/VPN-t ne módosíts.  
AirPlay 2: image függő – NAS-on ellenőrizendő. Windows localhoston nem validált.

## Spotify (keresés + Connect váz)

Keresés: `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` a player `.env`-ben (vagy Admin → Spotify mentés + runtime sync).  
Connect receiver (nem validált hang nélkül):

```bash
docker compose --profile spotify up -d
```

Részletek: `docs/SPOTIFY-PREP.md`.

## Hang konfiguráció

`.env` példa:

```env
ALSA_DEVICE=plughw:CARD=PCH,DEV=0
AUDIO_BACKEND=pulse
TZ=Europe/Budapest
BN_INTERNAL_TOKEN=generate-a-long-random-string
LARAVEL_INTERNAL_URL=http://backend:8000
```

Ha nincs hang:

1. `docker compose exec player ls -la /dev/snd`  
2. `docker compose exec player pactl info`  
3. Host `aplay -l` vs konténer eszköznevek egyezése  
4. Próbáld: `ALSA_DEVICE=default` vagy `hw:0,0`  

## Frissítés (prototípus)

```bash
cd /DATA/AppData/bnetwork-music
docker compose pull   # ha image registry-t használsz
git pull              # ha git alapú
docker compose up -d --build
```

A `data/chromium` volume megőrzése megtartja a böngészőprofilt.

## Mentés / visszaállítás

**Mentendő:**

- `data/mariadb/` – Laravel adatok  
- `data/laravel-storage/` – feltöltések / app storage  
- `data/player/` – várólista / Party állapot  
- `data/chromium/` – böngészőprofil (érzékeny!)  
- `.env` – titkok, külön biztonságos helyre  

```bash
tar -czvf bnetwork-music-backup-$(date +%F).tar.gz data .env
```

**Visszaállítás:** állítsd le a stacket, csomagold ki, `docker compose up -d`.

## Leállítás

```bash
docker compose down
# volume-ok megmaradnak; teljes törlés:
# docker compose down -v   # FIGYELEM: törli a named volume-okat
```
