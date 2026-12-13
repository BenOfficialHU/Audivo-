# Stabilizációs audit – BNetwork Music

**Dátum:** 2026-05-12  
**Módszer:** kódbázis-átvizsgálás + helyi smoke (login/player health); NAS hardveres tesztek **nem** futottak.

## Működő (vezetékezett)

| Funkció | Megjegyzés |
|---------|------------|
| Auth / szerepkörök | Laravel session; `bn:create-admin`; admin middleware |
| YouTube lejátszás | Player: IFrame + Playwright |
| YouTube keresés | Player Data API + cache |
| Várólista | Player fájl-persist |
| Party + QR | Player; vendég token |
| Kedvencek / listák | Laravel DB |
| Auto-DJ | Player history forrás + Laravel UI |
| PWA shell | Manifest + SW (nem stream) |
| Admin users / status | Alap |

## Részleges / scaffold

| Funkció | Hiány |
|---------|------|
| Laravel Search/Queue/Party | Iframe a player UI-ra |
| `play_history` | Nincs író a player→Laravel szinkronban |
| YouTube kulcs Laravelben | Nem szinkronizálódik a player `.env`-be |
| Auto-DJ favorites/playlist | Nincs |
| Profilkép feltöltés | Séma igen, UI nem |
| Téma `system` | Layout csak dark/light/amoled |

## Hiányzó (következő mérföldkövek)

- Natív Blade kereső
- Hangkimenet admin (lista / teszthang)
- AirPlay (Shairport)
- Hangforrásváltás
- HITSTER mód
- Spotify (csak ADR előkészítés)
- 24h / 5 vendég Party E2E (manuális NAS)

## Font Awesome – hipotézisek

1. Kit **domain allowlist** nem tartalmazza a `localhost` / `127.0.0.1` / `music.bnetwork.hu` originöket  
2. Kitnél nincs engedélyezve **Regular** (`fa-regular fa-heart`) vagy **Brands** (`fa-brands fa-youtube`)  
3. CDN / hálózat blokkolás (offline NAS) – nincs helyi fallback  
4. Nincs CSP a nginxben (jelenleg nem ez a hiba oka)

**Felhasználói teendő (Font Awesome Kit dashboard):**  
Domains: `music.bnetwork.hu`, `localhost`, `127.0.0.1` (+ Portainer host IP ha kell).  
Engedélyezés: Free Solid + Regular + Brands.
