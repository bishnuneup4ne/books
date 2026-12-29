"use client";

import { useEffect, useState } from "react";
import * as gh from "@/lib/github";

const CATEGORIES = [
  "ai-ml", "ai-security", "api-security", "augmented-reality", "big-data", "bioinformatics", "blockchain", "blue-team", "cloud-computing", "cloud-security", "compilers", "computer-science", "computer-vision", "cryptography", "data-science", "databases", "devsecops", "digital-forensics", "distributed-systems", "edge-computing", "embedded-systems", "firmware", "game-development", "graphics", "hardware", "human-computer-interaction", "internet-of-things", "linux", "malware-analysis", "math", "mobile-development", "natural-language-processing", "networking", "papers", "pentesting", "privacy", "programming", "quantum-computing", "reversing", "robotics", "security", "site-reliability", "software-engineering", "systems", "virtual-reality", "web-development", "web-security",
];

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export default function Upload() {
  const [token, setToken] = useState(gh.getToken());
  const [user, setUser] = useState(null);
  const [device, setDevice] = useState(null);
  const [polling, setPolling] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const [file, setFile] = useState(null);
  const [category, setCategory] = useState("programming");
  const [subcategory, setSubcategory] = useState("");
  const [titleName, setTitleName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (token) {
      gh.getMe()
        .then((u) => { gh.setUser(u); setUser(u); })
        .catch(() => { gh.clearToken(); setToken(null); });
    }
  }, [token]);

  async function startAuth() {
    setErr("");
    if (!gh.CLIENT_ID) {
      setErr("Set NEXT_PUBLIC_GITHUB_CLIENT_ID to enable login.");
      return;
    }
    try {
      const d = await gh.startDeviceFlow();
      setDevice(d);
      setPolling(true);
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    if (!polling || !device) return;
    let cancelled = false;
    const interval = (device.interval || 5) * 1000;
    const timer = setInterval(async () => {
      try {
        const r = await gh.pollToken(device.device_code);
        if (cancelled) return;
        if (r.access_token) {
          gh.setToken(r.access_token);
          setToken(r.access_token);
          const u = await gh.getMe();
          gh.setUser(u);
          setUser(u);
          setPolling(false);
          setDevice(null);
          clearInterval(timer);
        } else if (
          r.error &&
          r.error !== "authorization_pending" &&
          r.error !== "slow_down"
        ) {
          setErr(r.error_description || r.error);
          setPolling(false);
          setDevice(null);
          clearInterval(timer);
        }
      } catch (e) {
        setErr(e.message);
        setPolling(false);
        setDevice(null);
        clearInterval(timer);
      }
    }, interval);
    return () => { cancelled = true; clearInterval(timer); };
  }, [polling, device]);

  function logout() {
    gh.clearToken();
    localStorage.removeItem("gh_user");
    setToken(null);
    setUser(null);
  }

  async function submit(e) {
    e.preventDefault();
    setErr("");
    setMsg("");
    if (!file) { setErr("choose a pdf"); return; }
    if (!file.name.toLowerCase().endsWith(".pdf")) { setErr("only .pdf files"); return; }
    if (file.size > 1024 * 1024) {
      setErr("file too large (max ~1MB)");
      return;
    }
    const safeName = (titleName.trim() || file.name)
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .toLowerCase();
    const finalName = safeName.endsWith(".pdf") ? safeName : safeName + ".pdf";
    const path = subcategory.trim()
      ? `${category}/${subcategory.trim()}/${finalName}`
      : `${category}/${finalName}`;

    setBusy(true);
    try {
      const b64 = await toBase64(file);
      const fork = await gh.ensureFork();
      const sha = await gh.getBaseSha();
      const branch = `upload-${Date.now()}`;
      await gh.createBranch(fork, branch, sha);
      await gh.uploadFile(fork, path, b64, branch, `add ${finalName}`);
      const pr = await gh.createPR(
        `Add ${finalName}`,
        `${user.login}:${branch}`,
        `Adds ${path}`
      );
      setMsg(`PR created: ${pr.html_url}`);
      setFile(null);
      setTitleName("");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1>upload a book</h1>
      {!token ? (
        <>
          <p>sign in with GitHub to create a pull request.</p>
          {!gh.CLIENT_ID && (
            <p>set NEXT_PUBLIC_GITHUB_CLIENT_ID to enable login.</p>
          )}
          {device && (
            <div>
              <p>
                go to <a href={device.verification_uri} target="_blank" rel="noopener">
                  {device.verification_uri}
                </a>
              </p>
              <p>code: <strong>{device.user_code}</strong></p>
              <p>waiting for authorization…</p>
            </div>
          )}
          <button onClick={startAuth} disabled={polling}>
            {polling ? "waiting…" : "sign in with GitHub"}
          </button>
          {err && <p>{err}</p>}
        </>
      ) : (
        <>
          <p>
            signed in as {user && user.login}.{" "}
            <button onClick={logout}>sign out</button>
          </p>
          <form onSubmit={submit}>
            <div>
              <label>category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label>subcategory (optional)</label>
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="e.g. papers"
              />
            </div>
            <div>
              <label>file name (optional)</label>
              <input
                type="text"
                value={titleName}
                onChange={(e) => setTitleName(e.target.value)}
                placeholder="my-book.pdf"
              />
            </div>
            <div>
              <label>file</label>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
            <button type="submit" disabled={busy}>
              {busy ? "uploading…" : "create pull request"}
            </button>
          </form>
          {msg && <p>{msg}</p>}
          {err && <p>{err}</p>}
        </>
      )}
    </div>
  );
}
