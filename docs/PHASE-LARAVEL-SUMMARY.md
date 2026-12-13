# Összefoglaló – Felhasználókezelés, zenetár, Laravel UI

**Dátum:** 2026-05-12

## Elkészült funkciók

### Laravel (`services/backend`)
- Laravel 11, SQLite (dev) / MariaDB (Docker)
- Auth: bejelentkezés / kijelentkezés; nyilvános regisztráció ki
- Szerepkörök: `administrator`, `member`; Guest = Party token (nem User)
- `php artisan bn:create-admin` – nincs beégetett jelszó
- Migrációk: users bővítés, favorites, playlists, playlist_items, play_history, search_history, app_settings, user_sessions
- Blade shell: FA Kit egyszer a head-ben, daisyUI témák (bn-dark / bn-light / amoled / system)
- Oldalsáv, topbar, mobil alsó nav, állandó lejátszósáv, opcionális jobb panel
- Kezdőlap valós DB adatokból (empty state, ha nincs adat)
- Zenetár: kedvencek toggle, listák CRUD alap, előzmények + törlés
- Beállítások: profil, jelszó, téma, locale, YouTube kulcs titkosítva, **Auto-DJ UI**
- Admin: áttekintés, felhasználók create/activate/deactivate
- Rendszerállapot oldal
- PWA: manifest + shell SW + PNG ikonok (192/512)
- i18n: `lang/hu.json`, `lang/en.json` + `SetUserLocale` middleware
- Player bridge: Socket.IO → Node player

### Player (`services/player`)
- Auto-DJ API (`POST /api/control/auto-dj`, history forrás)
- FA Kit a player `index.html`-ben; lejátszó/kereső emoji → FA ikonok
- Meglévő kereső / queue / Party változatlanul működik

### Docker
- `database`, `backend`, `web`, `player` a `docker-compose.yml`-ben

## Helyi ellenőrzés (2026-05-12)

| Ellenőrzés | Eredmény |
|------------|----------|
| Player unit tesztek | Zöld |
| Laravel `route:list` | 31 route |
| `GET /login` | HTTP 200 |
| Player `/health` | `ok`, searchConfigured |
| PWA ikonok | `public/icons/icon-192.png`, `icon-512.png` |

UI: http://127.0.0.1:8000 · Player: http://127.0.0.1:3080

Első admin: `php artisan bn:create-admin` (ha már létezik: cseréld a jelszót a Beállításokban).

## Módosított / új fő területek

- `services/backend/**` (új Laravel app)
- `services/player/public/player-bar.js`, `search.js`, `index.html`
- `services/player/src/engine.ts`, `server.ts`, `types.ts` (Auto-DJ)
- `docker-compose.yml`, `docker/nginx/default.conf`
- `docs/*`, `AGENTS.md`, `README.md`, `.gitignore`

## Ismert korlátok / következő lépések

1. Kereső / Party / Queue: iframe a player UI-ra → natív Blade következik
2. YouTube playlist import + OAuth: nincs
3. Profilkép feltöltő flow: séma kész, UI hiányzik
4. Auto-DJ: favorites/playlist forrás Laravel→player szinkron hiányzik
5. Party/queue tartós Laravel tulajdon: függőben
6. Vite production build: jelenleg CDN Tailwind/daisyUI
7. Session revoke UI, értesítések: váz
8. NAS JACK + 2 telefonos Party E2E: manuális
9. Composer security advisories: tervezett frissítés

## Betartott szabályok

- Nincs projekt-újragenerálás, nincs Spotify/AirPlay/BT
- Nincs mock adat működő funkcióként
- Nincs destruktív migrate
- FA Kit, nincs FA npm
- PWA nem cache-el YouTube streamet / auth API-t
