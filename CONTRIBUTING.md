# Contributing

This is a simple, open library of books for hackers. Anyone can add a book.

## Add a book

1. Fork the repository.
2. Put the PDF in the right category folder. Use an existing folder when possible:
   `ai-security`, `blue-team`, `computer-science`, `cryptography`, `devsecops`,
   `hardware`, `linux`, `malware-analysis`, `math`, `networking`, `papers`,
   `pentesting`, `programming`, `reversing`, `security`, `systems`, `web-security`.
   You may create a subfolder for a topic (for example `programming/c`).
3. Name the file with lowercase letters, numbers, and hyphens. Example:
   `clean-code-robert-martin.pdf`.
4. Regenerate the index:
   ```sh
   python3 scripts/generate_books.py
   ```
5. Commit both the PDF and the updated `books.json`.
6. Open a pull request.

## Rules

- Only add material you have the right to share.
- Keep files under 100 MB when possible.
- One book per pull request is easier to review.
- Do not edit `books.json` by hand.

## Local preview

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000
