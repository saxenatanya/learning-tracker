// Twice-daily "no progress" reminders.
// Layer 1: Web Notifications while the app is open. Layer 2: ntfy.sh scheduled push for when it is closed.
import * as store from "./store.js";
import { fmtMin } from "./insights.js";

const NTFY = "https://ntfy.sh";

export const notificationsSupported = () => "Notification" in window;
export const permission = () => (notificationsSupported() ? Notification.permission : "unsupported");

export async function requestPermission() {
  if (!notificationsSupported()) return "unsupported";
  return Notification.requestPermission();
}

export function newTopic() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return "ailt-" + [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function message() {
  const next = store.nextTask();
  return next ? `No progress today. Next up (${fmtMin(store.minutesOf(next))}): ${next.text}` : "No progress today. Open the tracker.";
}

// A day is quiet when it is a rest day (planned off, or weekend with "skip weekends") or snoozed.
const quiet = (d) => store.isRestDay(d) || store.get().settings.reminders.snoozeDay === store.dayKey(d);

export async function notifyNow(body, title = "AI learning tracker") {
  if (permission() !== "granted") return false;
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.showNotification(title, { body, icon: "icon.svg", tag: "ailt-reminder" });
    else new Notification(title, { body, icon: "icon.svg", tag: "ailt-reminder" });
    return true;
  } catch { return false; }
}

// ---- layer 1: in-page check, run every 60s ----
export function tick(now = new Date()) {
  const r = store.get().settings.reminders;
  if (!r.enabled || !store.get().plan || store.progressToday() || quiet(now)) return null;
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const slot = r.times.find((t) => t <= hhmm && minutesBetween(t, hhmm) < 30);
  if (!slot) return null;
  const key = `${store.dayKey(now)} ${slot}`;
  if (r.lastFired === key) return null;
  store.updateReminders({ lastFired: key });
  const msg = message();
  notifyNow(msg);
  return msg;
}
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const minutesBetween = (a, b) => toMin(b) - toMin(a);

// Banner text if a slot has already passed today without progress.
export function missedBanner(now = new Date()) {
  const r = store.get().settings.reminders;
  if (!store.get().plan || store.progressToday() || quiet(now)) return "";
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (hhmm < r.times[0]) return "";
  return "No progress yet today. One small task keeps your streak alive.";
}

// ---- layer 2: ntfy scheduled push ----
function upcomingSlots(times, skipToday, now = new Date()) {
  const slots = [];
  for (let d = 0; d < 3; d++) {
    if (d === 0 && skipToday) continue;
    const day = new Date(now); day.setDate(now.getDate() + d);
    if (quiet(day)) continue;
    for (const t of times) {
      const [h, m] = t.split(":").map(Number);
      const when = new Date(day); when.setHours(h, m, 0, 0);
      if (when - now > 60_000 && when - now < 71 * 3600_000) slots.push(when);
    }
  }
  return slots;
}

export async function syncNtfy({ force = false } = {}) {
  const r = store.get().settings.reminders;
  if (!r.enabled || !r.ntfyTopic) return { ok: true, skipped: true };
  try {
    for (const id of r.scheduledIds || []) {
      await fetch(`${NTFY}/${r.ntfyTopic}/${id}`, { method: "DELETE" }).catch(() => {});
    }
    const ids = [];
    const slots = upcomingSlots(r.times, store.progressToday());
    for (const when of slots) {
      const res = await fetch(`${NTFY}/${r.ntfyTopic}`, {
        method: "POST",
        headers: { Title: "AI learning tracker", Delay: String(Math.floor(when.getTime() / 1000)), Tags: "books", Click: location.href.split("#")[0] },
        body: message(),
      });
      if (res.ok) { const j = await res.json(); if (j.id) ids.push(j.id); }
    }
    store.updateReminders({ scheduledIds: ids });
    return { ok: true, count: ids.length };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}

export async function sendNtfyTest() {
  const r = store.get().settings.reminders;
  if (!r.ntfyTopic) return false;
  try {
    const res = await fetch(`${NTFY}/${r.ntfyTopic}`, { method: "POST", headers: { Title: "AI learning tracker" }, body: "Test reminder. Push is working." });
    return res.ok;
  } catch { return false; }
}
