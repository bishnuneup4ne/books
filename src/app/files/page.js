"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BASE, bookUrl, fmtSize, prettyCategory, useBooks } from "@/lib/books";

function FilesInner() {
  const params = useSearchParams();
  const dir = params.get("dir") || "";
  const { books, status } = useBooks();
  const [q, setQ] = useState("");

  const inDir = useMemo(
    () => books.filter((b) => !dir || b.path.startsWith(dir + "/")),
    [books, dir]
  );
  const subdirs = useMemo(() => {
    const m = new Map();
    for (const b of inDir) {
      const rest = dir ? b.path.slice(dir.length + 1) : b.path;
      const parts = rest.split("/");
      if (parts.length > 1) {
        const name = parts[0];
        const e = m.get(name) || { name, count: 0, bytes: 0 };
        e.count += 1;
        e.bytes += b.bytes || 0;
        m.set(name, e);
      }
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [inDir, dir]);

  const needle = q.trim().toLowerCase();
  const results = inDir
    .filter((b) => !needle || b.title.toLowerCase().includes(needle) || b.path.toLowerCase().includes(needle))
    .sort((a, b) => a.title.localeCompare(b.title));
  const totalBytes = inDir.reduce((s, b) => s + (b.bytes || 0), 0);
  const crumbs = dir ? dir.split("/") : [];

  return (
    <div>
      <p className="crumbs">
        <a href={`${BASE}/`}>Home</a>
        {crumbs.map((c, i) => (
          <span key={i}>
            {" / "}
            <a href={`${BASE}/files?dir=${encodeURIComponent(crumbs.slice(0, i + 1).join("/"))}`}>
              {prettyCategory(c)}
            </a>
          </span>
        ))}
      </p>
      <h1 className="page-title">{dir ? prettyCategory(crumbs[crumbs.length - 1]) : "Browse files"}</h1>
      <p className="sub">
        {status === "ok"
          ? `${inDir.length} book${inDir.length === 1 ? "" : "s"} · ${fmtSize(totalBytes)}`
          : "Loading…"}
      </p>

      <div className="searchbar" style={{ margin: "0 0 26px" }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input type="search" placeholder="Search in this category…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {status === "error" && <p className="empty">Could not load the library. Please refresh.</p>}
      {status === "ok" && inDir.length === 0 && (
        <p className="empty">Nothing here yet. <a href={`${BASE}/`}>Back to all books</a></p>
      )}

      {subdirs.length > 0 && !needle && (
        <>
          <div className="toolbar"><h2>Folders</h2></div>
          <div className="cat-grid" style={{ marginBottom: 10 }}>
            {subdirs.map((d) => (
              <a key={d.name} className="cat-card" href={`${BASE}/files?dir=${encodeURIComponent(dir ? dir + "/" + d.name : d.name)}`}>
                <h3>{prettyCategory(d.name)}</h3>
                <p>{d.count} book{d.count === 1 ? "" : "s"} · {fmtSize(d.bytes)}</p>
              </a>
            ))}
          </div>
        </>
      )}

      {status === "ok" && results.length > 0 && (
        <>
          <div className="toolbar"><h2>Books ({results.length})</h2></div>
          <div className="grid">
            {results.map((b) => (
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
        </>
      )}
      {status === "ok" && inDir.length > 0 && results.length === 0 && (
        <p className="empty">No books match “{q}”.</p>
      )}
    </div>
  );
}

export default function Files() {
  return (
    <Suspense fallback={<p className="empty">Loading…</p>}>
      <FilesInner />
    </Suspense>
  );
}
