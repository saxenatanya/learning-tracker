// All view renderers. They return HTML strings; app.js owns events and state changes.
import * as store from "./store.js";
import * as rem from "./reminders.js";
import * as ins from "./insights.js";
import { planStats } from "./parser.js";

export const ui = { panel: null, adding: null, pending: null };

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
const bar = (pct, ok) => `<div class="bar${ok ? " ok" : ""}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>`;
const fmtDate = (d) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const totalWeeks = () => store.get().plan.phases.reduce((n, p) => n + p.weeks.length, 0);
const cleanPhase = (t) => t.replace(/^phase\s*\d+\s*[:\-–—.]?\s*/i, "").replace(/\s*\(.*$/, "");

// ---------- tasks ----------
const isVideo = (u) => /youtu/.test(u);

export function taskRow(t, nextId) {
  const st = store.get(), done = !!st.done[t.id], skipped = !!t.skipped;
  const note = st.notes[t.id]?.text, proof = st.proofs[t.id]?.url;
  const link = t.url ? `<a class="chip" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">${isVideo(t.url) ? "Watch" : "Open"} &#8599;</a>` : "";
  const proofChip = proof ? `<a class="chip proof" href="${esc(proof)}" target="_blank" rel="noopener noreferrer">Proof &#8599;</a>` : "";
  const open = ui.panel === t.id;
  return `<div class="task${!done && !skipped && t.id === nextId ? " next" : ""}${skipped ? " skipped" : ""}">
    <label><input type="checkbox" data-task="${esc(t.id)}" ${done ? "checked" : ""} ${skipped ? "disabled" : ""}>
      <span class="box" aria-hidden="true">${CHECK}</span>
      <span class="txt">${esc(t.text)}<small class="meta">${skipped ? "Skipped" : ins.fmtMin(store.minutesOf(t))}${note ? " · note" : ""}</small></span></label>
    ${link}${proofChip}
    <button class="more" data-panel="${esc(t.id)}" aria-expanded="${open}" aria-label="Task options">&#8943;</button></div>
    ${open ? panel(t, note, proof) : ""}`;
}

function panel(t, note, proof) {
  return `<div class="panel" role="group" aria-label="Task options">
    <label class="f">Task<input type="text" data-edit="text" data-id="${esc(t.id)}" value="${esc(t.text)}"></label>
    <div class="row">
      <label class="f" style="width:110px">Minutes<input type="number" min="5" max="480" step="5" data-edit="minutes" data-id="${esc(t.id)}" value="${store.minutesOf(t)}"></label>
      <label class="f grow">Proof link (repo, demo, post)<input type="url" placeholder="https://github.com/you/project" data-proof="${esc(t.id)}" value="${esc(proof || "")}"></label></div>
    <label class="f">Notes<textarea rows="3" placeholder="What did you learn? What would you do differently?" data-note="${esc(t.id)}">${esc(note || "")}</textarea></label>
    <div class="row"><button class="btn" data-act="skip" data-id="${esc(t.id)}">${t.skipped ? "Restore task" : "Skip task"}</button>
      ${t.custom ? `<button class="btn danger" data-act="deltask" data-id="${esc(t.id)}">Delete</button>` : ""}
      <button class="btn" data-panel="${esc(t.id)}">Close</button></div></div>`;
}

function addRow(week) {
  if (ui.adding !== week.id) return `<button class="btn add" data-act="addform" data-week="${esc(week.id)}">+ Add task</button>`;
  return `<div class="addrow"><input type="text" id="newtext" placeholder="New task" aria-label="New task">
    <input type="number" id="newmin" placeholder="min" min="5" max="480" aria-label="Minutes" style="width:80px">
    <button class="btn primary" data-act="addtask" data-week="${esc(week.id)}">Add</button>
    <button class="btn" data-act="canceladd">Cancel</button></div>`;
}

// ---------- hero (one per look) ----------
function weekStrip() {
  const m = store.doneByDay(), now = new Date(), dow = (now.getDay() + 6) % 7;
  return ["M", "T", "W", "T", "F", "S", "S"].map((l, i) => {
    const d = new Date(now); d.setDate(now.getDate() - dow + i);
    return { l, on: !!m[store.dayKey(d)], today: i === dow, rest: store.isRestDay(d) && !m[store.dayKey(d)] };
  });
}
function arc(cx, cy, r, w, pct, stroke) {
  const c = 2 * Math.PI * r;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${w}"/>` +
    (pct > 0 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - pct / 100)).toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>` : "");
}

const HEROES = {
  aurora(o, st, cw, plan) {
    return `<div class="card hero-aurora"><div class="ringwrap"><svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
      <defs><linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs>
      ${arc(52, 52, 42, 10, o.pct, "url(#ag)")}</svg><div class="pct">${o.pct}%</div></div>
      <div class="grow"><h2>${esc(plan.title)}</h2><div class="muted small">${o.done} of ${o.total} tasks done</div></div>
      <div class="stats"><div class="stat"><b>${st}</b><span>day streak</span></div>
      <div class="stat"><b>${cw ? "Week " + cw.week.n : "Done"}</b><span>current</span></div></div></div>`;
  },
  swiss(o, st, cw, plan) {
    const segs = plan.phases.map((p) => `<div class="seg"><i style="width:${store.phaseProgress(p).pct}%"></i></div>`).join("");
    const labs = plan.phases.map((p) => `<span>${esc(cleanPhase(p.title).slice(0, 6))}</span>`).join("");
    return `<div class="card hero-swiss" style="border-width:0;padding:4px 0 0;background:none"><div class="meta"><span>Week ${cw ? String(cw.week.n).padStart(2, "0") : "--"} / ${totalWeeks()}</span><span>${st}d streak</span></div>
      <div class="big">${o.pct}<small>%</small></div>
      <div class="small muted" style="margin-bottom:10px">${o.done} of ${o.total} tasks · ${esc(plan.title)}</div>
      <div class="segs">${segs}</div><div class="labels">${labs}</div></div>`;
  },
  blocks(o, st, cw, plan) {
    const weeks = plan.phases.flatMap((p) => p.weeks);
    const cells = weeks.map((w) => {
      const pct = store.weekProgress(w).pct;
      return `<i class="${cw && cw.week.id === w.id ? "now" : ""}" title="Week ${w.n}"><b style="height:${pct}%"></b></i>`;
    }).join("");
    return `<div class="card hero-blocks"><div class="meta"><span class="wk">Week ${cw ? cw.week.n : "-"} / ${totalWeeks()}</span><span class="small muted">${st} day streak</span></div>
      <div class="blocks" style="grid-template-columns:repeat(${weeks.length || 1},1fr)">${cells}</div>
      <div class="foot"><span><span class="pctn">${o.pct}%</span> of the plan</span><span>${o.done} of ${o.total} tasks · ${esc(plan.title)}</span></div></div>`;
  },
  softpop(o, st) {
    const days = weekStrip().map((d) => `<b class="${d.on ? "on" : ""}" title="${d.l}"></b>`).join("");
    return `<div class="card hero-softpop"><div class="hi"><h2>Keep<br>going</h2><div class="av">${st}</div></div>
      <div class="two"><div class="bx" style="background:var(--k1)"><div class="n">${o.pct}%</div><small>of the plan</small><div class="bar" style="margin-top:10px"><i style="width:${o.pct}%"></i></div></div>
      <div class="bx" style="background:var(--k4)"><div class="n">${st}</div><small>day streak</small><div class="days">${days}</div></div></div></div>`;
  },
  orbit(o, st, cw, plan) {
    const cols = ["var(--r1)", "var(--r2)", "var(--r3)", "var(--r4)", "var(--r5)"];
    const phases = plan.phases.slice(0, 5), rs = [88, 74, 60, 46, 32];
    const arcs = phases.map((p, i) => arc(100, 100, rs[i], 10, store.phaseProgress(p).pct, cols[i])).join("");
    const lg = phases.map((p, i) => `<div><i style="background:${cols[i]}"></i>${esc(cleanPhase(p.title))}<b>${store.phaseProgress(p).pct}%</b></div>`).join("");
    const strip = weekStrip().map((d) => `<div class="${d.today ? "today" : ""}"><span>${d.l}</span><i class="${d.on ? "on" : ""}"></i></div>`).join("");
    return `<div class="card hero-orbit"><div class="head"><h2>Today</h2><span class="small muted">Week ${cw ? cw.week.n : "-"} of ${totalWeeks()}</span></div>
      <div class="orb"><svg width="200" height="200" viewBox="0 0 200 200" aria-hidden="true">${arcs}</svg><div class="mid"><div>${o.pct}%<small>${st} day streak</small></div></div></div>
      <div class="lg">${lg}</div><div class="strip">${strip}</div></div>`;
  },
};
HEROES.blush = HEROES.aurora;
HEROES.obsidian = HEROES.blocks;
HEROES.carbon = HEROES.blocks;
export function heroCard() {
  const look = store.get().settings.appearance.look;
  return (HEROES[look] || HEROES.aurora)(store.overallProgress(), store.streak(), store.currentWeek(), store.get().plan);
}

// ---------- pace + prompts ----------
function paceCard() {
  const p = ins.pace();
  if (!p) return "";
  const msg = p.status === "ahead" ? `Ahead of plan by ${p.diff} task${p.diff > 1 ? "s" : ""}`
    : p.status === "behind" ? `Behind by ${-p.diff} task${-p.diff > 1 ? "s" : ""} (about ${ins.fmtMin(p.behindMin)})` : "On track";
  const left = store.allTasks().filter((t) => !store.get().done[t.id]).length;
  return `<div class="card pace ${p.status}"><div class="row" style="justify-content:space-between">
    <div><span class="dotp"></span><b>${msg}</b><div class="small muted">${left} tasks left, about ${ins.fmtMin(p.remMin)}. At ${p.hpw}h a week you finish around ${fmtDate(p.eta)}.</div></div>
    ${p.status === "behind" ? '<button class="btn" data-act="shiftpace">Shift plan to today</button>' : ""}</div></div>`;
}

function milestoneCard() {
  const m = ins.pendingMilestone();
  if (!m) return "";
  return `<div class="card milestone"><div class="tag">Phase complete</div><h2>${esc(m.phase.title)}</h2>
    <p class="muted" style="margin:4px 0 10px">${m.tasks} tasks over ${m.days} day${m.days > 1 ? "s" : ""}, about ${ins.fmtMin(m.minutes)} of learning. That is a solid block of work.</p>
    <button class="btn primary" data-act="seen" data-id="${esc(m.phase.id)}">Keep going</button></div>`;
}

function reviewPrompt() {
  const k = ins.reviewDue();
  return k ? `<div class="card"><div class="row" style="justify-content:space-between"><div><b>Your weekly review is ready</b><div class="small muted">Two minutes: what you finished, what slipped, one change.</div></div><a class="btn primary" href="#review" style="text-decoration:none">Open review</a></div></div>` : "";
}

function restRow() {
  const k = store.dayKey(), r = store.isRestDay();
  const planned = store.get().rest[k]?.on;
  return `<div class="row" style="justify-content:space-between;margin:-4px 2px 14px"><span class="small muted">${r ? (planned ? "Today is a planned rest day. Your streak is safe." : "Weekend rest day. Your streak is safe.") : "Need a day off? Your streak stays safe."}</span>
    <button class="btn" data-act="${planned ? "unrest" : "rest"}">${planned ? "Cancel rest day" : "Take today off"}</button></div>`;
}

// ---------- main views ----------
export function emptyView() {
  return `<div class="drop" id="drop"><h1>Drop your learning plan</h1>
    <p class="muted">A PDF with Phase / Week headings and tasks starting with [ ] or a bullet. Links in the PDF are kept. Files stay on this device.</p>
    <div class="row" style="justify-content:center"><button class="btn primary" data-act="pick">Choose PDF</button>
      <button class="btn" data-act="sample">Load sample plan</button></div></div>`;
}

export function previewView() {
  const p = ui.pending, s = planStats(p.plan);
  const withLinks = p.plan.phases.flatMap((x) => x.weeks.flatMap((w) => w.tasks)).filter((t) => t.url).length;
  return `<div class="card"><h1>Ready to import</h1><p class="muted">${esc(p.plan.title)}</p>
    <div class="preview"><div class="stat"><b>${s.phases}</b><span>phases</span></div><div class="stat"><b>${s.weeks}</b><span>weeks</span></div>
      <div class="stat"><b>${s.tasks}</b><span>tasks</span></div><div class="stat"><b>${withLinks}</b><span>with links</span></div></div>
    <p class="small muted">${store.get().plan ? "Your ticks, notes, skipped and added tasks are kept for tasks that match." : "Nothing is ticked yet."}</p>
    <div class="row"><button class="btn primary" data-act="confirm">Import plan</button><button class="btn" data-act="cancel">Cancel</button></div></div>`;
}

export function todayView() {
  const cw = store.currentWeek();
  if (!cw) return `${heroCard()}${milestoneCard()}<div class="card"><h1>Plan complete</h1><p class="muted">Every task is ticked. Export your summary from Overview, or import a new plan.</p></div>`;
  const next = store.nextTask(), wp = store.weekProgress(cw.week);
  const todayDone = store.doneByDay()[store.dayKey()] || 0;
  const swissNext = store.get().settings.appearance.look === "swiss" && next
    ? `<div class="nextblock" style="margin-top:12px"><span class="mono">Next up · ${ins.fmtMin(store.minutesOf(next))}</span><p>${esc(next.text)}</p></div>` : "";
  return `${milestoneCard()}${heroCard()}${reviewPrompt()}${paceCard()}
  <div class="card"><div class="tag">${esc(cw.phase.title)}</div>
    <div class="row" style="justify-content:space-between;margin:2px 0 8px"><h2>Week ${cw.week.n}: ${esc(cw.week.title)}</h2>
      <span class="small muted">${wp.done}/${wp.total} done${todayDone ? ` · ${todayDone} today` : ""}</span></div>
    ${bar(wp.pct)}${swissNext}
    <div style="margin-top:8px">${cw.week.tasks.map((t) => taskRow(t, next && next.id)).join("")}</div>${addRow(cw.week)}</div>
  ${restRow()}`;
}

export function roadmapView() {
  const cw = store.currentWeek();
  return store.get().plan.phases.map((p) => {
    const pp = store.phaseProgress(p), isCur = cw && cw.phase.id === p.id;
    return `<details class="phase" ${isCur ? "open" : ""}><summary class="phase-head"><h2>${esc(p.title)}</h2>
      <span class="small muted">${pp.pct}%</span>${bar(pp.pct, pp.pct === 100)}</summary>
      ${p.weeks.map((w) => {
        const wp = store.weekProgress(w), now = cw && cw.week.id === w.id && cw.phase.id === p.id;
        const cls = wp.total && wp.pct === 100 ? "done" : now ? "now" : "";
        return `<details class="week" ${now || w.tasks.some((t) => t.id === ui.panel) || ui.adding === w.id ? "open" : ""}><summary><span class="wk-dot ${cls}"></span>
          <h3 style="flex:1">Week ${w.n}: ${esc(w.title)}</h3><span class="small muted">${wp.done}/${wp.total}</span></summary>
          <div class="wk-body">${w.tasks.map((t) => taskRow(t, null)).join("")}${addRow(w)}</div></details>`;
      }).join("")}</details>`;
  }).join("");
}

function heatmap() {
  const m = store.doneByDay(), today = new Date();
  const start = new Date(today); start.setDate(today.getDate() - (16 * 7 - 1) - today.getDay());
  const cells = [];
  for (let i = 0; i < 17 * 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    if (d > today) { cells.push('<i style="visibility:hidden"></i>'); continue; }
    const n = m[store.dayKey(d)] || 0;
    cells.push(`<i data-l="${n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : 3}" title="${store.dayKey(d)}: ${n} done"></i>`);
  }
  return `<div class="heat" role="img" aria-label="Activity over the last 16 weeks">${cells.join("")}</div>`;
}

export function overviewView() {
  const st = store.get(), plan = st.plan;
  const proofs = store.allTasks().filter((t) => st.proofs[t.id]?.url);
  const finished = ins.completedPhases();
  return `${heroCard()}${paceCard()}
  <div class="card"><h2>Phases</h2><div style="margin-top:10px">${plan.phases.map((p) => {
    const pp = store.phaseProgress(p);
    return `<div style="margin:12px 0"><div class="row" style="justify-content:space-between"><span>${esc(p.title)}</span><span class="small muted">${pp.done}/${pp.total}</span></div>${bar(pp.pct, pp.pct === 100)}</div>`;
  }).join("")}</div></div>
  <div class="card"><h2>Activity</h2><p class="small muted" style="margin:0 0 10px">${Object.keys(st.done).length} tasks ticked in total. Darker means more tasks that day.</p>${heatmap()}</div>
  ${finished.length ? `<div class="card"><h2>Completed phases</h2>${finished.map((m) => `<div class="small" style="margin-top:8px"><b>${esc(m.phase.title)}</b> · ${m.tasks} tasks in ${m.days} day${m.days > 1 ? "s" : ""}</div>`).join("")}</div>` : ""}
  <div class="card"><h2>Portfolio</h2>${proofs.length ? proofs.map((t) => `<div class="task"><span class="txt">${esc(t.text)}</span><a class="chip" href="${esc(st.proofs[t.id].url)}" target="_blank" rel="noopener noreferrer">Open &#8599;</a></div>`).join("")
    : '<p class="small muted">Add a proof link (repo, demo, post) from the &#8943; menu on a build task and it shows up here.</p>'}</div>
  <div class="card"><h2>Export</h2><div class="row" style="margin-top:8px"><button class="btn" data-act="export-md">Download summary (.md)</button>
    <button class="btn" data-act="export-json">Download backup (.json)</button></div></div>`;
}

export function reviewView() {
  const st = store.get(), key = ins.reviewDue() || store.mondayKey();
  const r = ins.weekReview(key);
  const past = Object.entries(st.reviews).filter(([k]) => k !== key).sort().reverse();
  return `<div class="card"><div class="tag">Week of ${esc(key)}</div><h1 style="margin-top:2px">Weekly review</h1>
    <div class="preview"><div class="stat"><b>${r.done.length}</b><span>tasks done</span></div><div class="stat"><b>${ins.fmtMin(r.minutes)}</b><span>learned</span></div>
      <div class="stat"><b>${r.days}</b><span>active days</span></div><div class="stat"><b>${r.rests}</b><span>rest days</span></div></div>
    <h3 style="margin:14px 0 4px">Finished</h3>${r.done.length ? `<ul class="plain">${r.done.map((t) => `<li>${esc(t.text)}</li>`).join("")}</ul>` : '<p class="small muted">Nothing ticked this week yet.</p>'}
    <h3 style="margin:14px 0 4px">Slipped</h3>${r.slipped.length ? `<ul class="plain">${r.slipped.slice(0, 8).map((t) => `<li>${esc(t.text)}</li>`).join("")}</ul>` : '<p class="small muted">Nothing behind plan.</p>'}
    <label class="f" style="margin-top:14px">One thing to change next week<textarea id="review-change" rows="3" placeholder="For example: study before work, not after">${esc(r.saved?.change || "")}</textarea></label>
    <div class="row"><button class="btn primary" data-act="savereview" data-week="${esc(key)}">Save review</button>${r.saved ? '<span class="small muted">Saved</span>' : ""}</div></div>
  ${past.length ? `<div class="card"><h2>Past reviews</h2>${past.map(([k, v]) => `<div class="small" style="margin-top:8px"><b>${esc(k)}</b> · ${esc(v.change || "No change noted")}</div>`).join("")}</div>` : ""}`;
}

export function settingsView() {
  const st = store.get(), r = st.settings.reminders, ap = st.settings.appearance, sy = st.settings.sync, perm = rem.permission();
  const LOOKS = [
    ["aurora", "Aurora", "Frosted glass, soft glow", ["#7c5cff", "#14c2ae", "#eceeff"]],
    ["swiss", "Swiss", "Bold type, hard lines", ["#2a4bff", "#0d0f14", "#f5f6f8"]],
    ["softpop", "Soft pop", "Pastel blocks, playful", ["#ffd0b5", "#b9efd4", "#efe9ff"]],
    ["orbit", "Orbit", "Rings per phase", ["#ff4d7e", "#2ec4b6", "#ffffff"]],
    ["blush", "Blush linen", "Rose, serif, soft", ["#c26a80", "#e8a3b2", "#f8edeb"]],
    ["obsidian", "Obsidian brass", "Black, brass, square", ["#c9a24b", "#8f6f1f", "#0c0c0d"]],
    ["carbon", "Carbon ember", "Steel, one orange", ["#ff6b2c", "#454c52", "#dadde0"]],
  ];
  const appearance = `<div class="card"><h2>Appearance</h2>
    <div class="looks">${LOOKS.map(([id, name, desc, c]) => `<button class="look" data-look="${id}" aria-pressed="${ap.look === id}">
      <span class="sw" style="background:${c[2]}"><i style="background:${c[0]};height:60%"></i><i style="background:${c[1]};height:100%"></i><i style="background:${c[0]};height:35%"></i></span>
      <b>${name}</b><span class="d">${desc}</span></button>`).join("")}</div>
    <div class="seg-ctl" role="group" aria-label="Colour mode">${[["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]].map(([m, l]) => `<button data-mode="${m}" aria-pressed="${ap.mode === m}">${l}</button>`).join("")}</div></div>`;

  const pace = st.plan ? `<div class="card"><h2>Pace</h2><p class="muted small">Used for the on-track line and time estimates.</p>
    <div class="row"><label class="f">Plan start<input type="date" id="pace-start" value="${esc(st.pace.start)}"></label>
      <label class="f">Hours per week<input type="number" id="pace-hpw" min="1" max="60" value="${st.pace.hoursPerWeek}" style="width:100px"></label>
      <label class="f">Default minutes per task<input type="number" id="def-min" min="5" max="480" step="5" value="${st.settings.defaultMinutes}" style="width:120px"></label></div></div>` : "";

  const reminders = `<div class="card"><h2>Reminders</h2>
    <p class="muted small">If you haven't ticked anything by these times, you get a nudge naming your next task. Works while the app is open; add push below for when it's closed.</p>
    <label class="row"><input type="checkbox" id="rem-on" ${r.enabled ? "checked" : ""}> Remind me twice a day</label>
    <label class="row" style="margin-top:6px"><input type="checkbox" id="rem-wk" ${r.skipWeekends ? "checked" : ""}> Skip weekends (they won't break your streak)</label>
    <div class="row"><div class="field"><label for="t1">Morning</label><input type="time" id="t1" value="${esc(r.times[0])}"></div>
      <div class="field"><label for="t2">Evening</label><input type="time" id="t2" value="${esc(r.times[1])}"></div></div>
    <div class="row"><button class="btn" data-act="perm">${perm === "granted" ? "Browser notifications on" : perm === "denied" ? "Blocked in browser settings" : perm === "unsupported" ? "Not supported here" : "Allow browser notifications"}</button>
      <button class="btn" data-act="test-local">Send test</button><button class="btn" data-act="snooze">Snooze until tomorrow</button></div></div>
  <div class="card"><h2>Push when the app is closed (optional)</h2>
    <p class="muted small">Uses free <a href="https://ntfy.sh" target="_blank" rel="noopener noreferrer">ntfy.sh</a>. Install the ntfy app, subscribe to your private topic, and reminders are scheduled for the next 3 days. Making progress cancels that day's reminders.</p>
    <div class="field"><label>Your private topic (treat it like a password)</label>${r.ntfyTopic ? `<code>${esc(r.ntfyTopic)}</code>` : '<span class="faint small">Not created yet</span>'}</div>
    <div class="row"><button class="btn" data-act="topic">${r.ntfyTopic ? "Regenerate topic" : "Create topic"}</button>
      ${r.ntfyTopic ? '<button class="btn" data-act="test-ntfy">Send test push</button><button class="btn" data-act="sync-ntfy">Reschedule now</button>' : ""}</div></div>`;

  const sync = `<div class="card"><h2>Sync across devices</h2>
    <p class="muted small">Stores your progress in one private GitHub Gist that only your token can open. Create a <a href="https://github.com/settings/tokens/new?scopes=gist&description=AI%20Learning%20Tracker" target="_blank" rel="noopener noreferrer">classic token with only the gist scope</a>, paste it on each device, and they stay in step. The token is kept in this browser only, so use it on devices you trust.</p>
    <label class="row"><input type="checkbox" id="sync-on" ${sy.enabled ? "checked" : ""}> Sync with GitHub Gist</label>
    <label class="f">Token<input type="password" id="sync-token" autocomplete="off" placeholder="${sy.token ? "Saved. Paste a new one to replace." : "ghp_..."}"></label>
    <div class="row"><button class="btn" data-act="sync-now">Sync now</button>
      <span class="small ${sy.error ? "" : "muted"}" style="${sy.error ? "color:#d0453a" : ""}">${sy.error ? esc(sy.error) : sy.lastSync ? "Last synced " + new Date(sy.lastSync).toLocaleString() : "Not synced yet"}</span></div></div>`;

  const cal = st.plan ? `<div class="card"><h2>Study blocks in your calendar</h2>
    <p class="muted small">Downloads a calendar file with a repeating weekly block and a 10 minute heads-up. Import it into Google, Outlook or Apple Calendar.</p>
    <div class="row" id="cal-days">${[["Mon", 1], ["Tue", 2], ["Wed", 3], ["Thu", 4], ["Fri", 5], ["Sat", 6], ["Sun", 0]].map(([l, v]) => `<label class="row" style="gap:4px"><input type="checkbox" value="${v}" ${[1, 3, 5].includes(v) ? "checked" : ""}>${l}</label>`).join("")}</div>
    <div class="row"><label class="f">Start time<input type="time" id="cal-time" value="19:30"></label>
      <label class="f">Minutes<input type="number" id="cal-min" value="45" min="15" max="240" step="15" style="width:90px"></label>
      <label class="f">Weeks<input type="number" id="cal-weeks" value="${totalWeeks()}" min="1" max="52" style="width:90px"></label></div>
    <button class="btn" data-act="export-ics">Download calendar file</button></div>` : "";

  const data = `<div class="card"><h2>Plan and data</h2>
    <div class="row"><button class="btn primary" data-act="pick">Import new plan</button>
      <button class="btn" data-act="export-json">Export backup</button><button class="btn danger" data-act="reset">Reset everything</button></div>
    <p class="small faint">Data lives in this browser${sy.enabled ? " and your Gist" : ""}. Export a backup any time.</p></div>`;
  return appearance + pace + reminders + sync + cal + data;
}
