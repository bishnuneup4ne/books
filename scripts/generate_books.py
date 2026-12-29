#!/usr/bin/env python3
"""Generate books.json from the PDFs in this repository.

Run: python3 scripts/generate_books.py
"""
import json
import os
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
OUT_ROOT = ROOT / "books.json"
OUT_PUBLIC = PUBLIC / "books.json"

SKIP_DIRS = {".git", ".freebuff", "node_modules", "scripts", ".next", "public"}

def human_size(n):
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} TB"

def title_from_name(name):
    stem = name[:-4] if name.lower().endswith(".pdf") else name
    s = re.sub(r"[_-]+", " ", stem)
    s = re.sub(r"\s+", " ", s).strip()
    return s.title()

books = []
for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith(".")]
    for fn in filenames:
        if not fn.lower().endswith(".pdf"):
            continue
        full = Path(dirpath) / fn
        rel = full.relative_to(ROOT).as_posix()
        parts = rel.split("/")
        category = parts[0]
        subcategory = "/".join(parts[1:-1]) if len(parts) > 2 else ""
        books.append({
            "title": title_from_name(fn),
            "category": category,
            "subcategory": subcategory,
            "path": rel,
            "size": human_size(full.stat().st_size),
            "bytes": full.stat().st_size,
        })

books.sort(key=lambda b: (b["category"].lower(), b["title"].lower()))

PUBLIC.mkdir(exist_ok=True)
for out in (OUT_ROOT, OUT_PUBLIC):
    with open(out, "w", encoding="utf-8") as f:
        json.dump(books, f, indent=2, ensure_ascii=False)
        f.write("\n")

print(f"Wrote {len(books)} books to {OUT_ROOT} and {OUT_PUBLIC}")
