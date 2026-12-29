"use client";

import { useEffect, useMemo, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const RAW = "https://cdn.jsdelivr.net/gh/bishnuneup4ne/books@main";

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
    books.forEach((b) => { m[b.category] = (m[b.category] || 0) + 1; });
    return Object.keys(m).sort().map((name) => ({ name, count: m[name] }));
  }, [books]);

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
      <p>{books.length} tech books and papers. Pick a category, or search everything.</p>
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
                      <a href={`${RAW}/${b.path.split("/").map(encodeURIComponent).join("/")}`} target="_blank" rel="noopener">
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
                    <a href={`${BASE}/files?dir=${encodeURIComponent(c.name)}`}>{c.name}/</a>
                  </td>
                  <td align="right">{c.count}</td>
                </tr>
              ))}
              <tr>
                <td><b>Total</b></td>
                <td align="right"><b>{books.length}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {!q.trim() && (
        <div>
          <hr />
          <h2>All books</h2>
          <table>
            <tbody>
              {books.slice(0, 100).map((b) => (
                <tr key={b.path}>
                  <td>
                    <a href={`${RAW}/${b.path.split("/").map(encodeURIComponent).join("/")}`} target="_blank" rel="noopener">
                      {b.title}
                    </a>
                  </td>
                  <td>{b.category}</td>
                  <td align="right">{b.size}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {books.length > 100 && <p>showing 100 of {books.length} — search or pick a category for the rest</p>}
        </div>
      )}
      <hr />
      <p>
        <a href={`${BASE}/upload`}>upload a book</a>
      </p>
    </div>
  );
}
