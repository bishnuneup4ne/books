"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const RAW = "https://cdn.jsdelivr.net/gh/bishnuneup4ne/books@main";

function escHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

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
      url: `${RAW}/${encodeURI(b.path)}`,
    });
  }

  const sortNode = (node) => {
    node.children.sort((a, b) => {
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    node.children.forEach((c) => { if (c.type === "dir") sortNode(c); });
  };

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

  sortNode(root);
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
  return `${v.toFixed(u === 0 ? 0 : 1)}${units[u]}`;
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
    return <p>loading…</p>;
  }
  if (status === "error") {
    return (
      <div>
        <p>failed to load</p>
        <a href={`${BASE}/files`} onClick={(e) => { e.preventDefault(); router.replace(`${BASE}/files`); }}>
          try again
        </a>
      </div>
    );
  }
  if (!node) {
    return (
      <div>
        <p>not found</p>
        <a href={`${BASE}/files`} onClick={(e) => { e.preventDefault(); setDir(""); }}>
          home
        </a>
      </div>
    );
  }

  let rows = node.children;
  if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <h1>{dir || "Books"}</h1>
      <hr />
      <input
        type="text"
        placeholder="search..."
        value={q}
        onChange={(e) => setQuery(e.target.value)}
      />
      <hr />
      <table>
        <tr>
          <th align="left">Name</th>
          <th align="right">Size</th>
        </tr>
        {dir && (
          <tr>
            <td>
              <a
                href={`${BASE}/files?dir=${encodeURIComponent(parent)}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                onClick={(e) => { e.preventDefault(); setDir(parent); }}
              >
                📁 ../
              </a>
            </td>
            <td align="right">-</td>
          </tr>
        )}
        {rows.map((r) => {
          const isDir = r.type === "dir";
          const name = isDir ? `${escHtml(r.name)}/` : escHtml(r.name);
          const size = isDir ? `${r.fileCount} files` : fmtSize(r.bytes);
          const link = isDir
            ? `${BASE}/files?dir=${encodeURIComponent(r.path)}${q ? `&q=${encodeURIComponent(q)}` : ""}`
            : r.url;
          return (
            <tr key={r.path || r.name}>
              <td>
                <a
                  href={link}
                  target={isDir ? undefined : "_blank"}
                  rel={isDir ? undefined : "noopener"}
                  onClick={
                    isDir
                      ? (e) => { e.preventDefault(); setDir(r.path); }
                      : undefined
                  }
                >
                  {isDir ? "📁 " : "📄 "}{name}
                </a>
              </td>
              <td align="right">{isDir ? `${r.fileCount} files` : fmtSize(r.bytes)}</td>
            </tr>
          );
        })}
        <tr>
          <td><b>Total</b></td>
          <td align="right"><b>{node.fileCount} files</b></td>
        </tr>
      </table>
      <hr />
      <p>{node.fileCount} file(s), {fmtSize(node.totalBytes)} total</p>
      <h2>All files here</h2>
      <table>
        <tbody>
          {books
            .filter((b) => !dir || b.path.startsWith(dir + "/"))
            .filter((b) => !q || b.title.toLowerCase().includes(q.toLowerCase()) || b.path.toLowerCase().includes(q.toLowerCase()))
            .map((b) => (
              <tr key={b.path}>
                <td>
                  <a href={`${RAW}/${b.path.split("/").map(encodeURIComponent).join("/")}`} target="_blank" rel="noopener">
                    {b.title}
                  </a>
                  <br />
                  <small>{b.path}</small>
                </td>
                <td align="right">{b.size}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
