// Boards and stars, kept on this device. Everything still works when storage is blocked or full.
const KEY = "doubles-v1";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === "object") return saved;
  } catch {
    // Blocked or damaged storage: start fresh.
  }
  return {};
}

const saved = load();

function update(puzzle, changes) {
  saved[puzzle.id] = { ...savedFor(puzzle), ...changes, tiles: puzzle.tiles };
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Keep playing without saving.
  }
}

/** What we know about a puzzle. Ignored if the puzzle has been rewritten since. */
function savedFor(puzzle) {
  const entry = saved[puzzle.id];
  return entry?.tiles === puzzle.tiles ? entry : {};
}

export function savedStars(puzzle) {
  return savedFor(puzzle).stars ?? 0;
}

export function saveStars(puzzle, stars) {
  if (stars > savedStars(puzzle)) update(puzzle, { stars });
}

export function saveBoard(puzzle, { rows, doubleLetter, doubleWord, hints }) {
  update(puzzle, { board: { rows, doubleLetter, doubleWord, hints } });
}

/** The board as it was left, or null if there is none or it doesn't fit the puzzle. */
export function savedBoard(puzzle) {
  const board = savedFor(puzzle).board;
  if (!Array.isArray(board?.rows) || board.rows.length !== puzzle.lengths.length) return null;
  if (!board.rows.every((row, r) => Array.isArray(row) && row.length === puzzle.lengths[r])) return null;
  const used = board.rows.flat().filter((id) => id !== null);
  const valid = used.every((id) => Number.isInteger(id) && id >= 0 && id < puzzle.tiles.length);
  return valid && new Set(used).size === used.length ? board : null;
}
