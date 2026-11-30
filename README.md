# AI Learning Tracker

Drop in a learning-plan PDF, see it as a dashboard, tick tasks off, and get reminded twice a day if you haven't made progress. Static site: no build, no backend. See [SPEC.md](SPEC.md) for the design.

## Run locally

```bash
python3 -m http.server 8765
```

Open http://localhost:8765, click **Load sample plan** (or drop your own PDF).

## Deploy to GitHub Pages

1. Create a GitHub repo and push this folder to `main`.
2. Repo **Settings → Pages → Build and deployment**: Source = *Deploy from a branch*, Branch = `main`, folder `/ (root)`.
3. After a minute the app is live at `https://<you>.github.io/<repo>/`. Open it on your phone and use **Add to Home Screen** to install it.

## Plan PDF format

```
Phase 1: Foundations (Weeks 1-3)
Week 1: How LLMs work
[ ] Watch: Intro to LLMs (Karpathy)      <- link the text, or paste a URL on the line
- Any bullet (•, -, *, 1.) also works
```

`.md`, `.txt` and `.json` (an export from the app) import too. Re-importing an edited plan keeps ticks for tasks whose text is unchanged.

Regenerate the sample 16-week plan (edit `PLAN` in the script first if you like):

```bash
pip install reportlab
python3 tools/make_plan_pdf.py sample/plan.pdf
```

The sample plan has 106 tasks, 64 with direct links: 28 YouTube videos (each checked against YouTube's title and channel) and 36 blogs, docs, courses and papers (each checked to load). Edit the `V` (videos) and `U` (reading) tables in the script to change them.

## Looks

**Aurora** (frosted glass) is the default. In **Settings → Appearance** you can switch to **Swiss**, **Soft pop**, **Orbit**, **Blush linen**, **Obsidian brass** or **Carbon ember**, and choose Auto, Light or Dark. The choice is saved in your browser. The other looks load their fonts from Google Fonts only when you pick them.

## Features

- **Task options (the ⋯ button on each task):** edit the text, set minutes, add a proof link (repo, demo, post), write notes, skip or restore the task. Use **+ Add task** under any week to add your own.
- **Pace:** an on-track line using your start date and hours per week, an estimated finish date, and a **Shift plan to today** button when you fall behind. Minutes are read from task text like `(~1h)` or `45 min`, otherwise guessed by verb, and are editable.
- **Weekly review:** appears from Friday evening. Shows what you finished and what slipped, and saves one thing to change next week.
- **Phase milestones, rest days, portfolio:** a card when a phase is finished, a "Take today off" button that keeps your streak, and a portfolio of proof links in Overview.
- **Exports:** summary (`.md`), backup (`.json`) and a repeating study-block calendar file (`.ics`).
- **Sync across devices (optional):** Settings → Sync. Create a classic GitHub token with only the `gist` scope, paste it on each device, and progress, notes and edits stay in step through one private Gist. The token is kept in that browser's storage only.

## Reminders

- **Settings → Remind me twice a day** turns on browser notifications (default 09:00 and 18:00). They fire only if nothing is ticked that day, and only while the app is open or installed and running.
- **Push when closed (optional):** in Settings, create a topic, install the [ntfy](https://ntfy.sh) app, and subscribe to that topic. The app schedules the next 3 days of reminders with ntfy, and ticking a task cancels and reschedules them, so you only hear from it on days you've done nothing. The topic is a secret: anyone who knows it can read your reminders.

## Data

Everything is in your browser's `localStorage`. Use **Export backup** to move to another device (import the JSON file on the other device).
