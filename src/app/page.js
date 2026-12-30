"use client";

import { useEffect, useMemo, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
// Every book link is direct on this domain, e.g.
// https://books.bishnuneupane13.com.np/ai-security/dive-into-deep-learning.pdf
const pdfUrl = (b) =>
  `https://books.bishnuneupane13.com.np/${b.path.split("/").map(encodeURIComponent).join("/")}`;

// Premium inline SVG icons, SF Symbols style (no emoji, no CSS)
const icon = (paths, color) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: "-4px" }}>{paths}</svg>
);
const FolderIcon = () => icon(<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" fill="#5ac8fa" fillOpacity="0.25" />, "#0a84ff");
const BookIcon = () => icon(<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" fill="#ff9f0a" fillOpacity="0.18" />, "#ff9f0a");
const FileIcon = () => icon(<><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" fill="#ff453a" fillOpacity="0.12" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></>, "#ff453a");
const DownloadIcon = () => icon(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></>, "#30d158");
const LibraryIcon = () => icon(<><path d="m16 6 4 14" /><path d="M12 6v14" /><path d="M8 8v12" /><path d="M4 4v16" /></>, "#bf5af2");




const DESCRIPTIONS = {
  "ai-ml": "Artificial intelligence and machine learning",
  "ai-security": "AI security, adversarial ML and LLM attacks",
  "api-security": "API security and testing",
  "augmented-reality": "Augmented reality",
  "big-data": "Big data systems and analytics",
  "blue-team": "Defensive security and detection",
  "computer-science": "Computer science fundamentals",
  "computer-vision": "Computer vision",
  cryptography: "Cryptography and encryption",
  "data-science": "Data science and statistics",
  databases: "Databases and storage engines",
  devsecops: "DevSecOps and secure pipelines",
  "digital-forensics": "Digital forensics and incident response",
  "distributed-systems": "Distributed systems",
  "edge-computing": "Edge computing",
  "embedded-systems": "Embedded systems",
  firmware: "Firmware and hardware security",
  "game-development": "Game development",
  graphics: "Computer graphics",
  hardware: "Computer hardware and architecture",
  "human-computer-interaction": "Human-computer interaction",
  "internet-of-things": "Internet of things",
  linux: "Linux operating systems and internals",
  "malware-analysis": "Malware analysis",
  math: "Mathematics",
  "mobile-development": "Mobile development",
  "natural-language-processing": "Natural language processing",
  networking: "Computer networking",
  papers: "Research papers",
  pentesting: "Penetration testing",
  privacy: "Privacy and anonymity",
  programming: "Programming languages",
  reversing: "Reverse engineering",
  security: "General security",
  "software-engineering": "Software engineering",
  systems: "Systems programming and operating systems",
  "virtual-reality": "Virtual reality",
  "web-development": "Web development",
  "web-security": "Web application security",
};

const fmt = (bytes) =>
  bytes >= 1024 ** 3
    ? `${(bytes / 1024 ** 3).toFixed(2)} GB`
    : bytes >= 1024 ** 2
      ? `${(bytes / 1024 ** 2).toFixed(1)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;

export default function Home() {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("name");
  const [debouncedQ, setDebouncedQ] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 120);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    fetch(`${BASE}/books.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad"))))
      .then((data) => { setBooks(data); setStatus("ok"); })
      .catch(() => setStatus("error"));
  }, []);

  const cats = useMemo(() => {
    const m = {};
    books.forEach((b) => {
      if (!m[b.category]) m[b.category] = { count: 0, bytes: 0, books: 0, papers: 0 };
      m[b.category].count += 1;
      m[b.category].bytes += b.bytes || 0;
      if (b.path.includes("/papers/")) m[b.category].papers += 1;
      else m[b.category].books += 1;
    });
    let list = Object.keys(m).map((name) => ({ name, ...m[name] }));
    if (q.trim()) list = list.filter((c) => c.name.includes(q.trim().toLowerCase()));
    if (sort === "size") list.sort((a, b) => b.bytes - a.bytes);
    else if (sort === "files") list.sort((a, b) => b.count - a.count);
    else list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [books, q, sort]);

  const totalBytes = books.reduce((sum, b) => sum + (b.bytes || 0), 0);
  const paperCount = books.filter((b) => b.path.includes("/papers/")).length;
  const bookCount = books.length - paperCount;

  const results = useMemo(() => {
    const needle = debouncedQ.trim().toLowerCase();
    if (!needle) return [];
    let list = books.filter(
      (b) => b.title.toLowerCase().includes(needle) || b.path.toLowerCase().includes(needle)
    );
    if (type === "books") list = list.filter((b) => !b.path.includes("/papers/"));
    if (type === "papers") list = list.filter((b) => b.path.includes("/papers/"));
    if (sort === "size") list = [...list].sort((a, b) => (b.bytes || 0) - (a.bytes || 0));
    else list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [books, debouncedQ, type, sort]);

  if (status === "loading") {
    return (
      <div>
        <h1><LibraryIcon /> Books Directory</h1>
        <p>Home / Books</p>
        <p>Loading library…</p>
        <hr />
        <table border="1" cellPadding="8" width="100%">
          <thead>
            <tr>
              <th align="left">Name</th>
              <th align="left">Description</th>
              <th align="left">Type</th>
              <th align="right">Files</th>
              <th align="right">Size</th>
              <th align="left">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr><td colSpan="6">Fetching categories…</td></tr>
          </tbody>
        </table>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div>
        <h1><LibraryIcon /> Books Directory</h1>
        <p>Could not load the library.</p>
        <p><button type="button" onClick={() => window.location.reload()}>Retry</button></p>
      </div>
    );
  }

  const searching = debouncedQ.trim().length > 0;

  return (
    <div>
      <h1><LibraryIcon /> Books Directory</h1>
      <p>Home / Books</p>
      <p>
        {books.length} total · <BookIcon /> {bookCount} books · <FileIcon /> {paperCount} papers ·{" "}
        {cats.length} categories · {fmt(totalBytes)} total size
      </p>
      <p>
        <input
          type="search"
          placeholder="Search files and folders..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          size="40"
        />{" "}
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All Types</option>
          <option value="books">Books</option>
          <option value="papers">Papers</option>
        </select>{" "}
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Sort: Name</option>
          <option value="size">Sort: Size</option>
          <option value="files">Sort: File Count</option>
        </select>
      </p>
      <hr />
      {searching ? (
        <div>
          <h2>{results.length} result{results.length === 1 ? "" : "s"} for “{debouncedQ.trim()}”{results.length > 200 ? " (showing first 200)" : ""}</h2>
          {results.length === 0 ? (
            <p>nothing found</p>
          ) : (
            <table border="1" cellPadding="8" width="100%">
              <thead>
                <tr>
                  <th align="left">Name</th>
                  <th align="left">Description</th>
                  <th align="left">Type</th>
                  <th align="right">Size</th>
                  <th align="left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {results.slice(0, 200).map((b) => (
                  <tr key={b.path}>
                    <td>
                      {b.path.includes("/papers/") ? <FileIcon /> : <BookIcon />}{" "}
                      <a href={pdfUrl(b)} target="_blank" rel="noopener">{b.title}</a>
                    </td>
                    <td>{b.category}{b.subcategory ? ` / ${b.subcategory}` : ""}</td>
                    <td>PDF</td>
                    <td align="right">{b.size}</td>
                    <td>
                      <a href={pdfUrl(b)} target="_blank" rel="noopener">Open</a>{" "}
                      <a href={pdfUrl(b)} download><DownloadIcon /> download</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div>
          <table border="1" cellPadding="8" width="100%">
            <thead>
              <tr>
                <th align="left">Name</th>
                <th align="left">Description</th>
                <th align="left">Type</th>
                <th align="right">Files</th>
                <th align="right">Size</th>
                <th align="left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c.name}>
                  <td>
                    <a href={`${BASE}/files?dir=${encodeURIComponent(c.name)}`}><FolderIcon /> {c.name}/</a>
                  </td>
                  <td>{DESCRIPTIONS[c.name] || ""}</td>
                  <td>Folder</td>
                  <td align="right">{c.count}</td>
                  <td align="right">{fmt(c.bytes)}</td>
                  <td>
                    <a href={`${BASE}/files?dir=${encodeURIComponent(c.name)}`}>Open</a>
                  </td>
                </tr>
              ))}
              <tr>
                <td><b>Total</b></td>
                <td></td>
                <td></td>
                <td align="right"><b>{books.length}</b></td>
                <td align="right"><b>{fmt(totalBytes)}</b></td>
                <td></td>
              </tr>
            </tbody>
          </table>
          <hr />
          <h3>Directory Information</h3>
          <ul>
            <li>Total folders: {cats.length}</li>
            <li>Total files: {books.length} (<BookIcon /> {bookCount} books · <FileIcon /> {paperCount} papers)</li>
            <li>Available formats: PDF</li>
            <li>Total size: {fmt(totalBytes)}</li>
            <li>New books and papers are added twice a day, quality-checked before publishing.</li>
          </ul>
        </div>
      )}
    </div>
  );
}
