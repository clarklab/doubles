export const VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1,
  J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1,
  S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

export const SCORE_FORMULA =
  "Each letter scores its Scrabble value. The double letter doubles every tile of that letter, wherever those tiles sit. The double word doubles that word's score after letter doubles. If a doubled letter sits in the double word, both apply. The total is the sum of the three word scores.";

export function letterValue(letter) {
  return VALUES[letter] ?? 0;
}

export function tileScore(letter, doubleLetter) {
  const base = letterValue(letter);
  return letter === doubleLetter ? base * 2 : base;
}

export function scoreRows(rows, doubleLetter, doubleWord) {
  const rowScores = rows.map((letters, index) => {
    const raw = letters.reduce((sum, letter) => sum + (letter ? tileScore(letter, doubleLetter) : 0), 0);
    return index === doubleWord ? raw * 2 : raw;
  });
  return {
    rowScores,
    total: rowScores.reduce((sum, n) => sum + n, 0),
  };
}

export function parseDictionary(text) {
  const words = new Set();
  for (const line of text.split(/\n/)) {
    const word = line.trim().toUpperCase();
    if (word.length >= 2 && word.length <= 5) words.add(word);
  }
  return words;
}

export function isWord(dict, word) {
  return dict.has(word.toUpperCase());
}

export function uniqueLetters(tiles) {
  const seen = [];
  for (const tile of tiles) {
    if (!seen.includes(tile.letter)) seen.push(tile.letter);
  }
  return seen.sort((a, b) => letterValue(b) - letterValue(a) || a.localeCompare(b));
}

export function letterCounts(tiles) {
  const counts = {};
  for (const tile of tiles) counts[tile.letter] = (counts[tile.letter] || 0) + 1;
  return counts;
}

export function todayPuzzleIndex(date = new Date()) {
  const start = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const epoch = Date.UTC(2026, 0, 1);
  const day = Math.floor((start - epoch) / 86400000);
  return ((day % 10) + 10) % 10;
}
