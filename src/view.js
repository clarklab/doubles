// Markup shared by the game and the animated guide, so the guide always shows the real board.
import { flatDie } from "./dice.js";
import { letterScore } from "./engine.js";
import { icon } from "./icons.js";

function tileFace(letter, doubleLetter) {
  return `${letter === doubleLetter ? `<span class="stamp">×2</span>` : ""}<span class="letter">${letter}</span><span class="pts">${letterScore(letter, doubleLetter)}</span>`;
}

/** A tile that can't be tapped, for the score screen. */
export function staticTile(letter, doubleLetter) {
  return `<span class="tile${letter === doubleLetter ? " is-double" : ""}">${tileFace(letter, doubleLetter)}</span>`;
}

const PRAISE = ["Good word", "Nice one", "Lovely", "Great word", "Super"];

/** Varied, but always the same for the same word, so it doesn't change while you play on. */
const praiseFor = (slots) => PRAISE[slots.reduce((sum, tile) => sum + tile.letter.charCodeAt(0), 0) % PRAISE.length];

export function tileMarkup(tile, { doubleLetter = null, label = "" } = {}) {
  const doubled = tile.letter === doubleLetter;
  const points = letterScore(tile.letter, doubleLetter);
  return `<button type="button" class="tile${doubled ? " is-double" : ""}" data-tile="${tile.id}" data-key="tile-${tile.id}" aria-label="${tile.letter}, ${points} point${points === 1 ? "" : "s"}${doubled ? ", doubled" : ""}${label}">
    ${tileFace(tile.letter, doubleLetter)}
  </button>`;
}

/**
 * One word card: its die and status line, blanks and the ×2 button.
 * `slots` is an array of tiles or null. `status` is "", "good" or "bad".
 * `spots` lists the blanks a hint has marked for the double letter.
 */
export function wordCard({ row, slots, status, score, doubleLetter, isDoubleWord, nudgeDouble, cursor, spots = [] }) {
  const text = {
    "": `${slots.length}-letter word`,
    good: status === "good" && `${icon("check")} ${praiseFor(slots)}`,
    bad: `${icon("close")} Not in our list`,
  }[status];
  return `<div class="card${isDoubleWord ? " is-double" : ""}${status ? ` is-${status}` : ""}" data-card="${row}" data-status="${status}">
    <div class="card-top">${flatDie(slots.length, row ? "two" : "one")}<span class="card-status">${text}</span><span class="card-score">${isDoubleWord && score ? `<span class="maths" data-key="maths">${score / 2} × 2 = </span>` : ""}<span data-count data-value="${score}">${score}</span><span class="soft"> pts</span></span></div>
    <div class="card-row">
      <div class="slots">${slots
        .map((tile, col) => {
          const spot = spots.includes(col);
          return tile
            ? `<div class="slot filled${spot ? " is-spot" : ""}" data-slot="${row}-${col}">${tileMarkup(tile, { doubleLetter: isDoubleWord ? null : doubleLetter, label: `, in word ${row + 1}. Take back` })}</div>`
            : `<button type="button" class="slot${cursor === col ? " is-next" : ""}${spot ? " is-spot" : ""}" data-slot="${row}-${col}" data-key="slot-${row}-${col}" aria-label="Word ${row + 1}, blank ${col + 1}${cursor === col ? ", next" : ""}${spot ? ", your double letter goes here" : ""}"></button>`;
        })
        .join("")}</div>
      <button type="button" class="x2${nudgeDouble ? " is-nudged" : ""}" data-dw="${row}" data-key="dw-${row}" aria-pressed="${isDoubleWord}" aria-label="Double word ${row + 1}">×2</button>
    </div>
  </div>`;
}

export function rackMarkup(tiles, usedIds, options = {}) {
  return `<div class="rack" data-rack style="--cols:${Math.ceil(tiles.length / 2)}">${tiles
    .map((tile) =>
      usedIds.has(tile.id)
        ? `<div class="rack-slot"></div>`
        : `<div class="rack-slot filled">${tileMarkup(tile, options)}</div>`,
    )
    .join("")}</div>`;
}

/** The letters to choose a double from. Round buttons, so they don't look like the tiles on the board. */
export function letterGrid(letters, doubleLetter) {
  return `<div class="letter-grid" role="group" aria-label="Letter to double">${letters
    .map((letter) => {
      const on = letter === doubleLetter;
      return `<button type="button" data-dl="${letter}" data-key="dl-${letter}" aria-pressed="${on}" aria-label="Double ${letter}, ${letterScore(letter)} becomes ${letterScore(letter, letter)}">
        <b>${letter}</b><span>${letterScore(letter)} → ${letterScore(letter, letter)}</span>
      </button>`;
    })
    .join("")}</div>`;
}

/** Opens the double-letter picker, and shows the letter once there is one. */
export function pickLetterButton(doubleLetter, nudge) {
  return `<button type="button" class="pick-letter${doubleLetter ? " is-set" : ""}${nudge ? " is-nudged" : ""}" data-pick data-key="pick">
      <span>Double letter</span>
      <b>${doubleLetter ?? "Choose"}</b>
      ${icon("chevron")}
    </button>`;
}

/** The letter rack, under one wide button that opens the double-letter picker. */
export function letterPanel({ doubleLetter, nudge, content }) {
  return `<section class="panel" data-panel>
    ${pickLetterButton(doubleLetter, nudge)}
    ${content}
  </section>`;
}

export function starRow(stars, isNew = false) {
  return `<span class="stars${isNew ? " is-new" : ""}" role="img" aria-label="${stars} of 3 stars">${[1, 2, 3].map((n) => icon("star", n <= stars ? "on" : "", `--i:${n}`)).join("")}</span>`;
}

/** Two finished words side by side, with both doubles marked. */
export function wordPair({ words, doubleLetter, doubleWord }, key) {
  // Rounds saved before the doubles had to be in different words may have both in one.
  const letterRow = words[1 - doubleWord].includes(doubleLetter) ? 1 - doubleWord : doubleWord;
  return `<div class="pair" data-key="${key}">${words
    .map(
      (word, r) => `<span class="pair-word${r === doubleWord ? " is-double" : ""}" role="img" aria-label="${word}${r === doubleWord ? ", doubled" : ""}">${[...word]
        .map((letter) => staticTile(letter, r === letterRow ? doubleLetter : null))
        .join("")}${r === doubleWord ? `<b class="badge">×2</b>` : ""}</span>`,
    )
    .join("")}</div>`;
}
