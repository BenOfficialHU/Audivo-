# Audivo brand assets

Source logos live in `source/`. Built derivatives:

| File | Use |
|------|-----|
| `logo-dark.png` | Dark UI / dark backgrounds |
| `logo-light.png` | Light UI |
| `logo-transparent.png` | Flexible overlays |
| `mark.png` | Icon mark only |
| `icon-192.png` / `icon-512.png` | PWA |
| `favicon-*.png` / `apple-touch-icon.png` | Browser icons |

Served copies: `services/backend/public/brand/` and `services/backend/public/icons/`.

Rebuild: `python brand/_build_assets.py` (requires Pillow; reads root `Audivo*.png` sources if present).
