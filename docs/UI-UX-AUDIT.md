# UI/UX audit – 2026-05-12

## Gyökérokok (nem csak CSS)

| Probléma | Ok | Javítás |
|----------|-----|---------|
| Kereső „kis ablak” saját nav/playerrel | Teljes player SPA **iframe** (`/#/`) | Natív `MusicSearch` + `/player-api/*` proxy |
| Jobb panel a sidebarra csúszik | 3. grid-gyerek 2 oszlopos gridben | `with-right` 3 oszlop; panel saját cella |
| Sidebar / player átfedés | `100vh` + `padding-bottom` + sticky rossz kombináció | Shell magasság = `100dvh − player (− mobil nav)` |
| Dupla lejátszó | Iframe beágyazott player-bar | Iframe eltávolítva search/queue/party hostnál |
| „idle” angol szöveg | Nyers `status` a UI-n | Magyar státuszmap a `player-bridge.js`-ben |

## Megtartott

- Egy központi Blade layout + egy player-bar
- FA Kit / fallback (`fa-loader.js`)
- YouTube IFrame a **Chromium workerben** (nem UI beágyazás)

## Manuális ellenőrzés

Viewportok és Party vendég: böngészőben / telefonon. Automatizált Playwright UI suite még nincs a Laravel appra.
