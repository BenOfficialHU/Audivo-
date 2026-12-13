# AGENTS.md – Audivo fejlesztési szabályok

Ez a fájl a tartós szabályokat rögzíti minden AI- és emberi fejlesztő számára.
A projekt specifikációja és a `docs/` könyvtár dokumentumai együtt érvényesek.

## Projektazonosítás

- **Név:** Audivo (korábban BNetwork Music a UI-n)
- **Fejlesztő:** bendev
- **Szlogen:** Your server. Everyone's music.
- **Cél:** Self-hosted közösségi zeneszerver, központi lejátszással és Party móddal
- **Elsődleges szolgáltató:** YouTube (kötelező)
- **Opcionális később:** Spotify
- **Célkörnyezet:** ZimaOS NAS (x86_64), Docker / Portainer, Nginx Proxy Manager
- **Kompatibilitás:** belső config kulcs `bnetwork.*`, `BN_*` env nevek megmaradnak

## Fejlesztési elvek

1. **Fázisonként / mérföldkövenként haladj.** Ne próbáld meg egyszerre elkészíteni a teljes alkalmazást.
2. **Moduláris architektúra.** Provider-független zenei szolgáltatói réteg, tiszta határok Laravel ↔ Player Service között.
3. **Nincs látszatfunkció.** Ne használj mock adatokat működő integrációként feltüntetve.
4. **Ne állítsd működőképesnek** azt, amit még nem teszteltél.
5. **Dokumentáld** a technikai döntéseket (`docs/DECISIONS.md`) és a szolgáltatói korlátozásokat.
6. **Kerüld** a szükségtelen függőségeket és a túlzott komplexitást.
7. **Redis** csak tényleges technikai indok esetén.
8. **Meglévő éles rendszereket** és Docker-konténereket ne módosítsd.
9. **Ne generáld újra** a projektet; a meglévő stacket bővítsd.
10. **Font Awesome Free CDN** alapból (`fa-loader.js`); opcionális Kit; ne telepíts FA npm csomagot; ne használj emoji ikonokat a navigációban / lejátszóban. Audivo logó a `brand/` assetekből.

## YouTube szabályok

- Hivatalos, támogatott lejátszási módok preferáltak (IFrame Player API).
- **Tilos** architektúrát építeni kézi cookie-exportálásra, yt-dlp-re vagy PO Token Generatorra.
- Ha hivatalos korlátozás miatt követelmény nem teljesíthető, **egyértelműen dokumentáld** – ne alkalmazz automatikusan nem hivatalos kerülőt.
- YouTube Premium működését ne tekintsd automatikusan támogatottnak.
- API-kvóta kezelése kötelező; keresés ne küldjön minden leütésre külső API-kérést.
- A lejátszás látható lejátszóval történjen, ahol a YouTube ezt megköveteli.

## Állapotkezelés

- **Laravel** = tartós üzleti adatok (felhasználók, kedvencek, listák, előzmények, beállítások).
- **Node.js Player Service** = lejátszás, várólista (fájl-persist), Party prototípus, Socket.IO.
- Cél: Party/várólista elsődleges forrása Laravel/DB legyen (átvitel folyamatban).
- Player újraindításakor a várólista ne vesszen el (jelenleg fájl-persist; később DB).

## Biztonság

- API-kulcsok és jelszavak **soha** ne kerüljenek forráskódba.
- Érzékeny adatok ne kerüljenek naplókba.
- Belső szolgáltatások ne legyenek közvetlenül publikálva.
- Dokumentálatlan biztonsági kivételek tilosak.
- Első admin: `php artisan bn:create-admin` – nincs beégetett jelszó.
- Részletek: `docs/SECURITY.md`.

## Technológiai stack (rögzített)

| Réteg | Technológiák |
|-------|----------------|
| Frontend | Blade, Tailwind, daisyUI, Font Awesome Kit, Vite, PWA, Socket.IO Client |
| Backend | PHP, Laravel 11, MariaDB (prod) / SQLite (dev), REST |
| Player | Node.js, TypeScript, Socket.IO, Playwright/Chromium |
| Infra | Docker Compose, Nginx, ALSA/PulseAudio, volume-ok, env config |

**Ne kezdd el most:** Spotify, AirPlay, Bluetooth.

## Fázisok

| Fázis | Tartalom | Státusz |
|-------|----------|---------|
| 0 | Technikai prototípus (YouTube + hang + Party player) | Kész (NAS hang validáció függőben) |
| 1 | Laravel, auth, DB, app shell, zenetár váz | Folyamatban |
| 2 | Zenelejátszás prod (Laravel queue sync) | Következik |
| 3 | Party mód Laravel alatt | Következik |
| 4 | UX (PWA, témák, i18n, Auto-DJ források) | Részben kész |
| 5 | További integrációk (AirPlay / Spotify) | AirPlay compose váz; Spotify csak ADR |
| 6 | Stabilizáció | Folyamatban (FA, UI, metrics, HITSTER) |

Font Awesome: Kit + Free CDN fallback (`docs/FONT-AWESOME.md`). Domain allowlist kötelező.

## Dokumentumok

- `docs/ARCHITECTURE.md` – rendszerarchitektúra
- `docs/ROADMAP.md` – fejlesztési ütemterv
- `docs/TASKS.md` – feladatok
- `docs/DEPLOYMENT.md` – telepítés
- `docs/SECURITY.md` – biztonság
- `docs/DECISIONS.md` – ADR
- `docs/PHASE-LARAVEL-SUMMARY.md` – Laravel bővítés összefoglaló
- `docs/YOUTUBE.md` / `docs/YOUTUBE-API-KEY.md` – YouTube

## Helyi fejlesztés (Windows)

- PHP: `H:\XAMPP\php\php.exe` (zip + gd extension)
- Player: `services/player` → `npm run dev:local` (3080)
- Laravel: `services/backend` → `php artisan serve` (8000)
- Admin létrehozás: `php artisan bn:create-admin`
