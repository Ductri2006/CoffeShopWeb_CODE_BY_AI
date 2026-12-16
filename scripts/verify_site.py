#!/usr/bin/env python3
"""Deterministic auditor for Phượng Các Cafe & Food × Papaxốt Garden.

Validates Vietnamese copy hygiene, absence of UI emojis, currency consistency,
image asset existence across public/ and dist/, exclusion of raw logo sources,
and required metadata/fonts in dist/index.html.
"""

from __future__ import annotations

import html as html_lib
import json
import re
import struct
import sys
import unicodedata
from pathlib import Path

BANNED_CLICHES: tuple[str, ...] = (
    "nâng tầm trải nghiệm",
    "nâng niu từng khoảnh khắc",
    "hành trình vị giác",
    "bản giao hưởng hương vị",
    "đánh thức mọi giác quan",
    "đắm chìm trong không gian",
    "lạc bước vào",
    "tọa lạc tại trái tim",
    "nằm ẩn mình giữa lòng sài gòn",
    "chốn dừng chân lý tưởng",
    "thiên đường cho những tâm hồn",
    "hội tụ tinh hoa",
    "đậm đà bản sắc",
    "giao thoa truyền thống và hiện đại",
    "không gian ấm cúng, sang trọng",
    "thiết kế tinh tế, đẳng cấp",
    "phục vụ tận tâm, chuyên nghiệp",
    "đội ngũ nhân viên nhiệt tình",
    "mang đến cho quý khách",
    "hứa hẹn mang lại",
    "khám phá ngay hôm nay",
    "đừng bỏ lỡ",
)

FORBIDDEN_LOGOS: tuple[str, ...] = (
    "/images/logo-phuong-cac-source.png",
    "/images/logo-phuong-cac-master.jpg",
    "logo-phuong-cac-source.png",
    "logo-phuong-cac-master.jpg",
)

TEXT_EXTENSIONS: frozenset[str] = frozenset(
    {".ts", ".tsx", ".js", ".jsx", ".css", ".html", ".json", ".svg", ".mjs"}
)

IMAGE_REF_RE = re.compile(r"/images/(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]+\.[A-Za-z0-9]+")
CURRENCY_DONG_RE = re.compile(r"₫")
CURRENCY_USD_RE = re.compile(r"\bUSD\b", re.IGNORECASE)
CURRENCY_DOLLAR_RE = re.compile(r"(?:\$\s*\d|\d\s*\$(?!\{))")
CURRENCY_VND_RE = re.compile(r"\bVN[DĐ]\b", re.IGNORECASE)
CURRENCY_K_PRICE_RE = re.compile(r"(?<![A-Za-z0-9_])\d+(?:[.,]\d+)?\s*k\b")
ALLOWED_VND_PHRASE_RE = re.compile(
    r"(?:tính bằng VNĐ|listed in VND|Phí giao hàng \(VNĐ\)|Delivery fee \(VND\)|số tiền VNĐ|integer VND|số nguyên không âm \(VNĐ\)|non-negative integer \(VND\))",
    re.IGNORECASE,
)
ALLOWED_PRICE_WITH_SPACE_RE = re.compile(r"\d\s+đ\b")


def normalize_vi(text: str) -> str:
    """Normalizes Vietnamese text by removing accents/case and collapsing spaces."""
    replaced = text.replace("đ", "d").replace("Đ", "D")
    decomposed = unicodedata.normalize("NFD", replaced)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    words_only = re.sub(r"[^\w\s]", " ", stripped.lower())
    return re.sub(r"\s+", " ", words_only).strip()


def collapse_exact(text: str) -> str:
    """Lowercases and collapses whitespace while preserving accents/punctuation."""
    return re.sub(r"\s+", " ", text.lower()).strip()


def strip_js_comments(source: str) -> str:
    """Removes // and /* */ comments while keeping string literals intact."""
    out: list[str] = []
    i = 0
    n = len(source)
    in_quote: str | None = None

    while i < n:
        ch = source[i]
        if in_quote is not None:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(source[i + 1])
                i += 2
                continue
            if ch == in_quote:
                in_quote = None
            i += 1
            continue

        if ch in ('"', "'", "`"):
            in_quote = ch
            out.append(ch)
            i += 1
            continue

        if ch == "/" and i + 1 < n and source[i + 1] == "/":
            i += 2
            while i < n and source[i] != "\n":
                i += 1
            continue

        if ch == "/" and i + 1 < n and source[i + 1] == "*":
            i += 2
            while i + 1 < n and not (source[i] == "*" and source[i + 1] == "/"):
                if source[i] == "\n":
                    out.append("\n")
                i += 1
            i += 2
            continue

        out.append(ch)
        i += 1

    return "".join(out)


def iter_files(root: Path, subpaths: list[str]) -> list[Path]:
    """Collects sorted regular files from directory or file subpaths."""
    files: list[Path] = []
    for rel in subpaths:
        target = root / rel
        if not target.exists():
            continue
        if target.is_file():
            files.append(target)
        elif target.is_dir():
            for item in sorted(target.rglob("*")):
                if item.is_file():
                    files.append(item)
    return files


def check_banned_cliches(root: Path) -> list[str]:
    """Check 1: Scan copy, components, and data files for banned Vietnamese clichés."""
    errors: list[str] = []
    targets = iter_files(
        root,
        [
            "src/i18n",
            "src/components",
            "src/App.tsx",
            "data/venue.json",
            "data/menu.json",
            "index.html",
        ],
    )
    normalized_cliches = [(phrase, normalize_vi(phrase)) for phrase in BANNED_CLICHES]

    for path in targets:
        raw = path.read_text(encoding="utf-8")
        exact_text = collapse_exact(raw)
        norm_text = normalize_vi(raw)
        rel = path.relative_to(root).as_posix()

        for phrase, norm_phrase in normalized_cliches:
            if phrase in exact_text:
                errors.append(f"{rel}: exact banned cliché '{phrase}'")
            elif re.search(rf"(?<!\w){re.escape(norm_phrase)}(?!\w)", norm_text):
                errors.append(f"{rel}: accent/case-normalized cliché '{phrase}'")

    return errors


def check_ui_emojis(root: Path) -> list[str]:
    """Check 2: Scan src/ for forbidden UI emojis."""
    errors: list[str] = []
    for path in iter_files(root, ["src"]):
        if path.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        rel = path.relative_to(root).as_posix()
        for line_no, line in enumerate(
            path.read_text(encoding="utf-8").splitlines(), start=1
        ):
            for ch in line:
                code = ord(ch)
                if (0x1F300 <= code <= 0x1FAFF) or (0x2600 <= code <= 0x27BF):
                    errors.append(
                        f"{rel}:{line_no}: forbidden emoji {ch!r} (U+{code:04X})"
                    )
                    break
    return errors


def check_currency_consistency(root: Path) -> list[str]:
    """Check 3: Ensure uniform VND formatting ('45.000đ') across src/ and data/menu.json."""
    errors: list[str] = []

    for path in iter_files(root, ["src"]):
        if path.suffix.lower() not in {".ts", ".tsx", ".js", ".jsx"}:
            continue
        rel = path.relative_to(root).as_posix()
        stripped = strip_js_comments(path.read_text(encoding="utf-8"))
        for line_no, line in enumerate(stripped.splitlines(), start=1):
            if CURRENCY_DONG_RE.search(line):
                errors.append(f"{rel}:{line_no}: forbidden '₫' symbol in source")
            if CURRENCY_USD_RE.search(line):
                errors.append(f"{rel}:{line_no}: forbidden 'USD' currency in source")
            if CURRENCY_DOLLAR_RE.search(line):
                errors.append(f"{rel}:{line_no}: forbidden '$' currency amount in source")
            if CURRENCY_K_PRICE_RE.search(line):
                errors.append(
                    f"{rel}:{line_no}: mixed compact 'k' price notation in source"
                )
            if CURRENCY_VND_RE.search(line) and not ALLOWED_VND_PHRASE_RE.search(line):
                errors.append(
                    f"{rel}:{line_no}: unexpected 'VND'/'VNĐ' currency label in source"
                )
            if ALLOWED_PRICE_WITH_SPACE_RE.search(line):
                errors.append(
                    f"{rel}:{line_no}: spaced price before 'đ' (expected '45.000đ')"
                )

    menu_path = root / "data" / "menu.json"
    if not menu_path.exists():
        errors.append("data/menu.json: file missing")
    else:
        menu_data = json.loads(menu_path.read_text(encoding="utf-8"))
        if menu_data.get("currency") != "VND":
            errors.append("data/menu.json: expected top-level currency == 'VND'")

        def walk_menu(node: object, trail: str) -> None:
            if isinstance(node, dict):
                for key, val in node.items():
                    if trail == "" and key == "currency":
                        continue
                    walk_menu(val, f"{trail}.{key}" if trail else key)
            elif isinstance(node, list):
                for idx, val in enumerate(node):
                    walk_menu(val, f"{trail}[{idx}]")
            elif isinstance(node, str):
                if CURRENCY_DONG_RE.search(node):
                    errors.append(f"data/menu.json ({trail}): forbidden '₫'")
                if CURRENCY_USD_RE.search(node) or CURRENCY_DOLLAR_RE.search(node):
                    errors.append(f"data/menu.json ({trail}): forbidden USD/'$'")
                if CURRENCY_VND_RE.search(node):
                    errors.append(f"data/menu.json ({trail}): forbidden VND/VNĐ in text")
                if CURRENCY_K_PRICE_RE.search(node):
                    errors.append(f"data/menu.json ({trail}): forbidden 'k' price")

        walk_menu(menu_data, "")

    return errors


def check_images_exist(root: Path) -> list[str]:
    """Check 4: Every /images/... reference in src/, index.html, data/ exists in public/ and dist/."""
    errors: list[str] = []
    dist_dir = root / "dist"
    if not dist_dir.is_dir():
        return ["dist/: directory missing (run npm run build first)"]

    refs: dict[str, set[str]] = {}
    targets = iter_files(
        root,
        ["src", "index.html", "data/venue.json", "data/menu.json"],
    )
    for path in targets:
        if path.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        rel = path.relative_to(root).as_posix()
        text = path.read_text(encoding="utf-8")
        for match in IMAGE_REF_RE.finditer(text):
            img_ref = match.group(0)
            refs.setdefault(img_ref, set()).add(rel)

    if not refs:
        errors.append("No /images/... references found across src/ and data/")
        return errors

    for img_ref, sources in sorted(refs.items()):
        rel_asset = img_ref.lstrip("/")
        pub_file = root / "public" / rel_asset
        dist_file = dist_dir / rel_asset
        src_list = ", ".join(sorted(sources))

        if not pub_file.is_file() or pub_file.stat().st_size == 0:
            errors.append(f"Missing or empty in public/: {img_ref} (from {src_list})")
        if not dist_file.is_file() or dist_file.stat().st_size == 0:
            errors.append(f"Missing or empty in dist/: {img_ref} (from {src_list})")

    return errors


def check_forbidden_logos(root: Path) -> list[str]:
    """Check 5: Zero references to raw source/master logos in src/, index.html, data/, or dist/."""
    errors: list[str] = []
    targets = iter_files(root, ["src", "index.html", "data", "dist"])

    for path in targets:
        if path.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        content = path.read_text(encoding="utf-8", errors="replace")
        rel = path.relative_to(root).as_posix()
        for bad in FORBIDDEN_LOGOS:
            if bad in content:
                errors.append(f"{rel}: forbidden logo reference '{bad}'")

    return errors


def check_dist_index_html(root: Path) -> list[str]:
    """Check 6: dist/index.html exists with required place meta tags and fonts."""
    errors: list[str] = []
    dist_index = root / "dist" / "index.html"
    if not dist_index.is_file():
        return ["dist/index.html: file does not exist"]

    html = dist_index.read_text(encoding="utf-8")

    if not re.search(
        r'<meta\b[^>]*name=["\']site-kind["\'][^>]*content=["\']place["\']',
        html,
        re.IGNORECASE,
    ):
        errors.append('dist/index.html: missing <meta name="site-kind" content="place">')

    if not re.search(
        r'<meta\b[^>]*name=["\']page-kind["\'][^>]*content=["\']place["\']',
        html,
        re.IGNORECASE,
    ):
        errors.append('dist/index.html: missing <meta name="page-kind" content="place">')

    fonts = root / "dist" / "fonts"
    sheet = fonts / "fonts.css"
    if 'href="/fonts/fonts.css"' not in html or not sheet.is_file():
        errors.append("dist/index.html: missing local font stylesheet")
    else:
        css = sheet.read_text(encoding="utf-8")
        for family, style in (("lora", "normal"), ("lora", "italic"), ("archivo", "normal")):
            for subset in ("latin", "latin-ext", "vietnamese"):
                name = f"{family}-{subset}-wght-{style}.woff2"
                if name not in css or not (fonts / name).is_file():
                    errors.append(f"dist/fonts: missing font or reference for {name}")

    return errors


def read_jpeg_dimensions(path: Path) -> tuple[int, int] | None:
    """Reads (width, height) from JPEG SOF markers, returning None if invalid."""
    data = path.read_bytes()
    if len(data) < 4 or data[:2] != b"\xff\xd8":
        return None

    sof_markers = {
        0xC0, 0xC1, 0xC2, 0xC3,
        0xC5, 0xC6, 0xC7,
        0xC9, 0xCA, 0xCB,
        0xCD, 0xCE, 0xCF,
    }
    i = 2
    n = len(data)
    while i < n:
        while i < n and data[i] != 0xFF:
            i += 1
        while i < n and data[i] == 0xFF:
            i += 1
        if i >= n:
            break
        marker = data[i]
        i += 1
        if marker in (0xD8, 0xD9, 0x01) or (0xD0 <= marker <= 0xD7):
            continue
        if marker == 0xDA:
            break
        if i + 2 > n:
            break
        seg_len = struct.unpack(">H", data[i : i + 2])[0]
        if seg_len < 2 or i + seg_len > n:
            break
        if marker in sof_markers:
            if i + 7 > n:
                return None
            height, width = struct.unpack(">HH", data[i + 3 : i + 7])
            return width, height
        i += seg_len

    return None


def check_dist_prerender_seo_crawl(root: Path) -> list[str]:
    """Check 7: Verify dist/ prerendered HTML, SEO tags, crawl files, and 1200x630 og-share.jpg."""
    errors: list[str] = []
    dist_dir = root / "dist"
    if not dist_dir.is_dir():
        return ["dist/: directory missing (run npm run build first)"]

    dist_index = dist_dir / "index.html"
    if not dist_index.is_file():
        errors.append("dist/index.html: file does not exist")
    else:
        html = dist_index.read_text(encoding="utf-8")

        if re.search(r'<div\s+id=["\']root["\']\s*>\s*</div>', html, re.IGNORECASE):
            errors.append("dist/index.html: #root is empty (prerender did not inject HTML)")
        else:
            root_match = re.search(
                r'<div\b[^>]*id=["\']root["\'][^>]*>(.*)',
                html,
                re.IGNORECASE | re.DOTALL,
            )
            if not root_match:
                errors.append('dist/index.html: missing <div id="root"> container')
            else:
                root_slice = root_match.group(1)
                if not re.search(r"<h1\b", root_slice, re.IGNORECASE):
                    errors.append("dist/index.html: missing prerendered <h1> inside #root")
                if not re.search(r"<main\b", root_slice, re.IGNORECASE):
                    errors.append("dist/index.html: missing prerendered <main> inside #root")
                if not re.search(r"<header\b", root_slice, re.IGNORECASE):
                    errors.append("dist/index.html: missing prerendered <header> inside #root")
                if not re.search(r"<footer\b", root_slice, re.IGNORECASE):
                    errors.append("dist/index.html: missing prerendered <footer> inside #root")
                for section_id in (
                    "top",
                    "hinh-thuc",
                    "mon-goi-y",
                    "ghep-ban",
                    "thuc-don",
                    "khong-gian",
                    "danh-gia",
                    "dat-ban",
                ):
                    if not re.search(
                        rf'\bid=["\']{re.escape(section_id)}["\']',
                        root_slice,
                        re.IGNORECASE,
                    ):
                        errors.append(
                            f'dist/index.html: missing prerendered section id="{section_id}"'
                        )

        if not re.search(
            r'<link\b[^>]*rel=["\']canonical["\']',
            html,
            re.IGNORECASE,
        ):
            errors.append('dist/index.html: missing <link rel="canonical">')

        if not re.search(
            r'<meta\b[^>]*property=["\']og:image["\']',
            html,
            re.IGNORECASE,
        ):
            errors.append('dist/index.html: missing <meta property="og:image">')

        if not re.search(
            r'<meta\b[^>]*name=["\']twitter:card["\']',
            html,
            re.IGNORECASE,
        ):
            errors.append('dist/index.html: missing <meta name="twitter:card">')

        if not re.search(
            r'<script\b[^>]*type=["\']application/ld\+json["\']',
            html,
            re.IGNORECASE,
        ):
            errors.append('dist/index.html: missing <script type="application/ld+json">')

    for crawl_name in ("robots.txt", "sitemap.xml"):
        crawl_path = dist_dir / crawl_name
        if not crawl_path.is_file() or crawl_path.stat().st_size == 0:
            errors.append(f"dist/{crawl_name}: missing or empty")

    llms_path = dist_dir / "llms.txt"
    if not llms_path.is_file() or llms_path.stat().st_size == 0:
        errors.append("dist/llms.txt: missing or empty")
    else:
        llms_text = llms_path.read_text(encoding="utf-8-sig").lstrip()
        if not llms_text:
            errors.append("dist/llms.txt: file contains only whitespace")
        elif llms_text.startswith("<") or llms_text.lower().startswith("<!doctype"):
            errors.append("dist/llms.txt: appears to contain HTML instead of plain text")

    og_path = dist_dir / "images" / "og-share.jpg"
    if not og_path.is_file() or og_path.stat().st_size == 0:
        errors.append("dist/images/og-share.jpg: missing or empty")
    else:
        dims = read_jpeg_dimensions(og_path)
        if dims != (1200, 630):
            errors.append(
                f"dist/images/og-share.jpg: expected 1200x630 JPEG, got {dims!r}"
            )

    return errors


def check_responsive_perf_and_headers(root: Path) -> list[str]:
    """Check 8: Verify generated responsive images, explicit dimensions, meta length, preload, and security headers."""
    errors: list[str] = []
    manifest_path = root / "src" / "generated" / "imageManifest.ts"
    dist_dir = root / "dist"
    dist_index = dist_dir / "index.html"

    if not manifest_path.is_file():
        return ["src/generated/imageManifest.ts: missing (run py -3 scripts/optimize_images.py)"]

    menu_path = root / "data" / "menu.json"
    if not menu_path.is_file():
        errors.append("data/menu.json: missing")
    else:
        menu_data = json.loads(menu_path.read_text(encoding="utf-8"))
        brands_by_id = {b.get("id"): b for b in menu_data.get("brands", [])}
        pc_count = sum(
            len(c.get("items", []))
            for c in brands_by_id.get("phuong_cac", {}).get("categories", [])
        )
        px_count = sum(
            len(c.get("items", []))
            for c in brands_by_id.get("papaxot_garden", {}).get("categories", [])
        )
        posters_count = len(brands_by_id.get("papaxot_garden", {}).get("posters", []))
        menu_images: set[str] = set()
        for brand in menu_data.get("brands", []):
            for poster in brand.get("posters", []):
                if poster.get("image"):
                    menu_images.add(poster["image"])
            for cat in brand.get("categories", []):
                if cat.get("image"):
                    menu_images.add(cat["image"])
                for item in cat.get("items", []):
                    if item.get("image"):
                        menu_images.add(item["image"])

        if pc_count != 70 or px_count != 73 or (pc_count + px_count) != 143:
            errors.append(
                f"data/menu.json: expected 70 Phượng Các + 73 Papaxốt = 143 items, got {pc_count} + {px_count}"
            )
        if posters_count != 9:
            errors.append(f"data/menu.json: expected 9 posters, got {posters_count}")
        if len(menu_images) != 37:
            errors.append(
                f"data/menu.json: expected 37 unique images, got {len(menu_images)}"
            )

    raw_ts = manifest_path.read_text(encoding="utf-8")
    m = re.search(
        r"export const IMAGE_MANIFEST[^=]*=\s*(\{.*\});",
        raw_ts,
        re.DOTALL,
    )
    if not m:
        errors.append("src/generated/imageManifest.ts: could not parse IMAGE_MANIFEST JSON")
    else:
        manifest = json.loads(m.group(1))
        if len(manifest) != 48:
            errors.append(
                f"src/generated/imageManifest.ts: expected 48 opt sets, got {len(manifest)}"
            )
        for _key, entry in manifest.items():
            slug = entry["slug"]
            has_avif = bool(entry.get("hasAvif", False))
            formats = (["avif"] if has_avif else []) + ["webp"]
            for w in entry["widths"]:
                for fmt in formats:
                    rel_opt = Path("images/opt") / slug / f"w{w}.{fmt}"
                    for base in (root / "public", dist_dir):
                        fpath = base / rel_opt
                        if not fpath.is_file() or fpath.stat().st_size == 0:
                            errors.append(
                                f"Missing or empty {(base / rel_opt).relative_to(root).as_posix()}"
                            )
            thumb_widths = entry.get("thumbWidths", [])
            for idx, tw in enumerate(thumb_widths):
                thumb_fmts = list(formats) + (["jpg"] if idx == 0 else [])
                for fmt in thumb_fmts:
                    rel_opt = Path("images/opt") / slug / f"thumb-{tw}.{fmt}"
                    for base in (root / "public", dist_dir):
                        fpath = base / rel_opt
                        if not fpath.is_file() or fpath.stat().st_size == 0:
                            errors.append(
                                f"Missing or empty {(base / rel_opt).relative_to(root).as_posix()}"
                            )

    if dist_dir.is_dir():
        dist_total_bytes = sum(
            f.stat().st_size for f in dist_dir.rglob("*") if f.is_file()
        )
        max_dist_bytes = 40 * 1024 * 1024
        if dist_total_bytes > max_dist_bytes:
            errors.append(
                f"dist/ total size {dist_total_bytes / 1024 / 1024:.2f} MB exceeds 40.00 MB budget"
            )

    if not dist_index.is_file():
        errors.append("dist/index.html: missing")
    else:
        html_text = dist_index.read_text(encoding="utf-8")
        img_tags = re.findall(r"<img\b[^>]*>", html_text, re.IGNORECASE)
        if not img_tags:
            errors.append("dist/index.html: no <img> tags found in prerendered HTML")
        high_priority_count = 0
        above_fold_eager_tokens = (
            "logo-phuong-cac-light",
            "papaxot-courtyard",
            "pc-iced-coffee-duo",
        )
        for idx, tag in enumerate(img_tags, start=1):
            src_m = re.search(r'\bsrc=["\']([^"\']+)["\']', tag, re.IGNORECASE)
            src_val = src_m.group(1) if src_m else "?"
            if not re.search(r'\bwidth=["\']\d+["\']', tag, re.IGNORECASE) or not re.search(
                r'\bheight=["\']\d+["\']', tag, re.IGNORECASE
            ):
                errors.append(
                    f"dist/index.html: <img> #{idx} ({src_val}) missing explicit width/height"
                )
            if re.search(r'fetchpriority=["\']high["\']', tag, re.IGNORECASE):
                high_priority_count += 1
            if not any(tok in src_val for tok in above_fold_eager_tokens):
                if not re.search(r'loading=["\']lazy["\']', tag, re.IGNORECASE):
                    errors.append(
                        f'dist/index.html: below-fold <img> #{idx} ({src_val}) must use loading="lazy"'
                    )

        if high_priority_count != 1:
            errors.append(
                f'dist/index.html: expected exactly 1 fetchpriority="high" hero <img>, found {high_priority_count}'
            )

        hero_match = re.search(
            r'<img\b[^>]*src=["\'][^"\']*papaxot-courtyard[^"\']*["\'][^>]*>',
            html_text,
            re.IGNORECASE,
        )
        if not hero_match:
            errors.append("dist/index.html: missing hero papaxot-courtyard <img>")
        else:
            hero_tag = hero_match.group(0)
            if not re.search(r'loading=["\']eager["\']', hero_tag, re.IGNORECASE):
                errors.append('dist/index.html: hero image must use loading="eager"')
            if not re.search(r'fetchpriority=["\']high["\']', hero_tag, re.IGNORECASE):
                errors.append('dist/index.html: hero image must use fetchPriority="high"')

        garden_match = re.search(
            r'<img\b[^>]*src=["\'][^"\']*garden-seating[^"\']*["\'][^>]*>',
            html_text,
            re.IGNORECASE,
        )
        if not garden_match:
            errors.append("dist/index.html: missing garden-seating <img>")
        elif not re.search(r'loading=["\']lazy["\']', garden_match.group(0), re.IGNORECASE):
            errors.append('dist/index.html: garden-seating image must use loading="lazy"')

        footer_logo_match = re.search(
            r'<img\b[^>]*src=["\'][^"\']*logo-phuong-cac-light[^"\']*["\'][^>]*>',
            html_text.partition("<footer")[2],
            re.IGNORECASE,
        )
        if not footer_logo_match:
            errors.append("dist/index.html: missing footer logo-phuong-cac-light <img>")
        elif not re.search(r'loading=["\']lazy["\']', footer_logo_match.group(0), re.IGNORECASE):
            errors.append('dist/index.html: footer logo should use loading="lazy"')

        root_match = re.search(
            r'<div\b[^>]*id=["\']root["\'][^>]*>(.*)',
            html_text,
            re.IGNORECASE | re.DOTALL,
        )
        if root_match and re.search(
            r'<link\b[^>]*rel=["\']preload["\']', root_match.group(1), re.IGNORECASE
        ):
            errors.append("dist/index.html: unexpected <link rel='preload'> inside #root")

        head_match = re.search(r"<head\b[^>]*>(.*?)</head>", html_text, re.IGNORECASE | re.DOTALL)
        if not head_match or not re.search(
            r'<link\b[^>]*rel=["\']preload["\'][^>]*type=["\']image/avif["\'][^>]*papaxot-courtyard',
            head_match.group(1),
            re.IGNORECASE,
        ):
            errors.append(
                "dist/index.html: <head> missing AVIF preload link for papaxot-courtyard"
            )
        else:
            preload = re.search(
                r'<link\b[^>]*imagesrcset="([^"]*papaxot-courtyard[^"]*)"[^>]*imagesizes="([^"]+)"',
                head_match.group(1), re.IGNORECASE,
            )
            picture = re.search(
                r'<source\b[^>]*srcSet="([^"]*papaxot-courtyard[^"]*)"[^>]*sizes="([^"]+)"',
                html_text, re.IGNORECASE,
            )
            if not preload or not picture or preload.groups() != picture.groups():
                errors.append("Hero AVIF preload must match the rendered picture srcset and sizes")
            elif "1600w" not in picture.group(1):
                errors.append("Hero is missing the native 1600px candidate")

        desc_match = re.search(
            r'<meta\b[^>]*name=["\']description["\'][^>]*content=["\']([^"\']*)["\']',
            html_text,
            re.IGNORECASE,
        )
        if not desc_match:
            errors.append('dist/index.html: missing <meta name="description">')
        else:
            desc_len = len(html_lib.unescape(desc_match.group(1)))
            if not (120 <= desc_len <= 160):
                errors.append(
                    f"dist/index.html: meta description length is {desc_len} chars (expected 120-160)"
                )

    assets_dir = dist_dir / "assets"
    if not assets_dir.is_dir():
        errors.append("dist/assets: directory missing")
    else:
        js_bundles = sorted(assets_dir.glob("*.js"))
        if not js_bundles:
            errors.append("dist/assets: no JS bundles found")
        else:
            forbidden_secrets = (
                "ADMIN_PASSWORD_HASH",
                "DATABASE_URL",
                "SESSION_SECRET",
                "scrypt$",
            )
            admin_chunks: list[Path] = []
            entry_chunks: list[Path] = []
            for js_file in js_bundles:
                content = js_file.read_text(encoding="utf-8", errors="replace")
                for secret_tok in forbidden_secrets:
                    if secret_tok in content:
                        errors.append(
                            f"dist/assets/{js_file.name}: leaked secret/env token '{secret_tok}'"
                        )
                if js_file.name.startswith("AdminDashboard-"):
                    admin_chunks.append(js_file)
                elif js_file.name.startswith("index-"):
                    entry_chunks.append(js_file)

            if not admin_chunks:
                errors.append(
                    "dist/assets: missing lazy AdminDashboard-*.js code-split chunk"
                )
            else:
                admin_text = admin_chunks[0].read_text(encoding="utf-8", errors="replace")
                if "admin-login-heading" not in admin_text:
                    errors.append(
                        f"dist/assets/{admin_chunks[0].name}: missing AdminDashboard UI code"
                    )
                for entry_file in entry_chunks:
                    entry_text = entry_file.read_text(encoding="utf-8", errors="replace")
                    if (
                        "admin-login-heading" in entry_text
                        or "Checking staff session..." in entry_text
                    ):
                        errors.append(
                            f"dist/assets/{entry_file.name}: AdminDashboard code leaked into main entry bundle"
                        )

    vercel_path = root / "vercel.json"
    if not vercel_path.is_file():
        errors.append("vercel.json: missing")
    else:
        try:
            vcfg = json.loads(vercel_path.read_text(encoding="utf-8"))
            headers_rules = vcfg.get("headers", [])
            header_keys = {
                h.get("key")
                for rule in headers_rules
                for h in rule.get("headers", [])
            }
            required_security_headers = (
                "Content-Security-Policy",
                "X-Frame-Options",
                "X-Content-Type-Options",
                "Referrer-Policy",
                "Permissions-Policy",
                "Strict-Transport-Security",
                "Cross-Origin-Opener-Policy",
            )
            for req_key in required_security_headers:
                if req_key not in header_keys:
                    errors.append(f"vercel.json: missing security header {req_key}")

            api_rule = next(
                (r for r in headers_rules if r.get("source") == "/api/(.*)"),
                None,
            )
            if not api_rule:
                errors.append('vercel.json: missing header rule for "/api/(.*)"')
            else:
                api_cc = next(
                    (
                        h.get("value", "")
                        for h in api_rule.get("headers", [])
                        if h.get("key") == "Cache-Control"
                    ),
                    "",
                )
                if "no-store" not in api_cc:
                    errors.append(
                        'vercel.json: "/api/(.*)" rule must set Cache-Control: no-store'
                    )

            rewrites = vcfg.get("rewrites", [])
            has_admin_rewrite = any(
                r.get("source") == "/admin" and r.get("destination") == "/index.html"
                for r in rewrites
            )
            if not has_admin_rewrite:
                errors.append(
                    'vercel.json: missing SPA rewrite {"source": "/admin", "destination": "/index.html"}'
                )
        except json.JSONDecodeError as exc:
            errors.append(f"vercel.json: invalid JSON ({exc})")

    return errors


def main() -> int:
    root = Path(__file__).resolve().parent.parent

    checks: list[tuple[str, list[str]]] = [
        ("1. Banned Vietnamese AI clichés", check_banned_cliches(root)),
        ("2. Forbidden UI emojis", check_ui_emojis(root)),
        ("3. Currency symbol consistency", check_currency_consistency(root)),
        ("4. Image assets in public/ & dist/", check_images_exist(root)),
        ("5. Forbidden source/master logos", check_forbidden_logos(root)),
        ("6. dist/index.html metadata & fonts", check_dist_index_html(root)),
        ("7. dist/ prerender, SEO & crawl files", check_dist_prerender_seo_crawl(root)),
        (
            "8. Responsive images, meta length, preload & security headers",
            check_responsive_perf_and_headers(root),
        ),
    ]

    total_failures = 0
    for label, issues in checks:
        if issues:
            total_failures += len(issues)
            print(f"[FAIL] {label} ({len(issues)} issue(s))")
            for issue in issues:
                print(f"  - {issue}")
        else:
            print(f"[PASS] {label}")

    if total_failures > 0:
        print(f"\nverify_site.py FAILED with {total_failures} issue(s).")
        return 1

    print(f"\nverify_site.py PASSED all {len(checks)} checks.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
