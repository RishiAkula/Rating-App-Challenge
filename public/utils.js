export async function getJSON(url) {
  const sep = url.includes("?") ? "&" : "?";
  const noCacheUrl = `${url}${sep}_t=${Date.now()}`; // cache-buster
  const r = await fetch(noCacheUrl, { credentials: "include", cache: "no-store" });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function postJSON(url, body = {}) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export async function ensureRole(role) {
  try {
    const me = await getJSON("/api/auth/me");
    if (me?.role !== role) { location.href = "/?unauth=1"; throw new Error("unauthorized"); }
    return me;
  } catch { location.href = "/?unauth=1"; throw new Error("unauthorized"); }
}

export async function logout() {
  try { await postJSON("/api/auth/logout"); } catch {}
  location.href = "/";
}

export function el(id) { return document.getElementById(id); }
export function j(v) { try { return JSON.stringify(v, null, 2); } catch { return String(v); } }
export function toast(msg, type="ok") {
  const t = document.createElement("div");
  t.className = `toast ${type}`; t.textContent = msg;
  document.body.appendChild(t); setTimeout(()=> t.remove(), 2400);
}
