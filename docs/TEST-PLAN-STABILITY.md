# Stabilitási tesztterv – manuális / NAS

**Állapot:** dokumentált terv. A fizikai / 24 órás / többtelefonos tételek **nincsnek lefutva** ebben a környezetben.

## Alapfunkciók (helyi)

| # | Teszt | Elvárt | Eredmény |
|---|-------|--------|----------|
| A1 | Bejelentkezés | Laravel session | |
| A2 | YouTube keresés | Találatok &lt; ~2s (élő) | |
| A3 | Várólistához adás | &lt; 500 ms UI | |
| A4 | Play / pause / seek / volume | Azonnali WS sync | |
| A5 | Kedvenc toggle | DB + szív ikon | |
| A6 | Lista létrehozás | DB | |
| A7 | Auto-DJ history | Queue refill üresen | |
| A8 | FA ikonok | Láthatók (Kit vagy Free fallback) | |

## Party (NAS / LAN)

| # | Teszt | Elvárt |
|---|-------|--------|
| P1 | QR join 2+ telefon | Vendég token |
| P2 | 5 párhuzamos vendég | Stabil WS |
| P3 | Vendég volume/skip | 403 / tiltás |
| P4 | Party close + token revoke | |
| P5 | Újracsatlakozás | State sync |

## Stabilitás (NAS)

| # | Teszt | Megjegyzés |
|---|-------|------------|
| S1 | 24h lejátszás | Manuális |
| S2 | Player restart → queue megmarad | fájl-persist |
| S3 | Backend restart | |
| S4 | WS drop → reconnect | |
| S5 | Nem beágyazható videó → skip | |
| S6 | API kvóta elfogyás üzenet | |
| S7 | AirPlay HITSTER mód | Shairport profile |
| S8 | Premium session tartósság | Csak ha Chromium profilba bejelentkezve – **nem igazolt** |

## Hang

| # | Teszt |
|---|-------|
| H1 | `aplay -l` / JACK a konyhai kimeneten |
| H2 | Player YouTube → hang |
| H3 | AirPlay iPhone → ugyanaz az ALSA (egyszerre ne YouTube) |
