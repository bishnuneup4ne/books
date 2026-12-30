#!/usr/bin/env python3
"""Remove book binaries from the public repo; metadata catalogue stays."""
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
removed = 0
for ext in ("*.pdf", "*.epub", "*.mobi", "*.azw", "*.azw3", "*.djvu"):
    for f in ROOT.rglob(ext):
        if ".git" in f.parts: continue
        f.unlink(); removed += 1
print(f"Removed {removed} book binaries")
