// How to play: four cards, each with one sentence and one small looping demo.
import { flatDie, pips } from "./dice.js";
import { scoreRows } from "./engine.js";
import { icon } from "./icons.js";
import { morph, parse } from "./morph.js";
import { confetti, enterGuide, landStars, prefersReducedMotion, updateBoard } from "./motion.js";
import { letterGrid, pickLetterButton, rackMarkup, starRow, wordCard, wordPair } from "./view.js";

const WORDS = ["CAT", "JUMP"];
const LETTERS = [...WORDS.join("")];
const TILES = [..."MTJAEUCP"].map((letter, id) => ({ id, letter }));
const ORDER = LETTERS.map((letter) => TILES.find((tile) => tile.letter === letter)); // tile by tile, as they are tapped
const DOUBLE_LETTER = "C"; // from CAT, as the doubles have to be in different words
const DOUBLE_WORD = 1;
const FULL = { placed: LETTERS.length };

// `board` is the finished picture, used when motion is off or paused.
const CARDS = [
  { text: "Roll the dice, then spell two words.", board: { ...FULL, rack: true }, demo: spellDemo },
  { text: 'Unlike other word games, <b class="is-word">you choose the double word score.</b>', board: { ...FULL, word: DOUBLE_WORD }, demo: wordDemo },
  { text: 'And <b class="is-letter">you choose the double letter score,</b> in the other word.', board: { ...FULL, letter: DOUBLE_LETTER, word: DOUBLE_WORD, picker: true }, demo: letterDemo },
  { text: "Score as many points as you can! <small>Look closely. The first words you spot may not score the most.</small>" },
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The game's own board, showing only what the card is about. */
function boardMarkup({ placed, letter = null, word = null, rack = false, picker = false, open = false, nudge = false }) {
  const tiles = ORDER.slice(0, placed);
  const rows = [
    [0, 1, 2].map((i) => tiles[i] ?? null),
    [3, 4, 5, 6].map((i) => tiles[i] ?? null),
  ];
  const { rowScores, total } = scoreRows(rows.map((row) => row.map((tile) => tile?.letter ?? "")), letter, word);
  const next = placed < 3 ? [0, placed] : [1, placed - 3];
  return `<div class="guide-board">
    ${rack ? "" : `<div class="guide-score" data-key="score"><span>Score</span><strong data-total data-count data-value="${total}">${total}</strong></div>`}
    ${rows
      .map((slots, row) =>
        wordCard({
          row,
          slots,
          status: slots.every(Boolean) ? "good" : "",
          score: rowScores[row],
          doubleLetter: letter,
          isDoubleWord: word === row,
          nudgeDouble: nudge,
          cursor: next[0] === row ? next[1] : null,
        }),
      )
      .join("")}
    ${rack ? rackMarkup(TILES, new Set(tiles.map((tile) => tile.id))) : ""}
    ${picker ? pickLetterButton(letter, !letter && !open) : ""}
    ${open ? `<div class="guide-sheet" data-key="sheet">${letterGrid([...WORDS[1 - DOUBLE_WORD]], null)}</div>` : ""}
  </div>`;
}

/* ---------- The demos. `go` has what they need, and `go.wait` throws once the card has changed. ---------- */

async function spellDemo(go) {
  go.fresh({ placed: 0, rack: true });
  await go.roll();
  for (let i = 0; i < ORDER.length; i++) {
    await go.tap(`[data-tile="${ORDER[i].id}"]`, { placed: i + 1, rack: true });
    await go.wait(i === 2 ? 520 : 90);
  }
}

async function letterDemo(go) {
  const board = { ...FULL, word: DOUBLE_WORD, picker: true };
  go.fresh(board);
  await go.wait(1000);
  await go.tap("[data-pick]", { ...board, open: true });
  await go.wait(800);
  await go.tap(`[data-dl="${DOUBLE_LETTER}"]`, { ...board, letter: DOUBLE_LETTER });
}

async function wordDemo(go) {
  go.fresh({ ...FULL, nudge: true });
  await go.wait(1200);
  await go.tap(`[data-dw="${DOUBLE_WORD}"]`, { ...FULL, word: DOUBLE_WORD });
}

/** Mounts the guide in `root`. `onDone` runs when the player is finished with it. Returns a function that stops it. */
export function mountGuide(root, onDone) {
  let card = 0;
  let playing = !prefersReducedMotion();
  let run = 0; // goes up whenever the demo on show has to stop

  root.innerHTML = `
    <header class="guide-top">
      <h2 id="help-title">How to play</h2>
      <button type="button" class="icon" data-guide-close aria-label="Close">${icon("close")}</button>
    </header>
    <div class="guide-stage">
      <div class="guide-view" inert aria-hidden="true"></div>
      <span class="finger" aria-hidden="true"></span>
    </div>
    <p class="guide-text" aria-live="polite"></p>
    <div class="guide-dots">${CARDS.map((_, i) => `<button type="button" data-guide-card="${i}" aria-label="Card ${i + 1} of ${CARDS.length}"></button>`).join("")}<button type="button" class="guide-toggle" data-guide-toggle></button></div>
    <button type="button" class="primary" data-guide-next autofocus></button>`;
  const stage = root.querySelector(".guide-stage");
  const view = root.querySelector(".guide-view");
  const finger = root.querySelector(".finger");
  const text = root.querySelector(".guide-text");
  const toggle = root.querySelector("[data-guide-toggle]");

  /** Tools for one run of a demo. */
  function controls(id) {
    const go = {
      async wait(ms) {
        await wait(ms);
        if (id !== run) throw new Error("stopped");
      },
      fresh(board) {
        view.replaceChildren(parse(boardMarkup(board)));
      },
      show(board) {
        updateBoard(stage, () => morph(view.firstElementChild, parse(boardMarkup(board))));
      },
      /** Move the finger to something, press it, then show what that does. */
      async tap(selector, board) {
        const target = view.querySelector(selector);
        const at = target.getBoundingClientRect();
        const frame = stage.getBoundingClientRect();
        finger.style.translate = `${at.left - frame.left + at.width / 2}px ${at.top - frame.top + at.height / 2}px`;
        finger.classList.add("is-on");
        await go.wait(330);
        finger.classList.add("is-down");
        target.classList.add("is-pressed");
        await go.wait(130);
        finger.classList.remove("is-down");
        go.show(board);
      },
      /** Two dice tumble in, then each one flies to its word and its blanks pop out. */
      async roll() {
        const cards = [...view.querySelectorAll(".card")];
        const rest = [...cards, view.querySelector(".rack")];
        rest.forEach((el) => (el.style.visibility = "hidden"));
        const tray = parse(`<div class="guide-dice">${flatDie(6, "one")}${flatDie(5, "two")}</div>`);
        view.append(tray);
        const dice = [...tray.children];
        const far = stage.clientWidth;
        dice.forEach((die, i) =>
          die.animate(
            {
              transform: [`translate(${-far}px, -70px) rotate(-620deg)`, `translate(${-far * 0.42}px, 26px) rotate(-330deg)`, `translate(${-far * 0.16}px, -34px) rotate(-130deg)`, "translate(0, 10px) rotate(-14deg)", "none"],
              easing: ["ease-in", "ease-out", "ease-in", "ease-out", "linear"],
              offset: [0, 0.36, 0.62, 0.86, 1],
            },
            { duration: 1050, delay: i * 110, fill: "backwards" },
          ),
        );
        for (let n = 0; n < 9; n++) {
          await go.wait(95);
          dice.forEach((die, i) => (die.innerHTML = pips(n > 6 + i ? WORDS[i].length : 1 + ((n * 2 + i * 3) % 6))));
        }
        dice.forEach((die, i) => (die.innerHTML = pips(WORDS[i].length)));
        await go.wait(900);
        dice.forEach((die, i) => {
          const from = die.getBoundingClientRect();
          const to = cards[i].querySelector(".flat-die").getBoundingClientRect();
          die.animate(
            { transform: ["none", `translate(${to.left + to.width / 2 - from.left - from.width / 2}px, ${to.top + to.height / 2 - from.top - from.height / 2}px) scale(${to.width / from.width})`] },
            { duration: 480, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" },
          );
        });
        await go.wait(440);
        rest.forEach((el) => (el.style.visibility = ""));
        tray.remove();
        enterGuide(view);
        await go.wait(1000);
      },
    };
    return go;
  }

  async function loop() {
    const id = ++run;
    finger.classList.remove("is-on", "is-down");
    try {
      for (;;) {
        await CARDS[card].demo(controls(id));
        finger.classList.remove("is-on");
        await controls(id).wait(2600);
      }
    } catch (error) {
      if (id === run) throw error;
    }
  }

  /** The last card isn't a loop: the score lands once. */
  function showScore() {
    const rows = WORDS.map((word) => [...word]);
    const { total } = scoreRows(rows, DOUBLE_LETTER, DOUBLE_WORD);
    view.replaceChildren(
      parse(`<div class="guide-end">
        ${starRow(3, true)}
        <strong data-count-in data-value="${total}">${total}</strong>
        <span>points</span>
        ${wordPair({ words: WORDS, doubleLetter: DOUBLE_LETTER, doubleWord: DOUBLE_WORD }, "end")}
      </div>`),
    );
    if (prefersReducedMotion()) return;
    enterGuide(view);
    landStars(view, () => {});
    const id = run;
    setTimeout(() => id === run && confetti(view.querySelector("strong"), 50), 700);
  }

  function draw() {
    const { demo, board } = CARDS[card];
    toggle.hidden = !demo;
    toggle.innerHTML = icon(playing ? "pause" : "play");
    toggle.setAttribute("aria-label", playing ? "Pause" : "Play");
    if (demo && playing) {
      loop();
      return;
    }
    run += 1;
    finger.classList.remove("is-on", "is-down");
    if (demo) view.replaceChildren(parse(boardMarkup(board)));
    else showScore();
  }

  function showCard(index) {
    card = index;
    text.innerHTML = `<span>${CARDS[card].text}</span>`;
    root.querySelectorAll("[data-guide-card]").forEach((dot, i) => {
      if (i === card) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
    });
    root.querySelector("[data-guide-next]").textContent = card === CARDS.length - 1 ? "Let's play" : "Next";
    if (!prefersReducedMotion()) text.animate({ opacity: [0, 1], transform: ["translateY(10px)", "none"] }, { duration: 300, easing: "ease-out" });
    draw();
  }

  root.onclick = (event) => {
    const { dataset } = event.target.closest("button") ?? {};
    if (!dataset) return;
    if (dataset.guideNext !== undefined && card < CARDS.length - 1) showCard(card + 1);
    else if (dataset.guideNext !== undefined || dataset.guideClose !== undefined) onDone();
    else if (dataset.guideCard) showCard(Number(dataset.guideCard));
    else if (dataset.guideToggle !== undefined) {
      playing = !playing;
      draw();
    }
  };

  // Swipe between cards.
  let startX = null;
  root.onpointerdown = (event) => {
    startX = event.clientX;
  };
  root.onpointerup = (event) => {
    const moved = startX === null ? 0 : event.clientX - startX;
    startX = null;
    if (Math.abs(moved) < 45) return;
    const to = card + (moved < 0 ? 1 : -1);
    if (CARDS[to]) showCard(to);
  };
  root.onpointercancel = () => {
    startX = null;
  };

  showCard(0);
  return () => {
    run += 1;
  };
}
