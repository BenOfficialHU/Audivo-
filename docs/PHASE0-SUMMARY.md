# Fázis 0 összefoglaló

**Dátum:** 2026-05-12  
**Cél:** YouTube központi lejátszás + Docker hangútvonal megvalósíthatósága, minimális vezérelhető prototípus.

## Elkészült fájlok (főelemek)

```
AGENTS.md
README.md
.gitignore
.env.example
docker-compose.yml
docs/
  ARCHITECTURE.md
  ROADMAP.md
  TASKS.md
  DEPLOYMENT.md
  SECURITY.md
  DECISIONS.md
  YOUTUBE.md
  PHASE0-SUMMARY.md
services/player/
  Dockerfile
  package.json
  tsconfig.json
  docker/entrypoint.sh
  docker/default.pa
  docker/pulse-*.conf
  public/index.html      # vezérlő UI
  public/player.html     # YouTube IFrame host
  public/app.js
  src/index.ts
  src/server.ts
  src/engine.ts
  src/youtube-browser.ts
  src/logger.ts
  src/persist.ts
  src/types.ts
  src/extract.test.ts
```

## Architektúra (prototípus)

Egy szolgáltatás: `bnetwork-music-player`

1. Express REST + Socket.IO + statikus vezérlő UI  
2. Playwright Chromium (Xvfb) betölti a `player.html`-t  
3. YouTube IFrame Player API – play/pause/volume/seek/load  
4. PulseAudio → `ALSA_DEVICE`  
5. Állapot persist: `data/player/player-state.json`  
6. Böngészőprofil: `data/chromium`  

Laravel / MariaDB / Party **szándékosan nincs**.

## Követelményellenőrzés

| # | Követelmény | Eredmény |
|---|-------------|----------|
| 1 | YouTube videó indítása | Implementálva (IFrame); NAS-on ellenőrizendő |
| 2 | Webes vezérlés | Implementálva |
| 3 | Pause / resume / volume | Implementálva |
| 4 | Fizikai hangkimenet | Docker útvonal kész; **hardverteszt függőben** (T0-A1) |
| 5 | Nincs kézi cookie-export | Teljesül (ADR-001) |
| 6 | Hibák / timing napló | JSON log `timing` + error események |
| 7 | Több szám sorban | Várólista + auto-next |
| 8 | ZimaOS doksi | `DEPLOYMENT.md` |

## Teszteredmények

| Teszt | Hol | Eredmény |
|-------|-----|----------|
| Projektkönyvtár üres indulás | Dev | OK |
| `extractYoutubeId` unit | Dev (node) | lásd `npm test` a playerben |
| Docker image build | Dev / NAS | Futtatandó a célgépen (`docker compose build`) |
| `/health` + UI | Konténer | Build után |
| JACK hang | NAS (LAN) | **Nem futtatható** a Windows fejlesztői gépen (`/dev/snd` hiány) |
| Hosszú lejátszás | NAS | Függőben |
| Premium / login session | NAS + manuális belépés | Függőben – lásd YOUTUBE.md |

> A hang- és YouTube-lejátszás **csak a ZimaOS NAS-on** tekinthető igazoltan működőnek. A fejlesztői környezet a kódot és a image buildet tudja előkészíteni.

## Fennmaradó problémák / kockázatok

1. Embed-tiltott és korhatáros videók hivatalos API-val nem mindig játszhatók.  
2. PulseAudio + Docker + HDA eszköz finomhangolása host-specifikus lehet.  
3. Prototípus **auth nélkül** – csak trusted LAN (`SECURITY.md`).  
4. Chromium memória / shm – `shm_size: 1gb` beállítva; hosszú futás mérendő.  
5. YouTube UI változásai / bot-detekció ritkán érintheti a worker böngészőt – megfigyelendő.

## Következő lépések

1. NAS-on: `docker compose up -d --build`, speaker-test, majd UI-ról ismert beágyazható videó.  
2. Mérni: cold start, track start latency, volume reakcióidő (log `timing`).  
3. Ha hang OK → Fázis 0 lezárás a TASKS-ban; indulhat **Fázis 1** (Laravel alapok).  
4. Party / admin UI **tilos** a hang+YouTube stabil igazolása előtt.
