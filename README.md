# books

A simple, open library of books for hackers. Built with Next.js (static export) and hosted on GitHub Pages.

- Browse and search: open the site.
- 255+ books across security, crypto, systems, programming, and more.
- Contribute via pull request: see [CONTRIBUTING.md](CONTRIBUTING.md).
- Upload a book through the site: `/upload` (requires a GitHub OAuth app client id).
- Review and merge uploads: `/admin`.

## Run locally

```sh
npm install
npm run dev
```

Then open http://localhost:3000

## Regenerate the index

```sh
python3 scripts/generate_books.py
```

## Build (static export)

```sh
npm run build
```

Output goes to `out/`.

## Enable upload login

Create a GitHub OAuth App (device flow enabled) and set:

```
NEXT_PUBLIC_GITHUB_CLIENT_ID=your_client_id
```

In local `.env.local` and as a repo secret for the Pages workflow.
