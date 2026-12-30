// What today's game is. Everyone gets the same three rounds on the same date.
import { dayNumber, readPuzzle } from "./engine.js";
import { DAYS } from "./puzzles.js";

const FIRST_DAY = dayNumber(new Date(2026, 11, 28)); // a Monday, so each week of the schedule is Monday to Sunday

/** The three rounds for a day. Matching dice make a round worth double. */
export function roundsFor(day) {
  const index = (((day - FIRST_DAY) % DAYS.length) + DAYS.length) % DAYS.length;
  return DAYS[index].map((code) => {
    const puzzle = readPuzzle(code);
    return { code, ...puzzle, times: puzzle.lengths[0] === puzzle.lengths[1] ? 2 : 1 };
  });
}

/** Monday to Sunday of the week `day` is in, as day numbers. */
export function weekOf(day) {
  const monday = day - ((((day - FIRST_DAY) % 7) + 7) % 7);
  return Array.from({ length: 7 }, (_, i) => monday + i);
}

export function dateLabel(day) {
  return new Date(day * 86400000).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric" });
}

/** Such as "5h 12m", until midnight where the player is. */
export function timeToMidnight(now = new Date()) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.max(1, Math.ceil((midnight - now) / 60000));
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
