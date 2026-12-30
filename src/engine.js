export const MIN_WORD = 3;
export const MAX_WORD = 6;
export const SPARE_TILES = 1;

export const VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1,
  J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1,
  S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

export function letterScore(letter, doubleLetter) {
  const base = VALUES[letter] ?? 0;
  return letter === doubleLetter ? base * 2 : base;
}

/** Letters double first, then the chosen word. Empty blanks ("") score 0. */
export function scoreRows(rows, doubleLetter, doubleWord) {
  const rowScores = rows.map((letters, index) => {
    const raw = letters.reduce((sum, letter) => sum + letterScore(letter, doubleLetter), 0);
    return index === doubleWord ? raw * 2 : raw;
  });
  return { rowScores, total: rowScores.reduce((sum, n) => sum + n, 0) };
}

export function parseDictionary(text) {
  const words = text.split(/\s+/).map((word) => word.toUpperCase());
  return new Set(words.filter((word) => word.length >= MIN_WORD && word.length <= MAX_WORD));
}

/** 3 stars for the best score, 2 for at least 85% of it, otherwise 1. */
export function starsFor(score, best) {
  if (score >= best) return 3;
  return score >= best * 0.85 ? 2 : 1;
}

/**
 * The next single move toward whichever best answer is closest to the board.
 * `rows` holds letters, with "" for a blank. Returns null at the best score.
 */
export function nextHint(rows, doubleLetter, doubleWord, best) {
  const matches = (answer) =>
    answer.words.reduce((n, word, r) => n + [...word].filter((letter, c) => rows[r][c] === letter).length, 0) * 10 +
    (answer.doubleLetter === doubleLetter ? 1 : 0) +
    (answer.doubleWord === doubleWord ? 1 : 0);
  const answer = best.reduce((a, b) => (matches(b) > matches(a) ? b : a));
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < rows[row].length; col++) {
      const letter = answer.words[row][col];
      if (rows[row][col] !== letter) return { type: "tile", row, col, letter, answer };
    }
  }
  if (answer.doubleLetter !== doubleLetter) return { type: "letter", letter: answer.doubleLetter };
  if (answer.doubleWord !== doubleWord) return { type: "word", row: answer.doubleWord };
  return null;
}

/** The player's local date as a whole number of days, so day + 1 is always tomorrow. */
export function dayNumber(date = new Date()) {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

/** Read a puzzle code: the tiles, then the length of the first word. One tile is always spare. */
export function readPuzzle(code) {
  const tiles = code.slice(0, -1);
  const first = Number(code.at(-1));
  return { tiles, lengths: [first, tiles.length - SPARE_TILES - first] };
}
