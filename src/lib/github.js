const OWNER = "bishnuneup4ne";
const REPO = "books";
const SCOPE = "public_repo";

export const CLIENT_ID = process.env.NEXT_PUBLIC_GITHUB_CLIENT_ID || "";

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("gh_token");
}
export function setToken(t) {
  localStorage.setItem("gh_token", t);
}
export function clearToken() {
  localStorage.removeItem("gh_token");
}
export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("gh_user") || "null");
  } catch {
    return null;
  }
}
export function setUser(u) {
  localStorage.setItem("gh_user", JSON.stringify(u));
}

export async function startDeviceFlow() {
  const res = await fetch("https://github.com/login/device/code", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: CLIENT_ID, scope: SCOPE }),
  });
  if (!res.ok) throw new Error("device code request failed");
  return res.json();
}

export async function pollToken(deviceCode) {
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      device_code: deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
    }),
  });
  if (!res.ok) throw new Error("token poll failed");
  return res.json();
}

export async function api(path, opts = {}) {
  const token = getToken();
  const headers = { Accept: "application/vnd.github+json", ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com${path}`, { ...opts, headers });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && data.message) || res.statusText;
    throw new Error(`${res.status} ${msg}`);
  }
  return data;
}

export { OWNER, REPO };

export async function getMe() {
  return api("/user");
}

export async function ensureFork() {
  // returns full_name of the user's fork
  try {
    const me = await getMe();
    const forkName = `${me.login}/${REPO}`;
    try {
      await api(`/repos/${forkName}`);
      return forkName;
    } catch (e) {
      // create fork
      await api(`/repos/${OWNER}/${REPO}/forks`, { method: "POST" });
      // wait for fork to be ready
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          await api(`/repos/${forkName}`);
          return forkName;
        } catch {}
      }
      throw new Error("fork not ready");
    }
  } catch (e) {
    throw e;
  }
}

export async function getBaseSha() {
  const ref = await api(`/repos/${OWNER}/${REPO}/git/ref/heads/main`);
  return ref.object.sha;
}

export async function createBranch(forkFullName, branch, sha) {
  await api(`/repos/${forkFullName}/git/refs`, {
    method: "POST",
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha }),
  });
}

export async function uploadFile(forkFullName, path, contentBase64, branch, message) {
  await api(`/repos/${forkFullName}/contents/${path}`, {
    method: "PUT",
    body: JSON.stringify({ message, content: contentBase64, branch }),
  });
}

export async function createPR(title, head, body) {
  return api(`/repos/${OWNER}/${REPO}/pulls`, {
    method: "POST",
    body: JSON.stringify({ title, head, base: "main", body }),
  });
}

export async function listPRs(state = "open") {
  return api(`/repos/${OWNER}/${REPO}/pulls?state=${state}&per_page=50`);
}

export async function mergePR(number) {
  return api(`/repos/${OWNER}/${REPO}/pulls/${number}/merge`, {
    method: "PUT",
    body: JSON.stringify({ merge_method: "merge" }),
  });
}

export async function closePR(number) {
  return api(`/repos/${OWNER}/${REPO}/pulls/${number}`, {
    method: "PATCH",
    body: JSON.stringify({ state: "closed" }),
  });
}
