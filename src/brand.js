// Dee, the Doubles tile: a letter D that turns on its side to become a grin.

/** Moods: "letter" (a plain D), "smile", "happy", "sad" and "wow". CSS moves between them. */
export function dee(mood = "smile", { twin = false } = {}) {
  return `<svg class="dee is-${mood}" viewBox="0 0 112 112" aria-hidden="true" focusable="false">
    ${twin ? `<rect class="dee-twin" x="12" y="10" width="84" height="88" rx="19"/>` : ""}
    <g class="dee-body">
      <rect class="dee-edge" x="12" y="14" width="84" height="88" rx="19"/>
      <rect class="dee-tile" x="12" y="10" width="84" height="84" rx="19"/>
      <path class="dee-mouth" d="M42 32H54A20 20 0 0 1 54 72H42Z"/>
      <g class="dee-eyes"><circle cx="39" cy="35" r="6.5"/><circle cx="69" cy="35" r="6.5"/></g>
    </g>
  </svg>`;
}

/** The name, with Dee as its first letter. */
export function wordmark() {
  return `<span class="wordmark" aria-hidden="true">${dee("letter", { twin: true })}${[..."oubles"].map((letter, i) => `<span class="wm" style="--i:${i}">${letter}</span>`).join("")}</span>`;
}

/** Turn the D into a face and back, now and then. Returns a function that stops it. */
export function playWordmark(root) {
  const mark = root.querySelector(".wordmark");
  const face = mark?.querySelector(".dee");
  if (!face) return () => {};
  let timer = 0;
  const setFace = (on) => {
    face.classList.toggle("is-letter", !on);
    face.classList.toggle("is-happy", on);
    timer = setTimeout(() => setFace(!on), on ? 3600 : 5200);
  };
  timer = setTimeout(() => setFace(true), 900);
  const hop = () => {
    clearTimeout(timer);
    setFace(true);
    mark.classList.remove("is-hopping");
    void mark.offsetWidth;
    mark.classList.add("is-hopping");
  };
  mark.addEventListener("pointerdown", hop);
  return () => clearTimeout(timer);
}
