#!/usr/bin/env python3
"""Move book-type PDFs out of papers/ into their topic folder.

Surveys, tutorials, reviews, handbooks, guides, introductions and similar
long-form works count as books and live direct in the topic folder.
Only real research papers stay in papers/.
Run before adding new books so the library stays books-heavy.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOOK_WORDS = re.compile(
    r"survey|tutorial|review|handbook|overview|guide|introduction|"
    r"comprehensive|fundamentals|principles|textbook|primer|essentials|comprehensiv|surve|tutoria|handboo|overvie|introduc",
    re.I,
)

moved = 0
# root-level PDFs belong in a category folder, never loose at root
for pdf in sorted(ROOT.glob("*.pdf")):
    dest_dir = ROOT / "papers"
    dest_dir.mkdir(exist_ok=True)
    dest = dest_dir / pdf.name
    if dest.exists():
        dest = dest_dir / (pdf.stem + "-book.pdf")
    if not dest.exists():
        shutil.move(str(pdf), str(dest))
        moved += 1
for pdf in sorted(ROOT.rglob("*.pdf")):
    parts = pdf.relative_to(ROOT).parts
    if "papers" not in parts[:-1]:
        continue
    # filename or topic folder (e.g. oauth-security-survey/papers/...)
    if not BOOK_WORDS.search(pdf.name) and not any(
        BOOK_WORDS.search(part) for part in parts[:-1] if part != "papers"
    ):
        continue
    # destination: parent of the papers/ folder
    idx = parts.index("papers")
    if idx == 0:
        continue  # root papers/ category: keep here, never back to repo root
    dest_dir = ROOT.joinpath(*parts[:idx])
    dest = dest_dir / pdf.name
    if dest.exists():
        dest = dest_dir / (pdf.stem + "-book.pdf")
        if dest.exists():
            continue
    dest_dir.mkdir(parents=True, exist_ok=True)
    shutil.move(str(pdf), str(dest))
    moved += 1

# flatten papers/papers/ and remove tooling strays
for pdf in sorted(ROOT.glob("papers/papers/*.pdf")):
    dest_dir = ROOT / "papers"
    dest = dest_dir / pdf.name
    if dest.exists():
        dest = dest_dir / (pdf.stem + "-book.pdf")
    if not dest.exists():
        shutil.move(str(pdf), str(dest)); moved += 1
stray = ROOT / ".freebuff" / "project-id"
if stray.exists():
    stray.unlink()
    try: stray.parent.rmdir()
    except OSError: pass

# remove now-empty papers folders
for d in sorted(ROOT.rglob("papers"), reverse=True):
    if d.is_dir() and not any(d.iterdir()):
        d.rmdir()

print(f"Moved {moved} book-type PDFs out of papers/")
subprocess.run([sys.executable, str(ROOT / "scripts" / "generate_books.py")], check=True)

pdfs = [p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*.pdf")]
papers = sum(1 for p in pdfs if "/papers/" in p)
print(f"Total {len(pdfs)} · books {len(pdfs) - papers} · papers {papers}")
