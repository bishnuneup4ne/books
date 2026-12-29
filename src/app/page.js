"use client";

import { useMemo, useState } from "react";
import { BASE, bookUrl, fmtSize, prettyCategory, useBooks } from "@/lib/books";

const PAGE = 60;

export default function Home() {
  const { books, status } = useBooks();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("title");
  const [shown, setShown] = useState(PAGE);

  const cats = useMemo(() => {
    const m = new Map();
    for (const b of books) {
      const e = m.get(b.category) || { name: b.category, count: 0, bytes: 0 };
      e.count += 1;
      e.bytes += b.bytes || 0;
      m.set(b.category, e);
    }
    return [...m.values()].sort((a, b) => b.count - a.count);
  }, [books]);

  const totalBytes = useMemo(
    () => books.reduce((s, b) => s + (b.bytes || 0), 0),
    [books]
  );

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = books.filter(
      (b) =>
        (cat === "all" || b.category === cat) &&
        (!needle ||
          b.title.toLowerCase().includes(needle) ||
          b.category.includes(needle) ||
          b.path.toLowerCase().includes(needle))
    );
    list = [...list].sort((a, b) => {
      if (sort === "size-desc") return (b.bytes || 0) - (a.bytes || 0);
      if (sort === "size-asc") return (a.bytes || 0) - (b.bytes || 0);
      if (sort === "category")
        return a.category.localeCompare(b.category) || a.title.localeCompare(b.title);
      return a.title.localeCompare(b.title);
    });
    return list;
  }, [books, q, cat, sort]);

  const maxCount = cats.length ? cats[0].count : 1;

  return (
    <div>
      <section className="hero">
        <h1>
          Every sector of tech.
          <br />
          <span className="grad">One library.</span>
        </h1>
        <p>
          Books and papers on security, systems, AI, programming, networking,
          and everything in between — free to read and download.
        </p>
        <div className="stats">
          <div className="stat"><b>{status === "ok" ? books.length : "…"}</b><span>Books</span></div>
          <div className="stat"><b>{status === "ok" ? cats.length : "…"}</b><span>Categories</span></div>
          <div className="stat"><b>{status === "ok" ? fmtSize(totalBytes) : "…"}</b><span>Total size</span></div>
        </div>
        <div className="searchbar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            placeholder="Search books, topics, categories…"
            value={q}
            onChange={(e) => { setQ(e.target.value); setShown(PAGE); }}
          />
        </div>
      </section>

      {status === "loading" && <p className="empty">Loading the library…</p>}
      {status === "error" && <p className="empty">Could not load the library. Please refresh.</p>}

      {status === "ok" && (
        <>
          <div className="toolbar" id="categories"><h2>Categories</h2></div>
          <div className="cat-grid">
            {cats.map((c) => (
              <a key={c.name} className="cat-card" href={`${BASE}/files?dir=${encodeURIComponent(c.name)}`}>
                <h3>{prettyCategory(c.name)}</h3>
                <p>{c.count} book{c.count === 1 ? "" : "s"} · {fmtSize(c.bytes)}</p>
                <div className="bar"><i style={{ width: `${Math.max(6, (c.count / maxCount) * 100)}%` }} /></div>
              </a>
            ))}
          </div>

          <div className="toolbar">
            <h2>{cat === "all" ? "All books" : prettyCategory(cat)}{q ? ` matching “${q}”` : ""} ({results.length})</h2>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort books">
              <option value="title">Sort: Title</option>
              <option value="category">Sort: Category</option>
              <option value="size-desc">Sort: Largest first</option>
              <option value="size-asc">Sort: Smallest first</option>
            </select>
          </div>

          <div className="chips">
            <button className={`chip${cat === "all" ? " active" : ""}`} onClick={() => { setCat("all"); setShown(PAGE); }}>
              All ({books.length})
            </button>
            {cats.map((c) => (
              <button key={c.name} className={`chip${cat === c.name ? " active" : ""}`} onClick={() => { setCat(c.name); setShown(PAGE); }}>
                {prettyCategory(c.name)} ({c.count})
              </button>
            ))}
          </div>

          {results.length === 0 ? (
            <p className="empty">No books match. Try a different search.</p>
          ) : (
            <>
              <div className="grid">
                {results.slice(0, shown).map((b) => (
                  <article className="card" key={b.path}>
                    <span className="tag">{prettyCategory(b.category)}</span>
                    <h3>{b.title}</h3>
                    <div className="meta">PDF · {b.size || fmtSize(b.bytes)}{b.subcategory ? ` · ${b.subcategory}` : ""}</div>
                    <div className="actions">
                      <a className="btn primary" href={bookUrl(b)} target="_blank" rel="noopener">Read</a>
                      <a className="btn" href={bookUrl(b)} download>Download</a>
                    </div>
                  </article>
                ))}
              </div>
              {shown < results.length && (
                <button className="btn loadmore" onClick={() => setShown(shown + PAGE)}>
                  Show more ({results.length - shown} left)
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
