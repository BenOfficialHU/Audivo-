# Roadmap – BNetwork Music

## Fázis 0 – Technikai prototípus

- [x] Projektkönyvtár, architektúra, döntések
- [x] YouTube IFrame + Docker hangútvonal
- [x] Várólista, Socket.IO, kereső (Data API)
- [x] Party prototípus (player)
- [ ] **NAS hardveres validáció** (hang + hosszú lejátszás)

## Fázis 1 – Projektalapok + app shell (folyamatban)

- [x] Laravel 11, migrációk, MariaDB compose
- [x] Auth, administrator/member, `bn:create-admin`
- [x] Font Awesome Kit, daisyUI témák
- [x] Teljes képernyős shell + állandó lejátszósáv
- [x] Zenetár: kedvencek, listák, előzmények
- [x] Kezdőlap (valós adatok)
- [x] Beállítások, Auto-DJ (history), admin users, status
- [x] PWA váz (manifest + shell SW)
- [ ] Natív kereső Blade-ben
- [x] Party/queue Laravel tulajdon (SoT + player sync)
- [ ] Playlist import

## Fázis 2 – Zenelejátszás (prod)

- [x] Várólista tartósan Laravelben  
- Hitelesített WS / vezérlés (Socket.IO playeren; ACL Laravel API-n)  
- [x] History + advance szinkron Laravel felé  

## Fázis 3 – Party mód (Laravel)

- [x] Szobák DB-ben, vendég token, szabályok UI (host Laravel, guest `/party/{code}`)  

## Fázis 4 – UX kiegészítés

- Auto-DJ több forrás, teljes i18n, Vite build, Now Playing polish  

## Fázis 5 – További integrációk

- [x] Spotify ADR + Web API keresés váz (`docs/SPOTIFY-PREP.md`); Connect compose profile – lejátszás NAS validáció függőben  
- [x] AirPlay compose profile (NAS validáció függőben)  
- [ ] Spotify Connect prototípus  
- Bluetooth: nem indított  

## Fázis 6 – Stabilizáció (folyamatban)

- [x] FA Kit fallback + UI scroll/player idle  
- [x] Metrics + hangkimenet admin + HITSTER mód  
- [ ] NAS JACK / AirPlay / 24h / Party E2E  
- Tesztek, biztonság, v1.0  

## Függőségek

```
0 (YouTube+audio) → 1 (Laravel shell) → 2 (playback prod) → 3 (party DB)
                                              ↘ 4 (UX)
5 csak feltételek OK esetén
```
