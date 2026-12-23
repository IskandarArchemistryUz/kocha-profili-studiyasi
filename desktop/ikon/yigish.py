#!/usr/bin/env python3
"""Archemistry Lab desktop ilova belgilari va NSIS oʻrnatuvchi rasmlarini yigʻish.

belgi.svg (64 px va kattasi) va belgi-kichik.svg (48 px va kichigi, chiziqlari qalinroq) asosida:
- PNG toʻplami: 16, 24, 32, 48, 64, 128, 256, 512, 1024 px
- Windows multi-oʻlchamli .ico (16–256 px)
- macOS .iconset papkasi va .icns
- Tauri 2 asosiy ikon fayllari (32x32.png, 128x128.png, 128x128@2x.png, icon.png, icon.ico)
- NSIS oʻrnatuvchi 24-bit BMP rasmlari: sidebar.bmp (164x314) va header.bmp (150x57)

Misol:
    python yigish.py --chiqish ./build-ikon
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
from pathlib import Path

PNG_OLCHAMLAR = (16, 24, 32, 48, 64, 128, 256, 512, 1024)
ICO_OLCHAMLAR = (16, 24, 32, 48, 64, 128, 256)
MAC_ICONSET = (
    ("icon_16x16.png", 16),
    ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32),
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024),
)


def _import_pillow():
    try:
        from PIL import Image
    except ImportError as exc:
        raise SystemExit(
            "Xato: Pillow kutubxonasi topilmadi. Oʻrnatish: pip install pillow"
        ) from exc
    return Image


def _detect_backend(preferred: str | None) -> str:
    if preferred and preferred != "auto":
        return preferred
    try:
        import cairosvg  # noqa: F401

        return "cairosvg"
    except ImportError:
        pass
    for cli in ("resvg", "rsvg-convert", "inkscape"):
        if shutil.which(cli):
            return cli
    raise SystemExit(
        "Xato: SVG rasterizatori topilmadi. Quyidagilardan birini oʻrnating:\n"
        "  - pip install cairosvg\n"
        "  - resvg (https://github.com/linebender/resvg)\n"
        "  - rsvg-convert (librsvg) yoki Inkscape"
    )


def render_svg_to_png(
    svg_path: Path, png_path: Path, width: int, height: int, backend: str
) -> None:
    png_path.parent.mkdir(parents=True, exist_ok=True)
    if backend == "cairosvg":
        import cairosvg

        cairosvg.svg2png(
            url=str(svg_path),
            write_to=str(png_path),
            output_width=width,
            output_height=height,
        )
        return

    if backend == "resvg":
        cmd = [
            "resvg",
            "--width",
            str(width),
            "--height",
            str(height),
            str(svg_path),
            str(png_path),
        ]
    elif backend == "rsvg-convert":
        cmd = [
            "rsvg-convert",
            "-w",
            str(width),
            "-h",
            str(height),
            "-o",
            str(png_path),
            str(svg_path),
        ]
    elif backend == "inkscape":
        cmd = [
            "inkscape",
            str(svg_path),
            "--export-type=png",
            f"--export-filename={png_path}",
            f"--export-width={width}",
            f"--export-height={height}",
        ]
    else:
        raise SystemExit(f"Nomaʼlum backend: {backend}")

    subprocess.run(cmd, check=True)


def build_ico(png_map: dict[int, Path], ico_path: Path) -> None:
    Image = _import_pillow()
    frames = []
    for s in ICO_OLCHAMLAR:
        with Image.open(png_map[s]) as img:
            frames.append(img.convert("RGBA").copy())
    # Eng katta (256x256) asosiy kadr, qolganlari aniq rasterlangan kichik oʻlchamlar
    frames[-1].save(
        ico_path,
        format="ICO",
        sizes=[(s, s) for s in ICO_OLCHAMLAR],
        append_images=frames[:-1],
    )


def svg_to_bmp24(svg_path: Path, bmp_path: Path, width: int, height: int, backend: str) -> None:
    """NSIS MUI2 talabi: siqilmagan 24-bit RGB BMP (alfa kanalsiz)."""
    Image = _import_pillow()
    tmp_png = bmp_path.with_suffix(".tmp.png")
    try:
        render_svg_to_png(svg_path, tmp_png, width, height, backend)
        with Image.open(tmp_png) as img:
            bg = Image.new("RGB", (width, height), (0xF2, 0xF1, 0xEE))
            rgba = img.convert("RGBA")
            bg.paste(rgba, (0, 0), rgba)
            bg.save(bmp_path, format="BMP")
    finally:
        if tmp_png.exists():
            tmp_png.unlink()


def main(argv: list[str] | None = None) -> int:
    here = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(
        description="Archemistry Lab desktop ilova belgilari va NSIS rasmlarini yigʻish."
    )
    parser.add_argument(
        "--belgi",
        type=Path,
        default=here / "belgi.svg",
        help="Asosiy SVG belgi.",
    )
    parser.add_argument(
        "--kichik",
        type=Path,
        default=here / "belgi-kichik.svg",
        help="48 px va undan kichik oʻlchamlar uchun SVG.",
    )
    parser.add_argument(
        "--yon",
        type=Path,
        default=here / "ornatuvchi-yon.svg",
        help="NSIS yon rasmi SVG (164x314).",
    )
    parser.add_argument(
        "--tepa",
        type=Path,
        default=here / "ornatuvchi-tepa.svg",
        help="NSIS yuqori rasmi SVG (150x57).",
    )
    parser.add_argument(
        "--chiqish",
        type=Path,
        default=here / "chiqish",
        help="Yigʻilgan fayllar papkasi.",
    )
    parser.add_argument(
        "--backend",
        choices=("auto", "cairosvg", "resvg", "rsvg-convert", "inkscape"),
        default="auto",
        help="SVG rasterizatori.",
    )
    args = parser.parse_args(argv)

    if not args.belgi.is_file():
        raise SystemExit(f"Belgi fayli topilmadi: {args.belgi}")

    backend = _detect_backend(args.backend)
    out = args.chiqish
    png_dir = out / "png"
    tauri_dir = out / "tauri"
    iconset_dir = out / "ArchemistryLab.iconset"
    nsis_dir = out / "nsis"

    for d in (png_dir, tauri_dir, iconset_dir, nsis_dir):
        d.mkdir(parents=True, exist_ok=True)

    # 1. PNG 16..1024
    png_map: dict[int, Path] = {}
    for size in PNG_OLCHAMLAR:
        target = png_dir / f"icon-{size}.png"
        render_svg_to_png(args.kichik if size <= 48 else args.belgi, target, size, size, backend)
        png_map[size] = target

    # 2. Windows .ico
    ico_path = out / "icon.ico"
    build_ico(png_map, ico_path)

    # 3. Tauri 2 standart fayllari
    shutil.copy2(png_map[32], tauri_dir / "32x32.png")
    shutil.copy2(png_map[128], tauri_dir / "128x128.png")
    shutil.copy2(png_map[256], tauri_dir / "128x128@2x.png")
    shutil.copy2(png_map[512], tauri_dir / "icon.png")
    shutil.copy2(ico_path, tauri_dir / "icon.ico")

    # 4. macOS .iconset
    for name, size in MAC_ICONSET:
        shutil.copy2(png_map[size], iconset_dir / name)

    Image = _import_pillow()
    with Image.open(png_map[1024]) as img:
        img.convert("RGBA").save(tauri_dir / "icon.icns", format="ICNS")

    # 5. NSIS oʻrnatuvchi 24-bit BMP rasmlari
    if args.yon.is_file():
        svg_to_bmp24(args.yon, nsis_dir / "sidebar.bmp", 164, 314, backend)
    if args.tepa.is_file():
        svg_to_bmp24(args.tepa, nsis_dir / "header.bmp", 150, 57, backend)

    print(f"Tayyor ({backend}): {out}")
    print(f"  PNG:     {png_dir} ({len(PNG_OLCHAMLAR)} ta oʻlcham)")
    print(f"  ICO:     {ico_path}")
    print(f"  Tauri:   {tauri_dir}")
    print(f"  macOS:   {iconset_dir}")
    print(f"  NSIS:    {nsis_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
