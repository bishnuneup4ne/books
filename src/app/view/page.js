"use client";

import { useEffect, useRef, useState } from "react";

const RAW = "https://raw.githubusercontent.com/bishnuneup4ne/books/main";
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function View() {
  const [status, setStatus] = useState("loading");
  const [file, setFile] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const docRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("file") || "";
    setFile(f);
    if (!f) { setStatus("error"); return; }
    const url = `${RAW}/${f.split("/").map(encodeURIComponent).join("/")}`;
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    script.onload = async () => {
      try {
        const pdfjs = window.pdfjsLib;
        pdfjs.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        const doc = await pdfjs.getDocument(url).promise;
        docRef.current = doc;
        setPages(doc.numPages);
        setStatus("ok");
      } catch {
        setStatus("error");
      }
    };
    script.onerror = () => setStatus("error");
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    if (status !== "ok" || !docRef.current) return;
    let cancelled = false;
    (async () => {
      const p = await docRef.current.getPage(page);
      if (cancelled) return;
      const viewport = p.getViewport({ scale: 1.6 });
      const canvas = canvasRef.current;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await p.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    })();
    return () => { cancelled = true; };
  }, [status, page]);

  const name = file.split("/").pop() || "Book";
  const rawUrl = `${RAW}/${file.split("/").map(encodeURIComponent).join("/")}`;

  return (
    <div>
      <p><a href={`${BASE}/`}>Books</a></p>
      <h1>{name}</h1>
      {status === "loading" && <p>loading…</p>}
      {status === "error" && (
        <p>could not open here. <a href={rawUrl}>download instead</a></p>
      )}
      {status === "ok" && (
        <div>
          <p>
            <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1}>← prev</button>{" "}
            page {page} / {pages}{" "}
            <button onClick={() => setPage(Math.min(pages, page + 1))} disabled={page >= pages}>next →</button>{" "}
            <a href={rawUrl}>download</a>
          </p>
          <canvas ref={canvasRef} style={{ maxWidth: "100%" }} />
        </div>
      )}
    </div>
  );
}
