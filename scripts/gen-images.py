"""Generate responsive AVIF/WebP variants for product images.

Sources: transparent PNGs in /assets/catalog (catalog) and /assets root
(legacy hero pair). Run after replacing photos: `npm run images`.
Requires Pillow with AVIF + WebP support.

Usage: python scripts/gen-images.py
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
CATALOG = ASSETS / "catalog"

CATALOG_WIDTHS = [320, 640, 960]

# (source, [widths]) — legacy hero pair keeps its native widths.
LEGACY = [
    (ASSETS / "chair.png", [320, 521]),
    (ASSETS / "table.png", [320, 581]),
]


def variants(src: Path, widths, out_dir: Path):
    if not src.exists():
        print(f"skip: {src.name} not found")
        return
    image = Image.open(src).convert("RGBA")
    for width in widths:
        if width > image.width:
            continue
        height = round(image.height * width / image.width)
        resized = image.resize((width, height), Image.Resampling.LANCZOS)
        avif_path = out_dir / f"{src.stem}-{width}.avif"
        webp_path = out_dir / f"{src.stem}-{width}.webp"
        resized.save(avif_path, "AVIF", quality=65, speed=6)
        resized.save(webp_path, "WEBP", quality=82, method=6)
        print(
            f"{avif_path.relative_to(ROOT)}: {avif_path.stat().st_size // 1024} KB | "
            f"{webp_path.relative_to(ROOT)}: {webp_path.stat().st_size // 1024} KB"
        )


for png in sorted(CATALOG.glob("*.png")):
    variants(png, CATALOG_WIDTHS, CATALOG)

for src, widths in LEGACY:
    variants(src, widths, src.parent)
