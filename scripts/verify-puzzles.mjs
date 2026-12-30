#!/usr/bin/env node
// Checks every daily and practice puzzle against the rules the game promises.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MAX_WORD, MIN_WORD, SPARE_TILES, parseDictionary, readPuzzle } from "../src/engine.js";
import { DAYS } from "../src/puzzles.js";
import { PRACTICE } from "../src/practice.js";
import { allPairs, solve } from "../src/solver.js";

const MIN_PAIRS = 10;
const MIN_PRACTICE_PAIRS = 7; // fewer, as the name is a clue
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dict = parseDictionary(fs.readFileSync(path.join(root, "public/words.txt"), "utf8"));
const everyday = parseDictionary(fs.readFileSync(path.join(root, "scripts/everyday-words.txt"), "utf8"));
const show = process.argv.includes("--show");
const problems = [];
const codes = new Set();
let fewest = Infinity;

DAYS.forEach((day, d) => {
  if (day.length !== 3) problems.push(`Day ${d + 1}: expected 3 puzzles, got ${day.length}`);
  day.forEach((code, i) => {
    const fail = (text) => problems.push(`Day ${d + 1}, puzzle ${i + 1} (${code}): ${text}`);
    if (codes.has(code)) fail("repeats an earlier puzzle");
    codes.add(code);
    const puzzle = readPuzzle(code);
    if (puzzle.lengths.some((n) => !(n >= MIN_WORD && n <= MAX_WORD))) return fail(`words must be ${MIN_WORD} to ${MAX_WORD} letters`);
    const pairs = allPairs(puzzle.tiles, puzzle.lengths, dict).length;
    fewest = Math.min(fewest, pairs);
    if (pairs < MIN_PAIRS) fail(`only ${pairs} solutions`);
    const { score, best } = solve(puzzle, dict);
    if (!best.every((answer) => answer.words.every((word) => everyday.has(word)))) fail("a best answer uses a rare word");
    if (show) console.log(`${d + 1}.${i + 1} ${puzzle.tiles} ${puzzle.lengths.join("-")} ${pairs} ways, best ${score}: ${[...new Set(best.map((a) => a.words.join("/")))].join(" ")}`);
  });
});

const hasDoubles = (code) => new Set(readPuzzle(code).lengths).size === 1;
if (DAYS.length % 7) problems.push("The schedule must be a whole number of weeks");
for (let start = 0; start < DAYS.length; start += 7) {
  const doubles = DAYS.slice(start, start + 7).flat().filter(hasDoubles).length;
  if (doubles !== 2) problems.push(`Week ${start / 7 + 1}: ${doubles} doubles rounds, expected 2`);
}

if (PRACTICE.length !== 14) problems.push(`Expected 14 practice puzzles, got ${PRACTICE.length}`);
for (const puzzle of PRACTICE) {
  const fail = (text) => problems.push(`Practice "${puzzle.name}": ${text}`);
  if (codes.has(puzzle.code)) fail("repeats an earlier puzzle");
  codes.add(puzzle.code);
  if (puzzle.tiles.length !== puzzle.words.join("").length + SPARE_TILES) fail("needs exactly one spare letter");
  const pairs = allPairs(puzzle.tiles, puzzle.lengths, dict).length;
  if (pairs < MIN_PRACTICE_PAIRS) fail(`only ${pairs} solutions`);
  const { score, best } = solve(puzzle, dict);
  if (!best.some((answer) => answer.words.join() === puzzle.words.join())) fail("its own words are not a best answer");
  if (!best.every((answer) => answer.words.every((word) => everyday.has(word)))) fail("a best answer uses a rare word");
  if (DAYS.flat().some((code) => solve(readPuzzle(code), new Set(puzzle.words)).best.length)) fail("its answer also fits a daily puzzle");
  if (show) console.log(`${puzzle.name}: ${puzzle.tiles} ${pairs} ways, best ${score}: ${puzzle.words.join("/")}`);
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${DAYS.length} days, ${DAYS.flat().length} puzzles, and ${PRACTICE.length} practice puzzles, all good. Two doubles rounds every week. Fewest solutions: ${fewest}.`);
