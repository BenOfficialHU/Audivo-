# Architektúra – BNetwork Music

## Áttekintés

BNetwork Music három logikai rétegből áll:

1. **Web / Backend (Laravel)** – autentikáció, tartós adatok, várólista, Party üzleti logika, REST API  
2. **Player Service (Node.js)** – központi lejátszás, szolgáltatói providerek, Socket.IO szinkron  
3. **Browser Worker** – YouTube IFrame Player futtatása Chromiumban, hang kimenet a szerver ALSA eszközére  

A telefonok és böngészők **csak vezérlők**. A hang a szerver fizikai 3,5 mm JACK kimenetén jelenik meg.

```
┌─────────────┐     REST / WS      ┌──────────────────┐
│  Kliensek   │◄──────────────────►│  Laravel Web/API │
│ (PWA/mobil) │                    │  (MariaDB)       │
└──────┬──────┘                    └────────┬─────────┘
       │ Socket.IO / vezérlés               │ belső API
       ▼                                    ▼
┌─────────────────────────────────────────────────────┐
│              Player Service (Node.js)                │
│  Queue sync · Provider API · Playback control        │
└──────────────────────────┬──────────────────────────┘
                           │ CDP / page.evaluate
                           ▼
┌─────────────────────────────────────────────────────┐
│  Browser Worker (Chromium + Xvfb + PulseAudio)       │
│  YouTube IFrame Player API → hang → ALSA (plughw)    │
└─────────────────────────────────────────────────────┘
```

## Jelenlegi állapot (Fázis 0 + Fázis 1 váz)

### Player Service (`services/player`)

- YouTube IFrame + Data API keresés (`MusicSearch`)
- Várólista fájl-persist, Auto-DJ (history), Party prototípus
- Socket.IO állapot; Playwright/Chromium worker
- PulseAudio → ALSA (Docker/NAS)

### Laravel (`services/backend`)

- Auth (admin/member), Blade app shell, Font Awesome Kit
- Kedvencek, playlists, play_history, app_settings
- Socket bridge a playerhez (`PLAYER_*_URL`)
- PWA shell SW (nem cache-eli a YouTube streamet / auth API-t)
- Kereső/Party/Queue oldalak: ideiglenesen iframe a player UI-ra

### Party (prototípus – még player tulajdon)

- Elsőbbség (ADR-015): host > háztartási belépett user (csak queue end) > vendég  
- `PartyManager`; meghívó `/party/:code` + QR  
- Vendég: lejáró token, korlátozott jogok  
- Audit: `docs/INTEGRATION-AUDIT.md`  

## Docker szolgáltatások

| Szolgáltatás | Szerep |
|--------------|--------|
| `bnetwork-music-web` | Nginx → Laravel public + PHP-FPM |
| `bnetwork-music-backend` | Laravel PHP-FPM |
| `bnetwork-music-player` | Node lejátszómotor + Chromium worker |
| `bnetwork-music-database` | MariaDB |
| `bnetwork-music-airplay` | Shairport Sync (opcionális profile) |

A player és a böngésző **egy konténerben** marad (CDP + hang).  
Hangforrások (cél): YouTube player · AirPlay · később Spotify Connect – egyszerre egy aktív forrás (arbitráció még nem kész).

## Zenei szolgáltatói modell

Minden provider egységes interfészt implementál (Fázis 1+):

- Search, Get track/album/artist/playlist  
- Play, Pause, Resume, Seek, Stop  
- Get playback state, Health check  
- Capability flags (mit támogat az adott szolgáltató)

**YouTube (Fázis 0+):** IFrame Player API a lejátszáshoz; Data API v3 a kereséshez (Fázis 2).

## Állapot tulajdonjoga

| Állapot | Tulajdonos | Megjegyzés |
|---------|------------|------------|
| Felhasználók, kedvencek, listák, előzmények | Laravel / DB | tartós |
| Party (cél) | Laravel / MariaDB | átvitel függőben |
| Party (jelenleg) | Player fájl | prototípus |
| Várólista (cél) | Laravel | Player cache/sync |
| Várólista (jelenleg) | Player fájl | prototípus |
| Aktuális pozíció, volume | Player | WS broadcast |
| Provider session (böngésző profil) | Chromium volume | tartós |

## Hangkimenet

- Host: HDA Intel PCH, `plughw:CARD=PCH,DEV=0`, `/dev/snd`
- Konténer: PulseAudio daemon → ALSA sink  
- Chromium a Pulse default sinket használja  
- Környezeti változó: `ALSA_DEVICE`, `PULSE_SINK`

A pontos stack (ALSA közvetlen / Pulse / PipeWire) a prototípus mérései alapján rögzül `DECISIONS.md`-ben.

## Hálózat

- Elsődleges: LAN / telephelyi hálózat (`music.bnetwork.hu` → NPM)  
- Player és DB **nem** közvetlenül publikált a világhálóra  
- NPM terminálja a HTTPS-t; belső HTTP a compose hálózaton

## Nem célok (most)

- Spotify / AirPlay / Bluetooth  
- yt-dlp / cookie export alapú stream  
- YouTube stream offline PWA cache  
