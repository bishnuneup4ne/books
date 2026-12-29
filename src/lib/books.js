"use client";

import { useEffect, useState } from "react";
import { BASE, RAW } from "@/lib/config";

export { BASE, RAW };

export function useBooks() {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    fetch(`${BASE}/books.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("bad"))))
      .then((data) => { setBooks(data); setStatus("ok"); })
      .catch(() => setStatus("error"));
  }, []);
  return { books, status };
}

export function bookUrl(book) {
  return `${RAW}/${book.path.split("/").map(encodeURIComponent).join("/")}`;
}

export function prettyCategory(cat) {
  const special = {
    "ai-ml": "AI / ML",
    "ai-security": "AI Security",
    "api-security": "API Security",
    "devsecops": "DevSecOps",
    "human-computer-interaction": "HCI",
    "internet-of-things": "Internet of Things",
    "natural-language-processing": "NLP",
  };
  if (special[cat]) return special[cat];
  return cat.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function fmtSize(bytes) {
  if (!bytes) return "-";
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes, u = 0;
  while (v >= 1024 && u < units.length - 1) { v /= 1024; u++; }
  return `${v.toFixed(u === 0 ? 0 : 1)} ${units[u]}`;
}
