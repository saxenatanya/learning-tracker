// Cross-device sync through one private GitHub Gist. No server of our own.
// Needs a classic personal access token with ONLY the "gist" scope, pasted once in Settings.
import * as store from "./store.js";

const API = "https://api.github.com";
const FILE = "ai-learning-tracker.json";
let timer = null, running = false;

async function gh(path, token, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opts.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (!res.ok) {
    const msg = res.status === 401 ? "GitHub rejected the token" : res.status === 403 ? "Token lacks gist permission or you hit a rate limit" : res.status === 404 ? "Gist not found" : `GitHub error ${res.status}`;
    throw new Error(msg);
  }
  return res.json();
}

export const enabled = () => { const s = store.get().settings.sync; return s.enabled && !!s.token; };

async function readGist(token, id) {
  const g = await gh(`/gists/${id}`, token);
  const f = g.files && g.files[FILE];
  if (!f) return null;
  const text = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  return JSON.parse(text);
}

async function findExisting(token) {
  const list = await gh("/gists?per_page=100", token);
  return (list.find((g) => g.files && g.files[FILE]) || {}).id || "";
}

// Pull, merge, push. Safe to call often.
export async function syncNow() {
  if (!enabled() || running) return { ok: true, skipped: true };
  running = true;
  const { token } = store.get().settings.sync;
  try {
    let gistId = store.get().settings.sync.gistId || await findExisting(token);
    let remote = null;
    if (gistId) remote = await readGist(token, gistId);
    const changed = remote ? store.mergeRemote(remote) : false;
    const content = JSON.stringify(store.snapshot());
    const files = { [FILE]: { content } };
    if (!gistId) {
      const g = await gh("/gists", token, { method: "POST", body: JSON.stringify({ description: "AI Learning Tracker data", public: false, files }) });
      gistId = g.id;
    } else if (!remote || JSON.stringify(remote) !== content) {
      await gh(`/gists/${gistId}`, token, { method: "PATCH", body: JSON.stringify({ files }) });
    }
    store.updateSync({ gistId, lastSync: new Date().toISOString(), error: "" });
    return { ok: true, changed };
  } catch (e) {
    store.updateSync({ error: e.message || "Sync failed" });
    return { ok: false, error: e.message };
  } finally { running = false; }
}

// Debounced push after local edits.
export function schedule(ms = 2500, onDone) {
  if (!enabled()) return;
  clearTimeout(timer);
  timer = setTimeout(async () => { const r = await syncNow(); if (onDone) onDone(r); }, ms);
}
