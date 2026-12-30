"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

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




function buildTree(books) {
  const root = { name: "", type: "dir", path: "", children: [], fileCount: 0, totalBytes: 0 };
  const dirs = new Map([["", root]]);
  for (const b of books) {
    const parts = b.path.split("/");
    let cur = root;
    let curPath = "";
    for (let i = 0; i < parts.length - 1; i++) {
      curPath = curPath ? curPath + "/" + parts[i] : parts[i];
      if (!dirs.has(curPath)) {
        const d = { name: parts[i], type: "dir", path: curPath, children: [], fileCount: 0, totalBytes: 0 };
        dirs.set(curPath, d);
        cur.children.push(d);
      }
      cur = dirs.get(curPath);
    }
    cur.children.push({
      name: b.title,
      type: "file",
      path: b.path,
      bytes: b.bytes || 0,
      size: b.size,
      isPaper: b.path.includes("/papers/"),
      url: pdfUrl(b),
    });
  }
  const computeTotals = (node) => {
    let fileCount = 0;
    let totalBytes = 0;
    for (const c of node.children) {
      if (c.type === "dir") {
        const t = computeTotals(c);
        c.fileCount = t.fileCount;
        c.totalBytes = t.totalBytes;
        fileCount += t.fileCount;
        totalBytes += t.totalBytes;
      } else {
        fileCount += 1;
        totalBytes += c.bytes || 0;
      }
    }
    node.fileCount = fileCount;
    node.totalBytes = totalBytes;
    return { fileCount, totalBytes };
  };
  computeTotals(root);
  return root;
}

function findNode(tree, dir) {
  if (!dir) return tree;
  const parts = dir.split("/").filter(Boolean);
  let cur = tree;
  for (const p of parts) {
    const next = cur.children.find((c) => c.type === "dir" && c.name === p);
    if (!next) return null;
    cur = next;
  }
  return cur;
}

function parentPath(dir) {
  if (!dir) return "";
  const parts = dir.split("/").filter(Boolean);
  parts.pop();
  return parts.join("/");
}

function fmtSize(bytes) {
  if (!bytes) return "-";
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) { v /= 1024; u++; }
  return `${v.toFixed(u === 0 ? 0 : 1)} ${units[u]}`;
}

function readParam(name) {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(name) || "";
}

export default function Files() {
  const router = useRouter();
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");
  const [dir, setDirState] = useState(() => readParam("dir"));
  const [q, setQState] = useState(() => readParam("q"));
  const [type, setType] = useState("");
  const [sort, setSort] = useState("name");

  useEffect(() => {
    fetch(`${BASE}/books.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad"))))
      .then((data) => { setBooks(data); setStatus("ok"); })
      .catch(() => setStatus("error"));
  }, []);

  useEffect(() => {
    const onPop = () => {
      setDirState(readParam("dir"));
      setQState(readParam("q"));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const tree = useMemo(() => buildTree(books), [books]);
  const node = useMemo(() => findNode(tree, dir), [tree, dir]);
  const parent = parentPath(dir);

  const setQuery = (nextQ) => {
    setQState(nextQ);
    const url = new URL(window.location.href);
    if (nextQ) url.searchParams.set("q", nextQ); else url.searchParams.delete("q");
    router.replace(url.toString(), { scroll: false });
  };

  const setDir = (nextDir) => {
    setDirState(nextDir);
    setQState("");
    const url = new URL(window.location.href);
    if (nextDir) url.searchParams.set("dir", nextDir); else url.searchParams.delete("dir");
    url.searchParams.delete("q");
    router.replace(url.toString(), { scroll: false });
  };

  if (status === "loading") {
    return (
      <div>
        <h1><LibraryIcon /> {dir || "Books"}</h1>
        <p>Home / Books{dir ? ` / ${dir.split("/").join(" / ")}` : ""}</p>
        <p>Loading directory…</p>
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
            <tr><td colSpan="6">Fetching files…</td></tr>
          </tbody>
        </table>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div>
        <p>Could not load this directory.</p>
        <a href={`${BASE}/files`} onClick={(e) => { e.preventDefault(); router.replace(`${BASE}/files`); }}>
          Retry
        </a>
      </div>
    );
  }
  if (!node) {
    return (
      <div>
        <p>This folder does not exist.</p>
        <a href={`${BASE}/files`} onClick={(e) => { e.preventDefault(); setDir(""); }}>
          home
        </a>
      </div>
    );
  }

  let rows = node.children;
  if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
  if (type === "folders") rows = rows.filter((r) => r.type === "dir");
  if (type === "books") rows = rows.filter((r) => r.type === "file" && !r.isPaper);
  if (type === "papers") rows = rows.filter((r) => r.type === "file" && r.isPaper);
  rows = [...rows].sort((a, b) => {
    if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
    if (sort === "size") {
      const av = a.type === "dir" ? a.totalBytes : a.bytes;
      const bv = b.type === "dir" ? b.totalBytes : b.bytes;
      return bv - av;
    }
    if (sort === "files") {
      const av = a.type === "dir" ? a.fileCount : 1;
      const bv = b.type === "dir" ? b.fileCount : 1;
      return bv - av;
    }
    return a.name.localeCompare(b.name);
  });

  const crumbs = dir ? dir.split("/").filter(Boolean) : [];

  return (
    <div>
      <h1><LibraryIcon /> {dir || "Books"}</h1>
      <p>
        <a href={`${BASE}/`} onClick={(e) => { e.preventDefault(); router.replace(`${BASE}/`); }}>Home</a>
        {" / "}
        <a href={`${BASE}/files`} onClick={(e) => { e.preventDefault(); setDir(""); }}>Books</a>
        {crumbs.map((c, i) => {
          const p = crumbs.slice(0, i + 1).join("/");
          return (
            <span key={p}>
              {" / "}
              <a
                href={`${BASE}/files?dir=${encodeURIComponent(p)}`}
                onClick={(e) => { e.preventDefault(); setDir(p); }}
              >
                {c}
              </a>
            </span>
          );
        })}
      </p>
      <p>
        Total: {node.fileCount} files · {fmtSize(node.totalBytes)} · {rows.length} items here
      </p>
      <p>
        <input
          type="search"
          placeholder="Search files and folders..."
          value={q}
          onChange={(e) => setQuery(e.target.value)}
          size="40"
        />{" "}
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All Types</option>
          <option value="folders">Folders</option>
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
          {dir && (
            <tr>
              <td>
                <a
                  href={`${BASE}/files?dir=${encodeURIComponent(parent)}`}
                  onClick={(e) => { e.preventDefault(); setDir(parent); }}
                >
                  <FolderIcon /> ../
                </a>
              </td>
              <td>Parent directory</td>
              <td>Folder</td>
              <td align="right">-</td>
              <td align="right">-</td>
              <td>
                <a
                  href={`${BASE}/files?dir=${encodeURIComponent(parent)}`}
                  onClick={(e) => { e.preventDefault(); setDir(parent); }}
                >
                  Open
                </a>
              </td>
            </tr>
          )}
          {rows.map((r) => {
            const isDir = r.type === "dir";
            const link = isDir ? `${BASE}/files?dir=${encodeURIComponent(r.path)}` : r.url;
            return (
              <tr key={r.path || r.name}>
                <td>
                  <a
                    href={link}
                    target={isDir ? undefined : "_blank"}
                    rel={isDir ? undefined : "noopener"}
                    onClick={isDir ? (e) => { e.preventDefault(); setDir(r.path); } : undefined}
                  >
                    {isDir ? <FolderIcon /> : r.isPaper ? <FileIcon /> : <BookIcon />} 
                    {isDir ? `${r.name}/` : r.name}
                  </a>
                </td>
                <td>{isDir ? (r.name === "papers" ? "Research papers" : "") : r.isPaper ? "Research paper" : "Book"}</td>
                <td>{isDir ? "Folder" : "PDF"}</td>
                <td align="right">{isDir ? r.fileCount : "-"}</td>
                <td align="right">{isDir ? fmtSize(r.totalBytes) : r.size || fmtSize(r.bytes)}</td>
                <td>
                  {isDir ? (
                    <a href={link} onClick={(e) => { e.preventDefault(); setDir(r.path); }}>Open</a>
                  ) : (
                    <>
                      <a href={r.url} target="_blank" rel="noopener">Open</a>{" "}
                      <a href={r.url} download><DownloadIcon /> download</a>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
          <tr>
            <td><b>Total</b></td>
            <td></td>
            <td></td>
            <td align="right"><b>{node.fileCount}</b></td>
            <td align="right"><b>{fmtSize(node.totalBytes)}</b></td>
            <td></td>
          </tr>
        </tbody>
      </table>
      <hr />
      <p>{node.fileCount} file(s), {fmtSize(node.totalBytes)} total</p>
    </div>
  );
}
