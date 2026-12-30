// The Doubles face: a yellow and a pink circle overlap and share one grin.

/** Moods: "smile", "happy", "sad" and "wow". CSS moves between them. */
export function face(mood = "smile") {
  return `<svg class="face is-${mood}" viewBox="0 0 156 100" aria-hidden="true" focusable="false">
    <g class="face-body">
      <circle class="face-one" cx="50" cy="50" r="48"/>
      <circle class="face-two" cx="106" cy="50" r="48"/>
      <path class="face-both" d="M78 11A48 48 0 0 1 78 89A48 48 0 0 1 78 11Z"/>
      <g class="face-eyes"><ellipse cx="62" cy="38" rx="5" ry="6.5"/><ellipse cx="94" cy="38" rx="5" ry="6.5"/></g>
      <path class="face-mouth" d="M44 56H112A34 27 0 0 1 44 56Z"/>
    </g>
  </svg>`;
}

export function wordmark() {
  return `<span class="wordmark" aria-hidden="true">${face("happy")}<span class="wordmark-text">Doubles</span></span>`;
}

/** Tapping the logo makes the face cheer. */
export function wakeWordmark(root) {
  const mark = root.querySelector(".wordmark .face");
  mark?.parentElement.addEventListener("pointerdown", () => {
    mark.classList.remove("is-cheering");
    void mark.getBoundingClientRect();
    mark.classList.add("is-cheering");
  });
}

/** The eyes follow the pointer, then drift back. The CSS reads these variables, so redraws don't reset them. */
export function watchPointer(root) {
  const { style } = document.documentElement;
  let rest = 0;
  const look = (event) => {
    const eyes = root.querySelector(".face")?.getBoundingClientRect();
    if (!eyes) return;
    const dx = event.clientX - (eyes.left + eyes.width / 2);
    const dy = event.clientY - (eyes.top + eyes.height * 0.38);
    const far = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, far / 60);
    style.setProperty("--look-x", `${((dx / far) * reach * 6).toFixed(1)}px`);
    style.setProperty("--look-y", `${((dy / far) * reach * 5).toFixed(1)}px`);
    clearTimeout(rest);
    rest = setTimeout(() => {
      style.removeProperty("--look-x");
      style.removeProperty("--look-y");
    }, 1400);
  };
  addEventListener("pointermove", look, { passive: true });
  addEventListener("pointerdown", look, { passive: true });
}
