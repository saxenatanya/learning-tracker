# AI Learning Tracker: Spec

Status: v1 draft · Owner: Tanya · Hosting: GitHub Pages (static, no backend)

## 1. Problem

I have a 16-week plan for becoming an AI engineer, delivered as a PDF with weekly tasks and video/doc links. A PDF can't track progress or nag me. I want a small web app where I drop in the PDF, see the plan as a clean visual dashboard, tick tasks off, and get reminded twice a day if I haven't made progress.

## 2. Goals and non-goals

**Goals**
1. Import a plan from a PDF (links included) with zero manual editing.
2. Show progress clearly: today's tasks, the whole roadmap, and an overview (ring, phases, streak, activity).
3. Tick tasks off with one click. Ticks survive re-importing an updated PDF.
4. Remind me twice a day (default 09:00 and 18:00) only if I haven't made progress that day.
5. Host on GitHub Pages: static files only, no build step, no server, no accounts.

**Non-goals (v1)**
- Multi-user, sharing or leaderboards.
- Cross-device sync (v1 is per-browser; export/import JSON is the escape hatch).
- Editing the plan in the app. The PDF is the source of truth.
- A native mobile app. It's an installable PWA instead.

## 3. Users and key flows

Single user (me), desktop and phone.

1. **First run:** empty state with a drop zone. Drop `plan.pdf`, then preview ("16 weeks, 5 phases, 78 tasks"), then confirm.
2. **Daily use:** open the app and land on **Today**: this week's tasks, the next task highlighted, links one click away. Tick a task and the ring and streak update at once.
3. **Review:** the **Roadmap** shows all phases and weeks, collapsible, with per-week progress. The **Overview** shows overall %, phase bars, streak and a 16-week activity heatmap.
4. **Reminders:** enable them in Settings. If I haven't ticked anything by 09:00 or 18:00, I get a notification: "No progress today. Next up: <task>".
5. **Plan update:** import a new PDF. Tasks match by week and text, so existing ticks are kept and new tasks appear unticked.

## 4. UI direction

Chosen from the three mockups: **A (Dashboard) + C (Focus today)** as the main experience, plus **B (Roadmap timeline)** as its own tab.

- Tabs: Today · Roadmap · Overview · Settings (bottom tab bar on phones).
- Calm, flat, light and dark via `prefers-color-scheme`. One accent colour, green for done.
- Task rows: large tap target checkbox, text, link chip (YouTube and docs get a distinct icon).
- Completing the last task of a week shows a small "Week complete" moment, with no confetti.

### Looks (added after review)

Seven selectable looks, each with light and dark: **Aurora** (default), **Swiss**, **Soft pop**, **Orbit**, **Blush linen**, **Obsidian brass** and **Carbon ember**. Picked in Settings → Appearance, with a mode switch of Auto, Light or Dark, stored in `settings.appearance` (`{ look, mode }`). Each look defines the same CSS token set, and only the Today hero differs in markup. Looks are shown in `design/looks.html`.

## 5. PDF format contract

The parser uses structure, not layout, so it works with the supplied PDF and any similar one.

| Element | Recognised pattern | Example |
|---|---|---|
| Phase | line starts with `Phase N` | `Phase 2: Core application patterns (Weeks 4–8)` |
| Week | line starts with `Week N` | `Week 4: Prompting as engineering` |
| Task | line starts with `[ ]`, `☐`, `•`, `-`, `*` or `1.` | `[ ] Watch: Intro to LLMs (Karpathy, 1h)` |
| Continuation | any other line after a task joins that task | wrapped text |
| Links | PDF link annotations on the task's line, plus raw `https://` text | clickable text or a visible URL |

Fallbacks: `.md`, `.txt` (markdown links supported) and `.json` import go through the same parser. If no tasks are found, show a clear error with the format above.

## 6. Data model (localStorage, key `ailt.v1`)

```
plan:     { title, importedAt, phases: [{ id, title, weeks: [{ id, n, title, tasks: [{ id, text, url?, links[] }] }] }] }
done:     { [taskId]: ISO timestamp }          // source of truth for progress and streaks
settings: { reminders: { enabled, times: ["09:00","18:00"], ntfyTopic?, scheduledIds[] }, theme }
```

`taskId` = `w<weekN>-<hash(normalised text)>` (with a counter suffix for duplicates), so re-imports keep ticks.

Derived: week/phase/overall %, current week (first with incomplete tasks), streak (consecutive days with at least one tick), heatmap counts.

## 7. Reminders (the hard part)

A static site has no server, so a closed browser tab can't run code. Two layers cover this:

1. **In-app and OS notifications (works with zero setup).** While the app is open or installed as a PWA and running, a 60-second timer checks the clock. If it's a reminder slot, nothing is ticked today, and the slot hasn't fired yet, it fires a Web Notification (needs one-time permission). An in-app banner shows "No progress today" after the first slot.
2. **Push when the app is closed (optional, free, no backend): [ntfy.sh](https://ntfy.sh).** Settings generates a private random topic. I subscribe to it in the ntfy phone or desktop app. Whenever I tick a task or open the app, the app:
   - cancels any pending scheduled reminders (`DELETE /<topic>/<id>`), then
   - schedules the next 09:00 and 18:00 slots for the next ~3 days using ntfy's `Delay` header, **skipping today's slots if I've already made progress today**.

   Result: if I make progress, the reminders for that day never fire. If I disappear, they fire twice a day for up to 3 days (ntfy's scheduling limit) and stop.

Trade-offs: the ntfy topic acts as a password, so treat it as a secret and don't put plan content in messages beyond the next task title. A GitHub Actions cron option was considered and rejected for v1 because it needs progress committed to the repo, which means a token in the browser.

## 8. Architecture

- Plain HTML, CSS and ES modules. No framework, no bundler, so it deploys by pushing to `main`.
- `pdf.js` (pinned version, loaded from cdnjs) runs in-browser. Files never leave the device.
- Service worker caches the app shell for offline use and handles notification clicks. Web manifest makes it installable.
- Files: `index.html`, `css/style.css`, `js/{app,parser,store,reminders}.js`, `sw.js`, `manifest.webmanifest`, `icon.svg`, `sample/plan.pdf`.

## 9. Privacy and security

- All data stays in `localStorage`. The only network calls are the pdf.js CDN load and, if enabled, ntfy.sh.
- Task text is HTML-escaped on render. Links open with `rel="noopener noreferrer"`.
- Export and import JSON in Settings for backup.

## 10. Acceptance criteria

1. Dropping the sample PDF yields the correct phase, week and task counts, with links attached to the right tasks.
2. Ticking a task updates the week %, phase %, overall ring and streak without a reload, and persists across reloads.
3. Re-importing the same PDF keeps all ticks. Importing an edited PDF keeps ticks for unchanged tasks.
4. With reminders on and nothing ticked, a notification fires at each slot. With at least one tick that day, none fire.
5. Works at 375px width and in dark mode. Passes keyboard-only use (checkbox focus and Space to toggle).
6. Deploys to GitHub Pages from the repo root with no build step.

## 11. Milestones

- **M1 (this build):** PDF import, Today/Roadmap/Overview, ticking, persistence, local reminders, ntfy scheduling, PWA, README with deploy steps.
- **M2 (built):** Gist sync, per-task notes and proof links, task editing and skipping, time estimates and pace, weekly review, phase milestones, rest days, smarter reminders, summary and calendar export.
- **Not planned:** in-app quizzes and AI plan generation (they would need an API key in the browser).
