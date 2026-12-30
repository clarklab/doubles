#!/usr/bin/env node
// Writes eight weeks of daily rounds to src/puzzles.js. Everyone gets the same three each day:
// one small, one medium and one large. The two word lengths are what the dice will show.
// The same seed always gives the same puzzles. Run `npm run verify` afterwards.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDictionary, scoreRows } from "../src/engine.js";
import { allPairs, solve } from "../src/solver.js";

const WEEKS = 8; // whole weeks, starting on a Monday
const DOUBLES_PER_WEEK = 2; // on two different days
const MIN_PAIRS = 10; // counting every word in the dictionary
const DAYS = WEEKS * 7;
const REST_DAYS = 9; // how long an answer word waits before it can come back
// `doubles` is the matching pair of dice, `others` the usual pairs.
// `choice` is how many everyday word pairs must fit.
const LEVELS = [
  { doubles: [3, 3], others: [[3, 4], [4, 3]], choice: 6 },
  { doubles: [4, 4], others: [[3, 5], [5, 3]], choice: 6 },
  { doubles: [5, 5], others: [[4, 5], [5, 4], [3, 6], [6, 3]], choice: 4 },
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dict = [...parseDictionary(fs.readFileSync(path.join(root, "public/words.txt"), "utf8"))];
const everyday = [...parseDictionary(fs.readFileSync(path.join(root, "scripts/everyday-words.txt"), "utf8"))];

let seed = 20261230;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (list) => list[Math.floor(random() * list.length)];
const shuffle = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const counts = (text) => {
  const out = new Uint8Array(26);
  for (const letter of text) out[letter.charCodeAt(0) - 65]++;
  return out;
};
// One bit per letter: a fast way to rule out words before counting letters.
const mask = (text) => [...text].reduce((bits, letter) => bits | (1 << (letter.charCodeAt(0) - 65)), 0);
const masks = new Map([...dict, ...everyday].map((word) => [word, mask(word)]));
const wordCounts = new Map(everyday.map((word) => [word, counts(word)]));
const byLength = Object.fromEntries([3, 4, 5, 6].map((n) => [n, everyday.filter((word) => word.length === n)]));
const inside = (small, big) => small.every((n, i) => n <= big[i]);

function topScore(words) {
  const rows = words.map((word) => [...word]);
  let top = 0;
  for (const letter of new Set(words.join(""))) for (const row of [0, 1]) top = Math.max(top, scoreRows(rows, letter, row).total);
  return top;
}

/** Everyday pairs that fit. Stops early if one of them beats `limit`. */
function everydayPairs(tiles, [a, b], limit) {
  const have = counts(tiles);
  const missing = ~mask(tiles);
  const usable = (word) => !(masks.get(word) & missing) && inside(wordCounts.get(word), have);
  const firsts = byLength[a].filter(usable);
  const seconds = byLength[b].filter(usable);
  const seen = new Set();
  for (const first of firsts) {
    for (const second of seconds) {
      if (!inside(counts(first + second), have)) continue;
      if (topScore([first, second]) > limit) return 0;
      seen.add([first, second].sort().join());
    }
  }
  return seen.size;
}

const lastUsed = new Map();
const rested = (word, day) => day - (lastUsed.get(word) ?? -Infinity) > REST_DAYS;
const usedPairs = new Set();

function makePuzzle(level, day, isDoubles) {
  const lengths = isDoubles ? level.doubles : pick(level.others);
  for (let tries = 0; tries < 60000; tries++) {
    const words = lengths.map((n) => pick(byLength[n]));
    const pair = [...words].sort().join();
    if (words[0] === words[1] || usedPairs.has(pair) || !words.every((word) => rested(word, day))) continue;
    const tiles = words.join("") + pick("EAIOSTRNLU");
    if (everydayPairs(tiles, lengths, topScore(words)) < level.choice) continue;
    const missing = ~mask(tiles);
    const possible = dict.filter((word) => !(masks.get(word) & missing));
    if (allPairs(tiles, lengths, possible).length < MIN_PAIRS) continue;
    // Every best answer has to be made of everyday words.
    const { best } = solve({ tiles, lengths }, possible);
    const answers = new Set(best.flatMap((answer) => answer.words));
    if (answers.size > 4 || ![...answers].every((word) => wordCounts.has(word) && rested(word, day))) continue;
    usedPairs.add(pair);
    answers.forEach((word) => lastUsed.set(word, day));
    return shuffle(tiles).join("") + lengths[0];
  }
  throw new Error(`No puzzle found for day ${day + 1}`);
}

// Which level gets matching dice on each day, if any.
const doublesLevel = new Map();
for (let week = 0; week < WEEKS; week++) {
  shuffle([0, 1, 2, 3, 4, 5, 6])
    .slice(0, DOUBLES_PER_WEEK)
    .forEach((weekday) => doublesLevel.set(week * 7 + weekday, Math.floor(random() * LEVELS.length)));
}

const days = Array.from({ length: DAYS }, (_, day) =>
  LEVELS.map((level, i) => makePuzzle(level, day, doublesLevel.get(day) === i)).join(" "),
);
fs.writeFileSync(
  path.join(root, "src/puzzles.js"),
  `// Generated by \`npm run make-puzzles\`. One line a day: each round's tiles, then the length of its first word.
export const DAYS = \`
${days.join("\n")}
\`.trim().split("\\n").map((line) => line.split(" "));
`,
);
console.log(`Wrote ${days.length} days`);
