# Integráció audit – kereső, lejátszó, WebSocket

**Dátum:** 2026-05-12  
**Környezet:** localhost player szolgáltatás

## YouTube kereső adatforrás

| Forrás | Jelölés (`source`) | Mikor |
|--------|-------------------|--------|
| YouTube Data API v3 | `live` | Cache miss, érvényes `YOUTUBE_API_KEY` |
| Memória TTL cache | `cache` | Azonos lekérdezés a TTL-en belül (alap 1 óra) |
| Közvetlen videó ID/URL | `direct` | `videos.list` / video cache, nem `search.list` |
| Üres query | `empty` | Nincs hívás |

**Nincs mock / fixture találat** a saját alkalmazáskódban.

## „Találatok API-kulcs nélkül” – magyarázat

1. **In-memory search cache** a process élettartamáig: ha a kulcs be volt állítva, majd futás közben eltávolították *újraindítás nélkül*, a cache még szolgálhatott. **Javítás:** kulcs hiányában a keresés azonnal `missing_api_key`, cache nem kerül kiolvasásra.
2. **Korábbi keresések** chip-ek (localStorage) – nem találati lista.
3. **Közvetlen URL** metaadatához továbbra is kell API-kulcs (`videos.list`).

## Központi lejátszó / WebSocket

| Komponens | Állapot | Megjegyzés |
|-----------|---------|------------|
| IFrame + Playwright | Működik (localhoston igazolt) | Hang: PC / NAS JACK NAS-on validálandó |
| Socket.IO `state` / `tick` | Működik | Nincs HTTP polling a lejátszó állapotra |
| Várólista persist | Fájl (`player-state.json`) | R2: history + version bővítés |

## Nem / részben tesztelt

- Fizikai JACK hang ZimaOS NAS-on
- 2 telefonos Party E2E
- 30–60 perces folyamatos lejátszás
- YouTube Premium / bejelentkezett worker session
- Embed-tiltott videók UX hosszú sorban
