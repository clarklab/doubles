import { mountGuide } from "./guide.js";
import { PUZZLES } from "./puzzles.js";
import { nextHint, parseDictionary, scoreRows, starsFor, todayPuzzleIndex, VALUES } from "./engine.js";
import { saveBoard, savedBoard, savedStars, saveStars } from "./storage.js";
import { dee, playWordmark, wordmark } from "./brand.js";
import { morph, parse } from "./morph.js";
import { confetti, enterScreen, updateBoard } from "./motion.js";
import { letterPanel, letterPicker, rackMarkup, staticTile, wordCard } from "./view.js";

const app = document.getElementById("app");
const help = document.getElementById("help");
const today = todayPuzzleIndex(PUZZLES.length);

const state = {
  dict: null,
  view: "home",
  puzzleIndex: today,
  tiles: [],
  rows: [], // tile ids, or null for a blank
  cursor: null, // the blank the player tapped, as { row, col }
  doubleLetter: null,
  doubleWord: null,
  tab: "letters", // the bottom panel: "letters" or "double"
  hints: 0,
  showAnswer: false,
};
let stopHome = null;
let drawn = ""; // the screen now in the page, such as "play-3"

const puzzle = () => PUZZLES[state.puzzleIndex];
const tileById = (id) => state.tiles.find((tile) => tile.id === id);
const letterRows = () => state.rows.map((row) => row.map((id) => (id === null ? "" : tileById(id).letter)));

function wordStatus(letters) {
  if (letters.some((letter) => !letter)) return "";
  return state.dict.has(letters.join("")) ? "good" : "bad";
}

/** Everything the play screen needs to know, worked out from the board. */
function readBoard() {
  const letters = letterRows();
  const status = letters.map(wordStatus);
  const spelled = status.every((s) => s === "good");
  // A doubled letter left out of both finished words scores nothing, so ask for another.
  const wasted = spelled && state.doubleLetter !== null && !letters.flat().includes(state.doubleLetter);
  const hasLetter = state.doubleLetter !== null && !wasted;
  const hasWord = state.doubleWord !== null;
  return {
    letters,
    status,
    spelled,
    wasted,
    done: [spelled, hasLetter, hasWord],
    ready: spelled && hasLetter && hasWord,
    step: !spelled ? 0 : !hasLetter ? 1 : !hasWord ? 2 : 3,
    ...scoreRows(letters, state.doubleLetter, state.doubleWord),
  };
}

function loadPuzzle(index) {
  const p = PUZZLES[index];
  const board = savedBoard(p);
  Object.assign(state, {
    puzzleIndex: index,
    tiles: [...p.tiles].map((letter, id) => ({ id, letter })),
    rows: board ? board.rows.map((row) => [...row]) : p.lengths.map((length) => Array(length).fill(null)),
    cursor: null,
    doubleLetter: board?.doubleLetter ?? null,
    doubleWord: board?.doubleWord ?? null,
    hints: board?.hints ?? 0,
    showAnswer: false,
  });
  showUsefulTab();
}

/* ---------- Moving tiles ---------- */

function findPlacement(tileId) {
  for (let row = 0; row < state.rows.length; row++) {
    const col = state.rows[row].indexOf(tileId);
    if (col !== -1) return { row, col };
  }
  return null;
}

/** The blank the next tapped letter goes into. */
function nextBlank() {
  if (state.cursor && state.rows[state.cursor.row][state.cursor.col] === null) return state.cursor;
  for (let row = 0; row < state.rows.length; row++) {
    const col = state.rows[row].indexOf(null);
    if (col !== -1) return { row, col };
  }
  return null;
}

/** Letters while spelling, the double-letter picker once both words are good. */
function showUsefulTab() {
  state.tab = readBoard().spelled ? "double" : "letters";
}

function placeTile(tileId, row, col) {
  const from = findPlacement(tileId);
  if (from) state.rows[from.row][from.col] = state.rows[row][col];
  state.rows[row][col] = tileId;
  const after = state.rows[row].indexOf(null, col);
  state.cursor = after === -1 ? null : { row, col: after };
  showUsefulTab();
}

function returnTile(tileId) {
  const at = findPlacement(tileId);
  if (!at) return;
  state.rows[at.row][at.col] = null;
  state.cursor = at;
  showUsefulTab();
}

function tapTile(tileId) {
  buzz();
  if (findPlacement(tileId)) returnTile(tileId);
  else {
    const blank = nextBlank();
    if (!blank) return;
    placeTile(tileId, blank.row, blank.col);
  }
  render();
}

function shuffleTiles() {
  for (let i = state.tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [state.tiles[i], state.tiles[j]] = [state.tiles[j], state.tiles[i]];
  }
  render();
}

function clearBoard() {
  state.rows = state.rows.map((row) => row.map(() => null));
  state.cursor = null;
  state.doubleLetter = null;
  state.doubleWord = null;
  showUsefulTab();
  render();
}

function useHint() {
  const letters = letterRows();
  const hint = nextHint(letters, state.doubleLetter, state.doubleWord, puzzle().best);
  if (!hint) return;
  if (hint.type === "tile") {
    const candidates = state.tiles.filter((tile) => tile.letter === hint.letter);
    const inRack = candidates.find((tile) => !findPlacement(tile.id));
    const misplaced = candidates.find((tile) => {
      const at = findPlacement(tile.id);
      return at && hint.answer.words[at.row][at.col] !== hint.letter;
    });
    placeTile((inRack ?? misplaced).id, hint.row, hint.col);
  } else if (hint.type === "letter") {
    state.doubleLetter = hint.letter;
    state.tab = "double";
  }
  else state.doubleWord = hint.row;
  state.hints += 1;
  render();
}

/* ---------- Screens ---------- */

function starRow(stars) {
  return `<span class="pick-stars" aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n <= stars ? "on" : ""}">★</i>`).join("")}</span>`;
}

function playLabel() {
  const p = PUZZLES[today];
  if (savedStars(p)) return "Play today's puzzle again";
  return savedBoard(p)?.rows.flat().some((id) => id !== null) ? "Continue today's puzzle" : "Play today's puzzle";
}

function renderHome() {
  return `
    <header class="masthead">
      <h1 class="brand" tabindex="-1" aria-label="Doubles">${wordmark()}</h1>
      <p>Two words. Two doubles. One big score.</p>
    </header>
    <button class="primary" data-play="${today}" type="button">${playLabel()}</button>
    <section aria-label="How to play" data-guide></section>
    <nav class="more" aria-label="All puzzles">
      <h2>All puzzles</h2>
      <div class="puzzle-pick">${PUZZLES.map((p, i) => {
        const stars = savedStars(p);
        return `<button class="pick${i === today ? " today" : ""}" data-play="${i}" type="button" aria-label="Puzzle ${p.id}${i === today ? ", today" : ""}${stars ? `, ${stars} of 3 stars` : ""}">${p.id}${starRow(stars)}</button>`;
      }).join("")}</div>
    </nav>`;
}

function coachMood({ status, step }) {
  if (status.includes("bad")) return "sad";
  return step === 3 || status.includes("good") ? "happy" : "smile";
}

function coachText({ step, status, letters, wasted }) {
  const bad = status.indexOf("bad");
  if (bad !== -1) return `${letters[bad].join("")} isn't in our word list. Tap a letter to take it back.`;
  if (step === 0 && state.tab === "double") return "Pick a letter to double. You can change it later.";
  if (step === 0) return status.includes("good") ? "Good. Now spell the other word." : "Tap letters to spell two words.";
  if (wasted) return `${state.doubleLetter} isn't in your words. Pick another letter to double.`;
  if (step === 1) return "Pick a letter to double.";
  if (step === 2) return "Tap ×2 next to the word to double.";
  return "All set. See your score, or change anything.";
}

function renderPlay() {
  const p = puzzle();
  const board = readBoard();
  const blank = nextBlank();
  const placed = new Set(state.rows.flat());
  const advice = coachText(board);
  const pickable = [...new Set(board.spelled ? board.letters.flat() : p.tiles)];
  return `
    <header class="bar">
      <button class="icon" data-home data-key="home" type="button" aria-label="Back to all puzzles">←</button>
      <h1 tabindex="-1">Puzzle ${p.id}</h1>
      <button class="icon" data-help data-key="help" type="button" aria-label="How to play">?</button>
    </header>
    <div class="play" style="--n:${Math.max(...p.lengths)}">
      <div class="coach">
        <span class="coach-face">${dee(coachMood(board))}</span>
        <div class="coach-copy">
          <div class="progress" aria-hidden="true">${[0, 1, 2].map((i) => `<i class="${board.done[i] ? "done" : i === board.step ? "now" : ""}"></i>`).join("")}</div>
          <p data-key="${advice}">${advice}</p>
        </div>
        <div class="total"><span>Score</span><strong data-total data-count data-value="${board.total}">${board.total}</strong></div>
      </div>
      ${state.rows
        .map((row, r) =>
          wordCard({
            row: r,
            slots: row.map((id) => (id === null ? null : tileById(id))),
            status: board.status[r],
            score: board.rowScores[r],
            doubleLetter: state.doubleLetter,
            isDoubleWord: state.doubleWord === r,
            nudgeDouble: board.step === 2,
            cursor: blank?.row === r ? blank.col : null,
          }),
        )
        .join("")}
      ${letterPanel({
        tab: state.tab,
        doubleLetter: state.doubleLetter,
        nudge: board.step === 1 && state.tab === "letters",
        content:
          state.tab === "double"
            ? letterPicker(pickable.sort((a, b) => VALUES[b] - VALUES[a] || a.localeCompare(b)), state.doubleLetter)
            : rackMarkup(state.tiles, placed, { doubleLetter: state.doubleLetter }),
      })}
      <div class="tools">
        <button type="button" data-hint data-key="hint" ${nextHint(board.letters, state.doubleLetter, state.doubleWord, p.best) ? "" : "disabled"}>Hint</button>
        <button type="button" data-shuffle data-key="shuffle" ${state.tab === "double" ? "disabled" : ""}>Shuffle</button>
        <button type="button" data-clear data-key="clear" ${placed.size > 1 || !placed.has(null) || state.doubleLetter || state.doubleWord !== null ? "" : "disabled"}>Clear</button>
      </div>
      <button class="primary" data-submit data-key="submit" type="button" ${board.ready ? "" : "disabled"}>See my score</button>
    </div>`;
}

function answerRows(words, doubleLetter, doubleWord) {
  const rows = words.map((word) => [...word]);
  const { rowScores } = scoreRows(rows, doubleLetter, doubleWord);
  return `<div class="answer">${rows
    .map(
      (letters, r) => `<div class="answer-row${r === doubleWord ? " is-double" : ""}">
        <div class="answer-tiles" role="img" aria-label="${words[r]}${r === doubleWord ? ", doubled" : ""}">${letters.map((letter) => staticTile(letter, doubleLetter)).join("")}</div>
        ${r === doubleWord ? `<span class="badge">×2</span>` : ""}
        <strong>${rowScores[r]}</strong>
      </div>`,
    )
    .join("")}</div>`;
}

function renderResult() {
  const p = puzzle();
  const { letters, total } = readBoard();
  const stars = starsFor(total, p.score);
  const isBest = stars === 3;
  const next = (state.puzzleIndex + 1) % PUZZLES.length;
  return `
    <header class="bar">
      <button class="icon" data-home type="button" aria-label="Back to all puzzles">←</button>
      <span class="bar-title">Puzzle ${p.id}</span>
      <span class="icon-gap"></span>
    </header>
    <section class="result">
      <div class="result-face mood-${stars}">${dee(["smile", "happy", "wow"][stars - 1], { twin: true })}</div>
      <div class="stars${state.showAnswer ? "" : " is-new"}" role="img" aria-label="${stars} of 3 stars">${[1, 2, 3]
        .map((n) => `<svg viewBox="0 0 24 24" class="${n <= stars ? "on" : ""}" style="--i:${n}"><path d="M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.8l-6.3 3.4L7 14.1 1.8 9.2l7.1-.9z"/></svg>`)
        .join("")}</div>
      <h1 tabindex="-1">${["Good start!", "So close!", "Best possible score!"][stars - 1]}</h1>
      <p class="result-line"><strong data-count-in data-value="${total}">${total}</strong> ${isBest ? "points" : `out of ${p.score} points`}</p>
      ${state.hints ? `<p class="soft">${state.hints} hint${state.hints === 1 ? "" : "s"} used</p>` : ""}
    </section>
    <section class="reveal"><h2>Your words</h2>${answerRows(letters.map((row) => row.join("")), state.doubleLetter, state.doubleWord)}</section>
    ${
      isBest || state.showAnswer
        ? `<section class="reveal" data-answer>${
            isBest ? "" : `<h2 tabindex="-1">Best answer</h2>${answerRows(p.best[0].words, p.best[0].doubleLetter, p.best[0].doubleWord)}`
          }<p class="tip">${p.tip}</p></section>`
        : ""
    }
    <div class="result-actions">
      ${isBest ? "" : `<button class="primary" data-improve type="button">Try to beat ${total}</button>`}
      <button class="${isBest ? "primary" : "ghost"}" data-play="${next}" type="button">Next puzzle</button>
      ${isBest || state.showAnswer ? "" : `<button class="link" data-reveal type="button">Show the best answer</button>`}
    </div>`;
}

function render({ focus = null, drop = null } = {}) {
  const screen = { home: renderHome, play: renderPlay, result: renderResult }[state.view];
  const next = parse(`<main class="shell view-${state.view}">${screen()}</main>`);
  const key = `${state.view}-${state.puzzleIndex}`;
  const focusedKey = document.activeElement?.dataset?.key;

  if (key === drawn) updateBoard(app, () => morph(app.firstElementChild, next), { drop });
  else {
    drawn = key;
    stopHome?.();
    stopHome = null;
    app.replaceChildren(next);
    document.body.dataset.view = state.view;
    enterScreen(next, state.view);
    if (state.view === "home") {
      const stops = [mountGuide(app.querySelector("[data-guide]")), playWordmark(app)];
      stopHome = () => stops.forEach((stop) => stop());
    }
    if (state.view === "result") {
      const stars = starsFor(readBoard().total, puzzle().score);
      if (stars > 1) setTimeout(() => confetti(next.querySelector(".stars"), stars === 3 ? 90 : 26), 480);
    }
  }
  if (state.view === "play") saveBoard(puzzle(), state);

  // A tile that moved is a new element, so hand keyboard focus on to it.
  const target = focus ? app.querySelector(focus) : focusedKey && app.querySelector(`[data-key="${CSS.escape(focusedKey)}"]`);
  if (target && target !== document.activeElement) target.focus({ preventScroll: true });
}

/** A light tick on phones that support it. */
function buzz(ms = 8) {
  navigator.vibrate?.(ms);
}

/** Draw the screen a history entry describes. Used by our buttons, Back, Forward and refresh. */
function showEntry(entry, { focus = "h1" } = {}) {
  if (help.open) help.close();
  const { view = "home", index = today } = entry ?? {};
  if (view !== "home" && (state.puzzleIndex !== index || !state.tiles.length)) loadPuzzle(index);
  state.view = view === "result" && !readBoard().ready ? "play" : view;
  if (state.view === "result") saveStars(puzzle(), starsFor(readBoard().total, puzzle().score));
  render({ focus });
  scrollTo(0, 0);
}

/** Each screen gets a history entry, so the browser's Back works. `depth` counts steps from home. */
function goTo(view, index = state.puzzleIndex) {
  const entry = { view, index, depth: (history.state?.depth ?? 0) + 1 };
  history.pushState(entry, "");
  showEntry(entry);
}

function goHome() {
  const depth = history.state?.depth ?? 0;
  if (depth) history.go(-depth);
  else showEntry(null);
}

/* ---------- Drag ---------- */

const drag = { pointerId: null, tileId: null, startX: 0, startY: 0, moved: false, ghost: null, source: null, x: 0, pointerX: 0, tilt: 0, frame: 0 };
let ignoreClicksUntil = 0;

function dropTarget(x, y) {
  const el = document.elementFromPoint(x, y);
  return el?.closest("[data-slot]") ?? el?.closest("[data-panel]") ?? null;
}

function clearHot() {
  app.querySelectorAll(".hot").forEach((el) => el.classList.remove("hot"));
}

function onPointerDown(event) {
  if (state.view !== "play" || drag.pointerId !== null || event.button > 0) return;
  // The tile may still be flying in, so its slot counts as the tile too.
  const source = event.target.closest("[data-tile]") ?? event.target.closest(".filled")?.querySelector("[data-tile]");
  if (!source) return;
  Object.assign(drag, {
    pointerId: event.pointerId,
    tileId: Number(source.dataset.tile),
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
    source,
  });
}

function onPointerMove(event) {
  if (event.pointerId !== drag.pointerId) return;
  if (!drag.moved) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return;
    drag.moved = true;
    const { width, height } = drag.source.getBoundingClientRect();
    drag.ghost = drag.source.cloneNode(true);
    drag.ghost.removeAttribute("data-tile");
    drag.ghost.classList.add("ghost-tile");
    Object.assign(drag.ghost.style, { width: `${width}px`, height: `${height}px` });
    document.body.append(drag.ghost);
    drag.source.classList.add("lifted");
    Object.assign(drag, { x: event.clientX, pointerX: event.clientX, tilt: 0 });
    buzz();
    swing();
  }
  event.preventDefault();
  drag.ghost.style.left = `${event.clientX}px`;
  drag.ghost.style.top = `${event.clientY}px`;
  drag.pointerX = event.clientX;
  clearHot();
  dropTarget(event.clientX, event.clientY)?.classList.add("hot");
}

/** Lean the held tile into the direction it is moving. */
function swing() {
  if (!drag.ghost) return;
  drag.x += (drag.pointerX - drag.x) * 0.25;
  const lean = Math.max(-22, Math.min(22, (drag.pointerX - drag.x) * 0.7));
  drag.tilt += (lean - drag.tilt) * 0.3;
  drag.ghost.style.rotate = `${drag.tilt.toFixed(2)}deg`;
  drag.frame = requestAnimationFrame(swing);
}

function endDrag(event, cancelled) {
  if (event.pointerId !== drag.pointerId) return;
  const { tileId, moved } = drag;
  const drop = drag.ghost && { id: tileId, rect: drag.ghost.getBoundingClientRect() };
  cancelAnimationFrame(drag.frame);
  drag.pointerId = null;
  drag.ghost?.remove();
  drag.ghost = null;
  drag.source.classList.remove("lifted");
  clearHot();
  if (cancelled) {
    if (drop) render({ drop });
    return;
  }
  // The browser may still send a click for this gesture. The tile has already been handled.
  ignoreClicksUntil = performance.now() + 60;
  if (!moved) {
    tapTile(tileId);
    return;
  }
  const target = dropTarget(event.clientX, event.clientY);
  if (target?.dataset.slot) {
    const [row, col] = target.dataset.slot.split("-").map(Number);
    if (state.rows[row][col] !== tileId) placeTile(tileId, row, col);
  } else if (target) returnTile(tileId);
  buzz();
  render({ drop });
}

/* ---------- Input ---------- */

function onClick(event) {
  if (performance.now() < ignoreClicksUntil) return;
  const el = event.target.closest("button");
  if (!el || el.closest("[data-guide]")) return;
  const { dataset } = el;
  if (dataset.play !== undefined) {
    goTo("play", Number(dataset.play));
  } else if (dataset.home !== undefined) goHome();
  else if (dataset.help !== undefined) openHelp();
  else if (dataset.submit !== undefined) goTo("result");
  else if (dataset.improve !== undefined) history.back();
  else if (dataset.reveal !== undefined) {
    state.showAnswer = true;
    render({ focus: "[data-answer] h2" });
    app.querySelector("[data-answer]").scrollIntoView({ block: "nearest" });
  } else if (dataset.hint !== undefined) useHint();
  else if (dataset.shuffle !== undefined) shuffleTiles();
  else if (dataset.clear !== undefined) clearBoard();
  else if (dataset.tile !== undefined) tapTile(Number(dataset.tile)); // keyboard: pointer taps end in endDrag
  else if (dataset.slot) {
    const [row, col] = dataset.slot.split("-").map(Number);
    state.cursor = { row, col };
    render();
  } else if (dataset.dl) {
    // Tapping the marked letter again unmarks it. Mid-spelling, go straight back to the rack.
    state.doubleLetter = state.doubleLetter === dataset.dl ? null : dataset.dl;
    if (state.doubleLetter) showUsefulTab();
    render();
  } else if (dataset.tab) {
    state.tab = dataset.tab;
    render();
  } else if (dataset.dw !== undefined) {
    const row = Number(dataset.dw);
    state.doubleWord = state.doubleWord === row ? null : row;
    buzz(14);
    render();
  }
}

/** On a computer, type letters straight into the blanks. */
function onKeyDown(event) {
  if (state.view !== "play" || help.open || event.ctrlKey || event.metaKey || event.altKey) return;
  if (/^[a-z]$/i.test(event.key)) {
    const letter = event.key.toUpperCase();
    const tile = state.tiles.find((t) => t.letter === letter && !findPlacement(t.id));
    if (tile) tapTile(tile.id);
  } else if (event.key === "Backspace") {
    event.preventDefault();
    const filled = state.rows.flatMap((row, r) => row.map((id, c) => ({ id, at: r * 10 + c }))).filter(({ id }) => id !== null);
    const blank = nextBlank();
    const limit = blank ? blank.row * 10 + blank.col : Infinity;
    const last = filled.filter(({ at }) => at < limit).at(-1) ?? filled.at(-1);
    if (last) tapTile(last.id);
  }
}

function openHelp() {
  const stop = mountGuide(help.querySelector("[data-guide]"));
  help.addEventListener("close", stop, { once: true });
  help.showModal();
}

async function boot() {
  const response = await fetch("/words.txt");
  if (!response.ok) throw new Error(`Word list failed to load: ${response.status}`);
  state.dict = parseDictionary(await response.text());
  app.addEventListener("click", onClick);
  app.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", (event) => endDrag(event, false));
  window.addEventListener("pointercancel", (event) => endDrag(event, true));
  window.addEventListener("keydown", onKeyDown);
  help.addEventListener("click", (event) => {
    if (event.target === help) help.close();
  });
  window.addEventListener("popstate", (event) => showEntry(event.state));
  showEntry(history.state, { focus: null });
}

boot().catch((error) => {
  console.error(error);
  app.innerHTML = `<main class="shell"><h1 class="brand">Doubles</h1><p>The word list didn't load. Check your connection and refresh the page.</p></main>`;
});
