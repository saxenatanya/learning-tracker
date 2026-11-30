import * as store from "./store.js";
import { parseFile } from "./parser.js";
import * as rem from "./reminders.js";
import * as ins from "./insights.js";
import * as sync from "./sync.js";
import * as v from "./views.js";

const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const { ui } = v;
let tab = "today";
let noteTimer = null;

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (t.hidden = true), 3200);
}

// ---------- render ----------
function render() {
  const st = store.get();
  document.querySelectorAll("#tabs a").forEach((a) => (a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  const banner = $("#banner");
  const msg = st.settings.reminders.enabled ? rem.missedBanner() : "";
  banner.hidden = !msg || tab === "settings";
  banner.innerHTML = msg ? `${v.esc(msg)} <button class="linkbtn" data-act="snooze">Snooze until tomorrow</button>` : "";

  let html;
  if (ui.pending) html = v.previewView();
  else if (!st.plan && tab !== "settings") html = v.emptyView();
  else if (tab === "settings") html = v.settingsView();
  else if (tab === "roadmap") html = v.roadmapView();
  else if (tab === "overview") html = v.overviewView();
  else if (tab === "review") html = v.reviewView();
  else html = v.todayView();
  // keep roadmap sections open across re-renders
  const open = new Set([...view.querySelectorAll("details[open]")].map((d) => d.querySelector("h2,h3")?.textContent));
  const scroll = window.scrollY;
  view.innerHTML = html;
  if (open.size) view.querySelectorAll("details").forEach((d) => { if (open.has(d.querySelector("h2,h3")?.textContent)) d.open = true; });
  window.scrollTo(0, scroll);
}

function route() {
  const h = (location.hash || "#today").slice(1);
  tab = ["today", "roadmap", "overview", "review", "settings"].includes(h) ? h : "today";
  render();
}

// After any change to progress or plan: redraw, reschedule push reminders, push to the Gist.
function afterChange() {
  render();
  rem.syncNtfy();
  sync.schedule(2500, (r) => { if (r.changed) render(); });
}

// ---------- import ----------
async function handleFile(file) {
  if (!file) return;
  try {
    toast("Reading plan…");
    ui.pending = await parseFile(file);
    render();
  } catch (e) {
    toast(e.message || "Couldn't read that file.");
  }
}
async function loadSample() {
  try {
    const r = await fetch("sample/plan.pdf");
    if (!r.ok) throw new Error();
    await handleFile(new File([await r.blob()], "plan.pdf", { type: "application/pdf" }));
  } catch { toast("Couldn't load the sample. Run the app from a web server or GitHub Pages."); }
}

// ---------- actions ----------
const actions = {
  pick: () => $("#file").click(),
  sample: loadSample,
  confirm() {
    const p = ui.pending;
    store.setPlan(p.plan);
    if (p.raw) { const { plan, planAt, ...rest } = p.raw; store.mergeRemote(rest); }
    else if (p.done) store.mergeRemote({ done: p.done });
    ui.pending = null; location.hash = "#today"; toast("Plan imported"); afterChange();
  },
  cancel() { ui.pending = null; render(); },
  perm: async () => { const p = await rem.requestPermission(); toast(p === "granted" ? "Notifications on" : "Notifications not allowed"); render(); },
  "test-local": async () => toast((await rem.notifyNow("Test reminder. Notifications are working.")) ? "Sent" : "Allow notifications first"),
  topic() { store.updateReminders({ ntfyTopic: rem.newTopic(), scheduledIds: [] }); render(); toast("Topic created. Subscribe to it in the ntfy app."); },
  "test-ntfy": async () => toast((await rem.sendNtfyTest()) ? "Test push sent" : "Couldn't reach ntfy.sh"),
  "sync-ntfy": async () => { const s = await rem.syncNtfy(); toast(s.ok ? `Scheduled ${s.count ?? 0} reminders` : "Couldn't reach ntfy.sh"); },
  snooze() { store.updateReminders({ snoozeDay: store.dayKey() }); toast("Snoozed until tomorrow"); render(); rem.syncNtfy(); },
  rest() { store.setRest(store.dayKey(), true); toast("Rest day set. Your streak is safe."); afterChange(); },
  unrest() { store.setRest(store.dayKey(), false); afterChange(); },
  seen(b) { store.markSeen(b.dataset.id); afterChange(); },
  shiftpace() { ins.shiftPace(); toast("Plan shifted so you are on track from today"); afterChange(); },
  skip(b) {
    const h = store.findTask(b.dataset.id);
    store.skipTask(b.dataset.id, !h.task.skipped); afterChange();
  },
  deltask(b) { ui.panel = null; store.deleteTask(b.dataset.id); afterChange(); },
  addform(b) { ui.adding = b.dataset.week; render(); $("#newtext")?.focus(); },
  canceladd() { ui.adding = null; render(); },
  addtask(b) {
    const text = $("#newtext").value, min = parseInt($("#newmin").value, 10) || 0;
    if (!text.trim()) { toast("Enter a task name first"); return; }
    store.addTask(b.dataset.week, { text, minutes: min });
    ui.adding = null; afterChange();
  },
  savereview(b) { store.setReview(b.dataset.week, $("#review-change").value.trim()); toast("Review saved"); afterChange(); },
  "sync-now": async () => {
    if (!sync.enabled()) { toast("Turn on sync and paste a token first"); return; }
    toast("Syncing…");
    const r = await sync.syncNow();
    toast(r.ok ? (r.changed ? "Synced. Updates from another device applied." : "Synced") : r.error);
    render(); if (r.changed) rem.syncNtfy();
  },
  "export-json": () => ins.download("ai-learning-tracker-backup.json", store.exportJson(), "application/json"),
  "export-md": () => ins.download("learning-summary.md", ins.summaryMarkdown(), "text/markdown"),
  "export-ics"() {
    const days = [...document.querySelectorAll("#cal-days input:checked")].map((i) => +i.value);
    if (!days.length) { toast("Pick at least one day"); return; }
    ins.download("ai-learning-blocks.ics", ins.studyIcs({
      days, time: $("#cal-time").value || "19:30", minutes: +$("#cal-min").value || 45, weeks: +$("#cal-weeks").value || 16,
    }), "text/calendar");
  },
  reset() { if (confirm("Delete your plan and all progress from this browser?")) { store.reset(); ui.panel = null; render(); } },
};

document.addEventListener("click", (e) => {
  const lookBtn = e.target.closest("button[data-look], button[data-mode]");
  if (lookBtn) {
    store.updateAppearance(lookBtn.dataset.look ? { look: lookBtn.dataset.look } : { mode: lookBtn.dataset.mode });
    applyTheme(); render(); return;
  }
  const pn = e.target.closest("[data-panel]");
  if (pn) { ui.panel = ui.panel === pn.dataset.panel ? null : pn.dataset.panel; render(); return; }
  const b = e.target.closest("[data-act]");
  if (b && actions[b.dataset.act]) actions[b.dataset.act](b);
});

document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.matches("[data-note]")) { // save quietly while typing, without redrawing
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { store.setNote(t.dataset.note, t.value); sync.schedule(); }, 500);
  }
});

document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.matches("[data-task]")) {
    const on = store.toggle(t.dataset.task);
    if (on) {
      const hit = store.findTask(t.dataset.task);
      if (hit && store.weekProgress(hit.week).pct === 100) toast(`Week ${hit.week.n} complete`);
      if (ins.pendingMilestone()) toast("Phase complete");
    }
    afterChange();
  } else if (t.matches("[data-edit]")) {
    if (t.dataset.edit === "text") { if (!t.value.trim()) { render(); return; } store.editTask(t.dataset.id, { text: t.value.trim() }); }
    else store.editTask(t.dataset.id, { minutes: Math.max(5, Math.min(480, parseInt(t.value, 10) || 45)) });
    afterChange();
  } else if (t.matches("[data-proof]")) { store.setProof(t.dataset.proof, t.value.trim()); afterChange(); }
  else if (t.matches("[data-note]")) { clearTimeout(noteTimer); store.setNote(t.dataset.note, t.value); sync.schedule(); }
  else if (t.id === "file") { handleFile(t.files[0]); t.value = ""; }
  else if (t.id === "rem-on") {
    store.updateReminders({ enabled: t.checked });
    if (t.checked && rem.permission() === "default") rem.requestPermission().then(render);
    rem.syncNtfy();
  } else if (t.id === "rem-wk") { store.updateReminders({ skipWeekends: t.checked }); rem.syncNtfy(); render(); }
  else if (t.id === "t1" || t.id === "t2") {
    store.updateReminders({ times: [$("#t1").value || "09:00", $("#t2").value || "18:00"].sort() }); rem.syncNtfy();
  } else if (t.id === "pace-start") { if (t.value) { store.updatePace({ start: t.value }); afterChange(); } }
  else if (t.id === "pace-hpw") { store.updatePace({ hoursPerWeek: Math.max(1, +t.value || 8) }); afterChange(); }
  else if (t.id === "def-min") { store.setDefaultMinutes(+t.value); afterChange(); }
  else if (t.id === "sync-on") {
    store.updateSync({ enabled: t.checked });
    if (t.checked) sync.syncNow().then((r) => { toast(r.ok ? "Sync on" : r.error); render(); });
  } else if (t.id === "sync-token") {
    store.updateSync({ token: t.value.trim(), error: "" }); t.value = "";
    if (sync.enabled()) sync.syncNow().then((r) => { toast(r.ok ? "Token saved and synced" : r.error); render(); });
    else toast("Token saved. Turn on sync to start.");
    render();
  }
});

["dragover", "dragenter"].forEach((ev) => document.addEventListener(ev, (e) => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); $("#drop")?.classList.add("over"); } }));
document.addEventListener("dragleave", () => $("#drop")?.classList.remove("over"));
document.addEventListener("drop", (e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); $("#drop")?.classList.remove("over"); handleFile(e.dataTransfer.files[0]); } });
window.addEventListener("hashchange", route);

// ---------- appearance ----------
const FONTS = {
  swiss: "family=Archivo:wght@500;800;900&family=JetBrains+Mono:wght@500",
  softpop: "family=Bricolage+Grotesque:wght@500;700;800",
  orbit: "family=Manrope:wght@500;700;800",
  blush: "family=DM+Serif+Display",
  obsidian: "family=Barlow+Condensed:wght@500;600&family=Inter:wght@400;500;600",
  carbon: "family=Space+Grotesk:wght@400;500;700&family=JetBrains+Mono:wght@500",
};
const THEME_COLORS = { aurora: ["#eceeff", "#0b0a1d"], swiss: ["#f5f6f8", "#0b0c10"], softpop: ["#efe9ff", "#15102a"], orbit: ["#ffffff", "#000000"], blush: ["#f8edeb", "#20161a"], obsidian: ["#e9e7e2", "#0c0c0d"], carbon: ["#dadde0", "#0e1012"] };
const dark = matchMedia("(prefers-color-scheme: dark)");

function applyTheme() {
  const { look, mode } = store.get().settings.appearance;
  const resolved = mode === "auto" ? (dark.matches ? "dark" : "light") : mode;
  const root = document.documentElement;
  root.dataset.look = look; root.dataset.mode = resolved;
  if (FONTS[look] && !document.getElementById("font-" + look)) {
    document.head.appendChild(Object.assign(document.createElement("link"), { id: "font-" + look, rel: "stylesheet", href: `https://fonts.googleapis.com/css2?${FONTS[look]}&display=swap` }));
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", (THEME_COLORS[look] || THEME_COLORS.aurora)[resolved === "dark" ? 1 : 0]);
}
dark.addEventListener("change", () => { if (store.get().settings.appearance.mode === "auto") applyTheme(); });

// ---------- boot ----------
store.load();
applyTheme();
route();
setInterval(() => { const m = rem.tick(); if (m) { toast(m); render(); } }, 60_000);
rem.tick();
function refreshFromRemote() {
  if (!sync.enabled()) return;
  sync.syncNow().then((r) => { if (r.changed) { render(); rem.syncNtfy(); } });
}
refreshFromRemote();
document.addEventListener("visibilitychange", () => { if (!document.hidden) { rem.tick(); render(); rem.syncNtfy(); refreshFromRemote(); } });
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
