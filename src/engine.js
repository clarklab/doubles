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

/**
 * The score of each word and of both together. `rows` holds letters, with "" for a blank.
 * One word can be doubled. The doubled letter counts twice only in the other word, so the two doubles compete.
 */
export function scoreRows(rows, doubleLetter, doubleWord) {
  const rowScores = rows.map((row, r) => {
    const letters = row.reduce((sum, letter) => sum + letterScore(letter, r === doubleWord ? null : doubleLetter), 0);
    return r === doubleWord ? letters * 2 : letters;
  });
  return { rowScores, total: rowScores.reduce((sum, score) => sum + score, 0) };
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

export const HINT_COST = 0.1;

/** What is left after `hints` hints. Each takes 10% of the round's full score. */
export function afterHints(score, hints) {
  return Math.round(score * (1 - HINT_COST * hints));
}

/** The best answer that has most in common with the board. `rows` holds letters, with "" for a blank. */
export function closestAnswer(rows, doubleLetter, doubleWord, best) {
  const matches = (answer) =>
    answer.words.reduce((n, word, r) => n + [...word].filter((letter, c) => rows[r][c] === letter).length, 0) * 10 +
    (answer.doubleLetter === doubleLetter ? 1 : 0) +
    (answer.doubleWord === doubleWord ? 1 : 0);
  return best.reduce((a, b) => (matches(b) > matches(a) ? b : a));
}

/** The player's local date as a whole number of days, so day + 1 is always tomorrow. */
export function dayNumber(date = new Date()) {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

/**
 * Read a puzzle code: the tiles, then the length of the first word. One tile is spare,
 * unless the code ends in "!". That is a clean sweep, where every letter has to be used.
 */
export function readPuzzle(code) {
  const sweep = code.endsWith("!");
  const [, tiles, first] = code.match(/^([A-Z]+)(\d)/);
  return { tiles, lengths: [Number(first), tiles.length - (sweep ? 0 : SPARE_TILES) - first], sweep };
}
