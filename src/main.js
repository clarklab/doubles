import { mountGuide } from "./guide.js";
import { afterHints, closestAnswer, dayNumber, parseDictionary, scoreRows, starsFor, VALUES } from "./engine.js";
import { dateLabel, roundsFor, timeToMidnight, weekOf } from "./daily.js";
import { boardOf, finishDay, hasSeenGuide, isFinished, markGuideSeen, orderFor, resultOf, saveRound, streakOn, topStars } from "./storage.js";
import { diceMarkup, flatDie, preloadDice, rollDice, teaseDie } from "./dice.js";
import { face, wakeWordmark, watchPointer, wordmark } from "./brand.js";
import { icon } from "./icons.js";
import { morph, parse } from "./morph.js";
import { confetti, enterScreen, landStars, leapFlame, slam, stampDay, updateBoard } from "./motion.js";
import { drawShareCard } from "./sharecard.js";
import { closeSheet, isSheetOpen, openSheet, updateSheet } from "./sheet.js";
import { PRACTICE } from "./practice.js";
import { solve } from "./solver.js";
import { letterGrid, letterPanel, rackMarkup, starRow, wordCard, wordPair } from "./view.js";

const app = document.getElementById("app");
const help = document.getElementById("help");
const sheet = document.getElementById("sheet");
const SITE = "https://doubles.superfun.games";

// Screens: home, roll, play, result (one round), card (all three) and practice (the list of practice puzzles).
const state = {
  dict: null,
  view: "home",
  day: dayNumber(), // or "practice"
  rounds: [], // today's three rounds, the same for everyone
  order: [], // the order this player meets them in
  turn: 0, // 0, 1 or 2: how far through the order
  tiles: [],
  rows: [], // tile ids, or null for a blank
  cursor: null, // the blank the player tapped, as { row, col }
  doubleLetter: null,
  doubleWord: null,
  hints: [], // the hints bought this round: "letter", "word" and "spots"
  answer: null, // the best answer the hints point to
  swept: false, // whether every letter of a clean sweep is used
  note: "", // what the last hint did
  best: null, // the top answers for this round
  showBest: false, // the scorecard toggle
  justFinished: false, // today still has to be stamped on the week
};
let drawn = ""; // the screen now in the page, such as "play-1"

const roundIndex = () => state.order[state.turn];
const round = () => state.rounds[roundIndex()];
const result = (index) => resultOf(state.day, index, state.rounds[index].code);
const turnsDone = () => state.order.filter((index) => result(index)).length;
const tileById = (id) => state.tiles.find((tile) => tile.id === id);
const letterRows = () => state.rows.map((row) => row.map((id) => (id === null ? "" : tileById(id).letter)));

const isPractice = () => state.day === "practice";

/** Practice works like a day with 14 rounds, but never touches the streak. */
function loadPractice() {
  Object.assign(state, { day: "practice", rounds: PRACTICE, order: PRACTICE.map((_, i) => i), tiles: [], showBest: false });
}

function loadDay(day) {
  Object.assign(state, { day, rounds: roundsFor(day), order: orderFor(day), tiles: [], showBest: false });
}

function wordStatus(letters) {
  if (letters.some((letter) => !letter)) return "";
  return state.dict.has(letters.join("")) ? "good" : "bad";
}

/** Everything the play screen needs to know, worked out from the board. */
function readBoard() {
  const letters = letterRows();
  const status = letters.map(wordStatus);
  const spelled = status.every((s) => s === "good");
  const hasWord = state.doubleWord !== null;
  // The doubled letter counts only in the other word. If it isn't there it scores nothing, so ask for another.
  const letterWords = hasWord ? [letters[1 - state.doubleWord]] : letters;
  const wasted = spelled && state.doubleLetter !== null && !letterWords.flat().includes(state.doubleLetter);
  const hasLetter = state.doubleLetter !== null && !wasted;
  const { rowScores, total } = scoreRows(letters, state.doubleLetter, state.doubleWord);
  return {
    letters,
    status,
    spelled,
    wasted,
    letterWords,
    ready: spelled && hasLetter && hasWord,
    step: !spelled ? 0 : !hasWord ? 1 : !hasLetter ? 2 : 3,
    rowScores,
    total: afterHints(total * round().times, state.hints.length),
  };
}

function loadRound() {
  const puzzle = round();
  const board = boardOf(state.day, roundIndex(), puzzle);
  const { best } = solve(puzzle, state.dict);
  // Practice puzzles have a themed answer. Show that one when others score the same.
  if (puzzle.words) best.sort((a, b) => (b.words.join() === puzzle.words.join()) - (a.words.join() === puzzle.words.join()));
  Object.assign(state, {
    tiles: [...puzzle.tiles].map((letter, id) => ({ id, letter })),
    rows: board ? board.rows.map((row) => [...row]) : puzzle.lengths.map((length) => Array(length).fill(null)),
    cursor: null,
    doubleLetter: board?.doubleLetter ?? null,
    doubleWord: board?.doubleWord ?? null,
    hints: Array.isArray(board?.hints) ? board.hints : [],
    answer: board?.answer ?? null,
    best,
  });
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

function placeTile(tileId, row, col) {
  const from = findPlacement(tileId);
  if (from) state.rows[from.row][from.col] = state.rows[row][col];
  state.rows[row][col] = tileId;
  const after = state.rows[row].indexOf(null, col);
  state.cursor = after === -1 ? null : { row, col: after };
}

function returnTile(tileId) {
  const at = findPlacement(tileId);
  if (!at) return;
  state.rows[at.row][at.col] = null;
  state.cursor = at;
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

/** Send every tile back to the rack. Doubles and hints stay as they are. */
function resetTiles() {
  state.rows = state.rows.map((row) => row.map(() => null));
  state.cursor = null;
  render();
}

/* ---------- Pop-ups ---------- */

const HINTS = {
  word: { icon: "word", name: "Pick my double word", done: () => `The ${["top", "bottom"][state.answer.doubleWord]} word is the best to double` },
  letter: { icon: "letter", name: "Pick my double letter", done: () => `${state.answer.doubleLetter} is the best letter to double` },
  spots: { icon: "place", name: "Show where it goes", done: () => "The blue spots are for your double letter" },
};

const SHEETS = {
  letters() {
    const board = readBoard();
    const letters = [...new Set(board.spelled ? board.letterWords.flat() : round().tiles)].sort((a, b) => VALUES[b] - VALUES[a] || a.localeCompare(b));
    return {
      title: "Double a letter",
      body: `<p class="sheet-text">${board.spelled && state.doubleWord !== null ? `Pick one from ${board.letterWords[0].join("")}, the word you didn't double.` : "Pick one. It scores double in the word you don't double."}</p>
        ${letterGrid(letters, state.doubleLetter)}
        <p class="sheet-note">Change your doubles any time.</p>`,
    };
  },
  hints() {
    return {
      title: "Need a hint?",
      body: `<p class="sheet-text">Each one takes 10% off this round's score. Once you use it, there's no going back.</p>
        <div class="hint-list">${Object.entries(HINTS)
          .map(([key, hint]) => {
            const used = state.hints.includes(key);
            return `<button type="button" class="hint-row${used ? " is-used" : ""}" data-buy="${key}" data-key="buy-${key}" ${used ? "disabled" : ""}>
              <span class="hint-icon">${icon(used ? "check" : hint.icon)}</span>
              <span class="hint-name">${used ? hint.done() : hint.name}</span>
              <b>−10%</b>
            </button>`;
          })
          .join("")}</div>`,
    };
  },
  share() {
    const { url, canSend } = shared;
    const action = (name, symbol, label) => `<button type="button" data-share-by="${name}" data-key="by-${name}">${icon(symbol)}<span>${label}</span></button>`;
    return {
      title: "Share your scorecard",
      body: `<div class="share-preview">${url ? `<img src="${url}" alt="Your scorecard: ${shareText().replaceAll("\n", ", ")}" />` : `<span class="share-wait"></span>`}</div>
        <button type="button" class="primary big" data-share-by="${canSend ? "send" : "image"}" data-key="by-main" ${url ? "" : "disabled"}>${icon(canSend ? "share" : "copy")}<span>${canSend ? "Share" : "Copy picture"}</span></button>
        <div class="share-actions">${canSend ? action("image", "copy", "Copy picture") : ""}${action("save", "download", "Save picture")}${action("text", "text", "Copy as text")}</div>`,
    };
  },
};

/** Buy a hint. All three point to the same best answer, chosen when the first one is bought. */
function buyHint(key) {
  if (state.hints.includes(key)) return;
  state.answer ??= closestAnswer(letterRows(), state.doubleLetter, state.doubleWord, state.best);
  state.hints = [...state.hints, key];
  if (key === "letter") state.doubleLetter = state.answer.doubleLetter;
  if (key === "word") state.doubleWord = state.answer.doubleWord;
  buzz(20);
  closeSheet();
  render({ note: `${HINTS[key].done()}.` });
}

/** The blanks in a row that the double letter fills in the answer, once that hint is bought. */
function hintSpots(row) {
  if (!state.hints.includes("spots") || row === state.answer.doubleWord) return [];
  return [...state.answer.words[row]].flatMap((letter, col) => (letter === state.answer.doubleLetter ? [col] : []));
}

/* ---------- Screens ---------- */

const flatDice = (lengths) => `<span class="flat-dice">${flatDie(lengths?.[0], "one")}${flatDie(lengths?.[1], "two")}</span>`;

const FLAME = icon("fire", "flame");

function streakCard() {
  const streak = streakOn(state.day);
  return `<section class="streak${streak ? "" : " is-cold"}">
    <p class="streak-count">${FLAME}<span>${streak ? `<strong>${streak}</strong> day streak` : "Play today to start a streak"}</span></p>
    <ol class="week" aria-label="This week">${weekOf(state.day)
      .map((day, i) => {
        const done = isFinished(day);
        return `<li class="${done ? "done" : ""}${day === state.day ? " is-today" : ""}"${day === state.day ? ' aria-current="date"' : ""}><span aria-hidden="true">${"MTWTFSS"[i]}</span><i aria-label="${dateLabel(day)}${done ? ", finished" : ""}">${done ? icon("check") : ""}</i></li>`;
      })
      .join("")}</ol>
  </section>`;
}

const practiceButton = () => `<button class="practice-button" data-practice data-key="practice" type="button">${icon("practice")}Practice</button>`;

const countdown = () => `<p class="countdown">Next game in <strong data-countdown>${timeToMidnight()}</strong></p>`;

function renderHome() {
  const done = turnsDone();
  const started = done > 0 || boardOf(state.day, state.order[0], state.rounds[state.order[0]]);
  return `
    <header class="masthead">
      <h1 class="brand" tabindex="-1" aria-label="Doubles">${wordmark()}</h1>
      <p>${done === 3 ? "All done for today!" : "Two words. Infinite possibilities."}</p>
    </header>
    <ol class="today" aria-label="Today's rounds">${state.order
      .map((index, turn) => {
        const played = result(index);
        return `<li class="${played ? "done" : turn === done ? "now" : ""}">
          <span class="today-name">Round ${turn + 1}</span>
          ${flatDice(played && state.rounds[index].lengths)}
          ${starRow(played?.stars ?? 0)}
        </li>`;
      })
      .join("")}</ol>
    <button class="primary big" data-start data-key="start" type="button">${done === 3 ? "See my scorecard" : started ? "Keep playing" : "Play today's game"}</button>
    ${streakCard()}
    ${done === 3 ? countdown() : `<button class="link" data-help type="button">How to play</button>`}
    ${practiceButton()}`;
}

function renderPractice() {
  return `
    ${gameBar("happy")}
    <header class="practice-top">
      <h1 tabindex="-1">Practice</h1>
      <p>Each name is a clue. Practice doesn't change your streak.</p>
    </header>
    <ol class="practice-list">${PRACTICE.map(({ name, code }, index) => {
      const stars = topStars("practice", index, code);
      const started = !result(index) && boardOf("practice", index, PRACTICE[index]);
      return `<li><button type="button" class="${stars ? "done" : ""}" data-puzzle="${index}" data-key="puzzle-${index}">
        <span class="practice-name">${name}</span>
        ${started ? `<span class="practice-started">Keep playing</span>` : starRow(stars)}
      </button></li>`;
    }).join("")}</ol>`;
}

/** The bar over every game screen. The logo's face reacts to play. */
const gameBar = (mood) => `<header class="bar">
  <button class="icon" data-home data-key="home" type="button" aria-label="Back">${icon("back")}</button>
  ${mood ? `<span class="bar-mark">${face(mood)}</span>` : ""}
  <button class="icon" data-help data-key="help" type="button" aria-label="How to play">${icon("help")}</button>
</header>`;

const roundName = () => (isPractice() ? `Practice: ${round().name}` : `Round ${state.turn + 1} of 3`);

/** What makes a round different: its theme, or no spare letter. */
const roundTag = ({ theme, sweep }) => (theme || sweep ? `<b class="tag${sweep ? " is-sweep" : ""}">${icon(sweep ? "sweep" : "theme")}${theme || "Clean sweep"}</b>` : "");

const roundLabel = () => `<h1 class="small-title" tabindex="-1">${roundName()}</h1>`;

function renderRoll() {
  const { lengths, times, theme, sweep } = round();
  return `
    ${gameBar("happy")}
    ${roundLabel()}
    <div class="roll" data-roll>
      <p class="shout" data-shout>Doubles!</p>
      ${diceMarkup(lengths)}
      <div class="rolled" data-rolled hidden>
        <p class="roll-names">${lengths.map((n, i) => `<span class="is-${["one", "two"][i]}"><strong>${n}</strong> letters</span>`).join("")}</p>
        ${roundTag(round())}
        <p class="roll-say" role="status">${times === 2 ? "This whole round is worth double!" : theme ? "The best words match the theme." : sweep ? "No spare letters. Use every one!" : `Spell a ${lengths[0]}-letter word and a ${lengths[1]}-letter word.`}</p>
      </div>
    </div>
    <button class="primary big" data-go data-key="go" type="button" disabled>Rolling…</button>`;
}

function coachMood({ status, step }) {
  if (status.includes("bad")) return "sad";
  return step === 3 || status.includes("good") ? "happy" : "smile";
}

function coachText({ step, status, letters, wasted }) {
  if (state.note) return state.note;
  const bad = status.indexOf("bad");
  if (bad !== -1) return `${letters[bad].join("")} isn't in our list. Tap a letter to undo.`;
  if (step === 0) return status.includes("good") ? "Good. Now spell the other word." : round().theme ? "Spell two words. The theme is a clue." : round().sweep ? "Spell two words. Use every letter!" : "Tap letters to spell two words.";
  if (step === 1) return round().sweep ? "Clean sweep! Tap ×2 to double one word." : "Now tap ×2 to double one word.";
  const other = letters[1 - state.doubleWord]?.join("");
  if (wasted) return `${state.doubleLetter} isn't in ${other}. Pick another letter to double.`;
  if (step === 2) return `Now double a letter in ${other}.`;
  return "All set! You can still change anything.";
}

function renderPlay() {
  const puzzle = round();
  const board = readBoard();
  const blank = nextBlank();
  const placed = new Set(state.rows.flat());
  const advice = coachText(board);
  const cost = state.hints.length * 10;
  return `
    ${gameBar(coachMood(board))}
    <div class="play" style="--n:${Math.max(...puzzle.lengths)}">
      <div class="coach">
        <div class="coach-copy">
          <div class="coach-top">${roundLabel()}${roundTag(puzzle)}</div>
          <p data-key="${advice}">${advice}</p>
        </div>
        <div class="total">
          <span class="total-tags">${puzzle.times === 2 ? `<b class="bonus">Doubles ×2</b>` : ""}${cost ? `<b class="cost">−${cost}%</b>` : ""}${puzzle.times === 1 && !cost ? "Score" : ""}</span>
          <strong data-total data-count data-value="${board.total}">${board.total}</strong>
        </div>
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
            nudgeDouble: board.step === 1,
            cursor: blank?.row === r ? blank.col : null,
            spots: hintSpots(r),
          }),
        )
        .join("")}
      ${letterPanel({
        doubleLetter: state.doubleLetter,
        nudge: board.step === 2,
        content: rackMarkup(state.tiles, placed, { doubleLetter: state.doubleLetter }),
      })}
      <div class="tools">
        <button type="button" data-hint data-key="hint">${icon("hint")}Hint</button>
        <button type="button" data-shuffle data-key="shuffle">${icon("shuffle")}Shuffle</button>
        <button type="button" data-reset data-key="reset" ${placed.size > 1 || !placed.has(null) ? "" : "disabled"}>${icon("reset")}Reset</button>
      </div>
      <button class="primary" ${board.step === 2 ? "data-pick" : "data-submit"} data-key="submit" type="button" ${board.ready || board.step === 2 ? "" : "disabled"}>${["1 of 3: Spell two words", "2 of 3: Double a word", "3 of 3: Double a letter", `Lock in ${board.total} points`][board.step]}</button>
    </div>`;
}

/** Switches between the player's words and the best ones. */
function showTabs() {
  const tab = (name, label) => `<button type="button" data-show="${name}" data-key="show-${name}" aria-pressed="${state.showBest === (name === "best")}">${label}</button>`;
  return `<div class="tabs${state.showBest ? " is-right" : ""}" role="group" aria-label="Show">${tab("mine", "My words")}${tab("best", "Best words")}</div>`;
}

function renderResult() {
  const played = result(roundIndex());
  const { stars, score, best, hints } = played;
  const pair = isPractice() && state.showBest ? played.answer : played;
  const last = state.turn === PRACTICE.length - 1;
  return `
    ${gameBar()}
    <section class="result">
      <div class="result-face">${face(["smile", "happy", "wow"][stars - 1])}</div>
      ${starRow(stars, true)}
      <h1 tabindex="-1">${["Nice work!", "So close!", "Perfect!"][stars - 1]}</h1>
      <p class="result-line"><strong data-count-in data-value="${score}">${score}</strong> points</p>
      ${hints ? `<p class="result-cost"><b class="cost">−${hints * 10}%</b> for ${hints} hint${hints === 1 ? "" : "s"}</p>` : ""}
      ${isPractice() && score < best ? showTabs() : ""}
      ${wordPair(pair, pair === played ? "mine" : "best")}
      <p class="soft">${roundName()}. ${stars === 3 ? "That's the best possible score!" : `The best possible score was ${best}.`}</p>
    </section>
    <button class="primary big" data-next data-key="next" type="button">${isPractice() ? (last ? "All practice puzzles" : "Next puzzle") : turnsDone() === 3 ? "See my scorecard" : "Next round"}</button>
    ${isPractice() ? `<button class="practice-button" data-again data-key="again" type="button">${icon("replay")}Try again</button>` : ""}`;
}

const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);

function renderCard() {
  const played = state.rounds.map((_, index) => result(index));
  const mine = sum(played, "score");
  const best = sum(played, "best");
  const shown = state.showBest ? best : mine;
  const which = state.showBest ? "best" : "mine";
  return `
    ${gameBar("happy")}
    <h1 class="small-title" tabindex="-1">${dateLabel(state.day)}</h1>
    <section class="card-total">
      <strong data-total data-count data-count-in data-value="${shown}">${shown}</strong>
      <span data-key="${which}">${state.showBest ? "best possible" : `out of ${best} points`}</span>
    </section>
    ${showTabs()}
    <ol class="score-rows">${state.rounds
      .map((puzzle, index) => {
        const mineHere = played[index];
        return `<li class="score-row">
          <div class="score-top">
            ${flatDice(puzzle.lengths)}
            <span class="score-tags">${roundTag(puzzle)}${puzzle.times === 2 ? `<b class="bonus">Doubles ×2</b>` : ""}${!state.showBest && mineHere.hints ? `<b class="cost">−${mineHere.hints * 10}%</b>` : ""}</span>
            ${starRow(state.showBest ? 3 : mineHere.stars)}
            <strong data-count data-value="${state.showBest ? mineHere.best : mineHere.score}">${state.showBest ? mineHere.best : mineHere.score}</strong>
          </div>
          ${wordPair(state.showBest ? mineHere.answer : mineHere, which)}
        </li>`;
      })
      .join("")}</ol>
    <p class="card-streak">${FLAME}<span><strong>${streakOn(state.day)}</strong> day streak</span></p>
    <button class="primary big" data-share data-key="share" type="button">${icon("share")}<span>Share my scorecard</span></button>
    ${countdown()}
    ${practiceButton()}`;
}

/** Rounds are always listed in the same order here, so friends can compare line by line. */
function shareText() {
  const played = state.rounds.map((_, index) => result(index));
  const hints = sum(played, "hints");
  return [
    `Doubles, ${dateLabel(state.day)}`,
    ...state.rounds.map(({ lengths, times }, i) => `🎲 ${lengths.join("+")} ${"⭐".repeat(played[i].stars)} ${played[i].score}${times === 2 ? " (Doubles!)" : ""}`),
    `${sum(played, "score")} out of ${sum(played, "best")}`,
    `🔥 ${streakOn(state.day)} day streak${hints ? ` · ${hints} hint${hints === 1 ? "" : "s"}` : ""}`,
    SITE,
  ].join("\n");
}

/** The picture for the share sheet, drawn when the sheet opens. */
const shared = { blob: null, url: "", file: null, canSend: false };

async function openShare() {
  if (shared.url) URL.revokeObjectURL(shared.url);
  const canSend = Boolean(navigator.share) && matchMedia("(pointer: coarse)").matches;
  Object.assign(shared, { blob: null, url: "", file: null, canSend });
  openSheet(SHEETS.share());
  const played = state.rounds.map((_, index) => result(index));
  try {
    shared.blob = await drawShareCard({
      date: dateLabel(state.day),
      score: sum(played, "score"),
      best: sum(played, "best"),
      rounds: state.rounds.map(({ lengths, times }, i) => ({ lengths, times, stars: played[i].stars, score: played[i].score })),
      streak: streakOn(state.day),
      hints: sum(played, "hints"),
      site: SITE.replace("https://", ""),
    });
    shared.url = URL.createObjectURL(shared.blob);
    shared.file = new File([shared.blob], "doubles.png", { type: "image/png" });
    updateSheet(SHEETS.share());
  } catch (error) {
    console.error(error);
    closeSheet();
  }
}

async function shareBy(way, button) {
  const label = button.querySelector("span");
  const before = label.textContent;
  let said = "";
  try {
    if (way === "send") {
      const withPicture = { files: [shared.file], text: shareText() };
      await navigator.share(navigator.canShare?.(withPicture) ? withPicture : { text: shareText() });
      return;
    }
    if (way === "image") {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": shared.blob })]);
      said = "Copied!";
    } else if (way === "text") {
      await navigator.clipboard.writeText(shareText());
      said = "Copied!";
    } else {
      const link = document.createElement("a");
      link.href = shared.url;
      link.download = "doubles.png";
      link.click();
      said = "Saved!";
    }
  } catch (error) {
    if (error.name === "AbortError") return; // closed the phone's share sheet
    said = "Didn't work";
  }
  buzz();
  label.textContent = said;
  setTimeout(() => {
    label.textContent = before;
  }, 2000);
}

/** Roll, then show what came up. Matching dice get the full celebration. */
async function playRoll(screen) {
  const { lengths, times } = round();
  const area = screen.querySelector("[data-roll]");
  const cheer = await rollDice(area, lengths);
  if (!screen.isConnected) return;
  if (times === 2) {
    area.classList.add("is-doubles");
    slam(area.querySelector("[data-shout]"));
    cheer();
    confetti(area.querySelector(".dice"), 110);
    buzz([30, 40, 30, 40, 90]);
  } else buzz(20);
  area.querySelector("[data-rolled]").hidden = false;
  // Poke the dice and they jump.
  area.addEventListener("pointerdown", () => {
    cheer();
    buzz();
  });
  const go = screen.querySelector("[data-go]");
  go.disabled = false;
  go.textContent = "Let's go";
  if (!help.open) go.focus({ preventScroll: true });
}

/** `note` replaces the coach's advice until the next change. */
function render({ focus = null, drop = null, note = "" } = {}) {
  state.note = note;
  const screen = { home: renderHome, roll: renderRoll, play: renderPlay, result: renderResult, card: renderCard, practice: renderPractice }[state.view];
  const next = parse(`<main class="shell view-${state.view}">${screen()}</main>`);
  const key = `${state.view}-${state.day}-${state.turn}`;
  const before = drawn;
  const focusedKey = document.activeElement?.dataset?.key;

  if (key === drawn) updateBoard(app, () => morph(app.firstElementChild, next), { drop });
  else {
    drawn = key;
    app.replaceChildren(next);
    document.body.dataset.view = state.view;
    enterScreen(next, state.view);
    if (state.view === "home") {
      wakeWordmark(app);
      if (state.justFinished) stampDay(next);
      state.justFinished = false;
    }
    if (state.view === "roll") playRoll(next);
    if (state.view === "result") {
      const { stars } = result(roundIndex());
      landStars(next, () => buzz(12));
      if (stars > 1) setTimeout(() => confetti(next.querySelector(".stars"), stars === 3 ? 90 : 26), 480);
    }
    if (state.view === "card") {
      setTimeout(() => confetti(next.querySelector(".card-total"), 60), 350);
      if (state.justFinished) setTimeout(() => leapFlame(next.querySelector(".flame")), 1100);
    }
  }
  if (state.view === "play") {
    const swept = Boolean(round().sweep) && readBoard().spelled;
    if (swept && !state.swept && key === before) confetti(app.querySelector("[data-panel]"), 60);
    state.swept = swept;
    const { rows, doubleLetter, doubleWord, hints, answer } = state;
    saveRound(state.day, roundIndex(), round().code, { board: { rows, doubleLetter, doubleWord, hints, answer } });
  }

  // A tile that moved is a new element, so hand keyboard focus on to it.
  const target = focus ? app.querySelector(focus) : focusedKey && app.querySelector(`[data-key="${CSS.escape(focusedKey)}"]`);
  if (target && target !== document.activeElement) target.focus({ preventScroll: true });
}

/** A light tick on phones that support it. */
function buzz(ms = 8) {
  navigator.vibrate?.(ms);
}

function show(view, { focus = "h1" } = {}) {
  if (help.open) help.close();
  if (sheet.open) sheet.close();
  state.view = view;
  render({ focus });
  scrollTo(0, 0);
}

function showHome(options) {
  if (dayNumber() !== state.day || !state.rounds.length) loadDay(dayNumber());
  state.turn = Math.min(2, turnsDone());
  show("home", options);
}

function showPractice(options) {
  loadPractice();
  state.turn = 0;
  show("practice", options);
}

/** Pick a practice puzzle up where it was left: a roll, a board or its result. */
function showPuzzle(index, options) {
  loadPractice();
  state.turn = index;
  loadRound();
  show(result(index) ? "result" : boardOf("practice", index, round()) ? "play" : "roll", options);
}

function openPractice() {
  history.pushState({ game: true, practice: true }, "");
  showPractice();
}

/** Practice puzzles can be played as often as you like, so a finished one starts afresh. `move` is pushState or replaceState. */
function startPuzzle(index, move) {
  if (!hasSeenGuide()) {
    openHelp(() => startPuzzle(index, move));
    return;
  }
  if (result(index)) saveRound("practice", index, PRACTICE[index].code, { result: null, board: null });
  history[move]({ game: true, practice: true, puzzle: index }, "");
  showPuzzle(index);
}

function nextRound() {
  if (!isPractice()) showGame();
  else if (state.turn === PRACTICE.length - 1) goHome();
  else startPuzzle(state.turn + 1, "replaceState");
}

/** Pick up wherever today's game is: a roll, a board in progress or the scorecard. */
function showGame(options) {
  const done = turnsDone();
  if (done === 3) {
    show("card", options);
    return;
  }
  state.turn = done;
  loadRound();
  show(boardOf(state.day, roundIndex(), round()) ? "play" : "roll", options);
}

// Home is one history entry and the game is the next, so the browser's Back always goes home.
function startGame() {
  if (dayNumber() !== state.day) loadDay(dayNumber());
  if (!hasSeenGuide()) {
    openHelp(startGame);
    return;
  }
  history.pushState({ game: true, day: state.day }, "");
  showGame();
}

/** One step back: from a practice puzzle to the list, otherwise home. */
function goHome() {
  if (history.state?.game) history.back();
  else showHome();
}

function showEntry(options) {
  const entry = history.state;
  if (entry?.practice) {
    if (PRACTICE[entry.puzzle]) showPuzzle(entry.puzzle, options);
    else showPractice(options);
    return;
  }
  if (isPractice()) loadDay(dayNumber());
  if (entry?.game && entry.day === state.day) showGame(options);
  else showHome(options);
}

/** Lock the round in. Each round is played once, so everyone's scores compare fairly. */
function finishRound() {
  const { ready, letters, total } = readBoard();
  if (!ready) return;
  const best = state.best[0];
  const bestScore = scoreRows(best.words.map((word) => [...word]), best.doubleLetter, best.doubleWord).total * round().times;
  const stars = starsFor(total, bestScore);
  saveRound(state.day, roundIndex(), round().code, {
    ...(isPractice() && { top: Math.max(stars, topStars(state.day, roundIndex(), round().code)) }),
    result: {
      words: letters.map((row) => row.join("")),
      doubleLetter: state.doubleLetter,
      doubleWord: state.doubleWord,
      score: total,
      best: bestScore,
      stars,
      hints: state.hints.length,
      answer: best,
    },
  });
  state.showBest = false;
  if (!isPractice() && turnsDone() === 3) {
    finishDay(state.day);
    state.justFinished = true;
  }
  buzz(20);
  show("result");
}

/** Keep the countdown right, and move on to the new game at midnight. */
function tick() {
  if (dayNumber() !== state.day && (state.view === "home" || state.view === "card")) {
    if (history.state?.game) history.replaceState(null, "");
    showHome({ focus: null });
    return;
  }
  const el = app.querySelector("[data-countdown]");
  if (el) el.textContent = timeToMidnight();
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
  const die = event.target.closest(".today li:not(.done) .flat-die");
  const flame = event.target.closest(".streak-count, .card-streak")?.querySelector(".flame");
  if (die) teaseDie(die);
  if (flame) leapFlame(flame);
  if (die || flame) buzz();
  const el = event.target.closest("button");
  if (!el || el.closest("[data-guide]")) return;
  const { dataset } = el;
  if (dataset.start !== undefined) startGame();
  else if (dataset.home !== undefined) goHome();
  else if (dataset.help !== undefined) openHelp();
  else if (dataset.go !== undefined) show("play");
  else if (dataset.submit !== undefined) finishRound();
  else if (dataset.next !== undefined) nextRound();
  else if (dataset.practice !== undefined) openPractice();
  else if (dataset.puzzle) startPuzzle(Number(dataset.puzzle), "pushState");
  else if (dataset.again !== undefined) startPuzzle(state.turn, "replaceState");
  else if (dataset.share !== undefined) openShare();
  else if (dataset.shareBy) shareBy(dataset.shareBy, el);
  else if (dataset.pick !== undefined) openSheet(SHEETS.letters());
  else if (dataset.buy) buyHint(dataset.buy);
  else if (dataset.show) {
    state.showBest = dataset.show === "best";
    render();
  } else if (dataset.hint !== undefined) openSheet(SHEETS.hints());
  else if (dataset.reset !== undefined) resetTiles();
  else if (dataset.shuffle !== undefined) shuffleTiles();
  else if (dataset.tile !== undefined) tapTile(Number(dataset.tile)); // keyboard: pointer taps end in endDrag
  else if (dataset.slot) {
    const [row, col] = dataset.slot.split("-").map(Number);
    state.cursor = { row, col };
    render();
  } else if (dataset.dl) {
    // Tapping the marked letter again unmarks it.
    state.doubleLetter = state.doubleLetter === dataset.dl ? null : dataset.dl;
    buzz(14);
    updateSheet(SHEETS.letters());
    closeSheet();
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
  if (state.view !== "play" || help.open || isSheetOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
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

/** Show the guide. `then` runs when it closes. */
function openHelp(then) {
  const stop = mountGuide(help.querySelector("[data-guide]"), () => help.close());
  help.addEventListener(
    "close",
    () => {
      stop();
      markGuideSeen();
      then?.();
    },
    { once: true },
  );
  help.showModal();
}

async function boot() {
  const response = await fetch("/words.txt");
  if (!response.ok) throw new Error(`Word list failed to load: ${response.status}`);
  state.dict = parseDictionary(await response.text());
  app.addEventListener("click", onClick);
  sheet.addEventListener("click", onClick);
  app.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", (event) => endDrag(event, false));
  window.addEventListener("pointercancel", (event) => endDrag(event, true));
  window.addEventListener("keydown", onKeyDown);
  help.addEventListener("click", (event) => {
    if (event.target === help) help.close();
  });
  window.addEventListener("popstate", () => showEntry());
  document.addEventListener("visibilitychange", () => document.hidden || tick());
  watchPointer(app);
  setInterval(tick, 15000);
  loadDay(dayNumber());
  showEntry({ focus: null });
  preloadDice();
}

boot().catch((error) => {
  console.error(error);
  app.innerHTML = `<main class="shell"><h1 class="brand">Doubles</h1><p>The word list didn't load. Check your connection and refresh the page.</p></main>`;
});
