# Technikai döntések (ADR)

## ADR-001: YouTube lejátszás IFrame Player API + Chromium worker

**Státusz:** Elfogadva (Fázis 0)  
**Dátum:** 2026-05-12  

**Kontextus:** Központi szerverhang kell YouTube tartalomhoz, cookie-export / yt-dlp / PO Token nélkül.

**Döntés:** A hivatalos [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) fut egy konténerben lévő Chromiumban (Playwright). A Node Player Service CDP-n keresztül hívja a player API-t (`playVideo`, `pauseVideo`, `setVolume`, …). A hang a Chromiumból PulseAudión át az ALSA eszközre megy.

**Következmények:**

- Előny: YouTube által dokumentált beágyazási mód; látható lejátszó; nincs yt-dlp függés.  
- Hátrány: Nehezebb Docker/audio stack; headless korlátozások; egyes videók (korhatár, beágyazás tiltva) nem játszhatók.  
- Premium: csak akkor vizsgálható, ha a worker profilba normál böngészős Google-bejelentkezés történik – nem garantált.

**Elutasított alternatívák:**

| Alternatíva | Ok |
|-------------|-----|
| yt-dlp + mpv | Specifikusan kerülendő; ToS / instabilitás |
| Kézi cookie export | Instabil, üzemeltetési teher |
| Csak kliensoldali YouTube a telefonon | Ellentétes a központi hangkövetelménnyel |

## ADR-002: Fázis 0 egy konténeres player+browser

**Státusz:** Elfogadva  
**Dátum:** 2026-05-12  

**Döntés:** A prototípusban a Node szolgáltatás és a Chromium ugyanabban a konténerben fut. Később (Fázis 1+) szétválasztható `bnetwork-music-browser` szolgáltatásra, ha az izoláció indokolt.

**Indok:** Egyszerűbb PulseAudio + CDP localhost kapcsolat a megvalósíthatósági teszthez.

## ADR-003: PulseAudio a Chromium és ALSA között

**Státusz:** Elfogadott irány (NAS-on validálandó)  
**Dátum:** 2026-05-12  

**Döntés:** Konténeren belül PulseAudio daemon, default sink → `ALSA_DEVICE` (pl. `plughw:CARD=PCH,DEV=0`). Chromium a Pulse-t használja.

**Alternatíva:** Közvetlen ALSA Chromium flag-ekkel – kevésbé hordozható. PipeWire később, ha a host azt adja.

## ADR-004: Redis nincs a Fázis 0–1 alapban

**Státusz:** Elfogadva  
**Dátum:** 2026-05-12  

**Döntés:** Redis csak akkor, ha queue/cache/WS skálázás ténylegesen igényli. Fázis 0: fájl + memória. Fázis 1: MariaDB + Laravel cache driver döntés később.

## ADR-005: Prototípus auth nélkül → Laravel auth

**Státusz:** Részben felülírva  
**Dátum:** 2026-05-12  

**Döntés:** A player közvetlen UI (3080) továbbra is LAN prototípus auth nélkül. A fő alkalmazás (Laravel :8000 / :8080) session auth-ot követel. Party vendég továbbra is lejáró tokennel, nem User rekorddal.

## ADR-006: YouTube Data API v3 keresés + provider-agnostic modell

**Státusz:** Elfogadva  
**Dátum:** 2026-05-12  

**Döntés:** A zenekereső a hivatalos Data API `search.list` + kötegelt `videos.list` / `playlistItems.list` hívásokat használja. A válasz `CatalogTrack` / `CatalogPlaylist` formátumban megy ki (Spotify később ugyanide). Szerveroldali TTL cache + in-flight dedupe; a kulcs csak `YOUTUBE_API_KEY`.

**UI:** `public/search.js` (`MusicSearch.mount`) újrafelhasználható Party / admin számára; jogosultságok: `canPlayNow` / `canAddToQueue` / `canPlayNext`.

**Előadó vs csatorna:** a csatornanév nem lesz automatikusan `artist`; csak cím-minta (`Előadó - Szám`) esetén töltjük.

## ADR-007: Party + várólista SoT = Laravel (player = lejátszás)

**Státusz:** Elfogadva (migráció)  
**Dátum:** 2026-12-13  

**Döntés:** A várólista és Party tartós állapota MariaDB/Laravel. A Node player a Chromium lejátszást, Socket.IO broadcastot és `POST /api/sync/playback|party` alkalmazását végzi. `LARAVEL_QUEUE_SOT=true` esetén a player helyi `/api/queue` írás tiltott. Vendég: `APP_URL/party/{CODE}`. Import: `php artisan bn:import-player-state`.

**Következmény:** Egy írható várólista; player újraindítás után Laravel snapshot; track end → `/internal/playback/advance`.

**Stabilizáció (2026-12-13):** Lejátszásvezérlés csak Laravel ACL → internal token a player felé. Régi player Party/queue írás `410/409`. `LARAVEL_QUEUE_FALLBACK=false` productionben (nincs fájl-alapú invent).

## ADR-008: Font Awesome Free Kit (CDN), nem npm

**Státusz:** Elfogadva  
**Dátum:** 2026-05-12  

**Döntés:** Egyetlen kit script a Blade layout és a player `index.html` head-jében (`kit.fontawesome.com/4a8178a3e0.js`). Nincs `@fortawesome` npm csomag. Navigáció / lejátszó ikonok FA Free; emoji tiltva.

## ADR-009: Auto-DJ history forrás a playerben

**Státusz:** Elfogadva (ideiglenes)  
**Dátum:** 2026-05-12  

**Döntés:** `POST /api/control/auto-dj` a player engine-ben; forrás jelenleg `history` vagy `none`. Vendégkérések a queue-n elsőbbséget kapnak. Kedvencek/listák forrás Laravel szinkron után.

## ADR-010: PWA shell-only service worker

**Státusz:** Elfogadva  
**Dátum:** 2026-05-12  

**Döntés:** A SW csak app shell asseteket cache-el. Nem tárol YouTube hangfolyamot, auth cookie-t vagy API válaszokat. A központi lejátszás független a PWA nyitott állapotától.

## ADR-011: Spotify – keresés most, Connect később

**Státusz:** Keresés folyamatban · Connect váz  
**Dátum:** 2026-12-13  

Lásd `docs/SPOTIFY-PREP.md`. Web API Client Credentials = keresés/borító; központi hang = librespot Connect (compose profile). Spotify-only találat nem mock play.

## ADR-012: Font Awesome Kit + Free CDN fallback

**Státusz:** Elfogadva  
**Dátum:** 2026-05-12  

**Döntés:** Elsődleges a megadott Kit. Ha domain allowlist / hálózat miatt 403, `fa-loader.js` Free CDN CSS-t tölt (még mindig FA Free). Domain lista: `docs/FONT-AWESOME.md`.

## ADR-013: AirPlay = Shairport Sync (opcionális profile)

**Státusz:** Elfogadva (prototípus compose)  
**Dátum:** 2026-05-12  

**Döntés:** `docker compose --profile airplay` + `mikebrady/shairport-sync`, eszköznév `BNetwork – Konyha`, ugyanaz az ALSA. NAS validáció hiányában **nem** jelölt működőképesnek. AirPlay 2: image függő, külön ellenőrzés.

## ADR-014: HITSTER mód = hangforrás átadás, nem HITSTER API

**Státusz:** Elfogadva  
**Dátum:** 2026-05-12  

**Döntés:** HITSTER a UI-ban üzemmód: YouTube pause, Auto-DJ off, metaadat elrejthető, AirPlay fogadás. Nincs nem dokumentált HITSTER API.

## ADR-015: Party elsőbbség – host > háztartás > vendég

**Státusz:** Elfogadva  
**Dátum:** 2026-12-13  

**Kontextus:** Aktív Party mellett belépett háztartási user (pl. „Pista”) a Laravel UI-n token nélkül eddig teljes `play now` jogot kapott, így elvehette a Most szólót a Party elől.

**Döntés:**

| Szereplő | Aktív Party alatt |
|----------|-------------------|
| Házigazda (host token) | Teljes vezérlés (now / next / skip / clear / volume) |
| Belépett user Party token nélkül | Csak várólista **vége**; `now`/`next` → kényszerített `end` + üzenet |
| Party vendég | Meglévő Party szabályok (`requestTrack`, limit, pending) |

Nincs aktív Party: belépett userek teljes jog (LAN / háztartás).

**Következmény:** `permissionsFor(token, { partyActive })`; UI banner + toast a kezdőlapon / keresőben.

## ADR-016: Party max egyidejű limit (szerver)

**Státusz:** Elfogadva  
**Dátum:** 2026-12-13  

**Döntés:** Admin `party_max_concurrent` (default `1`) → player `PARTY_MAX_CONCURRENT` / `POST /api/runtime-config`. `PartyManager.create` elutasít, ha `activeCount >= max` vagy max=0. A motor továbbra is egy élő sessiont tart; max>1 valódi multi-room **nincs** ebben a körben.

## ADR-017: Portainer GHCR stack + egyszeri Setup Wizard

**Státusz:** Elfogadva  
**Dátum:** 2026-12-13  

**Döntés:** Prod telepítés előre buildelt GHCR image-ekkel (`docker-compose.portainer.yml`), NAS-on nincs forrásbuild. Backend entrypoint generálja/megőrzi az `APP_KEY` és `BN_INTERNAL_TOKEN` értékeket a `bn_secrets` volume-on; migrációk `--force` induláskor. Player → Laravel belső HTTP a `web` (nginx) szolgáltatáson keresztül (`LARAVEL_INTERNAL_URL=http://web`), nem PHP-FPM `:9000`. Első indítás: `BN_SETUP_TOKEN`-nel védett Setup Wizard; `setup_completed` + legacy admin = wizard zárva; újraindítás nem nyitja újra. Nincs beégetett admin jelszó.
