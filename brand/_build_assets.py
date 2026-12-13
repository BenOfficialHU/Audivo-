"""One-shot brand asset builder from source Audivo logo PNGs."""
from __future__ import annotations

import math
import shutil
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1]
sources = list(root.glob("Audivo*.png"))
src_map: dict[str, Path] = {}
for s in sources:
    if "1.png" in s.name:
        src_map["transparent"] = s
    elif "3.png" in s.name:
        src_map["dark"] = s
    elif "2.png" in s.name:
        src_map["wave"] = s

if set(src_map) != {"transparent", "dark", "wave"}:
    raise SystemExit(f"Unexpected sources: {sources} -> {src_map}")

brand = root / "brand"
pub = root / "services" / "backend" / "public" / "brand"
icons = root / "services" / "backend" / "public" / "icons"
brand.mkdir(exist_ok=True)
(brand / "source").mkdir(exist_ok=True)
pub.mkdir(parents=True, exist_ok=True)
icons.mkdir(parents=True, exist_ok=True)

shutil.copy2(src_map["transparent"], brand / "source" / "logo-transparent-bg.png")
shutil.copy2(src_map["dark"], brand / "source" / "logo-on-dark.png")
shutil.copy2(src_map["wave"], brand / "source" / "logo-wave-green-text.png")


def trim_transparent(im: Image.Image, pad: int = 8) -> Image.Image:
    im = im.convert("RGBA")
    bbox = im.getbbox()
    if not bbox:
        return im
    im = im.crop(bbox)
    out = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    out.paste(im, (pad, pad), im)
    return out


def replace_bg(im: Image.Image, tol: int = 18) -> Image.Image:
    im = im.convert("RGBA")
    px = im.load()
    assert px is not None
    w, h = im.size
    cr, cg, cb, _ = px[0, 0]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8:
                continue
            if r < tol and g < tol and b < tol:
                px[x, y] = (r, g, b, 0)
            elif (
                abs(r - cr) < tol
                and abs(g - cg) < tol
                and abs(b - cb) < tol
                and (cr + cg + cb) / 3 < 40
            ):
                px[x, y] = (r, g, b, 0)
    return im


def fit_on_canvas(im: Image.Image, size: int, bg, safe: float = 0.12) -> Image.Image:
    im = trim_transparent(im)
    canvas = Image.new("RGBA", (size, size), bg)
    margin = int(size * safe)
    max_w = size - margin * 2
    max_h = size - margin * 2
    ratio = min(max_w / im.width, max_h / im.height)
    nw, nh = max(1, int(im.width * ratio)), max(1, int(im.height * ratio))
    im2 = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.paste(im2, ((size - nw) // 2, (size - nh) // 2), im2)
    return canvas


def extract_mark(im: Image.Image) -> Image.Image:
    """Keep only the green wave mark; drop white/light wordmark pixels."""
    im = trim_transparent(replace_bg(im))
    px = im.load()
    assert px is not None
    w, h = im.size
    # Find rightmost column that still has strong green (not near-white text)
    last = 0
    for x in range(w):
        for y in range(h):
            r, g, b, a = px[x, y]
            if a < 40:
                continue
            # green mark: g dominant, not near-white
            if g > r + 15 and g > b + 10 and (r + g + b) < 600:
                last = max(last, x)
    cut = min(w, last + 8) if last else int(w * 0.28)
    return trim_transparent(im.crop((0, 0, cut, h)))


def save_logo(name: str, im: Image.Image, height: int = 160) -> None:
    ratio = height / im.height
    im2 = im.resize((max(1, int(im.width * ratio)), height), Image.Resampling.LANCZOS)
    im2.save(brand / name, optimize=True)
    im2.save(pub / name, optimize=True)
    print("saved", name, im2.size)


dark_src = Image.open(src_map["dark"]).convert("RGBA")
trans_src = Image.open(src_map["transparent"]).convert("RGBA")
wave_src = Image.open(src_map["wave"]).convert("RGBA")

logo_dark = trim_transparent(replace_bg(dark_src))
logo_light = trim_transparent(replace_bg(wave_src))
has_alpha = any(p[3] < 250 for p in trans_src.getdata())
logo_trans = trim_transparent(trans_src if has_alpha else replace_bg(trans_src))

save_logo("logo-dark.png", logo_dark)
save_logo("logo-light.png", logo_light)
save_logo("logo-transparent.png", logo_trans)

mark = extract_mark(dark_src)
mark_sq = fit_on_canvas(mark, 1024, (0, 0, 0, 0), safe=0.08)
mark_sq.save(brand / "mark.png", optimize=True)
mark_sq.save(pub / "mark.png", optimize=True)

bg = (16, 23, 20, 255)  # #101714
for size, name in (
    (192, "icon-192.png"),
    (512, "icon-512.png"),
    (180, "apple-touch-icon.png"),
    (32, "favicon-32.png"),
    (16, "favicon-16.png"),
):
    icon = fit_on_canvas(mark, size, bg, safe=0.22)
    icon.save(brand / name, optimize=True)
    if name.startswith("icon-"):
        icon.save(icons / name, optimize=True)
    else:
        icon.save(pub / name, optimize=True)
    print("icon", name, size)

icos = [
    fit_on_canvas(mark, s, bg, safe=0.18).convert("RGBA") for s in (16, 32, 48)
]
icos[0].save(
    root / "services" / "backend" / "public" / "favicon.ico",
    format="ICO",
    sizes=[(16, 16), (32, 32), (48, 48)],
)
print("favicon.ico written")


def hex_to_oklch_components(hx: str) -> str:
    hx = hx.lstrip("#")
    r, g, b = int(hx[0:2], 16) / 255, int(hx[2:4], 16) / 255, int(hx[4:6], 16) / 255

    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = lin(r), lin(g), lin(b)
    x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375
    y = r * 0.2126729 + g * 0.7151522 + b * 0.0721750
    z = r * 0.0193339 + g * 0.1191920 + b * 0.9503041
    l_ = (0.8189330101 * x + 0.3618667424 * y - 0.1287363875 * z) ** (1 / 3)
    m_ = (0.0329845436 * x + 0.9293118715 * y + 0.0361456387 * z) ** (1 / 3)
    s_ = (0.0482003018 * x + 0.2643662691 * y + 0.6338517070 * z) ** (1 / 3)
    L = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_
    a = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_
    bb = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
    C = math.sqrt(a * a + bb * bb)
    H = math.degrees(math.atan2(bb, a)) % 360
    return f"{L * 100:.3f}% {C:.4f} {H:.3f}"


colors = {
    "bg": "#101714",
    "chrome": "#141E1A",
    "card": "#1B2923",
    "input": "#22312A",
    "hover": "#2B3D33",
    "border": "#35483D",
    "primary": "#A0C78C",
    "active_bg": "#22382C",
    "active_fg": "#C9F3A4",
    "text": "#F4F6F1",
    "muted": "#ABBAB0",
    "pc": "#101714",
    "lbg": "#EEF2EC",
    "lchrome": "#E4EBE2",
    "lcard": "#FFFFFF",
    "linput": "#F4F6F1",
    "lhover": "#DDE8D9",
    "lborder": "#D0DCD0",
    "lprimary": "#446C37",
    "lactive_bg": "#D9EAD2",
    "lactive_fg": "#19342B",
    "ltext": "#19342B",
    "lmuted": "#53665B",
    "lpc": "#FFFFFF",
}
print("--- OKLCH ---")
for k, v in colors.items():
    print(f"{k}|{v}|{hex_to_oklch_components(v)}")
