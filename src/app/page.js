"use client";

import { useEffect, useMemo, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
// Every book link is direct on this domain, e.g.
// https://books.bishnuneupane13.com.np/ai-security/dive-into-deep-learning.pdf
const pdfUrl = (b) => b.sourceUrl || "#"; // metadata only: legitimate external source, never a hosted file





const DESCRIPTIONS = {
  "ai-agents": "AI agents and multi-agent systems",
  "data-engineering": "Data engineering and pipelines",
  devops: "DevOps and continuous delivery",
  mlops: "Machine learning operations",
  "information-retrieval": "Information retrieval and search",
  "signal-processing": "Signal processing",
  "control-systems": "Control systems",
  electronics: "Electronics and circuit design",
  telecommunications: "Telecommunications and 5G",
  "health-informatics": "Health informatics",
  fintech: "Fintech and digital payments",
  "smart-cities": "Smart cities and urban computing",
  "space-technology": "Space technology and satellites",
  automotive: "Automotive and autonomous vehicles",
  "digital-twin": "Digital twins",
  accessibility: "Accessibility and assistive technology",
  bioinformatics: "Bioinformatics and computational biology",
  blockchain: "Blockchain and distributed ledgers",
  "cloud-computing": "Cloud computing platforms",
  "cloud-security": "Cloud security",
  compilers: "Compilers and programming languages",
  "quantum-computing": "Quantum computing",
  robotics: "Robotics and autonomous systems",
  "site-reliability": "Site reliability engineering",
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
    fetch(`${BASE}/catalogue.json`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad"))))
      .then((data) => { setBooks(data); setStatus("ok"); })
      .catch(() => setStatus("error"));
  }, []);

  const cats = useMemo(() => {
    const m = {};
    books.forEach((b) => {
      if (b.category.toLowerCase().endsWith(".pdf")) return; // loose root file, never a folder
      if (!m[b.category]) m[b.category] = { count: 0, bytes: 0, books: 0, papers: 0 };
      m[b.category].count += 1;
      m[b.category].bytes += b.bytes || 0;
      if (b.type === "paper") m[b.category].papers += 1;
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
  const paperCount = books.filter((b) => b.type === "paper").length;
  const bookCount = books.length - paperCount;

  const results = useMemo(() => {
    const needle = debouncedQ.trim().toLowerCase();
    if (!needle) return [];
    let list = books.filter(
      (b) => b.title.toLowerCase().includes(needle) || b.path.toLowerCase().includes(needle)
    );
    if (type === "books") list = list.filter((b) => !b.type === "paper");
    if (type === "papers") list = list.filter((b) => b.type === "paper");
    if (sort === "size") list = [...list].sort((a, b) => (b.bytes || 0) - (a.bytes || 0));
    else list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [books, debouncedQ, type, sort]);

  if (status === "loading") {
    return (
      <div>
        <h1>📚 Books Directory</h1>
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
        <h1>📚 Books Directory</h1>
        <p>Could not load the library.</p>
        <p><button type="button" onClick={() => window.location.reload()}>Retry</button></p>
      </div>
    );
  }

  const searching = debouncedQ.trim().length > 0;

  return (
    <div>
      <h1>📚 Books Directory</h1>
      <p>Home / Books</p>
      <p>
        {books.length} total · 📖 {bookCount} books · 📄 {paperCount} papers ·{" "}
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
                      {b.type === "paper" ? "📄" : "📖"}{" "}
                      <a href={pdfUrl(b)} target="_blank" rel="noopener">{b.title}</a>
                    </td>
                    <td>{b.category}{b.subcategory ? ` / ${b.subcategory}` : ""}</td>
                    <td>PDF</td>
                    <td align="right">{b.size}</td>
                    <td>
                      <a href={pdfUrl(b)} target="_blank" rel="noopener">Open</a>{" "}
                      {b.sourceUrl ? <a href={b.sourceUrl} target="_blank" rel="noopener">source</a> : null}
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
                    <a href={`${BASE}/files?dir=${encodeURIComponent(c.name)}`}>📁 {c.name}/</a>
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
            <li>Total files: {books.length} (📖 {bookCount} books · 📄 {paperCount} papers)</li>
            <li>Metadata catalogue only — no book files hosted here.</li>
            <li>Total size: {fmt(totalBytes)}</li>
            <li>Public catalogue shows metadata and legitimate external sources only.</li>
          </ul>
          <PersonalLibrary />
        </div>
      )}
    </div>
  );
}

function PersonalLibrary() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: "", author: "", description: "", category: "", year: "", isbn: "", cover: "", sourceUrl: "", fileLocation: "", status: "unread", notes: "" });
  useEffect(() => { try { setItems(JSON.parse(localStorage.getItem("personal-library") || "[]")); } catch {} }, []);
  const save = (next) => { setItems(next); localStorage.setItem("personal-library", JSON.stringify(next)); };
  const add = () => { if (!form.title.trim()) return; save([...items, { ...form, id: Date.now() }]); setForm({ title: "", author: "", description: "", category: "", year: "", isbn: "", cover: "", sourceUrl: "", fileLocation: "", status: "unread", notes: "" }); };
  const field = (k, label) => (<label>{label}<br /><input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>);
  return (
    <div>
      <hr /><h3>My Personal Library (private, this device only)</h3>
      <p>Stored only in this browser. Private files stay on your computer — never uploaded or exposed.</p>
      {field("title", "Title")} {field("author", "Author")} {field("category", "Category")} {field("year", "Publication year")}<br />
      {field("isbn", "ISBN")} {field("cover", "Cover image URL")} {field("sourceUrl", "Source URL")} {field("fileLocation", "Personal file location (private)")}<br />
      {field("description", "Description")} {field("notes", "Notes / bookmarks")}
      <label>Reading status<br /><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="unread">Unread</option><option value="reading">Currently reading</option><option value="read">Read</option></select></label>{" "}
      <button onClick={add}>Add Book</button>
      <ul>{items.map((b) => (<li key={b.id}><b>{b.title}</b>{b.author ? ` — ${b.author}` : ""} [{b.status}] {b.category} {b.notes}
        {" "}<button onClick={() => save(items.map((x) => x.id === b.id ? { ...x, status: x.status === "read" ? "unread" : x.status === "unread" ? "reading" : "read" } : x))}>status</button>
        {" "}<button onClick={() => save(items.filter((x) => x.id !== b.id))}>delete</button></li>))}</ul>
    </div>
  );
}
