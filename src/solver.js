// Works out the best answers for a puzzle. The game and the puzzle scripts share it.
import { scoreRows } from "./engine.js";

function countLetters(text) {
  const counts = {};
  for (const letter of text) counts[letter] = (counts[letter] || 0) + 1;
  return counts;
}

function fits(word, available) {
  const need = countLetters(word);
  return Object.keys(need).every((letter) => need[letter] <= (available[letter] || 0));
}

/** Every pair of words, in blank order, that the tiles can spell. */
export function allPairs(tiles, [firstLength, secondLength], words) {
  const available = countLetters(tiles);
  const usable = [];
  for (const word of words) {
    if ((word.length === firstLength || word.length === secondLength) && fits(word, available)) usable.push(word);
  }
  const seconds = usable.filter((word) => word.length === secondLength);
  return usable
    .filter((word) => word.length === firstLength)
    .flatMap((first) => seconds.filter((second) => fits(first + second, available)).map((second) => [first, second]));
}

/** The top score and every way to reach it. */
export function solve({ tiles, lengths }, words) {
  let score = 0;
  let best = [];
  for (const pair of allPairs(tiles, lengths, words)) {
    const rows = pair.map((word) => [...word]);
    for (const doubleLetter of new Set(pair.join(""))) {
      for (const doubleWord of [0, 1]) {
        const { total } = scoreRows(rows, doubleLetter, doubleWord);
        if (total < score) continue;
        if (total > score) best = [];
        score = total;
        best.push({ words: pair, doubleLetter, doubleWord });
      }
    }
  }
  return { score, best };
}
