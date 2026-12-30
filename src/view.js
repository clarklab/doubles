// Markup shared by the game and the animated guide, so the guide always shows the real board.
import { flatDie } from "./dice.js";
import { letterScore } from "./engine.js";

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
 */
export function wordCard({ row, slots, status, score, doubleLetter, isDoubleWord, nudgeDouble, cursor }) {
  const text = {
    "": `${slots.length}-letter word`,
    good: status === "good" && `<span class="mark" aria-hidden="true">✓</span> ${praiseFor(slots)}`,
    bad: `<span class="mark" aria-hidden="true">✕</span> Not in our list`,
  }[status];
  return `<div class="card${isDoubleWord ? " is-double" : ""}${status ? ` is-${status}` : ""}" data-card="${row}" data-status="${status}">
    <div class="card-top">${flatDie(slots.length, row ? "two" : "one")}<span class="card-status">${text}</span><span class="card-score">${isDoubleWord && score ? `<span class="maths" data-key="maths">${score / 2} × 2 = </span>` : ""}<span data-count data-value="${score}">${score}</span><span class="soft"> pts</span></span></div>
    <div class="card-row">
      <div class="slots">${slots
        .map((tile, col) =>
          tile
            ? `<div class="slot filled" data-slot="${row}-${col}">${tileMarkup(tile, { doubleLetter, label: `, in word ${row + 1}. Take back` })}</div>`
            : `<button type="button" class="slot${cursor === col ? " is-next" : ""}" data-slot="${row}-${col}" data-key="slot-${row}-${col}" aria-label="Word ${row + 1}, blank ${col + 1}${cursor === col ? ", next" : ""}"></button>`,
        )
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

export function letterPicker(letters, doubleLetter) {
  return `<div class="picker" role="group" aria-label="Letter to double">${letters
    .map((letter) => {
      const on = letter === doubleLetter;
      return `<button type="button" class="tile chip${on ? " is-double" : ""}" data-dl="${letter}" data-key="dl-${letter}" aria-pressed="${on}" aria-label="Double ${letter}">
        ${tileFace(letter, doubleLetter)}
      </button>`;
    })
    .join("")}</div>`;
}

/** The bottom panel: the letter rack and the double-letter picker, one tap apart at any time. */
export function letterPanel({ tab, doubleLetter, nudge, content }) {
  const button = (name, label) =>
    `<button type="button" data-tab="${name}" data-key="tab-${name}" aria-pressed="${tab === name}"${nudge && name === "double" ? ' class="is-nudged"' : ""}>${label}</button>`;
  return `<section class="panel" data-panel>
    <div class="tabs${tab === "double" ? " is-right" : ""}" role="group" aria-label="Show">
      ${button("letters", "Your letters")}
      ${button("double", doubleLetter ? `Double letter: <b>${doubleLetter}</b>` : "Double a letter")}
    </div>
    ${content}
    <p class="panel-note">Change your doubles any time.</p>
  </section>`;
}
