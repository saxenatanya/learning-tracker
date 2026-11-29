// Pace, weekly review, milestones, and exports (summary markdown, calendar .ics).
import * as store from "./store.js";

const DAY = 86400000;
const parseDay = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const weeksOf = () => (store.get().plan ? store.get().plan.phases.flatMap((p) => p.weeks) : []);

// ---------- pace ----------
function counts() { return weeksOf().map((w) => store.active(w.tasks).length); }

function expectedAt(weeksElapsed) {
  const c = counts();
  const whole = Math.min(Math.floor(weeksElapsed), c.length);
  let n = c.slice(0, whole).reduce((a, b) => a + b, 0);
  if (whole < c.length) n += (weeksElapsed - whole) * c[whole];
  return n;
}

export function pace(today = new Date()) {
  const st = store.get();
  if (!st.plan || !st.pace.start) return null;
  const elapsed = Math.max(0, (today - parseDay(st.pace.start)) / (7 * DAY));
  const all = store.allTasks();
  const expected = expectedAt(elapsed);
  const actual = all.filter((t) => st.done[t.id]).length;
  const diff = Math.round(actual - expected);
  const remaining = all.filter((t) => !st.done[t.id]);
  const remMin = remaining.reduce((a, t) => a + store.minutesOf(t), 0);
  const hpw = st.pace.hoursPerWeek || 8;
  const eta = new Date(today.getTime() + (remMin / 60 / hpw) * 7 * DAY);
  const avgMin = remaining.length ? remMin / remaining.length : 0;
  const status = diff >= 1 ? "ahead" : diff <= -1 ? "behind" : "on";
  return { status, diff, expected, actual, remMin, hpw, eta, behindMin: status === "behind" ? Math.round(-diff * avgMin) : 0, weekFloat: elapsed };
}

// Move the start date so the plan expects exactly what you have done today.
export function shiftPace(today = new Date()) {
  const actual = store.allTasks().filter((t) => store.get().done[t.id]).length;
  const c = counts();
  let acc = 0, w = c.length;
  for (let i = 0; i < c.length; i++) {
    if (actual <= acc + c[i]) { w = i + (c[i] ? (actual - acc) / c[i] : 0); break; }
    acc += c[i];
  }
  const start = new Date(today.getTime() - w * 7 * DAY);
  store.updatePace({ start: store.dayKey(start) });
}

export const fmtMin = (m) => (m >= 90 ? `${Math.round((m / 60) * 10) / 10}h` : `${Math.round(m)} min`);

// ---------- weekly review ----------
export function weekReview(weekKey = store.mondayKey()) {
  const st = store.get(), start = parseDay(weekKey), end = new Date(start.getTime() + 7 * DAY);
  const all = store.allTasks();
  const inWeek = (iso) => { const t = new Date(iso); return t >= new Date(start.getTime() - 12 * 3600000) && t < new Date(end.getTime() - 12 * 3600000); };
  const done = all.filter((t) => st.done[t.id] && inWeek(st.done[t.id]));
  const days = new Set(done.map((t) => store.dayKey(st.done[t.id])));
  const elapsedAtEnd = st.pace.start ? Math.max(0, (Math.min(end, new Date()) - parseDay(st.pace.start)) / (7 * DAY)) : 0;
  const shouldHave = Math.floor(expectedAt(elapsedAtEnd) + 0.001);
  const slipped = all.slice(0, shouldHave).filter((t) => !st.done[t.id]);
  return {
    weekKey, done, days: days.size, minutes: done.reduce((a, t) => a + store.minutesOf(t), 0), slipped,
    saved: st.reviews[weekKey] || null,
    rests: [...Array(7)].filter((_, i) => st.rest[store.dayKey(new Date(start.getTime() + i * DAY))]?.on).length,
  };
}
// Show the review prompt from Friday evening to Monday, until it has been saved.
export function reviewDue(now = new Date()) {
  const wd = now.getDay();
  const key = store.mondayKey(now);
  if (store.get().reviews[key]) return null;
  if (wd === 5 && now.getHours() >= 16 || wd === 6 || wd === 0) return key;
  if (wd === 1) { const prev = store.mondayKey(new Date(now.getTime() - 7 * DAY)); return store.get().reviews[prev] ? null : prev; }
  return null;
}

// ---------- milestones ----------
export function completedPhases() {
  const st = store.get();
  return (st.plan ? st.plan.phases : []).map((p) => {
    const tasks = store.active(p.weeks.flatMap((w) => w.tasks));
    if (!tasks.length || !tasks.every((t) => st.done[t.id])) return null;
    const times = tasks.map((t) => new Date(st.done[t.id]).getTime());
    const first = Math.min(...times), last = Math.max(...times);
    return { phase: p, tasks: tasks.length, days: Math.max(1, Math.round((last - first) / DAY) + 1), minutes: tasks.reduce((a, t) => a + store.minutesOf(t), 0), at: last };
  }).filter(Boolean);
}
export const pendingMilestone = () => completedPhases().find((m) => !store.get().seen[m.phase.id]) || null;

// ---------- exports ----------
export function summaryMarkdown() {
  const st = store.get(), o = store.overallProgress();
  const L = [`# ${st.plan.title}`, "", `Progress: ${o.done}/${o.total} tasks (${o.pct}%) · streak ${store.streak()} days`, `Exported ${store.dayKey()}`, ""];
  for (const p of st.plan.phases) {
    const pp = store.phaseProgress(p);
    L.push(`## ${p.title} (${pp.pct}%)`, "");
    for (const w of p.weeks) {
      L.push(`### Week ${w.n}: ${w.title}`);
      for (const t of w.tasks) {
        const tick = t.skipped ? "[-]" : st.done[t.id] ? "[x]" : "[ ]";
        const when = st.done[t.id] ? ` (${store.dayKey(st.done[t.id])})` : "";
        L.push(`- ${tick} ${t.text}${t.skipped ? " (skipped)" : when}`);
        if (st.proofs[t.id]?.url) L.push(`  - Proof: ${st.proofs[t.id].url}`);
        if (st.notes[t.id]?.text) L.push(`  - Notes: ${st.notes[t.id].text.replace(/\n+/g, " ")}`);
      }
      L.push("");
    }
  }
  const rv = Object.entries(st.reviews).sort();
  if (rv.length) { L.push("## Weekly reviews", ""); rv.forEach(([k, v]) => L.push(`- Week of ${k}: ${v.change || "(no change noted)"}`)); }
  return L.join("\n");
}

const icsEsc = (s) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
const pad = (n) => String(n).padStart(2, "0");
const icsLocal = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const DOW = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

// Weekly recurring study blocks. days: [0..6] (0 = Sunday), time "HH:MM".
export function studyIcs({ days, time, minutes, weeks }) {
  const [h, m] = time.split(":").map(Number), stamp = icsLocal(new Date());
  const ev = days.map((wd) => {
    const s = new Date(); s.setHours(h, m, 0, 0);
    s.setDate(s.getDate() + ((wd - s.getDay() + 7) % 7));
    if (s < new Date()) s.setDate(s.getDate() + 7);
    const e = new Date(s.getTime() + minutes * 60000);
    return ["BEGIN:VEVENT", `UID:ailt-${wd}-${stamp}@ai-learning-tracker`, `DTSTAMP:${stamp}`, `DTSTART:${icsLocal(s)}`, `DTEND:${icsLocal(e)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${weeks};BYDAY=${DOW[wd]}`, `SUMMARY:${icsEsc("AI learning block")}`,
      `DESCRIPTION:${icsEsc("Open the AI Learning Tracker and do the next task.")}`,
      "BEGIN:VALARM", "TRIGGER:-PT10M", "ACTION:DISPLAY", "DESCRIPTION:Learning block starts soon", "END:VALARM", "END:VEVENT"].join("\r\n");
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AI Learning Tracker//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\r\n");
}

export function download(name, text, type = "text/plain") {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
