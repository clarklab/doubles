import fs from "node:fs";
import { MAX_WORD, MIN_WORD, parseDictionary, scoreRows } from "../src/engine.js";

export function loadDict(path) {
  return parseDictionary(fs.readFileSync(path, "utf8"));
}

function countLetters(text) {
  const counts = {};
  for (const letter of text) counts[letter] = (counts[letter] || 0) + 1;
  return counts;
}

function fits(word, available) {
  const need = countLetters(word);
  return Object.keys(need).every((letter) => need[letter] <= (available[letter] || 0));
}

/** Every pair of dictionary words, in blank order, that the tiles can spell. */
export function allPairs(tiles, [firstLength, secondLength], dict) {
  const available = countLetters(tiles);
  const usable = [...dict].filter((word) => word.length >= MIN_WORD && word.length <= MAX_WORD && fits(word, available));
  const seconds = usable.filter((word) => word.length === secondLength);
  const pairs = [];
  for (const first of usable) {
    if (first.length !== firstLength) continue;
    for (const second of seconds) {
      if (fits(first + second, available)) pairs.push([first, second]);
    }
  }
  return pairs;
}

/** The top score and every way to reach it. */
export function solve(tiles, lengths, dict) {
  const pairs = allPairs(tiles, lengths, dict);
  let score = 0;
  let best = [];
  for (const words of pairs) {
    const rows = words.map((word) => word.split(""));
    for (const doubleLetter of new Set(words.join(""))) {
      for (const doubleWord of [0, 1]) {
        const { total } = scoreRows(rows, doubleLetter, doubleWord);
        if (total > score) {
          score = total;
          best = [];
        }
        if (total === score) best.push({ words, doubleLetter, doubleWord });
      }
    }
  }
  return { pairCount: pairs.length, score, best };
}
