# Biztonság – BNetwork Music

## Alapelvek

- Least privilege Docker konténerekre  
- Titkok csak környezetben / Docker secretben, soha a gitben  
- Belső szolgáltatások nem publikáltak közvetlenül  
- HTTPS a reverse proxy (NPM) terminálján  

## Jelenlegi állapot

| Terület | Állapot |
|---------|---------|
| Laravel auth | Bejelentkezés kötelező a web UI-hoz; nyilvános regisztráció ki |
| Szerepkörök | `administrator`, `member`; Guest = Party token (nem User) |
| Első admin | `php artisan bn:create-admin` – nincs beégetett jelszó (min. 8 karakter) |
| CSRF / XSS | Laravel + Blade escape |
| YouTube kulcs | Laravel `app_settings` titkosítva (maszkolt UI); player `.env` is kell szinkronig |
| Party | Player oldali token; host localStorage – **átvitel Laravel alá függőben** |
| Player port | LAN-only; ne WAN |
| PWA SW | Nem cache-el `/api`, Socket.IO, érzékeny válaszokat |
| Rate limit | Keresés / Party a playerben |
| Internal history | `BN_INTERNAL_TOKEN` header; CSRF except csak erre az útvonalra |
| AirPlay | LAN / host network; nem internet-facing |

Mit betartunk:

- Nincs beégetett API-kulcs / admin jelszó a forráskódban  
- Jelszó minimum: 8 karakter (`bn:create-admin`, felhasználókezelés, jelszóváltás)  
- `.env` a `.gitignore`-ban  
- Érzékeny értékek nem logolva  
- Chromium user-data külön volume  

## Cél (további szigorítás)

| Terület | Követelmény |
|---------|-------------|
| Party / queue | Laravel tulajdon + szerveroldali ACL |
| WebSocket | Hitelesített csatlakozás a Laravel session / token alapján |
| Rate limit | Laravel throttle a web/API útvonalakon |
| Naplók | Szűrhető admin napló, titkok nélkül |
| Konténerek | Nem-root ahol lehetséges; `/dev/snd` minimális |

## YouTube / Google

- Data API kulcs csak backend oldalon  
- Böngészőprofil (ha bejelentkezéshez kell) host volume-on, backup korlátozott hozzáféréssel  
- Ne logoljuk a Google session cookie-kat  

## Nyilvános GitHub publikálás

Commit / push előtt:

- `.env`, `services/backend/.env`, SQLite, `data/`, `services/player/data/` (Chromium cookie/profil) **ne** kerüljön a repóba  
- `.dockerignore` a backend/player/web build contextben kizárja a titkokat és runtime adatokat  
- `.env.example` csak üres / minta értékeket tartalmazzon  
- Helyi YouTube / Spotify kulcsokat a Google/Spotify konzolon **forgassd**, ha valaha kikerültek a gépből  
- Nincs beégetett admin jelszó; első SuperAdmin a Setup Wizard / `bn:create-admin`  

Git előzmény: ha a projekt korábban tartalmazott titkot a history-ban, a nyilvános push előtt tisztított history vagy új, üres repo kell.

## Jelentési elv

Ha biztonsági kivételt kell tenni (pl. prototípus nyílt vezérlés), az **dokumentált** legyen itt és a `DECISIONS.md`-ben – nem hallgatólagos.
