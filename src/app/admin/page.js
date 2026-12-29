"use client";

import { useEffect, useState } from "react";
import * as gh from "@/lib/github";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function Admin() {
  const [prs, setPrs] = useState([]);
  const [state, setState] = useState("open");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [token, setToken] = useState(gh.getToken());
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (token) gh.getMe().then(setUser).catch(() => {});
    load("open");
  }, [token]);

  async function load(s) {
    setState(s);
    setErr("");
    try {
      const data = await gh.listPRs(s);
      setPrs(data);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function merge(num) {
    setErr(""); setMsg("");
    try {
      await gh.mergePR(num);
      setMsg(`merged #${num}`);
      load(state);
    } catch (e) { setErr(e.message); }
  }
  async function close(num) {
    setErr(""); setMsg("");
    try {
      await gh.closePR(num);
      setMsg(`closed #${num}`);
      load(state);
    } catch (e) { setErr(e.message); }
  }

  return (
    <div>
      <h1>admin</h1>
      <p>pull requests</p>
      <p>{user ? `signed in as ${user.login}` : "read-only"}</p>
      <div>
        <button onClick={() => load("open")}>open</button>{" "}
        <button onClick={() => load("closed")}>closed</button>{" "}
        <button onClick={() => load("all")}>all</button>
      </div>
      {msg && <p>{msg}</p>}
      {err && <p>{err}</p>}
      {prs.length === 0 && <p>no pull requests.</p>}
      {prs.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>pr</th>
              <th>author</th>
              <th>state</th>
              <th>actions</th>
            </tr>
          </thead>
          <tbody>
            {prs.map((pr) => (
              <tr key={pr.number}>
                <td>
                  <a href={pr.html_url} target="_blank" rel="noopener">
                    #{pr.number} {pr.title}
                  </a>
                </td>
                <td>{pr.user.login}</td>
                <td>{pr.state}</td>
                <td>
                  {token && (
                    <div>
                      <button onClick={() => merge(pr.number)}>merge</button>{" "}
                      <button onClick={() => close(pr.number)}>close</button>
                    </div>
                  )}
                  {!token && <span>sign in to act</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
