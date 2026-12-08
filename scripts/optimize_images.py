#!/usr/bin/env python3
"""Lean responsive AVIF, WebP, thumbnail, and favicon generator.

Scans referenced /images/... assets across data/, index.html, and src/,
produces responsive AVIF + WebP variants under public/images/opt/<slug>/
(relying on existing canonical /images/... files for <img> fallback),
emits thumb-128/256 AVIF+WebP + single thumb-128.jpg for dish thumbnails,
optimizes public/images/og-share.jpg in place (1200x630),
creates a 64x64 transparent favicon, and writes src/generated/imageManifest.ts.
"""

from __future__ import annotations

import json
import re
import shutil
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_IMAGES = ROOT / "public" / "images"
OPT_ROOT = PUBLIC_IMAGES / "opt"
MANIFEST_PATH = ROOT / "src" / "generated" / "imageManifest.ts"

EXCLUDED_REFS = {
    "/images/logo-phuong-cac-source.png",
    "/images/logo-phuong-cac-master.jpg",
    "/images/og-share.jpg",
}

IMAGE_REF_RE = re.compile(
    r"/images/(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]+\.(?:png|jpe?g|webp|avif)",
    re.IGNORECASE,
)


def collect_referenced_images() -> list[str]:
    """Collect unique referenced /images/... paths excluding opt/ and excluded files."""
    refs: set[str] = set()
    scan_targets = [
        ROOT / "data" / "menu.json",
        ROOT / "data" / "venue.json",
        ROOT / "index.html",
    ]
    src_dir = ROOT / "src"
    if src_dir.is_dir():
        for item in src_dir.rglob("*"):
            if (
                item.is_file()
                and item.suffix.lower() in {".ts", ".tsx", ".js", ".jsx", ".css"}
                and item != MANIFEST_PATH
            ):
                scan_targets.append(item)

    for target in scan_targets:
        if not target.is_file():
            continue
        text = target.read_text(encoding="utf-8")
        for match in IMAGE_REF_RE.finditer(text):
            ref = match.group(0)
            if ref.startswith("/images/opt/") or ref in EXCLUDED_REFS:
                continue
            refs.add(ref)

    return sorted(refs)


def optimize_og_share() -> tuple[int, int]:
    """Optimize public/images/og-share.jpg in place, keeping 1200x630 JPEG."""
    og_path = PUBLIC_IMAGES / "og-share.jpg"
    before = og_path.stat().st_size
    with Image.open(og_path) as raw:
        im = ImageOps.exif_transpose(raw).convert("RGB")
        if im.size != (1200, 630):
            im = ImageOps.fit(im, (1200, 630), method=Image.Resampling.LANCZOS)
        im.save(og_path, format="JPEG", quality=76, optimize=True, progressive=True)
    after = og_path.stat().st_size
    return before, after


def generate_favicon() -> int:
    """Create a 64x64 transparent RGBA favicon from logo-phuong-cac-dark.png."""
    src = PUBLIC_IMAGES / "logo-phuong-cac-dark.png"
    OPT_ROOT.mkdir(parents=True, exist_ok=True)
    out = OPT_ROOT / "favicon-64.png"
    with Image.open(src) as raw:
        im = ImageOps.exif_transpose(raw).convert("RGBA")
        scale = min(56 / im.width, 56 / im.height)
        new_w = max(1, round(im.width * scale))
        new_h = max(1, round(im.height * scale))
        resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        x = (64 - new_w) // 2
        y = (64 - new_h) // 2
        canvas.paste(resized, (x, y), resized)
        canvas.save(out, format="PNG", optimize=True)
    return out.stat().st_size


def verify_alpha_preserved(path: Path) -> bool:
    """Check whether an encoded image still contains an alpha channel."""
    try:
        with Image.open(path) as im:
            return im.mode in ("RGBA", "LA") or ("A" in im.getbands())
    except Exception:
        return False


def save_modern_formats(
    im: Image.Image,
    out_dir: Path,
    prefix: str,
    width: int,
    height: int,
    is_rgba: bool,
    avif_q: int,
    webp_q: int,
    enable_avif: bool = True,
) -> tuple[int, bool]:
    """Resize and write AVIF + WebP files. Returns (total_bytes, avif_ok)."""
    resized = im.resize((width, height), Image.Resampling.LANCZOS)
    total_bytes = 0
    avif_ok = False

    if enable_avif:
        avif_path = out_dir / f"{prefix}.avif"
        resized.save(avif_path, format="AVIF", quality=avif_q, speed=6)
        if is_rgba and not verify_alpha_preserved(avif_path):
            avif_path.unlink(missing_ok=True)
            avif_ok = False
        else:
            avif_ok = True
            total_bytes += avif_path.stat().st_size

    webp_path = out_dir / f"{prefix}.webp"
    resized.save(webp_path, format="WEBP", quality=webp_q, method=6)
    total_bytes += webp_path.stat().st_size

    return total_bytes, avif_ok


def classify_asset(rel_from_images: str, natural_w: int) -> dict:
    """Return lean responsive parameters calibrated to max-w-6xl layout."""
    if rel_from_images.startswith("logo-phuong-cac-"):
        return {
            "widths": [240, 480],
            "avif_q": 75,
            "webp_q": 86,
            "fallback_ext": "png",
            "is_rgba": True,
            "thumbs": [],
        }

    if rel_from_images == "posters/papaxot-banner-hero.jpg":
        widths = [w for w in (640, 1200) if w <= natural_w]
        return {
            "widths": widths or [natural_w],
            "avif_q": 54,
            "webp_q": 78,
            "fallback_ext": "jpg",
            "is_rgba": False,
            "thumbs": [],
        }

    if rel_from_images.startswith("posters/"):
        widths = [w for w in (400, 800, 1200) if w <= natural_w]
        return {
            "widths": widths or [natural_w],
            "avif_q": 54,
            "webp_q": 78,
            "fallback_ext": "jpg",
            "is_rgba": False,
            "thumbs": [],
        }

    if rel_from_images.startswith(("drinks/", "food54/")):
        widths = [w for w in (400, 800) if w <= natural_w]
        return {
            "widths": widths or [natural_w],
            "avif_q": 50,
            "webp_q": 75,
            "fallback_ext": "jpg",
            "is_rgba": False,
            "thumbs": [128, 256],
        }

    if rel_from_images.startswith("dishes/"):
        widths = [w for w in (360, 720) if w <= natural_w]
        return {
            "widths": widths or [natural_w],
            "avif_q": 50,
            "webp_q": 75,
            "fallback_ext": "jpg",
            "is_rgba": False,
            "thumbs": [128, 256],
        }

    # Venue & hero large photos
    widths = [w for w in (480, 800, 1200) if w <= natural_w]
    return {
        "widths": widths or [natural_w],
        "avif_q": 48,
        "webp_q": 74,
        "fallback_ext": "jpg",
        "is_rgba": False,
        "thumbs": [],
    }


def main() -> int:
    refs = collect_referenced_images()
    if not refs:
        raise RuntimeError("No /images/... references found.")

    if OPT_ROOT.exists():
        shutil.rmtree(OPT_ROOT)
    OPT_ROOT.mkdir(parents=True, exist_ok=True)

    og_before, og_after = optimize_og_share()
    favicon_bytes = generate_favicon()

    manifest: dict[str, dict] = {}
    total_source_bytes = 0
    total_opt_bytes = favicon_bytes
    total_avif_bytes = 0
    total_webp_bytes = 0
    total_thumb_bytes = 0

    for ref in refs:
        rel_from_images = ref[len("/images/") :]
        src_path = PUBLIC_IMAGES / rel_from_images
        if not src_path.is_file():
            raise FileNotFoundError(f"Referenced image not found: {src_path}")

        total_source_bytes += src_path.stat().st_size
        slug = rel_from_images.rsplit(".", 1)[0]
        out_dir = OPT_ROOT / slug
        out_dir.mkdir(parents=True, exist_ok=True)

        with Image.open(src_path) as raw:
            transposed = ImageOps.exif_transpose(raw)
            spec = classify_asset(rel_from_images, transposed.width)
            is_rgba = spec["is_rgba"]
            im = transposed.convert("RGBA" if is_rgba else "RGB")

            orig_w, orig_h = im.size
            widths: list[int] = spec["widths"]
            fallback_ext: str = spec["fallback_ext"]

            has_avif = True
            for w in widths:
                h = max(1, round(orig_h * (w / orig_w)))
                written, avif_ok = save_modern_formats(
                    im=im,
                    out_dir=out_dir,
                    prefix=f"w{w}",
                    width=w,
                    height=h,
                    is_rgba=is_rgba,
                    avif_q=spec["avif_q"],
                    webp_q=spec["webp_q"],
                    enable_avif=has_avif,
                )
                total_opt_bytes += written
                if is_rgba and not avif_ok:
                    has_avif = False
                    for stale_avif in out_dir.glob("w*.avif"):
                        total_opt_bytes -= stale_avif.stat().st_size
                        stale_avif.unlink()
                elif avif_ok:
                    total_avif_bytes += (out_dir / f"w{w}.avif").stat().st_size
                total_webp_bytes += (out_dir / f"w{w}.webp").stat().st_size

            thumb_widths: list[int] = spec["thumbs"]
            for idx, tw in enumerate(thumb_widths):
                fitted = ImageOps.fit(im, (tw, tw), method=Image.Resampling.LANCZOS)
                t_avif = out_dir / f"thumb-{tw}.avif"
                t_webp = out_dir / f"thumb-{tw}.webp"
                fitted.save(t_avif, format="AVIF", quality=spec["avif_q"], speed=6)
                fitted.save(t_webp, format="WEBP", quality=spec["webp_q"], method=6)
                t_bytes = t_avif.stat().st_size + t_webp.stat().st_size

                if idx == 0:
                    # Single 128px fallback JPEG for browsers without AVIF/WebP
                    t_fb = out_dir / f"thumb-{tw}.jpg"
                    fitted.save(
                        t_fb,
                        format="JPEG",
                        quality=76,
                        optimize=True,
                        progressive=True,
                    )
                    t_bytes += t_fb.stat().st_size

                total_thumb_bytes += t_bytes
                total_opt_bytes += t_bytes

            if rel_from_images.startswith("logo-phuong-cac-"):
                manifest_w = max(widths)
                manifest_h = max(1, round(orig_h * (manifest_w / orig_w)))
            else:
                manifest_w = orig_w
                manifest_h = orig_h

            entry: dict = {
                "slug": slug,
                "width": manifest_w,
                "height": manifest_h,
                "widths": widths,
                "fallbackExt": fallback_ext,
                "hasAvif": has_avif,
            }
            if thumb_widths:
                entry["thumbWidths"] = thumb_widths
            manifest[ref] = entry

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    manifest_json = json.dumps(manifest, indent=2, ensure_ascii=False)
    ts_content = (
        "// Auto-generated by scripts/optimize_images.py — do not edit manually.\n\n"
        "export interface ImageManifestEntry {\n"
        "  readonly slug: string;\n"
        "  readonly width: number;\n"
        "  readonly height: number;\n"
        "  readonly widths: readonly number[];\n"
        "  readonly fallbackExt: 'jpg' | 'png';\n"
        "  readonly hasAvif: boolean;\n"
        "  readonly thumbWidths?: readonly number[];\n"
        "}\n\n"
        f"export const IMAGE_MANIFEST: Record<string, ImageManifestEntry> = {manifest_json};\n"
    )
    MANIFEST_PATH.write_text(ts_content, encoding="utf-8")

    print(f"Optimized {len(refs)} referenced assets -> {MANIFEST_PATH.relative_to(ROOT)}")
    print(f"  og-share.jpg: {og_before/1024:.1f} KB -> {og_after/1024:.1f} KB")
    print(f"  favicon-64.png: {favicon_bytes/1024:.1f} KB")
    print(f"  Source originals total: {total_source_bytes/1024/1024:.2f} MB")
    print(f"  Generated opt/ total (AVIF+WebP+thumbs+favicon): {total_opt_bytes/1024/1024:.2f} MB")
    print(f"  AVIF responsive total: {total_avif_bytes/1024/1024:.2f} MB")
    print(f"  WebP responsive total: {total_webp_bytes/1024/1024:.2f} MB")
    print(f"  Thumbs total (AVIF+WebP+thumb-128.jpg): {total_thumb_bytes/1024:.1f} KB")
    print(
        f"  Logo alpha check (dark w480.avif hasAvif): {manifest['/images/logo-phuong-cac-dark.png']['hasAvif']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
