# YouTube Data API kulcs létrehozása

A zenekereső a hivatalos **YouTube Data API v3** szolgáltatást használja.
A kulcs **csak szerveroldalon** (`YOUTUBE_API_KEY`) jelenhet meg – soha a frontend JS-ben, és soha a gitben.

## Lépések

1. Nyisd meg a [Google Cloud Console](https://console.cloud.google.com/) felületet.
2. Hozz létre egy projektet (pl. `bnetwork-music`), vagy válassz meglévőt.
3. **APIs & Services → Library** → keresd meg: **YouTube Data API v3** → **Enable**.
4. **APIs & Services → Credentials → Create credentials → API key**.
5. (Ajánlott) Szerkeszd a kulcsot:
   - **API restrictions:** csak *YouTube Data API v3*
   - **Application restrictions:** ha a player fix IP-n fut (NAS), IP-korlátozás; fejlesztéshez ideiglenesen None
6. Másold a kulcsot a projekt `.env` fájljába:

```env
YOUTUBE_API_KEY=AIza...your-key...
```

7. Indítsd újra a player szolgáltatást (`npm run dev:local` vagy `docker compose up -d`).

## Ellenőrzés

- UI badge: **Kereső: API OK**
- `GET http://localhost:3080/api/search/status` → `"configured": true`
- Próba: `GET /api/search?q=Republic`

## Kvóta

- Alapértelmezett napi kvóta: tipikusan **10 000** egység / projekt.
- `search.list` ≈ **100** egység / hívás.
- `videos.list` / `playlistItems.list` ≈ **1** egység.
- A player memóriában követi a becsült felhasználást (`/api/search/status` → `quota`).
- Ismételt keresések **1 órás** gyorsítótárban vannak (állítható: `YOUTUBE_SEARCH_CACHE_TTL_MS`).

Ha a kvóta elfogy: a UI érthető hibát mutat (`quota_exceeded`), a lejátszás és az URL-alapú hozzáadás továbbra is működik.

## Biztonság

- Ne commitold a `.env` fájlt.
- Ne oszd meg a kulcsot nyilvános chaten.
- Kompromittálódás esetén a Console-ban **Rotate / Delete** a kulcsot.
