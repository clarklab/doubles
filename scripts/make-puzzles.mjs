#!/usr/bin/env node
// Writes eight weeks of daily rounds to src/puzzles.js. Everyone gets the same three each day:
// one small, one medium and one large. The two word lengths are what the dice will show.
// One of the three has a theme, one is a clean sweep with no spare letter, and one is plain.
// The same seed always gives the same puzzles. Run `npm run verify` afterwards.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDictionary, scoreRows } from "../src/engine.js";
import { PRACTICE } from "../src/practice.js";
import { allPairs, isObvious, solve } from "../src/solver.js";

const WEEKS = 8; // whole weeks, starting on a Monday
const DOUBLES_PER_WEEK = 2; // on two different days
const MIN_PAIRS = 10; // counting every word in the dictionary
const DAYS = WEEKS * 7;
const REST_DAYS = 9; // how long an answer word waits before it can come back
const THEME_REST_DAYS = 20;
const MIN_SWEEP_PAIRS = 6; // fewer, as there is no spare letter
const MIN_THEME_PAIRS = 7; // fewer, as the theme is a clue
// `doubles` is the matching pair of dice, `others` the usual pairs.
// `choice` is how many everyday word pairs must fit.
const LEVELS = [
  { doubles: [3, 3], others: [[3, 4], [4, 3]], choice: 6 },
  { doubles: [4, 4], others: [[3, 5], [5, 3]], choice: 6 },
  { doubles: [5, 5], others: [[4, 5], [5, 4], [3, 6], [6, 3]], choice: 4 },
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dict = [...parseDictionary(fs.readFileSync(path.join(root, "public/words.txt"), "utf8"))];
const themes = fs
  .readFileSync(path.join(root, "scripts/themes.txt"), "utf8")
  .trim()
  .split("\n")
  .map((line) => line.split(": "))
  .map(([name, words]) => ({ name, words: words.split(" ").filter((word) => dict.includes(word)) }));
const everyday = [...parseDictionary(fs.readFileSync(path.join(root, "scripts/everyday-words.txt"), "utf8"))];

let seed = 20261231;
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
const practiceAnswers = new Set(PRACTICE.map(({ words }) => [...words].sort().join()));

/** `tricky` asks for a puzzle where doubling the bigger word is the wrong move. */
function makePuzzle(level, day, isDoubles, sweep, tricky) {
  const lengths = isDoubles ? level.doubles : pick(level.others);
  for (let tries = 0; tries < 25000; tries++) {
    const words = lengths.map((n) => pick(byLength[n]));
    const pair = [...words].sort().join();
    if (words[0] === words[1] || usedPairs.has(pair) || !words.every((word) => rested(word, day))) continue;
    if (tricky && isObvious(words)) continue;
    const tiles = words.join("") + (sweep ? "" : pick("EAIOSTRNLU"));
    if (everydayPairs(tiles, lengths, topScore(words)) < (sweep ? 3 : level.choice)) continue;
    const missing = ~mask(tiles);
    const possible = dict.filter((word) => !(masks.get(word) & missing));
    if (allPairs(tiles, lengths, possible).length < (sweep ? MIN_SWEEP_PAIRS : MIN_PAIRS)) continue;
    // Every best answer has to be made of everyday words.
    const { best } = solve({ tiles, lengths }, possible);
    const answers = new Set(best.flatMap((answer) => answer.words));
    if (answers.size > 4 || ![...answers].every((word) => wordCounts.has(word) && rested(word, day))) continue;
    if (tricky && best.some((answer) => isObvious(answer.words))) continue;
    usedPairs.add(pair);
    answers.forEach((word) => lastUsed.set(word, day));
    return shuffle(tiles).join("") + lengths[0] + (sweep ? "!" : "");
  }
  return null;
}

const themeUsed = new Map();
const checked = new Map();

/** Whether the theme's two words are the only best answer, with enough others to find. */
function isThemed(tiles, lengths, words, key) {
  const id = tiles + lengths[0];
  if (!checked.has(id)) {
    const limit = topScore(words);
    const missing = ~mask(tiles);
    const possible = dict.filter((word) => !(masks.get(word) & missing));
    const pairs = allPairs(tiles, lengths, possible);
    checked.set(id, pairs.length >= MIN_THEME_PAIRS && pairs.every((pair) => topScore(pair) < limit || [...pair].sort().join() === key));
  }
  return checked.get(id);
}

/** A round whose best answer, and only that one, is two words from the theme. */
function makeThemed(level, day, isDoubles) {
  const allowed = (isDoubles ? [level.doubles] : level.others).map(String);
  const waited = (theme) => day - (themeUsed.get(theme.name) ?? -100);
  const ready = shuffle(themes).filter((theme) => waited(theme) > THEME_REST_DAYS).sort((a, b) => waited(b) - waited(a));
  for (const theme of ready) {
    const pairs = theme.words.flatMap((first) => theme.words.filter((second) => second !== first && allowed.includes(String([first.length, second.length]))).map((second) => [first, second]));
    for (const words of shuffle(pairs)) {
      const key = [...words].sort().join();
      if (usedPairs.has(key) || practiceAnswers.has(key) || !words.every((word) => rested(word, day))) continue;
      for (const spare of shuffle("EAIOSTRNL")) {
        const tiles = words.join("") + spare;
        const lengths = words.map((word) => word.length);
        if (!isThemed(tiles, lengths, words, key)) continue;
        usedPairs.add(key);
        themeUsed.set(theme.name, day);
        words.forEach((word) => lastUsed.set(word, day));
        return `${theme.name}:${shuffle(tiles).join("")}${lengths[0]}`;
      }
    }
  }
  return null;
}

// Which level gets matching dice on each day, if any.
const doublesLevel = new Map();
for (let week = 0; week < WEEKS; week++) {
  // Wednesday of week 1 was already published, with a doubles round.
  const weekdays = week ? shuffle([0, 1, 2, 3, 4, 5, 6]) : [2, ...shuffle([3, 4, 5, 6])];
  weekdays
    .slice(0, DOUBLES_PER_WEEK)
    .forEach((weekday) => doublesLevel.set(week * 7 + weekday, Math.floor(random() * LEVELS.length)));
}

const days = Array.from({ length: DAYS }, (_, day) => {
  const isDoubles = (i) => doublesLevel.get(day) === i;
  const rounds = [];
  for (const i of shuffle([0, 1, 2])) {
    rounds[i] = makeThemed(LEVELS[i], day, isDoubles(i));
    if (rounds[i]) break;
    delete rounds[i];
  }
  const rest = shuffle([0, 1, 2].filter((i) => !rounds[i]));
  if (rest.length !== 2) throw new Error(`No themed puzzle found for day ${day + 1}`);
  // One is a clean sweep, and at least one is a real choice. Some word lengths have no such puzzle, so try each way round.
  for (const [sweep, tricky] of shuffle([[0, 0], [0, 1], [1, 0], [1, 1]])) {
    const made = [];
    for (const n of [tricky, 1 - tricky]) made[n] = (n === tricky || made[tricky]) && makePuzzle(LEVELS[rest[n]], day, isDoubles(rest[n]), n === sweep, n === tricky);
    if (!made[0] || !made[1]) continue;
    rest.forEach((i, n) => (rounds[i] = made[n]));
    return rounds.join(" | ");
  }
  throw new Error(`No puzzles found for day ${day + 1}`);
});
fs.writeFileSync(
  path.join(root, "src/puzzles.js"),
  `// Generated by \`npm run make-puzzles\`. One line a day: each round's tiles, then the length of its first word.
// A name in front is the round's theme. "!" marks a clean sweep, with no spare letter.
export const DAYS = \`
${days.join("\n")}
\`.trim().split("\\n").map((line) => line.split(" | "));
`,
);
console.log(`Wrote ${days.length} days`);
