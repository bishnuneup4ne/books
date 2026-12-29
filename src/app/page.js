"use client";

import { useEffect, useMemo, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const CDN = "https://cdn.jsdelivr.net/gh/bishnuneup4ne/books@main";
// Direct PDF link so the browser's own PDF viewer opens it.
// jsDelivr serves application/pdf inline but caps files at 20 MB;
// bigger files are copied into the site itself at deploy time.
const pdfUrl = (b) =>
  (b.bytes || 0) > 20 * 1024 * 1024
    ? `${BASE}/${b.path.split("/").map(encodeURIComponent).join("/")}`
    : `${CDN}/${b.path.split("/").map(encodeURIComponent).join("/")}`;

export default function Home() {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch(`${BASE}/books.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad"))))
      .then((data) => { setBooks(data); setStatus("ok"); })
      .catch(() => setStatus("error"));
  }, []);

  const cats = useMemo(() => {
    const m = {};
    books.forEach((b) => {
      if (!m[b.category]) m[b.category] = { count: 0, bytes: 0 };
      m[b.category].count += 1;
      m[b.category].bytes += b.bytes || 0;
    });
    return Object.keys(m).sort().map((name) => ({ name, ...m[name] }));
  }, [books]);

  const totalBytes = books.reduce((sum, b) => sum + (b.bytes || 0), 0);
  const paperCount = books.filter((b) => b.path.includes("/papers/")).length;
  const bookCount = books.length - paperCount;
  const fmt = (bytes) =>
    bytes >= 1024 ** 3
      ? `${(bytes / 1024 ** 3).toFixed(2)} GB`
      : `${(bytes / 1024 ** 2).toFixed(1)} MB`;

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    return books.filter(
      (b) => b.title.toLowerCase().includes(needle) || b.path.toLowerCase().includes(needle)
    );
  }, [books, q]);

  if (status === "loading") return <p>loading…</p>;
  if (status === "error") return <p>failed to load, please refresh</p>;

  return (
    <div>
      <h1>Books</h1>
      <p>
        {books.length} total · 📖 {bookCount} books · 📄 {paperCount} papers ·{" "}
        {cats.length} categories · {fmt(totalBytes)} total size
      </p>
      <p>Pick a category, or search everything.</p>
      <p>
        <input
          type="search"
          placeholder="search all books…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          size="40"
        />
      </p>
      <hr />
      {q.trim() ? (
        <div>
          <h2>{results.length} result{results.length === 1 ? "" : "s"} for “{q.trim()}”</h2>
          {results.length === 0 ? (
            <p>nothing found</p>
          ) : (
            <table>
              <tbody>
                {results.map((b) => (
                  <tr key={b.path}>
                    <td>
                      <a href={pdfUrl(b)} target="_blank" rel="noopener">
                        {b.title}
                      </a>
                    </td>
                    <td>{b.category}</td>
                    <td align="right">{b.size}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div>
          <h2>Categories</h2>
          <table>
            <tbody>
              {cats.map((c) => (
                <tr key={c.name}>
                  <td>
                    <a href={`${BASE}/files?dir=${encodeURIComponent(c.name)}`}>📁 {c.name}/</a>
                  </td>
                  <td align="right">{c.count}</td>
                  <td align="right">{fmt(c.bytes)}</td>
                </tr>
              ))}
              <tr>
                <td><b>Total</b></td>
                <td align="right"><b>{books.length}</b></td>
                <td align="right"><b>{fmt(totalBytes)}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
