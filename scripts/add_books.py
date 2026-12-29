#!/usr/bin/env python3
"""Books and papers across tech categories.

Rotates through the category folders, queries arXiv for recent
open-access papers in those areas, and downloads the PDFs that are
not already in the repo. Only open-access sources are fetched.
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
MAX_PDF_BYTES = 15 * 1024 * 1024  # skip anything over 15 MB
USER_AGENT = "books/1.0"

# Repo folders -> arXiv search phrases (surveys/reviews preferred, they
# read most like book chapters). Covers every sector of tech: the original
# security/systems folders plus AI, data, cloud, mobile, web, games,
# blockchain, IoT, robotics, quantum, and more. New folders are created
# when a category is picked.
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
    "game-development": ["video games survey", "procedural content generation"],
    "graphics": ["computer graphics survey", "rendering survey"],
    "hardware": ["hardware security survey", "side channel attacks survey"],
    "human-computer-interaction": ["human computer interaction survey", "user experience survey"],
    "internet-of-things": ["internet of things survey", "iot security survey"],
    "linux": ["linux kernel security", "operating system kernel survey"],
    "malware-analysis": ["malware detection survey", "ransomware survey"],
    "math": ["graph theory survey", "probability theory survey"],
    "mobile-development": ["mobile applications survey", "android applications survey"],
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
    "web-development": ["web application development survey", "web technologies survey"],
    "web-security": ["web application security survey", "cross site scripting survey"],
}

ATOM = {"atom": "http://www.w3.org/2005/Atom"}

# Real books first: open-access book PDFs from the authors' own sites.
# (category, filename, url)

# Extra subtopics per category. Every category grows into many topic
# folders, each topic folder holds books/ and papers/<year>/ inside
# it, and new topics/years keep creating deeper folders over time.
EXTRA_TOPICS: dict[str, list[str]] = {
    "ai-ml": ["reinforcement learning survey", "generative models survey", "transformer architectures survey"],
    "ai-security": ["prompt injection survey", "model extraction attacks", "ai red teaming"],
    "api-security": ["oauth security survey", "graphql security", "api rate limiting"],
    "augmented-reality": ["spatial computing survey", "ar tracking survey", "wearable displays survey"],
    "big-data": ["data lakehouse survey", "stream processing survey", "data quality survey"],
    "bioinformatics": ["genome assembly survey", "protein structure prediction", "single cell analysis survey"],
    "blockchain": ["zero knowledge proofs survey", "consensus mechanisms survey", "defi security survey"],
    "blue-team": ["siem survey", "threat hunting survey", "incident response survey"],
    "cloud-computing": ["kubernetes survey", "service mesh survey", "cloud cost optimization"],
    "cloud-security": ["cloud misconfiguration survey", "container security survey", "identity access management survey"],
    "compilers": ["just in time compilation", "program optimization survey", "domain specific languages"],
    "computer-science": ["automata theory", "computational complexity survey", "type theory survey"],
    "computer-vision": ["object detection survey", "image segmentation survey", "video understanding survey"],
    "cryptography": ["homomorphic encryption survey", "lattice cryptography survey", "secure multiparty computation"],
    "data-science": ["feature engineering survey", "time series forecasting survey", "causal inference survey"],
    "databases": ["query optimization survey", "distributed databases survey", "graph databases survey"],
    "devsecops": ["sbom survey", "ci cd security", "secrets management survey"],
    "digital-forensics": ["mobile forensics survey", "network forensics survey", "cloud forensics survey"],
    "distributed-systems": ["raft consensus", "distributed storage survey", "edge caching survey"],
    "edge-computing": ["edge inference survey", "fog computing survey", "edge orchestration"],
    "embedded-systems": ["rtos survey", "embedded linux", "low power design survey"],
    "firmware": ["uefi security", "bootloader security", "iot firmware analysis"],
    "game-development": ["game ai survey", "physics engines survey", "multiplayer networking games"],
    "graphics": ["ray tracing survey", "neural rendering survey", "shader programming"],
    "hardware": ["risc v survey", "fpga design survey", "microarchitecture security"],
    "human-computer-interaction": ["accessibility technology survey", "brain computer interface survey", "tangible interfaces"],
    "internet-of-things": ["iot protocols survey", "smart home security", "industrial iot survey"],
    "linux": ["linux networking stack", "ebpf survey", "linux scheduler"],
    "malware-analysis": ["ransomware analysis", "malware sandboxing survey", "command and control detection"],
    "math": ["linear algebra applications", "numerical methods survey", "information theory"],
    "mobile-development": ["flutter survey", "mobile ui design", "app performance optimization"],
    "natural-language-processing": ["machine translation survey", "text summarization survey", "speech recognition survey"],
    "networking": ["bgp security survey", "dns security survey", "software defined networking"],
    "papers": ["operating systems classic papers", "networking classic papers", "programming languages classic papers"],
    "pentesting": ["active directory attacks", "privilege escalation survey", "web shell detection"],
    "privacy": ["federated learning privacy", "anonymous communication survey", "data anonymization survey"],
    "programming": ["rust programming survey", "functional programming survey", "concurrent programming survey"],
    "quantum-computing": ["quantum error correction survey", "quantum cryptography survey", "variational quantum algorithms"],
    "reversing": ["decompilation survey", "binary instrumentation", "anti debugging techniques"],
    "robotics": ["slam survey", "robot manipulation survey", "autonomous vehicles survey"],
    "security": ["zero trust architecture survey", "ransomware defense survey", "security operations survey"],
    "site-reliability": ["observability survey", "chaos engineering survey", "incident management"],
    "software-engineering": ["code review survey", "technical debt survey", "microservices survey"],
    "systems": ["virtualization survey", "file systems survey", "memory hierarchy survey"],
    "virtual-reality": ["vr interaction survey", "metaverse survey", "haptics survey"],
    "web-development": ["frontend frameworks survey", "web performance survey", "progressive web apps"],
    "web-security": ["sql injection survey", "csrf protection", "browser security survey"],
}
for _cat, _topics in EXTRA_TOPICS.items():
    CATEGORIES.setdefault(_cat, []).extend(_topics)

BOOKS: list[tuple[str, str, str]] = [
    ("ai-ml", "understanding-machine-learning-shalev-shwartz-ben-david.pdf",
     "https://smlbook.org/book/sml-book-draftlatest.pdf"),
]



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
    papers = _arxiv_query(f'all:"{phrase}"', max_results)
    if len(papers) < 5:
        # Exact phrase is too narrow for some categories; loosen to
        # all words required, anywhere in the paper.
        loose = " AND ".join(f"all:{word}" for word in phrase.split())
        seen = {paper["id"] for paper in papers}
        for paper in _arxiv_query(loose, max_results, sort_by="relevance"):
            if paper["id"] not in seen:
                papers.append(paper)
    return papers


def _arxiv_query(search_query: str, max_results: int, sort_by: str = "submittedDate") -> list[dict]:
    query = urllib.parse.urlencode(
        {
            "search_query": search_query,
            "start": 0,
            "max_results": max_results,
            "sortBy": sort_by,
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



ARXIV_ID = re.compile(r"(\d{2})(\d{2})\.\d{4,5}")
SKIP_TOP = {"scripts", "src", "public", "node_modules"}


def paper_year(arxiv_id: str) -> str:
    match = ARXIV_ID.fullmatch(arxiv_id) or ARXIV_ID.search(arxiv_id)
    return f"20{match.group(1)}" if match else "misc"


def paper_dest(category: str, arxiv_id: str, filename: str,
               topic: str | None = None) -> Path:
    """Research papers live nested, folders inside folders forever:

    <category>/<topic>/papers/<year>/<file> for new papers, and
    <category>/papers/<year>/<file> when no topic is known (existing
    papers being reorganized). The top-level "papers" category nests
    by year directly, so it never becomes papers/papers.
    """
    if category == "papers":
        return ROOT / "papers" / paper_year(arxiv_id) / filename
    if topic:
        return ROOT / category / slugify(topic, 48) / "papers" / paper_year(arxiv_id) / filename
    return ROOT / category / "papers" / paper_year(arxiv_id) / filename


def book_dest(category: str, filename: str) -> Path:
    """Books live in their own folder inside every category."""
    return ROOT / category / "books" / filename


def reorganize(dry_run: bool = False) -> int:
    """Nest everything: papers into papers/<year>/, root books into books/.

    A paper is any PDF whose filename carries an arXiv id. Anything
    already in a nested folder stays untouched, so folders can nest
    as deep as needed.
    """
    moved = 0
    for top in sorted(ROOT.iterdir()):
        if not top.is_dir() or top.name in SKIP_TOP or top.name.startswith("."):
            continue
        for path in sorted(top.rglob("*.pdf")):
            match = ARXIV_ID.search(path.name)
            if not match:
                # A book sitting at the category root goes into books/;
                # books already in nested folders stay where they are.
                if path.parent != top:
                    continue
                dest = book_dest(top.name, path.name)
            else:
                dest = paper_dest(top.name, match.group(0), path.name)
            if path == dest or dest.exists():
                continue
            print(f"{'[dry-run] move' if dry_run else 'move'} "
                  f"{path.relative_to(ROOT)} -> {dest.relative_to(ROOT)}")
            if not dry_run:
                dest.parent.mkdir(parents=True, exist_ok=True)
                path.rename(dest)
            moved += 1
    if moved:
        print(f"reorganized {moved} file(s) into nested folders")
    return moved


def cleanup() -> None:
    """Remove placeholder markdown and the previous script name."""
    for name in ("DAILY-LOG.md", "INDEX.md"):
        path = ROOT / name
        if path.exists():
            path.unlink()
    for category in CATEGORIES:
        readme = ROOT / category / "README.md"
        if readme.exists():
            readme.unlink()
    old = ROOT / "scripts" / "add_daily_books.py"
    if old.exists() and old.resolve() != Path(__file__).resolve():
        old.unlink()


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
    if not args.dry_run:
        cleanup()
    reorganize(dry_run=args.dry_run)
    known_ids = existing_arxiv_ids()
    added: list[tuple[str, dict, Path]] = []

    print(f"{day.isoformat()} categories: {', '.join(categories)}")
    for category in categories:
        picked = 0
        for book_category, filename, url in BOOKS:
            if book_category != category or picked >= args.per_category:
                continue
            dest = book_dest(category, filename)
            if dest.exists():
                continue
            if args.dry_run:
                print(f"[dry-run] {category}: {filename}")
                picked += 1
                continue
            try:
                ok = download_pdf(url, dest)
            except Exception as exc:
                print(f"warning: download failed for {filename}: {exc}")
                ok = False
            if ok:
                print(f"added {category}/{filename}")
                added.append((category, {"title": filename, "id": filename, "abs_url": url}, dest))
                picked += 1
        phrases = CATEGORIES[category]
        start = (day.toordinal() * 2 + args.slot) % len(phrases)
        phrases = phrases[start:] + phrases[:start]
        for phrase in phrases:
            if picked >= args.per_category:
                break
            picked_before_topic = picked
            try:
                candidates = fetch_candidates(phrase)
            except Exception as exc:  # keep the batch going if one query fails
                print(f"warning: arXiv query failed for {category!r} ({phrase!r}): {exc}")
                continue
            time.sleep(3)  # be polite to the arXiv API
            for paper in candidates:
                if picked >= args.per_category or picked > picked_before_topic:
                    break
                if paper["id"] in known_ids:
                    continue
                filename = f"{slugify(paper['title'])}-{paper['id']}.pdf"
                dest = paper_dest(category, paper["id"], filename, topic=phrase)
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
                    print(f"added {dest.relative_to(ROOT)}")
                    known_ids.add(paper["id"])
                    added.append((category, paper, dest))
                    picked += 1
        if picked == 0:
            print(f"warning: nothing new found for {category}")

    print(f"done: {len(added)} file(s) added")
    return 0


if __name__ == "__main__":
    sys.exit(main())
