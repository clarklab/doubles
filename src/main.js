import { PUZZLES } from "./puzzles.js";
import {
  SCORE_FORMULA,
  letterCounts,
  parseDictionary,
  scoreRows,
  todayPuzzleIndex,
  uniqueLetters,
  VALUES,
} from "./engine.js";

const STYLES = [
  { id: "paper", name: "Paper Board" },
  { id: "table", name: "Tile Table" },
  { id: "card", name: "Daily Card" },
  { id: "score", name: "Score Forward" },
];

const state = {
  dict: null,
  view: "home",
  style: localStorage.getItem("doubles-style") || "paper",
  puzzleIndex: todayPuzzleIndex(),
  tiles: [],
  rows: [],
  selectedTileId: null,
  doubleLetter: null,
  doubleWord: 0,
  openMenu: null,
  message: "",
  result: null,
};

function puzzle() {
  return PUZZLES[state.puzzleIndex];
}

function applyStyle() {
  document.body.className = `style-${state.style}`;
}

function startPuzzle(index) {
  const p = PUZZLES[index];
  state.puzzleIndex = index;
  state.tiles = p.tiles.split("").map((letter, id) => ({ id, letter }));
  state.rows = p.lengths.map((len) => Array(len).fill(null));
  state.selectedTileId = null;
  state.doubleLetter = uniqueLetters(state.tiles)[0];
  state.doubleWord = 0;
  state.openMenu = null;
  state.message = "";
  state.result = null;
  state.view = "play";
  render();
}

function tileById(id) {
  return state.tiles.find((t) => t.id === id);
}

function placedIds() {
  return new Set(state.rows.flat().filter((id) => id !== null));
}

function rowLetters() {
  return state.rows.map((row) => row.map((id) => (id === null ? "" : tileById(id).letter)));
}

function liveScore() {
  return scoreRows(rowLetters(), state.doubleLetter, state.doubleWord);
}

function placeSelected(row, col) {
  const current = state.rows[row][col];
  if (state.selectedTileId === null) {
    if (current !== null) {
      state.rows[row][col] = null;
      state.selectedTileId = current;
    }
    render();
    return;
  }
  if (current !== null && current !== state.selectedTileId) {
    state.rows[row][col] = state.selectedTileId;
    state.selectedTileId = current;
  } else {
    for (const r of state.rows) {
      const at = r.indexOf(state.selectedTileId);
      if (at !== -1) r[at] = null;
    }
    state.rows[row][col] = state.selectedTileId;
    state.selectedTileId = null;
  }
  state.message = "";
  render();
}

function onRackTile(id) {
  if (placedIds().has(id) && state.selectedTileId !== id) {
    for (const r of state.rows) {
      const at = r.indexOf(id);
      if (at !== -1) r[at] = null;
    }
  }
  state.selectedTileId = state.selectedTileId === id ? null : id;
  render();
}

function submit() {
  const letters = rowLetters();
  if (letters.some((row) => row.some((ch) => !ch))) {
    state.message = "Fill every blank in all three words.";
    render();
    return;
  }
  const words = letters.map((row) => row.join(""));
  const bad = words.filter((word) => !state.dict.has(word));
  if (bad.length) {
    state.message = `Not in the dictionary: ${bad.join(", ")}.`;
    render();
    return;
  }
  const scored = liveScore();
  const used = placedIds();
  state.result = {
    words,
    letters,
    score: scored.total,
    rowScores: scored.rowScores,
    doubleLetter: state.doubleLetter,
    doubleWord: state.doubleWord,
    unused: state.tiles.filter((t) => !used.has(t.id)).map((t) => t.letter),
  };
  state.view = "scorecard";
  state.openMenu = null;
  render();
}

function tileHtml(tile, extra = "") {
  const dl = tile.letter === state.doubleLetter ? " is-dl" : "";
  return `<span class="tile ${extra}${dl}" data-tile="${tile.id}">${tile.letter}<span class="pts">${VALUES[tile.letter]}</span></span>`;
}

function slotHtml(row, col, letter, tileId) {
  const filled = letter ? " filled" : "";
  const dl = letter && letter === state.doubleLetter ? " is-dl" : "";
  const pts = letter ? `<span class="pts">${VALUES[letter]}</span>` : "";
  return `<button class="slot${filled}${dl}" data-slot="${row}-${col}" type="button">${letter || ""}${pts}</button>`;
}

function dropdownLetters() {
  const counts = letterCounts(state.tiles);
  return uniqueLetters(state.tiles)
    .map((letter) => {
      const active = letter === state.doubleLetter ? " active" : "";
      const n = counts[letter] > 1 ? ` ×${counts[letter]}` : "";
      return `<button type="button" class="${active}" data-dl="${letter}">${letter}${n} · ${VALUES[letter]}</button>`;
    })
    .join("");
}

function dropdownWords() {
  return [0, 1, 2]
    .map((i) => {
      const active = i === state.doubleWord ? " active" : "";
      const word = rowLetters()[i].join("") || "empty";
      return `<button type="button" class="${active}" data-dw="${i}">Word ${i + 1} · ${word}</button>`;
    })
    .join("");
}

function renderHome() {
  const today = todayPuzzleIndex();
  return `
    <section class="panel">
      <p class="kicker">Daily word game</p>
      <h2>Make three words. Chase the score.</h2>
      <p class="lede">Ten tiles, Scrabble values, one double letter and one double word. The highest total wins.</p>
    </section>
    <button class="primary" data-play="${today}" type="button">Play today's puzzle</button>
    <section class="panel">
      <h3>All puzzles</h3>
      <div class="puzzle-list">
        ${PUZZLES.map(
          (p, i) => `
          <button class="puzzle-btn${i === today ? " today" : ""}" data-play="${i}" type="button">
            Puzzle ${p.id}${i === today ? " · Today" : ""}
            <small>${p.lengths.join(" · ")} letters</small>
          </button>`,
        ).join("")}
      </div>
    </section>
    <section class="panel rules">
      <strong>Scoring.</strong> ${SCORE_FORMULA}
      Words must be in the ENABLE dictionary. Unused tiles are allowed. A tile can be used only once.
    </section>
  `;
}

function renderPlay() {
  const p = puzzle();
  const scored = liveScore();
  const used = placedIds();
  return `
    <div class="play-layout">
      <div class="play-head play-score">
        <div>
          <p class="kicker">Puzzle ${p.id}</p>
          <div class="meta">${p.lengths.join(" · ")} letters</div>
        </div>
        <div>
          <div class="score-label">Live score</div>
          <div class="live-score" aria-live="polite">${scored.total}</div>
        </div>
      </div>
      <section class="panel board play-board">
        ${state.rows
          .map((row, r) => {
            const letters = row.map((id) => (id === null ? "" : tileById(id).letter));
            return `
              <div class="row${r === state.doubleWord ? " is-dw" : ""}">
                <div class="row-label">${r + 1}</div>
                <div class="slots">
                  ${row.map((id, c) => slotHtml(r, c, letters[c], id)).join("")}
                </div>
                <div class="row-score">${scored.rowScores[r]}</div>
              </div>`;
          })
          .join("")}
      </section>
      <section class="panel play-controls">
        <div class="controls">
          <div class="icon-wrap">
            <button class="icon-btn" data-menu="dl" type="button" aria-label="Choose double letter">
              ${state.doubleLetter}
              <span class="twox">2×</span>
            </button>
            <div class="icon-caption">Letter</div>
          </div>
          <div class="icon-wrap">
            <button class="icon-btn" data-menu="dw" type="button" aria-label="Choose double word">
              <span class="blank-num">${state.doubleWord + 1}</span>
            </button>
            <div class="icon-caption">Word</div>
          </div>
          <p class="meta hint">Tap a tile, then a blank. Change doubles any time.</p>
        </div>
      </section>
      <section class="panel play-rack">
        <div class="rack">
          ${state.tiles
            .map((tile) => {
              const selected = state.selectedTileId === tile.id ? " selected" : "";
              const gone = used.has(tile.id) ? " used" : "";
              return `<button type="button" class="tile${selected}${gone}${tile.letter === state.doubleLetter ? " is-dl" : ""}" data-rack="${tile.id}">${tile.letter}<span class="pts">${VALUES[tile.letter]}</span></button>`;
            })
            .join("")}
        </div>
      </section>
      <p class="notice play-notice">${state.message}</p>
      <div class="play-actions">
        <button class="primary" data-submit type="button">Submit</button>
        <button class="ghost" data-home type="button">Back to puzzles</button>
      </div>
      <section class="panel rules play-rules">${SCORE_FORMULA}</section>
    </div>
    ${
      state.openMenu
        ? `<button class="backdrop" data-close-menu type="button" aria-label="Close menu"></button>
           <div class="sheet" role="dialog" aria-label="${state.openMenu === "dl" ? "Double letter" : "Double word"}">
             <p class="kicker">${state.openMenu === "dl" ? "Double letter" : "Double word"}</p>
             <div class="dropdown sheet-options">${state.openMenu === "dl" ? dropdownLetters() : dropdownWords()}</div>
           </div>`
        : ""
    }
  `;
}

function miniWord(letters, doubleLetter) {
  return `<div class="mini-row">${letters
    .map(
      (letter) =>
        `<span class="mini-tile${letter === doubleLetter ? " is-dl" : ""}">${letter}<span class="pts">${VALUES[letter]}</span></span>`,
    )
    .join("")}</div>`;
}

function renderScorecard() {
  const p = puzzle();
  const r = state.result;
  const ideal = p.ideal;
  return `
    <section class="panel scorecard">
      <p class="kicker">Scorecard · Puzzle ${p.id}</p>
      <div class="compare">
        <div class="stat"><span class="meta">Your score</span><strong>${r.score}</strong></div>
        <div class="stat"><span class="meta">Ideal score</span><strong>${ideal.score}</strong></div>
      </div>
      <div>
        <h3>Your play</h3>
        ${r.words
          .map(
            (word, i) => `
          <div class="word-line"><span>Word ${i + 1}${i === r.doubleWord ? " · double word" : ""}</span><span>${r.rowScores[i]}</span></div>
          ${miniWord(r.letters[i], r.doubleLetter)}`,
          )
          .join("")}
        <p class="meta">Double letter: ${r.doubleLetter}. Double word: ${r.doubleWord + 1}. ${
          r.unused.length ? `Unused: ${r.unused.join(" ")}.` : "All tiles used."
        }</p>
      </div>
      <div>
        <h3>Ideal solution</h3>
        ${ideal.words
          .map(
            (word, i) => `
          <div class="word-line"><span>Word ${i + 1}${i === ideal.doubleWord ? " · double word" : ""} · ${word}</span></div>
          ${miniWord(word.split(""), ideal.doubleLetter)}`,
          )
          .join("")}
        <p class="meta">Double letter: ${ideal.doubleLetter}. Double word: ${ideal.doubleWord + 1}. ${
          ideal.unused.length ? `Unused: ${ideal.unused.join(" ")}.` : "All tiles used."
        }</p>
        <p class="rules">${p.trap}</p>
      </div>
    </section>
    <button class="primary" data-replay type="button">Play again</button>
    <button class="ghost" data-home type="button">Back to puzzles</button>
  `;
}

function render() {
  applyStyle();
  const app = document.getElementById("app");
  const body =
    state.view === "home" ? renderHome() : state.view === "play" ? renderPlay() : renderScorecard();
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div>
          <p class="kicker">Daily puzzle</p>
          <div class="brand">Doubles</div>
        </div>
        <div class="style-picker">
          <label for="style">Screen style</label>
          <select id="style">
            ${STYLES.map((s) => `<option value="${s.id}" ${s.id === state.style ? "selected" : ""}>${s.name}</option>`).join("")}
          </select>
        </div>
      </header>
      ${body}
    </div>
  `;
}

function onClick(event) {
  const t = event.target.closest("button, select");
  if (!t) return;
  if (t.dataset.play !== undefined) startPuzzle(Number(t.dataset.play));
  else if (t.dataset.home !== undefined) {
    state.view = "home";
    state.openMenu = null;
    render();
  } else if (t.dataset.replay !== undefined) startPuzzle(state.puzzleIndex);
  else if (t.dataset.submit !== undefined) submit();
  else if (t.dataset.rack !== undefined) onRackTile(Number(t.dataset.rack));
  else if (t.dataset.slot) {
    const [row, col] = t.dataset.slot.split("-").map(Number);
    placeSelected(row, col);
  } else if (t.dataset.menu) {
    state.openMenu = state.openMenu === t.dataset.menu ? null : t.dataset.menu;
    render();
  } else if (t.dataset.closeMenu !== undefined) {
    state.openMenu = null;
    render();
  } else if (t.dataset.dl) {
    state.doubleLetter = t.dataset.dl;
    state.openMenu = null;
    render();
  } else if (t.dataset.dw !== undefined) {
    state.doubleWord = Number(t.dataset.dw);
    state.openMenu = null;
    render();
  }
}

function onChange(event) {
  if (event.target.id === "style") {
    state.style = event.target.value;
    localStorage.setItem("doubles-style", state.style);
    render();
  }
}

async function boot() {
  applyStyle();
  const res = await fetch("/words.txt");
  state.dict = parseDictionary(await res.text());
  document.getElementById("app").addEventListener("click", onClick);
  document.getElementById("app").addEventListener("change", onChange);
  render();
}

boot();
