# YouTube megvalósíthatóság – Fázis 0

## Választott út

**Hivatalos YouTube IFrame Player API** egy konténerben futó Chromiumban (Playwright persistent context).
A Node Player Service `page.evaluate` hívásokkal vezérli a lejátszót.
A hang a Chromium → PulseAudio → ALSA (`plughw:CARD=PCH,DEV=0`) útvonalon érheti el a fizikai JACK kimenetet.

Ez **nem** használ:

- kézi Google cookie-exportot,
- yt-dlp-t,
- PO Token Generatort,
- nem dokumentált stream URL kibontást.

## Mi teljesíthető

| Követelmény | Állapot |
|-------------|---------|
| Megadott YouTube videó indítása | Igen (beágyazható videóknál) |
| Webes vezérlés (play/pause/volume) | Igen |
| Több szám egymás után | Igen (várólista + ended → next) |
| Kézi cookie nélkül | Igen (anonim / opcionális profil-session) |
| Látható lejátszó | Igen (IFrame a worker oldalon; Xvfb) |
| Szerver fizikai hang | Tervezett Pulse→ALSA; **NAS-on validálandó** |

## Ismert YouTube / technikai korlátok

1. **Beágyazás tiltása**  
   Egyes videóknál a tulajdonos letiltja az embedet (IFrame hibakód 101 / 150). Ezek **hivatalos API-val nem játszhatók**. Kerülő (yt-dlp) szándékosan nincs.

2. **Privát / nem elérhető tartalom**  
   Hibakód 100 – a sorban a prototípus átugorja.

3. **Korhatáros tartalom**  
   Bejelentkezés nélkül gyakran nem indul. A tartós Chromium profilba történő **manuális** Google-bejelentkezés (egyszeri, böngészős) később vizsgálható – nem része a cookie-export folyamatnak, de üzemeltetési lépés. Premium / age-gate **nincs automatikusan támogatva**.

4. **YouTube Premium**  
   Hirdetésmentesség és háttérjogok a Google-fiók sessionjétől függenek. A prototípus **nem** állítja, hogy Premium működik, amíg NAS-on, bejelentkezett profilban nincs mérve.

5. **Hirdetések**  
   Az IFrame lejátszó hirdetést jeleníthet meg. A vezérlés továbbra is az API-n megy; a hang a hirdetést is megszólaltathatja.

6. **Autoplay szabályok**  
   A worker Chromium `--autoplay-policy=no-user-gesture-required` flaggel indul. Ez a központi lejátszó konténerre vonatkozik, nem a vendégtelefonokra.

7. **Headless vs headed**  
   Tiszta headless Chrome media/audio viselkedése megbízhatatlanabb. Alapértelmezés: **headed + Xvfb** (`BROWSER_HEADLESS=false`).

8. **Böngészőcsatorna (Windows)**  
   A Playwright beépített Chromium gyakran **150 / „videó nem áll rendelkezésre”** hibát ad embednél, még `embeddable: true` mellett is. Helyi Windows: `BROWSER_CHANNEL=msedge` (vagy `chrome`), headed módban. A Referer meta (`strict-origin-when-cross-origin`) kötelező – hiányzó Referernél hibakód **153**.

   **URL-ek:** `PLAYER_PAGE_URL` maradjon `http://localhost:3080/player.html` (YouTube). A Party QR / vendéglinkhez `PUBLIC_BASE_URL=auto` (LAN IP) vagy élesen `https://music.bnetwork.hu` — soha ne `localhost` / `127.0.0.1` (a telefon saját magát látná).

9. **Data API kvóta**  
   A kereső Data API v3-at használ (`docs/YOUTUBE-API-KEY.md`). Szerveroldali cache (alap 1 óra), nincs billentyűnkénti hívás (csak Enter / gomb). Kvótaelfogyás: érthető hiba, URL-hozzáadás továbbra is megy.

10. **ToS**  
   Az IFrame beágyazás a YouTube által dokumentált integrációs mód weboldalakhoz. A „szerverhang” architektúra üzemeltetési döntés; a tartalomjogok és a YouTube ÁSZF betartása a telepítő felelőssége. Nem hivatalos stream-kibontás kerülendő.

## Böngészős munkamenet tartósság

- Volume: `data/chromium` → Playwright `launchPersistentContext`
- Cél: cookie-k / localStorage megmaradjon újraindítás után
- Ellenőrizendő a NAS-on: újraindítás után a session megvan-e; bejelentkezés után age-restricted videó

## Ha a hang nem jön a JACK-ből

Ez **nem** feltétlenül YouTube-korlát:

- `/dev/snd` mount hiányzik
- Rossz `ALSA_DEVICE`
- Pulse sink nem jött létre
- Host másik process birtokolja az eszközt exkluzívan

Lásd: `docs/DEPLOYMENT.md`.

## Következő vizsgálat (Fázis 1–2 előtt)

- [ ] Éles hangteszt a NAS JACK kimenetén
- [ ] 30–60 perces folyamatos lejátszás (memória, crash)
- [ ] Embed-tiltott videó UX (egyértelmű hiba a UI-n)
- [ ] Opcionális interaktív belépés a worker profilba (dokumentált eljárás)
- [ ] Data API keresés terve + kvótaköltség
