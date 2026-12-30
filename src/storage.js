// Each day's rounds and the streak, kept on this device. Everything still works when storage is blocked or full.
const KEY = "doubles-daily";
const GUIDE = 2; // goes up when the rules change, so everyone sees the guide once more

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === "object") {
      return {
        days: saved.days && typeof saved.days === "object" ? saved.days : {},
        finished: Array.isArray(saved.finished) ? saved.finished.filter(Number.isInteger) : [],
        seenGuide: saved.seenGuide === GUIDE ? GUIDE : 0,
      };
    }
  } catch {
    // Blocked or damaged storage: start fresh.
  }
  return { days: {}, finished: [], seenGuide: 0 };
}

let saved = load();
// Another tab may have played on.
addEventListener("storage", (event) => {
  if (event.key === KEY) saved = load();
});

function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Keep playing without saving.
  }
}

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The order this player meets the day's rounds in. Picked at random once, then kept. */
export function orderFor(day) {
  const order = saved.days[day]?.order;
  if (Array.isArray(order) && [...order].sort().join() === "0,1,2") return order;
  saved.days[day] = { order: shuffled([0, 1, 2]), rounds: {} };
  store();
  return saved.days[day].order;
}

/** What we know about one round. `day` is a day number, or "practice". Ignored if its puzzle has been rewritten since. */
function savedRound(day, index, code) {
  const round = saved.days[day]?.rounds?.[index];
  return round?.code === code ? round : {};
}

export function saveRound(day, index, code, changes) {
  if (!saved.days[day] || typeof saved.days[day] !== "object") saved.days[day] = {};
  const record = saved.days[day];
  record.rounds = { ...record.rounds, [index]: { ...savedRound(day, index, code), ...changes, code } };
  store();
}

/** The final result of a round, or null while it is still to play. */
export function resultOf(day, index, code) {
  const { result } = savedRound(day, index, code);
  return Array.isArray(result?.words) && result.words.length === 2 && Number.isFinite(result.score) ? result : null;
}

/** The most stars ever earned on a practice puzzle. */
export const topStars = (day, index, code) => savedRound(day, index, code).top ?? 0;

/** The board as it was left, or null if there is none or it doesn't fit the puzzle. */
export function boardOf(day, index, { code, tiles, lengths }) {
  const { board } = savedRound(day, index, code);
  if (!Array.isArray(board?.rows) || board.rows.length !== lengths.length) return null;
  if (!board.rows.every((row, r) => Array.isArray(row) && row.length === lengths[r])) return null;
  const used = board.rows.flat().filter((id) => id !== null);
  const valid = used.every((id) => Number.isInteger(id) && id >= 0 && id < tiles.length);
  return valid && new Set(used).size === used.length ? board : null;
}

/* ---------- Streak ---------- */

export function finishDay(day) {
  if (saved.finished.includes(day)) return;
  saved.finished.push(day);
  store();
}

export const isFinished = (day) => saved.finished.includes(day);

/** Days in a row. Today doesn't break it until the day is over. */
export function streakOn(day) {
  const done = new Set(saved.finished);
  let count = 0;
  for (let d = done.has(day) ? day : day - 1; done.has(d); d--) count += 1;
  return count;
}

export const hasSeenGuide = () => saved.seenGuide === GUIDE;

export function markGuideSeen() {
  saved.seenGuide = GUIDE;
  store();
}
