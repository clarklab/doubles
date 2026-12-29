import { PUZZLES } from "./puzzles.js";
import {
  letterCounts,
  parseDictionary,
  scoreRows,
  todayPuzzleIndex,
  uniqueLetters,
  VALUES,
} from "./engine.js";

const state = {
  dict: null,
  view: "home",
  puzzleIndex: todayPuzzleIndex(),
  tiles: [],
  rows: [],
  selectedTileId: null,
  doubleLetter: null,
  doubleWord: null,
  openMenu: null,
  message: "",
  result: null,
  lastScore: 0,
  flashDl: false,
  flashDw: false,
};

const drag = {
  active: false,
  moved: false,
  pointerId: null,
  tileId: null,
  startX: 0,
  startY: 0,
  ghost: null,
  sourceEl: null,
  ignoreClickUntil: 0,
};

function puzzle() {
  return PUZZLES[state.puzzleIndex];
}

function startPuzzle(index) {
  const p = PUZZLES[index];
  state.puzzleIndex = index;
  state.tiles = p.tiles.split("").map((letter, id) => ({ id, letter }));
  state.rows = p.lengths.map((len) => Array(len).fill(null));
  state.selectedTileId = null;
  state.doubleLetter = null;
  state.doubleWord = null;
  state.openMenu = null;
  state.message = "";
  state.result = null;
  state.view = "play";
  state.lastScore = 0;
  state.flashDl = false;
  state.flashDw = false;
  render();
}

function tileById(id) {
  return state.tiles.find((t) => t.id === id);
}

function placedIds() {
  return new Set(state.rows.flat().filter((id) => id !== null));
}

function findPlacement(tileId) {
  for (let r = 0; r < state.rows.length; r++) {
    const c = state.rows[r].indexOf(tileId);
    if (c !== -1) return { row: r, col: c };
  }
  return null;
}

function rowLetters() {
  return state.rows.map((row) => row.map((id) => (id === null ? "" : tileById(id).letter)));
}

function liveScore() {
  return scoreRows(rowLetters(), state.doubleLetter, state.doubleWord);
}

function clearTile(tileId) {
  const at = findPlacement(tileId);
  if (at) state.rows[at.row][at.col] = null;
}

function placeTile(tileId, row, col) {
  const occupant = state.rows[row][col];
  const from = findPlacement(tileId);
  if (from && from.row === row && from.col === col) return;
  clearTile(tileId);
  if (occupant !== null && occupant !== tileId) {
    if (from) state.rows[from.row][from.col] = occupant;
    else state.rows[row][col] = null;
  }
  state.rows[row][col] = tileId;
  state.selectedTileId = null;
  state.message = "";
}

function returnTile(tileId) {
  clearTile(tileId);
  state.selectedTileId = null;
  state.message = "";
}

function capturePositions() {
  const map = {};
  for (const el of document.querySelectorAll("[data-tile]")) {
    map[el.dataset.tile] = el.getBoundingClientRect();
  }
  return map;
}

function animateFrom(prev) {
  for (const el of document.querySelectorAll("[data-tile]")) {
    const before = prev[el.dataset.tile];
    if (!before) continue;
    const after = el.getBoundingClientRect();
    const dx = before.left - after.left;
    const dy = before.top - after.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }],
      { duration: 240, easing: "cubic-bezier(.2,.85,.25,1)" },
    );
  }
}

function tilePoints(letter) {
  const base = VALUES[letter];
  return letter === state.doubleLetter ? base * 2 : base;
}

function tileMarkup(tile, extra = "") {
  const isDl = tile.letter === state.doubleLetter;
  const dl = isDl ? " is-dl" : "";
  const flash = state.flashDl && isDl ? " dl-flash" : "";
  const selected = state.selectedTileId === tile.id ? " selected" : "";
  return `<button type="button" class="tile${dl}${flash}${selected}${extra}" data-tile="${tile.id}" aria-label="${tile.letter}${isDl ? " double letter" : ""} ${tilePoints(tile.letter)}">
    ${isDl ? `<span class="stamp">2×</span>` : ""}
    <span class="letter">${tile.letter}</span>
    <span class="pts">${tilePoints(tile.letter)}</span>
  </button>`;
}

function slotMarkup(row, col) {
  const id = state.rows[row][col];
  const dw = row === state.doubleWord ? " is-dw" : "";
  if (id === null) {
    return `<div class="slot${dw}" data-slot="${row}-${col}" aria-label="${row === state.doubleWord ? "Double word blank" : "Blank"} ${row + 1}.${col + 1}"></div>`;
  }
  return `<div class="slot filled${dw}" data-slot="${row}-${col}">${tileMarkup(tileById(id))}</div>`;
}

function rackMarkup() {
  const used = placedIds();
  return state.tiles
    .map((tile) => {
      if (used.has(tile.id)) {
        return `<div class="rack-slot empty" data-rack-slot="${tile.id}"></div>`;
      }
      return `<div class="rack-slot filled" data-rack-slot="${tile.id}">${tileMarkup(tile)}</div>`;
    })
    .join("");
}

function dropdownLetters() {
  const counts = letterCounts(state.tiles);
  return uniqueLetters(state.tiles)
    .map((letter) => {
      const active = letter === state.doubleLetter ? " active" : "";
      const n = counts[letter] > 1 ? `×${counts[letter]}` : "";
      return `<button type="button" class="${active}" data-dl="${letter}">
        <span class="pick-tile is-dl"><span class="stamp">2×</span><span class="letter">${letter}</span><span class="pts">${VALUES[letter] * 2}</span></span>
        <span class="pick-copy">${n ? `${n} tiles` : "1 tile"}</span>
      </button>`;
    })
    .join("");
}

function dropdownWords() {
  return [0, 1, 2]
    .map((i) => {
      const active = i === state.doubleWord ? " active" : "";
      const letters = rowLetters()[i];
      const word = letters.some(Boolean) ? letters.map((ch) => ch || "·").join("") : "Empty";
      return `<button type="button" class="${active}" data-dw="${i}">
        <span class="pick-copy">Word ${i + 1} · ${word}</span>
        ${i === state.doubleWord ? `<span class="pick-dw">2×</span>` : ""}
      </button>`;
    })
    .join("");
}

function renderHome() {
  const today = todayPuzzleIndex();
  return `
    <section class="explainer" aria-label="How to play">
      <div class="stage">
        <div class="scene scene-drag">
          <div class="demo-board">
            <div class="demo-row"><span class="demo-slot"><b class="drop d1">M</b></span><span class="demo-slot"><b class="drop d2">E</b></span></div>
            <div class="demo-row"><span class="demo-slot"><b class="drop d3">K</b></span><span class="demo-slot"><b class="drop d4">I</b></span><span class="demo-slot"><b class="drop d5">T</b></span></div>
            <div class="demo-row is-dw"><span class="demo-slot"><b class="drop d6">D</b></span><span class="demo-slot"><b class="drop d7">A</b></span><span class="demo-slot"><b class="drop d8">D</b></span><span class="demo-slot"><b class="drop d9">D</b></span><span class="demo-slot"><b class="drop d10">Y</b></span><span class="demo-dw-score">2×</span></div>
          </div>
          <div class="demo-rack">
            <span class="demo-tile">D</span>
            <span class="demo-tile fade-u">M</span>
            <span class="demo-tile fade-n">E</span>
            <span class="demo-tile fade-t">K</span>
            <span class="demo-tile">Y</span>
          </div>
          <span class="demo-tile traveler" aria-hidden="true">M</span>
        </div>
        <div class="scene scene-doubles">
          <div class="demo-board">
            <div class="demo-row"><span class="demo-tile mini">M</span><span class="demo-tile mini">E</span></div>
            <div class="demo-row"><span class="demo-tile mini">K</span><span class="demo-tile mini">I</span><span class="demo-tile mini">T</span></div>
            <div class="demo-row mark-dw"><span class="demo-tile mini mark-dl">D</span><span class="demo-tile mini">A</span><span class="demo-tile mini mark-dl">D</span><span class="demo-tile mini mark-dl">D</span><span class="demo-tile mini">Y</span><span class="demo-dw-score">2×</span></div>
          </div>
          <div class="demo-controls">
            <span class="demo-tile mark-dl pulse-dl"><span class="stamp">2×</span>D</span>
            <span class="demo-dw pulse-dw"><b>3</b><i>2×</i></span>
          </div>
        </div>
        <div class="scene scene-score">
          <div class="demo-submit">Submit</div>
          <div class="demo-compare">
            <div class="demo-stat you"><span>You</span><strong class="count-you">45</strong></div>
            <div class="demo-stat ideal"><span>Ideal</span><strong>45</strong></div>
          </div>
        </div>
      </div>
      <ol class="steps">
        <li class="step s1"><span>1</span> Drag tiles into the three words</li>
        <li class="step s2"><span>2</span> Choose the double letter and the double word</li>
        <li class="step s3"><span>3</span> Submit and compare your score with the ideal</li>
      </ol>
    </section>
    <button class="primary" data-play="${today}" type="button">Play today's puzzle</button>
    <div class="puzzle-pick" aria-label="All puzzles">
      ${PUZZLES.map(
        (p, i) => `
        <button class="pick${i === today ? " today" : ""}" data-play="${i}" type="button" aria-label="Puzzle ${p.id}${i === today ? ", today" : ""}">${p.id}</button>`,
      ).join("")}
    </div>
  `;
}

function renderPlay() {
  const p = puzzle();
  const scored = liveScore();
  return `
    <div class="play">
      <div class="play-head">
        <div>
          <p class="kicker">Puzzle ${p.id}</p>
          <div class="play-meta">${p.lengths.join(" · ")} letters</div>
        </div>
        <div class="score-wrap">
          <div class="score-label">Score</div>
          <div class="live-score" data-score aria-live="polite">${scored.total}</div>
        </div>
      </div>
      <div class="doubles">
        <button class="double-btn dl-btn${state.doubleLetter ? "" : " is-unset"}" data-menu="dl" type="button" aria-label="${state.doubleLetter ? `Double letter ${state.doubleLetter}` : "Double letter not chosen"}">
          <span class="double-kicker">Double letter</span>
          <span class="double-value">${state.doubleLetter ? `${state.doubleLetter} · 2×` : "Not chosen"}</span>
        </button>
        <button class="double-btn dw-btn${state.doubleWord === null ? " is-unset" : ""}" data-menu="dw" type="button" aria-label="${state.doubleWord === null ? "Double word not chosen" : `Double word ${state.doubleWord + 1}`}">
          <span class="double-kicker">Double word</span>
          <span class="double-value">${state.doubleWord === null ? "Not chosen" : `Word ${state.doubleWord + 1} · 2×`}</span>
        </button>
      </div>
      <section class="board">
        ${state.rows
          .map((row, r) => {
            const dw = r === state.doubleWord;
            const flash = dw && state.flashDw ? " dw-flash" : "";
            return `
              <div class="row${dw ? " is-dw" : ""}${flash}">
                <div class="row-label">${r + 1}</div>
                <div class="slots">
                  ${row.map((_, c) => slotMarkup(r, c)).join("")}
                </div>
                <div class="row-score">${dw ? `<span class="dw-badge">2×</span>` : ""}<span>${scored.rowScores[r]}</span></div>
              </div>`;
          })
          .join("")}
      </section>
      <p class="notice">${state.message}</p>
      <div class="rack" data-rack>${rackMarkup()}</div>
      <div class="play-actions">
        <button class="primary" data-submit type="button">Submit</button>
        <button class="ghost" data-home type="button">Back to puzzles</button>
      </div>
    </div>
    ${
      state.openMenu
        ? `<button class="backdrop" data-close-menu type="button" aria-label="Close menu"></button>
           <div class="sheet" role="dialog" aria-label="${state.openMenu === "dl" ? "Double letter" : "Double word"}">
             <h2>${state.openMenu === "dl" ? "Double letter" : "Double word"}</h2>
             <div class="sheet-options">${state.openMenu === "dl" ? dropdownLetters() : dropdownWords()}</div>
           </div>`
        : ""
    }
  `;
}

function miniWord(letters, doubleLetter, doubleWord = false) {
  return `<div class="mini-row${doubleWord ? " is-dw" : ""}">${letters
    .map((letter) => {
      const isDl = letter === doubleLetter;
      const pts = isDl ? VALUES[letter] * 2 : VALUES[letter];
      return `<span class="mini-tile${isDl ? " is-dl" : ""}${doubleWord ? " is-dw" : ""}">${
        isDl ? `<span class="stamp">2×</span>` : ""
      }${letter}<span class="pts">${pts}</span></span>`;
    })
    .join("")}</div>`;
}

function renderScorecard() {
  const p = puzzle();
  const r = state.result;
  const ideal = p.ideal;
  return `
    <section class="scorecard">
      <p class="kicker">Scorecard · Puzzle ${p.id}</p>
      <div class="compare">
        <div class="stat"><span class="kicker">Your score</span><strong>${r.score}</strong></div>
        <div class="stat"><span class="kicker">Ideal score</span><strong>${ideal.score}</strong></div>
      </div>
      <div>
        <h3>Your play</h3>
        ${r.words
          .map(
            (word, i) => `
          <div class="word-line"><span>Word ${i + 1}${i === r.doubleWord ? " · double word" : ""}</span><span>${i === r.doubleWord ? `<span class="dw-badge">2×</span> ` : ""}${r.rowScores[i]}</span></div>
          ${miniWord(r.letters[i], r.doubleLetter, i === r.doubleWord)}`,
          )
          .join("")}
        <p class="play-meta">Double letter: ${r.doubleLetter}. Double word: ${r.doubleWord + 1}. ${
          r.unused.length ? `Unused: ${r.unused.join(" ")}.` : "All tiles used."
        }</p>
      </div>
      <div>
        <h3>Ideal solution</h3>
        ${ideal.words
          .map(
            (word, i) => `
          <div class="word-line"><span>Word ${i + 1}${i === ideal.doubleWord ? " · double word" : ""} · ${word}</span>${i === ideal.doubleWord ? `<span class="dw-badge">2×</span>` : ""}</div>
          ${miniWord(word.split(""), ideal.doubleLetter, i === ideal.doubleWord)}`,
          )
          .join("")}
        <p class="play-meta">Double letter: ${ideal.doubleLetter}. Double word: ${ideal.doubleWord + 1}. ${
          ideal.unused.length ? `Unused: ${ideal.unused.join(" ")}.` : "All tiles used."
        }</p>
        <p class="trap">${p.trap}</p>
      </div>
    </section>
    <button class="primary" data-replay type="button">Play again</button>
    <button class="ghost" data-home type="button">Back to puzzles</button>
  `;
}

function render({ animateTiles = false } = {}) {
  const prev = animateTiles ? capturePositions() : null;
  const prevScore = state.lastScore;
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
      </header>
      ${body}
    </div>
  `;
  if (state.view === "play") {
    const scored = liveScore();
    const scoreEl = app.querySelector("[data-score]");
    if (scoreEl && scored.total !== prevScore) {
      scoreEl.classList.remove("pop");
      void scoreEl.offsetWidth;
      scoreEl.classList.add("pop");
    }
    state.lastScore = scored.total;
    if (prev) animateFrom(prev);
    const placed = [...document.querySelectorAll(".slot.filled .tile")];
    if (placed.length) placed[placed.length - 1].classList.add("snap");
  }
  state.flashDl = false;
  state.flashDw = false;
}

function submit() {
  const letters = rowLetters();
  if (letters.some((row) => row.some((ch) => !ch))) {
    state.message = "Fill every blank.";
    render();
    return;
  }
  if (!state.doubleLetter || state.doubleWord === null) {
    state.message = "Choose a double letter and a double word.";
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

function onTapTile(tileId) {
  const placed = findPlacement(tileId);
  if (state.selectedTileId === tileId) {
    if (placed) returnTile(tileId);
    else state.selectedTileId = null;
    render({ animateTiles: true });
    return;
  }
  if (state.selectedTileId !== null && placed) {
    const selectedAt = findPlacement(state.selectedTileId);
    if (selectedAt) {
      const a = state.selectedTileId;
      state.rows[selectedAt.row][selectedAt.col] = tileId;
      state.rows[placed.row][placed.col] = a;
      state.selectedTileId = null;
      render({ animateTiles: true });
      return;
    }
    placeTile(state.selectedTileId, placed.row, placed.col);
    render({ animateTiles: true });
    return;
  }
  if (!placed && state.selectedTileId === null) {
    state.selectedTileId = tileId;
    render();
    return;
  }
  if (placed && state.selectedTileId === null) {
    state.selectedTileId = tileId;
    render();
    return;
  }
  state.selectedTileId = tileId;
  render();
}

function onTapSlot(row, col) {
  const current = state.rows[row][col];
  if (state.selectedTileId === null) {
    if (current !== null) {
      state.selectedTileId = current;
      render();
    }
    return;
  }
  placeTile(state.selectedTileId, row, col);
  render({ animateTiles: true });
}

function dropTarget(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  const slot = el.closest("[data-slot]");
  if (slot) {
    const [row, col] = slot.dataset.slot.split("-").map(Number);
    return { type: "slot", row, col, el: slot };
  }
  const rack = el.closest("[data-rack], [data-rack-slot]");
  if (rack) return { type: "rack", el: rack };
  return null;
}

function clearHot() {
  document.querySelectorAll(".hot").forEach((el) => el.classList.remove("hot"));
}

function markHot(x, y) {
  clearHot();
  const target = dropTarget(x, y);
  if (!target) return;
  if (target.type === "slot") target.el.classList.add("hot");
  else document.querySelector("[data-rack]")?.classList.add("hot");
}

function makeGhost(tile, x, y) {
  const ghost = document.createElement("div");
  ghost.className = `tile drag-ghost${tile.letter === state.doubleLetter ? " is-dl" : ""}`;
  const isDl = tile.letter === state.doubleLetter;
  ghost.innerHTML = `${isDl ? `<span class="stamp">2×</span>` : ""}<span class="letter">${tile.letter}</span><span class="pts">${isDl ? VALUES[tile.letter] * 2 : VALUES[tile.letter]}</span>`;
  ghost.style.left = `${x}px`;
  ghost.style.top = `${y}px`;
  document.body.appendChild(ghost);
  return ghost;
}

function endDragVisuals() {
  drag.ghost?.remove();
  drag.ghost = null;
  drag.sourceEl?.classList.remove("lifted");
  clearHot();
}

function onPointerDown(event) {
  if (state.view !== "play" || state.openMenu) return;
  const tileEl = event.target.closest("[data-tile]");
  if (!tileEl) return;
  drag.active = true;
  drag.moved = false;
  drag.pointerId = event.pointerId;
  drag.tileId = Number(tileEl.dataset.tile);
  drag.startX = event.clientX;
  drag.startY = event.clientY;
  drag.sourceEl = tileEl;
  tileEl.setPointerCapture?.(event.pointerId);
}

function onPointerMove(event) {
  if (!drag.active || event.pointerId !== drag.pointerId) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  if (!drag.moved) {
    drag.moved = true;
    drag.sourceEl.classList.add("lifted");
    drag.ghost = makeGhost(tileById(drag.tileId), event.clientX, event.clientY);
    state.selectedTileId = null;
  }
  event.preventDefault();
  drag.ghost.style.left = `${event.clientX}px`;
  drag.ghost.style.top = `${event.clientY}px`;
  markHot(event.clientX, event.clientY);
}

function onPointerUp(event) {
  if (!drag.active || event.pointerId !== drag.pointerId) return;
  const tileId = drag.tileId;
  const moved = drag.moved;
  const x = event.clientX;
  const y = event.clientY;
  drag.active = false;
  drag.pointerId = null;
  if (!moved) {
    endDragVisuals();
    onTapTile(tileId);
    return;
  }
  const target = dropTarget(x, y);
  endDragVisuals();
  if (target?.type === "slot") placeTile(tileId, target.row, target.col);
  else if (target?.type === "rack") returnTile(tileId);
  drag.moved = false;
  drag.ignoreClickUntil = Date.now() + 350;
  render({ animateTiles: true });
}

function onClick(event) {
  if (Date.now() < drag.ignoreClickUntil) return;
  const t = event.target.closest("button, [data-slot]");
  if (!t) return;
  if (t.dataset.play !== undefined) startPuzzle(Number(t.dataset.play));
  else if (t.dataset.home !== undefined) {
    state.view = "home";
    state.openMenu = null;
    render();
  } else if (t.dataset.replay !== undefined) startPuzzle(state.puzzleIndex);
  else if (t.dataset.submit !== undefined) submit();
  else if (t.dataset.slot && !event.target.closest("[data-tile]")) {
    const [row, col] = t.dataset.slot.split("-").map(Number);
    onTapSlot(row, col);
  } else if (t.dataset.menu) {
    state.openMenu = state.openMenu === t.dataset.menu ? null : t.dataset.menu;
    render();
  } else if (t.dataset.closeMenu !== undefined) {
    state.openMenu = null;
    render();
  } else if (t.dataset.dl) {
    state.doubleLetter = t.dataset.dl;
    state.openMenu = null;
    state.message = "";
    state.flashDl = true;
    render({ animateTiles: true });
  } else if (t.dataset.dw !== undefined) {
    state.doubleWord = Number(t.dataset.dw);
    state.openMenu = null;
    state.message = "";
    state.flashDw = true;
    render({ animateTiles: true });
  }
}

async function boot() {
  const res = await fetch("/words.txt");
  state.dict = parseDictionary(await res.text());
  const app = document.getElementById("app");
  app.addEventListener("click", onClick);
  app.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  render();
}

boot();
