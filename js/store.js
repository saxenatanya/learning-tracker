// localStorage-backed state, mutations, merge logic for sync, and derived helpers.
const KEY = "ailt.v1";
export const SYNC_KEYS = ["plan", "planAt", "done", "tomb", "notes", "proofs", "rest", "reviews", "seen", "pace"];

const defaults = () => ({
  plan: null, planAt: "",
  done: {},      // taskId -> ISO time ticked
  tomb: {},      // taskId -> ISO time unticked (so an untick can win during sync)
  notes: {},     // taskId -> { text, at }
  proofs: {},    // taskId -> { url, at }
  rest: {},      // YYYY-MM-DD -> { on, at } planned day off
  reviews: {},   // week key (Monday date) -> { change, at }
  seen: {},      // phaseId -> true once its milestone card was dismissed
  pace: { start: "", hoursPerWeek: 8, at: "" },
  settings: {
    reminders: { enabled: false, times: ["09:00", "18:00"], ntfyTopic: "", scheduledIds: [], lastFired: "", skipWeekends: false, snoozeDay: "" },
    appearance: { look: "aurora", mode: "auto" },
    sync: { enabled: false, token: "", gistId: "", lastSync: "", error: "" },
    defaultMinutes: 45,
  },
});

let state = defaults();
const listeners = new Set();
const now = () => new Date().toISOString();

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw), d = defaults(), ss = s.settings || {};
      state = { ...d, ...s, pace: { ...d.pace, ...s.pace },
        settings: { ...d.settings, ...ss, reminders: { ...d.settings.reminders, ...ss.reminders },
          appearance: { ...d.settings.appearance, ...ss.appearance }, sync: { ...d.settings.sync, ...ss.sync } } };
    }
  } catch { /* private mode or corrupt data: start fresh */ }
  return state;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked */ }
  listeners.forEach((fn) => fn(state));
}
export const get = () => state;
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// ---------- plan ----------
const forEachTask = (plan, fn) => plan && plan.phases.forEach((p) => p.weeks.forEach((w) => w.tasks.forEach((t) => fn(t, w, p))));

export function setPlan(plan) {
  // carry over what the user did on top of the old plan: custom tasks, skipped flags, edited minutes
  const old = state.plan;
  if (old) {
    const byId = new Map();
    forEachTask(plan, (t) => byId.set(t.id, t));
    forEachTask(old, (t, w) => {
      const hit = byId.get(t.id);
      if (hit) { if (t.skipped) hit.skipped = true; if (t.minutesEdited) { hit.minutes = t.minutes; hit.minutesEdited = true; } }
      else if (t.custom) {
        const target = plan.phases.flatMap((p) => p.weeks).find((x) => x.id === w.id);
        if (target) target.tasks.push(t);
      }
    });
  }
  state.plan = plan; state.planAt = now();
  if (!state.pace.start) state.pace = { ...state.pace, start: dayKey(), at: now() };
  save();
}
export function findTask(id) {
  let hit = null;
  forEachTask(state.plan, (t, w, p) => { if (t.id === id) hit = { task: t, week: w, phase: p }; });
  return hit;
}
export function editTask(id, patch) {
  const h = findTask(id); if (!h) return;
  Object.assign(h.task, patch);
  if ("minutes" in patch) h.task.minutesEdited = true;
  state.planAt = now(); save();
}
export const skipTask = (id, skipped) => editTask(id, { skipped: !!skipped });
export function addTask(weekId, { text, minutes }) {
  let week = null;
  state.plan.phases.forEach((p) => p.weeks.forEach((w) => { if (w.id === weekId) week = w; }));
  if (!week || !text.trim()) return null;
  const id = `c-${Date.now().toString(36)}`;
  week.tasks.push({ id, text: text.trim(), links: [], url: "", minutes: minutes || 0, minutesEdited: !!minutes, custom: true });
  state.planAt = now(); save();
  return id;
}
export function deleteTask(id) {
  state.plan.phases.forEach((p) => p.weeks.forEach((w) => { w.tasks = w.tasks.filter((t) => !(t.id === id && t.custom)); }));
  delete state.done[id]; state.planAt = now(); save();
}

// ---------- ticks, notes, proofs, rest, reviews ----------
export function toggle(id) {
  if (state.done[id]) { delete state.done[id]; state.tomb[id] = now(); }
  else { state.done[id] = now(); delete state.tomb[id]; }
  save();
  return !!state.done[id];
}
export function setNote(id, text) { state.notes[id] = { text, at: now() }; save(); }
export function setProof(id, url) { state.proofs[id] = { url, at: now() }; save(); }
export function setRest(day, on) { state.rest[day] = { on: !!on, at: now() }; save(); }
export function setReview(weekKey, change) { state.reviews[weekKey] = { change, at: now() }; save(); }
export function markSeen(phaseId) { state.seen[phaseId] = true; save(); }
export function updatePace(patch) { state.pace = { ...state.pace, ...patch, at: now() }; save(); }

// ---------- settings ----------
export function updateReminders(patch) { state.settings.reminders = { ...state.settings.reminders, ...patch }; save(); }
export function updateAppearance(patch) { state.settings.appearance = { ...state.settings.appearance, ...patch }; save(); }
export function updateSync(patch) { state.settings.sync = { ...state.settings.sync, ...patch }; save(); }
export function setDefaultMinutes(n) { state.settings.defaultMinutes = Math.max(5, Math.min(480, n || 45)); save(); }
export function reset() {
  const keep = { appearance: state.settings.appearance, sync: state.settings.sync };
  state = defaults(); state.settings.appearance = keep.appearance; state.settings.sync = keep.sync; save();
}

// ---------- sync merge ----------
export const snapshot = () => Object.fromEntries(SYNC_KEYS.map((k) => [k, state[k]]));
const later = (a, b) => ((a || "") >= (b || "") ? a : b);

// Merge a remote snapshot into local state. Returns true if local state changed.
export function mergeRemote(r) {
  if (!r || typeof r !== "object") return false;
  const before = JSON.stringify(snapshot());
  if (r.plan && (r.planAt || "") > (state.planAt || "")) { state.plan = r.plan; state.planAt = r.planAt || now(); }
  const ids = new Set([...Object.keys(state.done), ...Object.keys(state.tomb), ...Object.keys(r.done || {}), ...Object.keys(r.tomb || {})]);
  for (const id of ids) {
    const d = later(state.done[id], r.done?.[id]) || "", t = later(state.tomb[id], r.tomb?.[id]) || "";
    if (d && d > t) { state.done[id] = d; if (t) state.tomb[id] = t; else delete state.tomb[id]; }
    else if (t) { delete state.done[id]; state.tomb[id] = t; }
  }
  for (const key of ["notes", "proofs", "reviews"]) {
    for (const [k, v] of Object.entries(r[key] || {})) if (!state[key][k] || (v.at || "") > (state[key][k].at || "")) state[key][k] = v;
  }
  for (const [k, v] of Object.entries(r.rest || {})) if (!state.rest[k] || (v.at || "") > (state.rest[k].at || "")) state.rest[k] = v;
  Object.assign(state.seen, r.seen || {});
  if (r.pace && (r.pace.at || "") > (state.pace.at || "")) state.pace = { ...state.pace, ...r.pace };
  const changed = JSON.stringify(snapshot()) !== before;
  if (changed) save();
  return changed;
}

// ---------- derived ----------
export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
export const mondayKey = (d = new Date()) => {
  const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return dayKey(x);
};
export const minutesOf = (t) => t.minutes || state.settings.defaultMinutes;
export const active = (tasks) => tasks.filter((t) => !t.skipped);

export const allTasks = (plan = state.plan, { withSkipped = false } = {}) => {
  const all = plan ? plan.phases.flatMap((p) => p.weeks.flatMap((w) => w.tasks.map((t) => ({ ...t, week: w, phase: p })))) : [];
  return withSkipped ? all : active(all);
};

export function progress(tasks) {
  const list = active(tasks);
  const total = list.length, done = list.filter((t) => state.done[t.id]).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
export const weekProgress = (w) => progress(w.tasks);
export const phaseProgress = (p) => progress(p.weeks.flatMap((w) => w.tasks));
export const overallProgress = () => progress(allTasks());

export function currentWeek() {
  if (!state.plan) return null;
  for (const p of state.plan.phases) for (const w of p.weeks) {
    if (active(w.tasks).some((t) => !state.done[t.id])) return { week: w, phase: p };
  }
  return null;
}
export const nextTask = () => {
  const cw = currentWeek();
  return cw ? active(cw.week.tasks).find((t) => !state.done[t.id]) : null;
};

export function doneByDay() {
  const m = {};
  for (const ts of Object.values(state.done)) { const k = dayKey(ts); m[k] = (m[k] || 0) + 1; }
  return m;
}
export const progressToday = () => (doneByDay()[dayKey()] || 0) > 0;

// A rest day is one you planned off, or a weekend when "skip weekends" is on.
export function isRestDay(d = new Date()) {
  const k = dayKey(d), r = state.rest[k];
  if (r) return !!r.on;
  const wd = new Date(d).getDay();
  return state.settings.reminders.skipWeekends && (wd === 0 || wd === 6);
}

export function streak() {
  const m = doneByDay(), today = dayKey();
  const d = new Date();
  let n = 0;
  for (let i = 0; i < 3650; i++) {
    const k = dayKey(d);
    if (m[k]) n += 1;
    else if (!(k === today || isRestDay(d))) break; // today not ticked yet, or a rest day, bridges the streak
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function exportJson() {
  return JSON.stringify({ ...snapshot(), exportedAt: now() }, null, 2);
}
