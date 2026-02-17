/* BusyMeter™
   Local-only availability logger with stats + export/import.
   No excuses. No backend. Just vibes.
*/

const KEY = "busymeter_availability_v1";

const form = document.getElementById("availForm");
const dateEl = document.getElementById("date");
const startEl = document.getElementById("start");
const endEl = document.getElementById("end");
const noteEl = document.getElementById("note");

const tbody = document.getElementById("tbody");
const statsEl = document.getElementById("stats");
const quoteEl = document.getElementById("quote");

const workingBtn = document.getElementById("workingBtn");
const clearBtn = document.getElementById("clearBtn");
const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
}

function save(items) {
  localStorage.setItem(KEY, JSON.stringify(items));
}

function pad(n){ return String(n).padStart(2, "0"); }

function toMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function hoursBetween(start, end) {
  const s = toMinutes(start);
  const e = toMinutes(end);
  const diff = e - s;
  return diff > 0 ? diff / 60 : 0;
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

function nowTime() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function removeById(items, id) {
  return items.filter(x => x.id !== id);
}

function keywordExcuse(note="") {
  const n = note.toLowerCase();
  const excuses = [
    { key: "work", words: ["work", "working", "shift", "job", "overtime", "meeting"] },
    { key: "tired", words: ["tired", "sleep", "exhausted"] },
    { key: "family", words: ["family", "parents", "cousin", "uncle", "aunt"] },
    { key: "weather", words: ["weather", "wind", "rain", "ice", "turbulence"] },
    { key: "money", words: ["money", "broke", "budget", "expensive"] },
    { key: "soon", words: ["soon", "later", "next week", "next month", "tomorrow"] },
  ];

  for (const ex of excuses) {
    if (ex.words.some(w => n.includes(w))) return ex.key;
  }
  return "mystery";
}

function mostCommonExcuse(items) {
  const counts = {};
  for (const it of items) {
    const k = keywordExcuse(it.note);
    counts[k] = (counts[k] ?? 0) + 1;
  }
  let best = { k: "none", v: 0 };
  for (const [k, v] of Object.entries(counts)) {
    if (v > best.v) best = { k, v };
  }
  return best.k;
}

function daysSince(dateISO) {
  const a = new Date(dateISO + "T00:00:00");
  const b = new Date();
  const diff = b - a;
  return Math.floor(diff / (1000*60*60*24));
}

function render() {
  const items = load().sort((a,b) => (a.date + a.start).localeCompare(b.date + b.start));
  tbody.innerHTML = "";

  for (const it of items) {
    const tr = document.createElement("tr");
    const hrs = hoursBetween(it.start, it.end);

    tr.innerHTML = `
      <td>${it.date}</td>
      <td>${it.start}</td>
      <td>${it.end}</td>
      <td>${hrs.toFixed(2)}</td>
      <td>${escapeHtml(it.note ?? "")}</td>
      <td><button class="secondary" data-del="${it.id}">Delete</button></td>
    `;
    tbody.appendChild(tr);
  }

  tbody.querySelectorAll("button[data-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del");
      const updated = removeById(load(), id);
      save(updated);
      render();
    });
  });

  renderStats(items);
}

function renderStats(items) {
  const totalHours = items.reduce((sum, it) => sum + hoursBetween(it.start, it.end), 0);

  const last = items.length ? items[items.length - 1] : null;
  const days = last ? daysSince(last.date) : null;

  // Busy Score:
  // higher if few entries, short total hours, and last entry was long ago
  const scarcity = items.length ? Math.max(0, 12 - items.length) : 12;
  const shortness = Math.max(0, 20 - totalHours); // "expected" 20 hrs logged
  const recency = days === null ? 14 : Math.min(14, days);
  const busyScore = Math.round((scarcity*3 + shortness + recency*2));

  const excuse = mostCommonExcuse(items);

  const nextAvail = items.find(it => it.date >= todayISO()) ?? null;

  statsEl.innerHTML = `
    <div class="stat">
      <div class="k">Logged “free” hours</div>
      <div class="v">${totalHours.toFixed(2)}</div>
    </div>
  `;

}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const date = dateEl.value;
  const start = startEl.value;
  const end = endEl.value;
  const note = noteEl.value.trim();

  const hrs = hoursBetween(start, end);
  if (hrs <= 0) {
    alert("End time must be after start time. Even busy people have linear time.");
    return;
  }

  const items = load();
  items.push({
    id: crypto.randomUUID(),
    date,
    start,
    end,
    note,
    createdAt: new Date().toISOString()
  });
  save(items);

  noteEl.value = "";
  render();
});

workingBtn.addEventListener("click", () => {
  // Funny autofill
  const excuses = [
    "I’m working 😭",
    "Picked up a shift last minute (again)",
    "Meeting ran late, you know how it is",
    "Work called… I answered… unfortunately",
    "I’m free soon™ (define soon)",
  ];

  if (!dateEl.value) dateEl.value = todayISO();
  if (!startEl.value) startEl.value = nowTime();
  if (!endEl.value) {
    // default end = start + 1 hour
    const m = toMinutes(startEl.value || nowTime()) + 60;
    endEl.value = `${pad(Math.floor(m/60)%24)}:${pad(m%60)}`;
  }
  noteEl.value = excuses[Math.floor(Math.random() * excuses.length)];
  noteEl.focus();
});

clearBtn.addEventListener("click", () => {
  if (confirm("Clear ALL entries? This will erase historical evidence.")) {
    save([]);
    render();
  }
});

exportBtn.addEventListener("click", () => {
  const data = load();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "busymeter-export.json";
  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
});

importInput.addEventListener("change", async () => {
  const file = importInput.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);

    if (!Array.isArray(parsed)) throw new Error("Invalid JSON format: expected an array.");
    // minimal validation
    const cleaned = parsed
      .filter(x => x && x.date && x.start && x.end)
      .map(x => ({
        id: x.id || crypto.randomUUID(),
        date: x.date,
        start: x.start,
        end: x.end,
        note: x.note || "",
        createdAt: x.createdAt || new Date().toISOString()
      }));

    const merged = [...load(), ...cleaned];
    save(merged);
    render();
    alert("Imported! Accountability restored.");
  } catch (err) {
    alert("Import failed: " + err.message);
  } finally {
    importInput.value = "";
  }
});

(function init(){
  // Set defaults for convenience
  dateEl.value = todayISO();
  startEl.value = "10:00";
  endEl.value = "11:00";
  render();
})();
