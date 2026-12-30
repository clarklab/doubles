import { scoreRows } from "./engine.js";
import { icon } from "./icons.js";
import { morph, parse } from "./morph.js";
import { prefersReducedMotion, updateBoard } from "./motion.js";
import { letterGrid, letterPanel, rackMarkup, wordCard } from "./view.js";

const TILES = [..."TJAOCB"].map((letter, id) => ({ id, letter }));
const ORDER = [..."CATJOB"].map((letter) => TILES.find((tile) => tile.letter === letter));
const DOUBLE_LETTER = "J";
const DOUBLE_WORD = 1;

const STEPS = ["Tap letters to spell two words", "Pick one letter to double", "Pick one word to double"];

// Each beat is a full picture of the board, so any step can be shown on its own.
// `tap` is what the finger presses just before the beat appears.
const BEATS = [
  { step: 0, placed: 0, hold: 800 },
  ...ORDER.map((tile, i) => ({ step: 0, placed: i + 1, tap: `[data-tile="${tile.id}"]`, hold: i === 5 ? 700 : 180 })),
  { step: 1, placed: 6, nudgeLetter: true, hold: 700 },
  { step: 1, placed: 6, picking: true, tap: "[data-pick]", hold: 900 },
  { step: 1, placed: 6, letter: DOUBLE_LETTER, tap: `[data-dl="${DOUBLE_LETTER}"]`, hold: 1700 },
  { step: 2, placed: 6, letter: DOUBLE_LETTER, nudge: true, hold: 800 },
  // Double the wrong word first, then switch, to show that a double can be changed.
  { step: 2, placed: 6, letter: DOUBLE_LETTER, word: 0, tap: `[data-dw="0"]`, hold: 1300 },
  { step: 2, placed: 6, letter: DOUBLE_LETTER, word: DOUBLE_WORD, tap: `[data-dw="${DOUBLE_WORD}"]`, hold: 3000 },
];
const firstBeat = (step) => BEATS.findIndex((beat) => beat.step === step);
const lastBeat = (step) => BEATS.findLastIndex((beat) => beat.step === step);

/** Mounts the looping guide in `root`. Returns a function that stops it. */
export function mountGuide(root) {
  let index = 0;
  let playing = !prefersReducedMotion();
  let timer = 0;

  root.innerHTML = `
    <div class="guide">
      <div class="guide-stage">
        <div inert aria-hidden="true">
          <div class="guide-score"><span>Score</span><strong data-guide-total data-total data-count data-value="0">0</strong></div>
          <div data-guide-board></div>
          <span class="finger" data-guide-finger></span>
        </div>
        <button type="button" class="guide-toggle" data-guide-toggle></button>
      </div>
      <ol class="guide-steps">${STEPS.map(
        (text, i) => `<li><button type="button" data-guide-step="${i}"><span class="num">${i + 1}</span><span>${text}</span></button></li>`,
      ).join("")}</ol>
      <p class="guide-note"><strong>The dice pick your word lengths.</strong> Roll the same number twice and the whole round is worth double! Three rounds a day.</p>
    </div>`;
  const stage = root.querySelector(".guide-stage");
  const board = root.querySelector("[data-guide-board]");
  const finger = root.querySelector("[data-guide-finger]");
  const totalEl = root.querySelector("[data-guide-total]");
  const toggle = root.querySelector("[data-guide-toggle]");

  function show(beat) {
    const placed = ORDER.slice(0, beat.placed);
    const rows = [0, 1].map((r) => [0, 1, 2].map((c) => placed[r * 3 + c] ?? null));
    const { rowScores, total } = scoreRows(rows.map((row) => row.map((tile) => tile?.letter ?? "")), beat.letter, beat.word);
    const html =
      rows
        .map((slots, row) =>
          wordCard({
            row,
            slots,
            status: slots.every(Boolean) ? "good" : "",
            score: rowScores[row],
            doubleLetter: beat.letter,
            isDoubleWord: beat.word === row,
            nudgeDouble: beat.nudge,
            cursor: Math.floor(beat.placed / 3) === row ? beat.placed % 3 : null,
          }),
        )
        .join("") +
      letterPanel({
        doubleLetter: beat.letter,
        nudge: beat.nudgeLetter,
        content: rackMarkup(TILES, new Set(placed.map((tile) => tile.id))),
      }) +
      (beat.picking ? `<div class="guide-sheet" data-key="sheet"><strong>Double a letter</strong>${letterGrid(ORDER.map((tile) => tile.letter), null)}</div>` : "");
    updateBoard(stage, () => {
      morph(board, parse(`<div data-guide-board>${html}</div>`));
      totalEl.textContent = totalEl.dataset.value = total;
    });
    root.querySelectorAll("[data-guide-step]").forEach((el, i) => {
      if (i === beat.step) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    });
  }

  function pointAt(selector) {
    const target = board.querySelector(selector)?.getBoundingClientRect();
    if (!target) return;
    const frame = stage.getBoundingClientRect();
    finger.style.translate = `${target.left - frame.left + target.width / 2}px ${target.top - frame.top + target.height / 2}px`;
    finger.classList.add("is-on");
  }

  function queueNext() {
    clearTimeout(timer);
    if (!playing) return;
    timer = setTimeout(() => {
      index = (index + 1) % BEATS.length;
      const beat = BEATS[index];
      if (!beat.tap) {
        finger.classList.remove("is-on");
        show(beat);
        queueNext();
        return;
      }
      pointAt(beat.tap);
      timer = setTimeout(() => {
        finger.classList.add("is-down");
        board.querySelector(beat.tap)?.classList.add("is-pressed");
        timer = setTimeout(() => {
          finger.classList.remove("is-down");
          if (beat.hold > 500) finger.classList.remove("is-on");
          show(beat);
          queueNext();
        }, 130);
      }, 330);
    }, BEATS[index].hold);
  }

  function setPlaying(next) {
    playing = next;
    toggle.innerHTML = icon(playing ? "pause" : "play");
    toggle.setAttribute("aria-label", playing ? "Pause the guide" : "Play the guide");
    if (!playing) finger.classList.remove("is-on", "is-down");
    queueNext();
  }

  root.onclick = (event) => {
    if (event.target.closest("[data-guide-toggle]")) {
      setPlaying(!playing);
      return;
    }
    const step = event.target.closest("[data-guide-step]");
    if (!step) return;
    const n = Number(step.dataset.guideStep);
    finger.classList.remove("is-on", "is-down");
    index = playing ? firstBeat(n) : lastBeat(n);
    show(BEATS[index]);
    queueNext();
  };

  if (!playing) index = lastBeat(2);
  show(BEATS[index]);
  setPlaying(playing);
  return () => clearTimeout(timer);
}
