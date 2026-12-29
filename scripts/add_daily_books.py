#!/usr/bin/env python3
"""Add a daily bulk batch of open-access tech books/papers to this repo.

Each run rotates through the repo's existing category folders, picks the
day's categories, queries arXiv for recent open-access papers in those
areas, and downloads the PDFs that are not already in the repo.

Only open-access sources are fetched (arXiv). No paywalled or pirated
book PDFs are downloaded or redistributed.
"""

from __future__ import annotations

import argparse
import datetime as dt
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOG_FILE = ROOT / "DAILY-LOG.md"
MAX_PDF_BYTES = 15 * 1024 * 1024  # skip anything over 15 MB
USER_AGENT = "bishnuneup4ne-books-daily/1.0 (personal reading library automation)"

# Repo folders -> arXiv search phrases (surveys/reviews preferred, they
# read most like book chapters). Covers every sector of tech: the original
# security/systems folders plus AI, data, cloud, mobile, web, games,
# blockchain, IoT, robotics, quantum, and more. New folders are created
# automatically the first time a category is picked.
CATEGORIES: dict[str, list[str]] = {
    "ai-ml": ["machine learning survey", "deep learning survey"],
    "ai-security": ["adversarial machine learning survey", "large language model security survey"],
    "api-security": ["api security survey", "web api vulnerabilities survey"],
    "augmented-reality": ["augmented reality survey", "mixed reality survey"],
    "big-data": ["big data survey", "data streaming survey"],
    "bioinformatics": ["bioinformatics survey", "computational biology survey"],
    "blockchain": ["blockchain survey", "smart contract security survey"],
    "blue-team": ["intrusion detection survey", "cyber threat intelligence survey"],
    "cloud-computing": ["cloud computing survey", "serverless computing survey"],
    "cloud-security": ["cloud security survey", "kubernetes security survey"],
    "compilers": ["compiler optimization survey", "compiler survey"],
    "computer-science": ["data structures survey", "algorithms survey"],
    "computer-vision": ["computer vision survey", "image recognition survey"],
    "cryptography": ["applied cryptography survey", "post quantum cryptography survey"],
    "data-science": ["data science survey", "data mining survey"],
    "databases": ["database systems survey", "vector database survey"],
    "devsecops": ["software supply chain security survey", "container security survey"],
    "digital-forensics": ["digital forensics survey", "memory forensics survey"],
    "distributed-systems": ["distributed systems survey", "distributed consensus survey"],
    "edge-computing": ["edge computing survey", "fog computing survey"],
    "embedded-systems": ["embedded systems survey", "real time systems survey"],
    "firmware": ["firmware security survey", "firmware analysis survey"],
    "game-development": ["game development survey", "procedural content generation survey"],
    "graphics": ["computer graphics survey", "rendering survey"],
    "hardware": ["hardware security survey", "side channel attacks survey"],
    "human-computer-interaction": ["human computer interaction survey", "user experience survey"],
    "internet-of-things": ["internet of things survey", "iot security survey"],
    "linux": ["linux kernel security", "operating system kernel survey"],
    "malware-analysis": ["malware detection survey", "ransomware survey"],
    "math": ["graph theory survey", "probability theory survey"],
    "mobile-development": ["mobile application development survey", "android security survey"],
    "natural-language-processing": ["natural language processing survey", "large language models survey"],
    "networking": ["network security survey", "network protocol fuzzing survey"],
    "papers": ["distributed consensus survey", "classic computer science papers"],
    "pentesting": ["penetration testing survey", "red teaming survey"],
    "privacy": ["privacy enhancing technologies survey", "differential privacy survey"],
    "programming": ["programming languages survey", "software programming survey"],
    "quantum-computing": ["quantum computing survey", "quantum algorithms survey"],
    "reversing": ["binary analysis survey", "reverse engineering survey"],
    "robotics": ["robotics survey", "autonomous robots survey"],
    "security": ["computer security survey", "cybersecurity survey"],
    "site-reliability": ["site reliability engineering", "software reliability survey"],
    "software-engineering": ["software engineering survey", "software testing survey"],
    "systems": ["operating systems survey", "memory management survey"],
    "virtual-reality": ["virtual reality survey", "immersive technology survey"],
    "web-development": ["web development survey", "web frameworks survey"],
    "web-security": ["web application security survey", "cross site scripting survey"],
}

ATOM = {"atom": "http://www.w3.org/2005/Atom"}


def slugify(title: str, limit: int = 70) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug[:limit].rstrip("-") or "paper"


def existing_arxiv_ids() -> set[str]:
    ids: set[str] = set()
    for path in ROOT.rglob("*.pdf"):
        for match in re.findall(r"(\d{4}\.\d{4,5})", path.name):
            ids.add(match)
    return ids


def fetch_candidates(phrase: str, max_results: int = 30) -> list[dict]:
    query = urllib.parse.urlencode(
        {
            "search_query": f'all:"{phrase}"',
            "start": 0,
            "max_results": max_results,
            "sortBy": "submittedDate",
            "sortOrder": "descending",
        }
    )
    url = f"https://export.arxiv.org/api/query?{query}"
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:
        xml_bytes = response.read()
    return parse_atom(xml_bytes)


def parse_atom(xml_bytes: bytes) -> list[dict]:
    root = ET.fromstring(xml_bytes)
    papers = []
    for entry in root.findall("atom:entry", ATOM):
        id_text = (entry.findtext("atom:id", default="", namespaces=ATOM) or "").strip()
        arxiv_id = id_text.rstrip("/").split("/")[-1]
        arxiv_id = re.sub(r"v\d+$", "", arxiv_id)
        title = re.sub(
            r"\s+", " ", entry.findtext("atom:title", default="", namespaces=ATOM) or ""
        ).strip()
        pdf_url = ""
        for link in entry.findall("atom:link", ATOM):
            if link.get("title") == "pdf" or link.get("type") == "application/pdf":
                pdf_url = link.get("href", "")
                break
        if arxiv_id and title and pdf_url:
            papers.append(
                {
                    "id": arxiv_id,
                    "title": title,
                    "pdf_url": pdf_url.replace("http://", "https://", 1),
                    "abs_url": f"https://arxiv.org/abs/{arxiv_id}",
                }
            )
    return papers


def download_pdf(url: str, dest: Path) -> bool:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=120) as response:
        data = response.read(MAX_PDF_BYTES + 1)
    if len(data) > MAX_PDF_BYTES:
        print(f"skip (over {MAX_PDF_BYTES // (1024 * 1024)} MB): {url}")
        return False
    if not data.startswith(b"%PDF"):
        print(f"skip (not a PDF): {url}")
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return True


def todays_categories(day: dt.date, count: int, slot: int = 0, slots_per_day: int = 2) -> list[str]:
    """Rotate categories so morning/evening runs cover different sectors."""
    names = sorted(CATEGORIES)
    start = (day.toordinal() * count * slots_per_day + slot * count) % len(names)
    return [names[(start + i) % len(names)] for i in range(count)]


def ensure_category_readme(category: str) -> None:
    folder = ROOT / category
    folder.mkdir(parents=True, exist_ok=True)
    readme = folder / "README.md"
    if not readme.exists():
        title = category.replace("-", " ").title()
        readme.write_text(
            f"# {title}\n\nBooks and papers on {title.lower()}, added in bulk by the daily automation.\n",
            encoding="utf-8",
        )


def write_index() -> None:
    """Regenerate INDEX.md with per-category PDF counts."""
    lines = [
        "# Books index",
        "",
        "Bulk tech books and papers across every sector of tech, added twice a day.",
        "",
        "| Category | PDFs |",
        "| --- | ---: |",
    ]
    total = 0
    for category in sorted(CATEGORIES):
        folder = ROOT / category
        count = len(list(folder.glob("*.pdf"))) if folder.is_dir() else 0
        total += count
        lines.append(f"| [{category}]({category}/) | {count} |")
    lines += ["", f"**Total: {total} PDFs across {len(CATEGORIES)} categories.**", ""]
    (ROOT / "INDEX.md").write_text("\n".join(lines), encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--categories-per-run", type=int, default=10)
    parser.add_argument("--per-category", type=int, default=2)
    parser.add_argument("--slot", type=int, default=0, help="0 = morning run, 1 = evening run")
    parser.add_argument("--date", default=None, help="YYYY-MM-DD, defaults to today (UTC)")
    parser.add_argument("--dry-run", action="store_true", help="list picks, download nothing")
    args = parser.parse_args()

    day = dt.date.fromisoformat(args.date) if args.date else dt.datetime.now(dt.timezone.utc).date()
    categories = todays_categories(day, args.categories_per_run, slot=args.slot)
    known_ids = existing_arxiv_ids()
    added: list[tuple[str, dict, Path]] = []

    print(f"{day.isoformat()} categories: {', '.join(categories)}")
    for category in categories:
        picked = 0
        for phrase in CATEGORIES[category]:
            if picked >= args.per_category:
                break
            try:
                candidates = fetch_candidates(phrase)
            except Exception as exc:  # keep the batch going if one query fails
                print(f"warning: arXiv query failed for {category!r} ({phrase!r}): {exc}")
                continue
            time.sleep(3)  # be polite to the arXiv API
            for paper in candidates:
                if picked >= args.per_category:
                    break
                if paper["id"] in known_ids:
                    continue
                filename = f"{slugify(paper['title'])}-{paper['id']}.pdf"
                dest = ROOT / category / filename
                if dest.exists():
                    known_ids.add(paper["id"])
                    continue
                if args.dry_run:
                    print(f"[dry-run] {category}: {paper['title']} ({paper['id']})")
                    known_ids.add(paper["id"])
                    picked += 1
                    continue
                try:
                    ok = download_pdf(paper["pdf_url"], dest)
                except Exception as exc:
                    print(f"warning: download failed for {paper['id']}: {exc}")
                    ok = False
                time.sleep(1)
                if ok:
                    ensure_category_readme(category)
                    print(f"added {category}/{filename}")
                    known_ids.add(paper["id"])
                    added.append((category, paper, dest))
                    picked += 1
        if picked == 0:
            print(f"warning: nothing new found for {category}")

    if added and not args.dry_run:
        write_index()
        slot_name = "morning" if args.slot == 0 else "evening"
        lines = [f"\n## {day.isoformat()} ({slot_name}, {len(added)} added)\n"]
        for category, paper, dest in added:
            rel = dest.relative_to(ROOT).as_posix()
            lines.append(f"- `{category}` — [{paper['title']}]({paper['abs_url']}) → `{rel}`")
        with LOG_FILE.open("a", encoding="utf-8") as handle:
            if LOG_FILE.stat().st_size == 0:
                handle.write("# Daily tech books log\n")
            handle.write("\n".join(lines) + "\n")

    print(f"done: {len(added)} file(s) added")
    return 0


if __name__ == "__main__":
    sys.exit(main())
