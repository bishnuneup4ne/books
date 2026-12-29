#!/usr/bin/env python3
"""Post one tidy summary of the latest books commit to Discord.

Reads the webhook from the DISCORD_WEBHOOK_URL environment variable
(a GitHub Actions secret). Sends nothing when the secret is missing
or when no books were added.
"""
import json
import os
import subprocess
import sys
import urllib.request
from collections import Counter

SITE = "https://books.bishnuneupane13.com.np"
REPO = "https://github.com/bishnuneup4ne/books"


def changed_pdfs() -> list[str]:
    out = subprocess.run(
        ["git", "diff-tree", "--no-commit-id", "--name-status", "-r", "HEAD"],
        capture_output=True, text=True, check=False,
    ).stdout
    paths = []
    for line in out.splitlines():
        parts = line.split("\t")
        if len(parts) >= 2 and parts[0].startswith("A") and parts[-1].endswith(".pdf"):
            paths.append(parts[-1])
    return paths


def main() -> int:
    webhook = os.environ.get("DISCORD_WEBHOOK_URL", "").strip()
    if not webhook:
        print("DISCORD_WEBHOOK_URL not set, skipping Discord post")
        return 0
    added = changed_pdfs()
    if not added:
        print("no new books in this commit, skipping Discord post")
        return 0
    sha = subprocess.run(["git", "rev-parse", "HEAD"],
                         capture_output=True, text=True).stdout.strip()
    by_category = Counter(path.split("/")[0] for path in added)
    import re
    papers = sum(1 for path in added if re.search(r"\d{4}\.\d{4,5}", path))
    books = len(added) - papers
    lines = [f"📚 **{len(added)} new books & papers added**",
             f"📖 {books} books · 📄 {papers} papers", ""]
    for category, count in by_category.most_common():
        lines.append(f"📁 **{category}** — {count} new")
    lines += ["", f"🌐 Browse the library: {SITE}",
              f"🧾 This batch: {REPO}/commit/{sha}"]
    payload = json.dumps({"content": "\n".join(lines)}).encode()
    request = urllib.request.Request(
        webhook, data=payload,
        headers={"Content-Type": "application/json",
                 "User-Agent": "DiscordBot (books, 1.0)"})
    with urllib.request.urlopen(request, timeout=30) as response:
        print(f"Discord post sent: {response.status}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
