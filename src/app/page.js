"use client";

import { useEffect, useMemo, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function Home() {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    fetch(`${BASE}/books.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad"))))
      .then((data) => { setBooks(data); setStatus("ok"); })
      .catch(() => setStatus("error"));
  }, []);

  const cats = useMemo(
    () =>
      books
        .map((b) => b.category)
        .filter((v, i, a) => a.indexOf(v) === i)
        .sort(),
    [books]
  );

  const counts = useMemo(() => {
    const m = {};
    books.forEach((b) => { m[b.category] = (m[b.category] || 0) + 1; });
    return m;
  }, [books]);

  if (status === "loading") {
    return <p>loading…</p>;
  }
  if (status === "error") {
    return <p>failed to load</p>;
  }

  return (
    <div>
      <h1>Index of /</h1>
      <hr />
      <h2>Available Categories</h2>
      <table>
        <tr>
          <th align="left">Directory</th>
          <th align="right">Items</th>
        </tr>
        {cats.map((c) => (
          <tr key={c}>
            <td>
              <a href={`${BASE}/files?dir=${encodeURIComponent(c)}`}>
                📁 {c}/
              </a>
            </td>
            <td align="right">{counts[c] || 0}</td>
          </tr>
        ))}
        <tr>
          <td><b>Total</b></td>
          <td align="right"><b>{books.length}</b></td>
        </tr>
      </table>
      <hr />
      <p>Directory Index</p>
    </div>
  );
}
