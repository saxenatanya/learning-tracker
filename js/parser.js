// Turns a PDF / markdown / text / JSON file into a plan object.
// Plan: { title, importedAt, phases: [{ id, title, weeks: [{ id, n, title, tasks: [{ id, text, url, links }] }] }] }

const PHASE_RE = /^phase\s*(\d+)\s*[:\-–—.]?\s*(.*)$/i;
const WEEK_RE = /^weeks?\s*(\d+)\s*[:\-–—.]?\s*(.*)$/i;
const TASK_RE = /^(\[[ xX]?\]|☐|☑|□|▢|•|●|▪|◦|‣|-|\*|–|\d+[.)])\s+(.*)$/;
const NOISE_RE = /^(page\s*)?\d+(\s*(\/|of)\s*\d+)?$/i;
const URL_RE = /https?:\/\/[^\s)>\]]+/g;
const MD_LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;

export function hash(str) {
  let h = 5381;
  const s = str.toLowerCase().replace(/\s+/g, " ").trim();
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

// Minutes from the text: "(~1h)", "3.5h", "45 min". Otherwise a rough guess by verb; 0 means "use the default".
export function estimateMinutes(text) {
  let m = text.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\b/i);
  if (m) return Math.round(parseFloat(m[1]) * 60);
  m = text.match(/(\d+)\s*(?:min|mins|minutes?)\b/i);
  if (m) return parseInt(m[1], 10);
  if (/^(build|deploy|implement|design|add|set up|setup|choose)\b/i.test(text)) return 120;
  if (/^(watch|read|optional)\b/i.test(text)) return 45;
  if (/^(write|experiment|compare|review|test|do)\b/i.test(text)) return 60;
  return 0;
}

const clean = (s) => s.replace(/\s+/g, " ").trim();
const trimUrl = (u) => u.replace(/[.,;:!?]+$/, "");

export function parseLines(lines, fallbackTitle = "Learning plan") {
  let title = "";
  const phases = [];
  let phase = null, week = null, task = null, weekCounter = 0;

  const ensurePhase = (t = "Plan") => {
    if (!phase) { phase = { id: `p${phases.length + 1}`, title: t, weeks: [] }; phases.push(phase); }
    return phase;
  };
  const ensureWeek = () => {
    ensurePhase();
    if (!week) {
      weekCounter += 1;
      week = { id: `w${weekCounter}`, n: weekCounter, title: "General", tasks: [] };
      phase.weeks.push(week);
    }
    return week;
  };
  const addLinks = (t, links) => {
    for (const l of links) if (!t.links.includes(l)) t.links.push(l);
  };

  for (const raw of lines) {
    let text = clean(raw.text || "");
    const links = [...(raw.links || [])];
    if (!text || NOISE_RE.test(text)) continue;

    // markdown links -> text + link
    text = text.replace(MD_LINK_RE, (_, label, url) => { links.push(url); return label; });
    // raw urls -> link (strip from text)
    text = text.replace(URL_RE, (u) => { links.push(trimUrl(u)); return ""; });
    text = clean(text);

    let m;
    if ((m = text.match(PHASE_RE))) {
      phase = { id: `p${phases.length + 1}`, title: clean(`Phase ${m[1]}: ${m[2]}`).replace(/:\s*$/, ""), weeks: [] };
      phases.push(phase); week = null; task = null; continue;
    }
    if ((m = text.match(WEEK_RE))) {
      ensurePhase();
      weekCounter = parseInt(m[1], 10);
      week = { id: `w${weekCounter}`, n: weekCounter, title: clean(m[2]) || `Week ${weekCounter}`, tasks: [] };
      phase.weeks.push(week); task = null; continue;
    }
    if ((m = text.match(TASK_RE))) {
      const w = ensureWeek();
      task = { id: "", text: clean(m[2]), links: [], url: "" };
      addLinks(task, links);
      w.tasks.push(task); continue;
    }
    if (task) { // wrapped continuation of previous task
      task.text = clean(`${task.text} ${text}`);
      addLinks(task, links); continue;
    }
    if (!title && !phase) { title = text; continue; }
  }

  // finalise ids and primary url
  const seen = new Map();
  let total = 0;
  for (const p of phases) {
    p.weeks = p.weeks.filter((w) => w.tasks.length);
    for (const w of p.weeks) for (const t of w.tasks) {
      const base = `w${w.n}-${hash(t.text)}`;
      const k = (seen.get(base) || 0) + 1; seen.set(base, k);
      t.id = k > 1 ? `${base}-${k}` : base;
      t.url = t.links[0] || "";
      t.minutes = estimateMinutes(t.text);
      total += 1;
    }
  }
  const kept = phases.filter((p) => p.weeks.length);
  if (!total) {
    throw new Error("No tasks found. Start task lines with [ ], •, - or 1. and put them under 'Week N' headings.");
  }
  return { title: title || fallbackTitle, importedAt: new Date().toISOString(), phases: kept };
}

async function pdfToLines(file) {
  const pdfjs = window.pdfjsLib;
  if (!pdfjs) throw new Error("PDF reader failed to load. Check your connection and reload.");
  const data = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data }).promise;
  const out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const annots = (await page.getAnnotations()).filter((a) => a.subtype === "Link" && a.url);
    const items = content.items.filter((i) => i.str !== undefined && (i.str.trim() || i.width));
    items.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]);
    const rows = [];
    for (const it of items) {
      const y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) < 3);
      if (!row) { row = { y, items: [] }; rows.push(row); }
      row.items.push(it);
    }
    rows.sort((a, b) => b.y - a.y);
    for (const row of rows) {
      row.items.sort((a, b) => a.transform[4] - b.transform[4]);
      let text = "", prevEnd = null;
      for (const it of row.items) {
        const x = it.transform[4];
        if (prevEnd !== null && x - prevEnd > 1 && !text.endsWith(" ") && !it.str.startsWith(" ")) text += " ";
        text += it.str;
        prevEnd = x + (it.width || 0);
      }
      const links = [...new Set(
        annots.filter((a) => row.y >= a.rect[1] - 3 && row.y <= a.rect[3] + 3).map((a) => a.url)
      )];
      out.push({ text, links });
    }
  }
  return out;
}

export async function parseFile(file) {
  const name = file.name || "plan";
  const base = name.replace(/\.[^.]+$/, "");
  const lower = name.toLowerCase();
  if (lower.endsWith(".json")) {
    const obj = JSON.parse(await file.text());
    const plan = obj.plan || obj;
    if (!plan.phases) throw new Error("This JSON isn't a plan or an export from the tracker.");
    return { plan, done: obj.done || null, raw: obj };
  }
  let lines;
  if (lower.endsWith(".pdf") || file.type === "application/pdf") lines = await pdfToLines(file);
  else lines = (await file.text()).split(/\r?\n/).map((text) => ({ text, links: [] }));
  return { plan: parseLines(lines, base), done: null };
}

export function planStats(plan) {
  let weeks = 0, tasks = 0;
  for (const p of plan.phases) for (const w of p.weeks) { weeks += 1; tasks += w.tasks.length; }
  return { phases: plan.phases.length, weeks, tasks };
}
